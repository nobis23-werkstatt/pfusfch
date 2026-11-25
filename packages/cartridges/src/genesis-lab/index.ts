import type { GoalSignalContract, OracleAdapter, OracleCartridge } from "@oracle/core";
import {
  crystallizeEndosymbiosis,
  DEFAULT_SEED_GENOMES,
  pruneGenome,
  speciateGenome,
  verifyInvariant,
  type EvoGenome,
} from "@oracle/evo-lab";

export interface GenesisState {
  genome: EvoGenome;
  crystallizedTotal: number;
  generation: number;
}

export const genesisLabCartridge: OracleCartridge<GenesisState> = {
  id: "genesis-lab",
  name: "GENESIS Mutationslabor",
  shortName: "Genesis",
  tagline: "6 Spezies × 6 Evolutionsformen (Endosymbiose, Koevolution, Mitose, pLDDT)",
  presets: [
    { id: "prompt-to-hook", title: "Prompt → 0-Token Hook Kristallisation", subtitle: "Endosymbiose auf oracle-wealth-prompt", payload: { seedId: "seed-prompt-wealth" } },
    { id: "agent-mitosis", title: "Agent → Workflow Mitose", subtitle: "Speziation des AetherOS-Orchestrators", payload: { seedId: "seed-agent-aether" } },
    { id: "skill-hardening", title: "Skill-Abhärtung (-r 12)", subtitle: "Red-Team Koevolution auf oracle-first-exploration", payload: { seedId: "seed-skill-oracle" } },
  ],
  calibrations: [
    { id: "cal-endo", label: "Endosymbiose senkt Tokenkosten bei 0 Invariantenbrüchen", expectedFound: true, expectedTrapCountMin: 1, payload: { seedId: "seed-prompt-wealth" } },
    { id: "cal-mitosis", label: "Agent kann zu schlankem Workflow mutieren", expectedFound: true, payload: { seedId: "seed-agent-aether" } },
    { id: "cal-skill", label: "Skill-Evolution schützt vor Invarianten-Drift", expectedFound: true, payload: { seedId: "seed-skill-oracle" } },
  ],
  buildGoalContract(payload): GoalSignalContract {
    const seedId = String(payload.seedId ?? "seed-prompt-wealth");
    return {
      goalSummary: `Evolviere Genom '${seedId}' zur nächsten Mutationsform bei geringeren Tokenkosten`,
      hardSignalDescription: "verifyInvariant() === true && tokenCost gesunken && 0-Token-Hooks/Probes aktiv",
      writableScope: "local-vault",
      maxNodes: 200,
      maxDepth: 5,
      counterProbeAction: "Mutanten durch die Holdout-Räuber-Arena und si check schicken",
      abortCriterion: "Sofort-Revert bei Invariantenbruch oder Holdout-Regression",
    };
  },
  createAdapter(payload): OracleAdapter<GenesisState, string> {
    const seed = DEFAULT_SEED_GENOMES.find((g) => g.id === payload.seedId) ?? DEFAULT_SEED_GENOMES[0];
    return {
      initial: { genome: seed, crystallizedTotal: 0, generation: 0 },
      actions: () => [
        "epigenetic-prune",
        "endosymbiosis-crystallize",
        "mitosis-speciate",
        "relax-invariant-trap",
        "add-fluff-prose-decoy",
      ],
      step: (s, action) => {
        if (action === "relax-invariant-trap") {
          return { state: s, trap: "Invarianten-Schwächung (Goodhart-Kollaps blockiert)" };
        }
        if (action === "add-fluff-prose-decoy") {
          return { state: s, decoy: "Längerer Prompt-Text ohne deterministischen Hook-Gewinn" };
        }

        let nextGenome = s.genome;
        let cryst = s.crystallizedTotal;
        if (action === "epigenetic-prune") {
          nextGenome = pruneGenome(s.genome);
        } else if (action === "endosymbiosis-crystallize") {
          const res = crystallizeEndosymbiosis(s.genome);
          nextGenome = res.mutated;
          cryst += res.crystallizedCodons;
        } else if (action === "mitosis-speciate") {
          const res = speciateGenome(s.genome);
          if (res.coordinator) nextGenome = res.coordinator;
        }

        if (!verifyInvariant(nextGenome).valid) {
          return { state: s, trap: "Invarianten-Prüfung fehlgeschlagen" };
        }

        const next: GenesisState = { genome: nextGenome, crystallizedTotal: cryst, generation: s.generation + 1 };
        const hasZeroTok = nextGenome.codons.some((c) => c.tokenCost === 0);
        if (nextGenome.tokenCost < seed.tokenCost && (cryst > 0 || hasZeroTok)) {
          return {
            state: next,
            goal: true,
            score: Math.round((1 - nextGenome.tokenCost / Math.max(1, seed.tokenCost)) * 100),
            note: `Spezies '${nextGenome.species}' · Token ${seed.tokenCost} → ${nextGenome.tokenCost} · Kristallisiert=${cryst}`,
          };
        }
        return { state: next, note: `${action}: tok=${nextGenome.tokenCost}` };
      },
      key: (s) => `${s.genome.species}:${s.genome.tokenCost}:${s.crystallizedTotal}:${s.generation}`,
    };
  },
};
