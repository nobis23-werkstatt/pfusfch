import React, { useEffect, useState } from "react";
import { Menu, X, Radio, ArrowUpRight } from "lucide-react";
import type { RouteKey } from "../seo/meta";
import {
  HOLON_URL,
  KYBALION_URL,
  SHOWCASE_MODE,
  isExternalLabUrl,
} from "../config/monetization.config";

interface TickerEntry {
  tag: string;
  tone: "acid" | "cyan" | "magenta";
  label: string;
  href: string;
}

const TICKER_ITEMS: TickerEntry[] = [
  {
    tag: "RELEASE",
    tone: "acid",
    label: 'NOBIS23 — "Die Rache der Fraktale" (170 BPM Acid / Offbeat Engine aktiv)',
    href: "/#sound-lab",
  },
  {
    tag: "FINTECH",
    tone: "cyan",
    label: "Abo-Tilger & Offensiv-Tilger: Live-Leck-Rechner & Tilgungs-Simulator online",
    href: "/abo-tilger",
  },
  {
    tag: SHOWCASE_MODE ? "AI & LABS" : "B2B AI",
    tone: "acid",
    label: SHOWCASE_MODE
      ? "HOLON (7-Stufen-Systemreise), KYBALION (Klang-Geometrie) & Agentic Systems live"
      : "MicroFlow Suite: Freie Implementierungs-Slots für Agenten- & Daten-Pipelines",
    href: "/#b2b-ai",
  },
  {
    tag: "VAULT",
    tone: "magenta",
    label: "170 BPM Acid & Offbeat Bassline Rack (Ableton Live 12) + Modular Agent Blueprint",
    href: "/#digital-vault",
  },
  {
    tag: "CATALOG",
    tone: "cyan",
    label: "Mind Shift / Mental Shift & Widerspruch23 — 25.000+ SoundCloud Plays & Spotify EPs",
    href: "https://soundcloud.com/nobis23",
  },
];

interface WerkstattLayoutProps {
  activeRoute: RouteKey;
  children: React.ReactNode;
}

type SectionId = "fintech" | "b2b-ai" | "sound-lab" | "visual-lab";

export const WerkstattLayout: React.FC<WerkstattLayoutProps> = ({ activeRoute, children }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isFintechSubroute = activeRoute === "/abo-tilger" || activeRoute === "/offensiv-tilger";
  const [activeSection, setActiveSection] = useState<SectionId | null>(
    isFintechSubroute ? "fintech" : null
  );

  useEffect(() => {
    if (isFintechSubroute) {
      setActiveSection("fintech");
      return;
    }
    if (typeof window === "undefined") return;

    const sectionIds: SectionId[] = ["fintech", "b2b-ai", "sound-lab", "visual-lab"];

    const syncFromHash = () => {
      const raw = window.location.hash.replace(/^#/, "");
      if (raw === "digital-vault") {
        setActiveSection("sound-lab");
      } else if ((sectionIds as string[]).includes(raw)) {
        setActiveSection(raw as SectionId);
      }
    };

    const onScroll = () => {
      const triggerY = window.scrollY + 180;
      let current: SectionId | null = null;
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= triggerY) {
          current = id;
        }
      }
      if (current) {
        setActiveSection(current);
      } else if (window.scrollY < 160 && !window.location.hash) {
        setActiveSection(null);
      }
    };

    syncFromHash();
    onScroll();

    window.addEventListener("hashchange", syncFromHash);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("hashchange", syncFromHash);
      window.removeEventListener("scroll", onScroll);
    };
  }, [activeRoute, isFintechSubroute]);

  const navItems: {
    id: SectionId;
    num: string;
    title: string;
    numTone: "acid" | "cyan";
    href: string;
  }[] = [
    {
      id: "fintech",
      num: "01",
      title: "FINTECH",
      numTone: "acid",
      href: activeRoute === "/" ? "#fintech" : "/#fintech",
    },
    {
      id: "b2b-ai",
      num: "02",
      title: SHOWCASE_MODE ? "AI & LABS" : "B2B AI",
      numTone: "cyan",
      href: activeRoute === "/" ? "#b2b-ai" : "/#b2b-ai",
    },
    {
      id: "sound-lab",
      num: "03",
      title: "SOUND",
      numTone: "acid",
      href: activeRoute === "/" ? "#sound-lab" : "/#sound-lab",
    },
    {
      id: "visual-lab",
      num: "04",
      title: "VISUAL",
      numTone: "cyan",
      href: activeRoute === "/" ? "#visual-lab" : "/#visual-lab",
    },
  ];

  const renderTickerSet = (keyPrefix: string) =>
    TICKER_ITEMS.map((item, idx) => {
      const isExternal = item.href.startsWith("http");
      return (
        <a
          key={`${keyPrefix}-${idx}`}
          href={item.href}
          className="ticker-item"
          target={isExternal ? "_blank" : undefined}
          rel={isExternal ? "noopener noreferrer" : undefined}
        >
          <span className={`ticker-tag ${item.tone === "cyan" ? "" : item.tone}`}>{item.tag}</span>
          <span>{item.label}</span>
          <ArrowUpRight size={12} aria-hidden="true" />
        </a>
      );
    });

  return (
    <>
      <a className="skip-link" href="#main">
        Zum Hauptinhalt springen
      </a>

      {/* Globaler Werkstatt-Status / Aktuelle Releases Ticker */}
      <div className="status-ticker" role="region" aria-label="Werkstatt-Status und aktuelle Releases">
        <div className="status-ticker-inner">
          <div className="status-pill">
            <span className="pulse-dot" aria-hidden="true" />
            <Radio size={13} aria-hidden="true" />
            <span>WERKSTATT LIVE</span>
            <span className="hide-sm">// STAT-23</span>
          </div>
          <div className="ticker-viewport">
            <div className="ticker-track">
              {renderTickerSet("a")}
              {renderTickerSet("b")}
            </div>
          </div>
        </div>
      </div>

      {/* Hauptnavigation */}
      <nav className="w-nav" aria-label="Hauptnavigation">
        <div className="w-wrap w-nav-bar">
          <div className="w-nav-left">
            <a href="/" className="w-brand whitespace-nowrap shrink-0" aria-label="NOBIS23 Werkstatt Startseite">
              <span className="w-brand-mark shrink-0" aria-hidden="true" />
              <span>NOBIS23</span>
              <span className="w-brand-sub">WERKSTATT</span>
            </a>
          </div>

          <ul id="w-nav-menu" className={`w-nav-dock ${mobileOpen ? "open" : ""}`}>
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <li key={item.id} className="shrink-0">
                  <a
                    href={item.href}
                    aria-current={isActive ? "true" : undefined}
                    className={`w-nav-link whitespace-nowrap shrink-0 ${isActive ? "active" : ""}`}
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileOpen(false);
                    }}
                  >
                    <span className={`w-nav-num ${item.numTone}`}>{item.num}</span>
                    <span className="w-nav-label">{item.title}</span>
                  </a>
                </li>
              );
            })}
            <li className="w-nav-mobile-cta shrink-0">
              <a
                href={
                  SHOWCASE_MODE
                    ? activeRoute === "/"
                      ? "#architektur-log"
                      : "/#architektur-log"
                    : activeRoute === "/"
                      ? "#b2b-ai"
                      : "/#b2b-ai"
                }
                className="w-nav-cta whitespace-nowrap shrink-0"
                onClick={() => {
                  setActiveSection("b2b-ai");
                  setMobileOpen(false);
                }}
              >
                <span>{SHOWCASE_MODE ? "Kontakt" : "Projekt anfragen"}</span>
                <span aria-hidden="true">→</span>
              </a>
            </li>
          </ul>

          <div className="w-nav-right">
            <a
              href={
                SHOWCASE_MODE
                  ? activeRoute === "/"
                    ? "#architektur-log"
                    : "/#architektur-log"
                  : activeRoute === "/"
                    ? "#b2b-ai"
                    : "/#b2b-ai"
              }
              className="w-nav-cta w-nav-desktop-cta whitespace-nowrap shrink-0"
              onClick={() => setActiveSection("b2b-ai")}
            >
              <span>{SHOWCASE_MODE ? "Kontakt" : "Projekt anfragen"}</span>
              <span aria-hidden="true">→</span>
            </a>

            <button
              type="button"
              className="w-mobile-btn"
              aria-expanded={mobileOpen}
              aria-controls="w-nav-menu"
              onClick={() => setMobileOpen((prev) => !prev)}
            >
              {mobileOpen ? <X size={16} /> : <Menu size={16} />}
              <span>{mobileOpen ? "Schließen" : "Menü"}</span>
            </button>
          </div>
        </div>
      </nav>

      <main id="main">{children}</main>

      {/* Footer */}
      <footer className="w-footer">
        <div className="w-wrap">
          <div className="w-footer-grid">
            <div>
              <div className="w-brand" style={{ marginBottom: 10 }}>
                <span className="w-brand-mark" aria-hidden="true" />
                <span>NOBIS23</span>
                <span className="w-brand-sub">ATELIER</span>
              </div>
              <p style={{ color: "var(--muted)", fontSize: "0.88rem", maxWidth: 320 }}>
                {SHOWCASE_MODE
                  ? "Digital-Atelier aus Tirol für offene FinTech-Rechner, interaktive Denk- & Klang-Labs (HOLON & KYBALION), KI-Agenten-Architektur, 170-BPM-Synthese und Cyber-Visuals."
                  : "Digital-Atelier aus Tirol für präzise FinTech-Werkzeuge, autonome B2B-KI-Pipelines, 170-BPM-Synthese (NOBIS23 / Mind Shift / Mental Shift) und Cyber-Visuals."}
              </p>
              <div className="font-mono" style={{ fontSize: "0.72rem", color: "var(--dim)", marginTop: 14 }}>
                SYSTEM-ARCHITEKTUR // ZERO-BLOAT // MADE IN AUSTRIA
              </div>
            </div>

            <div className="w-footer-col">
              <h3>{SHOWCASE_MODE ? "[01–02] FinTech, AI & Labs" : "[01–02] FinTech & AI"}</h3>
              <ul>
                <li><a href="/abo-tilger">Abo-Tilger Demo-Rechner</a></li>
                <li><a href="/offensiv-tilger">Offensiv-Tilger Simulation</a></li>
                {SHOWCASE_MODE ? (
                  <>
                    <li>
                      <a
                        href={HOLON_URL}
                        target={isExternalLabUrl(HOLON_URL) ? "_blank" : undefined}
                        rel={isExternalLabUrl(HOLON_URL) ? "noopener noreferrer" : undefined}
                      >
                        HOLON System-Lernreise
                      </a>
                    </li>
                    <li>
                      <a
                        href={KYBALION_URL}
                        target={isExternalLabUrl(KYBALION_URL) ? "_blank" : undefined}
                        rel={isExternalLabUrl(KYBALION_URL) ? "noopener noreferrer" : undefined}
                      >
                        KYBALION Geometrie &amp; Klang
                      </a>
                    </li>
                    <li><a href="/#architektur-log">Agentic Systems Log</a></li>
                  </>
                ) : (
                  <>
                    <li><a href="/#b2b-ai">MicroFlow B2B Suite</a></li>
                    <li><a href="/#digital-vault">Digital Vault Blueprints</a></li>
                    <li><a href="https://wonder-engine.paul-live.workers.dev/" target="_blank" rel="noopener noreferrer">Wonder Engine PWA</a></li>
                  </>
                )}
              </ul>
            </div>

            <div className="w-footer-col">
              <h3>[03–04] Sound &amp; Visuals</h3>
              <ul>
                <li><a href="/#sound-lab">170 BPM Acid &amp; Ableton Lab</a></li>
                <li><a href="/plugins">SHIFT23 &amp; SHIFT23 FX (VST3)</a></li>
                <li><a href="/kitchen-buecher">Die 15 Kitchen-Bücher</a></li>
                <li><a href="/#visual-lab">Visual Lab Anime-Galerie</a></li>
                <li><a href="/portal-gun">Portal Gun Browser-Game</a></li>
                <li><a href="/anomalien">Feldlabor Anomalien</a></li>
              </ul>
            </div>

            <div className="w-footer-col">
              <h3>Kanäle &amp; Rechtliches</h3>
              <ul>
                <li><a href="https://soundcloud.com/nobis23" target="_blank" rel="noopener noreferrer">SoundCloud (NOBIS23)</a></li>
                <li><a href="https://soundcloud.com/mentalshift23" target="_blank" rel="noopener noreferrer">SoundCloud (MentalShift23)</a></li>
                <li><a href="https://open.spotify.com/artist/6Wg761ae2Igsz1vbnQx4g3" target="_blank" rel="noopener noreferrer">Spotify (MentalShift23)</a></li>
                <li><a href="https://open.spotify.com/artist/7at12xzRatvgeR29oi60it" target="_blank" rel="noopener noreferrer">Spotify (Widerspruch23)</a></li>
                <li><a href="/impressum">Impressum</a></li>
                <li><a href="/datenschutz">Datenschutz</a></li>
              </ul>
            </div>
          </div>

          <div
            className="font-mono"
            style={{
              marginTop: 36,
              paddingTop: 18,
              borderTop: "1px solid var(--line)",
              display: "flex",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 12,
              fontSize: "0.72rem",
              color: "var(--dim)",
            }}
          >
            <span>© 2026 NOBIS23 WERKSTATT · ALLE SYSTEME AKTIV</span>
            <span>
              {SHOWCASE_MODE
                ? "NICHT-KOMMERZIELLES PORTFOLIO & TECHNOLOGIE-SHOWCASE · KEIN VERKAUFSANGEBOT"
                : "OFFENLEGUNG: PARTNER- & CHECKOUT-LINKS SIND TRANSPARENT GEKENNZEICHNET"}
            </span>
          </div>
        </div>
      </footer>
    </>
  );
};
