import { computeGenomeMetrics, type Codon, type EvoGenome } from "../genome.js";

const CRYSTALLIZABLE_PATTERN = /(pruefe|check|erkenne|entferne|sortiere|wiederholung|koeder|timestamp|zeitstempel|unterdeckung|budget)/i;

/**
 * Endosymbiosis / Metamorphosis ("3. Wiederholung = Werkzeug bauen"):
 * Probabilistic prompt rules with hitCount >= 3 crystallize into 0-token deterministic hooks/probes.
 */
export function crystallizeEndosymbiosis(genome: EvoGenome): {
  mutated: EvoGenome;
  crystallizedCodons: number;
  tokensSaved: number;
} {
  let crystallizedCodons = 0;
  let tokensSaved = 0;

  const nextCodons: Codon[] = genome.codons.map((c) => {
    if (c.kind === "rule" && c.hitCount >= 3 && CRYSTALLIZABLE_PATTERN.test(c.text)) {
      crystallizedCodons++;
      tokensSaved += c.tokenCost;
      return {
        ...c,
        kind: "hook",
        text: `HOOK[0-tok]: ${c.text.replace(/^Pruefe\s+/i, "").trim()} -> deterministisches Orakel`,
        tokenCost: 0,
        crystallizedFrom: c.id,
        weight: Math.min(0.99, Number((c.weight + 0.06).toFixed(3))),
        stabilityScore: Math.max(c.stabilityScore, 93),
        cachePrefixSafe: true,
      };
    }
    return { ...c };
  });

  const nextSpecies =
    crystallizedCodons > 0 && genome.species === "prompt" ? "hook" : genome.species;
  const [maj, min, pat] = genome.version.split(".").map(Number);

  const mutated = computeGenomeMetrics({
    ...genome,
    id: `${genome.id}-endo-g${genome.generation + 1}`,
    species: nextSpecies,
    version: `${maj}.${min + (crystallizedCodons > 0 ? 1 : 0)}.${pat}`,
    generation: genome.generation + 1,
    parentIds: [genome.id],
    codons: nextCodons,
    tags: Array.from(new Set([...genome.tags, ...(crystallizedCodons > 0 ? ["endosymbiosis"] : [])])),
  });

  return { mutated, crystallizedCodons, tokensSaved };
}
