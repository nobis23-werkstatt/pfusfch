import React, { useMemo, useState } from "react";
import { Share } from "@capacitor/share";
import {
  ALL_EXPORT_FORMATS,
  compileGenomeToFormat,
  computeStabilityMap,
  verifyInvariant,
  type EvoGenome,
  type ExportFormatId,
} from "@oracle/evo-lab";
import { Check, Copy, Lock, Share2 } from "lucide-react";

interface GenomeFoldViewerProps {
  genome: EvoGenome;
}

const BAND_COLORS: Record<string, string> = {
  "core-blue": "bg-blue-600/30 border-blue-400/60 text-blue-200",
  "stable-cyan": "bg-cyan-500/20 border-cyan-400/50 text-cyan-200",
  "mutable-amber": "bg-amber-500/20 border-amber-400/50 text-amber-200",
  "hotspot-red": "bg-rose-500/25 border-rose-400/60 text-rose-200",
};

export default function GenomeFoldViewer({ genome }: GenomeFoldViewerProps) {
  const [format, setFormat] = useState<ExportFormatId>("skill-md");
  const [copied, setCopied] = useState(false);

  const stability = useMemo(() => computeStabilityMap(genome), [genome]);
  const invCheck = useMemo(() => verifyInvariant(genome), [genome]);
  const compiled = useMemo(() => compileGenomeToFormat(genome, format), [genome, format]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(compiled);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        title: `${genome.name} (${format})`,
        text: compiled,
      });
    } catch {
      await handleCopy();
    }
  };

  return (
    <div className="glass-panel rounded-2xl p-3 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono uppercase bg-teal/15 text-teal border border-teal/40">
              {genome.species}
            </span>
            <h3 className="font-semibold text-sm text-white">{genome.name}</h3>
          </div>
          <p className="text-[11px] font-mono text-slate-400 mt-0.5">
            v{genome.version} · gen={genome.generation} · fit={genome.fitness} · tok={genome.tokenCost} · pLDDT={stability.meanConfidence}
          </p>
        </div>
        <div
          className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-mono ${
            invCheck.valid ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/40" : "bg-rose-500/20 text-rose-300"
          }`}
        >
          <Lock className="w-3 h-3" />
          {genome.invariantHash}
        </div>
      </div>

      {/* pLDDT-inspired Codon Ribbon */}
      <div className="space-y-1.5">
        <div className="text-[10px] uppercase tracking-wider text-slate-400 font-mono">
          Codon Fold Stability (pLDDT-Farbcode)
        </div>
        <div className="space-y-1">
          {genome.codons.map((c, idx) => {
            const band = stability.entries[idx]?.band ?? "stable-cyan";
            return (
              <div key={c.id} className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${BAND_COLORS[band]}`}>
                <span className="truncate">{c.text}</span>
                <span className="shrink-0 font-mono text-[10px]">
                  {c.tokenCost === 0 ? "0-TOK HOOK" : `${c.tokenCost}t`} · {c.stabilityScore}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 12-Format Compiler */}
      <div className="space-y-2 pt-1 border-t border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as ExportFormatId)}
            className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-200"
          >
            {ALL_EXPORT_FORMATS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleCopy}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs flex items-center gap-1 text-teal border border-teal/30"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? "OK" : "Copy"}
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs flex items-center gap-1 text-slate-200 border border-slate-700"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
        </div>
        <pre className="p-2.5 rounded-xl bg-[#03060f] border border-slate-800 text-[10px] font-mono text-slate-300 overflow-x-auto max-h-36">
          {compiled}
        </pre>
      </div>
    </div>
  );
}
