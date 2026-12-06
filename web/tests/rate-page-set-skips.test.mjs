// The rating page (WB-41): sittings over two sets (web/tests/rate-set-24.json and rate-set-24b.json) where a set is skipped or left out: the first skipped on the first screen, "Skip it" between them, a set that fails its check, and a list that fails; and a refused side with the layout on a phone.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, stop, shortBytes, shortSet, secondBytes, secondSet, KETAMINE, SECOND, TWO, asked, openRating, beginSitting, choose, waitForAnswers, answerAll, comment, saveFile, checkTop, checkFile, checkSeen, storage } from './ratepagetools.mjs';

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
    assert.equal(line, 'The clips for part 2 of 4 could not be prepared and are left out. The clips for a third test substance could not be prepared and are left out.');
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

/** Nothing scrolls sideways, the clips are one above the other, and every control on show is at least 40 pixels high. */
async function checkPhone(page, what) {
  const found = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const wide = [...document.querySelectorAll('body *')].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.right > width + 0.5;
    }).map((e) => e.id || e.tagName);
    const visible = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const small = [];
    for (const e of document.querySelectorAll('button, input')) {
      if (!visible(e)) continue;
      const target = e.type === 'checkbox' || e.type === 'radio' ? e.closest('label') : e;
      const height = target.getBoundingClientRect().height;
      if (height < 40 - 0.01) small.push(`${e.id}: ${height}`);
    }
    const left = document.getElementById('left-view').getBoundingClientRect();
    const right = document.getElementById('right-view').getBoundingClientRect();
    return { scroll: document.documentElement.scrollWidth - width, wide, small, stacked: !visible(document.getElementById('left-view')) || right.top >= left.bottom };
  });
  assert.ok(found.scroll <= 0, `${what}: scrolls sideways by ${found.scroll}`);
  assert.deepEqual(found.wide, [], `${what}: these reach past the right edge`);
  assert.deepEqual(found.small, [], `${what}: controls under 40 pixels high`);
  assert.equal(found.stacked, true, `${what}: the clips are one above the other`);
}

test('a refused side leaves out both showings of its trials and is in the file; on a phone nothing scrolls sideways', async () => {
  const wrong = JSON.parse(shortBytes.toString('utf8'));
  wrong.python.rise.s2.output += 1; // written wrongly: the page's count disagrees
  const setBytes = Buffer.from(JSON.stringify(wrong, null, 2) + '\n');
  const { context, page, seen, look } = await openRating({ width: 390, height: 844, setBytes });
  try {
    await look();
    for (const [width, height] of [[390, 844], [320, 568]]) {
      await page.setViewportSize({ width, height });
      await checkPhone(page, `before the sitting at ${width} by ${height}`);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await beginSitting(page, look);
    for (const [width, height] of [[390, 844], [320, 568]]) {
      await page.setViewportSize({ width, height });
      await checkPhone(page, `a trial at ${width} by ${height}`);
    }
    await waitForAnswers(page);
    await page.locator('#answer-left').click();
    await checkPhone(page, 'a trial with its closeness row at 320 by 568');
    await page.setViewportSize({ width: 390, height: 844 });
    const answers = await answerAll(page, look);
    assert.equal(answers.length, 14);
    await checkPhone(page, 'the comment screen at 390 by 844');
    await page.setViewportSize({ width: 320, height: 568 });
    await checkPhone(page, 'the comment screen at 320 by 568');
    await page.setViewportSize({ width: 390, height: 844 });
    await comment(page);
    assert.equal(await page.locator('#left-out').isVisible(), true, 'the page says clips were left out, and not which');
    const { name, data } = await saveFile(page);
    checkFile(name, data, setBytes, { trials: 14, refused: [{ scene: 'rise', side: 's2', why: 'disagrees' }], basis: 'rather-not-say', label: null });
    assert.equal(data.sets[0].trials.some((t) => t.scene === 'rise' && (t.left === 's2' || t.right === 's2')), false);
    for (const [width, height] of [[390, 844], [320, 568]]) {
      await page.setViewportSize({ width, height });
      await checkPhone(page, `the save at ${width} by ${height}`);
    }
    checkSeen(seen, name);
    assert.deepEqual(await storage(page), { local: 0, session: 0, databases: 0 });
  } finally {
    await context.close();
  }
});
