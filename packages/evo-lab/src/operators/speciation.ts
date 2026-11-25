import { computeGenomeMetrics, type EvoGenome } from "../genome.js";
import { sealInvariant } from "../invariants.js";

/**
 * Mitosis / Speciation: splits an overloaded genome (> 4 codons or high token load)
 * into two focused specialist sub-genomes plus one coordinating workflow DAG.
 */
export function speciateGenome(genome: EvoGenome): {
  splitTriggered: boolean;
  specialists: EvoGenome[];
  coordinator: EvoGenome | null;
} {
  if (genome.codons.length < 4 && genome.tokenCost < 130) {
    return { splitTriggered: false, specialists: [genome], coordinator: null };
  }

  const mid = Math.ceil(genome.codons.length / 2);
  const leftCodons = genome.codons.slice(0, mid);
  const rightCodons = genome.codons.slice(mid);
  const gen = genome.generation + 1;

  const specA = computeGenomeMetrics({
    ...genome,
    id: `${genome.id}-specA-g${gen}`,
    name: `${genome.name}-core`,
    species: genome.species === "agent" ? "skill" : "hook",
    version: `0.${gen}.0`,
    generation: gen,
    parentIds: [genome.id],
    codons: leftCodons,
    tags: Array.from(new Set([...genome.tags, "speciation-core"])),
  });

  const specB = computeGenomeMetrics({
    ...genome,
    id: `${genome.id}-specB-g${gen}`,
    name: `${genome.name}-guard`,
    species: "hook",
    version: `0.${gen}.0`,
    generation: gen,
    parentIds: [genome.id],
    codons: rightCodons,
    tags: Array.from(new Set([...genome.tags, "speciation-guard"])),
  });

  const coordInv = [...genome.invariantLines];
  const coordinator = computeGenomeMetrics({
    id: `${genome.id}-dag-g${gen}`,
    name: `${genome.name}-orchestrator-dag`,
    species: "workflow",
    version: `0.${gen}.0`,
    generation: gen,
    parentIds: [specA.id, specB.id],
    invariantLines: coordInv,
    invariantHash: sealInvariant(coordInv),
    codons: [
      {
        id: "dag1",
        kind: "edge",
        text: `PARALLEL: ${specA.name} -> ${specB.name}`,
        weight: 0.94,
        tokenCost: 10,
        hitCount: 3,
        stabilityScore: 92,
        cachePrefixSafe: true,
      },
      {
        id: "dag2",
        kind: "probe",
        text: "AGGREGATE: Nur Pareto-Sieger ohne Invariantenbruch uebernehmen",
        weight: 0.96,
        tokenCost: 6,
        hitCount: 4,
        stabilityScore: 95,
        cachePrefixSafe: true,
      },
    ],
    fitness: Math.min(0.99, Number((genome.fitness + 0.05).toFixed(3))),
    trapImmunity: Math.min(0.99, Number((genome.trapImmunity + 0.04).toFixed(3))),
    tokenCost: 0,
    cacheHitRatio: 0,
    lineCount: 0,
    tags: ["workflow", "mitosis", "dag"],
    frictionLog: [],
  });

  return { splitTriggered: true, specialists: [specA, specB], coordinator };
}
