import React, { useEffect, useMemo, useRef, useState } from "react";
import { computeCnsMpoHeuristic, computeLipinskiPassCount, type Atom3D, type BioChemEntity } from "@oracle/cartridges";

interface MoleculeViewer3DProps {
  entity: BioChemEntity;
}

const ELEMENT_COLORS: Record<string, string> = {
  C: "#94a3b8",
  N: "#38bdf8",
  O: "#f43f5e",
  S: "#facc15",
  H: "#f8fafc",
};

function plddtColor(score?: number): string {
  if (score === undefined) return "#38bdf8";
  if (score >= 90) return "#2563eb"; // AlphaFold Very High (Blue)
  if (score >= 70) return "#06b6d4"; // Confident (Cyan)
  if (score >= 50) return "#f59e0b"; // Low (Amber)
  return "#ef4444"; // Very low (Red)
}

function projectAtom(a: Atom3D, rx: number, ry: number, scale: number, cx: number, cy: number) {
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const x1 = a.x * cosY - a.z * sinY;
  const z1 = a.x * sinY + a.z * cosY;

  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const y2 = a.y * cosX - z1 * sinX;
  const z2 = a.y * sinX + z1 * cosX;

  const perspective = 16 / (16 - z2);
  return {
    sx: cx + x1 * scale * perspective,
    sy: cy + y2 * scale * perspective,
    z: z2,
    scale: perspective,
  };
}

export default function MoleculeViewer3D({ entity }: MoleculeViewer3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rot, setRot] = useState({ x: 0.4, y: 0.6 });
  const [autoSpin, setAutoSpin] = useState(true);
  const [colorByPlddt, setColorByPlddt] = useState(!!entity.uniprotId);
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const mpo = useMemo(() => computeCnsMpoHeuristic(entity), [entity]);
  const lipinski = useMemo(() => computeLipinskiPassCount(entity), [entity]);

  useEffect(() => {
    setColorByPlddt(!!entity.uniprotId);
  }, [entity.uniprotId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let ry = rot.y;

    const render = () => {
      if (autoSpin && !dragRef.current) {
        ry += 0.012;
      }
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const projected = entity.atoms.map((a, idx) => ({
        idx,
        atom: a,
        ...projectAtom(a, rot.x, ry, 28, w / 2, h / 2),
      }));

      // Draw bonds
      ctx.lineWidth = 2.2;
      for (const [i, j] of entity.bonds) {
        const a = projected[i];
        const b = projected[j];
        if (!a || !b) continue;
        ctx.strokeStyle = "rgba(148, 163, 184, 0.55)";
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();
      }

      // Depth-sorted spheres
      const sorted = [...projected].sort((a, b) => a.z - b.z);
      for (const p of sorted) {
        const radius = Math.max(4, (p.atom.el === "C" ? 8 : 9.5) * p.scale);
        const baseColor = colorByPlddt
          ? plddtColor(p.atom.plddt ?? entity.plddtMean)
          : ELEMENT_COLORS[p.atom.el] ?? "#00ffe5";

        const grad = ctx.createRadialGradient(p.sx - radius * 0.3, p.sy - radius * 0.3, 1, p.sx, p.sy, radius);
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(0.35, baseColor);
        grad.addColorStop(1, "#020617");

        ctx.beginPath();
        ctx.arc(p.sx, p.sy, radius, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [entity, rot.x, rot.y, autoSpin, colorByPlddt]);

  return (
    <div className="glass-panel rounded-2xl p-3 space-y-2">
      <div className="flex items-center justify-between text-xs">
        <div>
          <span className="font-semibold text-teal">{entity.name}</span>
          <span className="ml-2 font-mono text-[10px] text-slate-400">{entity.formula}</span>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setColorByPlddt((v) => !v)}
            className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] text-slate-200"
          >
            {colorByPlddt ? "pLDDT" : "Element"}
          </button>
          <button
            type="button"
            onClick={() => setAutoSpin((s) => !s)}
            className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] text-slate-200"
          >
            {autoSpin ? "Pause" : "Spin"}
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={340}
        height={210}
        onPointerDown={(e) => {
          dragRef.current = { x: e.clientX, y: e.clientY };
          setAutoSpin(false);
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          const dx = e.clientX - dragRef.current.x;
          const dy = e.clientY - dragRef.current.y;
          dragRef.current = { x: e.clientX, y: e.clientY };
          setRot((prev) => ({ x: prev.x + dy * 0.012, y: prev.y + dx * 0.012 }));
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onPointerLeave={() => {
          dragRef.current = null;
        }}
        className="w-full h-44 rounded-xl bg-[#03060f] touch-none cursor-grab active:cursor-grabbing"
      />

      <div className="grid grid-cols-4 gap-1.5 text-[10px] font-mono text-center">
        <div className="bg-slate-900/80 rounded-lg py-1">MW {entity.mw}</div>
        <div className="bg-slate-900/80 rounded-lg py-1">TPSA {entity.tpsa}</div>
        <div className="bg-slate-900/80 rounded-lg py-1">pLDDT {entity.plddtMean}</div>
        <div className="bg-slate-900/80 rounded-lg py-1">Bio {entity.bioavailabilityPct}%</div>
      </div>

      <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono text-center">
        <div className="bg-teal/10 border border-teal/30 rounded-lg py-1 text-teal">
          MPO {mpo}/6
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-lg py-1 text-slate-200">
          Lipinski {lipinski}/4 · XLogP {entity.xLogP}
        </div>
        <div
          className={`rounded-lg py-1 border ${
            entity.painsAlerts.length === 0
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-rose-500/15 border-rose-500/40 text-rose-300"
          }`}
        >
          {entity.painsAlerts.length === 0 ? "0 PAINS" : `${entity.painsAlerts.length} PAINS`}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-400">
        <span className="truncate">SMILES: {entity.smiles}</span>
        <span className="shrink-0 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300">
          {entity.source === "live-api" ? "Live API" : "Offline"}
        </span>
      </div>
    </div>
  );
}
