import { useState, type CSSProperties, type FormEvent } from 'react';
import { monthlyGross, monthlyRemaining, type LeakSummary } from '../lib/finance';
import { euro, euroCents, num } from '../lib/format';
import { CATEGORIES, CATEGORY_LABEL, itemFromPreset, newId, PRESETS } from '../lib/presets';
import type { Category, Cycle, LeakItem } from '../lib/types';
import { NumberInput, Stat, Switch } from './controls';

interface Props {
  items: LeakItem[];
  summary: LeakSummary;
  returnPct: number;
  toDebt: number;
  toInvest: number;
  onChange: (items: LeakItem[]) => void;
}

export function LeakScanner({ items, summary, returnPct, toDebt, toInvest, onChange }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState(9.99);
  const [cycle, setCycle] = useState<Cycle>('monthly');
  const [category, setCategory] = useState<Category>('sonstiges');

  const patch = (id: string, p: Partial<LeakItem>) =>
    onChange(items.map((it) => (it.id === id ? { ...it, ...p } : it)));
  const remove = (id: string) => onChange(items.filter((it) => it.id !== id));

  const used = new Set(items.map((it) => it.name));
  const freePresets = PRESETS.filter((p) => !used.has(p.name));

  const add = (e: FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean || amount <= 0) return;
    onChange([...items, { id: newId(), name: clean.slice(0, 60), category, amount, cycle, active: true, cutPct: 0 }]);
    setName('');
  };

  const maxGross = Math.max(1, ...items.map(monthlyGross));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="contents">
        <section className="panel order-1 lg:col-start-1 lg:row-start-1" aria-label="Abos und Fixkosten">
          <header className="flex items-baseline justify-between gap-3 border-b border-line px-3 py-2.5 sm:px-4">
            <h3 className="label">Posten · {items.length}</h3>
            <span className="label hidden sm:inline">Schalter aus = gekündigt</span>
          </header>
          {items.length === 0 ? (
            <p className="px-4 py-8 text-sm text-dim">
              Noch keine Posten. Füge unten ein Preset hinzu oder trage einen eigenen Posten ein.
            </p>
          ) : (
            <ul>
              {items.map((it) => {
                const gross = monthlyGross(it);
                const rest = monthlyRemaining(it);
                const freed = gross - rest;
                const isOpen = open === it.id;
                return (
                  <li key={it.id} className="relative border-b border-line last:border-b-0">
                    <span
                      aria-hidden="true"
                      className={`absolute inset-y-0 left-0 w-0.5 ${freed > 0 ? 'bg-lime' : 'bg-amber'}`}
                    />
                    <div className="flex items-center gap-1 py-1 pl-2 pr-2 sm:gap-2 sm:pl-3 sm:pr-3">
                      <Switch
                        checked={it.active}
                        onChange={(v) => patch(it.id, { active: v })}
                        label={`${it.name} läuft weiter`}
                      />
                      <div className="min-w-0 flex-1">
                        <p
                          className={`truncate text-sm font-medium ${
                            it.active ? 'text-fg' : 'text-dim line-through decoration-lime/70'
                          }`}
                        >
                          {it.name}
                        </p>
                        <p className="num flex flex-wrap items-center gap-x-2 text-[0.6875rem] text-dim [&>span]:whitespace-nowrap">
                          <span className="uppercase tracking-widest">{CATEGORY_LABEL[it.category]}</span>
                          {freed > 0 ? <span className="text-lime">+{euroCents(freed)} frei</span> : null}
                          {it.active && it.cutPct > 0 ? <span>−{num(it.cutPct)} %</span> : null}
                        </p>
                        <span aria-hidden="true" className="mt-1 block h-0.5 w-full bg-line">
                          <span
                            className={`block h-full ${it.active ? 'bg-amber' : 'bg-lime/50'}`}
                            style={{ width: `${(gross / maxGross) * 100}%` }}
                          />
                        </span>
                      </div>
                      <NumberInput
                        id={`amt-${it.id}`}
                        aria-label={`Betrag ${it.name} in Euro`}
                        value={it.amount}
                        onChange={(v) => patch(it.id, { amount: v })}
                        min={0}
                        max={100000}
                        digits={2}
                        className="w-[5.5rem] sm:w-24"
                      />
                      <span className="num w-8 text-xs text-dim">{it.cycle === 'yearly' ? '€/J' : '€/M'}</span>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={`edit-${it.id}`}
                        aria-label={`${it.name} kürzen oder bearbeiten`}
                        onClick={() => setOpen(isOpen ? null : it.id)}
                        className="num grid size-11 shrink-0 place-items-center rounded text-lg text-dim hover:bg-raised hover:text-lime"
                      >
                        {isOpen ? '−' : '+'}
                      </button>
                    </div>
                    {isOpen ? (
                      <div id={`edit-${it.id}`} className="grid gap-3 bg-ink/60 px-3 pb-4 pt-2 sm:grid-cols-2 sm:px-4">
                        <div className="sm:col-span-2">
                          <div className="flex items-baseline justify-between">
                            <label htmlFor={`cut-${it.id}`} className="label">
                              Kürzen um
                            </label>
                            <span className="num text-sm text-fg">
                              {num(it.cutPct)} % · kostet dann {euroCents(gross * (1 - it.cutPct / 100))}/M
                            </span>
                          </div>
                          <input
                            id={`cut-${it.id}`}
                            type="range"
                            className="ff-range"
                            style={{ '--p': it.cutPct } as CSSProperties}
                            min={0}
                            max={100}
                            step={5}
                            value={it.cutPct}
                            disabled={!it.active}
                            onChange={(e) => patch(it.id, { cutPct: Number(e.target.value) })}
                          />
                        </div>
                        <label className="flex flex-col gap-1">
                          <span className="label">Name</span>
                          <input
                            id={`name-${it.id}`}
                            className="field text-sm"
                            value={it.name}
                            maxLength={60}
                            onChange={(e) => patch(it.id, { name: e.target.value })}
                          />
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                          <label className="flex flex-col gap-1">
                            <span className="label">Zahlung</span>
                            <select
                              id={`cycle-${it.id}`}
                              className="field text-sm"
                              value={it.cycle}
                              onChange={(e) => patch(it.id, { cycle: e.target.value as Cycle })}
                            >
                              <option value="monthly">monatlich</option>
                              <option value="yearly">jährlich</option>
                            </select>
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className="label">Kategorie</span>
                            <select
                              id={`cat-${it.id}`}
                              className="field text-sm"
                              value={it.category}
                              onChange={(e) => patch(it.id, { category: e.target.value as Category })}
                            >
                              {CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                  {CATEGORY_LABEL[c]}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            remove(it.id);
                            setOpen(null);
                          }}
                          className="btn justify-self-start hover:!border-coral hover:!text-coral"
                        >
                          Posten löschen
                        </button>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="panel order-3 p-3 sm:p-4 lg:col-start-1 lg:row-start-2" aria-label="Posten hinzufügen">
          <h3 className="label mb-3">Posten hinzufügen</h3>
          {freePresets.length > 0 ? (
            <div className="mb-4 flex flex-wrap gap-2">
              {freePresets.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => onChange([...items, itemFromPreset(p)])}
                  className="num min-h-10 rounded border border-edge bg-raised px-2.5 text-xs text-fg hover:border-lime hover:text-lime"
                >
                  + {p.name} <span className="text-dim">{euroCents(p.amount)}</span>
                </button>
              ))}
            </div>
          ) : null}
          <form onSubmit={add} className="grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1fr)_7rem_8rem_9rem_auto] sm:items-end">
            <label className="col-span-2 flex flex-col gap-1 sm:col-span-1">
              <span className="label">Eigener Posten</span>
              <input
                id="new-name"
                className="field text-sm"
                placeholder="z. B. Zeitschrift"
                value={name}
                maxLength={60}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="label">Betrag €</span>
              <NumberInput id="new-amount" value={amount} onChange={setAmount} min={0} max={100000} digits={2} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="label">Zahlung</span>
              <select
                id="new-cycle"
                className="field text-sm"
                value={cycle}
                onChange={(e) => setCycle(e.target.value as Cycle)}
              >
                <option value="monthly">monatlich</option>
                <option value="yearly">jährlich</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="label">Kategorie</span>
              <select
                id="new-category"
                className="field text-sm"
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABEL[c]}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              disabled={!name.trim() || amount <= 0}
              className="btn disabled:cursor-not-allowed disabled:opacity-40"
            >
              Hinzufügen
            </button>
          </form>
          <p className="mt-3 text-xs text-dim">Preset-Beträge sind Richtwerte. Trag deine echten Beträge ein.</p>
        </section>
      </div>

      <aside className="order-2 flex flex-col gap-4 lg:sticky lg:top-20 lg:col-start-2 lg:row-span-2 lg:row-start-1" aria-label="Auswertung der Fixkosten">
        <div className="panel grid grid-cols-2 gap-x-4 gap-y-5 border-l-2 !border-l-amber p-4 lg:grid-cols-1">
          <Stat label="Leck pro Monat" value={euroCents(summary.remaining)} tone="amber" size="lg" />
          <Stat label="Leck pro Jahr" value={euro(summary.remainingYear)} tone="amber" />
          <div className="col-span-2 lg:col-span-1">
            <Stat
              label="10-Jahres-Opportunitätskosten"
              value={euro(summary.remaining10y)}
              tone="coral"
              sub={`So viel wäre das Leck in 10 Jahren wert, angelegt zu ${num(returnPct, 1)} % p. a. Eingezahlt: ${euro(summary.remaining * 120)}.`}
            />
          </div>
        </div>
        <div className="panel grid gap-5 border-l-2 !border-l-lime p-4">
          <Stat
            label="Freier Cashflow pro Monat"
            value={`+${euroCents(summary.freed)}`}
            tone="lime"
            size="lg"
            sub={
              summary.freed > 0
                ? `In 10 Jahren mit Zinseszins: ${euro(summary.freed10y)}`
                : 'Schalte einen Posten aus oder kürze ihn über das Plus.'
            }
          />
          <dl className="num grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 border-t border-line pt-3 text-sm">
            <dt className="text-dim">→ 02 Tilgung</dt>
            <dd className="text-right text-fg">{euroCents(toDebt)}</dd>
            <dt className="text-dim">→ 03 Depot</dt>
            <dd className="text-right text-fg">{euroCents(toInvest)}</dd>
          </dl>
        </div>
      </aside>
    </div>
  );
}
