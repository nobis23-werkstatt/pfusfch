import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");
const distDir = resolve(rootDir, "dist");
const ssrEntryUrl = pathToFileURL(resolve(rootDir, "dist-ssr/prerender-entry.js")).href;

const STATIC_DIRS = ["audio", "css", "fonts", "img", "video"];
const STATIC_FILES = [
  "_headers",
  "_redirects",
  "404.html",
  "anomalien.html",
  "anomalien.xml",
  "apple-touch-icon.png",
  "datenschutz.html",
  "f3b8c2a91d4e47a6b05c7e2d9a1f6b38.txt",
  "favicon-32.png",
  "favicon.ico",
  "favicon.svg",
  "google2f92cfe64588b2b1.html",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "impressum.html",
  "kitchen-buecher.html",
  "llms.txt",
  "manifest.webmanifest",
  "og-image.png",
  "plugins.html",
  "portal-gun.html",
  "privacy-agyhq.html",
  "privacy-kesselmass.html",
  "privacy-oracle2035.html",
  "privacy-orbitpuls.html",
  "privacy-taktwerk.html",
  "privacy-wonder-engine.html",
  "robots.txt",
  "sitemap.xml",
  "terms-agyhq.html",
  "terms-oracle2035.html",
];

async function run() {
  const { renderRoute, ROUTES_TO_PRERENDER } = await import(ssrEntryUrl);

  for (const route of ROUTES_TO_PRERENDER) {
    const relHtml = route === "/" ? "index.html" : `${route.replace(/^\//, "")}/index.html`;
    const targetPath = join(distDir, relHtml);
    if (!existsSync(targetPath)) continue;

    let html = readFileSync(targetPath, "utf8");
    const { appHtml, headHtml } = renderRoute(route);

    html = html.replace("<!--SEO_HEAD-->", headHtml);
    html = html.replace('<div id="root"></div>', `<div id="root">${appHtml}</div>`);
    mkdirSync(dirname(targetPath), { recursive: true });
    writeFileSync(targetPath, html, "utf8");
  }

  for (const dir of STATIC_DIRS) {
    const src = join(rootDir, dir);
    if (existsSync(src)) {
      cpSync(src, join(distDir, dir), { recursive: true });
    }
  }

  for (const file of STATIC_FILES) {
    const src = join(rootDir, file);
    if (existsSync(src)) {
      cpSync(src, join(distDir, file));
    }
  }

  // Also preserve any additional privacy-*.html or terms-*.html automatically
  for (const entry of readdirSync(rootDir)) {
    if (/^(privacy|terms)-.*\.html$/i.test(entry)) {
      cpSync(join(rootDir, entry), join(distDir, entry));
    }
  }

  rmSync(resolve(rootDir, "dist-ssr"), { recursive: true, force: true });
  console.log(`[finalize-build] Pre-rendered ${ROUTES_TO_PRERENDER.length} routes & copied static Werkstatt assets into dist/.`);
}

run().catch((err) => {
  console.error("[finalize-build] Failed:", err);
  process.exit(1);
});
