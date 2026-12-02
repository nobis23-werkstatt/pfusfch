---
name: ein-same-pro-beet
description: "Anti-Verzettelungs-Wächter („Ein Same pro Beet“), 3-Spuren-Limit, 48-Stunden-Ideenteich-Gate und rekursives 5D-Peak-in-Peak-Brainstorming mit Syzygos-Gegenpol. Schützt Fokus und Energie vor parallelen Großbaustellen und liefert immer genau einen nächsten <30-Min-Zielschritt. Nutzen bei „ein-same-pro-beet“, „Fokus-Check“, „neue Idee“, „5D-Ideen“, „Peak in Peak“ oder Verzettelungsgefahr."
argument-hint: "<status|park|promote|finish|5d> [board.json] [optionen]"
---

# Ein-Same-Pro-Beet (3-Spuren-Wächter & 5D-Gipfel-Filter)

Verhindert den klassischen Kreativ-Engpass (*40 geniale Ideen gleichzeitig → Fokusverlust → halbe Ergebnisse*), indem jede neue Idee durch die **3-Spuren-Regel**, die **48-Stunden-Schlaf-Schranke** und bei Bedarf den **5D-Gipfel-Filter mit Syzygos-Gegenpol** läuft.

Direktaufruf (funktioniert identisch in PowerShell und Bash vom Projektstamm aus):
```powershell
node .agents/skills/ein-same-pro-beet/scripts/beet-waechter.mjs status .agents/paul-beet-board.json
```

<!-- INVARIANT START -->
## Invarianten

1. **Harte 3-Spuren-Obergrenze:** Gleichzeitig aktiv sind höchstens:
   - **Spur 1 (Fundament – Pflicht):** Gesundheit/Schlaf/Essen, Wohn-Stabilität, Basis-Cashflow.
   - **Spur 2 (Haupt-Werk):** Genau **1** Fokus-Projekt bis zum echten Abschluss.
   - **Spur 3 (Spiel-/Code-Abenteuer):** Höchstens **1** Neugier-/Freude-Projekt parallel.
2. **48-Stunden-Parkplatz-Gate („Zwei Nächte schlafen“):** Neue Projekt-Geistesblitze werden niemals sofort gebaut, wenn Spur 2/3 belegt ist oder die Idee jünger als 48 Stunden ist – erst in 3 Zeilen im Ideenteich parken (`Was`, `Hebel`, `Wiedervorlage`).
3. **Ein einziger Zielschritt am Ende:** Jede Fokus- oder 5D-Runde endet mit **genau EINEM** nächsten Schritt (`< 30 min`), der das aktive Beet näher an „Fertig“ bringt – niemals mit fünf parallelen Baustellen.
<!-- INVARIANT END -->

## Ablauf

1. **Fokus-Status & aktives Beet prüfen:**
   ```powershell
   node .agents/skills/ein-same-pro-beet/scripts/beet-waechter.mjs status .agents/paul-beet-board.json
   ```
2. **Neuen Geistesblitz verlustfrei im Ideenteich parken (3 Zeilen statt Sofortbau):**
   ```powershell
   node .agents/skills/ein-same-pro-beet/scripts/beet-waechter.mjs park .agents/paul-beet-board.json --title "Ideen-Name" --lane 2 --lever "Warum hoher Hebel in 1 Satz"
   ```
3. **Idee erst nach Finish/Archivierung UND 48h-Reifezeit aktivieren:**
   ```powershell
   node .agents/skills/ein-same-pro-beet/scripts/beet-waechter.mjs finish .agents/paul-beet-board.json --lane 2 --note "Live gestellt / bewusst archiviert"
   node .agents/skills/ein-same-pro-beet/scripts/beet-waechter.mjs promote .agents/paul-beet-board.json --id idea-1
   ```
   `promote` bricht mit Exit `1` ab, falls die Zielspur noch belegt ist oder die 48 Stunden noch nicht um sind; fehlende Pflichtargumente liefern Exit `2`.
4. **5D-Ideen-Auffächerung (`Peak in Peak`, 3–12 Runden mit Syzygos):**
   ```powershell
   node .agents/skills/ein-same-pro-beet/scripts/beet-waechter.mjs 5d --topic "Thema" --rounds 3
   ```
   Pro Runde 5 Winkel à 1 Satz (**Zeit** · **Maßstab** · **Abstraktion** · **Gefühl** · **Holon-Kohärenz**) + **Syzygos-Gegenpol** (1 Satz stärkster Einwand → hält/bricht) + am Schluss **genau 1 nächster Schritt (`< 30 min`)**.
