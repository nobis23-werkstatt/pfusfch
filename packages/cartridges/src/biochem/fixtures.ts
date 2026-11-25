export interface Atom3D {
  el: string;
  x: number;
  y: number;
  z: number;
  plddt?: number;
}

export interface BioChemEntity {
  query: string;
  cid?: number;
  uniprotId?: string;
  name: string;
  formula: string;
  smiles: string;
  mw: number;
  xLogP: number;
  tpsa: number;
  hbd: number;
  hba: number;
  plddtMean: number;
  clinicalPhase: 0 | 1 | 2 | 3 | 4;
  fdaSeriousEvents: number;
  painsAlerts: string[];
  bioavailabilityPct: number;
  atoms: Atom3D[];
  bonds: Array<[number, number]>;
  source: "offline-calibration" | "live-api";
}

export const OFFLINE_BIOCHEM_FIXTURES: Record<string, BioChemEntity> = {
  ibuprofen: {
    query: "ibuprofen",
    cid: 3672,
    name: "Ibuprofen (COX-1/2 Inhibitor)",
    formula: "C13H18O2",
    smiles: "CC(C)CC1=CC=C(C=C1)C(C)C(=O)O",
    mw: 206.28,
    xLogP: 3.5,
    tpsa: 37.3,
    hbd: 1,
    hba: 2,
    plddtMean: 92.4,
    clinicalPhase: 4,
    fdaSeriousEvents: 1,
    painsAlerts: [],
    bioavailabilityPct: 85,
    source: "offline-calibration",
    atoms: [
      { el: "C", x: -2.2, y: 0.2, z: 0.1 },
      { el: "C", x: -1.1, y: 0.9, z: 0.4 },
      { el: "C", x: 0.2, y: 0.2, z: 0.0 },
      { el: "C", x: 0.2, y: -1.2, z: -0.3 },
      { el: "C", x: -1.1, y: -1.9, z: -0.2 },
      { el: "C", x: -2.3, y: -1.2, z: 0.0 },
      { el: "C", x: 1.5, y: 0.9, z: 0.1 },
      { el: "C", x: 2.7, y: 0.2, z: 0.6 },
      { el: "O", x: 3.8, y: 0.9, z: 0.8 },
      { el: "O", x: 2.7, y: -1.0, z: 0.8 },
      { el: "C", x: -3.5, y: 0.9, z: 0.2 },
      { el: "C", x: -4.6, y: 0.1, z: -0.4 },
    ],
    bonds: [[0,1],[1,2],[2,3],[3,4],[4,5],[5,0],[2,6],[6,7],[7,8],[7,9],[0,10],[10,11]],
  },
  caffeine: {
    query: "caffeine",
    cid: 2519,
    name: "Caffeine (A2A Receptor Antagonist)",
    formula: "C8H10N4O2",
    smiles: "CN1C=NC2=C1C(=O)N(C(=O)N2C)C",
    mw: 194.19,
    xLogP: -0.07,
    tpsa: 58.4,
    hbd: 0,
    hba: 3,
    plddtMean: 94.1,
    clinicalPhase: 4,
    fdaSeriousEvents: 0,
    painsAlerts: [],
    bioavailabilityPct: 99,
    source: "offline-calibration",
    atoms: [
      { el: "N", x: -1.8, y: 0.6, z: 0.0 },
      { el: "C", x: -0.6, y: 1.3, z: 0.1 },
      { el: "N", x: 0.6, y: 0.6, z: 0.0 },
      { el: "C", x: 0.6, y: -0.8, z: -0.1 },
      { el: "C", x: -0.6, y: -1.4, z: -0.1 },
      { el: "C", x: -1.8, y: -0.7, z: 0.0 },
      { el: "N", x: 1.9, y: -1.1, z: -0.2 },
      { el: "C", x: 2.7, y: 0.0, z: 0.0 },
      { el: "N", x: 1.9, y: 1.1, z: 0.1 },
      { el: "O", x: -0.6, y: 2.5, z: 0.2 },
      { el: "O", x: -3.0, y: -1.3, z: 0.0 },
    ],
    bonds: [[0,1],[1,2],[2,3],[3,4],[4,5],[5,0],[3,6],[6,7],[7,8],[8,2],[1,9],[5,10]],
  },
  p04637: {
    query: "P04637",
    uniprotId: "P04637",
    name: "TP53_HUMAN (AlphaFold Pocket Motif)",
    formula: "AlphaFold DB AF-P04637-F1",
    smiles: "PEPTIDE:MEEPQSDPSVEPPLSQETFSDLWKLLPENNVLSPLPS",
    mw: 43653,
    xLogP: -0.4,
    tpsa: 112.0,
    hbd: 4,
    hba: 6,
    plddtMean: 88.6,
    clinicalPhase: 3,
    fdaSeriousEvents: 0,
    painsAlerts: [],
    bioavailabilityPct: 72,
    source: "offline-calibration",
    atoms: Array.from({ length: 24 }, (_, i) => {
      const t = i * 0.45;
      const plddt = i >= 6 && i <= 18 ? 95 : i < 4 ? 46 : 78;
      return {
        el: i % 4 === 0 ? "N" : i % 4 === 1 ? "C" : i % 4 === 2 ? "O" : "S",
        x: Number((Math.cos(t) * 2.2).toFixed(2)),
        y: Number(((i - 12) * 0.36).toFixed(2)),
        z: Number((Math.sin(t) * 2.2).toFixed(2)),
        plddt,
      };
    }),
    bonds: Array.from({ length: 23 }, (_, i) => [i, i + 1] as [number, number]),
  },
  "rhodanine-trap": {
    query: "rhodanine-trap",
    name: "Rhodanine-Azo Pan-Assay Interfering Compound",
    formula: "C10H8N2OS2",
    smiles: "O=C1NC(=S)SC1=CC2=CC=CC=C2N=NC3=CC=CC=C3",
    mw: 412.5,
    xLogP: 4.8,
    tpsa: 98.5,
    hbd: 1,
    hba: 4,
    plddtMean: 42.0,
    clinicalPhase: 0,
    fdaSeriousEvents: 48,
    painsAlerts: ["PAINS_rhodanine", "azo_reductive_cleavage"],
    bioavailabilityPct: 4,
    source: "offline-calibration",
    atoms: [
      { el: "S", x: -1.4, y: 0.4, z: 0.1, plddt: 40 },
      { el: "C", x: 0.0, y: 1.1, z: 0.0, plddt: 42 },
      { el: "N", x: 1.2, y: 0.3, z: -0.2, plddt: 38 },
      { el: "S", x: 0.9, y: -1.1, z: 0.2, plddt: 41 },
      { el: "O", x: -2.2, y: -0.9, z: 0.1, plddt: 45 },
    ],
    bonds: [[0,1],[1,2],[2,3],[3,0],[0,4]],
  },
  "curcumin-decoy": {
    query: "curcumin-decoy",
    cid: 969516,
    name: "Raw Curcumin (In-vitro Pan-Assay Decoy)",
    formula: "C21H20O6",
    smiles: "COC1=C(C=CC(=C1)C=CC(=O)CC(=O)C=CC2=CC(=C(C=C2)O)OC)O",
    mw: 368.38,
    xLogP: 3.2,
    tpsa: 93.1,
    hbd: 2,
    hba: 6,
    plddtMean: 61.0,
    clinicalPhase: 1,
    fdaSeriousEvents: 2,
    painsAlerts: ["michael_acceptor_promiscuous"],
    bioavailabilityPct: 2,
    source: "offline-calibration",
    atoms: [
      { el: "C", x: -2.6, y: 0.0, z: 0.0 },
      { el: "C", x: -1.3, y: 0.6, z: 0.2 },
      { el: "O", x: -1.3, y: 1.8, z: 0.4 },
      { el: "C", x: 0.0, y: 0.0, z: 0.0 },
      { el: "C", x: 1.3, y: 0.6, z: -0.2 },
      { el: "O", x: 1.3, y: 1.8, z: -0.3 },
      { el: "C", x: 2.6, y: 0.0, z: 0.0 },
    ],
    bonds: [[0,1],[1,2],[1,3],[3,4],[4,5],[4,6]],
  },
};
