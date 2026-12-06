import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Projection } from '../lib/finance';
import { dateIn, euro, euroShort } from '../lib/format';

interface Props {
  projection: Projection;
  view: 'real' | 'nominal';
  withdrawalPct: number;
}

interface Series {
  plan: number[];
  base: number[];
  target: number[];
  yMax: number;
}

const C = {
  ink: '#090b0c',
  line: '#222a2b',
  edge: '#344143',
  fg: '#e8eeea',
  dim: '#94a19c',
  lime: '#c4f73c',
  emerald: '#34e3a1',
  amber: '#ffb44a',
};
const MONO = "'JetBrains Mono Variable', ui-monospace, Consolas, monospace";
const PAD = { l: 4, r: 10, t: 26, b: 26 };
const TWEEN_MS = 260;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

function niceStep(max: number, count: number): number {
  const raw = max / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
}

function mix(from: Series, to: Series, t: number): Series {
  const pick = (a: number[], b: number[]) => b.map((v, i) => lerp(a[i] ?? a[a.length - 1] ?? v, v, t));
  return {
    plan: pick(from.plan, to.plan),
    base: pick(from.base, to.base),
    target: pick(from.target, to.target),
    yMax: lerp(from.yMax, to.yMax, t),
  };
}

/**
 * Vermögens-Projektion auf Canvas. Wertänderungen werden über requestAnimationFrame
 * weich überblendet; gezeichnet wird nur, solange sich etwas bewegt.
 */
export function ProjectionChart({ projection, view, withdrawalPct }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  const { points, freedomMonthPlan, payoffMonth } = projection;
  const years = points.length - 1;

  const target = useMemo<Series>(() => {
    const d = (v: number, level: number) => (view === 'real' ? v / level : v);
    const plan = points.map((p) => d(p.plan, p.priceLevel));
    const base = points.map((p) => d(p.base, p.priceLevel));
    const tgt = points.map((p) => d(p.target, p.priceLevel));
    const top = Math.max(1, ...plan, ...base);
    const tgtTop = Math.max(...tgt);
    // die Ziel-Linie darf die Skala strecken, aber die Kurve nicht plattdrücken
    const yMax = Math.max(top, Math.min(tgtTop, top * 1.3)) * 1.1;
    return { plan, base, target: tgt, yMax };
  }, [points, view]);

  const anim = useRef<{ from: Series; to: Series; start: number; cur: Series }>({
    from: target,
    to: target,
    start: 0,
    cur: target,
  });
  const raf = useRef(0);
  const hoverRef = useRef<number | null>(null);
  const meta = useRef({ years, freedomMonthPlan, payoffMonth });
  meta.current = { years, freedomMonthPlan, payoffMonth };

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const s = anim.current.cur;
    const m = meta.current;
    const n = s.plan.length - 1;
    if (n < 1) return;
    const x0 = PAD.l;
    const x1 = w - PAD.r;
    const y0 = h - PAD.b;
    const y1 = PAD.t;
    const X = (yr: number) => x0 + (yr / n) * (x1 - x0);
    const Y = (v: number) => y0 - (Math.min(v, s.yMax) / s.yMax) * (y0 - y1);

    // Raster und Y-Beschriftung
    ctx.font = `11px ${MONO}`;
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = 1;
    const step = niceStep(s.yMax, 4);
    for (let v = step; v < s.yMax; v += step) {
      const y = Math.round(Y(v)) + 0.5;
      ctx.strokeStyle = C.line;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
      ctx.fillStyle = C.dim;
      ctx.textAlign = 'left';
      ctx.fillText(euroShort(v), x0 + 2, y - 3);
    }
    ctx.strokeStyle = C.edge;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + 0.5);
    ctx.lineTo(x1, y0 + 0.5);
    ctx.stroke();

    // X-Achse in Kalenderjahren
    const thisYear = new Date().getFullYear();
    const per = w < 480 ? 10 : 5;
    ctx.textBaseline = 'top';
    ctx.fillStyle = C.dim;
    for (let yr = 0; yr <= n; yr += per) {
      const x = X(yr);
      ctx.textAlign = yr === 0 ? 'left' : yr === n ? 'right' : 'center';
      ctx.fillText(yr === 0 ? 'heute' : String(thisYear + yr), x, y0 + 7);
      ctx.beginPath();
      ctx.moveTo(Math.round(x) + 0.5, y0);
      ctx.lineTo(Math.round(x) + 0.5, y0 + 4);
      ctx.stroke();
    }

    const trace = (arr: number[]) => {
      ctx.beginPath();
      arr.forEach((v, i) => (i === 0 ? ctx.moveTo(X(i), Y(v)) : ctx.lineTo(X(i), Y(v))));
    };

    // Fläche unter dem Plan
    const grad = ctx.createLinearGradient(0, y1, 0, y0);
    grad.addColorStop(0, 'rgba(196,247,60,0.26)');
    grad.addColorStop(1, 'rgba(196,247,60,0)');
    trace(s.plan);
    ctx.lineTo(X(n), y0);
    ctx.lineTo(X(0), y0);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Ziel-Kapital
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y1 - 2, x1 - x0, y0 - y1 + 2);
    ctx.clip();
    ctx.setLineDash([2, 5]);
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    s.target.forEach((v, i) => {
      const y = y0 - (v / s.yMax) * (y0 - y1);
      if (i === 0) ctx.moveTo(X(i), y);
      else ctx.lineTo(X(i), y);
    });
    ctx.stroke();
    ctx.restore();

    // Status quo
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = C.dim;
    ctx.lineWidth = 1.5;
    trace(s.base);
    ctx.stroke();
    ctx.setLineDash([]);

    // Plan
    ctx.strokeStyle = C.lime;
    ctx.lineWidth = 2.25;
    ctx.lineJoin = 'round';
    trace(s.plan);
    ctx.stroke();

    const valueAt = (arr: number[], yr: number) => {
      const i = Math.min(n - 1, Math.max(0, Math.floor(yr)));
      return lerp(arr[i] ?? 0, arr[i + 1] ?? arr[i] ?? 0, yr - i);
    };

    // Schuldenfrei-Marke
    if (m.payoffMonth !== null && m.payoffMonth > 0 && m.payoffMonth / 12 <= n) {
      const x = Math.round(X(m.payoffMonth / 12)) + 0.5;
      ctx.strokeStyle = C.emerald;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y0 - 14);
      ctx.stroke();
      ctx.fillStyle = C.emerald;
      ctx.textBaseline = 'bottom';
      ctx.textAlign = x > w - 110 ? 'right' : 'left';
      ctx.fillText('schuldenfrei', x + (x > w - 110 ? -5 : 5), y0 - 3);
    }

    // Freedom Date
    if (m.freedomMonthPlan !== null && m.freedomMonthPlan / 12 <= n) {
      const yr = m.freedomMonthPlan / 12;
      const x = Math.round(X(yr)) + 0.5;
      ctx.strokeStyle = C.lime;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x, y1 - 8);
      ctx.lineTo(x, y0);
      ctx.stroke();
      ctx.setLineDash([]);
      const py = Y(valueAt(s.plan, yr));
      ctx.fillStyle = C.ink;
      ctx.strokeStyle = C.lime;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, py, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = C.lime;
      ctx.font = `600 11px ${MONO}`;
      ctx.textBaseline = 'top';
      const right = x > w * 0.6;
      ctx.textAlign = right ? 'right' : 'left';
      ctx.fillText(`FREEDOM ${dateIn(m.freedomMonthPlan, true).toUpperCase()}`, x + (right ? -6 : 6), 2);
      ctx.font = `11px ${MONO}`;
    }

    // Fadenkreuz
    const hv = hoverRef.current;
    if (hv !== null && hv <= n) {
      const x = Math.round(X(hv)) + 0.5;
      ctx.strokeStyle = C.fg;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y1 - 4);
      ctx.lineTo(x, y0);
      ctx.stroke();
      const py = Math.round(Y(s.plan[hv] ?? 0)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(x0, py);
      ctx.lineTo(x1, py);
      ctx.stroke();
      ctx.globalAlpha = 1;
      const dot = (v: number, color: string) => {
        ctx.fillStyle = color;
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, Y(v), 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      };
      dot(s.base[hv] ?? 0, C.dim);
      dot(s.plan[hv] ?? 0, C.lime);
    }
  }, []);

  // Überblenden zum neuen Zielzustand
  useEffect(() => {
    const a = anim.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    a.from = a.cur;
    a.to = target;
    a.start = performance.now();
    cancelAnimationFrame(raf.current);
    if (reduced) {
      a.cur = target;
      draw();
      return;
    }
    const tick = (now: number) => {
      const t = Math.min(1, (now - a.start) / TWEEN_MS);
      a.cur = mix(a.from, a.to, ease(t));
      draw();
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target, draw]);

  // Marken und Fadenkreuz ohne Tween neu zeichnen
  useEffect(() => {
    hoverRef.current = hover;
    draw();
  }, [hover, freedomMonthPlan, payoffMonth, draw]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => draw());
    ro.observe(el);
    // die Schrift kann nach dem ersten Zeichnen fertig laden
    void document.fonts?.ready.then(() => draw());
    return () => ro.disconnect();
  }, [draw]);

  const pick = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const f = (clientX - rect.left - PAD.l) / (rect.width - PAD.l - PAD.r);
    setHover(Math.min(years, Math.max(0, Math.round(f * years))));
  };

  const shown = Math.min(hover ?? years, years);
  const pt = points[shown];
  const level = view === 'real' ? (pt?.priceLevel ?? 1) : 1;
  const plan = (pt?.plan ?? 0) / level;
  const base = (pt?.base ?? 0) / level;
  const need = (pt?.target ?? 0) / level;
  const income = (plan * withdrawalPct) / 100 / 12;
  const thisYear = new Date().getFullYear();

  return (
    <figure className="panel p-3 sm:p-4">
      <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-x-5 gap-y-1">
        <span className="label">
          Vermögen · {view === 'real' ? 'in heutiger Kaufkraft' : 'nominal'}
        </span>
        <span className="num flex flex-wrap gap-x-4 gap-y-1 text-xs">
          <span className="text-lime">
            <i className="mr-1.5 inline-block h-0.5 w-4 bg-lime align-middle" />
            Plan
          </span>
          <span className="text-dim">
            <i className="mr-1.5 inline-block h-0 w-4 border-t-2 border-dashed border-dim align-middle" />
            Status quo
          </span>
          <span className="text-amber">
            <i className="mr-1.5 inline-block h-0 w-4 border-t-2 border-dotted border-amber align-middle" />
            Ziel-Kapital
          </span>
        </span>
      </figcaption>

      <dl
        aria-live="off"
        className="num mb-2 grid grid-cols-2 gap-x-4 gap-y-2 border-y border-line py-2.5 text-sm sm:grid-cols-5"
      >
        <div>
          <dt className="label">Jahr</dt>
          <dd className="text-fg">
            {shown === 0 ? 'heute' : `${thisYear + shown} · +${shown} J`}
          </dd>
        </div>
        <div>
          <dt className="label">Plan</dt>
          <dd className="text-lime">{euro(plan)}</dd>
        </div>
        <div>
          <dt className="label">Status quo</dt>
          <dd className="text-fg">{euro(base)}</dd>
        </div>
        <div>
          <dt className="label">Ziel-Kapital</dt>
          <dd className="text-amber">{euro(need)}</dd>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <dt className="label">Entnahme / Monat</dt>
          <dd className={plan >= need ? 'text-lime' : 'text-fg'}>
            {euro(income)}
          </dd>
        </div>
      </dl>

      <div ref={wrapRef} className="relative h-72 sm:h-96">
        <canvas
          ref={canvasRef}
          className="absolute inset-0 size-full cursor-crosshair touch-pan-y rounded-sm"
          role="img"
          tabIndex={0}
          aria-label={`Vermögens-Projektion über ${years} Jahre. Mit Plan am Ende ${euro(
            (points[years]?.plan ?? 0) / (view === 'real' ? (points[years]?.priceLevel ?? 1) : 1),
          )}. Pfeiltasten links und rechts wählen ein Jahr.`}
          onPointerMove={(e) => pick(e.clientX)}
          onPointerDown={(e) => pick(e.clientX)}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse') setHover(null);
          }}
          onBlur={() => setHover(null)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault();
              const d = e.key === 'ArrowLeft' ? -1 : 1;
              setHover((h) => Math.min(years, Math.max(0, (h ?? years) + d)));
            } else if (e.key === 'Escape') {
              setHover(null);
            }
          }}
        />
      </div>
      <p className="mt-2 text-xs text-dim">
        Fahr mit Maus oder Finger über das Chart, um die Werte eines Jahres abzulesen.
      </p>
    </figure>
  );
}
