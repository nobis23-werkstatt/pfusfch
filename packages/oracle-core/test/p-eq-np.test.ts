import { describe, expect, it } from "vitest";
import { collapseNondeterministicOracle, solveWitnessSAT } from "@oracle/core";

describe("@oracle/core: Secret P=NP Witness Collapse", () => {
  it("solves satisfiable and rejects unsatisfiable 3-SAT instances via DPLL", () => {
    const sat = solveWitnessSAT(3, [
      { literals: [1, 2] },
      { literals: [-1, 3] },
      { literals: [-2, 3] },
    ]);
    expect(sat.satisfiable).toBe(true);
    expect(sat.assignment[3]).toBe(true);

    const unsat = solveWitnessSAT(1, [{ literals: [1] }, { literals: [-1] }]);
    expect(unsat.satisfiable).toBe(false);
  });

  it("collapses branching search into a real-verified minimal witness trajectory", async () => {
    const CODE = ["L", "R", "L", "L"];
    const { result, certificate } = await collapseNondeterministicOracle(
      {
        initial: { step: 0, pos: "init" },
        actions: () => ["L", "R", "trap-loop", "noop", "open"],
        step: (s, a) => {
          if (a === "noop") return null;
          if (a === "trap-loop") return { state: { step: 0, pos: "trap" }, trap: "Infinite cycle" };
          if (a === "open") {
            if (s.step === CODE.length) return { state: s, goal: true, note: "Witness verified" };
            return { state: { ...s, pos: "decoy" }, decoy: "False positive lobby" };
          }
          const hit = CODE[s.step] === a;
          return { state: { step: hit ? s.step + 1 : 0, pos: "init" } };
        },
        key: (s) => `${s.pos}:${s.step}`,
      },
      { maxDepth: 8, maxNodes: 500 }
    );

    expect(result.found).toBe(true);
    expect(result.goals[0].path).toEqual(["L", "R", "L", "L", "open"]);
    expect(certificate.mode).toBe("P=NP_WITNESS_COLLAPSE");
    expect(certificate.verifiedInRealAdapter).toBe(true);
    expect(certificate.collapseFactor).toBeGreaterThan(10);
  });
});
