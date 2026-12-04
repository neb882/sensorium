// Visual disconnection in the page (FX-33), held to the Python renderer: at most 2 levels in any channel of any pixel,
// and under 0.5 on average.
//   - Through `tests/profiles/disconnection.json` on both pictures at three intensities, and on two odd shapes.
//   - Every parameter at the top of its range but `soft` (0, the sharpest edge), on the scene.
//   - The roundest window and the widest rim at distances 0.01 and 0.2, where the window's shape is still growing.
//   - The ketamine draft's own case (about intensity 0.3): distance 0.035, soft 0.18, round 0.25, where the corners are
//     made at least as round as the rim is wide (FX-46, round 2).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare } from './pagetools.mjs';
import { profileOf, writeProfile, holdsBound, noisyPicture } from './effecttools.mjs';

const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];
const PROFILE = path.join(ROOT, 'tests/profiles/disconnection.json');
const profile = JSON.parse(fs.readFileSync(PROFILE, 'utf8'));

let site, browser, session, folder;
const pictures = {};

before(async () => {
  folder = tempFolder('visual-disconnection');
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

const page = () => session.page;

for (const pictureName of PICTURES) {
  for (const intensity of INTENSITIES) {
    test(`same as the reference: visual-disconnection on ${pictureName} at ${intensity}`, async () => {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, PROFILE, intensity, folder, `disconnection-${pictureName}-${intensity}`);
      const got = await pageRender(page(), picture, profile, intensity);
      holdsBound(assert, `disconnection ${pictureName} ${intensity}`, got, wanted);
      assert.ok(compare(got, picture).max > 2, `visual-disconnection left ${pictureName} as it was`);
    });
  }
}

test('the tops of the ranges with a sharp edge match the reference', async () => {
  const flat = (v) => [[0, v], [1, v]];
  const data = profileOf('visual-disconnection', {
    distance: [[0, 0], [1, 1]], void: flat(0.5), soft: flat(0), round: flat(1), dim: [[0, 0], [1, 1]],
  });
  const file = writeProfile(folder, data, 'tops');
  for (const intensity of [0.5, 1]) {
    const wanted = referenceRender(pictures.scene.file, file, intensity, folder, `tops-${intensity}`);
    const got = await pageRender(page(), pictures.scene, data, intensity);
    holdsBound(assert, `tops ${intensity}`, got, wanted);
  }
});

test('a window still growing out of the whole frame matches the reference', async () => {
  const flat = (v) => [[0, v], [1, v]];
  const data = profileOf('visual-disconnection', { distance: [[0, 0], [1, 0.2]], soft: flat(0.2), round: flat(1) });
  const file = writeProfile(folder, data, 'growing');
  for (const intensity of [0.05, 1]) {
    const wanted = referenceRender(pictures.scene.file, file, intensity, folder, `growing-${intensity}`);
    const got = await pageRender(page(), pictures.scene, data, intensity);
    holdsBound(assert, `growing ${intensity}`, got, wanted);
  }
});

test('the ketamine draft\'s window, its corners as round as its rim is wide, matches the reference', async () => {
  const flat = (v) => [[0, v], [1, v]];
  const data = profileOf('visual-disconnection', { distance: [[0, 0], [1, 0.035]], soft: flat(0.18), round: flat(0.25) });
  const file = writeProfile(folder, data, 'least-round');
  for (const name of PICTURES) {
    const wanted = referenceRender(pictures[name].file, file, 1, folder, `least-round-${name}`);
    const got = await pageRender(page(), pictures[name], data, 1);
    holdsBound(assert, `least round ${name}`, got, wanted);
  }
});

for (const [width, height] of [[53, 41], [41, 53]]) {
  test(`an odd shape matches the reference: visual-disconnection, ${width} by ${height}`, async () => {
    const picture = noisyPicture(folder, `odd-${width}x${height}`, width, height);
    const wanted = referenceRender(picture.file, PROFILE, 1, folder, `odd-${width}x${height}-ref`);
    const got = await pageRender(page(), picture, profile, 1);
    holdsBound(assert, `disconnection ${width}x${height}`, got, wanted);
  });
}
