import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const midiCheckUrl = pathToFileURL(
  "C:/Users/paulf/.gemini/config/skills/ableton-midi-coproducer/scripts/midi-check.mjs"
).href;
const { buildMidiBuffer } = await import(midiCheckUrl);

const TPB = 480;
const BAR = TPB * 4; // 1920 ticks per 4/4 bar
const OUT_DIR = path.resolve(
  "c:/Users/paulf/Documents/ai-agents-factory/apps/kokaine-variation-midi"
);
fs.mkdirSync(OUT_DIR, { recursive: true });

function addNote(events, bar, beat, durBeats, pitch, vel) {
  const start = Math.round(((bar - 1) * 4 + (beat - 1)) * TPB);
  const dur = Math.round(durBeats * TPB);
  events.push({ tick: start, type: "on", pitch, vel });
  events.push({ tick: start + dur, type: "off", pitch, vel: 0 });
}

function addNoteTicks(events, startTick, durTicks, pitch, vel) {
  events.push({ tick: startTick, type: "on", pitch, vel });
  events.push({ tick: startTick + durTicks, type: "off", pitch, vel: 0 });
}

// 1. 01_kokaine_tribe_bass.mid (303 Acid/Bassline in range [30..66] with 20-tick legato slides + accents >= 115, 8 bars, 180 BPM)
{
  const events = [];
  const sections = [
    [1, 2, 40, 42, 43, 47, 52], // E2 Gb2 G2 B2 E3
    [3, 4, 47, 49, 50, 54, 59], // B2 Db3 D3 Gb3 B3
    [5, 6, 43, 45, 47, 50, 55], // G2 A2 B2 D3 G3
    [7, 8, 42, 43, 47, 48, 54], // Gb2 G2 B2 C3 Gb3
  ];
  for (const [b1, b2, r, s2, s3, s5, oct] of sections) {
    for (const b of [b1, b2]) {
      const base = (b - 1) * BAR;
      // Offbeats + 16th legato slides (120 + 20 = 140 ticks overlap into next step) & accents (118-122)
      addNoteTicks(events, base + 240, 220, r, 102); // .5
      addNoteTicks(events, base + 360, 140, r, 118); // .75 slide into beat 2
      addNoteTicks(events, base + 480, 105, s2, 92); // 2.0
      addNoteTicks(events, base + 720, 220, s3, 104); // 2.5
      addNoteTicks(events, base + 960, 140, s5, 120); // 3.0 accent+slide
      addNoteTicks(events, base + 1200, 220, r, 104); // 3.5
      if (b === b2) {
        addNoteTicks(events, base + 1560, 140, r, 96); // 4.25 slide into 4.5 pop
        addNoteTicks(events, base + 1680, 220, oct, 122); // 4.5 octave accent
      } else {
        addNoteTicks(events, base + 1560, 140, s2, 94); // 4.25 slide
        addNoteTicks(events, base + 1680, 220, r, 106); // 4.5
      }
    }
  }
  const buf = buildMidiBuffer({ events, totalTicks: 8 * BAR, bpm: 180 });
  fs.writeFileSync(path.join(OUT_DIR, "01_kokaine_tribe_bass.mid"), buf);
}

// 2. 02_kokaine_hook_drop1.mid (motive range [48..84], 8 bars, 180 BPM)
{
  const events = [];
  for (const offset of [0, 4]) {
    addNote(events, 1 + offset, 1, 0.25, 52, 114);
    addNote(events, 1 + offset, 1.75, 0.25, 52, 114);
    addNote(events, 1 + offset, 2.5, 0.25, 55, 114);
    addNote(events, 1 + offset, 3.5, 0.25, 59, 114);
    addNote(events, 1 + offset, 4.25, 0.25, 54, 114);

    addNote(events, 2 + offset, 1, 0.5, 64, 118);
    addNote(events, 2 + offset, 2.5, 0.25, 67, 110);
    addNote(events, 2 + offset, 3.5, 0.25, 59, 110);
    addNote(events, 2 + offset, 4.25, 0.25, 60, 110);

    addNote(events, 3 + offset, 1, 0.25, 52, 114);
    addNote(events, 3 + offset, 1.75, 0.25, 52, 114);
    addNote(events, 3 + offset, 2.5, 0.25, 55, 114);
    addNote(events, 3 + offset, 3.5, 0.25, 60, 114);
    addNote(events, 3 + offset, 4.25, 0.25, 59, 114);

    addNote(events, 4 + offset, 1, 0.5, 54, 120);
    addNote(events, 4 + offset, 2.5, 0.5, 60, 120);
    addNote(events, 4 + offset, 3.5, 0.5, 66, 120);
    if (offset === 0) addNote(events, 4 + offset, 4.5, 0.5, 66, 120);
  }
  const buf = buildMidiBuffer({ events, totalTicks: 8 * BAR, bpm: 180 });
  fs.writeFileSync(path.join(OUT_DIR, "02_kokaine_hook_drop1.mid"), buf);
}

// 3. 03_kokaine_psy_break_arp.mid (motive range [48..84], 8 bars, 180 BPM)
{
  const events = [];
  const seq = [64, 67, 71, 66, 72, 71]; // E3 G3 B3 Gb3 C4 B3 (Ableton C3=60)
  const tripTicks = TPB / 3; // 160 ticks = exact eighth-triplet
  const totalNotes = 90; // 7 bars (84) + 2 beats of bar 8 (6), cutting at 8|3
  for (let i = 0; i < totalNotes; i++) {
    const start = i * tripTicks;
    const pitch = seq[i % seq.length];
    const vel = i >= 84 ? 114 : 98;
    events.push({ tick: start, type: "on", pitch, vel });
    events.push({ tick: start + tripTicks - 10, type: "off", pitch, vel: 0 });
  }
  const buf = buildMidiBuffer({ events, totalTicks: 8 * BAR, bpm: 180 });
  fs.writeFileSync(path.join(OUT_DIR, "03_kokaine_psy_break_arp.mid"), buf);
}

// 4. 04_kokaine_909_drop.mid (16 bars, exact 909 Core Kit drumMap: NO Kick 36 so it pairs cleanly with t1 NEU Kick!)
// drumMap: Db1=37 Rim, D1=38 Snare, Eb1=39 Clap, Gb1=42 CH, Ab1=44 LowTom, A1=45 MidTom, Bb1=46 OH, B1=47 HiTom, C2=48 Crash, D2=50 Ride
{
  const events = [];
  for (let b = 1; b <= 16; b++) {
    if (b === 8 || b === 16) {
      // Bar 8 & 16 tribal tom + snare turnaround fill matching t3/s4
      addNote(events, b, 3, 0.25, 47, b === 16 ? 114 : 112); // B1 Hi Tom
      addNote(events, b, 3.5, 0.25, 45, b === 16 ? 114 : 112); // A1 Mid Tom
      addNote(events, b, 4, 0.25, 44, b === 16 ? 114 : 112); // Ab1 Low Tom
      addNote(events, b, 4.25, 0.2, 38, b === 16 ? 114 : 112); // D1 Snare fill
      addNote(events, b, 4.5, 0.2, 38, b === 16 ? 114 : 112);
      addNote(events, b, 4.75, 0.2, 38, b === 16 ? 114 : 112);
      continue;
    }
    for (let step = 0; step < 16; step++) {
      const beat = 1 + step * 0.25;
      const hatVel = [92, 52, 74, 52][step % 4];
      addNote(events, b, beat, 0.2, 42, hatVel); // Gb1 Closed Hat
    }
    for (let q = 1; q <= 4; q++) {
      addNote(events, b, q, 0.4, 50, 88); // D2 Ride
      addNote(events, b, q + 0.5, 0.4, 46, 108); // Bb1 Offbeat Open Hat
    }
    addNote(events, b, 2, 0.4, 39, 112); // Eb1 Clap
    addNote(events, b, 4, 0.4, 39, 112);
    addNote(events, b, 2, 0.4, 38, 100); // D1 Snare
    addNote(events, b, 4, 0.4, 38, 100);
  }
  addNote(events, 1, 1, 0.5, 48, 110); // C2 Crash
  addNote(events, 9, 1, 0.5, 48, 110); // C2 Crash

  const buf = buildMidiBuffer({ events, totalTicks: 16 * BAR, bpm: 180 });
  fs.writeFileSync(path.join(OUT_DIR, "04_kokaine_909_drop.mid"), buf);
}

console.log("Exported updated 4 Floxytek Kokaine Variation MIDI stems to", OUT_DIR);
