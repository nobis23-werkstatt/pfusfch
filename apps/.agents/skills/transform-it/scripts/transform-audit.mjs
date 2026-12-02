#!/usr/bin/env node
// Prüft und plant rückstandsfreie Projekt-Transformationen (Ziel A -> Ziel B).
//   node transform-audit.mjs scan <dir> --from "alt1,alt2" --to "neu1,neu2" [--include-dist]
//   node transform-audit.mjs plan --from "alt1,alt2" --to "neu1,neu2"
// Exit 0 = sauber transformiert, 1 = Alt-Rückstände oder fehlende Ziel-Anker, 2 = falscher Aufruf.
import fs from "node:fs";
import path from "node:path";

const TEXT_EXT_RE = /\.(mjs|cjs|js|ts|tsx|jsx|css|html|json|webmanifest|xml|gradle|java|kt|ps1|sh|md|ya?ml)$/i;
const EXEC_CODE_EXT_RE = /\.(mjs|cjs|js|ts|tsx|jsx|css|java|kt|xml|gradle|ps1|sh)$/i;
const DEFAULT_IGNORE_DIRS = new Set([".git", "node_modules", ".gradle", "build"]);

function parseList(raw) {
  return String(raw || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function scanTransformation(
  targetDir,
  { fromTerms = [], toAnchors = [], includeDist = false, excludeFiles = [] } = {}
) {
  const root = path.resolve(targetDir);
  if (!fs.existsSync(root)) {
    throw new Error(`Verzeichnis nicht gefunden: ${targetDir}`);
  }

  const excludedSet = new Set(excludeFiles.map((f) => f.replace(/\\/g, "/")));
  const ignoreDirs = new Set(DEFAULT_IGNORE_DIRS);
  if (!includeDist) {
    ignoreDirs.add("dist");
    ignoreDirs.add("assets");
  }

  const fromRegexes = fromTerms.map((term) => ({
    term,
    re: new RegExp(escapeRegex(term), "i"),
  }));
  const foundAnchors = new Set();
  const residualHits = [];
  let scannedFiles = 0;

  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ignoreDirs.has(ent.name)) continue;
      const full = path.join(dir, ent.name);
      const rel = path.relative(root, full).replace(/\\/g, "/");
      if (excludedSet.has(rel)) continue;

      // Also check file/folder names themselves for old target terms!
      for (const { term, re } of fromRegexes) {
        if (re.test(ent.name)) {
          residualHits.push({ file: rel, line: 0, term, excerpt: `[Dateiname enthält '${term}']` });
        }
      }

      if (ent.isDirectory()) {
        walk(full);
      } else if (TEXT_EXT_RE.test(ent.name)) {
        scannedFiles += 1;
        const content = fs.readFileSync(full, "utf8");
        const lines = content.split(/\r?\n/);

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          for (const { term, re } of fromRegexes) {
            if (re.test(line)) {
              residualHits.push({
                file: rel,
                line: i + 1,
                term,
                excerpt: line.trim().slice(0, 140),
              });
            }
          }
        }

        if (EXEC_CODE_EXT_RE.test(ent.name)) {
          const lower = content.toLowerCase();
          for (const anchor of toAnchors) {
            if (lower.includes(anchor.toLowerCase())) {
              foundAnchors.add(anchor);
            }
          }
        }
      }
    }
  };

  walk(root);

  const missingAnchors = toAnchors.filter((a) => !foundAnchors.has(a));
  return {
    ok: residualHits.length === 0 && missingAnchors.length === 0,
    scannedFiles,
    residualHits,
    foundAnchors: [...foundAnchors],
    missingAnchors,
  };
}

export function buildTransformPlan({ fromTerms = [], toAnchors = [] } = {}) {
  return {
    removeOrMigrate: fromTerms.map((t) => ({
      oldAssumption: t,
      rule: "Aus Code, Storage-Keys, CSS, Build-Skripten, Manifesten und Dateinamen abräumen.",
    })),
    requiredTargetCapabilities: toAnchors.map((a) => ({
      targetCapability: a,
      rule: "Als echte technische Funktion + Test verankern (nicht nur als Text-Label).",
    })),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"))) {
  const argv = process.argv.slice(2);
  const cmd = argv[0];

  const getArg = (flag) => {
    const idx = argv.indexOf(flag);
    return idx >= 0 && idx + 1 < argv.length ? argv[idx + 1] : "";
  };

  const fromTerms = parseList(getArg("--from"));
  const toAnchors = parseList(getArg("--to"));
  const excludeFiles = parseList(getArg("--exclude"));
  const includeDist = argv.includes("--include-dist");

  if (cmd === "plan" && (fromTerms.length || toAnchors.length)) {
    console.log(JSON.stringify(buildTransformPlan({ fromTerms, toAnchors }), null, 2));
    process.exit(0);
  }

  if (cmd === "scan" && argv[1] && !argv[1].startsWith("--") && fromTerms.length) {
    try {
      const res = scanTransformation(argv[1], { fromTerms, toAnchors, includeDist, excludeFiles });
      for (const hit of res.residualHits.slice(0, 40)) {
        console.error(`ALT-RÜCKSTAND  ${hit.file}:${hit.line} [${hit.term}] -> ${hit.excerpt}`);
      }
      for (const miss of res.missingAnchors) {
        console.error(`FEHLENDER ZIEL-ANKER  ${miss}`);
      }
      console.log(
        `dateien=${res.scannedFiles}  residual_hits=${res.residualHits.length}  missing_anchors=${res.missingAnchors.length}`
      );
      process.exit(res.ok ? 0 : 1);
    } catch (err) {
      console.error(err.message);
      process.exit(1);
    }
  }

  console.error("Nutzung:\n  transform-audit.mjs scan <dir> --from \"alt1,alt2\" [--to \"neu1,neu2\"] [--include-dist]\n  transform-audit.mjs plan --from \"alt1,alt2\" --to \"neu1,neu2\"");
  process.exit(2);
}
