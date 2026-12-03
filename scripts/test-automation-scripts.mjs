import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  readPngDimensions,
  isValidZipArchive,
  parsePlayStoreTexte,
  verifyStaticSite,
  verifyPlayStoreBundles,
} from "./verify-release-surfaces.mjs";
import { TARGETS as ROOT_TARGETS, checkTarget as rootCheckTarget } from "./deploy-edge-billing.mjs";
import { TARGETS as APPS_TARGETS, checkTarget as appsCheckTarget } from "../apps/scripts/deploy-edge-billing.mjs";
import { formatMarkdownReport, getTestSuites } from "./factory-doctor.mjs";

function makeMinimalPng(width, height) {
  const buf = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write("IHDR", 12, "ascii");
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

function makeFakeZip(size = 128) {
  const buf = Buffer.alloc(size);
  Buffer.from([0x50, 0x4b, 0x03, 0x04]).copy(buf, 0);
  return buf;
}

test("readPngDimensions reads exact IHDR width/height and rejects non-PNG", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "png-check-"));
  try {
    const good = path.join(tmp, "icon.png");
    const bad = path.join(tmp, "bad.png");
    fs.writeFileSync(good, makeMinimalPng(512, 512));
    fs.writeFileSync(bad, Buffer.from("not a png file at all 1234567890"));
    assert.deepEqual(readPngDimensions(good), { ok: true, width: 512, height: 512 });
    assert.equal(readPngDimensions(bad).ok, false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("isValidZipArchive validates PK header and rejects corrupted/empty files", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "zip-check-"));
  try {
    const good = path.join(tmp, "app.aab");
    const bad = path.join(tmp, "broken.aab");
    fs.writeFileSync(good, makeFakeZip(1024));
    fs.writeFileSync(bad, Buffer.alloc(128, 0x41));
    assert.equal(isValidZipArchive(good).ok, true);
    assert.equal(isValidZipArchive(bad).ok, false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("verifyPlayStoreBundles catches wrong icon size, >80 char short desc, and missing privacy page", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "play-check-"));
  try {
    const playDir = path.join(tmp, "play");
    const siteDir = path.join(tmp, "site");
    const appDir = path.join(playDir, "1-demo");
    fs.mkdirSync(appDir, { recursive: true });
    fs.mkdirSync(siteDir, { recursive: true });

    fs.writeFileSync(path.join(appDir, "demo-release.aab"), makeFakeZip(2048));
    fs.writeFileSync(path.join(appDir, "demo-icon-512.png"), makeMinimalPng(256, 256)); // wrong size!
    fs.writeFileSync(path.join(appDir, "demo-feature-1024x500.png"), makeMinimalPng(1024, 500));
    fs.writeFileSync(path.join(appDir, "demo-screen-1.png"), makeMinimalPng(1080, 1920));
    fs.writeFileSync(path.join(appDir, "demo-screen-2.png"), makeMinimalPng(1080, 1920));
    fs.writeFileSync(
      path.join(appDir, "TEXTE.txt"),
      [
        "APP: Demo App (dev.demo.app)",
        "Datenschutz-URL: https://nobis23-werkstatt.netlify.app/privacy-missing.html",
        "",
        "KURZBESCHREIBUNG:",
        "X".repeat(85),
        "",
        "VOLLSTÄNDIGE BESCHREIBUNG:",
        "Gültige Beschreibung.",
        "",
        "VERSIONSHINWEISE (1.0.0):",
        "Erste Version.",
      ].join("\n"),
    );

    const res = verifyPlayStoreBundles(playDir, siteDir);
    assert.equal(res.status, "fail");
    assert.ok(res.findings.some((f) => f.check === "1-demo:icon"));
    assert.ok(res.findings.some((f) => f.check === "1-demo:short-desc"));
    assert.ok(res.findings.some((f) => f.check === "1-demo:privacy-sync"));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("verifyStaticSite catches broken local links, inline JS errors, and missing security headers", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "site-check-"));
  try {
    fs.writeFileSync(path.join(tmp, "index.html"), '<!doctype html><img src="/img/missing.png"><script>const x = (;</script>');
    fs.writeFileSync(path.join(tmp, "anomalien.html"), "<!doctype html><p>ok</p>");
    fs.writeFileSync(path.join(tmp, "anomalien.xml"), "<rss><channel><item><title>1</title></item></channel></rss>");
    fs.writeFileSync(path.join(tmp, "impressum.html"), "<!doctype html>");
    fs.writeFileSync(path.join(tmp, "datenschutz.html"), "<!doctype html>");
    fs.writeFileSync(path.join(tmp, "404.html"), "<!doctype html>");
    fs.writeFileSync(path.join(tmp, "manifest.webmanifest"), '{"name":"Test","icons":[]}');
    fs.writeFileSync(path.join(tmp, "robots.txt"), "User-agent: *\nSitemap: https://example.com/sitemap.xml\n");
    fs.writeFileSync(path.join(tmp, "sitemap.xml"), "<urlset></urlset>");
    fs.writeFileSync(path.join(tmp, "llms.txt"), "# ok");
    fs.writeFileSync(path.join(tmp, "netlify.toml"), '[build]\npublish = "."\n');

    const res = verifyStaticSite(tmp);
    assert.equal(res.status, "fail");
    assert.ok(res.findings.some((f) => f.check === "broken-link"));
    assert.ok(res.findings.some((f) => f.check === "inline-js"));
    assert.ok(res.findings.some((f) => f.check === "security-header"));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("deploy-edge-billing root & apps forwarder share identical exports and checkTarget reference", () => {
  assert.strictEqual(ROOT_TARGETS, APPS_TARGETS);
  assert.strictEqual(rootCheckTarget, appsCheckTarget);
  assert.ok("oracle-playtest-gate" in ROOT_TARGETS);
  assert.ok("creator-growth-mcp" in ROOT_TARGETS);
});

test("parsePlayStoreTexte and factory-doctor Markdown formatter produce valid structured output", () => {
  const parsed = parsePlayStoreTexte("APP: Test\nDatenschutz-URL: https://example.com/p.html\n\nKURZBESCHREIBUNG:\nKurz.\n\nVOLLSTÄNDIGE BESCHREIBUNG:\nLang.\n\nVERSIONSHINWEISE:\nNeu.");
  assert.equal(parsed.shortDesc, "Kurz.");
  assert.equal(parsed.fullDesc, "Lang.");
  assert.equal(parsed.releaseNotes, "Neu.");

  assert.ok(getTestSuites().length >= 10);
  const md = formatMarkdownReport({
    generatedAt: "2026-12-02T08:00:00.000Z",
    ok: true,
    totalMs: 1234,
    summary: { passed: 2, failed: 0, skipped: 0 },
    builds: [],
    suites: [{ id: "core-vitest", group: "core", status: "pass", ms: 400, summary: "49 passed" }],
    releaseSurfaces: null,
    hygiene: { status: "pass", findings: [] },
    gitRepos: [{ name: "root", branch: "main", dirtyCount: 0 }],
  });
  assert.match(md, /Overall Status:\*\* \*\*PASS\*\*/);
  assert.match(md, /`core-vitest`/);
});
