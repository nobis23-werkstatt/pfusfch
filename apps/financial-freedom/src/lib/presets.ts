import type { Category, Cycle, LeakItem, Scenario } from './types';

export const CATEGORY_LABEL: Record<Category, string> = {
  streaming: 'Streaming',
  mobil: 'Mobil & Netz',
  energie: 'Energie',
  cloud: 'Cloud',
  ki: 'KI',
  sonstiges: 'Sonstiges',
};

export const CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[];

export interface Preset {
  name: string;
  category: Category;
  amount: number;
  cycle: Cycle;
}

/** Richtwerte für den DACH-Raum. Jeder Betrag lässt sich im Cockpit überschreiben. */
export const PRESETS: Preset[] = [
  { name: 'Netflix Standard', category: 'streaming', amount: 13.99, cycle: 'monthly' },
  { name: 'Spotify Premium', category: 'streaming', amount: 12.99, cycle: 'monthly' },
  { name: 'Amazon Prime', category: 'streaming', amount: 89.9, cycle: 'yearly' },
  { name: 'Disney+', category: 'streaming', amount: 9.99, cycle: 'monthly' },
  { name: 'Mobilfunk-Tarif', category: 'mobil', amount: 24.99, cycle: 'monthly' },
  { name: 'Internet zuhause', category: 'mobil', amount: 44.9, cycle: 'monthly' },
  { name: 'Strom-Abschlag', category: 'energie', amount: 95, cycle: 'monthly' },
  { name: 'Cloud-Speicher 2 TB', category: 'cloud', amount: 9.99, cycle: 'monthly' },
  { name: 'KI-Assistent Pro', category: 'ki', amount: 22, cycle: 'monthly' },
  { name: 'YouTube Premium', category: 'streaming', amount: 13.99, cycle: 'monthly' },
  { name: 'Sport-Streaming', category: 'streaming', amount: 34.99, cycle: 'monthly' },
  { name: 'Zweit-SIM / Datentarif', category: 'mobil', amount: 9.99, cycle: 'monthly' },
  { name: 'Gas-Abschlag', category: 'energie', amount: 110, cycle: 'monthly' },
  { name: 'Rundfunkbeitrag', category: 'sonstiges', amount: 18.36, cycle: 'monthly' },
  { name: 'Foto-Cloud 200 GB', category: 'cloud', amount: 2.99, cycle: 'monthly' },
  { name: 'KI-Coding-Abo', category: 'ki', amount: 20, cycle: 'monthly' },
  { name: 'KI-Bildgenerator', category: 'ki', amount: 11, cycle: 'monthly' },
  { name: 'Fitnessstudio', category: 'sonstiges', amount: 34.9, cycle: 'monthly' },
  { name: 'Software-Abo', category: 'sonstiges', amount: 11.99, cycle: 'monthly' },
];

/** Anzahl der Presets, die in einem frischen Szenario schon in der Liste stehen. */
const DEFAULT_COUNT = 9;

export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `i${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function itemFromPreset(preset: Preset, id: string = newId()): LeakItem {
  return { id, ...preset, active: true, cutPct: 0 };
}

export function defaultScenario(): Scenario {
  return {
    version: 1,
    items: PRESETS.slice(0, DEFAULT_COUNT).map((p, i) => ({
      ...itemFromPreset(p, `preset-${i}`),
      // Beispiel-Szenario: ein Abo gekündigt, ein Tarif gekürzt, damit die Vernetzung sofort sichtbar ist
      active: p.name !== 'Disney+',
      cutPct: p.name === 'Mobilfunk-Tarif' ? 40 : 0,
    })),
    debt: { balance: 18000, ratePct: 6.9, payment: 320, extra: 0, tapPct: 100 },
    freedom: {
      startCapital: 25000,
      savings: 600,
      returnPct: 6,
      inflationPct: 2,
      withdrawalPct: 3.5,
      goalMonthly: 2000,
      horizonYears: 40,
      view: 'real',
      reinvestPayment: true,
    },
  };
}
