// Texture liquidation in the page (FX-25), held to the Python renderer (sensorium/effects/texture_liquidation.py):
// tests/profiles/liquid.json on both test pictures and the photograph at three intensities, the top of the ranges on
// the photograph, and pictures of odd and thin shapes. The bound is the same as everywhere: 2 levels at most in any
// channel of any pixel, and under 0.5 on average. Sized to what a person would see (docs/PIPELINE.md, "Working
// fast").
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare } from './pagetools.mjs';
import { holdsBound, noisyPicture, profileOf, writeProfile } from './effecttools.mjs';

const PICTURES = ['chart', 'scene', 'photograph'];
const INTENSITIES = [0.25, 0.5, 1];
const PROFILE = path.join(ROOT, 'tests/profiles/liquid.json');
const PHOTOGRAPH = path.join(ROOT, 'docs/images/source.png');
const profile = JSON.parse(fs.readFileSync(PROFILE, 'utf8'));

let site, browser, session, folder;
const pictures = {};

before(async () => {
  folder = tempFolder('texture-liquidation');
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
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

for (const pictureName of PICTURES) {
  for (const intensity of INTENSITIES) {
    test(`same as the reference: liquid.json on ${pictureName} at ${intensity}`, async () => {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, PROFILE, intensity, folder, `${pictureName}-${intensity}`);
      const got = await pageRender(session.page, picture, profile, intensity);
      holdsBound(assert, `texture liquidation ${pictureName} ${intensity}`, got, wanted);
      // The chart is smooth gradients and flat patches, which the effect keeps: at 0.25 it changes it by under 2 levels.
      if (intensity >= 0.5) assert.ok(compare(got, picture).max > 2, `the effect left ${pictureName} as it was`);
    });
  }
}

for (const [radius, sharpness] of [[0.03, 16], [0.003, 1]]) {
  test(`same as the reference on the photograph: radius ${radius}, sharpness ${sharpness}, amount 1`, async () => {
    const data = profileOf('texture-liquidation', { amount: [[0, 0], [1, 1]], radius: [[0, radius], [1, radius]], sharpness: [[0, sharpness], [1, sharpness]] });
    const file = writeProfile(folder, data, `radius-${radius}-sharpness-${sharpness}`);
    const wanted = referenceRender(PHOTOGRAPH, file, 1, folder, `photograph-${radius}-${sharpness}`);
    const got = await pageRender(session.page, pictures.photograph, data, 1);
    holdsBound(assert, `texture liquidation radius ${radius} sharpness ${sharpness}`, got, wanted);
  });
}

for (const [width, height] of [[53, 41], [41, 53], [1, 9], [9, 1], [1, 1]]) {
  test(`an odd shape matches the reference: ${width} by ${height}`, async () => {
    const picture = noisyPicture(folder, `odd-${width}x${height}`, width, height);
    assert.deepEqual([picture.width, picture.height], [width, height]);
    const wanted = referenceRender(picture.file, PROFILE, 1, folder, `odd-${width}x${height}-ref`);
    const got = await pageRender(session.page, picture, profile, 1);
    holdsBound(assert, `texture liquidation ${width}x${height}`, got, wanted);
  });
}

test('no console errors or failed requests while the texture was smoothed', () => {
  assert.deepEqual(session.problems, []);
});
