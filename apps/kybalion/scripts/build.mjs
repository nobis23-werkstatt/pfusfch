// Zero-dependency build: src/ -> dist/, fingerprinted assets, generated Netlify headers, self-check.
// Any problem is an error (exit 1); the build never passes with a warning left over.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src'), dist = join(root, 'dist');
/* The public address, used for canonical and OpenGraph URLs. Override per deploy: SITE_URL=https://kybalion.nobis23.com */
const SITE_URL = (process.env.SITE_URL || 'https://kybalion.nobis23.com').trim().replace(/\/+$/, '');

const problems = [];
const need = (ok, msg) => { if (!ok) problems.push(msg); };
/* a value pasted from a chat often arrives as [text](url); that would land verbatim in canonical and OG tags */
need(/^https:\/\/[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d+)?$/i.test(SITE_URL), `SITE_URL is not a plain https origin: "${SITE_URL}"`);
const hash = (buf, len = 10) => createHash('sha256').update(buf).digest('hex').slice(0, len);
const read = (f) => readFileSync(join(src, f), 'utf8');

/* 1. the script must parse before anything is written */
execFileSync(process.execPath, ['--check', join(src, 'main.js')], { stdio: 'inherit' });

rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'assets'), { recursive: true });

/* 2. fingerprint CSS and JS so they can be cached for a year and still update instantly */
let css = read('style.css');
const js = read('main.js');
css = css.replaceAll('./fonts/', '../fonts/'); /* the stylesheet moves one folder down */
const cssName = `assets/style.${hash(css)}.css`, jsName = `assets/main.${hash(js)}.js`;
writeFileSync(join(dist, cssName), css);
writeFileSync(join(dist, jsName), js);

/* 3. the page */
let html = read('index.html');
need(html.includes('href="./style.css"') && html.includes('src="./main.js"'), 'index.html: asset references not found');
html = html.replace('href="./style.css"', `href="./${cssName}"`).replace('src="./main.js"', `src="./${jsName}"`).replaceAll('%SITE_URL%', SITE_URL);
need(!html.includes('%SITE_URL%'), 'index.html: placeholder left over');
writeFileSync(join(dist, 'index.html'), html);

/* 4. static files */
for (const f of ['fonts', 'favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'og-image.png']) {
  need(existsSync(join(src, f)), `missing source file: ${f}`);
  if (existsSync(join(src, f))) cpSync(join(src, f), join(dist, f), { recursive: true });
}
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE_URL}/</loc></url>\n</urlset>\n`);

/* 5. headers: a strict CSP. The one inline script is allowed by its hash, computed here so it can never drift. */
const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
const csp = [
  "default-src 'self'", `script-src 'self' ${inline.join(' ')}`.trim(), "style-src 'self'", "font-src 'self'",
  "img-src 'self' data:", "connect-src 'self'", "media-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'none'", "frame-ancestors 'self' https://nobis23.com https://*.nobis23.com"
].join('; ');
writeFileSync(join(dist, '_headers'), `/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()
  Strict-Transport-Security: max-age=31536000; includeSubDomains

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/fonts/*
  Cache-Control: public, max-age=31536000, immutable
`);

/* 6. self-check */
const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
need(ids.size === [...html.matchAll(/\sid="([^"]+)"/g)].length, 'index.html: duplicate id');
for (const [, ref] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
  if (ref.startsWith('#')) need(ids.has(ref.slice(1)), `anchor without target: ${ref}`);
  else if (ref.startsWith('./')) need(existsSync(join(dist, ref.slice(2))), `file not in dist: ${ref}`);
  else need(/^https:\/\//.test(ref), `unexpected reference: ${ref}`);
}
for (const [, id] of js.matchAll(/(?:\$|stage)\('([\w-]+)'/g)) need(ids.has(id), `main.js asks for #${id}, which the page does not have`);
for (const [, a] of html.matchAll(/aria-labelledby="([^"]+)"/g)) need(ids.has(a), `aria-labelledby without target: ${a}`);
for (const [, f] of css.matchAll(/url\("\.\.\/([^"]+)"\)/g)) need(existsSync(join(dist, f)), `stylesheet points to a missing file: ${f}`);
need(!/https?:\/\/(fonts\.googleapis|fonts\.gstatic|api\.fontshare|cdn\.fontshare)/.test(html + css + js), 'third-party font host referenced: fonts must stay self-hosted');
need(!/style="/.test(html), 'inline style attribute found: the CSP forbids it');
for (const tag of ['og:title', 'og:description', 'og:image', 'og:url']) need(html.includes(`property="${tag}"`), `missing meta: ${tag}`);

if (problems.length) {
  console.error('Build failed:\n' + problems.map((p) => '  - ' + p).join('\n'));
  process.exit(1);
}
const kb = (f) => (statSync(join(dist, f)).size / 1024).toFixed(1).padStart(6) + ' kB  ' + f;
console.log(['index.html', cssName, jsName, 'fonts/boska-500.woff2', 'fonts/geist-latin.woff2', 'og-image.png'].map(kb).join('\n'));
console.log(`\nBuilt dist/ for ${SITE_URL} — 0 warnings, 0 errors.`);
