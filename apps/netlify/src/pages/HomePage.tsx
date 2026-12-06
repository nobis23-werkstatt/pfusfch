import React, { useState } from "react";
import {
  TrendingDown,
  Cpu,
  Headphones,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Zap,
  Layers,
} from "lucide-react";
import { WerkstattLayout } from "../components/WerkstattLayout";
import { SoundAbletonLab } from "../components/SoundAbletonLab";
import { VisualLabGallery } from "../components/VisualLabGallery";
import { MicroFlowOfferCard } from "../components/MicroFlowOfferCard";
import { AiLabsShowcaseGrid } from "../components/AiLabsShowcaseGrid";
import { FINANCIAL_FREEDOM_URL } from "../config/labs.config";
import { DigitalVaultGrid } from "../components/DigitalVaultGrid";
import {
  HOLON_URL,
  KYBALION_URL,
  PARTNER_OFFERS,
  SHOWCASE_MODE,
  buildMonetizedUrl,
  isExternalLabUrl,
} from "../config/monetization.config";

interface HomePageProps {
  b2bSectionSlot?: React.ReactNode;
  digitalVaultSlot?: React.ReactNode;
  refinanceHref?: string;
}

export const HomePage: React.FC<HomePageProps> = ({
  b2bSectionSlot,
  digitalVaultSlot,
  refinanceHref,
}) => {
  const defaultRefinanceSlot = PARTNER_OFFERS.find((o) => o.category === "refinance-credit");
  const resolvedRefinanceHref =
    refinanceHref ||
    (defaultRefinanceSlot
      ? buildMonetizedUrl(defaultRefinanceSlot.affiliateUrl, {
          campaign: "home_fintech_module",
          content: "refinance_cta",
        })
      : "/abo-tilger#wechsel-slots");
  // Interactive mini-states right inside the 4 Main-Viewport Modules
  const [fintechTab, setFintechTab] = useState<"abo" | "tilger">("abo");
  const [aiPreviewUseCase, setAiPreviewUseCase] = useState<"leadgen" | "pipeline" | "agents">("agents");
  const [labPreviewTab, setLabPreviewTab] = useState<"holon" | "kybalion" | "agentic">("holon");

  const aiPreviewCopy = {
    leadgen: {
      title: "Autonome Lead-Qualifizierung & CRM-Sync",
      metric: "−78 % manuelle Vorarbeit · < 90 Sek. Reaktionszeit",
    },
    pipeline: {
      title: "Deterministische ETL- & Reporting-Pipeline",
      metric: "PII-bereinigt · 0 € Dritt-SaaS-Lock-in · 24/7 Monitoring",
    },
    agents: {
      title: "Multi-Agenten-System mit Syzygos-Prüfgate",
      metric: "Prompt-Cache-optimiert (−85 % API-Kosten) · Audit-Trail",
    },
  }[aiPreviewUseCase];

  const labPreviewCopy = {
    holon: {
      title: "HOLON — 7-Stufen-Lernreise von Zelle bis Kohärenz",
      metric: "Skala · Dichte · Organisation · Interaktive System-Ordnung",
      ctaLabel: "Starten →",
      href: HOLON_URL,
    },
    kybalion: {
      title: "KYBALION — Sieben Naturgesetze in Bewegung & Klang",
      metric: "Schwingung · Polarität · Rhythmus · WebAudio-Geometrie",
      ctaLabel: "Öffnen →",
      href: KYBALION_URL,
    },
    agentic: {
      title: "AGENTIC SYSTEMS — Multi-Agenten, MCP & RTX-Workflows",
      metric: "Custom MCP-Server · Prompt-Cache · Lokale Inferenz",
      ctaLabel: "Log →",
      href: "#architektur-log",
    },
  }[labPreviewTab];

  return (
    <WerkstattLayout activeRoute="/">
      {/* HAUPT-VIEWPORT: WERKSTATT COCKPIT + 4 INTERAKTIVE MODULE */}
      <section className="hub-viewport" aria-labelledby="hub-main-heading">
        <div className="w-wrap">
          <div className="hub-header">
            <div>
              <div className="kicker-line">
                <span>NOBIS23.COM // DIGITAL-ATELIER &amp; SYSTEM-WERKSTATT</span>
              </div>
              <h1 id="hub-main-heading" className="hub-title">
                NOBIS23 <span className="accent-acid">WERKSTATT</span> — CODE,{" "}
                <span className="accent-cyan">CASHFLOW</span>{" "}
                <span className="whitespace-nowrap">&amp;{"\u00A0"}170{"\u00A0"}BPM</span>
              </h1>
              <p className="hub-lead">
                {SHOWCASE_MODE
                  ? "Offenes Portfolio & Digital-Atelier: interaktive Browser-Rechner, erlebbare Denk- & Klang-Labs (HOLON & KYBALION), modulare KI-Agenten-Architektur, 170-BPM-Acid-Synthese und Cyber-Visuals."
                  : "Präzisions-Software gegen stille Fixkosten, schlüsselfertige B2B-KI-Automatisierung (MicroFlow Suite), kompromisslose 170-BPM-Acid-/DnB-Synthese und kuratierte Cyber-Visuals — gebaut unter einem Dach."}
              </p>
            </div>

            <div className="hub-telemetry" aria-label="Werkstatt System-Telemetrie">
              <div className="telemetry-cell acid">
                <div className="telemetry-label whitespace-nowrap">SEKTOREN AKTIV</div>
                <div className="telemetry-val whitespace-nowrap">04 // FULL STACK</div>
              </div>
              <div className="telemetry-cell cyan">
                <div className="telemetry-label whitespace-nowrap">AUDIO ENGINE</div>
                <div className="telemetry-val whitespace-nowrap">170{"\u00A0"}BPM · 303/DNB</div>
              </div>
              <div className="telemetry-cell">
                <div className="telemetry-label whitespace-nowrap">FINTECH PWAS</div>
                <div className="telemetry-val whitespace-nowrap">2 LIVE RECHNER</div>
              </div>
              <div className="telemetry-cell acid">
                <div className="telemetry-label whitespace-nowrap">
                  {SHOWCASE_MODE ? "AI & LABS" : "B2B MICROFLOW"}
                </div>
                <div className="telemetry-val whitespace-nowrap">
                  {SHOWCASE_MODE ? "03 LIVE LABS" : "SLOTS OFFEN"}
                </div>
              </div>
            </div>
          </div>

          {/* 4 INTERAKTIVE WERKSTATT-MODULE DIREKT IM HAUPT-VIEWPORT */}
          <div className="module-matrix">
            {/* [01] FINTECH & APPS */}
            <article
              className="w-module-card"
              style={{ "--module-accent": "var(--acid)" } as React.CSSProperties}
            >
              <div>
                <div className="mod-top">
                  <span className="mod-index">[01] FINTECH &amp; APPS</span>
                  <span className="mod-status">
                    <TrendingDown size={13} style={{ verticalAlign: "-2px" }} /> CASHFLOW-OPTIMIERUNG
                  </span>
                </div>
                <h2 className="mod-heading">Abo-Tilger &amp; Offensiv-Tilger</h2>
                <p className="mod-desc">
                  {SHOWCASE_MODE
                    ? "Zwei offene, kostenlose Portfolio-Rechner im Browser: stille Abo-Lecks sichtbar machen und Tilgungs-Strategien mathematisch simulieren."
                    : "Stille Abo-Lecks stoppen und Kredite mathematisch schneller tilgen — inklusive direkter Wechsel- & Refinanzierungs-Hebel."}
                </p>

                <div className="mod-console" style={{ marginTop: 14 }}>
                  <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
                    <button
                      type="button"
                      className={`btn-ghost ${fintechTab === "abo" ? "active" : ""}`}
                      onClick={() => setFintechTab("abo")}
                    >
                      Abo-Leck Preview
                    </button>
                    <button
                      type="button"
                      className={`btn-ghost ${fintechTab === "tilger" ? "active" : ""}`}
                      onClick={() => setFintechTab("tilger")}
                    >
                      Tilgungs-Turbo Preview
                    </button>
                  </div>

                  {fintechTab === "abo" ? (
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                      <div>
                        <div className="font-mono" style={{ fontSize: "0.7rem", color: "var(--muted)" }}>
                          Ø HAUSHALTS-LECK (STREAMING + MOBIL + STROM)
                        </div>
                        <div className="font-mono" style={{ fontSize: "1.2rem", fontWeight: 700, color: "var(--acid)" }}>
                          864 € – 1.420 € / Jahr frei
                        </div>
                      </div>
                      <a href="/abo-tilger" className="btn-outline whitespace-nowrap shrink-0" style={{ padding: "8px 12px" }}>
                        Berechnen →
                      </a>
                    </div>
                  ) : (
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                      <div>
                        <div className="font-mono" style={{ fontSize: "0.7rem", color: "var(--muted)" }}>
                          LAWINEN- VS. SCHNEEBALL-SIMULATION
                        </div>
                        <div className="font-mono" style={{ fontSize: "1.2rem", fontWeight: 700, color: "var(--cyan)" }}>
                          Bis zu 14 Monate früher schuldenfrei
                        </div>
                      </div>
                      <a href="/offensiv-tilger" className="btn-outline whitespace-nowrap shrink-0" style={{ padding: "8px 12px" }}>
                        Simulieren →
                      </a>
                    </div>
                  )}
                </div>
              </div>

              <div className="mod-actions">
                <a href="/abo-tilger" className="btn-acid">
                  /abo-tilger starten <ArrowRight size={14} />
                </a>
                <a href="/offensiv-tilger" className="btn-cyan">
                  /offensiv-tilger
                </a>
                {!SHOWCASE_MODE && (
                  <a
                    href={resolvedRefinanceHref}
                    target={resolvedRefinanceHref.startsWith("http") ? "_blank" : undefined}
                    rel={resolvedRefinanceHref.startsWith("http") ? "noopener noreferrer" : undefined}
                    className="btn-ghost"
                  >
                    Refinanzierungs-Check *
                  </a>
                )}
              </div>
            </article>

            {/* [02] AI & LABS (SHOWCASE) / B2B AUTOMATION & AI */}
            <article
              className="w-module-card"
              style={{ "--module-accent": "var(--cyan)" } as React.CSSProperties}
            >
              <div>
                <div className="mod-top">
                  <span className="mod-index">
                    {SHOWCASE_MODE ? "[02] AI & LABS" : "[02] B2B AUTOMATION & AI"}
                  </span>
                  <span className="mod-status">
                    <Cpu size={13} style={{ verticalAlign: "-2px" }} />{" "}
                    {SHOWCASE_MODE ? "INTERAKTIVE SYSTEME" : "MICROFLOW SUITE"}
                  </span>
                </div>
                <h2 className="mod-heading">
                  {SHOWCASE_MODE
                    ? "AI, Systeme & Interaktive Labs"
                    : "MicroFlow Suite & Custom AI Agents"}
                </h2>
                <p className="mod-desc">
                  {SHOWCASE_MODE
                    ? "Interaktive Denk-Modelle, 7-stufige System-Lernreisen in Bewegung & Klang sowie modulare KI-Agenten-Architekturen."
                    : "Produktionsreife KI-Agenten-Workflows, Daten-Pipelines und automatisierte Backoffice-Prozesse zum klaren Festpreis statt endloser Beratung."}
                </p>

                {SHOWCASE_MODE ? (
                  <div className="mod-console" style={{ marginTop: 14 }}>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
                      {(
                        [
                          ["holon", "HOLON"],
                          ["kybalion", "KYBALION"],
                          ["agentic", "Agentic Systems"],
                        ] as const
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          className={`btn-ghost ${labPreviewTab === key ? "active" : ""}`}
                          onClick={() => setLabPreviewTab(key)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                      <div>
                        <div style={{ fontSize: "0.9rem", fontWeight: 700, color: "var(--text)" }}>
                          {labPreviewCopy.title}
                        </div>
                        <div className="font-mono" style={{ fontSize: "0.72rem", color: "var(--cyan)", marginTop: 4 }}>
                          {labPreviewCopy.metric}
                        </div>
                      </div>
                      <a
                        href={labPreviewCopy.href}
                        target={isExternalLabUrl(labPreviewCopy.href) ? "_blank" : undefined}
                        rel={isExternalLabUrl(labPreviewCopy.href) ? "noopener noreferrer" : undefined}
                        className="btn-outline whitespace-nowrap shrink-0"
                        style={{ padding: "8px 12px" }}
                      >
                        {labPreviewCopy.ctaLabel}
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="mod-console" style={{ marginTop: 14 }}>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
                      {(
                        [
                          ["agents", "KI-Agenten"],
                          ["leadgen", "Lead-Gen"],
                          ["pipeline", "Daten-Pipeline"],
                        ] as const
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          className={`btn-ghost ${aiPreviewUseCase === key ? "active" : ""}`}
                          onClick={() => setAiPreviewUseCase(key)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                      <div>
                        <div style={{ fontSize: "0.9rem", fontWeight: 700, color: "var(--text)" }}>
                          {aiPreviewCopy.title}
                        </div>
                        <div className="font-mono" style={{ fontSize: "0.72rem", color: "var(--cyan)", marginTop: 4 }}>
                          {aiPreviewCopy.metric}
                        </div>
                      </div>
                      <a
                        href="#microflow-direkt-anfrage"
                        className="btn-outline whitespace-nowrap shrink-0"
                        style={{ padding: "8px 12px" }}
                      >
                        Anfragen →
                      </a>
                    </div>
                  </div>
                )}
              </div>

              <div className="mod-actions">
                {SHOWCASE_MODE ? (
                  <>
                    <a href="#b2b-ai" className="btn-acid">
                      <span>Alle 3 Labs &amp; Systeme</span>
                      <ArrowRight size={14} />
                    </a>
                    <a
                      href={HOLON_URL}
                      target={isExternalLabUrl(HOLON_URL) ? "_blank" : undefined}
                      rel={isExternalLabUrl(HOLON_URL) ? "noopener noreferrer" : undefined}
                      className="btn-cyan"
                    >
                      HOLON
                    </a>
                    <a
                      href={KYBALION_URL}
                      target={isExternalLabUrl(KYBALION_URL) ? "_blank" : undefined}
                      rel={isExternalLabUrl(KYBALION_URL) ? "noopener noreferrer" : undefined}
                      className="btn-outline"
                    >
                      KYBALION
                    </a>
                  </>
                ) : (
                  <>
                    <a href="#b2b-ai" className="btn-acid">
                      <span>MicroFlow Pakete &amp; Anfrage</span>
                      <ArrowRight size={14} />
                    </a>
                    <a href="#digital-vault" className="btn-outline">
                      Agent Blueprints
                    </a>
                  </>
                )}
              </div>
            </article>

            {/* [03] SOUND & ABLETON LAB */}
            <article
              className="w-module-card"
              style={{ "--module-accent": "var(--magenta)" } as React.CSSProperties}
            >
              <div>
                <div className="mod-top">
                  <span className="mod-index">[03] SOUND &amp; ABLETON LAB</span>
                  <span className="mod-status">
                    <Headphones size={13} style={{ verticalAlign: "-2px" }} /> 170 BPM ACID / DNB
                  </span>
                </div>
                <h2 className="mod-heading">NOBIS23 · Mind Shift · Mental Shift</h2>
                <p className="mod-desc">
                  Direkt im Browser anhören: „Die Rache der Fraktale“ (170 BPM Acid Engine),
                  Studio-Tracks, SHIFT23 VST3 sowie Ableton-Racks &amp; Sample-Packs.
                </p>

                <div className="mod-console" style={{ marginTop: 14 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                    <div>
                      <div className="font-mono" style={{ fontSize: "0.68rem", color: "var(--magenta)" }}>
                        FEATURED TRACK + ABLETON RACK
                      </div>
                      <div style={{ fontWeight: 700, fontSize: "0.94rem" }}>
                        NOBIS23 — „Die Rache der Fraktale“ · 170 BPM h-Moll
                      </div>
                    </div>
                    <span className="badge-chip magenta">303 LIVE</span>
                  </div>
                </div>
              </div>

              <div className="mod-actions">
                <a href="#sound-lab" className="btn-acid">
                  <span>{SHOWCASE_MODE ? "Player & Studio-Showcase" : "Player & Ableton Vault öffnen"}</span>
                  <ArrowRight size={14} />
                </a>
                <a href="/plugins" className="btn-outline">
                  SHIFT23 VST3
                </a>
                {!SHOWCASE_MODE && (
                  <a href="/kitchen-buecher" className="btn-ghost">
                    15 Kitchen-Bücher
                  </a>
                )}
              </div>
            </article>

            {/* [04] VISUAL LAB */}
            <article
              className="w-module-card"
              style={{ "--module-accent": "var(--amber)" } as React.CSSProperties}
            >
              <div>
                <div className="mod-top">
                  <span className="mod-index">[04] VISUAL LAB</span>
                  <span className="mod-status">
                    <Sparkles size={13} style={{ verticalAlign: "-2px" }} /> CYBER-ANIME &amp; ART
                  </span>
                </div>
                <h2 className="mod-heading">Kuratierte Anime-Visuals &amp; Artworks</h2>
                <p className="mod-desc">
                  Dunkle Cyber-Anime-Ästhetik, Fraktal-Cover-Studien und Neon-Welten für Releases,
                  Stage-Visuals und High-Contrast-Interfaces.
                </p>

                <div
                  className="mod-console"
                  style={{
                    marginTop: 14,
                    display: "grid",
                    gridTemplateColumns: "repeat(4, 1fr)",
                    gap: 8,
                  }}
                >
                  {[
                    "/img/visual-lab/anime-fractal-revenge.svg",
                    "/img/visual-lab/anime-tokyo-subbass.svg",
                    "/img/visual-lab/anime-neural-operator.svg",
                    "/img/visual-lab/anime-shrine-170bpm.svg",
                  ].map((src, i) => (
                    <a
                      key={src}
                      href="#visual-lab"
                      style={{
                        display: "block",
                        borderRadius: 4,
                        overflow: "hidden",
                        border: "1px solid var(--line-strong)",
                        aspectRatio: "1 / 1",
                      }}
                    >
                      <img
                        src={src}
                        alt={`Visual Lab Vorschau 0${i + 1}`}
                        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                      />
                    </a>
                  ))}
                </div>
              </div>

              <div className="mod-actions">
                <a href="#visual-lab" className="btn-acid">
                  Galerie &amp; Lightbox öffnen <ArrowRight size={14} />
                </a>
                <a href="/portal-gun" className="btn-outline">
                  Portal Gun (471 Welten)
                </a>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* SEKTOR [01] DEEP DIVE: FINTECH & APPS */}
      <section id="fintech" className="w-section">
        <div className="w-wrap">
          <div className="w-section-head">
            <div>
              <div className="kicker-line">[01] FINTECH &amp; APPS // CASHFLOW-WERKZEUGE</div>
              <h2 className="w-section-title">Freies Kapital statt stiller Zins- &amp; Abo-Lecks</h2>
              <p className="w-section-sub">
                Zwei spezialisierte Web-Apps ohne Registrierungszwang: Erst laufende Fixkosten im
                Abo-Tilger entschlacken, dann die frei gewordene Rate im Offensiv-Tilger gezielt in
                die Entschuldung oder Umschuldung lenken.
              </p>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <a href="/abo-tilger" className="btn-acid">
                Zum Abo-Leck-Rechner →
              </a>
              <a href="/offensiv-tilger" className="btn-cyan">
                Zur Tilgungs-Simulation →
              </a>
            </div>
          </div>

          <div className="grid-2">
            <div className="w-card featured">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="badge-chip acid">ROUTE // /ABO-TILGER</span>
                <ShieldCheck size={18} color="var(--acid)" />
              </div>
              <h3 className="font-display" style={{ fontSize: "1.9rem" }}>
                Abo-Tilger: Jährliche Lecks sofort sichtbar machen
              </h3>
              <p style={{ color: "var(--muted)", fontSize: "0.94rem" }}>
                Wähle deine aktiven Verträge aus Streaming, Mobilfunk, Software/Cloud und
                Strom/Internet. Der Rechner summiert deine reale Jahreslast und zeigt geprüfte
                Wechsel- &amp; Cashback-Alternativen.
              </p>
              <ul className="check-list">
                <li><span className="check-bullet">[+]</span><span>Sofort-Berechnung von Monats-, Jahres- und 5-Jahres-Ersparnis</span></li>
                <li><span className="check-bullet">[+]</span><span>100 % lokal im Browser berechnet — keine Konto-Verknüpfung nötig</span></li>
                <li><span className="check-bullet">[+]</span><span>Direkter Übergang in die Abo-Tilger PWA &amp; Wechsel-Slots</span></li>
              </ul>
              <div style={{ marginTop: "auto", paddingTop: 10, display: "flex", gap: 10, flexWrap: "wrap" }}>
                <a href="/abo-tilger" className="btn-acid">
                  Abo-Leck jetzt berechnen <ArrowRight size={14} />
                </a>
                {!SHOWCASE_MODE && (
                  <a href="/abo-tilger#wechsel-slots" className="btn-outline">
                    Tarif- &amp; Wechsel-Check
                  </a>
                )}
              </div>
            </div>

            <div className="w-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="badge-chip cyan">ROUTE // /OFFENSIV-TILGER</span>
                <Zap size={18} color="var(--cyan)" />
              </div>
              <h3 className="font-display" style={{ fontSize: "1.9rem" }}>
                Offensiv-Tilger: Schneeball vs. Lawine live vergleichen
              </h3>
              <p style={{ color: "var(--muted)", fontSize: "0.94rem" }}>
                Psychologischer Schnellstart (kleinster Saldo zuerst) oder mathematisches
                Zins-Minimum (höchster Effektivzins zuerst)? Simuliere deinen Tilgungspfad visuell
                inklusive Sondertilgungs-Regler und Umschuldungs-Option.
              </p>
              <ul className="check-list">
                <li><span className="check-bullet">[+]</span><span>Echtzeit-Kurvenvergleich für Restschuld, Zinslast &amp; Laufzeit</span></li>
                <li><span className="check-bullet">[+]</span><span>Kombinierbar mit deiner Ersparnis aus dem Abo-Tilger</span></li>
                <li><span className="check-bullet">[+]</span><span>Nahtloser Absprung in die vollständige Offensiv-Tilger PWA</span></li>
              </ul>
              <div style={{ marginTop: "auto", paddingTop: 10, display: "flex", gap: 10, flexWrap: "wrap" }}>
                <a href="/offensiv-tilger" className="btn-cyan">
                  Tilgungs-Simulation öffnen <ArrowRight size={14} />
                </a>
                {!SHOWCASE_MODE && (
                  <a href="/offensiv-tilger#umschuldung" className="btn-outline">
                    Refinanzierungs-Hebel prüfen
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="w-card" style={{ marginTop: 22 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
              <div style={{ maxWidth: 760 }}>
                <span className="badge-chip acid">LIVE WEB-LAB // FINANCIAL FREEDOM</span>
                <h3 className="font-display" style={{ fontSize: "1.55rem", marginTop: 8 }}>
                  Financial Freedom Cockpit: Leck-Scanner, Tilgung &amp; Freiheits-Simulator
                </h3>
                <p style={{ color: "var(--muted)", fontSize: "0.9rem", marginTop: 6 }}>
                  Eigenständiges Cockpit für Cashflow, Tilgungsplan und den Weg zur finanziellen Freiheit.
                  Alles wird lokal im Browser berechnet — ohne Login.
                </p>
              </div>
              <a href={FINANCIAL_FREEDOM_URL} target="_blank" rel="noopener noreferrer" className="btn-acid">
                Cockpit öffnen <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* SEKTOR [02] DEEP DIVE: AI & INTERAKTIVE LABS (SHOWCASE) / B2B AUTOMATION & AI */}
      <section id="b2b-ai" className="w-section">
        <div className="w-wrap">
          <div className="w-section-head">
            <div>
              <div className="kicker-line">
                {SHOWCASE_MODE
                  ? "[02] AI, SYSTEME & INTERAKTIVE LABS // DENK-MODELLE & ARCHITEKTUR"
                  : "[02] B2B AUTOMATION & AI // MICROFLOW SUITE"}
              </div>
              <h2 className="w-section-title">
                {SHOWCASE_MODE
                  ? "Interaktive System-Labs & KI-Architektur"
                  : "Autonome Workflows & KI-Systeme mit ROI-Fokus"}
              </h2>
              <p className="w-section-sub">
                {SHOWCASE_MODE
                  ? "Drei offene Experimentier- und System-Räume aus der Werkstatt: von emergenter Ordnung in HOLON über klingende Geometrie im KYBALION bis zu lokaler Multi-Agenten- und RTX-Orchestrierung."
                  : "Keine fragilen No-Code-Spielereien: Wir bauen deterministische Daten-Pipelines, Prompt-Cache-gehärtete KI-Agenten und saubere API-Brücken mit klaren Abnahme-Kriterien."}
              </p>
            </div>
            <span className="badge-chip acid">
              <Layers size={13} />{" "}
              {SHOWCASE_MODE ? "OPEN PORTFOLIO LABS · DIREKT IM BROWSER" : "FESTPREIS-STUFEN & DIREKT-BUCHUNG"}
            </span>
          </div>

          {b2bSectionSlot ?? (SHOWCASE_MODE ? <AiLabsShowcaseGrid /> : <MicroFlowOfferCard />)}
        </div>
      </section>

      {/* SEKTOR [03] DEEP DIVE: SOUND & ABLETON LAB + DIGITAL VAULT */}
      <section id="sound-lab" className="w-section">
        <div className="w-wrap">
          <div className="w-section-head">
            <div>
              <div className="kicker-line">[03] SOUND &amp; ABLETON LAB // 170 BPM SYNTHESE</div>
              <h2 className="w-section-title">Sound-Deck, Ableton Racks &amp; Digital Vault</h2>
              <p className="w-section-sub">
                {SHOWCASE_MODE
                  ? "Höre aktuelle Produktionen von NOBIS23, Mind Shift und Mental Shift direkt im Browser vor — inklusive interaktiver Hörproben unserer Ableton-Signalketten und Entwickler-Blueprints."
                  : "Höre aktuelle Produktionen von NOBIS23, Mind Shift und Mental Shift direkt im Browser vor und lade dir die produktionsfertigen Ableton-Racks und Entwickler-Blueprints ohne Umwege herunter."}
              </p>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <a href="/plugins" className="btn-outline">SHIFT23 VST3 Details →</a>
              {!SHOWCASE_MODE && <a href="/kitchen-buecher" className="btn-outline">Alle 15 Kitchen-Bücher →</a>}
            </div>
          </div>

          <div id="digital-vault">
            <SoundAbletonLab vaultSlot={digitalVaultSlot ?? <DigitalVaultGrid />} />
          </div>
        </div>
      </section>

      {/* SEKTOR [04] DEEP DIVE: VISUAL LAB */}
      <section id="visual-lab" className="w-section">
        <div className="w-wrap">
          <div className="w-section-head">
            <div>
              <div className="kicker-line">[04] VISUAL LAB // CYBER-ANIME &amp; ARTWORKS</div>
              <h2 className="w-section-title">Visuelles Labor der Werkstatt</h2>
              <p className="w-section-sub">
                Kuratierte Artworks zwischen Neo-Anime, heiliger Fraktal-Geometrie und dunkler
                Club-Ikonografie — optimiert für hochauflösende OLED-Displays und Cover-Releases.
              </p>
            </div>
            <a href="/anomalien" className="btn-outline">
              Zum Feldlabor Anomalien →
            </a>
          </div>

          <VisualLabGallery />
        </div>
      </section>
    </WerkstattLayout>
  );
};
