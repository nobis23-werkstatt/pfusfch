import { describe, expect, it } from "vitest";
import { DEFAULT_SEED_GENOMES, runAutoEvolutionTicks, verifyInvariant } from "@oracle/evo-lab";

describe("@oracle/evo-lab: Continuous Auto-Evolver (v0.1.0 -> v2.0.0+)", () => {
  it("earns progression from v0.1.0 to >= v2.0.0 with high efficiency and 0 invariant breaks", async () => {
    let state = await runAutoEvolutionTicks(null, DEFAULT_SEED_GENOMES, { ticks: 1, godMode: false });
    expect(state.version.startsWith("0.")).toBe(true);

    // ~70 cycles (~4 minutes at 3.5s/tick) crosses v2.0.0 cleanly
    state = await runAutoEvolutionTicks(state, DEFAULT_SEED_GENOMES, { ticks: 70, godMode: false });
    const major = Number(state.version.split(".")[0]);
    expect(major).toBeGreaterThanOrEqual(2);
    expect(state.efficiencyMultiplier).toBeGreaterThanOrEqual(9);
    expect(state.population.every((g) => verifyInvariant(g).valid)).toBe(true);
  });

  it("reaches v2.0.0+ rapidly in secret P=NP God-Mode with WitnessCertificate", async () => {
    const res = await runAutoEvolutionTicks(null, DEFAULT_SEED_GENOMES, { ticks: 12, godMode: true });
    const major = Number(res.version.split(".")[0]);
    expect(major).toBeGreaterThanOrEqual(2);
    expect(res.godModeActive).toBe(true);
    expect(res.witnessCertificate?.mode).toBe("P=NP_WITNESS_COLLAPSE");
    expect(res.witnessCertificate?.verifiedInRealAdapter).toBe(true);
  });
});
