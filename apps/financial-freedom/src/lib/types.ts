export type Cycle = 'monthly' | 'yearly';

export type Category = 'streaming' | 'mobil' | 'energie' | 'cloud' | 'ki' | 'sonstiges';

export interface LeakItem {
  id: string;
  name: string;
  category: Category;
  /** Betrag in Euro je Abrechnungszyklus */
  amount: number;
  cycle: Cycle;
  /** false = gekündigt, der volle Betrag wird frei */
  active: boolean;
  /** 0..100: Anteil, um den der Posten gekürzt wird (z. B. günstigerer Tarif) */
  cutPct: number;
}

export interface DebtInput {
  balance: number;
  /** Sollzins in % p. a. */
  ratePct: number;
  /** reguläre Monatsrate */
  payment: number;
  /** zusätzliche monatliche Sondertilgung */
  extra: number;
  /** 0..100: Anteil des frei gewordenen Abo-Cashflows, der in die Tilgung fließt */
  tapPct: number;
}

export interface FreedomInput {
  startCapital: number;
  savings: number;
  returnPct: number;
  inflationPct: number;
  /** Entnahmerate in % p. a. */
  withdrawalPct: number;
  /** monatliches Freiheits-Ziel in heutiger Kaufkraft */
  goalMonthly: number;
  horizonYears: number;
  view: 'real' | 'nominal';
  /** Raten nach der Tilgung weiter investieren */
  reinvestPayment: boolean;
}

export interface Scenario {
  version: 1;
  items: LeakItem[];
  debt: DebtInput;
  freedom: FreedomInput;
}
