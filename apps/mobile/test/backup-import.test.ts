import { describe, expect, it } from "vitest";
import {
  createDefaultWorkspace,
  DEFAULT_CLOUDFLARE_EDGE_URL,
  exportWorkspaceJson,
  parseImportedWorkspace,
  sanitizeEdgeBaseUrl,
} from "../src/lib/vaultStorage";

async function backupWith(settings: unknown): Promise<string> {
  const ws = await createDefaultWorkspace();
  return JSON.stringify({ vaults: ws.vaults, genomes: ws.genomes, settings });
}

describe("@oracle/mobile: hardened backup import", () => {
  it("round-trips an exported backup and keeps non-secret settings", async () => {
    const ws = await createDefaultWorkspace();
    ws.settings.edgeBaseUrl = "https://oracle-2035-edge.example.workers.dev/";
    ws.settings.edgeWorkspaceId = "ws_abc123";
    ws.settings.hapticsEnabled = false;
    const parsed = parseImportedWorkspace(exportWorkspaceJson(ws));
    expect(parsed.settings.edgeBaseUrl).toBe("https://oracle-2035-edge.example.workers.dev");
    expect(parsed.settings.edgeWorkspaceId).toBe("ws_abc123");
    expect(parsed.settings.hapticsEnabled).toBe(false);
    expect(Object.keys(parsed.vaults)).toEqual(Object.keys(ws.vaults));
    expect(parsed.genomes).toHaveLength(ws.genomes.length);
  });

  it("fills in default settings when a backup has none (no crash in the settings view)", async () => {
    const ws = await createDefaultWorkspace();
    const parsed = parseImportedWorkspace(JSON.stringify({ vaults: ws.vaults, genomes: ws.genomes }));
    expect(parsed.settings.edgeBaseUrl).toBe(DEFAULT_CLOUDFLARE_EDGE_URL);
    expect(parsed.settings.edgeWorkspaceId).toMatch(/^ws_[0-9a-f]{12}$/);
    expect(parsed.settings.hapticsEnabled).toBe(true);
  });

  it("never imports secrets from a crafted backup", async () => {
    const parsed = parseImportedWorkspace(
      await backupWith({
        edgeAuthToken: "attacker-token",
        edgeWriteToken: "attacker-write",
        linearApiKey: "lin_x",
        geminiApiKey: "gem_x",
      })
    );
    expect(parsed.settings.edgeAuthToken).toBe("");
    expect(parsed.settings.edgeWriteToken).toBe("");
    expect(parsed.settings.linearApiKey).toBe("");
    expect(parsed.settings.geminiApiKey).toBe("");
  });

  it("rejects non-http(s) or credential-bearing edge URLs and drops unknown keys", async () => {
    const parsed = parseImportedWorkspace(
      await backupWith({ edgeBaseUrl: "javascript:alert(1)", injected: "x", hapticsEnabled: "yes" })
    );
    expect(parsed.settings.edgeBaseUrl).toBe(DEFAULT_CLOUDFLARE_EDGE_URL);
    expect(parsed.settings.hapticsEnabled).toBe(true);
    expect("injected" in parsed.settings).toBe(false);

    expect(sanitizeEdgeBaseUrl("http://evil.example.com", "fb")).toBe("fb");
    expect(sanitizeEdgeBaseUrl("https://user:pw@edge.example.com", "fb")).toBe("fb");
    expect(sanitizeEdgeBaseUrl("file:///etc/passwd", "fb")).toBe("fb");
    expect(sanitizeEdgeBaseUrl("http://localhost:8787/", "fb")).toBe("http://localhost:8787");
    expect(sanitizeEdgeBaseUrl("https://edge.example.com/base/", "fb")).toBe("https://edge.example.com/base");
  });

  it("rejects structurally invalid backups", () => {
    expect(() => parseImportedWorkspace("null")).toThrow();
    expect(() => parseImportedWorkspace('{"vaults":[],"genomes":[]}')).toThrow();
    expect(() => parseImportedWorkspace('{"vaults":{},"genomes":{}}')).toThrow();
    expect(() => parseImportedWorkspace('{"vaults":{},"genomes":[],"settings":"x"}')).toThrow();
    expect(() => parseImportedWorkspace("{not json")).toThrow();
  });
});
