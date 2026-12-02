# NOBIS23 Growth & Conversion Launchpad (`@ai-agents-factory/growth-launchpad`)

Zero-Dependency Konversions-, Streaming- & Kampagnen-Cockpit (`node >= 20`) für **Gumroad (`NOBIS23`)**, **Spotify (`Widerspruch23` & `MentalShift23`)** und **SoundCloud (`nobis23`, `mentalshift23`, `pcf23`)**.

## Schnellstart

```powershell
# 1) Alle Artefakte bauen (dist/index.html + Buffer-CSV + 3 geprüfte Release-Kits)
node apps/growth-launchpad/src/cli.mjs build

# 2) Interaktives Cockpit lokal starten (http://127.0.0.1:4324)
node apps/growth-launchpad/src/cli.mjs serve

# 3) Automatische Tests (Preise, Rabatt-URLs, Spotify-Zeichenlimits, X-SEO 100/100, Release-Kit-Validierung, PII-Freiheit)
node --test apps/growth-launchpad/test/growth-launchpad.test.mjs
```
