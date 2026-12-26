// WB-69: a substance opens where its look is. Each draft chosen on a fresh page puts the slider, its number and its thumb's fill at
// the profile's `opens`, or at 0.5; a slider set by hand, by an arrow key or by a link stays where it is through every later
// choice. The page's memory says whether the intensity was set by hand: a hand wins on the next visit, a memory from before the mark
// is read by its number, and a tab nobody set does not undo another's. A profile from a file is chosen like any other. While a
// video plays, no frame of the new substance is drawn at the old level. An `opens` out of its range is refused in the Python's
// words (`tests/test_profile.py` holds the same ones). Checked by breaking the page: with the hand passed over in `loadProfile` the
// tests of the hand, the link and the memory fail; with the level set a moment after the profile, the test of the first frame fails.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from './support.mjs';
import { ready } from './pagetools.mjs';
import { openAndWait, chooseProfile, setSlider, registerGrid, messageOf, soon } from './uitools.mjs';
import { makeClip, loadClip } from './videotools.mjs';

const LIST = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/index.json'), 'utf8'));
const LEVELS = { 'psilocybin-draft': 0.5, 'lsd-draft': 0.5, 'dmt-draft': 0.95, 'ketamine-draft': 0.7, 'deliriants-draft': 0.7 };
const EXAMPLE = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));
const KEPT = 'sensorium.settings';

let site, browser;
before(async () => {
  site = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/**
 * Pages of `from` (the browser, or a context of it) whose drafts come as their files hold them, but with one light effect for the open
 * picture, and without the `choices`, which name the effects that are gone. Ketamine's own test has the whole draft. What is judged is where the slider stands. [Making DMT's effects ready took more than a minute of a slow machine at a time.]
 */
const light = (from) => ({
  async newPage(options) {
    const page = await from.newPage(options);
    await page.route('**/profiles/*-draft.json', (route) => {
      const { choices, ...draft } = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles', new URL(route.request().url()).pathname.split('/').at(-1)), 'utf8'));
      return route.fulfill({ json: { ...draft, effects: EXAMPLE.effects } });
    });
    return page;
  },
});

/** A test with its own page (its own storage), closed afterwards, that must end with no console errors. */
function pageTest(name, body, { url = (at) => at.url, whole = false, ...options } = {}) {
  test(name, { timeout: 300000 }, async () => {
    const opened = await openAndWait(whole ? browser : light(browser), { url: url(site) }, openPage, options);
    try {
      await body(opened.page);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

/** Presses a substance's button and waits until the page has taken the profile. */
async function press(page, name) {
  const chip = page.locator(`#substances .chip[data-profile="${name}"]`);
  const label = (await chip.textContent()).trim();
  await chip.click();
  await soon(page, (title) => document.getElementById('profile-title').textContent === title, `${label}, a draft.`, { within: 5 });
}

/** The slider, the number beside it and the share of it that is filled all say `level`. */
async function standsAt(page, level, what) {
  const shown = await page.evaluate(() => ({
    slider: document.getElementById('intensity').value,
    number: document.getElementById('intensity-value').textContent,
    fill: document.getElementById('intensity').style.getPropertyValue('--fill'),
  }));
  assert.deepEqual(shown, { slider: String(level), number: level.toFixed(2), fill: `${(level * 100).toFixed(2)}%` }, what);
}

const memoryOf = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEPT);

/** The next visit in the same storage, with `memory` put there first where one is given. */
async function visit(page, memory = null) {
  if (memory) await page.evaluate(([key, value]) => localStorage.setItem(key, JSON.stringify(value)), [KEPT, memory]);
  await page.goto('about:blank');
  await page.goto(site.url);
  await ready(page);
  await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1);
}

test('the drafts of the list are the five this file knows', () => {
  assert.deepEqual([...LIST].sort(), Object.keys(LEVELS).sort());
});

for (const [name, level] of Object.entries(LEVELS)) {
  pageTest(`${name} chosen on a fresh page stands at ${level}, and is remembered as not set by hand`, async (page) => {
    await press(page, name);
    await standsAt(page, level, name);
    await page.waitForFunction(([key, name]) => JSON.parse(localStorage.getItem(key)).profile === name, [KEPT, name]);
    assert.equal((await memoryOf(page)).byHand, false);
  }, { whole: name === 'ketamine-draft' });
}

pageTest('with no hand on the slider each substance opens at its own level, one after another; after a hand the next ones keep it', async (page) => {
  await press(page, 'dmt-draft');
  await standsAt(page, 0.95);
  await press(page, 'ketamine-draft');
  await standsAt(page, 0.7);
  await press(page, 'psilocybin-draft');
  await standsAt(page, 0.5);
  await setSlider(page, '#intensity', 0.6);
  await press(page, 'dmt-draft');
  await standsAt(page, 0.6, 'the slider is the visitor\'s');
  await press(page, 'lsd-draft');
  await standsAt(page, 0.6);
  assert.equal((await memoryOf(page)).byHand, true);
});

pageTest('an arrow key is a hand on the slider', async (page) => {
  await press(page, 'dmt-draft');
  await page.keyboard.press('ArrowDown');
  await standsAt(page, 0.9);
  await press(page, 'ketamine-draft');
  await standsAt(page, 0.9);
});

pageTest('a link\'s intensity wins over the profile\'s own, and stays for the next substance', async (page) => {
  await standsAt(page, 0.2, 'the link');
  await press(page, 'ketamine-draft');
  await standsAt(page, 0.2, 'the next substance');
  await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).profile === 'ketamine-draft', KEPT);
  const { intensity, byHand } = await memoryOf(page);
  assert.deepEqual({ intensity, byHand }, { intensity: 0.2, byHand: true });
}, { url: (at) => `${at.url}#p=dmt-draft&i=0.2` });

pageTest('the next visit: a remembered hand wins, at 0.5 too, and with none the substance opens at its own level', async (page) => {
  await press(page, 'dmt-draft');
  await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).profile === 'dmt-draft', KEPT);
  await visit(page);
  assert.equal(await page.locator('#profile-list').inputValue(), 'dmt-draft');
  await standsAt(page, 0.95, 'no hand: its own level');
  await press(page, 'ketamine-draft');
  await standsAt(page, 0.7, 'and still no hand');
  await visit(page, { ...(await memoryOf(page)), profile: 'dmt-draft', intensity: 0.7, byHand: false });
  await standsAt(page, 0.95, 'the level kept with no hand is not used');
  await setSlider(page, '#intensity', 0.5);
  await visit(page);
  await standsAt(page, 0.5, 'a hand that left it at 0.5');
  await press(page, 'ketamine-draft');
  await standsAt(page, 0.5, 'and the next substance keeps it');
});

pageTest('a memory from before the mark: 0.5, no intensity or one outside 0 to 1 is no hand, and any other is one', async (page) => {
  for (const [kept, level] of [[{ intensity: 0.5 }, 0.95], [{}, 0.95], [{ intensity: 7 }, 0.95], [{ intensity: 0.3 }, 0.3], [{ intensity: 0 }, 0]]) {
    await visit(page, { profile: 'dmt-draft', course: 2, ...kept });
    await standsAt(page, level, JSON.stringify(kept));
  }
  await press(page, 'ketamine-draft');
  await standsAt(page, 0, 'the old hand stays for the next substance');
});

test('two tabs: one with no hand leaves the other\'s hand in the memory, and between two hands the last wins', { timeout: 300000 }, async () => {
  const context = await browser.newContext();
  try {
    const { page: one } = await openAndWait(light(context), site, openPage);
    const { page: two } = await openAndWait(light(context), site, openPage);
    const kept = async () => { const { profile, intensity, byHand } = await memoryOf(one); return { profile, intensity, byHand }; };
    await two.bringToFront();
    await press(two, 'lsd-draft');
    await setSlider(two, '#intensity', 0.3);
    // Reloaded, so that its hand is one the memory gave back: such a hand must not be written again as a new one.
    await two.reload();
    await two.waitForFunction(() => document.getElementById('app').dataset.memory === 'applied');
    await standsAt(two, 0.3, 'the hand is back after a reload');
    await one.bringToFront();
    await press(one, 'dmt-draft');
    await standsAt(one, 0.95, 'the tab itself has no hand');
    await one.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).profile === 'dmt-draft', KEPT);
    assert.deepEqual(await kept(), { profile: 'dmt-draft', intensity: 0.3, byHand: true }, 'the other tab\'s hand is still there');
    await setSlider(one, '#intensity', 0.9);
    assert.deepEqual(await kept(), { profile: 'dmt-draft', intensity: 0.9, byHand: true }, 'the last hand');
    // A tab whose hand is the older one changes something else.
    await two.locator('#sound-level').evaluate((box) => { box.checked = false; box.dispatchEvent(new Event('change')); });
    assert.deepEqual(await kept(), { profile: 'lsd-draft', intensity: 0.9, byHand: true }, 'the older hand does not come back');
    await standsAt(two, 0.3, 'that tab\'s own slider is where it was put');
  } finally {
    await context.close();
  }
});

/** A made-up profile of `test-grid` (`registerGrid`), which leaves the picture alone up to 0.6 and is black from 0.8. */
const made = (name, more = {}) => ({
  format: 1, name, class: 'test', about: 'Made up, for a test.', ...more,
  effects: [{ effect: 'test-grid', standing: 'guessed', source: 'A test.', params: { amount: [[0, 0], [0.6, 0], [0.8, 1]], level: [[0, 1], [1, 1]] } }],
});

pageTest('a profile from a file stands at its `opens`, or at 0.5, and a refused one moves nothing', async (page) => {
  await registerGrid(page);
  const load = async (data) => {
    await chooseProfile(page, data, `${data.name}.json`);
    await page.waitForFunction((name) => document.getElementById('profile-title').textContent.startsWith(name), data.name);
  };
  await load(made('top', { opens: 1 }));
  await standsAt(page, 1);
  await load(made('plain'));
  await standsAt(page, 0.5);
  await load(made('low', { opens: 0.25 }));
  await standsAt(page, 0.25);
  for (const opens of [0, 1.1, '0.5', true]) {
    await page.locator('#message').evaluate((box) => { box.textContent = ''; });
    await chooseProfile(page, made('bad', { opens }), 'bad.json');
    await page.waitForFunction(() => document.getElementById('message').textContent !== '');
    assert.equal(await messageOf(page), 'bad.json: opens: must be a number above 0 and at most 1', JSON.stringify(opens));
    await standsAt(page, 0.25, 'the slider is where it was');
  }
  await setSlider(page, '#intensity', 0.4);
  await load(made('top', { opens: 1 }));
  await standsAt(page, 0.4, 'after a hand a file keeps the level too');
});

pageTest('chosen while a video plays, the first frame of the new substance is drawn at the new level', async (page) => {
  await registerGrid(page);
  await loadClip(page, await makeClip(browser, { seconds: 4 }));
  await chooseProfile(page, made('plain'), 'plain.json');
  await page.waitForFunction(() => document.getElementById('profile-title').textContent.startsWith('plain'));
  if (await page.locator('#play').textContent() !== 'Pause') await page.locator('#play').click();
  // Each draw is looked at as it is counted: the profile in use then, and the brightest value on the canvas.
  await page.evaluate(() => {
    const small = document.createElement('canvas');
    small.width = 16;
    small.height = 9;
    const context = small.getContext('2d', { willReadFrequently: true });
    window.__drawn = [];
    new MutationObserver(() => {
      context.drawImage(document.getElementById('picture'), 0, 0, 16, 9);
      const brightest = Math.max(...context.getImageData(0, 0, 16, 9).data.filter((_, k) => k % 4 !== 3));
      window.__drawn.push({ title: document.getElementById('profile-title').textContent, brightest });
    }).observe(document.getElementById('picture'), { attributes: true, attributeFilter: ['data-draws'] });
  });
  await page.waitForFunction(() => window.__drawn.length >= 3);
  await chooseProfile(page, made('top', { opens: 0.9 }), 'top.json');
  await page.waitForFunction(() => window.__drawn.filter((one) => one.title.startsWith('top')).length >= 3);
  const drawn = await page.evaluate(() => window.__drawn);
  assert.equal(await page.locator('#play').textContent(), 'Pause', 'it plays on');
  const old = drawn.filter((one) => one.title.startsWith('plain'));
  assert.ok(old.length >= 3 && old.every((one) => one.brightest > 60), `the old substance leaves the picture alone: ${JSON.stringify(old)}`);
  const fresh = drawn.filter((one) => one.title.startsWith('top'));
  assert.ok(fresh.every((one) => one.brightest <= 2), `every frame of the new one is black: ${JSON.stringify(fresh)}`);
}, { flashing: 'made' });
