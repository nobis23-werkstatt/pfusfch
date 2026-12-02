import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, it } from "node:test";
import {
  classifyCatalog,
  classifyReleaseFormat,
  cleanTrackTitle,
  createDemoCatalogAndMasters,
  createPkceAuthRequest,
  exportAlbumReleasePackage,
  fetchAuthenticatedCatalog,
  formatSoundCloudTagList,
  generateAlbumProposals,
  inspectAudioMaster,
  inspectCoverArt,
  matchTracksToLocalMasters,
  parseHydrationOrExportPayload,
  parseSoundCloudTagList,
  scanLocalMastersDirectory,
  syncAlbumToSoundCloud,
  toCamelotKey,
  validateAlbumReleasePackage,
  writeSyntheticPngHeader,
  writeSyntheticWav
} from "../src/index.mjs";
import { createStudioServer } from "../src/server.mjs";

const tempDirs = [];
function makeTmpDir(prefix = "sc-album-test-") {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(d);
  return d;
}

afterEach(() => {
  while (tempDirs.length) {
    const dir = tempDirs.pop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("SoundCloud OAuth 2.1, Tag-List & Hydration Parser", () => {
  it("builds valid S256 PKCE authorization URLs and parses multi-word SoundCloud tags", () => {
    const pkce = createPkceAuthRequest({
      clientId: "sc_test_client_123",
      redirectUri: "http://127.0.0.1:4323/oauth/callback"
    });
    assert.ok(pkce.authorizeUrl.includes("https://secure.soundcloud.com/authorize?"));
    assert.ok(pkce.authorizeUrl.includes("code_challenge_method=S256"));
    assert.ok(pkce.codeVerifier.length > 30);

    const parsed = parseSoundCloudTagList('"hard tekno" tribe #acid "sound system"');
    assert.deepEqual(parsed, ["hard tekno", "tribe", "acid", "sound system"]);
    assert.equal(formatSoundCloudTagList(parsed), '"hard tekno" tribe acid "sound system"');
  });

  it("parses __sc_hydration HTML and paginated /me/tracks responses", async () => {
    const html = `<html><head><script>window.__sc_hydration = [
      {"hydratable":"user","data":{"id":77,"username":"NOBIS23","permalink_url":"https://soundcloud.com/nobis23"}},
      {"hydratable":"sound","data":{"id":501,"user_id":77,"title":"Kali Pulse [FREE DL]","duration":310000,"genre":"Hard Tekno","tag_list":"\\"hard tekno\\" 156bpm"}}
    ];</script></head></html>`;

    const hydrated = parseHydrationOrExportPayload(html);
    assert.equal(hydrated.account.username, "NOBIS23");
    assert.equal(hydrated.tracks.length, 1);
    assert.equal(hydrated.tracks[0].bpm, 156);

    const mockFetch = async (url) => {
      if (url.endsWith("/me")) {
        return new Response(JSON.stringify({ id: 77, username: "NOBIS23" }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          collection: [{ id: 801, user_id: 77, title: "Tribe Core (VIP Mix)", duration: 300000 }],
          next_href: null
        }),
        { status: 200 }
      );
    };

    const cat = await fetchAuthenticatedCatalog({
      accessToken: "test_oauth_tok",
      fetchImpl: mockFetch
    });
    assert.equal(cat.account.id, "77");
    assert.equal(cat.tracks[0].title, "Tribe Core (VIP Mix)");
  });
});

describe("Original-Track Classifier & Title Cleaner", () => {
  it("keeps own originals & VIP/Club mixes while filtering reposts, DJ sets, bootlegs, and WIPs", () => {
    const tmp = makeTmpDir();
    const demo = createDemoCatalogAndMasters(tmp);
    const catalog = parseHydrationOrExportPayload(JSON.stringify(demo.rawSoundCloudPayload));
    const classified = classifyCatalog(catalog.tracks, { accountUsername: catalog.account.username });

    assert.equal(classified.originals.length, 4);
    assert.equal(classified.review.length, 1); // 48s WIP sketch
    assert.equal(classified.excluded.length, 3); // Bootleg + 62m Live Set + Repost

    assert.equal(cleanTrackTitle("NOBIS23 - Kali Signal [FREE DL] [155 BPM]", "NOBIS23"), "Kali Signal");
  });
});

describe("Binary WAV / Cover Inspector & Fuzzy Master Matcher", () => {
  it("validates 24-bit WAV & 3000x3000px RGB PNG and flags low-res covers or MP3s", () => {
    const tmp = makeTmpDir();
    const wavPath = writeSyntheticWav(path.join(tmp, "Subwoofer_Ritual_Master.wav"), {
      sampleRate: 48000,
      bitsPerSample: 24,
      declaredDurationSec: 348
    });
    const mp3Path = path.join(tmp, "rough_demo.mp3");
    fs.writeFileSync(mp3Path, Buffer.from("ID3-fake-mp3"));

    const goodCover = writeSyntheticPngHeader(path.join(tmp, "cover_ok.png"), {
      width: 3000,
      height: 3000,
      colorType: 2
    });
    const smallCover = writeSyntheticPngHeader(path.join(tmp, "cover_small.png"), {
      width: 1400,
      height: 1400,
      colorType: 2
    });

    const wavInfo = inspectAudioMaster(wavPath);
    assert.equal(wavInfo.distributorReady, true);
    assert.equal(wavInfo.sampleRate, 48000);
    assert.equal(wavInfo.bitsPerSample, 24);
    assert.equal(wavInfo.durationSec, 348);

    const mp3Info = inspectAudioMaster(mp3Path);
    assert.equal(mp3Info.distributorReady, false);

    assert.equal(inspectCoverArt(goodCover).distributorReady, true);
    assert.equal(inspectCoverArt(smallCover).distributorReady, false);
  });
});

describe("Album Clustering, Camelot Sequencing, Release-Kit & Studio HTTP Server", () => {
  it("generates validated 1-Click Release Packages with zero invented metadata and serves HTTP Studio endpoints", async () => {
    const tmp = makeTmpDir();
    const demo = createDemoCatalogAndMasters(path.join(tmp, "demo"));
    const catalog = parseHydrationOrExportPayload(JSON.stringify(demo.rawSoundCloudPayload));
    const classified = classifyCatalog(catalog.tracks, { accountUsername: catalog.account.username });
    const masters = scanLocalMastersDirectory(demo.mastersDir);
    const matched = matchTracksToLocalMasters(classified.originals, masters.audioMasters);

    assert.ok(matched.every((t) => Boolean(t.masterMatch)));
    assert.equal(toCamelotKey("Fm"), "4A");
    assert.equal(classifyReleaseFormat(matched), "ep");

    const proposals = generateAlbumProposals(matched, { artistName: "NOBIS23" });
    assert.equal(proposals.length, 1);
    assert.ok(proposals[0].tags.length >= 15 && proposals[0].tags.length <= 25);

    const outPkgDir = path.join(tmp, "exported-ep");
    const exported = exportAlbumReleasePackage(proposals[0], {
      outDir: outPkgDir,
      releaseDate: "2026-12-18",
      coverArt: masters.coverCandidates[0]
    });

    assert.deepEqual(exported.validationErrors, []);
    assert.deepEqual(validateAlbumReleasePackage(outPkgDir), []);
    assert.equal(exported.readyForDistributorUpload, true);

    const meta = JSON.parse(fs.readFileSync(path.join(outPkgDir, "metadata.json"), "utf8"));
    const checklist = fs.readFileSync(path.join(outPkgDir, "checkliste.md"), "utf8");
    assert.equal(meta.upc, null);
    assert.ok(checklist.includes("`upc`"));

    const drySync = await syncAlbumToSoundCloud({
      accessToken: null,
      albumPlan: proposals[0],
      dryRun: true
    });
    assert.equal(drySync.dryRun, true);
    assert.equal(drySync.executed, false);
    assert.equal(drySync.playlistCreate.body.playlist.playlist_type, "ep");

    // End-to-end HTTP Studio Server smoke check on ephemeral port 0
    const studio = createStudioServer({ port: 0 });
    const { url } = await studio.listen();
    try {
      const uiRes = await fetch(url + "/");
      assert.equal(uiRes.status, 200);

      const demoRes = await fetch(url + "/api/scan/demo", { method: "POST", body: "{}" });
      const demoJson = await demoRes.json();
      assert.equal(demoJson.ok, true);
      assert.equal(demoJson.pipeline.counts.originals, 4);

      const expRes = await fetch(url + "/api/release/export", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          outDir: path.join(tmp, "http-export"),
          releaseDate: "2026-12-20"
        })
      });
      const expJson = await expRes.json();
      assert.equal(expJson.ok, true);
      assert.deepEqual(expJson.exported.validationErrors, []);
    } finally {
      studio.server.close();
    }
  });
});
