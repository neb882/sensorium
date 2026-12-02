// Scene mirroring in the page, held to the Python renderer (sensorium/effects/scene_mirroring.py): the test profile on the
// two test pictures and the photograph at three intensities, a fold off the middle keeping the right side, a fold
// across the whole frame with the second fold, odd and thin shapes, and a profile that names it. The bound is the same
// as everywhere: 2 levels at most in any channel of any pixel, and under 0.5 on average. Sized to what a person would see
// (docs/PIPELINE.md, "Working fast").
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare } from './pagetools.mjs';
import { profileOf, writeProfile, holdsBound, noisyPicture, slug } from './effecttools.mjs';
import { opener } from './extratools.mjs';
import { draws, drawnAfter, openAndWait, lastPicture } from './uitools.mjs';

const INTENSITIES = [0.25, 0.5, 1];
const PROFILE = path.join(ROOT, 'tests/profiles/mirrored.json');
const PHOTOGRAPH = path.join(ROOT, 'docs/images/source.png');
const profile = JSON.parse(fs.readFileSync(PROFILE, 'utf8'));

let site, browser, session, folder;
const pictures = {};

before(async () => {
  folder = tempFolder('mirroring');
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

const PICTURES = ['chart', 'scene', 'photograph'];
const steady = (v) => [[0, v], [1, v]];
// A strength parameter starts at its default at intensity 0, so that intensity 0 leaves the picture as it is.
const rising = (v) => [[0, 0], [1, v]];

for (const pictureName of PICTURES) {
  for (const intensity of INTENSITIES) {
    test(`same as the reference: mirrored.json on ${pictureName} at ${intensity}`, async () => {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, PROFILE, intensity, folder, `${pictureName}-${intensity}`);
      const got = await pageRender(session.page, picture, profile, intensity);
      holdsBound(assert, `mirroring ${pictureName} ${intensity}`, got, wanted);
      if (intensity === 1) assert.ok(compare(got, picture).max > 2, `the mirror left ${pictureName} as it was`);
    });
  }
}

const SETTINGS = {
  'off the middle, the right side kept': { amount: rising(1), reach: steady(0.6), centre: steady(-0.15), side: steady(1) },
  'the whole frame, both folds': { amount: rising(1), reach: steady(2), four: steady(1) },
  'half strength, the line to the right': { amount: rising(0.5), reach: steady(1.2), centre: steady(0.3), four: steady(0.4) },
};

for (const [label, params] of Object.entries(SETTINGS)) {
  test(`same as the reference: ${label}`, async () => {
    const data = profileOf('scene-mirroring', params);
    const file = writeProfile(folder, data, label);
    for (const pictureName of PICTURES) {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, file, 1, folder, `${slug(label)}-${pictureName}`);
      const got = await pageRender(session.page, picture, data, 1);
      holdsBound(assert, `mirroring ${label} ${pictureName}`, got, wanted);
      assert.ok(compare(got, picture).max > 2, `${label} left ${pictureName} as it was`);
    }
  });
}

for (const [width, height] of [[53, 41], [41, 53], [1, 9], [9, 1], [1, 1]]) {
  test(`an odd shape matches the reference: ${width} by ${height}`, async () => {
    const picture = noisyPicture(folder, `odd-${width}x${height}`, width, height);
    const data = profileOf('scene-mirroring', SETTINGS['the whole frame, both folds']);
    const file = writeProfile(folder, data, `odd-${width}x${height}`);
    const wanted = referenceRender(picture.file, file, 1, folder, `odd-${width}x${height}-ref`);
    const got = await pageRender(session.page, picture, data, 1);
    holdsBound(assert, `mirroring ${width}x${height}`, got, wanted);
  });
}

test('a profile that names scene mirroring can be chosen, and is drawn', async () => {
  const served = opener({ extraProfiles: { mirrored: profile } });
  const opened = await openAndWait(browser, site, served);
  try {
    const { page } = opened;
    const option = page.locator('#profile-list option[value="mirrored"]');
    assert.equal(await option.isDisabled(), false, 'the page offers it');
    const before = await draws(page);
    await page.locator('#profile-list').selectOption('mirrored');
    await drawnAfter(page, before);
    assert.equal(await page.locator('#message').evaluate((box) => (box.hidden ? '' : box.textContent)), '', 'no refusal');
    const shown = await lastPicture(page);
    const sample = readPng(path.join(ROOT, 'web/sample.png'));
    assert.ok(compare(shown, sample).max > 2, 'the picture on show is not the sample as it is');
    assert.deepEqual(opened.problems, []);
  } finally {
    await opened.page.close();
  }
});

test('no console errors or failed requests while scene mirroring was rendered', () => {
  assert.deepEqual(session.problems, []);
});
