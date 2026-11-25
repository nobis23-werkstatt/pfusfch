import React, { useEffect, useMemo, useRef, useState } from "react";
import type { FrontierNodeSnapshot } from "@oracle/core";

interface SwarmCanvasProps {
  nodes: FrontierNodeSnapshot[];
  running: boolean;
  godMode?: boolean;
  onSelectNode?: (node: FrontierNodeSnapshot) => void;
}

interface PositionedNode {
  node: FrontierNodeSnapshot;
  x: number;
  y: number;
}

export default function SwarmCanvas({ nodes, running, godMode = false, onSelectNode }: SwarmCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selected, setSelected] = useState<FrontierNodeSnapshot | null>(null);
  const [zoom, setZoom] = useState(1);

  const layout = useMemo<PositionedNode[]>(() => {
    const byDepth = new Map<number, FrontierNodeSnapshot[]>();
    for (const n of nodes.slice(0, 320)) {
      const list = byDepth.get(n.depth) ?? [];
      list.push(n);
      byDepth.set(n.depth, list);
    }
    const maxDepth = Math.max(1, ...byDepth.keys());
    const out: PositionedNode[] = [];
    for (const [d, list] of byDepth.entries()) {
      const y = 36 + (d / Math.max(1, maxDepth)) * 188;
      list.forEach((node, idx) => {
        const spread = (idx + 1) / (list.length + 1);
        out.push({ node, x: 24 + spread * 312, y });
      });
    }
    return out;
  }, [nodes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let tick = 0;
    const byId = new Map(layout.map((p) => [p.node.id, p]));

    const draw = () => {
      tick += running ? 0.09 : 0.025;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-w / 2, -h / 2);

      // Grid (gold-violet tint in Ω P=NP God-Mode)
      ctx.strokeStyle = godMode ? "rgba(245,158,11,0.09)" : "rgba(0,255,229,0.06)";
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }

      for (const p of layout) {
        if (!p.node.parentId) continue;
        const parent = byId.get(p.node.parentId);
        if (!parent) continue;
        ctx.beginPath();
        ctx.moveTo(parent.x, parent.y);
        ctx.lineTo(p.x, p.y);
        ctx.strokeStyle =
          p.node.kind === "goal"
            ? godMode
              ? "rgba(250,204,21,0.95)"
              : "rgba(16,185,129,0.85)"
            : p.node.kind === "trap"
            ? "rgba(244,63,94,0.45)"
            : p.node.kind === "decoy"
            ? "rgba(245,158,11,0.5)"
            : godMode
            ? "rgba(217,70,239,0.35)"
            : "rgba(0,255,229,0.22)";
        ctx.lineWidth = p.node.kind === "goal" ? (godMode ? 3.2 : 2.4) : 1;
        ctx.stroke();
      }

      for (let i = 0; i < layout.length; i++) {
        const p = layout[i];
        const pulse = Math.sin(tick + i * 0.6) * (running ? 1.5 : 0.5);
        const r = (p.node.kind === "goal" ? 6.5 : p.node.kind === "explore" ? 3.5 : 5) + pulse * 0.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(2, r), 0, Math.PI * 2);
        ctx.fillStyle =
          p.node.kind === "goal"
            ? godMode
              ? "#facc15"
              : "#10b981"
            : p.node.kind === "trap"
            ? "#f43f5e"
            : p.node.kind === "decoy"
            ? "#f59e0b"
            : godMode
            ? "#e879f9"
            : "#00ffe5";
        ctx.fill();
        if (selected?.id === p.node.id) {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }
      ctx.restore();
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [layout, running, zoom, selected, godMode]);

  const handleTap = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || layout.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    let closest: PositionedNode | null = null;
    let bestDist = 28;
    for (const p of layout) {
      const dist = Math.hypot(p.x - cx, p.y - cy);
      if (dist < bestDist) {
        bestDist = dist;
        closest = p;
      }
    }
    if (closest) {
      setSelected(closest.node);
      onSelectNode?.(closest.node);
    }
  };

  return (
    <div className="glass-panel rounded-2xl p-3 relative overflow-hidden">
      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
        <span className={`font-mono ${godMode ? "text-amber-300" : "text-teal"}`}>
          {godMode ? `Ω WITNESS COLLAPSE (${nodes.length})` : `SWARM BFS GRAPH (${nodes.length} Knoten)`}
        </span>
        <div className="flex items-center gap-2">
          <span className={godMode ? "text-yellow-300" : "text-emerald-400"}>● Ziel</span>
          <span className="text-rose-400">● Falle</span>
          <span className="text-amber-400">● Köder</span>
          <button
            type="button"
            onClick={() => setZoom((z) => (z > 1.3 ? 1 : Number((z + 0.25).toFixed(2))))}
            className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700"
          >
            {zoom}×
          </button>
        </div>
      </div>
      <canvas
        ref={canvasRef}
        width={360}
        height={240}
        onClick={handleTap}
        className="w-full h-44 rounded-xl bg-[#040710] cursor-crosshair touch-manipulation"
      />
      {selected && (
        <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700 text-xs flex justify-between items-center gap-2">
          <div className="truncate">
            <span className="uppercase font-mono text-[10px] mr-1.5 text-teal">[{selected.kind}]</span>
            <span className="text-slate-200">{selected.action ?? "START"}: {selected.label}</span>
          </div>
          <span className="text-[10px] font-mono text-slate-400">d={selected.depth}</span>
        </div>
      )}
    </div>
  );
}
