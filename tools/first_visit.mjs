// Two tools for a first visit (PF-05).
//
//   node tools/first_visit.mjs --modules          writes the list of modules in web/first.js: run it after a module is added or taken away
//   node tools/first_visit.mjs [--web FOLDER] [--runs 2] [--width 390 --height 844] [--shots FOLDER]
//                                                  how long a first visit waits for the flash notice and the picture, on a slow line
//
// The measure serves the folder with gzip and HTTP/2, as the published page has them, to a browser whose line is slowed by the browser
// itself to 1.6 Mbit a second and 150 ms, and prints the seconds from the start of the load to the first paint, to the notice, to the
// first picture (`first.jpg`, or the opening video's first frame on the canvas), to the page being able to act, and to the video's frame on the canvas. The certificate is
// made on the spot, with openssl, which keeps the browser from storing files: one asked for twice is fetched twice, as it is not on
// the published page. With `--shots` it saves the page at the notice and once it can act.
import fs from 'node:fs';
import http2 from 'node:http2';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WEB = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');

/** Every module that `web/app.js` imports, and theirs, without `app.js` itself, as addresses from `web/`, sorted. An `import()` is not one: it is not needed at the start. */
export function moduleGraph(web = WEB) {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    const text = fs.readFileSync(path.join(web, file), 'utf8');
    for (const [, from] of text.matchAll(/^(?:import|export)\b(?:[^'";]*?\bfrom)?\s*['"](\.[^'"]+)['"]/gm)) visit(path.posix.join(path.posix.dirname(file), from));
  };
  visit('app.js');
  seen.delete('app.js');
  return [...seen].sort();
}

const LIST = /( {2}const MODULES = \[\n)[^\]]*( {2}\];\n)/;

/** The list in `web/first.js` now. */
export function listedModules(web = WEB) {
  return [...LIST.exec(fs.readFileSync(path.join(web, 'first.js'), 'utf8'))[0].matchAll(/'([^']+)'/g)].map(([, file]) => file);
}

function writeModules() {
  const file = path.join(WEB, 'first.js');
  const graph = moduleGraph();
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(LIST, (_, open, close) => `${open}${graph.map((name) => `    '${name}',\n`).join('')}${close}`));
  console.log(`web/first.js asks for ${graph.length} modules`);
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.flac': 'audio/flac' };

/** Serves `web` with gzip over HTTP/2, on a certificate made for it. */
export async function serveFast(web = WEB) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'sensorium-first-'));
  const [key, cert] = ['key.pem', 'cert.pem'].map((name) => path.join(folder, name));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2', '-subj', '/CN=localhost'], { stdio: 'ignore' });
  const server = http2.createSecureServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) });
  fs.rmSync(folder, { recursive: true });
  const kept = new Map();
  server.on('stream', (stream, headers) => {
    stream.on('error', () => {}); // the browser left
    const asked = decodeURIComponent(new URL(headers[':path'], 'https://localhost').pathname);
    const file = path.join(web, asked.endsWith('/') ? `${asked}index.html` : asked);
    if (!file.startsWith(web) || !fs.existsSync(file)) { stream.respond({ ':status': 404 }); stream.end(); return; }
    const type = TYPES[path.extname(file)] ?? 'application/octet-stream';
    const packed = /^(text|application\/json|image\/svg)/.test(type);
    if (!kept.has(file)) kept.set(file, packed ? zlib.gzipSync(fs.readFileSync(file)) : fs.readFileSync(file));
    stream.respond({ ':status': 200, 'content-type': type, 'cache-control': 'max-age=600', ...(packed ? { 'content-encoding': 'gzip' } : {}) });
    stream.end(kept.get(file));
  });
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const sessions = new Set();
  server.on('session', (session) => { sessions.add(session); session.on('close', () => sessions.delete(session)); });
  return { url: `https://localhost:${server.address().port}/`, close: () => { for (const session of sessions) session.destroy(); server.close(); } };
}

/** Slows a page's line to 1.6 Mbit a second each way, and 150 ms. */
export async function slowLine(page) {
  const client = await page.context().newCDPSession(page);
  await client.send('Network.enable');
  await client.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 1.6e6 / 8 });
  return client;
}

/** Notes on `window.__first` when the notice and a picture are first seen and when the page can act, looked at on every animation frame. */
function watch() {
  const first = window.__first = { notice: null, picture: null, ready: null, video: null };
  const seen = (id) => { const e = document.getElementById(id); return Boolean(e && e.getClientRects().length); };
  const step = () => {
    const now = performance.now() / 1000;
    if (first.notice === null && seen('flash-notice')) first.notice = now;
    const still = document.getElementById('first');
    if (first.picture === null && ((still?.complete && still.naturalWidth && seen('first')) || Number(document.getElementById('picture')?.dataset.unanswered) >= 1)) first.picture = now;
    if (first.ready === null && document.getElementById('status')?.dataset.state === 'ready') first.ready = now;
    if (first.video === null && Number(document.getElementById('picture')?.dataset.unanswered) >= 1) first.video = now;
    if (first.ready === null || first.picture === null || first.video === null) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

async function measure({ web, runs, width, height, shots }) {
  const { launch } = await import('../web/tests/support.mjs');
  const site = await serveFast(web);
  const browser = await launch();
  try {
    for (let run = 1; run <= runs; run++) {
      const context = await browser.newContext({ viewport: { width, height }, ignoreHTTPSErrors: true });
      const page = await context.newPage();
      await page.addInitScript(watch);
      await slowLine(page);
      await page.goto(site.url, { waitUntil: 'commit' });
      const shoot = async (name) => { if (shots && run === 1) await page.screenshot({ path: path.join(shots, `${width}x${height}-${name}.jpg`), type: 'jpeg', quality: 80 }); };
      await page.waitForFunction(() => window.__first.notice !== null && window.__first.picture !== null, null, { timeout: 60000 });
      await shoot('first');
      await page.waitForFunction(() => window.__first.ready !== null && window.__first.video !== null, null, { timeout: 60000 });
      await shoot('ready');
      const got = await page.evaluate(() => ({ paint: performance.getEntriesByName('first-contentful-paint')[0]?.startTime / 1000, ...window.__first }));
      console.log(`run ${run}, ${width} by ${height}: ${Object.entries(got).map(([name, at]) => `${name} ${at.toFixed(2)} s`).join(', ')}`);
      await context.close();
    }
  } finally {
    await browser.close();
    site.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const given = (name, other) => (args.includes(name) ? args[args.indexOf(name) + 1] : other);
  if (args.includes('--modules')) writeModules();
  else await measure({ web: path.resolve(given('--web', WEB)), runs: Number(given('--runs', 2)), width: Number(given('--width', 390)), height: Number(given('--height', 844)), shots: given('--shots', null) });
}
