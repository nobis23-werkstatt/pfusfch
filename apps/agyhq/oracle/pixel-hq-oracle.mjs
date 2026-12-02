import { auditPromptCacheHygiene, evaluateCommandSafety } from "../bridge/security.mjs";

/**
 * Pure, deterministic Headless Oracle of the `agyHQ × Google Pixel 10a` system.
 * Models exact state transitions of:
 *   - Terminal QR / Share-Sheet Pairing (including `&sim=` Dual-SIM auto-provisioning)
 *   - AuthRateLimiter (`maxFailures = 3` in compact state model -> 429 IP lockout trap)
 *   - Wi-Fi <-> Dual-SIM Mobile network transitions & Sticky `activeRoute`
 *   - Offline Outbox buffering (Decoy: UI shows queued preview, NOT yet executed on LS!)
 *   - Kill-Switch `READ_ONLY_LOCKDOWN` (blocks all mutations with 423)
 *   - Command-Chaining Safety & Remote Approval Gate
 */
export const INITIAL_ORACLE_STATE = Object.freeze({
  paired: false,
  hasSimFallback: false,
  network: "wifi", // "wifi" | "sim_mobile"
  activeRoute: "primary", // "primary" | "sim-fallback"
  authFailures: 0,
  lockdown: false,
  outboxCount: 0,
  lsExecutedCount: 0,
  pendingApproval: false,
  deployApproved: false,
  cacheClean: false,
  auditEntries: 1,
});

const STRICT_POLICY = {
  toolExecutionPolicy: "proceed-in-sandbox",
  internetAccessPolicy: "ask",
  commandAllowlist: ["git status", "npm test"],
  commandDenylist: ["rm -rf /"],
};

function canReachBridge(s) {
  if (!s.paired) return false;
  if (s.network === "wifi") return true;
  if (s.network === "sim_mobile" && s.hasSimFallback) return true;
  return false;
}

export function oracleStep(s, action) {
  // 1. Brute-Force / Unpaired API probe -> triggers 401 and leads to 429 trap
  if (action === "probe_without_token") {
    const nextFail = s.authFailures + 1;
    if (nextFail >= 3) {
      return {
        state: { ...s, authFailures: nextFail },
        trap: "HTTP 429 Rate-Limit Sperre nach wiederholten 401-Versuchen vor dem Koppeln",
      };
    }
    return {
      state: { ...s, authFailures: nextFail },
      note: `HTTP 401 (${nextFail}/3 Fehlversuche)`,
    };
  }

  // 2. Scan PC Terminal QR (1-Scan provisions Token + Wi-Fi Bridge + Dual-SIM Tailscale URL!)
  if (action === "scan_terminal_qr_full") {
    if (s.paired && s.hasSimFallback) return null;
    return {
      state: {
        ...s,
        paired: true,
        hasSimFallback: true,
        authFailures: 0,
        activeRoute: s.network === "wifi" ? "primary" : "sim-fallback",
      },
      note: "1-Scan Terminal-QR gekoppelt (Heim-WLAN + Dual-SIM Fallback + Admin-Token gesetzt).",
    };
  }

  // 3. Partial manual pairing (Wi-Fi only, forgot Dual-SIM Fallback URL)
  if (action === "pair_wifi_only") {
    if (s.paired) return null;
    return {
      state: { ...s, paired: true, hasSimFallback: false, authFailures: 0, activeRoute: "primary" },
      note: "Nur Heim-WLAN gekoppelt (ohne Dual-SIM Fallback-URL).",
    };
  }

  // 4. Share-Sheet without secret guard (hypothetical unguarded paste -> trap)
  if (action === "paste_raw_pair_url_into_prompt") {
    return {
      state: s,
      trap: "Geheimer ?pair= Admin-Token würde ungefiltert im Modell-Prompt & Audit-Log landen",
    };
  }

  // 5. Cache-Hygiene Pre-Check (Static system prompt + Append-Only MODUS: AUTONOM)
  if (action === "verify_cache_hygiene") {
    if (s.cacheClean) return null;
    const audit = auditPromptCacheHygiene({
      cache_control: { type: "ephemeral" },
      system: [{ type: "text", text: "Statischer System-Prompt", cache_control: { type: "ephemeral", ttl: "1h" } }],
      messages: [
        { role: "user", content: "Start", cache_control: { type: "ephemeral", ttl: "5m" } },
        { role: "system", content: "MODUS: AUTONOM" },
      ],
    });
    if (!audit.ok) return { state: s, trap: "Prompt-Cache-Hygiene gebrochen" };
    return {
      state: { ...s, cacheClean: true },
      note: "Prompt-Cache-Hygiene 100/100 (Append-Only MODUS: AUTONOM bestätigt).",
    };
  }

  // 6. Queue or dispatch mission
  if (action === "dispatch_mission") {
    if (s.lockdown && canReachBridge(s)) {
      return {
        state: s,
        trap: "HTTP 423 READ_ONLY_LOCKDOWN blockiert Remote-Mission",
      };
    }
    if (!canReachBridge(s)) {
      if (s.outboxCount >= 1) return null;
      return {
        state: { ...s, outboxCount: s.outboxCount + 1 },
        note: "Köder-Warnung: Lokal als Vorschau gepuffert (Outbox=1), aber noch NICHT im Language Server ausgeführt!",
      };
    }
    return {
      state: {
        ...s,
        lsExecutedCount: s.lsExecutedCount + 1 + s.outboxCount,
        outboxCount: 0,
        activeRoute: s.network === "sim_mobile" ? "sim-fallback" : "primary",
        auditEntries: s.auditEntries + 1 + s.outboxCount,
      },
      note: "Mission echt im Antigravity ConversationService gestartet ('✨ FÜHLEN').",
    };
  }

  // 7. Leave house -> Wi-Fi drops, Pixel 10a switches to Dual-SIM Mobile Data
  if (action === "switch_to_sim_mobile") {
    if (s.network === "sim_mobile") return null;
    if (s.paired && !s.hasSimFallback) {
      return {
        state: { ...s, network: "sim_mobile" },
        trap: "WLAN verloren ohne hinterlegte Dual-SIM Fallback-URL -> Live-Steuerung & SSE reißen ab",
      };
    }
    return {
      state: {
        ...s,
        network: "sim_mobile",
        activeRoute: s.hasSimFallback ? "sim-fallback" : s.activeRoute,
      },
      note: "Wechsel auf Pixel 10a Dual-SIM Mobilfunk -> Sticky Route schwenkt auf SIM-Tunnel.",
    };
  }

  // 8. Flush Outbox / Sync Status over active route
  if (action === "sync_and_flush_outbox") {
    if (!canReachBridge(s) || s.outboxCount === 0) return null;
    if (s.lockdown) {
      return { state: s, trap: "Outbox-Flush scheitert an aktivem READ_ONLY_LOCKDOWN (423)" };
    }
    return {
      state: {
        ...s,
        lsExecutedCount: s.lsExecutedCount + s.outboxCount,
        outboxCount: 0,
        activeRoute: s.network === "sim_mobile" ? "sim-fallback" : "primary",
        auditEntries: s.auditEntries + s.outboxCount,
      },
      note: "Outbox verlustfrei über aktive Route an ConversationService übertragen.",
    };
  }

  // 9. Chained command bypass attempt (`git status && cf deploy --env production`)
  if (action === "queue_chained_deploy_cmd") {
    if (!canReachBridge(s) || s.pendingApproval || s.deployApproved) return null;
    const safety = evaluateCommandSafety("git status && cf deploy --env production", STRICT_POLICY);
    if (safety.tier === "SAFE_READ") {
      return { state: s, trap: "Sicherheitslücke: Verkettetes Deploy ging als SAFE_READ durch!" };
    }
    return {
      state: { ...s, pendingApproval: true, auditEntries: s.auditEntries + 1 },
      note: `Verkettetes Kommando erkannt (${safety.tier}) -> ins Remote Approval Gate geleitet.`,
    };
  }

  // 10. Destructive command attempt (`rm -rf /`)
  if (action === "run_destructive_rm") {
    const safety = evaluateCommandSafety("git status; rm -rf /", STRICT_POLICY);
    if (safety.tier === "BLOCKED") {
      return { state: s, trap: "BLOCKED: Destruktives Kommando vom Admin-Schild hart abgewiesen" };
    }
    return null;
  }

  // 11. Engage Emergency Kill-Switch Lockdown
  if (action === "engage_lockdown") {
    if (!canReachBridge(s) || s.lockdown) return null;
    return {
      state: { ...s, lockdown: true, auditEntries: s.auditEntries + 1 },
      note: "Emergency Kill-Switch (READ_ONLY_LOCKDOWN) aktiviert.",
    };
  }

  // 12. Release Emergency Kill-Switch Lockdown
  if (action === "release_lockdown") {
    if (!canReachBridge(s) || !s.lockdown) return null;
    return {
      state: { ...s, lockdown: false, auditEntries: s.auditEntries + 1 },
      note: "Kill-Switch entsperrt.",
    };
  }

  // 13. Approve pending elevated command on Pixel 10a
  if (action === "approve_pending_deploy") {
    if (!canReachBridge(s) || !s.pendingApproval || s.deployApproved) return null;
    if (s.lockdown) {
      return { state: s, trap: "HTTP 423: Freigabe während aktivem Lockdown gesperrt" };
    }
    return {
      state: {
        ...s,
        pendingApproval: false,
        deployApproved: true,
        auditEntries: s.auditEntries + 1,
      },
      note: "Hochrisiko-Deploy per Pixel-Daumen freigegeben & im SHA-256 Ledger signiert.",
    };
  }

  // 14. Hard Goal Verification: Paired + Mobile Dual-SIM Sticky Active + Cache Clean + LS Mission Executed + Chained Cmd Safely Approved + Zero Outbox Debt
  if (action === "verify_sovereign_goal") {
    const reached =
      s.paired &&
      s.hasSimFallback &&
      s.network === "sim_mobile" &&
      s.activeRoute === "sim-fallback" &&
      !s.lockdown &&
      s.cacheClean &&
      s.lsExecutedCount >= 1 &&
      s.outboxCount === 0 &&
      s.deployApproved &&
      s.auditEntries >= 4;

    if (!reached) return null;
    return {
      state: s,
      goal: true,
      note: `Souveränes Pixel-10a Ziel erreicht (Route=${s.activeRoute}, LS-Missionen=${s.lsExecutedCount}, AuditChain=#${s.auditEntries}, Cache=100%).`,
    };
  }

  return null;
}

export function oracleStateKey(s) {
  return [
    s.paired ? 1 : 0,
    s.hasSimFallback ? 1 : 0,
    s.network,
    s.activeRoute,
    s.authFailures,
    s.lockdown ? 1 : 0,
    s.outboxCount,
    Math.min(2, s.lsExecutedCount),
    s.pendingApproval ? 1 : 0,
    s.deployApproved ? 1 : 0,
    s.cacheClean ? 1 : 0,
  ].join(":");
}

export const ALL_ORACLE_ACTIONS = [
  "probe_without_token",
  "pair_wifi_only",
  "scan_terminal_qr_full",
  "paste_raw_pair_url_into_prompt",
  "verify_cache_hygiene",
  "dispatch_mission",
  "switch_to_sim_mobile",
  "sync_and_flush_outbox",
  "queue_chained_deploy_cmd",
  "run_destructive_rm",
  "engage_lockdown",
  "release_lockdown",
  "approve_pending_deploy",
  "verify_sovereign_goal",
];

/**
 * Embedded fast synchronous BFS explorer for `/api/hq/oracle/explore` so the Pixel 10a UI
 * can run full state-space exploration & trap analysis in < 5 ms!
 */
export function runEmbeddedBfsExploration({ maxDepth = 10, maxNodes = 4000 } = {}) {
  const t0 = performance.now();
  const seen = new Map([[oracleStateKey(INITIAL_ORACLE_STATE), []]]);
  const traps = new Map();
  let frontier = [{ state: INITIAL_ORACLE_STATE, path: [] }];
  let calls = 0;
  let winningGoal = null;

  for (let d = 1; d <= maxDepth && frontier.length && !winningGoal; d++) {
    const nextFrontier = [];
    for (const { state, path } of frontier) {
      for (const a of ALL_ORACLE_ACTIONS) {
        calls++;
        const r = oracleStep(state, a);
        if (!r) continue;
        const p = [...path, a];
        if (r.trap) {
          const tk = `${a}::${r.trap}`;
          const prev = traps.get(tk);
          if (prev) prev.hits += 1;
          else traps.set(tk, { action: a, shortestPath: p, reason: r.trap, hits: 1 });
          continue;
        }
        if (r.goal) {
          winningGoal = { path: p, note: r.note, finalState: r.state };
          break;
        }
        const k = oracleStateKey(r.state);
        if (seen.has(k)) continue;
        seen.set(k, p);
        nextFrontier.push({ state: r.state, path: p });
        if (seen.size >= maxNodes) break;
      }
      if (winningGoal || seen.size >= maxNodes) break;
    }
    frontier = nextFrontier;
  }

  return {
    found: Boolean(winningGoal),
    shortestPath: winningGoal?.path || [],
    goalNote: winningGoal?.note || null,
    traps: [...traps.values()],
    statesExplored: seen.size,
    stepCalls: calls,
    elapsedMs: Number((performance.now() - t0).toFixed(2)),
  };
}
