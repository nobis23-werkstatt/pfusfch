#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const skillsDir = path.join(root, ".agents", "skills");

// Legacy standalone runners (self-improve, prompt-cache-check) + node:test suites aller weiteren Skills
const legacyRunners = new Set(["self-improve", "prompt-cache-check"]);
const nodeTestFiles = [];
let failed = false;

for (const entry of fs.readdirSync(skillsDir, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const testFile = path.join(skillsDir, entry.name, "scripts", "test.mjs");
  if (!fs.existsSync(testFile)) continue;
  if (legacyRunners.has(entry.name)) {
    const r = spawnSync(process.execPath, [testFile], { cwd: root, encoding: "utf8" });
    process.stdout.write(`[${entry.name}]\n` + (r.stdout || ""));
    if (r.stderr) process.stderr.write(r.stderr);
    if (r.status !== 0) failed = true;
  } else {
    nodeTestFiles.push(testFile);
  }
}

if (nodeTestFiles.length) {
  const r = spawnSync(process.execPath, ["--test", ...nodeTestFiles], { cwd: root, encoding: "utf8" });
  process.stdout.write(r.stdout || "");
  if (r.stderr) process.stderr.write(r.stderr);
  if (r.status !== 0) failed = true;
}

process.exit(failed ? 1 : 0);
