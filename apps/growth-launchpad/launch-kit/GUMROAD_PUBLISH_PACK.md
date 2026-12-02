# Gumroad publish pack

Generated from `apps/growth-launchpad/src/catalog.mjs`. Nothing here was published; every step below is a manual click in your own Gumroad account.

> **Timing:** the `NOBIS23LAUNCH` -70 % code ends **2026-11-30 23:59 CET**. List new bundles at the permanent price in the table, not the launch price.

## Offers at a glance

| # | Offer | List price | Net per sale (direct) | Net via Discover | Sales to fund 5.999 € | Status |
|---|---|---:|---:|---:|---:|---|
| 1 | antigravity-duo | 24,00 € | 20,13 € | 16,80 € | 299 | `READY_COPY__VERIFY_ASSETS` |
| 2 | agent-pro-pack | 39,00 € | 33,20 € | 27,30 € | 181 | `PROPOSAL__ASSETS_NOT_BUILT` |
| 3 | kitchen-komplett | 42,00 € | 35,81 € | 29,40 € | 168 | `READY_COPY__VERIFY_ASSETS` |
| 4 | producer-ai-vault | 119,00 € | 102,88 € | 83,30 € | 59 | `READY_COPY__VERIFY_ASSETS` |
| 5 | b2b-audit-setup | 990,00 € | 861,52 € | 693,00 € | 7 | `SERVICE__DEFINE_SCOPE_AND_CHECK_TAX_STATUS` |

Fee model: direct link = 12,9 % + 0,77 € per sale; Discover = 30 % flat (assumptions from `catalog.mjs`; confirm against Gumroad's current fee page before relying on them).

## Before you publish anything (3 blockers, 10 minutes)

### A. Enable the Home tab Products section

1. Open https://app.gumroad.com/settings/profile (Gumroad -> Settings -> Profile).
2. Click **Edit profile** / the **Home** tab editor.
3. Add (or switch on) a **Products** section and set it to show *all products* (or move the "Black Week" tab to position 1 until the sale ends).
4. Open https://nobis23.gumroad.com in a private window and confirm products are visible.

_UI labels change; if a label differs, look for "Profile" / "Sections" / "Tabs"._

### B. Reconcile the Stripe payout address

1. Open https://gumroad.com/settings/payments (Settings -> Payments).
2. Compare name and address in the payout form with your official registration (Meldezettel) and bank statement, character by character.
3. Fix any mismatch and re-submit the verification document Gumroad / Stripe asked for.
4. Confirm the payout status shows no pending document request before you drive new traffic.

### C. Austrian side-income cap (PVA / AK)

I did **not** verify any 2026 figure and I do not know which benefit or status applies to you. Do this check yourself:

1. Write down which status applies (employment, Arbeitslosengeld/Notstandshilfe, Pension, Studienbeihilfe, other).
2. Look up the current limit for exactly that status on the official sites: `sozialversicherung.at`, `ams.at`, `oesterreich.gv.at`, or ask your Arbeiterkammer (AK) / PVA advisor.
3. Decide your payout pacing (Gumroad lets you control payout timing) and whether selling a *service* (offer 5) needs a business registration.
4. Keep records of gross sales, fees and payouts (the `shop-csv-analyst` skill in `creator-growth-mcp` produces the per-currency report from Gumroad exports).

## Publish steps per offer (repeat for each)

1. Gumroad -> **Products** -> **New product** -> *Digital product* (service: plain product, no file).
2. Paste **Title**, **Description** (HTML below or from `gumroad-bundles.json`), set **Price** to the list price.
3. Upload files from the *Assets* list; tick only assets marked verified or that you personally confirmed exist.
4. Paste **Tags** (<= 10 shown) and the **Receipt text**.
5. **Publish**, open the product URL in a private window and review the checkout page without paying.
6. Checkout upsell (once 2+ offers are live): Gumroad -> Checkout -> **Upsells** -> offer the Kitchen-Komplett-Paket on any single 9-19 € book, and the Vault on the Kitchen bundle.

## antigravity-duo  -  24,00 €

**Status:** `READY_COPY__VERIFY_ASSETS`  
**Suggested slug:** `antigravity-komplett-bundle`  
**Title:** Das Antigravity Duo – Einsteiger + Yodas Komplettpaket (2 PDFs)

**Description (plain text preview):**

```text
Beide deutschen Antigravity-Handbücher in einem Paket – vom sauberen ersten Agenten-Workspace bis zur geprüften Multi-Agenten-Architektur.

- Teil 1 – Antigravity für Einsteiger: Workspace, Regeln, sichere Berechtigungen & präzise Aufträge statt Rätselraten

- Teil 2 – Antigravity für Yodas: Eigene Skills & MCP-Server, Prompt-Cache-Hygiene, parallele Subagenten & Syzygos-Gegenprobe

📄 2 fertige PDFs auf Deutsch · sofort zum Download · kein Abo.
```

**Tags:** antigravity, ki agenten, mcp, multi agent, prompt caching, ai engineering, workflow, automation, deutsch, bundle

**Receipt text:** Starkes Upgrade! Starte mit dem Einsteiger-Leitfaden für das Fundament und geh danach in Yodas für MCP, Cache-Hygiene & Syzygos-Verifikation. ⚡ – NOBIS23

**Assets:**
- [ ] `Gumroad_Antigravity_fuer_Einsteiger.pdf` - Google Drive (per catalog.mjs sourceAssetNote, 331,7 KB)
- [ ] `Gumroad_Antigravity_fuer_Yodas.pdf` - Google Drive (per catalog.mjs sourceAssetNote, 352,1 KB)

## agent-pro-pack  -  39,00 €

**Status:** `PROPOSAL__ASSETS_NOT_BUILT`  
**Suggested slug:** `agent-pro-pack`  
**Title:** Agent Pro Pack - CI presets, policy templates & MCP App sources (cache guard, playtest gate, creator growth)

**Blockers:**
- Contents above are a proposal derived from the three repos; no pack ZIP exists. Build and test it first.

**Description (plain text preview):**

```text
Everything you need to run the three open-source agent toolkits in a team - agent-cache-guard, oracle-playtest-gate and creator-growth-mcp.

- Ready-to-copy GitHub Actions workflows and gate thresholds

- Annotated policy templates (read-only allowlists, lockdown rules)

- Editable sources of the three MCP App views

- Cloudflare Worker deployment checklist for the Stripe + x402 billing template

The open-source repos stay free (MIT). This pack saves you the setup time. One-time purchase, no subscription.
```

**Tags:** claude code, mcp, agent skills, prompt caching, github actions, ci, finops, cloudflare workers, x402, developer tools

**Receipt text:** Thanks for supporting the toolkits! Start with the CI presets folder, then the deployment checklist.

**Assets:**
- [ ] `(to build)` - Pack files do not exist yet - do NOT publish until the folders above are real files

## kitchen-komplett  -  42,00 €

**Status:** `READY_COPY__VERIFY_ASSETS`  
**Suggested slug:** `kitchen-komplett-paket`  
**Title:** Das komplette Kitchen-Paket – Alle 15 Studio-, DAW- & KI-Rezeptbücher

**Description (plain text preview):**

```text
Alle 15 Kitchen-Bücher in einem einzigen Download – statt 242,99 € im Einzelkauf.

347 kompakte Praxis-Seiten ohne Fülltext: Jedes Kapitel ist genau eine Seite, jedes der 225 eigenständigen Rezepte (265 Buch-Gänge gesamt; Mother of God enthält die 40 Rezepte aus God-Mode plus 23 Agenten-Rezepte & englische Ausgabe) ist in 10 bis 30 Minuten umgesetzt.

Enthaltene 15 Bücher (PDF, sofort verfügbar)

- Musik & Klang (6 Bücher): Sound Design, Arrangement, Mix, Mastering, Finish & Release Kitchen

- DAW & System (3 Bücher): Ableton Live 12, Linux Studio (PipeWire/Yabridge) & REAPER Kitchen

- KI, Prompts & Automatisierung (6 Bücher): Mother of God (DE+EN, 65 S.), God-Mode, Producer, Suno, Script (Python/ffmpeg) & Prompt Kitchen

📄 15 PDFs · 225 eigenständige Rezepte (347 Seiten) · kein Abo · lebenslanger Zugriff.
```

**Tags:** musikproduktion, ableton, mixing, mastering, sound design, suno, prompts, python, linux, bundle

**Receipt text:** Danke für dein Vertrauen in die komplette Werkstatt! Starte mit The Producer Kitchen oder dem 10-Minuten-Rohmix in The Mix Kitchen. 🎛️ – NOBIS23

**Assets:**
- [ ] `15 Kitchen PDFs` - existing live Gumroad products (catalog.mjs GUMROAD_BOOKS); re-bundle the same files

## producer-ai-vault  -  119,00 €

**Status:** `READY_COPY__VERIFY_ASSETS`  
**Suggested slug:** `nobis23-producer-ai-vault`  
**Title:** NOBIS23 Complete Studio, MIDI & AI Vault (Alle 17 Bücher + 8 geprüfte Tekno-MIDIs + 24-Bit Reference Masters)

**Description (plain text preview):**

```text
Das komplette NOBIS23 Produktions- & KI-Archiv in einem Download – statt einzelner PDFs und verstreuter Einzelkäufe.

- Alle 15 Kitchen-Bücher (347 Seiten / 225 eigenständige Rezepte): Sound Design, Arrangement, Mix, Mastering, Finish, Release, Ableton, Linux Studio, REAPER, Suno, Script, Prompt, Producer, God-Mode & Mother of God

- Beide Antigravity-KI-Bücher (DE): Einsteiger + Yodas Komplettpaket für echte Agenten-Workflows

- 8 binär geprüfte Tekno- & Bridge-MIDI-Clips: Tribe-Basslines, Hook-Drops, Psy-Break-Arps, 909-Drums & Übergangs-Bridges (162–180 BPM)

- 24-Bit Reference Masters & Synth-DNA: Ungeschönte WAV-Referenzen (Yuga I & Fragile Giants) plus optionaler Zugang zu den eigenen C++-VST3-Synths SHIFT23 & SHIFT23 FX

⚡ Einmaliger Kauf · lebenslanger Zugriff · kein Abo · jeder Kauf unterstützt direkt den Ausbau der lokalen KI- & Audio-Workstation.
```

**Tags:** ableton, tekno, midi, sound design, mixing, mastering, ai agents, antigravity, vst3, bundle

**Receipt text:** Willkommen im kompletten NOBIS23 Vault! Alle 17 Studio- & KI-Bücher, die 8 geprüften Tekno-MIDIs und die 24-Bit Reference Masters warten im Download. Viel Druck im Studio! 🎛️ – NOBIS23

**Assets:**
- [ ] `15 Kitchen PDFs + 2 Antigravity PDFs` - see the two offers above
- [x] `01_kokaine_tribe_bass.mid` - apps/kokaine-variation-midi/01_kokaine_tribe_bass.mid
- [x] `02_kokaine_hook_drop1.mid` - apps/kokaine-variation-midi/02_kokaine_hook_drop1.mid
- [x] `03_kokaine_psy_break_arp.mid` - apps/kokaine-variation-midi/03_kokaine_psy_break_arp.mid
- [x] `04_kokaine_909_drop.mid` - apps/kokaine-variation-midi/04_kokaine_909_drop.mid
- [x] `05_bridge_bass_anlauf.mid` - apps/kokaine-variation-midi/05_bridge_bass_anlauf.mid
- [x] `06_bridge_automata_to_kok_lead.mid` - apps/kokaine-variation-midi/06_bridge_automata_to_kok_lead.mid
- [x] `07_bridge_pad_atem.mid` - apps/kokaine-variation-midi/07_bridge_pad_atem.mid
- [x] `08_bridge_909_tribal_roll.mid` - apps/kokaine-variation-midi/08_bridge_909_tribal_roll.mid
- [ ] `24-bit WAV reference masters (Yuga I, Fragile Giants)` - local masters - path not in repo; add manually
- [ ] `SHIFT23 / SHIFT23 FX VST3 (optional)` - local build - include only if you have the right to distribute binaries

## b2b-audit-setup  -  990,00 €

**Status:** `SERVICE__DEFINE_SCOPE_AND_CHECK_TAX_STATUS`  
**Suggested slug:** `agent-finops-audit`  
**Title:** 1:1 Agent FinOps & Studio-AI Setup (audit + working configuration)

**Blockers:**
- Define exact scope, delivery time and number of sessions before listing.
- Selling a service may need a business registration / tax treatment in Austria; check before the first sale (not legal advice).

**Description (plain text preview):**

```text
Your agent stack, measured and fixed in one engagement.

- Run the open-source agent-cache-guard scorecard on your repository and prompt payloads

- Written findings: what breaks your prompt cache, which allowlist rules are too broad, which context files leak secrets

- Working fixes applied with you in a 1:1 session, plus a short hand-over document

Fixed scope and price. No savings are promised; the report shows measured cache-hit rates before and after.
```

**Tags:** claude code, prompt caching, finops, ai agents, consulting, setup

**Receipt text:** Thank you! I will contact you within 2 working days to schedule the session and agree the repository access.

**Assets:**
- [ ] `(none - service)` - No file to upload; use a plain product and deliver by e-mail

## Single-product listings already prepared in catalog.mjs (optional)

- **Antigravity für Einsteiger – Vom ersten Prompt zum arbeitenden KI-Agenten** - 12,00 € (net 9,68 €); asset: Fertiges PDF liegt bereits auf Google Drive bereit: Gumroad_Antigravity_fuer_Einsteiger.pdf (331,7 KB).
- **Antigravity für Yodas – Multi-Agenten, MCP-Server, Cache-Hygiene & Verifikation** - 19,00 € (net 15,78 €); asset: Fertiges PDF liegt bereits auf Google Drive bereit: Gumroad_Antigravity_fuer_Yodas.pdf (352,1 KB).

## After the sale ends tonight

- In Gumroad → Checkout → Upsells: Beim Kauf jedes 9–19 € Einzelbuchs automatisch das „Kitchen-Komplett-Paket“ (oder „Studio, MIDI & AI Vault“) mit 15 € Sofort-Rabatt im Warenkorb anbieten.
- Für alle kostenlosen 0-€-Leseproben-Downloader einen automatischen E-Mail-Workflow (Tag 1: Leseprobe + 10-Min-Mix-Check; Tag 3: Brücken-Angebot auf das 42-€-Komplettpaket) aktivieren.
- Nach Ablauf von NOBIS23LAUNCH (heute 23:59) Preise nicht zurück auf 2,70 € lassen, sondern das 42-€-Paket & den 119-€-Vault als Hauptanker auf dem Home-Tab pinnen.

