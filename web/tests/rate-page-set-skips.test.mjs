// The rating page (WB-41): sittings over two sets (web/tests/rate-set-24.json and rate-set-24b.json) where a set is skipped or left out: the first skipped on the first screen, "Skip it" between them, a set that fails its check, and a list that fails.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, stop, shortBytes, shortSet, secondBytes, secondSet, KETAMINE, SECOND, TWO, asked, openRating, beginSitting, choose, answerAll, comment, saveFile, checkTop, checkSeen } from './ratepagetools.mjs';

before(start);
after(stop);

test('two sets, the first skipped on the first screen: only the second is asked about, and the file holds both', async () => {
  const { context, page, seen, look } = await openRating({ sets: TWO });
  try {
    const rows = await page.locator('#substances fieldset').count();
    assert.equal(rows, 2, 'one row for each set');
    assert.equal(await page.locator('#basis-0-rather-not-say').isChecked(), true);
    assert.equal(await page.locator('#basis-1-rather-not-say').isChecked(), true);
    assert.deepEqual(await page.locator('#substances legend').allInnerTexts(), ['ketamine', 'the second test substance']);
    await choose(page, 0, 'skipped');
    await choose(page, 1, 'memory');
    await look();
    await beginSitting(page, look);
    assert.equal(await asked(page), 'the second test substance');
    const answers = await answerAll(page, look);
    assert.equal(answers.length, 16);
    await comment(page, 'ok');
    await page.locator('#done').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#between').isVisible(), false, 'nothing is left to ask about, so no screen between');
    const { name, data } = await saveFile(page);
    await look();
    checkTop(name, data, { label: null, entries: [
      { set: shortSet, bytes: shortBytes, status: 'skipped' },
      { set: secondSet, bytes: secondBytes, status: 'rated', trials: 16, refused: [], basis: 'memory', comment: 'ok' },
    ] });
    checkSeen(seen, name);
  } finally {
    await context.close();
  }
});

test('two sets, the first rated: "Skip it" between them saves the second as skipped and shows the end', async () => {
  const { context, page, seen, look } = await openRating({ sets: TWO });
  try {
    await choose(page, 1, 'memory');
    await beginSitting(page, look);
    await answerAll(page, look);
    await comment(page, 'first words');
    await page.locator('#between').waitFor({ state: 'visible' });
    await page.locator('#between-skip').click();
    await page.locator('#done').waitFor({ state: 'visible' });
    const { name, data } = await saveFile(page);
    checkTop(name, data, { label: null, entries: [
      { set: shortSet, bytes: shortBytes, status: 'rated', trials: 16, refused: [], basis: 'rather-not-say', comment: 'first words' },
      { set: secondSet, bytes: secondBytes, status: 'skipped' },
    ] });
    checkSeen(seen, name);
  } finally {
    await context.close();
  }
});

test('a set that fails its check is left out with a line that names no file, the others are offered, and it is not in the file', async () => {
  const photo = JSON.parse(shortBytes.toString('utf8'));
  photo.photo.sha256 = '0'.repeat(64);
  photo.substance = 'a third test substance';
  const sets = [KETAMINE, { name: 'broken-one', bytes: Buffer.from('not json at all'), folder: null }, { ...SECOND }, { name: 'broken-two', bytes: Buffer.from(JSON.stringify(photo)), folder: 'rate-set-24' }];
  const { context, page, seen, look } = await openRating({ sets });
  try {
    const line = await page.locator('#left-out-sets').innerText();
    assert.equal(line, 'Part 2 of 4 could not be prepared and is left out. a third test substance could not be prepared and is left out.');
    assert.equal(/broken|\.json|sets\//i.test(line), false, 'the line names no file and no set');
    assert.deepEqual(await page.locator('#substances legend').allInnerTexts(), ['ketamine', 'the second test substance']);
    await choose(page, 0, 'skipped');
    await beginSitting(page, look);
    await answerAll(page, look);
    await comment(page);
    await page.locator('#done').waitFor({ state: 'visible' });
    const { name, data } = await saveFile(page);
    checkTop(name, data, { label: null, entries: [
      { set: shortSet, bytes: shortBytes, status: 'skipped' },
      { set: secondSet, bytes: secondBytes, status: 'rated', trials: 16, refused: [], basis: 'rather-not-say', comment: null },
    ] });
    assert.equal(JSON.stringify(data).includes('broken'), false);
    assert.deepEqual(seen.errors.filter((e) => !e.startsWith('request failed')), []);
  } finally {
    await context.close();
  }
});

test('a list that is missing, is not a list, is empty, or names only sets that fail ends as a failed set does', async () => {
  const cases = [
    ['missing', { indexStatus: 404 }],
    ['not a list', { index: { sets: ['ketamine-1'] } }],
    ['empty', { index: [] }],
    ['every set fails', { index: ['broken-one'], sets: [{ name: 'broken-one', bytes: Buffer.from('nope'), folder: null }] }],
  ];
  for (const [what, option] of cases) {
    const { context, page } = await openRating({ ...option, expectReady: false });
    try {
      assert.equal(await page.locator('#status').getAttribute('data-state'), 'failed', what);
      assert.equal(await page.locator('#rate').isVisible(), false, what);
    } finally {
      await context.close();
    }
  }
});
