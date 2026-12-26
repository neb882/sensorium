// FX-107, step 1: how strong the coloured edges of the scene's own things are near the border, by `spread` at 1.
//   node docs/reports/FX-107/edges.mjs OLD.json NEW.json 0.012,0.010,0.008
// Version 0 at intensity 1, 15 seconds, 960 by 540, every effect with the seed it has in OLD. In the outer third (over 2/3 of the way to a corner)
// it reads the chroma (largest channel less smallest) of the pixels at the scene's own strong edges (a step of 60 levels in 6 pixels of the picture),
// with `drifting` at 0 in every case, so that the edges stay where the picture has them, and the same with no fringe.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const { launch, serve, openPage } = await import(`${ROOT}/web/tests/support.mjs`);
const { ready } = await import(`${ROOT}/web/tests/pagetools.mjs`);
const [old, made] = process.argv.slice(2, 4).map((file) => JSON.parse(fs.readFileSync(file, 'utf8')));
const order = old.effects.map((use) => use.effect);
const site = await serve();
const browser = await launch();
try {
  const { page } = await openPage(browser, site);
  page.setDefaultTimeout(600000);
  await ready(page);
  const pictures = ['hillside', 'room', 'dream/street'].map((name) => [name, `data:image/jpeg;base64,${fs.readFileSync(`${ROOT}/web/scenes/${name}.jpg`).toString('base64')}`]);
  const cases = [['before', old, null], ...(process.argv[4] ?? '0.012').split(',').map((v) => [`after, ${v}`, made, Number(v)])];
  for (const [name, url] of pictures) for (const [label, profile, spread] of cases) {
    const got = await page.evaluate(async ({ url, profile, spread, order }) => {
      const { versionSeed } = await import('./lib/seed.js');
      const image = new Image(); image.src = url; await image.decode();
      const [W, H] = [960, 540];
      const g = new OffscreenCanvas(W, H).getContext('2d'); g.imageSmoothingQuality = 'high';
      const s = Math.max(W / image.width, H / image.height);
      g.drawImage(image, (W - image.width * s) / 2, (H - image.height * s) / 2, image.width * s, image.height * s);
      const own = g.getImageData(0, 0, W, H);
      const seeds = profile.effects.map((use) => versionSeed(0, order.indexOf(use.effect), use.effect));
      const draw = async (value) => {
        const p = structuredClone(profile), use = p.effects.find((one) => one.effect === 'chromatic-aberration');
        if (value !== null) use.params.spread.curve.at(-1)[1] = value;
        p.effects.find((one) => one.effect === 'drifting').params.amount = [[0, 0]];
        if (value === 0) use.params.spread.curve = [[0, 0]];
        return (await window.sensorium.render(own, p, 1, {}, { allowFlicker: true, seconds: 15, version: 0, seeds })).data;
      };
      const [with_, none] = [await draw(spread), await draw(0)];
      const chroma = (d, k) => Math.max(d[k], d[k + 1], d[k + 2]) - Math.min(d[k], d[k + 1], d[k + 2]);
      const luma = (x, y) => { const k = (y * W + x) * 4; return 0.3 * own.data[k] + 0.6 * own.data[k + 1] + 0.1 * own.data[k + 2]; };
      let sum = 0, strong = 0, bare = 0, n = 0;
      for (let y = 6; y < H - 6; y++) for (let x = 6; x < W - 6; x++) {
        if (Math.hypot(x - 479.5, y - 269.5) / Math.hypot(479.5, 269.5) < 2 / 3) continue;
        if (Math.hypot(luma(x + 3, y) - luma(x - 3, y), luma(x, y + 3) - luma(x, y - 3)) < 60) continue;
        const k = (y * W + x) * 4, now = chroma(with_, k);
        n++; sum += now; bare += chroma(none, k); strong += now > 150;
      }
      return { mean: sum / n, bare: bare / n, strong: strong / n, n };
    }, { url, profile, spread, order });
console.log(`${name}, ${label}: chroma at the scene's edges ${got.mean.toFixed(1)} (${got.bare.toFixed(1)} with no fringe), over 150 in ${(100 * got.strong).toFixed(1)} percent of ${got.n} pixels`);
  }
} finally {
  await browser.close();
  await site.close();
}
