import { describe, expect, it } from 'vitest';
import { amortize, compareDebt, futureValue, monthlyRate, project, summarizeLeaks } from './finance';
import { defaultScenario } from './presets';
import type { LeakItem } from './types';

const item = (over: Partial<LeakItem>): LeakItem => ({
  id: 'x',
  name: 'x',
  category: 'sonstiges',
  amount: 10,
  cycle: 'monthly',
  active: true,
  cutPct: 0,
  ...over,
});

describe('Zinseszins', () => {
  it('Monatszins ergibt aufs Jahr wieder den Jahreszins', () => {
    expect(Math.pow(1 + monthlyRate(6), 12)).toBeCloseTo(1.06, 10);
  });
  it('Endwert ohne Rendite ist die Summe der Einzahlungen', () => {
    expect(futureValue(100, 0, 120)).toBe(12000);
  });
  it('100 € pro Monat bei 6 % ergeben nach 10 Jahren rund 16.247 €', () => {
    // 100 * (1.06^10 - 1) / (1.06^(1/12) - 1)
    expect(futureValue(100, 6, 120)).toBeCloseTo(16247.2, 0);
  });
});

describe('Abo-Lecks', () => {
  it('rechnet Jahresbeiträge um und trennt Rest von frei gewordenem Geld', () => {
    const s = summarizeLeaks(
      [
        item({ amount: 20 }),
        item({ amount: 120, cycle: 'yearly', active: false }),
        item({ amount: 40, cutPct: 25 }),
      ],
      0,
    );
    expect(s.gross).toBeCloseTo(70);
    expect(s.remaining).toBeCloseTo(50);
    expect(s.freed).toBeCloseTo(20);
    expect(s.remainingYear).toBeCloseTo(600);
    expect(s.freed10y).toBeCloseTo(2400);
  });
});

describe('Tilgung', () => {
  it('zinsloser Kredit: 1.200 € bei 100 € Rate dauert 12 Monate', () => {
    const a = amortize(1200, 0, 100);
    expect(a.months).toBe(12);
    expect(a.totalInterest).toBe(0);
  });
  it('trifft die Annuitätenformel', () => {
    // 10.000 € zu 6 % über 24 Monate: Rate 443,21 €, Zinsen rund 636,95 €
    const a = amortize(10000, 6, 443.21);
    expect(a.months).toBe(24);
    expect(a.totalInterest).toBeCloseTo(636.95, 0);
    expect(a.balances.at(-1)).toBeCloseTo(0, 1);
  });
  it('meldet eine Rate, die die Zinsen nicht deckt', () => {
    expect(amortize(100000, 12, 1000).months).toBe(Infinity);
  });
  it('Offensiv-Tilgung spart Zinsen und Zeit', () => {
    const c = compareDebt({ balance: 20000, ratePct: 7, payment: 300, extra: 50, tapPct: 100 }, 100);
    expect(c.offensivePayment).toBe(450);
    expect(c.monthsSaved).toBeGreaterThan(0);
    expect(c.interestSaved).toBeGreaterThan(0);
    const paid = c.offensive.paid.reduce((s, p) => s + p, 0);
    expect(paid).toBeCloseTo(20000 + c.offensive.totalInterest, 2);
  });
});

describe('Projektion', () => {
  it('ohne Rendite und Inflation wächst das Vermögen linear', () => {
    const s = defaultScenario();
    s.items = [];
    s.debt.balance = 0;
    s.freedom = { ...s.freedom, startCapital: 1000, savings: 100, returnPct: 0, inflationPct: 0, horizonYears: 10 };
    const p = project(s);
    expect(p.points).toHaveLength(11);
    expect(p.points[10]?.plan).toBeCloseTo(13000);
    expect(p.points[10]?.base).toBeCloseTo(13000);
  });
  it('Freedom Date: 4 % Entnahme und 1.000 € Ziel brauchen 300.000 €', () => {
    const s = defaultScenario();
    s.items = [];
    s.debt.balance = 0;
    s.freedom = {
      ...s.freedom,
      startCapital: 299000,
      savings: 500,
      returnPct: 0,
      inflationPct: 0,
      withdrawalPct: 4,
      goalMonthly: 1000,
    };
    const p = project(s);
    expect(p.targetToday).toBeCloseTo(300000);
    expect(p.freedomMonthPlan).toBe(2);
  });
  it('der Plan ist nie schlechter als der Status quo', () => {
    const s = defaultScenario();
    const first = s.items[0];
    if (first) first.active = false;
    const p = project(s);
    for (const pt of p.points) expect(pt.plan).toBeGreaterThanOrEqual(pt.base - 1e-6);
  });
});
