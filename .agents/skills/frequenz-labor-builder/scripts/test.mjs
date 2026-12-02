import test from "node:test";
import assert from "node:assert/strict";
import { CURATED_PRESETS, validatePreset, render24BitStereoWav } from "./frequenz-gen.mjs";

test("alle kuratierten Presets bestehen die Evidenz- & Psychoakustik-Validierung", () => {
  for (const p of CURATED_PRESETS) {
    assert.deepEqual(validatePreset(p), [], `Preset ${p.id} fehlgeschlagen`);
  }
});

test("validatePreset blockiert fehlende Evidenzstufe, Binaural >35 Hz und verdeckte Subliminals", () => {
  const bad = validatePreset({
    carrierHz: 220,
    beatHz: 40,
    mode: "bin",
    subliminal: true,
    subliminalCarrierHz: 17500,
  });
  assert.ok(bad.some((e) => e.includes("evidenceGrade")));
  assert.ok(bad.some((e) => e.includes("> 35 Hz")));
  assert.ok(bad.some((e) => e.includes("transcript")));
  assert.ok(bad.some((e) => e.includes(">16 kHz")));
});

test("render24BitStereoWav erzeugt gültigen 24-Bit RIFF/WAVE-Header unter -3 dBFS Peak", () => {
  const res = render24BitStereoWav({ carrierHz: 220, beatHz: 40, mode: "iso", noise: "pink", seconds: 1, sampleRate: 96000, fadeSec: 0.2 });
  assert.equal(res.buffer.toString("ascii", 0, 4), "RIFF");
  assert.equal(res.buffer.toString("ascii", 8, 12), "WAVE");
  assert.equal(res.buffer.readUInt16LE(22), 2); // Stereo
  assert.equal(res.buffer.readUInt32LE(24), 96000); // 96 kHz Hi-Res
  assert.equal(res.buffer.readUInt16LE(34), 24); // 24-Bit
  assert.equal(res.buffer.length, 44 + 96000 * 2 * 3);
  assert.ok(res.peakDbfs <= -2.9, `Peak ${res.peakDbfs} dBFS überschreitet Headroom`);
});
