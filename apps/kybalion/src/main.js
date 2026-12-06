(() => {
'use strict';

/* ---------- tokens, read once from the stylesheet so canvas and CSS share one palette ---------- */
const rs = getComputedStyle(document.documentElement);
const tok = (n) => rs.getPropertyValue(n).trim();
const C = {};
['paper', 'paper-2', 'paper-3', 'ink', 'ink-2', 'muted', 'rule', 'accent'].forEach((n) => {
  C[n.replace(/-(\w)/g, (_, c) => c)] = tok('--color-' + n); /* paper-2 -> paper2 */
});
const FONT = { display: tok('--font-display'), body: tok('--font-body') };
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
/* inertia in one line: move a share of the remaining distance, frame-rate independent enough for UI */
const approach = (cur, target, dt, rate) => cur + (target - cur) * Math.min(1, dt * rate);
const de = (n, d = 1) => n.toFixed(d).replace('.', ',');
const $ = (id) => document.getElementById(id);

const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
const coarse = matchMedia('(pointer: coarse)').matches;
const small = matchMedia('(max-width: 40rem)').matches;
let reduce = reduceMQ.matches;
let heldAll = reduce;

/* ---------- the seven laws ---------- */
const LAWS = [
  { id: 'geist', n: 'I', name: 'Geist' },
  { id: 'entsprechung', n: 'II', name: 'Entsprechung' },
  { id: 'schwingung', n: 'III', name: 'Schwingung' },
  { id: 'polaritaet', n: 'IV', name: 'Polarität' },
  { id: 'rhythmus', n: 'V', name: 'Rhythmus' },
  { id: 'wirkung', n: 'VI', name: 'Wirkung' },
  { id: 'geschlecht', n: 'VII', name: 'Geschlecht' }
];
const STATIONS = ['top', ...LAWS.map((l) => l.id), 'synthese'];
let current = -1; /* -1 hero, 0..6 a law, 7 the synthesis */

/* ================= SOUND: seven overtones of one fundamental =================
   Everything is synthesised: no samples, no files. One ground tone (55 Hz) carries
   the whole page; each law is one partial of its harmonic series (2nd to 8th), so
   any combination is consonant by construction and the finale is simply all seven. */
const Sound = (() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  const F0 = 55, LEVEL = 0.5, subs = [];
  const P = { pol: 0.5, amp: 0.5, gap: 0.55, z: 2, plate: 357.5, focus: 0, period: 3.4 };
  let ac = null, n = null, on = false, law = -1, lastPluck = 0, offTimer = 0;

  /* glide a parameter without clicks; hold the running value first so queued glides cannot fight */
  function to(param, v, tc = 0.5, delay = 0) {
    const t = ac.currentTime;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
    else { const cur = param.value; param.cancelScheduledValues(t); param.setValueAtTime(cur, t); }
    param.setTargetAtTime(v, t + delay, tc);
  }
  function voice(type, f, dest, g = 0) {
    const o = ac.createOscillator(), a = ac.createGain();
    o.type = type; o.frequency.value = f; a.gain.value = g;
    o.connect(a); a.connect(dest); o.start();
    return { o, g: a };
  }
  /* a room made of filtered noise that decays: the reverb needs no impulse-response file */
  function tail(sec) {
    const len = Math.floor(ac.sampleRate * sec), buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const k = i / len;
        lp += ((Math.random() * 2 - 1) - lp) * (0.5 - 0.42 * k); /* the tail darkens as it fades */
        d[i] = lp * Math.pow(1 - k, 2.6);
      }
    }
    return buf;
  }
  function build() {
    ac = new AC();
    const master = ac.createGain(); master.gain.value = 0;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4;
    const tone = ac.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 900; tone.Q.value = 0.4;
    const dry = ac.createGain(); dry.gain.value = 0.8;
    const wet = ac.createGain(); wet.gain.value = 0.42;
    const verb = ac.createConvolver(); verb.buffer = tail(3.4);
    tone.connect(dry); tone.connect(verb); verb.connect(wet);
    dry.connect(master); wet.connect(master); master.connect(comp); comp.connect(ac.destination);
    n = {
      master, tone,
      breath: voice('sine', 0.07, tone.frequency, 120),       /* slow LFO: the drone breathes */
      swing: voice('sine', 1 / 3.4, tone.frequency, 0),        /* the pendulum, audible in law V */
      sub: voice('sine', F0, tone, 0.2),
      base: voice('triangle', F0 * 2, tone, 0.06),
      plate: voice('sine', P.plate, tone, 0),                  /* the Chladni plate in law III */
      echo: voice('sine', F0 * 3, tone, 0),                    /* the same tone an octave deeper in, law II */
      part: []
    };
    for (let h = 2; h <= 8; h++) {
      /* each partial is a pair a hair apart: the slow beating keeps a static sine alive */
      n.part.push({ h, a: voice('sine', F0 * h, tone, 0), b: voice('sine', F0 * h + 0.2 + 0.06 * h, tone, 0) });
    }
  }
  function mix() {
    if (!ac || !on) return;
    const all = law === 7;
    n.part.forEach((p, i) => {
      const w = 1 / Math.sqrt(p.h / 2);
      const g = all ? 0.085 * w : (law === i ? 0.17 * w : 0.008);
      const delay = all ? i * 0.45 : 0; /* the finale climbs the series, one partial after the other */
      to(p.a.g.gain, g, all ? 1.2 : 0.6, delay);
      to(p.b.g.gain, g * 0.8, all ? 1.2 : 0.6, delay);
    });
    to(n.plate.o.frequency, P.plate, 0.08);
    to(n.plate.g.gain, law === 2 ? 0.07 * Math.min(1, 320 / P.plate) : 0, 0.4);
    to(n.echo.o.frequency, F0 * 3 * Math.pow(2, Math.round(P.z / 2)), 0.3);
    to(n.echo.g.gain, law === 1 ? 0.045 : 0, 0.5);
    let cut = 900;
    if (law === 0) cut = 900 + 800 * P.focus;
    else if (law === 3) cut = 380 * Math.pow(2, P.pol * 3); /* cold is dark, hot is bright */
    else if (all) cut = 1700;
    to(n.tone.frequency, cut, 0.4);
    to(n.swing.o.frequency, 1 / P.period, 0.3);
    to(n.swing.g.gain, law === 4 ? 140 + 420 * P.amp : 0, 0.4);
    /* law VII: two sources drift apart and their interference becomes audible as beating */
    to(n.part[6].b.o.frequency, F0 * 8 + (law === 6 ? P.gap * 2.6 : 0.68), 0.2);
  }
  /* a soft bell: 30 ms attack so there is never a click, long tail into the room */
  function pluck(freq, gain = 0.08, dur = 2.6) {
    if (!ac || !on) return;
    const t = ac.currentTime;
    if (t - lastPluck < 0.09) return;
    lastPluck = t;
    const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), g2 = ac.createGain();
    o.frequency.value = Math.min(freq, 1320); o2.frequency.value = Math.min(freq, 1320) * 2.005; g2.gain.value = 0.22;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.03); g.gain.setTargetAtTime(0, t + 0.05, dur / 5);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(n.tone);
    o.start(t); o2.start(t); o.stop(t + dur); o2.stop(t + dur);
  }
  function set(v) {
    if (!AC) return;
    on = v;
    clearTimeout(offTimer);
    if (on) {
      if (!ac) build();
      ac.resume();
      mix();
      to(n.master.gain, LEVEL, 0.6);
      if (law >= 0 && law < 7) pluck(F0 * (law + 2) * 2, 0.07);
    } else if (ac) {
      to(n.master.gain, 0, 0.12);
      offTimer = setTimeout(() => { if (!on) ac.suspend(); }, 900);
    }
    subs.forEach((f) => f(on));
  }
  document.addEventListener('visibilitychange', () => {
    if (!ac || !on) return;
    if (document.hidden) { to(n.master.gain, 0, 0.1); offTimer = setTimeout(() => ac.suspend(), 600); }
    else { clearTimeout(offTimer); ac.resume(); to(n.master.gain, LEVEL, 0.6); }
  });
  return {
    ok: !!AC,
    get on() { return on; },
    toggle: () => set(!on),
    onChange: (f) => subs.push(f),
    setLaw(i) { law = i; mix(); },
    param(k, v) { P[k] = v; mix(); },
    chime(i, str = 1) { pluck(F0 * (i + 2) * 2, 0.03 + 0.05 * str); },
    pluck
  };
})();

document.querySelectorAll('[data-sound]').forEach((btn) => {
  if (!Sound.ok) return;
  btn.hidden = false;
  btn.addEventListener('click', () => Sound.toggle());
  Sound.onChange((on) => {
    btn.setAttribute('aria-pressed', String(on));
    const st = btn.querySelector('[data-state]');
    if (st) st.textContent = on ? 'an' : 'aus';
    else btn.textContent = on ? btn.dataset.on : btn.dataset.off;
  });
});

/* ================= the bus: every touch of a law is felt by the whole system ================= */
const touched = new Set();
const pulseSubs = [], touchSubs = [];
const lastPulse = new Float64Array(7).fill(-1e9);
function touch(i) {
  if (touched.has(i)) return;
  touched.add(i);
  const el = document.querySelector(`[data-insight="${i}"]`);
  if (el) el.classList.add('is-on');
  touchSubs.forEach((f) => f(i));
}
function pulse(i, str = 1) {
  const now = performance.now();
  if (now - lastPulse[i] < 150) return; /* a dragged slider fires far more often than a wave should start */
  lastPulse[i] = now;
  pulseSubs.forEach((f) => f(i, str));
}
const act = (i, str = 0.6) => { touch(i); pulse(i, str); };
pulseSubs.push((i, str) => Sound.chime(i, str));

/* ---------- the scheduler: one rAF loop, canvases run only while visible and not paused ---------- */
const stages = [];
let raf = 0, last = 0;
const running = (s) => s.visible && !s.held && !heldAll && !reduce;

function frame(now) {
  raf = 0;
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  let any = false;
  for (const s of stages) {
    if (!running(s)) continue;
    any = true;
    s.t += dt;
    if (s.mod.step) s.mod.step(dt, s.t);
    s.draw();
  }
  if (any) raf = requestAnimationFrame(frame);
}
function kick() {
  if (!raf && stages.some(running)) { last = performance.now(); raf = requestAnimationFrame(frame); }
}

function stage(id, factory) {
  const canvas = $(id);
  if (!canvas) return null;
  const s = { canvas, ctx: canvas.getContext('2d'), w: 1, h: 1, dpr: 1, t: 0, visible: false, held: false };
  s.draw = () => {
    s.ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    s.ctx.clearRect(0, 0, s.w, s.h);
    if (s.w < 16 || s.h < 16) return; /* not laid out yet: nothing sensible to draw */
    s.mod.draw(s.ctx, s.w, s.h, s.t);
  };
  /* a still state (paused, off-screen or reduced motion) answers input by settling and redrawing once */
  s.poke = () => { if (!running(s)) { if (s.mod.settle) s.mod.settle(); s.draw(); } };
  s.resize = () => {
    const r = canvas.getBoundingClientRect();
    s.dpr = Math.min(2, window.devicePixelRatio || 1);
    s.w = Math.max(1, Math.round(r.width));
    s.h = Math.max(1, Math.round(r.height));
    canvas.width = Math.round(s.w * s.dpr);
    canvas.height = Math.round(s.h * s.dpr);
    if (s.mod.resize) s.mod.resize(s.w, s.h);
    if (reduce && s.mod.settle) s.mod.settle();
    s.draw();
  };
  s.mod = factory(s);
  new ResizeObserver(() => s.resize()).observe(canvas);
  new IntersectionObserver(([e]) => {
    s.visible = e.isIntersecting;
    if (s.visible) { s.draw(); kick(); }
  }, { rootMargin: '80px' }).observe(canvas);
  const fig = canvas.closest('figure');
  const btn = fig && fig.querySelector('[data-loop-toggle]');
  if (btn) btn.addEventListener('click', () => {
    s.held = !s.held;
    btn.textContent = s.held ? 'Abspielen' : 'Pause';
    btn.setAttribute('aria-pressed', String(s.held));
    kick();
  });
  stages.push(s);
  return s;
}

const holdBtn = document.querySelector('[data-hold-all]');
function holdLabel() {
  if (!holdBtn) return;
  holdBtn.setAttribute('aria-pressed', String(!heldAll));
  holdBtn.querySelector('[data-state]').textContent = heldAll ? 'aus' : 'an';
}
if (holdBtn) holdBtn.addEventListener('click', () => { heldAll = !heldAll; holdLabel(); kick(); });
holdLabel();
reduceMQ.addEventListener('change', () => { reduce = reduceMQ.matches; heldAll = reduce; holdLabel(); stages.forEach((s) => s.resize()); kick(); });

const local = (s, e) => { const r = s.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

/* ---------- moving between stations ---------- */
let pendingIdx = null, pendingTimer = 0;
function go(n) {
  n = clamp(n, 0, STATIONS.length - 1);
  const el = $(STATIONS[n]);
  if (!el) return;
  pendingIdx = n;
  clearTimeout(pendingTimer);
  pendingTimer = setTimeout(() => { pendingIdx = null; }, 900);
  el.scrollIntoView({ block: 'start' }); /* smoothness and the nav offset come from CSS */
  history.replaceState(null, '', n === 0 ? location.pathname + location.search : '#' + STATIONS[n]);
}

/* ---------- shared figures ---------- */
function drawPol(ctx, R, p, ang) {
  const ym = R * (2 * p - 1) * 0.86;
  const r1 = (ym + R) / 2, c1 = (ym - R) / 2;
  const r2 = (R - ym) / 2, c2 = (ym + R) / 2;
  ctx.save();
  ctx.rotate(ang);
  ctx.fillStyle = C.paper;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.arc(0, 0, R, -Math.PI / 2, Math.PI / 2, false);
  ctx.arc(0, c2, r2, Math.PI / 2, -Math.PI / 2, true);
  ctx.arc(0, c1, r1, Math.PI / 2, Math.PI * 1.5, false);
  ctx.closePath(); ctx.fill();
  const seed = Math.max(1.2, R * 0.022);
  ctx.fillStyle = C.paper;
  ctx.beginPath(); ctx.arc(0, c1, Math.max(seed, r1 * 0.24), 0, TAU); ctx.fill();
  ctx.fillStyle = C.ink;
  ctx.beginPath(); ctx.arc(0, c2, Math.max(seed, r2 * 0.24), 0, TAU); ctx.fill();
  ctx.strokeStyle = C.muted; ctx.lineWidth = R > 60 ? 1.5 : 1;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
  ctx.restore();
}

/* the controls, read wherever a figure needs the visitor's own state */
const zr = $('z-range'), mr = $('mode-range'), pr = $('pol-range'), ar = $('amp-range'), gr = $('gap-range');
const MODES = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [4, 5], [3, 6]];

/* each law in miniature, alive with the settings chosen above: the finale is made of these */
function glyph(ctx, i, r, t, al = 1) {
  const fade = (v) => { ctx.globalAlpha = v * al; };
  fade(1);
  ctx.lineWidth = 1.2; ctx.strokeStyle = C.ink; ctx.fillStyle = C.ink; ctx.lineCap = 'round';
  if (i === 0) {
    const b = r * (0.56 + 0.04 * Math.sin(t * 1.3)), a0 = t * 0.1;
    fade(0.5); ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = a0 + k * TAU / 6, a2 = a + TAU / 6;
      ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * b, Math.sin(a) * b); ctx.lineTo(Math.cos(a2) * b, Math.sin(a2) * b);
    }
    ctx.stroke(); fade(1);
    ctx.fillRect(-1.5, -1.5, 3, 3);
    for (let k = 0; k < 6; k++) { const a = a0 + k * TAU / 6; ctx.fillRect(Math.cos(a) * b - 1.5, Math.sin(a) * b - 1.5, 3, 3); }
  } else if (i === 1) {
    let x = 0, y = 0, rr = r * 0.5;
    const depth = 2 + Math.round(+zr.value / 2);
    for (let k = 0; k < depth; k++) {
      fade(0.85); ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke();
      const a = t * 0.5 * Math.pow(2.2, k) + k * 1.9;
      x += Math.cos(a) * rr; y += Math.sin(a) * rr; rr *= 0.42;
      fade(1); ctx.beginPath(); ctx.arc(x, y, 1.7, 0, TAU); ctx.fill();
    }
  } else if (i === 2) {
    const hw = 1 + Math.ceil(+mr.value / 2), amp = r * 0.36 * Math.cos(t * 2.2), half = r * 0.74;
    [1, -1].forEach((sgn, n) => {
      fade(n ? 0.35 : 1); ctx.beginPath();
      for (let k = 0; k <= 36; k++) {
        const u = k / 36, x = (u * 2 - 1) * half, y = Math.sin(u * Math.PI * hw) * amp * sgn;
        if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.stroke();
    });
    fade(1);
    for (let j = 0; j <= hw; j++) ctx.fillRect((j / hw * 2 - 1) * half - 1.4, -1.4, 2.8, 2.8);
  } else if (i === 3) {
    drawPol(ctx, r * 0.68, +pr.value / 100, t * 0.16);
  } else if (i === 4) {
    const swing = +ar.value * Math.PI / 180, th = swing * Math.cos(t * 1.85), L = r * 1.15, py = -r * 0.62;
    fade(0.35); ctx.beginPath(); ctx.arc(0, py, L, Math.PI / 2 - swing, Math.PI / 2 + swing); ctx.stroke();
    fade(1); ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(Math.sin(th) * L, py + Math.cos(th) * L); ctx.stroke();
    ctx.beginPath(); ctx.arc(Math.sin(th) * L, py + Math.cos(th) * L, 3.4, 0, TAU); ctx.fill();
  } else if (i === 5) {
    for (let k = 0; k < 3; k++) {
      const u = ((t * 0.3 + k / 3) % 1 + 1) % 1;
      fade((1 - u) * 0.9); ctx.beginPath(); ctx.arc(0, 0, 2 + u * r * 0.76, 0, TAU); ctx.stroke();
    }
    fade(1); ctx.beginPath(); ctx.arc(0, 0, 2, 0, TAU); ctx.fill();
  } else {
    const d = (+gr.value / 100) * r * 0.66, rr = r * 0.44;
    fade(0.9);
    ctx.beginPath(); ctx.arc(-d / 2, 0, rr, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(d / 2, 0, rr, 0, TAU); ctx.stroke();
    fade(1);
    ctx.beginPath(); ctx.arc(-d / 2, 0, 1.8, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(d / 2, 0, 1.8, 0, TAU); ctx.fill();
  }
  fade(1);
}

/* ================= THE STAR: hero and finale share one living heptagram =================
   Each point is a mass on a spring. The pointer pulls it, a wave kicks it, the spring
   brings it home. Nothing snaps: hover, focus and resonance are eased values. */
function starScene(s, finale) {
  const N = 7, HIT = coarse ? 46 : 36;
  const off = new Float32Array(N * 2), vel = new Float32Array(N * 2), glow = new Float32Array(N);
  const ptr = { x: 0, y: 0, on: false };
  let hover = -1, cx = 0, cy = 0, R = 1, rot = 0, waves = [], lastAuto = 0;

  function geom(w, h, t) {
    rot = reduce ? 0 : t * (finale ? 0.016 : 0.025);
    cx = w / 2; cy = h / 2;
    R = finale ? Math.max(84, Math.min(w / 2 - 62, h / 2 - 92)) : Math.max(40, Math.min(w / 2 - 104, h / 2 - 60));
  }
  const ang = (i) => -Math.PI / 2 + i * TAU / N + rot;
  const home = (i) => { const a = ang(i); return [cx + Math.cos(a) * R, cy + Math.sin(a) * R, a]; };
  const pos = (i) => { const q = home(i); q[0] += off[i * 2]; q[1] += off[i * 2 + 1]; return q; };
  const goal = (i) => (i === hover ? 1 : (i === current ? 0.75 : 0));
  function hit(x, y) {
    geom(s.w, s.h, s.t);
    let best = -1, bd = Math.max(HIT, finale ? R * 0.2 : 0);
    for (let i = 0; i < N; i++) { const q = pos(i), d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = i; } }
    return best;
  }
  function wave(x, y, str, src = -1) {
    if (reduce || !s.visible) return;
    if (waves.length > 8) waves.shift();
    waves.push({ x, y, str, src, t0: s.t, sp: R * 1.5, life: 1.7 });
  }
  pulseSubs.push((i, str) => { geom(s.w, s.h, s.t); const q = home(i); wave(q[0], q[1], str, i); glow[i] = Math.min(1.5, glow[i] + str); kick(); });

  function step(dt, t) {
    geom(s.w, s.h, t);
    for (let i = 0; i < N; i++) {
      const q = home(i), ix = i * 2, iy = ix + 1;
      let tx = 0, ty = 0;
      if (ptr.on) { /* gravity: a point leans towards the pointer, further the closer it is */
        const dx = ptr.x - q[0], dy = ptr.y - q[1], d = Math.hypot(dx, dy) || 1;
        const pull = (1 - smooth(d / (R * 1.3))) * Math.min(d, 30);
        tx = dx / d * pull; ty = dy / d * pull;
      }
      for (const wv of waves) { /* a passing wave front pushes the point outward and lights it */
        if (wv.src === i) continue;
        const front = (t - wv.t0) * wv.sp, dx = q[0] - wv.x, dy = q[1] - wv.y, d = Math.hypot(dx, dy) || 1;
        if (d <= front && d > front - dt * wv.sp) {
          vel[ix] += dx / d * 70 * wv.str; vel[iy] += dy / d * 70 * wv.str;
          glow[i] = Math.min(1.5, glow[i] + 0.7 * wv.str);
        }
      }
      vel[ix] += (70 * (tx - off[ix]) - 9 * vel[ix]) * dt; /* spring 70, damping 9: a soft overshoot */
      vel[iy] += (70 * (ty - off[iy]) - 9 * vel[iy]) * dt;
      off[ix] += vel[ix] * dt; off[iy] += vel[iy] * dt;
      glow[i] = approach(glow[i], goal(i), dt, 5);
    }
    waves = waves.filter((wv) => t - wv.t0 < wv.life);
    if (finale && t - lastAuto > 4.4) { lastAuto = t; wave(cx, cy, touched.size === N ? 0.9 : 0.5); }
  }

  s.canvas.addEventListener('pointermove', (e) => {
    [ptr.x, ptr.y] = local(s, e); ptr.on = true;
    const h = hit(ptr.x, ptr.y);
    if (h !== hover) { hover = h; s.canvas.style.cursor = h >= 0 ? 'pointer' : ''; }
    s.poke();
  });
  s.canvas.addEventListener('pointerdown', (e) => { [ptr.x, ptr.y] = local(s, e); ptr.on = true; });
  const leave = () => { ptr.on = false; hover = -1; s.canvas.style.cursor = ''; s.poke(); };
  s.canvas.addEventListener('pointerleave', leave);
  s.canvas.addEventListener('pointercancel', leave);
  s.canvas.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') leave(); });
  s.canvas.addEventListener('click', (e) => {
    const [x, y] = local(s, e), h = hit(x, y); /* hit-test here too: a tap never sent a pointermove */
    if (h >= 0) { pulse(h, 1); setTimeout(() => go(h + 1), reduce ? 0 : 420); }
    else { wave(x, y, 0.5); Sound.pluck(220 + 55 * Math.floor(clamp(x / s.w, 0, 0.99) * 5), 0.045); kick(); }
  });

  return {
    step,
    settle() { off.fill(0); vel.fill(0); for (let i = 0; i < N; i++) glow[i] = goal(i); waves = []; },
    draw(ctx, w, h, t) {
      geom(w, h, t);
      const P = []; for (let i = 0; i < N; i++) P.push(pos(i));
      const p = reduce ? 1 : clamp(t / (finale ? 3.5 : 6), 0, 1);
      const gR = finale ? clamp(R * 0.17, 17, 36) : 0;
      ctx.lineCap = 'round';
      ctx.strokeStyle = C.rule; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.5, 0, TAU); ctx.stroke();

      /* three families of lines: {7/1}, {7/2}, {7/3}, each drawn in turn */
      const fam = [[1, C.muted, 0.55], [2, C.ink2, 0.4], [3, C.ink, 0.75]];
      fam.forEach(([k, col, al], f) => {
        const fp = clamp(p * 3 - f, 0, 1) * 7;
        const breathe = finale && !reduce ? 0.72 + 0.28 * Math.sin(t * 0.7 - f * 2.1) : 1;
        ctx.strokeStyle = col; ctx.globalAlpha = al * breathe; ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let i = 0; i < 7; i++) {
          const f2 = clamp(fp - i, 0, 1);
          if (f2 <= 0) break;
          const a = P[i], b = P[(i + k) % 7];
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(a[0] + (b[0] - a[0]) * f2, a[1] + (b[1] - a[1]) * f2);
        }
        ctx.stroke();
      });
      ctx.globalAlpha = 1;

      /* light: additive strokes, so crossings of glowing lines become brighter on their own */
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = C.accent;
      if (p >= 1) {
        for (let i = 0; i < N; i++) { /* resonance: a lit point lights its four star partners */
          const g = Math.min(1, glow[i]);
          if (g < 0.02) continue;
          ctx.beginPath();
          for (const k of [2, 3, 4, 5]) { const b = P[(i + k) % 7]; ctx.moveTo(P[i][0], P[i][1]); ctx.lineTo(b[0], b[1]); }
          ctx.globalAlpha = 0.07 * g; ctx.lineWidth = 7; ctx.stroke();
          ctx.globalAlpha = 0.8 * g; ctx.lineWidth = 1.5; ctx.stroke();
        }
        if (ptr.on) { /* any line the pointer passes close to answers */
          ctx.lineWidth = 1.4;
          for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
            const a = P[i], b = P[j], vx = b[0] - a[0], vy = b[1] - a[1];
            const u = clamp(((ptr.x - a[0]) * vx + (ptr.y - a[1]) * vy) / (vx * vx + vy * vy), 0, 1);
            const d = Math.hypot(a[0] + vx * u - ptr.x, a[1] + vy * u - ptr.y);
            if (d > 64) continue;
            ctx.globalAlpha = Math.pow(1 - d / 64, 2) * 0.6;
            ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
          }
        }
      }
      for (const wv of waves) { /* coherence waves */
        const age = t - wv.t0, k = 1 - age / wv.life;
        if (k <= 0) continue;
        ctx.beginPath(); ctx.arc(wv.x, wv.y, age * wv.sp, 0, TAU);
        ctx.globalAlpha = 0.05 * k * wv.str; ctx.lineWidth = 9; ctx.stroke();
        ctx.globalAlpha = 0.55 * k * wv.str; ctx.lineWidth = 1.3; ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;

      /* the live points travel the star and leave a short trail */
      if (p >= 1) {
        const runs = finale ? [[3, 0.09, 0], [2, -0.06, 0.37]] : [[3, 0.09, 0]];
        const trail = 26;
        for (const [st, speed, ph] of runs) for (let k = trail; k >= 0; k--) {
          let u = (((t * speed + ph) - k * 0.0045 * Math.sign(speed)) % 1 + 1) % 1 * 7;
          if (reduce) u = 2.4 + ph * 7;
          const i = Math.floor(u) % 7, f = u - Math.floor(u);
          const a = P[(i * st) % 7], b = P[((i + 1) * st) % 7];
          const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f;
          ctx.globalAlpha = k === 0 ? 1 : (1 - k / trail) * 0.35;
          ctx.fillStyle = C.accent;
          ctx.beginPath(); ctx.arc(x, y, k === 0 ? 4.5 : 3 * (1 - k / trail) + 0.6, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      /* nodes and labels */
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      P.forEach((q, i) => {
        const g = Math.min(1, glow[i]);
        if (g > 0.02) { /* halo */
          ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = C.accent; ctx.globalAlpha = 0.13 * g;
          ctx.beginPath(); ctx.arc(q[0], q[1], (finale ? gR : 6) + 9 + 6 * g, 0, TAU); ctx.fill();
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        }
        if (finale) {
          const lit = touched.has(i) ? 1 : 0.5;
          const np = clamp(p * 9 - i - 1, 0, 1); /* the figures arrive one after another */
          ctx.globalAlpha = np;
          ctx.fillStyle = C.paper;
          ctx.beginPath(); ctx.arc(q[0], q[1], gR, 0, TAU); ctx.fill();
          ctx.strokeStyle = C.muted; ctx.lineWidth = 1; ctx.globalAlpha = np * 0.5;
          ctx.stroke();
          if (g > 0.02) { ctx.strokeStyle = C.accent; ctx.globalAlpha = np * g; ctx.lineWidth = 1.4; ctx.stroke(); }
          ctx.save();
          ctx.beginPath(); ctx.arc(q[0], q[1], gR - 1, 0, TAU); ctx.clip();
          ctx.translate(q[0], q[1]);
          glyph(ctx, i, gR, reduce ? 0.4 : t, np * lit);
          ctx.restore();
          ctx.globalAlpha = np * (0.55 + 0.45 * lit);
          ctx.fillStyle = g > 0.5 ? C.ink : C.muted;
          ctx.font = `500 ${small ? 11 : 13}px ${FONT.body}`;
          const lab = LAWS[i].n + ' · ' + LAWS[i].name;
          ctx.strokeStyle = C.paper; ctx.lineWidth = 5; ctx.lineJoin = 'round'; /* knock the star's lines out behind the label */
          ctx.strokeText(lab, q[0], q[1] + gR + 16);
          ctx.fillText(lab, q[0], q[1] + gR + 16);
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = C.ink;
          ctx.beginPath(); ctx.arc(q[0], q[1], 4.5 + 3.5 * g, 0, TAU); ctx.fill();
          if (g > 0.02) { ctx.fillStyle = C.accent; ctx.globalAlpha = g; ctx.beginPath(); ctx.arc(q[0], q[1], 4.5 + 3.5 * g, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
          const lo = 40 + 20 * Math.abs(Math.cos(q[2])); /* side labels sit further out, clear of their point */
          const lx = q[0] + Math.cos(q[2]) * lo, ly = q[1] + Math.sin(q[2]) * lo;
          ctx.fillStyle = C.ink;
          ctx.font = `500 22px ${FONT.display}`;
          ctx.fillText(LAWS[i].n, lx, ly - 8);
          ctx.fillStyle = g > 0.5 ? C.ink : C.muted;
          ctx.font = `500 13px ${FONT.body}`;
          ctx.fillText(LAWS[i].name, lx, ly + 13);
        }
      });

      if (finale) { /* the one ground under all seven */
        const b = reduce ? 0.5 : 0.5 + 0.5 * Math.sin(t * 0.9);
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = C.accent;
        ctx.globalAlpha = 0.06 + 0.05 * b; ctx.beginPath(); ctx.arc(cx, cy, R * (0.14 + 0.03 * b), 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(cx, cy, 3.5 + b, 0, TAU); ctx.fill();
      }
    }
  };
}
stage('c-hero', (s) => starScene(s, false));

/* ================= I: Geist, attention orders a field ================= */
stage('c-geist', (s) => {
  const SP = 30;
  let n = 0, X, Y, VX, VY, HX, HY, O, NB, cols = 0, rows = 0;
  let ax = 0, ay = 0, tx = 0, ty = 0, lastPtr = -1e9, rad = 170, radT = 170, W = 1, H = 1;
  const BASE = 170;
  function build(w, h) {
    W = w; H = h;
    const dx = SP, dy = SP * 0.866;
    cols = Math.ceil(w / dx) + 2; rows = Math.ceil(h / dy) + 2; n = cols * rows;
    X = new Float32Array(n); Y = new Float32Array(n); VX = new Float32Array(n); VY = new Float32Array(n);
    HX = new Float32Array(n); HY = new Float32Array(n); O = new Float32Array(n); NB = new Int32Array(n * 6).fill(-1);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      HX[i] = (c - 1) * dx + (r % 2 ? dx / 2 : 0); HY[i] = (r - 1) * dy;
      X[i] = Math.random() * w; Y[i] = Math.random() * h;
      const nbs = [[r, c - 1], [r, c + 1]];
      const o = r % 2 ? [0, 1] : [-1, 0];
      nbs.push([r - 1, c + o[0]], [r - 1, c + o[1]], [r + 1, c + o[0]], [r + 1, c + o[1]]);
      nbs.forEach(([rr, cc], k) => { if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) NB[i * 6 + k] = rr * cols + cc; });
    }
    ax = tx = w * 0.5; ay = ty = h * 0.5;
  }
  function step(dt, t) {
    if (performance.now() - lastPtr > 2800) { tx = W * (0.5 + 0.34 * Math.sin(t * 0.37)); ty = H * (0.5 + 0.3 * Math.sin(t * 0.53 + 1)); }
    ax = approach(ax, tx, dt, 5); ay = approach(ay, ty, dt, 5);
    rad = approach(rad, radT, dt, 4);
    const jit = 70 * dt;
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(HX[i] - ax, HY[i] - ay);
      const a = 1 - smooth((d - rad * 0.5) / (rad * 0.5));
      O[i] += (a - O[i]) * Math.min(1, dt * 3);
      const o = O[i];
      VX[i] = VX[i] * 0.86 + (Math.random() - 0.5) * jit * (1 - o) * 4;
      VY[i] = VY[i] * 0.86 + (Math.random() - 0.5) * jit * (1 - o) * 4;
      const sp = Math.min(1, dt * (0.9 + 9 * o * o));
      X[i] += (HX[i] - X[i]) * sp + VX[i] * dt * 6;
      Y[i] += (HY[i] - Y[i]) * sp + VY[i] * dt * 6;
    }
  }
  const aim = (e) => { [tx, ty] = local(s, e); lastPtr = performance.now(); if (!running(s)) { ax = tx; ay = ty; s.poke(); } };
  s.canvas.addEventListener('pointermove', (e) => { aim(e); touch(0); });
  s.canvas.addEventListener('pointerdown', (e) => { aim(e); radT = BASE * 1.8; act(0, 0.8); Sound.param('focus', 1); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => s.canvas.addEventListener(ev, () => { radT = BASE; Sound.param('focus', 0); }));
  return {
    resize: build,
    settle() { for (let k = 0; k < 90; k++) step(1 / 30, 3); },
    step,
    draw(ctx) {
      /* edges between ordered neighbours: the geometry that appears where you look */
      [[0.5, 0.2], [0.85, 0.38]].forEach(([th, al]) => {
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          if (O[i] < th) continue;
          for (let k = 0; k < 6; k++) {
            const j = NB[i * 6 + k];
            if (j > i && O[j] >= th) { ctx.moveTo(X[i], Y[i]); ctx.lineTo(X[j], Y[j]); }
          }
        }
        ctx.strokeStyle = C.ink; ctx.globalAlpha = al; ctx.lineWidth = 1; ctx.stroke();
      });
      ctx.fillStyle = C.ink;
      for (let i = 0; i < n; i++) {
        const o = O[i], r = 1.2 + 1.3 * o;
        ctx.globalAlpha = 0.4 + 0.6 * o;
        ctx.fillRect(X[i] - r, Y[i] - r, r * 2, r * 2);
      }
      ctx.globalAlpha = 0.3; ctx.strokeStyle = C.muted; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(ax, ay, rad, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = C.accent;
      ctx.beginPath(); ctx.arc(ax, ay, 4, 0, TAU); ctx.fill();
    }
  };
});

/* ================= II: Entsprechung, one orbit rule at every scale ================= */
const SC = 0.34, DEPTH = 8, RATIO = 3.3;
function orbits(t) {
  /* body k circles body k-1 at radius SC^(k-1), RATIO times faster than its parent */
  const P = [[0, 0]];
  for (let k = 1; k <= DEPTH; k++) {
    const a = 0.45 * Math.pow(RATIO, k - 1) * t + k * 1.9;
    const r = Math.pow(SC, k - 1);
    P.push([P[k - 1][0] + Math.cos(a) * r, P[k - 1][1] + Math.sin(a) * r]);
  }
  return P;
}
function drawOrbits(ctx, w, h, t, z) {
  const P = orbits(t);
  const fl = Math.min(DEPTH - 1, Math.floor(z)), fr = z - fl;
  const cx = P[fl][0] + (P[fl + 1][0] - P[fl][0]) * fr, cy = P[fl][1] + (P[fl + 1][1] - P[fl][1]) * fr;
  const sc = (Math.min(w, h) * 0.36) * Math.pow(SC, -z);
  ctx.save();
  ctx.translate(w / 2, h / 2); ctx.scale(sc, sc); ctx.translate(-cx, -cy);
  ctx.strokeStyle = C.ink2; ctx.lineWidth = 1.5 / sc;
  for (let k = 1; k <= DEPTH; k++) {
    const r = Math.pow(SC, k - 1);
    if (r * sc < 0.7) break;
    if (r * sc > Math.max(w, h) * 1.1) continue;
    ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(P[k - 1][0], P[k - 1][1], r, 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = C.ink;
  for (let k = 0; k <= DEPTH; k++) {
    if (k > 0 && Math.pow(SC, k - 1) * sc < 0.7) break;
    ctx.beginPath(); ctx.arc(P[k][0], P[k][1], 3.6 / sc, 0, TAU); ctx.fill();
  }
  ctx.restore();
  return P;
}
const zOut = $('z-out'), zCap = $('zoom-cap');
const zVal = () => parseFloat(zr.value);
let zE = zVal(); /* the eased zoom: the slider sets a destination, the view travels there */
const sTop = stage('c-top', () => ({
  draw(ctx, w, h, t) {
    /* the upper panel marks the body the lower panel is zoomed onto */
    const P = drawOrbits(ctx, w, h, t, 0), k = Math.round(zE), sc = Math.min(w, h) * 0.36;
    const x = w / 2 + P[k][0] * sc, y = h / 2 + P[k][1] * sc;
    ctx.fillStyle = C.accent;
    ctx.beginPath(); ctx.arc(x, y, 5.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = C.accent; ctx.globalAlpha = 0.5; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y, 11 + 3 * Math.sin(t * 2.4), 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1;
  }
}));
const sBottom = stage('c-bottom', () => ({
  step(dt) { zE = approach(zE, zVal(), dt, 4.5); },
  settle() { zE = zVal(); },
  draw: (ctx, w, h, t) => { drawOrbits(ctx, w, h, t, zE); }
}));
function zoomLabel() {
  const m = Math.pow(SC, -zVal());
  zOut.textContent = '×' + de(m);
  zCap.textContent = 'Maßstab ×' + de(m);
}
zr.addEventListener('input', () => {
  zoomLabel(); act(1); Sound.param('z', zVal());
  if (sBottom) sBottom.poke();
  if (sTop) sTop.poke();
});
zoomLabel();

/* ================= III: Schwingung, a Chladni plate ================= */
const mOut = $('mode-out');
/* a plate's eigenfrequency grows with n² + m²: every mode is a true harmonic of 27.5 Hz, in tune with the drone */
const plateTone = () => { const [a, b] = MODES[+mr.value - 1]; return 27.5 * (a * a + b * b); };
stage('c-chladni', (s) => {
  const N = small ? 6000 : 9000;
  const x = new Float32Array(N), y = new Float32Array(N);
  for (let i = 0; i < N; i++) { x[i] = Math.random(); y[i] = Math.random(); }
  const PI = Math.PI;
  let shake = 0;
  function step() {
    const [a, b] = MODES[+mr.value - 1];
    const ap = a * PI, bp = b * PI, jolt = 0.02 * shake;
    for (let i = 0; i < N; i++) {
      const X = x[i], Y = y[i];
      const ca = Math.cos(ap * X), cb = Math.cos(bp * Y), da = Math.cos(bp * X), db = Math.cos(ap * Y);
      const f = ca * cb - da * db;
      const fx = -ap * Math.sin(ap * X) * cb + bp * Math.sin(bp * X) * db;
      const fy = -bp * ca * Math.sin(bp * Y) + ap * da * Math.sin(ap * Y);
      const amp = Math.abs(f) * 0.012 + jolt;
      let nx = X - 0.00055 * f * fx + (Math.random() - 0.5) * amp;
      let ny = Y - 0.00055 * f * fy + (Math.random() - 0.5) * amp;
      if (nx < 0) nx = -nx; else if (nx > 1) nx = 2 - nx;
      if (ny < 0) ny = -ny; else if (ny > 1) ny = 2 - ny;
      x[i] = clamp(nx, 0, 1); y[i] = clamp(ny, 0, 1);
    }
    shake *= 0.9;
  }
  mr.addEventListener('input', () => {
    mOut.textContent = mr.value;
    shake = 1; /* a new tone strikes the plate: the sand jumps before it settles */
    act(2, 0.8); Sound.param('plate', plateTone());
    s.poke();
  });
  Sound.param('plate', plateTone());
  return {
    settle() { shake = 0; for (let k = 0; k < 160; k++) step(); },
    step() { step(); step(); },
    draw(ctx, w, h) {
      const pad = 14, W = w - pad * 2, H = h - pad * 2;
      ctx.fillStyle = C.ink; ctx.globalAlpha = 0.9;
      ctx.beginPath();
      for (let i = 0; i < N; i++) ctx.rect(pad + x[i] * W - 0.9, pad + y[i] * H - 0.9, 1.8, 1.8);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  };
});

/* ================= IV: Polarität, two poles, each holding the seed of the other ================= */
const pOut = $('pol-out');
const WORDS = ['eisig', 'kühl', 'lau', 'warm', 'glühend'];
stage('c-pol', (s) => {
  const target = () => +pr.value / 100;
  let pE = target();
  const word = () => { pOut.textContent = WORDS[Math.min(4, Math.floor(target() * 5))]; };
  pr.addEventListener('input', () => { word(); act(3); Sound.param('pol', target()); s.poke(); });
  word();
  return {
    step(dt) { pE = approach(pE, target(), dt, 6); },
    settle() { pE = target(); },
    draw(ctx, w, h, t) {
      const R = Math.min(w, h) * 0.44;
      /* heat as light: the further from balance, the stronger the ember behind the disc */
      const heat = Math.abs(pE - 0.5) * 2;
      if (heat > 0.02) {
        const g = ctx.createRadialGradient(w / 2, h / 2, R * 0.9, w / 2, h / 2, R * 1.12);
        g.addColorStop(0, C.accent); g.addColorStop(1, 'transparent');
        ctx.globalAlpha = 0.28 * heat; ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(w / 2, h / 2, R * 1.12, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.save();
      ctx.translate(w / 2, h / 2);
      drawPol(ctx, R, pE, reduce ? 0 : t * 0.16);
      ctx.restore();
      ctx.fillStyle = C.accent;
      ctx.beginPath(); ctx.arc(w / 2, h / 2 - R - 14, 4, 0, TAU); ctx.fill();
    }
  };
});

/* ================= V: Rhythmus, a real pendulum, integrated step by step ================= */
const aOut = $('amp-out');
stage('c-rhythm', (s) => {
  const K = Math.pow(TAU / 3.4, 2);
  const WIN = 9;
  let th = 0, om = 0, tm = 0, hist = [], acc = 0, A = 0, AE = 0, lastCross = null, period = null, grab = 0;
  const read = () => { A = +ar.value * Math.PI / 180; aOut.textContent = ar.value + '°'; };
  const release = () => { read(); AE = A; th = A; om = 0; grab = 0; lastCross = null; period = null; };
  function advance(dt) {
    const sub = 1 / 240;
    acc += dt;
    AE = approach(AE, A, dt, 8);
    while (acc >= sub) {
      const prev = th;
      if (grab > 0) { /* the slider is a hand on the bob: it is led to the new height, then let go */
        th = approach(th, A, sub, 12); om = 0; grab -= sub;
        if (grab <= 0) { lastCross = null; period = null; }
      } else {
        om += -K * Math.sin(th) * sub; th += om * sub;
        if (prev < 0 && th >= 0) {
          if (lastCross !== null) { period = tm - lastCross; Sound.param('period', period); }
          lastCross = tm;
        }
      }
      tm += sub; acc -= sub;
      if (hist.length === 0 || tm - hist[hist.length - 1][0] >= 1 / 60) hist.push([tm, th]);
    }
    while (hist.length && tm - hist[0][0] > WIN + 0.5) hist.shift();
  }
  ar.addEventListener('input', () => {
    read(); grab = 0.3; act(4); Sound.param('amp', (+ar.value - 10) / 70);
    s.poke();
  });
  release();
  return {
    settle() { release(); hist = []; tm = 0; for (let k = 0; k < WIN * 60 * 0.9; k++) advance(1 / 60); },
    step: advance,
    draw(ctx, w, h) {
      const L = Math.max(24, Math.min(h - 96, w * 0.2)), px = Math.max(L + 56, w * 0.2), py = 36;
      const gx0 = px + L + 64, gx1 = w - 32, gy = h / 2 + 8, ys = (h * 0.34) / (80 * Math.PI / 180);
      /* swing arc and both extremes */
      ctx.strokeStyle = C.rule; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(px, py, L, Math.PI / 2 - 1.4, Math.PI / 2 + 1.4); ctx.stroke();
      ctx.strokeStyle = C.muted;
      [-AE, AE].forEach((e) => { ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(px + Math.sin(e) * L, py + Math.cos(e) * L, 7, 0, TAU); ctx.stroke(); });
      ctx.globalAlpha = 1;
      const bx = px + Math.sin(th) * L, by = py + Math.cos(th) * L;
      ctx.strokeStyle = C.ink2; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(bx, by); ctx.stroke();
      ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(bx, by, 11, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(px, py, 3, 0, TAU); ctx.fill();
      if (gx1 - gx0 < 60) return; /* too narrow for the trace: the pendulum alone still tells it */
      /* the trace over time, with equal extremes marked */
      ctx.strokeStyle = C.rule; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(gx0, gy); ctx.lineTo(gx1, gy); ctx.stroke();
      ctx.setLineDash([5, 6]); ctx.strokeStyle = C.muted; ctx.globalAlpha = 0.7;
      ctx.beginPath(); ctx.moveTo(gx0, gy - AE * ys); ctx.lineTo(gx1, gy - AE * ys); ctx.moveTo(gx0, gy + AE * ys); ctx.lineTo(gx1, gy + AE * ys); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      ctx.font = `500 13px ${FONT.body}`; ctx.fillStyle = C.muted; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
      ctx.fillText('rechts', gx1, gy - AE * ys - 8); ctx.fillText('links', gx1, gy + AE * ys + 18);
      const sp = (gx1 - gx0) / WIN;
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.beginPath();
      let first = true;
      for (const [ts, v] of hist) {
        const x = gx1 - (tm - ts) * sp;
        if (x < gx0) continue;
        const y = gy - v * ys;
        if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = C.accent; ctx.beginPath(); ctx.arc(gx1, gy - th * ys, 5, 0, TAU); ctx.fill();
      if (period) { ctx.textAlign = 'left'; ctx.fillStyle = C.muted; ctx.fillText('Periode ' + de(period) + ' s', gx0, h - 20); }
    }
  };
});

/* ================= VI: Ursache und Wirkung, the wave equation on a grid ================= */
stage('c-wave', (s) => {
  const GW = small ? 120 : 190, GH = small ? 44 : 62;
  let cur = new Float32Array(GW * GH), prev = new Float32Array(GW * GH), nxt = new Float32Array(GW * GH);
  let lastPtr = -1e9, lastDrop = 0, drop = null, W = 1, H = 1;
  const TOP = 0.2, SPAN = 0.74, C2 = 0.23, DAMP = 0.996;
  const SCALE = [4, 5, 6, 7, 8, 9, 10, 12]; /* partials of the ground tone: where you touch decides the pitch */
  function bump(gx, gy, str) {
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
      const x = Math.round(gx) + i, y = Math.round(gy) + j;
      if (x < 1 || y < 1 || x >= GW - 1 || y >= GH - 1) continue;
      cur[y * GW + x] += str * Math.exp(-(i * i + j * j) / 3.2);
    }
  }
  function cause(px, py, str, t) {
    bump(px / W * (GW - 1), clamp((py / H - TOP) / SPAN, 0, 1) * (GH - 1), str);
    drop = { x: px, y: py, t };
  }
  function step() {
    for (let y = 1; y < GH - 1; y++) for (let x = 1; x < GW - 1; x++) {
      const i = y * GW + x;
      const lap = cur[i - 1] + cur[i + 1] + cur[i - GW] + cur[i + GW] - 4 * cur[i];
      nxt[i] = (2 * cur[i] - prev[i] + C2 * lap) * DAMP;
    }
    const tmp = prev; prev = cur; cur = nxt; nxt = tmp;
  }
  const ring = (x, g) => Sound.pluck(55 * SCALE[Math.floor(clamp(x / W, 0, 0.999) * SCALE.length)], g);
  s.canvas.addEventListener('pointerdown', (e) => {
    const [x, y] = local(s, e); lastPtr = performance.now();
    cause(x, y, -3.2, s.t); act(5, 1); ring(x, 0.07); s.poke();
  });
  s.canvas.addEventListener('pointermove', (e) => {
    if (!(e.buttons & 1) && e.pointerType === 'mouse') return;
    const now = performance.now();
    if (now - lastDrop < 70) return;
    lastDrop = now; lastPtr = now;
    const [x, y] = local(s, e); cause(x, y, -1.1, s.t); touch(5); ring(x, 0.035); s.poke();
  });
  return {
    resize(w, h) { W = w; H = h; cur.fill(0); prev.fill(0); nxt.fill(0); cause(w * 0.5, h * 0.55, -4, 0); for (let k = 0; k < 24; k++) step(); },
    settle() { for (let k = 0; k < 20; k++) step(); },
    step(dt, t) {
      if (performance.now() - lastPtr > 4200 && t - (drop ? drop.t : 0) > 3.8) cause(W * (0.15 + Math.random() * 0.7), H * (0.35 + Math.random() * 0.5), -4, t);
      step(); step();
    },
    draw(ctx, w, h) {
      const rowStep = h * SPAN / (GH - 1), top = h * TOP, amp = rowStep * 3.4 * (GH / 62), cx = w / (GW - 1);
      ctx.lineJoin = 'round'; ctx.lineWidth = 1.3;
      for (let r = 0; r < GH; r++) {
        const y0 = top + r * rowStep;
        ctx.beginPath();
        for (let c = 0; c < GW; c++) {
          const y = y0 - cur[r * GW + c] * amp;
          if (c === 0) ctx.moveTo(0, y); else ctx.lineTo(c * cx, y);
        }
        ctx.strokeStyle = C.ink; ctx.globalAlpha = 0.22 + 0.7 * (r / (GH - 1));
        ctx.stroke();
        ctx.lineTo(w, y0 + 1); ctx.lineTo(0, y0 + 1); ctx.closePath();
        ctx.globalAlpha = 1; ctx.fillStyle = C.paper; ctx.fill();
      }
      /* the line itself again on top of its own fill */
      for (let r = 0; r < GH; r++) {
        const y0 = top + r * rowStep;
        ctx.beginPath();
        for (let c = 0; c < GW; c++) { const y = y0 - cur[r * GW + c] * amp; if (c === 0) ctx.moveTo(0, y); else ctx.lineTo(c * cx, y); }
        ctx.strokeStyle = C.ink; ctx.globalAlpha = 0.2 + 0.72 * (r / (GH - 1)); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (drop) {
        const age = reduce ? 0 : s.t - drop.t;
        if (age < 1.4) {
          const k = 1 - age / 1.4;
          ctx.globalAlpha = k; ctx.fillStyle = C.accent; ctx.beginPath(); ctx.arc(drop.x, drop.y, 5, 0, TAU); ctx.fill();
          ctx.strokeStyle = C.accent; ctx.globalAlpha = k * 0.6; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(drop.x, drop.y, 5 + age * 46, 0, TAU); ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    }
  };
});

/* ================= VII: Geschlecht, two sources and what only both can make ================= */
const gOut = $('gap-out');
stage('c-gender', (s) => {
  const LAM = 26, SPEED = 34;
  const target = () => +gr.value / 100;
  let gE = target();
  const label = () => { gOut.textContent = +gr.value < 4 ? 'Eins' : 'Zwei'; };
  gr.addEventListener('input', () => { label(); act(6); Sound.param('gap', target()); s.poke(); });
  label();
  return {
    step(dt) { gE = approach(gE, target(), dt, 6); },
    settle() { gE = target(); },
    draw(ctx, w, h, t) {
      const d = gE * Math.min(w * 0.62, 640);
      const ax = w / 2 - d / 2, bx = w / 2 + d / 2, cy = h / 2;
      const ph = reduce ? LAM * 0.35 : (t * SPEED) % LAM;
      const maxR = Math.hypot(w, h) * 0.6;
      const radii = [];
      for (let r = ph; r < maxR; r += LAM) radii.push(r);
      ctx.lineWidth = 1; ctx.strokeStyle = C.muted; ctx.globalAlpha = 0.2;
      ctx.beginPath();
      radii.forEach((r) => { ctx.moveTo(ax + r, cy); ctx.arc(ax, cy, r, 0, TAU); });
      if (d > 1) radii.forEach((r) => { ctx.moveTo(bx + r, cy); ctx.arc(bx, cy, r, 0, TAU); });
      ctx.stroke();
      /* where a ring of one source crosses a ring of the other, a new line is born */
      if (d > 1) {
        ctx.globalAlpha = 0.95; ctx.fillStyle = C.ink;
        ctx.beginPath();
        for (const ra of radii) for (const rb of radii) {
          if (Math.abs(ra - rb) > d || ra + rb < d) continue;
          const a = (ra * ra - rb * rb + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, ra * ra - a * a));
          const px = ax + a;
          if (px > -4 && px < w + 4) {
            if (cy + hh < h + 4) ctx.rect(px - 1.2, cy + hh - 1.2, 2.4, 2.4);
            if (cy - hh > -4) ctx.rect(px - 1.2, cy - hh - 1.2, 2.4, 2.4);
          }
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1; ctx.fillStyle = C.accent;
      ctx.beginPath(); ctx.arc(ax, cy, 6, 0, TAU); ctx.fill();
      if (d > 1) { ctx.beginPath(); ctx.arc(bx, cy, 6, 0, TAU); ctx.fill(); }
    }
  };
});

/* ================= FINALE ================= */
const sSyn = stage('c-synthese', (s) => starScene(s, true));
const synCount = $('syn-count');
const COUNT = ['', 'Eines', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs'];
touchSubs.push(() => {
  if (!synCount) return;
  const k = touched.size;
  synCount.textContent = k >= 7 ? 'Alle sieben berührt. Der Kreis ist geschlossen.'
    : `${COUNT[k]} von sieben Gesetzen berührt. Die übrigen warten auf dich.`;
  if (sSyn) sSyn.poke();
});

/* ================= the sigil: progress as the star itself ================= */
const sigil = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const wrap = document.createElement('nav');
  wrap.className = 'sigil'; wrap.setAttribute('aria-label', 'Fortschritt durch die sieben Gesetze');
  const svg = el('svg', { viewBox: '-50 -50 100 100' }, wrap);
  const R = 38, pt = (i) => { const a = -Math.PI / 2 + i * TAU / 7; return [Math.cos(a) * R, Math.sin(a) * R]; };
  el('circle', { class: 'sigil__ring', r: R }, svg);
  const lines = [];
  for (const k of [2, 3]) for (let i = 0; i < 7; i++) {
    const a = pt(i), j = (i + k) % 7, b = pt(j);
    lines.push({ i, j, el: el('line', { class: 'sigil__line', x1: a[0].toFixed(2), y1: a[1].toFixed(2), x2: b[0].toFixed(2), y2: b[1].toFixed(2) }, svg) });
  }
  const nodes = LAWS.map((l, i) => {
    const [x, y] = pt(i);
    const a = el('a', { class: 'sigil__node', href: '#' + l.id, 'aria-label': `${l.n}, ${l.name}` }, svg);
    el('circle', { class: 'sigil__hit', cx: x.toFixed(2), cy: y.toFixed(2), r: 10 }, a);
    const wv = el('circle', { class: 'sigil__wave', cx: x.toFixed(2), cy: y.toFixed(2), r: 4 }, a);
    el('circle', { class: 'sigil__dot', cx: x.toFixed(2), cy: y.toFixed(2), r: 3.5 }, a);
    wv.addEventListener('animationend', () => a.classList.remove('is-pulse'));
    a.addEventListener('click', () => pulse(i, 1));
    return a;
  });
  const label = document.createElement('div');
  label.className = 'sigil__label'; label.setAttribute('aria-hidden', 'true');
  wrap.appendChild(label);
  document.body.appendChild(wrap);
  touchSubs.push((i) => nodes[i].classList.add('is-touched'));
  pulseSubs.push((i) => { const a = nodes[i]; a.classList.remove('is-pulse'); void a.getBoundingClientRect(); a.classList.add('is-pulse'); });
  return (idx) => {
    wrap.classList.toggle('is-on', idx >= 0);
    wrap.classList.toggle('is-all', idx === 7);
    nodes.forEach((a, i) => { a.classList.toggle('is-current', i === idx); if (i === idx) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    lines.forEach((l) => l.el.classList.toggle('is-res', l.i === idx || l.j === idx));
    label.textContent = idx === 7 ? 'Synthese' : (idx >= 0 ? `${LAWS[idx].n} · ${LAWS[idx].name}` : '');
  };
})();

/* ---------- where the reader is: nav, sigil, sound and insight follow one index ---------- */
const links = [...document.querySelectorAll('.nav li a')];
let dwell = 0;
function setCurrent(idx) {
  if (idx === current) return;
  current = idx;
  links.forEach((a) => a.removeAttribute('aria-current'));
  const a = links.find((l) => l.getAttribute('href') === '#' + STATIONS[idx + 1]);
  if (a) { a.setAttribute('aria-current', 'true'); a.closest('nav').scrollTo({ left: a.offsetLeft - 24, behavior: reduce ? 'auto' : 'smooth' }); } /* keep the index bar's current entry in view on narrow screens */
  sigil(idx);
  Sound.setLaw(idx);
  if (idx >= 0 && idx < 7) Sound.chime(idx, 0.5);
  clearTimeout(dwell);
  /* whoever stays with a law for a while has earned its sentence, even without touching it */
  if (idx >= 0 && idx < 7) dwell = setTimeout(() => touch(idx), 5000);
  kick();
}
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
  document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));
  const nio = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) setCurrent(STATIONS.indexOf(e.target.id) - 1);
  }), { rootMargin: '-45% 0px -50% 0px' });
  STATIONS.forEach((id) => { const el = $(id); if (el) nio.observe(el); });
} else {
  document.querySelectorAll('[data-reveal], .insight').forEach((el) => el.classList.add('is-in', 'is-on'));
}

/* ---------- keyboard: arrows walk the stations, digits jump ---------- */
addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  const el = e.target, tag = el && el.tagName;
  const arrow = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (arrow) {
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return; /* a focused slider keeps its arrows */
    e.preventDefault();
    go((pendingIdx !== null ? pendingIdx : current + 1) + arrow);
  } else if (/^[0-8]$/.test(e.key) && tag !== 'TEXTAREA' && !(tag === 'INPUT' && el.type !== 'range')) {
    go(+e.key);
  }
});

/* ---------- reading progress: one hairline under the index bar ---------- */
const navEl = document.querySelector('.nav');
let progRaf = 0;
function progress() {
  progRaf = 0;
  const max = document.documentElement.scrollHeight - innerHeight;
  if (navEl) navEl.style.setProperty('--progress', max > 0 ? clamp(scrollY / max, 0, 1).toFixed(4) : '0');
}
/* the hairline answers every pulse: the smallest screens feel the system through it */
pulseSubs.push(() => { if (!navEl) return; navEl.classList.remove('is-pulse'); void navEl.offsetWidth; navEl.classList.add('is-pulse'); });
addEventListener('scroll', () => { if (!progRaf) progRaf = requestAnimationFrame(progress); }, { passive: true });
addEventListener('resize', progress, { passive: true });
progress();

/* canvas labels are drawn before the webfonts arrive: draw once more when they have */
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => stages.forEach((s) => s.draw()));
})();
