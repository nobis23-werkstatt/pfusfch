import http from 'node:http';
import { renderLaunchpadHtml } from './render.mjs';
import { buildBufferCsv, buildFullLaunchpadSnapshot } from './campaigns.mjs';

const ALLOWED_HOSTS = new Set(['127.0.0.1', 'localhost']);

export function startLaunchpadServer({ port = 4324 } = {}) {
  const server = http.createServer((req, res) => {
    const rawHost = String(req.headers.host || '').split(':')[0];
    if (!ALLOWED_HOSTS.has(rawHost)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden host');
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
    if (url.pathname === '/api/snapshot') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(buildFullLaunchpadSnapshot(), null, 2));
      return;
    }

    if (url.pathname === '/buffer-schedule.csv') {
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="nobis23-buffer-schedule.csv"'
      });
      res.end(buildBufferCsv());
      return;
    }

    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderLaunchpadHtml());
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        port: typeof addr === 'object' && addr ? addr.port : port,
        server,
        url: `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : port}`
      });
    });
  });
}
