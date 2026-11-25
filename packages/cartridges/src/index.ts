import { biochemCartridge } from "./biochem/index.js";
import { chronosTruthCartridge } from "./chronos-truth/index.js";
import { genesisLabCartridge } from "./genesis-lab/index.js";
import { scaleArchitectCartridge } from "./scale-architect/index.js";
import { wealthPceCartridge } from "./wealth-pce/index.js";

export * from "./biochem/fixtures.js";
export * from "./biochem/index.js";
export * from "./wealth-pce/waterfall.js";
export * from "./wealth-pce/index.js";
export * from "./chronos-truth/index.js";
export * from "./scale-architect/index.js";
export * from "./genesis-lab/index.js";
export * from "./auto-combinations.js";

export const ALL_CARTRIDGES = [
  biochemCartridge,
  wealthPceCartridge,
  chronosTruthCartridge,
  scaleArchitectCartridge,
  genesisLabCartridge,
] as const;

export function getCartridgeById(id: string) {
  return ALL_CARTRIDGES.find((c) => c.id === id) ?? biochemCartridge;
}
