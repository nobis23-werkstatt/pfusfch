import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createDefaultBoard, parkIdea, promoteIdea, finishLane, build5dScaffold } from "./beet-waechter.mjs";

const cliPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "beet-waechter.mjs");

test("48h-Gate, monotone IDs und 1-Projekt-pro-Spur-Invariante greifen hart", () => {
  const b = createDefaultBoard();
  const idea1 = parkIdea(b, { title: "NOBIS23 EP Release", lane: 2, lever: "2 Tracks fertig gemastert", now: "2026-11-20T10:00:00Z" });
  const early = promoteIdea(b, { id: idea1.id, now: "2026-11-21T10:00:00Z" });
  assert.equal(early.ok, false);

  const ok1 = promoteIdea(b, { id: idea1.id, now: "2026-11-22T12:00:00Z" });
  assert.equal(ok1.ok, true);

  // Nächste geparkte Idee erhält idea-2 (keine Kollision mit aktivem idea-1)
  const idea2 = parkIdea(b, { title: "Neues Spiel um Mitternacht", lane: 2, lever: "Spontaner Funke", now: "2026-11-22T13:00:00Z" });
  assert.equal(idea2.id, "idea-2");

  const blocked = promoteIdea(b, { id: idea2.id, now: "2026-11-25T12:00:00Z" });
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason, /bereits belegt/);

  finishLane(b, { lane: 2, note: "Bei Octiive eingereicht", now: "2026-11-26T12:00:00Z" });
  const ok2 = promoteIdea(b, { id: idea2.id, now: "2026-11-26T12:05:00Z" });
  assert.equal(ok2.ok, true);
});

test("CLI liefert bei fehlendem --title sauber Exit 2 (Aufruffehler)", () => {
  const r = spawnSync(process.execPath, [cliPath, "park", "dummy-board.json"], { encoding: "utf8" });
  assert.equal(r.status, 2);
});

test("build5dScaffold klemmt Runden zwischen 1 und 12 und nennt alle 5 Dimensionen", () => {
  const s = build5dScaffold("Moll-Motiv-Werkbank", 99);
  assert.equal(s.rounds, 12);
  assert.equal(s.dimensions.length, 5);
});
