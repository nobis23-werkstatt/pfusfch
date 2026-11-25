import { describe, expect, it } from "vitest";
import { exploreOracle } from "@oracle/core";
import {
  DEFAULT_SEED_GENOMES,
  runRecursiveEvolution,
  verifyInvariant,
} from "@oracle/evo-lab";

describe("@oracle/evo-lab: /scale-it -r 12 Co-Evolution & 60k Arena", () => {
  it("completes 12 recursive rounds with 0 invariant violations and positive token savings", async () => {
    const result = await runRecursiveEvolution({
      seeds: DEFAULT_SEED_GENOMES,
      rounds: 12,
      populationSize: 10,
      maxArenaNodes: 1200,
    });

    expect(result.roundsCompleted).toBe(12);
    expect(result.invariantViolations).toBe(0);
    expect(result.crystallizedCount).toBeGreaterThanOrEqual(2);
    expect(result.finalAvgTokens).toBeLessThan(result.initialAvgTokens);
    expect(result.champion.fitness).toBeGreaterThan(0.75);
    expect(result.population.every((g) => verifyInvariant(g).valid)).toBe(true);
    expect(result.lineageEdges.length).toBeGreaterThan(24);
  });

  it("scales headless arena exploration to 60,000 nodes (12x explore.mjs baseline)", async () => {
    const res = await exploreOracle(
      {
        initial: { n: 0 },
        actions: () => ["p1", "p2", "p3", "p4", "trap"],
        step: (s, a) => {
          if (a === "trap") return { state: { n: -1 }, trap: "Red-Team Loop" };
          const delta = a === "p1" ? 1 : a === "p2" ? 2 : a === "p3" ? 3 : 4;
          return { state: { n: s.n * 4 + delta } };
        },
        key: (s) => String(s.n),
      },
      { maxDepth: 12, maxNodes: 60000, concurrency: 32 }
    );
    expect(res.visitedCount).toBe(60000);
    expect(res.traps.length).toBe(1);
    expect(res.elapsedMs).toBeLessThan(5000);
  });
});
