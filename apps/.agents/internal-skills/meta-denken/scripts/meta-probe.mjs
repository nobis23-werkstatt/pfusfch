#!/usr/bin/env node
// Operationalisiert Meta-Denken (2. & 3. Ordnung):
//   node meta-probe.mjs ladder --problem "..." [--assumption "..."] [--falsifier "..."] [--lanes "a:rw,b:ro"]
//   node meta-probe.mjs audit <plan-oder-array.json> [--json]
//   node meta-probe.mjs selftest
// Exit 0 = EXECUTE_FOCUSED / Selftest grün, 1 = Meta-Veto (Kollision, ungeprüfte Prämisse, hohe Reibung), 2 = Aufruffehler.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function clamp01(x) {
  return Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));
}

/**
 * Prüft parallele Agenten-Spuren auf überlappende Schreib-Pfade.
 * lanes: Array<{ id: string, mode: "read" | "write", paths: string[] }>
 */
export function detectLaneCollisions(lanes = []) {
  const writers = lanes.filter((l) => l && l.mode === "write" && Array.isArray(l.paths));
  const collisions = [];

  for (let i = 0; i < writers.length; i++) {
    for (let j = i + 1; j < writers.length; j++) {
      for (const pA of writers[i].paths) {
        for (const pB of writers[j].paths) {
          const normA = String(pA).replace(/\\/g, "/").replace(/\/+$/, "");
          const normB = String(pB).replace(/\\/g, "/").replace(/\/+$/, "");
          if (
            normA === normB ||
            normA.startsWith(normB + "/") ||
            normB.startsWith(normA + "/") ||
            normA === "*" ||
            normB === "*"
          ) {
            collisions.push({
              laneA: writers[i].id,
              laneB: writers[j].id,
              overlap: normA.length >= normB.length ? normA : normB,
            });
          }
        }
      }
    }
  }
  return collisions;
}

/**
 * Bewertet einen Entscheidungs-/Arbeitsplan auf den 4 Meta-Achsen.
 */
export function evaluateMetaPlan(plan = {}) {
  const assumptions = Array.isArray(plan.assumptions) ? plan.assumptions : [];
  const loadBearing = assumptions.filter((a) => a && a.loadBearing !== false);
  const verifiedCount = loadBearing.filter((a) => a.verified === true).length;
  const premiseCoverage = loadBearing.length === 0 ? 1 : verifiedCount / loadBearing.length;

  const collisions = detectLaneCollisions(plan.lanes || []);
  const orthogonality = collisions.length === 0 ? 1 : 0;

  const interactions = Math.max(0, Number(plan.toolInteractions ?? 1));
  const insights = Math.max(1, Number(plan.insightsGained ?? 1));
  const frictionRatio = Number((interactions / insights).toFixed(2));
  const frictionScore = 1 / (1 + 0.25 * Math.max(0, frictionRatio - 1));

  const hasFalsifier = Boolean(plan.falsifier && String(plan.falsifier).trim().length >= 8);
  const hasFastProbe = Boolean(plan.fastProbe && String(plan.fastProbe).trim().length >= 5);
  const falsificationSharpness = (hasFalsifier ? 0.6 : 0) + (hasFastProbe ? 0.4 : 0);

  const metaIndex = Number(
    (
      orthogonality *
      clamp01(0.35 * premiseCoverage + 0.3 * falsificationSharpness + 0.35 * frictionScore)
    ).toFixed(4)
  );

  const highReworkCost = plan.reworkCost !== "low";
  let verdict = "EXECUTE_FOCUSED";
  let nextStep = plan.nextFocusedStep || "Fokussierten Einzelschritt ausführen.";

  if (orthogonality === 0) {
    verdict = "COLLISION_ABORT";
    const c = collisions[0];
    nextStep = `Schreib-Spur in '${c.laneB}' für '${c.overlap}' sofort freigeben und auf Read-Only wechseln.`;
  } else if (premiseCoverage < 0.5 && highReworkCost) {
    verdict = "PROBE_PREMISE_FIRST";
    const unverified = loadBearing.find((a) => !a.verified);
    nextStep =
      plan.fastProbe ||
      `Primärquelle für ungeprüfte Prämisse prüfen (<60s): "${unverified?.statement || "Ziel-Annahme"}"`;
  } else if (frictionRatio > 2.0) {
    verdict = "COMPRESS_TOOL_FRICTION";
    nextStep =
      "Einzel-Aufrufe/Roh-Dumps stoppen und zu genau 1 gebündelten Klartext-Abfrage zusammenfassen.";
  } else if (!hasFalsifier || metaIndex < 0.7) {
    verdict = "SHARPEN_FALSIFIER";
    nextStep =
      "Konkrete Widerlegungs-Bedingung (Syzygos-Inversion) in 1 Satz benennen, bevor gebaut wird.";
  }

  return {
    id: plan.id || "ad-hoc",
    verdict,
    ok: verdict === "EXECUTE_FOCUSED",
    metaIndex,
    metrics: {
      premiseCoverage: Number(premiseCoverage.toFixed(3)),
      orthogonality,
      frictionRatio,
      falsificationSharpness: Number(falsificationSharpness.toFixed(2)),
    },
    collisions,
    nextStep,
  };
}

/**
 * Baut eine 3-Stufen Meta-Leiter mit hartem Anti-Paralyse-Kollaps auf 1 Schritt.
 */
export function buildMetaLadder({ problem, assumption = "", falsifier = "", fastProbe = "" }) {
  const cleanProblem = String(problem || "").trim();
  if (!cleanProblem) {
    throw new Error("Pflichtparameter --problem fehlt.");
  }
  const assumed = String(assumption || "Aktuelle Ziel- und Umgebungsannahme stimmt mit der Realität überein.").trim();
  const inv = String(
    falsifier || "Eine Primärquelle (Datei, Log, Beleg) widerspricht der Kernannahme direkt."
  ).trim();
  const probe = String(
    fastProbe || "1 lesender Primärquellen-Check (<60s) auf den kritischsten Engpass."
  ).trim();

  return {
    maxDepth: 3,
    levels: [
      { level: 0, name: "Impuls-Filter", check: `Nicht blind auf "${cleanProblem}" losrennen, bevor Prämisse & Spur geprüft sind.` },
      { level: 1, name: "Objekt-Ebene", check: `Technisches Ziel: ${cleanProblem}` },
      { level: 2, name: "Prozess- & Spur-Spiegel", check: `Tragende Prämisse: "${assumed}" · Parallel-Spuren kollisionsfrei halten · Batch statt Einzel-Aufrufe.` },
      { level: 3, name: "Syzygos-Inversion", check: `Plan ist sofort falsch, falls: ${inv}` },
    ],
    collapsedAction: probe,
  };
}

export const GOLDEN_POSTMORTEM_CASES = [
  {
    id: "case_unverified_hardware_premise",
    expectedVerdict: "PROBE_PREMISE_FIRST",
    reworkCost: "high",
    assumptions: [
      { statement: "Versandbenachrichtigung gehört zum High-End-Zielgerät A statt Gerät B", loadBearing: true, verified: false },
    ],
    lanes: [{ id: "main", mode: "write", paths: ["apps/agyhq"] }],
    toolInteractions: 1,
    insightsGained: 1,
    falsifier: "Bestell-Beleg im Posteingang nennt ein anderes Modell",
    fastProbe: "1 gebündelte Klartext-Suche auf die Bestellbestätigung ausführen",
  },
  {
    id: "case_stereo_twin_agent_collision",
    expectedVerdict: "COLLISION_ABORT",
    reworkCost: "high",
    assumptions: [{ statement: "Zielgerät Pixel 10a bestätigt", loadBearing: true, verified: true }],
    lanes: [
      { id: "main-chat-left", mode: "write", paths: ["apps/agyhq"] },
      { id: "side-btw-right", mode: "write", paths: ["apps/agyhq/src"] },
    ],
    toolInteractions: 1,
    insightsGained: 1,
    falsifier: "Zwei Prozesse schreiben gleichzeitig in denselben Ordner",
    fastProbe: "Seitenfenster auf Read-Only schalten",
  },
  {
    id: "case_popup_html_cascade",
    expectedVerdict: "COMPRESS_TOOL_FRICTION",
    reworkCost: "medium",
    assumptions: [{ statement: "Postfach ist verbunden", loadBearing: true, verified: true }],
    lanes: [{ id: "side-btw-right", mode: "read", paths: ["inbox"] }],
    toolInteractions: 4,
    insightsGained: 1,
    falsifier: "Einzelabrufe liefern 400KB HTML und 4 Bestätigungs-Dialoge",
    fastProbe: "Auf 1 gebündelten Plaintext-Read umstellen",
  },
  {
    id: "case_calibrated_focused_execution",
    expectedVerdict: "EXECUTE_FOCUSED",
    reworkCost: "medium",
    assumptions: [
      { statement: "Discovery-Pfad .agents/skills/*/SKILL.md aus Doku belegt", loadBearing: true, verified: true },
      { statement: "Spur apps/.agents/skills ist disjunkt zum Haupt-Chat", loadBearing: true, verified: true },
    ],
    lanes: [
      { id: "main-chat-left", mode: "write", paths: ["apps/agyhq"] },
      { id: "side-btw-right", mode: "write", paths: ["apps/.agents/skills/meta-denken"] },
    ],
    toolInteractions: 1,
    insightsGained: 2,
    falsifier: "scaffold.mjs lint meldet >0 Fehler oder Selbsttest schlägt fehl",
    fastProbe: "node scaffold.mjs lint & meta-probe.mjs selftest mit Exit 0",
    nextFocusedStep: "Skill schreiben und per Lint + Selftest verifizieren.",
  },
];

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        out[key] = true;
      } else {
        out[key] = next;
        i++;
      }
    } else {
      out._.push(a);
    }
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = parseArgs(process.argv.slice(2));
  const cmd = args._[0];

  if (cmd === "selftest") {
    let failed = 0;
    for (const c of GOLDEN_POSTMORTEM_CASES) {
      const res = evaluateMetaPlan(c);
      const pass = res.verdict === c.expectedVerdict;
      if (!pass) failed++;
      console.log(
        `${pass ? "PASS" : "FAIL"}  ${c.id} -> ${res.verdict} (M=${res.metaIndex}, R=${res.metrics.frictionRatio})`
      );
    }
    console.log(`selftest=${GOLDEN_POSTMORTEM_CASES.length}  fehler=${failed}`);
    process.exit(failed === 0 ? 0 : 1);
  }

  if (cmd === "ladder") {
    if (!args.problem) {
      console.error("Nutzung: meta-probe.mjs ladder --problem \"...\" [--assumption \"...\"] [--falsifier \"...\"]");
      process.exit(2);
    }
    const ladder = buildMetaLadder({
      problem: args.problem,
      assumption: args.assumption,
      falsifier: args.falsifier,
      fastProbe: args.probe,
    });
    if (args.json) {
      console.log(JSON.stringify(ladder, null, 2));
    } else {
      for (const l of ladder.levels) {
        console.log(`[Ebene ${l.level} · ${l.name}] ${l.check}`);
      }
      console.log(`=> KOLLAPS (1 Schritt <60s): ${ladder.collapsedAction}`);
    }
    process.exit(0);
  }

  if (cmd === "audit") {
    const file = args._[1];
    if (!file || !fs.existsSync(file)) {
      console.error("Nutzung: meta-probe.mjs audit <plan.json> [--json]");
      process.exit(2);
    }
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    const items = Array.isArray(raw) ? raw : [raw];
    const results = items.map((item) => evaluateMetaPlan(item));
    if (args.json) {
      console.log(JSON.stringify(Array.isArray(raw) ? results : results[0], null, 2));
    } else {
      for (const r of results) {
        console.log(`[${r.verdict}] ${r.id} (M=${r.metaIndex}) -> ${r.nextStep}`);
      }
    }
    const allFocused = results.every((r) => r.ok);
    process.exit(allFocused ? 0 : 1);
  }

  console.error("Nutzung: meta-probe.mjs <selftest|ladder|audit> [...]");
  process.exit(2);
}
