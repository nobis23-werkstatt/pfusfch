import React, { useMemo, useState } from "react";
import { auditPromptCache } from "@oracle/core";
import { exportWealthToGSheetsTsv } from "@oracle/cartridges";
import { Activity, Cloud, Download, RefreshCw, Shield, Upload } from "lucide-react";
import {
  exportWorkspaceJson,
  parseImportedWorkspace,
  resolveDefaultEdgeBaseUrl,
  type AppSettings,
  type PersistedWorkspace,
} from "../lib/vaultStorage";

interface SettingsSyncViewProps {
  workspace: PersistedWorkspace;
  onUpdateSettings: (next: AppSettings) => void;
  onImportWorkspace: (next: PersistedWorkspace) => void;
}

export default function SettingsSyncView({
  workspace,
  onUpdateSettings,
  onImportWorkspace,
}: SettingsSyncViewProps) {
  const [backupText, setBackupText] = useState("");
  const [probePrompt, setProbePrompt] = useState("Stand: 2026-11-24T10:00 Fester System-Prompt");
  const [feedback, setFeedback] = useState("");
  const [edgeStatus, setEdgeStatus] = useState<string>("");
  const [probingEdge, setProbingEdge] = useState(false);

  const cacheAudit = useMemo(
    () =>
      auditPromptCache({
        model: "claude-opus-5-5",
        cache_control: { type: "ephemeral" },
        system: [{ type: "text", text: probePrompt, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: "execute" }],
      }),
    [probePrompt]
  );

  const gsheetsPreview = useMemo(
    () =>
      exportWealthToGSheetsTsv({
        monthlyIncomeEur: 2400,
        fixedCostsEur: 1550,
        debtBalanceEur: 2800,
        debtAprPct: 11.5,
        debtMinEur: 120,
        targetFreeCashflowEur: 950,
        maxLossEur: 300,
        weeklyHours: 8,
        strategy: "avalanche",
      }),
    []
  );

  const s = workspace.settings;
  const effectiveEdgeUrl = (s.edgeBaseUrl || resolveDefaultEdgeBaseUrl()).replace(/\/$/, "");

  const handleProbeEdge = async () => {
    if (!effectiveEdgeUrl) {
      setEdgeStatus("Bitte Cloudflare Edge URL eintragen.");
      return;
    }
    setProbingEdge(true);
    try {
      const headers: Record<string, string> = {
        "X-Oracle-Workspace": s.edgeWorkspaceId || "global-genesis-arena",
      };
      if (s.edgeAuthToken) {
        headers["X-Oracle-Token"] = s.edgeAuthToken;
      }
      const healthRes = await fetch(`${effectiveEdgeUrl}/api/health`);
      const health = (await healthRes.json()) as {
        status?: string;
        hardened?: boolean;
        secretConfigured?: boolean;
        providers?: string[];
      };

      const arenaRes = await fetch(`${effectiveEdgeUrl}/api/arena/state`, { headers });
      if (arenaRes.status === 401) {
        setEdgeStatus(
          `🔒 Edge aktiv & geschützt (${health.providers?.length ?? 0} APIs) — X-Oracle-Token zum Lesen/Schreiben eintragen.`
        );
        return;
      }
      const arena = (await arenaRes.json()) as {
        arenaId?: string;
        totalRuns?: number;
      };
      setEdgeStatus(
        `✅ Edge OK (${health.hardened ? "Hardened" : "Standard"}${
          health.secretConfigured ? " · Secret aktiv" : ""
        }) · Shard ${arena.arenaId ?? "n/a"} (${arena.totalRuns ?? 0} Läufe)`
      );
    } catch (err) {
      setEdgeStatus(`⚠️ Edge nicht erreichbar: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setProbingEdge(false);
    }
  };

  const handleSyncArena = async () => {
    if (!effectiveEdgeUrl) {
      setEdgeStatus("Bitte Cloudflare Edge URL eintragen.");
      return;
    }
    setProbingEdge(true);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "X-Oracle-Workspace": s.edgeWorkspaceId || "global-genesis-arena",
      };
      if (s.edgeAuthToken) {
        headers["X-Oracle-Token"] = s.edgeAuthToken;
      }
      const topGenome = workspace.genomes[0];
      const res = await fetch(`${effectiveEdgeUrl}/api/arena/record`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          genomeCount: workspace.genomes.length,
          topGenomeId: topGenome?.id ?? "none",
          topFitness: topGenome?.fitness ?? 0,
          syncedAt: new Date().toISOString(),
        }),
      });
      const body = (await res.json()) as { ok?: boolean; totalRuns?: number; error?: string };
      if (!res.ok || !body.ok) {
        setEdgeStatus(`⚠️ Arena-Sync abgelehnt (${res.status}): ${body.error ?? "Fehler"}`);
      } else {
        setEdgeStatus(`✅ Snapshot in EvoArenaDO gespeichert (Lauf #${body.totalRuns})`);
      }
    } catch (err) {
      setEdgeStatus(`⚠️ Sync fehlgeschlagen: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setProbingEdge(false);
    }
  };

  const handleExport = () => {
    const json = exportWorkspaceJson(workspace);
    setBackupText(json);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `oracle-2035-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback("Backup-JSON heruntergeladen (ohne geheime Keys).");
  };

  const handleImport = () => {
    try {
      const parsed = parseImportedWorkspace(backupText);
      onImportWorkspace(parsed);
      setFeedback("Workspace erfolgreich wiederhergestellt.");
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="space-y-3 pb-4">
      <div className="glass-panel rounded-2xl p-3 space-y-2.5">
        <div className="text-[11px] font-mono text-teal flex items-center gap-1.5">
          <Cloud className="w-3.5 h-3.5" /> CLOUDFLARE EDGE PROXY & EVO-ARENA DO
        </div>
        <label className="block text-[11px] text-slate-400">
          Cloudflare Edge Worker URL (Science Proxy & EvoArenaDO)
          <input
            value={s.edgeBaseUrl}
            onChange={(e) => onUpdateSettings({ ...s, edgeBaseUrl: e.target.value })}
            placeholder="https://oracle-2035-edge.<subdomain>.workers.dev"
            className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100"
          />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-[11px] text-slate-400">
            Edge Security Token (X-Oracle-Token)
            <input
              type="password"
              value={s.edgeAuthToken}
              onChange={(e) => onUpdateSettings({ ...s, edgeAuthToken: e.target.value })}
              placeholder="ORACLE_EDGE_SECRET"
              className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100"
            />
          </label>
          <label className="block text-[11px] text-slate-400">
            Isolierter Arena-Shard
            <input
              value={s.edgeWorkspaceId ?? ""}
              onChange={(e) => onUpdateSettings({ ...s, edgeWorkspaceId: e.target.value })}
              placeholder="ws_..."
              className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-slate-100"
            />
          </label>
        </div>
        <div className="flex gap-2 pt-0.5">
          <button
            type="button"
            disabled={probingEdge}
            onClick={handleProbeEdge}
            className="flex-1 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-100 text-xs flex items-center justify-center gap-1 disabled:opacity-50"
          >
            <Activity className="w-3.5 h-3.5 text-teal" /> Edge prüfen
          </button>
          <button
            type="button"
            disabled={probingEdge}
            onClick={handleSyncArena}
            className="flex-1 py-1.5 rounded-xl bg-teal/20 border border-teal/40 text-teal text-xs flex items-center justify-center gap-1 disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Arena-Sync
          </button>
        </div>
        {edgeStatus && <div className="text-[11px] font-mono text-slate-200">{edgeStatus}</div>}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <label className="block text-[11px] text-slate-400">
            Firebase Projekt-ID
            <input
              value={s.firebaseProjectId}
              onChange={(e) => onUpdateSettings({ ...s, firebaseProjectId: e.target.value })}
              placeholder="optional"
              className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100"
            />
          </label>
          <label className="block text-[11px] text-slate-400">
            Linear API Token (nur lokal)
            <input
              type="password"
              value={s.linearApiKey}
              onChange={(e) => onUpdateSettings({ ...s, linearApiKey: e.target.value })}
              placeholder="lin_api_..."
              className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100"
            />
          </label>
        </div>
        <label className="flex items-center justify-between gap-3 text-xs text-slate-200 pt-1.5 border-t border-slate-800/80">
          <div>
            <div className="font-medium text-white">Online-Anreicherung (PubChem / OpenAlex)</div>
            <div className="text-[10px] text-slate-400">
              Wenn aus, sendet ORACLE 2035 keinerlei Suchbegriffe ins Netz und nutzt nur Offline-Referenzdaten.
            </div>
          </div>
          <input
            type="checkbox"
            checked={s.onlineEnrichmentEnabled}
            onChange={(e) => onUpdateSettings({ ...s, onlineEnrichmentEnabled: e.target.checked })}
            className="accent-teal shrink-0"
          />
        </label>
        <label className="flex items-center justify-between text-xs text-slate-300 pt-1">
          <span>Android Haptik bei Ziel / Falle</span>
          <input
            type="checkbox"
            checked={s.hapticsEnabled}
            onChange={(e) => onUpdateSettings({ ...s, hapticsEnabled: e.target.checked })}
            className="accent-teal"
          />
        </label>
      </div>

      {/* Prompt-Cache-Guard */}
      <div className="glass-panel rounded-2xl p-3 space-y-2">
        <div className="text-[11px] font-mono text-teal flex items-center gap-1.5">
          <Shield className="w-3.5 h-3.5" /> PROMPT-CACHE-GUARD (PCC LIVE LINT)
        </div>
        <textarea
          rows={2}
          value={probePrompt}
          onChange={(e) => setProbePrompt(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200"
        />
        <div className="space-y-1">
          {cacheAudit.findings.map((f, i) => (
            <div
              key={i}
              className={`text-[11px] font-mono ${
                f.level === "ERROR" ? "text-rose-400" : f.level === "WARN" ? "text-amber-300" : "text-teal"
              }`}
            >
              [{f.level}] {f.msg}
            </div>
          ))}
        </div>
      </div>

      {/* pce-neon Backup & Google Sheets TSV */}
      <div className="glass-panel rounded-2xl p-3 space-y-2">
        <div className="text-[11px] font-mono text-slate-400">LOKALES BACKUP & GOOGLE SHEETS TSV</div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="flex-1 py-2 rounded-xl bg-teal text-slate-950 font-semibold text-xs flex items-center justify-center gap-1"
          >
            <Download className="w-3.5 h-3.5" /> Backup Export
          </button>
          <button
            type="button"
            onClick={handleImport}
            className="flex-1 py-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 text-xs flex items-center justify-center gap-1"
          >
            <Upload className="w-3.5 h-3.5" /> Import JSON
          </button>
        </div>
        <textarea
          rows={3}
          value={backupText}
          onChange={(e) => setBackupText(e.target.value)}
          placeholder="Backup-JSON hier einfügen zum Wiederherstellen..."
          className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-[10px] font-mono text-slate-300"
        />
        {feedback && <div className="text-xs text-emerald-300 font-mono">{feedback}</div>}
        <pre className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-[10px] font-mono text-slate-400 overflow-x-auto">
          {gsheetsPreview}
        </pre>
      </div>
    </div>
  );
}
