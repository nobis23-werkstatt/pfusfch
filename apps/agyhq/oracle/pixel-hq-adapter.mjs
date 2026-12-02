// Adapter für `.agents/skills/oracle-first-exploration/scripts/explore.mjs`:
//   node ../.agents/skills/oracle-first-exploration/scripts/explore.mjs agyhq/oracle/pixel-hq-adapter.mjs --depth 10 --nodes 5000
import {
  ALL_ORACLE_ACTIONS,
  INITIAL_ORACLE_STATE,
  oracleStateKey,
  oracleStep,
} from "./pixel-hq-oracle.mjs";

export const initial = INITIAL_ORACLE_STATE;

export function actions() {
  return ALL_ORACLE_ACTIONS;
}

export async function step(state, action) {
  return oracleStep(state, action);
}

export function key(state) {
  return oracleStateKey(state);
}
