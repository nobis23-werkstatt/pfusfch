#!/usr/bin/env node
// Counts characters (Unicode code points) of every store text in PLAY_STORE_LISTING.md against its limit.
//   node play-kit/check-listing.mjs        exit 0 = all within limits, 1 = overflow / missing, 2 = usage
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function extractTexts(md) {
  const out = [];
  const re = /<!-- limit:(\d+) id:([\w-]+) -->\s*\r?\n```[^\n]*\r?\n([\s\S]*?)\r?\n```/g;
  for (const m of md.matchAll(re)) out.push({ id: m[2], limit: Number(m[1]), text: m[3] });
  return out;
}

export function checkListing(md) {
  const rows = extractTexts(md).map((t) => {
    const len = [...t.text].length;
    return { id: t.id, limit: t.limit, length: len, ok: len <= t.limit && len > 0 };
  });
  const required = ["en-title", "en-short", "en-full", "en-notes", "de-title", "de-short", "de-full", "de-notes"];
  const missing = required.filter((id) => !rows.some((r) => r.id === id));
  return { rows, missing, ok: missing.length === 0 && rows.every((r) => r.ok) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const file = process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), "PLAY_STORE_LISTING.md");
  if (!fs.existsSync(file)) {
    console.error("usage: check-listing.mjs [PLAY_STORE_LISTING.md]");
    process.exit(2);
  }
  const res = checkListing(fs.readFileSync(file, "utf8"));
  for (const r of res.rows) console.log(`${r.ok ? "OK  " : "FAIL"} ${r.id.padEnd(9)} ${String(r.length).padStart(4)}/${r.limit}`);
  for (const id of res.missing) console.error(`MISSING ${id}`);
  process.exit(res.ok ? 0 : 1);
}
