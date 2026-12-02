import test from "node:test";
import assert from "node:assert/strict";
import { generateTrackPlan, generateOrganicCurve, lintSunoPrompt, evaluateLoudness } from "./tekno-blueprint.mjs";

test("generateTrackPlan hält <=5 Spuren gleichzeitig und prüft 3-10-Min-Fenster", () => {
  const ok = generateTrackPlan({ bpm: 180, bars: 277, key: "Bm" });
  assert.equal(ok.valid, true);
  assert.ok(ok.maxSimultaneousTracks <= 5);
  assert.ok(ok.durationMin >= 3 && ok.durationMin <= 10);

  const tooShort = generateTrackPlan({ bpm: 200, bars: 40 });
  assert.equal(tooShort.valid, false);
});

test("generateOrganicCurve erzeugt exponentiellen Anlauf + Vor-Peak-Dip + Stufen-Plateau", () => {
  const c = generateOrganicCurve({ startBar: 129, bars: 44, min: 0.1, max: 0.9 });
  assert.ok(c.pointCount >= 10);
  const preScheitel = c.points[3].value;
  const dip = c.points[4].value;
  const peak = c.points[6].value;
  assert.ok(dip < preScheitel, "Vor-Peak-Dip muss unter dem Zwischen-Scheitel liegen");
  assert.ok(peak > preScheitel, "Haupt-Ausbruch muss über Zwischen-Scheitel steigen");
});

test("lintSunoPrompt fängt tekno->Afrobeats-Falle und 8-bit/Psytrance ab", () => {
  assert.deepEqual(lintSunoPrompt("hypnotic underground techno, 180 BPM, B minor, acid 303"), []);
  const errs = lintSunoPrompt("hard tekno 8-bit rolling 16th bass");
  assert.equal(errs.length, 3);
});

test("evaluateLoudness berechnet exakten Master-Limiter-Threshold auf -9 LUFS Ziel", () => {
  const low = evaluateLoudness({ lufs: -11.0, tp: -1.1, durationSec: 369, currentThresholdDb: -8.0 });
  assert.equal(low.ok, false);
  assert.equal(low.limiterAdjustment.recommendedThresholdDb, -10.0);

  const good = evaluateLoudness({ lufs: -9.1, tp: -1.1, durationSec: 369, currentThresholdDb: -10.0 });
  assert.equal(good.ok, true);
});
