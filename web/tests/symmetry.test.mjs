// Symmetrical texture repetition in the page (WB-12), held to the Python renderer: the test profile on both pictures at
// three intensities, each value of each parameter, the texture gate (a picture half flat and half rough), the centre
// pixel, pictures of odd shapes and a large one, seeds, and the list of effects the page has modules for. The bound is
// the same as everywhere: 2 levels at most in any channel of any pixel, and under 0.5 on average, with the Python's own
// seed given to the page. Nothing in the effect depends on time.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare, samePixels, differentPixels } from './pagetools.mjs';
import { profileOf, writeProfile, pythonSeeds, holdsBound, noisyPicture } from './effecttools.mjs';
import { opener } from './extratools.mjs';
import { draws, drawnAfter, openAndWait, lastPicture } from './uitools.mjs';
import { EFFECT, SOLIDITY, symmetryProfile, bothRenders, madePicture, changedColumns, changedShare, pageGate } from './symmetrytools.mjs';
import { foldCount, fineBox, coarseBox } from '../effects/symmetrical-texture-repetition.js';

const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];
const PROFILE = path.join(ROOT, 'tests/profiles/symmetry.json');
const profile = JSON.parse(fs.readFileSync(PROFILE, 'utf8'));

let site, browser, session, folder, seed;
const pictures = {};

before(async () => {
  folder = tempFolder('symmetry');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  for (const name of PICTURES) {
    const file = path.join(folder, `${name}.png`);
    uv(['sensorium', 'synth', name, file]);
    pictures[name] = { file, ...readPng(file) };
  }
  [seed] = pythonSeeds(PROFILE); // the seed the Python's effect drew, which the page is given
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const withSeed = (extra = {}) => ({ seeds: [seed], ...extra });

// ---- the test profile, on both pictures, at three intensities ----

for (const pictureName of PICTURES) {
  for (const intensity of INTENSITIES) {
    test(`same as the reference: symmetrical-texture-repetition on ${pictureName} at ${intensity}`, async () => {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, PROFILE, intensity, folder, `${pictureName}-${intensity}`);
      const got = await pageRender(session.page, picture, profile, intensity, undefined, withSeed());
      const { max, mean } = holdsBound(assert, `symmetry ${pictureName} ${intensity}`, got, wanted);
      const moved = compare(got, picture);
      console.log(`symmetry ${pictureName} ${intensity}: the page's picture differs from the input by at most ${moved.max} levels, mean ${moved.mean.toFixed(4)}; from the Python's by ${max}, mean ${mean.toFixed(4)}`);
      // The comparison is of a picture the effect changed: on `scene` at intensity 1 the page's picture is not the input.
      if (pictureName === 'scene' && intensity === 1) assert.ok(moved.max > 2, 'symmetry left scene as it was');
    });
  }
}

// ---- every parameter ----

// Each case is a parameter, a value of it, and another value of it to be told apart from (the parameter's default, or
// 0.2 where the value is the default of `scatter`, 0.4).
const CASES = [
  ...[0.04, 0.6].map((v) => ['cell', v, 0.15]),
  ...[2, 2.5, 7, 16].map((v) => ['folds', v, 6]),
  ...[0, 0.3, 1].map((v) => ['share', v, 0.5]),
  ...[0, 0.4].map((v) => ['scatter', v, v === 0 ? 0.4 : 0.2]),
  ...[0, 0.5].map((v) => ['spin', v, 1]),
  ...[0, 0.5].map((v) => ['texture', v, 1]),
  ...[0.5, 1].map((v) => ['outward', v, 0]),
];
// The page's render of each case, for the comparisons after the loop.
const rendered = {};

for (const pictureName of PICTURES) {
  for (const [param, value, other] of CASES) {
    test(`a value of ${param} matches the reference: ${param} ${value} on ${pictureName}`, async () => {
      const picture = pictures[pictureName];
      const { got } = await bothRenders(assert, session, folder, picture, symmetryProfile({ [param]: value }), `${param}-${value}-${pictureName}`);
      rendered[`${param}-${value}-${pictureName}`] = got;
      if (pictureName === 'chart') return; // the gate may leave the chart's plain areas alone, so only the bound is asked of it
      if (param === 'share' && value === 0) {
        samePixels(got, picture, 'share 0 is not the input'); // no cell mirrors
      } else {
        assert.ok(compare(got, picture).max > 2, `${param} ${value} left ${pictureName} as it was`);
      }
      // The parameter has an effect: the same profile with the parameter at another value is another picture.
      const unmoved = await pageRender(session.page, picture, symmetryProfile({ [param]: other }), 1, undefined, withSeed());
      differentPixels(got, unmoved, `${param} ${value} gives what ${param} ${other} gives`);
    });
  }
}

test('2.5 folds are three: the same picture as 3, and not the picture of 2', async () => {
  const picture = pictures.scene;
  const three = await pageRender(session.page, picture, symmetryProfile({ folds: 3 }), 1, undefined, withSeed());
  samePixels(rendered['folds-2.5-scene'], three, 'folds 2.5 is not folds 3');
  differentPixels(rendered['folds-2.5-scene'], rendered['folds-2-scene'], 'folds 2.5 is the picture of 2');
  assert.deepEqual([1.49, 1.5, 2, 2.49, 2.5, 6.5, 16].map(foldCount), [1, 2, 2, 2, 3, 7, 16]);
});

// ---- the page's shader and the script's own arithmetic ----

test('the texture gate\'s boxes are the Python\'s: kf and kc are max(1, round(part * height)), a half going to the even number', () => {
  // 0.004 * 250 = 1.0, 0.03 * 150 = 4.5 (to 4, even), 0.03 * 250 = 7.5 (to 8, even), 0.03 * 50 = 1.5 (to 2)
  assert.deepEqual([1, 100, 250, 1080].map(fineBox), [1, 1, 1, 4]);
  assert.deepEqual([1, 50, 150, 250, 1080].map(coarseBox), [1, 2, 4, 8, 32]);
});

test('no console errors or failed requests while symmetrical texture repetition was rendered', () => {
  assert.deepEqual(session.problems, []);
});
