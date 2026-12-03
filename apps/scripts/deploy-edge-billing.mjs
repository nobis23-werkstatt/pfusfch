#!/usr/bin/env node
// Thin canonical forwarder -> keeps apps/scripts/deploy-edge-billing.mjs in 100% sync with root scripts/deploy-edge-billing.mjs.
import path from "node:path";
import { fileURLToPath } from "node:url";
export { TARGETS, readConfig, checkTarget, run } from "../../scripts/deploy-edge-billing.mjs";
import { run } from "../../scripts/deploy-edge-billing.mjs";

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(run(process.argv.slice(2)));
}
