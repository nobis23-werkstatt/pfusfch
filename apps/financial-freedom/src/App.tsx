import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Stat } from './components/controls';
import { DebtTurbo } from './components/DebtTurbo';
import { FreedomSim } from './components/FreedomSim';
import { LeakScanner } from './components/LeakScanner';
import { compareDebt, project, summarizeLeaks } from './lib/finance';
import { dateIn, duration, euro, euroCents } from './lib/format';
import { defaultScenario } from './lib/presets';
import { clearScenario, exportScenario, importScenario, loadScenario, saveScenario } from './lib/storage';
import type { Scenario } from './lib/types';

const TABS = [
  { id: '01', title: 'Abo-Leck-Scanner', short: 'Lecks', sub: 'Fixkosten-Radar' },
  { id: '02', title: 'Offensiv-Tilger', short: 'Tilger', sub: 'Kredit- & Schulden-Turbo' },
  { id: '03', title: 'Freiheits-Simulator', short: 'Freiheit', sub: 'Runway & Freedom Date' },
] as const;
type TabId = (typeof TABS)[number]['id'];

const tabFromHash = (): TabId => {
  const h = window.location.hash.replace('#', '');
  return TABS.some((t) => t.id === h) ? (h as TabId) : '01';
};

export default function App() {
  const [scenario, setScenario] = useState<Scenario>(loadScenario);
  const [tab, setTab] = useState<TabId>(tabFromHash);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const leaks = useMemo(
    () => summarizeLeaks(scenario.items, scenario.freedom.returnPct),
    [scenario.items, scenario.freedom.returnPct],
  );
  const cmp = useMemo(() => compareDebt(scenario.debt, leaks.freed), [scenario.debt, leaks.freed]);
  const projection = useMemo(() => project(scenario), [scenario]);

  // lokal speichern, leicht verzögert, damit ein Regler-Zug nicht hundertmal schreibt
  useEffect(() => {
    const t = setTimeout(() => {
      if (!saveScenario(scenario)) {
        setNotice({ text: 'Der Browser-Speicher ist gesperrt. Sichere dein Szenario über Export.', error: true });
      }
    }, 250);
    return () => clearTimeout(t);
  }, [scenario]);

  useEffect(() => {
    const onHash = () => setTab(tabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    if (!confirmReset) return;
    const t = setTimeout(() => setConfirmReset(false), 4000);
    return () => clearTimeout(t);
  }, [confirmReset]);

  const selectTab = (id: TabId) => {
    setTab(id);
    history.replaceState(null, '', `#${id}`);
  };

  const onTabKey = (e: KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.id === tab);
    let next = i;
    if (e.key === 'ArrowRight') next = (i + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') next = (i + TABS.length - 1) % TABS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = TABS.length - 1;
    else return;
    e.preventDefault();
    const id = TABS[next]?.id;
    if (!id) return;
    selectTab(id);
    tabRefs.current[id]?.focus();
  };

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const next = await importScenario(file);
      setScenario(next);
      setNotice({ text: `Szenario geladen: ${next.items.length} Posten.`, error: false });
    } catch (err) {
      setNotice({ text: err instanceof Error ? err.message : 'Import fehlgeschlagen.', error: true });
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const reset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    clearScenario();
    setScenario(defaultScenario());
    setConfirmReset(false);
    setNotice({ text: 'Zurückgesetzt auf das Beispiel-Szenario.', error: false });
  };

  const toDebt = cmp.hasDebt ? cmp.fromLeaks : 0;
  const offOk = cmp.hasDebt && Number.isFinite(cmp.offensive.months);
  const active = TABS.find((t) => t.id === tab) ?? TABS[0];

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[76rem] flex-col px-4 pb-8 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
        <div className="flex flex-col gap-1.5">
          <a
            href="https://nobis23.com/"
            className="num w-fit text-xs tracking-[0.18em] text-dim underline-offset-4 hover:text-lime hover:underline"
          >
            ← NOBIS23.COM
          </a>
          <h1 className="num text-lg font-semibold tracking-tight text-fg sm:text-xl">
            FINANCIAL FREEDOM <span className="text-lime">//</span> COCKPIT
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn" onClick={() => exportScenario(scenario)}>
            Export JSON
          </button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
            Import JSON
          </button>
          <input
            ref={fileRef}
            id="import-file"
            type="file"
            accept="application/json,.json"
            className="sr-only"
            tabIndex={-1}
            aria-label="Szenario-Datei wählen"
            onChange={(e) => void onImport(e.target.files?.[0])}
          />
          <button
            type="button"
            className={`btn ${confirmReset ? '!border-coral !text-coral' : ''}`}
            onClick={reset}
          >
            {confirmReset ? 'Wirklich zurücksetzen?' : 'Zurücksetzen'}
          </button>
        </div>
      </header>

      <div role="status" aria-live="polite" className="min-h-0">
        {notice ? (
          <p
            className={`panel mb-3 border-l-2 px-4 py-2.5 text-sm ${
              notice.error ? '!border-l-coral text-fg' : '!border-l-lime text-fg'
            }`}
          >
            {notice.text}
          </p>
        ) : null}
      </div>

      <section aria-label="Kennzahlen über alle Module" className="panel grid grid-cols-2 gap-x-4 gap-y-5 p-4 lg:grid-cols-4">
        <Stat
          label="Freier Cashflow"
          value={`+${euroCents(leaks.freed)}`}
          tone="lime"
          sub={`Leck noch ${euroCents(leaks.remaining)} / Monat`}
        />
        <Stat
          label="Zinsen gespart"
          value={Number.isFinite(cmp.interestSaved) && cmp.hasDebt ? euro(cmp.interestSaved) : '–'}
          tone="lime"
          sub={
            Number.isFinite(cmp.monthsSaved) && cmp.hasDebt
              ? `${duration(cmp.monthsSaved)} früher fertig`
              : 'kein Vergleich möglich'
          }
        />
        <Stat
          label="Schuldenfrei"
          value={!cmp.hasDebt ? 'jetzt' : offOk ? dateIn(cmp.offensive.months, true) : 'nie'}
          tone={!cmp.hasDebt || offOk ? 'emerald' : 'coral'}
          sub={offOk ? `in ${duration(cmp.offensive.months)}` : cmp.hasDebt ? 'Rate deckt die Zinsen nicht' : 'keine Restschuld'}
        />
        <Stat
          label="Freedom Date"
          value={projection.freedomMonthPlan !== null ? dateIn(projection.freedomMonthPlan, true) : 'offen'}
          tone={projection.freedomMonthPlan !== null ? 'lime' : 'amber'}
          sub={
            projection.freedomMonthPlan !== null
              ? `in ${duration(projection.freedomMonthPlan)}`
              : `nicht in ${scenario.freedom.horizonYears} Jahren`
          }
        />
      </section>

      <nav className="sticky top-0 z-20 -mx-4 mt-4 border-b border-line bg-ink/92 px-4 backdrop-blur sm:-mx-6 sm:px-6">
        <div role="tablist" aria-label="Module" className="flex" onKeyDown={onTabKey}>
          {TABS.map((t) => {
            const selected = t.id === tab;
            return (
              <button
                key={t.id}
                ref={(el) => {
                  tabRefs.current[t.id] = el;
                }}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={selected}
                aria-controls={`panel-${t.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => selectTab(t.id)}
                className={`num relative flex min-h-12 flex-1 items-center justify-center gap-2 px-2 text-xs uppercase tracking-[0.1em] transition-colors sm:flex-none sm:px-5 sm:text-[0.8125rem] ${
                  selected ? 'text-lime' : 'text-dim hover:text-fg'
                }`}
              >
                <span className={selected ? 'text-lime' : 'text-faint'}>{t.id}</span>
                <span className="sm:hidden">{t.short}</span>
                <span className="hidden sm:inline">{t.title}</span>
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-px h-0.5 ${selected ? 'bg-lime' : 'bg-transparent'}`}
                />
              </button>
            );
          })}
        </div>
      </nav>

      <main
        id={`panel-${active.id}`}
        role="tabpanel"
        aria-labelledby={`tab-${active.id}`}
        tabIndex={-1}
        className="flex-1 pt-5 outline-none"
      >
        <h2 className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="num text-sm font-semibold uppercase tracking-[0.1em] text-fg">
            Modul {active.id} <span className="text-lime">//</span> {active.title}
          </span>
          <span className="text-sm text-dim">{active.sub}</span>
        </h2>

        {tab === '01' ? (
          <LeakScanner
            items={scenario.items}
            summary={leaks}
            returnPct={scenario.freedom.returnPct}
            toDebt={toDebt}
            toInvest={leaks.freed - toDebt}
            onChange={(items) => setScenario((s) => ({ ...s, items }))}
          />
        ) : null}
        {tab === '02' ? (
          <DebtTurbo
            debt={scenario.debt}
            cmp={cmp}
            freed={leaks.freed}
            onChange={(p) => setScenario((s) => ({ ...s, debt: { ...s.debt, ...p } }))}
          />
        ) : null}
        {tab === '03' ? (
          <FreedomSim
            freedom={scenario.freedom}
            debt={scenario.debt}
            leaks={leaks}
            cmp={cmp}
            projection={projection}
            onChange={(p) => setScenario((s) => ({ ...s, freedom: { ...s.freedom, ...p } }))}
          />
        ) : null}
      </main>

      <footer className="mt-10 flex flex-col gap-3 border-t border-line pt-5 text-xs leading-relaxed text-dim">
        <p className="text-sm text-fg">
          Interaktives Rechen- &amp; Simulations-Tool — keine Finanz-, Steuer- oder Anlageberatung.
        </p>
        <p>
          Alle Eingaben bleiben in deinem Browser (localStorage). Kein Server, keine Cookies, kein Tracking. Export und
          Import laufen als Datei auf deinem Gerät.
        </p>
        <p className="num flex flex-wrap gap-x-5 gap-y-2 tracking-[0.12em]">
          <a href="https://nobis23.com/" className="underline-offset-4 hover:text-lime hover:underline">
            ← NOBIS23.COM
          </a>
          <a href="https://nobis23.com/impressum.html" className="underline-offset-4 hover:text-lime hover:underline">
            IMPRESSUM
          </a>
          <a href="https://nobis23.com/datenschutz.html" className="underline-offset-4 hover:text-lime hover:underline">
            DATENSCHUTZ
          </a>
        </p>
      </footer>
    </div>
  );
}
