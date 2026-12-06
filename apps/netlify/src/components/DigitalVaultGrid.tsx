import React, { useRef, useState } from "react";
import { Play, Pause, ShoppingBag, Check, Terminal, Volume2, ArrowUpRight, Layers } from "lucide-react";
import {
  DIGITAL_VAULT_PRODUCTS,
  SHOWCASE_MODE,
  buildMonetizedUrl,
  type DigitalVaultProduct,
} from "../config/monetization.config";

export const DigitalVaultGrid: React.FC = () => {
  const [playingSrc, setPlayingSrc] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const togglePreview = (src: string) => {
    const audio = audioRef.current;
    if (!audio) return;

    if (playingSrc === src && !audio.paused) {
      audio.pause();
      setPlayingSrc(null);
      return;
    }

    audio.pause();
    audio.src = src;
    audio
      .play()
      .then(() => setPlayingSrc(src))
      .catch(() => setPlayingSrc(null));
  };

  const renderPreviewControls = (product: DigitalVaultProduct) => {
    if (product.audioPreviewSrc) {
      const primaryActive = playingSrc === product.audioPreviewSrc;
      const secondaryActive =
        product.secondaryAudioPreviewSrc && playingSrc === product.secondaryAudioPreviewSrc;

      return (
        <div
          style={{
            background: "#06080c",
            border: "1px solid var(--line-strong)",
            borderRadius: "var(--radius-sm)",
            padding: "11px 13px",
            display: "grid",
            gap: 8,
          }}
        >
          <div className="font-mono" style={{ fontSize: "0.69rem", color: "var(--acid)", display: "flex", alignItems: "center", gap: 6 }}>
            <Volume2 size={13} />
            <span>SOFORT-HÖRPROBE DIREKT AUS DEM ABLETON RACK:</span>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className={primaryActive ? "btn-acid" : "btn-outline"}
              style={{ padding: "8px 12px", fontSize: "0.73rem" }}
              onClick={() => togglePreview(product.audioPreviewSrc!)}
            >
              {primaryActive ? <Pause size={13} /> : <Play size={13} />}
              <span>{primaryActive ? "Stop Preview" : product.audioPreviewLabel || "Audio-Preview"}</span>
            </button>
            {product.secondaryAudioPreviewSrc && (
              <button
                type="button"
                className={secondaryActive ? "btn-cyan" : "btn-ghost"}
                onClick={() => togglePreview(product.secondaryAudioPreviewSrc!)}
              >
                {secondaryActive ? <Pause size={12} /> : <Play size={12} />}
                <span>303 Acid Lead Stem</span>
              </button>
            )}
          </div>
        </div>
      );
    }

    return (
      <div
        className="font-mono"
        style={{
          background: "#06080c",
          border: "1px solid var(--line)",
          borderRadius: "var(--radius-sm)",
          padding: "11px 13px",
          fontSize: "0.71rem",
          color: "var(--cyan)",
          lineHeight: 1.55,
        }}
      >
        <div style={{ color: "var(--muted)", marginBottom: 4, display: "flex", alignItems: "center", gap: 6 }}>
          <Terminal size={12} /> ARCHITEKTUR-STRUKTUR (AUSZUG):
        </div>
        <div>├─ rules/GLOBAL_CACHE_HYGIENE.md (Byte-stabile Prefixes)</div>
        <div>├─ skills/*/SKILL.md (Invarianten-geprüfte Blueprints)</div>
        <div>└─ gates/quality-audit.mjs &amp; permission-allowlist.json</div>
      </div>
    );
  };

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <audio
        ref={audioRef}
        preload="none"
        onEnded={() => setPlayingSrc(null)}
      />

      {DIGITAL_VAULT_PRODUCTS.map((product, index) => {
        const checkoutHref = buildMonetizedUrl(product.checkoutUrl, {
          campaign: "digital_vault",
          content: product.id,
        });
        const featureItems = SHOWCASE_MODE ? product.showcaseFeatures : product.features;

        return (
          <article
            key={product.id}
            className={`w-card ${index === 0 ? "featured" : ""}`}
            style={{ gap: 13 }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span className={`badge-chip ${index === 0 ? "acid" : "cyan"}`}>
                {product.categoryBadge}
              </span>
              {SHOWCASE_MODE ? (
                <span className="badge-chip">
                  <Layers size={11} />
                  <span>{product.showcaseStatusBadge}</span>
                </span>
              ) : (
                <span
                  className="font-mono"
                  style={{
                    padding: "5px 11px",
                    borderRadius: 6,
                    background: "var(--acid)",
                    color: "#050608",
                    fontWeight: 700,
                    fontSize: "0.9rem",
                  }}
                >
                  {product.priceBadge}
                </span>
              )}
            </div>

            <div>
              <div className="font-mono" style={{ fontSize: "0.68rem", color: "var(--dim)" }}>
                {SHOWCASE_MODE ? `SHOWCASE // 0${index + 1}` : product.code}
              </div>
              <h3 className="font-display" style={{ fontSize: "1.6rem", marginTop: 2 }}>
                {product.title}
              </h3>
              <p style={{ color: "var(--muted)", fontSize: "0.89rem", marginTop: 5 }}>
                {product.subtitle}
              </p>
            </div>

            {renderPreviewControls(product)}

            <ul className="check-list" style={{ fontSize: "0.86rem" }}>
              {featureItems.map((feat) => (
                <li key={feat}>
                  <Check size={14} color="var(--acid)" style={{ flexShrink: 0, marginTop: 3 }} />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
                paddingTop: 10,
                borderTop: "1px solid var(--line)",
              }}
            >
              <span className="font-mono" style={{ fontSize: "0.69rem", color: "var(--muted)" }}>
                {SHOWCASE_MODE ? product.showcaseFooterNote : product.licenseNote}
              </span>
              {!SHOWCASE_MODE && (
                <a
                  href={checkoutHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-acid"
                >
                  <ShoppingBag size={14} />
                  <span>{product.ctaLabel}</span>
                  <ArrowUpRight size={14} />
                </a>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
};
