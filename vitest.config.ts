import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@oracle/core": path.resolve(root, "packages/oracle-core/src/index.ts"),
      "@oracle/evo-lab": path.resolve(root, "packages/evo-lab/src/index.ts"),
      "@oracle/cartridges": path.resolve(root, "packages/cartridges/src/index.ts"),
    },
  },
  test: {
    include: [
      "packages/*/test/**/*.test.ts",
      "workers/*/test/**/*.test.ts",
      "apps/*/test/**/*.test.ts"
    ],
    environment: "node",
    testTimeout: 30000
  }
});
