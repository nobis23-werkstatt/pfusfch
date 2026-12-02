# SoundCloud Album-Generator & Spotify Release-Kit Studio (`@ai-agents-factory/soundcloud-album-generator`)

Zero-Dependency Producer-Tool (`node >= 20`) für deinen eigenen SoundCloud-Katalog + lokale Master-WAVs.

## Was das Tool macht

1. **SoundCloud Login & Katalog-Scan (`src/soundcloud-client.mjs`)**
   - **OAuth 2.1 mit PKCE (`S256`)** über `http://127.0.0.1:4323/oauth/callback`
   - **Direktes OAuth-Token** (lokal gespeichert in `.sc-session.local.json`, gitignored)
   - **Key-loser Profil-/Export-Scanner** (`__sc_hydration` HTML oder JSON-Export)
2. **„Selbstgemacht“-Detektor (`src/original-detector.mjs`)**
   - Filtert automatisch **Reposts**, **DJ-Sets / Podcasts** (`> 12 Min.`), **Bootlegs / Mashups / Flips / Fremd-Remixe** und kurze **WIP-Sketches** heraus.
   - Behält eigene Mix-Stufen (`Original Mix`, `VIP Mix`, `Extended Mix`, `Club Mix`, `Remaster`) sauber drin und bereinigt Titel von Spotify-verbotenen Zusätzen wie `[FREE DL]` oder `[155 BPM]`.
3. **Lokaler WAV/FLAC- & 3000×3000px Cover-Abgleich (`src/local-matcher.mjs`)**
   - Liest binäre **RIFF/WAVE**- und **FLAC**-Header (Sample-Rate, Bit-Tiefe, Kanäle, exakte Dauer) in Millisekunden ohne externe Pakete.
   - Prüft **PNG/JPEG-Cover** auf **quadratisch 1:1, ≥ 3000 × 3000 px, RGB** (warnt bei CMYK oder zu kleiner Auflösung).
   - Ordnet deine lokalen Master-Dateien per Token- & Laufzeit-Ähnlichkeit den SoundCloud-Tracks zu.
4. **Album-/EP-Bündelung, SoundCloud-SEO & 1-Klick Distributor-Paket (`src/album-seo-engine.mjs`)**
   - Gruppiert zusammengehörige Tracks nach Genre-Familie, sortiert harmonisch nach **BPM & Camelot-Wheel** (`4A` → `5A` → `6A`) und klassifiziert nach offizieller Spotify-Regel (`Single` / `EP` / `Album`).
   - Erzeugt ein zu `release-kit-builder` **100 % kompatibles Paket** (keine erfundenen ISRCs/UPCs/Credits – fehlende Werte bleiben `null` und landen unter `## Offen` in `checkliste.md`) plus fertige Copy-Paste-Bögen für:
     - `distributor/spotify-editorial-pitch.md` (*Spotify for Artists* Pitch ≤ 500 Zeichen)
     - `distributor/soundcloud-for-artists-sheet.md` (*SoundCloud for Artists* Distribution)
     - `distributor/distrokid-upload-sheet.md` (*DistroKid* Upload-Bogen)
     - `distributor/tracks-manifest.csv` (inkl. SHA-256 Prüfsummen der Master-WAVs)

## Schnellstart

```powershell
# 1) Interaktives Web-Studio im Browser starten (Port 4323)
node apps/soundcloud-album-generator/src/cli.mjs serve

# 2) Sofortiger End-to-End Demo-Lauf (mit echten 24-Bit WAV-Headern + 3000px Cover)
node apps/soundcloud-album-generator/src/cli.mjs demo

# 3) Eigenen Account + Master-Ordner per CLI bündeln
node apps/soundcloud-album-generator/src/cli.mjs build --profile-url https://soundcloud.com/dein-account --masters "C:\Pfad\zu\Masters" --release-date 2026-12-18
```
