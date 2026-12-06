import type { DebtInput, LeakItem, Scenario } from './types';

export const MAX_MONTHS = 1200;

/** Effektiver Monatszins aus einem Jahreszins (Zinseszins-konform). */
export function monthlyRate(annualPct: number): number {
  return Math.pow(1 + annualPct / 100, 1 / 12) - 1;
}

/** Endwert einer monatlichen Zahlung (nachschüssig) nach n Monaten. */
export function futureValue(monthly: number, annualPct: number, months: number): number {
  const r = monthlyRate(annualPct);
  if (Math.abs(r) < 1e-12) return monthly * months;
  return (monthly * (Math.pow(1 + r, months) - 1)) / r;
}

// ── Modul 01 ────────────────────────────────────────────────────────────────

export function monthlyGross(item: LeakItem): number {
  return item.cycle === 'yearly' ? item.amount / 12 : item.amount;
}

/** Was der Posten nach Kündigung oder Kürzung noch pro Monat kostet. */
export function monthlyRemaining(item: LeakItem): number {
  if (!item.active) return 0;
  return monthlyGross(item) * (1 - item.cutPct / 100);
}

export interface LeakSummary {
  gross: number;
  remaining: number;
  freed: number;
  remainingYear: number;
  remaining10y: number;
  freed10y: number;
}

export function summarizeLeaks(items: LeakItem[], returnPct: number): LeakSummary {
  let gross = 0;
  let remaining = 0;
  for (const item of items) {
    gross += monthlyGross(item);
    remaining += monthlyRemaining(item);
  }
  const freed = gross - remaining;
  return {
    gross,
    remaining,
    freed,
    remainingYear: remaining * 12,
    remaining10y: futureValue(remaining, returnPct, 120),
    freed10y: futureValue(freed, returnPct, 120),
  };
}

// ── Modul 02 ────────────────────────────────────────────────────────────────

export interface Amortization {
  /** Monate bis zur Schuldenfreiheit; Infinity, wenn die Rate die Zinsen nicht deckt */
  months: number;
  totalInterest: number;
  /** Restschuld am Ende jedes Monats, Index 0 = heute */
  balances: number[];
  /** tatsächlich gezahlter Betrag je Monat, Index 0 = Monat 1 */
  paid: number[];
}

/** Annuitätendarlehen: Zinsen monatlich auf die Restschuld (Sollzins / 12). */
export function amortize(balance: number, ratePct: number, payment: number): Amortization {
  const r = ratePct / 100 / 12;
  const balances = [Math.max(0, balance)];
  const paid: number[] = [];
  let rest = Math.max(0, balance);
  let totalInterest = 0;

  if (rest <= 0) return { months: 0, totalInterest: 0, balances, paid };
  if (payment <= rest * r + 1e-9) {
    return { months: Infinity, totalInterest: Infinity, balances, paid };
  }

  let month = 0;
  while (rest > 0.005 && month < MAX_MONTHS) {
    const interest = rest * r;
    const pay = Math.min(payment, rest + interest);
    rest = rest + interest - pay;
    totalInterest += interest;
    paid.push(pay);
    balances.push(Math.max(0, rest));
    month++;
  }
  if (rest > 0.005) return { months: Infinity, totalInterest: Infinity, balances, paid };
  return { months: month, totalInterest, balances, paid };
}

export interface DebtComparison {
  standard: Amortization;
  offensive: Amortization;
  /** gesamte Offensiv-Rate pro Monat */
  offensivePayment: number;
  /** Anteil aus dem Abo-Cashflow */
  fromLeaks: number;
  interestSaved: number;
  monthsSaved: number;
  hasDebt: boolean;
}

export function compareDebt(debt: DebtInput, freed: number): DebtComparison {
  const fromLeaks = (freed * debt.tapPct) / 100;
  const offensivePayment = debt.payment + debt.extra + fromLeaks;
  const standard = amortize(debt.balance, debt.ratePct, debt.payment);
  const offensive = amortize(debt.balance, debt.ratePct, offensivePayment);
  const bothFinite = Number.isFinite(standard.months) && Number.isFinite(offensive.months);
  return {
    standard,
    offensive,
    offensivePayment,
    fromLeaks,
    interestSaved: bothFinite ? standard.totalInterest - offensive.totalInterest : NaN,
    monthsSaved: bothFinite ? standard.months - offensive.months : NaN,
    hasDebt: debt.balance > 0,
  };
}

// ── Modul 03 ────────────────────────────────────────────────────────────────

export interface YearPoint {
  year: number;
  /** Vermögen mit Plan, nominal */
  plan: number;
  /** Vermögen ohne Änderungen, nominal */
  base: number;
  /** nötiges Kapital für das Ziel, nominal */
  target: number;
  /** Preisniveau gegenüber heute (1 = heute) */
  priceLevel: number;
  /** monatliche Einzahlung im Plan zu Beginn dieses Jahres, nominal */
  contribution: number;
}

export interface Projection {
  points: YearPoint[];
  /** Monate bis zum Freedom Date; null, wenn im Horizont nicht erreicht */
  freedomMonthPlan: number | null;
  freedomMonthBase: number | null;
  /** Monat, ab dem die Kreditrate frei wird (Plan) */
  payoffMonth: number | null;
  /** nötiges Kapital heute */
  targetToday: number;
}

/**
 * Monatsgenaue Simulation, alles nominal.
 * Annahme: Sparrate und frei gewordener Abo-Cashflow steigen mit der Inflation,
 * die Kreditrate bleibt nominal fest.
 */
export function project(scenario: Scenario): Projection {
  const { freedom, debt, items } = scenario;
  const leaks = summarizeLeaks(items, freedom.returnPct);
  const cmp = compareDebt(debt, leaks.freed);

  const months = Math.round(freedom.horizonYears * 12);
  const r = monthlyRate(freedom.returnPct);
  const infl = monthlyRate(freedom.inflationPct);
  const swr = freedom.withdrawalPct / 100 / 12;
  const targetToday = swr > 0 ? freedom.goalMonthly / swr : Infinity;

  const toDebt = cmp.hasDebt ? cmp.fromLeaks : 0;
  const offMonths = cmp.hasDebt ? cmp.offensive.months : 0;
  const stdMonths = cmp.hasDebt ? cmp.standard.months : 0;

  let plan = freedom.startCapital;
  let base = freedom.startCapital;
  let level = 1;
  let freedomMonthPlan: number | null = null;
  let freedomMonthBase: number | null = null;
  const points: YearPoint[] = [];

  const planContribution = (m: number, lvl: number): number => {
    // m = laufender Monat, beginnend bei 1
    const debtRunning = m <= offMonths;
    // der Tilgungsanteil ist Teil der nominal festen Offensiv-Rate
    let c = (freedom.savings + leaks.freed) * lvl - (debtRunning ? toDebt : 0);
    if (!debtRunning && cmp.hasDebt && freedom.reinvestPayment) {
      // freie Kreditrate inkl. bisheriger Sondertilgung, nominal fest
      c += debt.payment + debt.extra;
    }
    if (debtRunning && m === offMonths) {
      // Schlussrate ist kleiner als die volle Rate: der Rest wird schon investiert
      const last = cmp.offensive.paid[m - 1] ?? cmp.offensivePayment;
      if (freedom.reinvestPayment) c += Math.max(0, cmp.offensivePayment - last);
    }
    return c;
  };

  const baseContribution = (m: number, lvl: number): number => {
    let c = freedom.savings * lvl;
    if (cmp.hasDebt && freedom.reinvestPayment && m > stdMonths) c += debt.payment;
    return c;
  };

  const check = (m: number) => {
    const need = targetToday * level;
    if (freedomMonthPlan === null && plan >= need) freedomMonthPlan = m;
    if (freedomMonthBase === null && base >= need) freedomMonthBase = m;
  };

  check(0);
  points.push({
    year: 0,
    plan,
    base,
    target: targetToday,
    priceLevel: 1,
    contribution: planContribution(1, 1),
  });

  for (let m = 1; m <= months; m++) {
    plan = plan * (1 + r) + planContribution(m, level);
    base = base * (1 + r) + baseContribution(m, level);
    level *= 1 + infl;
    check(m);
    if (m % 12 === 0) {
      points.push({
        year: m / 12,
        plan,
        base,
        target: targetToday * level,
        priceLevel: level,
        contribution: planContribution(m + 1, level),
      });
    }
  }

  return {
    points,
    freedomMonthPlan,
    freedomMonthBase,
    payoffMonth: cmp.hasDebt && Number.isFinite(offMonths) ? offMonths : null,
    targetToday,
  };
}
