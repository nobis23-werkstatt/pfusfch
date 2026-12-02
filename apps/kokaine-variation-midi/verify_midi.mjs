import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const { verifyMidiBuffer } = await import(
  pathToFileURL(
    "C:/Users/paulf/.gemini/config/skills/ableton-midi-coproducer/scripts/midi-check.mjs"
  ).href
);

const dir = path.resolve(
  "c:/Users/paulf/Documents/ai-agents-factory/apps/kokaine-variation-midi"
);
const files = [
  ["01_kokaine_tribe_bass.mid", "acid"],
  ["02_kokaine_hook_drop1.mid", "motive"],
  ["03_kokaine_psy_break_arp.mid", "motive"],
  ["04_kokaine_909_drop.mid", "drums"],
];

const sigs = new Map();
let totalErrors = 0;
for (const [f, type] of files) {
  const buf = fs.readFileSync(path.join(dir, f));
  const v = verifyMidiBuffer(buf, type);
  const dup = sigs.has(v.signature)
    ? `DUPLICATE of ${sigs.get(v.signature)}`
    : "unique";
  sigs.set(v.signature, f);
  totalErrors += v.errors.length + (dup !== "unique" ? 1 : 0);
  console.log(
    `${f} [${type}]: notes=${v.noteCount}, ticks=${v.totalTicks} (${
      v.totalTicks / 1920
    } bars), errors=${v.errors.length}, ${dup}`
  );
  if (v.errors.length) console.error(v.errors);
}
process.exit(totalErrors ? 1 : 0);
