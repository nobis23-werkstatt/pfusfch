import { describe, expect, it } from "vitest";
import { computeMissedLockTicks } from "../src/lib/autoDaemon";
import { createDefaultWorkspace, exportWorkspaceJson, parseImportedWorkspace } from "../src/lib/vaultStorage";

describe("@oracle/mobile: Workspace Vault & Backup", () => {
  it("creates SHA-256 initialized vaults and sanitizes secrets on export", async () => {
    const ws = await createDefaultWorkspace();
    expect(Object.keys(ws.vaults)).toEqual(["oracle-first-exploration", "scale-it", "genesis-lab"]);
    ws.settings.edgeAuthToken = "secret_edge_789";
    ws.settings.linearApiKey = "secret_lin_123";
    ws.settings.geminiApiKey = "secret_gem_456";

    const raw = exportWorkspaceJson(ws);
    const parsed = parseImportedWorkspace(raw);
    expect(parsed.settings.edgeAuthToken).toBe("");
    expect(parsed.settings.linearApiKey).toBe("");
    expect(parsed.settings.geminiApiKey).toBe("");
    expect(parsed.genomes.length).toBeGreaterThanOrEqual(6);
  });

  it("computes bounded lock-screen catch-up ticks over wall-clock delta", () => {
    const now = 1_000_000;
    expect(computeMissedLockTicks(now - 2000, now).missedTicks).toBe(0);
    const fiveMin = computeMissedLockTicks(now - 300_000, now);
    expect(fiveMin.missedTicks).toBeGreaterThanOrEqual(80);
    expect(fiveMin.elapsedSec).toBe(300);
  });
});
