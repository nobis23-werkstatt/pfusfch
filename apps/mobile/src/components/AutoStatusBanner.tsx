import React, { useState } from "react";
import type { AutoEvolutionSnapshot } from "@oracle/evo-lab";
import type { CartridgeComboCandidate } from "@oracle/cartridges";
import { Lock, Play, Sparkles, Square, Zap } from "lucide-react";
import { hasNativeLockService } from "../lib/autoDaemon";

interface AutoStatusBannerProps {
  enabled: boolean;
  godMode: boolean;
  snapshot: AutoEvolutionSnapshot | null;
  lastCombo: CartridgeComboCandidate | null;
  catchUpNotice: string | null;
  onToggleAuto: () => void;
  onDismissCatchUp: () => void;
}

export default function AutoStatusBanner({
  enabled,
  godMode,
  snapshot,
  lastCombo,
  catchUpNotice,
  onToggleAuto,
  onDismissCatchUp,
}: AutoStatusBannerProps) {
  const [showCert, setShowCert] = useState(false);
  const ver = snapshot?.version ?? "0.1.0";
  const mult = snapshot?.efficiencyMultiplier ?? 1;
  const cert = snapshot?.witnessCertificate;

  return (
    <div className="px-3 pt-2 space-y-1.5 z-10">
      <div
        className={`glass-panel rounded-2xl px-3 py-2 border transition-all ${
          godMode
            ? "border-amber-400/70 bg-gradient-to-r from-amber-500/15 via-slate-900/90 to-magenta/15 shadow-[0_0_24px_rgba(245,158,11,0.28)]"
            : enabled
            ? "border-teal/60 shadow-neon"
            : "border-slate-800"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className={`text-[11px] font-mono font-bold ${
                  godMode ? "text-amber-300" : "text-teal"
                }`}
              >
                v{ver}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-mono text-[10px]">
                ×{mult} Effizienz
              </span>
              {enabled && (
                <span className="flex items-center gap-0.5 text-[10px] font-mono text-cyan-300">
                  <Lock className="w-2.5 h-2.5" />
                  {hasNativeLockService() ? "WakeLock" : "Delta-Sync"}
                </span>
              )}
            </div>
            <div className="text-[10px] text-slate-400 truncate mt-0.5">
              {snapshot
                ? `${snapshot.verifiedUpgrades} Upgrades · ${snapshot.combinationsTested} Kombis · ${snapshot.lastBreakthrough}`
                : "Auto-Modus findet im Hintergrund & Sperrbildschirm bessere Kombinationen (v0.1.0 → v2.0.0+)"}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleAuto}
            className={`shrink-0 px-3 py-1.5 rounded-xl font-mono text-[11px] font-bold flex items-center gap-1 transition ${
              enabled
                ? "bg-rose-500/20 border border-rose-400/60 text-rose-200"
                : godMode
                ? "bg-amber-400 text-slate-950"
                : "bg-teal text-slate-950 shadow-neon"
            }`}
          >
            {enabled ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {enabled ? "STOP" : "AUTO"}
          </button>
        </div>

        {lastCombo && (
          <div className="mt-1.5 pt-1.5 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono text-slate-300 gap-2">
            <span className="truncate">
              <Zap className="w-3 h-3 inline text-teal mr-1" />
              {lastCombo.label} (Score {lastCombo.score} · +{lastCombo.efficiencyGainPct}%)
            </span>
            {godMode && cert && (
              <button
                type="button"
                onClick={() => setShowCert((v) => !v)}
                className="shrink-0 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200"
              >
                Ω P=NP
              </button>
            )}
          </div>
        )}

        {godMode && cert && showCert && (
          <div className="mt-1.5 p-2 rounded-xl bg-slate-950/90 border border-amber-400/40 text-[10px] font-mono text-amber-200 space-y-0.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 font-bold">
                <Sparkles className="w-3 h-3" /> {cert.mode}
              </span>
              <span>V(x,w*)={cert.verifiedInRealAdapter ? "1" : "0"}</span>
            </div>
            <div>
              Suchraum {cert.naiveSpaceSize.toLocaleString("de-DE")} → {cert.polynomialSteps} Schritte ({cert.collapseFactor}× Kollaps · {cert.satClausesSolved} SAT-Klauseln)
            </div>
          </div>
        )}
      </div>

      {catchUpNotice && (
        <div
          onClick={onDismissCatchUp}
          className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-[11px] font-mono text-emerald-200 flex items-center justify-between cursor-pointer"
        >
          <span>{catchUpNotice}</span>
          <span className="text-[10px] text-emerald-300 ml-2">OK</span>
        </div>
      )}
    </div>
  );
}
