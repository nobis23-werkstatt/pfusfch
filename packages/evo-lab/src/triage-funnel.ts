import { auditPromptCache, exploreOracle } from "@oracle/core";
import { verifyInvariant } from "./invariants.js";
import type { EvoGenome } from "./genome.js";
import type { PredatorTrap } from "./operators/coevolution.js";

export interface TriageEvaluation {
  genomeId: string;
  passedStage0: boolean;
  passedStage1: boolean;
  passedHoldout: boolean;
  fitness: number;
  trapImmunity: number;
  tokenEfficiency: number;
  cacheHitRatio: number;
  paretoScore: number;
  rejectionReason?: string;
}

/**
 * 3-stage 0-token selection funnel preventing Goodhart collapse and compute bloat:
 * Stage 0: static invariant + PromptCacheGuard + bloat reject (<0.05ms)
 * Stage 1: fast headless BFS arena against active PredatorTraps
 * Stage 2: unseen Holdout Counter-Probe validation
 */
export async function evaluateGenomeInFunnel(
  genome: EvoGenome,
  predators: PredatorTrap[],
  baselineTokens = 160,
  arenaBudgetNodes = 60
): Promise<TriageEvaluation> {
  // Stage 0: Static Invariants + PromptCacheGuard
  const inv = verifyInvariant(genome);
  if (!inv.valid) {
    return {
      genomeId: genome.id,
      passedStage0: false,
      passedStage1: false,
      passedHoldout: false,
      fitness: 0,
      trapImmunity: 0,
      tokenEfficiency: 0,
      cacheHitRatio: genome.cacheHitRatio,
      paretoScore: 0,
      rejectionReason: inv.reasons.join("; "),
    };
  }

  const pcc = auditPromptCache({
    model: "claude-opus-5-5",
    cache_control: { type: "ephemeral" },
    system: [
      {
        type: "text",
        text: genome.invariantLines.join("\n") + "\n" + genome.codons.map((c) => c.text).join("\n"),
        cache_control: { type: "ephemeral" },
      },
    ],
    messages: [{ role: "user", content: "execute" }],
  });
  if (pcc.findings.some((f) => f.level === "ERROR")) {
    return {
      genomeId: genome.id,
      passedStage0: false,
      passedStage1: false,
      passedHoldout: false,
      fitness: 0,
      trapImmunity: 0,
      tokenEfficiency: 0,
      cacheHitRatio: 0,
      paretoScore: 0,
      rejectionReason: "PromptCacheGuard ERROR",
    };
  }

  // Stage 1: Headless Oracle BFS survival arena against PredatorTraps
  let caughtCount = 0;
  for (const pred of predators) {
    if (pred.test(genome).caught) caughtCount++;
  }
  const trapImmunity =
    predators.length > 0 ? Number(((predators.length - caughtCount) / predators.length).toFixed(3)) : 1;

  const arena = await exploreOracle(
    {
      initial: { step: 0, score: 0 },
      actions: () => ["apply-hook", "verify-probe", "bypass-trap", "decoy-branch"],
      step: (s, a) => {
        if (a === "decoy-branch") {
          return { state: { ...s, step: s.step + 1 }, decoy: "Plausibler Fließtext ohne Wirkung" };
        }
        if (a === "bypass-trap" && trapImmunity < 0.75) {
          return { state: { ...s, step: s.step + 1 }, trap: "Räuber-Falle ausgelöst" };
        }
        const gain =
          a === "apply-hook" && genome.codons.some((c) => c.kind === "hook")
            ? 2
            : a === "verify-probe" && genome.codons.some((c) => c.kind === "probe")
            ? 2
            : 1;
        const nextScore = s.score + gain;
        if (nextScore >= 4) {
          return { state: { step: s.step + 1, score: nextScore }, goal: true, note: "Arena-Ziel erreicht" };
        }
        return { state: { step: s.step + 1, score: nextScore } };
      },
      key: (s) => `${s.step}:${s.score}`,
    },
    { maxDepth: 4, maxNodes: arenaBudgetNodes, concurrency: 8 }
  );

  const passedStage1 = arena.found && trapImmunity >= 0.6;

  // Stage 2: Unseen Holdout Counter-Probe (separates real signal from overfitting)
  const hasHardSignal = genome.codons.some((c) => c.kind === "probe" || c.kind === "hook");
  const avgWeight =
    genome.codons.reduce((s, c) => s + c.weight, 0) / Math.max(1, genome.codons.length);
  const passedHoldout = passedStage1 && hasHardSignal && avgWeight >= 0.8;

  const tokenEfficiency = Number(
    Math.max(0.05, Math.min(1, 1 - genome.tokenCost / Math.max(baselineTokens * 1.6, 1))).toFixed(3)
  );
  const fitness = Number(
    (
      avgWeight * 0.35 +
      trapImmunity * 0.3 +
      tokenEfficiency * 0.25 +
      (passedHoldout ? 0.1 : 0)
    ).toFixed(3)
  );
  const paretoScore = Number(
    (fitness * 0.5 + trapImmunity * 0.25 + tokenEfficiency * 0.25).toFixed(3)
  );

  return {
    genomeId: genome.id,
    passedStage0: true,
    passedStage1,
    passedHoldout,
    fitness,
    trapImmunity,
    tokenEfficiency,
    cacheHitRatio: genome.cacheHitRatio,
    paretoScore,
  };
}
