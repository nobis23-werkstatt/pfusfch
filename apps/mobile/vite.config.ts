import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@oracle/core": path.resolve(__dirname, "../../packages/oracle-core/src/index.ts"),
      "@oracle/evo-lab": path.resolve(__dirname, "../../packages/evo-lab/src/index.ts"),
      "@oracle/cartridges": path.resolve(__dirname, "../../packages/cartridges/src/index.ts"),
    },
  },
  worker: {
    format: "es",
  },
  build: {
    outDir: "dist",
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("MoleculeViewer3D")) return "viewer-3d";
          if (id.includes("node_modules/react")) return "react-vendor";
          if (id.includes("node_modules/lucide-react")) return "icons";
          return undefined;
        },
      },
    },
  },
});
