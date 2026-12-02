#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mobileDir = path.join(root, "apps", "mobile");
const androidDir = path.join(mobileDir, "android");
const sdkDir = process.env.ANDROID_SDK_ROOT || path.join(os.homedir(), "AppData", "Local", "Android", "Sdk");

function resolveJavaHome() {
  if (process.env.JAVA_HOME && fs.existsSync(process.env.JAVA_HOME)) {
    return process.env.JAVA_HOME;
  }
  const whereCmd = process.platform === "win32" ? "where" : "which";
  const r = spawnSync(whereCmd, ["java"], { encoding: "utf8" });
  const firstLine = (r.stdout || "").split(/\r?\n/).map((s) => s.trim()).find(Boolean);
  if (firstLine && fs.existsSync(firstLine)) {
    return path.dirname(path.dirname(fs.realpathSync(firstLine)));
  }
  return process.env.JAVA_HOME;
}

const javaHome = resolveJavaHome();
const childEnv = { ...process.env, ...(javaHome ? { JAVA_HOME: javaHome } : {}) };

function run(cmd, args, cwd = root) {
  const r = spawnSync(cmd, args, { cwd, env: childEnv, stdio: "inherit", shell: process.platform === "win32" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

// 1. Build web assets first
run("npm", ["run", "build"]);

// 2. Add Android platform if missing
if (!fs.existsSync(androidDir)) {
  run("npx", ["cap", "add", "android"], mobileDir);
}

// 3. Configure local.properties for Windows Android SDK
fs.writeFileSync(
  path.join(androidDir, "local.properties"),
  `sdk.dir=${sdkDir.replace(/\\/g, "\\\\")}\n`
);

// 4. Match compileSdkVersion / targetSdkVersion to installed SDK (android-36)
const varsPath = path.join(androidDir, "variables.gradle");
if (fs.existsSync(varsPath)) {
  let vars = fs.readFileSync(varsPath, "utf8");
  vars = vars.replace(/compileSdkVersion\s*=\s*\d+/, "compileSdkVersion = 36");
  vars = vars.replace(/targetSdkVersion\s*=\s*\d+/, "targetSdkVersion = 36");
  fs.writeFileSync(varsPath, vars);
}

// 5. Inject Android Share-Target SEND intent-filter into AndroidManifest.xml
const manifestPath = path.join(androidDir, "app", "src", "main", "AndroidManifest.xml");
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, "utf8");
  if (!manifest.includes("android.intent.action.SEND")) {
    manifest = manifest.replace(
      "</activity>",
      `    <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="text/plain" />
            </intent-filter>
        </activity>`
    );
    fs.writeFileSync(manifestPath, manifest);
  }
}

// 6. Sync web assets & plugins to Android
run("npx", ["cap", "sync", "android"], mobileDir);

// 7. Compile Debug APK without background Gradle daemon
const gradlew = process.platform === "win32" ? "gradlew.bat" : "./gradlew";
run(gradlew, ["assembleDebug", "--no-daemon"], androidDir);

const apkSrc = path.join(androidDir, "app", "build", "outputs", "apk", "debug", "app-debug.apk");
if (!fs.existsSync(apkSrc)) {
  console.error("APK build succeeded but app-debug.apk not found at", apkSrc);
  process.exit(1);
}

const outDir = path.join(root, "dist-apk");
fs.mkdirSync(outDir, { recursive: true });
const apkDest = path.join(outDir, "oracle-2035-debug.apk");
fs.copyFileSync(apkSrc, apkDest);
const sizeMb = (fs.statSync(apkDest).size / (1024 * 1024)).toFixed(2);
console.log(`APK READY: ${apkDest} (${sizeMb} MB)`);
