import type { DebtComparison, LeakSummary, Projection } from '../lib/finance';
import { dateIn, duration, euro, euroCents, num } from '../lib/format';
import type { DebtInput, FreedomInput } from '../lib/types';
import { Segmented, SliderField, Stat } from './controls';
import { ProjectionChart } from './ProjectionChart';

interface Props {
  freedom: FreedomInput;
  debt: DebtInput;
  leaks: LeakSummary;
  cmp: DebtComparison;
  projection: Projection;
  onChange: (p: Partial<FreedomInput>) => void;
}

export function FreedomSim({ freedom, debt, leaks, cmp, projection, onChange }: Props) {
  const { freedomMonthPlan: fPlan, freedomMonthBase: fBase } = projection;
  const debtActive = cmp.hasDebt && Number.isFinite(cmp.offensive.months);
  const toInvestNow = leaks.freed - (cmp.hasDebt ? cmp.fromLeaks : 0);
  const afterPayoff = debt.payment + debt.extra + (cmp.hasDebt ? cmp.fromLeaks : 0);
  const gained = fPlan !== null && fBase !== null ? fBase - fPlan : null;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start">
      <section className="panel flex flex-col gap-4 p-4" aria-label="Annahmen">
        <SliderField
          id="f-goal"
          label="Freiheits-Ziel pro Monat"
          value={freedom.goalMonthly}
          onChange={(v) => onChange({ goalMonthly: v })}
          min={500}
          max={freedom.goalMonthly > 8000 ? 30000 : 8000}
          step={50}
          hardMax={100000}
          unit="€"
          hint="In heutiger Kaufkraft. So viel soll dein Vermögen jeden Monat abwerfen."
        />
        <SliderField
          id="f-savings"
          label="Sparrate pro Monat"
          value={freedom.savings}
          onChange={(v) => onChange({ savings: v })}
          min={0}
          max={freedom.savings > 3000 ? 15000 : 3000}
          step={25}
          hardMax={100000}
          unit="€"
        />
        <SliderField
          id="f-start"
          label="Startkapital"
          value={freedom.startCapital}
          onChange={(v) => onChange({ startCapital: v })}
          min={0}
          max={freedom.startCapital > 250000 ? 2500000 : 250000}
          step={freedom.startCapital > 250000 ? 10000 : 1000}
          hardMax={100000000}
          unit="€"
          tone="neutral"
        />
        <SliderField
          id="f-return"
          label="Rendite p. a."
          value={freedom.returnPct}
          onChange={(v) => onChange({ returnPct: v })}
          min={0}
          max={12}
          step={0.1}
          hardMax={15}
          digits={1}
          unit="%"
          tone="emerald"
        />
        <SliderField
          id="f-inflation"
          label="Inflation p. a."
          value={freedom.inflationPct}
          onChange={(v) => onChange({ inflationPct: v })}
          min={0}
          max={8}
          step={0.1}
          hardMax={10}
          digits={1}
          unit="%"
          tone="amber"
        />
        <SliderField
          id="f-swr"
          label="Entnahmerate p. a."
          value={freedom.withdrawalPct}
          onChange={(v) => onChange({ withdrawalPct: v })}
          min={2}
          max={6}
          step={0.1}
          hardMax={10}
          digits={1}
          unit="%"
          tone="neutral"
          hint={`Ziel-Kapital = ${euro(freedom.goalMonthly)} × 12 ÷ ${num(freedom.withdrawalPct, 1)} % = ${euro(projection.targetToday)}`}
        />
        <SliderField
          id="f-horizon"
          label="Horizont"
          value={freedom.horizonYears}
          onChange={(v) => onChange({ horizonYears: Math.round(v) })}
          min={10}
          max={60}
          step={1}
          unit="J"
          tone="neutral"
        />
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-fg">
          <input
            id="f-reinvest"
            type="checkbox"
            className="size-5 accent-lime"
            checked={freedom.reinvestPayment}
            onChange={(e) => onChange({ reinvestPayment: e.target.checked })}
          />
          Kreditrate nach der Tilgung weiter investieren
        </label>
      </section>

      <div className="flex flex-col gap-4">
        <div className="panel grid gap-5 border-l-2 !border-l-lime p-4 sm:grid-cols-[1.3fr_1fr_1fr]">
          <Stat
            label="Freedom Date"
            value={fPlan !== null ? dateIn(fPlan) : `nach ${new Date().getFullYear() + freedom.horizonYears}`}
            tone={fPlan !== null ? 'lime' : 'amber'}
            size="lg"
            sub={
              fPlan !== null
                ? `in ${duration(fPlan)}`
                : 'Im gewählten Horizont nicht erreicht. Erhöhe Sparrate oder Horizont.'
            }
          />
          <Stat
            label="Vorsprung durch den Plan"
            value={gained !== null ? duration(gained) : fPlan !== null ? `> ${duration(freedom.horizonYears * 12 - fPlan)}` : '–'}
            tone="emerald"
            sub={fBase !== null ? `Status quo: ${dateIn(fBase, true)}` : 'Status quo erreicht das Ziel im Horizont nicht'}
          />
          <Stat label="Ziel-Kapital heute" value={euro(projection.targetToday)} tone="amber" sub={`bei ${num(freedom.withdrawalPct, 1)} % Entnahme`} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label="Darstellung der Werte"
            value={freedom.view}
            onChange={(v) => onChange({ view: v })}
            options={[
              { value: 'real', label: 'Real' },
              { value: 'nominal', label: 'Nominal' },
            ]}
          />
          <p className="max-w-md text-xs leading-relaxed text-dim">
            {freedom.view === 'real'
              ? `Real: alle Werte in heutiger Kaufkraft, ${num(freedom.inflationPct, 1)} % Inflation herausgerechnet.`
              : `Nominal: Euro-Beträge der jeweiligen Zeit. Das Ziel steigt mit ${num(freedom.inflationPct, 1)} % Inflation.`}
          </p>
        </div>

        <ProjectionChart projection={projection} view={freedom.view} withdrawalPct={freedom.withdrawalPct} />

        <section className="panel p-4" aria-label="Woher das Geld kommt">
          <h3 className="label mb-3">Was jeden Monat ins Depot fließt</h3>
          <dl className="num grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm">
            <dt className="text-dim">Sparrate</dt>
            <dd className="text-right">{euroCents(freedom.savings)}</dd>
            <dt className="text-dim">
              Abo-Cashflow aus 01
              {debtActive && cmp.fromLeaks > 0 ? ` (${euroCents(cmp.fromLeaks)} gehen erst in die Tilgung)` : ''}
            </dt>
            <dd className="text-right text-lime">+{euroCents(toInvestNow)}</dd>
            {debtActive ? (
              <>
                <dt className="text-dim">
                  Ab {dateIn(cmp.offensive.months, true)}: frei gewordene Rate aus 02
                  {freedom.reinvestPayment ? '' : ' (nicht investiert)'}
                </dt>
                <dd className={`text-right ${freedom.reinvestPayment ? 'text-emerald' : 'text-dim line-through'}`}>
                  +{euroCents(afterPayoff)}
                </dd>
              </>
            ) : null}
          </dl>
          <p className="mt-3 border-t border-line pt-3 text-xs leading-relaxed text-dim">
            Annahmen: Sparrate und Abo-Cashflow steigen mit der Inflation, die Kreditrate bleibt nominal fest. Rendite
            konstant, ohne Steuern und Kosten. Status quo = nur die Sparrate, alle Abos laufen weiter, Standard-Tilgung.
          </p>
        </section>
      </div>
    </div>
  );
}
