import React, { useMemo, useState } from "react";
import {
  CheckSquare,
  Square,
  Smartphone,
  Tv,
  Cpu,
  Zap,
  ArrowUpRight,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { WerkstattLayout } from "../components/WerkstattLayout";
import { PartnerOfferSlot } from "../components/PartnerOfferSlot";
import { FINTECH_PWA_LINKS, SHOWCASE_MODE, buildMonetizedUrl } from "../config/monetization.config";

interface LeakPreset {
  id: string;
  group: "Streaming" | "Mobilfunk" | "Software" | "Strom/Internet";
  label: string;
  typicalMonthlyEur: number;
  optimizedMonthlyEur: number;
  leverHint: string;
  defaultSelected: boolean;
}

const ABO_PRESETS: LeakPreset[] = [
  {
    id: "streaming-video",
    group: "Streaming",
    label: "Parallel-Streaming (Netflix, Sport, Prime, Disney+)",
    typicalMonthlyEur: 38,
    optimizedMonthlyEur: 13,
    leverHint: "Monats-Rotation statt 4 Dauer-Abos parallel",
    defaultSelected: true,
  },
  {
    id: "streaming-audio",
    group: "Streaming",
    label: "Musik-, Hörbuch- & Gaming-Pässe",
    typicalMonthlyEur: 24,
    optimizedMonthlyEur: 11,
    leverHint: "Duo-/Family-Bündelung & Karteileichen streichen",
    defaultSelected: false,
  },
  {
    id: "mobile-contract",
    group: "Mobilfunk",
    label: "Mobilfunk-Altvertrag (inkl. abbezahltem Smartphone)",
    typicalMonthlyEur: 45,
    optimizedMonthlyEur: 12,
    leverHint: "Wechsel auf 5G-SIM-Only im identischen Netz",
    defaultSelected: true,
  },
  {
    id: "software-cloud",
    group: "Software",
    label: "Software, Cloud-Speicher & KI-Abos (SaaS)",
    typicalMonthlyEur: 49,
    optimizedMonthlyEur: 19,
    leverHint: "Doppelte KI-/Design-Tools konsolidieren",
    defaultSelected: true,
  },
  {
    id: "strom-tarif",
    group: "Strom/Internet",
    label: "Strom-Grundversorgung / ungeprüfter Alt-Tarif",
    typicalMonthlyEur: 115,
    optimizedMonthlyEur: 82,
    leverHint: "Tarifwechsel mit Preisgarantie + Sofortbonus",
    defaultSelected: true,
  },
  {
    id: "internet-fiber",
    group: "Strom/Internet",
    label: "DSL / Kabel / Glasfaser + Miet-Router-Aufschlag",
    typicalMonthlyEur: 54,
    optimizedMonthlyEur: 37,
    leverHint: "Neukunden-Kondition + eigener Router",
    defaultSelected: false,
  },
];

function formatEur(val: number): string {
  return val.toLocaleString("de-DE", { maximumFractionDigits: 0 }) + " €";
}

export const AboTilgerPage: React.FC = () => {
  const [selectedIds, setSelectedIds] = useState<string[]>(
    ABO_PRESETS.filter((p) => p.defaultSelected).map((p) => p.id)
  );
  const [customExtraLeakMonthly, setCustomExtraLeakMonthly] = useState<number>(15);

  const toggleAbo = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const metrics = useMemo(() => {
    const activeItems = ABO_PRESETS.filter((p) => selectedIds.includes(p.id));
    const currentMonthly =
      activeItems.reduce((sum, item) => sum + item.typicalMonthlyEur, 0) + customExtraLeakMonthly;
    const optimizedMonthly = activeItems.reduce((sum, item) => sum + item.optimizedMonthlyEur, 0);
    const monthlySavings = Math.max(0, currentMonthly - optimizedMonthly);
    const annualSavings = monthlySavings * 12;
    // 5-year compounded effect at 5% p.a. (or saved loan interest)
    const fiveYearCompound = Math.round(monthlySavings * 68.0);

    return {
      activeCount: activeItems.length,
      currentMonthly,
      optimizedMonthly,
      monthlySavings,
      annualSavings,
      fiveYearCompound,
    };
  }, [selectedIds, customExtraLeakMonthly]);

  const pwaHref = buildMonetizedUrl(FINTECH_PWA_LINKS.aboTilgerPwaUrl, {
    campaign: "abo_tilger_route",
    content: "hero_pwa_cta",
    extraParams: {
      annual_save: String(metrics.annualSavings),
    },
  });

  const groupIcon = (group: LeakPreset["group"]) => {
    switch (group) {
      case "Streaming":
        return <Tv size={14} color="var(--magenta)" />;
      case "Mobilfunk":
        return <Smartphone size={14} color="var(--cyan)" />;
      case "Software":
        return <Cpu size={14} color="var(--acid)" />;
      case "Strom/Internet":
        return <Zap size={14} color="var(--amber)" />;
    }
  };

  return (
    <WerkstattLayout activeRoute="/abo-tilger">
      <section className="w-section" style={{ borderTop: 0, paddingTop: 42 }}>
        <div className="w-wrap">
          <div className="font-mono" style={{ fontSize: "0.74rem", color: "var(--muted)", marginBottom: 12 }}>
            <a href="/" style={{ color: "var(--acid)" }}>← NOBIS23 Werkstatt</a> / FinTech / Abo-Tilger
          </div>

          <div className="w-section-head">
            <div>
              <div className="kicker-line">[01A] FINTECH SUB-ROUTE // ABO-LECK-RECHNER</div>
              <h1 className="w-section-title">Abo-Tilger: Stille Fixkosten-Lecks sofort schließen</h1>
              <p className="w-section-sub">
                Markiere deine laufenden Verträge aus Streaming, Mobilfunk, Software und
                Strom/Internet. Du siehst in Echtzeit, wie viel freies Kapital pro Jahr in deinen
                eigenen Cashflow zurückfließt.
              </p>
            </div>
            <a
              href={pwaHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-acid"
            >
              <span>Abo-Tilger PWA öffnen</span>
              <ArrowUpRight size={15} />
            </a>
          </div>

          {/* Interaktiver Abo-Leck-Rechner */}
          <div className="calc-grid">
            <div className="w-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <span className="badge-chip acid">SCHRITT 1 · TYPISCHE ABOS &amp; VERTRÄGE WÄHLEN</span>
                <span className="font-mono" style={{ fontSize: "0.72rem", color: "var(--muted)" }}>
                  {metrics.activeCount} Kategorien aktiv
                </span>
              </div>

              <div className="abo-toggle-grid">
                {ABO_PRESETS.map((preset) => {
                  const selected = selectedIds.includes(preset.id);
                  const diff = preset.typicalMonthlyEur - preset.optimizedMonthlyEur;

                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`abo-item-btn ${selected ? "selected" : ""}`}
                      aria-pressed={selected}
                      onClick={() => toggleAbo(preset.id)}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", width: "100%", alignItems: "center" }}>
                        <span className="font-mono" style={{ fontSize: "0.69rem", color: "var(--muted)", display: "inline-flex", alignItems: "center", gap: 6 }}>
                          {groupIcon(preset.group)}
                          {preset.group}
                        </span>
                        {selected ? (
                          <CheckSquare size={16} color="var(--acid)" />
                        ) : (
                          <Square size={16} color="var(--dim)" />
                        )}
                      </div>

                      <div style={{ fontWeight: 700, fontSize: "0.9rem", color: "var(--text)" }}>
                        {preset.label}
                      </div>

                      <div style={{ fontSize: "0.77rem", color: "var(--muted)" }}>{preset.leverHint}</div>

                      <div
                        className="font-mono"
                        style={{
                          marginTop: 4,
                          paddingTop: 6,
                          borderTop: "1px solid var(--line)",
                          width: "100%",
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "0.72rem",
                        }}
                      >
                        <span style={{ color: "var(--dim)" }}>Ist: ~{preset.typicalMonthlyEur} €/M</span>
                        <span style={{ color: selected ? "var(--acid)" : "var(--muted)", fontWeight: 700 }}>
                          Leck: −{diff} €/M
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Individueller Feinregler */}
              <div
                style={{
                  marginTop: 6,
                  padding: "14px 16px",
                  background: "#07090d",
                  border: "1px solid var(--line)",
                  borderRadius: "var(--radius-sm)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.84rem", marginBottom: 6 }}>
                  <span>Sonstige vergessene Klein-Abos (Fitness, Apps, Boxen, Zeitschriften)</span>
                  <strong className="font-mono" style={{ color: "var(--acid)" }}>
                    {customExtraLeakMonthly} € / Monat
                  </strong>
                </div>
                <input
                  type="range"
                  className="range-input"
                  min={0}
                  max={120}
                  step={5}
                  value={customExtraLeakMonthly}
                  onChange={(e) => setCustomExtraLeakMonthly(Number(e.target.value))}
                />
              </div>
            </div>

            {/* Live Ergebnis-Board + PWA CTA */}
            <aside className="w-card featured" aria-live="polite">
              <span className="badge-chip acid">
                <Sparkles size={12} /> LIVE ERGEBNIS · SOFORT-DIAGNOSE
              </span>

              <div>
                <div className="font-mono" style={{ fontSize: "0.72rem", color: "var(--muted)" }}>
                  DEINE JÄHRLICHE ERSPARNIS:
                </div>
                <div
                  className="font-display"
                  style={{
                    fontSize: "clamp(2.8rem, 5vw, 4rem)",
                    lineHeight: 0.95,
                    color: "var(--acid)",
                    marginTop: 6,
                  }}
                >
                  {formatEur(metrics.annualSavings)} / JAHR
                </div>
                <div className="font-mono" style={{ fontSize: "0.82rem", color: "var(--text)", marginTop: 6 }}>
                  = <strong>{formatEur(metrics.monthlySavings)}</strong> jeden Monat sofort frei verfügbar
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 10,
                  padding: "14px",
                  background: "#07090d",
                  border: "1px solid var(--line)",
                  borderRadius: "var(--radius-sm)",
                }}
              >
                <div>
                  <div className="font-mono" style={{ fontSize: "0.66rem", color: "var(--dim)" }}>
                    AKTUELLE FIXLAST
                  </div>
                  <div className="font-mono" style={{ fontSize: "1rem", fontWeight: 700 }}>
                    {formatEur(metrics.currentMonthly)} / M
                  </div>
                </div>
                <div>
                  <div className="font-mono" style={{ fontSize: "0.66rem", color: "var(--dim)" }}>
                    OPTIMIERTE ZIELRATE
                  </div>
                  <div className="font-mono" style={{ fontSize: "1rem", fontWeight: 700, color: "var(--cyan)" }}>
                    {formatEur(metrics.optimizedMonthly)} / M
                  </div>
                </div>
                <div style={{ gridColumn: "1 / -1", paddingTop: 8, borderTop: "1px solid var(--line)" }}>
                  <div className="font-mono" style={{ fontSize: "0.66rem", color: "var(--dim)" }}>
                    5-JAHRES-KAPITALEFFEKT (INKL. 5 % ZINS-/TILGUNGSHEBEL)
                  </div>
                  <div className="font-mono" style={{ fontSize: "1.15rem", fontWeight: 700, color: "var(--acid)" }}>
                    +{formatEur(metrics.fiveYearCompound)} Vermögens-Delta
                  </div>
                </div>
              </div>

              <div style={{ display: "grid", gap: 10 }}>
                <a
                  href={pwaHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-acid"
                >
                  <span>Jetzt in der Abo-Tilger PWA kündigen &amp; tracken</span>
                  <ArrowUpRight size={15} />
                </a>

                <a
                  href={`/offensiv-tilger?extra=${metrics.monthlySavings}`}
                  className="btn-cyan"
                >
                  <span>{formatEur(metrics.monthlySavings)}/M als Tilgungs-Turbo simulieren</span>
                  <ArrowRight size={15} />
                </a>

                {!SHOWCASE_MODE && (
                  <a href="#wechsel-slots" className="btn-outline">
                    Passende Wechsel-Boni unten abrufen ↓
                  </a>
                )}
              </div>

              <p className="font-mono" style={{ fontSize: "0.68rem", color: "var(--dim)" }}>
                PRIVACY-FIRST: KEIN BANK-LOGIN · BERECHNUNG LÄUFT 100 % IN DEINEM BROWSER.
              </p>
            </aside>
          </div>

          {/* Konfigurierbare Wechsel- & Refinanzierungs-Slots aus monetization.config.ts */}
          <PartnerOfferSlot
            categories={["energy-internet", "mobile-stream", "cashback-account"]}
            campaign="abo_tilger_slots"
            title="Direkte Wechsel-Slots mit Sofortbonus & Cashback"
            subtitle="Setze die größten Hebel (Strom/Internet & Mobilfunk) in wenigen Minuten um und parke die Differenz auf einem dedizierten Rücklagen-/Tilgungskonto."
          />
        </div>
      </section>
    </WerkstattLayout>
  );
};
