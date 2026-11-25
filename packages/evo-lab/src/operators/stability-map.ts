import { computeGenomeMetrics, type Codon, type EvoGenome } from "../genome.js";

export type StabilityBand = "core-blue" | "stable-cyan" | "mutable-amber" | "hotspot-red";

export interface CodonStabilityEntry {
  codonId: string;
  pLDDT: number;
  band: StabilityBand;
  reason: string;
}

export function classifyBand(pLDDT: number): StabilityBand {
  if (pLDDT >= 90) return "core-blue";
  if (pLDDT >= 70) return "stable-cyan";
  if (pLDDT >= 50) return "mutable-amber";
  return "hotspot-red";
}

/**
 * AlphaFold-inspired structural confidence mapping for AI agent codons.
 */
export function computeStabilityMap(genome: EvoGenome): {
  scoredGenome: EvoGenome;
  entries: CodonStabilityEntry[];
  meanConfidence: number;
} {
  const entries: CodonStabilityEntry[] = [];
  const nextCodons: Codon[] = genome.codons.map((c) => {
    let score = 55;
    let reason = "Probabilistische Regel";
    if (c.kind === "invariant") {
      score = 98;
      reason = "SHA-256 geschützte Invariante";
    } else if (c.kind === "hook" && c.tokenCost === 0) {
      score = 94;
      reason = "Kristallisierter 0-Token-Hook";
    } else if (c.kind === "probe") {
      score = 89;
      reason = "Deterministisches Prüfsignal";
    } else {
      score = Math.round(52 + Math.min(28, c.weight * 20) + Math.min(14, c.hitCount * 2) - (c.cachePrefixSafe ? 0 : 25));
      reason = c.cachePrefixSafe ? "Stabiles Regel-Codon" : "Cache-gefährdendes Codon (Hotspot)";
    }
    score = Math.max(15, Math.min(99, score));
    entries.push({ codonId: c.id, pLDDT: score, band: classifyBand(score), reason });
    return { ...c, stabilityScore: score };
  });

  const meanConfidence =
    entries.length > 0
      ? Number((entries.reduce((s, e) => s + e.pLDDT, 0) / entries.length).toFixed(1))
      : 0;

  return {
    scoredGenome: computeGenomeMetrics({ ...genome, codons: nextCodons }),
    entries,
    meanConfidence,
  };
}
