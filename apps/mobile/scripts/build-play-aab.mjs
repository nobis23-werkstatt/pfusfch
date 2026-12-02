#!/usr/bin/env node
// Google Play release pipeline for ORACLE 2035 (zero dependencies, Node >= 20).
//
//   node scripts/build-play-aab.mjs --check                       preflight only (no build)
//   node scripts/build-play-aab.mjs --local-upload-key            build + sign with a generated, gitignored local test key
//   node scripts/build-play-aab.mjs                               build + sign with PLAY_UPLOAD_* env vars
//   options: --version-code N  --version-name X.Y.Z  --skip-web (reuse existing dist/)  --json
//
// Env (never committed): PLAY_UPLOAD_STORE_FILE, PLAY_UPLOAD_STORE_PASSWORD,
//                        PLAY_UPLOAD_KEY_ALIAS, PLAY_UPLOAD_KEY_PASSWORD
// Output: apps/mobile/dist-play/oracle-2035-release.aab (+ .sha256.txt)
// Exit: 0 ok, 1 build/verify failed, 2 preflight failed / bad usage.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const MOBILE_DIR = path.resolve(here, "..");
const ANDROID_DIR = path.join(MOBILE_DIR, "android");
const OUT_DIR = path.join(MOBILE_DIR, "dist-play");
const AAB_NAME = "oracle-2035-release.aab";
export const MIN_TARGET_SDK = 35;
const IS_WIN = process.platform === "win32";

export function readGradleVar(text, name) {
  const m = new RegExp(`${name}\\s*=\\s*(\\d+)`).exec(text);
  return m ? Number(m[1]) : null;
}

export function javaMajor(versionOutput) {
  const m = /version "(\d+)(?:\.(\d+))?/.exec(versionOutput);
  if (!m) return null;
  return m[1] === "1" ? Number(m[2]) : Number(m[1]);
}

/** Gradle 8.2.1 / AGP 8.2.1 support JDK 17-20; Capacitor sets Java 17 source level. */
export function javaSupported(major) {
  return Number.isInteger(major) && major >= 17 && major <= 20;
}

export function findJavaHome(env = process.env) {
  const candidates = [
    env.JAVA_HOME,
    ...["C:/Program Files/Eclipse Adoptium", "C:/Program Files/Java", "/usr/lib/jvm"].flatMap((root) => {
      try {
        return fs.readdirSync(root).map((d) => path.join(root, d));
      } catch {
        return [];
      }
    }),
  ].filter(Boolean);
  for (const home of candidates) {
    const bin = path.join(home, "bin", IS_WIN ? "java.exe" : "java");
    if (!fs.existsSync(bin)) continue;
    const r = spawnSync(bin, ["-version"], { encoding: "utf8" });
    const major = javaMajor((r.stderr || "") + (r.stdout || ""));
    if (javaSupported(major)) return { home, major };
  }
  return null;
}

export function sdkPlatforms(sdkDir) {
  try {
    return fs
      .readdirSync(path.join(sdkDir, "platforms"))
      .map((n) => /^android-(\d+)$/.exec(n)?.[1])
      .filter(Boolean)
      .map(Number);
  } catch {
    return [];
  }
}

export function preflight(opts = {}) {
  const problems = [];
  const notes = [];

  const vars = fs.existsSync(path.join(ANDROID_DIR, "variables.gradle"))
    ? fs.readFileSync(path.join(ANDROID_DIR, "variables.gradle"), "utf8")
    : "";
  const target = readGradleVar(vars, "targetSdkVersion");
  const compile = readGradleVar(vars, "compileSdkVersion");
  if (target === null) problems.push("android/variables.gradle: targetSdkVersion not found");
  else if (target < MIN_TARGET_SDK) problems.push(`targetSdkVersion ${target} < Google Play minimum ${MIN_TARGET_SDK}`);
  if (compile !== null && target !== null && compile < target) problems.push(`compileSdkVersion ${compile} < targetSdkVersion ${target}`);
  notes.push(`targetSdk=${target} compileSdk=${compile}`);

  const sdkDir =
    process.env.ANDROID_SDK_ROOT || process.env.ANDROID_HOME || path.join(os.homedir(), "AppData", "Local", "Android", "Sdk");
  const platforms = sdkPlatforms(sdkDir);
  if (compile !== null && !platforms.includes(compile)) problems.push(`Android SDK platform android-${compile} not found under ${sdkDir}`);
  notes.push(`sdk platforms=[${platforms.join(",")}]`);

  const java = findJavaHome();
  if (!java) problems.push("No JDK 17-20 found (set JAVA_HOME). Gradle 8.2.1 / AGP 8.2.1 cannot run on newer JDKs.");
  else notes.push(`JDK ${java.major} at ${java.home}`);

  const settings = fs.existsSync(path.join(ANDROID_DIR, "capacitor.settings.gradle"))
    ? fs.readFileSync(path.join(ANDROID_DIR, "capacitor.settings.gradle"), "utf8")
    : "";
  for (const m of settings.matchAll(/new File\('([^']+)'\)/g)) {
    const dir = path.resolve(ANDROID_DIR, m[1]);
    if (!fs.existsSync(dir)) problems.push(`Capacitor Gradle project missing: ${path.relative(MOBILE_DIR, dir) || dir} (run npm install at the repo root)`);
  }

  if (!opts.skipWeb && !fs.existsSync(path.join(MOBILE_DIR, "dist", "index.html"))) {
    notes.push("dist/index.html missing; the web bundle will be built");
  }

  if (!opts.localKey) {
    for (const k of ["PLAY_UPLOAD_STORE_FILE", "PLAY_UPLOAD_STORE_PASSWORD", "PLAY_UPLOAD_KEY_ALIAS", "PLAY_UPLOAD_KEY_PASSWORD"]) {
      if (!process.env[k]) problems.push(`missing env ${k} (or pass --local-upload-key for a gitignored test key)`);
    }
    if (process.env.PLAY_UPLOAD_STORE_FILE && !fs.existsSync(process.env.PLAY_UPLOAD_STORE_FILE)) {
      problems.push("PLAY_UPLOAD_STORE_FILE does not exist");
    }
  }
  return { ok: problems.length === 0, problems, notes, java };
}

/** Creates a local test upload keystore under dist-play/. Real Play uploads need your own upload key. */
export function ensureLocalKey(javaHome) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const store = path.join(OUT_DIR, "local-upload.keystore");
  const propsFile = path.join(OUT_DIR, "local-upload-key.properties");
  if (fs.existsSync(store) && fs.existsSync(propsFile)) {
    const p = Object.fromEntries(
      fs.readFileSync(propsFile, "utf8").split(/\r?\n/).filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)])
    );
    return { store, password: p.password, alias: p.alias };
  }
  const password = crypto.randomBytes(18).toString("base64url");
  const alias = "oracle-upload";
  const keytool = path.join(javaHome, "bin", IS_WIN ? "keytool.exe" : "keytool");
  const r = spawnSync(
    keytool,
    ["-genkeypair", "-v", "-keystore", store, "-storetype", "PKCS12", "-alias", alias, "-keyalg", "RSA", "-keysize", "4096", "-validity", "9125", "-storepass", password, "-keypass", password, "-dname", "CN=ORACLE 2035 Local Test Upload Key, O=local, C=AT"],
    { encoding: "utf8" }
  );
  if (r.status !== 0) throw new Error("keytool failed: " + (r.stderr || r.stdout).split("\n")[0]);
  fs.writeFileSync(propsFile, `alias=${alias}\npassword=${password}\n`, { mode: 0o600 });
  return { store, password, alias };
}

/** Minimal ZIP central-directory reader (no external deps). */
export function listZipEntries(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("not a ZIP/AAB: end-of-central-directory record not found");
  const count = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  const entries = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) throw new Error("corrupt central directory");
    const nameLen = buf.readUInt16LE(off + 28);
    const extraLen = buf.readUInt16LE(off + 30);
    const commentLen = buf.readUInt16LE(off + 32);
    entries.push({
      name: buf.toString("utf8", off + 46, off + 46 + nameLen),
      compressed: buf.readUInt32LE(off + 20),
      size: buf.readUInt32LE(off + 24),
    });
    off += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

export function verifyAab(file) {
  const buf = fs.readFileSync(file);
  const entries = listZipEntries(buf);
  const names = new Set(entries.map((e) => e.name));
  const errors = [];
  for (const need of ["base/manifest/AndroidManifest.xml", "BundleConfig.pb"]) {
    if (!names.has(need)) errors.push(`missing entry ${need}`);
  }
  if (![...names].some((n) => /^base\/dex\/classes\d*\.dex$/.test(n))) errors.push("missing base/dex/classes*.dex");
  if (![...names].some((n) => n.startsWith("base/assets/public/"))) errors.push("missing base/assets/public/ web assets");
  if (![...names].some((n) => n.startsWith("META-INF/") && /\.(RSA|DSA|EC|SF)$/.test(n))) errors.push("bundle is not signed (no META-INF signature block)");
  return {
    ok: errors.length === 0,
    errors,
    entries: entries.length,
    sizeBytes: buf.length,
    sha256: crypto.createHash("sha256").update(buf).digest("hex"),
  };
}

function run(cmd, args, cwd, env, label) {
  console.log(`> ${label || cmd} ${args.join(" ")}`);
  const r = spawnSync(cmd, args, { cwd, env, stdio: "inherit", shell: IS_WIN });
  if (r.status !== 0) throw new Error(`${label || cmd} exited with ${r.status}`);
}

function parseArgs(argv) {
  const o = { check: false, localKey: false, skipWeb: false, json: false, versionCode: null, versionName: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--check") o.check = true;
    else if (a === "--local-upload-key") o.localKey = true;
    else if (a === "--skip-web") o.skipWeb = true;
    else if (a === "--json") o.json = true;
    else if (a === "--version-code") o.versionCode = Number(argv[++i]);
    else if (a === "--version-name") o.versionName = argv[++i];
    else if (a === "--help" || a === "-h") o.help = true;
    else return { error: `unknown option ${a}` };
  }
  return o;
}

export async function main(argv = process.argv.slice(2)) {
  const o = parseArgs(argv);
  if (o.error || o.help) {
    console.log(o.error ? `error: ${o.error}\n` : "", "usage: build-play-aab.mjs [--check] [--local-upload-key] [--skip-web] [--version-code N] [--version-name X.Y.Z] [--json]");
    return o.error ? 2 : 0;
  }
  if (o.versionCode !== null && !(Number.isInteger(o.versionCode) && o.versionCode >= 1)) {
    console.error("error: --version-code must be a positive integer");
    return 2;
  }

  const pre = preflight(o);
  for (const n of pre.notes) console.log("  . " + n);
  for (const p of pre.problems) console.error("  ! " + p);
  if (o.check) {
    console.log(pre.ok ? "preflight OK" : `preflight FAILED (${pre.problems.length} problem(s))`);
    return pre.ok ? 0 : 2;
  }
  if (!pre.ok) {
    console.error("preflight FAILED; nothing was built.");
    return 2;
  }

  const env = { ...process.env, JAVA_HOME: pre.java.home };
  try {
    if (o.localKey) {
      const k = ensureLocalKey(pre.java.home);
      env.PLAY_UPLOAD_STORE_FILE = k.store;
      env.PLAY_UPLOAD_STORE_PASSWORD = k.password;
      env.PLAY_UPLOAD_KEY_ALIAS = k.alias;
      env.PLAY_UPLOAD_KEY_PASSWORD = k.password;
      console.log("  . signing with LOCAL TEST key (not valid for your real Play upload key)");
    }
    if (!o.skipWeb) run("npm", ["run", "build"], MOBILE_DIR, env, "web build");
    run("npx", ["cap", "sync", "android"], MOBILE_DIR, env, "capacitor sync");
    const gradlew = IS_WIN ? "gradlew.bat" : "./gradlew";
    const gArgs = ["bundleRelease", "--no-daemon"];
    if (o.versionCode) gArgs.push(`-PplayVersionCode=${o.versionCode}`);
    if (o.versionName) gArgs.push(`-PplayVersionName=${o.versionName}`);
    run(gradlew, gArgs, ANDROID_DIR, env, "gradle");

    const built = path.join(ANDROID_DIR, "app", "build", "outputs", "bundle", "release", "app-release.aab");
    if (!fs.existsSync(built)) throw new Error(`app-release.aab not found at ${built}`);
    fs.mkdirSync(OUT_DIR, { recursive: true });
    const dest = path.join(OUT_DIR, AAB_NAME);
    fs.copyFileSync(built, dest);
    const v = verifyAab(dest);
    fs.writeFileSync(path.join(OUT_DIR, AAB_NAME + ".sha256.txt"), `${v.sha256}  ${AAB_NAME}\n`);
    const report = { file: path.relative(MOBILE_DIR, dest).replace(/\\/g, "/"), ...v };
    console.log(o.json ? JSON.stringify(report, null, 2) : `AAB ${report.file}  ${(v.sizeBytes / 1048576).toFixed(2)} MB  entries=${v.entries}  sha256=${v.sha256}`);
    if (!v.ok) {
      for (const e of v.errors) console.error("  ! " + e);
      return 1;
    }
    return 0;
  } catch (e) {
    console.error("BUILD FAILED: " + e.message);
    return 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  main().then((c) => process.exit(c));
}
