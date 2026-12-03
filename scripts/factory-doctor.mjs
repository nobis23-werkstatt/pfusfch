#!/usr/bin/env node
// Unified zero-dep Monorepo Autopilot Doctor & Verification Runner for ai-agents-factory.
// Usage:
//   node scripts/factory-doctor.mjs                 full health check (tests + release surfaces + hygiene + git overview)
//   node scripts/factory-doctor.mjs --test-all      run all executable test suites only (strict CI gate)
//   node scripts/factory-doctor.mjs --with-build    also run core & app builds before verifying
//   node scripts/factory-doctor.mjs --write-report  write artifacts/factory-health.json + artifacts/factory-health.md
//   node scripts/factory-doctor.mjs --json          emit JSON report to stdout
// Exit: 0 = all hard gates passed, 1 = one or more hard gates failed. Node >= 20.
import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { verifyAllReleaseSurfaces } from "./verify-release-surfaces.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ARTIFACTS_DIR = path.join(ROOT, "artifacts");
const NPM_BIN = process.platform === "win32" ? "npm.cmd" : "npm";

function execCmd(bin, args, cwd, timeout = 120_000) {
  const t0 = performance.now();
  const isCmdShim = process.platform === "win32" && /\.(cmd|bat)$/i.test(bin);
  const res = spawnSync(bin, args, {
    cwd,
    encoding: "utf8",
    shell: isCmdShim,
    timeout,
    env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" },
  });
  const ms = Math.round(performance.now() - t0);
  const combined = `${res.stdout || ""}\n${res.stderr || ""}`.trim();
  return {
    ok: res.status === 0,
    exitCode: res.status ?? (res.error ? 1 : 0),
    ms,
    output: combined,
    error: res.error?.message || null,
  };
}

function summarizeTestOutput(output) {
  const clean = String(output || "").replace(/\x1b\[[0-9;]*m/g, "");
  const vitestTests = clean.match(/Tests\s+(\d+)\s+passed/i);
  if (vitestTests) return `${vitestTests[1]} passed (vitest)`;
  const midiLines = clean.split(/\r?\n/).filter((l) => /\.mid\s+\[/.test(l));
  if (midiLines.length > 0 && /errors=0/.test(clean)) {
    return `${midiLines.length} MIDI files verified, 0 errors`;
  }
  const nodePass = [...clean.matchAll(/^ℹ pass (\d+)$/gm)].reduce((s, m) => s + Number(m[1]), 0);
  const nodeFail = [...clean.matchAll(/^ℹ fail (\d+)$/gm)].reduce((s, m) => s + Number(m[1]), 0);
  const legacyPass = [...clean.matchAll(/(\d+) passed,\s*(\d+) failed/g)].reduce((s, m) => s + Number(m[1]), 0);
  const totalPass = nodePass + legacyPass;
  if (totalPass > 0 || nodeFail > 0) return `${totalPass} passed${nodeFail ? `, ${nodeFail} failed` : ""}`;
  const firstLine = clean.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(-1)[0] || "ok";
  return firstLine.slice(0, 90);
}

export function getTestSuites(root = ROOT) {
  return [
    { id: "core-vitest", group: "core", dir: root, bin: NPM_BIN, args: ["test"] },
    { id: "skills-tests", group: "skills", dir: root, bin: process.execPath, args: ["scripts/test-all-skills.mjs"] },
    { id: "automation-scripts", group: "core", dir: root, bin: process.execPath, args: ["--test", "scripts/test-automation-scripts.mjs"] },
    { id: "app/agyhq", group: "apps", dir: path.join(root, "apps", "agyhq"), bin: NPM_BIN, args: ["test"] },
    { id: "app/growth-launchpad", group: "apps", dir: path.join(root, "apps", "growth-launchpad"), bin: NPM_BIN, args: ["test"] },
    { id: "app/soundcloud-album-generator", group: "apps", dir: path.join(root, "apps", "soundcloud-album-generator"), bin: NPM_BIN, args: ["test"] },
    { id: "app/x-connector", group: "apps", dir: path.join(root, "apps", "x-connector"), bin: NPM_BIN, args: ["test"] },
    { id: "app/wonder-engine", group: "apps", dir: path.join(root, "apps", "wonder-engine"), bin: NPM_BIN, args: ["test"] },
    { id: "app/kokaine-variation-midi", group: "apps", dir: path.join(root, "apps", "kokaine-variation-midi"), bin: process.execPath, args: ["verify_midi.mjs"] },
    { id: "gh/ableton-release-studio", group: "github-repos", dir: path.join(root, "apps", "github-repos", "ableton-release-studio"), bin: NPM_BIN, args: ["test"], optionalLocal: true },
    { id: "gh/agent-cache-guard", group: "github-repos", dir: path.join(root, "apps", "github-repos", "agent-cache-guard"), bin: NPM_BIN, args: ["test"], optionalLocal: true },
    { id: "gh/creator-growth-mcp", group: "github-repos", dir: path.join(root, "apps", "github-repos", "creator-growth-mcp"), bin: NPM_BIN, args: ["test"], optionalLocal: true },
    { id: "gh/oracle-playtest-gate", group: "github-repos", dir: path.join(root, "apps", "github-repos", "oracle-playtest-gate"), bin: NPM_BIN, args: ["test"], optionalLocal: true },
  ];
}

export function runHygieneAudit(root = ROOT) {
  const findings = [];
  const add = (level, check, msg) => findings.push({ level, check, msg });

  // 1. Verify no sensitive/secret files are tracked by git
  const tracked = execCmd("git", ["ls-files"], root, 15_000);
  if (tracked.ok) {
    const files = tracked.output.split(/\r?\n/).filter(Boolean);
    const forbiddenRe = /(?:^|\/)(?:\.env(?:\..+)?|\.dev\.vars|\.edge-token\.local|\.sc-session\.local\.json|.*\.keystore|.*\.jks)$/i;
    for (const f of files) {
      if (f.endsWith(".example")) continue;
      if (forbiddenRe.test(f)) add("ERROR", "tracked-secret-file", `Sensitive file tracked in git: ${f}`);
    }
  } else {
    add("WARN", "git-ls-files", "Could not list tracked git files");
  }

  // 2. Verify deploy-edge-billing forwarder has zero drift
  const appsForwarder = path.join(root, "apps", "scripts", "deploy-edge-billing.mjs");
  if (fs.existsSync(appsForwarder)) {
    const body = fs.readFileSync(appsForwarder, "utf8");
    if (!body.includes("../../scripts/deploy-edge-billing.mjs")) {
      add("WARN", "script-drift", "apps/scripts/deploy-edge-billing.mjs does not forward to root scripts/deploy-edge-billing.mjs");
    }
  }

  // 3. Edge billing static check (when github-repos exist)
  const ghDir = path.join(root, "apps", "github-repos");
  if (fs.existsSync(ghDir)) {
    const edgeRes = execCmd(process.execPath, ["scripts/deploy-edge-billing.mjs", "--static-only"], root, 30_000);
    if (!edgeRes.ok) add("ERROR", "edge-billing-static", `deploy-edge-billing --static-only failed: ${edgeRes.output.slice(0, 200)}`);
    else {
      const warns = edgeRes.output.split(/\r?\n/).filter((l) => l.startsWith("WARN "));
      for (const w of warns) add("WARN", "edge-billing", w.replace(/^WARN\s+/, ""));
    }
  }

  // 4. Skill SHA-256 Seal Check (advisory WARN — never silently overrides constitutional hashes)
  const sealRes = execCmd(process.execPath, ["scripts/check-all-skills.mjs"], root, 30_000);
  if (!sealRes.ok) {
    const failLines = sealRes.output.split(/\r?\n/).filter((l) => l.includes("FAIL"));
    add(
      "WARN",
      "skill-seal-drift",
      `${failLines.length} skill seal finding(s) in .agents/skills (.self-improve hashes older than SKILL.md): ${failLines.join(" | ")}`,
    );
  }

  const errors = findings.filter((f) => f.level === "ERROR").length;
  return { status: errors ? "fail" : "pass", findings };
}

export function runGitOverview(root = ROOT) {
  const repos = [{ name: "root (ai-agents-factory)", dir: root }];
  const ghRoot = path.join(root, "apps", "github-repos");
  if (fs.existsSync(ghRoot)) {
    for (const ent of fs.readdirSync(ghRoot, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(ghRoot, ent.name);
      if (ent.isDirectory() && fs.existsSync(path.join(full, ".git"))) {
        repos.push({ name: `github-repos/${ent.name}`, dir: full });
      }
    }
  }

  return repos.map((r) => {
    const st = execCmd("git", ["status", "-sb"], r.dir, 10_000);
    if (!st.ok) return { name: r.name, branch: "unknown", dirtyCount: -1 };
    const lines = st.output.split(/\r?\n/).filter(Boolean);
    const branch = (lines[0] || "").replace(/^##\s*/, "");
    return { name: r.name, branch, dirtyCount: Math.max(0, lines.length - 1) };
  });
}

export function formatMarkdownReport(report) {
  const lines = [
    `# AI Agents Factory — Automated Health Report`,
    ``,
    `- **Generated:** \`${report.generatedAt}\``,
    `- **Overall Status:** **${report.ok ? "PASS" : "FAIL"}**`,
    `- **Duration:** \`${(report.totalMs / 1000).toFixed(2)}s\``,
    `- **Test Suites:** ${report.summary.passed} passed, ${report.summary.failed} failed, ${report.summary.skipped} skipped`,
    ``,
  ];

  if (report.builds.length) {
    lines.push(`## Builds`, ``, `| Target | Status | Duration |`, `| --- | --- | ---: |`);
    for (const b of report.builds) {
      lines.push(`| \`${b.id}\` | ${b.status.toUpperCase()} | ${b.ms}ms |`);
    }
    lines.push(``);
  }

  lines.push(`## Test Suites`, ``, `| Suite | Group | Status | Duration | Summary |`, `| --- | --- | --- | ---: | --- |`);
  for (const s of report.suites) {
    lines.push(`| \`${s.id}\` | ${s.group} | ${s.status.toUpperCase()} | ${s.ms}ms | ${s.summary.replace(/\|/g, "\\|")} |`);
  }

  if (report.releaseSurfaces) {
    lines.push(``, `## Release Surfaces`, ``);
    const { site, playStore } = report.releaseSurfaces;
    lines.push(`- **NOBIS23 Werkstatt:** ${site.status.toUpperCase()}${site.metrics?.htmlFiles ? ` (${site.metrics.htmlFiles} HTML, ${site.metrics.localRefsChecked} local refs, ${site.metrics.sitemapUrls} sitemap URLs, ${site.metrics.rssItems} RSS items)` : ""}`);
    lines.push(`- **Google Play Store Bundles:** ${playStore.status.toUpperCase()}${playStore.apps?.length ? ` (${playStore.apps.length} apps validated: ${playStore.apps.map((a) => a.dir).join(", ")})` : ""}`);
    for (const f of [...(site.findings || []), ...(playStore.findings || [])]) {
      lines.push(`  - [${f.level}] \`${f.check}\`: ${f.msg}`);
    }
  }

  if (report.hygiene) {
    lines.push(``, `## Hygiene & Advisory Findings (${report.hygiene.status.toUpperCase()})`, ``);
    if (!report.hygiene.findings.length) lines.push(`- Zero hygiene errors or warnings.`);
    for (const f of report.hygiene.findings) {
      lines.push(`- **[${f.level}] \`${f.check}\`**: ${f.msg}`);
    }
  }

  if (report.gitRepos?.length) {
    lines.push(``, `## Git Repositories`, ``, `| Repo | Branch / Sync | Dirty Files |`, `| --- | --- | ---: |`);
    for (const g of report.gitRepos) {
      lines.push(`| \`${g.name}\` | \`${g.branch}\` | ${g.dirtyCount} |`);
    }
  }

  lines.push(``);
  return lines.join("\n");
}

export function runDoctor({ testAllOnly = false, withBuild = false, writeReport = false } = {}) {
  const start = performance.now();
  const builds = [];

  if (withBuild) {
    const buildTargets = [
      { id: "root-monorepo", dir: ROOT, bin: NPM_BIN, args: ["run", "build"] },
      { id: "app/agyhq", dir: path.join(ROOT, "apps", "agyhq"), bin: NPM_BIN, args: ["run", "build"] },
      { id: "app/growth-launchpad", dir: path.join(ROOT, "apps", "growth-launchpad"), bin: NPM_BIN, args: ["run", "build"] },
    ];
    for (const bt of buildTargets) {
      if (!fs.existsSync(bt.dir)) continue;
      const r = execCmd(bt.bin, bt.args, bt.dir, 180_000);
      builds.push({ id: bt.id, status: r.ok ? "pass" : "fail", ms: r.ms, tail: r.ok ? "ok" : r.output.slice(-400) });
    }
  }

  const suites = [];
  for (const s of getTestSuites(ROOT)) {
    if (!fs.existsSync(s.dir)) {
      if (s.optionalLocal) {
        suites.push({ id: s.id, group: s.group, status: "skipped", ms: 0, summary: "local-only repo not present" });
        continue;
      }
      suites.push({ id: s.id, group: s.group, status: "fail", ms: 0, summary: "directory missing" });
      continue;
    }
    const r = execCmd(s.bin, s.args, s.dir, 120_000);
    suites.push({
      id: s.id,
      group: s.group,
      status: r.ok ? "pass" : "fail",
      ms: r.ms,
      summary: summarizeTestOutput(r.output),
      ...(r.ok ? {} : { tail: r.output.slice(-800) }),
    });
  }

  const releaseSurfaces = testAllOnly ? null : verifyAllReleaseSurfaces();
  const hygiene = testAllOnly ? null : runHygieneAudit(ROOT);
  const gitRepos = testAllOnly ? [] : runGitOverview(ROOT);

  const passed = suites.filter((s) => s.status === "pass").length;
  const failed = suites.filter((s) => s.status === "fail").length;
  const skipped = suites.filter((s) => s.status === "skipped").length;
  const buildsFailed = builds.filter((b) => b.status === "fail").length;
  const releaseFailed = releaseSurfaces ? !releaseSurfaces.ok : false;
  const hygieneFailed = hygiene ? hygiene.status === "fail" : false;

  const report = {
    generatedAt: new Date().toISOString(),
    ok: failed === 0 && buildsFailed === 0 && !releaseFailed && !hygieneFailed,
    totalMs: Math.round(performance.now() - start),
    summary: { passed, failed, skipped, buildsFailed },
    builds,
    suites,
    releaseSurfaces,
    hygiene,
    gitRepos,
  };

  if (writeReport) {
    fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });
    fs.writeFileSync(path.join(ARTIFACTS_DIR, "factory-health.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
    fs.writeFileSync(path.join(ARTIFACTS_DIR, "factory-health.md"), formatMarkdownReport(report), "utf8");
  }

  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const asJson = argv.includes("--json");
  const testAllOnly = argv.includes("--test-all");
  const withBuild = argv.includes("--with-build");
  const writeReport = argv.includes("--write-report");

  const report = runDoctor({ testAllOnly, withBuild, writeReport });

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`=== AI AGENTS FACTORY DOCTOR (${report.ok ? "PASS" : "FAIL"}) in ${(report.totalMs / 1000).toFixed(2)}s ===`);
    if (report.builds.length) {
      console.log("\n[Builds]");
      for (const b of report.builds) console.log(`  ${b.status.toUpperCase().padEnd(7)} ${b.id.padEnd(28)} ${String(b.ms).padStart(5)}ms`);
    }
    console.log("\n[Test Suites]");
    for (const s of report.suites) {
      console.log(`  ${s.status.toUpperCase().padEnd(7)} ${s.id.padEnd(32)} ${String(s.ms).padStart(5)}ms  ${s.summary}`);
      if (s.tail) console.log(`          ${s.tail.split(/\r?\n/).slice(-3).join(" | ")}`);
    }
    if (report.releaseSurfaces) {
      console.log("\n[Release Surfaces]");
      console.log(`  ${report.releaseSurfaces.site.status.toUpperCase().padEnd(7)} nobis23-werkstatt`);
      console.log(`  ${report.releaseSurfaces.playStore.status.toUpperCase().padEnd(7)} play-store-ready (${report.releaseSurfaces.playStore.apps?.length ?? 0} apps)`);
    }
    if (report.hygiene) {
      console.log(`\n[Hygiene & Advisory: ${report.hygiene.status.toUpperCase()}]`);
      if (!report.hygiene.findings.length) console.log("  OK      Zero errors or warnings");
      for (const f of report.hygiene.findings) console.log(`  ${f.level.padEnd(7)} ${f.check}: ${f.msg}`);
    }
    if (report.gitRepos.length) {
      console.log("\n[Git Sync]");
      for (const g of report.gitRepos) console.log(`  ${g.name.padEnd(36)} ${g.branch.padEnd(28)} dirty=${g.dirtyCount}`);
    }
    if (writeReport) {
      console.log(`\nReports written: artifacts/factory-health.md & artifacts/factory-health.json`);
    }
  }
  process.exit(report.ok ? 0 : 1);
}
