/**
 * ZENTRALE KONFIGURATION FÜR INTERAKTIVE WERKSTATT-LABS (Sektor 02)
 * -----------------------------------------------------------------
 * Die Fallbacks unten zeigen auf die produktiven Subdomains. Über Environment-Variablen
 * (`VITE_HOLON_URL`, `VITE_KYBALION_URL`, `VITE_FINANCIAL_FREEDOM_URL`) lassen sich die
 * Ziel-URLs pro Deploy überschreiben, z. B. auf interne Routen (`/holon`, `/kybalion`).
 */

function readLabEnv(key: string, fallback: string): string {
  if (typeof import.meta !== "undefined" && import.meta.env && key in import.meta.env) {
    const val = (import.meta.env as Record<string, string | undefined>)[key];
    if (val && val.trim().length > 0) return val.trim();
  }
  if (typeof process !== "undefined" && process.env && process.env[key]) {
    const val = process.env[key];
    if (val && val.trim().length > 0) return val.trim();
  }
  return fallback;
}

export const HOLON_URL: string = readLabEnv("VITE_HOLON_URL", "https://holon.nobis23.com/");

export const KYBALION_URL: string = readLabEnv(
  "VITE_KYBALION_URL",
  "https://kybalion.nobis23.com/"
);

export const FINANCIAL_FREEDOM_URL: string = readLabEnv(
  "VITE_FINANCIAL_FREEDOM_URL",
  "https://financial-freedom.nobis23.com/"
);

export function isExternalLabUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}
