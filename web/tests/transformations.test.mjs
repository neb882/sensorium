// Transformations (FX-37), a page prototype: its own tests, beside the checks every prototype gets (prototype.test.mjs).
// - The crawl and the hue are held, whatever a profile asks.
// - The lattice of eyes never has more cells than `count`, and the eyes alive never pass it.
// - Two clips of one profile give the same pixels once eyes have grown (repeatable with memory).
// - One short, small clip (the owner's decision of 2026-12-03): 2 seconds of the test video's slide at 160 by 90 and 24
//   frames a second, at intensity 1 with every speed at its top, the eyes growing as fast as they can and the veins at
//   their widest and their narrowest, has no pixel
//   whose light crosses its own mean more than 6 times in a second. A crossing is counted as geometry.test.mjs counts
//   it: from under 0.95 of the pixel's mean to over 1.05 of it, or back (and at least 0.002 either side).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { speeds, cellsOf, RIPPLE, HELD_SWINGS, MAX_SWINGS, MAX_EYES } from '../effects/transformations.js';

const FPS = 24;
const MOST = 6;

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

test('the crawl is held so that no point swings more than 1.5 times a second, and the hue to 2 turns a second', () => {
  assert.ok(HELD_SWINGS <= MAX_SWINGS);
  assert.equal(speeds({ crawl: 0.03, hue: 0.1 }).crawl, 0.03, 'a slow crawl is left as it is');
  const top = speeds({ crawl: 0.2, hue: 1 });
  assert.ok(Math.abs(top.crawl - HELD_SWINGS * RIPPLE) < 1e-12, `the crawl at its top is held to ${top.crawl}`);
  assert.ok(top.swings <= HELD_SWINGS + 1e-12);
  assert.equal(speeds({ crawl: 0, hue: -5 }).hue, -MAX_SWINGS);
});

test('the lattice of eyes never has more cells than count', () => {
  for (const [w, h] of [[160, 90], [640, 360], [1920, 1080], [90, 160], [300, 300], [2000, 100]]) {
    for (let count = 1; count <= MAX_EYES; count++) {
      const { cols, rows, cells } = cellsOf(count, w, h);
      assert.ok(cols >= 1 && rows >= 1 && cells === cols * rows && cells <= count, `${count} at ${w} by ${h}: ${cols} by ${rows}`);
    }
  }
});

/** Draws the forest photograph, made `width` by `height`, through the module itself for `seconds` with `values`, and
 *  returns the most eyes alive at any frame, the cells, and the last frame's pixels. */
function eyesRun(page, width, height, values, seconds) {
  return page.evaluate(async ({ width, height, values, seconds, fps }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { readPhoto, frameAt } = await import('./lib/test-clip.js');
    const module = (await import('./effects/transformations.js')).default;
    const all = {};
    for (const p of module.params) all[p.name] = p.default;
    Object.assign(all, values);
    const photo = await readPhoto();
    const bytes = frameAt(photo, width, height, 'test-video', 0);
    const gpu = createGpu(document.createElement('canvas'));
    const input = gpu.create(width, height, 'rgba8');
    gpu.upload(input, width, height, bytes);
    const output = gpu.create(width, height, 'rgba32f');
    const instance = module.create(gpu, { width, height, seed: 7 });
    let most = 0;
    for (let i = 0; i <= seconds * fps; i++) {
      instance.apply({ input, output, values: all, info: { index: i, seconds: i / fps, repeat: false }, width, height });
      most = Math.max(most, instance.eyesAlive());
    }
    const pixels = Array.from(gpu.readFloats(output));
    instance.dispose();
    return { most, pixels };
  }, { width, height, values, seconds, fps: FPS });
}

test('the eyes alive never pass count, and two runs give the same pixels', async () => {
  const strong = { eyes: 1, veins: 1, sharpen: 1, grow: 0.5 };
  for (const count of [3, 12, 40]) {
    const got = await eyesRun(session.page, 320, 180, { ...strong, count, size: 0.04 }, 3);
    console.log(`# count ${count}: at most ${got.most} eyes alive`);
    assert.ok(got.most > 0, 'some eyes grow on the forest');
    assert.ok(got.most <= cellsOf(count, 320, 180).cells, `${got.most} eyes alive for count ${count}`);
  }
  const a = await eyesRun(session.page, 160, 90, { ...strong, count: 24 }, 2);
  const b = await eyesRun(session.page, 160, 90, { ...strong, count: 24 }, 2);
  assert.ok(a.most > 0);
  assert.ok(a.pixels.every((v, i) => v === b.pixels[i]), 'two runs of the same frames differ');
});

for (const width of [0.018, 0.006]) test(`one short, small clip at intensity 1, every speed at its top, veins ${width} wide: no pixel's light crosses its mean more than ${MOST} times in a second`, async () => {
  const got = await session.page.evaluate(async ({ fps, most, width: veinWidth }) => {
    const { readPhoto, frameAt } = await import('./lib/test-clip.js');
    const api = window.sensorium;
    const entry = api.effects.find((e) => e.name === 'transformations');
    const tops = { veins: 1, eyes: 1, sharpen: 1, grow: 0.5, count: 40, size: 0.03, width: veinWidth };
    for (const p of entry.params) if (['crawl', 'hue'].includes(p.name)) tops[p.name] = p.high;
    const curves = {};
    for (const [name, value] of Object.entries(tops)) {
      const p = entry.params.find((q) => q.name === name);
      curves[name] = p.strength ? [[0, p.default], [1, value]] : [[0, value]];
    }
    const profile = { format: 1, name: 'transformations-crossings', class: 'test', about: 'Made by a test.', effects: [{ effect: 'transformations', standing: 'guessed', source: 'For a test.', params: curves }] };
    const photo = await readPhoto();
    const linear = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const c = i / 255; linear[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
    const [width, height, frames] = [160, 90, 2 * fps];
    const n = width * height;
    const light = new Float32Array(n * frames);
    const clip = api.clip(profile, { allowFlicker: true, seeds: [7] });
    try {
      for (let i = 0; i < frames; i++) {
        const frame = new ImageData(new Uint8ClampedArray(frameAt(photo, width, height, 'test-video', i / fps)), width, height);
        const d = clip.frame(frame, 1, {}, { seconds: i / fps }).data;
        for (let k = 0; k < n; k++) light[i * n + k] = 0.2126 * linear[d[4 * k]] + 0.7152 * linear[d[4 * k + 1]] + 0.0722 * linear[d[4 * k + 2]];
      }
    } finally {
      clip.dispose();
    }
    let over = 0;
    let highest = 0;
    const times = new Int32Array(frames);
    for (let k = 0; k < n; k++) {
      let mean = 0;
      for (let i = 0; i < frames; i++) mean += light[i * n + k];
      mean /= frames;
      const reach = Math.max(0.002, 0.05 * mean);
      let side = 0;
      let count = 0;
      for (let i = 0; i < frames; i++) {
        const v = light[i * n + k];
        const now = v > mean + reach ? 1 : v < mean - reach ? -1 : 0;
        if (now !== 0 && now !== side) {
          if (side !== 0) times[count++] = i;
          side = now;
        }
      }
      let inSecond = 0;
      for (let a = 0, b = 0; b < count; b++) {
        while (times[b] - times[a] >= fps) a++;
        inSecond = Math.max(inSecond, b - a + 1);
      }
      highest = Math.max(highest, inSecond);
      if (inSecond > most) over++;
    }
    return { share: over / n, highest };
  }, { fps: FPS, most: MOST, width });
  console.log(`# ${got.highest} crossings a second at the worst pixel; share over ${got.share}`);
  assert.equal(got.share, 0, `${got.share} of the pixels cross their mean more than ${MOST} times in a second (the worst ${got.highest})`);
});

test('no console errors or failed requests while transformations was drawn', () => {
  assert.deepEqual(session.problems, []);
});
