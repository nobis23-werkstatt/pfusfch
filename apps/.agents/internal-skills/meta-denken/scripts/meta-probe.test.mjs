import test from "node:test";
import assert from "node:assert/strict";
import {
  GOLDEN_POSTMORTEM_CASES,
  buildMetaLadder,
  detectLaneCollisions,
  evaluateMetaPlan,
} from "./meta-probe.mjs";

test("detectLaneCollisions catches nested path write collisions while allowing read-only side lanes", () => {
  const race = detectLaneCollisions([
    { id: "left-main", mode: "write", paths: ["apps/agyhq"] },
    { id: "right-side", mode: "write", paths: ["apps/agyhq/src/app.mjs"] },
  ]);
  assert.equal(race.length, 1);
  assert.equal(race[0].laneB, "right-side");

  const clean = detectLaneCollisions([
    { id: "left-main", mode: "write", paths: ["apps/agyhq"] },
    { id: "right-side", mode: "read", paths: ["apps/agyhq"] },
    { id: "skill-lane", mode: "write", paths: ["apps/.agents/skills/meta-denken"] },
  ]);
  assert.equal(clean.length, 0);
});

test("all 4 real-world postmortem cases produce exact deterministic meta verdicts", () => {
  for (const c of GOLDEN_POSTMORTEM_CASES) {
    const res = evaluateMetaPlan(c);
    assert.equal(res.verdict, c.expectedVerdict, `Mismatch on ${c.id}`);
  }
});

test("buildMetaLadder caps reflection at depth 3 and collapses to a single concrete step", () => {
  const out = buildMetaLadder({
    problem: "UI-Hänger bei parallelen Chats klären",
    assumption: "Beide Fenster laufen unabhängig",
    falsifier: "Gleicher Workspace + gleiches Modell erzeugen Lock/Rate-Contention",
    fastProbe: "Rechte Spur auf Read-Only setzen und Latenz messen",
  });
  assert.equal(out.maxDepth, 3);
  assert.equal(out.levels.length, 4);
  assert.match(out.collapsedAction, /Read-Only/);
});
