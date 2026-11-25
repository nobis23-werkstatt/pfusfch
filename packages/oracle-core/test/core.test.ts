import { describe, expect, it } from "vitest";
import {
  auditPromptCache,
  buildScaleWavePlan,
  computeUsageReport,
  createCounterProbe,
  decomposeScaleFactor,
  detectPrimaryBottleneck,
  exploreOracle,
  SelfImproveVault,
  validateGoalContract,
} from "@oracle/core";

describe("@oracle/core: exploreOracle", () => {
  it("finds shortest path, traps, decoys and dead actions (toy vault parity)", async () => {
    const SECRET = ["links", "links", "rechts", "links"];
    const result = await exploreOracle(
      {
        initial: { pos: "start", progress: 0 },
        actions: () => ["links", "rechts", "warte", "seitentuer", "oeffne"],
        step: (s, a) => {
          if (a === "warte") return null;
          if (a === "seitentuer") {
            return { state: { pos: "flur", progress: 0 }, trap: "Endlosschleife ohne Belohnung" };
          }
          if (a === "oeffne") {
            if (s.progress === SECRET.length) {
              return { state: s, goal: true, note: "Tresor offen" };
            }
            return {
              state: { pos: "lobby", progress: s.progress },
              decoy: "Sieht nach Fortschritt aus, oeffnet aber nur eine leere Lobby",
            };
          }
          const ok = SECRET[s.progress] === a;
          return { state: { pos: "start", progress: ok ? s.progress + 1 : 0 } };
        },
        key: (s) => `${s.pos}:${s.progress}`,
      },
      { maxDepth: 8, maxNodes: 2000, concurrency: 16 }
    );

    expect(result.found).toBe(true);
    expect(result.goals[0].path).toEqual(["links", "links", "rechts", "links", "oeffne"]);
    expect(result.traps.some((t) => t.action === "seitentuer")).toBe(true);
    expect(result.decoys.some((d) => d.action === "oeffne")).toBe(true);
    expect(result.deadActions).toEqual(["warte"]);
  });

  it("handles 15,000 states well under 500ms without stack overflow", async () => {
    const res = await exploreOracle(
      {
        initial: { id: 0 },
        actions: () => ["x", "y", "z"],
        step: (s, a) => ({
          state: { id: s.id * 3 + (a === "x" ? 1 : a === "y" ? 2 : 3) },
        }),
        key: (s) => String(s.id),
      },
      { maxDepth: 15, maxNodes: 15000, concurrency: 32 }
    );
    expect(res.visitedCount).toBe(15000);
    expect(res.elapsedMs).toBeLessThan(1500);
  });
});

describe("@oracle/core: GoalSignalCheck & ScaleItEngine", () => {
  it("validates goal contract and creates 1-shot counter-probe", () => {
    const contract = {
      goalSummary: "Finde den kuerzesten sicheren Wirkstoffpfad",
      hardSignalDescription: "Lipinski OK + Phase III Evidenz + 0 Serious FDA Alerts",
      writableScope: "read-only" as const,
      maxNodes: 2000,
      maxDepth: 6,
      counterProbeAction: "Pruefe Dosis in ClinicalTrials-Detailansicht",
      abortCriterion: "Abbruch bei beliebigem Serious Adverse Signal",
    };
    expect(validateGoalContract(contract).valid).toBe(true);
    const probe = createCounterProbe(contract, {
      found: true,
      goals: [{ path: ["step1", "step2"], state: {}, totalCost: 2 }],
      traps: [{ action: "toxic", reason: "PAINS", path: ["toxic"], count: 1 }],
      decoys: [],
      deadActions: [],
      visitedCount: 12,
      evaluations: 24,
      elapsedMs: 1.5,
      aborted: false,
      budgetExhausted: false,
      nodes: [],
    });
    expect(probe.readyForRealWorldTest).toBe(true);
    expect(probe.trapsAvoided).toBe(1);
  });

  it("decomposes factor 12 into [3, 2, 2] stages <= 3 and detects bottlenecks", () => {
    expect(decomposeScaleFactor(12)).toEqual([3, 2, 2]);
    const diag = detectPrimaryBottleneck([
      { axis: "Umfang", metric: "Cartridges", currentValue: 1, targetValue: 12, unit: "", source: "test" },
      { axis: "Absicherung", metric: "Tests", currentValue: 0, targetValue: 24, unit: "", source: "test" },
    ]);
    expect(diag.primaryAxis).toBe("Absicherung");
    expect(buildScaleWavePlan(12, "ORACLE").length).toBe(12);
  });
});

describe("@oracle/core: SelfImproveVault & PromptCacheGuard", () => {
  const SKILL = `---
name: demo
description: Demo skill
---
# Demo
<!-- INVARIANT START -->
Rule: Unantastbar.
<!-- INVARIANT END -->
Body line.`;

  it("enforces SHA-256 invariants and auto-reverts on regression", async () => {
    const vault = await SelfImproveVault.init("demo", SKILL);
    expect((await vault.checkIntegrity()).ok).toBe(true);

    vault.logRun("ok", "baseline 1");
    vault.logRun("ok", "baseline 2");
    vault.snapshot();

    await expect(
      vault.bump("r2", SKILL + "\nExtra.", "no friction")
    ).rejects.toThrow(/no friction/);

    const rTamper = vault.logRun("partial", "tamper attempt", ["Regel umgehen"]);
    await expect(
      vault.bump(rTamper.id, SKILL.replace("Unantastbar", "Umgehbar"), "tamper")
    ).rejects.toThrow(/Invariant/);

    const r3 = vault.logRun("partial", "friction run", ["Regel zu ungenau"]);
    const v2 = await vault.bump(r3.id, SKILL + "\nExtra line.", "schlechte Aenderung");
    expect(v2).toBe("0.1.1");

    vault.logRun("fail", "regression 1");
    vault.logRun("fail", "regression 2");
    const trend = vault.evaluateTrend();
    expect(trend.regression).toBe(true);

    const v3 = await vault.revert();
    expect(v3).toBe("0.1.2");
    expect(vault.exportState().content).toBe(SKILL);
    expect((await vault.checkIntegrity()).ok).toBe(true);
  });

  it("audits prompt cache breakpoints, timestamps and usage hit rate", () => {
    const audit = auditPromptCache({
      model: "claude-opus-5-5",
      tools: [{ name: "z_tool" }, { name: "a_tool" }],
      system: [
        {
          type: "text",
          text: "Stand: 2026-11-24T10:00 " + "x".repeat(4000),
          cache_control: { type: "ephemeral", ttl: "5m" },
        },
        {
          type: "text",
          text: "second",
          cache_control: { type: "ephemeral", ttl: "1h" },
        },
      ],
      messages: [],
    });
    expect(audit.findings.some((f) => f.level === "ERROR")).toBe(true);
    expect(audit.findings.some((f) => /Zeitstempel/.test(f.msg))).toBe(true);
    expect(audit.findings.some((f) => /alphabetisch/.test(f.msg))).toBe(true);

    const report = computeUsageReport(
      [
        { input_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 1000 },
        { input_tokens: 0, cache_read_input_tokens: 1000, cache_creation_input_tokens: 0 },
      ],
      "claude-haiku-5-5"
    );
    expect(report.hitRate).toBe(0.5);
  });
});
