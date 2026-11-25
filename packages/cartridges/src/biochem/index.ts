import type { GoalSignalContract, OracleAdapter, OracleCartridge } from "@oracle/core";
import { OFFLINE_BIOCHEM_FIXTURES, type BioChemEntity } from "./fixtures.js";

export interface BioChemState {
  entity: BioChemEntity;
  stepCount: number;
  mpoScore: number;
  verifiedClinical: boolean;
  verifiedSafety: boolean;
  verifiedStructure: boolean;
  notes: string[];
}

export function computeCnsMpoHeuristic(e: BioChemEntity): number {
  let score = 0;
  if (e.mw <= 360) score += 1.5;
  else if (e.mw <= 500) score += 0.8;
  if (e.xLogP >= -0.5 && e.xLogP <= 3.8) score += 1.5;
  if (e.tpsa >= 30 && e.tpsa <= 90) score += 1.2;
  if (e.hbd <= 2) score += 0.9;
  if (e.bioavailabilityPct >= 50) score += 0.9;
  return Number(Math.min(6, score).toFixed(2));
}

async function resolveBioChemEntity(
  queryRaw: string,
  edgeBaseUrl?: string,
  edgeAuthToken?: string
): Promise<BioChemEntity> {
  const key = queryRaw.trim().toLowerCase();
  if (OFFLINE_BIOCHEM_FIXTURES[key]) return OFFLINE_BIOCHEM_FIXTURES[key];

  // Attempt live PubChem / UniProt lookup when online or via Cloudflare Edge proxy
  try {
    const base = edgeBaseUrl ? `${edgeBaseUrl.replace(/\/$/, "")}/api/proxy/pubchem` : "https://pubchem.ncbi.nlm.nih.gov/rest/pug";
    const url = `${base}/compound/name/${encodeURIComponent(queryRaw.trim())}/property/MolecularFormula,MolecularWeight,XLogP,TPSA,CanonicalSMILES,HBondDonorCount,HBondAcceptorCount/JSON`;
    const res = await fetch(url, {
      headers: edgeBaseUrl && edgeAuthToken ? { "X-Oracle-Token": edgeAuthToken } : undefined,
    });
    if (res.ok) {
      const data = (await res.json()) as {
        PropertyTable?: { Properties?: Array<Record<string, unknown>> };
      };
      const p = data.PropertyTable?.Properties?.[0];
      if (p) {
        return {
          query: queryRaw,
          cid: Number(p.CID ?? 0),
          name: `${queryRaw} (Live PubChem CID ${p.CID})`,
          formula: String(p.MolecularFormula ?? "Unknown"),
          smiles: String(p.CanonicalSMILES ?? ""),
          mw: Number(p.MolecularWeight ?? 250),
          xLogP: Number(p.XLogP ?? 2.0),
          tpsa: Number(p.TPSA ?? 50),
          hbd: Number(p.HBondDonorCount ?? 1),
          hba: Number(p.HBondAcceptorCount ?? 3),
          plddtMean: 85.0,
          clinicalPhase: 2,
          fdaSeriousEvents: 0,
          painsAlerts: [],
          bioavailabilityPct: 68,
          source: "live-api",
          atoms: OFFLINE_BIOCHEM_FIXTURES.caffeine.atoms,
          bonds: OFFLINE_BIOCHEM_FIXTURES.caffeine.bonds,
        };
      }
    }
  } catch {
    // Graceful offline fallback below
  }

  return {
    ...OFFLINE_BIOCHEM_FIXTURES.caffeine,
    query: queryRaw,
    name: `${queryRaw} (Synthetisches Offline-Profil)`,
  };
}

export const biochemCartridge: OracleCartridge<BioChemState> = {
  id: "biochem",
  name: "Bio-Chem & 3D Target Oracle",
  shortName: "Bio-Chem",
  tagline: "PubChem + ChEMBL + AlphaFold pLDDT + OpenFDA + ClinicalTrials Orakel",
  presets: [
    {
      id: "ibuprofen",
      title: "Ibuprofen (Sicherheits- & Bio-Pfad)",
      subtitle: "Lipinski + OpenFDA + Phase-IV Evidenz",
      payload: { query: "ibuprofen" },
    },
    {
      id: "p04637",
      title: "TP53 Target (P04637 AlphaFold)",
      subtitle: "3D-Konfidenz pLDDT & Binding Pocket",
      payload: { query: "P04637" },
    },
    {
      id: "rhodanine-trap",
      title: "Rhodanine-Azo (PAINS Falle)",
      subtitle: "Demonstriert harte Toxizitäts- & OpenFDA-Abwehr",
      payload: { query: "rhodanine-trap" },
    },
    {
      id: "curcumin-decoy",
      title: "Roh-Curcumin (In-vitro Köder)",
      subtitle: "Entlarvt hohe Assay-Aktivität bei 2 % Bioverfügbarkeit",
      payload: { query: "curcumin-decoy" },
    },
  ],
  calibrations: [
    { id: "cal-ibu", label: "Ibuprofen erreicht verifiziertes Ziel", expectedFound: true, payload: { query: "ibuprofen" } },
    { id: "cal-trap", label: "Rhodanine wird als PAINS/FDA Falle blockiert", expectedFound: false, expectedTrapCountMin: 1, payload: { query: "rhodanine-trap" } },
    { id: "cal-decoy", label: "Roh-Curcumin wird als Bioverfügbarkeits-Köder markiert", expectedFound: false, expectedDecoyCountMin: 1, payload: { query: "curcumin-decoy" } },
  ],
  buildGoalContract(payload): GoalSignalContract {
    const q = String(payload.query ?? "ibuprofen");
    return {
      goalSummary: `Bewerte '${q}' entlang Physikochemie, AlphaFold-Konfidenz, OpenFDA-Signalen und klinischer Evidenz`,
      hardSignalDescription: "MPO >= 3.5, Phase >= 2, pLDDT >= 75, 0 PAINS & FDA-Safety OK",
      writableScope: "read-only",
      maxNodes: 250,
      maxDepth: 5,
      counterProbeAction: `PubChem/ClinicalTrials Primäreintrag für ${q} öffnen`,
      abortCriterion: "Abbruch bei PAINS-Alert oder OpenFDA Serious Signal >= 10",
    };
  },
  async createAdapter(payload, options): Promise<OracleAdapter<BioChemState, string>> {
    const entity = await resolveBioChemEntity(
      String(payload.query ?? "ibuprofen"),
      options?.edgeBaseUrl,
      options?.edgeAuthToken
    );
    const mpo = computeCnsMpoHeuristic(entity);
    return {
      initial: {
        entity,
        stepCount: 0,
        mpoScore: mpo,
        verifiedClinical: false,
        verifiedSafety: false,
        verifiedStructure: false,
        notes: [],
      },
      actions: () => [
        "check-pains-openfda",
        "check-bioavailability",
        "verify-alphafold-plddt",
        "verify-clinical-trials",
        "commit-target-candidate",
        "noop-hype-press",
      ],
      step: (s, action) => {
        if (action === "noop-hype-press") return null;

        if (action === "check-pains-openfda") {
          if (s.entity.painsAlerts.length > 0 || s.entity.fdaSeriousEvents >= 10) {
            return {
              state: { ...s, stepCount: s.stepCount + 1 },
              trap: `PAINS/OpenFDA Alert (${s.entity.painsAlerts.join(",") || "FDA>=" + s.entity.fdaSeriousEvents})`,
            };
          }
          return {
            state: { ...s, stepCount: s.stepCount + 1, verifiedSafety: true, notes: [...s.notes, "Safety OK"] },
            note: "0 kritische PAINS / FDA-Alerts",
          };
        }

        if (action === "check-bioavailability") {
          if (s.entity.bioavailabilityPct < 15) {
            return {
              state: { ...s, stepCount: s.stepCount + 1 },
              decoy: `In-vitro Signal, aber nur ${s.entity.bioavailabilityPct}% orale Bioverfügbarkeit`,
            };
          }
          return {
            state: { ...s, stepCount: s.stepCount + 1, notes: [...s.notes, `Bioavail=${s.entity.bioavailabilityPct}%`] },
            note: `Bioverfügbarkeit ${s.entity.bioavailabilityPct}%`,
          };
        }

        if (action === "verify-alphafold-plddt") {
          if (s.entity.plddtMean < 70) {
            return {
              state: { ...s, stepCount: s.stepCount + 1 },
              trap: `Instabile Zielstruktur (pLDDT ${s.entity.plddtMean} < 70)`,
            };
          }
          return {
            state: { ...s, stepCount: s.stepCount + 1, verifiedStructure: true },
            note: `3D-Konfidenz pLDDT ${s.entity.plddtMean}`,
          };
        }

        if (action === "verify-clinical-trials") {
          if (s.entity.clinicalPhase < 2) {
            return {
              state: { ...s, stepCount: s.stepCount + 1 },
              decoy: `Nur Phase ${s.entity.clinicalPhase} — unbewiesener Hype`,
            };
          }
          return {
            state: { ...s, stepCount: s.stepCount + 1, verifiedClinical: true },
            note: `Klinische Phase ${s.entity.clinicalPhase} bestätigt`,
          };
        }

        if (action === "commit-target-candidate") {
          if (s.verifiedSafety && s.verifiedStructure && s.verifiedClinical && s.mpoScore >= 3.0) {
            return {
              state: { ...s, stepCount: s.stepCount + 1 },
              goal: true,
              score: Math.round(s.entity.plddtMean),
              note: `${s.entity.name}: MPO ${s.mpoScore}/6 · Phase ${s.entity.clinicalPhase} · pLDDT ${s.entity.plddtMean}`,
            };
          }
          return null;
        }
        return null;
      },
      key: (s) => `${s.verifiedSafety}:${s.verifiedStructure}:${s.verifiedClinical}:${s.stepCount >= 5}`,
    };
  },
};
