// The rating page (WB-41): sittings over two sets where both are rated or the second is not reached: "Start it" counts and asks about the second, "Stop here and save" leaves it not-reached, every substance skipped, and one set whose skip leaves nothing.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, stop, shortBytes, shortSet, secondBytes, secondSet, TWO, asked, openRating, beginSitting, trialShown, choose, answerAll, comment, saveFile, checkTop, checkSeen } from './ratepagetools.mjs';

before(start);
after(stop);

test('two sets both rated: "Start it" counts the second on its own, asks about it, and the file holds each basis and comment', async () => {
  const { context, page, seen, look } = await openRating({ sets: TWO });
  try {
    await choose(page, 0, 'read-or-watched');
    await choose(page, 1, 'memory');
    await beginSitting(page, look);
    await answerAll(page, look);
    await comment(page, 'one');
    await page.locator('#between-start').click();
    await trialShown(page);
    assert.equal(await asked(page), 'the second test substance');
    await look();
    await answerAll(page, look);
    await comment(page, '  two  ');
    await page.locator('#done').waitFor({ state: 'visible' });
    const { name, data } = await saveFile(page);
    await look();
    checkTop(name, data, { label: null, entries: [
      { set: shortSet, bytes: shortBytes, status: 'rated', trials: 16, refused: [], basis: 'read-or-watched', comment: 'one' },
      { set: secondSet, bytes: secondBytes, status: 'rated', trials: 16, refused: [], basis: 'memory', comment: 'two' },
    ] });
    assert.notEqual(data.sets[0].order_seed, data.sets[1].order_seed, 'each substance has its own order');
    checkSeen(seen, name);
  } finally {
    await context.close();
  }
});

test('two sets, the first rated: the screen between names the next, and "Stop here and save" leaves it not-reached', async () => {
  const { context, page, seen, look } = await openRating({ sets: TWO });
  try {
    await choose(page, 0, 'memory');
    await choose(page, 1, 'read-or-watched');
    await beginSitting(page, look);
    assert.equal(await asked(page), 'ketamine');
    await answerAll(page, look);
    await page.locator('#comment').waitFor({ state: 'visible' });
    assert.match(await page.locator('#comment-title').innerText(), /ketamine/);
    const box = page.locator('#comment-text');
    assert.equal(await box.getAttribute('maxlength'), '2000');
    assert.equal(await page.evaluate(() => document.getElementById('comment-text').labels[0].textContent), 'Anything that looked wrong or was missing? (you may leave this)');
    assert.match(await page.locator('#comment').innerText(), /What you write is saved in your file and nowhere else\. Write no amounts and nothing that says who you are\./);
    await comment(page, '');
    await page.locator('#between').waitFor({ state: 'visible' });
    await look();
    assert.match(await page.locator('#between-title').innerText(), /the second test substance/);
    assert.deepEqual(await page.locator('#between button').allInnerTexts(), ['Start it', 'Skip it', 'Stop here and save']);
    await page.locator('#between-stop').click();
    await page.locator('#done').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#between').isVisible(), false);
    const { name, data } = await saveFile(page);
    await look();
    checkTop(name, data, { label: null, entries: [
      { set: shortSet, bytes: shortBytes, status: 'rated', trials: 16, refused: [], basis: 'memory', comment: null },
      { set: secondSet, bytes: secondBytes, status: 'not-reached' },
    ] });
    checkSeen(seen, name);
  } finally {
    await context.close();
  }
});

test('every substance skipped: the start button is off, with a line that says why, though a flashing choice is made', async () => {
  const { context, page } = await openRating({ sets: TWO });
  try {
    await page.locator('#flash-as-made').check();
    assert.equal(await page.locator('#begin').isDisabled(), false, 'with a choice made and nothing skipped, the sitting can begin');
    assert.equal(await page.locator('#begin-why').innerText(), '');
    await choose(page, 0, 'skipped');
    assert.equal(await page.locator('#begin').isDisabled(), false, 'one still to rate');
    await choose(page, 1, 'skipped');
    assert.equal(await page.locator('#begin').isDisabled(), true);
    assert.match(await page.locator('#begin-why').innerText(), /Every substance is skipped/);
    await choose(page, 1, 'rather-not-say');
    assert.equal(await page.locator('#begin').isDisabled(), false);
    assert.equal(await page.locator('#begin-why').innerText(), '');
  } finally {
    await context.close();
  }
});

test('with one set in the list, its skip leaves nothing to rate', async () => {
  const { context, page } = await openRating();
  try {
    await page.locator('#flash-as-made').check();
    await choose(page, 0, 'skipped');
    assert.equal(await page.locator('#begin').isDisabled(), true);
  } finally {
    await context.close();
  }
});
