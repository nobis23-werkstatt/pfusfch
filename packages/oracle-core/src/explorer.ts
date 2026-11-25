import type {
  DecoyRecord,
  ExplorationOptions,
  ExplorationResult,
  FrontierNodeSnapshot,
  GoalMatch,
  OracleAdapter,
  SpanEstimate,
  TrapRecord,
} from "./types.js";

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function addSpan(a?: SpanEstimate, b?: SpanEstimate): SpanEstimate | undefined {
  if (!a && !b) return undefined;
  if (!a) return b ? { ...b } : undefined;
  if (!b) return { ...a };
  return {
    pess: Number((a.pess + b.pess).toFixed(4)),
    real: Number((a.real + b.real).toFixed(4)),
    opt: Number((a.opt + b.opt).toFixed(4)),
    unit: b.unit ?? a.unit,
  };
}

async function runPool<T>(tasks: Array<() => Promise<T>>, concurrency: number): Promise<T[]> {
  const results = new Array<T>(tasks.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(Math.max(1, concurrency), tasks.length || 1) }, async () => {
    while (cursor < tasks.length) {
      const idx = cursor++;
      results[idx] = await tasks[idx]();
    }
  });
  await Promise.all(workers);
  return results;
}

export async function exploreOracle<TState, TAction extends string = string>(
  adapter: OracleAdapter<TState, TAction>,
  options: ExplorationOptions = {}
): Promise<ExplorationResult<TState>> {
  const maxDepth = options.maxDepth ?? 12;
  const maxNodes = options.maxNodes ?? 5000;
  const concurrency = options.concurrency ?? 16;
  const findAll = options.findAll ?? false;
  const keyFn = adapter.key ?? ((s: TState) => JSON.stringify(s));
  const t0 = nowMs();

  let seq = 0;
  const rootId = `n${seq++}`;
  const seen = new Map<string, string[]>([[keyFn(adapter.initial), []]]);
  const goals: GoalMatch<TState>[] = [];
  const traps = new Map<string, TrapRecord>();
  const decoys = new Map<string, DecoyRecord>();
  const tried = new Set<string>();
  const used = new Set<string>();
  const graphNodes: FrontierNodeSnapshot[] = [
    { id: rootId, parentId: null, action: null, depth: 0, kind: "explore", label: "START" },
  ];

  interface FrontierEntry {
    nodeId: string;
    state: TState;
    path: string[];
    cost: number;
    span?: SpanEstimate;
  }

  let frontier: FrontierEntry[] = [{ nodeId: rootId, state: adapter.initial, path: [], cost: 0 }];
  let evaluations = 0;
  let stop = false;
  let aborted = false;
  let budgetExhausted = false;

  for (let depth = 1; depth <= maxDepth && frontier.length > 0 && !stop; depth++) {
    if (options.signal?.aborted) {
      aborted = true;
      break;
    }

    const depthBatch: FrontierNodeSnapshot[] = [];
    const jobs = frontier.flatMap((entry) =>
      adapter.actions(entry.state).map((action) => async (): Promise<FrontierEntry | null> => {
        if (stop || options.signal?.aborted) {
          if (options.signal?.aborted) aborted = true;
          return null;
        }
        evaluations++;
        tried.add(action);
        const outcome = await adapter.step(entry.state, action);
        if (!outcome) return null;

        used.add(action);
        const nextPath = [...entry.path, action];
        const nextCost = entry.cost + (outcome.cost ?? 1);
        const nextSpan = outcome.span ?? addSpan(entry.span, outcome.span);

        if (outcome.trap) {
          const tk = `${action}\u0000${outcome.trap}`;
          const prev = traps.get(tk);
          if (prev) prev.count++;
          else traps.set(tk, { action, reason: outcome.trap, path: nextPath, count: 1 });
          const node: FrontierNodeSnapshot = {
            id: `n${seq++}`,
            parentId: entry.nodeId,
            action,
            depth,
            kind: "trap",
            label: outcome.trap.slice(0, 72),
            score: outcome.score,
          };
          if (graphNodes.length < 1500) {
            graphNodes.push(node);
            depthBatch.push(node);
          }
          return null;
        }

        if (outcome.decoy) {
          const dk = `${action}\u0000${outcome.decoy}`;
          const prev = decoys.get(dk);
          if (prev) prev.count++;
          else decoys.set(dk, { action, reason: outcome.decoy, path: nextPath, count: 1 });
          const node: FrontierNodeSnapshot = {
            id: `n${seq++}`,
            parentId: entry.nodeId,
            action,
            depth,
            kind: "decoy",
            label: outcome.decoy.slice(0, 72),
            score: outcome.score,
          };
          if (graphNodes.length < 1500) {
            graphNodes.push(node);
            depthBatch.push(node);
          }
          // Decoys may still lead into dead branches or loops, so deduplicate normally unless terminal
        }

        if (outcome.goal) {
          goals.push({
            path: nextPath,
            state: outcome.state,
            note: outcome.note,
            totalCost: nextCost,
            span: nextSpan,
          });
          const node: FrontierNodeSnapshot = {
            id: `n${seq++}`,
            parentId: entry.nodeId,
            action,
            depth,
            kind: "goal",
            label: outcome.note?.slice(0, 72) ?? action,
            score: outcome.score ?? 100,
            span: nextSpan,
          };
          if (graphNodes.length < 1500) {
            graphNodes.push(node);
            depthBatch.push(node);
          }
          if (!findAll) stop = true;
          return null;
        }

        const stateKey = keyFn(outcome.state);
        if (seen.has(stateKey)) return null;
        if (seen.size >= maxNodes) {
          budgetExhausted = true;
          stop = true;
          return null;
        }
        seen.set(stateKey, nextPath);

        const nodeId = `n${seq++}`;
        if (!outcome.decoy && graphNodes.length < 1500) {
          const node: FrontierNodeSnapshot = {
            id: nodeId,
            parentId: entry.nodeId,
            action,
            depth,
            kind: "explore",
            label: outcome.note?.slice(0, 64) ?? action,
            score: outcome.score,
            span: nextSpan,
          };
          graphNodes.push(node);
          depthBatch.push(node);
        }

        return { nodeId, state: outcome.state, path: nextPath, cost: nextCost, span: nextSpan };
      })
    );

    const nextEntries = await runPool(jobs, concurrency);
    frontier = nextEntries.filter((x): x is FrontierEntry => x !== null);

    if (options.onProgress && depthBatch.length > 0) {
      options.onProgress({
        depth,
        visitedCount: seen.size,
        evaluations,
        nodes: depthBatch,
        trapsCount: traps.size,
        decoysCount: decoys.size,
      });
    }

    if (seen.size >= maxNodes) {
      budgetExhausted = true;
      break;
    }
  }

  const deadActions = [...tried].filter((a) => !used.has(a));
  return {
    found: goals.length > 0,
    goals,
    traps: [...traps.values()],
    decoys: [...decoys.values()],
    deadActions,
    visitedCount: seen.size,
    evaluations,
    elapsedMs: Number((nowMs() - t0).toFixed(2)),
    aborted,
    budgetExhausted,
    nodes: graphNodes,
  };
}
