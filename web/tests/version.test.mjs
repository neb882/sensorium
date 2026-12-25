// WB-48: "Another version". A seed belongs to a visit: one visit is one version, any version can be had again by its number,
// and version 0, the first, is the page as it was before versions. These tests hold the seed function, the repeatability of a
// version in the picture and in the sound, that versions differ, that the sound follows the picture's blinks under a version,
// that a saved video is the version on screen, the page's button, line, key and link, and the names of saved files. The test
// profiles are made here. Nothing here is shown to a person.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Saved names
// `sensorium.png` and `sensorium-v5.png`, `.jpg`, `.webm`. Broken to prove it (WB-48): a seed that adds
// `Math.random()` fails the repeatability tests (sound, picture, saved video, page).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, tempFolder, ROOT, WEB } from './support.mjs';
import { openAndWait, chooseProfile, setSlider, draws, drawnAfter, lastPicture, messageOf } from './uitools.mjs';
import { loadClip, presentedFrameOf } from './videotools.mjs';
import { findFfmpeg, decodeWebm, encodeClip, saveAndWait, download, meanLevels } from './savetools.mjs';
import { readFolder } from './tracertools.mjs';
import { uv } from './support.mjs';
import { defaultSeed, versionSeed } from '../lib/seed.js';
import { parseProfile } from '../lib/profile.js';
import { renderSound } from '../lib/sound/render.js';
import { Schedule, floorGap } from '../effects/blinks.js';

const EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'effects.json'), 'utf8'));
const SOUND_EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'sound-effects.json'), 'utf8'));
const MAX = 2147483647;

const use = (effect, params) => ({ effect, standing: 'guessed', source: 'For a test.', params });
const BLINKS = use('blinks', { closed: [[0, 0], [1, 1]], every: [[0, 4]], uneven: [[0, 1]], close: [[0, 0.3]], shut: [[0, 2]], lids: [[0, 1]] });
const NOISE = use('visual-noise', { amount: [[0, 0], [1, 0.3]], size: [[0, 0.005]], rate: [[0, 24]], colour: [[0, 1]], patchy: [[0, 1]] });
const PAGE_ONLY = use('transformations', { mesh: [[0, 0], [1, 0.6]], veins: [[0, 0], [1, 0.5]] });
const CLOSED = { light: 0.05, arrive: 0.3, effects: [use('visual-noise', { amount: [[0, 0], [1, 0.3]], colour: [[0, 1]] })] };
const base = (name, effects, extra = {}) => ({ format: 1, name, class: 'test', about: 'For a test of versions. It stands for no substance.', effects, ...extra });
const SOUNDS = [use('tinnitus', { crackle: [[0, 0], [1, 0.8]], rate: [[0, 30]] }), use('knocks', { amount: [[0, 0], [1, 0.8]], every: [[0, 4]] })];
const TEST = base('version-test', [NOISE, BLINKS, PAGE_ONLY], { closed: CLOSED, sound: SOUNDS });
const TEST_NODE = base('version-test', [NOISE, BLINKS], { sound: SOUNDS }); // the same without the page-only effect, which the Python-free parse in node does not know
const parsed = (data) => parseProfile(data, EFFECTS, () => true, null, SOUND_EFFECTS);

// ---- 1 the seed function ----

test('versionSeed(0, i, name) is defaultSeed(i, name); other versions give whole numbers in range and (nearly) never repeat', () => {
  const names = ['visual-noise', 'blinks', 'closed blinks', 'tinnitus', 'knocks', 'cells', 'drifting', 'zoom', 'a', 'closed visual-noise'];
  let pairs = 0;
  for (let i = 0; i < 20; i++) for (const name of names) { assert.equal(versionSeed(0, i, name), defaultSeed(i, name)); pairs += 1; }
  assert.equal(pairs, 200);
  const seen = new Set();
  let triples = 0;
  for (const version of [1, 2, MAX]) {
    for (let i = 0; i < 20; i++) for (const name of names) {
      const seed = versionSeed(version, i, name);
      assert.ok(Number.isInteger(seed) && seed >= 0 && seed <= 2 ** 31 - 1, `${version} ${i} ${name}: ${seed}`);
      seen.add(seed);
      triples += 1;
    }
  }
  assert.equal(triples, 600);
  for (let version = 3; version < 403; version++) {
    const seed = versionSeed(version, version % 7, names[version % names.length]);
    assert.ok(seed >= 0 && seed <= 2 ** 31 - 1);
    seen.add(seed);
    triples += 1;
  }
  assert.ok(triples - seen.size <= 2, `${triples - seen.size} of ${triples} seeds repeat`);
  assert.notEqual(versionSeed(1, 0, 'blinks'), versionSeed(2, 0, 'blinks'), 'two versions give an effect unrelated seeds');
  assert.notEqual(versionSeed(1, 0, 'blinks'), versionSeed(1, 1, 'blinks'), 'one version gives two places unrelated seeds');
});

// ---- 3 to 5 the sound ----

const RATE = 22050;
/** A steady two-channel sound of a tone and a little noise from a fixed sequence, `seconds` long. */
function tone(seconds) {
  const size = Math.round(seconds * RATE);
  let x = 12345;
  const noise = () => { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return x / 2 ** 32 - 0.5; };
  return [0, 1].map((c) => Float64Array.from({ length: size }, (_, n) => 0.3 * Math.sin((2 * Math.PI * (220 + 110 * c) * n) / RATE) + 0.02 * noise()));
}
const largest = (a, b) => { let most = 0; a.forEach((x, c) => { for (let n = 0; n < x.length; n++) most = Math.max(most, Math.abs(x[n] - b[c][n])); }); return most; };

test('the sound at version 5 is the same samples twice, differs from version 6, and version 0 is the sound with no version', () => {
  const profile = parsed(TEST_NODE);
  const input = tone(12);
  const at = (version) => renderSound(input, RATE, profile, 1, { version });
  const a = at(5);
  const b = at(5);
  assert.equal(a.changed, true);
  assert.equal(largest(a.samples, b.samples), 0, 'repeatable');
  assert.ok(largest(a.samples, at(6).samples) > 1e-3, 'another version differs');
  assert.equal(largest(at(0).samples, renderSound(input, RATE, profile, 1).samples), 0, 'the first version is the sound as it was');
  assert.ok(largest(at(0).samples, a.samples) > 1e-3, 'and version 5 is not the first');
});

/** The seconds a version's blinks hold the view fully shut, from `Schedule` as the sound's `viewClosed` works them out. */
function shutSpans(version, seconds) {
  const close = 0.3;
  const shut = 2;
  const schedule = new Schedule(versionSeed(version, 1, 'blinks')); // `blinks` is at place 1 of the test profile
  schedule.event(seconds, 4, 1, floorGap(close, shut), -(close + shut));
  return schedule.starts.map((start) => [start + close, start + close + shut]).filter(([from, to]) => to > 0 && from < seconds);
}
const inside = (spans, t) => spans.some(([from, to]) => t >= from && t <= to);

test('the times of the blinks differ between versions 5 and 6', () => {
  const a = shutSpans(5, 40).map(([from]) => from.toFixed(4)).join();
  const b = shutSpans(6, 40).map(([from]) => from.toFixed(4)).join();
  assert.notEqual(a, b);
});

test('the sound follows the picture\'s blinks under a version: dipped over the version\'s shut seconds, and not over the first version\'s', () => {
  const dip = base('version-dip', [NOISE, BLINKS], { sound: [use('auditory-suppression', { dip: [[0, 0], [1, 1]] })] });
  const profile = parsed(dip);
  const seconds = 30;
  const input = tone(seconds).map((x) => x.map((v) => v * 0.8));
  const first = shutSpans(0, seconds);
  const midOf = ([from, to]) => (from + to) / 2;
  // The first version from 1 up with a shut spell, at a middle second, where the first version's own view is open.
  let version = 0;
  let moment = null;
  for (version = 1; version < 200 && moment === null; version++) {
    const found = shutSpans(version, seconds).map(midOf).find((t) => t > 1 && t < seconds - 1 && !first.some(([from, to]) => t > from - 0.6 && t < to + 0.6));
    if (found !== undefined) moment = found;
  }
  version -= 1;
  assert.ok(moment !== null, 'a version with blinks over seconds that the first version\'s do not hold shut');
  const level = (samples, t) => {
    let sum = 0;
    const from = Math.round((t - 0.2) * RATE);
    const to = Math.round((t + 0.2) * RATE);
    for (let n = from; n < to; n++) sum += samples[0][n] ** 2;
    return Math.sqrt(sum / (to - from));
  };
  const heard = renderSound(input, RATE, profile, 1, { version }).samples;
  const plain = renderSound(input, RATE, profile, 1).samples;
  const steady = level(input, moment);
  assert.ok(level(heard, moment) < 0.1 * steady, `version ${version}: turned down at ${moment.toFixed(2)} s (${level(heard, moment).toFixed(4)} of ${steady.toFixed(4)})`);
  assert.ok(level(plain, moment) > 0.5 * steady, `the first version: not turned down there (${level(plain, moment).toFixed(4)} of ${steady.toFixed(4)})`);
  // And the other way: the first version's shut seconds are open under that version.
  const earlier = midOf(first.find(([from, to]) => from > 1 && to < seconds - 1 && !inside(shutSpans(version, seconds), (from + to) / 2)) ?? first[2]);
  assert.ok(level(plain, earlier) < 0.1 * level(input, earlier), 'the first version dips over its own shut seconds');
});

// ---- the page ----

let site, browser, folder, ffmpeg, discClip, disc;
before(async () => {
  ffmpeg = findFfmpeg();
  folder = tempFolder('version');
  site = await serve();
  browser = await launch();
  const frames = path.join(folder, 'disc');
  uv(['sensorium', 'synth', 'disc', frames]);
  disc = readFolder(frames);
  const maker = await openPage(browser, site);
  try {
    discClip = await encodeClip(maker.page, disc, { fps: 24, repeat: 1 });
  } finally {
    await maker.page.close();
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

function pageTest(name, body, options = {}, address = null) {
  test(name, { timeout: 300000 }, async () => {
    const opened = await openAndWait(browser, address ? { url: address(site) } : site, openPage, options);
    try {
      await opened.page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(site.url).origin });
      await body(opened.page, opened);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

/** The page's own frames of a chart through the test profile at a version, from new sessions: each time list is one clip. */
function drawClip(page, profile, version, times, intensity = 1) {
  return page.evaluate(async ({ profile, version, times, intensity }) => {
    const W = 96;
    const H = 54;
    const chart = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) chart.set([160 + x, 200 + y, 150 + x + y, 255], (y * W + x) * 4);
    const clip = window.sensorium.clip(profile, { allowFlicker: true, version });
    try {
      return times.map((seconds) => Array.from(clip.frame(new ImageData(new Uint8ClampedArray(chart), W, H), intensity, {}, { seconds }).data));
    } finally {
      clip.dispose();
    }
  }, { profile, version, times, intensity });
}
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const differing = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n += 1; return n; };

pageTest('the picture at version 5 is the same pixels from two new sessions; versions 5 and 6 differ, in the open picture and in the closed one at each version\'s own shut moment; version 0 is a clip with no version', async (page) => {
  const times = [0.5, 1.5, 2.5];
  const a = await drawClip(page, TEST, 5, times);
  const b = await drawClip(page, TEST, 5, times);
  a.forEach((frame, i) => assert.ok(same(frame, b[i]), `frame ${i} is the same twice`));
  const c = await drawClip(page, TEST, 6, times);
  assert.ok(differing(a[0], c[0]) > 1000, 'the open picture differs between versions 5 and 6');
  const none = await page.evaluate(async ({ profile, times }) => {
    const W = 96;
    const H = 54;
    const chart = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) chart.set([160 + x, 200 + y, 150 + x + y, 255], (y * W + x) * 4);
    const clip = window.sensorium.clip(profile, { allowFlicker: true });
    try { return times.map((seconds) => Array.from(clip.frame(new ImageData(chart, W, H), 1, {}, { seconds }).data)); } finally { clip.dispose(); }
  }, { profile: TEST, times });
  const zero = await drawClip(page, TEST, 0, times);
  zero.forEach((frame, i) => assert.ok(same(frame, none[i]), `version 0 is the clip with no version, frame ${i}`));
  // The closed picture: each version at its own fully shut moment (a second into a shut of 2 after 0.3 closing).
  const shutAt = (version) => shutSpans(version, 30).find(([from]) => from > 0.5)[0] + 1;
  const shutFive = (await drawClip(page, TEST, 5, [shutAt(5)]))[0];
  const shutSix = (await drawClip(page, TEST, 6, [shutAt(6)]))[0];
  assert.ok(differing(shutFive, shutSix) > 1000, 'the closed picture differs between versions');
  await assert.rejects(() => page.evaluate(() => window.sensorium.render(new ImageData(4, 4), { }, 0.5, {}, { version: -1 })), /./, 'a bad version is refused');
});

// Check 6: a saved video is the version on screen.
// A strong haze in patches: smooth, so that a lossy file keeps it, and the patches fall where the seed puts them.
const STRONG = base('version-strong', [use('visual-haze', { density: [[0, 0], [1, 0.8]], lightness: [[0, 0.5]], patchy: [[0, 1]] })]);
function pageRender(page, profile, version, frames, times) {
  return page.evaluate(({ profile, version, frames, times }) => {
    const made = window.sensorium.clip(profile, { version });
    try {
      return frames.map((frame, i) => {
        const data = Uint8ClampedArray.from(atob(frame.base64), (c) => c.charCodeAt(0));
        const out = made.frame(new ImageData(data, frame.width, frame.height), 1, {}, { seconds: times[i] });
        const rgb = [];
        for (let k = 0; k < out.data.length; k += 4) rgb.push(out.data[k], out.data[k + 1], out.data[k + 2]);
        return rgb;
      });
    } finally {
      made.dispose();
    }
  }, { profile, version, frames, times });
}
const FIVE = { init: () => { crypto.getRandomValues = (array) => { array[0] = 4; return array; }; } }; // a press of "Another version" gives version 5

pageTest('a video saved at version 5 is the frames of version 5 (within 3 levels on average), and not the first version\'s (over three times that), and is named for it', async (page) => {
  await chooseProfile(page, STRONG, 'version-strong.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, discClip, 'disc.webm');
  await page.locator('#another').click();
  await page.waitForFunction(() => document.getElementById('version-words').textContent === 'Version 5');
  const ended = await saveAndWait(page);
  assert.equal(ended.state, 'done', ended.words);
  const file = path.join(folder, 'five.webm');
  assert.equal(await page.locator('#save-video-link').getAttribute('download'), 'sensorium-v5.webm');
  await download(page, file);
  const saved = decodeWebm(ffmpeg, file, path.join(folder, 'five'));
  const times = [0, 5, 10].map((i) => Math.round((i * 1000) / 24) / 1000);
  const inputs = [];
  for (const seconds of times) inputs.push(await presentedFrameOf(page, discClip, seconds));
  const five = await pageRender(page, STRONG, 5, inputs, times);
  const zero = await pageRender(page, STRONG, 0, inputs, times);
  [0, 5, 10].forEach((index, k) => {
    const near = meanLevels(saved.rgb[index], five[k]);
    const far = meanLevels(saved.rgb[index], zero[k]);
    console.log(`# frame ${index}: ${near.toFixed(2)} off version 5, ${far.toFixed(2)} off the first`);
    assert.ok(near <= 3, `frame ${index} is ${near.toFixed(2)} levels off version 5`);
    assert.ok(far > 3 * 3, `frame ${index} is ${far.toFixed(2)} levels off the first version, which is not near enough to tell it apart`);
  });
  // A press of "Another version" after the save: the file is no longer offered, and the name is the plain one again.
  await page.locator('#version-back').click();
  assert.equal(await page.locator('#save-video-link').isVisible(), false, 'the file of the old version is no longer offered');
  assert.equal(await page.locator('#save-video-link').getAttribute('download'), 'sensorium.webm');
}, FIVE);

pageTest('saved names: sensorium.png at the first version and sensorium-v5.png at version 5, a smaller picture sensorium-v5.jpg', async (page) => {
  await chooseProfile(page, STRONG, 'version-strong.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  if (!await page.locator('#save').isVisible()) await page.locator('#save-open').click();
  assert.equal(await page.locator('#save').isVisible(), true);
  const name = async () => {
    const [got] = await Promise.all([page.waitForEvent('download'), page.locator('#save').click()]);
    return got.suggestedFilename();
  };
  assert.equal(await name(), 'sensorium.png');
  const before = await draws(page);
  await page.locator('#another').click();
  await page.waitForFunction(() => document.getElementById('version-words').textContent === 'Version 5');
  await drawnAfter(page, before);
  assert.equal(await name(), 'sensorium-v5.png');
  await page.locator('#save-file').selectOption('smaller');
  assert.equal(await name(), 'sensorium-v5.jpg');
  const five = await draws(page);
  await page.locator('#version-back').click();
  await drawnAfter(page, five); // the file is named for the picture on show, which is version 5's until the next is drawn
  assert.equal(await name(), 'sensorium.jpg');
}, FIVE);

// Check 7: the page.
const LISTED = 'dmt-draft';
const INTENSITY = 0.9;
/** The last picture drawn, as a string to compare. */
const shot = async (page) => Buffer.from((await lastPicture(page)).rgba).toString('base64');
const link = (page) => page.evaluate(() => navigator.clipboard.readText());

async function pick(page) {
  const before = await draws(page);
  await page.locator('#profile-list').selectOption(LISTED);
  const opened = await drawnAfter(page, before);
  await setSlider(page, '#intensity', INTENSITY);
  await drawnAfter(page, opened); // at INTENSITY, and not at the intensity the profile opens on
}
/** The page's own render of the sample picture through the listed profile at a version, as bytes of RGBA. */
const drawVersion = (page, version) => page.evaluate(async ({ name, version, intensity }) => {
  const data = await (await fetch(`profiles/${name}.json`)).json();
  const bitmap = await createImageBitmap(await (await fetch('sample.png')).blob());
  const flat = document.createElement('canvas');
  flat.width = bitmap.width;
  flat.height = bitmap.height;
  const context = flat.getContext('2d');
  context.drawImage(bitmap, 0, 0);
  const image = context.getImageData(0, 0, bitmap.width, bitmap.height);
  const out = await window.sensorium.render(image, data, intensity, {}, { allowFlicker: true, version });
  return Array.from(out.data);
}, { name: LISTED, version, intensity: INTENSITY });

pageTest('the button shows the version line and changes the picture; the canvas is the picture of that number; Copy link carries it and a new page opens the same pixels; V does the same; "Back to the one before" brings the first version\'s pixels back', async (page, opened) => {
  assert.equal(await page.locator('#version').isHidden(), true);
  await pick(page);
  assert.equal(await page.locator('#another').isDisabled(), false);
  assert.equal(await page.locator('#version').isHidden(), true, 'the version a visit opens on has no line');
  const firstPicture = await lastPicture(page);
  const first = await shot(page);
  let before = await draws(page);
  await page.locator('#another').click();
  await drawnAfter(page, before);
  const words = await page.locator('#version-words').textContent();
  const number = Number(/^Version (\d+)$/.exec(words)?.[1]);
  assert.ok(number >= 1 && number <= MAX, words);
  assert.equal(await page.locator('#version-words').getAttribute('aria-live'), 'polite');
  const other = await lastPicture(page);
  assert.ok(differing(firstPicture.rgba, other.rgba) > 1000, 'the picture changed');
  const canvas = await shot(page);
  assert.notEqual(canvas, first);
  // The canvas is the picture that `render` draws at that number (`render` sets the page's last render, so this comes after).
  assert.ok(same(Array.from(other.rgba), await drawVersion(page, number)), `the canvas is the picture of version ${number}`);
  assert.ok(same(Array.from(firstPicture.rgba), await drawVersion(page, 0)), 'and the first version\'s is the picture of version 0');
  await page.locator('#copy-link').click();
  await page.waitForFunction(() => /Copied a link/.test(document.getElementById('keep-note').textContent));
  const copied = await link(page);
  assert.match(copied, new RegExp(`[&#]v=${number}(&|$)`), copied);
  const reopened = await openAndWait(browser, { url: copied }, openPage);
  try {
    assert.equal(await reopened.page.locator('#app').getAttribute('data-link'), 'applied');
    assert.equal(await reopened.page.locator('#version').isHidden(), true, 'a link is where its visitor starts');
    assert.equal(await shot(reopened.page), canvas, 'the link draws the same pixels');
    assert.deepEqual(reopened.problems, []);
  } finally {
    await reopened.page.close();
  }
  // V does what the button does.
  before = await draws(page);
  await page.locator('body').press('v');
  await drawnAfter(page, before);
  const next = Number(/\d+/.exec(await page.locator('#version-words').textContent())[0]);
  assert.notEqual(next, number, 'V picks another version');
  assert.notEqual(next, 0);
  // "Back to the one before", twice: the version V left, then the one the visit opened on, which has none before it.
  before = await draws(page);
  await page.locator('#version-back').click();
  await drawnAfter(page, before);
  assert.equal(await page.locator('#version-words').textContent(), `Version ${number}`, 'back to the one V left');
  assert.equal(await shot(page), canvas, 'with its pixels exactly');
  before = await draws(page);
  await page.locator('#version-back').click();
  await drawnAfter(page, before);
  assert.equal(await page.locator('#version').isHidden(), true, 'at the version of the visit there is none to go back to');
  assert.equal(await shot(page), first, 'the first version\'s pixels come back exactly');
  // A link with no `v` pasted into an open page goes back to the first version.
  before = await draws(page);
  await page.locator('#another').click();
  await drawnAfter(page, before);
  assert.equal(await page.locator('#version').isHidden(), false);
  before = await draws(page);
  const plain = copied.replace(/&?v=\d+/, '');
  await page.evaluate((hash) => { location.hash = hash; }, plain.slice(plain.indexOf('#')));
  await page.waitForFunction(() => document.getElementById('version').hidden, null, { timeout: 20000 });
  await drawnAfter(page, before);
  await page.waitForTimeout(200);
  assert.equal(await shot(page), first, 'a link with no v is the first version');
}, {}, null);

// The version line sits under the profile's words, in their column, and "What am I seeing" has a row of its own. In one row
// with the words of a wide page that line was squeezed to a column one word wide, 101 pixels tall, with a version or with none
// (seen in WB-48's own picture, 2026-12-06).
for (const [width, height] of [[1280, 800], [390, 844]]) {
  pageTest(`at ${width} by ${height} "What am I seeing" is one line, with a version showing and with none, and the version line is in the page`, async (page) => {
    await page.waitForFunction(() => !document.getElementById('another').disabled);
    const lineHeight = () => page.locator('#seeing-line').evaluate((line) => line.getBoundingClientRect().height);
    const plain = await lineHeight();
    assert.ok(plain <= 48, `with no version the line is ${plain} pixels tall`);
    const before = await draws(page);
    await page.locator('#another').click();
    await drawnAfter(page, before);
    assert.equal(await page.locator('#version').isHidden(), false);
    assert.equal(await lineHeight(), plain, 'the line is as tall as with no version');
    const box = await page.locator('#version').boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= width + 0.5, `the version line is ${box.width} wide at ${box.x}`);
    const words = await page.locator('#version-words').evaluate((span) => span.getClientRects().length);
    assert.equal(words, 1, 'the words "Version N" are on one line');
  }, { width, height, tune: false }, (site) => `${site.url}#p=${LISTED}&i=${INTENSITY}`);
}

pageTest('a link with v=0 draws the pixels of a link with no v; bad versions are refused', async (page) => {
  const hash = `#p=${LISTED}&i=${INTENSITY}`;
  const visit = async (suffix) => {
    const opened = await openAndWait(browser, { url: `${site.url}${hash}${suffix}` }, openPage);
    try {
      const applied = await opened.page.locator('#app').getAttribute('data-link');
      const pixels = await shot(opened.page);
      const hidden = await opened.page.locator('#version').isHidden();
      return { applied, pixels, hidden, message: await messageOf(opened.page), problems: opened.problems };
    } finally {
      await opened.page.close();
    }
  };
  const none = await visit('');
  const zero = await visit('&v=0');
  assert.equal(none.applied, 'applied');
  assert.equal(zero.pixels, none.pixels, 'v=0 is no v');
  assert.equal(zero.hidden, true);
  const five = await visit('&v=5');
  assert.notEqual(five.pixels, none.pixels);
  assert.equal(five.hidden, true, 'the version a link opens on has none before it');
  for (const bad of ['abc', '-1', '1e3', '0x10', '%205', '2147483648', '']) {
    const got = await visit(`&v=${bad}`);
    assert.equal(got.applied, 'ignored', `v=${bad}`);
    assert.match(got.message, /^The settings in this page's address were not used: /, `v=${bad}`);
  }
});

// WB-65: every visit is a version of its own (the owner's word of 2026-12-23). The page is opened as a visitor opens it, with
// nothing standing in for chance: `version: null`.
pageTest('two visits with no link are two versions, a first one and one with a memory; the link copied from a visit brings back its pixels; a link with no v is version 0 all the same; a link that is refused leaves the visit its version', async (page) => {
  const hash = `#p=${LISTED}&i=${INTENSITY}`;
  const number = async (from) => Number(await from.locator('#app').getAttribute('data-version'));
  await pick(page); // which the page's memory keeps
  const canvas = await shot(page);
  const first = await number(page);
  await page.locator('#copy-link').click();
  await page.waitForFunction(() => /Copied a link/.test(document.getElementById('keep-note').textContent));
  const address = await link(page);
  assert.ok(first >= 1 && first <= MAX, `the first visit is version ${first}`); // 0 once in two thousand million visits
  assert.equal(await page.locator('#version').isHidden(), true, 'and says nothing of it');
  // The same visitor again: the profile and the intensity are remembered, and the version is another.
  await page.reload();
  await ready(page);
  await drawnAfter(page, 0); // ready says the page can draw, not that it has: on a busy runner the picture was read before there was one
  assert.equal(await page.locator('#app').getAttribute('data-memory'), 'applied');
  assert.equal(await page.locator('#profile-list').inputValue(), LISTED);
  const second = await number(page);
  assert.ok(second >= 1 && second <= MAX && second !== first, `the second visit is version ${second}, the first was ${first}`);
  assert.notEqual(await shot(page), canvas, 'and another picture');
  const visit = async (url, check) => {
    const opened = await openAndWait(browser, { url }, (b, s) => openPage(b, s, { version: null }));
    try { await check(opened.page); assert.deepEqual(opened.problems, []); } finally { await opened.page.close(); }
  };
  await visit(address, async (other) => { assert.equal(await shot(other), canvas, 'the copied link brings back the visit it came from'); });
  await visit(`${site.url}${hash}`, async (other) => { assert.equal(await number(other), 0, 'a link with no v is version 0'); });
  await visit(`${site.url}${hash}&v=abc`, async (other) => {
    assert.equal(await other.locator('#app').getAttribute('data-link'), 'ignored');
    assert.ok(await number(other) >= 1, 'a refused link leaves the visit a version of its own');
  });
}, { version: null });

import { ready } from './pagetools.mjs';
