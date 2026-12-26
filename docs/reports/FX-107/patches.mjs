// FX-107, step 3 (check 4): do the figures that stand lie together, and does any pixel jump as `amount` rises?
//   node docs/reports/FX-107/patches.mjs MODULE.js [neighbours|steps]
// MODULE.js is a surface-geometry.js to serve in place of the page's. A plain wall of 120, the LSD draft's values at 1 with `texture` 0, 480 by 270.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const { launch, serve, openPage } = await import(`${ROOT}/web/tests/support.mjs`);
const { ready } = await import(`${ROOT}/web/tests/pagetools.mjs`);
const [file, what = 'neighbours'] = process.argv.slice(2);
const PROBE = `
  { Tile one_ = tileOf(on_, l.kind); vec2 own_ = figure(l, one_); int near_ = 0; bool out_ = l.small || own_.x < 1.0;
    for (int k = 0; k < int(one_.sides); k++) {
      float a_ = one_.way + 2.0 * PI * float(k) / one_.sides;
      Tile next_ = tileOf(one_.middle + 1.02 * one_.off * vec2(cos(a_), sin(a_)), l.kind);
      if (roomOf(l, next_) <= 0.008 || drawnBy(l, next_) < 1.0) out_ = true;
      if (figure(l, next_).y > 0.5) near_++;
    }
    outColour = vec4(floor(one_.middle * 64.0 + 0.5), float(l.cell.x + 50) + 100.0 * float(l.cell.y + 50), own_.y <= 0.5 ? -1.0 : out_ ? 100.0 : float(near_)); return; }`;
const text = fs.readFileSync(file, 'utf8');
const made = what === 'steps' ? text : text.replace(/laidAt\(p, stand\.g[^;]*;/, (whole) => `${whole}\n${PROBE}\n`);
const site = await serve();
const browser = await launch();
try {
  const { page } = await openPage(browser, site);
  page.setDefaultTimeout(600000);
  await ready(page);
  await page.route('**/effects/surface-geometry-tried.js', (route) => route.fulfill({ contentType: 'text/javascript', body: made }));
  const got = await page.evaluate(async (what) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { versionSeed } = await import('./lib/seed.js');
    const module = (await import('./effects/surface-geometry-tried.js')).default;
    const gpu = createGpu(document.createElement('canvas')), [width, height] = [480, 270];
    const source = gpu.acquire(width, height, 'rgba8'), output = gpu.acquire(width, height, what === 'steps' ? 'rgba8' : 'rgba32f');
    gpu.upload(source, width, height, new Uint8Array(width * height * 4).map((_, k) => (k % 4 === 3 ? 255 : 120)));
    const values = { size: 0.062, line: 0.0022, depth: 0, tone: 0.45, edge: 1.4, tint: 0.45, speed: 1, texture: 0, ceiling: 0.85, adapt: 1, lift: 0 };
    const at = (instance, amount) => instance.apply({ input: source, output, values: { ...values, amount }, info: { seconds: 14 }, width, height });
    if (what === 'steps') {
      const instance = module.create(gpu, { width, height, seed: versionSeed(0, 4, 'surface-geometry') });
      let last = null, most = 0, where = 0;
      for (let i = 0; i <= 200; i++) {
        at(instance, i / 200);
        const now = gpu.readback(output).slice();
        if (last) for (let k = 0; k < now.length; k++) { const d = Math.abs(now[k] - last[k]); if (d > most) { most = d; where = i / 200; } }
        last = now;
      }
      return `the largest step of a pixel over 200 steps of amount: ${most} levels, at ${where}`;
    }
    const lines = [];
    for (const amount of [0.3, 0.5, 0.7]) {
      const near = {}; let bare = 0, least = Infinity;
      for (let version = 0; version < 40; version++) {
        const instance = module.create(gpu, { width, height, seed: versionSeed(version, 4, 'surface-geometry') });
        at(instance, amount);
        const out = gpu.readFloats(output), found = new Map();
        for (let y = 1; y < height; y += 3) for (let x = 1; x < width; x += 3) {
          const k = (y * width + x) * 4;
          if (out[k + 3] >= 0) found.set(`${out[k]},${out[k + 1]},${out[k + 2]}`, out[k + 3]);
        }
        for (const n of found.values()) near[n] = (near[n] ?? 0) + 1;
        if (!found.size) bare++;
        least = Math.min(least, found.size);
        instance.dispose();
      }
      lines.push(`amount ${amount}: figures by how many neighbours stand ${JSON.stringify(near)} (100: at a border or a front, left out); ${bare} of 40 versions with none, the least ${least}`);
    }
    return lines.join('\n');
  }, what);
  console.log(got);
} finally {
  await browser.close();
  await site.close();
}
