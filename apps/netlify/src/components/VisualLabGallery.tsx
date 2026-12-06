import React, { useEffect, useState } from "react";
import { Sparkles, Maximize2, X } from "lucide-react";

type VisualCategory = "all" | "anime" | "cover" | "world";

interface VisualArtwork {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  category: Exclude<VisualCategory, "all">;
  image: string;
  palette: string[];
  specs: string;
  description: string;
}

const ARTWORKS: VisualArtwork[] = [
  {
    id: "fractal-revenge",
    code: "VL-01",
    title: "FRACTAL REVENGE // 170",
    subtitle: "Cyber-Anime Key Visual zu „Die Rache der Fraktale“",
    category: "anime",
    image: "/img/visual-lab/anime-fractal-revenge.svg",
    palette: ["#CCFF00", "#00F0FF", "#FF2A85"],
    specs: "4:5 Vector / OLED Master · Acid Visor Rig",
    description:
      "Hochkontrast-Operator-Silhouette vor heiliger Fraktal-Geometrie: entworfen als visuelles Leitmotiv für 170-BPM-Acid-Drops und dunkle Club-Projektionen.",
  },
  {
    id: "subbass-sector",
    code: "VL-02",
    title: "SUBBASS SECTOR // 303",
    subtitle: "Mind Shift · Neo-Tirol Nightwave Artwork",
    category: "anime",
    image: "/img/visual-lab/anime-tokyo-subbass.svg",
    palette: ["#00F0FF", "#CCFF00", "#FF2A85"],
    specs: "4:5 Cyber-Grid · Mecha Studio Cans",
    description:
      "Mecha-Kopfhörer, Oszilloskop-Atemmaske und perspektivisches Subbass-Raster — verbindet japanische 90s-Cyber-Anime-Linienführung mit alpiner Nachtschicht.",
  },
  {
    id: "syzygos-agent",
    code: "VL-03",
    title: "SYZYGOS // AGENT ZERO",
    subtitle: "MicroFlow AI · Autonomous Triad Architect",
    category: "cover",
    image: "/img/visual-lab/anime-neural-operator.svg",
    palette: ["#CCFF00", "#00F0FF", "#111827"],
    specs: "Triad Node Graph · Sovereign Integral Emblem",
    description:
      "Visuelle Übersetzung des Souveränen Integrals (Entwurf × Syzygos-Gegenpol × Prüfer): neuronale Knotenpunkte verschaltet mit einem kybernetischen Kern.",
  },
  {
    id: "shrine-170",
    code: "VL-04",
    title: "SHRINE OF 170 BPM",
    subtitle: "Mental Shift · Amen Break & Acid Gateway",
    category: "world",
    image: "/img/visual-lab/anime-shrine-170bpm.svg",
    palette: ["#FF2A85", "#CCFF00", "#00F0FF"],
    specs: "Neon Torii · Vertical Waveform Pillar",
    description:
      "Wo gebrochene 170-BPM-Drums auf vertikale Sägezahn-Wellenformen treffen: ein kybernetisches Torii-Portal als Cover-Studie für kommende Mental-Shift-EPs.",
  },
];

export const VisualLabGallery: React.FC = () => {
  const [filter, setFilter] = useState<VisualCategory>("all");
  const [selected, setSelected] = useState<VisualArtwork | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const visible = filter === "all" ? ARTWORKS : ARTWORKS.filter((a) => a.category === filter);

  return (
    <div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 22 }}>
        {(
          [
            ["all", "Alle Artworks (4)"],
            ["anime", "Cyber-Anime"],
            ["cover", "AI & Release Art"],
            ["world", "170 BPM Worlds"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`btn-ghost ${filter === key ? "active" : ""}`}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="visual-grid">
        {visible.map((art) => (
          <button
            key={art.id}
            type="button"
            className="visual-card"
            onClick={() => setSelected(art)}
            aria-label={`Artwork ${art.title} vergrößern`}
          >
            <div className="visual-frame">
              <img src={art.image} alt={`${art.title} – ${art.subtitle}`} loading="lazy" />
              <span
                className="badge-chip cyan"
                style={{
                  position: "absolute",
                  top: 10,
                  right: 10,
                  background: "rgba(5, 6, 8, 0.82)",
                }}
              >
                <Maximize2 size={11} /> {art.code}
              </span>
            </div>
            <div className="visual-meta">
              <div className="font-display" style={{ fontSize: "1.25rem", color: "var(--text)" }}>
                {art.title}
              </div>
              <div style={{ fontSize: "0.82rem", color: "var(--muted)", marginTop: 3 }}>
                {art.subtitle}
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 12 }}>
                <div style={{ display: "flex", gap: 5 }}>
                  {art.palette.map((hex) => (
                    <span
                      key={hex}
                      title={hex}
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: "50%",
                        background: hex,
                        border: "1px solid rgba(255,255,255,0.3)",
                      }}
                    />
                  ))}
                </div>
                <span className="font-mono" style={{ fontSize: "0.68rem", color: "var(--acid)" }}>
                  INSPECT →
                </span>
              </div>
            </div>
          </button>
        ))}
      </div>

      {selected && (
        <div
          className="lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={selected.title}
          onClick={() => setSelected(null)}
        >
          <div className="lightbox-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="lightbox-media">
              <img src={selected.image} alt={selected.title} />
            </div>
            <div className="lightbox-body">
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span className="badge-chip acid">
                    <Sparkles size={12} /> VISUAL LAB // {selected.code}
                  </span>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setSelected(null)}
                    aria-label="Vorschau schließen"
                  >
                    <X size={15} /> ESC
                  </button>
                </div>
                <h3 className="font-display" style={{ fontSize: "2.1rem", marginTop: 14 }}>
                  {selected.title}
                </h3>
                <div className="font-mono" style={{ fontSize: "0.75rem", color: "var(--cyan)", marginTop: 4 }}>
                  {selected.specs}
                </div>
                <p style={{ color: "var(--muted)", marginTop: 14, fontSize: "0.95rem" }}>
                  {selected.description}
                </p>

                <div style={{ marginTop: 18 }}>
                  <div className="font-mono" style={{ fontSize: "0.7rem", color: "var(--dim)", marginBottom: 6 }}>
                    FARBSPEKTRUM / NEON-KALIBRIERUNG:
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {selected.palette.map((hex) => (
                      <span key={hex} className="badge-chip" style={{ borderColor: hex, color: "var(--text)" }}>
                        <span
                          style={{
                            width: 9,
                            height: 9,
                            borderRadius: "50%",
                            background: hex,
                            display: "inline-block",
                          }}
                        />
                        {hex}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <a href="/#sound-lab" className="btn-acid" onClick={() => setSelected(null)}>
                  Passenden 170-BPM-Track hören →
                </a>
                <a href="/portal-gun" className="btn-outline">
                  471 Portal-Welten erkunden →
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
