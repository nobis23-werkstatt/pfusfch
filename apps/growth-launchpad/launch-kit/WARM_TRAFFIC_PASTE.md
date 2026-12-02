# Warm-traffic paste blocks

Evergreen text only (no expiring codes). Nothing here was posted; copy-paste manually.

## 1. SoundCloud: top track "Für Uns [162]" (20.457 plays)

Track URL: https://soundcloud.com/nobis23/wir

**Track description (paste under the waveform, "Description"):**

```text
Neu auf Spotify: Widerspruch23 - Yuga I (165 BPM, h-Moll, 8:43, 0 Fremd-Samples)
https://open.spotify.com/album/1dVxLuPm4smGnrjh8p4Tzv

15 Studio-Rezeptbücher + kostenlose Leseprobe (Mix, Sound Design, Ableton, Mastering, Suno ...):
https://nobis23-werkstatt.netlify.app/#buecher

Eigene VST3-Synths (SHIFT23), 100 % Synthese. Danke fürs Hören!
```

**Buy-link field:**
- Title: `15 Studio-Bücher & Leseprobe`
- URL: `https://nobis23-werkstatt.netlify.app/#buecher`

**Pinned comment (one line):**

```text
Auf Spotify speichern: https://open.spotify.com/album/1dVxLuPm4smGnrjh8p4Tzv  |  Studio-Bücher & Leseprobe: https://nobis23-werkstatt.netlify.app/#buecher
```

## 2. Profile bio + web links (three accounts)

### NOBIS23 (https://soundcloud.com/nobis23)

```text
Underground Hybrid & Mental Tekno (160–180 BPM · h-Moll) aus Tirol. 100 % eigene Synthese mit selbstgebauten VST3-Plugins (SHIFT23). Releases als Widerspruch23 auf Spotify & 15 Producer-Bücher in der Werkstatt:
```

- Werkstatt & 15 Kitchen-Bücher: https://nobis23-werkstatt.netlify.app/#buecher
- Spotify – Widerspruch23 (Yuga I): https://open.spotify.com/album/1dVxLuPm4smGnrjh8p4Tzv
- Leseprobe & Alle Studio-PDFs: https://nobis23-werkstatt.netlify.app/

### MentalShift23 (https://soundcloud.com/mentalshift23)

```text
Acid · Hybrid · Melodic Tekno aus Tirol (1.650+ Follower). Neue 5-Track-EP „Frei wie das Morgenlicht“ jetzt auf Spotify + 15 Studio-Rezeptbücher & eigene Synths in der Werkstatt:
```

- Spotify – Frei wie das Morgenlicht (EP): https://open.spotify.com/album/29pcqq0WX0p4ekHx7AtFwo
- Werkstatt & 15 Kitchen-Bücher: https://nobis23-werkstatt.netlify.app/#buecher
- NOBIS23 Qualitäts-Kanal: https://soundcloud.com/nobis23

### PCF23 (Archiv-Brücke) (https://soundcloud.com/pcf23)

```text
Archiv (~400 Tracks · 750.000+ Plays). Neue Releases & eigene VST3-Synths jetzt unter NOBIS23, Widerspruch23 & MentalShift23:
```

- NOBIS23 auf SoundCloud: https://soundcloud.com/nobis23
- Spotify – Widerspruch23 & MentalShift23: https://nobis23-werkstatt.netlify.app/#streaming

## 3. mentalshift23 website: replace the old shop link

Where it lives: I could not open your site folder (outside my allowed workspace). In the site project, search every HTML/JS file for any `gumroad.com` link that is **not** `nobis23.gumroad.com` and replace the whole link block with this snippet:

```html
<div class="links-bridge" style="display:flex;flex-wrap:wrap;gap:12px;margin-top:16px">
  <a href="https://open.spotify.com/album/29pcqq0WX0p4ekHx7AtFwo" target="_blank" rel="noopener">🎧 Neue EP „Frei wie das Morgenlicht“ auf Spotify →</a>
  <a href="https://open.spotify.com/album/1dVxLuPm4smGnrjh8p4Tzv" target="_blank" rel="noopener">⚡ Widerspruch23 – „Yuga I“ (Spotify) →</a>
  <a href="https://soundcloud.com/nobis23" target="_blank" rel="noopener">🔊 NOBIS23 auf SoundCloud (20.400+ Plays) →</a>
  <a href="https://nobis23-werkstatt.netlify.app/#buecher" target="_blank" rel="noopener">📚 Die 15 Kitchen-Bücher &amp; VST3-Werkstatt →</a>
</div>
```

PowerShell search (read-only): `Select-String -Path .\*.html,.\*.js -Pattern "gumroad\.com" -Recurse`

## 4. Scam shield

Unsolicited SoundCloud private messages offering paid promotion, "playlist placement" or "repost trains" are promo-bot scams. Do not click, do not reply, report and block.

## 5. Launch threads (one per new repo) - 100/100 gate

**Do not post until the repo is public** (the links point at `github.com/paul1064/<repo>`; nothing is pushed yet). Post the hook, then reply to it with the body. Each post below was scored by `apps/github-repos/creator-growth-mcp/bin/creator-growth-mcp.mjs audit` (library and CLI both).

| Repo | Post | Mode | Weighted chars | Score (lib / CLI) |
|---|---:|---|---:|---|
| agent-cache-guard | 1 | thread_hook | 262/280 | 100 / 100 |
| agent-cache-guard | 2 | thread_body | 264/280 | 100 / 100 |
| ableton-release-studio | 1 | thread_hook | 253/280 | 100 / 100 |
| ableton-release-studio | 2 | thread_body | 272/280 | 100 / 100 |
| oracle-playtest-gate | 1 | thread_hook | 265/280 | 100 / 100 |
| oracle-playtest-gate | 2 | thread_body | 250/280 | 100 / 100 |
| creator-growth-mcp | 1 | thread_hook | 272/280 | 100 / 100 |
| creator-growth-mcp | 2 | thread_body | 242/280 | 100 / 100 |

### Thread: agent-cache-guard

**Post 1 (hook):**

```text
Your agent bill can double with zero code changes:

One timestamp in CLAUDE.md, a shuffled tool list, or a 1h TTL after a 5m one silently breaks the prompt cache.

I built a zero-dependency linter for Claude and Gemini payloads.

What sits in your static prefix?
```

[1-click X intent for post 1](https://x.com/intent/post?text=Your%20agent%20bill%20can%20double%20with%20zero%20code%20changes%3A%0A%0AOne%20timestamp%20in%20CLAUDE.md%2C%20a%20shuffled%20tool%20list%2C%20or%20a%201h%20TTL%20after%20a%205m%20one%20silently%20breaks%20the%20prompt%20cache.%0A%0AI%20built%20a%20zero-dependency%20linter%20for%20Claude%20and%20Gemini%20payloads.%0A%0AWhat%20sits%20in%20your%20static%20prefix%3F)

**Post 2 (reply to post 1):**

```text
agent-cache-guard (Node 20, 0 dependencies, MIT): cache linter, read-only allowlist generator from session transcripts, SHA-256 audit chain and an MCP App.

Install: npx skills add paul1064/agent-cache-guard

https://github.com/paul1064/agent-cache-guard

Which check do you want first?
```

### Thread: ableton-release-studio

**Post 1 (hook):**

```text
Most DAW MCP wrappers hand an AI raw faders and hope.

For Live 12 I built the opposite: a binary MIDI verifier (hanging notes, bar length), -9 LUFS limiter math and a 25% blind placebo trial.

Zero dependencies.

Would you trust an agent with your DAW?
```

[1-click X intent for post 1](https://x.com/intent/post?text=Most%20DAW%20MCP%20wrappers%20hand%20an%20AI%20raw%20faders%20and%20hope.%0A%0AFor%20Live%2012%20I%20built%20the%20opposite%3A%20a%20binary%20MIDI%20verifier%20%28hanging%20notes%2C%20bar%20length%29%2C%20-9%20LUFS%20limiter%20math%20and%20a%2025%25%20blind%20placebo%20trial.%0A%0AZero%20dependencies.%0A%0AWould%20you%20trust%20an%20agent%20with%20your%20DAW%3F)

**Post 2 (reply to post 1):**

```text
ableton-release-studio (Node 20, MIT): MIDI generator and verifier, 24-bit 192 kHz WAV lab and a SoundCloud to Spotify packager that never invents an ISRC or UPC.

npx skills add paul1064/ableton-release-studio

https://github.com/paul1064/ableton-release-studio

What should the checker catch next?
```

### Thread: oracle-playtest-gate

**Post 1 (hook):**

```text
Your UI passes every linter and still traps new users.

Dead-end sub-modes, terminal focus loss, QWERTZ backtick traps, placeholder options in forms.

I built a zero-dependency playtest gate plus a BFS trap explorer (~710k nodes/s).

What did your last launch miss?
```

[1-click X intent for post 1](https://x.com/intent/post?text=Your%20UI%20passes%20every%20linter%20and%20still%20traps%20new%20users.%0A%0ADead-end%20sub-modes%2C%20terminal%20focus%20loss%2C%20QWERTZ%20backtick%20traps%2C%20placeholder%20options%20in%20forms.%0A%0AI%20built%20a%20zero-dependency%20playtest%20gate%20plus%20a%20BFS%20trap%20explorer%20%28~710k%20nodes%2Fs%29.%0A%0AWhat%20did%20your%20last%20launch%20miss%3F)

**Post 2 (reply to post 1):**

```text
oracle-playtest-gate (Node 20, MIT): 7 skills, an opg CLI, an MCP App state-graph inspector and a Cloudflare Worker with Stripe and x402 billing.

npx skills add paul1064/oracle-playtest-gate

https://github.com/paul1064/oracle-playtest-gate

Which trap should it hunt first?
```

### Thread: creator-growth-mcp

**Post 1 (hook):**

```text
The X API answers cold replies with HTTP 403, and most post checkers ignore the 280 weighted-character rule.

I built a zero-dependency MCP server that scores drafts 0-100 and builds a free browser reply link.

It strips buyer PII from sales CSVs.

How do you check posts?
```

[1-click X intent for post 1](https://x.com/intent/post?text=The%20X%20API%20answers%20cold%20replies%20with%20HTTP%20403%2C%20and%20most%20post%20checkers%20ignore%20the%20280%20weighted-character%20rule.%0A%0AI%20built%20a%20zero-dependency%20MCP%20server%20that%20scores%20drafts%200-100%20and%20builds%20a%20free%20browser%20reply%20link.%0A%0AIt%20strips%20buyer%20PII%20from%20sales%20CSVs.%0A%0AHow%20do%20you%20check%20posts%3F)

**Post 2 (reply to post 1):**

```text
creator-growth-mcp (Node 20, MIT): Heavy-Ranker auditor, twitter-text v3 counting, PII-safe multi-currency shop report and an MCP App dashboard.

npx skills add paul1064/creator-growth-mcp

https://github.com/paul1064/creator-growth-mcp

What would you audit first?
```

