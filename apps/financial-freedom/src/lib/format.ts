const eur0 = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const eur2 = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 });
const monthYear = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' });
const monthYearShort = new Intl.DateTimeFormat('de-DE', { month: 'short', year: 'numeric' });

export const euro = (v: number): string => (Number.isFinite(v) ? eur0.format(Math.round(v)) : '–');
export const euroCents = (v: number): string => (Number.isFinite(v) ? eur2.format(v) : '–');

/** Kurzform für Achsen: 1,2 Mio. € / 350 Tsd. € */
export function euroShort(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e6) return `${(v / 1e6).toLocaleString('de-DE', { maximumFractionDigits: a >= 1e7 ? 0 : 1 })} Mio. €`;
  if (a >= 1e3) return `${Math.round(v / 1e3).toLocaleString('de-DE')} Tsd. €`;
  return `${Math.round(v)} €`;
}

export function num(v: number, digits = 0): string {
  return v.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** 27 Monate → "2 J 3 M" */
export function duration(months: number): string {
  if (!Number.isFinite(months)) return '–';
  const m = Math.max(0, Math.round(months));
  const y = Math.floor(m / 12);
  const rest = m % 12;
  if (y === 0) return `${rest} M`;
  if (rest === 0) return `${y} J`;
  return `${y} J ${rest} M`;
}

export function dateIn(months: number, short = false): string {
  if (!Number.isFinite(months)) return '–';
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + Math.round(months));
  return (short ? monthYearShort : monthYear).format(d);
}

/** Liest "1.234,56", "1234.56" und "12,5" als Zahl. */
export function parseNumber(text: string): number {
  let s = text.replace(/[^\d,.-]/g, '');
  if (s.includes(',') || /^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  return Number.parseFloat(s);
}
