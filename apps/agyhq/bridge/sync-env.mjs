import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const runtimePath = path.resolve(__dirname, "..", ".agyhq-runtime.json");

const payload = {
  lsAddress: process.env.ANTIGRAVITY_LS_ADDRESS || "",
  csrfToken: process.env.ANTIGRAVITY_CSRF_TOKEN || "",
  projectId: process.env.ANTIGRAVITY_PROJECT_ID || "",
  currentConversationId: process.env.ANTIGRAVITY_CONVERSATION_ID || "",
  appDataDir: process.env.ANTIGRAVITY_APP_DATA_DIR || "",
  syncedAt: new Date().toISOString(),
};

if (!payload.lsAddress || !payload.csrfToken) {
  console.error(
    "[agyHQ] Hinweis: ANTIGRAVITY_LS_ADDRESS oder ANTIGRAVITY_CSRF_TOKEN ist in dieser Shell leer. Starte `npm run sync:ls` direkt aus einem Antigravity-Agent-Terminal."
  );
  process.exitCode = 1;
} else {
  fs.writeFileSync(runtimePath, JSON.stringify(payload, null, 2), { mode: 0o600 });
  console.log(`[agyHQ] Live-Session gekoppelt (${payload.lsAddress}) -> .agyhq-runtime.json`);
}
