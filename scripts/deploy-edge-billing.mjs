#!/usr/bin/env node
// Zero-dep readiness checker / deployer for the two commercial x402 + Stripe Workers.
//   node scripts/deploy-edge-billing.mjs [--check]          (default) static checks + wrangler dry-run bundles
//   node scripts/deploy-edge-billing.mjs --static-only      offline-safe static checks only (no wrangler spawn)
//   node scripts/deploy-edge-billing.mjs --dry-run          same as --check, but a failed wrangler bundle is an ERROR
//   node scripts/deploy-edge-billing.mjs --live <target>    authenticated deploy (oracle-playtest-gate | creator-growth-mcp)
// Never reads, prints or stores secret VALUES: only secret NAMES are compared to `wrangler secret list`.
// Exit: 0 = ready, 1 = blocking finding, 2 = usage error. Node >= 20.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REPOS = path.join(ROOT, "apps", "github-repos");

export const TARGETS = {
  "oracle-playtest-gate": {
    dir: path.join(REPOS, "oracle-playtest-gate", "worker"),
    price: "EUR 19/mo | $0.02/audit",
    secrets: ["STRIPE_SECRET_KEY", "STRIPE_PRICE_ID_EUR19", "PLAYTEST_SUBSCRIPTION_SECRET", "X402_RECEIVER_ADDRESS", "X402_VERIFIER_SECRET", "STRIPE_MPP_VERIFIER_SECRET"],
  },
  "creator-growth-mcp": {
    dir: path.join(REPOS, "creator-growth-mcp", "worker"),
    price: "EUR 19/mo | $0.01/run",
    secrets: ["STRIPE_SECRET_KEY", "STRIPE_PRICE_ID", "STRIPE_WEBHOOK_SECRET", "X402_PAY_TO", "X402_FACILITATOR_URL"],
  },
};

const stripJsonc = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const wr = (args, cwd) => spawnSync("npx", ["--yes", "wrangler", ...args], { cwd, encoding: "utf8", shell: process.platform === "win32", timeout: 180_000 });

export function readConfig(dir) {
  const f = path.join(dir, "wrangler.jsonc");
  if (!fs.existsSync(f)) return null;
  return JSON.parse(stripJsonc(fs.readFileSync(f, "utf8")));
}

export function checkTarget(targetOrName, maybeTargetOrOpts, maybeOpts) {
  const t = typeof targetOrName === "string" ? maybeTargetOrOpts : targetOrName;
  const opts = (typeof targetOrName === "string" ? maybeOpts : maybeTargetOrOpts) || {};
  const strict = Boolean(opts.strict ?? (opts.dry === false));
  const skipWrangler = Boolean(opts.skipWrangler);
  const findings = [];
  const add = (level, msg) => findings.push({ level, msg });

  const cfg = readConfig(t.dir);
  if (!cfg) { add("ERROR", "wrangler.jsonc missing or unreadable"); return findings; }
  const main = path.join(t.dir, cfg.main || "src/index.mjs");
  if (!fs.existsSync(main)) add("ERROR", `main entry missing: ${cfg.main}`);
  else {
    const syn = spawnSync(process.execPath, ["--check", main], { encoding: "utf8" });
    if (syn.status !== 0) add("ERROR", `syntax check failed: ${(syn.stderr || "").split("\n")[0]}`);
    else add("INFO", "entry passes node --check");
  }
  for (const kv of cfg.kv_namespaces ?? []) {
    if (/REPLACE/i.test(String(kv.id))) add("WARN", `KV binding ${kv.binding} has placeholder id -> run: npx wrangler kv namespace create ${kv.binding}`);
    else add("INFO", `KV binding ${kv.binding} configured`);
  }
  if (!fs.existsSync(path.join(t.dir, ".dev.vars.example"))) add("WARN", ".dev.vars.example missing");
  if (fs.existsSync(path.join(t.dir, ".dev.vars"))) add("WARN", ".dev.vars exists locally (must stay gitignored)");

  if (skipWrangler) return findings;

  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "edge-dry-"));
  try {
    const r = wr(["deploy", "--dry-run", `--outdir=${outDir}`], t.dir);
    if (r.status === 0) {
      const bundle = fs.readdirSync(outDir).filter((f) => /\.m?js$/.test(f)).map((f) => `${f} ${fs.statSync(path.join(outDir, f)).size} B`);
      add("INFO", `wrangler dry-run bundle OK: ${bundle.join(", ")}`);
    } else {
      const last = (r.stderr || r.stdout || r.error?.message || "").trim().split("\n").slice(-1)[0];
      add(strict ? "ERROR" : "WARN", `wrangler dry-run unavailable/failed (${last})`);
    }
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }

  const sl = wr(["secret", "list", "--format", "json"], t.dir);
  if (sl.status === 0) {
    let have = [];
    try { have = JSON.parse(sl.stdout).map((s) => s.name); } catch { /* ignore */ }
    const missing = t.secrets.filter((s) => !have.includes(s));
    add(missing.length ? "WARN" : "INFO", missing.length ? `secrets not yet set: ${missing.join(", ")}` : "all required secret names present");
  } else {
    add("WARN", `secret names unverified (not authenticated or worker not deployed). Set with: ${t.secrets.map((s) => `npx wrangler secret put ${s}`).join(" ; ")}`);
  }
  return findings;
}

export function run(argv) {
  const live = argv.indexOf("--live");
  if (live >= 0) {
    const target = argv[live + 1];
    const t = TARGETS[target];
    if (!t) { console.error(`usage: --live <${Object.keys(TARGETS).join("|")}>`); return 2; }
    const who = wr(["whoami"], t.dir);
    if (who.status !== 0 || /not authenticated/i.test(who.stdout)) { console.error("wrangler not authenticated: run `npx wrangler login` first"); return 1; }
    const blocking = checkTarget(t, { strict: true }).filter((f) => f.level === "ERROR");
    if (blocking.length) { blocking.forEach((f) => console.error("ERROR " + f.msg)); return 1; }
    return wr(["deploy"], t.dir).status === 0 ? 0 : 1;
  }
  const skipWrangler = argv.includes("--static-only");
  const strict = argv.includes("--dry-run");
  if (!skipWrangler) {
    const who = wr(["whoami"], ROOT);
    const authed = who.status === 0 && !/not authenticated/i.test(who.stdout);
    console.log(`cloudflare auth: ${authed ? "authenticated" : "NOT authenticated (run npx wrangler login before --live)"}`);
  }
  let errors = 0;
  for (const [name, t] of Object.entries(TARGETS)) {
    console.log(`\n== ${name} (${t.price})`);
    for (const f of checkTarget(t, { strict, skipWrangler })) {
      console.log(`${f.level.padEnd(5)} ${f.msg}`);
      if (f.level === "ERROR") errors++;
    }
  }
  console.log(`\nGo-live: node scripts/deploy-edge-billing.mjs --live <target>   (targets: ${Object.keys(TARGETS).join(", ")})`);
  return errors ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(run(process.argv.slice(2)));
