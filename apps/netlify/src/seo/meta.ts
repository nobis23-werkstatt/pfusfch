import { SHOWCASE_MODE } from "../config/monetization.config";

export type RouteKey = "/" | "/abo-tilger" | "/offensiv-tilger";

export interface RouteSeoMeta {
  route: RouteKey;
  title: string;
  description: string;
  canonical: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  jsonLd: Record<string, unknown>;
}

export const ROUTE_SEO: Record<RouteKey, RouteSeoMeta> = {
  "/": {
    route: "/",
    title: SHOWCASE_MODE
      ? "NOBIS23 Werkstatt | FinTech Demos, AI & Interaktive Labs, 170 BPM Acid & Visuals"
      : "NOBIS23 Werkstatt | FinTech Apps, MicroFlow AI, 170 BPM Acid Lab & Visuals",
    description: SHOWCASE_MODE
      ? "NOBIS23 Werkstatt — Digital-Atelier & Portfolio für FinTech-Rechner (Abo-Tilger & Offensiv-Tilger), interaktive System-Labs (HOLON, KYBALION & Agentic Systems), 170 BPM Acid Techno / DnB und Cyber-Visuals."
      : "NOBIS23 Werkstatt — Digital-Atelier für FinTech-Tools (Abo-Tilger & Offensiv-Tilger), B2B KI-Automatisierung (MicroFlow Suite), 170 BPM Acid Techno / DnB & Ableton Racks sowie Anime-Visuals.",
    canonical: "https://nobis23.com/",
    ogTitle: SHOWCASE_MODE
      ? "NOBIS23 Werkstatt | FinTech Demos, AI & Interaktive Labs & 170 BPM Acid Lab"
      : "NOBIS23 Werkstatt | Digital-Atelier für FinTech, AI Workflows & 170 BPM Acid Lab",
    ogDescription: SHOWCASE_MODE
      ? "Vier Werkstatt-Sektoren unter einem Dach: FinTech Browser-Rechner, AI & Interaktive Labs (HOLON, KYBALION, Agentic Systems), 170 BPM Sound Lab und Visual Lab."
      : "Vier Werkstatt-Sektoren unter einem Dach: FinTech PWAs (/abo-tilger & /offensiv-tilger), MicroFlow B2B AI-Automation, Sound & Ableton Lab (NOBIS23 / Mind Shift / Mental Shift) und Visual Lab.",
    ogImage: "https://nobis23.com/og-image.png",
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebSite",
          "@id": "https://nobis23.com/#website",
          url: "https://nobis23.com/",
          name: "NOBIS23 Werkstatt",
          inLanguage: "de",
          description: SHOWCASE_MODE
            ? "Digital-Atelier & Portfolio für FinTech Browser-Rechner, AI & Interaktive Labs (HOLON, KYBALION, Agentic Systems), 170 BPM Acid Techno / DnB und Cyber-Visuals."
            : "Digital-Atelier für FinTech PWAs, MicroFlow B2B AI-Workflows, 170 BPM Acid Techno / DnB, Ableton Racks und Cyber-Anime Visuals.",
        },
        {
          "@type": "Organization",
          "@id": "https://nobis23.com/#organization",
          name: "NOBIS23 Werkstatt",
          url: "https://nobis23.com/",
          logo: "https://nobis23.com/apple-touch-icon.png",
          sameAs: [
            "https://open.spotify.com/artist/7at12xzRatvgeR29oi60it",
            "https://open.spotify.com/artist/6Wg761ae2Igsz1vbnQx4g3",
            "https://soundcloud.com/nobis23",
            "https://soundcloud.com/mentalshift23",
            "https://nobis23.gumroad.com",
          ],
        },
        {
          "@type": "MusicRecording",
          name: "Die Rache der Fraktale",
          byArtist: { "@type": "MusicGroup", name: "NOBIS23" },
          genre: "Acid Techno / 170 BPM",
          url: "https://soundcloud.com/nobis23/fraktalrache",
        },
      ],
    },
  },
  "/abo-tilger": {
    route: "/abo-tilger",
    title: "Abo-Tilger & Abo-Leck-Rechner | Jährliche Fixkosten senken | NOBIS23 Werkstatt",
    description:
      "Interaktiver Abo-Leck-Rechner: Entdecke versteckte Fixkosten bei Streaming, Mobilfunk, Software sowie Strom & Internet, berechne deine Jahres-Ersparnis sofort und rechne im Financial Freedom Cockpit weiter.",
    canonical: "https://nobis23.com/abo-tilger",
    ogTitle: "Abo-Tilger | Interaktiver Abo-Leck-Rechner & Wechsel-Cockpit",
    ogDescription:
      "Berechne in 15 Sekunden dein jährliches Einsparpotenzial über Streaming, Mobilfunk, SaaS und Energie — direkt im Browser ohne Login.",
    ogImage: "https://nobis23.com/og-image.png",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "NOBIS23 Abo-Tilger",
      applicationCategory: "FinanceApplication",
      operatingSystem: "Web, PWA, Android, iOS",
      url: "https://nobis23.com/abo-tilger",
      offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
      description:
        "Interaktiver Abo-Leck-Rechner und Fixkosten-Optimierer mit direkten Wechsel- und Refinanzierungs-Impulsen.",
    },
  },
  "/offensiv-tilger": {
    route: "/offensiv-tilger",
    title: "Offensiv-Tilger | Schneeball- vs. Lawinen-Prinzip Simulation | NOBIS23 Werkstatt",
    description:
      "Interaktive Tilgungs-Simulation: Vergleiche Schneeball- und Lawinen-Prinzip visuell in Echtzeit, sieh Zinsersparnis sowie Schuldenfrei-Datum und rechne im Financial Freedom Cockpit weiter.",
    canonical: "https://nobis23.com/offensiv-tilger",
    ogTitle: "Offensiv-Tilger | Visuelle Tilgungs-Simulation (Schneeball vs. Lawine)",
    ogDescription:
      "Simuliere Sondertilgungen, Zinslast und Monate bis zur vollständigen Schuldenfreiheit im direkten Methoden-Vergleich.",
    ogImage: "https://nobis23.com/og-image.png",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "NOBIS23 Offensiv-Tilger",
      applicationCategory: "FinanceApplication",
      operatingSystem: "Web, PWA, Android, iOS",
      url: "https://nobis23.com/offensiv-tilger",
      offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
      description:
        "Visuelle Tilgungs-Simulation zum Vergleich von Schneeball- und Lawinen-Methode mit Umschuldungs-Hebel.",
    },
  },
};

function escapeAttr(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function renderSeoHeadHtml(route: RouteKey): string {
  const meta = ROUTE_SEO[route];
  return [
    `<title>${escapeAttr(meta.title)}</title>`,
    `<meta name="description" content="${escapeAttr(meta.description)}">`,
    `<meta name="robots" content="index, follow, max-image-preview:large">`,
    `<link rel="canonical" href="${escapeAttr(meta.canonical)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="NOBIS23 Werkstatt">`,
    `<meta property="og:locale" content="de_AT">`,
    `<meta property="og:url" content="${escapeAttr(meta.canonical)}">`,
    `<meta property="og:title" content="${escapeAttr(meta.ogTitle)}">`,
    `<meta property="og:description" content="${escapeAttr(meta.ogDescription)}">`,
    `<meta property="og:image" content="${escapeAttr(meta.ogImage)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapeAttr(meta.ogTitle)}">`,
    `<meta name="twitter:description" content="${escapeAttr(meta.ogDescription)}">`,
    `<meta name="twitter:image" content="${escapeAttr(meta.ogImage)}">`,
    `<script type="application/ld+json">${JSON.stringify(meta.jsonLd)}</script>`,
  ].join("\n  ");
}
