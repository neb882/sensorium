// WB-45: "What am I seeing", the fold under the picture that lists the effects changing it now. The titles listed are held to the
// page's own rule (`isOff`, web/lib/profile.js) worked out here on the profile's values at the intensity; the links to the Effect
// Index to the `index` field of effects.json; and the list to stay in place while the set of effects in play stays the same.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken to prove it:
// not calling the fold's update fails it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from './support.mjs';
import { openAndWait, chooseProfile, setSlider, draws, drawnAfter } from './uitools.mjs';
import { parseProfile, profileValues, isOff } from '../lib/profile.js';
import modules from '../effects/index.js';

/** The effects with a Python version, and the page's prototypes, which effects.json lacks (FX-76: the draft names one). */
const EFFECTS = [...JSON.parse(fs.readFileSync(path.join(ROOT, 'web/effects.json'), 'utf8')), ...modules.filter((m) => m.prototype)];
const read = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
const PSILOCYBIN = read('web/profiles/psilocybin-draft.json');
const BLINKS = read('tests/profiles/blinks.json');
const EXAMPLE = read('tests/profiles/example.json');

let site, browser;
before(async () => {
  site = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** The titles of the effects in play in `data` at `intensity`, by the page's own rule. */
function expectedTitles({ closed, ...data }, intensity) {
  // What is behind closed eyes (`closed`) is not in the list.
  const profile = parseProfile(data, EFFECTS);
  const values = profileValues(profile, intensity, {}, 0, intensity, null);
  return profile.effects.filter((use, i) => !isOff(use.effect, values[i])).map((use) => use.effect.title);
}

const titles = (page) => page.locator('#seeing-list li > b').allTextContents();
const line = (page) => page.locator('#seeing-line').textContent();

async function setIntensity(page, value) {
  const before = await draws(page);
  await setSlider(page, '#intensity', value);
  await drawnAfter(page, before);
}

test('the fold is closed at first, and lists nothing at intensity 0', async () => {
  const { page, problems } = await openAndWait(browser, site, openPage);
  try {
    await page.locator('#profile-list').selectOption('psilocybin-draft');
    await setIntensity(page, 0);
    assert.equal(await page.locator('#seeing').evaluate((d) => d.open), false);
    assert.equal(await line(page), 'What am I seeing: nothing is changed');
    assert.deepEqual(await titles(page), []);
    assert.deepEqual(problems, []);
  } finally {
    await page.close();
  }
});

test('at 0.5 and at 1 the titles listed are those of the effects for which isOff is false', async () => {
  const { page } = await openAndWait(browser, site, openPage);
  try {
    await page.locator('#profile-list').selectOption('psilocybin-draft');
    for (const intensity of [0.5, 1]) {
      await setIntensity(page, intensity);
      const want = expectedTitles(PSILOCYBIN, intensity);
      assert.ok(want.length > 0);
      assert.deepEqual(await titles(page), want, `at ${intensity}`);
      assert.equal(await line(page), `What am I seeing: ${want.length} ${want.length === 1 ? 'effect' : 'effects'}`);
    }
  } finally {
    await page.close();
  }
});

test('an effect with an Effect Index entry has the link, in a new tab, and blinks has none', async () => {
  const { page } = await openAndWait(browser, site, openPage);
  try {
    const both = { ...BLINKS, name: 'both', effects: [...EXAMPLE.effects, ...BLINKS.effects] };
    await chooseProfile(page, both, 'both.json');
    await setIntensity(page, 1);
    const enhancement = page.locator('#seeing-list li[data-effect="colour-enhancement"] a');
    assert.equal(await enhancement.count(), 1);
    assert.equal(await enhancement.getAttribute('href'), 'https://effectindex.com/effects/colour-enhancement');
    assert.equal(await enhancement.getAttribute('target'), '_blank');
    assert.equal(await enhancement.getAttribute('rel'), 'noopener noreferrer');
    assert.equal(await enhancement.textContent(), 'Effect Index entry');
    const blinks = page.locator('#seeing-list li[data-effect="blinks"]');
    assert.equal(await blinks.count(), 1, 'blinks is in play');
    assert.equal(await blinks.locator('a').count(), 0, 'and has no link');
    assert.ok((await blinks.locator('p').textContent()).length > 10, 'it has its own summary');
  } finally {
    await page.close();
  }
});

test('a slider move that keeps the set leaves the same nodes; 0 empties the list', async () => {
  const { page } = await openAndWait(browser, site, openPage);
  try {
    await page.locator('#profile-list').selectOption('psilocybin-draft');
    await setIntensity(page, 0.8);
    await page.locator('#seeing-list li').evaluateAll((items) => items.forEach((li, i) => { li.dataset.mark = String(i); li.dataset.kept = 'yes'; }));
    const first = await titles(page);
    await setIntensity(page, 0.81);
    assert.deepEqual(await titles(page), first);
    assert.deepEqual(await page.locator('#seeing-list li').evaluateAll((items) => items.map((li) => li.dataset.mark)), first.map((_, i) => String(i)), 'the same elements');
    await setIntensity(page, 0);
    assert.deepEqual(await titles(page), []);
    assert.equal(await page.locator('#seeing-list li').count(), 0);
  } finally {
    await page.close();
  }
});

test('with no profile one effect is listed once a slider of it is moved, and the page-only effects carry their addresses', async () => {
  const { page } = await openAndWait(browser, site, openPage);
  try {
    await page.locator('#effect-list').selectOption('colour-enhancement');
    assert.equal(await line(page), 'What am I seeing: nothing is changed', 'at its defaults it changes nothing');
    const before = await draws(page);
    await page.locator('#param-0-vividness').fill('0.8');
    await drawnAfter(page, before);
    assert.deepEqual(await titles(page), [EFFECTS.find((e) => e.name === 'colour-enhancement').title]);
    assert.equal(await line(page), 'What am I seeing: 1 effect');
    const have = await page.evaluate(() => window.sensorium.effects.filter((e) => e.prototype).map((e) => [e.name, e.index]));
    assert.deepEqual(Object.fromEntries(have), {
      'after-images': 'https://effectindex.com/effects/after-images',
      adrift: 'https://effectindex.com/effects/visual-disconnection',
      apparitions: null,
      'climbing-figures': null,
      'closed-forms': 'https://effectindex.com/effects/geometry',
      'colour-cells': null,
      corridor: null,
      geometry: 'https://effectindex.com/effects/geometry',
      'hanging-lights': 'https://effectindex.com/effects/visual-disconnection',
      insects: null,
      'internal-hallucination': 'https://effectindex.com/effects/internal-hallucination',
      'long-shadows': null,
      melting: 'https://effectindex.com/effects/drifting',
      'object-alteration': 'https://effectindex.com/effects/object-alteration',
      'peripheral-information-misinterpretation': 'https://effectindex.com/effects/peripheral-information-misinterpretation',
      projections: null,
      receding: 'https://effectindex.com/effects/visual-disconnection',
      shards: null,
      'surface-geometry': 'https://effectindex.com/effects/geometry',
      'surface-relief': null,
      swarm: null,
      transformations: 'https://effectindex.com/effects/transformations',
      tunnel: null,
      twitches: null,
    });
  } finally {
    await page.close();
  }
});
