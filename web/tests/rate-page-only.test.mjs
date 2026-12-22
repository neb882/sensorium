// The rating page's sides that only the page draws (WB-44), on the short test set: the count of such a clip against the
// set's `page` figure (`record`, `recorded`, `differs`), a side with neither figure left out, a side's `without` and the seeds
// that go with it, and the parity frame's own `without`. The clips are counted on a canvas that is not in the document.
//
// Seeds of the wrong length are refused by `sideSeeds` and by a count with a `SittingError` whose words name
// nothing.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { registerSquare, squareProfile } from './guardtools.mjs';
import { setUpCounting, countInPage, routeShortParity } from './ratetools.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { takeOut } from '../lib/sitting.js';
import { versionedWith } from '../lib/profile.js';
import { prototypeEntries } from '../lib/prototypes.js';
import modules from '../effects/index.js';

const SHORT = 'tests/rate-set-24.json';
const SQUARE = squareProfile('squarewave', { hz: 4 });

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  await routeShortParity(session.page);
  await setUpCounting(session.page, SHORT);
  await session.page.evaluate(() => {
    window.__pageApi = window.sensorium;
    window.sensorium = { register: window.__rate.counting.api.register };
  });
  try {
    await registerSquare(session.page);
  } finally {
    await session.page.evaluate(() => { window.sensorium = window.__pageApi; });
  }
  // A made-up side, s9, drawn only by the page: no Python figure, and no page figure until a test writes one.
  await session.page.evaluate(() => {
    const { set } = window.__rate.loaded;
    set.sides.s9 = { profile: 'squarewave', without: [] };
    set.seeds.s9 = [null];
  });
});
after(async () => {
  await browser?.close();
  await site?.close();
});

const profiles = () => ({ squarewave: SQUARE });
const countS9 = (scene = 'rise') => countInPage(session.page, scene, 's9', { frames: 24, allowFlicker: true, profiles: profiles() });
const setPage = (figure) => session.page.evaluate((figure) => {
  const { set } = window.__rate.loaded;
  set.page = figure === null ? undefined : { rise: { s9: figure }, across: { s9: figure } };
}, figure);

test('a side with neither a Python figure nor a page figure is left out as disagrees, with no record', async () => {
  await setPage(null);
  const done = await countS9();
  assert.equal(done.refused, 'disagrees');
  assert.equal(done.record, null);
  assert.equal(done.recorded, null);
  assert.equal(done.differs, false);
});

test('a side only the page draws is never left out: its count at the record is not told, and one far from the record is', async () => {
  await setPage({ output: 0, input: 0 });
  const found = await countS9();
  await setPage({ output: found.output, input: found.input });
  const agree = await countS9();
  assert.equal(agree.refused, null);
  assert.equal(agree.record, 'page');
  assert.equal(agree.recorded, found.output);
  assert.equal(agree.differs, false);
  await setPage({ output: found.output + 1, input: found.input });
  const far = await countS9();
  assert.equal(far.output, found.output);
  assert.equal(far.refused, null, 'a clip only the page draws is shown whatever its count');
  assert.equal(far.record, 'page');
  assert.equal(far.recorded, found.output + 1);
  assert.equal(far.differs, true);
  await setPage({ output: found.output + 0.5, input: found.input });
  assert.equal((await countS9()).differs, false, 'within one swing it agrees');
  await setPage(null);
});

test('a side the Python draws keeps its rule: record python, left out when its count disagrees, never differs', async () => {
  const done = await countInPage(session.page, 'rise', 's1');
  assert.equal(done.record, 'python');
  assert.equal(done.recorded, done.python.output);
  assert.equal(done.differs, false);
  assert.equal(done.refused, null);
});

/** A profile of two effects that take seeds: `visual-haze` and then `visual-noise`. */
const TWO = {
  format: 1, name: 'two', class: 'test', about: 'Two effects that take seeds, for a test.',
  effects: [
    { effect: 'visual-haze', standing: 'guessed', source: 'For a test.', params: { density: [[0, 0], [1, 0.5]] } },
    { effect: 'visual-noise', standing: 'guessed', source: 'For a test.', params: { amount: [[0, 0], [1, 0.3]] } },
  ],
};
const NOISE_ONLY = { ...TWO, name: 'noise', effects: [TWO.effects[1]] };

/** Draws the 24-frame set's frame 6 of rise as bytes through a profile and its seeds; `how` is page source that returns them. */
const drawn = (how) => session.page.evaluate(async (source) => {
  const { sitting, counting, loaded } = window.__rate;
  const { set, photo } = loaded;
  const image = sitting.sceneFrame(photo, set, 'rise', 6);
  const [profile, seeds] = await new Function('sitting', 'set', `return (${source})`)(sitting, set);
  const out = await counting.api.render(image, profile, 1, {}, { seconds: 0.25, seeds, allowFlicker: true });
  let text = '';
  for (let k = 0; k < out.data.length; k += 8192) text += String.fromCharCode(...out.data.subarray(k, k + 8192));
  return btoa(text);
}, how);

test('a side with `without`: the seeds reach the effects they belong to, those of the effects taken out are taken out too', async () => {
  await session.page.evaluate((two) => {
    const { set } = window.__rate.loaded;
    set.sides.s7 = { profile: 'two', without: ['visual-haze'] };
    set.seeds.s7 = [111, 222];
    window.__rate.loaded.profiles.two = two;
  }, TWO);
  const through = await drawn(`[sitting.sideProfile(set, 's7', { two: ${JSON.stringify(TWO)} }), sitting.sideSeeds(set, 's7', { two: ${JSON.stringify(TWO)} })]`);
  const alone = await drawn(`[${JSON.stringify(NOISE_ONLY)}, [222]]`);
  const other = await drawn(`[${JSON.stringify(NOISE_ONLY)}, [111]]`);
  assert.equal(through, alone, 'the frame is the profile without the first effect, given the second effect\'s seed alone');
  assert.notEqual(alone, other, 'the seed matters to the frame, so the test can tell the two apart');
  const seeds = await session.page.evaluate((two) => window.__rate.sitting.sideSeeds(window.__rate.loaded.set, 's7', { two }), TWO);
  assert.deepEqual(seeds, [222]);
});

test('seeds of the wrong length are refused with a SittingError, and by a count', async () => {
  const found = await session.page.evaluate((two) => {
    const { sitting, loaded } = window.__rate;
    loaded.set.sides.s6 = { profile: 'two', without: [] };
    loaded.set.seeds.s6 = [111]; // a profile of two effects, one seed
    try {
      sitting.sideSeeds(loaded.set, 's6', { two });
      return { threw: false };
    } catch (error) {
      return { threw: true, own: error instanceof sitting.SittingError, message: error.message };
    }
  }, TWO);
  assert.equal(found.threw, true);
  assert.equal(found.own, true);
  assert.doesNotMatch(found.message, /two|visual|s6/);
  const counted = await session.page.evaluate(async (two) => {
    const { sitting, counting, loaded } = window.__rate;
    try {
      await sitting.countClip(counting.api, loaded.photo, loaded.set, 'rise', 's6', { frames: 2, profiles: { two } });
      return false;
    } catch (error) {
      return error instanceof sitting.SittingError;
    }
  }, TWO);
  assert.equal(counted, true);
});

test('parity.without: the frame the page draws leaves those effects out', async () => {
  const result = await session.page.evaluate(async (two) => {
    const { sitting, counting, loaded } = window.__rate;
    const { set, photo } = loaded;
    set.sides.s8 = { profile: 'two', without: [] };
    set.seeds.s8 = [111, 222];
    const image = sitting.sceneFrame(photo, set, 'rise', 12);
    const reference = await counting.api.render(image, { ...two, name: 'noise', effects: [two.effects[1]] }, 1, {}, { seconds: 0.5, seeds: [222], allowFlicker: true });
    const parity = new ImageData(new Uint8ClampedArray(reference.data), reference.width, reference.height);
    const made = { set: { ...set, parity: { scene: 'rise', side: 's8', seconds: 0.5, file: 'x' } }, profiles: { two }, photo, parity };
    const whole = await sitting.parityOf(counting.api, made);
    made.set = { ...made.set, parity: { ...made.set.parity, without: ['visual-haze'] } };
    const reduced = await sitting.parityOf(counting.api, made);
    return { whole, reduced };
  }, TWO);
  assert.deepEqual(result.reduced, { max: 0, mean: 0 }, 'with the first effect out, the page draws the Python-style reduced frame');
  assert.ok(result.whole.max > 2, `with the effect in the frame differs: ${JSON.stringify(result.whole)}`);
});

// PF-02: a choice's option may set a parameter of an effect a side takes out, as the DMT draft's way in sets `tunnel` and
// `geometry`, which only the page draws. Without those entries taken out too, the profile names an effect it no longer has and
// does not load. Its first version is the profile less the effects, as before.
test('taking effects out takes out each choice entry that sets one of them, and the DMT draft less its page-only effects loads', () => {
  const web = path.join(import.meta.dirname, '..');
  const effects = JSON.parse(fs.readFileSync(path.join(web, 'effects.json'), 'utf8'));
  const sound = JSON.parse(fs.readFileSync(path.join(web, 'sound-effects.json'), 'utf8'));
  const catalogue = [...effects, ...prototypeEntries(modules, effects)];
  const inPage = (name) => modules.some((m) => m.name === name);
  const whole = { ...SQUARE, name: 'chosen', effects: [...SQUARE.effects, { effect: 'visual-noise', standing: 'guessed', source: 'test', params: { amount: [[0, 0], [1, 0.1]] } }],
    choices: [{ name: 'way in', options: [
      { name: 'as written', share: 0.5 },
      { name: 'gone', share: 0.25, set: [{ effect: 'visual-noise', param: 'amount', value: [[0, 0]] }] },
      { name: 'both', share: 0.25, set: [{ effect: 'visual-noise', param: 'amount', value: [[0, 0.2]] }, { effect: SQUARE.effects[0].effect, param: Object.keys(SQUARE.effects[0].params)[0], value: [[0, 0]] }] },
    ] }] };
  const out = takeOut(whole, ['visual-noise']);
  assert.deepEqual(out.effects, SQUARE.effects);
  assert.deepEqual(out.choices[0].options[0], whole.choices[0].options[0]);
  assert.deepEqual(out.choices[0].options[1], { name: 'gone', share: 0.25 });
  assert.deepEqual(out.choices[0].options[2].set, [whole.choices[0].options[2].set[1]]);
  assert.equal(whole.choices[0].options[1].set.length, 1, 'the whole profile is left as it was');
  const draft = JSON.parse(fs.readFileSync(path.join(web, 'profiles/dmt-draft.json'), 'utf8'));
  const pageOnly = new Set(prototypeEntries(modules, effects).map((entry) => entry.name));
  const less = takeOut(draft, draft.effects.map((use) => use.effect).filter((name) => pageOnly.has(name)));
  assert.ok(less.effects.length < draft.effects.length);
  for (const version of [0, 1, 2]) versionedWith(less, version, catalogue, inPage, 'dmt-draft', sound);
});

test('no console errors or failed requests', () => {
  assert.deepEqual(session.problems, []);
});
