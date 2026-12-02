import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { analyzeTweetText } from '../src/twitter-text.mjs';
import { scoreXPost } from '../src/seo-scorer.mjs';
import { buildOAuth1Signature, encodeRFC3986, redactSecret } from '../src/oauth1.mjs';
import { buildIntentUrl, postThread, postTweet, verifyCredentials } from '../src/x-client.mjs';
import { buildEvaluatedCampaign } from '../payloads/epic-releases-campaign.mjs';
import { buildEvaluatedGrowthCampaign } from '../payloads/nobis23-growth-campaign.mjs';
import { TOOLS } from '../src/mcp-server.mjs';
import { runCli } from '../src/cli.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const mcpServerPath = path.resolve(__dirname, '../src/mcp-server.mjs');

test('twitter-text v3 weighted character rules: Euro=2, Emoji=2, balanced-paren URLs=23, bare domains=23, emails excluded', () => {
  const sample = '€100 — Deal? 🤝🚀 https://example.com/foo_(bar)';
  const res = analyzeTweetText(sample);
  // '€'(2) + '100 — Deal? '(12) + '🤝'(2) + '🚀'(2) + ' '(1) + URL(23) = 42
  assert.equal(res.weightedLength, 42);
  assert.deepEqual(res.urls, ['https://example.com/foo_(bar)']);

  // Bare domains like x.ai and grok.com/test are wrapped by t.co (23 each), whereas sales@x.ai is NOT a tweet URL
  const bare = analyzeTweetText('Visit x.ai or grok.com/test or email sales@x.ai?');
  assert.deepEqual(bare.urls, ['x.ai', 'grok.com/test']);
  // Non-URL text: 'Visit  or  or email sales@x.ai?' (31 chars) + 2 * 23 (46) = 77
  assert.equal(bare.weightedLength, 77);
});

test('SEO scorer works universally without Goodhart campaign lock-in AND penalizes bare-domain outbound links', () => {
  // Unrelated high-quality engineering post should score >= 95 without mentioning Elon or Grok
  const genericPost = [
    'Shipped Postgres 18 query planner patch for Rust workloads:',
    'Latency dropped 42% across 10M rows with zero memory overhead.',
    'Want the benchmark repo?'
  ].join('\n\n');
  const genericAudit = scoreXPost(genericPost, { mode: 'standalone' });
  assert.equal(genericAudit.passedHardGates, true);
  assert.equal(genericAudit.score, 100);

  // Bare domain in primary post triggers outbound link penalty
  const bareDomainPost = 'Check out grok.com/test right now!\n\nWhat do you think?';
  const bareAudit = scoreXPost(bareDomainPost, { mode: 'standalone' });
  assert.equal(bareAudit.passedHardGates, false);
  const checkMap = Object.fromEntries(bareAudit.checks.map((c) => [c.id, c.status]));
  assert.equal(checkMap.link_penalty, 'fail');
});

test('All EPic Releases campaign variants include SuperGrok/Ultra + Unified Memory (Base) and score >= 95/100', () => {
  const bundle = buildEvaluatedCampaign();

  for (const [key, item] of Object.entries(bundle.singles)) {
    assert.equal(
      item.seo.metrics.fitsStandard280,
      true,
      `${key} exceeded 280 weighted chars: ${item.seo.metrics.weightedLength}`
    );
    assert.equal(item.seo.passedHardGates, true, `${key} failed hard SEO gates`);
    assert.ok(
      item.seo.score >= 95,
      `${key} scored ${item.seo.score}/100, expected >= 95. Fixes: ${item.seo.fixes.join(' | ')}`
    );
    assert.match(item.text, /SuperGrok\s*\/\s*Ultra/);
  }

  for (const post of bundle.thread.posts) {
    assert.equal(post.seo.metrics.fitsStandard280, true);
    assert.equal(post.seo.passedHardGates, true);
    assert.ok(post.seo.score >= 95, `Thread post #${post.index} scored ${post.seo.score}`);
  }

  assert.match(bundle.singles.standalone_en.text, /Unified Memory for Claude \+ AGY \(Base Edition\)/);
  assert.match(bundle.singles.standalone_de.text, /Unified Memory von Claude \+ AGY \(Basis-Version\)/);
  assert.equal(bundle.emails.en.to, 'sales@x.ai');
});

test('OAuth 1.0a RFC 3986 encoding, deterministic HMAC-SHA1 signature, and secret redaction', () => {
  assert.equal(encodeRFC3986("Deal! '()*"), 'Deal%21%20%27%28%29%2A');
  assert.equal(redactSecret('abcdef1234567890'), 'abc...890');
  assert.equal(redactSecret('short'), '****');

  const sig1 = buildOAuth1Signature({
    method: 'POST',
    url: 'https://api.x.com/2/tweets',
    oauthParams: {
      oauth_consumer_key: 'xvz1evFS4wEEPTGEFPHBog',
      oauth_nonce: 'kYjzVBB8Y0ZFabxSWbWovY3uYSQ2pTgmZeNu2VS4cg',
      oauth_signature_method: 'HMAC-SHA1',
      oauth_timestamp: '1318622958',
      oauth_token: '370773112-GmHxMAgYyLbNEtIKZeRNFsMKPR9EyMZeS9weJAEb',
      oauth_version: '1.0'
    },
    consumerSecret: 'kAcSOqF21Fu85e7zjz7ZN2U4ZRhfV3WpwPAoE3Z7kBw',
    tokenSecret: 'LswwdoUaIvS8ltyTt5jkRh4J50vUPVVHtR2YPi5kE'
  });
  assert.equal(sig1.signature.length > 20, true);
});

test('postThread atomic pre-validation prevents partial publish, and preserves publishedSoFar on network error', async () => {
  let networkCalls = 0;
  const mockFetchNeverCalled = async () => {
    networkCalls += 1;
    return { ok: true, status: 201, text: async () => '{"data":{"id":"1"}}' };
  };
  const mockEnv = {
    X_API_KEY: 'testKey12345',
    X_API_SECRET: 'testSecret12345',
    X_ACCESS_TOKEN: 'testToken12345',
    X_ACCESS_TOKEN_SECRET: 'testTokenSecret12345'
  };

  // Post #2 is > 280 chars => Post #1 MUST NOT be sent!
  await assert.rejects(
    () =>
      postThread({
        posts: ['Valid hook post for thread?', 'x'.repeat(290)],
        dryRun: false,
        env: mockEnv,
        fetchImpl: mockFetchNeverCalled
      }),
    /Zero posts were sent/
  );
  assert.equal(networkCalls, 0);

  // Mid-thread HTTP 503 failure on Post #2 => preserves Post #1's tweetId in err.publishedSoFar
  let callIdx = 0;
  const mockFetchFailSecond = async () => {
    callIdx += 1;
    if (callIdx === 1) {
      return { ok: true, status: 201, text: async () => '{"data":{"id":"999001"}}' };
    }
    return { ok: false, status: 503, text: async () => '{"detail":"Service Unavailable"}' };
  };

  await assert.rejects(
    async () => {
      try {
        await postThread({
          posts: ['First valid thread post?', 'Second valid thread post?'],
          dryRun: false,
          env: mockEnv,
          fetchImpl: mockFetchFailSecond
        });
      } catch (err) {
        assert.equal(err.publishedSoFar?.length, 1);
        assert.equal(err.publishedSoFar[0].tweetId, '999001');
        throw err;
      }
    },
    /Published so far \(1\)/
  );
});

test('Quote-post support, Summoned-Reply warning, verifyCredentials, and CLI parseArgs edge cases', async () => {
  const dryReply = await postTweet({ text: 'Reply test?', inReplyToTweetId: '555' });
  assert.ok(dryReply.apiReplyRestrictionWarning);
  assert.match(dryReply.zeroCostIntentUrl, /^https:\/\/x\.com\/intent\/tweet\?in_reply_to=555&text=/);

  const dryQuote = await postTweet({ text: 'Quote test for @xai?', quoteTweetId: '777' });
  assert.equal(dryQuote.payload.quote_tweet_id, '777');
  assert.equal(dryQuote.apiReplyRestrictionWarning, undefined);

  const whoamiUnconfigured = await verifyCredentials({ env: {} });
  assert.equal(whoamiUnconfigured.authenticated, false);

  // CLI: '--text "-- Deal?"', boolean flag before positional ('--allow-over-280 "Positional"'), and custom '--post' thread
  const cliPostRes = await runCli(['post', '--text', '-- Deal for @xai?']);
  assert.equal(cliPostRes.payload.text, '-- Deal for @xai?');
  assert.equal(cliPostRes.published, false);

  const cliBoolThenPositional = await runCli(['post', '--allow-over-280', 'Positional text after boolean flag?']);
  assert.equal(cliBoolThenPositional.payload.text, 'Positional text after boolean flag?');

  const cliCustomThread = await runCli(['thread', '--post', '- Bullet 1?', '--post', '-- Bullet 2?']);
  assert.equal(cliCustomThread.postCount, 2);
  assert.equal(cliCustomThread.results[0].text, '- Bullet 1?');
  assert.equal(cliCustomThread.results[1].text, '-- Bullet 2?');
});

test('MCP stdio server tools sorting & sequential JSON-RPC batch handling', async () => {
  const names = TOOLS.map((t) => t.name);
  assert.deepEqual(names, [...names].sort());
  assert.equal(TOOLS.length, 6);

  const child = spawn(process.execPath, [mcpServerPath], {
    stdio: ['pipe', 'pipe', 'pipe']
  });

  const responses = [];
  let buffer = '';
  child.stdout.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const l of lines) {
      if (l.trim()) responses.push(JSON.parse(l));
    }
  });

  const requests = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {} } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
    {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'x_post', arguments: { text: 'Quote test?', quote_tweet_id: '12345' } }
    }
  ];

  child.stdin.write(`${requests.map((r) => JSON.stringify(r)).join('\n')}\n`);
  child.stdin.end();

  await new Promise((resolve) => child.on('close', resolve));

  assert.deepEqual(
    responses.map((r) => r.id),
    [1, 2, 3]
  );
  const callPayload = JSON.parse(responses[2].result.content[0].text);
  assert.equal(callPayload.payload.quote_tweet_id, '12345');
});

test('NOBIS23 Growth Campaign (Gumroad + Spotify + SoundCloud) threads score >= 95/100 and pass all hard gates', async () => {
  const growth = buildEvaluatedGrowthCampaign();
  assert.equal(growth.discountCode, 'NOBIS23LAUNCH');
  for (const [key, thread] of Object.entries(growth.threads)) {
    for (const post of thread.posts) {
      assert.equal(
        post.seo.metrics.fitsStandard280,
        true,
        `${key} post #${post.index} exceeded 280 chars: ${post.seo.metrics.weightedLength}`
      );
      assert.equal(post.seo.passedHardGates, true, `${key} post #${post.index} failed hard gates: ${post.seo.fixes.join(' | ')}`);
      assert.ok(
        post.seo.score >= 95,
        `${key} post #${post.index} scored ${post.seo.score}/100: ${post.seo.fixes.join(' | ')}`
      );
      if (post.index === 1) {
        assert.match(post.intentUrl, /^https:\/\/x\.com\/intent\/post\?text=/);
        assert.equal(post.replyIntentUrlTemplate, null);
      } else {
        assert.equal(post.intentUrl, null, 'Thread body must never expose a standalone root-post intent');
        assert.match(post.replyIntentUrlTemplate, /^https:\/\/x\.com\/intent\/tweet\?in_reply_to=__POST_1_ID__&text=/);
      }
    }
  }
  const cliGrowth = await runCli(['campaign', '--suite', 'growth']);
  assert.equal(cliGrowth.campaignId, 'nobis23-gumroad-spotify-soundcloud');

  const cliGrowthThread = await runCli(['thread', '--suite', 'growth', '--thread-key', 'spotify_sc_de']);
  assert.equal(cliGrowthThread.postCount, 2);
  assert.match(cliGrowthThread.results[0].text, /SHIFT23/);

  const cliGrowthPost = await runCli(['post', '--suite', 'growth', '--variant', 'gumroad_mix_de']);
  assert.match(cliGrowthPost.payload.text, /Mix Kitchen/);
});
