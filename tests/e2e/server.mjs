// Static server for tests/fixtures. Pages use http://localhost:4173; the same files on
// http://127.0.0.1:4173 act as a second origin. No CORS headers are sent on purpose.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../fixtures', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

createServer(async (request, response) => {
  try {
    const { pathname, searchParams } = new URL(request.url ?? '/', 'http://localhost');
    // /protected/ serves images/ only to requests made by the fixture pages (hotlink guard).
    const guarded = pathname.startsWith('/protected/');
    if (guarded && !request.headers.referer?.startsWith('http://localhost:4173/')) {
      response.writeHead(403, { 'content-type': 'text/plain' });
      response.end('Hotlinking is not allowed');
      return;
    }
    const path = guarded ? pathname.replace('/protected/', '/images/') : pathname;
    const file = normalize(join(root, decodeURIComponent(path)));
    if (!file.startsWith(root + sep)) throw new Error('outside the fixtures folder');
    const body = await readFile(file);
    // ?delay=ms holds the answer back, to keep a scan running.
    const delay = Number(searchParams.get('delay'));
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
    const headers = { 'content-type': types[extname(file)] ?? 'application/octet-stream' };
    // A delayed file is delayed every time, not served from the cache.
    if (delay > 0) headers['cache-control'] = 'no-store';
    response.writeHead(200, headers);
    response.end(body);
  } catch {
    response.writeHead(404, { 'content-type': 'text/plain' });
    response.end('Not found');
  }
}).listen(4173, '127.0.0.1');
