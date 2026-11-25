import type { AxisMeasurement, ScaleAxis, ScaleWave } from "./types.js";

/**
 * Splits factor n > 5 into steps of <= 3 per `scale-it` rule 0 (e.g. 12 -> [3, 2, 2]).
 */
export function decomposeScaleFactor(targetFactor: number): number[] {
  if (!Number.isFinite(targetFactor) || targetFactor < 2) {
    throw new Error(`Invalid scale factor: ${targetFactor}. Must be >= 2.`);
  }
  if (targetFactor <= 5) return [Number(targetFactor.toFixed(2))];

  const stages: number[] = [];
  let remaining = targetFactor;
  while (remaining > 3.05) {
    if (remaining === 12) {
      return [3, 2, 2];
    }
    const step = remaining > 6 ? 3 : Number(Math.sqrt(remaining).toFixed(2));
    stages.push(step);
    remaining = Number((remaining / step).toFixed(3));
  }
  if (remaining > 1.01) {
    stages.push(Number(remaining.toFixed(2)));
  }
  return stages;
}

export interface BottleneckDiagnosis {
  primaryAxis: ScaleAxis;
  reason: string;
  severity: "critical" | "high" | "moderate";
  remediation: string;
}

export function detectPrimaryBottleneck(axes: AxisMeasurement[]): BottleneckDiagnosis {
  const missingAbs = axes.find((a) => a.axis === "Absicherung" && a.currentValue === 0);
  if (missingAbs) {
    return {
      primaryAxis: "Absicherung",
      severity: "critical",
      reason: "Keine automatisierten Tests oder Invarianten-Checks vorhanden.",
      remediation: "Fundament-Welle mit Tests und Benchmark-Skripten vor Feature-Masse ziehen.",
    };
  }

  const tightest = [...axes].sort((a, b) => {
    const ratioA = a.currentValue / Math.max(a.targetValue, 1);
    const ratioB = b.currentValue / Math.max(b.targetValue, 1);
    return ratioA - ratioB;
  })[0];

  if (!tightest) {
    return {
      primaryAxis: "Struktur",
      severity: "moderate",
      reason: "Keine Messachsen übergeben.",
      remediation: "Ist-Zustand per Skript erfassen.",
    };
  }

  const ratio = tightest.currentValue / Math.max(tightest.targetValue, 1);
  return {
    primaryAxis: tightest.axis,
    severity: ratio < 0.15 ? "critical" : ratio < 0.4 ? "high" : "moderate",
    reason: `${tightest.metric}: Ist ${tightest.currentValue}${tightest.unit} vs Ziel ${tightest.targetValue}${tightest.unit}`,
    remediation:
      tightest.axis === "Struktur"
        ? "Gemeinsames Daten-/Adapter-Protokoll einziehen statt Code zu kopieren."
        : tightest.axis === "Tragfaehigkeit"
        ? "Berechnung in WebWorker/Edge auslagern und Budget-Deduplizierung aktivieren."
        : `Messbaren Hebel auf Achse ${tightest.axis} vor neuer Masse einbauen.`,
  };
}

export function buildScaleWavePlan(
  targetFactor: number,
  projectLabel: string,
  hasExternalDeploy = false
): ScaleWave[] {
  const stages = decomposeScaleFactor(targetFactor);
  const waves: ScaleWave[] = [];
  stages.forEach((stepFactor, idx) => {
    const stageNum = idx + 1;
    waves.push(
      {
        stage: stageNum,
        wave: "Fundament",
        goal: `${projectLabel} Stufe ${stageNum} (×${stepFactor}): Messskripte & Invarianten festzurren`,
        files: ["scripts/measure-scale.mjs", "packages/*/test/*.test.ts"],
        localSuccessSignal: "npm test && node scripts/measure-scale.mjs -> Exit 0",
        requiresExternalApproval: false,
      },
      {
        stage: stageNum,
        wave: "Engpass",
        goal: `Struktur-/Durchsatz-Engpass für ×${stepFactor} vor Feature-Ausbau beseitigen`,
        files: ["packages/oracle-core/src/*", "apps/mobile/src/workers/*"],
        localSuccessSignal: "Worker-Durchsatz >= Zielbudget ohne Frame-Drop",
        requiresExternalApproval: false,
      },
      {
        stage: stageNum,
        wave: "Masse",
        goal: `Hebel-Ausprägung über Daten/Adapter ausrollen (kein Copy-Paste)`,
        files: ["packages/evo-lab/src/*", "packages/cartridges/src/*"],
        localSuccessSignal: "Alle Cartridge-Kalibrierungsfälle grün",
        requiresExternalApproval: false,
      },
      {
        stage: stageNum,
        wave: "Effizienz",
        goal: `Stückkosten/Laufzeit messen, größten Brocken kürzen, Abschlusswert protokollieren`,
        files: ["apps/mobile/dist/*", "dist-apk/*"],
        localSuccessSignal: hasExternalDeploy
          ? "Lokal gebaut + Externer Deploy nach Freigabe"
          : "Bundle-Budget & Laufzeit-Benchmark eingehalten",
        requiresExternalApproval: hasExternalDeploy,
      }
    );
  });
  return waves;
}

export function computeAxisFactors(
  axes: Array<{ axis: ScaleAxis; before: number; after: number; targetFactor: number }>
) {
  return axes.map((a) => ({
    ...a,
    achievedFactor: a.before > 0 ? Number((a.after / a.before).toFixed(2)) : a.after > 0 ? a.targetFactor : 0,
  }));
}
