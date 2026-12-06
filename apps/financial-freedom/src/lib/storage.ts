import { CATEGORIES, defaultScenario, newId } from './presets';
import type { Category, DebtInput, FreedomInput, LeakItem, Scenario } from './types';

const KEY = 'nobis23.financial-freedom.v1';
const MAX_ITEMS = 200;

type Raw = Record<string, unknown>;

const isObj = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

function num(v: unknown, fallback: number, min: number, max: number): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function parseItem(v: unknown): LeakItem | null {
  if (!isObj(v)) return null;
  const name = typeof v.name === 'string' ? v.name.trim().slice(0, 60) : '';
  if (!name) return null;
  const category = CATEGORIES.includes(v.category as Category) ? (v.category as Category) : 'sonstiges';
  return {
    id: typeof v.id === 'string' && v.id ? v.id.slice(0, 64) : newId(),
    name,
    category,
    amount: num(v.amount, 0, 0, 100000),
    cycle: v.cycle === 'yearly' ? 'yearly' : 'monthly',
    active: v.active !== false,
    cutPct: num(v.cutPct, 0, 0, 100),
  };
}

/**
 * Macht aus beliebigem JSON ein gültiges Szenario. Unbekannte Felder fallen weg,
 * fehlende oder unsinnige Werte werden durch die Standardwerte ersetzt.
 * Wirft, wenn die Daten gar kein Szenario sind.
 */
export function parseScenario(data: unknown): Scenario {
  if (!isObj(data) || !Array.isArray(data.items)) {
    throw new Error('Die Datei enthält kein Szenario aus diesem Cockpit.');
  }
  const d = defaultScenario();
  const debtRaw: Raw = isObj(data.debt) ? data.debt : {};
  const fRaw: Raw = isObj(data.freedom) ? data.freedom : {};

  const seen = new Set<string>();
  const items: LeakItem[] = [];
  for (const raw of data.items.slice(0, MAX_ITEMS)) {
    const item = parseItem(raw);
    if (!item) continue;
    if (seen.has(item.id)) item.id = newId();
    seen.add(item.id);
    items.push(item);
  }

  const debt: DebtInput = {
    balance: num(debtRaw.balance, d.debt.balance, 0, 10_000_000),
    ratePct: num(debtRaw.ratePct, d.debt.ratePct, 0, 30),
    payment: num(debtRaw.payment, d.debt.payment, 0, 100_000),
    extra: num(debtRaw.extra, d.debt.extra, 0, 100_000),
    tapPct: num(debtRaw.tapPct, d.debt.tapPct, 0, 100),
  };
  const freedom: FreedomInput = {
    startCapital: num(fRaw.startCapital, d.freedom.startCapital, 0, 100_000_000),
    savings: num(fRaw.savings, d.freedom.savings, 0, 100_000),
    returnPct: num(fRaw.returnPct, d.freedom.returnPct, 0, 15),
    inflationPct: num(fRaw.inflationPct, d.freedom.inflationPct, 0, 10),
    withdrawalPct: num(fRaw.withdrawalPct, d.freedom.withdrawalPct, 1, 10),
    goalMonthly: num(fRaw.goalMonthly, d.freedom.goalMonthly, 100, 100_000),
    horizonYears: Math.round(num(fRaw.horizonYears, d.freedom.horizonYears, 5, 60)),
    view: fRaw.view === 'nominal' ? 'nominal' : 'real',
    reinvestPayment: fRaw.reinvestPayment !== false,
  };
  return { version: 1, items, debt, freedom };
}

export function loadScenario(): Scenario {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return parseScenario(JSON.parse(raw));
  } catch {
    // defekter oder gesperrter Speicher: mit dem Standard-Szenario starten
  }
  return defaultScenario();
}

export function saveScenario(scenario: Scenario): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(scenario));
    return true;
  } catch {
    return false;
  }
}

export function clearScenario(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nichts zu tun
  }
}

export function exportScenario(scenario: Scenario): void {
  const payload = {
    app: 'financial-freedom.nobis23.com',
    exportedAt: new Date().toISOString(),
    ...scenario,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `financial-freedom-szenario-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function importScenario(file: File): Promise<Scenario> {
  if (file.size > 1_000_000) throw new Error('Die Datei ist größer als 1 MB und wurde nicht geladen.');
  let data: unknown;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error('Die Datei ist kein gültiges JSON.');
  }
  return parseScenario(data);
}
