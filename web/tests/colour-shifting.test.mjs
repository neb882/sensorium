// Shifting colour in the page (WB-25), held to the Python renderer (sensorium/effects/colour_shifting.py) with the
// Python's own seed given: tests/profiles/shifting.json on both test pictures at three intensities, `tint` at 0.6 on
// both, the frames at 0 and 2 seconds of a clip, `march` (FX-24) at 1 and 2 seconds of a clip, and `spare` 1 (FX-27) on
// both pictures at three intensities and with `march` at 1 and 2 seconds of a clip. The bound is the
// same as everywhere: 2 levels at most in any channel of any pixel, and under 0.5 on average.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare } from './pagetools.mjs';
import { profileOf, writeProfile, pythonSeeds, referenceClip, holdsBound } from './effecttools.mjs';

const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];
const PROFILE = path.join(ROOT, 'tests/profiles/shifting.json');

let site, browser, session, folder, profile;
const pictures = {};

before(async () => {
  folder = tempFolder('colour-shifting');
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
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

for (const pictureName of PICTURES) {
  for (const intensity of INTENSITIES) {
    test(`same as the reference: shifting on ${pictureName} at ${intensity}`, async () => {
      const picture = pictures[pictureName];
      const seeds = pythonSeeds(PROFILE);
      const wanted = referenceRender(picture.file, PROFILE, intensity, folder, `${pictureName}-${intensity}`);
      const got = await pageRender(session.page, picture, profile, intensity, undefined, { seeds });
      holdsBound(assert, `shifting ${pictureName} ${intensity}`, got, wanted);
      if (intensity === 1) assert.ok(compare(got, picture).max > 2, `shifting left ${pictureName} as it was`);
    });
  }
}

// The test profile with `tint` added: patches of the picture with little colour are washed with a hue.
const TINTED = profileOf('colour-shifting', { ...JSON.parse(fs.readFileSync(PROFILE, 'utf8')).effects[0].params, tint: [[0, 0], [1, 0.6]] });

for (const pictureName of PICTURES) {
  test(`same as the reference: tint 0.6 on ${pictureName}`, async () => {
    const file = writeProfile(folder, TINTED, 'tinted');
    const picture = pictures[pictureName];
    const wanted = referenceRender(picture.file, file, 1, folder, `tinted-${pictureName}`);
    const got = await pageRender(session.page, picture, TINTED, 1, undefined, { seeds: pythonSeeds(file) });
    holdsBound(assert, `tint 0.6 ${pictureName}`, got, wanted);
    // The tint moves the page's picture, as it moves the Python's: without it the picture is another one.
    const untinted = await pageRender(session.page, picture, profile, 1, undefined, { seeds: pythonSeeds(PROFILE) });
    assert.ok(compare(got, untinted).max > 2, `tint 0.6 gave the same picture as tint 0 on ${pictureName}`);
  });
}

test('the frames of a clip match the reference at 0 and 2 seconds', async () => {
  const file = writeProfile(folder, TINTED, 'tinted-clip');
  const seeds = pythonSeeds(file);
  // Three copies of the scene at 1 frame a second: frames 0 and 2 are at 0 and 2 seconds. At `speed` 0.5 the frame at
  // 2 seconds is a whole step on.
  const wanted = referenceClip(pictures.scene.file, file, 1, folder, 'clip', 3);
  const first = await pageRender(session.page, pictures.scene, TINTED, 1, undefined, { seeds, seconds: 0 });
  const last = await pageRender(session.page, pictures.scene, TINTED, 1, undefined, { seeds, seconds: 2 });
  holdsBound(assert, 'shifting at 0 seconds', first, wanted[0]);
  holdsBound(assert, 'shifting at 2 seconds', last, wanted[2]);
  assert.ok(compare(first, last).max > 2, 'the frames at 0 and 2 seconds do not differ');
});

// FX-24: `march` turns every hue by 20 degrees a second on top of the tinted profile. A still is the frame at 0
// seconds, so the march is tried on the frames at 1 and 2 seconds of a clip. The tint's roll-off off the highlights is
// in every tinted render above (the chart's grey ramp and the scene's pale sky reach past it).
const MARCHED = profileOf('colour-shifting', { ...TINTED.effects[0].params, march: [[0, 0], [1, 20]] });

test('march: the frames of a clip match the reference at 1 and 2 seconds', async () => {
  const file = writeProfile(folder, MARCHED, 'marched-clip');
  const seeds = pythonSeeds(file);
  const wanted = referenceClip(pictures.scene.file, file, 1, folder, 'marched', 3);
  const one = await pageRender(session.page, pictures.scene, MARCHED, 1, undefined, { seeds, seconds: 1 });
  const two = await pageRender(session.page, pictures.scene, MARCHED, 1, undefined, { seeds, seconds: 2 });
  holdsBound(assert, 'march at 1 second', one, wanted[1]);
  holdsBound(assert, 'march at 2 seconds', two, wanted[2]);
  // The march moves the page's picture: without it the frame at 2 seconds is another one.
  const still = await pageRender(session.page, pictures.scene, TINTED, 1, undefined, { seeds: pythonSeeds(file), seconds: 2 });
  assert.ok(compare(two, still).max > 2, 'march 20 gave the same frame at 2 seconds as march 0');
});

// The march in a course: it is steady, so its rate is held at the intensity set, and its turn is weighted by its share
// (its curve at the frame's intensity over its curve at the intensity set). Before the share a come-down ended with every
// hue still turned by the march's whole rate times the seconds gone (on 2026-12-04, 180 degrees at the end of a 30-second
// DMT course).
test("march in a course: halfway down a come-down the frame is the Python's, and the come-down's end is the picture", async () => {
  const file = writeProfile(folder, MARCHED, 'marched-course');
  const seeds = pythonSeeds(file);
  // At 2 seconds of a 3-second clip with a 2-second come-down the course is at 0.5 (render_at.py: SEED RISE FALL LENGTH).
  const out = path.join(folder, 'marched-course.png');
  uv(['web/tests/render_at.py', pictures.scene.file, file, '1', '2', out, '0', '0', '2', '3']);
  const got = await pageRender(session.page, pictures.scene, MARCHED, 0.5, undefined, { seeds, seconds: 2, hold: 1 });
  holdsBound(assert, 'march halfway down a come-down', got, readPng(out));
  // At the come-down's end the course is at 0 and the march's rate still held: the picture itself.
  const end = await pageRender(session.page, pictures.scene, MARCHED, 0, undefined, { seeds, seconds: 2.75, hold: 1 });
  const left = compare(end, pictures.scene);
  assert.ok(left.max <= 1, `the come-down's end left the picture changed by up to ${left.max} levels`);
});

// FX-27: `spare` 1 keeps the turn of `amount` and `march` off the highlights.
const SPARED = profileOf('colour-shifting', { ...JSON.parse(fs.readFileSync(PROFILE, 'utf8')).effects[0].params, spare: [[0, 1]] });

test('spare 1 matches the reference on both pictures at three intensities', async () => {
  const file = writeProfile(folder, SPARED, 'spared');
  const seeds = pythonSeeds(file);
  for (const pictureName of PICTURES) {
    for (const intensity of INTENSITIES) {
      const picture = pictures[pictureName];
      const label = `spared-${pictureName}-${intensity}`;
      const wanted = referenceRender(picture.file, file, intensity, folder, label);
      const got = await pageRender(session.page, picture, SPARED, intensity, undefined, { seeds });
      holdsBound(assert, label, got, wanted);
    }
  }
  // The scene's pale sky is spared: the picture differs from the unspared one.
  const unspared = await pageRender(session.page, pictures.scene, profile, 1, undefined, { seeds });
  const spared = await pageRender(session.page, pictures.scene, SPARED, 1, undefined, { seeds });
  assert.ok(compare(spared, unspared).max > 2, 'spare 1 gave the same picture as spare 0 on the scene');
});

test('spare 1 with march: the frames of a clip match the reference at 1 and 2 seconds', async () => {
  const marchedSpared = profileOf('colour-shifting', { ...MARCHED.effects[0].params, spare: [[0, 1]] });
  const file = writeProfile(folder, marchedSpared, 'marched-spared-clip');
  const seeds = pythonSeeds(file);
  const wanted = referenceClip(pictures.scene.file, file, 1, folder, 'marched-spared', 3);
  const one = await pageRender(session.page, pictures.scene, marchedSpared, 1, undefined, { seeds, seconds: 1 });
  const two = await pageRender(session.page, pictures.scene, marchedSpared, 1, undefined, { seeds, seconds: 2 });
  holdsBound(assert, 'march spared at 1 second', one, wanted[1]);
  holdsBound(assert, 'march spared at 2 seconds', two, wanted[2]);
});

test('no console errors or failed requests while the effect was rendered', () => {
  assert.deepEqual(session.problems, []);
});
