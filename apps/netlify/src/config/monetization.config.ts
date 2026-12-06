/**
 * ZENTRALE MONETARISIERUNGS- & PARTNER-KONFIGURATION (nobis23.com)
 * -----------------------------------------------------------------
 * Alle Stripe-/Gumroad-Checkout-URLs, B2B-Buchungslinks, PWA-Ziele,
 * Affiliate-Partner-Slots, Cashback-Hinweise und UTM-Tracking-Parameter
 * werden ausschließlich in dieser Datei gepflegt.
 *
 * Tipp für Produktion (Netlify Dashboard -> Site configuration -> Environment variables):
 * Hinterlege die VITE_*-Variablen aus `.env.example` oder ersetze die
 * `https://...PLACEHOLDER_...`-Fallbacks direkt unten.
 */

function readEnv(key: string, fallback: string): string {
  // 1. Vite / Browser / Build-Time import.meta.env
  if (typeof import.meta !== "undefined" && import.meta.env && key in import.meta.env) {
    const val = (import.meta.env as Record<string, string | undefined>)[key];
    if (val && val.trim().length > 0) return val.trim();
  }
  // 2. Node SSR process.env
  if (typeof process !== "undefined" && process.env && process.env[key]) {
    const val = process.env[key];
    if (val && val.trim().length > 0) return val.trim();
  }
  return fallback;
}

function readBoolEnv(key: string, fallback: boolean): boolean {
  const raw = readEnv(key, "");
  if (!raw) return fallback;
  const normalized = raw.toLowerCase();
  if (normalized === "true" || normalized === "1" || normalized === "yes") return true;
  if (normalized === "false" || normalized === "0" || normalized === "no") return false;
  return fallback;
}

/**
 * ZENTRALES PORTFOLIO- & SHOWCASE-FEATURE-FLAG
 * - `true` (Default): Rechtssicherer, nicht-kommerzieller Portfolio- & Showcase-Modus
 *   (keine Preise, keine USt.-/Kauf-Angaben, keine Checkout- oder Affiliate-Links).
 * - `false` (`VITE_SHOWCASE_MODE=false`): Voller Monetarisierungs-Modus aktiv.
 */
export const SHOWCASE_MODE: boolean = readBoolEnv("VITE_SHOWCASE_MODE", true);

export { HOLON_URL, KYBALION_URL, isExternalLabUrl } from "./labs.config";

export interface TrackingParams {
  utmSource: string;
  utmMedium: string;
  defaultCampaign: string;
  partnerSubId: string;
}

export const TRACKING_CONFIG: TrackingParams = {
  utmSource: readEnv("VITE_UTM_SOURCE", "nobis23.com"),
  utmMedium: readEnv("VITE_UTM_MEDIUM", "werkstatt_hub"),
  defaultCampaign: readEnv("VITE_UTM_DEFAULT_CAMPAIGN", "nobis23_2026"),
  partnerSubId: readEnv("VITE_AFFILIATE_SUBID", "n23_werkstatt"),
};

export type UseCaseTag = "Lead-Gen" | "Daten-Pipeline" | "KI-Agenten";

export interface MicroFlowTierConfig {
  id: "workflow-audit" | "microflow-setup" | "custom-agent-system";
  stepCode: string;
  name: string;
  tagline: string;
  priceLabel: string;
  billingNote: string;
  turnaround: string;
  featured?: boolean;
  ctaLabel: string;
  checkoutOrBookingUrl: string;
  recommendedTags: UseCaseTag[];
  deliverables: string[];
  showcaseBadge: string;
  showcaseFocus: string;
  showcaseStack: string;
  showcaseDeliverables: string[];
}

export interface DigitalVaultProduct {
  id: "acid-170-rack" | "modular-agent-blueprint";
  code: string;
  title: string;
  subtitle: string;
  priceBadge: string;
  licenseNote: string;
  categoryBadge: string;
  checkoutUrl: string;
  ctaLabel: string;
  audioPreviewSrc?: string;
  audioPreviewLabel?: string;
  secondaryAudioPreviewSrc?: string;
  features: string[];
  showcaseStatusBadge: string;
  showcaseFooterNote: string;
  showcaseFeatures: string[];
}

export type PartnerCategory = "energy-internet" | "mobile-stream" | "refinance-credit" | "cashback-account";

export interface PartnerOfferConfig {
  id: string;
  category: PartnerCategory;
  badge: string;
  partnerName: string;
  headline: string;
  description: string;
  highlightMetric: string;
  cashbackNotice: string;
  ctaLabel: string;
  affiliateUrl: string;
}

/* ============================================================================
 * 1. B2B HIGH-TICKET: MICROFLOW SUITE & CUSTOM AI WORKFLOWS
 * ============================================================================ */
export const MICROFLOW_CONTACT = {
  inquiryEmail: readEnv("VITE_B2B_INQUIRY_EMAIL", "werkstatt@nobis23.com"),
  calendarFallbackUrl: readEnv(
    "VITE_B2B_CALENDAR_URL",
    "https://cal.com/nobis23/PLACEHOLDER_STRATEGY_CALL"
  ),
};

export const MICROFLOW_USE_CASE_TAGS: {
  tag: UseCaseTag;
  shortDesc: string;
}[] = [
  {
    tag: "Lead-Gen",
    shortDesc: "Qualifizierung, Enrichment, Outbound-Trigger & CRM-Übergabe",
  },
  {
    tag: "Daten-Pipeline",
    shortDesc: "PII-sichere ETL-Strecken, Shop-/FinOps-CSVs & Echtzeit-Dashboards",
  },
  {
    tag: "KI-Agenten",
    shortDesc: "Autonome Multi-Agenten-Workflows mit Qualitäts-Gate & Prompt-Caching",
  },
];

export const MICROFLOW_TIERS: MicroFlowTierConfig[] = [
  {
    id: "workflow-audit",
    stepCode: "TIER 01 // AUDIT",
    name: "Workflow-Audit",
    tagline: "Technische Engpass-Diagnose & ROI-Blueprint in 72 Stunden",
    priceLabel: "490 €",
    billingNote: "Einmalig zzgl. USt. · 100 % anrechenbar auf Setup",
    turnaround: "Lieferzeit: 3 Werktage",
    ctaLabel: "Audit direkt buchen",
    // HIER ECHTEN STRIPE-CHECKOUT- ODER CAL.COM-PAID-LINK EINTRAGEN:
    checkoutOrBookingUrl: readEnv(
      "VITE_STRIPE_MICROFLOW_AUDIT_URL",
      "https://buy.stripe.com/PLACEHOLDER_MICROFLOW_AUDIT"
    ),
    recommendedTags: ["Lead-Gen", "Daten-Pipeline"],
    deliverables: [
      "90-Minuten Architektur- & Prozess-Röntgen deiner aktuellen Tools",
      "Konkrete Einspar- & Automatisierungs-Rechnung (Zeit + API/SaaS-Kosten)",
      "Abgabefertiger System-Bauplan mit klaren Meilensteinen",
      "Volle Anrechnung des Audit-Preises bei Buchung innerhalb von 30 Tagen",
    ],
    showcaseBadge: "BLUEPRINT 01 // SYSTEM-DIAGNOSE",
    showcaseFocus: "Prozess-Röntgen & Engpass-Architektur",
    showcaseStack: "Stack: Graph-Analyse · Token-Telemetrie · Schnittstellen-Map",
    showcaseDeliverables: [
      "Strukturiertes Architektur- & Prozess-Röntgen bestehender Tool-Landschaften",
      "Messbare Engpass- & Latenz-Bilanzierung über API- und Daten-Strecken",
      "Modularer Ziel-Bauplan mit klaren Schnittstellen- und Sicherheits-Grenzen",
      "Risikofreie Machbarkeits-Bewertung vor jeder produktiven Code-Änderung",
    ],
  },
  {
    id: "microflow-setup",
    stepCode: "TIER 02 // FESTPREIS",
    name: "MicroFlow Setup",
    tagline: "Schlüsselfertige Implementierung eines produktiven Kern-Workflows",
    priceLabel: "1.950 €",
    billingNote: "Garantierter Festpreis zzgl. USt. · kein Abo-Zwang",
    turnaround: "Go-Live in 7–10 Werktagen",
    featured: true,
    ctaLabel: "MicroFlow Setup anfragen",
    // HIER ECHTEN STRIPE-CHECKOUT- ODER DEPOSIT-LINK EINTRAGEN:
    checkoutOrBookingUrl: readEnv(
      "VITE_STRIPE_MICROFLOW_SETUP_URL",
      "https://buy.stripe.com/PLACEHOLDER_MICROFLOW_SETUP"
    ),
    recommendedTags: ["Lead-Gen", "Daten-Pipeline", "KI-Agenten"],
    deliverables: [
      "End-to-End Umsetzung eines definierten Use-Cases (Lead-Gen, Pipeline oder Agent)",
      "Deterministische Fehlerbehandlung, Logging & Alerting ohne Dritt-Lock-in",
      "Prompt-Cache-Härtung für bis zu 85 % geringere laufende LLM-Token-Kosten",
      "Dokumentation, Team-Einweisung & 30 Tage Stabilitäts-Garantie",
    ],
    showcaseBadge: "BLUEPRINT 02 // WORKFLOW-KERN",
    showcaseFocus: "Deterministische End-to-End Pipeline",
    showcaseStack: "Stack: TypeScript · Edge Workers · Prompt-Cache FinOps",
    showcaseDeliverables: [
      "End-to-End Referenz-Architektur für Lead-Gen-, ETL- oder Agenten-Pipelines",
      "Deterministische Fehlerbehandlung, strukturiertes Logging & Schema-Validierung",
      "Byte-stabile Prompt-Cache-Härtung für bis zu 85 % geringeren Token-Verbrauch",
      "Saubere Trennung von Datenebene, Geschäftslogik und externen Adaptern",
    ],
  },
  {
    id: "custom-agent-system",
    stepCode: "TIER 03 // CUSTOM SYSTEM",
    name: "Custom Agent-System",
    tagline: "Maßgeschneiderte Multi-Agenten-Infrastruktur & eigene MCP-Server",
    priceLabel: "ab 4.800 €",
    billingNote: "Projekt-Festpreis nach Scope · dedizierte Architektur",
    turnaround: "Sprint-Auslieferung in 2–4 Wochen",
    ctaLabel: "Architektur-Call sichern",
    // HIER ECHTEN BUCHUNGS- / DISCOVERY-CALL-LINK EINTRAGEN:
    checkoutOrBookingUrl: readEnv(
      "VITE_MICROFLOW_CUSTOM_BOOKING_URL",
      "https://cal.com/nobis23/PLACEHOLDER_CUSTOM_AGENT_SYSTEM"
    ),
    recommendedTags: ["KI-Agenten", "Daten-Pipeline"],
    deliverables: [
      "Mehrstufige Agenten-Orchestrierung mit deterministischem Qualitäts- & Sicherheits-Veto",
      "Eigene MCP-Tools, Datenbank-/ERP-Anbindung & Least-Privilege-Allowlists",
      "On-Premise, Cloudflare Edge oder eigene VPC — volle Code-Hoheit",
      "Persönlicher Architektur-Support & optionale SLA-Wartung",
    ],
    showcaseBadge: "BLUEPRINT 03 // MULTI-AGENTEN",
    showcaseFocus: "Autonome Orchestrierung & MCP-Infrastruktur",
    showcaseStack: "Stack: Multi-Agenten · Custom MCP · Least-Privilege Gate",
    showcaseDeliverables: [
      "Mehrstufige Agenten-Orchestrierung mit deterministischem Qualitäts- & Sicherheits-Veto",
      "Eigene MCP-Server, Datenbank-Anbindung & strikte Least-Privilege-Allowlists",
      "Lauffähig lokal, auf Cloudflare Edge oder in isolierten Cloud-Umgebungen",
      "Reproduzierbare Audit-Trails und automatisierte Selbsttests pro Modul",
    ],
  },
];

/* ============================================================================
 * 2. DIGITAL VAULT: SOFORT-DOWNLOADS (GUMROAD / STRIPE)
 * ============================================================================ */
export const DIGITAL_VAULT_PRODUCTS: DigitalVaultProduct[] = [
  {
    id: "acid-170-rack",
    code: "VAULT // AUDIO-01",
    title: "170 BPM Acid & Offbeat Bassline Rack (Ableton Live)",
    subtitle:
      "Phasenstabiles Ableton-Live-12-Instrument- & Effekt-Rack für rollende 170-BPM-Offbeat-Bässe, bissige 303-Lines und DnB-Reese-Druck.",
    priceBadge: "29 €",
    licenseNote: "Sofort-Download (.adg + 24-Bit WAV Stems) · 100 % Royalty-Free",
    categoryBadge: "ABLETON LIVE 12 · AUDIO PREVIEW",
    // HIER ECHTEN GUMROAD- ODER STRIPE-CHECKOUT-LINK EINTRAGEN:
    checkoutUrl: readEnv(
      "VITE_CHECKOUT_ACID_RACK_URL",
      "https://nobis23.gumroad.com/l/PLACEHOLDER_170_BPM_ACID_RACK"
    ),
    ctaLabel: "Sofort-Download sichern",
    audioPreviewSrc: "/audio/shift23/kombi_Kick_FetteKick_Walze.mp3",
    audioPreviewLabel: "170 BPM Kick + Offbeat Bassline Preview",
    secondaryAudioPreviewSrc: "/audio/shift23/preset_AcidMorgenlicht.mp3",
    features: [
      "8 kalibrierte Performance-Makros: WALZE, ACID CUTOFF, RESONANCE BITE, SUB MONO, ROAR, PUMP, DRIVE & NIGHT REVERB",
      "100 % Stock-Devices (Ableton Live 12 Suite/Standard kompatibel — null Dritt-Plugins nötig)",
      "Mono-geprüfter Subbass unter 110 Hz + Phasen-Rotation gegen Kick-Auslöschung",
      "Bonus: 16 MIDI-Patterns (h-Moll / d-Moll) & 12 One-Shot WAVs aus „Die Rache der Fraktale“",
    ],
    showcaseStatusBadge: "DSP SHOWCASE",
    showcaseFooterNote: "Nicht-kommerzieller Studio-Einblick · Live-Hörprobe oben direkt abspielbar",
    showcaseFeatures: [
      "8 kalibrierte Performance-Makros: WALZE, ACID CUTOFF, RESONANCE BITE, SUB MONO, ROAR, PUMP, DRIVE & NIGHT REVERB",
      "100 % native Ableton-Live-12-Signalkette ohne externe Drittanbieter-Abhängigkeiten",
      "Mono-geprüfter Subbass unter 110 Hz + Phasen-Rotation gegen Kick-Auslöschung",
      "Entstanden aus den Studio-Sessions zu „Die Rache der Fraktale“ (h-Moll / 170 BPM)",
    ],
  },
  {
    id: "modular-agent-blueprint",
    code: "VAULT // DEV-02",
    title: "Modular Agent Ruleset & Skill Blueprint",
    subtitle:
      "Das produktive Regel-, Prompt-Cache- und Skill-System für Entwickler, Solo-Founder und KI-Power-User (Claude Code, Antigravity & Cursor).",
    priceBadge: "39 €",
    licenseNote: "Sofort-Download (ZIP · Markdown, JSON Schemas & Zero-Dep CLI-Skripte)",
    categoryBadge: "DEVELOPER & AI POWER-USER",
    // HIER ECHTEN GUMROAD- ODER STRIPE-CHECKOUT-LINK EINTRAGEN:
    checkoutUrl: readEnv(
      "VITE_CHECKOUT_AGENT_BLUEPRINT_URL",
      "https://nobis23.gumroad.com/l/PLACEHOLDER_AGENT_SKILL_BLUEPRINT"
    ),
    ctaLabel: "Blueprint freischalten",
    features: [
      "Byte-stabile Global Rules für reproduzierbare 80–90 % Prompt-Cache-Trefferquoten",
      "10 modulare SKILL.md-Vorlagen inkl. Invarianten-Block, Selbsttest & Sicherheits-Allowlist",
      "Syzygos-Qualitäts-Gate: strukturierte Gegenprüfung vor jedem produktiven Commit",
      "Lebenslange Updates + kommerzielle Nutzung in eigenen Kunden- & Team-Repositories",
    ],
    showcaseStatusBadge: "SYSTEM BLUEPRINT",
    showcaseFooterNote: "Architektur-Dokumentation aus der Werkstatt · Kein Verkaufsangebot",
    showcaseFeatures: [
      "Byte-stabile Global Rules für reproduzierbare 80–90 % Prompt-Cache-Trefferquoten",
      "Modulare SKILL.md-Architektur inkl. Invarianten-Block, Selbsttest & Sicherheits-Allowlist",
      "Deterministisches Qualitäts-Gate zur strukturierten Gegenprüfung vor jedem Commit",
      "Zero-Dependency CLI-Werkzeuge für saubere, nachvollziehbare Entwickler-Workflows",
    ],
  },
];

/* ============================================================================
 * 3. FINTECH PWAs & REFINANZIERUNGS- / AFFILIATE-SLOTS
 * ============================================================================ */
export const FINTECH_PWA_LINKS = {
  // HIER DIE LIVE-URLS DEINER BEIDEN FINTECH-PWAs EINTRAGEN:
  aboTilgerPwaUrl: readEnv(
    "VITE_ABO_TILGER_PWA_URL",
    "https://financial-freedom.nobis23.com/"
  ),
  offensivTilgerPwaUrl: readEnv(
    "VITE_OFFENSIV_TILGER_PWA_URL",
    "https://financial-freedom.nobis23.com/"
  ),
};

export const AFFILIATE_DISCLOSURE =
  "Transparenz-Hinweis: Mit * markierte Wechsel- und Refinanzierungs-Slots sind Partner-Links. Bei erfolgreichem Abschluss erhält die Werkstatt ggf. eine Provision — für dich bleibt der Tarif identisch oder enthält sogar zusätzliches Start-/Cashback-Guthaben.";

export const PARTNER_OFFERS: PartnerOfferConfig[] = [
  {
    id: "slot-energy-fiber",
    category: "energy-internet",
    badge: "WECHSEL-HEBEL #1 · STROM & INTERNET *",
    partnerName: "Öko-Strom & Glasfaser Tarif-Radar",
    headline: "Grundversorger-Aufschlag & Alt-Router-Verträge in 5 Min. kappen",
    description:
      "Automatischer Altvertrags-Kündigungsservice inklusive Preisgarantie und Neukunden-Sofortbonus.",
    highlightMetric: "Ø 340 € – 520 € Ersparnis / Jahr",
    cashbackNotice: "Cashback-Hinweis: Bis zu 150 € Sofortbonus + 35 € Wechsel-Prämie nach Lieferstart.",
    ctaLabel: "Strom- & Internet-Tarif prüfen *",
    // HIER ECHTEN AFFILIATE-LINK (z. B. Check24 / Verivox / Durchblicker / Tarifcheck) EINTRAGEN:
    affiliateUrl: readEnv(
      "VITE_AFFILIATE_ENERGY_URL",
      "https://partner.example.com/PLACEHOLDER_ENERGY_INTERNET_SWITCH"
    ),
  },
  {
    id: "slot-mobile-sim",
    category: "mobile-stream",
    badge: "WECHSEL-HEBEL #2 · MOBILFUNK & DATEN *",
    partnerName: "5G Allnet-SIM Optimierer",
    headline: "Überteuerte 45-€-Mobilfunkverträge auf schlanke 9,99-€-Tarife senken",
    description:
      "Gleiches Netz, volle Rufnummern-Mitnahme und monatlich kündbare Optionen ohne versteckte Datenautomatik.",
    highlightMetric: "Bis zu 420 € Ersparnis / Jahr",
    cashbackNotice: "Cashback-Hinweis: Bis zu 50 € Wechselbonus bei Rufnummern-Mitnahme inklusive.",
    ctaLabel: "5G-Tarif-Vergleich öffnen *",
    // HIER ECHTEN MOBILFUNK-AFFILIATE-LINK EINTRAGEN:
    affiliateUrl: readEnv(
      "VITE_AFFILIATE_MOBILE_URL",
      "https://partner.example.com/PLACEHOLDER_MOBILE_5G_SWITCH"
    ),
  },
  {
    id: "slot-refinance-credit",
    category: "refinance-credit",
    badge: "REFINANZIERUNG · UMSCHULDUNG *",
    partnerName: "Zins-Senker & Kredit-Bündelung",
    headline: "Teuren Dispo (12–14 %) & Einzelkredite in eine schlanke Rate umschulden",
    description:
      "SCHUFA-neutraler Konditionsvergleich: Senke deinen Effektivzins und nutze die Differenz direkt als Tilgungs-Turbo.",
    highlightMetric: "Ø 3,2 % niedrigerer Effektivzins p.a.",
    cashbackNotice: "Vorteils-Hinweis: 100 % kostenlose Sondertilgungs-Optionen im Filter vorausgewählt.",
    ctaLabel: "Umschuldungs-Zins berechnen *",
    // HIER ECHTEN KREDIT-/UMSCHULDUNGS-AFFILIATE-LINK (z. B. Smava / Finanzcheck) EINTRAGEN:
    affiliateUrl: readEnv(
      "VITE_AFFILIATE_REFINANCE_URL",
      "https://partner.example.com/PLACEHOLDER_CREDIT_REFINANCE"
    ),
  },
  {
    id: "slot-cashback-vault",
    category: "cashback-account",
    badge: "TILGUNGS-KONTO · TAGESGELD & CASHBACK *",
    partnerName: "Separates Rücklagen- & Tilgungskonto",
    headline: "Freigewordene Abo-Euros automatisch vom Girokonto isolieren",
    description:
      "Kostenloses Unterkonto mit Dauerauftrag am Gehaltstag, damit deine Abo-Ersparnis zu 100 % in Tilgung oder Rücklage fließt.",
    highlightMetric: "0 € Kontoführung + Zins & Karten-Cashback",
    cashbackNotice: "Cashback-Hinweis: Startprämie nach Kontoeröffnung + laufendes Karten-Cashback.",
    ctaLabel: "Tilgungskonto ansehen *",
    // HIER ECHTEN KONTO-/DEPOT-AFFILIATE-LINK EINTRAGEN:
    affiliateUrl: readEnv(
      "VITE_AFFILIATE_ACCOUNT_URL",
      "https://partner.example.com/PLACEHOLDER_CASHBACK_ACCOUNT"
    ),
  },
];

/* ============================================================================
 * 4. URL-BUILDER MIT AUTOMATISCHEM TRACKING
 * ============================================================================ */
export function buildMonetizedUrl(
  baseUrl: string,
  options?: {
    campaign?: string;
    content?: string;
    extraParams?: Record<string, string>;
  }
): string {
  if (!baseUrl || baseUrl.startsWith("mailto:") || baseUrl.startsWith("#") || baseUrl.startsWith("/")) {
    return baseUrl;
  }

  try {
    const url = new URL(baseUrl);
    url.searchParams.set("utm_source", TRACKING_CONFIG.utmSource);
    url.searchParams.set("utm_medium", TRACKING_CONFIG.utmMedium);
    url.searchParams.set("utm_campaign", options?.campaign || TRACKING_CONFIG.defaultCampaign);
    if (options?.content) {
      url.searchParams.set("utm_content", options.content);
    }
    url.searchParams.set("subid", TRACKING_CONFIG.partnerSubId);

    if (options?.extraParams) {
      for (const [k, v] of Object.entries(options.extraParams)) {
        if (v) url.searchParams.set(k, v);
      }
    }
    return url.toString();
  } catch {
    return baseUrl;
  }
}
