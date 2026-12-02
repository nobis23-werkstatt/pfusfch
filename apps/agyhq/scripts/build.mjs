import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SRC_DIR = path.join(ROOT, "src");
const PUBLIC_DIR = path.join(ROOT, "public");
const DIST_DIR = path.join(ROOT, "dist");

function copyRecursive(src, dest, relPrefix = "", collected = []) {
  fs.mkdirSync(dest, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, ent.name);
    const destPath = path.join(dest, ent.name);
    const relPath = relPrefix ? `${relPrefix}/${ent.name}` : ent.name;
    if (ent.isDirectory()) {
      copyRecursive(srcPath, destPath, relPath, collected);
    } else {
      fs.copyFileSync(srcPath, destPath);
      collected.push(relPath);
    }
  }
  return collected;
}

export function buildWebAssets() {
  if (fs.existsSync(DIST_DIR)) {
    fs.rmSync(DIST_DIR, { recursive: true, force: true });
  }
  const files = [];
  copyRecursive(SRC_DIR, DIST_DIR, "", files);
  copyRecursive(PUBLIC_DIR, DIST_DIR, "", files);
  files.sort();
  return { distDir: DIST_DIR, files };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const t0 = performance.now();
  const res = buildWebAssets();
  const ms = Math.round(performance.now() - t0);
  console.log(`[agyHQ] Web/PWA Bundle v2 gebaut in ${ms}ms -> ${res.distDir} (${res.files.length} Dateien)`);
}
