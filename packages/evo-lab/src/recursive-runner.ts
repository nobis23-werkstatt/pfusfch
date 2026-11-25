import { hashGenome, type ArtifactSpecies, type EvoGenome } from "./genome.js";
import { verifyInvariant } from "./invariants.js";
import { BASE_PREDATORS, evolvePredators, type PredatorTrap } from "./operators/coevolution.js";
import { crossoverGenomes } from "./operators/crossover.js";
import { crystallizeEndosymbiosis } from "./operators/endosymbiosis.js";
import { pruneGenome } from "./operators/prune.js";
import { speciateGenome } from "./operators/speciation.js";
import { computeStabilityMap } from "./operators/stability-map.js";
import { evaluateGenomeInFunnel } from "./triage-funnel.js";

export interface GenerationSummary {
  round: number;
  bestGenomeId: string;
  bestSpecies: ArtifactSpecies;
  bestFitness: number;
  avgTokenCost: number;
  crystallizedInRound: number;
  predatorCount: number;
  reverted: boolean;
  candidatesEvaluated: number;
}

export interface RecursiveEvolutionConfig {
  seeds: EvoGenome[];
  rounds?: number;
  populationSize?: number;
  maxArenaNodes?: number;
  onRoundComplete?: (summary: GenerationSummary) => void;
}

export interface RecursiveEvolutionResult {
  roundsCompleted: number;
  population: EvoGenome[];
  champion: EvoGenome;
  history: GenerationSummary[];
  activePredators: PredatorTrap[];
  crystallizedCount: number;
  initialAvgTokens: number;
  finalAvgTokens: number;
  tokenReductionRatio: number;
  invariantViolations: number;
  totalCandidatesEvaluated: number;
  revertsTriggered: number;
  lineageEdges: Array<{ from: string; to: string; op: string; round: number }>;
}

/**
 * Executes `-r N` (default 12) co-evolutionary rounds across all 6 species and 6 operators
 * with genome deduplication, invariant sealing, predator rotation, and holdout regression revert.
 */
export async function runRecursiveEvolution(
  config: RecursiveEvolutionConfig
): Promise<RecursiveEvolutionResult> {
  const rounds = Math.max(1, Math.min(24, config.rounds ?? 12));
  const populationSize = Math.max(4, config.populationSize ?? 10);
  const maxArenaNodes = config.maxArenaNodes ?? 1200;

  let population = config.seeds.map((g) => computeStabilityMap(g).scoredGenome);
  const initialAvgTokens =
    population.reduce((s, g) => s + g.tokenCost, 0) / Math.max(1, population.length);

  let predators = [...BASE_PREDATORS];
  const seenHashes = new Set<string>(population.map(hashGenome));
  const history: GenerationSummary[] = [];
  const lineageEdges: Array<{ from: string; to: string; op: string; round: number }> = [];

  let crystallizedCount = 0;
  let invariantViolations = 0;
  let totalCandidatesEvaluated = 0;
  let revertsTriggered = 0;
  let previousBestScore = 0;
  let previousSnapshot = population;

  const nodesPerEval = Math.max(20, Math.floor(maxArenaNodes / Math.max(1, populationSize)));

  for (let round = 1; round <= rounds; round++) {
    const candidates: EvoGenome[] = [...population];
    let roundCrystallized = 0;

    for (let i = 0; i < population.length; i++) {
      const g = population[i];

      // 1. Prune / friction tightening
      const pruned = pruneGenome(g);
      candidates.push(pruned);
      lineageEdges.push({ from: g.id, to: pruned.id, op: "prune", round });

      // 2. Endosymbiosis crystallization (soft rules -> 0-token hooks)
      const endo = crystallizeEndosymbiosis(pruned);
      if (endo.crystallizedCodons > 0) {
        roundCrystallized += endo.crystallizedCodons;
        crystallizedCount += endo.crystallizedCodons;
        candidates.push(endo.mutated);
        lineageEdges.push({ from: pruned.id, to: endo.mutated.id, op: "endosymbiosis", round });
      }

      // 3. Chimera Crossover with peer
      const mate = population[(i + round) % population.length];
      if (mate && mate.id !== g.id) {
        const child = crossoverGenomes(g, mate);
        candidates.push(child);
        lineageEdges.push({ from: g.id, to: child.id, op: "crossover", round });
      }

      // 4. Mitosis Speciation when overloaded
      if (round % 3 === 0 && (g.codons.length >= 5 || g.tokenCost > 135)) {
        const split = speciateGenome(g);
        if (split.splitTriggered && split.coordinator) {
          candidates.push(split.coordinator);
          lineageEdges.push({ from: g.id, to: split.coordinator.id, op: "speciation", round });
        }
      }
    }

    // Deduplicate candidate genomes by canonical structural hash while keeping species diversity
    const uniqueCandidates: EvoGenome[] = [];
    for (const c of candidates) {
      const scored = computeStabilityMap(c).scoredGenome;
      const inv = verifyInvariant(scored);
      if (!inv.valid) {
        invariantViolations++;
        continue;
      }
      const h = hashGenome(scored);
      if (!seenHashes.has(h) || population.some((p) => p.id === scored.id)) {
        seenHashes.add(h);
        uniqueCandidates.push(scored);
      }
    }

    // Evaluate all surviving unique candidates through 3-stage funnel
    const evals = await Promise.all(
      uniqueCandidates.map((c) => evaluateGenomeInFunnel(c, predators, initialAvgTokens, nodesPerEval))
    );
    totalCandidatesEvaluated += evals.length;

    const ranked = uniqueCandidates
      .map((genome, idx) => ({ genome, eval: evals[idx] }))
      .filter((x) => x.eval.passedStage0)
      .map((x) => ({
        genome: {
          ...x.genome,
          fitness: x.eval.fitness,
          trapImmunity: x.eval.trapImmunity,
        },
        pareto: x.eval.paretoScore,
      }))
      .sort((a, b) => b.pareto - a.pareto);

    let nextPopulation = ranked.slice(0, populationSize).map((x) => x.genome);
    let reverted = false;

    const bestScore = nextPopulation[0]?.fitness ?? 0;
    if (nextPopulation.length === 0 || bestScore + 0.04 < previousBestScore) {
      // Auto-revert to prior Pareto generation on regression
      nextPopulation = previousSnapshot;
      reverted = true;
      revertsTriggered++;
    } else {
      previousSnapshot = nextPopulation;
      previousBestScore = bestScore;
    }

    population = nextPopulation;
    const champion = population[0];
    predators = evolvePredators(predators, round, champion);

    const avgTok =
      population.reduce((s, g) => s + g.tokenCost, 0) / Math.max(1, population.length);

    const summary: GenerationSummary = {
      round,
      bestGenomeId: champion.id,
      bestSpecies: champion.species,
      bestFitness: champion.fitness,
      avgTokenCost: Number(avgTok.toFixed(1)),
      crystallizedInRound: roundCrystallized,
      predatorCount: predators.length,
      reverted,
      candidatesEvaluated: evals.length,
    };
    history.push(summary);
    config.onRoundComplete?.(summary);
  }

  const finalAvgTokens =
    population.reduce((s, g) => s + g.tokenCost, 0) / Math.max(1, population.length);
  const tokenReductionRatio =
    initialAvgTokens > 0
      ? Number(Math.max(0, (initialAvgTokens - finalAvgTokens) / initialAvgTokens).toFixed(3))
      : 0;

  return {
    roundsCompleted: history.length,
    population,
    champion: population[0],
    history,
    activePredators: predators,
    crystallizedCount,
    initialAvgTokens: Number(initialAvgTokens.toFixed(1)),
    finalAvgTokens: Number(finalAvgTokens.toFixed(1)),
    tokenReductionRatio,
    invariantViolations,
    totalCandidatesEvaluated,
    revertsTriggered,
    lineageEdges,
  };
}
