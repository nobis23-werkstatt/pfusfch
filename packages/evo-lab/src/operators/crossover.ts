import { ALL_SPECIES, computeGenomeMetrics, type ArtifactSpecies, type EvoGenome } from "../genome.js";
import { sealInvariant } from "../invariants.js";

function ascendSpecies(a: ArtifactSpecies, b: ArtifactSpecies): ArtifactSpecies {
  const rankA = ALL_SPECIES.indexOf(a);
  const rankB = ALL_SPECIES.indexOf(b);
  const top = Math.max(rankA, rankB);
  // Crossing two distinct specialized artifacts can ascend one tier along the 6-form ladder
  if (a !== b && top < ALL_SPECIES.length - 1) {
    return ALL_SPECIES[top + 1];
  }
  return ALL_SPECIES[top];
}

/**
 * Chimera Crossover: recombines top-survival codons from two parent genomes (same or cross-species).
 */
export function crossoverGenomes(parentA: EvoGenome, parentB: EvoGenome): EvoGenome {
  const bestA = [...parentA.codons].sort((x, y) => y.weight - x.weight).slice(0, Math.ceil(parentA.codons.length / 2) + 1);
  const bestB = [...parentB.codons].sort((x, y) => y.weight - x.weight).slice(0, Math.ceil(parentB.codons.length / 2));

  const seenText = new Set<string>();
  const combined = [...bestA, ...bestB]
    .filter((c) => {
      const norm = c.text.toLowerCase();
      if (seenText.has(norm)) return false;
      seenText.add(norm);
      return true;
    })
    .slice(0, 7)
    .map((c, idx) => ({ ...c, id: `x${idx + 1}` }));

  const invariantLines = Array.from(new Set([...parentA.invariantLines, ...parentB.invariantLines])).slice(0, 4);
  const nextSpecies = ascendSpecies(parentA.species, parentB.species);
  const gen = Math.max(parentA.generation, parentB.generation) + 1;

  return computeGenomeMetrics({
    id: `${parentA.id.slice(0, 10)}x${parentB.id.slice(0, 10)}-g${gen}`,
    name: `${parentA.name.split("-")[0]}-${parentB.name.split("-")[0]}-chimera`,
    species: nextSpecies,
    version: `0.${gen}.0`,
    generation: gen,
    parentIds: [parentA.id, parentB.id],
    invariantLines,
    invariantHash: sealInvariant(invariantLines),
    codons: combined,
    fitness: Number(((parentA.fitness + parentB.fitness) / 2 + 0.03).toFixed(3)),
    trapImmunity: Number(Math.max(parentA.trapImmunity, parentB.trapImmunity).toFixed(3)),
    tokenCost: 0,
    cacheHitRatio: 0,
    lineCount: 0,
    tags: Array.from(new Set([...parentA.tags, ...parentB.tags, "chimera"])).slice(0, 6),
    frictionLog: [],
  });
}
