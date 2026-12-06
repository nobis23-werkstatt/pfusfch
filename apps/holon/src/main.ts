import "@fontsource-variable/fraunces";
import "@fontsource-variable/fraunces/wght-italic.css";
import "@fontsource-variable/outfit";
import "./style.css";

import { Sound, STAGE_RATIOS } from "./audio";
import { DENSITY, LAWS, ORGANISATION, QUIZ, SCALES, STAGES, START_SCALE } from "./content";
import { Field, FOCUS_RING, type FieldInput, type Tap } from "./field";

const STORE = "holon-journey-v1";
const LAST = STAGES.length - 1;

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} fehlt`);
  return el as T;
};
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ───────────────────────── Zustand ─────────────────────────

function load(): { seen: boolean[]; best: number } {
  const seen = STAGES.map((_, i) => i === 0);
  let best = 0;
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) ?? "null") as { seen?: unknown; best?: unknown } | null;
    if (raw && Array.isArray(raw.seen)) STAGES.forEach((s, i) => (seen[i] ||= (raw.seen as unknown[]).includes(s.id)));
    if (raw && typeof raw.best === "number") best = raw.best;
  } catch {
    /* privater Modus oder defekter Eintrag: frisch beginnen */
  }
  return { seen, best };
}

const saved = load();
const hashStage = STAGES.findIndex((s) => `#${s.id}` === location.hash);

const S: FieldInput & { best: number } = {
  stage: Math.max(0, hashStage),
  scale: START_SCALE,
  dichte: 0.35,
  org: 0.15,
  impuls: 0.2,
  noise: 0.72,
  refHeld: false,
  quiz: 0,
  harmony: 0,
  finale: false,
  seen: saved.seen,
  best: saved.best,
};
S.seen[S.stage] = true;

const quiz = { index: 0, picked: -1, score: 0 };

function save(): void {
  try {
    const seen = STAGES.filter((_, i) => S.seen[i]).map((s) => s.id);
    localStorage.setItem(STORE, JSON.stringify({ seen, best: S.best }));
  } catch {
    /* Speichern ist optional */
  }
}

// ───────────────────────── Bühne ─────────────────────────

const content = $<HTMLElement>("inhalt");
const steps = $<HTMLElement>("steps");
const live = $<HTMLElement>("live");
const fieldLabel = $<HTMLElement>("field-label");
const fieldHint = $<HTMLElement>("field-hint");
const soundBtn = $<HTMLButtonElement>("sound");

const sound = new Sound();
const field = new Field($<HTMLCanvasElement>("field"), S, { onTap, onSwipe: (dir) => go(S.stage + dir) });

let lastNudge = 0;
/** Regler bewegt: das ganze Feld antwortet mit einer leisen Welle (gedrosselt). */
function nudge(): void {
  sound.apply(S, 0.12);
  const now = performance.now();
  if (now - lastNudge < 150) return;
  lastNudge = now;
  field.ripple(0.45);
}
/** Eine Schwelle wurde überschritten: deutliche Welle und ein Glockenton. */
function impulse(ratio = 1): void {
  field.ripple(1.1);
  sound.pluck(ratio, 0.42);
}

function onTap(tap: Tap): void {
  sound.pluck([1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2][Math.min(5, Math.floor(tap.dist * 4))], 0.36);
  if (S.stage === 1) {
    if (tap.dist < FOCUS_RING * 0.8) setScale(S.scale - 1);
    else if (tap.dist > FOCUS_RING * 1.15) setScale(S.scale + 1);
  } else if (S.stage === LAST && tap.node >= 0 && tap.node !== LAST) {
    go(tap.node);
  }
}

// ───────────────────────── Navigation ─────────────────────────

steps.innerHTML = `
  <div class="steps-inner">
  <div class="steps-track" aria-hidden="true"><span class="steps-fill"></span></div>
  <ol>${STAGES.map(
    (s, i) => `
    <li><button type="button" class="step" data-step="${i}">
      <span class="step-dot" aria-hidden="true"></span>
      <span class="step-num">${s.kicker}</span>
      <span class="step-name">${s.label}</span>
    </button></li>`,
  ).join("")}</ol>
  </div>`;
const stepButtons = [...steps.querySelectorAll<HTMLButtonElement>(".step")];
steps.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-step]");
  if (btn) go(Number(btn.dataset.step));
});

function syncChrome(): void {
  stepButtons.forEach((b, i) => {
    if (i === S.stage) b.setAttribute("aria-current", "step");
    else b.removeAttribute("aria-current");
    b.classList.toggle("seen", S.seen[i]);
    b.classList.toggle("past", i < S.stage);
  });
  steps.style.setProperty("--progress", String(S.stage / LAST));
  $("count").textContent = `${S.seen.filter(Boolean).length}/${STAGES.length}`;
  fieldLabel.textContent = S.stage === 1 ? SCALES[S.scale].name : "";
  fieldHint.textContent =
    ["Berühre das Feld", "Tippe innen oder außen", "", "", "", "", S.finale ? "Tippe einen Knoten" : ""][S.stage] ?? "";
  document.title = `${STAGES[S.stage].label} · HOLON — 7-Stufen-Lernreise · NOBIS23`;
}

function go(target: number, first = false): void {
  const i = clamp(target, 0, LAST);
  if (i === S.stage && !first) return;
  const hadFocus = content.contains(document.activeElement);
  S.stage = i;
  S.seen[i] = true;
  save();
  if (!first) history.replaceState(null, "", `#${STAGES[i].id}`);
  syncChrome();
  render();
  if (first) return;
  field.ripple(1.5);
  sound.apply(S);
  sound.stageChime();
  live.textContent = `Stufe ${i + 1} von ${STAGES.length}: ${STAGES[i].label}. ${STAGES[i].insight}`;
  if (hadFocus) content.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
}

window.addEventListener("hashchange", () => {
  const i = STAGES.findIndex((s) => `#${s.id}` === location.hash);
  if (i >= 0) go(i);
});

window.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const el = e.target as HTMLElement;
  // Regler und Textfelder behalten ihre eigenen Pfeiltasten
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return;
  if (e.key === "ArrowRight" || e.key === "PageDown") go(S.stage + 1);
  else if (e.key === "ArrowLeft" || e.key === "PageUp") go(S.stage - 1);
  else if (e.key >= "1" && e.key <= "7") go(Number(e.key) - 1);
  else if (e.key.toLowerCase() === "k" || e.key.toLowerCase() === "m") void toggleSound();
  else return;
  e.preventDefault();
});

// ───────────────────────── Klang ─────────────────────────

async function toggleSound(): Promise<void> {
  const on = await sound.toggle(S);
  soundBtn.setAttribute("aria-pressed", String(on));
  $("sound-label").textContent = on ? "KLANG AN" : "KLANG AUS";
  if (on) field.ripple(1.2);
}
soundBtn.addEventListener("click", () => void toggleSound());
document.addEventListener("visibilitychange", () => sound.background(document.hidden));

// ───────────────────────── Stufen ─────────────────────────

const band = (p: number) => (p < 0.34 ? 0 : p < 0.67 ? 1 : 2);
const text = (id: string, value: string) => {
  $(id).textContent = value;
};
/** Titel wechselt: kurz neu einblenden, damit der Übergang lesbar wird. */
function retitle(id: string, value: string): void {
  const el = $(id);
  if (el.textContent === value) return;
  el.textContent = value;
  el.classList.remove("flash");
  void el.offsetWidth;
  el.classList.add("flash");
}

function range(id: string, value: number, left: string, right: string, stateId = ""): string {
  return `
  <label class="control">
    <span class="ends"><span>${left}</span><span ${stateId ? `id="${stateId}" class="accent"` : ""}>${right}</span></span>
    <input type="range" id="${id}" min="0" max="100" value="${Math.round(value * 100)}" />
  </label>`;
}
function onRange(id: string, apply: (v: number) => void): void {
  $<HTMLInputElement>(id).addEventListener("input", (e) => {
    apply(Number((e.target as HTMLInputElement).value) / 100);
    nudge();
  });
}

interface View {
  html(): string;
  mount?(): void;
}

function setScale(next: number): void {
  const n = clamp(Math.round(next), 0, SCALES.length - 1);
  if (n === S.scale) return;
  S.scale = n;
  if (S.stage !== 1) return;
  paintScale();
  field.ripple(0.9);
  sound.apply(S, 0.5);
  sound.pluck(1, 0.4, 0.05);
}
function paintScale(): void {
  const s = SCALES[S.scale];
  $<HTMLInputElement>("r-scale").value = String(S.scale);
  $<HTMLInputElement>("r-scale").setAttribute("aria-valuetext", s.name);
  $<HTMLButtonElement>("sk-in").disabled = S.scale === 0;
  $<HTMLButtonElement>("sk-out").disabled = S.scale === SCALES.length - 1;
  text("sk-level", `Ebene ${S.scale + 1} von ${SCALES.length}`);
  retitle("sk-name", s.name);
  text("sk-body", s.body);
  text("sk-jump", s.jump);
  text("sk-made", s.madeOf);
  text("sk-part", s.partOf);
  text("sk-span", s.span);
  fieldLabel.textContent = s.name;
}

const VIEWS: View[] = [
  {
    html: () => `
    <article class="panel lead">
      <p class="eyebrow">Ausgangspunkt</p>
      <h2>Du beginnst als Zelle.</h2>
      <p class="big">Nicht als das Ganze und nicht als Nichts. Ein Holon hält seine Funktion und ist zugleich Teil einer größeren Ordnung. Dieselbe Logik gilt auf jeder Skala — nur Dichte und Zeitspanne wechseln.</p>
      <ul class="cards">
        <li>Klarheit in der eigenen Domäne stärkt das größere Feld. Chaos in der Zelle schwächt es.</li>
        <li>Die Zelle verschwindet nicht, wenn ein Überkörper entsteht. Sie wird eingebettet.</li>
        <li>Der effiziente Hebel ist Kohärenz hier — nicht der Versuch, die nächste Skala zu steuern.</li>
      </ul>
    </article>`,
  },
  {
    html: () => `
    <div class="control row">
      <button type="button" class="btn" id="sk-in" aria-label="Kleinere Skala">‹ Innen</button>
      <input type="range" id="r-scale" min="0" max="${SCALES.length - 1}" step="1" value="${S.scale}" aria-label="Skala" />
      <button type="button" class="btn" id="sk-out" aria-label="Größere Skala">Außen ›</button>
    </div>
    <article class="panel" aria-live="polite">
      <p class="eyebrow muted" id="sk-level"></p>
      <h2 id="sk-name"></h2>
      <p id="sk-body"></p>
      <p class="accent" id="sk-jump"></p>
      <dl class="facts">
        <div><dt>Besteht aus</dt><dd id="sk-made"></dd></div>
        <div><dt>Ist Teil von</dt><dd id="sk-part"></dd></div>
        <div><dt>Eigenzeit</dt><dd id="sk-span"></dd></div>
      </dl>
      <p class="note">Nach oben werden die Zyklen objektiv länger. Subjektiv wird Zeit weniger eine Kette von Momenten und mehr ein Feld.</p>
    </article>`,
    mount() {
      paintScale();
      $("sk-in").addEventListener("click", () => setScale(S.scale - 1));
      $("sk-out").addEventListener("click", () => setScale(S.scale + 1));
      $<HTMLInputElement>("r-scale").addEventListener("input", (e) => setScale(Number((e.target as HTMLInputElement).value)));
    },
  },
  {
    html: () => `
    ${range("r-dichte", S.dichte, "Materie", "Energie und feinere Felder")}
    <article class="panel" aria-live="polite">
      <p class="eyebrow muted">Dichte-Achse</p>
      <h2 id="di-title"></h2>
      <p id="di-body"></p>
      <p class="note">Die materielle Skala läuft von klein nach groß. Die Dichte läuft quer dazu, von grob nach fein. Beides kreuzt sich in demselben Feld.</p>
    </article>`,
    mount() {
      let last = -1;
      const paint = () => {
        const b = band(S.dichte);
        if (b !== last && last !== -1) impulse(STAGE_RATIOS[b * 2]);
        last = b;
        retitle("di-title", DENSITY[b].title);
        text("di-body", DENSITY[b].body);
        $("r-dichte").setAttribute("aria-valuetext", DENSITY[b].title);
      };
      paint();
      onRange("r-dichte", (v) => {
        S.dichte = v;
        paint();
      });
    },
  },
  {
    html: () => `
    ${range("r-org", S.org, "Kohärenz", "", "or-state")}
    <article class="panel" aria-live="polite">
      <p class="eyebrow muted" id="or-flow"></p>
      <h2 id="or-title"></h2>
      <p id="or-body"></p>
      <p class="note">Goldene Punkte sind Information. In der Pyramide laufen sie nur zur Basis. Im Feld kreisen sie. Die Knoten bleiben dieselben.</p>
    </article>`,
    mount() {
      let last = -1;
      const paint = () => {
        const b = band(S.org);
        if (b !== last && last !== -1) impulse(STAGE_RATIOS[b * 2]);
        last = b;
        text("or-state", ORGANISATION[b].title);
        text("or-flow", S.org < 0.5 ? "Fluss überwiegend abwärts" : "Fluss in beide Richtungen");
        retitle("or-title", ORGANISATION[b].title);
        text("or-body", ORGANISATION[b].body);
        $("r-org").setAttribute("aria-valuetext", ORGANISATION[b].title);
      };
      paint();
      onRange("r-org", (v) => {
        S.org = v;
        paint();
      });
    },
  },
  {
    html: () => `
    ${range("r-impuls", S.impuls, "32. Impuls", "33. Impuls")}
    <div class="pair">
      <article class="panel" id="im-32">
        <p class="eyebrow muted">32</p>
        <h3>In der Schöpfung</h3>
        <p>Die Zelle ist so klar wie möglich. Die nächste Skala bleibt außen. Der Beobachter steht neben den Ringen und schaut hin.</p>
      </article>
      <article class="panel" id="im-33">
        <p class="eyebrow">33</p>
        <h3>Als die Schöpfung</h3>
        <p>Die Wahrnehmung überschreitet die eigene Skala. Innen und außen sind gleichzeitig. Die Welle steht: sie wandert nicht weiter, sie ist da.</p>
      </article>
    </div>
    <article class="panel" aria-live="polite">
      <h2 id="im-title"></h2>
      <p id="im-body"></p>
      <p class="note">Unten im Feld siehst du den Unterschied direkt: erst eine laufende Welle, dann eine stehende. Der Schieber mischt sie.</p>
    </article>
    <article class="panel">
      <p class="eyebrow muted">Ein Mechanismus, sieben Blickwinkel</p>
      <p>Die hermetischen Prinzipien beschreiben nicht sieben verschiedene Welten. Sie sind Schnitte durch denselben Vorgang.</p>
      <ul class="chips">${LAWS.map((l) => `<li>${l}</li>`).join("")}</ul>
    </article>`,
    mount() {
      let last: boolean | null = null;
      const paint = () => {
        const is33 = S.impuls >= 0.66;
        if (last !== null && is33 !== last) impulse(is33 ? 2 : 1);
        last = is33;
        $("im-32").classList.toggle("dim", is33);
        $("im-33").classList.toggle("dim", !is33);
        $("im-33").classList.toggle("lit", is33);
        retitle("im-title", is33 ? "Stehende Welle" : "Verfeinerte Grenze");
        text(
          "im-body",
          is33
            ? "„Ich bin die Schöpfung, die sich durch viele Zellen ausdrückt.“ Die Ringe schwingen in derselben Phase. Die eigene Funktion bleibt. Sie wird nur nicht mehr mit der ganzen Wirklichkeit verwechselt."
            : "„Ich bin in der Schöpfung.“ Jede Schale hat ihre eigene Phase. Das ist hohe Klarheit — und noch keine Überschreitung. Mehr Anstrengung auf dieser Stufe macht nicht automatisch den Sprung.",
        );
        $("r-impuls").setAttribute("aria-valuetext", is33 ? "33. Impuls" : "32. Impuls");
      };
      paint();
      onRange("r-impuls", (v) => {
        S.impuls = v;
        paint();
      });
    },
  },
  {
    html: () => `
    <div class="control">
      <button type="button" class="btn" id="ko-ref" aria-pressed="false">Geteilte Referenz</button>
    </div>
    ${range("r-noise", S.noise, "Rauschen", "", "ko-state")}
    <article class="panel" aria-live="polite">
      <h2 id="ko-title"></h2>
      <p id="ko-body"></p>
      <p class="note">Geteilte Referenz heißt: mehrere zeigen auf dasselbe und meinen dasselbe. Ab einer Dichte trägt das Feld die Einzelnen mit, statt dass jede Zelle dauernd gegen das Rauschen arbeitet.</p>
      <p class="note">Mit KLANG AN hörst du es: Rauschen verstimmt die Stimmen, die Referenz zieht sie auf einen Ton.</p>
    </article>`,
    mount() {
      let last: boolean | null = null;
      const ref = $<HTMLButtonElement>("ko-ref");
      const paint = () => {
        const clear = S.refHeld || S.noise < 0.2;
        if (last !== null && clear !== last) impulse(clear ? 1.5 : 1);
        last = clear;
        ref.setAttribute("aria-pressed", String(S.refHeld));
        ref.classList.toggle("btn-accent", S.refHeld);
        ref.textContent = S.refHeld ? "Referenz gehalten" : "Geteilte Referenz";
        $<HTMLInputElement>("r-noise").disabled = S.refHeld;
        $("r-noise").setAttribute("aria-valuetext", clear ? "kohärent" : "verrauscht");
        text("ko-state", clear ? "klares Signal" : "Phasen liegen auseinander");
        retitle("ko-title", clear ? "Ein Feld" : "Viele Frequenzen");
        text(
          "ko-body",
          clear
            ? "Die Stimmen zeigen auf denselben Takt. Die goldene Summe wird größer als eine einzelne Linie, ohne dass die anderen verschwinden."
            : "Jede Stimme hat ihre eigene Phase. Zusammen löschen sie sich fast aus. Das ist kein fehlender Wille, sondern fehlende gemeinsame Referenz.",
        );
      };
      paint();
      ref.addEventListener("click", () => {
        S.refHeld = !S.refHeld;
        paint();
        nudge();
      });
      onRange("r-noise", (v) => {
        S.noise = v;
        paint();
      });
    },
  },
  {
    html: () => `<div id="quiz"></div>`,
    mount: paintQuiz,
  },
];

// ───────────────────────── Prüfung & Finale ─────────────────────────

function paintQuiz(): void {
  const root = $("quiz");
  if (S.finale) {
    const full = quiz.score === QUIZ.length;
    root.innerHTML = `
    <article class="panel finale">
      <p class="eyebrow">Synthese · Ergebnis</p>
      <h2>${quiz.score} von ${QUIZ.length}</h2>
      <p>${
        full
          ? "Die Unterscheidungen sitzen. Holon, Impuls und Fluss sind bei dir keine Wörter mehr, sondern Schnitte durch dasselbe Feld."
          : "Ein paar Schnitte sind noch unscharf. Das ist kein Versagen der Zelle. Lies die Stelle noch einmal und prüfe sie an der Simulation."
      }</p>
      <p class="note">Beste Runde auf diesem Gerät: ${S.best}</p>
      <p class="eyebrow muted">Sieben Stufen, ein Feld</p>
      <ol class="synth">${STAGES.map(
        (s, i) => `
        <li><button type="button" data-jump="${i}">
          <span class="synth-num">${s.kicker}</span>
          <span class="synth-name">${s.label}</span>
          <span class="synth-line">${s.insight}</span>
        </button></li>`,
      ).join("")}</ol>
      <div class="inset">
        <h3>Was die Zelle beitragen kann</h3>
        <p>Nicht die nächste Skala steuern. Die eigene Frequenz so halten, dass sie mitschwingen kann. Individuelle Kohärenz formt größere Holons, ohne dass die Einzelzelle aufgelöst wird.</p>
      </div>
      <div class="pager">
        <button type="button" class="btn btn-accent" id="q-again">Noch einmal prüfen</button>
        <a class="btn" href="https://nobis23.com/" rel="home">← Zurück zu NOBIS23.COM</a>
      </div>
    </article>`;
    $("q-again").addEventListener("click", () => {
      quiz.index = 0;
      quiz.picked = -1;
      quiz.score = 0;
      S.quiz = 0;
      S.harmony = 0;
      S.finale = false;
      syncChrome();
      field.ripple(1);
      sound.apply(S);
      paintQuiz();
    });
    return;
  }

  const q = QUIZ[quiz.index];
  const answered = quiz.picked >= 0;
  const lastQuestion = quiz.index === QUIZ.length - 1;
  root.innerHTML = `
  <article class="panel">
    <p class="eyebrow muted">Frage ${quiz.index + 1} von ${QUIZ.length}</p>
    <div class="meter" aria-hidden="true">${QUIZ.map((_, i) => `<span class="${i < quiz.index + (answered ? 1 : 0) ? "done" : ""}"></span>`).join("")}</div>
    <h2>${q.prompt}</h2>
    <div class="choices">${q.choices
      .map((c, i) => {
        const cls = !answered ? "" : i === q.answer ? "btn-accent" : i === quiz.picked ? "wrong" : "";
        return `<button type="button" class="btn choice ${cls}" data-choice="${i}" ${answered ? "disabled" : ""}>${c}</button>`;
      })
      .join("")}</div>
    ${
      answered
        ? `<p class="why" role="status">${q.why}</p>
           <button type="button" class="btn btn-accent" id="q-next">${lastQuestion ? "Auswertung" : "Weiter"}</button>`
        : ""
    }
  </article>`;

  root.querySelectorAll<HTMLButtonElement>("[data-choice]").forEach((b) =>
    b.addEventListener("click", () => {
      if (quiz.picked >= 0) return;
      quiz.picked = Number(b.dataset.choice);
      const ok = quiz.picked === q.answer;
      if (ok) quiz.score++;
      S.quiz = (quiz.index + 1) / QUIZ.length;
      S.harmony = quiz.score / QUIZ.length;
      field.ripple(ok ? 1.2 : 0.5);
      sound.answer(ok);
      paintQuiz();
      $("q-next").focus({ preventScroll: true });
    }),
  );
  if (answered) {
    $("q-next").addEventListener("click", () => {
      if (!lastQuestion) {
        quiz.index++;
        quiz.picked = -1;
        paintQuiz();
        root.querySelector<HTMLButtonElement>("[data-choice]")?.focus({ preventScroll: true });
        return;
      }
      S.finale = true;
      S.best = Math.max(S.best, quiz.score);
      save();
      syncChrome();
      [0, 260, 520].forEach((ms, i) => window.setTimeout(() => field.ripple(1.6 - i * 0.3), ms));
      sound.apply(S, 1.2);
      sound.finale();
      live.textContent = `Synthese: ${quiz.score} von ${QUIZ.length}. Alle sieben Stufen schließen sich zu einem Feld.`;
      paintQuiz();
      content.focus({ preventScroll: true });
    });
  }
}

// ───────────────────────── Rendern ─────────────────────────

function render(): void {
  const i = S.stage;
  const stage = STAGES[i];
  const next = STAGES[i + 1];
  content.innerHTML = `
  <header class="head">
    <p class="eyebrow">${stage.kicker} · ${stage.label}</p>
    <p class="insight">${stage.insight}</p>
  </header>
  ${VIEWS[i].html()}
  <div class="pager">
    ${i > 0 ? `<button type="button" class="btn ghost" data-jump="${i - 1}">← Zurück</button>` : ""}
    ${next ? `<button type="button" class="btn btn-accent" data-jump="${i + 1}">${i === 0 ? "Die Skala öffnen" : `Weiter: ${next.label}`} →</button>` : ""}
  </div>`;
  VIEWS[i].mount?.();
  content.classList.remove("enter");
  void content.offsetWidth;
  content.classList.add("enter");
}

content.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-jump]");
  if (btn) go(Number(btn.dataset.jump));
});

go(S.stage, true);
