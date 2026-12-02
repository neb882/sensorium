// WB-16: on a still picture, a short notice says what shows only over time, with a button that plays the test video. It is on
// for an effect whose module says it needs motion (tracers, nystagmus) while it is on, for a parameter its module names that is off
// its default (the swell of brightness alteration), and for a wave on a strength of an effect that is not off or whose
// depth at the intensity is above 0. It goes with a video, and when nothing holds.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, WEB } from './support.mjs';
import { draws, drawnAfter, openFirstLoad, openAndWait, chooseProfile, setSlider } from './uitools.mjs';
import { makeClip, loadClip } from './videotools.mjs';

let site, browser, recorded;
before(async () => {
  site = await serve();
  browser = await launch();
  recorded = await makeClip(browser);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

const note = (page) => page.locator('#motion-note');

/** A test with its own page, started as the page started before WB-16 (no profile, the sample picture). */
function pageTest(name, body) {
  test(name, async () => {
    const opened = await openAndWait(browser, site, openPage);
    try {
      await body(opened.page, opened);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

/** Chooses an effect alone and waits for its draw. */
async function alone(page, name) {
  const before = await draws(page);
  await page.locator('#effect-list').selectOption(name);
  await drawnAfter(page, before);
}

async function move(page, selector, value) {
  const before = await draws(page);
  await setSlider(page, selector, value);
  await drawnAfter(page, before);
}

/** A profile of one effect with a curve and waves on its strength, written at test time. */
const waved = (name, curve, waves, effect = 'colour-enhancement', param = 'vividness') => ({
  format: 1, name, class: 'test', about: 'Written by a test.',
  effects: [{ effect, standing: 'guessed', source: 'For a test.', params: { [param]: { curve, waves } } }],
});

pageTest('tracers and nystagmus alone on the photograph show the notice; colour suppression alone does not', async (page) => {
  assert.equal(await note(page).isVisible(), false, 'brightness alteration at its defaults: nothing');
  await alone(page, 'colour-suppression');
  assert.equal(await note(page).isVisible(), false, 'colour suppression alone');
  await alone(page, 'tracers');
  assert.equal(await note(page).isVisible(), true, 'tracers at the middle of its strength');
  assert.match(await note(page).textContent(), /moving picture/);
  await alone(page, 'nystagmus');
  assert.equal(await note(page).isVisible(), true, 'nystagmus at the middle of its strength');
  // Put back to the default, it is off and the notice goes.
  await move(page, '#param-0-speed', 0);
  assert.equal(await note(page).isVisible(), false, 'nystagmus at its default');
  await alone(page, 'tracers');
  assert.equal(await note(page).isVisible(), true);
  await move(page, '#param-0-opacity', 0);
  assert.equal(await note(page).isVisible(), false, 'tracers at its default');
  await move(page, '#param-0-opacity', 0.3);
  assert.equal(await note(page).isVisible(), true, 'and back on');
  await alone(page, 'drifting');
  assert.equal(await note(page).isVisible(), false, 'an effect whose module needs no motion');
});

pageTest('brightness alteration shows it when its swell is moved off the default, and not before', async (page) => {
  await alone(page, 'brightness-alteration');
  assert.equal(await page.locator('#param-0-stops').inputValue(), '-0.5');
  assert.equal(await page.locator('#param-0-swell').inputValue(), '0');
  assert.equal(await note(page).isVisible(), false, 'swell at its default');
  await move(page, '#param-0-swell', 0.6);
  assert.equal(await note(page).isVisible(), true, 'swell moved');
  await move(page, '#param-0-period', 10);
  assert.equal(await note(page).isVisible(), true, 'the period changes nothing about that');
  await move(page, '#param-0-swell', 0);
  assert.equal(await note(page).isVisible(), false, 'swell put back');
  await move(page, '#param-0-period', 4);
});

pageTest('brightness alteration with its stops at the default and its swell moved shows no notice, and with its stops moved it does', async (page) => {
  await alone(page, 'brightness-alteration');
  await move(page, '#param-0-stops', 0); // the effect is off: nothing is drawn, so nothing can come and go
  await move(page, '#param-0-swell', 0.6);
  assert.equal(await note(page).isVisible(), false, 'swell moved while the effect is off');
  await move(page, '#param-0-stops', -1);
  assert.equal(await note(page).isVisible(), true, 'and with the stops moved too');
  await move(page, '#param-0-stops', 0);
  assert.equal(await note(page).isVisible(), false, 'off again');
});

pageTest('a profile with a wave on a strength shows it: the wave of phase 0.25 at once, a wave with depth only where the effect is off, and not a wave of no depth', async (page) => {
  // Phase 0.25: the sine is 1 at second 0, so the strength is off its default on the still picture itself.
  await chooseProfile(page, waved('phased', [[0, 0], [1, 0.5]], [{ period: 4, depth: [[0, 0], [1, 0.5]], phase: 0.25 }]), 'phased.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await page.waitForFunction(() => !document.getElementById('motion-note').hidden);
  assert.equal(await note(page).isVisible(), true);
  // At intensity 0 the effect is off and the depth is 0: nothing.
  await move(page, '#intensity', 0);
  assert.equal(await note(page).isVisible(), false, 'intensity 0');
  await move(page, '#intensity', 0.6);
  assert.equal(await note(page).isVisible(), true);
  // A wave whose depth is above 0 at the intensity, on a strength that is at its default (off) at second 0.
  await chooseProfile(page, waved('deep', [[0, 0], [1, 0]], [{ period: 4, depth: [[0, 0], [1, 0.4]] }]), 'deep.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await page.waitForFunction(() => !document.getElementById('motion-note').hidden);
  assert.equal(await note(page).isVisible(), true, 'off at second 0, but waved');
  await move(page, '#intensity', 0);
  assert.equal(await note(page).isVisible(), false, 'and not at intensity 0, where the depth is 0');
  // A wave of depth 0 everywhere, on a strength that is off: nothing comes and goes.
  await chooseProfile(page, waved('flat', [[0, 0], [1, 0]], [{ period: 4, depth: [[0, 0], [1, 0]] }]), 'flat.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await page.waitForTimeout(300);
  assert.equal(await note(page).isVisible(), false, 'a wave with no depth');
  // A wave of no depth, but beside an effect that is on at this intensity: it is a wave on a strength of an effect that is not off.
  await chooseProfile(page, waved('on', [[0, 0], [1, 1]], [{ period: 4, depth: [[0, 0], [1, 0]] }]), 'on.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await move(page, '#intensity', 0.6);
  await page.waitForFunction(() => !document.getElementById('motion-note').hidden);
  assert.equal(await note(page).isVisible(), true, 'a wave beside an effect that is on');
  await move(page, '#intensity', 0);
  // A profile with no wave and an effect that needs no motion.
  await chooseProfile(page, { format: 1, name: 'plain', class: 'test', about: 'Written by a test.', effects: [{ effect: 'colour-enhancement', standing: 'guessed', source: 'For a test.', params: { vividness: [[0, 0], [1, 1]] } }] }, 'plain.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await page.waitForTimeout(300);
  assert.equal(await note(page).isVisible(), false, 'no wave');
  // A profile naming tracers: shown while the effect is on at the intensity, and gone at intensity 0.
  await chooseProfile(page, { format: 1, name: 'trails', class: 'test', about: 'Written by a test.', effects: [{ effect: 'tracers', standing: 'guessed', source: 'For a test.', params: { opacity: [[0, 0], [1, 0.8]] } }] }, 'trails.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await move(page, '#intensity', 0.6); // the intensity stays where it was put, which was 0
  await page.waitForFunction(() => !document.getElementById('motion-note').hidden);
  await move(page, '#intensity', 0);
  assert.equal(await note(page).isVisible(), false, 'tracers off at intensity 0');
  // A slider moved by hand on a waved strength holds it: no wave is left to show.
  await chooseProfile(page, waved('held', [[0, 0], [1, 0]], [{ period: 4, depth: [[0, 0], [1, 0.4]] }]), 'held.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await move(page, '#intensity', 0.6);
  await page.waitForFunction(() => !document.getElementById('motion-note').hidden);
  await move(page, '#param-0-vividness', 0);
  assert.equal(await note(page).isVisible(), false, 'a held value is not waved');
});

pageTest('the notice is gone on a video and on the test video, and its button plays the test video', async (page) => {
  await alone(page, 'tracers');
  assert.equal(await note(page).isVisible(), true);
  await loadClip(page, recorded);
  assert.equal(await note(page).isVisible(), false, 'a recorded video');
  const before = await draws(page);
  await page.locator('#picture-file').setInputFiles({ name: 'sample.png', mimeType: 'image/png', buffer: fs.readFileSync(path.join(WEB, 'sample.png')) });
  await drawnAfter(page, before);
  assert.equal(await note(page).isVisible(), true, 'a still picture again');
  // Its button loads the test video, and the notice, being for a still picture, goes.
  const count = await draws(page);
  await page.locator('#motion-try').click();
  await page.locator('#transport').waitFor({ state: 'visible' });
  await drawnAfter(page, count);
  assert.equal(await page.locator('#test-video-note').isVisible(), true, 'the test video is on show');
  assert.equal(await note(page).isVisible(), false, 'on the test video');
  assert.equal(await page.locator('#motion-try').evaluate((e) => e.textContent), await page.locator('#test-video').evaluate((e) => e.textContent), 'it is labelled as the other button is: the clip it loads is paused, as that one is');
  assert.equal(await page.locator('#motion-try').evaluate((e) => e.textContent), 'Try the test video');
  assert.equal(await page.locator('#play').textContent(), 'Play', 'and the clip it loaded is paused');
});

test('the first load of the first listed profile shows the notice, in the row under the held part', async () => {
  const opened = await openFirstLoad(browser, site, openPage);
  const { page } = opened;
  try {
    await note(page).waitFor({ state: 'visible' });
    assert.equal(await page.locator('#motion-note').evaluate((e) => Boolean(e.closest('#stage'))), false);
    const height = await page.locator('#motion-try').evaluate((e) => e.getBoundingClientRect().height);
    assert.ok(height >= 40 - 0.01, `the button is ${height} pixels high`);
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});
