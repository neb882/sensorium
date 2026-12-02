// Patterns on surfaces in the page (WB-25), held to the Python renderer
// (sensorium/effects/environmental_patterning.py): tests/profiles/patterning.json on both test pictures and on
// web/photo.png at three intensities, the frames at 0 and 2 seconds of a clip, and `texture` and `ceiling` (FX-24)
// above their defaults on the three pictures. The bound is the same as everywhere: 2 levels at most in any channel of
// any pixel, and under 0.5 on average.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare } from './pagetools.mjs';
import { referenceClip, holdsBound, profileOf, writeProfile, slug } from './effecttools.mjs';

const INTENSITIES = [0.25, 0.5, 1];
const PROFILE = path.join(ROOT, 'tests/profiles/patterning.json');

let site, browser, session, folder, profile;
const pictures = {};

before(async () => {
  folder = tempFolder('patterning');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  for (const name of ['chart', 'scene']) {
    const file = path.join(folder, `${name}.png`);
    uv(['sensorium', 'synth', name, file]);
    pictures[name] = { file, ...readPng(file) };
  }
  const photo = path.join(ROOT, 'web/photo.png');
  pictures.photo = { file: photo, ...readPng(photo) };
  profile = JSON.parse(fs.readFileSync(PROFILE, 'utf8'));
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

for (const pictureName of ['chart', 'scene', 'photo']) {
  for (const intensity of INTENSITIES) {
    test(`same as the reference: patterning on ${pictureName} at ${intensity}`, async () => {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, PROFILE, intensity, folder, `${pictureName}-${intensity}`);
      const got = await pageRender(session.page, picture, profile, intensity);
      holdsBound(assert, `patterning ${pictureName} ${intensity}`, got, wanted);
      if (intensity === 1) assert.ok(compare(got, picture).max > 2, `patterning left ${pictureName} as it was`);
    });
  }
}

test('the frames of a clip match the reference at 0 and 2 seconds', async () => {
  // Three copies of the photograph at 1 frame a second: frames 0 and 2 are at 0 and 2 seconds. At `speed` 0.3 the
  // ridges have crept 0.6 of a ridge by then.
  const wanted = referenceClip(pictures.photo.file, PROFILE, 1, folder, 'clip', 3);
  const first = await pageRender(session.page, pictures.photo, profile, 1, undefined, { seconds: 0 });
  const last = await pageRender(session.page, pictures.photo, profile, 1, undefined, { seconds: 2 });
  holdsBound(assert, 'patterning at 0 seconds', first, wanted[0]);
  holdsBound(assert, 'patterning at 2 seconds', last, wanted[2]);
  assert.ok(compare(first, last).max > 2, 'the frames at 0 and 2 seconds do not differ');
});

// FX-24: the test profile with `texture` 1 and `ceiling` 0.8, and with `texture` 0.5 and `ceiling` 0.65, on the three
// pictures at 1. Each moves the scene's picture (its sky and sun lose ridges).
const PLACED = [
  ['texture 1, ceiling 0.8', { texture: [[0, 1]], ceiling: [[0, 0.8]] }],
  ['texture 0.5, ceiling 0.65', { texture: [[0, 0.5]], ceiling: [[0, 0.65]] }],
];

for (const [label, extra] of PLACED) {
  test(`same as the reference: patterning with ${label}`, async () => {
    const placed = profileOf('environmental-patterning', { ...profile.effects[0].params, ...extra });
    const file = writeProfile(folder, placed, `placed ${label}`);
    for (const pictureName of ['chart', 'scene', 'photo']) {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, file, 1, folder, `placed-${slug(label)}-${pictureName}`);
      const got = await pageRender(session.page, picture, placed, 1);
      holdsBound(assert, `patterning with ${label} on ${pictureName}`, got, wanted);
    }
    const plain = await pageRender(session.page, pictures.scene, profile, 1);
    const got = await pageRender(session.page, pictures.scene, placed, 1);
    assert.ok(compare(got, plain).max > 2, `${label} gave the same scene as the test profile`);
  });
}

test('no console errors or failed requests while the effect was rendered', () => {
  assert.deepEqual(session.problems, []);
});
