#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const skillsDir = path.join(root, ".agents", "skills");
const siPath = path.join(skillsDir, "self-improve", "scripts", "si.mjs");

let failed = false;
for (const entry of fs.readdirSync(skillsDir, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const dir = path.join(skillsDir, entry.name);
  const res = spawnSync(process.execPath, [siPath, "check", dir], { encoding: "utf8" });
  const out = (res.stdout || res.stderr || "").trim();
  console.log(`[${entry.name}] ${out}`);
  if (res.status !== 0) failed = true;
}
process.exit(failed ? 1 : 0);
