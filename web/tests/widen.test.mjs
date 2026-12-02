// Magnification's `widen` in the page (WB-19), held to the Python renderer as FX-16 left it
// (sensorium/effects/magnification.py): the test profile tests/profiles/widen.json on both test pictures at three
// intensities, `widen` 0.5, 1.5 and 2 at `zoom` 0.2, pictures of odd and thin shapes, and that at `widen` 1 the module
// draws the very floats the module drew before `widen` (web/tests/magnification-before.mjs, held by its hash). The
// bound is the same as everywhere: 2 levels at most in any channel of any pixel, and under 0.5 on average.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare, samePixels } from './pagetools.mjs';
import { profileOf, writeProfile, holdsBound, noisyPicture } from './effecttools.mjs';
import { randomFloats, flatFloats } from './floattools.mjs';
import { runModuleOnFloats } from './modulefloats.mjs';
import { divisors } from '../effects/magnification.js';

const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];
const PROFILE = path.join(ROOT, 'tests/profiles/widen.json');
const profile = JSON.parse(fs.readFileSync(PROFILE, 'utf8'));
const MODULE_NOW = './effects/magnification.js';
const MODULE_BEFORE = './tests/magnification-before.mjs';
const BEFORE_FILE = path.join(ROOT, 'web/tests/magnification-before.mjs');
// The text of web/effects/magnification.js at ca5f8b3, before this order.
const BEFORE_SHA256 = 'ddec835ceaa965c05d4b2a78df996bf78286677328c7743256f3089e22a79a0f';

let site, browser, session, folder;
const pictures = {};

before(async () => {
  folder = tempFolder('widen');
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

const widened = (widen, zoom = 0.2) => profileOf('magnification', { zoom: [[0, 0], [1, zoom]], widen: [[0, widen], [1, widen]] });

// ---- the same as the reference ----

for (const pictureName of PICTURES) {
  for (const intensity of INTENSITIES) {
    test(`same as the reference: widen.json on ${pictureName} at ${intensity}`, async () => {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, PROFILE, intensity, folder, `${pictureName}-${intensity}`);
      const got = await pageRender(session.page, picture, profile, intensity);
      holdsBound(assert, `widen.json ${pictureName} ${intensity}`, got, wanted);
      if (intensity === 1) assert.ok(compare(got, picture).max > 2, `widen.json left ${pictureName} as it was`);
    });
  }
}

for (const widen of [0.5, 1.5, 2]) {
  test(`a value of widen matches the reference, and is not widen 1: ${widen} at zoom 0.2`, async () => {
    const data = widened(widen);
    const file = writeProfile(folder, data, `widen-${widen}`);
    for (const pictureName of PICTURES) {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, file, 1, folder, `widen-${widen}-${pictureName}`);
      const got = await pageRender(session.page, picture, data, 1);
      holdsBound(assert, `widen ${widen} ${pictureName}`, got, wanted);
      const even = await pageRender(session.page, picture, widened(1), 1);
      assert.ok(compare(got, even).max > 2, `widen ${widen} on ${pictureName} gives the picture of widen 1`);
    }
  });
}

// ---- pictures of odd shapes ----

for (const [width, height] of [[53, 41], [41, 53], [1, 9], [9, 1], [1, 1]]) {
  test(`an odd shape matches the reference: ${width} by ${height}`, async () => {
    const picture = noisyPicture(folder, `odd-${width}x${height}`, width, height);
    assert.deepEqual([picture.width, picture.height], [width, height]);
    const wanted = referenceRender(picture.file, PROFILE, 1, folder, `odd-${width}x${height}-ref`);
    const got = await pageRender(session.page, picture, profile, 1);
    holdsBound(assert, `widen.json ${width}x${height}`, got, wanted);
  });
}

test('on a frame one pixel wide widen changes nothing', async () => {
  const picture = noisyPicture(folder, 'one-wide-1x9', 1, 9);
  const even = await pageRender(session.page, picture, widened(1), 1);
  for (const widen of [0.5, 2]) samePixels(await pageRender(session.page, picture, widened(widen), 1), even, `widen ${widen} moved a frame one pixel wide`);
});

// ---- widen 1 is the module as it was, in floats ----

const sameBits = (a, b) => Buffer.compare(Buffer.from(a.buffer, a.byteOffset, a.byteLength), Buffer.from(b.buffer, b.byteOffset, b.byteLength)) === 0;
function firstDifference(a, b) {
  for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return `at ${i}: ${a[i]} and ${b[i]}`;
  return 'none';
}

test('the module as it was is the text the hash names', () => {
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(BEFORE_FILE)).digest('hex'), BEFORE_SHA256);
});

// 0.18 and 0.251 are zooms where 1.0 + zoom * widen, worked out in 32-bit floats, is not the 32-bit 1 + zoom.
for (const zoom of [0.18, 0.251, 0.2, 0.5]) {
  for (const [width, height] of [[23, 17], [53, 41]]) {
    test(`widen 1 gives the floats of the module as it was, bit for bit: zoom ${zoom}, ${width} by ${height}`, async () => {
      const floats = randomFloats(width, height, 5, 0.01, 0.99);
      const values = { zoom, widen: 1 };
      const was = await runModuleOnFloats(session.page, MODULE_BEFORE, width, height, floats, values);
      const now = await runModuleOnFloats(session.page, MODULE_NOW, width, height, floats, values);
      assert.ok(sameBits(was, now), `the floats differ ${firstDifference(was, now)}`);
      assert.ok(!sameBits(was, floats), 'the old module left the floats as they were, so the comparison shows nothing');
    });
  }
}

test('control: at widen 1.5 the new module is not the module as it was', async () => {
  const floats = randomFloats(23, 17, 5, 0.01, 0.99);
  const was = await runModuleOnFloats(session.page, MODULE_BEFORE, 23, 17, floats, { zoom: 0.2, widen: 1.5 });
  const now = await runModuleOnFloats(session.page, MODULE_NOW, 23, 17, floats, { zoom: 0.2, widen: 1.5 });
  assert.ok(!sameBits(was, now));
});

test('the divisors are worked out in script, in 64-bit; at widen 1 the two are the same number', () => {
  assert.deepEqual(divisors(0.2, 1.5), [1 + 0.2 * 1.5, 1.2]);
  for (const zoom of [0.18, 0.251, 0.111, 0.236, 0.2, 0.5]) {
    const [across, upDown] = divisors(zoom, 1);
    assert.ok(Object.is(across, upDown) && Object.is(upDown, 1 + zoom));
  }
});

// ---- the hold, at the ends of widen ----

for (const widen of [0.5, 2]) {
  test(`a flat frame of floats comes out the same bit for bit at widen ${widen}`, async () => {
    const floats = flatFloats(24, 18, [0.1234567, 0.5, 0.7777777]);
    const out = await runModuleOnFloats(session.page, MODULE_NOW, 24, 18, floats, { zoom: 0.3, widen });
    assert.ok(sameBits(out, floats), `the floats differ ${firstDifference(out, floats)}`);
  });
}

test('no console errors or failed requests while magnification was rendered with widen', () => {
  assert.deepEqual(session.problems, []);
});
