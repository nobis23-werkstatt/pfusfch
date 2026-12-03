import { collapseNondeterministicOracle, exploreOracle, type WitnessCertificate } from "@oracle/core";
import { getCartridgeById } from "./index.js";

export interface CartridgeComboCandidate {
  cartridgeId: string;
  label: string;
  payload: Record<string, unknown>;
  score: number;
  efficiencyGainPct: number;
  path: string[];
  verified: boolean;
  certificate?: WitnessCertificate;
}

const COMBO_POOL: Record<string, Array<{ label: string; payload: Record<string, unknown> }>> = {
  biochem: [
    { label: "Caffeine + A2A Optimal Profile", payload: { query: "caffeine" } },
    { label: "Ibuprofen COX-Safe Pfad", payload: { query: "ibuprofen" } },
    { label: "TP53 AlphaFold Pocket (P04637)", payload: { query: "P04637" } },
  ],
  "wealth-pce": [
    {
      label: "Avalanche + 15% Preishebel (2.8k Tilgung)",
      payload: { monthlyIncomeEur: 2650, fixedCostsEur: 1430, debtBalanceEur: 2800, targetFreeCashflowEur: 1050, maxLossEur: 300, strategy: "avalanche" },
    },
    {
      label: "Fixkosten-Cut + Micro-Produkt (+1.9k/Mo)",
      payload: { monthlyIncomeEur: 3300, fixedCostsEur: 1480, debtBalanceEur: 0, targetFreeCashflowEur: 1800, maxLossEur: 400, strategy: "avalanche" },
    },
  ],
  "chronos-truth": [
    { label: "Augustus Epigraphik Corpus-Match", payload: { mode: "epigraphy", text: "[...] DIVI F [...] COS XI" } },
    { label: "Bell-Ungleichung Primär-Replikation", payload: { mode: "truth", text: "loophole-free Bell inequality test" } },
  ],
  "scale-architect": [
    { label: "ult-ie ×12 Worker + Cache-Pin", payload: { repo: "ult-ie" } },
    { label: "AetherOS Governance ×3", payload: { repo: "AetherOS" } },
  ],
  "genesis-lab": [
    { label: "Prompt → 0-Token Hook Kristallisation", payload: { seedId: "seed-prompt-wealth" } },
    { label: "AetherOS Agent → Workflow Mitose", payload: { seedId: "seed-agent-aether" } },
  ],
};

export async function explorePlausibleCartridgeCombinations(
  cartridgeId: string,
  stepIndex: number,
  godMode: boolean,
  edgeBaseUrl?: string,
  edgeAuthToken?: string,
  allowOnline: boolean = true
): Promise<CartridgeComboCandidate> {
  const cartridge = getCartridgeById(cartridgeId);
  const candidates = COMBO_POOL[cartridge.id] ?? COMBO_POOL["genesis-lab"];
  const picked = candidates[stepIndex % candidates.length];
  const contract = cartridge.buildGoalContract(picked.payload);
  const adapter = await cartridge.createAdapter(picked.payload, { edgeBaseUrl, edgeAuthToken, allowOnline });

  if (godMode) {
    const collapsed = await collapseNondeterministicOracle(adapter as never, {
      maxDepth: contract.maxDepth,
      maxNodes: contract.maxNodes,
    });
    const best = collapsed.result.goals[0];
    return {
      cartridgeId: cartridge.id,
      label: picked.label,
      payload: picked.payload,
      score: best ? 95 + Math.min(4, best.path.length) : 45,
      efficiencyGainPct: Math.min(98, Math.round(collapsed.certificate.collapseFactor / 5)),
      path: best?.path ?? [],
      verified: collapsed.result.found && collapsed.certificate.verifiedInRealAdapter,
      certificate: collapsed.certificate,
    };
  }

  const res = await exploreOracle(adapter as never, {
    maxDepth: contract.maxDepth,
    maxNodes: contract.maxNodes,
    findAll: false,
  });
  const best = res.goals[0];
  return {
    cartridgeId: cartridge.id,
    label: picked.label,
    payload: picked.payload,
    score: best ? 82 + Math.min(12, Math.max(0, 10 - best.path.length) * 2) : 40,
    efficiencyGainPct: best ? Math.max(15, Math.round((1 - best.path.length / Math.max(1, res.evaluations)) * 100)) : 0,
    path: best?.path ?? [],
    verified: res.found,
  };
}
