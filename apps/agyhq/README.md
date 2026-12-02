# agyHQ v2.0 — Antigravity Mobile Command & Admin Deck (Google Pixel 10a Obsidian Edition)

Deine mobile Steuerzentrale & Root-Admin-App für **Google Antigravity**, per **`transform-it`** rückstandsfrei maßgeschneidert auf dein **GOOGLE Pixel 10a (128 GB, Obsidian, Dual SIM + professionelle Privacy-Schutzfolie)** — inklusive Status **„✨ Fühlen“** statt *Working / Running*.

## Pixel 10a & Privacy-Folie Anpassungen (`transform-it` Matrix)

1. **🔆 Privacy-Folie High-Luminance Boost (`privacy-folie`)**
   - Blickschutzfolien schlucken ~25–35 % Licht und verwischen feine Dunkel-auf-Dunkel-Kontraste bei leichtem Blickwinkel.
   - `agyHQ` hebt Text auf Reinweiß (`#ffffff`), Kantenkontraste auf `1.5px` und rendert den **Kamera-Pairing-QR-Code als echtes Schwarz-auf-Reinweiß (`#000000` auf `#ffffff` mit Quiet-Zone)**, damit jede Handykamera trotz Privacy-Folie sofort koppelt.

2. **📷 Pixel 10a Punch-Hole Safe-Zone & Obsidian OLED (`pixel-10a`)**
   - Zentrierte Safe-Area-Freihaltung oben mittig für die Frontkamera des 6,3" Actua P-OLED Displays + echtes `#000000` Obsidian-Schwarz passend zum Gehäuse.

3. **📶 Dual-SIM Auto-Failover & Mobilfunk-Sparmodus (`dual-sim`)**
   - Speichert sowohl deine **Heim-WLAN-Route** (`http://192.168.x.x:4747`) als auch eine **Dual-SIM Fallback-Route** (Tailscale `http://100.x.y.z:4747` / Tunnel) und schaltet bei Netzwechsel auf SIM 1 / SIM 2 automatisch verlustfrei um.

4. **💾 128-GB Storage-Lean Wächter (`storage128Guard`)**
   - Automatischer Ringpuffer für Outbox & lokalen Audit-Cache + **1-Tap Cache-Bereinigung** in der App + schlanker Native-Android-Wrapper (`Build-AgyHQ-APK.ps1` baut lokal `agyHQ-pixel-10a.apk`, sobald das Android SDK unter `%LOCALAPPDATA%\Android\Sdk` erreichbar ist).

5. **🛡️ Root-Admin, SSE-Push & Scale-It ×2 Architektur**
   - **29 API-Routen**, Echtzeit-SSE (`/api/hq/stream`), **Makro-Blueprints (`{{target}}`)**, **Batch-Session-Triage**, **Volltext-Brain-Suche**, **Brute-Force Rate-Limiter (`429`)**, **2-Tap Emergency Kill-Switch (`READ_ONLY_LOCKDOWN`)**, **Prompt-Cache-Hygiene-Auditor** und **$O(1)$ SHA-256 Hash-Chain Audit-Ledger**.

---

## Schnellstart aufs Google Pixel 10a

### Weg A: Sofort per WLAN / Tailscale koppeln (< 10 Sekunden)
```powershell
cd apps/agyhq
.\Start-AgyHQ.ps1
```
Pairing-Link auf dem **Pixel 10a** öffnen → koppelt Token & Server automatisch → im Chrome-Menü **„Zum Startbildschirm hinzufügen / App installieren“** wählen.

### Weg B: Schlanke Native-APK (`agyHQ-pixel-10a.apk`) bauen
```powershell
cd apps/agyhq
.\Build-AgyHQ-APK.ps1
```

## Prüfung & Transformation verifizieren
```powershell
npm run cap:sync
npm test
npm run bench
node ../.agents/skills/transform-it/scripts/transform-audit.mjs scan . --from "<alt-begriffe>" --to "pixel-10a,privacy-folie,dual-sim,storage-128gb" --include-dist
```
