#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { buildIntentUrl, postThread, postTweet, verifyCredentials } from './x-client.mjs';
import { scoreXPost } from './seo-scorer.mjs';
import { buildEvaluatedCampaign } from '../payloads/epic-releases-campaign.mjs';
import { buildEvaluatedGrowthCampaign } from '../payloads/nobis23-growth-campaign.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function renderCampaignMarkdown(bundle) {
  const lines = [
    '# EPic Releases × xAI / Grok Ultimate (SuperGrok / Ultra) — X-SEO Campaign & Connector Kit',
    '',
    '## 1. X-SEO & Heavy-Ranker Audit Summary',
    '',
    '| Variant | Mode | Delivery Surface | Weighted Chars | SEO Score | Hard Gates |',
    '| :--- | :--- | :--- | :--- | :--- | :--- |',
    `| **Variant A (Primary EN)** | \`standalone\` | Live API / Intent | \`${bundle.singles.standalone_en.seo.metrics.weightedLength}/280\` | **${bundle.singles.standalone_en.seo.score}/100 (${bundle.singles.standalone_en.seo.grade})** | ${bundle.singles.standalone_en.seo.passedHardGates ? 'PASS' : 'FAIL'} |`,
    `| **Variant B (Sniper Reply / Quote)** | \`reply\` / \`quote\` | Browser Intent Reply / API Quote-Post | \`${bundle.singles.sniper_reply_en.seo.metrics.weightedLength}/280\` | **${bundle.singles.sniper_reply_en.seo.score}/100 (${bundle.singles.sniper_reply_en.seo.grade})** | ${bundle.singles.sniper_reply_en.seo.passedHardGates ? 'PASS' : 'FAIL'} |`,
    `| **Variant C.1 (Thread Hook)** | \`thread_hook\` | Live API Self-Thread / Intent | \`${bundle.thread.posts[0].seo.metrics.weightedLength}/280\` | **${bundle.thread.posts[0].seo.score}/100 (${bundle.thread.posts[0].seo.grade})** | ${bundle.thread.posts[0].seo.passedHardGates ? 'PASS' : 'FAIL'} |`,
    `| **Variant C.2 (Thread Tech Spec)** | \`thread_body\` | Live API Self-Thread | \`${bundle.thread.posts[1].seo.metrics.weightedLength}/280\` | **${bundle.thread.posts[1].seo.score}/100 (${bundle.thread.posts[1].seo.grade})** | ${bundle.thread.posts[1].seo.passedHardGates ? 'PASS' : 'FAIL'} |`,
    `| **Variant D (Standalone DE)** | \`standalone\` | Live API / Intent | \`${bundle.singles.standalone_de.seo.metrics.weightedLength}/280\` | **${bundle.singles.standalone_de.seo.score}/100 (${bundle.singles.standalone_de.seo.grade})** | ${bundle.singles.standalone_de.seo.passedHardGates ? 'PASS' : 'FAIL'} |`,
    '',
    '## 2. Ready-to-Fire X Variants (0.00 € Web-Intent Links Included)',
    '',
    `### ${bundle.singles.standalone_en.title}`,
    '```text',
    bundle.singles.standalone_en.text,
    '```',
    `- **1-Click X Post Intent:** [Open Variant A on X](${bundle.singles.standalone_en.intentUrl})`,
    '',
    `### ${bundle.singles.sniper_reply_en.title}`,
    '> **X API Policy Note:** Self-serve X API tiers block cold replies to unmentioned third-party tweets (`HTTP 403`). For a direct reply under `@elonmusk` or `@xai`, use `node src/cli.mjs intent --text "..." --reply-to <ELON_TWEET_ID>` (Browser) — OR publish programmatically via API as a **Quote-Post**: `node src/cli.mjs post --variant sniper_reply_en --quote <ELON_TWEET_ID> --live`.',
    '```text',
    bundle.singles.sniper_reply_en.text,
    '```',
    `- **1-Click Intent Template:** [Open Variant B on X](${bundle.singles.sniper_reply_en.intentUrl})`,
    '',
    `### ${bundle.thread.title}`,
    '**Post 1/2 (Hook):**',
    '```text',
    bundle.thread.posts[0].text,
    '```',
    `- **1-Click Hook Intent:** [Open Thread Hook on X](${bundle.thread.posts[0].intentUrl})`,
    '',
    '**Post 2/2 (Self-Reply — Technical Corpus Spec for xAI Search):**',
    '```text',
    bundle.thread.posts[1].text,
    '```',
    '',
    `### ${bundle.singles.standalone_de.title}`,
    '```text',
    bundle.singles.standalone_de.text,
    '```',
    `- **1-Click X Post Intent (DE):** [Open Variant D on X](${bundle.singles.standalone_de.intentUrl})`,
    '',
    '## 3. Profile Bio SEO Snippet (People Search & Author Credibility)',
    '```text',
    bundle.profileBioSeoRecommendation.en,
    '```',
    '',
    '## 4. Direct Email Pitch to Verified xAI Channels (`sales@x.ai`, CC `media@x.ai`)',
    '',
    '### English Email',
    `- **To:** \`${bundle.emails.en.to}\` (CC: \`${bundle.emails.en.cc}\`)`,
    `- **Subject:** \`${bundle.emails.en.subject}\``,
    `- **1-Click Mail Client Link:** [Open EN Email Draft](${bundle.emails.en.mailtoUrl})`,
    '',
    '```text',
    bundle.emails.en.body,
    '```',
    '',
    '### Deutsche E-Mail',
    `- **An:** \`${bundle.emails.de.to}\` (CC: \`${bundle.emails.de.cc}\`)`,
    `- **Betreff:** \`${bundle.emails.de.subject}\``,
    `- **1-Klick Mail-Entwurf:** [DE E-Mail öffnen](${bundle.emails.de.mailtoUrl})`,
    '',
    '```text',
    bundle.emails.de.body,
    '```',
    ''
  ];
  return lines.join('\n');
}

const STRING_OPTIONS = new Set(['keyword', 'mode', 'post', 'quote', 'reply-to', 'suite', 'text', 'thread-key', 'variant']);
const ALL_KNOWN_OPTIONS = new Set([
  ...STRING_OPTIONS,
  'allow-over-280',
  'campaign',
  'live',
  'write-report'
]);

function normalizeStringFlagArgs(argv) {
  const out = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--') && !arg.includes('=')) {
      const name = arg.slice(2);
      const next = argv[i + 1];
      if (STRING_OPTIONS.has(name) && next !== undefined) {
        const nextFlagName = next.startsWith('--') ? next.slice(2).split('=')[0] : null;
        if (!nextFlagName || !ALL_KNOWN_OPTIONS.has(nextFlagName)) {
          out.push(`${arg}=${next}`);
          i += 1;
          continue;
        }
      }
    }
    out.push(arg);
  }
  return out;
}

export async function runCli(argv = process.argv.slice(2)) {
  const { values, positionals } = parseArgs({
    args: normalizeStringFlagArgs(argv),
    allowPositionals: true,
    options: {
      'allow-over-280': { type: 'boolean', default: false },
      campaign: { type: 'boolean', default: false },
      keyword: { type: 'string', multiple: true },
      live: { type: 'boolean', default: false },
      mode: { type: 'string' },
      post: { type: 'string', multiple: true },
      quote: { type: 'string' },
      'reply-to': { type: 'string' },
      suite: { type: 'string' },
      text: { type: 'string' },
      'thread-key': { type: 'string' },
      variant: { type: 'string' },
      'write-report': { type: 'boolean', default: false }
    }
  });

  const cmd = positionals[0] || 'help';
  const positionalText = positionals.slice(1).join(' ');

  if (cmd === 'audit') {
    const text = values.text ?? positionalText;
    const res = scoreXPost(text, {
      keywords: values.keyword,
      mode: values.mode || 'standalone'
    });
    console.log(JSON.stringify(res, null, 2));
    if (!res.passedHardGates) process.exitCode = 1;
    return res;
  }

  if (cmd === 'intent') {
    const text = values.text ?? positionalText;
    const intentUrl = buildIntentUrl({ inReplyTo: values['reply-to'], text });
    const seo = scoreXPost(text, {
      keywords: values.keyword,
      mode: values['reply-to'] ? 'reply' : 'standalone'
    });
    const out = { intentUrl, seo };
    console.log(JSON.stringify(out, null, 2));
    return out;
  }

  if (cmd === 'whoami') {
    const out = await verifyCredentials();
    console.log(JSON.stringify(out, null, 2));
    return out;
  }

  if (cmd === 'post') {
    let text = values.text ?? positionalText;
    if (values.variant) {
      if (values.suite === 'growth') {
        const growth = buildEvaluatedGrowthCampaign();
        text = growth.threads[values.variant]?.posts[0]?.text;
      } else {
        const bundle = buildEvaluatedCampaign();
        text = bundle.singles[values.variant]?.text;
      }
    }
    if (!text) {
      throw new Error(
        'Provide --text "...", --variant standalone_en|sniper_reply_en|standalone_de, or --suite growth --variant gumroad_mix_de|gumroad_ai_en|spotify_sc_de|spotify_sc_en'
      );
    }
    const res = await postTweet({
      allowOver280: Boolean(values['allow-over-280']),
      dryRun: !values.live,
      inReplyToTweetId: values['reply-to'],
      keywords: values.keyword,
      quoteTweetId: values.quote,
      text
    });
    console.log(JSON.stringify(res, null, 2));
    return res;
  }

  if (cmd === 'thread') {
    let posts;
    if (Array.isArray(values.post) && values.post.length > 0) {
      posts = values.post;
    } else if (values.campaign || values.suite === 'growth') {
      if (values.suite === 'growth') {
        const growth = buildEvaluatedGrowthCampaign();
        const key = values['thread-key'] || 'gumroad_mix_de';
        const chosen = growth.threads[key];
        if (!chosen) {
          throw new Error(`Unknown growth --thread-key "${key}". Available: ${Object.keys(growth.threads).join(', ')}`);
        }
        posts = chosen.posts.map((p) => p.text);
      } else {
        const bundle = buildEvaluatedCampaign();
        posts = bundle.thread.posts.map((p) => p.text);
      }
    } else {
      throw new Error(
        'Provide custom thread posts via repeatable --post "Post 1" --post "Post 2", or pass --campaign [--suite growth --thread-key gumroad_mix_de].'
      );
    }
    const res = await postThread({
      allowOver280: Boolean(values['allow-over-280']),
      dryRun: !values.live,
      initialReplyToTweetId: values['reply-to'],
      posts
    });
    console.log(JSON.stringify(res, null, 2));
    return res;
  }

  if (cmd === 'campaign') {
    const bundle = values.suite === 'growth' ? buildEvaluatedGrowthCampaign() : buildEvaluatedCampaign();
    if (values['write-report'] && values.suite !== 'growth') {
      const outPath = path.resolve(__dirname, '../payloads/EPIC_RELEASES_CAMPAIGN.md');
      fs.writeFileSync(outPath, renderCampaignMarkdown(bundle), 'utf8');
    }
    console.log(JSON.stringify(bundle, null, 2));
    return bundle;
  }

  console.log(
    [
      'x-connector CLI',
      'Commands:',
      '  node src/cli.mjs audit --text "..." [--mode standalone|quote|reply|thread_hook|thread_body] [--keyword "Grok"]',
      '  node src/cli.mjs intent --text "..." [--reply-to <tweet_id>]',
      '  node src/cli.mjs whoami',
      '  node src/cli.mjs post [--variant standalone_en|sniper_reply_en|standalone_de | --text "..."] [--quote <id>] [--reply-to <id>] [--allow-over-280] [--live]',
      '  node src/cli.mjs thread (--post "Post 1" --post "Post 2" | --campaign) [--reply-to <id>] [--allow-over-280] [--live]',
      '  node src/cli.mjs campaign [--write-report]'
    ].join('\n')
  );
  return null;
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
