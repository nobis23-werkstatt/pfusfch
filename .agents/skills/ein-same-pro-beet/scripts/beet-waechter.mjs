#!/usr/bin/env node
// Deterministischer 3-Spuren- & 48h-Ideenteich-Wächter + 5D-Gerüst.
// Nutzung:
//   node beet-waechter.mjs init <board.json>
//   node beet-waechter.mjs status <board.json> [--now ISO]
//   node beet-waechter.mjs park <board.json> --title "..." --lane 2|3 --lever "..." [--now ISO]
//   node beet-waechter.mjs finish <board.json> --lane 2|3 [--note "..."] [--now ISO]
//   node beet-waechter.mjs promote <board.json> --id <ideaId> [--now ISO]
//   node beet-waechter.mjs 5d --topic "..." [--rounds 3]
// Exit 0 = ok, 1 = Fokus-Sperre greift, 2 = Aufruffehler. Node >= 18, keine Abhängigkeiten.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOURS_48_MS = 48 * 60 * 60 * 1000;

export function createDefaultBoard() {
  return {
    nextSeq: 1,
    lanes: {
      1: { name: "Fundament (Gesundheit, Wohnen, Basis-Cashflow)", permanent: true },
      2: { name: "Haupt-Werk (1 Fokus-Projekt bis Finish)", active: null },
      3: { name: "Spiel-/Code-Abenteuer (max. 1 parallel)", active: null },
    },
    pond: [],
    archive: [],
  };
}

export function parkIdea(board, { title, lane = 2, lever = "", now = new Date().toISOString() }) {
  const targetLane = Number(lane);
  if (targetLane !== 2 && targetLane !== 3) throw new Error("Spur muss 2 oder 3 sein");
  if (!title?.trim()) throw new Error("Titel fehlt (--title erforderlich)");
  const createdMs = Date.parse(now);
  if (Number.isNaN(createdMs)) throw new Error("Ungültiger Zeitstempel (--now)");
  const readyAfter = new Date(createdMs + HOURS_48_MS).toISOString();
  const seq = Number(board.nextSeq) || board.pond.length + board.archive.length + 1;
  board.nextSeq = seq + 1;
  const id = `idea-${seq}`;
  const entry = { id, title: title.trim(), lane: targetLane, lever: lever.trim(), createdAt: now, readyAfter };
  board.pond.push(entry);
  return entry;
}

export function finishLane(board, { lane, note = "abgeschlossen", now = new Date().toISOString() }) {
  const l = board.lanes[String(lane)];
  if (!l || l.permanent) throw new Error("Nur Spur 2 oder 3 kann abgeschlossen werden");
  if (!l.active) return null;
  const done = { ...l.active, finishedAt: now, note };
  board.archive.push(done);
  l.active = null;
  return done;
}

export function promoteIdea(board, { id, now = new Date().toISOString(), nextStep = "" }) {
  if (!id?.trim()) throw new Error("Ideen-ID fehlt (--id erforderlich)");
  const idx = board.pond.findIndex((x) => x.id === id);
  if (idx < 0) return { ok: false, reason: `Idee '${id}' nicht im Ideenteich gefunden` };
  const idea = board.pond[idx];
  const laneObj = board.lanes[String(idea.lane)];
  if (laneObj.active) {
    return {
      ok: false,
      reason: `Spur ${idea.lane} ist bereits belegt durch '${laneObj.active.title}'. Erst abschließen oder archivieren (Ein Same pro Beet!).`,
    };
  }
  if (Date.parse(now) < Date.parse(idea.readyAfter)) {
    const leftHours = Math.ceil((Date.parse(idea.readyAfter) - Date.parse(now)) / 3600000);
    return {
      ok: false,
      reason: `48h-Schlaf-Regel aktiv: noch ${leftHours}h Wartezeit bis ${idea.readyAfter}.`,
    };
  }
  board.pond.splice(idx, 1);
  laneObj.active = {
    id: idea.id,
    title: idea.title,
    lever: idea.lever,
    startedAt: now,
    nextStep: nextStep || `Kleinsten <30-min-Startschritt für '${idea.title}' festlegen`,
  };
  return { ok: true, active: laneObj.active };
}

export function build5dScaffold(topic, rounds = 3) {
  const r = Math.max(1, Math.min(12, Number(rounds) || 3));
  return {
    topic,
    rounds: r,
    dimensions: ["Zeit", "Maßstab", "Abstraktion", "Gefühl", "Holon-Kohärenz"],
    gate: "Syzygos-Gegenpol je Runde Pflicht (1 Satz stärkster Einwand → hält/bricht)",
    closingRule: "Gipfel-Kette G1..GN + finaler Gegenpol + genau 1 nächster Schritt (<30 min)",
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const [cmd, ...args] = process.argv.slice(2);
  const opt = (flag, def = "") => {
    const idx = args.indexOf(flag);
    return idx >= 0 && args[idx + 1] !== undefined ? args[idx + 1] : def;
  };
  const positional = args.filter((a, i) => !a.startsWith("--") && (i === 0 || !args[i - 1].startsWith("--")));

  if (cmd === "5d") {
    const topic = opt("--topic", positional[0] || "");
    if (!topic) {
      console.error("Nutzung: beet-waechter.mjs 5d --topic \"...\" [--rounds 3]");
      process.exit(2);
    }
    console.log(JSON.stringify(build5dScaffold(topic, opt("--rounds", "3")), null, 2));
    process.exit(0);
  }

  const boardPath = positional[0];
  if (!cmd || !boardPath) {
    console.error("Nutzung: beet-waechter.mjs <init|status|park|finish|promote|5d> <board.json> [...]");
    process.exit(2);
  }

  const load = () => (fs.existsSync(boardPath) ? JSON.parse(fs.readFileSync(boardPath, "utf8")) : createDefaultBoard());
  const save = (b) => {
    fs.mkdirSync(path.dirname(path.resolve(boardPath)), { recursive: true });
    fs.writeFileSync(boardPath, JSON.stringify(b, null, 2) + "\n");
  };

  try {
    if (cmd === "init") {
      const b = load();
      save(b);
      console.log(`init ok: ${boardPath}`);
      process.exit(0);
    }
    const board = load();
    const now = opt("--now", new Date().toISOString());

    if (cmd === "status") {
      const readyIds = board.pond.filter((p) => Date.parse(now) >= Date.parse(p.readyAfter)).map((p) => p.id);
      console.log(JSON.stringify({ lanes: board.lanes, pondCount: board.pond.length, readyIds, pond: board.pond }, null, 2));
      process.exit(0);
    }
    if (cmd === "park") {
      const entry = parkIdea(board, { title: opt("--title"), lane: opt("--lane", "2"), lever: opt("--lever"), now });
      save(board);
      console.log(JSON.stringify(entry, null, 2));
      process.exit(0);
    }
    if (cmd === "finish") {
      const done = finishLane(board, { lane: opt("--lane", "2"), note: opt("--note", "fertig"), now });
      save(board);
      console.log(JSON.stringify({ finished: done }, null, 2));
      process.exit(0);
    }
    if (cmd === "promote") {
      const res = promoteIdea(board, { id: opt("--id"), now, nextStep: opt("--next-step") });
      if (!res.ok) {
        console.error("FOKUS-SPERRE: " + res.reason);
        process.exit(1);
      }
      save(board);
      console.log(JSON.stringify(res.active, null, 2));
      process.exit(0);
    }
    console.error(`Unbekannter Befehl: ${cmd}`);
    process.exit(2);
  } catch (err) {
    console.error("AUFRUFFEhLER: " + err.message);
    process.exit(2);
  }
}
