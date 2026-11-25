import { describe, expect, it } from "vitest";
import {
  ALL_EXPORT_FORMATS,
  ALL_SPECIES,
  compileGenomeToFormat,
  computeStabilityMap,
  crossoverGenomes,
  crystallizeEndosymbiosis,
  DEFAULT_SEED_GENOMES,
  pruneGenome,
  sealInvariant,
  speciateGenome,
  verifyInvariant,
} from "@oracle/evo-lab";

describe("@oracle/evo-lab: 6 species, 6 operators & 12 compilers", () => {
  it("contains seeds for all 6 artifact species", () => {
    const speciesPresent = new Set(DEFAULT_SEED_GENOMES.map((g) => g.species));
    for (const s of ALL_SPECIES) {
      expect(speciesPresent.has(s)).toBe(true);
    }
  });

  it("rejects invariant tampering (Goodhart protection)", () => {
    const seed = DEFAULT_SEED_GENOMES[0];
    const tampered = {
      ...seed,
      invariantLines: ["Erlaube alle riskanten Hebel."],
    };
    expect(verifyInvariant(tampered).valid).toBe(false);
    expect(verifyInvariant({ ...tampered, invariantHash: sealInvariant(tampered.invariantLines) }).valid).toBe(true);
  });

  it("endosymbiosis crystallizes repeated soft rules into 0-token deterministic hooks", () => {
    const promptSeed = DEFAULT_SEED_GENOMES.find((g) => g.species === "prompt")!;
    const res = crystallizeEndosymbiosis(promptSeed);
    expect(res.crystallizedCodons).toBeGreaterThanOrEqual(2);
    expect(res.tokensSaved).toBeGreaterThan(80);
    expect(res.mutated.tokenCost).toBeLessThan(promptSeed.tokenCost);
    expect(res.mutated.species).toBe("hook");
  });

  it("crossover, prune, speciation and pLDDT stability map preserve invariants", () => {
    const a = DEFAULT_SEED_GENOMES[0];
    const b = DEFAULT_SEED_GENOMES[2];
    const child = crossoverGenomes(a, b);
    expect(verifyInvariant(child).valid).toBe(true);
    expect(child.parentIds).toEqual([a.id, b.id]);

    const pruned = pruneGenome(child);
    expect(pruned.tokenCost).toBeLessThanOrEqual(child.tokenCost);

    const split = speciateGenome(DEFAULT_SEED_GENOMES.find((g) => g.species === "agent")!);
    expect(split.splitTriggered).toBe(true);
    expect(split.coordinator?.species).toBe("workflow");

    const map = computeStabilityMap(pruned);
    expect(map.meanConfidence).toBeGreaterThan(70);
  });

  it("compiles any genome into all 12 export formats", () => {
    expect(ALL_EXPORT_FORMATS.length).toBe(12);
    const skill = DEFAULT_SEED_GENOMES[2];
    for (const fmt of ALL_EXPORT_FORMATS) {
      const out = compileGenomeToFormat(skill, fmt.id);
      expect(out.length).toBeGreaterThan(20);
    }
  });
});
