import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { appendAuditEntry, verifyAuditChain } from "../bridge/security.mjs";
import { readBrainTranscript } from "../bridge/lsClient.mjs";
import { createAgyHqServer } from "../bridge/server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function walkFiles(dir, exts = [".mjs", ".js", ".css", ".html", ".java"]) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === "node_modules" || ent.name === "dist" || ent.name === "assets" || ent.name === ".gradle") continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkFiles(full, exts));
    else if (exts.includes(path.extname(ent.name))) out.push(full);
  }
  return out;
}

export async function runBenchmark() {
  // 1. Struktur & Umfang metrics
  const sourceFiles = walkFiles(ROOT);
  const fileStats = sourceFiles.map((f) => {
    const content = fs.readFileSync(f, "utf8");
    const lines = content.split(/\r?\n/).length;
    return { rel: path.relative(ROOT, f).replace(/\\/g, "/"), lines, bytes: Buffer.byteLength(content) };
  });
  fileStats.sort((a, b) => b.lines - a.lines);

  const serverCode = fs.readFileSync(path.join(ROOT, "bridge", "server.mjs"), "utf8");
  const apiRouteMatches = serverCode.match(/\/api\/hq\/[a-zA-Z0-9_/:*-]+/g) || [];
  const uniqueRoutes = [...new Set(apiRouteMatches)];

  const testFiles = walkFiles(path.join(ROOT, "test"), [".mjs"]);
  let testCaseCount = 0;
  for (const tf of testFiles) {
    const tc = fs.readFileSync(tf, "utf8").match(/\btest\s*\(/g);
    testCaseCount += tc ? tc.length : 0;
  }

  const distDir = path.join(ROOT, "dist");
  let distRawBytes = 0;
  let distGzipBytes = 0;
  const walkDist = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) walkDist(p);
      else if (ent.isFile()) {
        const buf = fs.readFileSync(p);
        distRawBytes += buf.length;
        distGzipBytes += zlib.gzipSync(buf).length;
      }
    }
  };
  walkDist(distDir);

  // 2. Tragfähigkeit & Effizienz: 2,000 Audit Ledger Appends + Chain Verify
  const AUDIT_N = 2000;
  const tAudit0 = performance.now();
  let ledger = [];
  for (let i = 0; i < AUDIT_N; i++) {
    ledger = appendAuditEntry(ledger, {
      actor: "bench-pixel-10a",
      action: "BENCH_OP",
      target: `item_${i}`,
      detail: { i },
    });
  }
  const appendMs = performance.now() - tAudit0;

  const tVerify0 = performance.now();
  const verifyRes = verifyAuditChain(ledger);
  const verifyMs = performance.now() - tVerify0;

  // 3. Tragfähigkeit & Effizienz: 5,000-line Transcript JSONL tail read
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agyhq-bench-"));
  const convId = "conv_bench_5000";
  const logsDir = path.join(tmpDir, "brain", convId, ".system_generated", "logs");
  fs.mkdirSync(logsDir, { recursive: true });
  const bigLines = [];
  for (let i = 0; i < 5000; i++) {
    bigLines.push(
      JSON.stringify({
        role: i % 3 === 0 ? "user" : "assistant",
        timestamp: "2026-11-28T10:00:00Z",
        content: `Turn payload ${i} ` + "x".repeat(220) + (i % 250 === 0 ? " invoke_subagent" : ""),
      })
    );
  }
  fs.writeFileSync(path.join(logsDir, "transcript.jsonl"), bigLines.join("\n"));

  const tTrans0 = performance.now();
  for (let r = 0; r < 10; r++) {
    readBrainTranscript(tmpDir, convId, 40);
  }
  const transcriptAvgMs = (performance.now() - tTrans0) / 10;

  // 4. HTTP Concurrent Throughput (200 parallel requests to Bridge)
  const stateFile = path.join(tmpDir, "state.json");
  const runtimeFile = path.join(tmpDir, "runtime.json");
  const { server, state } = createAgyHqServer({
    stateFile,
    runtimeFile,
    distDir,
    callLs: async () => ({ conversations: [] }),
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  const headers = { "X-AgyHQ-Token": state.adminToken };

  const HTTP_N = 200;
  const tHttp0 = performance.now();
  const latencies = await Promise.all(
    Array.from({ length: HTTP_N }, async () => {
      const s = performance.now();
      const res = await fetch(`http://127.0.0.1:${port}/api/hq/status`, { headers });
      await res.json();
      return performance.now() - s;
    })
  );
  const httpTotalMs = performance.now() - tHttp0;
  const rps = Math.round((HTTP_N / httpTotalMs) * 1000);
  latencies.sort((a, b) => a - b);
  const p95Ms = Number(latencies[Math.floor(latencies.length * 0.95)].toFixed(2));

  await new Promise((r) => server.close(r));
  fs.rmSync(tmpDir, { recursive: true, force: true });

  return {
    umfang: {
      uniqueApiRoutes: uniqueRoutes.length,
      routes: uniqueRoutes,
    },
    tragfaehigkeit: {
      auditEntriesTested: AUDIT_N,
      auditValid: verifyRes.valid,
      transcriptLinesTested: 5000,
      concurrentHttpRequests: HTTP_N,
    },
    effizienz: {
      auditAppend2000Ms: Number(appendMs.toFixed(2)),
      auditVerify2000Ms: Number(verifyMs.toFixed(2)),
      transcript5000TailAvgMs: Number(transcriptAvgMs.toFixed(2)),
      httpRps: rps,
      httpP95Ms: p95Ms,
      distRawBytes,
      distGzipBytes,
    },
    absicherung: {
      testFiles: testFiles.length,
      testCases: testCaseCount,
    },
    struktur: {
      moduleCount: sourceFiles.length,
      largestFile: fileStats[0],
      top3Largest: fileStats.slice(0, 3),
    },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await runBenchmark();
  console.log(JSON.stringify(result, null, 2));
}
