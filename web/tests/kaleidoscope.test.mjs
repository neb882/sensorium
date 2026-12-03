// The kaleidoscope of scene mirroring in the page (FX-29), held to the Python renderer
// (sensorium/effects/scene_mirroring.py): at most 2 levels in any channel of any pixel, and under 0.5 on average.
//   - `tests/profiles/kaleidoscope.json` on both test pictures at three intensities (a still picture has not turned).
//   - Two settings on the scene and the photograph: 16 wedges over the upright fold and its second fold; 4 wedges
//     about a corner, the kept wedge pointing down and to the left, turning the other way.
//   - The disc clip through the test profile, each frame at its own seconds, at two intensities, so that the turn is
//     held to the Python's as the pattern spins.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare } from './pagetools.mjs';
import { profileOf, writeProfile, holdsBound, slug } from './effecttools.mjs';
import { FPS, makeClips, pythonRender, giveFrames, runSteps, playSteps, holdsClip, levels } from './tracertools.mjs';

const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];
const PROFILE = path.join(ROOT, 'tests/profiles/kaleidoscope.json');
const PHOTOGRAPH = path.join(ROOT, 'docs/images/source.png');
const profile = JSON.parse(fs.readFileSync(PROFILE, 'utf8'));

let site, browser, session, folder, clips;
const pictures = {};

before(async () => {
  folder = tempFolder('kaleidoscope');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  for (const name of PICTURES) {
    const file = path.join(folder, `${name}.png`);
    uv(['sensorium', 'synth', name, file]);
    pictures[name] = { file, ...readPng(file) };
  }
  pictures.photograph = { file: PHOTOGRAPH, ...readPng(PHOTOGRAPH) };
  clips = makeClips(folder);
  await giveFrames(session.page, 'disc', clips.disc);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const page = () => session.page;
const steady = (v) => [[0, v], [1, v]];
const rising = (v) => [[0, 0], [1, v]];

for (const pictureName of PICTURES) {
  for (const intensity of INTENSITIES) {
    test(`same as the reference: kaleidoscope.json on ${pictureName} at ${intensity}`, async () => {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, PROFILE, intensity, folder, `${pictureName}-${intensity}`);
      const got = await pageRender(page(), picture, profile, intensity);
      holdsBound(assert, `kaleidoscope ${pictureName} ${intensity}`, got, wanted);
      if (intensity === 1) assert.ok(compare(got, picture).max > 2, `the kaleidoscope left ${pictureName} as it was`);
    });
  }
}

const SETTINGS = {
  'sixteen wedges over both upright folds': { amount: rising(1), reach: steady(0.8), four: steady(1), kaleido: rising(1), segments: steady(16) },
  'four wedges about a corner, pointing down and left, turning back': { kaleido: rising(0.8), segments: steady(4.4), angle: steady(135), spin: steady(-30), kx: steady(0.1), ky: steady(0.2), core: steady(0.3) },
};

for (const [label, params] of Object.entries(SETTINGS)) {
  test(`a setting matches the reference: ${label}`, async () => {
    const data = profileOf('scene-mirroring', params);
    const file = writeProfile(folder, data, label);
    for (const pictureName of ['scene', 'photograph']) {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, file, 1, folder, `${slug(label)}-${pictureName}`);
      const got = await pageRender(page(), picture, data, 1);
      holdsBound(assert, `kaleidoscope ${label} ${pictureName}`, got, wanted);
      assert.ok(compare(got, picture).max > 2, `${label} left ${pictureName} as it was`);
    }
  });
}

for (const intensity of [0.5, 1]) {
  test(`same as the reference, every frame: kaleidoscope.json, disc, ${intensity}`, async () => {
    const clip = clips.disc;
    const label = `kaleidoscope, disc, ${intensity}`;
    const wanted = pythonRender(clip, PROFILE, intensity, FPS, path.join(folder, `disc-${intensity}`));
    const out = await runSteps(page(), [{ profile, options: {} }], playSteps('disc', { to: clip.count - 1, fps: FPS, intensity }));
    out.forEach((frame, n) => assert.equal(frame.error, undefined, `frame ${n}: ${frame.error}`));
    holdsClip(assert, label, out, wanted);
  });
}

test('no console errors or failed requests during the tests of the kaleidoscope', () => {
  assert.deepEqual(session.problems, []);
});
