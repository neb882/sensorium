// The rating page (WB-42, WB-44): the two flashing choices on the first screen and their words, the choice in the saved file, a clip over the limit shown, a clip only the page draws, a clip played as made or softened, and the real first screen naming nothing.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): WB-44: a rated entry
// holds `differs` after `refused`; a made-up clip only the page draws is shown with its trials in the file,
// `differs` empty at its record, and with the record moved by 1 `differs` lists both scenes with `counted` and
// `record`.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { WEB } from './support.mjs';
import { SET_NAMES, readSet } from './ratetools.mjs';
import { registerSquare } from './guardtools.mjs';
import { start, stop, RATED_FIELDS, LONG, SECOND, FLASH_TOTAL, agreeing, openFlashing, openRating, beginSitting, trialShown, answerAll, comment, saveFile, checkSeen, site, browser } from './ratepagetools.mjs';

before(start);
after(stop);

test('the first screen offers two flashing choices, neither chosen, and the start button is off until one is', async () => {
  const { context, page } = await openRating();
  try {
    assert.equal(await page.locator('#flash-as-made').isChecked(), false);
    assert.equal(await page.locator('#flash-reduced').isChecked(), false);
    assert.equal(await page.locator('#flash-ok').count(), 0, 'the old tick box is gone');
    assert.equal(await page.locator('label[for="flash-as-made"]').innerText(), 'Show the clips as made');
    assert.equal(await page.locator('label[for="flash-reduced"]').innerText(), 'Reduce flashing');
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('input[name="flashing"]')].map((box) => box.type)), ['radio', 'radio'], 'two radio buttons of one group');
    assert.equal(await page.locator('#begin').isDisabled(), true);
    assert.match(await page.locator('#begin-why').innerText(), /Choose how the clips are shown/);
    const words = await page.locator('#intro').innerText();
    assert.match(words, /some of them can flash more than 3 times a second/);
    assert.match(words, /photosensitive epilepsy/);
    assert.match(words, /softened clip is not quite the clip that was made/);
    assert.match(words, /not been checked against an established flash tester/);
    assert.match(words, /saturated red/);
    assert.doesNotMatch(words, /left out|leaves out|over the limit/i, 'no sentence says a clip over the limit is left out');
    await page.locator('label[for="flash-reduced"]').click();
    assert.equal(await page.locator('#begin').isDisabled(), false);
    assert.equal(await page.locator('#begin-why').innerText(), '');
    await page.locator('label[for="flash-as-made"]').click();
    assert.equal(await page.locator('#flash-reduced').isChecked(), false, 'one group: the second choice takes the first back');
    assert.equal(await page.locator('#begin').isDisabled(), false);
    // The keyboard: the arrow keys move between the two and a screen reader hears a group with its legend.
    await page.locator('#flash-as-made').focus();
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.locator('#flash-reduced').isChecked(), true);
    assert.equal(await page.evaluate(() => document.getElementById('flash-reduced').closest('fieldset').querySelector('legend').textContent), 'How should the clips be shown?');
  } finally {
    await context.close();
  }
});

test('where the device asks for reduced motion, "Reduce flashing" is chosen at first and can be changed', async () => {
  const { context, page } = await openRating({ reducedMotion: 'reduce' });
  try {
    assert.equal(await page.locator('#flash-reduced').isChecked(), true);
    assert.equal(await page.locator('#flash-as-made').isChecked(), false);
    assert.equal(await page.locator('#begin').isDisabled(), false);
    await page.locator('label[for="flash-as-made"]').click();
    assert.equal(await page.locator('#flash-as-made').isChecked(), true);
    assert.equal(await page.locator('#flash-reduced').isChecked(), false);
  } finally {
    await context.close();
  }
});

test('the flashing choice is in the saved file as chosen: "reduced" under reduced motion, "as-made" after a change', async () => {
  const { context, page, seen, look } = await openRating({ reducedMotion: 'reduce', sets: [{ ...SECOND }] });
  try {
    await page.locator('#begin').click(); // the choice made for the device
    await trialShown(page);
    await answerAll(page, look);
    await comment(page);
    await page.locator('#done').waitFor({ state: 'visible' });
    const reduced = await saveFile(page);
    assert.equal(reduced.data.flashing, 'reduced');
    assert.equal(Object.keys(reduced.data)[4], 'flashing', 'the file says it at its top, beside the label');
    checkSeen(seen, reduced.name);
  } finally {
    await context.close();
  }
});

test('a clip over the limit is shown, and its trials are in the file with the figure the page counted; a clip that disagrees with the Python is still left out', async () => {
  const { context, page, set } = await openFlashing();
  try {
    await beginSitting(page, async () => {}, 'as-made', FLASH_TOTAL);
    const answers = await answerAll(page, async () => {});
    assert.equal(answers.length, 4, 'the flashing side is in every trial: 1 comparison, 2 scenes, each twice');
    await comment(page);
    await page.locator('#done').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#left-out').isVisible(), false, 'nothing was left out');
    const { data } = await saveFile(page);
    const rated = data.sets[0];
    assert.deepEqual(rated.refused, []);
    assert.equal(rated.trials.length, 4);
    for (const trial of rated.trials) {
      const figure = trial.counted[trial.left === 's1' ? 0 : 1];
      assert.ok(figure > 3, `the flashing side was counted at ${figure} a second`);
      assert.equal(figure, set.made.python[trial.scene].s1.output);
    }
    assert.doesNotMatch(await page.locator('#done').innerText(), /limit/);
  } finally {
    await context.close();
  }
  // A figure that disagrees with the page's count leaves the clip out, as before.
  const wrong = JSON.parse(set.bytes.toString('utf8'));
  wrong.python.rise.s1.output += 1;
  const bytes = Buffer.from(JSON.stringify(wrong));
  const again = await openRating({ sets: [{ name: 'flashing-1', bytes, files: { 'squarewave.json': set.profileBytes } }] });
  try {
    await again.page.evaluate(() => { window.sensorium = { register: window.rating.register }; });
    await registerSquare(again.page);
    await beginSitting(again.page, async () => {}, 'as-made', FLASH_TOTAL);
    const answers = await answerAll(again.page, async () => {});
    assert.equal(answers.length, 2, 'the scene whose count disagrees is left out');
    await comment(again.page);
    const { data } = await saveFile(again.page);
    assert.deepEqual(data.sets[0].refused, [{ scene: 'rise', side: 's1', why: 'disagrees' }]);
  } finally {
    await again.context.close();
  }
});

/** The flashing set with its first side only the page draws: its figures are a `page` record (moved by `shift`), not a `python` one. */
async function pageOnlyFlashing(shift = 0) {
  const { made, profileBytes } = await agreeing().then((a) => ({ made: JSON.parse(a.bytes.toString('utf8')), profileBytes: a.profileBytes }));
  made.page = {};
  for (const scene of made.scenes) {
    const figure = made.python[scene].s1;
    delete made.python[scene].s1;
    made.page[scene] = { s1: { output: figure.output + shift, input: figure.input } };
  }
  return { made, bytes: Buffer.from(JSON.stringify(made)), profileBytes };
}

for (const shift of [0, 1]) {
  test(`a clip only the page draws is shown${shift ? ' when its count is far from the record, and the file lists it in `differs`' : ', and `differs` is empty when its count is the record'}`, async () => {
    const set = await pageOnlyFlashing(shift);
    const opened = await openRating({ sets: [{ name: 'flashing-1', bytes: set.bytes, files: { 'squarewave.json': set.profileBytes } }] });
    try {
      await opened.page.evaluate(() => { window.sensorium = { register: window.rating.register }; });
      await registerSquare(opened.page);
      await beginSitting(opened.page, async () => {}, 'as-made', FLASH_TOTAL);
      const answers = await answerAll(opened.page, async () => {});
      assert.equal(answers.length, 4, 'the clip only the page draws is in every trial');
      await comment(opened.page);
      const { data } = await saveFile(opened.page);
      const rated = data.sets[0];
      assert.deepEqual(Object.keys(rated), RATED_FIELDS);
      assert.deepEqual(rated.refused, []);
      assert.equal(rated.trials.length, 4);
      if (shift === 0) {
        assert.deepEqual(rated.differs, []);
      } else {
        assert.deepEqual(rated.differs.map((d) => [d.scene, d.side]), [['rise', 's1'], ['across', 's1']]);
        for (const d of rated.differs) {
          assert.deepEqual(Object.keys(d), ['scene', 'side', 'counted', 'record']);
          assert.equal(d.record, set.made.page[d.scene].s1.output);
          assert.equal(d.counted, d.record - 1);
        }
      }
    } finally {
      await opened.context.close();
    }
  });
}

for (const how of ['as-made', 'reduced']) {
  test(`${how}: a clip that flashes plays ${how === 'as-made' ? 'with no softening and `damped` false' : 'softened and `damped` true'}`, async () => {
    const { context, page } = await openFlashing();
    try {
      await beginSitting(page, async () => {}, how, FLASH_TOTAL);
      const answers = await answerAll(page, async () => {});
      assert.equal(answers.length, 4);
      await comment(page);
      await page.locator('#done').waitFor({ state: 'visible' });
      const { data } = await saveFile(page);
      assert.equal(data.flashing, how);
      assert.equal(data.sets[0].trials.length, 4);
      for (const trial of data.sets[0].trials) assert.equal(trial.damped, how === 'reduced', `${trial.scene}: damped ${trial.damped}`);
    } finally {
      await context.close();
    }
  });
}

test('the real first screen, for every listed set, names no profile, effect, file or side, and offers the two choices', async () => {
  const effects = JSON.parse(fs.readFileSync(path.join(WEB, 'effects.json'), 'utf8'));
  // The real sets, with no route: the page reads the files of the site.
  const context2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page2 = await context2.newPage();
  page2.setDefaultTimeout(LONG);
  try {
    await page2.goto(`${site.url}rate.html`);
    await page2.waitForSelector('#status[data-state]', { state: 'attached' });
    assert.equal(await page2.locator('#status').getAttribute('data-state'), 'ready');
    const text = `${await page2.title()}\n${await page2.evaluate(() => document.documentElement.outerHTML)}`;
    assert.equal(await page2.locator('#substances fieldset').count(), SET_NAMES.length, 'a row for each listed set');
    for (const name of SET_NAMES) {
      const set = readSet(path.join(WEB, 'rate/sets', `${name}.json`));
      const used = new Set();
      for (const profile of Object.keys(set.profiles)) for (const use of JSON.parse(fs.readFileSync(path.join(WEB, 'rate/sets', set.copies ?? name, `${profile}.json`), 'utf8')).effects) used.add(use.effect);
      const words = [name, 'draft', '0.5', 'parity.png', 'sets/', ...Object.keys(set.profiles), ...Object.keys(set.profiles).map((p) => `${p}.json`), ...Object.keys(set.sides)];
      for (const effect of effects.filter((e) => used.has(e.name))) words.push(effect.name, effect.title);
      // A prototype is in no web/effects.json: its name and the title its module carries are banned too (WB-44).
      for (const prototype of JSON.parse(fs.readFileSync(path.join(WEB, 'prototypes.json'), 'utf8')).filter((n) => used.has(n))) {
        words.push(prototype, /title:\s*'([^']+)'/.exec(fs.readFileSync(path.join(WEB, 'effects', `${prototype}.js`), 'utf8'))?.[1]);
      }
      for (const word of words.filter(Boolean)) {
        const found = new RegExp(`(?<![\\w-])${word.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}(?![\\w-])`, 'i').test(text);
        // A substance's own name is the legend of its row; a profile that carries only that name (`ketamine`) is not a leak there.
        if (found && !SUBSTANCE_WORDS.has(word.toLowerCase())) assert.fail(`${name}: the first screen names "${word}"`);
      }
    }
    assert.equal(await page2.locator('#flash-as-made').count(), 1);
    assert.equal(await page2.locator('#flash-reduced').count(), 1);
  } finally {
    await context2.close();
  }
});

const SUBSTANCE_WORDS = new Set(['ketamine', 'psilocybin', 'lsd']);
