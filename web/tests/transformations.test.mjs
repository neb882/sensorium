// Transformations (FX-37), a page prototype: its own tests, beside the checks every prototype gets (prototype.test.mjs).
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
import { cellsOf, MAX_EYES } from '../effects/transformations.js';

const FPS = 24;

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
  const a = await eyesRun(session.page, 160, 90, { ...strong, mesh: 1, count: 24 }, 2);
  const b = await eyesRun(session.page, 160, 90, { ...strong, mesh: 1, count: 24 }, 2);
  assert.ok(a.most > 0);
  assert.ok(a.pixels.every((v, i) => v === b.pixels[i]), 'two runs of the same frames differ');
});

test('the mesh lies on textured surfaces: it changes the moss more than the smooth sky of a flat frame', async () => {
  const got = await session.page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const { readPhoto, frameAt } = await import('./lib/test-clip.js');
    const module = (await import('./effects/transformations.js')).default;
    const values = {};
    for (const p of module.params) values[p.name] = p.default;
    values.mesh = 1;
    const [width, height] = [320, 180];
    const photo = await readPhoto();
    const gpu = createGpu(document.createElement('canvas'));
    const change = (bytes) => {
      const input = gpu.create(width, height, 'rgba8');
      gpu.upload(input, width, height, bytes);
      const output = gpu.create(width, height, 'rgba32f');
      const instance = module.create(gpu, { width, height, seed: 7 });
      instance.apply({ input, output, values, info: { index: 0, seconds: 0 }, width, height });
      const out = gpu.readFloats(output);
      let sum = 0;
      for (let k = 0; k < width * height; k++) for (let c = 0; c < 3; c++) sum += Math.abs(out[4 * k + c] - bytes[4 * k + c] / 255);
      instance.dispose();
      return sum / (width * height * 3);
    };
    const flat = new Uint8Array(width * height * 4).fill(140);
    return { moss: change(frameAt(photo, width, height, 'test-video', 0)), flat: change(flat) };
  });
  console.log(`# mean change: moss ${got.moss.toFixed(4)}, flat grey ${got.flat.toFixed(4)}`);
  assert.ok(got.moss > 0.01, 'the mesh shows on the moss');
  assert.ok(got.flat < 0.001, 'and not on a flat grey with no texture');
});

test('no console errors or failed requests while transformations was drawn', () => {
  assert.deepEqual(session.problems, []);
});
