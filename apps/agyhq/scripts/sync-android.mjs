import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildWebAssets } from "./build.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const ANDROID_ASSETS_PUBLIC = path.join(ROOT, "android", "app", "src", "main", "assets", "public");

function copyRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, ent.name);
    const d = path.join(dest, ent.name);
    if (ent.isDirectory()) copyRecursive(s, d);
    else fs.copyFileSync(s, d);
  }
}

export function syncAndroidAssets() {
  const { distDir, files } = buildWebAssets();
  if (fs.existsSync(ANDROID_ASSETS_PUBLIC)) {
    fs.rmSync(ANDROID_ASSETS_PUBLIC, { recursive: true, force: true });
  }
  copyRecursive(distDir, ANDROID_ASSETS_PUBLIC);
  return { androidAssetsDir: ANDROID_ASSETS_PUBLIC, count: files.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const res = syncAndroidAssets();
  console.log(`[agyHQ] ${res.count} Pixel-10a Assets nach ${res.androidAssetsDir} synchronisiert.`);
}
