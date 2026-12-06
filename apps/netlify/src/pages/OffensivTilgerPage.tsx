import React, { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Flame, Snowflake, TrendingDown, PlusCircle, RotateCcw } from "lucide-react";
import { WerkstattLayout } from "../components/WerkstattLayout";
import { PartnerOfferSlot } from "../components/PartnerOfferSlot";
import { FINTECH_PWA_LINKS, buildMonetizedUrl } from "../config/monetization.config";

interface DebtItem {
  id: string;
  name: string;
  balance: number;
  apr: number; // % p.a.
  minPayment: number;
}

const DEFAULT_DEBTS: DebtItem[] = [
  {
    id: "dispo",
    name: "Giro-Dispo / Kreditkarte",
    balance: 2100,
    apr: 13.9,
    minPayment: 65,
  },
  {
    id: "konsum",
    name: "Elektronik- / 0%-Restfinanzierung",
    balance: 950,
    apr: 6.5,
    minPayment: 45,
  },
  {
    id: "ratenkredit",
    name: "Raten- / KFZ-Kredit",
    balance: 7800,
    apr: 8.4,
    minPayment: 175,
  },
];

interface SimulationResult {
  months: number;
  totalInterest: number;
  firstPayoffMonth: number;
  balancesByMonth: number[];
}

function simulatePayoff(
  debts: DebtItem[],
  extraMonthly: number,
  strategy: "avalanche" | "snowball" | "minimum"
): SimulationResult {
  const clones = debts.map((d) => ({ ...d, remaining: Math.max(0, d.balance) }));
  const initialTotal = clones.reduce((s, d) => s + d.remaining, 0);
  const balancesByMonth: number[] = [initialTotal];

  if (initialTotal <= 0) {
    return { months: 0, totalInterest: 0, firstPayoffMonth: 0, balancesByMonth };
  }

  let totalInterest = 0;
  let months = 0;
  let firstPayoffMonth = 0;
  const maxMonths = 180;

  while (months < maxMonths) {
    const active = clones.filter((d) => d.remaining > 0.01);
    if (active.length === 0) break;

    months += 1;

    // 1. Accrue monthly interest
    for (const d of active) {
      const monthlyRate = d.apr / 100 / 12;
      const interest = d.remaining * monthlyRate;
      d.remaining += interest;
      totalInterest += interest;
    }

    // 2. Total monthly budget = sum of ALL original minimum payments + extraMonthly (except in "minimum" mode where freed minimums aren't rolled over)
    let extraPool = strategy === "minimum" ? 0 : extraMonthly;

    for (const d of clones) {
      if (d.remaining <= 0.01) {
        if (strategy !== "minimum") {
          extraPool += d.minPayment;
        }
        continue;
      }
      const pay = Math.min(d.remaining, d.minPayment);
      d.remaining -= pay;
      if (d.remaining <= 0.01 && d.minPayment > pay && strategy !== "minimum") {
        extraPool += d.minPayment - pay;
      }
    }

    // 3. Allocate extraPool according to Snowball (lowest balance first) vs Avalanche (highest APR first)
    if (extraPool > 0 && strategy !== "minimum") {
      const ordered = clones
        .filter((d) => d.remaining > 0.01)
        .sort((a, b) =>
          strategy === "avalanche"
            ? b.apr - a.apr || a.remaining - b.remaining
            : a.remaining - b.remaining || b.apr - a.apr
        );

      for (const target of ordered) {
        if (extraPool <= 0) break;
        const pay = Math.min(target.remaining, extraPool);
        target.remaining -= pay;
        extraPool -= pay;
      }
    }

    if (firstPayoffMonth === 0 && clones.some((d) => d.balance > 0 && d.remaining <= 0.01)) {
      firstPayoffMonth = months;
    }

    const totalRemaining = clones.reduce((s, d) => s + Math.max(0, d.remaining), 0);
    balancesByMonth.push(Math.round(totalRemaining));

    if (totalRemaining <= 0.5) break;
  }

  return {
    months,
    totalInterest: Math.round(totalInterest),
    firstPayoffMonth: firstPayoffMonth || months,
    balancesByMonth,
  };
}

function formatEur(n: number): string {
  return Math.round(n).toLocaleString("de-DE") + " €";
}

export const OffensivTilgerPage: React.FC = () => {
  const [debts, setDebts] = useState<DebtItem[]>(DEFAULT_DEBTS);
  const [extraMonthly, setExtraMonthly] = useState<number>(150);
  const [highlightMode, setHighlightMode] = useState<"avalanche" | "snowball">("avalanche");

  // Pick up `?extra=...` when user clicks over from /abo-tilger!
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const extraParam = Number(params.get("extra"));
    if (!Number.isNaN(extraParam) && extraParam >= 10 && extraParam <= 1500) {
      setExtraMonthly(Math.round(extraParam));
    }
  }, []);

  const sim = useMemo(() => {
    const baseline = simulatePayoff(debts, 0, "minimum");
    const avalanche = simulatePayoff(debts, extraMonthly, "avalanche");
    const snowball = simulatePayoff(debts, extraMonthly, "snowball");
    const totalDebt = debts.reduce((s, d) => s + d.balance, 0);

    return { baseline, avalanche, snowball, totalDebt };
  }, [debts, extraMonthly]);

  const activeSim = highlightMode === "avalanche" ? sim.avalanche : sim.snowball;
  const savedInterestVsMin = Math.max(0, sim.baseline.totalInterest - activeSim.totalInterest);
  const savedMonthsVsMin = Math.max(0, sim.baseline.months - activeSim.months);

  const updateDebtField = (id: string, field: "balance" | "apr" | "minPayment", value: number) => {
    setDebts((prev) =>
      prev.map((d) => (d.id === id ? { ...d, [field]: Math.max(0, value) } : d))
    );
  };

  // Build SVG polyline paths for the visual payoff chart
  const chartData = useMemo(() => {
    const maxLen = Math.max(
      sim.baseline.balancesByMonth.length,
      sim.avalanche.balancesByMonth.length,
      sim.snowball.balancesByMonth.length,
      2
    );
    const maxVal = Math.max(sim.totalDebt, 1);
    const width = 680;
    const height = 230;
    const padX = 18;
    const padY = 18;

    const toPoints = (arr: number[]) =>
      arr
        .map((v, idx) => {
          const x = padX + (idx / (maxLen - 1)) * (width - padX * 2);
          const y = height - padY - (v / maxVal) * (height - padY * 2);
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(" ");

    return {
      width,
      height,
      maxMonths: maxLen - 1,
      baselinePts: toPoints(sim.baseline.balancesByMonth),
      avalanchePts: toPoints(sim.avalanche.balancesByMonth),
      snowballPts: toPoints(sim.snowball.balancesByMonth),
    };
  }, [sim]);

  const pwaHref = buildMonetizedUrl(FINTECH_PWA_LINKS.offensivTilgerPwaUrl, {
    campaign: "offensiv_tilger_route",
    content: highlightMode,
    extraParams: {
      strategy: highlightMode,
      extra_monthly: String(extraMonthly),
    },
  });

  return (
    <WerkstattLayout activeRoute="/offensiv-tilger">
      <section className="w-section" style={{ borderTop: 0, paddingTop: 42 }}>
        <div className="w-wrap">
          <div className="font-mono" style={{ fontSize: "0.74rem", color: "var(--muted)", marginBottom: 12 }}>
            <a href="/" style={{ color: "var(--acid)" }}>← NOBIS23 Werkstatt</a> / FinTech / Offensiv-Tilger
          </div>

          <div className="w-section-head">
            <div>
              <div className="kicker-line">[01B] FINTECH SUB-ROUTE // TILGUNGS-SIMULATOR</div>
              <h1 className="w-section-title">
                Offensiv-Tilger: Lawinen- vs. Schneeball-Prinzip live simulieren
              </h1>
              <p className="w-section-sub">
                Vergleiche visuell, wie deine monatliche Zusatzrate Kredite aufrollt: mathematisch
                zinsoptimal (Lawine: höchster Zins zuerst) oder psychologisch motivierend
                (Schneeball: kleinster Saldo zuerst).
              </p>
            </div>
            <a
              href={pwaHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-acid"
            >
              <span>In Offensiv-Tilger PWA übernehmen</span>
              <ArrowUpRight size={15} />
            </a>
          </div>

          <div className="calc-grid">
            {/* Links: Visuelle Kurve + Editierbare Kredit-Positionen */}
            <div style={{ display: "grid", gap: 18 }}>
              <div className="w-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className={highlightMode === "avalanche" ? "btn-acid" : "btn-ghost"}
                      onClick={() => setHighlightMode("avalanche")}
                    >
                      <Flame size={14} />
                      <span>Lawinen-Prinzip (Zins-Minimum)</span>
                    </button>
                    <button
                      type="button"
                      className={highlightMode === "snowball" ? "btn-cyan" : "btn-ghost"}
                      onClick={() => setHighlightMode("snowball")}
                    >
                      <Snowflake size={14} />
                      <span>Schneeball-Prinzip (Schnellster 1. Sieg)</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      setDebts(DEFAULT_DEBTS);
                      setExtraMonthly(150);
                    }}
                  >
                    <RotateCcw size={13} /> Reset
                  </button>
                </div>

                {/* Sondertilgungs-Turbo Slider */}
                <div
                  style={{
                    padding: "14px 16px",
                    background: "#07090d",
                    border: "1px solid var(--line)",
                    borderRadius: "var(--radius-sm)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                    <span style={{ fontSize: "0.88rem" }}>
                      Monatlicher Offensiv-Turbo (zusätzlich zu Mindestraten):
                    </span>
                    <strong className="font-mono" style={{ fontSize: "1.05rem", color: "var(--acid)" }}>
                      +{extraMonthly} € / Monat
                    </strong>
                  </div>
                  <input
                    type="range"
                    className="range-input"
                    min={25}
                    max={800}
                    step={25}
                    value={extraMonthly}
                    onChange={(e) => setExtraMonthly(Number(e.target.value))}
                  />
                  <div className="font-mono" style={{ display: "flex", justifyContent: "space-between", fontSize: "0.68rem", color: "var(--dim)", marginTop: 4 }}>
                    <span>25 €/M</span>
                    <span>Tipp: Nutze deine Ersparnis aus /abo-tilger!</span>
                    <span>800 €/M</span>
                  </div>
                </div>

                {/* Visuelle Restschuld-Kurve (SVG) */}
                <div
                  style={{
                    background: "#05070b",
                    border: "1px solid var(--line)",
                    borderRadius: "var(--radius-sm)",
                    padding: "14px",
                  }}
                >
                  <div
                    className="font-mono"
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 10,
                      fontSize: "0.7rem",
                      marginBottom: 8,
                    }}
                  >
                    <span style={{ color: "var(--muted)" }}>
                      RESTSCHULD-ABBAU ({formatEur(sim.totalDebt)} → 0 €)
                    </span>
                    <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
                      <span style={{ color: "var(--acid)" }}>━ Lawine ({sim.avalanche.months} Mon.)</span>
                      <span style={{ color: "var(--cyan)" }}>━ Schneeball ({sim.snowball.months} Mon.)</span>
                      <span style={{ color: "var(--dim)" }}>┄ Nur Mindestrate ({sim.baseline.months} Mon.)</span>
                    </div>
                  </div>

                  <svg
                    viewBox={`0 0 ${chartData.width} ${chartData.height}`}
                    width="100%"
                    height="220"
                    role="img"
                    aria-label="Restschuld-Verlauf im Vergleich zwischen Mindestrate, Schneeball und Lawine"
                  >
                    <line x1="18" y1="212" x2="662" y2="212" stroke="#1f2633" strokeWidth="1" />
                    <line x1="18" y1="115" x2="662" y2="115" stroke="#1f2633" strokeDasharray="4 4" strokeWidth="1" />
                    <line x1="18" y1="18" x2="662" y2="18" stroke="#1f2633" strokeDasharray="4 4" strokeWidth="1" />

                    {/* Baseline Minimum Payments */}
                    <polyline
                      fill="none"
                      stroke="#64748b"
                      strokeWidth="2"
                      strokeDasharray="6 5"
                      points={chartData.baselinePts}
                    />
                    {/* Snowball */}
                    <polyline
                      fill="none"
                      stroke="#00f0ff"
                      strokeWidth={highlightMode === "snowball" ? "3.6" : "2"}
                      opacity={highlightMode === "snowball" ? 1 : 0.65}
                      points={chartData.snowballPts}
                    />
                    {/* Avalanche */}
                    <polyline
                      fill="none"
                      stroke="#ccff00"
                      strokeWidth={highlightMode === "avalanche" ? "3.6" : "2"}
                      opacity={highlightMode === "avalanche" ? 1 : 0.65}
                      points={chartData.avalanchePts}
                    />
                  </svg>
                </div>

                {/* Editierbare Schulden-Tabelle */}
                <div>
                  <div className="font-mono" style={{ fontSize: "0.71rem", color: "var(--muted)", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
                    <PlusCircle size={13} color="var(--acid)" />
                    <span>BEISPIEL-KREDITE DIREKT ANPASSEN:</span>
                  </div>
                  <div style={{ display: "grid", gap: 10 }}>
                    {debts.map((d) => (
                      <div key={d.id} className="debt-row-grid">
                        <div style={{ fontSize: "0.85rem", fontWeight: 700 }}>{d.name}</div>
                        <label style={{ fontSize: "0.7rem", color: "var(--dim)" }}>
                          Restschuld (€)
                          <input
                            type="number"
                            className="input-field"
                            style={{ padding: "6px 8px", marginTop: 2 }}
                            value={d.balance}
                            min={0}
                            step={100}
                            onChange={(e) => updateDebtField(d.id, "balance", Number(e.target.value))}
                          />
                        </label>
                        <label style={{ fontSize: "0.7rem", color: "var(--dim)" }}>
                          Zins (% p.a.)
                          <input
                            type="number"
                            className="input-field"
                            style={{ padding: "6px 8px", marginTop: 2 }}
                            value={d.apr}
                            min={0}
                            max={30}
                            step={0.1}
                            onChange={(e) => updateDebtField(d.id, "apr", Number(e.target.value))}
                          />
                        </label>
                        <label style={{ fontSize: "0.7rem", color: "var(--dim)" }}>
                          Mindestrate (€)
                          <input
                            type="number"
                            className="input-field"
                            style={{ padding: "6px 8px", marginTop: 2 }}
                            value={d.minPayment}
                            min={10}
                            step={5}
                            onChange={(e) => updateDebtField(d.id, "minPayment", Number(e.target.value))}
                          />
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Rechts: Direkt-Vergleich & PWA Übergabe */}
            <aside className="w-card featured" aria-live="polite">
              <span className="badge-chip acid">
                <TrendingDown size={13} /> ERGEBNIS · {highlightMode === "avalanche" ? "LAWINEN-PRINZIP" : "SCHNEEBALL-PRINZIP"}
              </span>

              <div>
                <div className="font-mono" style={{ fontSize: "0.72rem", color: "var(--muted)" }}>
                  KOMPLETT SCHULDENFREI IN:
                </div>
                <div
                  className="font-display"
                  style={{
                    fontSize: "clamp(2.6rem, 4.8vw, 3.8rem)",
                    lineHeight: 0.95,
                    color: highlightMode === "avalanche" ? "var(--acid)" : "var(--cyan)",
                    marginTop: 6,
                  }}
                >
                  {activeSim.months} MONATEN
                </div>
                <div className="font-mono" style={{ fontSize: "0.8rem", color: "var(--text)", marginTop: 6 }}>
                  <strong>{savedMonthsVsMin} Monate schneller</strong> &amp;{" "}
                  <strong style={{ color: "var(--acid)" }}>{formatEur(savedInterestVsMin)} Zinsen gespart</strong>{" "}
                  ggü. Mindestraten
                </div>
              </div>

              {/* Lawine vs. Schneeball Matrix */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 10,
                  padding: 13,
                  background: "#07090d",
                  border: "1px solid var(--line)",
                  borderRadius: "var(--radius-sm)",
                }}
              >
                <div style={{ borderRight: "1px solid var(--line)", paddingRight: 8 }}>
                  <div className="font-mono" style={{ fontSize: "0.68rem", color: "var(--acid)" }}>
                    LAWINE (ZINS-OPTIMAL)
                  </div>
                  <div className="font-mono" style={{ fontSize: "0.95rem", fontWeight: 700, marginTop: 4 }}>
                    {formatEur(sim.avalanche.totalInterest)} Zinsen
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 2 }}>
                    1. Kredit weg: Monat {sim.avalanche.firstPayoffMonth}
                  </div>
                </div>

                <div style={{ paddingLeft: 4 }}>
                  <div className="font-mono" style={{ fontSize: "0.68rem", color: "var(--cyan)" }}>
                    SCHNEEBALL (MOTIVATION)
                  </div>
                  <div className="font-mono" style={{ fontSize: "0.95rem", fontWeight: 700, marginTop: 4 }}>
                    {formatEur(sim.snowball.totalInterest)} Zinsen
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 2 }}>
                    1. Kredit weg: Monat {sim.snowball.firstPayoffMonth}
                  </div>
                </div>
              </div>

              <div style={{ fontSize: "0.86rem", color: "var(--muted)" }}>
                {sim.avalanche.totalInterest <= sim.snowball.totalInterest ? (
                  <span>
                    <strong style={{ color: "var(--text)" }}>Werkstatt-Diagnose:</strong> Das{" "}
                    <strong style={{ color: "var(--acid)" }}>Lawinen-Prinzip</strong> spart dir zusätzlich{" "}
                    <strong>{formatEur(sim.snowball.totalInterest - sim.avalanche.totalInterest)}</strong> an
                    Zinskosten, während der{" "}
                    <strong style={{ color: "var(--cyan)" }}>Schneeball</strong> bereits in Monat{" "}
                    <strong>{sim.snowball.firstPayoffMonth}</strong> den ersten Vertrag komplett eliminiert.
                  </span>
                ) : (
                  <span>Beide Strategien führen gleich schnell ans Ziel — starte mit deiner Lieblingsmethode in der PWA.</span>
                )}
              </div>

              <div style={{ display: "grid", gap: 10 }}>
                <a
                  href={pwaHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-acid"
                >
                  <span>Tilgungsplan in der Offensiv-Tilger PWA starten</span>
                  <ArrowUpRight size={15} />
                </a>
                <a href="/abo-tilger" className="btn-outline">
                  Noch mehr Tilgungs-Rate im /abo-tilger freischaufeln →
                </a>
              </div>
            </aside>
          </div>

          <div id="umschuldung">
            <PartnerOfferSlot
              categories={["refinance-credit", "cashback-account"]}
              campaign="offensiv_tilger_slots"
              title="Umschuldungs- & Zins-Hebel zur Beschleunigung"
              subtitle="Senke zweistellige Dispo- oder Altkredit-Zinsen per Umschuldung und automatisiere deinen monatlichen Tilgungs-Turbo über ein separates Unterkonto."
            />
          </div>
        </div>
      </section>
    </WerkstattLayout>
  );
};
