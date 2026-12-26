// FX-107, checks 1 and 2: how far red and blue lie apart on the lines the draft draws, at a bar's edges and in thin dark trunks.
//   node docs/reports/FX-107/fringes.mjs before=FILE.json after=FILE.json [--versions 0-3]
// Each file is a list of the LSD draft, drawn with the page's code as it stands, at intensity 1, 15 seconds, 960 by 540. All pictures are made here.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const { launch, serve, openPage } = await import(`${ROOT}/web/tests/support.mjs`);
const { ready } = await import(`${ROOT}/web/tests/pagetools.mjs`);
const args = process.argv.slice(2);
const last = Number((args[args.indexOf('--versions') + 1] ?? '').split('-')[1] ?? 3);
const files = args.filter((a) => a.includes('=')).map((a) => a.split('='));
const site = await serve();
const browser = await launch();
try {
  const { page } = await openPage(browser, site);
  page.setDefaultTimeout(600000);
  await ready(page);
  for (const [name, file] of files) {
    const profile = JSON.parse(fs.readFileSync(file, 'utf8'));
    const got = await page.evaluate(async ({ profile, last }) => {
      const [W, H, SECOND] = [960, 540, 15];
      const make = (at) => { const d = new Uint8ClampedArray(W * H * 4); let h = 12345; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { h = (Math.imul(h ^ (h >>> 15), 2246822519) + 3266489917) >>> 0; const v = at(x, y, (h & 0xffff) / 32768 - 1); d.set([v, v, v, 255], (y * W + x) * 4); } return new ImageData(d, W, H); };
      const draw = async (image, version) => (await window.sensorium.render(image, profile, 1, {}, { allowFlicker: true, seconds: SECOND, version })).data;
      const away = (x, y) => Math.hypot(x - 479.5, y - 269.5) / Math.hypot(479.5, 269.5);
      // The pixels of the lines: green, which no fringe moves, stands 6 levels or more from its mean over 15 by 15.
      const lines = (d) => {
        const sums = new Float64Array((W + 1) * (H + 1));
        for (let y = 0; y < H; y++) for (let x = 0, row = 0; x < W; x++) { row += d[(y * W + x) * 4 + 1]; sums[(y + 1) * (W + 1) + x + 1] = sums[y * (W + 1) + x + 1] + row; }
        let n = 0, apart = 0;
        for (let y = 8; y < H - 8; y++) for (let x = 8; x < W - 8; x++) {
          if (away(x, y) < 2 / 3) continue;
          const mean = (sums[(y + 8) * (W + 1) + x + 8] - sums[(y - 7) * (W + 1) + x + 8] - sums[(y + 8) * (W + 1) + x - 7] + sums[(y - 7) * (W + 1) + x - 7]) / 225, k = (y * W + x) * 4;
          if (Math.abs(d[k + 1] - mean) < 6) continue;
          n++; apart += Math.abs(d[k] - d[k + 2]);
        }
        return [apart / n, n];
      };
      const out = { flat: lines(await draw(make(() => 120), 0)), grained: lines(await draw(make((x, y, n) => 120 + 20 * n), 0)), bar: [], trunks: {} };
      const bars = await draw(make((x) => (x >= 60 && x < 100) || (x >= 860 && x < 900) ? 10 : 235), 0);
      for (const [from, to] of [[30, 80], [80, 130], [830, 880], [880, 930]]) {
        // Where each channel crosses half way between the two sides, the middle of the rows.
        const at = (c) => { const all = []; for (let y = 60; y < H - 60; y++) { const v = (x) => bars[(y * W + x) * 4 + c]; const half = (v(from) + v(to)) / 2; for (let x = from; x < to; x++) if ((v(x) - half) * (v(x + 1) - half) <= 0 && v(x) !== v(x + 1)) { all.push(x + (half - v(x)) / (v(x + 1) - v(x))); break; } } return all.sort((a, b) => a - b)[all.length >> 1]; };
        out.bar.push(Math.abs(at(0) - at(2)));
      }
      for (const wide of [4, 6, 8]) {
        const found = { left: [], right: [] };
        const lefts = [40, 90, 140], rights = [812, 862, 912];
        const image = make((x) => ([...lefts, ...rights].some((s) => x >= s && x < s + wide) ? 20 : 230));
        for (let version = 0; version <= last; version++) {
          const d = await draw(image, version);
          for (const [side, starts] of [['left', lefts], ['right', rights]]) {
            let n = 0, sum = 0;
            for (const s of starts) for (let y = 60; y < H - 60; y++) for (let x = Math.max(0, s - 24); x < Math.min(W, s + wide + 24); x++) {
              const k = (y * W + x) * 4;
              if (d[k + 1] > 110) continue;   // the trunk is where green, which stays, is dark
              n++; sum += Math.max(d[k], d[k + 1], d[k + 2]) - Math.min(d[k], d[k + 1], d[k + 2]);
            }
            found[side].push(n ? sum / n : NaN);
          }
        }
        out.trunks[wide] = Object.fromEntries(Object.entries(found).map(([side, all]) => [side, all.reduce((a, b) => a + b, 0) / all.length]));
      }
      return out;
    }, { profile, last });
    console.log(`${name}: |red - blue| on the lines, flat ${got.flat[0].toFixed(2)} (${got.flat[1]} pixels), grained ${got.grained[0].toFixed(2)} (${got.grained[1]}); the bar's edges apart ${got.bar.map((v) => v.toFixed(1)).join(', ')}; trunks ${Object.entries(got.trunks).map(([w, t]) => `${w}: ${t.left.toFixed(1)} left ${t.right.toFixed(1)} right`).join('; ')}`);
  }
} finally {
  await browser.close();
  await site.close();
}
