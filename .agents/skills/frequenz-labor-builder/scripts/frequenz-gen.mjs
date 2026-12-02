#!/usr/bin/env node
// Evidenz-Validator & 24-Bit Stereo PCM Hi-Res WAV-Synthesizer für frequenz-labor-builder.
// Nutzung:
//   node frequenz-gen.mjs presets
//   node frequenz-gen.mjs validate <preset.json>
//   node frequenz-gen.mjs render [--preset <id> | --carrier 200 --beat 7.83 --mode both] [--noise off|pink|brown] [--seconds 5] [--rate 48000] --out <datei.wav>
// Exit 0 = ok, 1 = Validierungsfehler, 2 = Aufruffehler. Node >= 18, keine Abhängigkeiten.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PHI = (1 + Math.sqrt(5)) / 2;

export const CURATED_PRESETS = [
  {
    id: "gamma40",
    name: "Gamma 40 Fokus",
    mode: "iso",
    carrierHz: 220,
    beatHz: 40,
    noise: "pink",
    evidenceGrade: "A",
    rationale: "40-Hz-Amplitudenmodulation (ASSR/Aufmerksamkeitsstudien); isochron für klare Flanken oberhalb 35 Hz.",
  },
  {
    id: "breath_coherence",
    name: "Atem-Kohärenz 0,1 Hz",
    mode: "iso",
    carrierHz: 174,
    beatHz: 0.1,
    noise: "brown",
    evidenceGrade: "B",
    rationale: "6 Atemzüge/Minute (0,1 Hz HRV-Resonanzatmung in Einzelstudien untersucht).",
  },
  {
    id: "alpha_rest",
    name: "Alpha-Ruhe 10 Hz",
    mode: "bin",
    carrierHz: 200,
    beatHz: 10,
    noise: "pink",
    evidenceGrade: "C",
    rationale: "Klassische binaurale 10-Hz-Schwebung (nur mit Kopfhörern wirksam, gemischte klinische Befunde).",
  },
  {
    id: "schumann_phi",
    name: "Schumann × φ (12,67 Hz)",
    mode: "both",
    carrierHz: 220,
    beatHz: +(7.83 * PHI).toFixed(3),
    noise: "pink",
    evidenceGrade: "D",
    rationale: "Mathematisch-ästhetische Kombination aus 7,83 Hz × φ ohne klinischen Wirkungsnachweis; für eigenen Blindtest.",
  },
  {
    id: "control",
    name: "Placebo-Kontrolle (0 Hz Beat)",
    mode: "bin",
    carrierHz: 220,
    beatHz: 0,
    noise: "pink",
    evidenceGrade: "A",
    rationale: "Unmodulierte Referenzprobe für den 25-%-Blindtest gegen Erwartungseffekte.",
  },
];

export function validatePreset(p) {
  const errors = [];
  if (!p || typeof p !== "object") return ["Preset-Objekt fehlt"];
  if (!["A", "B", "C", "D"].includes(p.evidenceGrade)) {
    errors.push("Pflichtfeld 'evidenceGrade' muss A, B, C oder D sein");
  }
  const carrier = Number(p.carrierHz ?? 0);
  const beat = Number(p.beatHz ?? -1);
  if (carrier < 50 || carrier > 1200) errors.push(`carrierHz (${carrier}) außerhalb sicherem Bereich 50–1200 Hz`);
  if (beat < 0 || beat > 120) errors.push(`beatHz (${beat}) außerhalb Bereich 0–120 Hz`);
  if (p.mode === "bin" && beat > 35) {
    errors.push(`Binauraler Beat (${beat} Hz) > 35 Hz zerfällt psychoakustisch – 'iso' oder 'both' verwenden`);
  }
  if (p.subliminal) {
    if (!String(p.transcript || "").trim()) {
      errors.push("Subliminal/Affirmations-Layer ohne sichtbares Klartext-'transcript' ist gesperrt");
    }
    if (Number(p.subliminalCarrierHz || 0) > 16000) {
      errors.push("Ultraschall-/Hochfrequenz-Träger >16 kHz gesperrt (Hochtöner- & Ohrenschutz)");
    }
  }
  if (p.fadeSec !== undefined && Number(p.fadeSec) < 2) {
    errors.push("Ein-/Ausblendrampe ('fadeSec') muss mindestens 2 Sekunden betragen");
  }
  return errors;
}

export function render24BitStereoWav({
  carrierHz = 200,
  beatHz = 7.83,
  mode = "both",
  noise = "pink",
  seconds = 4,
  sampleRate = 48000,
  fadeSec = 2,
} = {}) {
  const sr = Number(sampleRate);
  if (![44100, 48000, 96000, 192000].includes(sr)) {
    throw new Error(`Ungültige Abtastrate ${sr} (erlaubt: 44100, 48000, 96000, 192000)`);
  }
  const dur = Math.max(0.5, Number(seconds));
  const frames = Math.floor(sr * dur);
  const channels = 2;
  const bytesPerSample = 3; // 24-Bit PCM
  const dataSize = frames * channels * bytesPerSample;
  const buf = Buffer.alloc(44 + dataSize);

  // RIFF/WAVE 24-Bit PCM Header
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(channels, 22);
  buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * channels * bytesPerSample, 28);
  buf.writeUInt16LE(channels * bytesPerSample, 32);
  buf.writeUInt16LE(24, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);

  const useBin = (mode === "bin" || mode === "both") && beatHz > 0;
  const useIso = (mode === "iso" || mode === "both") && beatHz > 0;
  const fL = useBin ? carrierHz - beatHz / 2 : carrierHz;
  const fR = useBin ? carrierHz + beatHz / 2 : carrierHz;
  const effFade = Math.min(dur / 2, Math.max(0.05, Number(fadeSec)));
  const ceiling = Math.pow(10, -3 / 20); // -3.0 dBFS ≈ 0.7079

  // Deterministischer PRNG für reproduzierbares Rauschbett
  let seed = 2342369;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };
  let b0 = 0, b1 = 0, b2 = 0, brown = 0;

  let peak = 0;
  let offset = 44;
  for (let i = 0; i < frames; i++) {
    const t = i / sr;
    let env = 1;
    if (t < effFade) env = t / effFade;
    else if (dur - t < effFade) env = Math.max(0, (dur - t) / effFade);

    // Klickfreie Raised-Cosine-AM für Isochron
    const isoMod = useIso ? 0.5 - 0.5 * Math.cos(2 * Math.PI * beatHz * t) : 1.0;
    const mixIso = mode === "both" ? 0.35 + 0.65 * isoMod : isoMod;

    let nVal = 0;
    if (noise === "pink") {
      const w = rand();
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.96300 * b1 + w * 0.2965164;
      b2 = 0.57000 * b2 + w * 1.0526913;
      nVal = (b0 + b1 + b2 + w * 0.1848) * 0.04;
    } else if (noise === "brown") {
      const w = rand();
      brown = (brown + 0.02 * w) / 1.02;
      nVal = brown * 0.18;
    }

    const sL = (Math.sin(2 * Math.PI * fL * t) * 0.55 * mixIso + nVal) * env * ceiling;
    const sR = (Math.sin(2 * Math.PI * fR * t) * 0.55 * mixIso + nVal) * env * ceiling;

    for (const s of [sL, sR]) {
      const clamped = Math.max(-0.999999, Math.min(0.999999, s));
      peak = Math.max(peak, Math.abs(clamped));
      const int24 = Math.round(clamped * 8388607);
      const u24 = int24 < 0 ? int24 + 0x1000000 : int24;
      buf[offset] = u24 & 0xff;
      buf[offset + 1] = (u24 >> 8) & 0xff;
      buf[offset + 2] = (u24 >> 16) & 0xff;
      offset += 3;
    }
  }

  const peakDbfs = peak > 0 ? +(20 * Math.log10(peak)).toFixed(2) : -120;
  return { buffer: buf, sampleRate: sr, channels, bitDepth: 24, frames, peakDbfs };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const [cmd, ...args] = process.argv.slice(2);
  const opt = (flag, def) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && args[idx + 1] !== undefined ? args[idx + 1] : def;
  };

  if (cmd === "presets") {
    console.log(JSON.stringify(CURATED_PRESETS, null, 2));
    process.exit(0);
  }
  if (cmd === "validate") {
    const target = args.find((a) => !a.startsWith("--"));
    if (!target || !fs.existsSync(target)) {
      console.error("Nutzung: frequenz-gen.mjs validate <preset.json>");
      process.exit(2);
    }
    const errs = validatePreset(JSON.parse(fs.readFileSync(target, "utf8")));
    for (const e of errs) console.error("PRESET-FEHLER: " + e);
    if (!errs.length) console.log("validate ok: Preset erfüllt Evidenz- & Sicherheitsregeln");
    process.exit(errs.length ? 1 : 0);
  }
  if (cmd === "render") {
    const out = opt("--out", "");
    if (!out) {
      console.error("Nutzung: frequenz-gen.mjs render [--preset <id>] [--seconds 5] [--rate 48000] --out <datei.wav>");
      process.exit(2);
    }
    const presetId = opt("--preset", "");
    const base = CURATED_PRESETS.find((p) => p.id === presetId) || {};
    const res = render24BitStereoWav({
      carrierHz: Number(opt("--carrier", base.carrierHz ?? 200)),
      beatHz: Number(opt("--beat", base.beatHz ?? 7.83)),
      mode: opt("--mode", base.mode ?? "both"),
      noise: opt("--noise", base.noise ?? "pink"),
      seconds: Number(opt("--seconds", 5)),
      sampleRate: Number(opt("--rate", 48000)),
    });
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    fs.writeFileSync(out, res.buffer);
    console.log(
      JSON.stringify(
        { out: path.resolve(out), bytes: res.buffer.length, sampleRate: res.sampleRate, bitDepth: res.bitDepth, peakDbfs: res.peakDbfs },
        null,
        2
      )
    );
    process.exit(0);
  }
  console.error("Nutzung: frequenz-gen.mjs <presets|validate|render> [...]");
  process.exit(2);
}
