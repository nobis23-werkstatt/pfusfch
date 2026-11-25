import { computeGenomeMetrics, type EvoGenome } from "../genome.js";

/**
 * Epigenetic friction-targeted prune + minimalism pressure.
 * Compresses verbose rules and drops low-weight redundant codons while keeping invariants intact.
 */
export function pruneGenome(genome: EvoGenome): EvoGenome {
  const codons = genome.codons
    .filter((c, idx) => c.kind === "invariant" || c.kind === "hook" || c.weight >= 0.7 || idx < 2)
    .map((c) => {
      if (c.kind === "hook" || c.tokenCost === 0) return { ...c };
      const tightened = c.text
        .replace(/\b(bitte|eventuell|moeglicherweise|gelegentlich|sehr|einfach)\b/gi, "")
        .replace(/\s+/g, " ")
        .trim();
      const nextCost = Math.max(4, Math.round(c.tokenCost * 0.78));
      return {
        ...c,
        text: tightened,
        tokenCost: nextCost,
        weight: Math.min(0.99, Number((c.weight + 0.02).toFixed(3))),
        cachePrefixSafe: !/\d{4}-\d{2}-\d{2}|uuid|Date\.now/i.test(tightened),
      };
    });

  const [maj, min, pat] = genome.version.split(".").map(Number);
  return computeGenomeMetrics({
    ...genome,
    id: `${genome.id}-pruned-g${genome.generation + 1}`,
    version: `${maj}.${min}.${pat + 1}`,
    generation: genome.generation + 1,
    parentIds: [genome.id],
    codons,
    frictionLog: [],
  });
}
