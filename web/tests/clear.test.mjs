// `clear` in the page (FX-21): a middle part of the frame that keeps no colour fringe and no stepped copy, held to the
// Python renderer. Each effect through its test profile with `clear` 0.33 (tests/profiles/clear-fringes.json,
// clear-copies.json) on both pictures at three intensities, a tall frame where the fitted height is a part of the
// width, copies with `place` and `rays` beside `clear`, and that the pixels within 0.3 of the fitted height of the
// centre are the input's own bytes. The bound is the same as everywhere: 2 levels at most in any channel of any pixel,
// and under 0.5 on average. That `clear` 0 gives the floats of the module as it was is held for stepped copies by
// stepped-copies-rays.test.mjs, against web/tests/stepped-copies-before.mjs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare } from './pagetools.mjs';
import { profileOf, writeProfile, holdsBound, noisyPicture } from './effecttools.mjs';
import { span } from '../effects/nystagmus.js';

const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];
const PROFILES = { 'clear-fringes': 'chromatic-aberration', 'clear-copies': 'stepped-copies' };

let site, browser, session, folder;
const pictures = {};

before(async () => {
  folder = tempFolder('clear');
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

// The pixels within `radius` of the fitted height from the centre are the input's own bytes.
function middleIsTheInputs(label, got, picture, radius) {
  const side = span(picture.height, picture.width);
  let checked = 0;
  for (let y = 0; y < picture.height; y++) {
    for (let x = 0; x < picture.width; x++) {
      if (Math.hypot(x - (picture.width - 1) / 2, y - (picture.height - 1) / 2) > radius * side) continue;
      checked++;
      for (let c = 0; c < 3; c++) {
        const i = (y * picture.width + x) * 3 + c;
        if (got.rgb[i] !== picture.rgb[i]) assert.fail(`${label}: pixel ${x}, ${y} channel ${c} is ${got.rgb[i]}, not the input's ${picture.rgb[i]}`);
      }
    }
  }
  assert.ok(checked > 100, `${label}: only ${checked} pixels were checked`);
}

for (const [name, effect] of Object.entries(PROFILES)) {
  const file = path.join(ROOT, `tests/profiles/${name}.json`);
  const profile = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const pictureName of PICTURES) {
    for (const intensity of INTENSITIES) {
      test(`same as the reference: ${name} on ${pictureName} at ${intensity}`, async () => {
        const picture = pictures[pictureName];
        const wanted = referenceRender(picture.file, file, intensity, folder, `${name}-${pictureName}-${intensity}`);
        const got = await pageRender(session.page, picture, profile, intensity);
        holdsBound(assert, `${name} ${pictureName} ${intensity}`, got, wanted);
        if (intensity === 1) {
          assert.ok(compare(got, picture).max > 2, `${name} left ${pictureName} as it was`);
          middleIsTheInputs(`${name} ${pictureName}`, got, picture, 0.3);
        }
      });
    }
  }
  test(`${name} is not the effect without a clear middle`, async () => {
    const picture = pictures.scene;
    const clear = await pageRender(session.page, picture, profile, 1);
    const plain = JSON.parse(JSON.stringify(profile));
    plain.effects[0].params.clear = [[0, 0], [1, 0]];
    const without = await pageRender(session.page, picture, plain, 1);
    assert.ok(compare(clear, without).max > 2, `clear 0.33 gives the picture of clear 0 (${effect})`);
  });
}

// A tall frame, where the fitted height is nine sixteenths of the width, and a wide one, through settings the profiles
// leave alone.
const SETTINGS = [
  ['chromatic-aberration', 'outward 0', { spread: [[0, 0], [1, 0.04]], outward: [[0, 0]], angle: [[0, 20]], clear: [[0, 0.4]] }],
  ['stepped-copies', 'place 0.5', { reach: [[0, 0], [1, 0.1]], place: [[0, 0.5]], clear: [[0, 0.33]] }],
  ['stepped-copies', 'rays 1, place -0.5', { reach: [[0, 0], [1, 0.1]], rays: [[0, 1]], place: [[0, -0.5]], clear: [[0, 0.5]] }],
  ['stepped-copies', 'clear 0.6', { reach: [[0, 0], [1, 0.12]], clear: [[0, 0.6]] }],
];
for (const [effect, label, params] of SETTINGS) {
  for (const [width, height] of [[53, 41], [41, 53], [96, 54]]) {
    test(`${effect} with ${label} matches the reference on ${width} by ${height}`, async () => {
      const picture = noisyPicture(folder, `clear-${effect}-${width}x${height}`, width, height);
      const data = profileOf(effect, params);
      const file = writeProfile(folder, data, `clear-${effect}-${label.replace(/\W+/g, '-')}-${width}x${height}`);
      const wanted = referenceRender(picture.file, file, 1, folder, `clear-${effect}-${label.replace(/\W+/g, '-')}-${width}x${height}-ref`);
      const got = await pageRender(session.page, picture, data, 1);
      holdsBound(assert, `${effect} ${label} ${width}x${height}`, got, wanted);
    });
  }
}
