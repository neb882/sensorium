// The follow (FX-45, web/lib/follow.js): how far the scene has moved on the screen, summed over a clip.
// - In Node, `stepBetween`: two copies of one picture give exactly { x: 0, y: 0, cut: false }, a zero being +0; a flat grey
//   picture, a black one and one under 16 small pixels the same; the forest upside down is a cut.
// - Through the page, on windows of 960 by 540 cut from docs/images/forest.png made 1920 by 1080 in the page's canvas, at
//   1/24 of a second a frame: windows moving by (3, 1), (12, 5) and (30, 12) a frame give a total within 2 pixels each way
//   of the truth after twelve frames (a window that moves by (a, b) moves the scene by (-a, -b)); the same window with a
//   seeded noise of about 2 levels for 60 frames stays under 1 pixel; with a third of the frame covered by a block moving
//   the other way the total is within 3 pixels of the scene's; a redraw returns the same answer, a frame out of order and
//   one 0.3 seconds after the last give a step of 0, and two runs of the same frames give equal totals.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, readPng, ROOT } from './support.mjs';
import { ready } from './pagetools.mjs';
import { stepBetween } from '../lib/follow.js';

const FOREST = path.join(ROOT, 'docs', 'images', 'forest.png');

/** The forest's small picture of light, box-averaged over 4 pixels: { w, h, lum } with rows from the top. */
function forestSmall() {
  const { width, height, rgb } = readPng(FOREST);
  const lin = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  const box = 4;
  const w = Math.ceil(width / box);
  const h = Math.ceil(height / box);
  const lum = new Float64Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      let n = 0;
      for (let j = 0; j < box; j++) {
        for (let i = 0; i < box; i++) {
          const X = x * box + i;
          const Y = y * box + j;
          if (X >= width || Y >= height) continue;
          const k = 3 * (Y * width + X);
          sum += 0.2126 * lin(rgb[k]) + 0.7152 * lin(rgb[k + 1]) + 0.0722 * lin(rgb[k + 2]);
          n++;
        }
      }
      lum[y * w + x] = sum / n;
    }
  }
  return { w, h, lum };
}

test('stepBetween: two copies of one picture give exactly no step, and so do a flat, a black and a tiny picture', () => {
  const forest = forestSmall();
  const same = stepBetween(forest, { ...forest, lum: Float64Array.from(forest.lum) });
  assert.deepEqual(same, { x: 0, y: 0, cut: false });
  assert.ok(Object.is(same.x, 0) && Object.is(same.y, 0), 'a zero is +0');
  const grey = { w: 160, h: 90, lum: new Float64Array(160 * 90).fill(0.2) };
  assert.deepEqual(stepBetween(grey, { ...grey, lum: Float64Array.from(grey.lum) }), { x: 0, y: 0, cut: false });
  const black = { w: 160, h: 90, lum: new Float64Array(160 * 90) };
  const fromBlack = stepBetween(black, forest);
  assert.deepEqual(fromBlack, { x: 0, y: 0, cut: false });
  const tiny = { w: 15, h: 40, lum: Float64Array.from({ length: 600 }, (_, i) => (i * 37) % 11 / 11) };
  assert.deepEqual(stepBetween(tiny, { ...tiny, lum: tiny.lum.map((v, i) => tiny.lum[(i + 1) % 600]) }), { x: 0, y: 0, cut: false });
});

test('stepBetween: another picture (the forest upside down) is a cut, with a step of 0', () => {
  const forest = forestSmall();
  const upside = { ...forest, lum: Float64Array.from(forest.lum).reverse() };
  assert.deepEqual(stepBetween(forest, upside), { x: 0, y: 0, cut: true });
});

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  // The forest made 1920 by 1080 in the page's canvas, kept as `window.followCheck`.
  const b64 = fs.readFileSync(FOREST).toString('base64');
  await session.page.evaluate(async (b64) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createFollow } = await import('./lib/follow.js');
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    canvas.width = 1920;
    canvas.height = 1080;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, 1920, 1080);
    const gpu = createGpu(document.createElement('canvas'));
    const W = 960;
    const H = 540;
    /** The window at (x, y), with a block of the forest at (bx, by) over its left third if `block`, and a seeded noise. */
    const windowAt = (x, y, { block = null, noise = 0, seed = 1 } = {}) => {
      const image = context.getImageData(x, y, W, H);
      if (block) {
        const over = context.getImageData(block[0], block[1], W / 3, H);
        for (let row = 0; row < H; row++) image.data.set(over.data.subarray(row * (W / 3) * 4, (row + 1) * (W / 3) * 4), row * W * 4);
      }
      if (noise) {
        let s = seed >>> 0;
        for (let i = 0; i < image.data.length; i += 4) {
          s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
          const n = Math.round(((s / 2 ** 32) * 2 - 1) * noise);
          image.data[i] += n;
          image.data[i + 1] += n;
          image.data[i + 2] += n;
        }
      }
      return image;
    };
    /** Feeds `frames` ({ image, index, seconds, repeat }) to a new follow; returns each answer and step. */
    const run = (frames) => {
      const follow = createFollow(gpu);
      const texture = gpu.acquire(W, H, 'rgba8');
      const out = [];
      try {
        for (const f of frames) {
          gpu.upload(texture, W, H, f.image.data);
          const answer = follow.at(texture, W, H, { index: f.index, seconds: f.seconds, repeat: f.repeat ?? false });
          out.push({ answer, step: { ...follow.step } });
        }
      } finally {
        gpu.release(texture);
      }
      return out;
    };
    window.followCheck = { windowAt, run };
  }, b64);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

for (const [a, b] of [[3, 1], [12, 5], [30, 12]]) {
  test(`a window moving by (${a}, ${b}) a frame: after twelve frames the total is within 2 pixels of (${-11 * a}, ${-11 * b})`, async () => {
    const got = await session.page.evaluate(({ a, b }) => {
      const { windowAt, run } = window.followCheck;
      const frames = Array.from({ length: 12 }, (_, i) => ({ image: windowAt(300 + a * i, 200 + b * i), index: i, seconds: i / 24 }));
      return run(frames).at(-1).answer;
    }, { a, b });
    console.log(`# (${a}, ${b}): total (${got.x.toFixed(2)}, ${got.y.toFixed(2)}), truth (${-11 * a}, ${-11 * b})`);
    assert.ok(Math.abs(got.x + 11 * a) <= 2, `x ${got.x} against ${-11 * a}`);
    assert.ok(Math.abs(got.y + 11 * b) <= 2, `y ${got.y} against ${-11 * b}`);
  });
}

test('the same window with a seeded noise of about 2 levels, 60 frames: the total stays under 1 pixel', async () => {
  const got = await session.page.evaluate(() => {
    const { windowAt, run } = window.followCheck;
    const frames = Array.from({ length: 60 }, (_, i) => ({ image: windowAt(500, 300, { noise: 2, seed: 1 + i }), index: i, seconds: i / 24 }));
    return run(frames).map((f) => f.answer);
  });
  const most = Math.max(...got.map((t) => Math.hypot(t.x, t.y)));
  console.log(`# noise: the largest total over 60 frames is ${most.toFixed(3)} pixels`);
  assert.ok(most < 1, `the total reached ${most} pixels`);
});

test('a third of the frame covered by a block moving the other way: the total is within 3 pixels of the scene\'s', async () => {
  const got = await session.page.evaluate(() => {
    const { windowAt, run } = window.followCheck;
    const frames = Array.from({ length: 12 }, (_, i) => ({ image: windowAt(300 + 12 * i, 200 + 5 * i, { block: [1500 - 12 * i, 500 - 5 * i] }), index: i, seconds: i / 24 }));
    const out = run(frames);
    return { total: out.at(-1).answer, cuts: out.filter((f) => f.step.cut).length };
  });
  console.log(`# block: total (${got.total.x.toFixed(2)}, ${got.total.y.toFixed(2)}), the scene's (-132, -55), ${got.cuts} cuts`);
  assert.equal(got.cuts, 0, 'a block moving the other way is not a cut');
  assert.ok(Math.abs(got.total.x + 132) <= 3 && Math.abs(got.total.y + 55) <= 3, `total (${got.total.x}, ${got.total.y})`);
});

test('a redraw returns the same answer; a frame out of order and one 0.3 seconds on give a step of 0; two runs agree', async () => {
  const got = await session.page.evaluate(() => {
    const { windowAt, run } = window.followCheck;
    const at = (i) => windowAt(300 + 12 * i, 200 + 5 * i);
    const frames = [
      { image: at(0), index: 0, seconds: 0 },
      { image: at(1), index: 1, seconds: 1 / 24 },
      { image: at(2), index: 1, seconds: 1 / 24, repeat: true }, // a redraw: the same answer, nothing kept
      { image: at(2), index: 2, seconds: 2 / 24 },
      { image: at(3), index: 4, seconds: 3 / 24 }, // an index that skips one
      { image: at(4), index: 5, seconds: 3 / 24 + 0.3 }, // 0.3 seconds on
      { image: at(5), index: 6, seconds: 3 / 24 + 0.3 + 1 / 24 },
      { image: at(6), index: 7, seconds: 3 / 24 + 0.3 - 1 }, // behind the last frame's time
    ];
    const one = run(frames);
    const two = run(frames);
    return { one, two };
  });
  const { one, two } = got;
  assert.deepEqual(one[2].answer, one[1].answer, 'a redraw returns what the frame before returned');
  assert.ok(Math.abs(one[3].answer.x + 24) <= 1 && Math.abs(one[3].answer.y + 10) <= 1, `after the redraw the next frame is followed from frame 1: ${JSON.stringify(one[3].answer)}`);
  for (const k of [4, 5, 7]) assert.deepEqual(one[k].step, { x: 0, y: 0, cut: false }, `frame ${k} takes no step`);
  assert.ok(Math.abs(one[6].step.x + 12) <= 1, `frame 6 follows frame 5: ${JSON.stringify(one[6].step)}`);
  assert.deepEqual(one.map((f) => f.answer), two.map((f) => f.answer), 'two runs of the same frames agree');
  assert.deepEqual(session.problems, []);
});
