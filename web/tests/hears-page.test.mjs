// FX-35 in the page: a video's sound is worked out into the features a picture parameter hears, in the sound worker, and the
// draw reads them at the time of the frame on show. A clip with sound is made in the test browser (soundtools.mjs). The
// worker's features are held to features.js run in Node on the very samples the worker holds, and the slider of a parameter
// that hears to `valuesOf` with those features at the frame's time. features.js itself is held to the Python by
// hears.test.mjs. Nobody listens to anything here.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from './support.mjs';
import { openAndWait, chooseProfile, draws, drawnAfter } from './uitools.mjs';
import { loadClip } from './videotools.mjs';
import { soundClip, pageTrack } from './soundtools.mjs';
import { hearing, heardAt, FEATURES } from '../lib/sound/features.js';
import { parseProfile, valuesOf, comeUp } from '../lib/profile.js';

const HEARS = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/hears.json'), 'utf8'));
const EFFECTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/effects.json'), 'utf8'));

let site, browser, clip;
before(async () => {
  site = await serve();
  browser = await launch();
  const maker = await openPage(browser, site);
  try {
    clip = await soundClip(maker.page, { seconds: 3 });
  } finally {
    await maker.page.close();
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
});

test('the worker works out the features of the video\'s sound, and the slider of a parameter that hears reads them at the frame\'s time', { timeout: 240000 }, async () => {
  const { page, problems } = await openAndWait(browser, site, openPage);
  try {
    await loadClip(page, clip, 'sound.webm');
    await chooseProfile(page, HEARS, 'hears.json');
    await page.waitForFunction(() => window.sensorium.soundFeatures() !== null, null, { timeout: 60000 });
    const features = await page.evaluate(() => window.sensorium.soundFeatures());
    // The very samples the worker works from: the sound the effects start from, as 32-bit numbers, which the worker holds
    // as 64-bit copies of 32-bit numbers.
    const input = await pageTrack(page, 'input');
    const node = hearing(input.channels.map((x) => Float64Array.from(x)), input.rate);
    assert.ok(Math.abs(features.step - node.step) < 1e-15);
    for (const name of FEATURES) {
      assert.equal(features[name].length, node[name].length, name);
      let worst = 0;
      for (let k = 0; k < node[name].length; k++) worst = Math.max(worst, Math.abs(features[name][k] - node[name][k]));
      assert.ok(worst <= 1e-9, `${name} differs by ${worst}`);
    }
    // The video is paused at a time in its sound, and the frame there is drawn; its slider is the profile's value with the
    // features at that frame's time.
    const profile = parseProfile(HEARS, EFFECTS);
    // The time the sound moves vividness most (the sound comes in at the start, an onset), and one in the steady middle.
    const intensitySet = Number(await page.locator('#intensity').inputValue());
    let most = 0.1;
    for (let t = 0.05; t < 2.8; t += 0.01) {
      const at = (x) => valuesOf(profile.effects[0], intensitySet, {}, x, intensitySet, heardAt(node, x)).vividness;
      if (at(t) > at(most)) most = t;
    }
    for (const [seconds, moves] of [[1.55, false], [most, true]]) {
      const before = await draws(page);
      await page.evaluate((t) => { const video = window.sensorium.videoElement(); video.pause(); video.currentTime = t; }, seconds);
      await drawnAfter(page, before);
      await page.waitForTimeout(300); // the sought frame is the last drawn
      const shown = await page.evaluate(() => window.sensorium.shownSeconds());
      const intensity = Number(await page.locator('#intensity').inputValue());
      const slider = Number(await page.locator('.param[data-place="0"][data-param="vividness"] input').inputValue());
      const want = valuesOf(profile.effects[0], comeUp(intensity, shown, 0), {}, shown, intensity, heardAt(node, shown)).vividness;
      const deaf = valuesOf(profile.effects[0], intensity, {}, shown, intensity, null).vividness;
      assert.ok(Math.abs(slider - want) <= 1e-9, `at ${shown} s the slider is ${slider}, the features give ${want}`);
      if (moves) assert.ok(want - deaf > 0.01, `at ${shown} s the sound moves vividness (${deaf} with no sound, ${want} with it)`);
    }
    assert.deepEqual(problems, [], 'no console errors or failed requests');
  } finally {
    await page.close();
  }
});
