import React from "react";
import { Check, Compass, Sparkles, Cpu, Send } from "lucide-react";
import { HOLON_URL, KYBALION_URL, isExternalLabUrl } from "../config/labs.config";
import { MICROFLOW_CONTACT } from "../config/monetization.config";

interface LabCardItem {
  id: string;
  badge: string;
  badgeTone: "acid" | "cyan" | "magenta";
  title: string;
  subtitle: string;
  highlightBoxTitle: string;
  highlightBoxMeta: string;
  featured?: boolean;
  bullets: string[];
  ctaLabel: string;
  href: string;
}

const LAB_CARDS: LabCardItem[] = [
  {
    id: "holon",
    badge: "LAB 01 // SYSTEM-LERNREISE",
    badgeTone: "acid",
    title: "HOLON",
    subtitle:
      "Interaktive 7-Stufen-Lernreise von der Zelle über Skala, Dichte und Organisation bis zur Kohärenz.",
    highlightBoxTitle: "7 Stufen emergenter System-Ordnung",
    highlightBoxMeta: "Zelle · Skala · Dichte · Organisation · Resonanz · Kohärenz",
    featured: true,
    bullets: [
      "Schrittweise visuelle Exploration, wie einfache Bausteine zu kohärenten Gesamtsystemen skalieren",
      "Interaktive Parameter & Übergänge statt statischer Lehrbuch-Diagramme",
      "Direkt im Browser erlebbar — ohne Login, ohne Tracking, optimiert für Desktop & Mobile",
    ],
    ctaLabel: "LERNREISE STARTEN →",
    href: HOLON_URL,
  },
  {
    id: "kybalion",
    badge: "LAB 02 // GEOMETRIE & KLANG",
    badgeTone: "cyan",
    title: "KYBALION",
    subtitle:
      "Die sieben hermetischen Naturgesetze aus dem Kybalion – interaktiv in Bewegung und Klang erlebbar.",
    highlightBoxTitle: "7 Prinzipien in Echtzeit-Synthese & Geometrie",
    highlightBoxMeta: "Geist · Entsprechung · Schwingung · Polarität · Rhythmus · Kausalität",
    bullets: [
      "Jedes der sieben Naturgesetze als spielbares visuelles und akustisches Echtzeit-Experiment",
      "Direkte Kopplung von geometrischer Bewegung, Frequenz-Verhältnissen und harmonischer Resonanz",
      "Verbindet zeitlose Naturphilosophie mit moderner WebAudio- und Canvas-Architektur",
    ],
    ctaLabel: "EXPERIMENT ÖFFNEN →",
    href: KYBALION_URL,
  },
  {
    id: "agentic-systems",
    badge: "LAB 03 // KI-ARCHITEKTUR",
    badgeTone: "magenta",
    title: "AGENTIC SYSTEMS",
    subtitle:
      "Multi-Agenten-Orchestrierung, Custom MCP-Server, Prompt-Cache-Optimierung und lokale RTX-Workflows.",
    highlightBoxTitle: "Modulare Agenten- & MCP-Werkbank",
    highlightBoxMeta: "Multi-Agenten · Zero-Dep MCP · Prompt-Cache · Lokale RTX-Pipelines",
    bullets: [
      "Mehrstufige Agenten-Orchestrierung mit deterministischem Qualitäts- und Sicherheits-Veto",
      "Eigene Model-Context-Protocol-Server (MCP) mit strikten Least-Privilege-Allowlists",
      "Byte-stabile Prompt-Cache-Strukturen und hybride Workflows auf lokaler RTX-Hardware",
    ],
    ctaLabel: "ARCHITEKTUR-LOG →",
    href: "#architektur-log",
  },
];

export const AiLabsShowcaseGrid: React.FC = () => {
  const exchangeMailHref = `mailto:${MICROFLOW_CONTACT.inquiryEmail}?subject=${encodeURIComponent(
    "[NOBIS23 Werkstatt] Fachlicher Austausch zu AI & Labs"
  )}`;

  return (
    <div>
      <div className="grid-3">
        {LAB_CARDS.map((lab, idx) => {
          const external = isExternalLabUrl(lab.href);
          const icon =
            idx === 0 ? (
              <Compass size={15} color="var(--acid)" />
            ) : idx === 1 ? (
              <Sparkles size={15} color="var(--cyan)" />
            ) : (
              <Cpu size={15} color="var(--magenta)" />
            );

          return (
            <article
              key={lab.id}
              className={`w-card ${lab.featured ? "featured" : ""}`}
              style={{ justifyContent: "space-between" }}
            >
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span className={`badge-chip ${lab.badgeTone}`}>{lab.badge}</span>
                  <span className="font-mono" style={{ fontSize: "0.66rem", color: "var(--muted)" }}>
                    {external ? "LIVE WEB-LAB" : "WERKSTATT-STACK"}
                  </span>
                </div>

                <h3 className="font-display" style={{ fontSize: "2rem", marginTop: 12 }}>
                  {lab.title}
                </h3>
                <p style={{ color: "var(--muted)", fontSize: "0.92rem", marginTop: 6 }}>
                  {lab.subtitle}
                </p>

                <div
                  style={{
                    margin: "16px 0",
                    padding: "12px 14px",
                    background: "#07090d",
                    border: "1px solid var(--line)",
                    borderRadius: "var(--radius-sm)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      fontWeight: 700,
                      fontSize: "0.9rem",
                      color: "var(--text)",
                    }}
                  >
                    {icon}
                    <span>{lab.highlightBoxTitle}</span>
                  </div>
                  <div className="font-mono" style={{ fontSize: "0.7rem", color: "var(--cyan)", marginTop: 5 }}>
                    {lab.highlightBoxMeta}
                  </div>
                </div>

                <ul className="check-list">
                  {lab.bullets.map((item) => (
                    <li key={item}>
                      <Check size={15} color="var(--acid)" style={{ flexShrink: 0, marginTop: 3 }} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div style={{ marginTop: 20 }}>
                <a
                  href={lab.href}
                  target={external ? "_blank" : undefined}
                  rel={external ? "noopener noreferrer" : undefined}
                  className={idx === 0 ? "btn-acid" : idx === 1 ? "btn-cyan" : "btn-outline"}
                  style={{ width: "100%" }}
                >
                  <span>{lab.ctaLabel}</span>
                </a>
              </div>
            </article>
          );
        })}
      </div>

      {/* Neutraler Architektur-Log & Portfolio-Kontakt (Anker für Card 03 & Header-Kontakt) */}
      <div
        id="architektur-log"
        className="w-card"
        style={{
          marginTop: 22,
          background: "linear-gradient(180deg, #0b0e15 0%, #07090d 100%)",
          borderColor: "var(--line-strong)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
          <div style={{ maxWidth: 760 }}>
            <div className="kicker-line">ARCHITEKTUR-LOG // AGENTIC SYSTEMS &amp; LOKALE WORKFLOWS</div>
            <h3 className="font-display" style={{ fontSize: "1.55rem", marginTop: 4 }}>
              Offene System-Notizen: Multi-Agenten, MCP &amp; lokale RTX-Pipelines
            </h3>
            <p style={{ color: "var(--muted)", fontSize: "0.9rem", marginTop: 6 }}>
              In der Werkstatt erproben wir reproduzierbare KI-Architekturen: deterministische
              Prüf-Gates gegen Modell-Halluzinationen, strikt typisierte MCP-Werkzeuge ohne
              Abhängigkeits-Ballast, byte-stabile Prompt-Caches sowie lokale Audio-/Inferenz-Strecken.
            </p>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <a
              href="https://wonder-engine.paul-live.workers.dev/"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-outline"
            >
              <span>Wonder Engine öffnen →</span>
            </a>
            <a href={exchangeMailHref} className="btn-acid">
              <Send size={14} />
              <span>Fachlicher Kontakt</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
