import type { EvoGenome } from "./genome.js";

export type ExportFormatId =
  | "skill-md"
  | "rule-md"
  | "hooks-json"
  | "workflow-py"
  | "explore-mjs"
  | "aetheros-yaml"
  | "cloudflare-worker"
  | "firebase-ai-json"
  | "linear-issues"
  | "sop-machine"
  | "gsheets-tsv"
  | "evogenome-json";

export const ALL_EXPORT_FORMATS: Array<{ id: ExportFormatId; label: string; ext: string }> = [
  { id: "skill-md", label: "SKILL.md (Antigravity / ult-ie)", ext: "md" },
  { id: "rule-md", label: "GEMINI.md / CLAUDE.md Rule", ext: "md" },
  { id: "hooks-json", label: "hooks.json (0-Token Guard)", ext: "json" },
  { id: "workflow-py", label: "run_workflow Python DAG", ext: "py" },
  { id: "explore-mjs", label: "explore.mjs Oracle Adapter", ext: "mjs" },
  { id: "aetheros-yaml", label: "AetherOS Agent Profile", ext: "yaml" },
  { id: "cloudflare-worker", label: "Cloudflare Worker Stub", ext: "ts" },
  { id: "firebase-ai-json", label: "Firebase AI Logic Config", ext: "json" },
  { id: "linear-issues", label: "Linear Issue Roadmap", ext: "json" },
  { id: "sop-machine", label: "Process SOP State-Machine", ext: "json" },
  { id: "gsheets-tsv", label: "Google Sheets TSV Matrix", ext: "tsv" },
  { id: "evogenome-json", label: "Signed .evogenome.json", ext: "json" },
];

export function compileGenomeToFormat(genome: EvoGenome, format: ExportFormatId): string {
  switch (format) {
    case "skill-md":
      return [
        "---",
        `name: ${genome.name}`,
        `description: Evolved ${genome.species} v${genome.version} (fit=${genome.fitness}, tok=${genome.tokenCost})`,
        "---",
        "",
        `# ${genome.name}`,
        "",
        "<!-- INVARIANT START -->",
        ...genome.invariantLines.map((l) => `- ${l}`),
        "<!-- INVARIANT END -->",
        "",
        "## Evolved Codons",
        ...genome.codons.map((c) => `- [${c.kind}|pLDDT=${c.stabilityScore}] ${c.text}`),
      ].join("\n");

    case "rule-md":
      return [
        `# Rule: ${genome.name} (v${genome.version})`,
        ...genome.invariantLines.map((l) => `- MUST: ${l}`),
        ...genome.codons.filter((c) => c.kind !== "hook").map((c) => `- ${c.text}`),
      ].join("\n");

    case "hooks-json":
      return JSON.stringify(
        {
          version: genome.version,
          invariantHash: genome.invariantHash,
          hooks: genome.codons
            .filter((c) => c.kind === "hook" || c.kind === "probe")
            .map((c) => ({ id: c.id, mode: "deterministic-0tok", rule: c.text })),
        },
        null,
        2
      );

    case "workflow-py":
      return [
        `# Evolved Workflow DAG for ${genome.name} v${genome.version}`,
        `STEPS = ${JSON.stringify(genome.codons.map((c) => ({ id: c.id, kind: c.kind, text: c.text })), null, 2)}`,
        `def run_pipeline(ctx):\n    return [s["id"] for s in STEPS]`,
      ].join("\n");

    case "explore-mjs":
      return [
        `// Evolved Oracle Adapter for ${genome.name}`,
        `export const initial = { step: 0, invariant: "${genome.invariantHash}" };`,
        `export function actions() { return ${JSON.stringify(genome.codons.map((c) => c.id))}; }`,
        `export async function step(s, a) { return { state: { ...s, step: s.step + 1 }, note: a }; }`,
      ].join("\n");

    case "aetheros-yaml":
      return [
        `agent: ${genome.name}`,
        `version: "${genome.version}"`,
        `species: ${genome.species}`,
        `governance:`,
        ...genome.invariantLines.map((l) => `  - "${l}"`),
        `codons:`,
        ...genome.codons.map((c) => `  - id: ${c.id}\n    kind: ${c.kind}\n    pLDDT: ${c.stabilityScore}`),
      ].join("\n");

    case "cloudflare-worker":
      return `export default {\n  async fetch() {\n    return Response.json({ agent: "${genome.name}", version: "${genome.version}", hash: "${genome.invariantHash}" });\n  }\n};`;

    case "firebase-ai-json":
      return JSON.stringify(
        {
          model: "gemini-2.5-flash",
          systemInstruction: genome.invariantLines.concat(genome.codons.map((c) => c.text)).join("\n"),
          safetyInvariantHash: genome.invariantHash,
        },
        null,
        2
      );

    case "linear-issues":
      return JSON.stringify(
        {
          team: "ORACLE-2035",
          issues: genome.codons.map((c, idx) => ({
            title: `[${genome.species.toUpperCase()} #${idx + 1}] ${c.text.slice(0, 60)}`,
            priority: c.stabilityScore >= 90 ? 1 : 2,
            description: `Kind: ${c.kind} | TokenCost: ${c.tokenCost} | InvariantHash: ${genome.invariantHash}`,
          })),
        },
        null,
        2
      );

    case "sop-machine":
      return JSON.stringify(
        {
          initial: genome.codons[0]?.id ?? "start",
          states: genome.codons.map((c, idx, arr) => ({
            id: c.id,
            action: c.text,
            next: arr[idx + 1]?.id ?? "DONE",
          })),
        },
        null,
        2
      );

    case "gsheets-tsv":
      return [
        "id\tkind\ttokenCost\tpLDDT\ttext",
        ...genome.codons.map((c) => `${c.id}\t${c.kind}\t${c.tokenCost}\t${c.stabilityScore}\t${c.text}`),
      ].join("\n");

    case "evogenome-json":
      return JSON.stringify(genome, null, 2);
  }
}
