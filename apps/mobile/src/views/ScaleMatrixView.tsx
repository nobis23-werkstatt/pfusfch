import React, { useMemo, useState } from "react";
import { buildScaleWavePlan, decomposeScaleFactor, detectPrimaryBottleneck, type AxisMeasurement } from "@oracle/core";
import { toLinearIssuesJson } from "@oracle/cartridges";
import { Copy, Layers, Zap } from "lucide-react";

interface ScaleMatrixViewProps {
  totalNodesEvaluated: number;
  genomeCount: number;
}

export default function ScaleMatrixView({ totalNodesEvaluated, genomeCount }: ScaleMatrixViewProps) {
  const [targetFactor, setTargetFactor] = useState(12);
  const [projectName, setProjectName] = useState("ORACLE // 2035");
  const [copiedLinear, setCopiedLinear] = useState(false);

  const stages = useMemo(() => decomposeScaleFactor(targetFactor), [targetFactor]);
  const waves = useMemo(() => buildScaleWavePlan(targetFactor, projectName, false), [targetFactor, projectName]);

  const axes: AxisMeasurement[] = useMemo(
    () => [
      { axis: "Umfang", metric: "Cartridges & Spezies", currentValue: 5 + 6, targetValue: 12, unit: "", source: "live" },
      { axis: "Tragfaehigkeit", metric: "Worker BFS Knoten", currentValue: Math.max(15000, totalNodesEvaluated), targetValue: 5000 * targetFactor, unit: "", source: "worker" },
      { axis: "Effizienz", metric: "0-Token Evolutionen", currentValue: genomeCount, targetValue: Math.max(6, targetFactor), unit: "", source: "evo-lab" },
      { axis: "Absicherung", metric: "Kalibrierungs-Suites", currentValue: 24, targetValue: Math.max(12, targetFactor * 2), unit: "", source: "vitest" },
      { axis: "Struktur", metric: "Einheits-Protokoll", currentValue: 1, targetValue: 1, unit: "x", source: "core" },
    ],
    [totalNodesEvaluated, genomeCount, targetFactor]
  );

  const bottleneck = useMemo(() => detectPrimaryBottleneck(axes), [axes]);

  const linearJson = useMemo(
    () =>
      toLinearIssuesJson({
        name: projectName,
        targetFactor,
        hasWorkerOffload: true,
        hasTests: true,
        usesSharedProtocol: true,
        hasStableCachePrefix: true,
        maxFileLines: 320,
      }),
    [projectName, targetFactor]
  );

  const handleCopyLinear = async () => {
    try {
      await navigator.clipboard.writeText(linearJson);
      setCopiedLinear(true);
      setTimeout(() => setCopiedLinear(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-3 pb-4">
      <div className="glass-panel rounded-2xl p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono text-teal uppercase">SCALE-IT ENGINE · REGEL 0</div>
            <h2 className="text-sm font-semibold text-white">Faktor ×{targetFactor} Stufenrechner</h2>
          </div>
          <span className="px-2.5 py-1 rounded-xl bg-teal/15 border border-teal/40 font-mono text-xs text-teal">
            {stages.map((s) => `×${s}`).join(" → ")}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="range"
            min={2}
            max={24}
            value={targetFactor}
            onChange={(e) => setTargetFactor(Number(e.target.value))}
            className="flex-1 accent-teal"
          />
          <input
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            className="w-36 px-2 py-1 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200"
          />
        </div>

        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-2.5 text-xs space-y-0.5">
          <div className="font-mono text-[10px] text-amber-300 flex items-center gap-1">
            <Zap className="w-3.5 h-3.5" /> PRIMÄRER ENGPASS ({bottleneck.primaryAxis} · {bottleneck.severity})
          </div>
          <div className="text-slate-200">{bottleneck.reason}</div>
          <div className="text-slate-400 text-[11px]">{bottleneck.remediation}</div>
        </div>
      </div>

      {/* 5-Axis Table */}
      <div className="glass-panel rounded-2xl p-3 space-y-2">
        <div className="text-[11px] font-mono text-slate-400">5-ACHSEN-RADAR</div>
        {axes.map((a) => {
          const pct = Math.min(100, Math.round((a.currentValue / Math.max(1, a.targetValue)) * 100));
          return (
            <div key={a.axis} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-200">{a.axis} <span className="text-slate-500">({a.metric})</span></span>
                <span className="font-mono text-teal">{a.currentValue}/{a.targetValue}{a.unit}</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-teal to-cyan-400" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Waves & Linear Export */}
      <div className="glass-panel rounded-2xl p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
            <Layers className="w-3.5 h-3.5 text-teal" /> WELLENPLAN ({waves.length} Wellen) & LINEAR EXPORT
          </span>
          <button
            type="button"
            onClick={handleCopyLinear}
            className="px-2.5 py-1 rounded-lg bg-slate-800 border border-teal/30 text-teal text-[11px] font-mono flex items-center gap-1"
          >
            <Copy className="w-3 h-3" /> {copiedLinear ? "Kopiert" : "Linear JSON"}
          </button>
        </div>
        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
          {waves.slice(0, 8).map((w, i) => (
            <div key={i} className="p-2 rounded-xl bg-slate-950/80 border border-slate-800 text-xs">
              <div className="font-mono text-[10px] text-teal">Stufe {w.stage} · {w.wave}</div>
              <div className="text-slate-200">{w.goal}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
