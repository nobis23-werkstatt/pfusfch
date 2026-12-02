import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildTransformPlan, scanTransformation } from "./transform-audit.mjs";

test("transform-audit: detects residual old-target terms in file content and filenames", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "transform-it-test-"));
  try {
    fs.writeFileSync(path.join(tmp, "app.mjs"), 'const key = "oldphone_v1";\nconst mode = "pixel-10a";\n');
    fs.writeFileSync(path.join(tmp, "Build-OldPhone.ps1"), "echo build\n");

    const failScan = scanTransformation(tmp, {
      fromTerms: ["oldphone"],
      toAnchors: ["pixel-10a", "privacy-shield"],
    });
    assert.equal(failScan.ok, false);
    assert.equal(failScan.residualHits.length, 2);
    assert.deepEqual(failScan.missingAnchors, ["privacy-shield"]);

    fs.rmSync(path.join(tmp, "Build-OldPhone.ps1"));
    fs.writeFileSync(
      path.join(tmp, "app.mjs"),
      'const key = "pixel_10a_v1";\nconst features = ["pixel-10a", "privacy-shield"];\n'
    );

    const okScan = scanTransformation(tmp, {
      fromTerms: ["oldphone"],
      toAnchors: ["pixel-10a", "privacy-shield"],
    });
    assert.equal(okScan.ok, true);
    assert.equal(okScan.residualHits.length, 0);
    assert.equal(okScan.missingAnchors.length, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("transform-audit: builds structured constraint plan", () => {
  const plan = buildTransformPlan({
    fromTerms: ["udc-sharp"],
    toAnchors: ["punch-hole-safe", "privacy-luminance"],
  });
  assert.equal(plan.removeOrMigrate.length, 1);
  assert.equal(plan.requiredTargetCapabilities.length, 2);
});
