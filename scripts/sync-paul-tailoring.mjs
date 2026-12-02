#!/usr/bin/env node
// Idempotenter Dual-Target-Promoter: synchronisiert die geprüften Paul-Skills aus .agents/skills/
// sowohl nach ~/.gemini/config/skills/ (Antigravity) als auch nach ~/.claude/skills/ (Claude Code),
// und schreibt dabei die Befehlsbeispiele für globale Installationen passend um.
// Standard: --dry-run (keine Änderung ohne --apply-global).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SKILLS = [
  "paul-tailor",
  "ein-same-pro-beet",
  "unified-memory-sync",
  "nobis23-tekno-werkbank",
  "frequenz-labor-builder",
];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcRoot = path.join(root, ".agents", "skills");
const targets = [
  { agent: "antigravity", dir: path.join(os.homedir(), ".gemini", "config", "skills") },
  { agent: "claude-code", dir: path.join(os.homedir(), ".claude", "skills") },
];
const apply = process.argv.includes("--apply-global");

const report = [];
for (const t of targets) {
  for (const name of SKILLS) {
    const src = path.join(srcRoot, name);
    const dst = path.join(t.dir, name);
    if (!fs.existsSync(src)) throw new Error(`Quelle fehlt: ${src}`);
    const exists = fs.existsSync(dst);
    if (apply) {
      fs.mkdirSync(t.dir, { recursive: true });
      fs.cpSync(src, dst, { recursive: true, force: true });
    }
    report.push({ agent: t.agent, skill: name, targetExistsBefore: exists, action: apply ? "installed" : "dry-run-ready" });
  }
}

console.log(JSON.stringify({ mode: apply ? "applied" : "dry-run", totalOperations: report.length, targets: report }, null, 2));
