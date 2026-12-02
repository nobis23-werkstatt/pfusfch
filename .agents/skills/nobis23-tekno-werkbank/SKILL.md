---
name: nobis23-tekno-werkbank
description: "NOBIS23 / Widerspruch23 Hybrid- & Acid-Tekno-Produktionsformel für Ableton Live (Producer Pal & Werkbank): 3+1-Yuga-Regel, Moll-Verhärtungs-Kette, radikaler Minimalismus (≤5 Spuren gleichzeitig, Spur-Ablöse mit Atemraum), Bass Fassung A, organische EQ-Eight-/Pigments-Kurvenfahrten statt 2-Punkt-Geraden, 80-Hz-Sidechain-Filter, Suno-Prompt-Schutz und −9-LUFS-Master-Prüfung. Nutzen bei „nobis23-tekno-werkbank“, „Track bauen/variieren“, „Tekno Vorlage“, „Suno Tekno Prompt“ oder Ableton-Mastering."
argument-hint: "<plan|curve|check-prompt|check-lufs> [optionen]"
---

# NOBIS23-Tekno-Werkbank (Hybrid-Tekno-Formel & Live-Dramaturgie)

Bündelt Pauls persönliche Tekno-DNA (*NOBIS23 · Widerspruch23 · mentalshift23*) und das Live-Handwerk aus der `Tekno Vorlage`. **Du kannst nicht hören: behaupte nie, etwas „klinge geil“, sondern liefere präzise Takt-, Kurven- und Pegelwerte und markiere reine Ohr-Entscheidungen offen.**

```bash
NTW="node ${CLAUDE_SKILL_DIR}/scripts/tekno-blueprint.mjs"
```

<!-- INVARIANT START -->
## Invarianten

1. **Vorlagen- & Ohren-Schutz:** Ein Set namens `Tekno Vorlage` niemals direkt überschreiben (immer erst unter Tracknamen sichern). `18-MIDI` (Producer Pal) und `Reverse Kick` nie anfassen; alte `takeLanes`/Session-Clips ignorieren. Einzelspuren mit sauberem Headroom (`≈ -11 bis -13 dB`), Master vor Limiter `≈ -4 bis -6 dB`; Export-Ziel `-8 bis -10 LUFS` (Mitte `-9 LUFS`), True Peak `≤ -1,0 dBFS`, Dauer `3–10 min` inkl. 4 Takte Ausklang.
2. **Radikaler Minimalismus & Spur-Ablöse:** Höchstens **7 bespielte Spuren** im ganzen Set, **nie mehr als 5 gleichzeitig hörbar**. Spuren stapeln sich nicht endlos, sondern übergeben sich mit 8–16 Takten nacktem Spannungs-Raum an Phrasengrenzen (z. B. `Acid` endet Takt 112 → 16 Takte Atemraum → `Lead` übernimmt solo ab `129.1.1` → `Acid` kehrt Takt 173 zurück).
3. **Bass Fassung A & Anti-Muster:** Auf dem Bass **ein** Ton pro Schlag ab `x.25` (`~0,62` Viertel lang) oder Offbeat `x.5` – **niemals** Psytrance-Triple-Bass (3 Sechzehntel pro Schlag). In Suno-Prompts immer `techno` statt `tekno` schreiben (verhindert Afrobeats-Fehlrouting) und kein Chiptune/8-Bit beimischen.
<!-- INVARIANT END -->

## Die 4 Produktions-Gesetze

1. **Zartes Moll-Motiv gegen rohe Walze (Verhärtungs-Kette):** Ein einfaches Motiv in Moll oder Phrygisch-Dominant (z. B. `h-Moll` / `d-Moll`) wandert durch den Track: weiches Pad/Flöte oder nacktes *Comptine*-Piano im Breakdown → perkussiver Synth → harter Akkord-Stab auf `2` und `4` (Tanz-Anker: wegnehmen = Desorientierung, als Harmonie-Stab zurückgeben = Erlösung) → im Finale `+1 Oktave` plus tiefer `Roar`-Schlag (`60–400 Hz`) auf Zählzeit 4 jedes zweiten Takts.
2. **3+1-Yuga-Regel auf jeder Skala:** Dreimal Erwartung erfüllen, im vierten Viertel Überraschung/Bruch:
   - *16-Takt-Kick:* Takte 1–3 vier Schläge, Takt 4 mit `4.125 + 4.625`; Takt 8 **leer**; Takt 12 mit `4.125 + 4.625 + 4.75`; Takt 16 nur `1, 1.75, 2.5` + Stille. Vor dem Haupt-Plateau 4–12 Takte Kick-Pause.
3. **Organische Kurven-Dramaturgie statt 2-Punkt-Lineal („4 Q A“-Prinzip):** Kurze, hypnotische 2–4-Takt-MIDI-Clips tragen über 32–48 Takte durch lebendige Automation auf `Pigments Macro 1–4` und **`EQ Eight` Formant-/Resonanz-Güte (`4 Q A` im Mitten-Cluster `700–1300 Hz`, `Adapt. Q: On`)**:
   - *Phase 1:* Exponentieller Anlauf aus der Tiefe (~12–16 Takte),
   - *Phase 2:* Kurzer **Atem-Dip** (2–4 Takte Rückzug unmittelbar vor dem Peak erzeugt Sog),
   - *Phase 3:* Steiler Ausbruch + atmendes Stufen-Plateau mit Mikro-Bewegung statt toter Waagerechter.
4. **Saubere Sidechain-Kette:** Ableton `Compressor` im `External Sidechain` auf `Kick` / `NEU Kick` (`Post FX`), **`SC Filter` Highpass `80 Hz` (`Res ~0,71`)**, `Ratio 4:1`, `Auto Release On` (~7 dB Ducking ohne Sub-Flattern).

## Ablauf

1. **Arrangement-Bauplan (140–210 BPM, 3+1-Struktur, ≤5 aktive Spuren) berechnen:**
   ```bash
   $NTW plan --bpm 180 --bars 277 --key Bm
   ```
2. **Organische Mehrpunkt-Automationskurve (Anlauf → Dip → Peak → Plateau) erzeugen:**
   ```bash
   $NTW curve --start-bar 129 --bars 44 --min 0.08 --max 0.88
   ```
3. **Suno-Prompt bzw. gemessene WAV-Lautheit (`ffmpeg ebur128`) gegenprüfen:**
   ```bash
   $NTW check-prompt "hypnotic underground techno, 180 BPM, B minor, acid 303, choir pad"
   $NTW check-lufs --lufs -11.2 --tp -1.1 --duration-sec 369 --threshold -8
   ```
