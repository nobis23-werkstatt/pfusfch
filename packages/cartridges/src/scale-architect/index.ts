import { auditPromptCache, buildScaleWavePlan, detectPrimaryBottleneck, type AxisMeasurement, type GoalSignalContract, type OracleAdapter, type OracleCartridge } from "@oracle/core";

export interface RepoSystemProfile {
  name: string;
  targetFactor: number;
  hasWorkerOffload: boolean;
  hasTests: boolean;
  usesSharedProtocol: boolean;
  hasStableCachePrefix: boolean;
  maxFileLines: number;
}

export interface ArchState {
  profile: RepoSystemProfile;
  step: number;
  massRolledOut: boolean;
}

const PRESET_PROFILES: Record<string, RepoSystemProfile> = {
  "ult-ie": {
    name: "paul1064/ult-ie",
    targetFactor: 12,
    hasWorkerOffload: false,
    hasTests: true,
    usesSharedProtocol: false,
    hasStableCachePrefix: true,
    maxFileLines: 150,
  },
  "mockup2035-design": {
    name: "paul1064/mockup2035-design",
    targetFactor: 6,
    hasWorkerOffload: false,
    hasTests: false,
    usesSharedProtocol: false,
    hasStableCachePrefix: false,
    maxFileLines: 140,
  },
  AetherOS: {
    name: "paul1064/AetherOS",
    targetFactor: 3,
    hasWorkerOffload: true,
    hasTests: true,
    usesSharedProtocol: true,
    hasStableCachePrefix: true,
    maxFileLines: 290,
  },
  "agyhq-pixel": {
    name: "apps/agyhq (Pixel 10a)",
    targetFactor: 2,
    hasWorkerOffload: true,
    hasTests: true,
    usesSharedProtocol: true,
    hasStableCachePrefix: true,
    maxFileLines: 480,
  },
  "wonder-pwa": {
    name: "apps/wonder-engine",
    targetFactor: 4,
    hasWorkerOffload: false,
    hasTests: true,
    usesSharedProtocol: true,
    hasStableCachePrefix: true,
    maxFileLines: 650,
  },
  "legacy-monolith": {
    name: "monolith-without-tests",
    targetFactor: 8,
    hasWorkerOffload: false,
    hasTests: false,
    usesSharedProtocol: false,
    hasStableCachePrefix: false,
    maxFileLines: 2400,
  },
};

export function toLinearIssuesJson(profile: RepoSystemProfile): string {
  const waves = buildScaleWavePlan(Math.max(2, profile.targetFactor), profile.name);
  return JSON.stringify(
    {
      project: profile.name,
      factor: profile.targetFactor,
      issues: waves.map((w, idx) => ({
        identifier: `ARC-${idx + 1}`,
        title: `[Stufe ${w.stage} · ${w.wave}] ${w.goal}`,
        acceptanceCriteria: w.localSuccessSignal,
        requiresExternalApproval: w.requiresExternalApproval,
      })),
    },
    null,
    2
  );
}

export const scaleArchitectCartridge: OracleCartridge<ArchState> = {
  id: "scale-architect",
  name: "Scale-It System Architect",
  shortName: "Scale-It",
  tagline: "5-Achsen Engpass-Simulator · AetherOS Governance · Prompt-Cache-Guard · Linear Export",
  presets: [
    { id: "mockup2035", title: "mockup2035-design auf ×6 skalieren", subtitle: "Keine Tests, Event-Kopplung, kein Worker", payload: { repo: "mockup2035-design" } },
    { id: "ult-ie", title: "paul1064/ult-ie auf ×12 skalieren", subtitle: "Vom CLI-Skript zur 6-Spezies-App", payload: { repo: "ult-ie" } },
    { id: "aetheros", title: "AetherOS Governance-Audit ×3", subtitle: "Prüft Subagent-Isolation & Cache-Prefix", payload: { repo: "AetherOS" } },
    { id: "agyhq-pixel", title: "agyHQ Pixel 10a Deck ×2", subtitle: "Dual-SIM Failover + Play-Store Härtung", payload: { repo: "agyhq-pixel" } },
    { id: "wonder-pwa", title: "Wonder Engine Offline-PWA ×4", subtitle: "Web-Audio & Beet-Persistenz ohne Deps", payload: { repo: "wonder-pwa" } },
    { id: "legacy-mono", title: "2.400-Zeilen Monolith ×8 (Falle)", subtitle: "Erzwingt Tests + Worker vor Masse-Ausrollung", payload: { repo: "legacy-monolith" } },
  ],
  calibrations: [
    { id: "cal-m2035", label: "mockup2035 findet Tests+Worker als Engpass vor Masse", expectedFound: true, expectedTrapCountMin: 1, payload: { repo: "mockup2035-design" } },
    { id: "cal-ult", label: "ult-ie erreicht Faktor ×12 Wellenplan", expectedFound: true, payload: { repo: "ult-ie" } },
    { id: "cal-aether", label: "AetherOS passiert Architektur-Audit", expectedFound: true, payload: { repo: "AetherOS" } },
    { id: "cal-agyhq", label: "agyHQ erreicht ×2 Release-Readiness", expectedFound: true, payload: { repo: "agyhq-pixel" } },
    { id: "cal-wonder", label: "Wonder Engine isoliert Worker-Schritt vor ×4", expectedFound: true, expectedTrapCountMin: 1, payload: { repo: "wonder-pwa" } },
    { id: "cal-mono", label: "Ungetesteter Monolith fängt Masse-vor-Fundament Falle", expectedFound: true, expectedTrapCountMin: 1, expectedDecoyCountMin: 1, payload: { repo: "legacy-monolith" } },
  ],
  buildGoalContract(payload): GoalSignalContract {
    const repo = String(payload.repo ?? "ult-ie");
    return {
      goalSummary: `Skaliere '${repo}' entlang der 5 Scale-It-Achsen ohne Komplexitäts-Kollaps`,
      hardSignalDescription: "Tests grün + Engpass beseitigt + Cache-Prefix stabil + Wellenplan exportierbar",
      writableScope: "local-vault",
      maxNodes: 300,
      maxDepth: 6,
      counterProbeAction: "Erzeugtes Linear-JSON & measure-scale.mjs gegen Repo prüfen",
      abortCriterion: "Abbruch bei Masse-Ausrollung vor Lösung des primären Engpasses",
    };
  },
  createAdapter(payload): OracleAdapter<ArchState, string> {
    const profile = PRESET_PROFILES[String(payload.repo ?? "ult-ie")] ?? PRESET_PROFILES["ult-ie"];
    return {
      initial: { profile: { ...profile }, step: 0, massRolledOut: false },
      actions: () => [
        "add-calibration-tests",
        "isolate-worker-bottleneck",
        "freeze-prompt-cache-prefix",
        "unify-adapter-protocol",
        "rollout-mass-before-bottleneck",
        "add-50-empty-files-decoy",
      ],
      step: (s, action) => {
        if (action === "rollout-mass-before-bottleneck" && (!s.profile.hasTests || !s.profile.hasWorkerOffload)) {
          return {
            state: s,
            trap: "Masse vor Fundament/Engpass: skaliert Fehler um Faktor n",
          };
        }
        if (action === "add-50-empty-files-decoy") {
          return {
            state: s,
            decoy: "Mehr Dateien/Zeilen ohne Bewegung einer Messachse (Scale-It Verstoß)",
          };
        }

        const p = { ...s.profile };
        if (action === "add-calibration-tests") p.hasTests = true;
        if (action === "isolate-worker-bottleneck") p.hasWorkerOffload = true;
        if (action === "freeze-prompt-cache-prefix") {
          const audit = auditPromptCache({
            model: "claude-opus-5-5",
            cache_control: { type: "ephemeral" },
            system: [{ type: "text", text: "X".repeat(3000), cache_control: { type: "ephemeral" } }],
            messages: [],
          });
          if (!audit.findings.some((f) => f.level === "ERROR")) p.hasStableCachePrefix = true;
        }
        if (action === "unify-adapter-protocol") p.usesSharedProtocol = true;

        const next: ArchState = { profile: p, step: s.step + 1, massRolledOut: s.massRolledOut };
        if (p.hasTests && p.hasWorkerOffload && p.usesSharedProtocol && p.hasStableCachePrefix) {
          const axes: AxisMeasurement[] = [
            { axis: "Absicherung", metric: "Tests", currentValue: 1, targetValue: p.targetFactor, unit: "", source: "arch" },
            { axis: "Struktur", metric: "Protokoll", currentValue: 1, targetValue: 1, unit: "", source: "arch" },
          ];
          const diag = detectPrimaryBottleneck(axes);
          return {
            state: next,
            goal: true,
            score: 96,
            note: `${p.name} bereit für ×${p.targetFactor} (${buildScaleWavePlan(p.targetFactor, p.name).length} Wellen, nächster Fokus: ${diag.primaryAxis})`,
          };
        }
        return { state: next, note: `${action} angewendet` };
      },
      key: (s) =>
        `${s.profile.hasTests}:${s.profile.hasWorkerOffload}:${s.profile.usesSharedProtocol}:${s.profile.hasStableCachePrefix}`,
    };
  },
};
