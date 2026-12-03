import React, { Suspense, useMemo, useState } from "react";
import { Share } from "@capacitor/share";
import { createCounterProbe, validateGoalContract, type ExplorationResult, type GoalSignalContract, type WitnessCertificate } from "@oracle/core";
import { ALL_CARTRIDGES, getCartridgeById, OFFLINE_BIOCHEM_FIXTURES, type BioChemEntity } from "@oracle/cartridges";
import { AlertTriangle, CheckCircle2, Cpu, Globe, Play, Share2, ShieldAlert, Sparkles, WifiOff } from "lucide-react";
import SwarmCanvas from "../components/SwarmCanvas";
import { pulseGoal, pulseTap, pulseTrap } from "../lib/haptics";
import { runOracleInWorker } from "../workers/workerClient";

const MoleculeViewer3D = React.lazy(() => import("../components/MoleculeViewer3D"));

interface OracleLabViewProps {
  cartridgeId: string;
  onSelectCartridge: (id: string) => void;
  edgeBaseUrl?: string;
  edgeAuthToken?: string;
  onlineEnrichmentEnabled: boolean;
  onToggleOnlineEnrichment: () => void;
  hapticsEnabled: boolean;
  godMode: boolean;
  autoEnabled: boolean;
  initialSharedText?: string;
  onToggleAuto: () => void;
  onUnlockGodMode: () => void;
  onNodesMeasured: (count: number) => void;
  onSendToVault: (summary: string, outcome: "ok" | "partial" | "fail") => void;
}

export default function OracleLabView({
  cartridgeId,
  onSelectCartridge,
  edgeBaseUrl,
  edgeAuthToken,
  onlineEnrichmentEnabled,
  onToggleOnlineEnrichment,
  hapticsEnabled,
  godMode,
  autoEnabled,
  initialSharedText,
  onToggleAuto,
  onUnlockGodMode,
  onNodesMeasured,
  onSendToVault,
}: OracleLabViewProps) {
  const cartridge = useMemo(() => getCartridgeById(cartridgeId), [cartridgeId]);
  const [presetIdx, setPresetIdx] = useState(0);
  const [customInput, setCustomInput] = useState(initialSharedText ?? "");
  const [wealthOverrides, setWealthOverrides] = useState<{ income?: number; fixed?: number; debt?: number }>({});
  const [shareNote, setShareNote] = useState<string>("");
  const [running, setRunning] = useState(false);
  const [nodes, setNodes] = useState<ExplorationResult<Record<string, unknown>>["nodes"]>([]);
  const [result, setResult] = useState<ExplorationResult<Record<string, unknown>> | null>(null);
  const [contract, setContract] = useState<GoalSignalContract | null>(null);
  const [certificate, setCertificate] = useState<WitnessCertificate | null>(null);

  const activePayload = useMemo(() => {
    const base = { ...(cartridge.presets[presetIdx]?.payload ?? cartridge.presets[0].payload) };
    if (cartridge.id === "wealth-pce") {
      if (wealthOverrides.income !== undefined) base.monthlyIncomeEur = wealthOverrides.income;
      if (wealthOverrides.fixed !== undefined) base.fixedCostsEur = wealthOverrides.fixed;
      if (wealthOverrides.debt !== undefined) base.debtBalanceEur = wealthOverrides.debt;
    }
    if (customInput.trim() && !/^(omega\s*)?p\s*=\s*np$/i.test(customInput.trim())) {
      if (cartridge.id === "biochem") base.query = customInput.trim();
      else if (cartridge.id === "chronos-truth") base.text = customInput.trim();
      else if (cartridge.id === "scale-architect") base.repo = customInput.trim();
      else if (cartridge.id === "wealth-pce") {
        const num = Number(customInput.trim());
        if (!Number.isNaN(num) && num > 0) base.targetFreeCashflowEur = num;
      }
    }
    return base;
  }, [cartridge, presetIdx, customInput, wealthOverrides]);

  const previewContract = useMemo(() => cartridge.buildGoalContract(activePayload), [cartridge, activePayload]);
  const goalCheck = useMemo(() => validateGoalContract(previewContract), [previewContract]);

  const bioEntity: BioChemEntity | null = useMemo(() => {
    if (cartridge.id !== "biochem") return null;
    const goalEntity = (result?.goals[0]?.state as { entity?: BioChemEntity } | undefined)?.entity;
    if (goalEntity) return goalEntity;
    const key = String(activePayload.query ?? "ibuprofen").trim().toLowerCase();
    return OFFLINE_BIOCHEM_FIXTURES[key] ?? OFFLINE_BIOCHEM_FIXTURES.ibuprofen;
  }, [cartridge.id, result, activePayload]);

  const handleInputChange = (val: string) => {
    setCustomInput(val);
    if (/^(omega\s*)?p\s*=\s*np$/i.test(val.trim())) {
      onUnlockGodMode();
      setCustomInput("");
    }
  };

  const handleRun = async () => {
    if (hapticsEnabled) void pulseTap();
    setRunning(true);
    setNodes([]);
    setCertificate(null);
    setShareNote("");
    try {
      const out = await runOracleInWorker({
        cartridgeId: cartridge.id,
        payload: activePayload,
        edgeBaseUrl: onlineEnrichmentEnabled ? edgeBaseUrl || undefined : undefined,
        edgeAuthToken: onlineEnrichmentEnabled ? edgeAuthToken || undefined : undefined,
        allowOnline: onlineEnrichmentEnabled,
        godMode,
        onProgress: (batch) => {
          setNodes((prev) => [...prev, ...batch.nodes].slice(0, 450));
        },
      });
      setContract(out.contract);
      setResult(out.result);
      setCertificate(out.certificate ?? null);
      setNodes(out.result.nodes);
      onNodesMeasured(out.result.visitedCount);
      if (hapticsEnabled) {
        if (out.result.found) void pulseGoal();
        else if (out.result.traps.length > 0) void pulseTrap();
      }
    } finally {
      setRunning(false);
    }
  };

  const probe = useMemo(
    () => (contract && result ? createCounterProbe(contract, result) : null),
    [contract, result]
  );

  const handleShareDossier = async () => {
    if (!contract || !result) return;
    const md = [
      `# ORACLE 2035 · Entscheidungs-Dossier (${cartridge.shortName})`,
      `- **Ziel:** ${contract.goalSummary}`,
      `- **Hartes Signal:** ${contract.hardSignalDescription}`,
      `- **Status:** ${result.found ? "VERIFIZIERT" : "FALLE/KÖDER BLOCKIERT"} (${result.visitedCount} Zustände in ${result.elapsedMs} ms)`,
      result.goals[0] ? `- **Kürzester Pfad:** ${result.goals[0].path.join(" → ")}` : "",
      result.goals[0]?.note ? `- **Befund:** ${result.goals[0].note}` : "",
      result.traps.length ? `- **Abgewehrte Fallen (${result.traps.length}):** ${result.traps.map((t) => `${t.action} (${t.reason})`).join("; ")}` : "",
      result.decoys.length ? `- **Entlarvte Köder (${result.decoys.length}):** ${result.decoys.map((d) => `${d.action} (${d.reason})`).join("; ")}` : "",
      `- **Gegenprobe:** ${contract.counterProbeAction}`,
    ]
      .filter(Boolean)
      .join("\n");
    try {
      await Share.share({ title: `ORACLE 2035 · ${cartridge.shortName}`, text: md });
      setShareNote("Dossier geteilt.");
    } catch {
      try {
        await navigator.clipboard.writeText(md);
        setShareNote("Dossier als Markdown kopiert.");
      } catch {
        setShareNote("Dossier bereit.");
      }
    }
  };

  return (
    <div className="space-y-3 pb-4">
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {ALL_CARTRIDGES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              onSelectCartridge(c.id);
              setPresetIdx(0);
              setResult(null);
              setNodes([]);
              setCertificate(null);
            }}
            className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
              c.id === cartridgeId
                ? "bg-teal/20 border-teal text-teal shadow-neon"
                : "bg-slate-900/80 border-slate-800 text-slate-300"
            }`}
          >
            {c.shortName}
          </button>
        ))}
      </div>

      <div className="glass-panel rounded-2xl p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-1.5">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-white truncate">{cartridge.name}</h2>
            <p className="text-[11px] text-slate-400 truncate">{cartridge.tagline}</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleAuto}
              className={`px-2.5 py-2 rounded-xl font-mono text-[11px] font-semibold border flex items-center gap-1 ${
                autoEnabled ? "bg-teal/20 border-teal text-teal" : "bg-slate-900 border-slate-700 text-slate-300"
              }`}
            >
              <Cpu className="w-3.5 h-3.5" /> Auto-Kombi
            </button>
            <button
              type="button"
              disabled={running || !goalCheck.valid}
              onClick={handleRun}
              className={`px-3 py-2 rounded-xl font-semibold text-xs flex items-center gap-1 disabled:opacity-50 ${
                godMode ? "bg-amber-400 text-slate-950" : "bg-teal text-slate-950 shadow-neon"
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              {running ? "Läuft..." : godMode ? "Ω Solve" : "Start"}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {cartridge.presets.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setPresetIdx(idx);
                setCustomInput("");
                setWealthOverrides({});
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] border text-left ${
                presetIdx === idx && !customInput
                  ? "bg-slate-800 border-teal/50 text-teal"
                  : "bg-slate-900/70 border-slate-800 text-slate-300"
              }`}
            >
              {p.title}
            </button>
          ))}
        </div>

        <input
          value={customInput}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder={
            cartridge.id === "biochem"
              ? "Substanzname / UniProt ID (z. B. caffeine, aspirin, P00533)..."
              : cartridge.id === "chronos-truth"
              ? "Inschrift mit [...] oder Literatur-Suchbegriff..."
              : cartridge.id === "wealth-pce"
              ? "Ziel-Cashflow EUR/Monat überschreiben..."
              : "Eigenen Parameter eingeben..."
          }
          className="w-full px-3 py-2 rounded-xl bg-slate-950/90 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-teal/60"
        />

        {(cartridge.id === "biochem" || cartridge.id === "chronos-truth") && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/80 border border-slate-800 px-2.5 py-1.5 text-[10px] text-slate-400">
            <span className="leading-snug">
              {onlineEnrichmentEnabled
                ? "Online-Abfrage: nur der Suchbegriff geht an PubChem/OpenAlex. Lern- & Analysewerkzeug (keine medizinische Empfehlung)."
                : "Offline-Modus aktiv: keine Netz-Abfrage, nur lokale Referenzdaten. Lern- & Analysewerkzeug."}
            </span>
            <button
              type="button"
              onClick={onToggleOnlineEnrichment}
              className={`shrink-0 px-2 py-1 rounded-lg font-mono border flex items-center gap-1 ${
                onlineEnrichmentEnabled
                  ? "bg-teal/15 border-teal/40 text-teal"
                  : "bg-slate-900 border-slate-700 text-slate-300"
              }`}
            >
              {onlineEnrichmentEnabled ? <Globe className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {onlineEnrichmentEnabled ? "Online" : "Offline"}
            </button>
          </div>
        )}

        {cartridge.id === "wealth-pce" && (
          <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-950/70 border border-slate-800 p-2 text-[10px] font-mono">
            <label className="space-y-0.5 text-slate-300">
              <div className="flex justify-between"><span>Eink.</span><span className="text-teal">{Number(activePayload.monthlyIncomeEur)}€</span></div>
              <input
                type="range"
                min={1000}
                max={6000}
                step={100}
                value={Number(activePayload.monthlyIncomeEur ?? 2400)}
                onChange={(e) => setWealthOverrides((prev) => ({ ...prev, income: Number(e.target.value) }))}
                className="w-full accent-teal"
              />
            </label>
            <label className="space-y-0.5 text-slate-300">
              <div className="flex justify-between"><span>Fix</span><span className="text-amber-300">{Number(activePayload.fixedCostsEur)}€</span></div>
              <input
                type="range"
                min={500}
                max={4000}
                step={50}
                value={Number(activePayload.fixedCostsEur ?? 1550)}
                onChange={(e) => setWealthOverrides((prev) => ({ ...prev, fixed: Number(e.target.value) }))}
                className="w-full accent-teal"
              />
            </label>
            <label className="space-y-0.5 text-slate-300">
              <div className="flex justify-between"><span>Schuld</span><span className="text-rose-300">{Number(activePayload.debtBalanceEur)}€</span></div>
              <input
                type="range"
                min={0}
                max={12000}
                step={200}
                value={Number(activePayload.debtBalanceEur ?? 2800)}
                onChange={(e) => setWealthOverrides((prev) => ({ ...prev, debt: Number(e.target.value) }))}
                className="w-full accent-teal"
              />
            </label>
          </div>
        )}

        <div className="rounded-xl bg-slate-950/70 border border-slate-800/90 p-2.5 text-[11px] space-y-1">
          <div className="flex items-center justify-between text-teal font-mono text-[10px]">
            <span>GOAL-SIGNAL-CHECK</span>
            <span>{goalCheck.valid ? "VERTRAG VALID" : "UNVOLLSTÄNDIG"}</span>
          </div>
          <div className="text-slate-200">{previewContract.goalSummary}</div>
          <div className="text-slate-400 font-mono text-[10px]">
            Signal: {previewContract.hardSignalDescription}
          </div>
        </div>
      </div>

      <SwarmCanvas nodes={nodes} running={running} godMode={godMode} />

      {certificate && (
        <div className="glass-panel rounded-2xl p-2.5 border border-amber-400/60 text-[11px] font-mono text-amber-200 space-y-0.5">
          <div className="flex justify-between font-bold">
            <span>Ω {certificate.mode}</span>
            <span>V(x,w*)={certificate.verifiedInRealAdapter ? "1" : "0"}</span>
          </div>
          <div>
            Kollaps: {certificate.naiveSpaceSize.toLocaleString("de-DE")} → {certificate.polynomialSteps} Schritte ({certificate.collapseFactor}×) · {certificate.witnessHash}
          </div>
        </div>
      )}

      {bioEntity && (
        <Suspense fallback={<div className="glass-panel rounded-2xl p-4 text-xs text-slate-400">Lade 3D-Viewer...</div>}>
          <MoleculeViewer3D entity={bioEntity} />
        </Suspense>
      )}

      {result && (
        <div className="space-y-2.5">
          <div className={`glass-panel rounded-2xl p-3 border ${result.found ? "border-emerald-500/40" : "border-rose-500/40"}`}>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className={`font-semibold flex items-center gap-1.5 ${result.found ? "text-emerald-300" : "text-rose-300"}`}>
                {result.found ? <CheckCircle2 className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
                {result.found ? "Verifizierter Zielpfad" : "Falle/Köder blockiert"}
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                {result.visitedCount} Zustände · {result.elapsedMs}ms
              </span>
            </div>
            {result.goals[0] && (
              <div className="space-y-1.5">
                <div className="text-xs text-slate-100 font-medium">{result.goals[0].note}</div>
                <div className="flex flex-wrap gap-1">
                  {result.goals[0].path.map((step, i) => (
                    <span key={i} className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono text-emerald-200">
                      {i + 1}. {step}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {probe && (
              <div className="mt-2 pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                <div className="text-[11px] text-slate-300">{probe.verdict}</div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleShareDossier}
                    className="px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-[10px] font-mono flex items-center gap-1"
                  >
                    <Share2 className="w-3 h-3 text-teal" /> Dossier
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendToVault(`${cartridge.shortName}: ${result.goals[0]?.note ?? "Blockierte Falle"}`, result.found ? "ok" : "partial")}
                    className="px-2.5 py-1 rounded-lg bg-teal/15 border border-teal/40 text-teal text-[10px] font-mono flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" /> Loggen
                  </button>
                </div>
              </div>
            )}
            {shareNote && <div className="mt-1 text-[10px] font-mono text-teal">{shareNote}</div>}
          </div>
          {result.traps.length > 0 && (
            <div className="glass-panel rounded-2xl p-2.5 border border-rose-500/30 space-y-1 text-xs text-slate-300">
              <div className="text-[10px] font-mono text-rose-300">FALLEN ({result.traps.length})</div>
              {result.traps.map((t, i) => (
                <div key={i}><span className="font-mono text-rose-400">{t.action}:</span> {t.reason}</div>
              ))}
            </div>
          )}
          {result.decoys.length > 0 && (
            <div className="glass-panel rounded-2xl p-2.5 border border-amber-500/30 space-y-1 text-xs text-slate-300">
              <div className="text-[10px] font-mono text-amber-300 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" /> KÖDER ({result.decoys.length})
              </div>
              {result.decoys.map((d, i) => (
                <div key={i}><span className="font-mono text-amber-400">{d.action}:</span> {d.reason}</div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
