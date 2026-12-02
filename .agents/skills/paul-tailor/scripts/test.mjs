import test from "node:test";
import assert from "node:assert/strict";
import { getDayBrief, auditReplyText, auditSubscriptions } from "./paul-check.mjs";

test("getDayBrief erkennt Venus-Sonntag und Bautage korrekt", () => {
  const sun = getDayBrief("So", "interactive");
  assert.equal(sun.slot, "venus");
  assert.match(sun.focus, /Venus/);

  const tue = getDayBrief("Di", "unleashed");
  assert.equal(tue.slot, "tief");
  assert.match(tue.rules[0], /Unleashed/);
});

test("auditReplyText prüft Nummerierung, Gruppen-Überschriften, Nächster-Schritt, IBAN und COMMIT24-Anonymität", () => {
  const clean = [
    "Urteil: Setup ist bereit.",
    "**Gruppe A:**",
    "1. Befehl ausführen: `npm test`",
    "2. Ergebnis prüfen",
    "3. Status sichern",
    "**Gruppe B:**",
    "1. Board ansehen",
    "2. Fertigmelden",
    "",
    "Nächster Schritt (1 min): Log ansehen.",
  ].join("\n");
  assert.deepEqual(auditReplyText(clean), []);

  const unnumberedMulti = "Zeile eins.\nZeile zwei.\nZeile drei.\nZeile vier ohne Nummerierung.";
  const multiIssues = auditReplyText(unnumberedMulti);
  assert.ok(multiIssues.some((x) => x.includes("nummerierte Schritte")));
  assert.ok(multiIssues.some((x) => x.includes("Nächster Schritt")));

  const badEffort = "Effort: low\n1. Punkt eins.";
  assert.equal(auditReplyText(badEffort, { pure: true }).length, 1);

  const badBullets = "1. a\n2. b\n3. c\n4. d\n5. e\n6. f\nNächster Schritt: go";
  assert.ok(auditReplyText(badBullets).some((x) => x.includes(">5 Punkten")));

  const anonLeak = "1. Projekt COMMIT//24 gehört Paul.\nNächster Schritt: prüfen.";
  assert.ok(auditReplyText(anonLeak).some((x) => x.includes("Anonymitäts-Verstoß")));

  const ibanLeak = "1. Zahlung an AT61 1904 3002 3457 3201.\nNächster Schritt: prüfen.";
  assert.ok(auditReplyText(ibanLeak).some((x) => x.includes("IBAN")));
});

test("auditSubscriptions filtert Uveriontra Inc. und trennt Must-haves", () => {
  const res = auditSubscriptions(
    [
      { name: "spusu", amountEur: 7.9 },
      { name: "Starlink Mini", amountEur: 40 },
      { name: "Uveriontra Inc.", amountEur: 99.9 },
      { name: "Extra Tool", amountEur: 22 },
    ],
    280
  );
  assert.deepEqual(res.ignored, ["Uveriontra Inc."]);
  assert.equal(res.mustHaveEur, 47.9);
  assert.equal(res.optionalEur, 22);
  assert.equal(res.remainingEur, 210.1);
});
