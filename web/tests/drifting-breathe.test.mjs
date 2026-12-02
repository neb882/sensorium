// Drifting's `breathe` in the page (FX-19), held to the Python renderer through tests/profiles/breathe.json: both
// test pictures at three intensities, and the frames of a clip at 0, 0.5 and 1 seconds. The bound is the same as
// everywhere: 2 levels at most in any channel of any pixel, and under 0.5 on average.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare } from './pagetools.mjs';
import { pythonSeeds, referenceClip, holdsBound } from './effecttools.mjs';

const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];
const PROFILE = path.join(ROOT, 'tests/profiles/breathe.json');

let site, browser, session, folder, profile, seed;
const pictures = {};

before(async () => {
  folder = tempFolder('drifting-breathe');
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
  [seed] = pythonSeeds(PROFILE); // the seed the Python's drifting drew, which the page is given
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** The test profile with `breathe` held at another value. */
const breathing = (value) => {
  const data = structuredClone(profile);
  data.effects[0].params.breathe = [[0, value], [1, value]];
  return data;
};

for (const pictureName of PICTURES) {
  for (const intensity of INTENSITIES) {
    test(`same as the reference: breathe 1 on ${pictureName} at ${intensity}`, async () => {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, PROFILE, intensity, folder, `${pictureName}-${intensity}`);
      const got = await pageRender(session.page, picture, profile, intensity, undefined, { seeds: [seed] });
      holdsBound(assert, `breathe ${pictureName} ${intensity}`, got, wanted);
      if (intensity === 1) {
        // The comparison is of a picture that `breathe` changed: it is neither the input nor the swirl.
        assert.ok(compare(got, picture).max > 2, `drifting left ${pictureName} as it was`);
        const swirl = await pageRender(session.page, picture, breathing(0), 1, undefined, { seeds: [seed] });
        assert.ok(compare(got, swirl).max > 2, `breathe 1 gave the picture of breathe 0 on ${pictureName}`);
      }
    });
  }
}

test('the frames of a clip match the reference: breathe 1 at 0, 0.5 and 1 seconds', async () => {
  // Three copies of the picture at 2 frames a second: frames 0, 1 and 2 are at 0, 0.5 and 1 seconds.
  const wanted = referenceClip(pictures.scene.file, PROFILE, 2, folder, 'clip', 3);
  const got = [];
  for (const [frame, seconds] of [[0, 0], [1, 0.5], [2, 1]]) {
    got.push(await pageRender(session.page, pictures.scene, profile, 1, undefined, { seeds: [seed], seconds }));
    holdsBound(assert, `breathe at ${seconds} seconds`, got[frame], wanted[frame]);
  }
  assert.ok(compare(got[0], got[1]).max > 2 && compare(got[1], got[2]).max > 2, 'the frames of the clip do not differ');
});

test('breathe 0.5 matches the reference, and is neither the swirl nor breathe 1', async () => {
  const data = breathing(0.5);
  const file = path.join(folder, 'half.json');
  fs.writeFileSync(file, JSON.stringify({ ...data, name: 'half' }));
  const wanted = referenceRender(pictures.scene.file, file, 1, folder, 'half');
  const got = await pageRender(session.page, pictures.scene, data, 1, undefined, { seeds: pythonSeeds(file) });
  holdsBound(assert, 'breathe 0.5', got, wanted);
  for (const other of [0, 1]) {
    const picture = await pageRender(session.page, pictures.scene, breathing(other), 1, undefined, { seeds: [seed] });
    assert.ok(compare(got, picture).max > 2, `breathe 0.5 gave the picture of breathe ${other}`);
  }
});

test('no console errors or failed requests while breathe was rendered', () => {
  assert.deepEqual(session.problems, []);
});
