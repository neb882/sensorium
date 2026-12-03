// External hallucination's dark shapes in the page (FX-22), held to the Python renderer through
// tests/profiles/dark-shapes.json with the seed the Python drew: both test pictures at three intensities, and the
// frames of a clip at four times as the blobs drift and fade, and `feather` 1 with `size` 0.18 (FX-27) on both pictures
// at three intensities. The bound is the same as everywhere: 2 levels at most
// in any channel of any pixel, and under 0.5 on average. Sized to what a person would see (docs/PIPELINE.md,
// "Working fast").
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare } from './pagetools.mjs';
import { profileOf, writeProfile, pythonSeeds, referenceClip, holdsBound } from './effecttools.mjs';

const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];
const PROFILE = path.join(ROOT, 'tests/profiles/dark-shapes.json');

let site, browser, session, folder, profile, seeds;
const pictures = {};

before(async () => {
  folder = tempFolder('external-hallucination');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  for (const name of PICTURES) {
    const file = path.join(folder, `${name}.png`);
    uv(['sensorium', 'synth', name, file]);
    pictures[name] = { file, ...readPng(file) };
  }
  profile = JSON.parse(fs.readFileSync(PROFILE, 'utf8'));
  seeds = pythonSeeds(PROFILE); // the seed the Python's effect drew, which the page is given
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

for (const pictureName of PICTURES) {
  for (const intensity of INTENSITIES) {
    test(`same as the reference: dark-shapes.json on ${pictureName} at ${intensity}`, async () => {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, PROFILE, intensity, folder, `${pictureName}-${intensity}`);
      const got = await pageRender(session.page, picture, profile, intensity, undefined, { seeds });
      holdsBound(assert, `dark shapes ${pictureName} ${intensity}`, got, wanted);
      assert.ok(compare(got, picture).max > 2, `the shapes left ${pictureName} as it was`);
    });
  }
}

// FX-27: the test profile with smoky rims and larger blobs.
const FEATHERED = profileOf('external-hallucination', {
  ...JSON.parse(fs.readFileSync(PROFILE, 'utf8')).effects[0].params,
  size: [[0, 0.18]],
  feather: [[0, 1]],
});

test('feather 1 and size 0.18 match the reference on both pictures at three intensities', async () => {
  const file = writeProfile(folder, FEATHERED, 'feathered');
  const featheredSeeds = pythonSeeds(file);
  const plain = profileOf('external-hallucination', { ...FEATHERED.effects[0].params, feather: [[0, 0]] });
  for (const pictureName of PICTURES) {
    for (const intensity of INTENSITIES) {
      const picture = pictures[pictureName];
      const label = `feathered-${pictureName}-${intensity}`;
      const wanted = referenceRender(picture.file, file, intensity, folder, label);
      const got = await pageRender(session.page, picture, FEATHERED, intensity, undefined, { seeds: featheredSeeds });
      holdsBound(assert, label, got, wanted);
      if (intensity === 1) {
        // The halo moves the page's picture: without it the picture is another one.
        const unfeathered = await pageRender(session.page, picture, plain, 1, undefined, { seeds: featheredSeeds });
        assert.ok(compare(got, unfeathered).max > 2, `${label}: feather 1 gave the same picture as feather 0`);
      }
    }
  }
});

test('the frames of a clip match the reference at 0, 0.25, 0.5 and 0.75 seconds', async () => {
  // Four copies of the scene at 4 frames a second: the first burst from its middle to well into its fade.
  const wanted = referenceClip(pictures.scene.file, PROFILE, 4, folder, 'clip', 4);
  const got = [];
  for (const [frame, seconds] of [[0, 0], [1, 0.25], [2, 0.5], [3, 0.75]]) {
    got.push(await pageRender(session.page, pictures.scene, profile, 1, undefined, { seeds, seconds }));
    holdsBound(assert, `dark shapes at ${seconds} seconds`, got[frame], wanted[frame]);
  }
  for (let i = 1; i < 4; i++) assert.ok(compare(got[i - 1], got[i]).max > 2, `frames ${i - 1} and ${i} of the clip do not differ`);
});

test('no console errors or failed requests while the dark shapes were rendered', () => {
  assert.deepEqual(session.problems, []);
});
