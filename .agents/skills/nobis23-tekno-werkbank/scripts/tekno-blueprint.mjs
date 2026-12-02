#!/usr/bin/env node
// Deterministischer Bauplan-, Automationskurven-, Prompt- & LUFS-Rechner für nobis23-tekno-werkbank.
// Nutzung:
//   node tekno-blueprint.mjs plan [--bpm 180] [--bars 277] [--key Bm]
//   node tekno-blueprint.mjs curve [--start-bar 129] [--bars 44] [--min 0.08] [--max 0.88]
//   node tekno-blueprint.mjs check-prompt "<text>"
//   node tekno-blueprint.mjs check-lufs --lufs <-9.1> --tp <-1.0> --duration-sec <369> [--threshold -8]
// Exit 0 = gültig, 1 = Regelverstoß, 2 = Aufruffehler. Node >= 18, keine Abhängigkeiten.
import path from "node:path";
import { fileURLToPath } from "node:url";

export function generateTrackPlan({ bpm = 180, bars = 277, key = "Bm" } = {}) {
  const tempo = Number(bpm);
  const totalBars = Number(bars);
  const renderBars = totalBars + 4; // +4 Takte Hall-/Delay-Ausklang
  const durationMin = +((renderBars * 4) / tempo).toFixed(2);
  const errors = [];

  if (tempo < 140 || tempo > 210) errors.push(`BPM ${tempo} außerhalb Zielbereich 140–210`);
  if (durationMin < 3 || durationMin > 10) {
    errors.push(`Dauer ${durationMin} min (${renderBars} Takte inkl. Ausklang) außerhalb 3–10 min`);
  }

  // 3+1 Abschnitts-Architektur mit max. <= 5 gleichzeitigen Spuren & Spur-Ablöse
  const bIntro = 32;
  const bMain1 = 64;
  const bGap = 16; // Nackter Spannungs-/Comptine-Raum
  const bLeadSolo = 48; // Organische 4-Q-A / Pigments-Fahrt
  const bBuild = 32;
  const bPlateau = Math.max(32, totalBars - (bIntro + bMain1 + bGap + bLeadSolo + bBuild + 29));
  const bOutro = totalBars - (bIntro + bMain1 + bGap + bLeadSolo + bBuild + bPlateau);

  let cursor = 1;
  const sec = (name, len, tracks, note) => {
    const from = cursor;
    const to = cursor + len - 1;
    cursor += len;
    return { name, bars: `${from}–${to}`, lengthBars: len, activeTracks: tracks, activeCount: tracks.length, note };
  };

  const sections = [
    sec("Intro (ohne Kick)", bIntro, ["Motiv", "Ah-Stimme", "Hats"], "Weiches Moll-Motiv + Abdunkeln vor Einsatz"),
    sec("Hauptteil 1 (Walze + Acid)", bMain1, ["Kick", "Bass", "Hats", "Acid", "Anker Stab"], "3+1 Kick, Bass Fassung A (x.25), Stab auf 2 & 4"),
    sec("Atemraum / Comptine-Moment", bGap, ["Motiv", "Covert FM"], "Kick & Acid raus – nacktes Moll-Motiv schafft Sog"),
    sec("Lead-Fahrt (Spur-Ablöse)", bLeadSolo, ["Kick", "Bass", "Hats", "Lead"], "Exponentieller Anlauf → Vor-Peak-Dip → 4-Q-A Ausbruch"),
    sec("Aufbau + Kick-Lücke", bBuild, ["Motiv hart", "Anker Stab", "Hats"], "Letzte 8 Takte Kick stumm, Stab 1 Oktave höher"),
    sec("Plateau / Finale (+1 Oktave & Roar)", bPlateau, ["Kick", "Bass", "Bass 2", "Motiv hart", "Acid"], "Roar 60–400 Hz auf Schlag 4 jedes 2. Takts"),
    sec("Outro (Abbau)", Math.max(8, bOutro), ["Kick", "Bass", "Hats"], "Elemente schrittweise wegnehmen + 4 Takte Ausklang"),
  ];

  const maxSimultaneous = Math.max(...sections.map((s) => s.activeCount));
  if (maxSimultaneous > 5) errors.push(`Maximal 5 Spuren gleichzeitig erlaubt (gefunden: ${maxSimultaneous})`);

  return {
    valid: errors.length === 0,
    errors,
    bpm: tempo,
    key,
    arrangementBars: totalBars,
    renderBarsWithTail: renderBars,
    durationMin,
    maxSimultaneousTracks: maxSimultaneous,
    kick16BarPattern: {
      bars1to3: "1, 2, 3, 4",
      bar4: "1, 2, 3, 4.125, 4.625",
      bars5to7: "1, 2, 3, 4",
      bar8: "stumm (ganztaktige Überraschung)",
      bars9to11: "1, 2, 3, 4",
      bar12: "1, 2, 3, 4.125, 4.625, 4.75",
      bars13to15: "1, 2, 3, 4",
      bar16: "1, 1.75, 2.5 (Rest stumm, kein Wirbel)",
    },
    bassFassungA: "1 Note pro Schlag ab x.25 (~0.62 Beats), Sidechain Kick Post-FX mit 80-Hz-HPF, Ratio 4:1, Auto Release",
    reverseKickCues: [bIntro, bIntro + bMain1 + bGap, bIntro + bMain1 + bGap + bLeadSolo + bBuild],
    sections,
  };
}

export function generateOrganicCurve({ startBar = 129, bars = 44, min = 0.08, max = 0.88 } = {}) {
  const b0 = Number(startBar);
  const len = Math.max(8, Number(bars));
  const lo = Number(min);
  const hi = Number(max);
  const span = hi - lo;
  const round3 = (n) => Math.round(n * 1000) / 1000;

  // Phase 1 (0..32%): exponentieller Anlauf | Phase 2 (32..43%): Atem-Dip | Phase 3 (43..55%): steiler Peak | Phase 4 (55..100%): atmendes Stufen-Plateau
  const anchors = [
    [0.0, 0.0, "Start (Ruhewert)"],
    [0.12, 0.06, "Exponentieller Anlauf 1"],
    [0.24, 0.21, "Exponentieller Anlauf 2"],
    [0.32, 0.52, "Zwischen-Scheitel"],
    [0.39, 0.28, "Vor-Peak-Dip (Atemholen / Sog)"],
    [0.45, 0.44, "Wiederanstieg"],
    [0.52, 0.96, "Haupt-Ausbruch (4 Q A / Macro Peak)"],
    [0.60, 1.0, "Scheitel-Krone"],
    [0.66, 0.78, "Stufen-Plateau 1"],
    [0.78, 0.76, "Plateau-Halt"],
    [0.84, 0.91, "Zweiter organischer Nachschub"],
    [0.91, 0.84, "Auspendeln"],
    [1.0, 0.82, "Phrasengrenze Übergabe"],
  ];

  const points = anchors.map(([frac, norm, phase]) => {
    if (frac >= 1.0) {
      return {
        bar: b0 + len - 1,
        beat: 4.9,
        ppalPos: `${len}|4.9`,
        value: round3(lo + span * norm),
        phase,
      };
    }
    const exactBeat = frac * len * 4;
    const barOffset = Math.floor(exactBeat / 4);
    const beatInBar = +(1 + (exactBeat % 4)).toFixed(2);
    return {
      bar: b0 + barOffset,
      beat: beatInBar,
      ppalPos: `${barOffset + 1}|${beatInBar}`,
      value: round3(lo + span * norm),
      phase,
    };
  });

  return {
    startBar: b0,
    endBar: b0 + len,
    pointCount: points.length,
    ppalEnvelope: points.map((p) => `${p.ppalPos} ${p.value}`).join(" / "),
    points,
  };
}

export function lintSunoPrompt(promptText) {
  const issues = [];
  const t = String(promptText ?? "");
  if (/\btekno\b/i.test(t)) {
    issues.push("'tekno' im Prompt gefunden → in Suno immer 'techno' schreiben (sonst Afrobeats-Fehlrouting)");
  }
  if (/\b(chiptune|8-bit|8bit|afrobeat)\b/i.test(t)) {
    issues.push("Unerwünschte Stil-Beimischung gefunden (chiptune/8-bit/afrobeats)");
  }
  if (/\b(psytrance|rolling 16th bass|triple bass)\b/i.test(t)) {
    issues.push("Psytrance-Triple-Bass-Muster gefunden (verletzt Bass Fassung A)");
  }
  return issues;
}

export function evaluateLoudness({ lufs, tp, durationSec, currentThresholdDb = -8 }) {
  const iLufs = Number(lufs);
  const truePeak = Number(tp);
  const durMin = +(Number(durationSec) / 60).toFixed(2);
  const curThr = Number(currentThresholdDb);
  const issues = [];

  if (iLufs < -10 || iLufs > -8) issues.push(`Integrated LUFS ${iLufs} außerhalb Zielkorridor [-10, -8] LUFS`);
  if (truePeak > -1.0) issues.push(`True Peak ${truePeak} dBFS über Limit -1.0 dBFS`);
  if (durMin < 3 || durMin > 10) issues.push(`Dauer ${durMin} min außerhalb Zielbereich 3–10 min`);

  // Zielmitte -9.0 LUFS; bei Maximize On senkt 1 dB tieferer Threshold den Abstand um ~1 LU (macht ~1 LU lauter)
  const deltaLuToTarget = +(-9.0 - iLufs).toFixed(1);
  const recommendedThresholdDb = +(curThr - deltaLuToTarget).toFixed(1);

  return {
    ok: issues.length === 0,
    issues,
    measured: { lufs: iLufs, truePeakDbfs: truePeak, durationMin: durMin },
    limiterAdjustment: {
      currentThresholdDb: curThr,
      recommendedThresholdDb,
      ceilingOutputDb: -1.0,
    },
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const [cmd, ...args] = process.argv.slice(2);
  const opt = (flag, def) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && args[idx + 1] !== undefined ? args[idx + 1] : def;
  };

  if (cmd === "plan") {
    const res = generateTrackPlan({ bpm: opt("--bpm", 180), bars: opt("--bars", 277), key: opt("--key", "Bm") });
    console.log(JSON.stringify(res, null, 2));
    process.exit(res.valid ? 0 : 1);
  }
  if (cmd === "curve") {
    const res = generateOrganicCurve({
      startBar: opt("--start-bar", 129),
      bars: opt("--bars", 44),
      min: opt("--min", 0.08),
      max: opt("--max", 0.88),
    });
    console.log(JSON.stringify(res, null, 2));
    process.exit(0);
  }
  if (cmd === "check-prompt") {
    const text = args.join(" ");
    if (!text) {
      console.error("Nutzung: tekno-blueprint.mjs check-prompt \"<prompt>\"");
      process.exit(2);
    }
    const issues = lintSunoPrompt(text);
    for (const i of issues) console.error("PROMPT-FEHLER: " + i);
    if (!issues.length) console.log("check-prompt ok: Suno-Regeln eingehalten");
    process.exit(issues.length ? 1 : 0);
  }
  if (cmd === "check-lufs") {
    const res = evaluateLoudness({
      lufs: opt("--lufs", -9),
      tp: opt("--tp", -1.1),
      durationSec: opt("--duration-sec", 369),
      currentThresholdDb: opt("--threshold", -8),
    });
    console.log(JSON.stringify(res, null, 2));
    process.exit(res.ok ? 0 : 1);
  }
  console.error("Nutzung: tekno-blueprint.mjs <plan|curve|check-prompt|check-lufs> [...]");
  process.exit(2);
}
