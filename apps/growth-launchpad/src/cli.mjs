#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  RELEASE_BRIEFS,
  buildBufferCsv,
  buildFullLaunchpadSnapshot,
  generateAndValidateReleaseKit
} from './campaigns.mjs';
import { renderLaunchpadHtml } from './render.mjs';
import { startLaunchpadServer } from './server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, '..');
const DEFAULT_DIST = path.join(APP_ROOT, 'dist');

export function buildAllArtifacts(outDir = DEFAULT_DIST) {
  const dir = path.resolve(outDir);
  fs.mkdirSync(dir, { recursive: true });

  const htmlPath = path.join(dir, 'index.html');
  fs.writeFileSync(htmlPath, renderLaunchpadHtml(), 'utf8');

  const csvPath = path.join(dir, 'nobis23-buffer-schedule.csv');
  fs.writeFileSync(csvPath, buildBufferCsv(), 'utf8');

  const snapshotPath = path.join(dir, 'launchpad-snapshot.json');
  const snap = buildFullLaunchpadSnapshot();
  fs.writeFileSync(snapshotPath, `${JSON.stringify(snap, null, 2)}\n`, 'utf8');

  const kitsSummary = [];
  for (const [slug, brief] of Object.entries(RELEASE_BRIEFS)) {
    const kitOut = path.join(dir, 'release-kits', slug);
    const res = generateAndValidateReleaseKit(brief, kitOut);
    if (res.errors.length > 0) {
      throw new Error(`Release-Kit validation failed for ${slug}: ${res.errors.join('; ')}`);
    }
    kitsSummary.push({ missingFieldsLoggedInChecklist: res.missing.length, path: kitOut, slug, valid: true });
  }

  return {
    csvPath,
    htmlPath,
    kits: kitsSummary,
    outDir: dir,
    snapshotPath,
    totals: snap.totals
  };
}

export async function runCli(argv = process.argv.slice(2)) {
  const cmd = argv[0] || 'status';

  if (cmd === 'build') {
    const outIdx = argv.indexOf('--out');
    const outDir = outIdx >= 0 && argv[outIdx + 1] ? argv[outIdx + 1] : DEFAULT_DIST;
    const res = buildAllArtifacts(outDir);
    console.log(JSON.stringify(res, null, 2));
    return res;
  }

  if (cmd === 'serve') {
    const portIdx = argv.indexOf('--port');
    const port = portIdx >= 0 && argv[portIdx + 1] ? Number(argv[portIdx + 1]) : 4324;
    const srv = await startLaunchpadServer({ port });
    console.log(`NOBIS23 Growth Launchpad live at ${srv.url}`);
    return srv;
  }

  const snap = buildFullLaunchpadSnapshot();
  const status = {
    booksCount: snap.totals.bookCount,
    discountCode: snap.discountCode,
    regularCatalogEur: snap.totals.totalRegularEur,
    saleCatalogEur: snap.totals.totalSaleEur,
    soundcloudTotalFollowers: snap.soundcloudProfiles.reduce((s, p) => s + p.followers, 0),
    spotifyLiveReleases: snap.spotifyReleases.length,
    xThreadsReady: Object.keys(snap.xCampaign.threads).length
  };
  console.log(JSON.stringify(status, null, 2));
  return status;
}

function isExecutedDirectly() {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isExecutedDirectly()) {
  runCli().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
