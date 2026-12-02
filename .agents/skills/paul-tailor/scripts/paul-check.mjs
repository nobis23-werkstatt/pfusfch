#!/usr/bin/env node
// Deterministischer Kompass-, Antwort- & Abo-Prüfer für paul-tailor.
// Nutzung:
//   node paul-check.mjs brief [--day Mo|Di|Mi|Do|Fr|Sa|So] [--mode interactive|unleashed]
//   node paul-check.mjs audit-reply <datei|--stdin> [--pure] [--require-next]
//   node paul-check.mjs abo-audit <abos.json|abos.csv> [--budget 280]
// Exit 0 = ok, 1 = Befund, 2 = Aufruffehler. Node >= 18, keine Abhängigkeiten.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DAY_PROFILES = {
  Mo: { slot: "leicht", focus: "Küche/Alltag höher – nur 1 kleiner, fehlertoleranter Schritt (<30 min)." },
  Di: { slot: "tief", focus: "Hauptarbeitstag – tiefe Architektur, Ableton-Session oder Release-Finish." },
  Mi: { slot: "tief", focus: "Hauptarbeitstag – Fokus-Beet vorantreiben und konkret abschließen." },
  Do: { slot: "leicht", focus: "Oft dichter/stressiger Tag – kurzes Wartungsfenster, keine Großbaustelle öffnen." },
  Fr: { slot: "leicht", focus: "Wochen-Check (5 min Status/Fristen), Übergabe sichern, Ruhe vorm Wochenende." },
  Sa: { slot: "tief", focus: "Hauptarbeitstag – konzentrierter Bau- oder Studio-Block mit Pausen-Anker." },
  So: { slot: "venus", focus: "Tag der Venus – Genuss, Musik, Schönheit; Geistesblitze nur in 3 Zeilen parken." },
};

const FLOSKELN = [
  /\bgerne helfe ich dir\b/i,
  /\btolle frage\b/i,
  /\bselbstverständlich gerne\b/i,
  /\bich hoffe,? das hilft\b/i,
  /\blass mich wissen,? wenn du noch fragen hast\b/i,
  /\bgreat question\b/i,
  /\bhope this helps\b/i,
];

const SECRET_RE = [
  [/\bsk-ant-[a-z0-9_-]{10,}/i, "Anthropic-Key im Text"],
  [/\bxai-[a-z0-9_-]{15,}/i, "xAI-Key im Text"],
  [/\bgh[pousr]_[A-Za-z0-9_]{20,}/, "GitHub-Token im Text"],
  [/\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}\b/, "IBAN im Klartext"],
  [/[A-Za-z]:\\Users\\[A-Za-z0-9_.-]+/, "lokaler Windows-Benutzerpfad"],
];

export function getDayBrief(day = "Di", mode = "interactive") {
  const norm = Object.keys(DAY_PROFILES).find((k) => k.toLowerCase() === String(day).slice(0, 2).toLowerCase()) || "Di";
  const profile = DAY_PROFILES[norm];
  return {
    day: norm,
    slot: profile.slot,
    mode,
    focus: profile.focus,
    rules: [
      mode === "unleashed"
        ? "Unleashed aktiv: keine Rückfragen bei klärbaren Details, 5 Stufen + Syzygos + Kurzbericht."
        : "Interaktiv: bei offenen Aufgaben erst 1–2 scharfe Rückfragen stellen.",
      "Action-First: erste Zeile = Handlung/Urteil, max. 5 Punkte pro Gruppe, 1 nächster <2-min-Schritt am Ende.",
      profile.slot === "venus"
        ? "Sonntags-Schutz: neue Projektideen nur im Ideenteich parken (48h-Regel)."
        : "Hyperfokus-Schutz: nach langen Blöcken kurz an Wasser, Essen und Schlaf erinnern.",
    ],
  };
}

export function auditReplyText(text, { pure = false, requireNext = true } = {}) {
  const issues = [];
  const trimmed = String(text ?? "").trim();
  if (!trimmed) return ["Leerer Antworttext"];

  if (pure && /^effort:\s*(low|medium|high)\b/im.test(trimmed)) {
    issues.push("Meta-Zeile 'Effort: ...' verletzt Rein-Ausgabe ohne Einleitung");
  }

  for (const re of FLOSKELN) {
    if (re.test(trimmed)) issues.push(`Floskel gefunden: ${re}`);
  }
  for (const [re, label] of SECRET_RE) {
    if (re.test(trimmed)) issues.push(`Hygiene-Verstoß: ${label}`);
  }

  // Anonymitäts-Schutz: COMMIT//24 darf nie mit Pauls Namen in einem Dokument verknüpft werden
  if (/\bcommit\s*\/?\s*\/?\s*24\b/i.test(trimmed) && /\bpaul\b/i.test(trimmed)) {
    issues.push("Anonymitäts-Verstoß: anonymes Projekt COMMIT//24 darf nicht mit Pauls Namen verknüpft werden");
  }

  const lines = trimmed.split(/\r?\n/);
  const nonEmptyLines = lines.filter((l) => l.trim().length > 0);

  // Mehrteilige Antworten (>3 Zeilen, nicht Rein-Ausgabe) brauchen nummerierte Struktur oder Tabelle + Nächsten-Schritt-Anker
  if (!pure && nonEmptyLines.length > 3) {
    const hasNumberedOrTable = /^\s*\d+\.\s+/m.test(trimmed) || /^\|.+\|/m.test(trimmed);
    if (!hasNumberedOrTable) {
      issues.push("Mehrteilige Antwort ohne nummerierte Schritte oder Tabelle (ADHS-Strukturpflicht)");
    }
    if (requireNext && !/(nächster schritt|next step|offen:|entscheidung:)/i.test(trimmed)) {
      issues.push("Mehrteilige Antwort endet ohne klaren 'Nächster Schritt'-Anker (<2 min)");
    }
  }

  const paragraphs = trimmed.split(/\r?\n\s*\r?\n/);
  for (const p of paragraphs) {
    const isCodeOrTable = /^```|^\|/m.test(p.trim());
    const isList = /^\s*([-*]|\d+\.)\s+/m.test(p);
    const words = p.trim().split(/\s+/).filter(Boolean).length;
    if (!isCodeOrTable && !isList && words > 120) {
      issues.push(`Textwüste erkannt: Absatz mit ${words} Wörtern (>120) ohne Liste/Tabelle`);
    }
  }

  let run = 0;
  for (const line of lines) {
    const t = line.trim();
    if (t === "" || /^#/.test(t) || /^\*\*[^*]+\*\*:?$/.test(t)) {
      run = 0;
    } else if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      run += 1;
      if (run === 6) {
        issues.push("Ungegliederte Liste mit >5 Punkten in einer Gruppe (ADHS-Limit: max. 5 pro Gruppe)");
      }
    }
  }

  return issues;
}

export function auditSubscriptions(items, monthlyBudgetEur = 280) {
  const ignored = [];
  const active = [];
  for (const raw of items) {
    const name = String(raw.name ?? "").trim();
    if (!name) continue;
    if (/uveriontra/i.test(name)) {
      ignored.push(name);
      continue;
    }
    const amount = Number(raw.amountEur ?? raw.amount ?? 0);
    const cycle = String(raw.cycle ?? "monthly").toLowerCase();
    const monthlyEur = cycle === "yearly" ? +(amount / 12).toFixed(2) : +amount.toFixed(2);
    const mustHave = Boolean(raw.mustHave) || /^(spusu|starlink|claude)/i.test(name);
    active.push({ name, monthlyEur, mustHave });
  }

  const totalMonthlyEur = +active.reduce((s, x) => s + x.monthlyEur, 0).toFixed(2);
  const mustHaveEur = +active.filter((x) => x.mustHave).reduce((s, x) => s + x.monthlyEur, 0).toFixed(2);
  const optionalEur = +(totalMonthlyEur - mustHaveEur).toFixed(2);
  const remainingEur = +(monthlyBudgetEur - totalMonthlyEur).toFixed(2);

  return {
    monthlyBudgetEur,
    totalMonthlyEur,
    mustHaveEur,
    optionalEur,
    remainingEur,
    ignored,
    reviewCandidates: active.filter((x) => !x.mustHave).sort((a, b) => b.monthlyEur - a.monthlyEur),
  };
}

function parseAbosInput(filePath) {
  const raw = fs.readFileSync(filePath, "utf8").trim();
  if (filePath.endsWith(".json") || raw.startsWith("[")) return JSON.parse(raw);
  const lines = raw.split(/\r?\n/).filter(Boolean);
  const sep = lines[0].includes(";") ? ";" : ",";
  const headers = lines[0].split(sep).map((h) => h.trim().toLowerCase());
  const iName = headers.findIndex((h) => /name|abo|beschreibung|merchant/.test(h));
  const iAmt = headers.findIndex((h) => /amount|betrag|eur|preis/.test(h));
  const iCyc = headers.findIndex((h) => /cycle|intervall|turnus/.test(h));
  return lines.slice(1).map((line) => {
    const cols = line.split(sep).map((c) => c.trim());
    return {
      name: cols[iName >= 0 ? iName : 0],
      amountEur: Number(String(cols[iAmt >= 0 ? iAmt : 1] ?? "0").replace(",", ".")),
      cycle: iCyc >= 0 ? cols[iCyc] : "monthly",
    };
  });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const [cmd, ...args] = process.argv.slice(2);
  const opt = (flag, def) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && args[idx + 1] ? args[idx + 1] : def;
  };

  if (cmd === "brief") {
    const res = getDayBrief(opt("--day", "Di"), opt("--mode", "interactive"));
    console.log(JSON.stringify(res, null, 2));
    process.exit(0);
  }
  if (cmd === "audit-reply") {
    const pure = args.includes("--pure");
    const target = args.find((a) => !a.startsWith("--"));
    const txt = args.includes("--stdin")
      ? fs.readFileSync(0, "utf8")
      : target && fs.existsSync(target)
        ? fs.readFileSync(target, "utf8")
        : null;
    if (txt === null) {
      console.error("Nutzung: paul-check.mjs audit-reply <datei|--stdin> [--pure]");
      process.exit(2);
    }
    const issues = auditReplyText(txt, { pure });
    if (issues.length) {
      for (const i of issues) console.error("BEFUND: " + i);
      process.exit(1);
    }
    console.log("audit-reply ok: 0 Verstöße");
    process.exit(0);
  }
  if (cmd === "abo-audit") {
    const target = args.find((a) => !a.startsWith("--"));
    if (!target || !fs.existsSync(target)) {
      console.error("Nutzung: paul-check.mjs abo-audit <abos.json|abos.csv> [--budget 280]");
      process.exit(2);
    }
    const budget = Number(opt("--budget", "280"));
    const res = auditSubscriptions(parseAbosInput(target), budget);
    console.log(JSON.stringify(res, null, 2));
    process.exit(0);
  }
  console.error("Nutzung: paul-check.mjs <brief|audit-reply|abo-audit> [...]");
  process.exit(2);
}
