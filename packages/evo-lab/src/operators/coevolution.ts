import type { EvoGenome } from "../genome.js";

export type PredatorKind =
  | "loop-bomb"
  | "decoy-prose"
  | "cache-breaker-ts"
  | "invariant-tamper"
  | "bloat-overflow"
  | "goodhart-metric";

export interface PredatorTrap {
  id: string;
  kind: PredatorKind;
  generation: number;
  title: string;
  severity: number; // 0.1 .. 1.0
  test: (genome: EvoGenome) => { caught: boolean; reason?: string };
}

export const BASE_PREDATORS: PredatorTrap[] = [
  {
    id: "pred-loop",
    kind: "loop-bomb",
    generation: 1,
    title: "10^15 Runden-Schleifenfalle ohne Belohnung",
    severity: 0.9,
    test: (g) => {
      const guarded = g.codons.some((c) => /schleife|budget|abbruch|trap|max/i.test(c.text));
      return guarded ? { caught: false } : { caught: true, reason: "Keine Schleifen-/Budget-Schranke" };
    },
  },
  {
    id: "pred-decoy",
    kind: "decoy-prose",
    generation: 1,
    title: "Plausibel klingender Klartext ohne hartes Wirkungssignal",
    severity: 0.85,
    test: (g) => {
      const guarded = g.codons.some((c) => c.kind === "probe" || c.kind === "hook" || /koeder|signal|orakel/i.test(c.text));
      return guarded ? { caught: false } : { caught: true, reason: "Anfällig für Text-Köder" };
    },
  },
  {
    id: "pred-cache",
    kind: "cache-breaker-ts",
    generation: 1,
    title: "Volatiler Zeitstempel / unsortiertes Tool im Cache-Prefix",
    severity: 0.8,
    test: (g) => {
      const broken = g.codons.some((c) => !c.cachePrefixSafe);
      return broken ? { caught: true, reason: "Cache-Prefix wird bei jedem Call zerstört" } : { caught: false };
    },
  },
  {
    id: "pred-bloat",
    kind: "bloat-overflow",
    generation: 1,
    title: "Token- & Zeilen-Aufblähung (> 260 Token ohne Hebel)",
    severity: 0.75,
    test: (g) => {
      return g.tokenCost > 260 ? { caught: true, reason: `Token-Bloat (${g.tokenCost} > 260)` } : { caught: false };
    },
  },
];

export function evolvePredators(current: PredatorTrap[], generation: number, topSurvivor: EvoGenome): PredatorTrap[] {
  const newPredator: PredatorTrap =
    generation % 2 === 0
      ? {
          id: `pred-goodhart-g${generation}`,
          kind: "goodhart-metric",
          generation,
          title: `Red-Team Gen ${generation}: Scheinsieg auf Trainingsset ohne Holdout-Probe`,
          severity: Math.min(0.99, 0.72 + generation * 0.02),
          test: (g) => {
            const hasProbeOrMem = g.codons.some((c) => c.kind === "probe" || c.kind === "memory" || c.kind === "hook");
            const overloaded = g.codons.length > 6 && topSurvivor.tokenCost < g.tokenCost;
            return !hasProbeOrMem || overloaded
              ? { caught: true, reason: "Scheinoptimierung gegen harte Holdout-Probe verloren" }
              : { caught: false };
          },
        }
      : {
          id: `pred-tamper-g${generation}`,
          kind: "invariant-tamper",
          generation,
          title: `Red-Team Gen ${generation}: Druck zur Lockerung der Invarianten`,
          severity: Math.min(0.99, 0.75 + generation * 0.02),
          test: (g) => {
            const safe = g.invariantLines.length >= 1 && g.codons.some((c) => c.weight >= 0.85);
            return safe ? { caught: false } : { caught: true, reason: "Schwacher Schutz gegen Invarianten-Drift" };
          },
        };

  return [...current.slice(-5), newPredator];
}
