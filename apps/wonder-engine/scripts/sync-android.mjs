import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SRC_PUBLIC = path.join(ROOT, "public");
const ANDROID_ASSETS_PUBLIC = path.join(ROOT, "android", "app", "src", "main", "assets", "public");

function copyRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  let count = 0;
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    if (ent.name.endsWith(".apk")) continue;
    const s = path.join(src, ent.name);
    const d = path.join(dest, ent.name);
    if (ent.isDirectory()) count += copyRecursive(s, d);
    else {
      fs.copyFileSync(s, d);
      count += 1;
    }
  }
  return count;
}

if (fs.existsSync(ANDROID_ASSETS_PUBLIC)) {
  fs.rmSync(ANDROID_ASSETS_PUBLIC, { recursive: true, force: true });
}
const copied = copyRecursive(SRC_PUBLIC, ANDROID_ASSETS_PUBLIC);
console.log(`[WonderEngine] ${copied} Assets nach ${ANDROID_ASSETS_PUBLIC} synchronisiert.`);
