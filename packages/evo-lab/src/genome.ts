export type ArtifactSpecies =
  | "prompt"
  | "hook"
  | "skill"
  | "workflow"
  | "process"
  | "agent";

export const ALL_SPECIES: ArtifactSpecies[] = [
  "prompt",
  "hook",
  "skill",
  "workflow",
  "process",
  "agent",
];

export type MutationOperatorName =
  | "prune"
  | "crossover"
  | "endosymbiosis"
  | "coevolution"
  | "speciation"
  | "stability-map";

export interface Codon {
  id: string;
  kind: "invariant" | "rule" | "probe" | "hook" | "edge" | "memory";
  text: string;
  weight: number;
  tokenCost: number;
  hitCount: number;
  crystallizedFrom?: string;
  stabilityScore: number; // 0-100 (pLDDT-inspired)
  cachePrefixSafe: boolean;
}

export interface EvoGenome {
  id: string;
  name: string;
  species: ArtifactSpecies;
  version: string;
  generation: number;
  parentIds: string[];
  invariantLines: string[];
  invariantHash: string;
  codons: Codon[];
  fitness: number;
  trapImmunity: number;
  tokenCost: number;
  cacheHitRatio: number;
  lineCount: number;
  tags: string[];
  frictionLog: string[];
}

export function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function hashGenome(genome: EvoGenome): string {
  const sig = [
    genome.species,
    genome.invariantHash,
    ...genome.codons.map((c) => `${c.kind}:${c.text}:${c.tokenCost}`).sort(),
  ].join("|");
  return fnv1aHex(sig);
}

export function computeGenomeMetrics(genome: EvoGenome): EvoGenome {
  const tokenCost = genome.codons.reduce((sum, c) => sum + Math.max(0, c.tokenCost), 0);
  const lineCount = genome.invariantLines.length + genome.codons.length * 2 + 12;
  const safeCount = genome.codons.filter((c) => c.cachePrefixSafe).length;
  const cacheHitRatio =
    genome.codons.length > 0 ? Number((safeCount / genome.codons.length).toFixed(3)) : 0;
  return { ...genome, tokenCost, lineCount, cacheHitRatio };
}

function makeSeed(
  id: string,
  name: string,
  species: ArtifactSpecies,
  invariantLines: string[],
  codons: Array<Omit<Codon, "stabilityScore">>,
  tags: string[],
  frictionLog: string[] = []
): EvoGenome {
  const invRaw = invariantLines.join("\n");
  const base: EvoGenome = {
    id,
    name,
    species,
    version: "0.1.0",
    generation: 0,
    parentIds: [],
    invariantLines,
    invariantHash: fnv1aHex(invRaw),
    codons: codons.map((c) => ({
      ...c,
      stabilityScore: c.kind === "invariant" ? 97 : c.kind === "hook" || c.kind === "probe" ? 91 : 72,
    })),
    fitness: 0.65,
    trapImmunity: 0.7,
    tokenCost: 0,
    cacheHitRatio: 0,
    lineCount: 0,
    tags,
    frictionLog,
  };
  return computeGenomeMetrics(base);
}

export const DEFAULT_SEED_GENOMES: EvoGenome[] = [
  makeSeed(
    "seed-prompt-wealth",
    "oracle-wealth-prompt",
    "prompt",
    ["Nur theoretische Spannen (pess/real/opt), keine Kaufbefehle.", "Kein Renditeversprechen."],
    [
      { id: "c1", kind: "rule", text: "Pruefe Liquiditaets-Unterdeckung vor Hebelwahl", weight: 0.9, tokenCost: 48, hitCount: 5, cachePrefixSafe: true },
      { id: "c2", kind: "rule", text: "Erkenne Koeder (Umsatz ohne freien Cashflow)", weight: 0.85, tokenCost: 52, hitCount: 4, cachePrefixSafe: true },
      { id: "c3", kind: "rule", text: "Entferne volatile Zeitstempel aus System-Prefix", weight: 0.8, tokenCost: 38, hitCount: 4, cachePrefixSafe: true },
      { id: "c4", kind: "probe", text: "Fordere 30-Tage-Realexperiment mit hartem Abbruchwert", weight: 0.88, tokenCost: 12, hitCount: 3, cachePrefixSafe: true },
    ],
    ["wealth", "pce-neon", "oracle"],
    ["Prompt erzeugt gelegentlich zu lange Fließtext-Listen"]
  ),
  makeSeed(
    "seed-hook-pcc",
    "cache-prefix-guard-hook",
    "hook",
    ["Blockiere API-Calls mit >4 Cache-Breakpoints.", "Entferne niemals secrets-Redaction."],
    [
      { id: "h1", kind: "hook", text: "HOOK: regex-check ISO-Timestamp vor Breakpoint -> 0 Token", weight: 0.95, tokenCost: 0, hitCount: 9, crystallizedFrom: "pcc-rule", cachePrefixSafe: true },
      { id: "h2", kind: "hook", text: "HOOK: sortiere Tool-Definitionen deterministisch alphabetisch", weight: 0.92, tokenCost: 0, hitCount: 7, cachePrefixSafe: true },
      { id: "h3", kind: "probe", text: "PROBE: pruefe TTL-Reihenfolge (1h vor 5m)", weight: 0.9, tokenCost: 0, hitCount: 6, cachePrefixSafe: true },
    ],
    ["prompt-cache", "guard", "0-token"]
  ),
  makeSeed(
    "seed-skill-oracle",
    "oracle-first-exploration",
    "skill",
    ["Vor Suche 2-3 bekannte Faelle gegen Echtsystem kalibrieren.", "step() gibt null bei Wirkungslosigkeit."],
    [
      { id: "s1", kind: "probe", text: "PROBE: BFS Deduplizierung ueber key(state) ohne Informationsverlust", weight: 0.94, tokenCost: 14, hitCount: 6, cachePrefixSafe: true },
      { id: "s2", kind: "rule", text: "Markiere Endlosschleifen mit trap:Grund statt weiterlaufen", weight: 0.9, tokenCost: 42, hitCount: 4, cachePrefixSafe: true },
      { id: "s3", kind: "rule", text: "Trenne Koeder (plausibler Output) von hartem Zielsignal", weight: 0.91, tokenCost: 44, hitCount: 5, cachePrefixSafe: true },
    ],
    ["ult-ie", "bfs", "oracle"],
    ["Dead-actions Warnung muss gegen fehlende key()-Felder geprueft werden"]
  ),
  makeSeed(
    "seed-workflow-scale",
    "scale-it-wave-dag",
    "workflow",
    ["Reihenfolge fest: Fundament -> Engpass -> Masse -> Effizienz.", "n > 5 in Stufen <= x3."],
    [
      { id: "w1", kind: "edge", text: "STAGE: Erfasse Ist-Werte per Befehl vor Faktor-Plan", weight: 0.92, tokenCost: 22, hitCount: 4, cachePrefixSafe: true },
      { id: "w2", kind: "rule", text: "Pruefe Engpass-Beseitigung vor paralleler Massen-Welle", weight: 0.91, tokenCost: 40, hitCount: 5, cachePrefixSafe: true },
      { id: "w3", kind: "probe", text: "PROBE: Blockiere naechste Welle bei rotem Test oder Zeit-Regression", weight: 0.95, tokenCost: 8, hitCount: 5, cachePrefixSafe: true },
    ],
    ["scale-it", "dag", "waves"]
  ),
  makeSeed(
    "seed-process-si",
    "self-improve-governance-loop",
    "process",
    ["Kein Befund, keine Aenderung.", "Bei Trend-Regression (Exit 3) sofortiger Revert."],
    [
      { id: "p1", kind: "hook", text: "HOOK: snapshot vor Edit + SHA-256 approved Check", weight: 0.96, tokenCost: 0, hitCount: 8, cachePrefixSafe: true },
      { id: "p2", kind: "rule", text: "Waehle maximal eine Aenderung gegen staerksten Reibungspunkt", weight: 0.89, tokenCost: 36, hitCount: 4, cachePrefixSafe: true },
      { id: "p3", kind: "memory", text: "MEM: Halte Holdout-Testbank getrennt vom mutierbaren Text", weight: 0.93, tokenCost: 16, hitCount: 3, cachePrefixSafe: true },
    ],
    ["self-improve", "governance", "sha256"]
  ),
  makeSeed(
    "seed-agent-aether",
    "aether-orchestrator-agent",
    "agent",
    ["Capability-Profile strikt einhalten, Audit-Log lueckenlos.", "Keine irreversiblen Aktionen ohne Freigabe."],
    [
      { id: "a1", kind: "memory", text: "MEM: Semantisches Langzeitgedaechtnis (SQLite + Graph)", weight: 0.88, tokenCost: 32, hitCount: 3, cachePrefixSafe: true },
      { id: "a2", kind: "rule", text: "Zerlege Meta-Aufgabe in isolierte Subagent-Slices", weight: 0.87, tokenCost: 46, hitCount: 4, cachePrefixSafe: true },
      { id: "a3", kind: "rule", text: "Pruefe bei 3. Wiederholung Automatisierung als Hook/Orakel", weight: 0.85, tokenCost: 44, hitCount: 6, cachePrefixSafe: true },
      { id: "a4", kind: "probe", text: "PROBE: Self-Heal Restart + Diagnostic Bundle bei Anomalie", weight: 0.91, tokenCost: 18, hitCount: 3, cachePrefixSafe: true },
    ],
    ["aetheros", "agent", "multi-agent"],
    ["Hoher Token-Overhead durch redundante Orchestrator-Regeln"]
  ),
];
