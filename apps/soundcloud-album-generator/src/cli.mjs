#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  fetchAuthenticatedCatalog,
  loadLocalSession,
  parseHydrationOrExportPayload,
  syncAlbumToSoundCloud
} from "./soundcloud-client.mjs";
import { classifyCatalog } from "./original-detector.mjs";
import { matchTracksToLocalMasters, scanLocalMastersDirectory } from "./local-matcher.mjs";
import {
  exportAlbumReleasePackage,
  generateAlbumProposals,
  validateAlbumReleasePackage
} from "./album-seo-engine.mjs";
import { createDemoCatalogAndMasters } from "./demo-fixture.mjs";
import { createStudioServer } from "./server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, "..");
const SESSION_PATH = path.join(APP_ROOT, ".sc-session.local.json");

function getArg(args, flag, fallback = null) {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] !== undefined ? args[idx + 1] : fallback;
}

async function main() {
  const [cmd = "help", ...args] = process.argv.slice(2);

  if (cmd === "serve" || cmd === "studio") {
    const port = Number(getArg(args, "--port", "4323"));
    const studio = createStudioServer({ port });
    const { url } = await studio.listen();
    console.log(`SoundCloud Album-Generator Studio läuft auf: ${url}`);
    console.log(`OAuth 2.1 Callback URL: ${url}/oauth/callback`);
    return;
  }

  if (cmd === "demo") {
    const outBase = getArg(args, "--out", path.join(APP_ROOT, "release-packages"));
    const demo = createDemoCatalogAndMasters();
    const catalog = parseHydrationOrExportPayload(JSON.stringify(demo.rawSoundCloudPayload));
    const classified = classifyCatalog(catalog.tracks, { accountUsername: catalog.account.username });
    const masters = scanLocalMastersDirectory(demo.mastersDir);
    const matchedOriginals = matchTracksToLocalMasters(classified.originals, masters.audioMasters);
    const proposals = generateAlbumProposals(matchedOriginals, { artistName: catalog.account.username });
    const exported = exportAlbumReleasePackage(proposals[0], {
      outDir: path.join(outBase, proposals[0].slug),
      releaseDate: "2026-12-18",
      coverArt: masters.coverCandidates[0]
    });

    console.log(JSON.stringify({
      account: catalog.account.username,
      scannedTracks: catalog.tracks.length,
      originalsDetected: classified.originals.length,
      reviewNeeded: classified.review.length,
      excludedNonOriginals: classified.excluded.map((t) => ({
        title: t.title,
        reason: t.classification.reasons[0]
      })),
      generatedRelease: {
        title: proposals[0].title,
        type: proposals[0].releaseType,
        tracks: proposals[0].tracks.map((t) => `${t.trackNumber}. ${t.cleanTitle} (${t.bpm} BPM, ${t.camelotKey})`),
        packageDir: exported.dir,
        validationErrors: exported.validationErrors.length,
        readyForDistributorUpload: exported.readyForDistributorUpload
      }
    }, null, 2));
    process.exit(exported.validationErrors.length ? 1 : 0);
  }

  if (cmd === "build") {
    const token = getArg(args, "--token") || loadLocalSession(SESSION_PATH)?.accessToken || process.env.SOUNDCLOUD_ACCESS_TOKEN;
    const importPath = getArg(args, "--import");
    const profileUrl = getArg(args, "--profile-url");
    const mastersDir = getArg(args, "--masters");
    const outDir = getArg(args, "--out", path.join(APP_ROOT, "release-packages"));
    const releaseDate = getArg(args, "--release-date");
    const label = getArg(args, "--label");
    const liveSync = args.includes("--sync-soundcloud-live");

    let catalog;
    if (importPath) {
      catalog = parseHydrationOrExportPayload(fs.readFileSync(path.resolve(importPath), "utf8"));
    } else if (profileUrl) {
      const res = await fetch(profileUrl, { headers: { "user-agent": "Mozilla/5.0 (SoundCloudAlbumStudio/1.0)" } });
      if (!res.ok) throw new Error(`Profil-Abruf fehlgeschlagen: HTTP ${res.status}`);
      catalog = parseHydrationOrExportPayload(await res.text());
    } else if (token) {
      catalog = await fetchAuthenticatedCatalog({ accessToken: token });
    } else {
      throw new Error("Bitte --token, --profile-url oder --import <datei.json> angeben (oder 'demo' / 'serve' nutzen).");
    }

    const classified = classifyCatalog(catalog.tracks, { accountUsername: catalog.account.username });
    const masters = mastersDir ? scanLocalMastersDirectory(mastersDir) : null;
    const matchedOriginals = masters
      ? matchTracksToLocalMasters(classified.originals, masters.audioMasters)
      : classified.originals;

    const proposals = generateAlbumProposals(matchedOriginals, {
      artistName: getArg(args, "--artist", catalog.account.username)
    });

    if (!proposals.length) {
      console.error("Keine eigenen Original-Tracks erkannt.");
      process.exit(1);
    }

    const outputs = [];
    for (const plan of proposals) {
      const exp = exportAlbumReleasePackage(plan, {
        outDir: path.join(path.resolve(outDir), plan.slug),
        releaseDate,
        label,
        coverArt: masters?.coverCandidates[0] ?? null
      });
      const scSync = await syncAlbumToSoundCloud({
        accessToken: token,
        albumPlan: plan,
        dryRun: !liveSync
      });
      outputs.push({
        title: plan.title,
        releaseType: plan.releaseType,
        trackCount: plan.trackCount,
        dir: exp.dir,
        validationErrors: exp.validationErrors,
        soundcloudSyncedLive: scSync.executed
      });
    }

    console.log(JSON.stringify({ ok: true, releases: outputs }, null, 2));
    return;
  }

  if (cmd === "validate" && args[0]) {
    const errors = validateAlbumReleasePackage(args[0]);
    if (errors.length) {
      for (const e of errors) console.error(`FEHLER: ${e}`);
      process.exit(1);
    }
    console.log("OK: Release-Paket erfüllt alle Invarianten & Distributor-Prüfungen (0 Fehler).");
    return;
  }

  console.log(`SoundCloud Album-Generator & Spotify Release-Kit CLI
Befehle:
  node src/cli.mjs serve [--port 4323]             Startet das lokale Producer-Web-Studio (inkl. SoundCloud OAuth 2.1 Callback)
  node src/cli.mjs demo [--out ./release-packages] Führt kompletten Demo-Durchlauf (Account-Scan, Filter, 24-Bit WAV Match, Export) aus
  node src/cli.mjs build --masters <dir> [--token <tok> | --profile-url <url> | --import <json>] [--release-date YYYY-MM-DD]
  node src/cli.mjs validate <paket-ordner>         Prüft ein erzeugtes Release-Paket gegen alle Invarianten`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error("FEHLER:", err.message);
    process.exit(1);
  });
}
