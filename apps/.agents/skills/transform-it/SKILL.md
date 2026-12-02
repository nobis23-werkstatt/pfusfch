---
name: transform-it
description: "Transformiert ein bestehendes Projekt, Modul oder App-Target rückstandsfrei auf ein neues Zielprofil (z. B. Hardware-Wechsel, Plattform-Pivot, Stack- oder Design-Umbau) ohne Kernfähigkeiten zu verlieren. Übersetzt reale Ziel-Restriktionen statt bloßem Worttausch, räumt Zombie-Altbegriffe in Code, Keys, CSS, Manifesten und Build-Skripten restlos ab und prüft ausführbare Ziel-Anker maschinell per transform-audit.mjs. Nutzen bei „transform-it“, „auf neues Ziel umbauen“, „Hardware-/Plattform-Pivot“, „Projekt umrüsten“."
argument-hint: "<ziel-verzeichnis> --from <alt1,alt2> --to <neu1,neu2>"
---

# Transform-It

Rüstet ein Projekt von Zielprofil **A** auf Zielprofil **B** um – **als echte Architektur- und Physik-Übersetzung statt blindem Suchen-und-Ersetzen, ohne tote Altbegriffe und ohne Verlust geprüfter Kernfunktionen.**

Direktaufruf aus dem `apps/`-Workspace:
```powershell
node .agents/skills/transform-it/scripts/transform-audit.mjs scan agyhq --from "<alt1,alt2>" --to "<codeAnker1,codeAnker2>" --include-dist
```

<!-- INVARIANT START -->
## Invarianten

1. **Physik- & Restriktions-Übersetzung vor Texttausch:** Jede Eigenschaft des neuen Ziels (z. B. Kamera-Ausschnitt statt Vollbild-UDC, Blickschutzfolie, Speicherlimit, Dual-SIM-Wechsel, API-Limits) wird vor dem ersten Edit in ausführbare Logik übersetzt.
2. **Null Zombie-Rückstände (`residual_hits = 0` ohne Test-Ausnahmen):** Altbegriffe aus `--from` dürfen im gesamten Projektbaum inklusive Tests und `dist/` nicht mehr vorkommen; `--to`-Anker müssen in ausführbarem Code (`.mjs/.ts/.css/.java`) nachgewiesen werden (`transform-audit.mjs scan --include-dist` = Exit `0`).
3. **Kern- & Zustands-Erhalt:** Bestehende Sicherheits-, Auth-, Cache-Hygiene- und Fachfunktionen bleiben zu 100 % erhalten; alte lokale Storage-Keys werden beim Laden automatisch auf das neue Schema migriert.
4. **Hygiene & Portabilität:** Keine Geheimnisse, Tokens, lokalen Benutzerpfade oder gesperrten Begriffe im Repository; Skripte laufen unter Node ≥ 18 ohne externe Pakete.
<!-- INVARIANT END -->

## Ablauf

1. **Alt-Spuren & Ziel-Anker röntgen:**
   ```powershell
   node .agents/skills/transform-it/scripts/transform-audit.mjs scan <projekt-pfad> --from "<alt1,alt2>" --to "<codeAnker1,codeAnker2>" --include-dist
   ```
2. **Restriktions-Matrix erzeugen (`Alt → Neu → Technische Konsequenz`):**
   ```powershell
   node .agents/skills/transform-it/scripts/transform-audit.mjs plan --from "<alt1,alt2>" --to "<codeAnker1,codeAnker2>"
   ```
3. **Tiefen-Transformation ausführen:**
   - **Storage & Migration:** Neue Schlüssel mit automatischer Übernahme vorhandener Nutzerdaten (`bridgeUrl`, `token`, `outboxQueue`) anlegen; Geheimnisse niemals über Share-URLs in Prompt-Felder leaken.
   - **UI, Netzwerk & Native Wrapper:** Safe-Areas, Kontrastprofile (z. B. Schwarz-auf-Weiß-QR für Blickschutzfolien), Sticky-Failover-Routing und WebView-Origin-Schutz umsetzen; Assets via Sync-Skript abgleichen.
4. **Harte Gegenprobe (Audit ohne `--exclude` + Tests):**
   ```powershell
   node .agents/skills/transform-it/scripts/transform-audit.mjs scan <projekt-pfad> --from "<alt1,alt2>" --to "<codeAnker1,codeAnker2>" --include-dist
   ```
   Abschluss erst bei `residual_hits=0`, `missing_anchors=0` (Exit `0`) und grüner Projekt-Testsuite.
