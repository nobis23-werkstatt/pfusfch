import React, { useMemo, useState } from "react";
import {
  ALL_SPECIES,
  crossoverGenomes,
  crystallizeEndosymbiosis,
  pruneGenome,
  speciateGenome,
  type ArtifactSpecies,
  type AutoEvolutionSnapshot,
  type EvoGenome,
  type GenerationSummary,
  type RecursiveEvolutionResult,
} from "@oracle/evo-lab";
import { Atom, Cpu, Dna, Flame, GitFork, Scissors, Shield } from "lucide-react";
import GenomeFoldViewer from "../components/GenomeFoldViewer";
import { pulseGoal, pulseTap } from "../lib/haptics";
import { runEvolutionInWorker } from "../workers/workerClient";

interface GenesisLabViewProps {
  genomes: EvoGenome[];
  hapticsEnabled: boolean;
  autoEnabled: boolean;
  godMode: boolean;
  autoSnapshot: AutoEvolutionSnapshot | null;
  onToggleAuto: () => void;
  onUpdateGenomes: (next: EvoGenome[]) => void;
  onNodesMeasured: (count: number) => void;
}

export default function GenesisLabView({
  genomes,
  hapticsEnabled,
  autoEnabled,
  godMode,
  autoSnapshot,
  onToggleAuto,
  onUpdateGenomes,
  onNodesMeasured,
}: GenesisLabViewProps) {
  const [speciesFilter, setSpeciesFilter] = useState<ArtifactSpecies | "all">("all");
  const [selectedId, setSelectedId] = useState<string>(genomes[0]?.id ?? "");
  const [mateId, setMateId] = useState<string>(genomes[2]?.id ?? genomes[0]?.id ?? "");
  const [evoRunning, setEvoRunning] = useState(false);
  const [roundsLog, setRoundsLog] = useState<GenerationSummary[]>([]);
  const [evoResult, setEvoResult] = useState<RecursiveEvolutionResult | null>(null);
  const [lastOpNote, setLastOpNote] = useState<string>("Wähle eine Lebensform & züchte zur nächsten Mutationsstufe.");

  const filtered = useMemo(
    () => (speciesFilter === "all" ? genomes : genomes.filter((g) => g.species === speciesFilter)),
    [genomes, speciesFilter]
  );

  const selected = useMemo(
    () => genomes.find((g) => g.id === selectedId) ?? filtered[0] ?? genomes[0],
    [genomes, selectedId, filtered]
  );

  const mate = useMemo(
    () => genomes.find((g) => g.id === mateId) ?? genomes.find((g) => g.id !== selected?.id) ?? selected,
    [genomes, mateId, selected]
  );

  const addMutant = (mutant: EvoGenome, note: string) => {
    if (hapticsEnabled) void pulseTap();
    onUpdateGenomes([mutant, ...genomes.filter((g) => g.id !== mutant.id)].slice(0, 18));
    setSelectedId(mutant.id);
    setLastOpNote(note);
  };

  const handleRunScale12 = async () => {
    if (hapticsEnabled) void pulseTap();
    setEvoRunning(true);
    setRoundsLog([]);
    try {
      const res = await runEvolutionInWorker({
        seeds: genomes.slice(0, 8),
        rounds: 12,
        populationSize: 10,
        maxArenaNodes: 1500,
        onRoundComplete: (sum) => setRoundsLog((prev) => [...prev, sum]),
      });
      setEvoResult(res);
      onUpdateGenomes(res.population);
      setSelectedId(res.champion.id);
      onNodesMeasured(res.totalCandidatesEvaluated * 45);
      setLastOpNote(
        `/scale-it -r 12 fertig: ${res.crystallizedCount} Hooks, Token -${Math.round(res.tokenReductionRatio * 100)}%, 0 Brüche.`
      );
      if (hapticsEnabled) void pulseGoal();
    } finally {
      setEvoRunning(false);
    }
  };

  return (
    <div className="space-y-3 pb-4">
      <div className="glass-panel rounded-2xl p-3 border border-magenta/30 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-widest text-magenta">
              GENESIS LAB · {godMode ? "Ω P=NP" : "/scale-it -r 12"}
            </div>
            <h2 className="text-sm font-semibold text-white truncate">
              6 Spezies × 6 Evolutionsformen
            </h2>
          </div>
          <div className="flex gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleAuto}
              className={`px-2.5 py-2 rounded-xl font-mono text-[11px] font-bold border flex items-center gap-1 ${
                autoEnabled ? "bg-teal/25 border-teal text-teal" : "bg-slate-900 border-slate-700 text-slate-300"
              }`}
            >
              <Cpu className="w-3.5 h-3.5" /> {autoEnabled ? "Auto AN" : "Auto-Evo"}
            </button>
            <button
              type="button"
              disabled={evoRunning}
              onClick={handleRunScale12}
              className="px-3 py-2 rounded-xl bg-gradient-to-r from-teal to-cyan-300 text-slate-950 font-bold text-xs flex items-center gap-1 shadow-neon disabled:opacity-50"
            >
              <Flame className="w-3.5 h-3.5" />
              {evoRunning ? `${roundsLog.length}/12` : "-r 12"}
            </button>
          </div>
        </div>

        <p className="text-xs text-slate-300">{lastOpNote}</p>

        {autoSnapshot && (
          <div className="grid grid-cols-3 gap-1.5 text-center font-mono text-[10px]">
            <div className="bg-slate-900 border border-teal/30 rounded-lg py-1 text-teal">
              Stand v{autoSnapshot.version}
            </div>
            <div className="bg-emerald-500/15 border border-emerald-500/30 rounded-lg py-1 text-emerald-300">
              ×{autoSnapshot.efficiencyMultiplier} Speed
            </div>
            <div className="bg-slate-900 border border-slate-700 rounded-lg py-1 text-slate-200">
              {autoSnapshot.verifiedUpgrades} Upgrades
            </div>
          </div>
        )}

        {roundsLog.length > 0 && (
          <div className="bg-slate-950/80 rounded-xl p-2 border border-slate-800 space-y-1.5">
            <div className="flex justify-between text-[10px] font-mono text-slate-400">
              <span>Runden: {roundsLog.length}/12</span>
              <span>Ø Token: {roundsLog.at(-1)?.avgTokenCost}</span>
              <span>Top Fit: {roundsLog.at(-1)?.bestFitness}</span>
            </div>
            <div className="flex items-end gap-1 h-12">
              {roundsLog.map((r) => (
                <div key={r.round} className="flex-1 flex flex-col items-center gap-0.5">
                  <div
                    className="w-full rounded-t bg-gradient-to-t from-teal/50 to-teal"
                    style={{ height: `${Math.max(12, Math.round(r.bestFitness * 44))}px` }}
                  />
                  <span className="text-[8px] font-mono text-slate-500">{r.round}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {evoResult && (
          <div className="grid grid-cols-3 gap-1.5 text-center font-mono text-[10px]">
            <div className="bg-emerald-500/15 border border-emerald-500/30 rounded-lg py-1.5 text-emerald-300">
              {evoResult.crystallizedCount} Hooks 0-Tok
            </div>
            <div className="bg-teal/15 border border-teal/30 rounded-lg py-1.5 text-teal">
              -{Math.round(evoResult.tokenReductionRatio * 100)}% Tokens
            </div>
            <div className="bg-slate-900 border border-slate-700 rounded-lg py-1.5 text-slate-200">
              {evoResult.invariantViolations} Brüche
            </div>
          </div>
        )}
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSpeciesFilter("all")}
          className={`shrink-0 px-2.5 py-1 rounded-xl text-[11px] font-mono border ${
            speciesFilter === "all" ? "bg-teal/20 border-teal text-teal" : "bg-slate-900 border-slate-800 text-slate-400"
          }`}
        >
          Alle ({genomes.length})
        </button>
        {ALL_SPECIES.map((sp) => (
          <button
            key={sp}
            type="button"
            onClick={() => setSpeciesFilter(sp)}
            className={`shrink-0 px-2.5 py-1 rounded-xl text-[11px] font-mono uppercase border ${
              speciesFilter === sp ? "bg-teal/20 border-teal text-teal" : "bg-slate-900 border-slate-800 text-slate-400"
            }`}
          >
            {sp}
          </button>
        ))}
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {filtered.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setSelectedId(g.id)}
            className={`shrink-0 px-2.5 py-1.5 rounded-xl border text-left ${
              selected?.id === g.id ? "bg-slate-800 border-teal text-white" : "bg-slate-900/80 border-slate-800 text-slate-400"
            }`}
          >
            <div className="text-[11px] font-semibold">{g.name}</div>
            <div className="text-[10px] font-mono text-teal">{g.species} · {g.tokenCost}t · f={g.fitness}</div>
          </button>
        ))}
      </div>

      {selected && (
        <div className="glass-panel rounded-2xl p-2.5 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
            <span>MUTATIONS-OPERATOREN</span>
            <select
              value={mate?.id ?? ""}
              onChange={(e) => setMateId(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-[10px] text-slate-200"
            >
              {genomes.map((g) => (
                <option key={g.id} value={g.id}>Partner: {g.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            <button type="button" onClick={() => addMutant(pruneGenome(selected), "Epigenetic Prune angewendet")} className="px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 flex items-center gap-1.5">
              <Scissors className="w-3.5 h-3.5 text-teal" /> Epigenetic Prune
            </button>
            <button type="button" onClick={() => { const r = crystallizeEndosymbiosis(selected); addMutant(r.mutated, `Endosymbiose: -${r.tokensSaved}t`); }} className="px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 flex items-center gap-1.5">
              <Atom className="w-3.5 h-3.5 text-cyan-400" /> Endosymbiose
            </button>
            <button type="button" onClick={() => { if (mate) addMutant(crossoverGenomes(selected, mate), "Chimera Crossover erzeugt"); }} className="px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 flex items-center gap-1.5">
              <Dna className="w-3.5 h-3.5 text-magenta" /> Chimera Crossover
            </button>
            <button type="button" onClick={() => { const r = speciateGenome(selected); if (r.coordinator) addMutant(r.coordinator, "Mitose → Workflow-DAG"); }} className="px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 flex items-center gap-1.5">
              <GitFork className="w-3.5 h-3.5 text-emerald-400" /> Mitose / Split
            </button>
          </div>
          {evoResult && evoResult.activePredators.length > 0 && (
            <div className="pt-1 border-t border-slate-800 text-[11px] text-rose-300 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Red-Team Räuber: {evoResult.activePredators.at(-1)?.title}</span>
            </div>
          )}
        </div>
      )}

      {selected && <GenomeFoldViewer genome={selected} />}
    </div>
  );
}
