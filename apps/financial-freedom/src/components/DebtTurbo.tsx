import { useEffect, useMemo, useRef, useState } from 'react';
import type { Amortization, DebtComparison } from '../lib/finance';
import { dateIn, duration, euro, euroCents, euroShort, num } from '../lib/format';
import type { DebtInput } from '../lib/types';
import { SliderField, Stat } from './controls';

interface Props {
  debt: DebtInput;
  cmp: DebtComparison;
  freed: number;
  onChange: (p: Partial<DebtInput>) => void;
}

const H = 220;
const PAD = { l: 8, r: 8, t: 14, b: 26 };

function pathFor(a: Amortization, xMax: number, yMax: number, W: number): string {
  const n = Math.min(a.balances.length - 1, xMax);
  let d = '';
  for (let m = 0; m <= n; m++) {
    const x = PAD.l + (m / xMax) * (W - PAD.l - PAD.r);
    const y = PAD.t + (1 - (a.balances[m] ?? 0) / yMax) * (H - PAD.t - PAD.b);
    d += `${m === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

function BalanceChart({ cmp, balance }: { cmp: DebtComparison; balance: number }) {
  // Breite messen statt skalieren: so bleibt die Schrift auf dem Handy lesbar
  const boxRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(240, Math.round(el.clientWidth))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const geo = useMemo(() => {
    const finite = [cmp.standard.months, cmp.offensive.months].filter(Number.isFinite);
    if (finite.length === 0 || balance <= 0) return null;
    const xMax = Math.max(12, ...finite);
    const yMax = balance;
    const x = (m: number) => PAD.l + (m / xMax) * (W - PAD.l - PAD.r);
    const yearStep = xMax > 360 ? 120 : xMax > 120 ? 60 : xMax > 48 ? 24 : 12;
    const ticks: number[] = [];
    for (let m = yearStep; m < xMax; m += yearStep) ticks.push(m);
    return {
      xMax,
      x,
      ticks,
      std: Number.isFinite(cmp.standard.months) ? pathFor(cmp.standard, xMax, yMax, W) : null,
      off: Number.isFinite(cmp.offensive.months) ? pathFor(cmp.offensive, xMax, yMax, W) : null,
    };
  }, [cmp, balance, W]);

  if (!geo) return null;
  const base = H - PAD.b;
  return (
    <figure className="panel p-3 sm:p-4">
      <figcaption className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span className="label">Restschuld über die Zeit</span>
        <span className="num flex gap-4 text-xs">
          <span className="text-dim">
            <i className="mr-1.5 inline-block h-0.5 w-4 bg-dim align-middle" />
            Standard
          </span>
          <span className="text-lime">
            <i className="mr-1.5 inline-block h-0.5 w-4 bg-lime align-middle" />
            Offensiv
          </span>
        </span>
      </figcaption>
      <div ref={boxRef}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        className="block max-w-full"
        role="img"
        aria-label={`Restschuld: Standard schuldenfrei nach ${duration(cmp.standard.months)}, offensiv nach ${duration(cmp.offensive.months)}.`}
      >
        <defs>
          <linearGradient id="offFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c4f73c" stopOpacity="0.22" />
            <stop offset="1" stopColor="#c4f73c" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.5, 1].map((f) => {
          const y = PAD.t + (1 - f) * (base - PAD.t);
          return (
            <g key={f}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y} y2={y} stroke="#222a2b" strokeWidth="1" />
              <text x={PAD.l + 2} y={y - 4} fill="#94a19c" fontSize="11" className="num">
                {euroShort(balance * f)}
              </text>
            </g>
          );
        })}
        <line x1={PAD.l} x2={W - PAD.r} y1={base} y2={base} stroke="#344143" strokeWidth="1" />
        {geo.ticks.map((m) => (
          <g key={m}>
            <line x1={geo.x(m)} x2={geo.x(m)} y1={base} y2={base + 4} stroke="#344143" />
            <text x={geo.x(m)} y={H - 6} fill="#94a19c" fontSize="11" textAnchor="middle" className="num">
              {m / 12} J
            </text>
          </g>
        ))}
        {geo.std ? (
          <path d={geo.std} fill="none" stroke="#94a19c" strokeWidth="1.5" strokeDasharray="5 4" />
        ) : null}
        {geo.off ? (
          <>
            <path
              d={`${geo.off}L${geo.x(cmp.offensive.months).toFixed(1)} ${base}L${PAD.l} ${base}Z`}
              fill="url(#offFill)"
            />
            <path d={geo.off} fill="none" stroke="#c4f73c" strokeWidth="2" strokeLinejoin="round" />
            <circle cx={geo.x(cmp.offensive.months)} cy={base} r="4" fill="#c4f73c" />
          </>
        ) : null}
        {geo.std ? <circle cx={geo.x(cmp.standard.months)} cy={base} r="3.5" fill="#090b0c" stroke="#94a19c" strokeWidth="1.5" /> : null}
      </svg>
      </div>
    </figure>
  );
}

export function DebtTurbo({ debt, cmp, freed, onChange }: Props) {
  const minPayment = (debt.balance * debt.ratePct) / 100 / 12;
  const stdOk = Number.isFinite(cmp.standard.months);
  const offOk = Number.isFinite(cmp.offensive.months);
  const boosted = cmp.offensivePayment > debt.payment + 0.005;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start">
      <section className="panel flex flex-col gap-4 p-4" aria-label="Kredit-Eingaben">
        <SliderField
          id="debt-balance"
          label="Restschuld"
          value={debt.balance}
          onChange={(v) => onChange({ balance: v })}
          min={0}
          max={debt.balance > 100000 ? 1000000 : 100000}
          step={debt.balance > 100000 ? 5000 : 500}
          hardMax={10000000}
          unit="€"
          tone="amber"
        />
        <SliderField
          id="debt-rate"
          label="Sollzins p. a."
          value={debt.ratePct}
          onChange={(v) => onChange({ ratePct: v })}
          min={0}
          max={20}
          step={0.05}
          hardMax={30}
          digits={2}
          unit="%"
          tone="amber"
        />
        <SliderField
          id="debt-payment"
          label="Monatsrate"
          value={debt.payment}
          onChange={(v) => onChange({ payment: v })}
          min={0}
          max={debt.payment > 3000 ? 10000 : 3000}
          step={10}
          hardMax={100000}
          unit="€"
          tone="neutral"
        />
        <SliderField
          id="debt-extra"
          label="Sondertilgung pro Monat"
          value={debt.extra}
          onChange={(v) => onChange({ extra: v })}
          min={0}
          max={debt.extra > 2000 ? 10000 : 2000}
          step={10}
          hardMax={100000}
          unit="€"
        />
        <SliderField
          id="debt-tap"
          label="Abo-Cashflow anzapfen"
          value={debt.tapPct}
          onChange={(v) => onChange({ tapPct: v })}
          min={0}
          max={100}
          step={5}
          unit="%"
          hint={
            freed > 0 ? (
              <>
                <span className="num text-lime">{euroCents(cmp.fromLeaks)}</span> von{' '}
                <span className="num">{euroCents(freed)}</span> frei gewordenem Cashflow aus Modul 01 fließen in die
                Tilgung.
              </>
            ) : (
              'In Modul 01 ist noch kein Cashflow frei. Kündige oder kürze dort einen Posten.'
            )
          }
        />
      </section>

      <div className="flex flex-col gap-4">
        {!cmp.hasDebt ? (
          <p className="panel border-l-2 !border-l-lime p-4 text-sm text-fg">
            Keine Restschuld eingetragen. Der gesamte freie Cashflow fließt in Modul 03.
          </p>
        ) : null}
        {cmp.hasDebt && !offOk ? (
          <p role="alert" className="panel border-l-2 !border-l-coral p-4 text-sm text-fg">
            Die Rate deckt die Zinsen nicht. Bei {num(debt.ratePct, 2)} % fallen im ersten Monat{' '}
            <span className="num text-coral">{euroCents(minPayment)}</span> Zinsen an. Erhöhe Rate oder Sondertilgung
            über diesen Betrag.
          </p>
        ) : null}
        {cmp.hasDebt && offOk && !stdOk ? (
          <p role="status" className="panel border-l-2 !border-l-amber p-4 text-sm text-fg">
            Mit der Standard-Rate allein wächst die Schuld: Sie liegt unter den Monatszinsen von{' '}
            <span className="num text-amber">{euroCents(minPayment)}</span>. Erst die Offensiv-Rate tilgt.
          </p>
        ) : null}

        {cmp.hasDebt && offOk ? (
          <>
            <div className="panel grid grid-cols-1 gap-5 border-l-2 !border-l-lime p-4 sm:grid-cols-2">
              <Stat
                label="Zinsen gespart"
                value={stdOk ? euro(cmp.interestSaved) : '–'}
                tone="lime"
                size="lg"
                sub={
                  stdOk
                    ? `${euro(cmp.offensive.totalInterest)} statt ${euro(cmp.standard.totalInterest)} Zinsen`
                    : `${euro(cmp.offensive.totalInterest)} Zinsen im Offensiv-Verlauf`
                }
              />
              <Stat
                label="Früher schuldenfrei"
                value={stdOk ? duration(cmp.monthsSaved) : '–'}
                tone="emerald"
                size="lg"
                sub={`Schuldenfrei im ${dateIn(cmp.offensive.months)}`}
              />
            </div>

            <div className="panel overflow-x-auto">
              <table className="num w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-left">
                    <th className="label px-3 py-2.5 font-normal sm:px-4">Verlauf</th>
                    <th className="label px-3 py-2.5 text-right font-normal sm:px-4">Standard</th>
                    <th className="label px-3 py-2.5 text-right font-normal !text-lime sm:px-4">Offensiv</th>
                  </tr>
                </thead>
                <tbody className="[&_td]:px-3 [&_td]:py-2 sm:[&_td]:px-4 [&_tr]:border-b [&_tr]:border-line [&_tr:last-child]:border-b-0">
                  <tr>
                    <td className="text-dim">Rate / Monat</td>
                    <td className="text-right">{euroCents(debt.payment)}</td>
                    <td className="text-right text-lime">{euroCents(cmp.offensivePayment)}</td>
                  </tr>
                  <tr>
                    <td className="text-dim">Laufzeit</td>
                    <td className="text-right">{duration(cmp.standard.months)}</td>
                    <td className="text-right text-lime">{duration(cmp.offensive.months)}</td>
                  </tr>
                  <tr>
                    <td className="text-dim">Schuldenfrei</td>
                    <td className="text-right">{dateIn(cmp.standard.months, true)}</td>
                    <td className="text-right text-lime">{dateIn(cmp.offensive.months, true)}</td>
                  </tr>
                  <tr>
                    <td className="text-dim">Zinsen gesamt</td>
                    <td className="text-right">{euro(cmp.standard.totalInterest)}</td>
                    <td className="text-right text-lime">{euro(cmp.offensive.totalInterest)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            {!boosted ? (
              <p className="text-sm text-dim">
                Beide Verläufe sind gleich. Stell eine Sondertilgung ein oder mach in Modul 01 Cashflow frei.
              </p>
            ) : null}
            <BalanceChart cmp={cmp} balance={debt.balance} />
          </>
        ) : null}
      </div>
    </div>
  );
}
