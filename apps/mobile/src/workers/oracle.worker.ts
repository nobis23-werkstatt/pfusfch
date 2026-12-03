import { collapseNondeterministicOracle, exploreOracle } from "@oracle/core";
import { explorePlausibleCartridgeCombinations, getCartridgeById } from "@oracle/cartridges";
import {
  runAutoEvolutionTicks,
  runRecursiveEvolution,
  type AutoEvolutionSnapshot,
  type EvoGenome,
} from "@oracle/evo-lab";

export type WorkerRequest =
  | {
      type: "RUN_ORACLE";
      runId: string;
      cartridgeId: string;
      payload: Record<string, unknown>;
      edgeBaseUrl?: string;
      edgeAuthToken?: string;
      allowOnline?: boolean;
      maxDepth?: number;
      maxNodes?: number;
      godMode?: boolean;
    }
  | {
      type: "RUN_EVOLUTION";
      runId: string;
      seeds: EvoGenome[];
      rounds: number;
      populationSize: number;
      maxArenaNodes: number;
    }
  | {
      type: "RUN_AUTO_TICKS";
      runId: string;
      state: AutoEvolutionSnapshot | null;
      seeds: EvoGenome[];
      ticks: number;
      godMode: boolean;
      cartridgeId: string;
      edgeBaseUrl?: string;
      edgeAuthToken?: string;
      allowOnline?: boolean;
    }
  | { type: "ABORT"; runId: string };

const aborters = new Map<string, AbortController>();

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  if (msg.type === "ABORT") {
    aborters.get(msg.runId)?.abort();
    aborters.delete(msg.runId);
    return;
  }

  if (msg.type === "RUN_ORACLE") {
    const ctrl = new AbortController();
    aborters.set(msg.runId, ctrl);
    try {
      const cartridge = getCartridgeById(msg.cartridgeId);
      const contract = cartridge.buildGoalContract(msg.payload);
      const adapter = await cartridge.createAdapter(msg.payload, {
        edgeBaseUrl: msg.edgeBaseUrl,
        edgeAuthToken: msg.edgeAuthToken,
        allowOnline: msg.allowOnline !== false,
      });

      if (msg.godMode) {
        const collapsed = await collapseNondeterministicOracle(adapter as never, {
          maxDepth: msg.maxDepth ?? contract.maxDepth,
          maxNodes: msg.maxNodes ?? contract.maxNodes,
          signal: ctrl.signal,
        });
        self.postMessage({
          type: "ORACLE_DONE",
          runId: msg.runId,
          contract,
          result: collapsed.result,
          certificate: collapsed.certificate,
        });
        return;
      }

      const result = await exploreOracle(adapter as never, {
        maxDepth: msg.maxDepth ?? contract.maxDepth,
        maxNodes: msg.maxNodes ?? contract.maxNodes,
        findAll: true,
        concurrency: 24,
        signal: ctrl.signal,
        onProgress: (batch) => {
          self.postMessage({ type: "ORACLE_PROGRESS", runId: msg.runId, batch });
        },
      });
      self.postMessage({ type: "ORACLE_DONE", runId: msg.runId, contract, result });
    } catch (err) {
      self.postMessage({
        type: "ERROR",
        runId: msg.runId,
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      aborters.delete(msg.runId);
    }
  }

  if (msg.type === "RUN_EVOLUTION") {
    try {
      const result = await runRecursiveEvolution({
        seeds: msg.seeds,
        rounds: msg.rounds,
        populationSize: msg.populationSize,
        maxArenaNodes: msg.maxArenaNodes,
        onRoundComplete: (summary) => {
          self.postMessage({ type: "EVO_ROUND", runId: msg.runId, summary });
        },
      });
      self.postMessage({ type: "EVO_DONE", runId: msg.runId, result });
    } catch (err) {
      self.postMessage({
        type: "ERROR",
        runId: msg.runId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  if (msg.type === "RUN_AUTO_TICKS") {
    try {
      const snapshot = await runAutoEvolutionTicks(msg.state, msg.seeds, {
        ticks: msg.ticks,
        godMode: msg.godMode,
      });
      const combo = await explorePlausibleCartridgeCombinations(
        msg.cartridgeId,
        snapshot.tickCount,
        msg.godMode,
        msg.edgeBaseUrl,
        msg.edgeAuthToken,
        msg.allowOnline !== false
      );
      self.postMessage({ type: "AUTO_DONE", runId: msg.runId, snapshot, combo });
    } catch (err) {
      self.postMessage({
        type: "ERROR",
        runId: msg.runId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
};
