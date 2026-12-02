import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const { buildMidiBuffer, verifyMidiBuffer } = await import(
  pathToFileURL(
    "C:/Users/paulf/.gemini/config/skills/ableton-midi-coproducer/scripts/midi-check.mjs"
  ).href
);

const TPB = 480;
const BAR = TPB * 4; // 1920
const BPM = 180;
const outDir = path.resolve(
  "c:/Users/paulf/Documents/ai-agents-factory/apps/kokaine-variation-midi"
);

// Helper: bar (1-based), beat (1-based, 1..4.75), durBeats, pitch (MIDI), vel
function note(events, bar, beat, durBeats, pitch, vel) {
  const start = Math.round(((bar - 1) * 4 + (beat - 1)) * TPB);
  const dur = Math.max(30, Math.round(durBeats * TPB));
  events.push({ tick: start, type: "on", pitch, vel });
  events.push({ tick: start + dur, type: "off", pitch, vel: 0 });
}

// 1) 05_bridge_bass_anlauf.mid (8 bars: 233|1..241|1, acid [30..66])
// Schleicht auf Offbeats rein (B1=47 -> G1=43 -> E1=40 -> Gb1=42) mit Oktav-Sprung, Stopp auf 8|2.5 vor Vakuum!
{
  const ev = [];
  const bars = [
    [1, 47, 72], [2, 47, 78],
    [3, 43, 82], [4, 43, 88],
    [5, 40, 92], [6, 40, 96],
    [7, 42, 102],
  ];
  for (const [b, p, v] of bars) {
    for (const bt of [1.5, 2.5, 3.5]) note(ev, b, bt, 0.45, p, v);
    if (b % 2 === 0) {
      note(ev, b, 4.25, 0.22, p, v - 6);
      note(ev, b, 4.5, 0.45, p + 12, Math.min(118, v + 12)); // Oktav-Bounce wie KOK Bass!
    } else {
      note(ev, b, 4.5, 0.45, p, v + 4);
    }
  }
  // Takt 8 (240): nur 1.5 & 2.5 auf Fis1/Fis2 mit Legato-Slide, ab Schlag 3 komplettes Vakuum vor 241|1!
  note(ev, 8, 1.5, 0.52, 42, 108); // leichter Slide in 2.0
  note(ev, 8, 2.0, 0.45, 54, 116);
  note(ev, 8, 2.5, 0.45, 42, 112);
  fs.writeFileSync(
    path.join(outDir, "05_bridge_bass_anlauf.mid"),
    buildMidiBuffer({ events: ev, totalTicks: 8 * BAR, bpm: BPM })
  );
}

// 2) 06_bridge_automata_to_kok_lead.mid (16 bars: 225|1..241|1, motive [48..84])
// Phase 1 (1..8): Automata 3g4 Polyrhythmus (Gb2=54 / C3=60 / B2=59) + Atem-Pausen
// Phase 2 (9..16): Mutiert schrittweise in KOK Hook Tease (E2=52, G2=55, B2=59, Gb2=54, E3=64, Gb3=66)
{
  const ev = [];
  const grid3g4 = [
    [0, 1.0], [0, 2.5], [0, 4.0],
    [1, 1.5], [1, 3.0], [1, 4.5],
    [2, 2.0], [2, 3.5],
  ];
  // Bars 1..3: Original Automata Echo (Gb2=54 & C3=60 Tritonus), Bar 4: Reset Oktave B2->Gb3
  grid3g4.forEach(([bo, bt], idx) => {
    note(ev, 1 + bo, bt, 0.25, idx % 2 === 0 ? 54 : 60, 96 - idx * 2);
  });
  note(ev, 4, 1.0, 0.5, 59, 92);
  note(ev, 4, 3.5, 0.5, 66, 88);

  // Bars 5..7: Mutation Richtung E-Moll/h-Moll (Gb2=54 -> G2=55 -> E2=52), Bar 8: Atem
  const mutPitches = [54, 59, 55, 54, 52, 55, 59, 54];
  grid3g4.forEach(([bo, bt], idx) => {
    note(ev, 5 + bo, bt, 0.25, mutPitches[idx], 94 + idx * 2);
  });
  note(ev, 8, 1.0, 0.75, 52, 98);

  // Bars 9..12 (233..236): Verschmelzung 3g4 + KOK Hook Vorbote
  for (const base of [9, 11]) {
    note(ev, base, 1.0, 0.25, 52, 100);     // E2
    note(ev, base, 1.75, 0.25, 52, 96);     // E2
    note(ev, base, 2.5, 0.25, 55, 102);     // G2
    note(ev, base, 3.5, 0.25, 59, 106);     // B2
    note(ev, base, 4.25, 0.25, 54, 102);    // Gb2
    note(ev, base + 1, 2.5, 0.25, 60, 104); // C3 (Tritonus-Funke aus Automata!)
    note(ev, base + 1, 3.5, 0.25, 64, 110); // E3
    note(ev, base + 1, 4.25, 0.25, 66, 112);// Gb3
  }
  // Bars 13..15 (237..239): Steigendes Tritonus- & Oktav-Pendel unter dem Riser
  for (let b = 13; b <= 15; b++) {
    const v = 102 + (b - 13) * 6;
    note(ev, b, 1.0, 0.25, 52, v);
    note(ev, b, 1.75, 0.25, 55, v);
    note(ev, b, 2.5, 0.25, 59, v + 2);
    note(ev, b, 3.25, 0.25, 60, v + 4);
    note(ev, b, 4.0, 0.25, 64, v + 6);
    note(ev, b, 4.5, 0.25, 66, v + 8);
  }
  // Bar 16 (240): Letzter scharfer Ruf auf 16|1..2.5, ab 16|3 Stille vor dem Drop-In 241|1!
  note(ev, 16, 1.0, 0.5, 64, 116);
  note(ev, 16, 2.0, 0.5, 66, 120);

  fs.writeFileSync(
    path.join(outDir, "06_bridge_automata_to_kok_lead.mid"),
    buildMidiBuffer({ events: ev, totalTicks: 16 * BAR, bpm: BPM })
  );
}

// 3) 07_bridge_pad_atem.mid (16 bars: 225|1..241|1, acid [30..66])
// 3-Takt-Flächen + 1-Takt-Atem wie in Beginning: B2(59) -> Gb3(66) -> E3(64) -> Gb3(66, stoppt vor 241|1)
{
  const ev = [];
  note(ev, 1, 1.0, 12.0, 59, 88);  // Bars 1..3: H (B2), Bar 4: Atem
  note(ev, 5, 1.0, 12.0, 66, 90);  // Bars 5..7: Fis (Gb3), Bar 8: Atem
  note(ev, 9, 1.0, 12.0, 64, 92);  // Bars 9..11: E (E3), Bar 12: Atem
  note(ev, 13, 1.0, 14.0, 66, 96); // Bars 13..16.5: Fis-Spannung, reißt auf 16|3 trocken ab!
  fs.writeFileSync(
    path.join(outDir, "07_bridge_pad_atem.mid"),
    buildMidiBuffer({ events: ev, totalTicks: 16 * BAR, bpm: BPM })
  );
}

// 4) 08_bridge_909_tribal_roll.mid (16 bars: 225|1..241|1, drums [35..81])
// Db1=37 Rim, D1=38 Snare, Eb1=39 Clap, Gb1=42 Closed Hat, Ab1=44 Low Tom, A1=45 Mid Tom
{
  const ev = [];
  // Bars 1..4: Leere Weite, nur leiser Rim-Herzschlag auf 2.5 / 4.25 ab Takt 3
  for (let b = 3; b <= 8; b++) {
    note(ev, b, 2.5, 0.25, 37, 52 + b * 2);
    note(ev, b, 4.25, 0.25, 37, 48 + b * 2);
    if (b >= 5) {
      note(ev, b, 1.75, 0.25, 44, 58 + b * 2); // Low Tom Ghost
      note(ev, b, 3.5, 0.25, 45, 56 + b * 2);  // Mid Tom Ghost
    }
  }
  // Bars 9..15 (233..239): 16tel-Closed-Hat fadet rein + Tribal Toms
  for (let b = 9; b <= 15; b++) {
    const baseVel = 36 + (b - 9) * 5; // 36 -> 66
    for (let s = 0; s < 16; s++) {
      const bt = 1 + s * 0.25;
      const accent = s % 4 === 0 ? 12 : s % 4 === 2 ? 6 : 0;
      note(ev, b, bt, 0.2, 42, Math.min(82, baseVel + accent));
    }
    note(ev, b, 2.5, 0.25, 37, 68);
    note(ev, b, 4.25, 0.25, 37, 66);
    if (b >= 13) {
      note(ev, b, 1.5, 0.25, 44, 76 + (b - 13) * 6);
      note(ev, b, 3.75, 0.25, 45, 78 + (b - 13) * 6);
    }
  }
  // Bar 16 (240): 8tel->16tel Snare/Clap Roll bis 16|3, dann Vakuum + Rim/Clap Pickup auf 16|4.5!
  for (let s = 0; s < 8; s++) {
    const bt = 1 + s * 0.25; // Beats 1.00 .. 2.75
    note(ev, 16, bt, 0.2, 38, 72 + s * 6);
  }
  note(ev, 16, 3.0, 0.25, 39, 112); // scharfer Clap auf der 3, dann Stille!
  note(ev, 16, 4.5, 0.25, 37, 104); // Rim Pickup direkt in 241|1

  fs.writeFileSync(
    path.join(outDir, "08_bridge_909_tribal_roll.mid"),
    buildMidiBuffer({ events: ev, totalTicks: 16 * BAR, bpm: BPM })
  );
}

// Harte Binär-Prüfung (Invariant 3)
const checkList = [
  ["05_bridge_bass_anlauf.mid", "acid"],
  ["06_bridge_automata_to_kok_lead.mid", "motive"],
  ["07_bridge_pad_atem.mid", "acid"],
  ["08_bridge_909_tribal_roll.mid", "drums"],
];
const sigs = new Map();
let errs = 0;
for (const [f, t] of checkList) {
  const buf = fs.readFileSync(path.join(outDir, f));
  const res = verifyMidiBuffer(buf, t);
  const dup = sigs.has(res.signature);
  sigs.set(res.signature, f);
  errs += res.errors.length + (dup ? 1 : 0);
  console.log(`${f} [${t}]: notes=${res.noteCount}, bars=${res.totalTicks / BAR}, errors=${res.errors.length}, unique=${!dup}`);
  if (res.errors.length) console.error(res.errors);
}
process.exit(errs ? 1 : 0);
