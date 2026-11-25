import { describe, expect, it } from "vitest";
import { exploreOracle, validateGoalContract } from "@oracle/core";
import { ALL_CARTRIDGES, explorePlausibleCartridgeCombinations, runWaterfall, toLinearIssuesJson } from "@oracle/cartridges";

describe("@oracle/cartridges: 5 Domain Oracles & Calibration Suite", () => {
  for (const cartridge of ALL_CARTRIDGES) {
    describe(`Cartridge: ${cartridge.id}`, () => {
      it("provides >= 3 presets and >= 3 calibration ground-truth cases", () => {
        expect(cartridge.presets.length).toBeGreaterThanOrEqual(3);
        expect(cartridge.calibrations.length).toBeGreaterThanOrEqual(3);
      });

      for (const cal of cartridge.calibrations) {
        it(`calibration [${cal.id}]: ${cal.label}`, async () => {
          const contract = cartridge.buildGoalContract(cal.payload);
          expect(validateGoalContract(contract).valid).toBe(true);

          const adapter = await cartridge.createAdapter(cal.payload);
          const result = await exploreOracle(adapter as never, {
            maxDepth: contract.maxDepth,
            maxNodes: contract.maxNodes,
            findAll: true,
          });

          expect(result.found).toBe(cal.expectedFound);
          if (cal.expectedTrapCountMin !== undefined) {
            expect(result.traps.length).toBeGreaterThanOrEqual(cal.expectedTrapCountMin);
          }
          if (cal.expectedDecoyCountMin !== undefined) {
            expect(result.decoys.length).toBeGreaterThanOrEqual(cal.expectedDecoyCountMin);
          }
        });
      }
    });
  }

  it("preserves exact pce-neon Waterfall conservation math", () => {
    const r = runWaterfall({
      month: "2026-12",
      incomes: [{ id: "i1", amount: 38000 }, { id: "i2", amount: 24000 }],
      fixedCosts: [{ id: "t1", monthlyAmount: 4298, priority: 1 }],
      debts: [{ id: "A", balance: 30000, aprBps: 0, minPayment: 2500 }],
      strategy: "snowball",
      buffer: 10000,
    });
    expect(r.fixedCostsCovered + r.totalToDebt + r.bufferHeld + r.unallocated).toBe(r.totalIncome);
  });

  it("exports valid Linear Roadmap JSON from Scale-Architect", () => {
    const raw = toLinearIssuesJson({
      name: "ult-ie",
      targetFactor: 12,
      hasWorkerOffload: true,
      hasTests: true,
      usesSharedProtocol: true,
      hasStableCachePrefix: true,
      maxFileLines: 200,
    });
    const parsed = JSON.parse(raw) as { issues: unknown[] };
    expect(parsed.issues.length).toBe(12);
  });

  it("auto-explores plausible cartridge combinations in normal and P=NP God-Mode", async () => {
    const norm = await explorePlausibleCartridgeCombinations("wealth-pce", 0, false);
    expect(norm.verified).toBe(true);
    expect(norm.score).toBeGreaterThan(75);

    const god = await explorePlausibleCartridgeCombinations("biochem", 1, true);
    expect(god.verified).toBe(true);
    expect(god.certificate?.mode).toBe("P=NP_WITNESS_COLLAPSE");
  });
});
