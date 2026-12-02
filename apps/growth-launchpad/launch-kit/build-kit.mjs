#!/usr/bin/env node
// Generates the storefront launch kit from the verified local sources.
//   node apps/growth-launchpad/launch-kit/build-kit.mjs
// Inputs (read-only): apps/growth-launchpad/src/{catalog,campaigns}.mjs,
//                     apps/github-repos/creator-growth-mcp (scorer + CLI used as the 100/100 gate).
// Outputs: GUMROAD_PUBLISH_PACK.md, gumroad-bundles.json, WARM_TRAFFIC_PASTE.md, NETLIFY_STATUS.md
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const apps = path.resolve(here, '..', '..');
const lp = (f) => pathToFileURL(path.join(apps, 'growth-launchpad/src', f)).href;
const cgm = path.join(apps, 'github-repos/creator-growth-mcp');

const catalog = await import(lp('catalog.mjs'));
const campaigns = await import(lp('campaigns.mjs'));
const { scoreXPost } = await import(pathToFileURL(path.join(cgm, 'src/seo-scorer.mjs')).href);
const { analyzeTweetText } = await import(pathToFileURL(path.join(cgm, 'src/twitter-text.mjs')).href);
const { buildIntentUrl } = await import(pathToFileURL(path.join(cgm, 'src/x-client.mjs')).href);

const eur = (n) => `${n.toFixed(2).replace('.', ',')} €`;
const net = (g) => catalog.computeGumroadNetEur(g);
const stripHtml = (h) => h.replace(/<\/p>|<\/li>|<\/h3>/g, '\n').replace(/<li>/g, '- ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();

// ---------------------------------------------------------------- Gumroad offers
const L = Object.fromEntries(catalog.READY_TO_PUBLISH_GUMROAD_LISTINGS.map((l) => [l.slug, l]));
const MIDI_DIR = 'kokaine-variation-midi';
const MIDIS = fs.readdirSync(path.join(apps, MIDI_DIR)).filter((f) => f.endsWith('.mid')).sort();

const offers = [
  {
    id: 'antigravity-duo',
    gumroadSlug: L['antigravity-komplett-bundle'].slug,
    title: L['antigravity-komplett-bundle'].title,
    priceEur: L['antigravity-komplett-bundle'].postSaleAnchorEur,
    launchSaleEur: L['antigravity-komplett-bundle'].salePriceEur,
    type: 'digital-product',
    status: 'READY_COPY__VERIFY_ASSETS',
    tags: L['antigravity-komplett-bundle'].tags,
    descriptionHtml: L['antigravity-komplett-bundle'].htmlDescription,
    receiptText: L['antigravity-komplett-bundle'].receiptText,
    assets: [
      { file: 'Gumroad_Antigravity_fuer_Einsteiger.pdf', where: 'Google Drive (per catalog.mjs sourceAssetNote, 331,7 KB)', verified: false },
      { file: 'Gumroad_Antigravity_fuer_Yodas.pdf', where: 'Google Drive (per catalog.mjs sourceAssetNote, 352,1 KB)', verified: false }
    ]
  },
  {
    id: 'agent-pro-pack',
    gumroadSlug: 'agent-pro-pack',
    title: 'Agent Pro Pack - CI presets, policy templates & MCP App sources (cache guard, playtest gate, creator growth)',
    priceEur: 39,
    launchSaleEur: null,
    type: 'digital-product',
    status: 'PROPOSAL__ASSETS_NOT_BUILT',
    tags: ['claude code', 'mcp', 'agent skills', 'prompt caching', 'github actions', 'ci', 'finops', 'cloudflare workers', 'x402', 'developer tools'],
    descriptionHtml: [
      '<p><strong>Everything you need to run the three open-source agent toolkits in a team</strong> - agent-cache-guard, oracle-playtest-gate and creator-growth-mcp.</p>',
      '<ul>',
      '<li>Ready-to-copy GitHub Actions workflows and gate thresholds</li>',
      '<li>Annotated policy templates (read-only allowlists, lockdown rules)</li>',
      '<li>Editable sources of the three MCP App views</li>',
      '<li>Cloudflare Worker deployment checklist for the Stripe + x402 billing template</li>',
      '</ul>',
      '<p>The open-source repos stay free (MIT). This pack saves you the setup time. One-time purchase, no subscription.</p>'
    ].join('\n'),
    receiptText: 'Thanks for supporting the toolkits! Start with the CI presets folder, then the deployment checklist.',
    assets: [{ file: '(to build)', where: 'Pack files do not exist yet - do NOT publish until the folders above are real files', verified: false }],
    blockers: ['Contents above are a proposal derived from the three repos; no pack ZIP exists. Build and test it first.']
  },
  {
    id: 'kitchen-komplett',
    gumroadSlug: L['kitchen-komplett-paket'].slug,
    title: L['kitchen-komplett-paket'].title,
    priceEur: L['kitchen-komplett-paket'].postSaleAnchorEur,
    launchSaleEur: L['kitchen-komplett-paket'].salePriceEur,
    type: 'digital-product',
    status: 'READY_COPY__VERIFY_ASSETS',
    tags: L['kitchen-komplett-paket'].tags,
    descriptionHtml: L['kitchen-komplett-paket'].htmlDescription,
    receiptText: L['kitchen-komplett-paket'].receiptText,
    assets: [{ file: '15 Kitchen PDFs', where: 'existing live Gumroad products (catalog.mjs GUMROAD_BOOKS); re-bundle the same files', verified: false }]
  },
  {
    id: 'producer-ai-vault',
    gumroadSlug: L['nobis23-producer-ai-vault'].slug,
    title: L['nobis23-producer-ai-vault'].title,
    priceEur: L['nobis23-producer-ai-vault'].postSaleAnchorEur,
    launchSaleEur: L['nobis23-producer-ai-vault'].salePriceEur,
    type: 'digital-product',
    status: 'READY_COPY__VERIFY_ASSETS',
    tags: L['nobis23-producer-ai-vault'].tags,
    descriptionHtml: L['nobis23-producer-ai-vault'].htmlDescription,
    receiptText: L['nobis23-producer-ai-vault'].receiptText,
    assets: [
      { file: '15 Kitchen PDFs + 2 Antigravity PDFs', where: 'see the two offers above', verified: false },
      ...MIDIS.map((f) => ({ file: f, where: `apps/${MIDI_DIR}/${f}`, verified: true })),
      { file: '24-bit WAV reference masters (Yuga I, Fragile Giants)', where: 'local masters - path not in repo; add manually', verified: false },
      { file: 'SHIFT23 / SHIFT23 FX VST3 (optional)', where: 'local build - include only if you have the right to distribute binaries', verified: false }
    ]
  },
  {
    id: 'b2b-audit-setup',
    gumroadSlug: 'agent-finops-audit',
    title: '1:1 Agent FinOps & Studio-AI Setup (audit + working configuration)',
    priceEur: 990,
    launchSaleEur: null,
    type: 'service',
    status: 'SERVICE__DEFINE_SCOPE_AND_CHECK_TAX_STATUS',
    tags: ['claude code', 'prompt caching', 'finops', 'ai agents', 'consulting', 'setup'],
    descriptionHtml: [
      '<p><strong>Your agent stack, measured and fixed in one engagement.</strong></p>',
      '<ul>',
      '<li>Run the open-source <em>agent-cache-guard</em> scorecard on your repository and prompt payloads</li>',
      '<li>Written findings: what breaks your prompt cache, which allowlist rules are too broad, which context files leak secrets</li>',
      '<li>Working fixes applied with you in a 1:1 session, plus a short hand-over document</li>',
      '</ul>',
      '<p>Fixed scope and price. No savings are promised; the report shows measured cache-hit rates before and after.</p>'
    ].join('\n'),
    receiptText: 'Thank you! I will contact you within 2 working days to schedule the session and agree the repository access.',
    assets: [{ file: '(none - service)', where: 'No file to upload; use a plain product and deliver by e-mail', verified: false }],
    blockers: [
      'Define exact scope, delivery time and number of sessions before listing.',
      'Selling a service may need a business registration / tax treatment in Austria; check before the first sale (not legal advice).'
    ]
  }
].map((o) => {
  const gross = o.priceEur;
  return {
    ...o,
    priceEurFormatted: eur(gross),
    economics: {
      netDirectEur: net(gross),
      feeDirectEur: Math.round((gross - net(gross)) * 100) / 100,
      netDiscoverEur: catalog.computeGumroadNetEur(gross, { viaDiscover: true }),
      unitsForPartner128: Math.ceil(catalog.SPARK_128GB_TARGETS.partner128.grossEur / net(gross)),
      feeFormula: 'direct = gross x (1 - 0.129) - 0.77 EUR; discover = gross x 0.70 (assumptions from catalog.mjs; confirm in your Gumroad fee page)'
    }
  };
});

fs.writeFileSync(path.join(here, 'gumroad-bundles.json'), `${JSON.stringify({ generatedFrom: 'apps/growth-launchpad/src/catalog.mjs', note: 'Launch sale code ends 2026-11-30 23:59 CET; list at priceEur (permanent price), not launchSaleEur.', offers }, null, 2)}\n`);

// ---------------------------------------------------------------- Publish pack markdown
const md = [];
md.push('# Gumroad publish pack', '', 'Generated from `apps/growth-launchpad/src/catalog.mjs`. Nothing here was published; every step below is a manual click in your own Gumroad account.', '');
md.push('> **Timing:** the `NOBIS23LAUNCH` -70 % code ends **2026-11-30 23:59 CET**. List new bundles at the permanent price in the table, not the launch price.', '');
md.push('## Offers at a glance', '', '| # | Offer | List price | Net per sale (direct) | Net via Discover | Sales to fund 5.999 € | Status |', '|---|---|---:|---:|---:|---:|---|');
offers.forEach((o, i) => md.push(`| ${i + 1} | ${o.id} | ${o.priceEurFormatted} | ${eur(o.economics.netDirectEur)} | ${eur(o.economics.netDiscoverEur)} | ${o.economics.unitsForPartner128} | \`${o.status}\` |`));
md.push('', "Fee model: direct link = 12,9 % + 0,77 € per sale; Discover = 30 % flat (assumptions from `catalog.mjs`; confirm against Gumroad's current fee page before relying on them).", '');
md.push('## Before you publish anything (3 blockers, 10 minutes)', '');
md.push('### A. Enable the Home tab Products section', '', `1. Open ${catalog.HUB_URLS.gumroadProfileEditor} (Gumroad -> Settings -> Profile).`, '2. Click **Edit profile** / the **Home** tab editor.', '3. Add (or switch on) a **Products** section and set it to show *all products* (or move the "Black Week" tab to position 1 until the sale ends).', `4. Open ${catalog.HUB_URLS.gumroadRoot} in a private window and confirm products are visible.`, '', '_UI labels change; if a label differs, look for "Profile" / "Sections" / "Tabs"._', '');
md.push('### B. Reconcile the Stripe payout address', '', `1. Open ${catalog.HUB_URLS.gumroadPayoutSettings} (Settings -> Payments).`, '2. Compare name and address in the payout form with your official registration (Meldezettel) and bank statement, character by character.', '3. Fix any mismatch and re-submit the verification document Gumroad / Stripe asked for.', '4. Confirm the payout status shows no pending document request before you drive new traffic.', '');
md.push('### C. Austrian side-income cap (PVA / AK)', '', 'I did **not** verify any 2026 figure and I do not know which benefit or status applies to you. Do this check yourself:', '', '1. Write down which status applies (employment, Arbeitslosengeld/Notstandshilfe, Pension, Studienbeihilfe, other).', '2. Look up the current limit for exactly that status on the official sites: `sozialversicherung.at`, `ams.at`, `oesterreich.gv.at`, or ask your Arbeiterkammer (AK) / PVA advisor.', '3. Decide your payout pacing (Gumroad lets you control payout timing) and whether selling a *service* (offer 5) needs a business registration.', '4. Keep records of gross sales, fees and payouts (the `shop-csv-analyst` skill in `creator-growth-mcp` produces the per-currency report from Gumroad exports).', '');
md.push('## Publish steps per offer (repeat for each)', '', '1. Gumroad -> **Products** -> **New product** -> *Digital product* (service: plain product, no file).', '2. Paste **Title**, **Description** (HTML below or from `gumroad-bundles.json`), set **Price** to the list price.', '3. Upload files from the *Assets* list; tick only assets marked verified or that you personally confirmed exist.', '4. Paste **Tags** (<= 10 shown) and the **Receipt text**.', '5. **Publish**, open the product URL in a private window and review the checkout page without paying.', '6. Checkout upsell (once 2+ offers are live): Gumroad -> Checkout -> **Upsells** -> offer the Kitchen-Komplett-Paket on any single 9-19 € book, and the Vault on the Kitchen bundle.', '');
for (const o of offers) {
  md.push(`## ${o.id}  -  ${o.priceEurFormatted}`, '', `**Status:** \`${o.status}\`  `, `**Suggested slug:** \`${o.gumroadSlug}\`  `, `**Title:** ${o.title}`, '');
  if (o.blockers) md.push('**Blockers:**', ...o.blockers.map((b) => `- ${b}`), '');
  md.push('**Description (plain text preview):**', '', '```text', stripHtml(o.descriptionHtml), '```', '', `**Tags:** ${o.tags.join(', ')}`, '', `**Receipt text:** ${o.receiptText}`, '', '**Assets:**', ...o.assets.map((a) => `- ${a.verified ? '[x]' : '[ ]'} \`${a.file}\` - ${a.where}`), '');
}
md.push('## Single-product listings already prepared in catalog.mjs (optional)', '');
for (const slug of ['antigravity-fuer-einsteiger', 'antigravity-fuer-yodas']) {
  md.push(`- **${L[slug].title}** - ${eur(L[slug].regularPriceEur)} (net ${eur(net(L[slug].regularPriceEur))}); asset: ${L[slug].sourceAssetNote}`);
}
md.push('', '## After the sale ends tonight', '', ...catalog.buildSparkFundingPlan().checkoutUpsellPlaybook.map((s) => `- ${s}`), '');
fs.writeFileSync(path.join(here, 'GUMROAD_PUBLISH_PACK.md'), `${md.join('\n')}\n`);

// ---------------------------------------------------------------- Launch threads (gate: 100/100 via the creator-growth-mcp CLI)
const THREADS = [
  {
    repo: 'agent-cache-guard',
    posts: [
      "Your agent bill can double with zero code changes:\n\nOne timestamp in CLAUDE.md, a shuffled tool list, or a 1h TTL after a 5m one silently breaks the prompt cache.\n\nI built a zero-dependency linter for Claude and Gemini payloads.\n\nWhat sits in your static prefix?",
      'agent-cache-guard (Node 20, 0 dependencies, MIT): cache linter, read-only allowlist generator from session transcripts, SHA-256 audit chain and an MCP App.\n\nInstall: npx skills add paul1064/agent-cache-guard\n\nhttps://github.com/paul1064/agent-cache-guard\n\nWhich check do you want first?'
    ]
  },
  {
    repo: 'ableton-release-studio',
    posts: [
      'Most DAW MCP wrappers hand an AI raw faders and hope.\n\nFor Live 12 I built the opposite: a binary MIDI verifier (hanging notes, bar length), -9 LUFS limiter math and a 25% blind placebo trial.\n\nZero dependencies.\n\nWould you trust an agent with your DAW?',
      'ableton-release-studio (Node 20, MIT): MIDI generator and verifier, 24-bit 192 kHz WAV lab and a SoundCloud to Spotify packager that never invents an ISRC or UPC.\n\nnpx skills add paul1064/ableton-release-studio\n\nhttps://github.com/paul1064/ableton-release-studio\n\nWhat should the checker catch next?'
    ]
  },
  {
    repo: 'oracle-playtest-gate',
    posts: [
      'Your UI passes every linter and still traps new users.\n\nDead-end sub-modes, terminal focus loss, QWERTZ backtick traps, placeholder options in forms.\n\nI built a zero-dependency playtest gate plus a BFS trap explorer (~710k nodes/s).\n\nWhat did your last launch miss?',
      'oracle-playtest-gate (Node 20, MIT): 7 skills, an opg CLI, an MCP App state-graph inspector and a Cloudflare Worker with Stripe and x402 billing.\n\nnpx skills add paul1064/oracle-playtest-gate\n\nhttps://github.com/paul1064/oracle-playtest-gate\n\nWhich trap should it hunt first?'
    ]
  },
  {
    repo: 'creator-growth-mcp',
    posts: [
      'The X API answers cold replies with HTTP 403, and most post checkers ignore the 280 weighted-character rule.\n\nI built a zero-dependency MCP server that scores drafts 0-100 and builds a free browser reply link.\n\nIt strips buyer PII from sales CSVs.\n\nHow do you check posts?',
      'creator-growth-mcp (Node 20, MIT): Heavy-Ranker auditor, twitter-text v3 counting, PII-safe multi-currency shop report and an MCP App dashboard.\n\nnpx skills add paul1064/creator-growth-mcp\n\nhttps://github.com/paul1064/creator-growth-mcp\n\nWhat would you audit first?'
    ]
  }
];

const cli = path.join(cgm, 'bin/creator-growth-mcp.mjs');
const gate = [];
for (const t of THREADS) {
  for (const [i, text] of t.posts.entries()) {
    const mode = i === 0 ? 'thread_hook' : 'thread_body';
    const lib = scoreXPost(text, { mode });
    let cliScore = null;
    let cliExit = 0;
    try {
      cliScore = JSON.parse(execFileSync(process.execPath, [cli, 'audit', '--text', text, '--mode', mode], { encoding: 'utf8' })).score;
    } catch (err) {
      cliExit = err.status ?? 1;
      try {
        cliScore = JSON.parse(err.stdout).score;
      } catch {
        /* keep null */
      }
    }
    gate.push({ repo: t.repo, post: i + 1, mode, weighted: analyzeTweetText(text).weightedLength, libScore: lib.score, cliScore, cliExit, fixes: lib.fixes });
  }
}
const failed = gate.filter((g) => g.libScore !== 100 || g.cliScore !== 100 || g.cliExit !== 0);

// ---------------------------------------------------------------- Warm traffic paste
const sc = Object.fromEntries(catalog.SOUNDCLOUD_PROFILES.map((p) => [p.handle, p]));
const wt = [];
wt.push('# Warm-traffic paste blocks', '', 'Evergreen text only (no expiring codes). Nothing here was posted; copy-paste manually.', '');
wt.push('## 1. SoundCloud: top track "Für Uns [162]" (20.457 plays)', '');
const top = sc.nobis23.topTracks[0];
wt.push(`Track URL: ${top.url}`, '', '**Track description (paste under the waveform, "Description"):**', '', '```text', 'Neu auf Spotify: Widerspruch23 - Yuga I (165 BPM, h-Moll, 8:43, 0 Fremd-Samples)', catalog.SPOTIFY_RELEASES[0].albumUrl, '', '15 Studio-Rezeptbücher + kostenlose Leseprobe (Mix, Sound Design, Ableton, Mastering, Suno ...):', catalog.HUB_URLS.werkstattBooks, '', 'Eigene VST3-Synths (SHIFT23), 100 % Synthese. Danke fürs Hören!', '```', '', '**Buy-link field:**', `- Title: \`${top.recommendedBuyTitle}\``, `- URL: \`${top.recommendedBuyUrl}\``, '', '**Pinned comment (one line):**', '', '```text', `Auf Spotify speichern: ${catalog.SPOTIFY_RELEASES[0].albumUrl}  |  Studio-Bücher & Leseprobe: ${catalog.HUB_URLS.werkstattBooks}`, '```', '');
wt.push('## 2. Profile bio + web links (three accounts)', '');
for (const h of ['nobis23', 'mentalshift23', 'pcf23']) {
  wt.push(`### ${sc[h].name} (${sc[h].url})`, '', '```text', sc[h].recommendedBioDe, '```', '', ...sc[h].recommendedWebLinks.map((l) => `- ${l.label}: ${l.url}`), '');
}
wt.push('## 3. mentalshift23 website: replace the old shop link', '', 'Where it lives: I could not open your site folder (outside my allowed workspace). In the site project, search every HTML/JS file for any `gumroad.com` link that is **not** `nobis23.gumroad.com` and replace the whole link block with this snippet:', '', '```html', campaigns.MENTALSHIFT_SITE_LINK_PATCH.split('\n').filter((l) => !l.trim().startsWith('<!--')).join('\n'), '```', '', 'PowerShell search (read-only): `Select-String -Path .\\*.html,.\\*.js -Pattern "gumroad\\.com" -Recurse`', '');
wt.push('## 4. Scam shield', '', 'Unsolicited SoundCloud private messages offering paid promotion, "playlist placement" or "repost trains" are promo-bot scams. Do not click, do not reply, report and block.', '');
wt.push('## 5. Launch threads (one per new repo) - 100/100 gate', '', '**Do not post until the repo is public** (the links point at `github.com/paul1064/<repo>`; nothing is pushed yet). Post the hook, then reply to it with the body. Each post below was scored by `apps/github-repos/creator-growth-mcp/bin/creator-growth-mcp.mjs audit` (library and CLI both).', '', '| Repo | Post | Mode | Weighted chars | Score (lib / CLI) |', '|---|---:|---|---:|---|');
for (const g of gate) wt.push(`| ${g.repo} | ${g.post} | ${g.mode} | ${g.weighted}/280 | ${g.libScore} / ${g.cliScore} |`);
wt.push('');
for (const t of THREADS) {
  wt.push(`### Thread: ${t.repo}`, '', '**Post 1 (hook):**', '', '```text', t.posts[0], '```', '', `[1-click X intent for post 1](${buildIntentUrl({ text: t.posts[0] })})`, '', '**Post 2 (reply to post 1):**', '', '```text', t.posts[1], '```', '');
}
fs.writeFileSync(path.join(here, 'WARM_TRAFFIC_PASTE.md'), `${wt.join('\n')}\n`);

// ---------------------------------------------------------------- Netlify status
const nl = [
  '# Netlify status (nobis23-werkstatt, mentalshift23)',
  '',
  '**Result: NOT VERIFIED, nothing deployed.**',
  '',
  '- `netlify` CLI is not installed on this machine and the registry is not reachable from my sandbox (`npx netlify` returned HTTP 403).',
  '- No Netlify MCP tool is available to this agent.',
  '- The site folders are outside my allowed workspace (access denied), so I could not inspect them and did not try to bypass that.',
  '',
  '## Exact go-live commands (run yourself)',
  '',
  '```powershell',
  'npm i -g netlify-cli',
  'netlify login',
  'cd <path-to-nobis23-werkstatt-folder>',
  'netlify link --name nobis23-werkstatt',
  'netlify deploy --dir . --message "spotify links + auto-discount"     # draft preview first',
  'netlify deploy --dir . --prod --message "spotify links + auto-discount"',
  '```',
  '',
  'Repeat in the `mentalshift23` project after applying the link patch from `WARM_TRAFFIC_PASTE.md` section 3.',
  '',
  '## What the catalog says is already fixed locally (not deployed)',
  '',
  '- werkstatt: Spotify links, SoundCloud cards, and the discount code passed through to Gumroad (`leak-1`, `FIXED_LOCALLY`).',
  '- mentalshift23: copy-paste link block ready (`leak-4`, `SNIPPET_READY`).',
  '',
  'After deploy, verify in a private window: every book card opens the Gumroad page with the correct price, and both Spotify links open.',
  ''
];
fs.writeFileSync(path.join(here, 'NETLIFY_STATUS.md'), nl.join('\n'));

console.log(JSON.stringify({ offers: offers.map((o) => ({ id: o.id, price: o.priceEur, net: o.economics.netDirectEur, status: o.status })), gate, failed: failed.length }, null, 2));
if (failed.length) process.exit(1);
