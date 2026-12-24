// Draws the lists of a JSON file with trial.html in one Chromium: node run.mjs JOBS.json WORKTREE PHOTOS OUT
// JOBS is [{ out, photo, t, list: [insect, ...], time }], `time` being how often to draw it to time it; PHOTOS holds room.png and hillside.png at 1280 by 720 (measure.py writes them).
import http from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
const [jobsFile, worktree, photos, out] = process.argv.slice(2);
const { chromium } = createRequire(path.join(worktree, 'package.json'))('playwright');
const here = path.dirname(new URL(import.meta.url).pathname);
const type = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png' };
const server = http.createServer(async (q, r) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  const file = p.startsWith('/web/') ? path.join(worktree, p) : p.startsWith('/photo/') ? path.join(photos, p.slice(7)) : path.join(here, p);
  try { const b = await readFile(file); r.writeHead(200, { 'content-type': type[path.extname(file)] ?? 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
}).listen(0);
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('page error', e.message));
  page.on('console', (m) => m.type() === 'error' && console.log('console', m.text()));
  await page.goto(`http://127.0.0.1:${server.address().port}/trial.html`);
  await page.waitForFunction(() => window.ready, null, { timeout: 30000 });
  for (const job of JSON.parse(await readFile(jobsFile, 'utf8'))) {
    if (job.time) {
      const got = await page.evaluate(([n, o, t, k]) => window.time(n, o, t, k), [job.photo, job.list[0], job.t, job.time]);
      console.log(job.out, 'drawing', got.each.toFixed(1), 'ms, script', got.script.toFixed(3), 'ms');
      continue;
    }
    const from = Date.now();
    const got = await page.evaluate(([n, l, t]) => window.shot(n, l, t), [job.photo, job.list, job.t]);
    await writeFile(path.join(out, job.out), Buffer.from(got.url.split(',')[1], 'base64'));
    if (process.env.SAY) console.log(job.out, Date.now() - from, 'ms', JSON.stringify(got.said.map((s) => ({ rich: +s.rich.toFixed(3), x: Math.round(s.x), y: Math.round(s.y), key: s.key.map((v) => +v.toFixed(2)), light: s.light.map((v) => +v.toFixed(2)) }))));
  }
} finally { await browser.close(); server.close(); }
