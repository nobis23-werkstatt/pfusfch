import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC_DIR = path.join(ROOT, "public");
const ANDROID_ASSETS_DIR = path.join(ROOT, "android", "app", "src", "main", "assets", "public");

test("manifest.webmanifest is valid PWA JSON and all icons exist", () => {
  const manifestPath = path.join(PUBLIC_DIR, "manifest.webmanifest");
  assert.ok(fs.existsSync(manifestPath), "manifest.webmanifest must exist");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  assert.ok(manifest.name && manifest.short_name, "manifest must have name and short_name");
  assert.equal(manifest.display, "standalone");
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length > 0, "manifest must declare icons");
  for (const icon of manifest.icons) {
    const rel = String(icon.src || "").replace(/^\/+/, "");
    assert.ok(fs.existsSync(path.join(PUBLIC_DIR, rel)), `manifest icon missing: ${icon.src}`);
  }
});

test("service worker sw.js compiles cleanly and pre-caches only existing local assets", () => {
  const swPath = path.join(PUBLIC_DIR, "sw.js");
  const code = fs.readFileSync(swPath, "utf8");
  assert.doesNotThrow(() => new vm.Script(code, { filename: "sw.js" }), "sw.js must be valid JavaScript");
  const assetsMatch = code.match(/const\s+ASSETS\s*=\s*(\[[^\]]+\])/);
  assert.ok(assetsMatch, "sw.js must define ASSETS array");
  const assets = JSON.parse(assetsMatch[1]);
  assert.ok(assets.includes("/index.html"), "ASSETS must include /index.html");
  for (const asset of assets) {
    if (asset === "/") continue;
    const rel = asset.replace(/^\/+/, "");
    assert.ok(fs.existsSync(path.join(PUBLIC_DIR, rel)), `pre-cached asset missing: ${asset}`);
  }
});

test("public/index.html compiles inline JS cleanly and honors 100% offline + zero-leak invariants", () => {
  const html = fs.readFileSync(path.join(PUBLIC_DIR, "index.html"), "utf8");
  assert.match(html, /<!DOCTYPE html>/i);
  assert.match(html, /href="\/manifest\.webmanifest"/);
  assert.match(html, /href="\/icon\.svg"/);

  // Every inline script block must parse as valid JS
  const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)];
  assert.ok(scripts.length > 0, "index.html must include application script");
  scripts.forEach((m, idx) => {
    const body = m[1].trim();
    if (!body) return;
    assert.doesNotThrow(
      () => new vm.Script(body, { filename: `index.html#script-${idx}` }),
      `inline script #${idx} must compile cleanly`,
    );
  });

  // 100% offline promise: no external script/stylesheet/tracker loads
  assert.doesNotMatch(html, /<script[^>]+src=["']https?:\/\//i, "no external scripts allowed");
  assert.doesNotMatch(html, /<link[^>]+rel=["']stylesheet["'][^>]+href=["']https?:\/\//i, "no external stylesheets allowed");
  assert.doesNotMatch(html, /google-analytics|googletagmanager|doubleclick|facebook\.net/i, "no trackers allowed");

  // Hygiene: no local filesystem paths or live API keys
  assert.doesNotMatch(html, /[A-Za-z]:\\Users\\|\/Users\/[A-Za-z0-9_.-]+\//, "no local user paths allowed");
  assert.doesNotMatch(html, /\b(sk-ant-|sk-proj-|AIza[0-9A-Za-z_-]{35}|gh[pousr]_[A-Za-z0-9_]{20,})/, "no API keys allowed");
});

test("Play Store safety: no self-hosted .apk download links and all external links open in external browser", () => {
  const html = fs.readFileSync(path.join(PUBLIC_DIR, "index.html"), "utf8");
  assert.doesNotMatch(html, /href=["'][^"']*\.apk["']/i, "Play Store policy forbids direct APK download links inside app");
  const extLinks = [...html.matchAll(/<a\s+([^>]*href=["']https?:\/\/[^"']+["'][^>]*)>/gi)];
  assert.ok(extLinks.length >= 6, "expected external ecosystem links");
  for (const m of extLinks) {
    assert.match(m[1], /target=["']_blank["']/i, `external link must have target="_blank": ${m[1]}`);
    assert.match(m[1], /rel=["'][^"']*noopener/i, `external link must have rel="noopener": ${m[1]}`);
  }
});

test("2x Scale: provides 6 distinct psychoacoustic presets, FFT spectrum toggle, dB ceiling, and persistent 48h Beet-Board", () => {
  const html = fs.readFileSync(path.join(PUBLIC_DIR, "index.html"), "utf8");
  const presets = [...html.matchAll(/data-preset=["']([a-z0-9]+)["']/g)].map((m) => m[1]);
  assert.deepEqual(presets, ["schumann", "alpha10", "gamma40", "theta6", "phi", "brownshield"]);
  assert.match(html, /id="sl-audio-db"[^>]*max="-6"/, "audio gain ceiling must cap at -6 dBFS");
  assert.match(html, /id="btn-scope-mode"/, "must expose waveform/FFT toggle");
  assert.match(html, /wonder_beet_v2/, "must persist Ein-Same-pro-Beet board in localStorage");
  assert.match(html, /FORTY_EIGHT_H_MS\s*=\s*48\s*\*\s*3600\s*\*\s*1000/, "must enforce 48-hour idea pond gate");
});

test("sync-android.mjs passes syntax check and Android assets (if present) match public/", () => {
  const syncScript = path.join(ROOT, "scripts", "sync-android.mjs");
  const check = spawnSync(process.execPath, ["--check", syncScript], { encoding: "utf8" });
  assert.equal(check.status, 0, check.stderr);

  if (fs.existsSync(ANDROID_ASSETS_DIR)) {
    for (const file of ["index.html", "manifest.webmanifest", "sw.js", "icon.svg"]) {
      const pubFile = path.join(PUBLIC_DIR, file);
      const andFile = path.join(ANDROID_ASSETS_DIR, file);
      assert.ok(fs.existsSync(andFile), `Android asset missing: ${file}`);
      assert.equal(
        fs.readFileSync(andFile, "utf8"),
        fs.readFileSync(pubFile, "utf8"),
        `Android asset drifted from public/${file} — run: npm run android:sync`,
      );
    }
    const leakedApks = fs.readdirSync(ANDROID_ASSETS_DIR).filter((f) => f.endsWith(".apk"));
    assert.deepEqual(leakedApks, [], "sync-android must never copy .apk files into Android assets");
  }
});
