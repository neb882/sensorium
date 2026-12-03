// Mist that moves and static in patches (FX-23) in the page, held to the Python render: `patchy` of visual haze and
// visual noise at 0.5 and 1 on both pictures at three intensities, with the Python's seed given, and the frames of a
// clip at 0 and 2 seconds, where the haze has risen and the patches have drifted. Visual haze's `floor` 1 (FX-27), with
// `patchy` 0 and 1, on both pictures at three intensities. The bound is the same as everywhere:
// 2 levels at most in any channel of any pixel, and under 0.5 on average.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder } from './support.mjs';
import { referenceRender, pageRender, ready, compare } from './pagetools.mjs';
import { profileOf, writeProfile, pythonSeeds, referenceClip, holdsBound } from './effecttools.mjs';

const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];

// The settings tried, by effect: the strength rises to its value at intensity 1, and the rest are held.
const SETTINGS = {
  'visual-haze': (patchy) => ({ density: [[0, 0], [1, 0.8]], lightness: [[0, 0.3]], patchy: [[0, patchy]], rise: [[0, 0.2]] }),
  'visual-noise': (patchy) => ({ amount: [[0, 0], [1, 0.25]], colour: [[0, 0.6]], patchy: [[0, patchy]] }),
};

let site, browser, session, folder;
const pictures = {};

before(async () => {
  folder = tempFolder('patches');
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

for (const effect of Object.keys(SETTINGS)) {
  for (const patchy of [0.5, 1]) {
    test(`${effect} with patchy ${patchy} matches the reference on both pictures at three intensities`, async () => {
      const data = profileOf(effect, SETTINGS[effect](patchy));
      const file = writeProfile(folder, data, `${effect}-patchy-${patchy}`);
      const seeds = pythonSeeds(file);
      assert.ok(Number.isInteger(seeds[0]), 'the Python effect drew a seed');
      const even = profileOf(effect, SETTINGS[effect](0));
      for (const pictureName of PICTURES) {
        for (const intensity of INTENSITIES) {
          const label = `${effect}-${patchy}-${pictureName}-${intensity}`;
          const wanted = referenceRender(pictures[pictureName].file, file, intensity, folder, label);
          const got = await pageRender(session.page, pictures[pictureName], data, intensity, undefined, { seeds });
          holdsBound(assert, label, got, wanted);
          if (intensity === 1) {
            // The comparison is of a picture the patches changed: without them the picture is another one.
            const unpatched = await pageRender(session.page, pictures[pictureName], even, 1, undefined, { seeds });
            assert.ok(compare(got, unpatched).max > 2, `${label}: patchy gave the same picture as the even ${effect}`);
          }
        }
      }
    });
  }
}

for (const effect of Object.keys(SETTINGS)) {
  test(`${effect} with patchy 1 matches the reference at 0 and 2 seconds of a clip`, async () => {
    const data = profileOf(effect, SETTINGS[effect](1));
    const file = writeProfile(folder, data, `${effect}-clip`);
    const seeds = pythonSeeds(file);
    const fps = 0.5; // frame n is at 2n seconds
    const wanted = referenceClip(pictures.scene.file, file, fps, folder, `${effect}-clip`, 2);
    const got = [];
    for (let i = 0; i < wanted.length; i++) {
      got.push(await pageRender(session.page, pictures.scene, data, 1, undefined, { seeds, seconds: i / fps }));
      holdsBound(assert, `${effect} clip, frame ${i}`, got[i], wanted[i]);
    }
    assert.ok(compare(got[0], got[1]).max > 2, `${effect}: the frames at 0 and 2 seconds do not differ`);
  });
}

for (const patchy of [0, 1]) {
  test(`visual-haze with floor 1 and patchy ${patchy} matches the reference on both pictures at three intensities`, async () => {
    const data = profileOf('visual-haze', { ...SETTINGS['visual-haze'](patchy), floor: [[0, 1]] });
    const file = writeProfile(folder, data, `visual-haze-floor-${patchy}`);
    const seeds = pythonSeeds(file);
    const unfloored = profileOf('visual-haze', SETTINGS['visual-haze'](patchy));
    for (const pictureName of PICTURES) {
      for (const intensity of INTENSITIES) {
        const label = `visual-haze-floor-${patchy}-${pictureName}-${intensity}`;
        const wanted = referenceRender(pictures[pictureName].file, file, intensity, folder, label);
        const got = await pageRender(session.page, pictures[pictureName], data, intensity, undefined, { seeds });
        holdsBound(assert, label, got, wanted);
        if (intensity === 1) {
          // The floor moves the page's picture: without it the picture is another one, and its top row is the input's.
          const plain = await pageRender(session.page, pictures[pictureName], unfloored, 1, undefined, { seeds });
          assert.ok(compare(got, plain).max > 2, `${label}: floor 1 gave the same picture as floor 0`);
          const source = pictures[pictureName];
          let most = 0;
          for (let i = 0; i < got.width * 3; i++) most = Math.max(most, Math.abs(got.rgb[i] - source.rgb[i]));
          assert.equal(most, 0, `${label}: the top row is not the input's`);
        }
      }
    }
  });
}

test('no console errors or failed requests while the patches were rendered', () => {
  assert.deepEqual(session.problems, []);
});
