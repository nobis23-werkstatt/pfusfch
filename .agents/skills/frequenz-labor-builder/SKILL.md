---
name: frequenz-labor-builder
description: "Baut, prüft und rendert evidenzbasierte Klang- & Frequenz-Presets für das Frequenz-Labor 2.0: Binaural/Isochron/Monaural, Schumann (7,83 Hz), Goldener Schnitt (φ), 40-Hz-Gamma, Rauschbetten, Pflicht-Evidenzstufe A–D, 100-%-Transkript-Transparenz bei Affirmationen, Placebo-Blindtest und phasenstabiler 24-Bit/192-kHz-WAV-Export. Nutzen bei „frequenz-labor-builder“, „Frequenz-Labor“, „Binaural/Isochron Preset“ oder Hi-Res-Klangexport."
argument-hint: "<presets|validate|render> [optionen]"
---

# Frequenz-Labor-Builder (Psychoakustik, Evidenz-Ampel & 24-Bit-WAV)

Setzt Pauls **Frequenz-Labor 2.0** wissenschaftlich sauber um: kreative Klangforschung (Binaural, Isochron, `φ = 1,618…`, Schumann, Obertöne, Rauschbetten) bei strikter Trennung zwischen **gemessener Physik/Studienlage** und **Tradition/Ästhetik**.

```bash
FLB="node ${CLAUDE_SKILL_DIR}/scripts/frequenz-gen.mjs"
```

<!-- INVARIANT START -->
## Invarianten

1. **Pflicht-Evidenzstufe (`A–D`) auf jedem Preset:**
   - `A` = mehrere kontrollierte Studien (z. B. 40-Hz-Gamma-AM/Isochron-Stimulation zu Aufmerksamkeit/ASSR),
   - `B` = einzelne Studien / kleine Stichproben (z. B. 0,1-Hz-Atem-Taktung, Alpha/Theta-Entspannungsrampen),
   - `C` = psychoakustisch plausibel, klinisch schwach belegt (z. B. Binaural `< 30 Hz` über Kopfhörer, Rosa/Braunes Rauschen zur Maskierung),
   - `D` = mathematische Ästhetik / Tradition ohne Wirkungsbeleg (`φ`-Multiplikatoren, Solfeggio `528 Hz`, `432 Hz`, Cousto-Planetentöne). Keine Heil- oder Therapieversprechen.
2. **Psychoakustische & Gehör-Sicherheit:** Binaurale Schwebungen erfordern **Kopfhörer** und zerfallen oberhalb `~35 Hz` in zwei Einzeltöne → ab `≥ 35 Hz` zwingend `isochron` (mit klickfreier Raised-Cosine-Hüllkurve statt hartem Rechteck). Jedes Audio startet/endet mit sanfter Rampe (`≥ 2 s`), Spitzenpegel `≤ -3 dBFS`, plus Hinweis bei Epilepsie/Krampfneigung und kein Einsatz im Straßenverkehr.
3. **100 % Transkript-Transparenz & Placebo-Blindtest:** Gesprochene Affirmationen/Subliminals sind nur mit vollständig sichtbarem Klartext-Transkript erlaubt (keine versteckten Botschaften, kein hochpegeliger Ultraschall-Hochtöner-Missbrauch `> 16 kHz`). Jede Labor-UI führt eine `Kontrolle` (reiner Träger/Rauschen ohne Beat, ~25 % Quote im Blindtest) vor der Selbstbewertung mit.
<!-- INVARIANT END -->

## Ablauf

1. **Kuratierte Referenz-Presets mit Evidenzstufe `A–D` auflisten:**
   ```bash
   $FLB presets
   ```
2. **Eigenes Preset-JSON vor UI-Einbau oder Export validieren:**
   ```bash
   $FLB validate preset.json
   ```
   Prüft `evidenceGrade` (`A–D`), Träger-/Beat-Grenzen, Binaural-oberhalb-35-Hz-Falle, Fade-Zeiten und Pflicht-Transkript bei Sprach-Layern (Exit `0` = sauber).
3. **Echte 24-Bit Stereo Hi-Res-WAV rendern (`44,1` / `48` / `96` / `192 kHz`):**
   ```bash
   $FLB render --preset schumann_phi --seconds 10 --rate 96000 --noise pink --out ./schumann_phi_24bit.wav
   ```
   Erzeugt eine bitgenaue 24-Bit-PCM-WAV mit Stereo-Binaural-/Isochron-Synthese, Voss-McCartney-Rauschbett, Ein-/Ausblendrampe und geprüftem Peak-Headroom (`≤ -3 dBFS`).
