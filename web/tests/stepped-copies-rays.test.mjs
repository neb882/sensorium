// Stepped copies along rays, and up to eight copies, in the page (WB-14), held to the Python renderer as FX-15 left it
// (`directions` and `apply` in sensorium/effects/stepped_copies.py). The bound is the same as everywhere: 2 levels at
// most in any channel of any pixel, and under 0.5 on average. Also: that with `rays` 0 the module draws the very
// floats the module drew before this order (web/tests/stepped-copies-before.mjs, held by its hash), that the centre
// of the frame is met without a NaN, and that the short sum of the two directions is met where the Python meets it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare } from './pagetools.mjs';
import { writeProfile, noisyPicture, MAX_LEVELS, MEAN_LEVELS } from './effecttools.mjs';
import { copiesProfile, bothRenders } from './copiestools.mjs';
import { randomFloats } from './floattools.mjs';
import { runModuleOnFloats, MODULE_NOW, MODULE_BEFORE } from './modulefloats.mjs';
import { copyCount, copyWeights } from '../effects/stepped-copies.js';

const PICTURES = ['chart', 'scene'];
const BEFORE_FILE = path.join(ROOT, 'web/tests/stepped-copies-before.mjs');
// The text of web/effects/stepped-copies.js at 6755e09, before this order.
const BEFORE_SHA256 = '86ce887354ad25c38ff03ac49b3a13be255be504a60f91fc3b8a5cb61fad3a37';

let site, browser, session, folder;
const pictures = {};

before(async () => {
  folder = tempFolder('stepped-copies-rays');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  for (const name of PICTURES) {
    const file = path.join(folder, `${name}.png`);
    uv(['sensorium', 'synth', name, file]);
    pictures[name] = { file, ...readPng(file) };
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

// ---- the same as the reference ----

// Each case is the settings held at `reach` 0.1 (at intensity 1). The first three are the counts above the old most of 6.
const CASES = [
  { copies: 7 }, { copies: 7.5 }, { copies: 8 },
  ...[0.5, 1].flatMap((rays) => [0, 45].map((angle) => ({ rays, angle }))),
  { rays: 1, place: 1 }, { rays: 1, place: -1 },
  // Not in the order's list: equal weights, so that the seventh and eighth copies carry a share that shows (at the
  // default fade the eighth has under half of one percent of the copies' light), and a `rays` under a half.
  { copies: 7, fade: 0 }, { copies: 8, fade: 0 }, { copies: 8, fade: 0, rays: 1 }, { rays: 0.25, angle: 30 }, { rays: 0.1 },
];
const label = (settings) => Object.entries(settings).map(([k, v]) => `${k} ${v}`).join(', ');

for (const pictureName of PICTURES) {
  for (const settings of CASES) {
    test(`same as the reference: ${label(settings)} on ${pictureName}`, async () => {
      const picture = pictures[pictureName];
      const { got } = await bothRenders(assert, session, folder, picture, copiesProfile(settings), `rays-${label(settings)}-${pictureName}`);
      assert.ok(compare(got, picture).max > 2, `${label(settings)} left ${pictureName} as it was`);
      if (settings.rays > 0) {
        // The rays are not the line: the same profile at `rays` 0 is another picture.
        const line = await pageRender(session.page, picture, copiesProfile({ ...settings, rays: 0 }), 1);
        assert.ok(compare(got, line).max > 2, `${label(settings)} gives the picture that rays 0 gives`);
      }
    });
  }
}

test('seven and eight copies are not the picture of six, and 7.5 is eight: the count reaches the shader', async () => {
  const picture = pictures.scene;
  const render = (copies) => pageRender(session.page, picture, copiesProfile({ copies }), 1);
  const [six, seven, eight, half] = [await render(6), await render(7), await render(8), await render(7.5)];
  assert.ok(compare(seven, six).max > 1, 'seven copies are the picture of six');
  assert.ok(compare(eight, seven).max > 1, 'eight copies are the picture of seven');
  assert.deepEqual(half.rgb, eight.rgb, '7.5 copies are not eight');
});

test('the script takes eight as the most: the count and the eight weights', () => {
  assert.deepEqual([6.5, 7, 7.49, 7.5, 8].map(copyCount), [7, 7, 7, 8, 8]);
  const weights = copyWeights(8, 0.5);
  assert.equal(weights.length, 8);
  assert.ok(weights.every((w, i) => w > 0 && (i === 0 || w < weights[i - 1])), 'eight falling weights');
  assert.ok(Math.abs(weights.reduce((a, b) => a + b, 0) - 1) < 1e-15);
  assert.deepEqual(copyWeights(7, 0).slice(7), [0]);
});

// ---- rays 0 is the module as it was, in floats ----

const BASE = { reach: 0.1, copies: 4, angle: 30, solidity: 0.4, fade: 0.5, place: 0, rays: 0 };
// The settings the existing tests use, one at a time off the base, and every count the module drew before.
const AT_RAYS_0 = [
  ...[1, 2, 3, 4, 5, 6].map((copies) => ({ copies })),
  ...[-180, 0, 90, 135].map((angle) => ({ angle })),
  ...[0.2, 0.8].map((solidity) => ({ solidity })),
  ...[0, 1].map((fade) => ({ fade })),
  ...[-1, -0.4, 0.5, 1].map((place) => ({ place })),
  { reach: 0.2, copies: 6, angle: 135, fade: 0.2, place: -0.4 },
];

const sameBits = (a, b) => Buffer.compare(Buffer.from(a.buffer, a.byteOffset, a.byteLength), Buffer.from(b.buffer, b.byteOffset, b.byteLength)) === 0;
function firstDifference(a, b) {
  for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return `at ${i}: ${a[i]} and ${b[i]}`;
  return 'none';
}

test('the module as it was is the text the hash names', () => {
  const text = fs.readFileSync(BEFORE_FILE);
  assert.equal(crypto.createHash('sha256').update(text).digest('hex'), BEFORE_SHA256);
});

/** For each pixel of a frame, whether every copy's read at `rays` 0 lies inside the frame, a thousandth of a pixel in. */
function readsInside(width, height, values) {
  const n = copyCount(values.copies);
  const angle = (values.angle * Math.PI) / 180;
  const step = [((values.reach * height) / n) * Math.cos(angle), ((values.reach * height) / n) * Math.sin(angle)];
  const within = (v, last) => v >= 1e-3 && v <= last - 1e-3;
  const out = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let all = true;
      for (let k = 1; k <= n; k++) all = all && within(x - k * step[0], width - 1) && within(y - k * step[1], height - 1);
      out.push(all);
    }
  }
  return out;
}

for (const settings of AT_RAYS_0) {
  test(`rays 0 gives the floats of the module as it was, bit for bit: ${label(settings)}`, async () => {
    const [width, height] = [23, 17];
    const floats = randomFloats(width, height, 5, 0.01, 0.99);
    const values = { ...BASE, ...settings };
    const was = await runModuleOnFloats(session.page, MODULE_BEFORE, width, height, floats, values);
    const now = await runModuleOnFloats(session.page, MODULE_NOW, width, height, floats, values);
    // Since FX-38 a copy whose read lies beyond the frame drops out, where the module as it was read the picture
    // mirrored. So the floats are held bit for bit at the pixels whose every read lies inside the frame (with a
    // thousandth of a pixel to spare), and those must be most of the frame.
    const inside = readsInside(width, height, values);
    assert.ok(inside.filter(Boolean).length > 0.4 * width * height, 'too few pixels read only inside the frame');
    const pick = (floats) => Float32Array.from(Array.from(floats).filter((_, i) => inside[Math.floor(i / 4)]));
    assert.ok(sameBits(pick(was), pick(now)), `the floats differ ${firstDifference(pick(was), pick(now))}`);
    assert.notDeepEqual(Array.from(was), Array.from(floats), 'the old module left the floats as they were, so the comparison shows nothing');
  });
}

test('control: at rays 0.5 the new module is not the module as it was', async () => {
  const floats = randomFloats(23, 17, 5, 0.01, 0.99);
  const was = await runModuleOnFloats(session.page, MODULE_BEFORE, 23, 17, floats, { ...BASE, rays: 0.5 });
  const now = await runModuleOnFloats(session.page, MODULE_NOW, 23, 17, floats, { ...BASE, rays: 0.5 });
  assert.ok(!sameBits(was, now));
});

// ---- the centre of the frame, in pixels and in floats ----

const FRAMES = [[53, 41], [41, 53], [1, 1]];

for (const [width, height] of FRAMES) {
  for (const rays of [1, 0.5]) {
    test(`the centre matches the reference: ${width} by ${height}, rays ${rays}`, async () => {
      const picture = noisyPicture(folder, `centre-${width}x${height}`, width, height);
      for (const angle of [0, 45, 180]) {
        const { got } = await bothRenders(assert, session, folder, picture, copiesProfile({ rays, angle, copies: 8 }), `centre-${width}x${height}-${rays}-${angle}`);
        if (width * height > 1) assert.ok(compare(got, picture).max > 2, `${width} by ${height} at angle ${angle} was not changed`);
      }
    });
  }
}

test('every float is finite, on frames with a centre pixel and on one pixel, at rays 1 and 0.5, among them at angle 180', async () => {
  for (const [width, height] of FRAMES) {
    const floats = randomFloats(width, height, 11, 0.01, 0.99);
    for (const rays of [1, 0.5]) {
      for (const angle of [0, 30, 90, 180, -180]) {
        for (const place of [0, 0.5, -1]) {
          const out = await runModuleOnFloats(session.page, MODULE_NOW, width, height, floats, { ...BASE, copies: 8, rays, angle, place });
          const bad = Array.from(out).findIndex((v) => !Number.isFinite(v));
          assert.equal(bad, -1, `${width} by ${height}, rays ${rays}, angle ${angle}, place ${place}: the number at ${bad} is ${out[bad]}`);
          assert.ok(out.every((v, i) => i % 4 === 3 || (v >= 0 && v <= 1)), `${width} by ${height}, rays ${rays}, angle ${angle}: a number is out of 0 to 1`);
        }
      }
    }
  }
});

// ---- the short sum ----

// At `rays` 0.5 the pixels of the centre row left of the centre have `o` equal to `-a`, so the sum of the two is 0 and
// the Python steps along `a`. In a frame 53 by 41 the centre row is row 20 and those pixels are the 26 at x 0 to 25.
// (The pictures `chart` and `scene` have even sizes and no centre row, so a noisy picture of this shape is used.)
for (const angle of [0, 45, 180]) {
  test(`the short sum: at rays 0.5 and angle ${angle} the 26 pixels left of the centre in the centre row are the Python's`, async () => {
    const [width, height] = [53, 41];
    const picture = noisyPicture(folder, 'short-sum-53x41', width, height);
    const profile = copiesProfile({ rays: 0.5, angle, copies: 4 });
    const wanted = referenceRender(picture.file, writeProfile(folder, profile, `short-sum-${angle}`), 1, folder, `short-sum-${angle}-ref`);
    const got = await pageRender(session.page, picture, profile, 1);
    let largest = 0;
    let total = 0;
    for (let x = 0; x < 26; x++) {
      for (let c = 0; c < 3; c++) {
        const i = (20 * width + x) * 3 + c;
        const d = Math.abs(got.rgb[i] - wanted.rgb[i]);
        largest = Math.max(largest, d);
        total += d;
      }
    }
    console.log(`difference short sum angle ${angle}: largest ${largest} levels, mean ${(total / 78).toFixed(4)}`);
    assert.ok(largest <= MAX_LEVELS, `the largest difference in the 26 pixels is ${largest} levels`);
    assert.ok(total / 78 < MEAN_LEVELS, `the mean difference in the 26 pixels is ${total / 78}`);
    // The pixels are changed (the copies are read from along `a`), so a match is not two inputs.
    let moved = 0;
    for (let x = 0; x < 26; x++) for (let c = 0; c < 3; c++) moved = Math.max(moved, Math.abs(got.rgb[(20 * width + x) * 3 + c] - picture.rgb[(20 * width + x) * 3 + c]));
    assert.ok(moved > 2, 'the 26 pixels are the input');
    // And the whole picture holds the bound as well.
    const whole = compare(got, wanted);
    assert.ok(whole.max <= MAX_LEVELS && whole.mean < MEAN_LEVELS, `the whole picture differs from the Python's by ${whole.max} levels (mean ${whole.mean})`);
  });
}

test('the short sum is a step along the angle: at those pixels rays 0.5 gives what rays 0 gives, and one row up it does not', async () => {
  const [width, height] = [53, 41];
  const picture = noisyPicture(folder, 'short-sum-53x41', width, height);
  for (const angle of [0, 45, 180]) {
    const half = await pageRender(session.page, picture, copiesProfile({ rays: 0.5, angle, copies: 4 }), 1);
    const line = await pageRender(session.page, picture, copiesProfile({ rays: 0, angle, copies: 4 }), 1);
    const row = (image, y) => Array.from(image.rgb.subarray((y * width) * 3, (y * width + 26) * 3));
    const worst = (y) => Math.max(...row(half, y).map((v, i) => Math.abs(v - row(line, y)[i])));
    assert.ok(worst(20) <= 1, `angle ${angle}: the centre row left of the centre differs from rays 0 by ${worst(20)} levels`);
    assert.ok(worst(19) > 2, `angle ${angle}: one row up the picture is that of rays 0, by ${worst(19)} levels`);
  }
});

test('no console errors or failed requests while stepped copies along rays was rendered', () => {
  assert.deepEqual(session.problems, []);
});
