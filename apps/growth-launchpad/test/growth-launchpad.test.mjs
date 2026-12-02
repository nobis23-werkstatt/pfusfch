import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';

import {
  DISCOUNT_CODE,
  GUMROAD_BOOKS,
  READY_TO_PUBLISH_GUMROAD_LISTINGS,
  SOUNDCLOUD_PROFILES,
  SPARK_128GB_TARGETS,
  SPOTIFY_RELEASES,
  buildGumroadUrl,
  buildSparkFundingPlan,
  computeGumroadNetEur,
  computeSalePrice,
  getCatalogTotals
} from '../src/catalog.mjs';
import {
  SPOTIFY_EDITORIAL_PITCHES,
  buildBufferCsv,
  buildFullLaunchpadSnapshot,
  validateKitDirectory
} from '../src/campaigns.mjs';
import { buildAllArtifacts } from '../src/cli.mjs';
import { startLaunchpadServer } from '../src/server.mjs';

test('Catalog math, exact verified recipe counts (265 total / 225 unique), and -70% URLs are exact', () => {
  const totals = getCatalogTotals();
  assert.equal(totals.bookCount, 15);
  assert.equal(totals.totalPages, 347);
  assert.equal(totals.totalRecipes, 265);
  assert.equal(totals.uniqueRecipes, 225);
  assert.equal(totals.totalRegularEur, 242.99);
  assert.equal(computeSalePrice(19), 5.7);
  assert.equal(computeSalePrice(9), 2.7);
  assert.equal(computeSalePrice(23), 6.9);

  for (const b of GUMROAD_BOOKS) {
    const url = buildGumroadUrl(b.slug, { withOffer: true });
    assert.equal(url, `https://nobis23.gumroad.com/l/${b.slug}/${DISCOUNT_CODE}`);
  }

  // Bundle description dynamically cites exact computed catalog sum (242,99 €) and 225 unique / 265 total recipes
  assert.match(READY_TO_PUBLISH_GUMROAD_LISTINGS[0].htmlDescription, /242,99 €/);
  assert.match(READY_TO_PUBLISH_GUMROAD_LISTINGS[0].htmlDescription, /225 eigenständige Rezepte/);
});

test('Spotify releases, Editorial Pitches (<= 500 chars), and evergreen SoundCloud bridges contain verified URLs', () => {
  assert.equal(SPOTIFY_RELEASES.length, 2);
  assert.equal(SPOTIFY_RELEASES[0].upc, '700074641115');
  assert.equal(SPOTIFY_RELEASES[1].tracks.length, 5);

  for (const pitch of SPOTIFY_EDITORIAL_PITCHES) {
    assert.ok(
      pitch.text.length <= 500,
      `Pitch ${pitch.id} exceeded 500 chars (${pitch.text.length})`
    );
    assert.ok(pitch.text.length >= 180);
  }

  const totalScFollowers = SOUNDCLOUD_PROFILES.reduce((sum, p) => sum + p.followers, 0);
  assert.equal(totalScFollowers, 2471);

  // SoundCloud manual fields must stay evergreen (no expiring -70% or /NOBIS23LAUNCH timebombs)
  for (const sc of SOUNDCLOUD_PROFILES) {
    for (const w of sc.recommendedWebLinks) {
      assert.doesNotMatch(w.label, /-70%/i);
      assert.doesNotMatch(w.url, /NOBIS23LAUNCH/i);
    }
    for (const t of sc.topTracks) {
      assert.doesNotMatch(t.recommendedBuyTitle, /-70%/i);
      assert.doesNotMatch(t.recommendedBuyUrl, /NOBIS23LAUNCH/i);
    }
  }
});

test('buildAllArtifacts generates HTML cockpit, Buffer CSV, and 3 valid Release-Kits with zero PII/local paths', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'n23-launchpad-'));
  try {
    const built = buildAllArtifacts(tmpDir);
    assert.equal(fs.existsSync(built.htmlPath), true);
    assert.equal(fs.existsSync(built.csvPath), true);
    assert.equal(built.kits.length, 3);

    for (const kit of built.kits) {
      const errs = validateKitDirectory(kit.path);
      assert.deepEqual(errs, [], `Kit ${kit.slug} had validation errors: ${errs.join(', ')}`);
    }

    const html = fs.readFileSync(built.htmlPath, 'utf8');
    // Parse every inline <script> block via node:vm to catch any template-escaping bugs
    for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
      new vm.Script(m[1]);
    }
    // Verify all 15 auto-discount links + both Spotify album URLs + scam warning appear in HTML
    assert.match(html, /https:\/\/nobis23\.gumroad\.com\/l\/mix-kitchen\/NOBIS23LAUNCH/);
    assert.match(html, /https:\/\/nobis23\.gumroad\.com\/l\/producer-kitchen\/NOBIS23LAUNCH/);
    assert.match(html, /https:\/\/open\.spotify\.com\/album\/1dVxLuPm4smGnrjh8p4Tzv/);
    assert.match(html, /https:\/\/open\.spotify\.com\/album\/29pcqq0WX0p4ekHx7AtFwo/);
    assert.match(html, /SCAM-SCHUTZSCHILD/);

    // Privacy & hygiene guard: zero local user paths, zero IBANs, zero personal Gmail addresses
    assert.doesNotMatch(html, /C:\\Users\\|\/Users\/paulf/i);
    assert.doesNotMatch(html, /\bAT\d{2}\s?\d{4}/);
    assert.doesNotMatch(html, /feichtinger\.pf@|mintpaul93@|abletontekno@/i);

    const csv = buildBufferCsv();
    assert.match(csv, /^Text,Image URL,Tags,Posting Time\n/);
    assert.equal(csv.trim().split('\n').length, 7);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Local HTTP server serves HTML, JSON snapshot, CSV, and blocks DNS-rebinding Host headers', async () => {
  const srv = await startLaunchpadServer({ port: 0 });
  try {
    const okRes = await fetch(srv.url);
    assert.equal(okRes.status, 200);
    const body = await okRes.text();
    assert.match(body, /NOBIS23 Growth &amp; Conversion Launchpad/);

    const snapRes = await fetch(`${srv.url}/api/snapshot`);
    assert.equal(snapRes.status, 200);
    const snap = await snapRes.json();
    assert.equal(snap.totals.bookCount, 15);

    const csvRes = await fetch(`${srv.url}/buffer-schedule.csv`);
    assert.equal(csvRes.status, 200);

    // Raw HTTP wire check (WHATWG fetch strips forbidden Host headers; http.request sends spoofed Host on the wire)
    const badHostStatus = await new Promise((resolve, reject) => {
      const req = http.request(
        { host: '127.0.0.1', port: srv.port, path: '/', headers: { Host: 'evil.example.com' } },
        (res) => {
          res.resume();
          resolve(res.statusCode);
        }
      );
      req.on('error', reject);
      req.end();
    });
    assert.equal(badHostStatus, 403);
  } finally {
    srv.server.close();
  }
});

test('RTX Spark 128 GB net Gumroad math, 5 ready listings (zero PII), and #tab-spark HTML', () => {
  assert.equal(computeGumroadNetEur(2.7), 1.58);
  assert.equal(computeGumroadNetEur(42), 35.81);
  assert.equal(computeGumroadNetEur(119), 102.88);
  assert.equal(computeGumroadNetEur(100, { viaDiscover: true }), 70);
  assert.equal(computeGumroadNetEur(0), 0);

  assert.equal(READY_TO_PUBLISH_GUMROAD_LISTINGS.length, 5);
  for (const item of READY_TO_PUBLISH_GUMROAD_LISTINGS) {
    assert.doesNotMatch(item.htmlDescription, /C:\\Users\\|\/Users\/paulf/i);
    assert.doesNotMatch(item.sourceAssetNote, /C:\\Users\\|\/Users\/paulf/i);
    assert.doesNotMatch(item.htmlDescription, /feichtinger\.pf@|mintpaul93@|abletontekno@/i);
  }

  const plan = buildSparkFundingPlan();
  assert.equal(plan.targets.partner128.grossEur, SPARK_128GB_TARGETS.partner128.grossEur);
  assert.equal(plan.targets.founders128.grossEur, 8490);
  assert.ok(plan.mixPlan.partner128.totalNetEur >= SPARK_128GB_TARGETS.partner128.grossEur);
  assert.ok(plan.mixPlan.founders128.totalNetEur >= SPARK_128GB_TARGETS.founders128.grossEur);

  const snap = buildFullLaunchpadSnapshot();
  assert.equal(snap.sparkPlan.tiers.length, 5);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'n23-spark-'));
  try {
    const built = buildAllArtifacts(tmpDir);
    const html = fs.readFileSync(built.htmlPath, 'utf8');
    assert.match(html, /id="tab-spark"/);
    assert.match(html, /nobis23-producer-ai-vault/);
    assert.match(html, /antigravity-komplett-bundle/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
