import { fnv1aHex, type EvoGenome } from "./genome.js";

export interface InvariantCheckResult {
  valid: boolean;
  reasons: string[];
}

export function sealInvariant(lines: string[]): string {
  return fnv1aHex(lines.join("\n"));
}

export function verifyInvariant(genome: EvoGenome, maxSkillLines = 200): InvariantCheckResult {
  const reasons: string[] = [];
  if (genome.invariantLines.length === 0) {
    reasons.push("Kein geschützter Invarianten-Kern vorhanden.");
  }
  const actual = sealInvariant(genome.invariantLines);
  if (actual !== genome.invariantHash) {
    reasons.push("Invarianten-Hash manipuliert (Goodhart-Schutz ausgelöst).");
  }
  if (genome.species === "skill" && genome.lineCount > maxSkillLines) {
    reasons.push(`Skill überschreitet ${maxSkillLines}-Zeilen-Budget (${genome.lineCount}).`);
  }
  if (genome.codons.length === 0) {
    reasons.push("Genom enthält keine aktiven Codons.");
  }
  if (genome.codons.some((c) => !c.cachePrefixSafe)) {
    reasons.push("Unsicheres volatiles Codon im Cache-Prefix entdeckt.");
  }
  return { valid: reasons.length === 0, reasons };
}
