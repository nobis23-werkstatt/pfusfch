import type { ExplorationResult, GoalSignalContract } from "./types.js";

export interface GoalValidationResult {
  valid: boolean;
  issues: string[];
}

export function validateGoalContract(contract: GoalSignalContract): GoalValidationResult {
  const issues: string[] = [];
  if (!contract.goalSummary || contract.goalSummary.trim().length < 6) {
    issues.push("Ziel in Worten des Nutzers fehlt oder ist zu kurz.");
  }
  if (!contract.hardSignalDescription || contract.hardSignalDescription.trim().length < 6) {
    issues.push("Messbares Erfolgssignal fehlt (kein 'klingt gut').");
  }
  if (contract.maxNodes < 10 || contract.maxNodes > 200_000) {
    issues.push("Knotenbudget muss zwischen 10 und 200.000 liegen.");
  }
  if (contract.maxDepth < 1 || contract.maxDepth > 64) {
    issues.push("Suchtiefe muss zwischen 1 und 64 liegen.");
  }
  if (!contract.counterProbeAction || !contract.abortCriterion) {
    issues.push("Gegenprobe im Echtsystem und Abbruchkriterium sind Pflicht.");
  }
  return { valid: issues.length === 0, issues };
}

export interface CounterProbeReport {
  readyForRealWorldTest: boolean;
  recommendedPath: string[];
  signalToVerify: string;
  trapsAvoided: number;
  decoysFlagged: number;
  verdict: string;
  abortIf: string;
}

export function createCounterProbe<TState>(
  contract: GoalSignalContract,
  result: ExplorationResult<TState>
): CounterProbeReport {
  const best = result.goals[0];
  if (!best) {
    return {
      readyForRealWorldTest: false,
      recommendedPath: [],
      signalToVerify: contract.hardSignalDescription,
      trapsAvoided: result.traps.length,
      decoysFlagged: result.decoys.length,
      verdict: `Kein verifizierter Zielpfad innerhalb Tiefe ${contract.maxDepth} / Budget ${contract.maxNodes} gefunden.`,
      abortIf: contract.abortCriterion,
    };
  }
  return {
    readyForRealWorldTest: true,
    recommendedPath: best.path,
    signalToVerify: `${contract.hardSignalDescription} | Aktion: ${contract.counterProbeAction}`,
    trapsAvoided: result.traps.length,
    decoysFlagged: result.decoys.length,
    verdict: `1-Schuss-Gegenprobe bereit (${best.path.length} Schritte, ${result.traps.length} Fallen umgangen, ${result.decoys.length} Köder markiert).`,
    abortIf: contract.abortCriterion,
  };
}
