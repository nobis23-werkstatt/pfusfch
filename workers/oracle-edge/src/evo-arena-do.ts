import { DurableObject } from "cloudflare:workers";
import {
  ALARM_INTERVAL_MS,
  ARENA_RING_BUFFER_SIZE,
  MAX_AUTO_TICKS_PER_SESSION,
} from "./security";

export type OracleEdgeEnv = Env & {
  ORACLE_EDGE_SECRET?: string;
  ORACLE_WRITE_TOKEN?: string;
};

export interface ArenaAutoState {
  enabled: boolean;
  godMode: boolean;
  ticks: number;
  remainingTicks: number;
  updatedAt: string | null;
}

export interface ArenaStateSnapshot {
  arenaId: string;
  totalRuns: number;
  retainedRuns: number;
  latest: Record<string, unknown> | null;
  auto: ArenaAutoState;
}

export interface ArenaWriteResult {
  ok: boolean;
  rateLimited?: boolean;
  retryAfterSec?: number;
  totalRuns?: number;
  auto?: ArenaAutoState;
}

/** SQLite-backed Durable Object managing bounded EvoArena runs and auto-evolution alarms. */
export class EvoArenaDO extends DurableObject<OracleEdgeEnv> {
  constructor(ctx: DurableObjectState, env: OracleEdgeEnv) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS arena_runs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          payload_json TEXT NOT NULL,
          ip_hash TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS arena_meta (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS arena_ratelimit (
          bucket_key TEXT PRIMARY KEY,
          count INTEGER NOT NULL,
          reset_at_ms INTEGER NOT NULL
        );
      `);
    });
  }

  private checkSqlRateLimit(
    bucketKey: string,
    limit: number,
    windowMs: number
  ): { allowed: boolean; retryAfterSec: number } {
    const now = Date.now();
    this.ctx.storage.sql.exec("DELETE FROM arena_ratelimit WHERE reset_at_ms <= ?", now);

    const rows = this.ctx.storage.sql
      .exec<{ count: number; reset_at_ms: number }>(
        "SELECT count, reset_at_ms FROM arena_ratelimit WHERE bucket_key = ?",
        bucketKey
      )
      .toArray();

    const row = rows[0];
    if (!row) {
      this.ctx.storage.sql.exec(
        "INSERT INTO arena_ratelimit (bucket_key, count, reset_at_ms) VALUES (?, 1, ?)",
        bucketKey,
        now + windowMs
      );
      return { allowed: true, retryAfterSec: 0 };
    }

    if (row.count >= limit) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((row.reset_at_ms - now) / 1000)),
      };
    }

    this.ctx.storage.sql.exec(
      "UPDATE arena_ratelimit SET count = count + 1 WHERE bucket_key = ?",
      bucketKey
    );
    return { allowed: true, retryAfterSec: 0 };
  }

  private getMetaString(key: string): string | null {
    const rows = this.ctx.storage.sql
      .exec<{ value: string }>("SELECT value FROM arena_meta WHERE key = ?", key)
      .toArray();
    return rows[0]?.value ?? null;
  }

  private setMetaString(key: string, value: string): void {
    this.ctx.storage.sql.exec(
      "INSERT INTO arena_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      key,
      value
    );
  }

  private readAutoState(): ArenaAutoState {
    const raw = this.getMetaString("autoConfig");
    if (!raw) {
      return { enabled: false, godMode: false, ticks: 0, remainingTicks: 0, updatedAt: null };
    }
    try {
      return JSON.parse(raw) as ArenaAutoState;
    } catch {
      return { enabled: false, godMode: false, ticks: 0, remainingTicks: 0, updatedAt: null };
    }
  }

  async getArenaState(arenaId: string): Promise<ArenaStateSnapshot> {
    const totalRuns = Number(this.getMetaString("totalRuns") ?? "0");
    const countRow = this.ctx.storage.sql
      .exec<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM arena_runs")
      .toArray()[0];
    const latestRow = this.ctx.storage.sql
      .exec<{ payload_json: string; created_at: string }>(
        "SELECT payload_json, created_at FROM arena_runs ORDER BY id DESC LIMIT 1"
      )
      .toArray()[0];

    let latest: Record<string, unknown> | null = null;
    if (latestRow) {
      try {
        latest = {
          ...(JSON.parse(latestRow.payload_json) as Record<string, unknown>),
          storedAt: latestRow.created_at,
        };
      } catch {
        latest = null;
      }
    }

    return {
      arenaId,
      totalRuns,
      retainedRuns: countRow?.cnt ?? 0,
      latest,
      auto: this.readAutoState(),
    };
  }

  async recordRun(payload: Record<string, unknown>, ipHash: string): Promise<ArenaWriteResult> {
    const rl = this.checkSqlRateLimit(`rec:${ipHash}`, 15, 60_000);
    if (!rl.allowed) {
      return { ok: false, rateLimited: true, retryAfterSec: rl.retryAfterSec };
    }

    const nowIso = new Date().toISOString();
    const totalRuns = Number(this.getMetaString("totalRuns") ?? "0") + 1;
    this.ctx.storage.sql.exec(
      "INSERT INTO arena_runs (payload_json, ip_hash, created_at) VALUES (?, ?, ?)",
      JSON.stringify(payload),
      ipHash,
      nowIso
    );
    // Strict ring buffer: never retain more than ARENA_RING_BUFFER_SIZE rows
    this.ctx.storage.sql.exec(
      `DELETE FROM arena_runs WHERE id NOT IN (
        SELECT id FROM arena_runs ORDER BY id DESC LIMIT ?
      )`,
      ARENA_RING_BUFFER_SIZE
    );
    this.setMetaString("totalRuns", String(totalRuns));

    return { ok: true, totalRuns };
  }

  async configureAuto(enabled: boolean, godMode: boolean, ipHash: string): Promise<ArenaWriteResult> {
    const rl = this.checkSqlRateLimit(`auto:${ipHash}`, 6, 60_000);
    if (!rl.allowed) {
      return { ok: false, rateLimited: true, retryAfterSec: rl.retryAfterSec };
    }

    const prev = this.readAutoState();
    const next: ArenaAutoState = {
      enabled,
      godMode,
      ticks: prev.ticks,
      remainingTicks: enabled ? MAX_AUTO_TICKS_PER_SESSION : 0,
      updatedAt: new Date().toISOString(),
    };
    this.setMetaString("autoConfig", JSON.stringify(next));

    if (enabled) {
      await this.ctx.storage.setAlarm(Date.now() + ALARM_INTERVAL_MS);
    } else {
      await this.ctx.storage.deleteAlarm();
    }

    return { ok: true, auto: next };
  }

  override async alarm(): Promise<void> {
    const cfg = this.readAutoState();
    if (!cfg.enabled || cfg.remainingTicks <= 0) {
      if (cfg.enabled) {
        this.setMetaString(
          "autoConfig",
          JSON.stringify({ ...cfg, enabled: false, remainingTicks: 0, updatedAt: new Date().toISOString() })
        );
      }
      return;
    }

    const step = cfg.godMode ? 3 : 1;
    const nextRemaining = Math.max(0, cfg.remainingTicks - 1);
    const next: ArenaAutoState = {
      ...cfg,
      enabled: nextRemaining > 0,
      ticks: cfg.ticks + step,
      remainingTicks: nextRemaining,
      updatedAt: new Date().toISOString(),
    };
    this.setMetaString("autoConfig", JSON.stringify(next));

    if (nextRemaining > 0) {
      await this.ctx.storage.setAlarm(Date.now() + ALARM_INTERVAL_MS);
    }
  }
}
