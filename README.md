# ORACLE // 2035 & GENESIS LAB (`ai-agents-factory`)

> **Pocket Reality Compiler & Evolutionary AI Agents Factory** built with `paul1064/ult-ie`, `pce-neon`, `mockup2035-design`, `AetherOS`, Cloudflare Edge Workers, Capacitor Android APK, and offline-first PWA.

## Architecture

- **`packages/oracle-core` (`@oracle/core`)**: Isomorphic `OracleExplorer` (parallel BFS with trap/decoy/dead-action detection), `GoalSignalCheck`, `ScaleItEngine`, `SelfImproveVault` (WebCrypto SHA-256 invariants + auto-revert), and `PromptCacheGuard`.
- **`packages/evo-lab` (`@oracle/evo-lab`)**: Universal `EvoGenome` across **6 Species** (`prompt`, `hook`, `skill`, `workflow`, `process`, `agent`) and **6 Evolution Operators** (`Prune`, `Chimera Crossover`, `Endosymbiosis`, `Red-Team Co-Evolution`, `Mitosis Speciation`, `pLDDT Stability Map`), 3-stage `0-token` triage funnel, 12-format compiler, and `-r 12` recursive runner.
- **`packages/cartridges` (`@oracle/cartridges`)**: 5 calibrated domain cartridges (`biochem`, `wealth-pce`, `chronos-truth`, `scale-architect`, `genesis-lab`).
- **`apps/mobile` (`@oracle/mobile`)**: Glassmorphic 2035 Mobile UI (PWA + Capacitor Android APK) with dedicated WebWorker, `SwarmCanvas 2.0`, lazy WebGL `MoleculeViewer3D`, `GenomeFoldViewer`, and `Self-Improve` Vault.
- **`workers/oracle-edge`**: Cloudflare Worker + `EvoArenaDO` Durable Object science proxy & deep evolution runner.

## Commands

```powershell
npm test
npm run test:skills
npm run check:skills
npm run measure -- --stage 3 --rounds 12 --nodes 60000
npm run build
npm run edge:dry-run
npm run apk:debug
```
