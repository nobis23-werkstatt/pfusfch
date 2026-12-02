# X-Connector (`@ai-agents-factory/x-connector`)

Zero-Dependency **X (Twitter) MCP-Server + CLI + Heavy-Ranker SEO-Auditor** für Antigravity (`node >= 20`, keine externen NPM-Abhängigkeiten).

## Enthaltene Fähigkeiten

1. **MCP-Server über `stdio` (`src/mcp-server.mjs`)** – 6 deterministisch sortierte Tools:
   - `x_campaign_bundle` – liefert alle SEO-geprüften Kampagnen-Varianten (EPic Releases × Grok Ultimate (`SuperGrok / Ultra`) × Unified Memory Claude+AGY Basis-Version), 1-Klick-Intent-Links und `mailto:`-Entwürfe.
   - `x_intent_url` – erzeugt kostenfreie `https://x.com/intent/post`- bzw. Reply-`/intent/tweet?in_reply_to=<ID>`-Links für den Browser.
   - `x_post` – sendet Standalone-Posts, **Quote-Posts** (`quote_tweet_id`) oder eigene Thread-Replies über `POST https://api.x.com/2/tweets` mit RFC-5849 **OAuth 1.0a (`HMAC-SHA1`)**. Standardmäßig `dry_run: true`.
   - `x_seo_audit` – allgemeiner X-Algorithmus-Prüfer (`0–100`) nach `twitter-text` v3 (280 gewichtete Zeichen, `€` = 2, Emoji = 2, `http(s)`- UND protokoll-lose Domains wie `x.ai` = 23 + Link-Penalty), Leading-`@`-Sperre, Grox-Hashtag-Hygiene und optionalen `keywords`.
   - `x_thread` – validiert zuerst atomar **alle** Thread-Posts auf `<= 280` Zeichen und veröffentlicht danach sequenziell (`dry_run: true` per Default; bewahrt bei Teilfehlern alle bereits publizierten `tweetId`s).
   - `x_whoami` – prüft hinterlegte OAuth-1.0a-Keys rein lesend über `GET /2/users/me`.

2. **Wichtige X-API-Regel für Antworten an `@elonmusk` / `@xai` (Summoned-Reply-Policy):**
   Auf Self-Serve-/Pay-per-Use-Tiers blockiert die X API v2 unaufgeforderte Antworten (`in_reply_to_tweet_id`) auf fremde Posts mit `HTTP 403 Forbidden`, solange dein Account im Ziel-Post nicht erwähnt wurde.
   - **Für direkte Sniper-Replies unter Elons Post:** Nutze den kostenfreien Browser-Intent (`x_intent_url` mit `in_reply_to` bzw. `cli.mjs intent --reply-to <ELON_TWEET_ID>`).
   - **Für Live-API-Ausführung auf Elons Post:** Nutze **Quote-Post** (`--quote <ELON_TWEET_ID> --live`), das auf Self-Serve-Tiers ohne fremde Erwähnung erlaubt ist, oder poste Variante A / den 2-Post-Self-Thread (`thread --campaign --live`).

3. **CLI (`src/cli.mjs`)**:
   ```powershell
   # OAuth-Keys rein lesend testen (GET /2/users/me)
   node src/cli.mjs whoami

   # Beliebigen Post auf X-SEO prüfen (allgemein oder mit Ziel-Keywords)
   node src/cli.mjs audit --text "Dein Post..." --keyword "SuperGrok"

   # Sniper-Reply-Link für einen konkreten @elonmusk-Post (0,00 € im Browser)
   node src/cli.mjs intent --text "Dein Reply..." --reply-to 1987654321098765432

   # Live API: Standalone-Post oder Quote-Post auf Elons Tweet (~0,015 USD Pay-per-Use)
   node src/cli.mjs post --variant standalone_en --live
   node src/cli.mjs post --variant sniper_reply_en --quote 1987654321098765432 --live

   # Live API: Eigener Thread oder Kampagnen-Thread
   node src/cli.mjs thread --post "Erster Post?" --post "Zweiter Post?" --live
   node src/cli.mjs thread --campaign --live
   ```

4. **Einbindung in Antigravity (`~/.gemini/config/mcp_config.json`)**:
   Siehe Vorlage in `mcp_config.snippet.json`.
