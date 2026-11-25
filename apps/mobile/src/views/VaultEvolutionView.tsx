import React, { useEffect, useMemo, useState } from "react";
import { SelfImproveVault, type RunOutcome, type SkillVaultState } from "@oracle/core";
import { History, RotateCcw, ShieldCheck, Wrench } from "lucide-react";

interface VaultEvolutionViewProps {
  vaults: Record<string, SkillVaultState>;
  pendingNote?: { summary: string; outcome: RunOutcome } | null;
  onConsumePendingNote: () => void;
  onUpdateVault: (skillId: string, nextState: SkillVaultState) => void;
}

export default function VaultEvolutionView({
  vaults,
  pendingNote,
  onConsumePendingNote,
  onUpdateVault,
}: VaultEvolutionViewProps) {
  const skillIds = Object.keys(vaults);
  const [selectedSkill, setSelectedSkill] = useState(skillIds[0] ?? "oracle-first-exploration");
  const [outcome, setOutcome] = useState<RunOutcome>("partial");
  const [task, setTask] = useState("");
  const [friction, setFriction] = useState("");
  const [ruleEdit, setRuleEdit] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [integrityOk, setIntegrityOk] = useState(true);

  useEffect(() => {
    if (pendingNote) {
      setOutcome(pendingNote.outcome);
      setTask(pendingNote.summary);
      setFriction(pendingNote.outcome === "ok" ? "" : "Gegenprobe zeigte Schwellen-Reibung");
      onConsumePendingNote();
    }
  }, [pendingNote, onConsumePendingNote]);

  const currentVaultState = vaults[selectedSkill];
  const vaultObj = useMemo(
    () => (currentVaultState ? SelfImproveVault.fromState(currentVaultState) : null),
    [currentVaultState]
  );

  useEffect(() => {
    if (!vaultObj) return;
    vaultObj.checkIntegrity().then((r) => setIntegrityOk(r.ok));
  }, [vaultObj]);

  const trend = useMemo(() => vaultObj?.evaluateTrend(), [vaultObj]);

  const handleLogAndImprove = async () => {
    if (!vaultObj || !task.trim()) return;
    try {
      const frictions = friction.trim() ? [friction.trim()] : [];
      const run = vaultObj.logRun(outcome, task.trim(), frictions);

      if (frictions.length > 0 && ruleEdit.trim()) {
        vaultObj.snapshot();
        const nextContent = `${vaultObj.exportState().content}\n- [Run ${run.id}]: ${ruleEdit.trim()}`;
        const nextVer = await vaultObj.bump(run.id, nextContent, ruleEdit.trim());
        setStatusMsg(`Lauf ${run.id} geloggt + Skill auf v${nextVer} gehärtet.`);
      } else {
        setStatusMsg(`Lauf ${run.id} (${outcome}) im SHA-256 Vault protokolliert.`);
      }

      const check = await vaultObj.checkIntegrity();
      setIntegrityOk(check.ok);
      onUpdateVault(selectedSkill, vaultObj.exportState());
      setTask("");
      setFriction("");
      setRuleEdit("");
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : String(e));
    }
  };

  const handleRevert = async () => {
    if (!vaultObj) return;
    try {
      const ver = await vaultObj.revert();
      onUpdateVault(selectedSkill, vaultObj.exportState());
      setStatusMsg(`Rollback auf vorherigen Snapshot als v${ver} ausgeführt.`);
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : String(e));
    }
  };

  if (!currentVaultState || !vaultObj) return null;

  return (
    <div className="space-y-3 pb-4">
      {/* Skill Selector */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {skillIds.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setSelectedSkill(id)}
            className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-mono border ${
              selectedSkill === id ? "bg-teal/20 border-teal text-teal" : "bg-slate-900 border-slate-800 text-slate-400"
            }`}
          >
            {id}
          </button>
        ))}
      </div>

      {/* Integrity & Trend Header */}
      <div className="glass-panel rounded-2xl p-3 space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-white">
              {selectedSkill} <span className="font-mono text-teal">v{vaultObj.currentVersion()}</span>
            </div>
            <div className="text-[10px] font-mono text-slate-400">
              SHA: {currentVaultState.approvedSha256.slice(0, 16)}…
            </div>
          </div>
          <span
            className={`px-2 py-1 rounded-lg text-[10px] font-mono flex items-center gap-1 border ${
              integrityOk
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                : "bg-rose-500/20 border-rose-500/50 text-rose-300"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {integrityOk ? "Invarianten Intakt" : "Check Fehler"}
          </span>
        </div>

        {trend?.regression && (
          <div className="p-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 flex items-center justify-between">
            <span>{trend.reason}</span>
            <button
              type="button"
              onClick={handleRevert}
              className="px-2 py-1 rounded bg-rose-500 text-white text-[10px] font-mono"
            >
              Auto-Revert
            </button>
          </div>
        )}
      </div>

      {/* Counter-Probe Logger */}
      <div className="glass-panel rounded-2xl p-3 space-y-2">
        <div className="text-[11px] font-mono text-teal flex items-center gap-1.5">
          <Wrench className="w-3.5 h-3.5" /> GEGENPROBE & SELBSTVERBESSERUNG LOGGEN
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-xs">
          {(["ok", "partial", "fail"] as RunOutcome[]).map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => setOutcome(o)}
              className={`py-1.5 rounded-lg font-mono uppercase border ${
                outcome === o ? "bg-teal/20 border-teal text-teal" : "bg-slate-900 border-slate-800 text-slate-400"
              }`}
            >
              {o}
            </button>
          ))}
        </div>

        <input
          value={task}
          onChange={(e) => setTask(e.target.value)}
          placeholder="Was wurde im Echtsystem gegengeprüft?"
          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100"
        />
        <input
          value={friction}
          onChange={(e) => setFriction(e.target.value)}
          placeholder="Reibungspunkt (leer lassen falls kein Befund)..."
          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100"
        />
        <input
          value={ruleEdit}
          onChange={(e) => setRuleEdit(e.target.value)}
          placeholder="Optionale 1-Satz Regel-Schärfung (nur bei Reibung)..."
          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100"
        />

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleLogAndImprove}
            className="flex-1 py-2 rounded-xl bg-teal text-slate-950 font-semibold text-xs"
          >
            Protokollieren & SHA-Bump
          </button>
          <button
            type="button"
            disabled={currentVaultState.changelog.length === 0}
            onClick={handleRevert}
            className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-300 disabled:opacity-40 flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Revert
          </button>
        </div>

        {statusMsg && <div className="text-xs text-emerald-300 font-mono">{statusMsg}</div>}
      </div>

      {/* Changelog & Runs */}
      <div className="glass-panel rounded-2xl p-3 space-y-1.5">
        <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
          <History className="w-3.5 h-3.5" /> HISTORIE ({currentVaultState.runs.length} Läufe · {currentVaultState.changelog.length} Änderungen)
        </div>
        {currentVaultState.changelog.slice().reverse().map((c, idx) => (
          <div key={idx} className="text-xs text-slate-300 bg-slate-950/70 rounded-lg p-2 border border-slate-800">
            <span className="font-mono text-teal">v{c.version}</span> ({c.runId}): {c.change}
          </div>
        ))}
        {currentVaultState.runs.slice().reverse().slice(0, 5).map((r) => (
          <div key={r.id} className="text-[11px] text-slate-400 flex justify-between font-mono">
            <span className="truncate">{r.id} [{r.outcome}] {r.task}</span>
            <span>v{r.version}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
