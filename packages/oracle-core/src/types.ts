export interface SpanEstimate {
  pess: number;
  real: number;
  opt: number;
  unit?: string;
}

export interface GoalSignalContract {
  goalSummary: string;
  hardSignalDescription: string;
  writableScope: "read-only" | "local-vault" | "edge-sync";
  maxNodes: number;
  maxDepth: number;
  maxLossRiskEur?: number;
  counterProbeAction: string;
  abortCriterion: string;
}

export interface StepOutcome<TState> {
  state: TState;
  note?: string;
  goal?: boolean;
  trap?: string;
  decoy?: string;
  cost?: number;
  span?: SpanEstimate;
  score?: number;
}

export interface OracleAdapter<TState, TAction extends string = string> {
  id?: string;
  initial: TState;
  actions: (state: TState) => TAction[];
  step: (
    state: TState,
    action: TAction
  ) => StepOutcome<TState> | null | Promise<StepOutcome<TState> | null>;
  key?: (state: TState) => string;
}

export interface FrontierNodeSnapshot {
  id: string;
  parentId: string | null;
  action: string | null;
  depth: number;
  kind: "explore" | "goal" | "trap" | "decoy";
  label: string;
  score?: number;
  span?: SpanEstimate;
}

export interface TrapRecord {
  action: string;
  reason: string;
  path: string[];
  count: number;
}

export interface DecoyRecord {
  action: string;
  reason: string;
  path: string[];
  count: number;
}

export interface GoalMatch<TState> {
  path: string[];
  state: TState;
  note?: string;
  totalCost: number;
  span?: SpanEstimate;
}

export interface ExplorationOptions {
  maxDepth?: number;
  maxNodes?: number;
  concurrency?: number;
  findAll?: boolean;
  signal?: AbortSignal;
  onProgress?: (batch: {
    depth: number;
    visitedCount: number;
    evaluations: number;
    nodes: FrontierNodeSnapshot[];
    trapsCount: number;
    decoysCount: number;
  }) => void;
}

export interface ExplorationResult<TState> {
  found: boolean;
  goals: GoalMatch<TState>[];
  traps: TrapRecord[];
  decoys: DecoyRecord[];
  deadActions: string[];
  visitedCount: number;
  evaluations: number;
  elapsedMs: number;
  aborted: boolean;
  budgetExhausted: boolean;
  nodes: FrontierNodeSnapshot[];
}

export type ScaleAxis =
  | "Umfang"
  | "Tragfaehigkeit"
  | "Effizienz"
  | "Absicherung"
  | "Struktur";

export interface AxisMeasurement {
  axis: ScaleAxis;
  metric: string;
  currentValue: number;
  targetValue: number;
  unit: string;
  source: string;
}

export interface ScaleWave {
  stage: number;
  wave: "Fundament" | "Engpass" | "Masse" | "Effizienz";
  goal: string;
  files: string[];
  localSuccessSignal: string;
  requiresExternalApproval: boolean;
}

export interface CartridgePreset {
  id: string;
  title: string;
  subtitle: string;
  payload: Record<string, unknown>;
}

export interface CalibrationCase {
  id: string;
  label: string;
  expectedFound: boolean;
  expectedTrapCountMin?: number;
  expectedDecoyCountMin?: number;
  payload: Record<string, unknown>;
}

export interface OracleCartridge<TState = Record<string, unknown>> {
  id: "biochem" | "wealth-pce" | "chronos-truth" | "scale-architect" | "genesis-lab";
  name: string;
  shortName: string;
  tagline: string;
  presets: CartridgePreset[];
  calibrations: CalibrationCase[];
  buildGoalContract: (payload: Record<string, unknown>) => GoalSignalContract;
  createAdapter: (
    payload: Record<string, unknown>,
    options?: { edgeBaseUrl?: string; edgeAuthToken?: string; allowOnline?: boolean }
  ) => Promise<OracleAdapter<TState, string>> | OracleAdapter<TState, string>;
}
