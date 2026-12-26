// PF-02: a profile's versions differ within bounds. A parameter may carry a `spread` (its curve is scaled by one factor a version)
// and a profile `choices` (each version takes one option of each, by its share). These tests hold the first version to the
// profile as written, a version to itself, the factors to their bounds, the options to their shares, intensity 0 to the input
// in every version, the page's refusals to the Python's words, the sound and closed eyes to the version, and the page's line,
// button, sliders, save and "Keep settings" to the version on show. The test profiles are made here; no file is added to
// tests/profiles/ or web/profiles/ (the page is handed one through a route of the test browser). Nothing here is shown to a
// person.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): A profile's own
// versions (PF-02, `docs/PROFILES.md`, "Versions: spreads and choices"), with test profiles made in the test (the
// page is handed one through a route of its browser: nothing is added to `web/profiles/`). Broken to prove it
// (PF-02): version 0 given a factor of 1.05 fails the first-version tests (data, sound and pixels); a spread that
// adds (`v + spread * u`) fails the intensity-0 test (the page refuses the version it makes, as its curves no longer
// start at 0).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ONE_STEP, serve, launch, answerNotice, openTune, rememberCourse, startOn, tempFolder, readPng, ROOT, WEB } from './support.mjs';
import { ready, pictureArgs } from './pagetools.mjs';
import { draws, drawnAfter, lastPicture, setSlider } from './uitools.mjs';
import { versionedWith, versioned, parseProfile, closedValues, tellingChoices } from '../lib/profile.js';
import { renderSound } from '../lib/sound/render.js';

const EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'effects.json'), 'utf8'));
const SOUND_EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'sound-effects.json'), 'utf8'));
const withNode = (data, version) => versionedWith(data, version, EFFECTS, () => true, null, SOUND_EFFECTS);
const parsed = (data) => parseProfile(data, EFFECTS, () => true, null, SOUND_EFFECTS);

const use = (effect, params) => ({ effect, standing: 'guessed', source: 'For a test.', params });
const base = (name, effects, extra = {}) => ({ format: 1, name, class: 'test', about: 'For a test of versions. It stands for no substance.', effects, ...extra });

// The page's test profile: three effects that take no seed (colour-enhancement, contrast, brightness-alteration), so that a
// version changes the picture only by its choices and spreads, two choices and three spreads (one in an option's value).
const TEST = base('versions-test', [
  use('colour-enhancement', { vividness: { curve: [[0, 0], [1, 1.6]], spread: 0.4 } }),
  use('contrast', { amount: { curve: [[0, 0], [1, 0.5]], spread: 0.3 } }),
  use('brightness-alteration', { stops: [[0, 0], [1, -0.5]] }),
], {
  choices: [
    { name: 'colour', options: [{ name: 'vivid', share: 0.5 }, { name: 'pale', share: 0.5, set: [{ effect: 'colour-enhancement', param: 'vividness', value: { curve: [[0, 0], [1, 0.3]], spread: 0.2 } }] }] },
    { name: 'light', options: [{ name: 'as it is', share: 0.5 }, { name: 'dim', share: 0.5, set: [{ effect: 'brightness-alteration', param: 'stops', value: [[0, 0], [1, -1.5]] }] }] },
  ],
});

/** A profile's data with its `choices` and every `spread` taken out: what the first version must be. */
function plain(data) {
  const out = JSON.parse(JSON.stringify(data));
  delete out.choices;
  const lists = [out.effects, out.sound ?? [], out.closed?.effects ?? []];
  for (const list of lists) for (const entry of list) for (const value of Object.values(entry.params)) if (value && typeof value === 'object' && !Array.isArray(value)) delete value.spread;
  return out;
}

// ---- 1, 3, 4, 5: versions in node ----

// A profile with a choice that puts an effect out and a later one that only sets how that effect looks (FX-110).
const IDLE = base('versions-idle', [use('visual-noise', { amount: [[0, 0], [1, 0.3]], size: [[0, 0.002]] }), use('contrast', { amount: [[0, 0], [1, 0.4]] })], {
  choices: [
    { name: 'grain', options: [{ name: 'there', share: 0.5 }, { name: 'none', share: 0.5, set: [{ effect: 'visual-noise', param: 'amount', value: [[0, 0]] }] }] },
    { name: 'grain size', options: [{ name: 'fine', share: 0.5 }, { name: 'coarse', share: 0.5, set: [{ effect: 'visual-noise', param: 'size', value: [[0, 0.004]] }] }] },
    { name: 'light', options: [{ name: 'as it is', share: 0.5 }, { name: 'hard', share: 0.5, set: [{ effect: 'contrast', param: 'amount', value: [[0, 0], [1, 0.8]] }] }] },
  ],
});
const told = (data, version) => { const { profile, taken } = withNode(data, version); return tellingChoices(data, parsed(profile), taken); };

test('a choice that changes nothing in a version is not told of: its effect is off at every level there', () => {
  const seen = { there: 0, none: 0 };
  for (let version = 0; version < 40; version++) {
    const { taken } = withNode(IDLE, version), line = told(IDLE, version).map((t) => t.choice), grain = taken[0].option;
    seen[grain] += 1;
    assert.deepEqual(line, grain === 'there' ? ['grain', 'grain size', 'light'] : ['light'], `version ${version}, the grain is ${grain}`);
  }
  assert.ok(seen.there > 5 && seen.none > 5, JSON.stringify(seen));
  // On at one level, or by a wave alone, is on.
  for (const value of [[[0, 0], [0.9, 0], [1, 0.1]], { curve: [[0, 0]], waves: [{ period: 4, depth: [[0, 0], [1, 0.1]] }] }]) {
    const data = JSON.parse(JSON.stringify(IDLE));
    data.choices[0].options[1].set[0].value = value;
    for (let version = 0; version < 10; version++) assert.equal(told(data, version).length, 3, `version ${version}: ${JSON.stringify(value)}`);
  }
  for (let version = 0; version < 20; version++) assert.deepEqual(told(TEST, version), withNode(TEST, version).taken, 'a profile whose choices all tell');
});

test('version 0 of a profile with two choices and three spreads is the profile with the keys taken out', () => {
  const { profile, taken, factors } = withNode(TEST, 0);
  assert.deepEqual(profile, plain(TEST));
  assert.deepEqual(taken, [{ choice: 'colour', option: 'vivid' }, { choice: 'light', option: 'as it is' }]);
  assert.equal(factors.length, 2, 'the two spreads of the profile as written (the third is in an option the first version does not take)');
  assert.ok(factors.every((f) => f.factor === 1));
  assert.deepEqual(versioned(TEST, 0, EFFECTS), plain(TEST));
});

test('a version is had again: the same taken, factors and profile twice; two versions differ', () => {
  for (const version of [1, 7, 12345, 2147483647]) assert.deepEqual(withNode(TEST, version), withNode(TEST, version), `version ${version}`);
  const a = withNode(TEST, 1);
  const b = withNode(TEST, 2);
  assert.ok(JSON.stringify(a.taken) !== JSON.stringify(b.taken) || JSON.stringify(a.factors) !== JSON.stringify(b.factors), 'versions 1 and 2 differ');
});

test('over versions 1 to 400 every factor lies within its spread, a third or more on each side of 1, some beyond 0.8 of the spread each way, and a curve at its top stays in range', () => {
  const data = base('versions-bounds', [use('visual-noise', { amount: { curve: [[0, 0], [0.5, 0.2], [1, 0.3]], spread: 0.5 } }), use('colour-enhancement', { vividness: { curve: [[0, 0], [1, 2]], spread: 0.1 } })]);
  const spreads = { 'visual-noise': 0.5, 'colour-enhancement': 0.1 };
  const tops = { 'visual-noise': ['amount', 0, 0.3], 'colour-enhancement': ['vividness', 0, 2] };
  for (const effect of Object.keys(spreads)) {
    let below = 0;
    let above = 0;
    let farBelow = 0; // round 2: the factors reach out to the spread's own width, not a narrower one
    let farAbove = 0;
    for (let version = 1; version <= 400; version++) {
      const { profile, factors } = withNode(data, version);
      const one = factors.find((f) => f.effect === effect);
      assert.ok(one.factor >= 1 - spreads[effect] && one.factor <= 1 + spreads[effect], `${effect} at version ${version}: ${one.factor}`);
      if (one.factor < 1) below += 1;
      if (one.factor > 1) above += 1;
      if (one.factor < 1 - 0.8 * spreads[effect]) farBelow += 1;
      if (one.factor > 1 + 0.8 * spreads[effect]) farAbove += 1;
      const [param, low, high] = tops[effect];
      const curve = profile.effects[one.place].params[param].curve;
      for (const [, y] of curve) assert.ok(y >= low && y <= high, `${effect} at version ${version}: ${y}`);
      parsed(profile); // the version is an ordinary profile
    }
    assert.ok(below >= 400 / 3 && above >= 400 / 3, `${effect}: ${below} below 1 and ${above} above`);
    assert.ok(farBelow > 0 && farAbove > 0, `${effect}: ${farBelow} factors below 1 - 0.8 * spread and ${farAbove} above 1 + 0.8 * spread`);
  }
});

// Round 2: which option a version number takes, and one spread's factor, written down. These figures fix what every `v=N`
// link and every clip sent with a version number shows: a change to them remaps all of those, so a change here is a decision,
// not a fix.
const PINNED = base('versions-pinned', [use('colour-enhancement', { vividness: { curve: [[0, 0], [1, 1]], spread: 0.3 } }), use('contrast', { amount: [[0, 0], [1, 0.4]] })], {
  choices: [
    { name: 'way in', options: [{ name: 'tunnel', share: 0.5 }, { name: 'cells', share: 0.3, set: [{ effect: 'contrast', param: 'amount', value: [[0, 0], [1, 0.1]] }] }, { name: 'fall', share: 0.2, set: [{ effect: 'contrast', param: 'amount', value: [[0, 0], [1, 0.8]] }] }] },
    { name: 'edge', options: [{ name: 'soft', share: 0.7 }, { name: 'hard', share: 0.3, set: [{ effect: 'colour-enhancement', param: 'vividness', value: [[0, 0], [1, 2]] }] }] },
  ],
});

test('the options fixed versions take and one spread\'s factor are as written down', () => {
  const expected = { 1: ['cells', 'soft'], 2: ['tunnel', 'soft'], 3: ['tunnel', 'soft'], 4: ['fall', 'soft'], 7: ['tunnel', 'soft'], 12345: ['tunnel', 'hard'] };
  for (const [version, options] of Object.entries(expected)) {
    assert.deepEqual(withNode(PINNED, Number(version)).taken, [{ choice: 'way in', option: options[0] }, { choice: 'edge', option: options[1] }], `version ${version}`);
  }
  const { factors } = withNode(PINNED, 1);
  assert.equal(factors.length, 1);
  assert.ok(Math.abs(factors[0].factor - 1.2630631580017506) < 1e-12, `the factor of vividness at version 1 is ${factors[0].factor}`);
});

test('over versions 1 to 2000 the options of a three-way choice are taken within 0.04 of their shares, and a second choice is independent of it', () => {
  const data = base('versions-shares', [use('colour-enhancement', { vividness: [[0, 0], [1, 1]] }), use('contrast', { amount: [[0, 0], [1, 0.4]] })], {
    choices: [
      { name: 'way in', options: [{ name: 'tunnel', share: 0.5 }, { name: 'cells', share: 0.3, set: [{ effect: 'colour-enhancement', param: 'vividness', value: [[0, 0], [1, 0.5]] }] }, { name: 'fall', share: 0.2, set: [{ effect: 'colour-enhancement', param: 'vividness', value: [[0, 0], [1, 2]] }] }] },
      { name: 'edge', options: [{ name: 'soft', share: 0.7 }, { name: 'hard', share: 0.3, set: [{ effect: 'contrast', param: 'amount', value: [[0, 0], [1, 0.9]] }] }] },
    ],
  });
  const counts = { tunnel: 0, cells: 0, fall: 0 };
  const pairs = new Set();
  for (let version = 1; version <= 2000; version++) {
    const [first, second] = withNode(data, version).taken;
    counts[first.option] += 1;
    pairs.add(`${first.option}+${second.option}`);
  }
  console.log(`# shares over 2000 versions: ${JSON.stringify(Object.fromEntries(Object.entries(counts).map(([k, n]) => [k, n / 2000])))}`);
  for (const [name, share] of [['tunnel', 0.5], ['cells', 0.3], ['fall', 0.2]]) assert.ok(Math.abs(counts[name] / 2000 - share) <= 0.04, `${name}: ${counts[name] / 2000}`);
  assert.equal(pairs.size, 6, [...pairs].join(', '));
});

// ---- 8: the sound and closed eyes follow ----

const HEARD = base('versions-heard', [use('visual-noise', { amount: [[0, 0], [1, 0.3]] })], {
  sound: [use('knocks', { amount: { curve: [[0, 0], [1, 0.8]], spread: 0.4 }, every: [[0, 4]] })],
  closed: { light: 0.05, effects: [use('visual-noise', { amount: [[0, 0], [1, 0.3]], colour: [[0, 1]] })] },
  choices: [{ name: 'behind the eyes', options: [{ name: 'busy', share: 0.5 }, { name: 'quiet', share: 0.5, set: [{ list: 'closed', effect: 'visual-noise', param: 'amount', value: [[0, 0], [1, 0.05]] }] }] }],
});
const RATE = 22050;
function tone(seconds) {
  const size = Math.round(seconds * RATE);
  return [0, 1].map((c) => Float64Array.from({ length: size }, (_, n) => 0.2 * Math.sin((2 * Math.PI * (220 + 110 * c) * n) / RATE)));
}
const largest = (a, b) => { let most = 0; a.forEach((x, c) => { for (let n = 0; n < x.length; n++) most = Math.max(most, Math.abs(x[n] - b[c][n])); }); return most; };
/** The first version from 1 up whose choices took `option`. */
const firstTaking = (data, option) => { for (let v = 1; v < 1000; v++) if (withNode(data, v).taken.some((t) => t.option === option)) return v; return null; };

test('a spread on a sound entry changes the sound of another version and not of version 0', () => {
  const input = tone(8);
  const plainProfile = parsed(plain(HEARD));
  const at = (version) => renderSound(input, RATE, parsed(versioned(HEARD, version, EFFECTS, () => true, null, SOUND_EFFECTS)), 1, { version });
  const without = (version) => renderSound(input, RATE, plainProfile, 1, { version });
  assert.equal(largest(at(0).samples, without(0).samples), 0, 'version 0 plays the profile as written');
  const version = 3;
  const factor = withNode(HEARD, version).factors.find((f) => f.list === 'sound').factor;
  assert.ok(Math.abs(factor - 1) > 0.05, `the factor of version ${version} is ${factor}`);
  assert.ok(largest(at(version).samples, without(version).samples) > 1e-3, `version ${version} plays its spread`);
});

test('a set on a closed entry changes what is drawn behind the eyelids in a version that takes it, and not in version 0', () => {
  const quiet = firstTaking(HEARD, 'quiet');
  assert.ok(quiet !== null);
  const closedAt = (version) => closedValues(parsed(versioned(HEARD, version, EFFECTS, () => true, null, SOUND_EFFECTS)), 1);
  assert.deepEqual(closedAt(0), closedValues(parsed(plain(HEARD)), 1), 'version 0 is the closed list as written');
  assert.equal(closedAt(quiet)[0].amount, 0.05, `version ${quiet} draws the quiet closed list`);
  assert.equal(closedAt(0)[0].amount, 0.3);
});

// ---- the page ----

let site, browser, folder;
before(async () => {
  folder = tempFolder('versions');
  site = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/**
 * Opens the page as `openPage` of support.mjs does, with `profile` added to the page's list under its name: the test browser
 * answers `profiles/index.json` and the profile's file itself, and nothing in web/profiles/ changes.
 */
async function openWith(profile, hash = '', { init = null, more = [] } = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(ONE_STEP);
  const problems = [];
  page.on('console', (message) => { if (message.type() === 'error') problems.push(`console error: ${message.text()}`); });
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  const names = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles/index.json'), 'utf8'));
  const added = [profile, ...more]; // `more`: other test profiles put in the list beside it (round 2)
  await page.route('**/profiles/index.json', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify([...names, ...added.map((one) => one.name)]) }));
  for (const one of added) await page.route(`**/profiles/${one.name}.json`, (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(one) }));
  await answerNotice(page, 'reduce');
  await openTune(page);
  await rememberCourse(page, 'none');
  await startOn(page, 'still');
  if (init) await page.addInitScript(init);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(site.url).origin });
  await page.goto(`${site.url}${hash}`);
  await ready(page);
  await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1);
  return { page, problems };
}

/** The page's own render of its sample picture through `profile` (raw data) at an intensity and a version, as RGBA bytes. */
const drawSample = (page, profile, intensity, version, overrides = {}) => page.evaluate(async ({ profile, intensity, version, overrides }) => {
  const bitmap = await createImageBitmap(await (await fetch('sample.png')).blob());
  const flat = document.createElement('canvas');
  flat.width = bitmap.width;
  flat.height = bitmap.height;
  const context = flat.getContext('2d');
  context.drawImage(bitmap, 0, 0);
  const image = context.getImageData(0, 0, bitmap.width, bitmap.height);
  const out = await window.sensorium.render(image, profile, intensity, overrides, { allowFlicker: true, version });
  return Array.from(out.data);
}, { profile, intensity, version, overrides });
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const differing = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n += 1; return n; };
const lineOf = (version) => `This version: ${withNode(TEST, version).taken.map(({ choice, option }) => `${choice}: ${option}`).join('; ')}`;

test('the page draws version 0 of a profile with choices and spreads as the profile with the keys taken out, and a version twice the same', { timeout: 300000 }, async () => {
  const { page, problems } = await openWith(TEST);
  try {
    const zero = await drawSample(page, TEST, 0.8, 0);
    assert.ok(same(zero, await drawSample(page, plain(TEST), 0.8, 0)), 'version 0 is the plain profile, pixel for pixel');
    const version = 9;
    const once = await drawSample(page, TEST, 0.8, version);
    assert.ok(same(once, await drawSample(page, TEST, 0.8, version)), `version ${version} twice is the same pixels`);
    assert.ok(differing(once, zero) > 1000, `version ${version} differs from the first`);
    // The values a version gives (`values` takes the option too).
    const values = await page.evaluate(({ profile }) => [0, 9].map((version) => window.sensorium.values(profile, 1, 0, null, { version })), { profile: TEST });
    assert.equal(values[0][0].vividness, 1.6);
    const nine = withNode(TEST, 9);
    assert.equal(values[1][0].vividness, versioned(TEST, 9, EFFECTS).effects[0].params.vividness.curve.at(-1)[1], `${JSON.stringify(nine.taken)}`);
    assert.deepEqual(problems, []);
  } finally {
    await page.close();
  }
});

test('intensity 0 is the input unchanged in versions 1 to 5 of a profile with a spread on a strength parameter', { timeout: 300000 }, async () => {
  const { page, problems } = await openWith(TEST);
  try {
    const input = await page.evaluate(async () => {
      const bitmap = await createImageBitmap(await (await fetch('sample.png')).blob());
      const flat = document.createElement('canvas');
      flat.width = bitmap.width;
      flat.height = bitmap.height;
      const context = flat.getContext('2d');
      context.drawImage(bitmap, 0, 0);
      return Array.from(context.getImageData(0, 0, bitmap.width, bitmap.height).data);
    });
    for (let version = 1; version <= 5; version++) {
      const out = await drawSample(page, TEST, 0, version);
      assert.ok(same(out, input), `version ${version} at intensity 0: ${differing(out, input)} bytes differ from the input`);
    }
    assert.deepEqual(problems, []);
  } finally {
    await page.close();
  }
});

// ---- 7: the page and the Python refuse the same things in the same words ----

const REFUSED = base('refused', [use('colour-enhancement', { vividness: [[0, 0], [1, 1]] }), use('visual-noise', { amount: [[0, 0], [1, 0.2]] })], {
  sound: [use('knocks', { amount: [[0, 0], [1, 0.5]] })],
});
const option = (name, share, set) => (set === undefined ? { name, share } : { name, share, set });
const twoWay = (set) => [{ name: 'one', options: [option('first', 0.5), option('second', 0.5, set)] }];
const noiseTo = (value) => [{ effect: 'visual-noise', param: 'amount', value }];
const many = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const spreadOf = (spread) => (p) => { p.effects[1].params.amount = { curve: [[0, 0], [1, 0.2]], spread }; };
const choicesOf = (choices) => (p) => { p.choices = choices; };
const SPREAD = 'effects[1] (visual-noise).amount.spread: must be a number above 0 and at most 0.5';
const REFUSALS = [
  ['a spread of 0', spreadOf(0), SPREAD],
  ['a negative spread', spreadOf(-0.1), SPREAD],
  ['a spread of 0.6', spreadOf(0.6), SPREAD],
  ['a spread that is a string', spreadOf('0.2'), SPREAD],
  ['a spread of true', spreadOf(true), SPREAD],
  ['a spread with no curve', (p) => { p.effects[1].params.amount = { spread: 0.2 }; }, "effects[1] (visual-noise).amount: missing key 'curve'"],
  ['choices that are not a list', choicesOf({}), 'choices: must be a list of 1 to 8 choices'],
  ['choices that are empty', choicesOf([]), 'choices: must be a list of 1 to 8 choices'],
  ['more than 8 choices', choicesOf(many(9, (i) => ({ name: `c${i}`, options: [option('a', 0.5), option('b', 0.5)] }))), 'choices: must be a list of 1 to 8 choices'],
  ['a choice with one option', choicesOf([{ name: 'one', options: [option('a', 1)] }]), 'choices[0].options: must be a list of 2 to 8 options'],
  ['a choice with more than 8 options', choicesOf([{ name: 'one', options: many(9, (i) => option(`o${i}`, 1 / 9)) }]), 'choices[0].options: must be a list of 2 to 8 options'],
  ['a choice\'s name that is not a string', choicesOf([{ name: 5, options: [option('a', 0.5), option('b', 0.5)] }]), 'choices[0].name: must be a string that is not empty'],
  ['a choice\'s name that is empty', choicesOf([{ name: '', options: [option('a', 0.5), option('b', 0.5)] }]), 'choices[0].name: must be a string that is not empty'],
  ['a choice\'s name repeated', choicesOf([{ name: 'one', options: [option('a', 0.5), option('b', 0.5)] }, { name: 'one', options: [option('a', 0.5), option('b', 0.5)] }]), 'choices[1].name: an earlier choice has this name'],
  ['an option\'s name that is not a string', choicesOf([{ name: 'one', options: [option('a', 0.5), option(['b'], 0.5)] }]), 'choices[0].options[1].name: must be a string that is not empty'],
  ['an option\'s name that is empty', choicesOf([{ name: 'one', options: [option('', 0.5), option('b', 0.5)] }]), 'choices[0].options[0].name: must be a string that is not empty'],
  ['an option\'s name repeated', choicesOf([{ name: 'one', options: [option('a', 0.5), option('a', 0.5)] }]), 'choices[0].options[1].name: an earlier option of this choice has this name'],
  ['a share that is not a number', choicesOf([{ name: 'one', options: [option('a', '0.5'), option('b', 0.5)] }]), 'choices[0].options[0].share: must be a number above 0'],
  ['a share of 0', choicesOf([{ name: 'one', options: [option('a', 0), option('b', 1)] }]), 'choices[0].options[0].share: must be a number above 0'],
  ['a share below 0', choicesOf([{ name: 'one', options: [option('a', -0.5), option('b', 1.5)] }]), 'choices[0].options[0].share: must be a number above 0'],
  ['shares that do not sum to 1', choicesOf([{ name: 'one', options: [option('a', 0.5), option('b', 0.4)] }]), 'choices[0].options: the shares must sum to 1'],
  ['a first option with a set', choicesOf([{ name: 'one', options: [option('a', 0.5, noiseTo([[0, 0]])), option('b', 0.5)] }]), 'choices[0].options[0]: the first option is the profile as written, so it has no set'],
  ['a set that is not a list', choicesOf(twoWay({ effect: 'visual-noise' })), 'choices[0].options[1].set: must be a list'],
  ['a set entry with an unknown key', choicesOf(twoWay([{ effect: 'visual-noise', param: 'amount', value: [[0, 0]], to: 1 }])), "choices[0].options[1].set[0]: unknown key 'to'"],
  ['a set entry with an unknown list', choicesOf(twoWay([{ list: 'picture', effect: 'visual-noise', param: 'amount', value: [[0, 0]] }])), 'choices[0].options[1].set[0].list: must be one of effects, sound, closed'],
  ['a set entry on closed in a profile with no closed', choicesOf(twoWay([{ list: 'closed', effect: 'visual-noise', param: 'amount', value: [[0, 0]] }])), 'choices[0].options[1].set[0].list: the profile has no closed'],
  ['a set entry with an effect not in the list', choicesOf(twoWay([{ effect: 'visual-haze', param: 'density', value: [[0, 0]] }])), "choices[0].options[1].set[0].effect: effects has no entry named 'visual-haze'"],
  ['a set entry with an effect not in the sound list', choicesOf(twoWay([{ list: 'sound', effect: 'tinnitus', param: 'crackle', value: [[0, 0]] }])), "choices[0].options[1].set[0].effect: sound has no entry named 'tinnitus'"],
  ['a set entry with a parameter the effect does not have', choicesOf(twoWay([{ effect: 'visual-noise', param: 'sparkle', value: [[0, 0]] }])), "choices[0].options[1].set[0].param: visual-noise has no parameter named 'sparkle'"],
  // The numbers in the rest of the message are printed differently by the two (0.3 against 0.0 to 0.3), so the place is held.
  ['a set value out of the parameter\'s range', choicesOf(twoWay(noiseTo([[0, 0], [1, 0.5]]))), 'choices[0].options[1]: effects[1] (visual-noise).amount: 0.5 is outside 0'],
  ['a set value with a spread out of bounds', choicesOf(twoWay(noiseTo({ curve: [[0, 0], [1, 0.2]], spread: 0.6 }))), `choices[0].options[1]: ${SPREAD}`],
  ['a set value on a sound entry out of range', choicesOf(twoWay([{ list: 'sound', effect: 'knocks', param: 'amount', value: [[0, 0.5]] }])), 'choices[0].options[1]: sound[0] (knocks).amount: a strength parameter starts at its default'],
  ['the same parameter twice in one set', choicesOf(twoWay([...noiseTo([[0, 0]]), ...noiseTo([[0, 0], [1, 0.1]])])), 'choices[0].options[1].set[1]: this option sets effects visual-noise.amount twice'],
  ['the same parameter set by two choices', choicesOf([...twoWay(noiseTo([[0, 0]])), { name: 'two', options: [option('a', 0.5), option('b', 0.5, noiseTo([[0, 0], [1, 0.1]]))] }]), 'choices[1].options[1].set[0]: effects visual-noise.amount is set by choices[0] too'],
];

test('the page refuses each of these profiles with its message', { timeout: 300000 }, async () => {
  const { page, problems } = await openWith(TEST);
  try {
    const picture = pictureArgs({ width: 8, height: 8, rgb: new Uint8Array(8 * 8 * 3).fill(128) });
    for (const [what, change, message] of REFUSALS) {
      const profile = JSON.parse(JSON.stringify(REFUSED));
      change(profile);
      const got = await page.evaluate(async ({ picture, profile }) => {
        const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
        try {
          await window.sensorium.render(new ImageData(bytes, picture.width, picture.height), profile, 0.5, {}, { allowFlicker: true });
          return 'drawn';
        } catch (error) {
          return error.message;
        }
      }, { picture, profile });
      assert.ok(got.includes(message), `${what}: the page said "${got}", not "${message}"`);
    }
    // And the profile with nothing broken is drawn.
    const fine = await page.evaluate(async ({ profile }) => { await window.sensorium.render(new ImageData(8, 8), profile, 0.5, {}, { version: 3 }); return 'drawn'; }, { profile: REFUSED });
    assert.equal(fine, 'drawn');
    assert.deepEqual(problems, []);
  } finally {
    await page.close();
  }
});

test('the Python refuses each of the same profiles with the same message, status 2', { timeout: 300000 }, () => {
  const directory = fs.mkdtempSync(path.join(folder, 'refused-'));
  for (const [what, change, message] of REFUSALS) {
    const profile = JSON.parse(JSON.stringify(REFUSED));
    change(profile);
    const file = path.join(directory, 'refused.json');
    fs.writeFileSync(file, JSON.stringify(profile));
    const run = spawnSync('uv', ['run', '--quiet', 'sensorium', 'check', file], { cwd: ROOT, encoding: 'utf8' });
    assert.equal(run.status, 2, `${what}: status ${run.status}, ${run.stdout}`);
    assert.ok(run.stderr.includes(message), `${what}: the Python said "${run.stderr.trim()}", not "${message}"`);
  }
});

// ---- 9: the page ----

const FIVE = () => { crypto.getRandomValues = (array) => { array[0] = 4; return array; }; }; // a press of "Another version" gives version 5
const INTENSITY = 0.7;
const SHOWN = 9; // the version the link opens; its options differ from the first's (held below)

test('the page: v=N names version N\'s options and draws its pixels; no v names the first options; "Another version" changes the line; a moved slider holds; a saved picture is the canvas; "Keep settings" keeps the version on show', { timeout: 600000 }, async () => {
  assert.notEqual(lineOf(SHOWN), lineOf(0), 'the version the link opens takes other options than the first');
  assert.notEqual(lineOf(5), lineOf(0), 'and so does version 5, the one the button gives here');
  const hash = (version) => `#p=${TEST.name}&i=${INTENSITY}${version === null ? '' : `&v=${version}`}`;
  const text = (page) => page.locator('#seeing-version').textContent();
  // v=N
  let opened = await openWith(TEST, hash(SHOWN));
  try {
    const { page } = opened;
    assert.equal(await page.locator('#app').getAttribute('data-link'), 'applied');
    assert.equal(await text(page), lineOf(SHOWN));
    assert.equal(await page.locator('#seeing-version').evaluate((line) => line.hidden), false, 'the line is shown in the fold');
    const canvas = await lastPicture(page);
    assert.ok(same(Array.from(canvas.rgba), await drawSample(page, TEST, INTENSITY, SHOWN)), `the canvas is render at version ${SHOWN}`);
    // A saved picture is the canvas.
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#save').click()]);
    assert.equal(download.suggestedFilename(), `sensorium-v${SHOWN}.png`);
    const file = path.join(folder, 'saved.png');
    await download.saveAs(file);
    const saved = readPng(file);
    assert.ok(same(Array.from(saved.rgb), Array.from(canvas.rgb)), 'the saved picture is the canvas');
    // "Keep settings": the version on show, with no choices and no spread, which draws the same at version 0.
    await page.locator('#copy-settings').click();
    await page.waitForFunction(() => /Copied/.test(document.getElementById('keep-note').textContent));
    const kept = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
    assert.equal('choices' in kept, false);
    assert.equal(JSON.stringify(kept).includes('"spread"'), false);
    assert.deepEqual(kept, versioned(TEST, SHOWN, EFFECTS));
    assert.ok(same(await drawSample(page, kept, INTENSITY, 0), Array.from(canvas.rgba)), `the kept file at version 0 draws what the page showed at version ${SHOWN}`);
    assert.deepEqual(opened.problems, []);
  } finally {
    await opened.page.close();
  }
  // No v, then "Another version", with a slider moved first.
  opened = await openWith(TEST, hash(null), { init: FIVE });
  try {
    const { page } = opened;
    assert.equal(await page.locator('#app').getAttribute('data-link'), 'applied');
    assert.equal(await text(page), lineOf(0), 'at no v the line names the first options');
    let before = await draws(page);
    await setSlider(page, '#param-1-amount', 0.8);
    await drawnAfter(page, before);
    before = await draws(page);
    await page.locator('#another').click();
    await page.waitForFunction(() => document.getElementById('version-words').textContent === 'Version 5');
    await drawnAfter(page, before);
    await page.waitForTimeout(300);
    assert.equal(await text(page), lineOf(5), '"Another version" changes the line');
    assert.equal(Number(await page.locator('#param-1-amount').inputValue()), 0.8, 'the moved slider keeps its value');
    const canvas = await lastPicture(page);
    assert.ok(same(Array.from(canvas.rgba), await drawSample(page, TEST, INTENSITY, 5, { 1: { amount: 0.8 } })), 'the canvas is version 5 with the moved slider held');
    before = await draws(page);
    await page.locator('#version-back').click();
    await drawnAfter(page, before);
    assert.equal(await text(page), lineOf(0), 'back to the options of the one before');
    assert.equal(Number(await page.locator('#param-1-amount').inputValue()), 0.8);
    assert.deepEqual(opened.problems, []);
  } finally {
    await opened.page.close();
  }
  // A profile without choices shows nothing there.
  opened = await openWith(plain(TEST), hash(SHOWN));
  try {
    assert.equal(await opened.page.locator('#seeing-version').evaluate((line) => line.hidden), true);
    assert.equal(await text(opened.page), '');
  } finally {
    await opened.page.close();
  }
});

// ---- round 2: `clip` takes its version, and a profile chosen on a version is drawn at that version ----

test('clip at version 9 draws version 9\'s choices and spreads, and differs from clip at version 0', { timeout: 300000 }, async () => {
  const { page, problems } = await openWith(TEST);
  try {
    const frames = await page.evaluate(({ asTaken, profile }) => {
      const W = 96;
      const H = 54;
      const chart = new Uint8ClampedArray(W * H * 4);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) chart.set([60 + 2 * x, 40 + 3 * y, 150 + x - y, 255], (y * W + x) * 4);
      const one = (data, version) => {
        const clip = window.sensorium.clip(data, { allowFlicker: true, version });
        try { return Array.from(clip.frame(new ImageData(new Uint8ClampedArray(chart), W, H), 0.8, {}, { seconds: 0.5 }).data); } finally { clip.dispose(); }
      };
      return { nine: one(profile, 9), zero: one(profile, 0), taken: one(asTaken, 0) };
    }, { asTaken: versioned(TEST, 9, EFFECTS), profile: TEST });
    // The test profile's effects take no seed, so version 9 drawn by `clip` is its versioned data drawn at version 0.
    assert.ok(same(frames.nine, frames.taken), 'clip at version 9 is version 9\'s data');
    assert.ok(differing(frames.nine, frames.zero) > 1000, `clip at version 9 differs from version 0 (${differing(frames.nine, frames.zero)} bytes)`);
    assert.deepEqual(problems, []);
  } finally {
    await page.close();
  }
});

// A second profile with choices, whose names (and so whose options at a version) are its own.
const OTHER = { ...JSON.parse(JSON.stringify(TEST)), name: 'versions-other' };
OTHER.choices[0].name = 'tint';
OTHER.choices[1].name = 'dark';
const otherLine = (version) => `This version: ${withNode(OTHER, version).taken.map(({ choice, option }) => `${choice}: ${option}`).join('; ')}`;

test('the page\'s line leaves out the choice that changes nothing in the version', { timeout: 300000 }, async () => {
  const version = [1, 2, 3, 4, 5, 6, 7, 8].find((v) => withNode(IDLE, v).taken[0].option === 'none');
  const { page, problems } = await openWith(IDLE, `#p=${IDLE.name}&i=${INTENSITY}&v=${version}`);
  try {
    const words = (v) => `This version: ${told(IDLE, v).map(({ choice, option }) => `${choice}: ${option}`).join('; ')}`;
    assert.ok(!words(version).includes('grain'));
    await page.waitForFunction((text) => document.getElementById('seeing-version').textContent === text, words(version));
    assert.deepEqual(problems, []);
  } finally {
    await page.close();
  }
});

test('on version 5 with one profile, a profile chosen from the list is drawn and named at version 5', { timeout: 300000 }, async () => {
  assert.notEqual(otherLine(5), otherLine(0), 'the second profile takes other options at version 5 than at version 0');
  const { page, problems } = await openWith(TEST, `#p=${TEST.name}&i=${INTENSITY}`, { init: FIVE, more: [OTHER] });
  try {
    let before = await draws(page);
    await page.locator('#another').click();
    await page.waitForFunction(() => document.getElementById('version-words').textContent === 'Version 5');
    await drawnAfter(page, before);
    before = await draws(page);
    await page.locator('#profile-list').selectOption(OTHER.name);
    await page.waitForFunction((words) => document.getElementById('seeing-version').textContent === words, otherLine(5));
    await drawnAfter(page, before);
    await page.waitForTimeout(300);
    assert.equal(await page.locator('#version-words').textContent(), 'Version 5');
    const canvas = await lastPicture(page);
    assert.ok(same(Array.from(canvas.rgba), await drawSample(page, OTHER, INTENSITY, 5)), 'the canvas is the second profile at version 5');
    assert.ok(!same(Array.from(canvas.rgba), await drawSample(page, OTHER, INTENSITY, 0)), 'and not at version 0');
    assert.deepEqual(problems, []);
  } finally {
    await page.close();
  }
});
