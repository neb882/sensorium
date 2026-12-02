// Contrast in the page (WB-19), held to the Python renderer (`curve` and `apply` in sensorium/effects/contrast.py): the
// test profile on the two test pictures and the photograph at three intensities, each amount and pivot the order names,
// pictures of odd and thin shapes, a profile at `amount` 0 (the page's own skip), the curve's own numbers in 32-bit
// floats, the list of effects the page has modules for and a profile that names it. The bound is the same as
// everywhere: 2 levels at most in any channel of any pixel, and under 0.5 on average.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare, samePixels } from './pagetools.mjs';
import { profileOf, writeProfile, holdsBound, noisyPicture } from './effecttools.mjs';
import { opener } from './extratools.mjs';
import { draws, drawnAfter, openAndWait, lastPicture } from './uitools.mjs';
import { runModuleOnFloats } from './modulefloats.mjs';
import { curveK } from '../effects/contrast.js';

const INTENSITIES = [0.25, 0.5, 1];
const AMOUNTS = [-1, -0.5, 0.5, 1];
const PIVOTS = [0.2, 0.5, 0.8];
const PROFILE = path.join(ROOT, 'tests/profiles/contrast.json');
const PHOTOGRAPH = path.join(ROOT, 'docs/images/source.png');
const MODULE = './effects/contrast.js';
const profile = JSON.parse(fs.readFileSync(PROFILE, 'utf8'));

let site, browser, session, folder;
const pictures = {};

before(async () => {
  folder = tempFolder('contrast');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  for (const name of ['chart', 'scene']) {
    const file = path.join(folder, `${name}.png`);
    uv(['sensorium', 'synth', name, file]);
    pictures[name] = { file, ...readPng(file) };
  }
  pictures.photograph = { file: PHOTOGRAPH, ...readPng(PHOTOGRAPH) };
  assert.deepEqual([pictures.photograph.width, pictures.photograph.height], [640, 360]);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const PICTURES = ['chart', 'scene', 'photograph'];
const curved = (amount, pivot) => profileOf('contrast', { amount: [[0, 0], [1, amount]], pivot: [[0, pivot], [1, pivot]] });

// ---- the same as the reference ----

for (const pictureName of PICTURES) {
  for (const intensity of INTENSITIES) {
    test(`same as the reference: contrast.json on ${pictureName} at ${intensity}`, async () => {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, PROFILE, intensity, folder, `${pictureName}-${intensity}`);
      const got = await pageRender(session.page, picture, profile, intensity);
      holdsBound(assert, `contrast ${pictureName} ${intensity}`, got, wanted);
      if (intensity === 1) assert.ok(compare(got, picture).max > 2, `contrast left ${pictureName} as it was`);
    });
  }
}

for (const amount of AMOUNTS) {
  for (const pivot of PIVOTS) {
    test(`same as the reference: amount ${amount}, pivot ${pivot}, at intensity 1`, async () => {
      const data = curved(amount, pivot);
      const file = writeProfile(folder, data, `amount-${amount}-pivot-${pivot}`);
      for (const pictureName of PICTURES) {
        const picture = pictures[pictureName];
        const wanted = referenceRender(picture.file, file, 1, folder, `amount-${amount}-pivot-${pivot}-${pictureName}`);
        const got = await pageRender(session.page, picture, data, 1);
        holdsBound(assert, `contrast amount ${amount} pivot ${pivot} ${pictureName}`, got, wanted);
        assert.ok(compare(got, picture).max > 2, `amount ${amount}, pivot ${pivot} left ${pictureName} as it was`);
      }
    });
  }
}

test('a profile at amount 0 gives the input back, byte for byte (the page skips the effect)', async () => {
  for (const pivot of [0.2, 0.45, 0.8]) {
    const data = curved(0, pivot);
    for (const pictureName of PICTURES) {
      const got = await pageRender(session.page, pictures[pictureName], data, 1);
      samePixels(got, pictures[pictureName], `amount 0, pivot ${pivot} changed ${pictureName}`);
    }
  }
});

// ---- pictures of odd shapes ----

for (const [width, height] of [[53, 41], [41, 53], [1, 9], [9, 1], [1, 1]]) {
  test(`an odd shape matches the reference: ${width} by ${height}`, async () => {
    const picture = noisyPicture(folder, `odd-${width}x${height}`, width, height);
    assert.deepEqual([picture.width, picture.height], [width, height]);
    const wanted = referenceRender(picture.file, PROFILE, 1, folder, `odd-${width}x${height}-ref`);
    const got = await pageRender(session.page, picture, profile, 1);
    holdsBound(assert, `contrast ${width}x${height}`, got, wanted);
  });
}

// ---- the curve's own numbers, in 32-bit floats ----
// A picture 4099 by 1: i / 4095 for i from 0 to 4095, then the three pivots as values of their own, each a 32-bit float
// and the same number in all three channels. The Python's `curve` is worked out at the same 32-bit inputs
// (web/tests/contrast_curve.py).

const RAMP = 4096;
const WIDTH = RAMP + PIVOTS.length;
const CURVE_BOUND = 1e-6;
let largest = 0;

for (const amount of AMOUNTS) {
  for (const pivot of PIVOTS) {
    test(`the curve's numbers are the Python's, and 0, 1 and the pivot are kept: amount ${amount}, pivot ${pivot}`, async () => {
      const python = JSON.parse(uv(['web/tests/contrast_curve.py', String(amount), String(pivot)]));
      assert.equal(python.inputs.length, WIDTH);
      const floats = new Float32Array(WIDTH * 4);
      for (let i = 0; i < WIDTH; i++) {
        const v = i < RAMP ? Math.fround(i / 4095) : Math.fround(PIVOTS[i - RAMP]);
        assert.ok(Object.is(v, python.inputs[i]), `input ${i}: the page's ${v} is not the Python's ${python.inputs[i]}`);
        floats.set([v, v, v, 1], i * 4);
      }
      const out = await runModuleOnFloats(session.page, MODULE, WIDTH, 1, floats, { amount, pivot });
      let worst = 0, at = 0;
      for (let i = 0; i < WIDTH; i++) {
        for (let c = 0; c < 3; c++) {
          const d = Math.abs(out[i * 4 + c] - python.curve[i]);
          if (!(d <= worst)) { worst = d; at = i; }
        }
      }
      largest = Math.max(largest, worst);
      console.log(`curve amount ${amount} pivot ${pivot}: largest difference from the Python ${worst.toExponential(3)} at input ${python.inputs[at]}`);
      assert.ok(worst <= CURVE_BOUND, `the curve differs from the Python's by ${worst} at input ${python.inputs[at]}`);
      const kept = [[0, 'black'], [RAMP - 1, 'white'], [RAMP + PIVOTS.indexOf(pivot), 'the pivot']];
      for (const [i, what] of kept) {
        for (let c = 0; c < 3; c++) {
          assert.ok(Math.abs(out[i * 4 + c] - floats[i * 4 + c]) <= CURVE_BOUND, `${what} (${floats[i * 4]}) became ${out[i * 4 + c]}`);
        }
      }
      // The curve did something: the middle of the ramp moved.
      assert.ok(Math.abs(out[1024 * 4] - floats[1024 * 4]) > 1e-3, 'the curve left the ramp as it was');
    });
  }
}

test('k is worked out in script, in 64-bit', () => {
  assert.equal(curveK(1), 1);
  assert.equal(curveK(-1), -0.5);
  assert.equal(curveK(0.5), Math.SQRT2 - 1);
  assert.equal(curveK(0), 0);
});

// ---- the list, and a profile that names it ----

test('the page lists contrast among the effects it has modules for', async () => {
  const options = await session.page.locator('#effect-list option').evaluateAll((all) => all.map((o) => o.value)); // the names, which are the values (the texts are titles since WB-16)
  assert.ok(options.includes('contrast'));
});

test('a profile that names contrast can be chosen, and is drawn', async () => {
  const served = opener({ extraProfiles: { contrast: profile } });
  const opened = await openAndWait(browser, site, served);
  try {
    const { page } = opened;
    const option = page.locator('#profile-list option[value="contrast"]');
    assert.equal(await option.isDisabled(), false, 'the page offers it');
    assert.equal(await option.textContent(), 'contrast', 'and does not say it needs effects the page lacks');
    const before = await draws(page);
    await page.locator('#profile-list').selectOption('contrast');
    await drawnAfter(page, before);
    assert.equal(await page.locator('#profile-list').inputValue(), 'contrast');
    assert.equal(await page.locator('#message').evaluate((box) => (box.hidden ? '' : box.textContent)), '', 'no refusal');
    const shown = await lastPicture(page);
    const sample = readPng(path.join(ROOT, 'web/sample.png'));
    assert.ok(compare(shown, sample).max > 2, 'the picture on show is not the sample as it is');
    assert.deepEqual(opened.problems, []);
  } finally {
    await opened.page.close();
  }
});

test('no console errors or failed requests while contrast was rendered', () => {
  console.log(`curve: largest difference from the Python over all amounts and pivots ${largest.toExponential(3)}`);
  assert.deepEqual(session.problems, []);
});
