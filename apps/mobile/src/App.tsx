import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SelfImproveVault, type RunOutcome } from "@oracle/core";
import type { CartridgeComboCandidate } from "@oracle/cartridges";
import type { AutoEvolutionSnapshot } from "@oracle/evo-lab";
import AutoStatusBanner from "./components/AutoStatusBanner";
import BottomNav, { type AppTab } from "./components/BottomNav";
import Header from "./components/Header";
import SkillBar from "./components/SkillBar";
import {
  acquireWebWakeLock,
  AUTO_TICK_INTERVAL_MS,
  computeMissedLockTicks,
  loadAutoDaemonState,
  saveAutoDaemonState,
  startNativeLockScreenService,
  stopNativeLockScreenService,
  updateNativeLockScreenService,
} from "./lib/autoDaemon";
import { pulseGoal, pulseTap } from "./lib/haptics";
import { loadWorkspace, saveWorkspace, type PersistedWorkspace } from "./lib/vaultStorage";
import GenesisLabView from "./views/GenesisLabView";
import OracleLabView from "./views/OracleLabView";
import ScaleMatrixView from "./views/ScaleMatrixView";
import SettingsSyncView from "./views/SettingsSyncView";
import VaultEvolutionView from "./views/VaultEvolutionView";
import { runAutoTicksInWorker } from "./workers/workerClient";

const TAB_LABELS: Record<AppTab, string> = {
  oracle: "Pocket Reality Compiler",
  genesis: "GENESIS Mutationslabor (-r 12)",
  scale: "Scale-It 5-Achsen Radar",
  vault: "Self-Improve SHA-256 Vault",
  sync: "Edge, GSheets & Backup",
};

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>("oracle");
  const [cartridgeId, setCartridgeId] = useState<string>("biochem");
  const [workspace, setWorkspace] = useState<PersistedWorkspace | null>(null);
  const [totalNodes, setTotalNodes] = useState(0);
  const [pendingVaultNote, setPendingVaultNote] = useState<{ summary: string; outcome: RunOutcome } | null>(null);
  const [autoEnabled, setAutoEnabled] = useState(false);
  const [godMode, setGodMode] = useState(false);
  const [autoSnapshot, setAutoSnapshot] = useState<AutoEvolutionSnapshot | null>(null);
  const [lastCombo, setLastCombo] = useState<CartridgeComboCandidate | null>(null);
  const [catchUpNotice, setCatchUpNotice] = useState<string | null>(null);
  const lastTickAtRef = useRef<number>(Date.now());
  const runningTickRef = useRef<boolean>(false);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  const [sharedText] = useState(() => {
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams(window.location.search);
    return params.get("text") || params.get("title") || params.get("url") || "";
  });

  useEffect(() => {
    loadWorkspace().then((ws) => {
      setWorkspace(ws);
      const d = loadAutoDaemonState();
      setAutoEnabled(d.enabled);
      setGodMode(d.godMode);
      setAutoSnapshot(d.snapshot);
      lastTickAtRef.current = d.lastTickAtMs;
    });
  }, []);

  const persistWorkspace = useCallback((next: PersistedWorkspace) => {
    setWorkspace(next);
    saveWorkspace(next);
  }, []);

  const executeAutoBatch = useCallback(
    async (ticks: number, viaLockCatchUp: boolean) => {
      if (!workspace || runningTickRef.current) return;
      runningTickRef.current = true;
      const prevVersion = autoSnapshot?.version ?? "0.1.0";
      try {
        const res = await runAutoTicksInWorker({
          state: autoSnapshot,
          seeds: workspace.genomes,
          ticks,
          godMode,
          cartridgeId,
          edgeBaseUrl: workspace.settings.edgeBaseUrl || undefined,
          edgeAuthToken: workspace.settings.edgeAuthToken || undefined,
          allowOnline: workspace.settings.onlineEnrichmentEnabled,
        });
        const now = Date.now();
        lastTickAtRef.current = now;
        setAutoSnapshot(res.snapshot);
        setLastCombo(res.combo);
        setTotalNodes((n) => n + ticks * 95);
        saveAutoDaemonState({ enabled: autoEnabled, godMode, lastTickAtMs: now, snapshot: res.snapshot });
        updateNativeLockScreenService(`v${res.snapshot.version} · ×${res.snapshot.efficiencyMultiplier} (${res.combo.label})`);

        if (res.snapshot.version !== prevVersion && Number(res.snapshot.version.split(".")[0]) > Number(prevVersion.split(".")[0])) {
          const genVault = workspace.vaults["genesis-lab"];
          if (genVault) {
            const v = SelfImproveVault.fromState(genVault);
            const run = v.logRun("ok", `Auto-Meilenstein v${res.snapshot.version} (×${res.snapshot.efficiencyMultiplier})`, [`Kombi-Optimierung: ${res.snapshot.lastBreakthrough}`]);
            v.snapshot();
            await v.bump(run.id, `${v.exportState().content}\n- Auto v${res.snapshot.version}: ×${res.snapshot.efficiencyMultiplier}`, res.snapshot.lastBreakthrough);
            persistWorkspace({ ...workspace, genomes: res.snapshot.population, vaults: { ...workspace.vaults, "genesis-lab": v.exportState() } });
          } else {
            persistWorkspace({ ...workspace, genomes: res.snapshot.population });
          }
          if (workspace.settings.hapticsEnabled) void pulseGoal();
        } else {
          persistWorkspace({ ...workspace, genomes: res.snapshot.population });
        }

        if (viaLockCatchUp && ticks > 1) {
          setCatchUpNotice(`🔒 Sperrbildschirm-Evolution: +${ticks} Zyklen · v${prevVersion} → v${res.snapshot.version} · ×${res.snapshot.efficiencyMultiplier}`);
        }
      } finally {
        runningTickRef.current = false;
      }
    },
    [workspace, autoSnapshot, godMode, cartridgeId, autoEnabled, persistWorkspace]
  );

  useEffect(() => {
    if (!autoEnabled || !workspace) return;
    startNativeLockScreenService(`v${autoSnapshot?.version ?? "0.1.0"} · Suche läuft...`);
    acquireWebWakeLock().then((wl) => { wakeLockRef.current = wl; });

    const { missedTicks } = computeMissedLockTicks(lastTickAtRef.current);
    if (missedTicks > 1) {
      void executeAutoBatch(missedTicks, true);
    }

    const timer = window.setInterval(() => {
      void executeAutoBatch(1, false);
    }, AUTO_TICK_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        const missed = computeMissedLockTicks(lastTickAtRef.current);
        if (missed.missedTicks > 1) {
          void executeAutoBatch(missed.missedTicks, true);
        }
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      void wakeLockRef.current?.release();
      wakeLockRef.current = null;
    };
  }, [autoEnabled, workspace, executeAutoBatch, autoSnapshot?.version]);

  const handleToggleAuto = () => {
    const next = !autoEnabled;
    setAutoEnabled(next);
    lastTickAtRef.current = Date.now();
    saveAutoDaemonState({ enabled: next, godMode, lastTickAtMs: Date.now(), snapshot: autoSnapshot });
    if (next) {
      startNativeLockScreenService(`v${autoSnapshot?.version ?? "0.1.0"} · Hintergrund-Orakel aktiv`);
      void executeAutoBatch(godMode ? 3 : 1, false);
    } else {
      stopNativeLockScreenService();
    }
    if (workspace?.settings.hapticsEnabled) void pulseTap();
  };

  const handleUnlockGodMode = () => {
    const next = !godMode;
    setGodMode(next);
    saveAutoDaemonState({ enabled: autoEnabled, godMode: next, lastTickAtMs: lastTickAtRef.current, snapshot: autoSnapshot });
    if (next) {
      setCatchUpNotice("⚡ Ω P=NP GOD-MODE AKTIV — SAT-Witness-Kollaps entsperrt!");
      if (workspace?.settings.hapticsEnabled) void pulseGoal();
    }
  };

  const vaultHealthy = useMemo(() => {
    if (!workspace) return true;
    return Object.values(workspace.vaults).every((v) => v.approvedSha256.length === 64);
  }, [workspace]);

  const skillChips = [
    { id: "auto", label: autoEnabled ? (godMode ? "⚡ Ω AUTO AN" : "⚡ AUTO AN") : "▶ AUTO", active: autoEnabled },
    { id: "oracle", label: "Oracle-BFS", active: activeTab === "oracle" },
    { id: "genesis", label: "Genesis -r 12", active: activeTab === "genesis" },
    { id: "scale", label: "Scale-It ×12", active: activeTab === "scale" },
    { id: "vault", label: "SHA-Vault", active: activeTab === "vault" },
  ];

  if (!workspace) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#050811] text-teal font-mono text-xs">
        Initialisiere ORACLE // 2035 & SHA-256 Vault...
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen max-w-md mx-auto bg-[#050811] text-slate-100 overflow-hidden shadow-2xl border-x border-slate-900">
      <Header
        activeTabLabel={TAB_LABELS[activeTab]}
        vaultHealthy={vaultHealthy}
        totalNodesEvaluated={totalNodes}
        autoEnabled={autoEnabled}
        godMode={godMode}
        versionLabel={autoSnapshot?.version ?? "0.1.0"}
        onToggleAuto={handleToggleAuto}
        onUnlockGodMode={handleUnlockGodMode}
      />

      <AutoStatusBanner
        enabled={autoEnabled}
        godMode={godMode}
        snapshot={autoSnapshot}
        lastCombo={lastCombo}
        catchUpNotice={catchUpNotice}
        onToggleAuto={handleToggleAuto}
        onDismissCatchUp={() => setCatchUpNotice(null)}
      />

      <main className="flex-1 overflow-y-auto px-3 pt-2.5">
        {activeTab === "oracle" && (
          <OracleLabView
            cartridgeId={cartridgeId}
            onSelectCartridge={setCartridgeId}
            edgeBaseUrl={workspace.settings.edgeBaseUrl}
            edgeAuthToken={workspace.settings.edgeAuthToken}
            onlineEnrichmentEnabled={workspace.settings.onlineEnrichmentEnabled}
            onToggleOnlineEnrichment={() =>
              persistWorkspace({
                ...workspace,
                settings: {
                  ...workspace.settings,
                  onlineEnrichmentEnabled: !workspace.settings.onlineEnrichmentEnabled,
                },
              })
            }
            hapticsEnabled={workspace.settings.hapticsEnabled}
            godMode={godMode}
            autoEnabled={autoEnabled}
            initialSharedText={sharedText}
            onToggleAuto={handleToggleAuto}
            onUnlockGodMode={handleUnlockGodMode}
            onNodesMeasured={(n) => setTotalNodes((prev) => prev + n)}
            onSendToVault={(summary, outcome) => {
              setPendingVaultNote({ summary, outcome });
              setActiveTab("vault");
            }}
          />
        )}
        {activeTab === "genesis" && (
          <GenesisLabView
            genomes={workspace.genomes}
            hapticsEnabled={workspace.settings.hapticsEnabled}
            autoEnabled={autoEnabled}
            godMode={godMode}
            autoSnapshot={autoSnapshot}
            onToggleAuto={handleToggleAuto}
            onUpdateGenomes={(genomes) => persistWorkspace({ ...workspace, genomes })}
            onNodesMeasured={(n) => setTotalNodes((prev) => prev + n)}
          />
        )}
        {activeTab === "scale" && <ScaleMatrixView totalNodesEvaluated={totalNodes} genomeCount={workspace.genomes.length} />}
        {activeTab === "vault" && (
          <VaultEvolutionView
            vaults={workspace.vaults}
            pendingNote={pendingVaultNote}
            onConsumePendingNote={() => setPendingVaultNote(null)}
            onUpdateVault={(skillId, nextState) => {
              void SelfImproveVault.fromState(nextState);
              persistWorkspace({ ...workspace, vaults: { ...workspace.vaults, [skillId]: nextState } });
            }}
          />
        )}
        {activeTab === "sync" && (
          <SettingsSyncView
            workspace={workspace}
            onUpdateSettings={(settings) => persistWorkspace({ ...workspace, settings })}
            onImportWorkspace={(next) => persistWorkspace(next)}
          />
        )}
      </main>

      <SkillBar
        chips={skillChips}
        onTrigger={(id) => {
          if (id === "auto") handleToggleAuto();
          else setActiveTab(id as AppTab);
        }}
      />
      <BottomNav active={activeTab} onSelect={setActiveTab} />
    </div>
  );
}
