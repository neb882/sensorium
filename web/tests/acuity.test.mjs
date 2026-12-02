// Sharper detail and the stretched and placed blur in the page (WB-24), held to the Python renderer
// (sensorium/effects/visual_acuity_enhancement.py, and `stretched` and `place` in visual_acuity_suppression.py):
// the two test profiles on the two test pictures at three intensities, the blur at three angles with `across` 0.1,
// with a pass left out (`across` 0) and at `place` -1 and 1, and the deliriant draft chosen in the page. The bound
// is the same as everywhere: 2 levels at most in any channel of any pixel, and under 0.5 on average.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare } from './pagetools.mjs';
import { profileOf, writeProfile, holdsBound } from './effecttools.mjs';
import { draws, drawnAfter, openAndWait, lastPicture } from './uitools.mjs';

const INTENSITIES = [0.25, 0.5, 1];
const PROFILES = ['sharpen', 'smear'];

let site, browser, session, folder;
const pictures = {};

before(async () => {
  folder = tempFolder('acuity');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  for (const name of ['chart', 'scene']) {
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

for (const name of PROFILES) {
  const file = path.join(ROOT, 'tests/profiles', `${name}.json`);
  const profile = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const pictureName of ['chart', 'scene']) {
    for (const intensity of INTENSITIES) {
      test(`same as the reference: ${name}.json on ${pictureName} at ${intensity}`, async () => {
        const picture = pictures[pictureName];
        const wanted = referenceRender(picture.file, file, intensity, folder, `${name}-${pictureName}-${intensity}`);
        const got = await pageRender(session.page, picture, profile, intensity);
        holdsBound(assert, `${name} ${pictureName} ${intensity}`, got, wanted);
        if (intensity === 1) assert.ok(compare(got, picture).max > 2, `${name} left ${pictureName} as it was`);
      });
    }
  }
}

// The blur's own paths: a pass across and a pass down with two standard deviations (0 and 90 degrees), the two line
// passes (45), one line pass alone (`across` 0), and the place weight on a round blur and on a stretched one.
const BLURS = [
  ['angle 0, across 0.1', { across: 0.1, angle: 0, place: 0 }],
  ['angle 45, across 0.1', { across: 0.1, angle: 45, place: 0 }],
  ['angle 90, across 0.1', { across: 0.1, angle: 90, place: 0 }],
  ['angle 45, across 0', { across: 0, angle: 45, place: 0 }],
  ['place -1, a round blur', { across: 1, angle: 90, place: -1 }],
  ['place 1, angle 45, across 0.1', { across: 0.1, angle: 45, place: 1 }],
];

for (const [label, { across, angle, place }] of BLURS) {
  test(`the blur is the reference's: ${label}`, async () => {
    const data = profileOf('visual-acuity-suppression', { blur: [[0, 0], [1, 0.02]], across: [[0, across]], angle: [[0, angle]], place: [[0, place]] });
    const file = writeProfile(folder, data, label);
    const picture = pictures.scene;
    const wanted = referenceRender(picture.file, file, 1, folder, `blur-${label.replace(/[^a-z0-9]+/g, '-')}`);
    const got = await pageRender(session.page, picture, data, 1);
    holdsBound(assert, `blur ${label}`, got, wanted);
    assert.ok(compare(got, picture).max > 2, `${label} left the picture as it was`);
  });
}

test('dph-datura-draft can be chosen in the page, and is drawn at intensity 1', async () => {
  const opened = await openAndWait(browser, site, openPage);
  try {
    const { page } = opened;
    const option = page.locator('#profile-list option[value="dph-datura-draft"]');
    assert.equal(await option.isDisabled(), false, 'the page offers it');
    assert.equal(await option.textContent(), 'dph-datura-draft', 'and does not say it needs effects the page lacks');
    let before = await draws(page);
    await page.locator('#profile-list').selectOption('dph-datura-draft');
    await drawnAfter(page, before);
    before = await draws(page);
    await page.locator('#intensity').fill('1');
    await drawnAfter(page, before);
    assert.equal(await page.locator('#profile-list').inputValue(), 'dph-datura-draft');
    assert.equal(await page.locator('#message').evaluate((box) => (box.hidden ? '' : box.textContent)), '', 'no refusal');
    const shown = await lastPicture(page);
    const sample = readPng(path.join(ROOT, 'web/sample.png'));
    assert.ok(compare(shown, sample).max > 2, 'the picture on show is not the sample as it is');
    assert.deepEqual(opened.problems, []);
  } finally {
    await opened.page.close();
  }
});

test('no console errors or failed requests while the two effects were rendered', () => {
  assert.deepEqual(session.problems, []);
});
