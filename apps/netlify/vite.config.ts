import { resolve } from "node:path";
import { existsSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const rootDir = __dirname;

function buildRollupInputs(): Record<string, string> {
  const inputs: Record<string, string> = {
    main: resolve(rootDir, "index.html"),
  };
  const aboPath = resolve(rootDir, "abo-tilger/index.html");
  if (existsSync(aboPath)) {
    inputs["abo-tilger"] = aboPath;
  }
  const offensivPath = resolve(rootDir, "offensiv-tilger/index.html");
  if (existsSync(offensivPath)) {
    inputs["offensiv-tilger"] = offensivPath;
  }
  return inputs;
}

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [
    react(),
    {
      name: "clean-mpa-routes",
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url === "/abo-tilger") req.url = "/abo-tilger/index.html";
          else if (req.url === "/offensiv-tilger") req.url = "/offensiv-tilger/index.html";
          next();
        });
      },
    },
  ],
  publicDir: false,
  build: isSsrBuild
    ? {
        outDir: "dist-ssr",
        emptyOutDir: true,
      }
    : {
        outDir: "dist",
        emptyOutDir: true,
        rollupOptions: {
          input: buildRollupInputs(),
        },
      },
}));
