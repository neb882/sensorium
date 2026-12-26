// FX-35 in the page: a video's sound is worked out into the features a picture parameter hears, in the sound worker, and the
// draw reads them at the time of the frame on show. A clip with sound is made in the test browser (soundtools.mjs). The
// worker's features are held to features.js run in Node on the very samples the worker holds, and the slider of a parameter
// that hears to `valuesOf` with those features at the frame's time. features.js itself is held to the Python by
// hears.test.mjs. An entry that shapes its feature (FX-56) is drawn from its shaped series, on the screen and in a saved
// video. Nobody listens to anything here.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from './support.mjs';
import { openAndWait, chooseProfile, draws, drawnAfter } from './uitools.mjs';
import { loadClip } from './videotools.mjs';
import { soundClip, pageTrack } from './soundtools.mjs';
import { hearing, heardAt, FEATURES, keyOf } from '../lib/sound/features.js';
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
      await page.waitForFunction((t) => Math.abs(window.sensorium.shownSeconds() - t) < 0.15, seconds); // the frame before the move can be drawn once more first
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

// FX-56: the test profile with the `onset` entry of vividness late by 0.3 s and falling over 1 second.
const SHAPED = structuredClone(HEARS);
Object.assign(SHAPED.effects[0].params.vividness.hears[0], { lag: 0.3, fall: 1.0 });

test('a parameter whose entry shapes its feature reads the shaped series: the slider is valuesOf with the features handed the profile, at three times', { timeout: 240000 }, async () => {
  const { page, problems } = await openAndWait(browser, site, openPage);
  try {
    await loadClip(page, clip, 'sound.webm');
    await chooseProfile(page, SHAPED, 'hears.json');
    await page.waitForFunction(() => window.sensorium.soundFeatures() !== null, null, { timeout: 60000 });
    const input = await pageTrack(page, 'input');
    const node = hearing(input.channels.map((x) => Float64Array.from(x)), input.rate);
    const profile = parseProfile(SHAPED, EFFECTS);
    const key = keyOf('onset', 0, 1, 0.3);
    let apart = 0;
    for (const seconds of [0.45, 1.2, 2.3]) {
      const before = await draws(page);
      await page.evaluate((t) => { const video = window.sensorium.videoElement(); video.pause(); video.currentTime = t; }, seconds);
      await drawnAfter(page, before);
      await page.waitForFunction((t) => Math.abs(window.sensorium.shownSeconds() - t) < 0.15, seconds); // the frame before the move can be drawn once more first
      await page.waitForTimeout(300); // the sought frame is the last drawn
      const shown = await page.evaluate(() => window.sensorium.shownSeconds());
      const intensity = Number(await page.locator('#intensity').inputValue());
      const slider = Number(await page.locator('.param[data-place="0"][data-param="vividness"] input').inputValue());
      const heard = heardAt(node, shown, profile);
      const want = valuesOf(profile.effects[0], comeUp(intensity, shown, 0), {}, shown, intensity, heard).vividness;
      assert.ok(Math.abs(slider - want) <= 1e-9, `at ${shown} s the slider is ${slider}, the shaped features give ${want}`);
      apart = Math.max(apart, Math.abs(heard[key] - heard.onset));
    }
    // The shaped onset is not the onset at these times: the test is not passing on a series left as it was.
    assert.ok(apart > 0.1, `the shaped onset is at most ${apart} from the onset`);
    assert.deepEqual(problems, [], 'no console errors or failed requests');
  } finally {
    await page.close();
  }
});

test('a saved video draws an entry that shapes its feature from its shaped series, as the screen does', { timeout: 240000 }, async () => {
  const { page, problems } = await openAndWait(browser, site, openPage);
  try {
    // Contrast moves a flat grey frame, which the test clip is. Its amount hears the onset, late by 0.3 s and falling over 1
    // second; the same profile with the entry left as it was, handed the onset shaped by hand, must draw the same frames.
    const contrast = (keys) => ({
      format: 1, name: 'shaped', class: 'test', about: 'For a test.',
      effects: [{ effect: 'contrast', standing: 'guessed', source: 'For a test.', params: { amount: { curve: [[0, 0], [1, 0.1]], hears: [{ feature: 'onset', depth: [[0, 0], [1, 0.6]], ...keys }] } } }],
    });
    const result = await page.evaluate(async ({ text, runs }) => {
      const { createGpu } = await import('./lib/gpu.js');
      const { createRenderer } = await import('./lib/render.js');
      const { parseProfile } = await import('./lib/profile.js');
      const { prototypeEntries } = await import('./lib/prototypes.js');
      const { saveVideo } = await import('./lib/save-video.js');
      const { hearing, shaped } = await import('./lib/sound/features.js');
      const modules = (await import('./effects/index.js')).default;
      const effects = await (await fetch('effects.json')).json();
      const catalogue = [...effects, ...prototypeEntries(modules, effects)];
      const moduleMap = new Map(modules.map((m) => [m.name, m]));
      const renderer = createRenderer(createGpu(document.createElement('canvas')), (name) => moduleMap.get(name));
      const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
      // Clicks every 0.7 seconds over silence, at 48000.
      const sound = [Float64Array.from({ length: 3 * 48000 }, (_, n) => (n % 33600 < 48 ? 0.8 : 0))];
      const features = hearing(sound, 48000);
      const byHand = { ...features, onset: shaped(features.onset, 0, 1.0, 0.3, features.step) };
      const drawn = [];
      for (const { data, hand } of runs) {
        const profile = parseProfile(data, catalogue, (name) => moduleMap.has(name));
        const file = new File([bytes], 'input.webm', { type: 'video/webm' });
        const frames = [];
        await saveVideo({ source: { file, width: 64, height: 36, duration: 3 }, renderer, profile, intensity: 0.8, overrides: {}, features: hand ? byHand : features, onFrame: (out) => frames.push(Uint8ClampedArray.from(out.data)) });
        drawn.push(frames);
      }
      const worst = (a, b) => a.map((frame, n) => frame.reduce((most, v, i) => Math.max(most, Math.abs(v - b[n][i])), 0));
      return { counts: drawn.map((d) => d.length), same: worst(drawn[0], drawn[1]), shapedApart: worst(drawn[0], drawn[2]) };
    }, { text: clip.toString('base64'), runs: [{ data: contrast({ lag: 0.3, fall: 1.0 }), hand: false }, { data: contrast({}), hand: true }, { data: contrast({}), hand: false }] });
    assert.ok(result.counts[0] > 20 && result.counts.every((n) => n === result.counts[0]), `frames: ${result.counts}`);
    assert.ok(result.same.every((d) => d === 0), `the shaped entry and the onset shaped by hand draw the same frames: ${result.same}`);
    assert.ok(result.shapedApart.filter((d) => d > 2).length > 5, `the shaped entry draws other frames than the entry left as it was: ${result.shapedApart}`);
    assert.deepEqual(problems, [], 'no console errors or failed requests');
  } finally {
    await page.close();
  }
});
