import React, { useState } from "react";
import { Check, ArrowUpRight, ArrowDown, Send, Copy, CheckCircle2, Tag, Cpu } from "lucide-react";
import {
  MICROFLOW_CONTACT,
  MICROFLOW_TIERS,
  MICROFLOW_USE_CASE_TAGS,
  SHOWCASE_MODE,
  buildMonetizedUrl,
  type MicroFlowTierConfig,
  type UseCaseTag,
} from "../config/monetization.config";

export const MicroFlowOfferCard: React.FC = () => {
  const [selectedTags, setSelectedTags] = useState<UseCaseTag[]>(["KI-Agenten"]);
  const [activeTierId, setActiveTierId] = useState<MicroFlowTierConfig["id"]>("microflow-setup");
  const [companyOrName, setCompanyOrName] = useState("");
  const [goalNote, setGoalNote] = useState("");
  const [copiedBrief, setCopiedBrief] = useState(false);

  const toggleUseCaseTag = (tag: UseCaseTag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? (prev.length > 1 ? prev.filter((t) => t !== tag) : prev) : [...prev, tag]
    );
  };

  const activeTier = MICROFLOW_TIERS.find((t) => t.id === activeTierId) || MICROFLOW_TIERS[1];
  const joinedTags = selectedTags.join(", ");

  const buildBriefText = () => {
    if (SHOWCASE_MODE) {
      return [
        `Architektur-Bereich: ${activeTier.name} (${activeTier.showcaseBadge})`,
        `Themen-Tags: ${joinedTags}`,
        companyOrName.trim() ? `Name / Kontext: ${companyOrName.trim()}` : null,
        goalNote.trim() ? `Fachliche Frage / Thema: ${goalNote.trim()}` : null,
      ]
        .filter(Boolean)
        .join("\n");
    }

    return [
      `Paket: ${activeTier.name} (${activeTier.priceLabel})`,
      `Use-Case-Tags: ${joinedTags}`,
      companyOrName.trim() ? `Kontakt / Team: ${companyOrName.trim()}` : null,
      goalNote.trim() ? `Aktueller Engpass / Ziel: ${goalNote.trim()}` : null,
    ]
      .filter(Boolean)
      .join("\n");
  };

  const mailtoSubject = SHOWCASE_MODE
    ? `[Werkstatt Austausch] ${activeTier.name} — ${joinedTags}`
    : `[MicroFlow Anfrage] ${activeTier.name} — ${joinedTags}`;

  const mailtoHref = `mailto:${MICROFLOW_CONTACT.inquiryEmail}?subject=${encodeURIComponent(
    mailtoSubject
  )}&body=${encodeURIComponent(buildBriefText())}`;

  const handleCopyBrief = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(buildBriefText()).then(() => {
        setCopiedBrief(true);
        window.setTimeout(() => setCopiedBrief(false), 2500);
      });
    }
  };

  return (
    <div>
      {/* 1. Vorauswählbare Architektur- / Use-Case-Tags */}
      <div
        style={{
          background: "var(--panel)",
          border: "1px solid var(--line)",
          borderRadius: "var(--radius)",
          padding: "18px 20px",
          marginBottom: 22,
        }}
      >
        <div
          className="font-mono"
          style={{
            fontSize: "0.73rem",
            color: "var(--acid)",
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            marginBottom: 10,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <Tag size={13} />
          <span>
            {SHOWCASE_MODE
              ? "ARCHITEKTUR-SCHWERPUNKT FILTERN (MEHRFACHWAHL MÖGLICH):"
              : "SCHRITT 1 · USE-CASE-FOKUS VORAUSWÄHLEN (MEHRFACHWAHL MÖGLICH):"}
          </span>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10 }}>
          {MICROFLOW_USE_CASE_TAGS.map(({ tag, shortDesc }) => {
            const isSelected = selectedTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleUseCaseTag(tag)}
                aria-pressed={isSelected}
                className="abo-item-btn"
                style={{
                  borderColor: isSelected ? "var(--acid)" : "var(--line)",
                  background: isSelected ? "rgba(204, 255, 0, 0.08)" : "#07090d",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", width: "100%", alignItems: "center" }}>
                  <span className="font-mono" style={{ fontWeight: 700, fontSize: "0.84rem", color: isSelected ? "var(--acid)" : "var(--text)" }}>
                    #{tag}
                  </span>
                  <span className="font-mono" style={{ fontSize: "0.68rem", color: isSelected ? "var(--acid)" : "var(--dim)" }}>
                    {isSelected ? "[AKTIV]" : "[WÄHLEN]"}
                  </span>
                </div>
                <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>{shortDesc}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Drei Stufen: Im SHOWCASE_MODE reine Architektur-Blueprints ohne Preise/Checkouts */}
      <div className="grid-3">
        {MICROFLOW_TIERS.map((tier) => {
          const matchesUseCase = tier.recommendedTags.some((t) => selectedTags.includes(t));
          const directUrl = buildMonetizedUrl(tier.checkoutOrBookingUrl, {
            campaign: "b2b_microflow",
            content: tier.id,
            extraParams: { use_case: selectedTags.join(",") },
          });
          const isCurrentTier = activeTierId === tier.id;
          const items = SHOWCASE_MODE ? tier.showcaseDeliverables : tier.deliverables;

          return (
            <article
              key={tier.id}
              className={`w-card ${tier.featured ? "featured" : ""}`}
              style={{
                borderColor: isCurrentTier ? "var(--acid)" : undefined,
                justifyContent: "space-between",
              }}
            >
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span className={`badge-chip ${tier.featured ? "acid" : "cyan"}`}>
                    {SHOWCASE_MODE ? tier.showcaseBadge : tier.stepCode}
                  </span>
                  {matchesUseCase && (
                    <span className="font-mono" style={{ fontSize: "0.66rem", color: "var(--acid)" }}>
                      ✓ FOKUS {selectedTags[0].toUpperCase()}
                    </span>
                  )}
                </div>

                <h3 className="font-display" style={{ fontSize: "1.85rem", marginTop: 12 }}>
                  {tier.name}
                </h3>
                <p style={{ color: "var(--muted)", fontSize: "0.9rem", marginTop: 4 }}>{tier.tagline}</p>

                {SHOWCASE_MODE ? (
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
                        gap: 7,
                        fontWeight: 700,
                        fontSize: "0.92rem",
                        color: tier.featured ? "var(--acid)" : "var(--text)",
                      }}
                    >
                      <Cpu size={15} />
                      <span>{tier.showcaseFocus}</span>
                    </div>
                    <div className="font-mono" style={{ fontSize: "0.7rem", color: "var(--cyan)", marginTop: 5 }}>
                      {tier.showcaseStack}
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      margin: "16px 0",
                      padding: "12px 14px",
                      background: "#07090d",
                      border: "1px solid var(--line)",
                      borderRadius: "var(--radius-sm)",
                    }}
                  >
                    <div className="font-display" style={{ fontSize: "2.1rem", color: tier.featured ? "var(--acid)" : "var(--text)" }}>
                      {tier.priceLabel}
                    </div>
                    <div style={{ fontSize: "0.76rem", color: "var(--muted)" }}>{tier.billingNote}</div>
                    <div className="font-mono" style={{ fontSize: "0.7rem", color: "var(--cyan)", marginTop: 4 }}>
                      {tier.turnaround}
                    </div>
                  </div>
                )}

                <ul className="check-list">
                  {items.map((item) => (
                    <li key={item}>
                      <Check size={15} color="var(--acid)" style={{ flexShrink: 0, marginTop: 3 }} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div style={{ display: "grid", gap: 8, marginTop: 18 }}>
                {SHOWCASE_MODE ? (
                  <a
                    href="#microflow-direkt-anfrage"
                    className={tier.featured ? "btn-acid" : "btn-cyan"}
                    onClick={() => setActiveTierId(tier.id)}
                  >
                    <span>Fachlicher Austausch</span>
                    <ArrowDown size={14} />
                  </a>
                ) : (
                  <>
                    <a
                      href={directUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={tier.featured ? "btn-acid" : "btn-cyan"}
                      onClick={() => setActiveTierId(tier.id)}
                    >
                      <span>{tier.ctaLabel}</span>
                      <ArrowUpRight size={14} />
                    </a>
                    <a
                      href="#microflow-direkt-anfrage"
                      className="btn-ghost"
                      onClick={() => setActiveTierId(tier.id)}
                    >
                      <span>Mit Use-Case ({joinedTags}) konfigurieren</span>
                      <ArrowDown size={13} />
                    </a>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* 3. Unteres Panel: Fachlicher Austausch (Showcase) vs. Buchungs-Dispatch (Kommerziell) */}
      <div
        id="microflow-direkt-anfrage"
        className="w-card"
        style={{
          marginTop: 22,
          background: "linear-gradient(180deg, #0b0e15 0%, #07090d 100%)",
          borderColor: "var(--line-strong)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div>
            <div className="kicker-line">
              {SHOWCASE_MODE
                ? "PORTFOLIO-KONTAKT // UNVERBINDLICHER FACHLICHER AUSTAUSCH"
                : "SCHRITT 2 · DIREKTER ANFRAGE- & BRIEFING-DISPATCH"}
            </div>
            <h3 className="font-display" style={{ fontSize: "1.55rem", marginTop: 4 }}>
              {SHOWCASE_MODE
                ? `Architektur-Austausch zu „${activeTier.name}“ (${joinedTags})`
                : `Kurz-Briefing für „${activeTier.name}“ (${joinedTags}) senden`}
            </h3>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {MICROFLOW_TIERS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`btn-ghost ${activeTierId === t.id ? "active" : ""}`}
                onClick={() => setActiveTierId(t.id)}
              >
                {t.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid-2" style={{ marginTop: 8 }}>
          <label style={{ display: "grid", gap: 6, fontSize: "0.84rem", color: "var(--muted)" }}>
            <span>{SHOWCASE_MODE ? "Name / Hintergrund (optional)" : "Name / Unternehmen (optional)"}</span>
            <input
              type="text"
              className="input-field"
              placeholder={SHOWCASE_MODE ? "z. B. Entwickler, Produzent, Tech-Lead" : "z. B. Studio / Agentur / GmbH"}
              value={companyOrName}
              onChange={(e) => setCompanyOrName(e.target.value)}
            />
          </label>
          <label style={{ display: "grid", gap: 6, fontSize: "0.84rem", color: "var(--muted)" }}>
            <span>{SHOWCASE_MODE ? "Architektur-Thema oder Feedback" : "Welcher Prozess kostet aktuell am meisten Zeit?"}</span>
            <input
              type="text"
              className="input-field"
              placeholder={
                SHOWCASE_MODE
                  ? "z. B. Austausch zu Agenten-Pipelines, Prompt-Caching oder DSP …"
                  : "z. B. Manuelle Lead-Recherche, CSV-Abgleich, Support-Triage …"
              }
              value={goalNote}
              onChange={(e) => setGoalNote(e.target.value)}
            />
          </label>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginTop: 6 }}>
          <div className="font-mono" style={{ fontSize: "0.73rem", color: "var(--muted)" }}>
            {SHOWCASE_MODE ? (
              <>
                SCHWERPUNKT: <strong style={{ color: "var(--acid)" }}>{joinedTags}</strong> · NICHT-KOMMERZIELLER PORTFOLIO-KONTAKT
              </>
            ) : (
              <>
                AKTIVE TAGS: <strong style={{ color: "var(--acid)" }}>{joinedTags}</strong> · ANTWORT IN &lt; 24 STD.
              </>
            )}
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="button" className="btn-outline" onClick={handleCopyBrief}>
              {copiedBrief ? <CheckCircle2 size={14} color="var(--acid)" /> : <Copy size={14} />}
              <span>{copiedBrief ? "Notiz kopiert!" : SHOWCASE_MODE ? "Notiz kopieren" : "Briefing kopieren"}</span>
            </button>
            <a href={mailtoHref} className="btn-acid">
              <Send size={14} />
              <span>{SHOWCASE_MODE ? "E-Mail für Austausch öffnen" : "Anfrage per Direkt-Mail öffnen"}</span>
            </a>
            {!SHOWCASE_MODE && (
              <a
                href={buildMonetizedUrl(MICROFLOW_CONTACT.calendarFallbackUrl, {
                  campaign: "b2b_strategy_call",
                  content: activeTier.id,
                  extraParams: { tags: selectedTags.join(",") },
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-cyan"
              >
                <span>15-Min Slot buchen</span>
                <ArrowUpRight size={14} />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
