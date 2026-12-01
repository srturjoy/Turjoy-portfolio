#!/usr/bin/env node
// Local static server that mimics Cloudflare Pages: extensionless URLs, 404.html, and the generated _headers file.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
const root = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'dist');
const port = Number(process.env.PORT || process.argv[2] || 8788);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
const rules = [];
if (existsSync(join(root, '_headers'))) {
  let cur = null;
  for (const line of readFileSync(join(root, '_headers'), 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    if (!/^\s/.test(line)) { cur = { path: line.trim(), h: [] }; rules.push(cur); }
    else { const i = line.indexOf(':'); cur.h.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]); }
  }
}
const match = (pat, p) => new RegExp('^' + pat.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$').test(p);
createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.length > 1 && p.endsWith('/')) { res.writeHead(308, { Location: p.slice(0, -1) }); return res.end(); }
  if (p.endsWith('.html')) { res.writeHead(308, { Location: p === '/index.html' ? '/' : p.slice(0, -5) }); return res.end(); }
  const redirects = existsSync(join(root, '_redirects')) ? readFileSync(join(root, '_redirects'), 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((l) => l.trim().split(/\s+/)) : [];
  const rd = redirects.find((r) => r[0] === p); if (rd) { res.writeHead(Number(rd[2] || 301), { Location: rd[1] }); return res.end(); }
  let f = normalize(join(root, p === '/' ? 'index.html' : p));
  if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
  let status = 200;
  if (!(existsSync(f) && statSync(f).isFile())) f = existsSync(f + '.html') ? f + '.html' : (status = 404, join(root, '404.html'));
  const h = { 'Content-Type': types[extname(f)] || 'application/octet-stream' };
  for (const r of rules) if (match(r.path, p)) for (const [k, v] of r.h) h[k] = k === 'Content-Security-Policy' ? v.replace('; upgrade-insecure-requests', '') : v; // http://localhost cannot be upgraded to https
  let data = readFileSync(f);
  if (/text|json|xml|svg|javascript/.test(h['Content-Type']) && /gzip/.test(req.headers['accept-encoding'] || '')) { data = gzipSync(data); h['Content-Encoding'] = 'gzip'; }
  res.writeHead(status, h); res.end(data);
}).listen(port, () => console.log(`Preview (Pages-like) at http://localhost:${port}`));
