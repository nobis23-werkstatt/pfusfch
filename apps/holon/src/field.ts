import { SCALES, STAGES } from "./content";

/** Vom UI geschriebener, vom Feld in jedem Frame gelesener Zustand. */
export interface FieldInput {
  stage: number;
  scale: number;
  dichte: number;
  org: number;
  impuls: number;
  noise: number;
  refHeld: boolean;
  /** Anteil beantworteter Fragen 0..1 */
  quiz: number;
  /** Anteil richtiger Antworten 0..1 */
  harmony: number;
  finale: boolean;
  seen: boolean[];
}

export interface Tap {
  /** Abstand zur Feldmitte in Feld-Einheiten (1 = Radius R) */
  dist: number;
  /** Getroffener Knoten oder -1 */
  node: number;
}

export interface FieldEvents {
  onTap(tap: Tap): void;
  onSwipe(dir: 1 | -1): void;
}

const TAU = Math.PI * 2;
const N = 7;
const PYRAMID: ReadonlyArray<readonly [number, number]> = [
  [0, -0.78],
  [-0.42, -0.06],
  [0.42, -0.06],
  [-0.78, 0.68],
  [-0.26, 0.68],
  [0.26, 0.68],
  [0.78, 0.68],
];
const PYRAMID_EDGES: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [0, 2],
  [1, 3],
  [1, 4],
  [2, 5],
  [2, 6],
];
/** Radius des fokussierten Rings in der Skala (Feld-Einheiten). */
export const FOCUS_RING = 0.62;
const SCALE_STEP = 1.72;

const gold = (a: number) => `rgba(201,161,91,${a})`;
const pale = (a: number) => `rgba(235,230,218,${a})`;
const slate = (a: number) => `rgba(86,98,122,${a})`;

interface Node {
  x: number;
  y: number;
  vx: number;
  vy: number;
}
interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  warm: boolean;
}
interface Ripple {
  x: number;
  y: number;
  age: number;
  strength: number;
}
interface Courier {
  edge: number;
  ring: boolean;
  t: number;
  dir: number;
}

const ease = (current: number, target: number, dt: number, rate: number) =>
  current + (target - current) * (1 - Math.exp(-dt * rate));

export class Field {
  private ctx: CanvasRenderingContext2D;
  private w = 1;
  private h = 1;
  private R = 1;
  private cx = 0;
  private cy = 0;
  private t = 0;
  private last = 0;
  private raf = 0;
  private reduced: boolean;

  private layer = new Float32Array(N);
  private nodes: Node[] = [];
  private motes: Mote[] = [];
  private ripples: Ripple[] = [];
  private couriers: Courier[] = [];

  // geglättete Parameter
  private scale: number;
  private scaleV = 0;
  private dichte: number;
  private org: number;
  private impuls: number;
  private noise: number;
  private synth = 0;
  private harmony = 0;
  private fin = 0;
  private order = 0;
  private nodeSize = 3.5;
  private eRing = 0;
  private ePyr = 0;
  private eStar2 = 0;
  private eStar3 = 0;
  private star2Len = 0;

  private ptr = { x: 0, y: 0, sx: 0, sy: 0, presence: 0, inside: false };
  private down: { x: number; y: number; time: number } | null = null;
  private wx = 0;
  private wy = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private input: FieldInput,
    private events: FieldEvents,
  ) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D nicht verfügbar");
    this.ctx = ctx;
    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.scale = input.scale;
    this.dichte = input.dichte;
    this.org = input.org;
    this.impuls = input.impuls;
    this.noise = input.noise;
    this.layer[input.stage] = 1;

    for (let i = 0; i < N; i++) {
      const a = -Math.PI / 2 + (i / N) * TAU;
      this.nodes.push({ x: Math.cos(a) * 0.36, y: Math.sin(a) * 0.36, vx: 0, vy: 0 });
    }
    PYRAMID_EDGES.forEach((_, i) => this.couriers.push({ edge: i, ring: false, t: i / PYRAMID_EDGES.length, dir: 1 }));
    for (let i = 0; i < N; i++) this.couriers.push({ edge: i, ring: true, t: i / N, dir: i % 2 === 0 ? 1 : -1 });

    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.bindPointer();

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) cancelAnimationFrame(this.raf);
      else this.start();
    });
    this.start();
  }

  /** Kohärenz-Welle. Ohne Koordinaten startet sie in der Feldmitte. */
  ripple(strength = 1, x = this.cx, y = this.cy): void {
    if (this.ripples.length > 7) this.ripples.shift();
    this.ripples.push({ x, y, age: 0, strength });
  }

  private start(): void {
    cancelAnimationFrame(this.raf);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = Math.max(1, rect.width);
    this.h = Math.max(1, rect.height);
    this.canvas.width = Math.floor(this.w * dpr);
    this.canvas.height = Math.floor(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.cx = this.w / 2;
    this.cy = this.h / 2;
    this.R = Math.min(this.w, this.h) * 0.42;

    const want = Math.round(Math.min(110, Math.max(36, (this.w * this.h) / 8500)));
    const ax = this.w / 2 / this.R;
    const ay = this.h / 2 / this.R;
    while (this.motes.length < want) {
      this.motes.push({
        x: (Math.random() * 2 - 1) * ax,
        y: (Math.random() * 2 - 1) * ay,
        vx: 0,
        vy: 0,
        size: 0.6 + Math.random() * 1.1,
        phase: Math.random() * TAU,
        warm: Math.random() < 0.3,
      });
    }
    this.motes.length = want;
  }

  private bindPointer(): void {
    const c = this.canvas;
    const local = (e: PointerEvent) => {
      const r = c.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    c.addEventListener("pointermove", (e) => {
      const p = local(e);
      this.ptr.x = p.x;
      this.ptr.y = p.y;
      if (!this.ptr.inside) {
        this.ptr.sx = p.x;
        this.ptr.sy = p.y;
      }
      this.ptr.inside = true;
    });
    c.addEventListener("pointerdown", (e) => {
      const p = local(e);
      this.ptr.x = this.ptr.sx = p.x;
      this.ptr.y = this.ptr.sy = p.y;
      this.ptr.inside = true;
      this.down = { ...p, time: performance.now() };
    });
    c.addEventListener("pointerup", (e) => {
      const p = local(e);
      const d = this.down;
      this.down = null;
      if (e.pointerType !== "mouse") this.ptr.inside = false;
      if (!d) return;
      const dx = p.x - d.x;
      const dy = p.y - d.y;
      const quick = performance.now() - d.time < 650;
      if (Math.hypot(dx, dy) < 12) {
        this.ripple(1, p.x, p.y);
        let node = -1;
        const reach = Math.max(22, this.R * 0.12);
        this.nodes.forEach((n, i) => {
          if (Math.hypot(this.cx + n.x * this.R - p.x, this.cy + n.y * this.R - p.y) < reach) node = i;
        });
        this.events.onTap({ dist: Math.hypot(p.x - this.cx, p.y - this.cy) / this.R, node });
      } else if (quick && Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 2) {
        this.events.onSwipe(dx < 0 ? 1 : -1);
      }
    });
    const leave = () => {
      this.ptr.inside = false;
      this.down = null;
    };
    c.addEventListener("pointerleave", leave);
    c.addEventListener("pointercancel", leave);
  }

  // ───────────────────────── Simulation ─────────────────────────

  private frame = (now: number): void => {
    const real = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const dt = this.reduced ? real * 0.15 : real;
    this.t += dt;
    this.update(real, dt);
    this.draw();
    this.raf = requestAnimationFrame(this.frame);
  };

  private update(real: number, dt: number): void {
    const s = this.input;
    for (let i = 0; i < N; i++) this.layer[i] = ease(this.layer[i], i === s.stage ? 1 : 0, real, 3.4);

    // Skalen-Zoom: leicht unterdämpfte Feder, damit der Sprung Gewicht hat
    const acc = (s.scale - this.scale) * 46 - this.scaleV * 10.5;
    this.scaleV += acc * real;
    this.scale += this.scaleV * real;

    this.dichte = ease(this.dichte, s.dichte, real, 6);
    this.org = ease(this.org, s.org, real, 6);
    this.impuls = ease(this.impuls, s.impuls, real, 6);
    this.noise = ease(this.noise, s.refHeld ? 0 : s.noise, real, 2.4);
    this.synth = ease(this.synth, s.finale ? 1 : s.quiz * 0.6, real, 1.6);
    this.harmony = ease(this.harmony, s.finale ? Math.max(0.35, s.harmony) : s.harmony, real, 1.6);
    this.fin = ease(this.fin, s.finale ? 1 : 0, real, 1.2);

    // Wie geordnet der Staub im Feld kreist und welche Linien leuchten
    const st = s.stage;
    const orderT = [0.55, 0.45, this.dichte * 0.7, this.org, this.impuls, 1 - this.noise, 0.4 + this.synth * 0.6][st];
    const ringT = [0.35, 0.25, 0, this.org, 0.3 + this.impuls * 0.5, 0, 0.55][st];
    const pyrT = st === 3 ? 1 - this.org * 0.85 : 0;
    const star2T = st === 4 ? this.impuls * 0.45 : st === 6 ? 0.9 : 0;
    const star3T = st === 3 ? Math.max(0, this.org - 0.6) * 0.8 : st === 6 ? this.fin * 0.7 : 0;
    const sizeT = [3.6, 3.4, 3, 6.5, 3.6, 4.4, 5.8][st];
    this.order = ease(this.order, orderT, real, 2);
    this.eRing = ease(this.eRing, ringT, real, 4);
    this.ePyr = ease(this.ePyr, pyrT, real, 4);
    this.eStar2 = ease(this.eStar2, star2T, real, 4);
    this.eStar3 = ease(this.eStar3, star3T, real, 3);
    this.nodeSize = ease(this.nodeSize, sizeT, real, 4);
    this.star2Len = ease(this.star2Len, st === 6 ? s.quiz * 6 + (s.finale ? 1 : 0) : N, real, st === 6 ? 2.2 : 8);

    this.ptr.presence = ease(this.ptr.presence, this.ptr.inside ? 1 : 0, real, 5);
    this.ptr.sx = ease(this.ptr.sx, this.ptr.x, real, 14);
    this.ptr.sy = ease(this.ptr.sy, this.ptr.y, real, 14);

    for (const r of this.ripples) r.age += real;
    this.ripples = this.ripples.filter((r) => r.age < 2.6);

    this.updateNodes(real);
    this.updateMotes(real, dt);
    for (const c of this.couriers) {
      c.t += dt * 0.35 * (c.ring ? c.dir : 1);
      if (c.t > 1) c.t -= 1;
      if (c.t < 0) c.t += 1;
    }
  }

  private heptX(i: number, r: number, rot: number): number {
    return Math.cos(-Math.PI / 2 + (i / N) * TAU + rot) * r;
  }
  private heptY(i: number, r: number, rot: number): number {
    return Math.sin(-Math.PI / 2 + (i / N) * TAU + rot) * r;
  }

  /** Summe der sieben Stimmen an Pixel-x, normiert auf -1..1. */
  private chorus(x: number): number {
    const k = 17 / this.w;
    let sum = 0;
    for (let v = 0; v < N; v++) sum += Math.sin(x * k + this.t * 1.5 + this.noise * (v - 3) * 0.85);
    return sum / N;
  }

  private impulsCentre(): [number, number] {
    return [-0.46 + this.impuls * 0.46, -0.1];
  }

  private target(i: number): [number, number] {
    const t = this.t;
    switch (this.input.stage) {
      case 0:
        return [this.heptX(i, 0.36, t * 0.12), this.heptY(i, 0.36, t * 0.12)];
      case 1: {
        const rot = t * 0.18 + this.scale * 0.4;
        return [this.heptX(i, FOCUS_RING, rot), this.heptY(i, FOCUS_RING, rot)];
      }
      case 2:
        return [((i - 3) / 3) * 1.02, (0.5 - this.dichte) * ((this.h / this.R) * 0.86)];
      case 3: {
        const p = this.org;
        const rot = p * t * 0.05;
        return [
          PYRAMID[i][0] + (this.heptX(i, 0.74, rot) - PYRAMID[i][0]) * p,
          PYRAMID[i][1] + (this.heptY(i, 0.74, rot) - PYRAMID[i][1]) * p,
        ];
      }
      case 4: {
        const [ox, oy] = this.impulsCentre();
        const r = 0.19 * 3 + this.impuls * 0.04;
        return [ox + this.heptX(i, r, t * 0.1), oy + this.heptY(i, r, t * 0.1)];
      }
      case 5: {
        const x = ((i - 3) / 3) * 1.05;
        return [x, this.chorus(this.cx + x * this.R) * 0.4];
      }
      default:
        return [this.heptX(i, 0.74, t * 0.03), this.heptY(i, 0.74, t * 0.03)];
    }
  }

  private updateNodes(dt: number): void {
    const p = this.ptr;
    const pu = (p.sx - this.cx) / this.R;
    const pv = (p.sy - this.cy) / this.R;
    // Stimmen in der Kohärenz-Stufe folgen der Welle straffer
    const k = this.input.stage === 5 ? 140 : 58;
    const c = this.input.stage === 5 ? 17 : 10.5;
    this.nodes.forEach((n, i) => {
      const [tx, ty] = this.target(i);
      let ax = (tx - n.x) * k - n.vx * c;
      let ay = (ty - n.y) * k - n.vy * c;
      if (p.presence > 0.01) {
        const ex = pu - n.x;
        const ey = pv - n.y;
        const f = Math.exp(-(ex * ex + ey * ey) / 0.16) * 14 * p.presence;
        ax += ex * f;
        ay += ey * f;
      }
      n.vx += ax * dt;
      n.vy += ay * dt;
      n.x += n.vx * dt;
      n.y += n.vy * dt;
    });
  }

  private updateMotes(real: number, dt: number): void {
    const ax = this.w / 2 / this.R + 0.1;
    const ay = this.h / 2 / this.R + 0.1;
    const p = this.ptr;
    const pu = (p.sx - this.cx) / this.R;
    const pv = (p.sy - this.cy) / this.R;
    const o = this.order;
    for (const m of this.motes) {
      const ang = (Math.sin(m.x * 1.7 + this.t * 0.21 + m.phase) + Math.cos(m.y * 1.9 - this.t * 0.17) * 1.3) * 2;
      const d = Math.hypot(m.x, m.y) || 1;
      let fx = Math.cos(ang) * 0.06 * (1 - o) + (-m.y / d) * 0.11 * o;
      let fy = Math.sin(ang) * 0.06 * (1 - o) + (m.x / d) * 0.11 * o;
      if (p.presence > 0.01) {
        const ex = pu - m.x;
        const ey = pv - m.y;
        const f = Math.exp(-(ex * ex + ey * ey) / 0.45) * 0.55 * p.presence;
        fx += ex * f;
        fy += ey * f;
      }
      m.vx = ease(m.vx, fx, real, 1.6);
      m.vy = ease(m.vy, fy, real, 1.6);
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x > ax) m.x -= ax * 2;
      else if (m.x < -ax) m.x += ax * 2;
      if (m.y > ay) m.y -= ay * 2;
      else if (m.y < -ay) m.y += ay * 2;
    }
  }

  // ───────────────────────── Zeichnen ─────────────────────────

  /** Verformt einen Punkt durch Zeiger-Gravitation und laufende Wellen. Ergebnis in wx/wy. */
  private warp(x: number, y: number): void {
    let dx = 0;
    let dy = 0;
    const p = this.ptr;
    if (p.presence > 0.01) {
      const ex = p.sx - x;
      const ey = p.sy - y;
      const s = this.R * 0.55;
      const f = Math.exp(-(ex * ex + ey * ey) / (s * s)) * 0.26 * p.presence;
      dx += ex * f;
      dy += ey * f;
    }
    const lam = this.R * 0.16;
    for (const r of this.ripples) {
      const ex = x - r.x;
      const ey = y - r.y;
      const d = Math.hypot(ex, ey) || 1;
      const k = (d - r.age * this.R * 1.15) / lam;
      if (k > -3 && k < 3) {
        const life = 1 - r.age / 2.6;
        const amp = Math.exp(-k * k) * r.strength * this.R * 0.05 * life * Math.sqrt(life);
        dx += (ex / d) * amp;
        dy += (ey / d) * amp;
      }
    }
    this.wx = x + dx;
    this.wy = y + dy;
  }

  private ringPath(x: number, y: number, r: number, wobble?: (a: number) => number): void {
    const ctx = this.ctx;
    const n = r < 40 ? 36 : r < 180 ? 64 : 96;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU;
      const rr = wobble ? r * (1 + wobble(a)) : r;
      this.warp(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      if (i === 0) ctx.moveTo(this.wx, this.wy);
      else ctx.lineTo(this.wx, this.wy);
    }
  }

  /** Goldene Linie mit weichem Schein (zwei Striche statt teurem shadowBlur). */
  private glow(alpha: number, width: number): void {
    if (alpha <= 0.004) return;
    const ctx = this.ctx;
    ctx.lineWidth = width * 4.5;
    ctx.strokeStyle = gold(alpha * 0.13);
    ctx.stroke();
    ctx.lineWidth = width;
    ctx.strokeStyle = gold(Math.min(1, alpha));
    ctx.stroke();
  }

  private line(color: string, width: number): void {
    this.ctx.lineWidth = width;
    this.ctx.strokeStyle = color;
    this.ctx.stroke();
  }

  private dot(x: number, y: number, r: number, color: string): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
  }

  private draw(): void {
    const { ctx, w, h, cx, cy, R } = this;
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#0a0c10";
    ctx.fillRect(0, 0, w, h);
    const bg = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.max(w, h) * 0.6);
    bg.addColorStop(0, "rgba(22,27,36,0.95)");
    bg.addColorStop(1, "rgba(10,12,16,0)");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Knoten in Pixel, einmal pro Frame verformt
    const px: number[] = [];
    const py: number[] = [];
    for (const n of this.nodes) {
      this.warp(cx + n.x * R, cy + n.y * R);
      px.push(this.wx);
      py.push(this.wy);
    }

    this.drawMotes(px, py);
    ctx.globalCompositeOperation = "lighter";
    this.drawRipples();

    const L = this.layer;
    if (L[0] > 0.01) this.drawZelle(L[0]);
    if (L[1] > 0.01) this.drawSkala(L[1]);
    if (L[2] > 0.01) this.drawDichte(L[2]);
    if (L[4] > 0.01) this.drawImpuls(L[4]);
    if (L[5] > 0.01) this.drawKohaerenz(L[5]);
    if (L[6] > 0.01) this.drawSynthese(L[6]);

    this.drawEdges(px, py);
    this.drawCouriers(px, py);
    ctx.globalCompositeOperation = "source-over";
    this.drawNodes(px, py);
  }

  private drawMotes(px: number[], py: number[]): void {
    const { ctx, cx, cy, R } = this;
    const link = R * 0.3;
    const near = R * 0.36;
    const p = this.ptr;
    ctx.lineWidth = 1;
    for (const m of this.motes) {
      this.warp(cx + m.x * R, cy + m.y * R);
      const x = this.wx;
      const y = this.wy;
      const tw = 0.5 + 0.5 * Math.sin(this.t * 0.9 + m.phase);
      this.dot(x, y, m.size, m.warm ? gold(0.22 + tw * 0.4) : pale(0.1 + tw * 0.22));
      for (let i = 0; i < N; i++) {
        const d = Math.hypot(px[i] - x, py[i] - y);
        if (d < link) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(px[i], py[i]);
          ctx.strokeStyle = gold((1 - d / link) * 0.2);
          ctx.stroke();
        }
      }
      if (p.presence > 0.05) {
        const d = Math.hypot(p.sx - x, p.sy - y);
        if (d < near) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(p.sx, p.sy);
          ctx.strokeStyle = gold((1 - d / near) * 0.34 * p.presence);
          ctx.stroke();
        }
      }
    }
  }

  private drawRipples(): void {
    const ctx = this.ctx;
    for (const r of this.ripples) {
      const life = 1 - r.age / 2.6;
      ctx.beginPath();
      ctx.arc(r.x, r.y, Math.max(0.5, r.age * this.R * 1.15), 0, TAU);
      this.glow(0.42 * life * life * r.strength, 1.1);
    }
  }

  private drawZelle(a: number): void {
    const { ctx, cx, cy, R, t } = this;
    const radii = [0.95, 0.66, 0.36];
    radii.forEach((r, i) => {
      this.ringPath(cx, cy, R * r * (1 + Math.sin(t * 0.8 + i * 1.3) * 0.014));
      if (i === 2) this.glow(a * 0.95, 1.6);
      else this.line(slate(a * 0.9), 1.1);
    });
    this.ringPath(cx, cy, R * 1.5);
    this.line(slate(a * 0.3), 1);
    ctx.font = `500 ${Math.max(13, R * 0.1)}px "Fraunces Variable", Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = gold(a * 0.95);
    ctx.fillText("Holon", cx, cy);
  }

  private drawSkala(a: number): void {
    const { cx, cy, R, t } = this;
    const limit = Math.hypot(this.w, this.h) * 0.75;
    for (let i = 0; i < SCALES.length; i++) {
      const n = i - this.scale;
      const r = R * FOCUS_RING * Math.pow(SCALE_STEP, n);
      if (r < 1.5 || r > limit) continue;
      const near = Math.max(0, 1 - Math.abs(n) * 0.34);
      const focus = Math.abs(n) < 0.45;
      this.ringPath(cx, cy, r);
      if (focus) this.glow(a * (0.4 + near * 0.6), 1.8);
      else this.line(slate(a * (0.3 + near * 0.6)), 1);
      if (focus) continue; // die Punkte des Fokus-Rings sind die sieben Knoten
      const rot = t * 0.18 + i * 0.4;
      for (let k = 0; k < N; k++) {
        this.warp(cx + this.heptX(k, r, rot), cy + this.heptY(k, r, rot));
        this.dot(this.wx, this.wy, Math.max(1.2, 3 - Math.abs(n)), gold(a * (0.25 + near * 0.5)));
      }
    }
  }

  private drawDichte(a: number): void {
    const { ctx, w, h, t } = this;
    const p = this.dichte;
    const solid = 1 - p;
    const cols = 11;
    const rows = 7;
    const X: number[] = [];
    const Y: number[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const u = c / (cols - 1);
        const v = r / (rows - 1);
        const sway = Math.sin(t * 1.4 + u * 6 + v * 2) * p * 14;
        this.warp(
          ((c + 0.5) / cols) * w + sway * (0.4 + p),
          ((r + 0.5) / rows) * h + Math.cos(t * 1.1 + v * 5 + u * 3) * p * 10,
        );
        X.push(this.wx);
        Y.push(this.wy);
      }
    }
    if (solid > 0.05) {
      ctx.beginPath();
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          if (c < cols - 1) {
            ctx.moveTo(X[i], Y[i]);
            ctx.lineTo(X[i + 1], Y[i + 1]);
          }
          if (r < rows - 1) {
            ctx.moveTo(X[i], Y[i]);
            ctx.lineTo(X[i + cols], Y[i + cols]);
          }
        }
      }
      this.line(slate(a * solid * 0.85), 1);
    }
    const size = 2 + solid * 2 + p * 3;
    for (let i = 0; i < X.length; i++) {
      this.dot(X[i], Y[i], size, p > 0.55 ? gold(a * (0.3 + p * 0.5)) : pale(a * (0.3 + p * 0.4)));
    }
    // Horizont: wandert mit der Dichte, die sieben Knoten liegen auf ihm
    const y = this.cy + (0.5 - p) * h * 0.86;
    ctx.setLineDash([4, 7]);
    ctx.beginPath();
    for (let x = 12; x <= w - 12; x += 16) {
      this.warp(x, y);
      if (x === 12) ctx.moveTo(this.wx, this.wy);
      else ctx.lineTo(this.wx, this.wy);
    }
    this.glow(a * 0.8, 1.1);
    ctx.setLineDash([]);
  }

  private drawImpuls(a: number): void {
    const { ctx, w, cx, cy, R, t } = this;
    const p = this.impuls;
    const [ox, oy] = this.impulsCentre();
    const x0 = cx + ox * R;
    const y0 = cy + oy * R;
    for (let i = 1; i <= 5; i++) {
      // 32: jede Schale in eigener Phase · 33: alle in derselben
      const phase = t * 1.6 + i * 0.7 * (1 - p);
      const r = R * (0.19 * i + p * 0.04) * (1 + Math.sin(phase) * (0.015 + p * 0.03));
      this.ringPath(x0, y0, r);
      if (i === 3) this.glow(a * (0.5 + p * 0.5), 1.6);
      else this.line(slate(a * (0.4 + p * 0.5)), 1.1);
    }
    // Beobachter: steht erst neben den Ringen, dann in ihrer Mitte
    const bx = cx + R * (0.98 + (ox - 0.98) * p);
    const by = cy + R * (0.52 + (oy - 0.52) * p);
    this.warp(bx, by);
    const ex = this.wx;
    const ey = this.wy;
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(x0, y0);
    this.line(pale(a * (1 - p) * 0.5), 1);
    ctx.setLineDash([]);
    this.dot(ex, ey, R * 0.06, gold(a * 0.14));
    this.dot(ex, ey, 6, gold(a));
    // laufende Welle wird zur stehenden
    const base = cy + Math.min(R * 1.02, this.h / 2 - 22);
    ctx.beginPath();
    for (let x = 0; x <= w; x += 4) {
      const run = Math.sin(x * 0.05 - t * 3);
      const stand = Math.sin(x * 0.045) * Math.sin(t * 2.2);
      this.warp(x, base + (run * (1 - p) + stand * p) * 15);
      if (x === 0) ctx.moveTo(this.wx, this.wy);
      else ctx.lineTo(this.wx, this.wy);
    }
    this.glow(a * 0.9, 1.5);
  }

  private drawKohaerenz(a: number): void {
    const { ctx, w, cy, R, t } = this;
    const f = this.noise;
    const k = 17 / w;
    const amp = R * 0.4;
    for (let v = 0; v < N; v++) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 4) {
        this.warp(x, cy + Math.sin(x * k + t * 1.5 + f * (v - 3) * 0.85) * amp * 0.55);
        if (x === 0) ctx.moveTo(this.wx, this.wy);
        else ctx.lineTo(this.wx, this.wy);
      }
      this.line(slate(a * 0.85), 1);
    }
    ctx.beginPath();
    for (let x = 0; x <= w; x += 3) {
      this.warp(x, cy + this.chorus(x) * amp);
      if (x === 0) ctx.moveTo(this.wx, this.wy);
      else ctx.lineTo(this.wx, this.wy);
    }
    this.glow(a, 2.4);
  }

  /** Stufe 7: alle Motive in einem Bild. Wächst mit jeder Antwort, schließt sich im Finale. */
  private drawSynthese(a: number): void {
    const { ctx, cx, cy, R, t } = this;
    const s = this.synth;
    const calm = this.harmony;

    // Zelle + Skala: ineinander liegende Ringe
    [0.74, 0.5, 0.3, 0.14].forEach((r, i) => {
      const breathe = 1 + Math.sin(t * 0.8 + i * 1.3 * (1 - calm)) * 0.014;
      this.ringPath(cx, cy, R * r * breathe);
      if (i === 0) this.line(slate(a * 0.8), 1.1);
      else this.glow(a * s * (0.25 + i * 0.12), 1.1);
    });

    // Kohärenz + 33. Impuls: sieben Stimmen als stehende Welle um das Ganze gelegt
    const lobes = (ang: number) => {
      let sum = 0;
      for (let v = 0; v < N; v++) sum += Math.sin(ang * N + t * 0.9 * (1 - this.fin) + (1 - calm) * (v - 3) * 0.9);
      return (sum / N) * 0.05 * (0.25 + s * 0.75) * (1 - this.fin + this.fin * Math.cos(t * 1.3));
    };
    this.ringPath(cx, cy, R * 0.98, lobes);
    this.glow(a * (0.25 + s * 0.75), 1.6);

    // Herz des Feldes
    const core = R * (0.2 + s * 0.5) * (1 + Math.sin(t * 0.8) * 0.04);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, core);
    g.addColorStop(0, gold(a * s * 0.32));
    g.addColorStop(1, gold(0));
    ctx.fillStyle = g;
    ctx.fillRect(cx - core, cy - core, core * 2, core * 2);
  }

  /** Namen der sieben Stufen an ihren Knoten, dunkel hinterlegt, damit sie über den Linien lesbar bleiben. */
  private drawLabels(a: number, px: number[], py: number[]): void {
    const { ctx, cx, cy, R } = this;
    ctx.font = `480 ${Math.max(10, Math.min(13, R * 0.075))}px "Outfit Variable", system-ui, sans-serif`;
    ctx.textBaseline = "middle";
    ctx.lineWidth = 4;
    ctx.strokeStyle = `rgba(10,12,16,${a * 0.9})`;
    for (let i = 0; i < N; i++) {
      const dx = px[i] - cx;
      const dy = py[i] - cy;
      const d = Math.hypot(dx, dy) || 1;
      const upright = Math.abs(dx) < d * 0.25;
      const lx = px[i] + (dx / d) * 16;
      const ly = py[i] + (dy / d) * 16 + (upright ? (dy < 0 ? -6 : 6) : 0);
      ctx.textAlign = upright ? "center" : dx > 0 ? "left" : "right";
      ctx.strokeText(STAGES[i].label, lx, ly);
      ctx.fillStyle = this.input.seen[i] ? gold(a * 0.95) : pale(a * 0.5);
      ctx.fillText(STAGES[i].label, lx, ly);
    }
  }

  private starOrder(step: number): number[] {
    const out = [0];
    for (let i = 1; i <= N; i++) out.push((out[i - 1] + step) % N);
    return out;
  }

  private drawEdges(px: number[], py: number[]): void {
    const ctx = this.ctx;
    if (this.eRing > 0.01) {
      ctx.beginPath();
      ctx.moveTo(px[0], py[0]);
      for (let i = 1; i <= N; i++) ctx.lineTo(px[i % N], py[i % N]);
      this.glow(this.eRing * 0.8, 1.2);
    }
    if (this.ePyr > 0.01) {
      ctx.beginPath();
      for (const [f, t] of PYRAMID_EDGES) {
        ctx.moveTo(px[f], py[f]);
        ctx.lineTo(px[t], py[t]);
      }
      this.glow(this.ePyr * 0.75, 1.3);
    }
    if (this.eStar2 > 0.01 && this.star2Len > 0.01) {
      const o = this.starOrder(2);
      ctx.beginPath();
      ctx.moveTo(px[o[0]], py[o[0]]);
      for (let k = 0; k < N; k++) {
        const part = Math.min(1, this.star2Len - k);
        if (part <= 0) break;
        const f = o[k];
        const t = o[k + 1];
        ctx.lineTo(px[f] + (px[t] - px[f]) * part, py[f] + (py[t] - py[f]) * part);
      }
      this.glow(this.eStar2, 1.4);
    }
    if (this.eStar3 > 0.01) {
      const o = this.starOrder(3);
      ctx.beginPath();
      ctx.moveTo(px[o[0]], py[o[0]]);
      for (let k = 1; k <= N; k++) ctx.lineTo(px[o[k]], py[o[k]]);
      this.glow(this.eStar3 * 0.7, 1);
    }
  }

  /** Goldene Punkte = Information, die entlang der Kanten wandert. */
  private drawCouriers(px: number[], py: number[]): void {
    const org = this.layer[3];
    const fin = this.layer[6] * this.fin;
    if (org < 0.01 && fin < 0.01) return;
    const star = this.starOrder(2);
    for (const c of this.couriers) {
      if (org > 0.01) {
        const [f, t] = c.ring ? [c.edge, (c.edge + 1) % N] : PYRAMID_EDGES[c.edge];
        const a = org * (c.ring ? this.org : 1 - this.org * 0.85);
        if (a > 0.02) this.dot(px[f] + (px[t] - px[f]) * c.t, py[f] + (py[t] - py[f]) * c.t, 3.4, gold(a));
      }
      if (fin > 0.01 && c.ring) {
        const f = star[c.edge];
        const t = star[c.edge + 1];
        this.dot(px[f] + (px[t] - px[f]) * c.t, py[f] + (py[t] - py[f]) * c.t, 2.8, gold(fin));
      }
    }
  }

  private drawNodes(px: number[], py: number[]): void {
    const s = this.input;
    const L = this.layer;
    for (let i = 0; i < N; i++) {
      // Spitze der Pyramide ist golden, solange sie herrscht; im Finale leuchtet, was besucht wurde
      const apex = L[3] * (i === 0 ? Math.max(0, 1 - this.org * 1.8) : 0);
      const seen = L[6] * (s.seen[i] ? 1 : 0);
      const warm = Math.min(1, apex + seen + L[5] * 0.6 + L[0] * 0.5);
      const r = this.nodeSize * (1 + apex * 0.45 + (L[6] > 0.5 && i === 6 ? Math.sin(this.t * 2) * 0.12 : 0));
      this.dot(px[i], py[i], r * 3.2, gold(0.05 + warm * 0.09));
      this.dot(px[i], py[i], r, warm > 0.5 ? gold(0.75 + warm * 0.25) : pale(0.92));
    }
    if (L[6] > 0.01) this.drawLabels(L[6], px, py);
  }
}
