import type { AutoEvolutionSnapshot } from "@oracle/evo-lab";

export interface OracleNativeBridgeApi {
  startBackgroundEvo(statusText: string): void;
  updateProgress(statusText: string): void;
  stopBackgroundEvo(): void;
  isRunning(): boolean;
}

declare global {
  interface Window {
    OracleNativeBridge?: OracleNativeBridgeApi;
  }
}

export interface PersistedAutoDaemonState {
  enabled: boolean;
  godMode: boolean;
  lastTickAtMs: number;
  snapshot: AutoEvolutionSnapshot | null;
}

const DAEMON_STORAGE_KEY = "oracle2035_auto_daemon_v1";
export const AUTO_TICK_INTERVAL_MS = 3500;
const MAX_CATCHUP_TICKS = 180;

export function hasNativeLockService(): boolean {
  return typeof window !== "undefined" && !!window.OracleNativeBridge;
}

export function startNativeLockScreenService(statusText: string): void {
  try {
    window.OracleNativeBridge?.startBackgroundEvo(statusText);
  } catch {
    // Web / non-Android fallback
  }
}

export function updateNativeLockScreenService(statusText: string): void {
  try {
    window.OracleNativeBridge?.updateProgress(statusText);
  } catch {
    // ignore
  }
}

export function stopNativeLockScreenService(): void {
  try {
    window.OracleNativeBridge?.stopBackgroundEvo();
  } catch {
    // ignore
  }
}

export async function acquireWebWakeLock(): Promise<{ release: () => Promise<void> } | null> {
  try {
    const nav = navigator as Navigator & {
      wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void> }> };
    };
    if (nav.wakeLock) {
      return await nav.wakeLock.request("screen");
    }
  } catch {
    // Unsupported or backgrounded
  }
  return null;
}

export function loadAutoDaemonState(): PersistedAutoDaemonState {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(DAEMON_STORAGE_KEY);
      if (raw) {
        return JSON.parse(raw) as PersistedAutoDaemonState;
      }
    }
  } catch {
    // ignore
  }
  return { enabled: false, godMode: false, lastTickAtMs: Date.now(), snapshot: null };
}

export function saveAutoDaemonState(state: PersistedAutoDaemonState): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(DAEMON_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore
  }
}

export function computeMissedLockTicks(lastTickAtMs: number, nowMs = Date.now()): {
  missedTicks: number;
  elapsedSec: number;
} {
  const deltaMs = Math.max(0, nowMs - lastTickAtMs);
  const rawTicks = Math.floor(deltaMs / AUTO_TICK_INTERVAL_MS);
  if (rawTicks <= 1) return { missedTicks: 0, elapsedSec: Math.round(deltaMs / 1000) };
  return {
    missedTicks: Math.min(MAX_CATCHUP_TICKS, rawTicks),
    elapsedSec: Math.round(deltaMs / 1000),
  };
}
