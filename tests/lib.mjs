// Shared helpers: a static server that applies vercel.json headers, and a tiny check runner.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const pub = path.join(root, process.env.PUBLIC || 'public');
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', json: 'application/json', xml: 'application/xml', txt: 'text/plain', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2', yml: 'text/yaml' };
const rules = JSON.parse(readFileSync(path.join(root, 'vercel.json'), 'utf8')).headers.map((r) => [new RegExp(`^${r.source}$`), r.headers]);

export function serve() {
  const server = http.createServer(async (req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = path.join(pub, url), status = 200;
    try { if ((await stat(file)).isDirectory()) { file = path.join(file, 'index.html'); await stat(file); } } catch { file = path.join(pub, '404.html'); status = 404; }
    for (const [re, hs] of rules) if (re.test(url)) for (const h of hs) res.setHeader(h.key, h.value);
    res.setHeader('Content-Type', TYPES[path.extname(file).slice(1)] || 'application/octet-stream');
    res.writeHead(status); res.end(await readFile(file));
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ base: `http://127.0.0.1:${server.address().port}`, close: () => { server.closeAllConnections(); server.close(); } })));
}

const require = createRequire(import.meta.url);
export function playwright() {
  try { return require('playwright'); } catch { return require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }
}

let failed = 0, passed = 0;
export function check(ok, name, detail = '') { if (ok) passed++; else { failed++; console.log(`FAIL ${name}${detail ? `: ${detail}` : ''}`); } return ok; }
export function finish(label) { console.log(`${label}: ${passed} passed, ${failed} failed`); process.exitCode = failed ? 1 : 0; }
export function watch(page, name) {
  page.on('console', (m) => { if (m.type() === 'error' && !page.allowErrors) check(false, `${name}: console error`, m.text()); });
  page.on('pageerror', (e) => check(false, `${name}: script error`, e.stack));
  page.on('requestfailed', (r) => { if (!page.allowErrors && r.failure()?.errorText !== 'net::ERR_ABORTED') check(false, `${name}: request failed`, r.url()); });
}
