import React from "react";
import { ArrowUpRight, Gift, ShieldAlert } from "lucide-react";
import {
  AFFILIATE_DISCLOSURE,
  PARTNER_OFFERS,
  SHOWCASE_MODE,
  buildMonetizedUrl,
  type PartnerCategory,
} from "../config/monetization.config";

interface PartnerOfferSlotProps {
  categories?: PartnerCategory[];
  campaign: string;
  title?: string;
  subtitle?: string;
}

export const PartnerOfferSlot: React.FC<PartnerOfferSlotProps> = ({
  categories,
  campaign,
  title = "Geprüfte Wechsel- & Refinanzierungs-Hebel",
  subtitle = "Direkt angebunden an unsere Partner-Konditionen inklusive Wechselbonus & Cashback-Vorteilen.",
}) => {
  if (SHOWCASE_MODE) return null;
  const offers = categories
    ? PARTNER_OFFERS.filter((offer) => categories.includes(offer.category))
    : PARTNER_OFFERS;

  if (offers.length === 0) return null;

  return (
    <div id="wechsel-slots" style={{ marginTop: 48 }}>
      <div style={{ marginBottom: 22 }}>
        <div className="kicker-line">REFINANZIERUNGS- &amp; TARIF-SLOTS // MONETIZATION CONFIG</div>
        <h2 className="w-section-title" style={{ fontSize: "clamp(1.75rem, 3.6vw, 2.6rem)" }}>
          {title}
        </h2>
        <p className="w-section-sub">{subtitle}</p>
      </div>

      <div className="grid-2">
        {offers.map((offer, idx) => {
          const trackedHref = buildMonetizedUrl(offer.affiliateUrl, {
            campaign,
            content: offer.id,
          });

          return (
            <article
              key={offer.id}
              className={`w-card ${idx === 0 ? "featured" : ""}`}
              style={{ justifyContent: "space-between" }}
            >
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span className={`badge-chip ${idx % 2 === 0 ? "acid" : "cyan"}`}>{offer.badge}</span>
                  <span className="font-mono" style={{ fontSize: "0.72rem", color: "var(--acid)", fontWeight: 700 }}>
                    {offer.highlightMetric}
                  </span>
                </div>

                <div className="font-mono" style={{ fontSize: "0.7rem", color: "var(--dim)", marginTop: 12 }}>
                  {offer.partnerName}
                </div>
                <h3 className="font-display" style={{ fontSize: "1.55rem", marginTop: 3 }}>
                  {offer.headline}
                </h3>
                <p style={{ color: "var(--muted)", fontSize: "0.9rem", marginTop: 6 }}>
                  {offer.description}
                </p>

                <div
                  style={{
                    marginTop: 14,
                    padding: "10px 12px",
                    borderRadius: "var(--radius-sm)",
                    background: "rgba(204, 255, 0, 0.06)",
                    border: "1px solid rgba(204, 255, 0, 0.25)",
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 8,
                    fontSize: "0.82rem",
                    color: "#e2e8f0",
                  }}
                >
                  <Gift size={15} color="var(--acid)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{offer.cashbackNotice}</span>
                </div>
              </div>

              <div style={{ marginTop: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <a
                  href={trackedHref}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  className={idx === 0 ? "btn-acid" : "btn-cyan"}
                >
                  <span>{offer.ctaLabel}</span>
                  <ArrowUpRight size={14} />
                </a>
                <span className="font-mono" style={{ fontSize: "0.67rem", color: "var(--dim)" }}>
                  OHNE MEHRKOSTEN · SOFORT-CHECK
                </span>
              </div>
            </article>
          );
        })}
      </div>

      <p
        style={{
          marginTop: 16,
          fontSize: "0.78rem",
          color: "var(--dim)",
          display: "flex",
          alignItems: "flex-start",
          gap: 8,
        }}
      >
        <ShieldAlert size={14} style={{ flexShrink: 0, marginTop: 3 }} />
        <span>{AFFILIATE_DISCLOSURE}</span>
      </p>
    </div>
  );
};
