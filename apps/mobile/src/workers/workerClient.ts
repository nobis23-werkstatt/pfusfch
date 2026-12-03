import {
  collapseNondeterministicOracle,
  exploreOracle,
  type ExplorationResult,
  type FrontierNodeSnapshot,
  type GoalSignalContract,
  type WitnessCertificate,
} from "@oracle/core";
import {
  explorePlausibleCartridgeCombinations,
  getCartridgeById,
  type CartridgeComboCandidate,
} from "@oracle/cartridges";
import {
  runAutoEvolutionTicks,
  runRecursiveEvolution,
  type AutoEvolutionSnapshot,
  type EvoGenome,
  type GenerationSummary,
  type RecursiveEvolutionResult,
} from "@oracle/evo-lab";

let sharedWorker: Worker | null = null;

function getWorker(): Worker | null {
  if (typeof Worker === "undefined") return null;
  if (!sharedWorker) {
    sharedWorker = new Worker(new URL("./oracle.worker.ts", import.meta.url), { type: "module" });
  }
  return sharedWorker;
}

export async function runOracleInWorker(params: {
  cartridgeId: string;
  payload: Record<string, unknown>;
  edgeBaseUrl?: string;
  edgeAuthToken?: string;
  allowOnline?: boolean;
  maxNodes?: number;
  maxDepth?: number;
  godMode?: boolean;
  onProgress?: (batch: { depth: number; visitedCount: number; nodes: FrontierNodeSnapshot[] }) => void;
}): Promise<{
  contract: GoalSignalContract;
  result: ExplorationResult<Record<string, unknown>>;
  certificate?: WitnessCertificate;
}> {
  const worker = getWorker();
  const runId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  if (!worker) {
    const cartridge = getCartridgeById(params.cartridgeId);
    const contract = cartridge.buildGoalContract(params.payload);
    const adapter = await cartridge.createAdapter(params.payload, {
      edgeBaseUrl: params.edgeBaseUrl,
      edgeAuthToken: params.edgeAuthToken,
      allowOnline: params.allowOnline !== false,
    });
    if (params.godMode) {
      const collapsed = await collapseNondeterministicOracle(adapter as never, {
        maxDepth: params.maxDepth ?? contract.maxDepth,
        maxNodes: params.maxNodes ?? contract.maxNodes,
      });
      return {
        contract,
        result: collapsed.result as ExplorationResult<Record<string, unknown>>,
        certificate: collapsed.certificate,
      };
    }
    const result = await exploreOracle(adapter as never, {
      maxDepth: params.maxDepth ?? contract.maxDepth,
      maxNodes: params.maxNodes ?? contract.maxNodes,
      findAll: true,
    });
    return { contract, result: result as ExplorationResult<Record<string, unknown>> };
  }

  return new Promise((resolve, reject) => {
    const onMsg = (ev: MessageEvent<Record<string, unknown>>) => {
      if (ev.data.runId !== runId) return;
      if (ev.data.type === "ORACLE_PROGRESS" && params.onProgress) {
        params.onProgress(ev.data.batch as { depth: number; visitedCount: number; nodes: FrontierNodeSnapshot[] });
      } else if (ev.data.type === "ORACLE_DONE") {
        worker.removeEventListener("message", onMsg);
        resolve({
          contract: ev.data.contract as GoalSignalContract,
          result: ev.data.result as ExplorationResult<Record<string, unknown>>,
          certificate: ev.data.certificate as WitnessCertificate | undefined,
        });
      } else if (ev.data.type === "ERROR") {
        worker.removeEventListener("message", onMsg);
        reject(new Error(String(ev.data.error)));
      }
    };
    worker.addEventListener("message", onMsg);
    worker.postMessage({ type: "RUN_ORACLE", runId, ...params });
  });
}

export async function runEvolutionInWorker(params: {
  seeds: EvoGenome[];
  rounds: number;
  populationSize: number;
  maxArenaNodes: number;
  onRoundComplete?: (summary: GenerationSummary) => void;
}): Promise<RecursiveEvolutionResult> {
  const worker = getWorker();
  const runId = `evo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  if (!worker) return runRecursiveEvolution(params);

  return new Promise((resolve, reject) => {
    const onMsg = (ev: MessageEvent<Record<string, unknown>>) => {
      if (ev.data.runId !== runId) return;
      if (ev.data.type === "EVO_ROUND" && params.onRoundComplete) {
        params.onRoundComplete(ev.data.summary as GenerationSummary);
      } else if (ev.data.type === "EVO_DONE") {
        worker.removeEventListener("message", onMsg);
        resolve(ev.data.result as RecursiveEvolutionResult);
      } else if (ev.data.type === "ERROR") {
        worker.removeEventListener("message", onMsg);
        reject(new Error(String(ev.data.error)));
      }
    };
    worker.addEventListener("message", onMsg);
    worker.postMessage({ type: "RUN_EVOLUTION", runId, ...params });
  });
}

export async function runAutoTicksInWorker(params: {
  state: AutoEvolutionSnapshot | null;
  seeds: EvoGenome[];
  ticks: number;
  godMode: boolean;
  cartridgeId: string;
  edgeBaseUrl?: string;
  edgeAuthToken?: string;
  allowOnline?: boolean;
}): Promise<{ snapshot: AutoEvolutionSnapshot; combo: CartridgeComboCandidate }> {
  const worker = getWorker();
  const runId = `auto-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  if (!worker) {
    const snapshot = await runAutoEvolutionTicks(params.state, params.seeds, {
      ticks: params.ticks,
      godMode: params.godMode,
    });
    const combo = await explorePlausibleCartridgeCombinations(
      params.cartridgeId,
      snapshot.tickCount,
      params.godMode,
      params.edgeBaseUrl,
      params.edgeAuthToken,
      params.allowOnline !== false
    );
    return { snapshot, combo };
  }

  return new Promise((resolve, reject) => {
    const onMsg = (ev: MessageEvent<Record<string, unknown>>) => {
      if (ev.data.runId !== runId) return;
      if (ev.data.type === "AUTO_DONE") {
        worker.removeEventListener("message", onMsg);
        resolve({
          snapshot: ev.data.snapshot as AutoEvolutionSnapshot,
          combo: ev.data.combo as CartridgeComboCandidate,
        });
      } else if (ev.data.type === "ERROR") {
        worker.removeEventListener("message", onMsg);
        reject(new Error(String(ev.data.error)));
      }
    };
    worker.addEventListener("message", onMsg);
    worker.postMessage({ type: "RUN_AUTO_TICKS", runId, ...params });
  });
}
