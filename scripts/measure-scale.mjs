#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { performance } from "node:perf_hooks";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const opt = (name, def) => {
  const i = argv.indexOf("--" + name);
  return i >= 0 ? argv[i + 1] : def;
};
const baseline = argv.includes("--baseline");
const stage = opt("stage", baseline ? "0" : "1");
const rounds = Number(opt("rounds", "12"));
const targetNodes = Number(opt("nodes", stage === "3" ? "60000" : "15000"));

function walkFiles(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", "dist", "android", ".git", "artifacts", "dist-apk"].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else acc.push(full);
  }
  return acc;
}

const sourceFiles = [
  ...walkFiles(path.join(root, "packages")),
  ...walkFiles(path.join(root, "apps")),
  ...walkFiles(path.join(root, "workers")),
].filter((f) => /\.(ts|tsx|mts|mjs)$/.test(f) && !f.endsWith(".d.ts"));

const testFiles = sourceFiles.filter((f) => /\.test\.ts$/.test(f));
let testCaseCount = 0;
for (const tf of testFiles) {
  const content = fs.readFileSync(tf, "utf8");
  testCaseCount += (content.match(/\b(it|test)\s*\(/g) ?? []).length;
}

let maxFileLines = 0;
let maxFilePath = "";
const oversizedFiles = [];
const forbiddenLeaks = [];
for (const sf of sourceFiles) {
  const text = fs.readFileSync(sf, "utf8");
  const lines = text.split("\n").length;
  if (lines > maxFileLines) {
    maxFileLines = lines;
    maxFilePath = path.relative(root, sf);
  }
  if (lines >= 350 && !sf.endsWith(".test.ts")) {
    oversizedFiles.push({ file: path.relative(root, sf), lines });
  }
  if (/\bableton\b/i.test(text)) {
    forbiddenLeaks.push(path.relative(root, sf));
  }
}

const skillDirs = fs.existsSync(path.join(root, ".agents", "skills"))
  ? fs.readdirSync(path.join(root, ".agents", "skills"), { withFileTypes: true }).filter((d) => d.isDirectory())
  : [];

const skillLineViolations = [];
for (const d of skillDirs) {
  const sm = path.join(root, ".agents", "skills", d.name, "SKILL.md");
  if (fs.existsSync(sm)) {
    const lines = fs.readFileSync(sm, "utf8").split("\n").length;
    if (lines > 200) skillLineViolations.push({ skill: d.name, lines });
  }
}

const cartridgeFiles = fs.existsSync(path.join(root, "packages", "cartridges", "src"))
  ? fs.readdirSync(path.join(root, "packages", "cartridges", "src"), { withFileTypes: true }).filter((d) => d.isDirectory())
  : [];
const mobileViews = fs.existsSync(path.join(root, "apps", "mobile", "src", "views"))
  ? fs.readdirSync(path.join(root, "apps", "mobile", "src", "views")).filter((f) => f.endsWith(".tsx"))
  : [];

let initialBundleGzipBytes = null;
let totalAssetsBytes = 0;
const assetsDir = path.join(root, "apps", "mobile", "dist", "assets");
if (fs.existsSync(assetsDir)) {
  const jsFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith(".js"));
  for (const jf of jsFiles) {
    const buf = fs.readFileSync(path.join(assetsDir, jf));
    totalAssetsBytes += buf.length;
    if (/^index-/.test(jf)) {
      initialBundleGzipBytes = zlib.gzipSync(buf).length;
    }
  }
}

let bfsBenchmark = null;
const coreDist = path.join(root, "packages", "oracle-core", "dist", "index.js");
if (fs.existsSync(coreDist) && !baseline) {
  const core = await import(pathToFileURL(coreDist).href);
  const t0 = performance.now();
  const res = await core.exploreOracle(
    {
      initial: { idx: 0 },
      actions: () => ["a", "b", "c", "trap"],
      step: (s, a) => {
        if (a === "trap") return { state: { idx: -1 }, trap: "synthetic-loop" };
        const next = s.idx * 3 + (a === "a" ? 1 : a === "b" ? 2 : 3);
        if (next >= targetNodes + 500000) return { state: { idx: next }, goal: true, note: "reached" };
        return { state: { idx: next } };
      },
      key: (s) => String(s.idx),
    },
    { maxDepth: 20, maxNodes: targetNodes, concurrency: 32 }
  );
  const elapsedMs = performance.now() - t0;
  bfsBenchmark = {
    visitedNodes: res.visitedCount,
    evaluations: res.evaluations,
    elapsedMs: Number(elapsedMs.toFixed(2)),
    nodesPerSec: Math.round((res.visitedCount / Math.max(elapsedMs, 0.01)) * 1000),
  };
}

let evoBenchmark = null;
const evoDist = path.join(root, "packages", "evo-lab", "dist", "index.js");
if (fs.existsSync(evoDist) && !baseline) {
  const evo = await import(pathToFileURL(evoDist).href);
  const t0 = performance.now();
  const report = await evo.runRecursiveEvolution({
    seeds: evo.DEFAULT_SEED_GENOMES,
    rounds,
    populationSize: 12,
    maxArenaNodes: Math.max(1200, Math.floor(targetNodes / Math.max(rounds, 1))),
  });
  const elapsedMs = performance.now() - t0;
  evoBenchmark = {
    rounds: report.roundsCompleted,
    totalCandidatesEvaluated: report.totalCandidatesEvaluated,
    crystallizedHooks: report.crystallizedCount,
    avgTokenSavingsPct: Number((report.tokenReductionRatio * 100).toFixed(1)),
    invariantViolations: report.invariantViolations,
    elapsedMs: Number(elapsedMs.toFixed(2)),
  };
}

const telemetry = {
  timestamp: new Date().toISOString(),
  stage,
  umfang: {
    skills: skillDirs.length,
    sourceFiles: sourceFiles.length,
    cartridges: cartridgeFiles.length,
    mobileViews: mobileViews.length,
    species: evoDist && fs.existsSync(evoDist) ? 6 : 0,
    operators: evoDist && fs.existsSync(evoDist) ? 6 : 0,
    exportFormats: evoDist && fs.existsSync(evoDist) ? 12 : 0,
  },
  tragfaehigkeit: {
    targetNodes,
    bfs: bfsBenchmark,
    evolution: evoBenchmark,
  },
  effizienz: {
    initialBundleGzipBytes,
    totalAssetsBytes,
    bfsMsPer1kNodes: bfsBenchmark ? Number(((bfsBenchmark.elapsedMs / Math.max(bfsBenchmark.visitedNodes, 1)) * 1000).toFixed(2)) : null,
  },
  absicherung: {
    testFiles: testFiles.length,
    testCases: testCaseCount,
    skillLineViolations,
  },
  struktur: {
    maxFileLines,
    maxFilePath,
    oversizedFiles,
    forbiddenLeaks,
  },
};

const artifactsDir = path.join(root, "artifacts");
if (!fs.existsSync(artifactsDir)) fs.mkdirSync(artifactsDir, { recursive: true });
fs.writeFileSync(path.join(artifactsDir, "scale-telemetry.json"), JSON.stringify(telemetry, null, 2));

console.log(`=== SCALE-IT TELEMETRY (stage=${stage}) ===`);
console.log(`Umfang         skills=${telemetry.umfang.skills}  files=${telemetry.umfang.sourceFiles}  cartridges=${telemetry.umfang.cartridges}  views=${telemetry.umfang.mobileViews}  species=${telemetry.umfang.species}`);
console.log(`Tragfaehigkeit bfs=${bfsBenchmark ? `${bfsBenchmark.visitedNodes} nodes / ${bfsBenchmark.elapsedMs}ms (${bfsBenchmark.nodesPerSec} n/s)` : "pending"}`);
if (evoBenchmark) {
  console.log(`Genesis -r ${rounds}   rounds=${evoBenchmark.rounds}  candidates=${evoBenchmark.totalCandidatesEvaluated}  crystallized=${evoBenchmark.crystallizedHooks}  tokenSavings=${evoBenchmark.avgTokenSavingsPct}%  elapsed=${evoBenchmark.elapsedMs}ms`);
}
console.log(`Effizienz      initialGzip=${initialBundleGzipBytes ? `${(initialBundleGzipBytes / 1024).toFixed(1)} kB` : "unbuilt"}  ms/1kNodes=${telemetry.effizienz.bfsMsPer1kNodes ?? "n/a"}`);
console.log(`Absicherung    testFiles=${testFiles.length}  testCases=${testCaseCount}`);
console.log(`Struktur       maxFile=${maxFilePath || "none"} (${maxFileLines} lines)  oversized=${oversizedFiles.length}  leaks=${forbiddenLeaks.length}`);

if (oversizedFiles.length || skillLineViolations.length || forbiddenLeaks.length) {
  console.error("STRUCTURE GATE FAILED:", { oversizedFiles, skillLineViolations, forbiddenLeaks });
  process.exit(1);
}
if (evoBenchmark && evoBenchmark.invariantViolations > 0) {
  console.error("INVARIANT VIOLATION IN EVOLUTION");
  process.exit(1);
}
