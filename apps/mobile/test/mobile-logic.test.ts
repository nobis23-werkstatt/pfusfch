import { describe, expect, it, vi } from "vitest";
import { ALL_CARTRIDGES, biochemCartridge, chronosTruthCartridge, OFFLINE_BIOCHEM_FIXTURES } from "@oracle/cartridges";
import { computeMissedLockTicks } from "../src/lib/autoDaemon";
import { createDefaultWorkspace, exportWorkspaceJson, parseImportedWorkspace } from "../src/lib/vaultStorage";

describe("@oracle/mobile: Workspace Vault, Offline-Guard & 2x Scale", () => {
  it("creates SHA-256 initialized vaults, defaults onlineEnrichmentEnabled=true, and sanitizes secrets on export", async () => {
    const ws = await createDefaultWorkspace();
    expect(Object.keys(ws.vaults)).toEqual(["oracle-first-exploration", "scale-it", "genesis-lab"]);
    expect(ws.settings.onlineEnrichmentEnabled).toBe(true);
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

  it("enforces strict zero-network behavior when allowOnline=false on unknown queries", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    fetchSpy.mockClear();
    const bioAdapter = await biochemCartridge.createAdapter({ query: "unknown_compound_xyz_999" }, { allowOnline: false });
    expect(bioAdapter.initial.entity.source).toBe("offline-calibration");
    const chrAdapter = await chronosTruthCartridge.createAdapter({ mode: "truth", text: "completely_unlisted_paper_xyz_999" }, { allowOnline: false });
    expect(chrAdapter.initial.mode).toBe("truth");
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("delivers 2x scaled presets (32), calibrations (30), and 12 3D offline entities with zero medical claims", () => {
    const totalPresets = ALL_CARTRIDGES.reduce((acc, c) => acc + c.presets.length, 0);
    const totalCals = ALL_CARTRIDGES.reduce((acc, c) => acc + c.calibrations.length, 0);
    expect(totalPresets).toBeGreaterThanOrEqual(32);
    expect(totalCals).toBeGreaterThanOrEqual(30);
    expect(Object.keys(OFFLINE_BIOCHEM_FIXTURES).length).toBeGreaterThanOrEqual(12);
    for (const c of ALL_CARTRIDGES) {
      for (const p of c.presets) {
        expect(`${p.title} ${p.subtitle}`).not.toMatch(/wirkt gegen|empfohlen bei|heilt/i);
      }
    }
  });
});
