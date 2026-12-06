// Tiny static preview server, no dependencies: `npm run dev` serves src/, `npm run preview` serves dist/.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = join(dirname(fileURLToPath(import.meta.url)), '..', process.argv[2] || 'dist');
const port = +(process.env.PORT || 4173);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8' };

/* apply the global block of a Netlify _headers file, so the preview runs under the same CSP as production */
const extra = {};
try {
  const block = readFileSync(join(base, '_headers'), 'utf8').split(/\n\s*\n/)[0].split('\n').slice(1);
  for (const line of block) { const i = line.indexOf(':'); if (i > 0) extra[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
  delete extra['Strict-Transport-Security']; /* plain http on localhost */
} catch { /* src/ has no _headers */ }

createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(base, path));
  if (file !== base && !file.startsWith(base + sep)) { res.writeHead(403).end(); return; } /* never serve outside the folder */
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store', ...extra }).end(body);
  } catch { res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/  (${base})`));
