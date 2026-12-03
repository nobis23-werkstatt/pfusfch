#!/usr/bin/env node
// Zero-dep release-surface preflight validator for:
//   1) apps/nobis23-werkstatt (static Netlify site: HTML links, inline JS, manifest, sitemap, RSS, netlify.toml security headers, hygiene)
//   2) apps/play-store-ready  (Google Play bundles: AAB ZIP magic, PNG IHDR dimensions, TEXTE.txt Play limits, cross-check privacy URLs)
// Gracefully skips local-only gitignored folders when absent (e.g., clean CI checkouts), unless --strict-present is passed.
// Usage: node scripts/verify-release-surfaces.mjs [--json] [--strict-present]
// Exit: 0 = pass, 1 = error findings. Node >= 20.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE_DIR = path.join(ROOT, "apps", "nobis23-werkstatt");
const PLAY_DIR = path.join(ROOT, "apps", "play-store-ready");

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

const REQUIRED_SITE_FILES = [
  "index.html",
  "anomalien.html",
  "anomalien.xml",
  "impressum.html",
  "datenschutz.html",
  "404.html",
  "manifest.webmanifest",
  "robots.txt",
  "sitemap.xml",
  "llms.txt",
  "netlify.toml",
];

const REQUIRED_SECURITY_HEADERS = [
  "X-Content-Type-Options",
  "Referrer-Policy",
  "X-Frame-Options",
  "Strict-Transport-Security",
  "Content-Security-Policy",
];

const HYGIENE_PATTERNS = [
  ["local-user-path", /(?:[A-Za-z]:\\Users\\[A-Za-z0-9_.-]+|\/Users\/[A-Za-z0-9_.-]+\/)/],
  ["anthropic-key", /\bsk-ant-[A-Za-z0-9_-]{16,}/],
  ["openai-key", /\bsk-proj-[A-Za-z0-9_-]{20,}/],
  ["github-token", /\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,})/],
  ["google-api-key", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["private-key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
];

export function readPngDimensions(filePath) {
  const fd = fs.openSync(filePath, "r");
  try {
    const buf = Buffer.alloc(24);
    const bytes = fs.readSync(fd, buf, 0, 24, 0);
    if (bytes < 24) return { ok: false, reason: "file smaller than 24 bytes" };
    if (!buf.subarray(0, 8).equals(PNG_MAGIC)) return { ok: false, reason: "invalid PNG magic bytes" };
    const chunkType = buf.toString("ascii", 12, 16);
    if (chunkType !== "IHDR") return { ok: false, reason: `expected IHDR chunk, got ${chunkType}` };
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    return { ok: true, width, height };
  } finally {
    fs.closeSync(fd);
  }
}

export function isValidZipArchive(filePath) {
  const st = fs.statSync(filePath);
  if (st.size < 64) return { ok: false, size: st.size, reason: "archive too small" };
  const fd = fs.openSync(filePath, "r");
  try {
    const buf = Buffer.alloc(4);
    fs.readSync(fd, buf, 0, 4, 0);
    if (!buf.equals(ZIP_MAGIC)) return { ok: false, size: st.size, reason: "missing PK\\x03\\x04 ZIP header" };
    return { ok: true, size: st.size };
  } finally {
    fs.closeSync(fd);
  }
}

export function parsePlayStoreTexte(raw) {
  const text = String(raw || "").replace(/\r\n/g, "\n");
  const appLine = text.match(/^APP:\s*(.+)$/m)?.[1]?.trim() || "";
  const privacyUrl = text.match(/^Datenschutz-URL:\s*(\S+)/m)?.[1]?.trim() || "";

  const section = (headerRe) => {
    const m = headerRe.exec(text);
    if (!m) return "";
    const start = m.index + m[0].length;
    const rest = text.slice(start);
    const next = rest.search(/\n(?:KURZBESCHREIBUNG|VOLLSTÄNDIGE BESCHREIBUNG|VERSIONSHINWEISE|APP:|Datenschutz-URL:)/);
    return (next >= 0 ? rest.slice(0, next) : rest).trim();
  };

  return {
    appLine,
    privacyUrl,
    shortDesc: section(/^KURZBESCHREIBUNG[^\n]*:\s*\n/m),
    fullDesc: section(/^VOLLSTÄNDIGE BESCHREIBUNG[^\n]*:\s*\n/m),
    releaseNotes: section(/^VERSIONSHINWEISE[^\n]*:\s*\n/m),
  };
}

export function verifyStaticSite(siteDir = SITE_DIR) {
  const findings = [];
  const add = (level, check, msg) => findings.push({ level, check, msg });

  if (!fs.existsSync(siteDir)) {
    return { status: "skipped", reason: "local-only directory not present", findings, metrics: {} };
  }

  for (const f of REQUIRED_SITE_FILES) {
    if (!fs.existsSync(path.join(siteDir, f))) {
      add("ERROR", "required-file", `missing ${f}`);
    }
  }

  const htmlFiles = fs.readdirSync(siteDir).filter((f) => f.endsWith(".html"));
  let totalScripts = 0;
  let totalLocalRefs = 0;

  for (const file of htmlFiles) {
    const raw = fs.readFileSync(path.join(siteDir, file), "utf8");

    // 1. Validate inline non-JSON-LD JS syntax
    for (const m of raw.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi)) {
      const attrs = m[1] || "";
      const body = m[2].trim();
      if (!body || /type=["']application\/ld\+json["']/i.test(attrs)) {
        if (body && /type=["']application\/ld\+json["']/i.test(attrs)) {
          try {
            JSON.parse(body);
          } catch (err) {
            add("ERROR", "json-ld", `${file}: invalid JSON-LD (${err.message})`);
          }
        }
        continue;
      }
      totalScripts++;
      try {
        new vm.Script(body, { filename: `${file}#inline-script` });
      } catch (err) {
        add("ERROR", "inline-js", `${file}: syntax error (${err.message})`);
      }
    }

    // 2. Check static HTML href/src links (strip <script> blocks so template strings like ${img} don't trigger)
    const stripped = raw.replace(/<script[\s\S]*?<\/script>/gi, "");
    for (const m of stripped.matchAll(/(?:href|src)=["']([^"'#?]+)["']/g)) {
      const ref = m[1].trim();
      if (!ref || /^(https?:|mailto:|tel:|data:|javascript:|blob:)/i.test(ref)) continue;
      if (ref.includes("${")) continue;
      totalLocalRefs++;
      const rel = ref.startsWith("/") ? ref.slice(1) : ref;
      if (!rel) continue;
      const candidates = [
        path.join(siteDir, rel),
        path.join(siteDir, `${rel}.html`),
        path.join(siteDir, rel, "index.html"),
      ];
      if (!candidates.some((c) => fs.existsSync(c))) {
        add("ERROR", "broken-link", `${file} -> ${ref}`);
      }
    }

    // 3. Hygiene check
    for (const [kind, re] of HYGIENE_PATTERNS) {
      if (re.test(raw)) add("ERROR", "hygiene", `${file}: matched ${kind}`);
    }
  }

  // 4. Web manifest
  const manifestPath = path.join(siteDir, "manifest.webmanifest");
  if (fs.existsSync(manifestPath)) {
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
      for (const icon of manifest.icons ?? []) {
        const rel = String(icon.src || "").replace(/^\/+/, "");
        if (!fs.existsSync(path.join(siteDir, rel))) {
          add("ERROR", "manifest-icon", `missing icon ${icon.src}`);
        }
      }
    } catch (err) {
      add("ERROR", "manifest-json", `invalid JSON (${err.message})`);
    }
  }

  // 5. Sitemap URLs
  const sitemapPath = path.join(siteDir, "sitemap.xml");
  let sitemapUrls = 0;
  if (fs.existsSync(sitemapPath)) {
    const sm = fs.readFileSync(sitemapPath, "utf8");
    if (!sm.includes("<urlset") || !sm.includes("</urlset>")) {
      add("ERROR", "sitemap-xml", "malformed <urlset>");
    }
    for (const m of sm.matchAll(/<(?:loc|image:loc)>https:\/\/nobis23-werkstatt\.netlify\.app\/([^<]*)<\/(?:loc|image:loc)>/g)) {
      sitemapUrls++;
      const rel = m[1];
      if (!rel) continue;
      if (![path.join(siteDir, rel), path.join(siteDir, `${rel}.html`)].some((c) => fs.existsSync(c))) {
        add("ERROR", "sitemap-target", `URL target missing locally: /${rel}`);
      }
    }
  }

  // 6. RSS feed anomalien.xml
  const rssPath = path.join(siteDir, "anomalien.xml");
  let rssItems = 0;
  if (fs.existsSync(rssPath)) {
    const rss = fs.readFileSync(rssPath, "utf8");
    const opens = (rss.match(/<item>/g) || []).length;
    const closes = (rss.match(/<\/item>/g) || []).length;
    rssItems = opens;
    if (!rss.includes("<rss") || !rss.includes("<channel>") || opens === 0 || opens !== closes) {
      add("ERROR", "rss-xml", `malformed anomalien.xml (open=${opens}, close=${closes})`);
    }
  }

  // 7. robots.txt
  const robotsPath = path.join(siteDir, "robots.txt");
  if (fs.existsSync(robotsPath)) {
    const robots = fs.readFileSync(robotsPath, "utf8");
    if (!/Sitemap:\s*https:\/\/\S+sitemap\.xml/i.test(robots)) {
      add("WARN", "robots", "Sitemap directive missing or unexpected");
    }
  }

  // 8. netlify.toml security headers & no SPA catch-all
  const netlifyPath = path.join(siteDir, "netlify.toml");
  if (fs.existsSync(netlifyPath)) {
    const toml = fs.readFileSync(netlifyPath, "utf8");
    for (const hdr of REQUIRED_SECURITY_HEADERS) {
      if (!toml.includes(hdr)) add("ERROR", "security-header", `netlify.toml missing ${hdr}`);
    }
    if (/from\s*=\s*["']\/\*["'][\s\S]{0,80}to\s*=\s*["']\/index\.html["']/m.test(toml)) {
      add("ERROR", "netlify-redirect", "SPA catch-all redirect would break robots.txt/sitemap.xml/404");
    }
  }

  const errors = findings.filter((f) => f.level === "ERROR").length;
  return {
    status: errors ? "fail" : "pass",
    findings,
    metrics: { htmlFiles: htmlFiles.length, inlineScripts: totalScripts, localRefsChecked: totalLocalRefs, sitemapUrls, rssItems },
  };
}

export function verifyPlayStoreBundles(playDir = PLAY_DIR, siteDir = SITE_DIR) {
  const findings = [];
  const add = (level, check, msg) => findings.push({ level, check, msg });

  if (!fs.existsSync(playDir)) {
    return { status: "skipped", reason: "local-only directory not present", findings, apps: [] };
  }

  const appDirs = fs.readdirSync(playDir, { withFileTypes: true }).filter((d) => d.isDirectory()).sort((a, b) => a.name.localeCompare(b.name));
  const apps = [];

  for (const dirEnt of appDirs) {
    const appDir = path.join(playDir, dirEnt.name);
    const files = fs.readdirSync(appDir);
    const summary = { dir: dirEnt.name, aabBytes: 0, screenshots: 0, shortDescLen: 0, fullDescLen: 0, releaseNotesLen: 0 };

    // AAB binary check
    const aabs = files.filter((f) => f.endsWith(".aab"));
    if (aabs.length !== 1) {
      add("ERROR", `${dirEnt.name}:aab`, `expected 1 .aab file, found ${aabs.length}`);
    } else {
      const z = isValidZipArchive(path.join(appDir, aabs[0]));
      summary.aabBytes = z.size;
      if (!z.ok) add("ERROR", `${dirEnt.name}:aab`, `${aabs[0]} invalid (${z.reason})`);
    }

    // Icon 512x512
    const icon = files.find((f) => /icon-512.*\.png$/i.test(f));
    if (!icon) add("ERROR", `${dirEnt.name}:icon`, "missing *icon-512*.png");
    else {
      const dim = readPngDimensions(path.join(appDir, icon));
      if (!dim.ok || dim.width !== 512 || dim.height !== 512) {
        add("ERROR", `${dirEnt.name}:icon`, `${icon} must be 512x512 PNG (got ${dim.ok ? `${dim.width}x${dim.height}` : dim.reason})`);
      }
    }

    // Feature graphic 1024x500
    const feature = files.find((f) => /feature-1024x500.*\.png$/i.test(f));
    if (!feature) add("ERROR", `${dirEnt.name}:feature`, "missing *feature-1024x500*.png");
    else {
      const dim = readPngDimensions(path.join(appDir, feature));
      if (!dim.ok || dim.width !== 1024 || dim.height !== 500) {
        add("ERROR", `${dirEnt.name}:feature`, `${feature} must be 1024x500 PNG (got ${dim.ok ? `${dim.width}x${dim.height}` : dim.reason})`);
      }
    }

    // Screenshots (>= 2 valid PNGs)
    const screens = files.filter((f) => /screen-.*\.png$/i.test(f));
    summary.screenshots = screens.length;
    if (screens.length < 2) add("ERROR", `${dirEnt.name}:screenshots`, `Play Store requires >= 2 screenshots (found ${screens.length})`);
    for (const s of screens) {
      const dim = readPngDimensions(path.join(appDir, s));
      if (!dim.ok) {
        add("ERROR", `${dirEnt.name}:screenshot`, `${s} invalid PNG (${dim.reason})`);
      } else {
        const minSide = Math.min(dim.width, dim.height);
        const maxSide = Math.max(dim.width, dim.height);
        if (minSide < 320 || maxSide > 3840) {
          add("ERROR", `${dirEnt.name}:screenshot`, `${s} ${dim.width}x${dim.height} outside Play Store 320..3840px bounds`);
        }
        if (maxSide / minSide > 2.2) {
          add("WARN", `${dirEnt.name}:screenshot`, `${s} aspect ratio ${(maxSide / minSide).toFixed(2)}:1 exceeds 2:1`);
        }
      }
    }

    // TEXTE.txt limits & privacy URL cross-reference
    const textePath = path.join(appDir, "TEXTE.txt");
    if (!fs.existsSync(textePath)) {
      add("ERROR", `${dirEnt.name}:texte`, "TEXTE.txt missing");
    } else {
      const raw = fs.readFileSync(textePath, "utf8");
      const meta = parsePlayStoreTexte(raw);
      summary.shortDescLen = meta.shortDesc.length;
      summary.fullDescLen = meta.fullDesc.length;
      summary.releaseNotesLen = meta.releaseNotes.length;

      if (!meta.appLine) add("ERROR", `${dirEnt.name}:texte`, "APP: header missing");
      if (!meta.shortDesc || meta.shortDesc.length > 80) {
        add("ERROR", `${dirEnt.name}:short-desc`, `Short description length ${meta.shortDesc.length} must be 1..80`);
      }
      if (!meta.fullDesc || meta.fullDesc.length > 4000) {
        add("ERROR", `${dirEnt.name}:full-desc`, `Full description length ${meta.fullDesc.length} must be 1..4000`);
      }
      if (!meta.releaseNotes || meta.releaseNotes.length > 500) {
        add("ERROR", `${dirEnt.name}:release-notes`, `Release notes length ${meta.releaseNotes.length} must be 1..500`);
      }
      if (!meta.privacyUrl) {
        add("ERROR", `${dirEnt.name}:privacy-url`, "Datenschutz-URL missing");
      } else if (fs.existsSync(siteDir)) {
        const m = meta.privacyUrl.match(/^https:\/\/nobis23-werkstatt\.netlify\.app\/(.+)$/);
        if (m) {
          const targetFile = path.join(siteDir, m[1]);
          if (!fs.existsSync(targetFile)) {
            add("ERROR", `${dirEnt.name}:privacy-sync`, `Privacy page ${m[1]} referenced in TEXTE.txt not found in apps/nobis23-werkstatt/`);
          }
        }
      }
      for (const [kind, re] of HYGIENE_PATTERNS) {
        if (re.test(raw)) add("ERROR", `${dirEnt.name}:hygiene`, `TEXTE.txt matched ${kind}`);
      }
    }

    apps.push(summary);
  }

  const errors = findings.filter((f) => f.level === "ERROR").length;
  return { status: errors ? "fail" : "pass", findings, apps };
}

export function verifyAllReleaseSurfaces({ siteDir = SITE_DIR, playDir = PLAY_DIR, strictPresent = false } = {}) {
  const site = verifyStaticSite(siteDir);
  const playStore = verifyPlayStoreBundles(playDir, siteDir);
  const skippedFail = strictPresent && (site.status === "skipped" || playStore.status === "skipped");
  const ok = site.status !== "fail" && playStore.status !== "fail" && !skippedFail;
  return { ok, site, playStore };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const asJson = process.argv.includes("--json");
  const strictPresent = process.argv.includes("--strict-present");
  const result = verifyAllReleaseSurfaces({ strictPresent });
  if (asJson) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`== NOBIS23 Werkstatt (${result.site.status.toUpperCase()})`);
    if (result.site.status === "skipped") console.log(`   ${result.site.reason}`);
    else console.log(`   HTML=${result.site.metrics.htmlFiles}, scripts=${result.site.metrics.inlineScripts}, localRefs=${result.site.metrics.localRefsChecked}, sitemap=${result.site.metrics.sitemapUrls}, rssItems=${result.site.metrics.rssItems}`);
    for (const f of result.site.findings) console.log(`   [${f.level}] ${f.check}: ${f.msg}`);

    console.log(`\n== Google Play Store Bundles (${result.playStore.status.toUpperCase()})`);
    if (result.playStore.status === "skipped") console.log(`   ${result.playStore.reason}`);
    else {
      for (const a of result.playStore.apps) {
        console.log(`   - ${a.dir}: AAB=${(a.aabBytes / (1024 * 1024)).toFixed(2)} MB, screens=${a.screenshots}, short=${a.shortDescLen}/80, full=${a.fullDescLen}/4000, notes=${a.releaseNotesLen}/500`);
      }
    }
    for (const f of result.playStore.findings) console.log(`   [${f.level}] ${f.check}: ${f.msg}`);
  }
  process.exit(result.ok ? 0 : 1);
}
