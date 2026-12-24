// Counts the columns that `climbing-figures` lets go while their thing's middle is still in the frame, over 15 seconds of the
// page's own clip of a scene at 640 by 360 through the page's own follow, in versions 0 to 6 of the draft at once. The effect is
// alone, at `amount` 1. Its figures are in docs/reports/FX-94.md, "Round 3"; web/tests/climbing-figures.test.mjs holds the
// worst of them to 0 at 320 by 180.
//   node docs/reports/FX-94/hold.mjs [room|hillside] [shake 0 or 1] [grain in levels] [frames a second]
import { serve, launch, openPage } from '../../../web/tests/support.mjs';
import { ready } from '../../../web/tests/pagetools.mjs';

const [scene = 'room', shake = '0', grain = '0', rate = '24'] = process.argv.slice(2);
const site = await serve(), browser = await launch();
try {
  const { page } = await openPage(browser, site);
  page.setDefaultTimeout(900000);
  await ready(page);
  const { gone, columns } = await page.evaluate(async ({ scene, shake, grain, rate }) => {
    const [{ createGpu }, { createFollow }, clip, { default: module, seen }, { versionSeed }] = await Promise.all(
      ['./lib/gpu.js', './lib/follow.js', './lib/test-clip.js', './effects/climbing-figures.js', './lib/seed.js'].map((path) => import(path)));
    const { WIDTH: width, HEIGHT: height } = clip, photo = await clip.readPhoto(scene), versions = [0, 1, 2, 3, 4, 5, 6];
    const gpu = createGpu(document.createElement('canvas')), follow = createFollow(gpu), pass = gpu.pass;
    const [source, output] = [0, 1].map(() => gpu.acquire(width, height, 'rgba8'));
    // 5 is the entry's place in the draft, which its seed is made from.
    const of = versions.map((v) => module.create(gpu, { width, height, seed: versionSeed(v, 5, 'climbing-figures') }));
    gpu.pass = (one) => { if (one.uniforms?.uKinds === undefined) pass(one); };   // the places of the columns, and no drawing of them
    const [still, moving] = [0, 1].map(() => new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true }));
    const were = versions.map(() => new Map()), gone = versions.map(() => []), columns = versions.map(() => []);
    let n = 5;
    for (let i = 0; i < 15 * rate; i++) {
      const t = i / rate;
      let data = clip.makeFrame(photo, Math.floor(t * clip.FPS + 1e-6) % clip.FRAMES, []);
      if (shake || grain) {
        still.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
        moving.setTransform(1.06, 0, 0, 1.06, -0.03 * width + shake * (6 * Math.sin(2.1 * t) + 3 * Math.sin(7.3 * t)), -0.03 * height + shake * (5 * Math.sin(1.7 * t) + 2 * Math.sin(9.1 * t)));
        moving.drawImage(still.canvas, 0, 0);
        data = moving.getImageData(0, 0, width, height).data;
        for (let k = 0; k < data.length; k += 4) {
          n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
          for (let c = 0; c < 3; c++) data[k + c] += grain * ((n >>> 16) / 32768 - 1);
        }
      }
      gpu.upload(source, width, height, new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
      const info = { index: i, seconds: t };
      info.moved = { ...follow.at(source, width, height, info), speed: 0, cuts: 0 };
      versions.forEach((v) => {
        of[v].apply({ input: source, source, output, values: { amount: 1, size: 1, spill: 0, speed: 1 }, info, width, height });
        const now = new Map(seen.drawn.map((d) => [d.slot, { here: d.here, x: (d.foot.x + d.top.x) / 2, y: (d.foot.y + d.top.y) / 2 }]));
        columns[v].push(now.size);
        for (const [slot, d] of now) if (were[v].get(slot)?.here && !d.here && d.x > 0 && d.x < width && d.y > 0 && d.y < height) gone[v].push(`${t.toFixed(1)} s at ${Math.round(d.x)}`);
        were[v] = now;
      });
    }
    return { gone, columns: columns.map((c) => [c[0], Math.min(...c), c.at(-1)]) };
  }, { scene, shake: Number(shake), grain: Number(grain), rate: Number(rate) });
  console.log(`${scene}, shake ${shake}, grain ${grain}, ${rate} frames a second: let go ${gone.map((list) => list.length).join(' ')} in versions 0 to 6`);
  gone.forEach((list, v) => console.log(`  version ${v}: columns first ${columns[v][0]}, fewest ${columns[v][1]}, last ${columns[v][2]}${list.length ? `; let go ${list.join(', ')}` : ''}`));
} finally {
  await browser.close();
  await site.close();
}
