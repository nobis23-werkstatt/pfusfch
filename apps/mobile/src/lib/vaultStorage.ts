import { SelfImproveVault, type SkillVaultState } from "@oracle/core";
import { DEFAULT_SEED_GENOMES, type EvoGenome } from "@oracle/evo-lab";

export interface AppSettings {
  edgeBaseUrl: string;
  edgeAuthToken: string;
  edgeWorkspaceId?: string;
  edgeWriteToken?: string;
  linearApiKey: string;
  firebaseProjectId: string;
  geminiApiKey: string;
  hapticsEnabled: boolean;
  onlineEnrichmentEnabled: boolean;
}

export interface PersistedWorkspace {
  vaults: Record<string, SkillVaultState>;
  genomes: EvoGenome[];
  settings: AppSettings;
}

const STORAGE_KEY = "oracle2035_workspace_v1";

export const DEFAULT_CLOUDFLARE_EDGE_URL = "https://oracle-2035-edge.paul-live.workers.dev";

export function resolveDefaultEdgeBaseUrl(): string {
  if (typeof window !== "undefined" && window.location) {
    const { protocol, hostname, origin } = window.location;
    if (
      (protocol === "https:" || protocol === "http:") &&
      hostname !== "localhost" &&
      hostname !== "127.0.0.1"
    ) {
      return origin;
    }
  }
  return DEFAULT_CLOUDFLARE_EDGE_URL;
}

function generateWorkspaceShardId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return `ws_${hex}`;
  }
  return "ws_default01";
}

function createDefaultSettings(): AppSettings {
  return {
    edgeBaseUrl: resolveDefaultEdgeBaseUrl(),
    edgeAuthToken: "",
    edgeWorkspaceId: generateWorkspaceShardId(),
    linearApiKey: "",
    firebaseProjectId: "",
    geminiApiKey: "",
    hapticsEnabled: true,
    onlineEnrichmentEnabled: true,
  };
}

const SEED_VAULT_TEXTS: Record<string, string> = {
  "oracle-first-exploration": `---
name: oracle-first-exploration
description: Headless BFS Orakel + Kalibrierung + 1-Schuss-Gegenprobe
---
<!-- INVARIANT START -->
1. Orakel vor Klick-Versuchen bauen.
2. Vor Suche gegen 2-3 bekannte Faelle kalibrieren.
3. Gegenprobe einmal im Echtsystem pruefen.
<!-- INVARIANT END -->
Regeln: Fallen mit trap markieren, Koeder entlarven.`,
  "scale-it": `---
name: scale-it
description: Messbare Skalierung in Wellen (Fundament -> Engpass -> Masse -> Effizienz)
---
<!-- INVARIANT START -->
1. Ohne Zahl kein Faktor.
2. n > 5 in Stufen <= x3.
3. Engpass vor Masse loesen.
<!-- INVARIANT END -->
Regeln: Nach jeder Welle Tests und Durchsatz neu messen.`,
  "genesis-lab": `---
name: genesis-lab
description: Evolutionaeres Mutationslabor fuer 6 Spezies
---
<!-- INVARIANT START -->
1. Invarianten-Hash niemals schwaechen.
2. Holdout-Testbank getrennt halten.
3. Bei Regression automatisch revertieren.
<!-- INVARIANT END -->
Regeln: Endosymbiose kristallisiert wiederholte Pruefungen in 0-Token Hooks.`,
};

export async function createDefaultWorkspace(): Promise<PersistedWorkspace> {
  const vaults: Record<string, SkillVaultState> = {};
  for (const [id, text] of Object.entries(SEED_VAULT_TEXTS)) {
    const v = await SelfImproveVault.init(id, text);
    vaults[id] = v.exportState();
  }
  return {
    vaults,
    genomes: DEFAULT_SEED_GENOMES,
    settings: createDefaultSettings(),
  };
}

export async function loadWorkspace(): Promise<PersistedWorkspace> {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedWorkspace;
        if (parsed.vaults && parsed.genomes) {
          const defaults = createDefaultSettings();
          return {
            ...parsed,
            settings: {
              ...defaults,
              ...parsed.settings,
              edgeBaseUrl: parsed.settings?.edgeBaseUrl || defaults.edgeBaseUrl,
              edgeWorkspaceId: parsed.settings?.edgeWorkspaceId || defaults.edgeWorkspaceId,
            },
          };
        }
      }
    }
  } catch {
    // Fall back to fresh workspace
  }
  const fresh = await createDefaultWorkspace();
  saveWorkspace(fresh);
  return fresh;
}

export function saveWorkspace(ws: PersistedWorkspace): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ws));
    }
  } catch {
    // Storage quota exceeded or non-browser test env
  }
}

export function exportWorkspaceJson(ws: PersistedWorkspace): string {
  const sanitized: PersistedWorkspace = {
    ...ws,
    settings: {
      ...ws.settings,
      edgeAuthToken: "",
      edgeWriteToken: "",
      linearApiKey: "",
      geminiApiKey: "",
    },
  };
  return JSON.stringify(sanitized, null, 2);
}

export function parseImportedWorkspace(raw: string): PersistedWorkspace {
  const data = JSON.parse(raw) as PersistedWorkspace;
  if (!data || typeof data !== "object" || !data.vaults || !Array.isArray(data.genomes)) {
    throw new Error("Ungültiges ORACLE // 2035 Backup-JSON");
  }
  return data;
}
