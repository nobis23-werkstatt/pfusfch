import React, { useRef } from "react";
import { Cpu, ShieldCheck, Sparkles } from "lucide-react";

interface HeaderProps {
  activeTabLabel: string;
  vaultHealthy: boolean;
  totalNodesEvaluated: number;
  autoEnabled: boolean;
  godMode: boolean;
  versionLabel: string;
  onToggleAuto: () => void;
  onUnlockGodMode: () => void;
}

export default function Header({
  activeTabLabel,
  vaultHealthy,
  totalNodesEvaluated,
  autoEnabled,
  godMode,
  versionLabel,
  onToggleAuto,
  onUnlockGodMode,
}: HeaderProps) {
  const tapTimesRef = useRef<number[]>([]);

  const handleSecretTap = () => {
    const now = Date.now();
    tapTimesRef.current = [...tapTimesRef.current.filter((t) => now - t < 3000), now];
    if (tapTimesRef.current.length >= 5) {
      tapTimesRef.current = [];
      onUnlockGodMode();
    }
  };

  return (
    <header className="glass-panel safe-top px-3.5 pb-2.5 flex items-center justify-between border-b border-slate-800/80 z-20">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleSecretTap}
          title="ORACLE // 2035"
          className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-all ${
            godMode
              ? "bg-gradient-to-br from-amber-400/40 to-magenta/40 border-amber-400 shadow-[0_0_18px_rgba(245,158,11,0.5)]"
              : "bg-gradient-to-br from-teal/30 to-magenta/30 border-teal/40 shadow-neon"
          }`}
        >
          <Sparkles className={`w-4 h-4 ${godMode ? "text-amber-300" : "text-teal"}`} />
        </button>
        <div>
          <div className="text-xs font-mono tracking-wider font-semibold flex items-center gap-1.5">
            <span className={godMode ? "text-amber-300" : "text-teal"}>
              {godMode ? "Ω P=NP // 2035" : "ORACLE // 2035"}
            </span>
            <span className="text-[10px] text-slate-400">v{versionLabel}</span>
          </div>
          <div className="text-[10px] text-slate-400 truncate max-w-[140px]">{activeTabLabel}</div>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleAuto}
          className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border flex items-center gap-1 transition ${
            autoEnabled
              ? "bg-teal/25 border-teal text-teal shadow-neon animate-pulse"
              : "bg-slate-900 border-slate-700 text-slate-300"
          }`}
        >
          <Cpu className="w-3 h-3" />
          AUTO
        </button>
        <span className="px-1.5 py-0.5 rounded-full bg-slate-900/90 border border-slate-700 text-[10px] font-mono text-slate-300">
          {totalNodesEvaluated >= 1000
            ? `${(totalNodesEvaluated / 1000).toFixed(1)}k`
            : totalNodesEvaluated}
        </span>
        <span
          className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-mono border ${
            vaultHealthy
              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
              : "bg-rose-500/20 border-rose-500/50 text-rose-300"
          }`}
        >
          <ShieldCheck className="w-3 h-3" />
        </span>
      </div>
    </header>
  );
}
