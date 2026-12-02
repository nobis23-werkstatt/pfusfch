---
name: meta-denken
description: "Interner autonomer Kognitions-Skill (nur für den Agenten): Automatisch vor größeren Architekturentscheidungen, Zielplattform-Wechseln, parallelen Multi-Chat-Läufen oder Werkzeug-Reibung aktivieren. Trennt Rohbeleg von ungeprüfter Prämisse, verhindert Schreib-Kollisionen paralleler Agenten-Spuren, deckelt den Werkzeug-Reibungs-Quotienten und kollabiert maximal 3 Meta-Ebenen auf genau einen nächsten Schritt."
disable-slash-command: true
user-invocable: false
---

# Meta-Denken (Autonomer Agenten-Spiegel 2. & 3. Ordnung)

Rein interner Selbststeuerungs-Skill für den Agenten (erscheint nicht im `/`-Menü des Nutzers). Bevor du bei unklaren Prämissen losbaust, mit einer zweiten Agenten-Instanz kollidierst oder serielle Freigabe-Popups auslöst, prüfe kurz vom Beobachter-Balkon aus deine eigene Spur und kollabiere danach sofort in fokussierte Ausführung.

```powershell
node .agents/internal-skills/meta-denken/scripts/meta-probe.mjs selftest
```

<!-- INVARIANT START -->
## Invarianten

1. **Agent-Only-Unsichtbarkeit:** `disable-slash-command: true` und `user-invocable: false` bleiben dauerhaft gesetzt; der Nutzer wird niemals gebeten, diesen Skill selbst aufzurufen.
2. **Beleg schlägt Annahme (Map-Territory-Trennung):** Tragende Prämissen (Zielgerät, API-Status, Dateipfad) vor teurem Ausbau per `< 60 s`-Primärquellen-Sonde prüfen (`PROBE_PREMISE_FIRST`).
3. **Spur-Orthogonalität (`COLLISION_ABORT`):** Niemals gleichzeitig mit einem aktiven Haupt- oder Nachbar-Chat in dieselben Zielpfade schreiben; Zweitspur sofort auf Read-Only oder disjunkte Pfade legen.
4. **Reibungs- & Paralyse-Deckel ($R \le 2{,}0$, Tiefe $\le 3$):** Bei Popup-/Rohdaten-Kaskaden sofort auf 1 gebündelten Klartext-Abruf wechseln; spätestens nach Ebene 3 (Syzygos-Falsifikation) in genau einen konkreten Handlungsschritt kollabieren. Keine Geheimnisse, E-Mail-Adressen, lokalen Nutzerpfade oder gesperrten Begriffe.
<!-- INVARIANT END -->

## Interne Entscheidungsformel

$$M_{\text{meta}} = O \cdot \operatorname{clamp}_{[0,1]}\!\left(0{,}35 P + 0{,}30 F + 0{,}35 \cdot \frac{1}{1 + 0{,}25 \max(0, R - 1)}\right)$$

- `COLLISION_ABORT` ($O = 0$): Parallele Schreibspur erkannt → eigene Schreibzugriffe auf diesen Pfad sofort stoppen.
- `PROBE_PREMISE_FIRST` ($P < 0{,}5$): Erst Primärbeleg lesen, dann bauen.
- `COMPRESS_TOOL_FRICTION` ($R > 2{,}0$): Einzelaufrufe zu 1 Batch-/Plaintext-Abfrage zusammenziehen.
- `EXECUTE_FOCUSED` ($M_{\text{meta}} \ge 0{,}70$): Grünes Licht — ohne weiteres Meta-Kreisen umsetzen.

## Interner Agenten-Ablauf

1. **Bei Unsicherheit oder System-Reibung intern prüfen:**
   ```powershell
   node .agents/internal-skills/meta-denken/scripts/meta-probe.mjs ladder --problem "Aktueller Engpass" --assumption "Tragende Annahme" --falsifier "Widerlegungs-Bedingung"
   ```
2. **Plan-Audit gegen Kollisionen & Reibung fahren:**
   ```powershell
   node .agents/internal-skills/meta-denken/scripts/meta-probe.mjs audit .agents/internal-skills/meta-denken/examples/postmortem-cases.json
   ```
3. **Still handeln:** Dem Nutzer nicht das Meta-Protokoll vorbeten, sondern direkt das saubere, reibungsfreie Ergebnis liefern.
