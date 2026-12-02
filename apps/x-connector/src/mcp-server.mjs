#!/usr/bin/env node
import fs from 'node:fs';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { buildIntentUrl, postThread, postTweet, verifyCredentials } from './x-client.mjs';
import { scoreXPost } from './seo-scorer.mjs';
import { buildEvaluatedCampaign } from '../payloads/epic-releases-campaign.mjs';
import { buildEvaluatedGrowthCampaign } from '../payloads/nobis23-growth-campaign.mjs';

/**
 * MCP Server (stdio JSON-RPC 2.0, newline-delimited).
 * Tool definitions and JSON keys are deterministically sorted (cache hygiene rule).
 */

const PROTOCOL_DEFAULT = '2024-11-05';

export const TOOLS = [
  {
    description:
      'Returns SEO-audited campaign bundles (default suite="epic" for EPic Releases x Grok Ultimate, or suite="growth" for NOBIS23 Gumroad + Spotify + SoundCloud), 1-click X intent URLs, and mailto links.',
    inputSchema: {
      additionalProperties: false,
      properties: {
        suite: {
          description: 'Optional campaign suite: "epic" (default) or "growth" (Gumroad + Spotify + SoundCloud).',
          enum: ['epic', 'growth'],
          type: 'string'
        }
      },
      type: 'object'
    },
    name: 'x_campaign_bundle'
  },
  {
    description:
      'Builds a zero-API-cost X Web Intent URL (standalone /intent/post or reply /intent/tweet?in_reply_to=<ID>) plus an automatic X Heavy-Ranker SEO audit.',
    inputSchema: {
      additionalProperties: false,
      properties: {
        in_reply_to: {
          description: 'Optional numeric X post ID to reply directly under in the browser (bypasses X API self-serve reply restrictions).',
          type: 'string'
        },
        text: {
          description: 'Exact post text.',
          type: 'string'
        }
      },
      required: ['text'],
      type: 'object'
    },
    name: 'x_intent_url'
  },
  {
    description:
      'Posts a standalone tweet, quote-post, or reply via X API v2 (POST /2/tweets, OAuth 1.0a). Defaults to dry_run=true. Note: self-serve X API blocks cold replies to unmentioned third-party tweets (use quote_tweet_id for API or x_intent_url for browser replies).',
    inputSchema: {
      additionalProperties: false,
      properties: {
        allow_over_280: {
          description: 'Set true only for X Premium accounts allowed > 280 weighted chars.',
          type: 'boolean'
        },
        dry_run: {
          description: 'Defaults to true. Set false only after explicit user confirmation to publish live.',
          type: 'boolean'
        },
        in_reply_to_tweet_id: {
          description: 'Optional parent tweet ID (works via API for self-threads or tweets that @mentioned you).',
          type: 'string'
        },
        quote_tweet_id: {
          description: 'Optional target tweet ID to quote-post via API (works on self-serve X API without needing to be mentioned first).',
          type: 'string'
        },
        text: {
          description: 'Exact tweet body.',
          type: 'string'
        }
      },
      required: ['text'],
      type: 'object'
    },
    name: 'x_post'
  },
  {
    description:
      'Scores any X post text (0-100) against twitter-text v3 280-weighted-char rules (including bare domains like x.ai), Heavy Ranker reply weights, leading-@ traps, hashtag hygiene, and optional target X-Search keywords.',
    inputSchema: {
      additionalProperties: false,
      properties: {
        keywords: {
          description: 'Optional list of target X-Search keywords/entities that should appear in the post.',
          items: { type: 'string' },
          type: 'array'
        },
        mode: {
          description: 'Surface mode: standalone, quote, reply, thread_hook, or thread_body.',
          enum: ['quote', 'reply', 'standalone', 'thread_body', 'thread_hook'],
          type: 'string'
        },
        text: {
          description: 'Candidate X post text to audit.',
          type: 'string'
        }
      },
      required: ['text'],
      type: 'object'
    },
    name: 'x_seo_audit'
  },
  {
    description:
      'Atomically pre-validates and posts a multi-post self-thread via X API v2 (OAuth 1.0a). Defaults to dry_run=true.',
    inputSchema: {
      additionalProperties: false,
      properties: {
        allow_over_280: {
          description: 'Set true only for X Premium accounts allowed > 280 weighted chars.',
          type: 'boolean'
        },
        dry_run: {
          description: 'Defaults to true. Set false only after explicit user confirmation to publish live.',
          type: 'boolean'
        },
        initial_reply_to_tweet_id: {
          description: 'Optional parent tweet ID to attach the thread under.',
          type: 'string'
        },
        posts: {
          description: 'Ordered array of thread post texts (each <= 280 weighted chars unless allow_over_280=true).',
          items: { type: 'string' },
          type: 'array'
        }
      },
      required: ['posts'],
      type: 'object'
    },
    name: 'x_thread'
  },
  {
    description:
      'Verifies configured X OAuth 1.0a credentials read-only via GET /2/users/me without publishing anything.',
    inputSchema: {
      additionalProperties: false,
      properties: {},
      type: 'object'
    },
    name: 'x_whoami'
  }
];

function sendJsonRpc(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

export async function handleJsonRpcMessage(msg) {
  if (!msg || msg.jsonrpc !== '2.0') {
    return {
      error: { code: -32600, message: 'Invalid JSON-RPC 2.0 message' },
      id: msg?.id ?? null,
      jsonrpc: '2.0'
    };
  }

  if (msg.id === undefined) {
    return null;
  }

  try {
    if (msg.method === 'initialize') {
      const requestedVersion = msg.params?.protocolVersion;
      const supported = ['2024-11-05', '2025-03-26', '2025-06-18'];
      const negotiated = supported.includes(requestedVersion) ? requestedVersion : PROTOCOL_DEFAULT;
      return {
        id: msg.id,
        jsonrpc: '2.0',
        result: {
          capabilities: { tools: {} },
          protocolVersion: negotiated,
          serverInfo: {
            name: 'x-connector',
            version: '1.0.0'
          }
        }
      };
    }

    if (msg.method === 'ping') {
      return { id: msg.id, jsonrpc: '2.0', result: {} };
    }

    if (msg.method === 'tools/list') {
      return {
        id: msg.id,
        jsonrpc: '2.0',
        result: { tools: TOOLS }
      };
    }

    if (msg.method === 'tools/call') {
      const toolName = msg.params?.name;
      const args = msg.params?.arguments || {};
      let payload;

      if (toolName === 'x_seo_audit') {
        payload = scoreXPost(args.text, {
          keywords: args.keywords,
          mode: args.mode || 'standalone'
        });
      } else if (toolName === 'x_intent_url') {
        const mode = args.in_reply_to ? 'reply' : 'standalone';
        payload = {
          intentUrl: buildIntentUrl({ inReplyTo: args.in_reply_to, text: args.text }),
          seo: scoreXPost(args.text, { mode })
        };
      } else if (toolName === 'x_post') {
        payload = await postTweet({
          allowOver280: Boolean(args.allow_over_280),
          dryRun: args.dry_run !== false,
          inReplyToTweetId: args.in_reply_to_tweet_id,
          quoteTweetId: args.quote_tweet_id,
          text: args.text
        });
      } else if (toolName === 'x_thread') {
        payload = await postThread({
          allowOver280: Boolean(args.allow_over_280),
          dryRun: args.dry_run !== false,
          initialReplyToTweetId: args.initial_reply_to_tweet_id,
          posts: args.posts
        });
      } else if (toolName === 'x_campaign_bundle') {
        payload = args.suite === 'growth' ? buildEvaluatedGrowthCampaign() : buildEvaluatedCampaign();
      } else if (toolName === 'x_whoami') {
        payload = await verifyCredentials();
      } else {
        return {
          error: { code: -32601, message: `Unknown tool: ${toolName}` },
          id: msg.id,
          jsonrpc: '2.0'
        };
      }

      return {
        id: msg.id,
        jsonrpc: '2.0',
        result: {
          content: [{ text: JSON.stringify(payload, null, 2), type: 'text' }],
          isError: false
        }
      };
    }

    return {
      error: { code: -32601, message: `Method not found: ${msg.method}` },
      id: msg.id,
      jsonrpc: '2.0'
    };
  } catch (err) {
    return {
      id: msg.id,
      jsonrpc: '2.0',
      result: {
        content: [{ text: JSON.stringify({ error: err.message }, null, 2), type: 'text' }],
        isError: true
      }
    };
  }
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
  const rl = readline.createInterface({ input: process.stdin, terminal: false });
  let queue = Promise.resolve();
  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    queue = queue.then(async () => {
      try {
        const parsed = JSON.parse(trimmed);
        const response = await handleJsonRpcMessage(parsed);
        if (response) sendJsonRpc(response);
      } catch (err) {
        sendJsonRpc({
          error: { code: -32700, message: `Parse error: ${err.message}` },
          id: null,
          jsonrpc: '2.0'
        });
      }
    });
  });
}
