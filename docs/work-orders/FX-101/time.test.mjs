// FX-101, for the builder alone: milliseconds a frame with after-images and without, in one page, at 640 by 360: with the eyes open, in the frame in
// which the lids begin, and while it shows. Not a test, and not kept.   node --test docs/work-orders/FX-101/time.test.mjs
import { test } from 'node:test'; import { serve, launch, openPage } from '../../../web/tests/support.mjs'; import { ready } from '../../../web/tests/pagetools.mjs';
import { Schedule, floorGap } from '../../../web/effects/blinks.js'; import { defaultSeed } from '../../../web/lib/seed.js';
const use = (effect, params) => ({ effect, standing: 'guessed', source: 't', params });
const B = use('blinks', { closed: [[0, 0], [0.1, 1]], every: [[0, 8]], uneven: [[0, 0]], close: [[0, 0.3]], shut: [[0, 5]], lids: [[0, 1]] });
const A = use('after-images', { amount: [[0, 0], [0.1, 1]], glow: [[0, 0], [0.1, 1]], stays: [[0, 2.5]], melt: [[0, 1]], parts: [[0, 1]] });
const make = (list) => ({ format: 1, name: 't', class: 'test', about: 't', effects: [B], closed: { light: 0.03, arrive: 1, effects: list } });
const s = new Schedule(defaultSeed(0, 'blinks')); const [, start] = s.event(6, 8, 0, floorGap(0.3, 5), -5.3);
test('time', async () => {
  const site = await serve(), browser = await launch(); const { page } = await openPage(browser, site); await ready(page);
  const r = await page.evaluate(async ({ a, b, start }) => {
    const W = 640, H = 360, d = new Uint8ClampedArray(W * H * 4).map((_, i) => i % 4 === 3 ? 255 : (i * 7) % 251); const pic = new ImageData(d, W, H);
    const one = window.sensorium.clip(a), two = window.sensorium.clip(b); const ts = { first: [[], []], during: [[], []], open: [[], []] };
    const go = (clip, sec) => { const t = performance.now(); clip.frame(pic, 1, {}, { seconds: sec }); return performance.now() - t; };
    for (let n = 0; n < 12; n++) for (const [name, sec] of [['open', start - 0.2], ['first', start + 0.02], ['during', start + 0.3 + 0.5], ['during', start + 0.3 + 1.1]]) { ts[name][0].push(go(one, sec + n * 0.001)); ts[name][1].push(go(two, sec + n * 0.001)); }
    return ts;
  }, { a: make([use('visual-noise', { amount: [[0, 0], [1, 0.1]] })]), b: make([use('visual-noise', { amount: [[0, 0], [1, 0.1]] }), A]), start });
  const med = (x) => x.sort((p, q) => p - q)[Math.floor(x.length / 2)].toFixed(1);
  for (const k of Object.keys(r)) console.log(k, 'without', med(r[k][0]), 'with', med(r[k][1]));
  await browser.close(); await site.close();
});
