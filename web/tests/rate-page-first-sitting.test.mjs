// The rating page (WB-17, WB-41): the page's own words and policy, one whole sitting on the short test set (web/tests/rate-set-24.json) with the hold button by mouse, touch and keyboard and the saved file, the list on record, and a refused side with the layout on a phone. The clips are drawn after they were counted, on canvases nobody watches. The helpers are in ratepagetools.mjs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { WEB } from './support.mjs';
import { start, stop, shortBytes, shortSet, asked, openRating, beginSitting, choose, waitForAnswers, answerAll, comment, saveFile, checkFile, checkSeen, storage, originalIsFrame, originalShown } from './ratepagetools.mjs';

const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self'";

before(start);
after(stop);

test('the page stands alone: its own script and style, the main page\'s policy word for word, no style attribute, relative addresses', () => {
  const html = fs.readFileSync(path.join(WEB, 'rate.html'), 'utf8');
  assert.ok(html.includes(`<meta http-equiv="Content-Security-Policy" content="${CSP}">`));
  assert.ok(fs.readFileSync(path.join(WEB, 'index.html'), 'utf8').includes(`<meta http-equiv="Content-Security-Policy" content="${CSP}">`), 'the same line as index.html');
  assert.equal(/\sstyle\s*=/.test(html), false);
  assert.deepEqual([...html.matchAll(/<script[^>]*>/g)].map((m) => m[0]), ['<script type="module" src="rate.js">']);
  assert.deepEqual([...html.matchAll(/<link[^>]*>/g)].map((m) => m[0]), [
    '<link rel="icon" href="icon-32.png" sizes="32x32" type="image/png">',
    '<link rel="icon" href="icon.svg" type="image/svg+xml">',
    '<link rel="apple-touch-icon" href="apple-touch-icon.png">',
    '<link rel="stylesheet" href="rate.css">',
  ]);
  assert.equal(/(?:src|href)="(?:https?:)?\//.test(html), false);
});

test('a whole sitting: the words before it, the hold button by mouse, touch and keyboard, 16 trials, and the saved file', async () => {
  const { context, page, seen, look } = await openRating({ touch: true });
  try {
    await look();
    const intro = await page.locator('#intro').innerText();
    assert.match(intro, /Which is closer\?/);
    assert.match(intro, /the substance asked about/);
    assert.match(await page.locator('#substances').innerText(), /ketamine[\s\S]*16 pairs, about 1 minute/);
    assert.equal(await page.title(), 'sensorium: which is closer?');
    assert.match(intro, /approximations, and neither is right/);
    assert.match(intro, /photosensitive epilepsy/);
    assert.match(intro, /not been checked against an established flash tester/);
    assert.match(intro, /saturated red/);
    assert.match(intro, /Nothing you choose leaves this device/);
    assert.match(intro, /says something about you/);
    assert.match(intro, /Path through moss into Gullmarsskogen ravine" by W\.carter, CC0 1\.0, commons\.wikimedia\.org/);
    assert.equal(await page.locator('#basis-0-rather-not-say').isChecked(), true, '"rather not say" is chosen until changed');
    await choose(page, 0, 'read-or-watched');
    await page.locator('#label').fill('first try');
    await beginSitting(page, look);

    // Hold to see the original, during the first play and after it.
    const hold = page.locator('#hold');
    assert.equal(await originalShown(page), false);
    await hold.hover();
    await page.mouse.down();
    await page.locator('#left-original').waitFor({ state: 'visible' });
    assert.equal(await originalIsFrame(page), true, 'by mouse: both places show the unaltered frame of the scene');
    await page.mouse.up();
    await page.locator('#left-original').waitFor({ state: 'hidden' });
    await waitForAnswers(page);
    const cdp = await context.newCDPSession(page);
    const box = await hold.boundingBox();
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
    await page.locator('#left-original').waitFor({ state: 'visible' });
    assert.equal(await originalIsFrame(page), true, 'by touch');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.locator('#left-original').waitFor({ state: 'hidden' });
    await hold.focus();
    await page.keyboard.down('Space');
    await page.locator('#left-original').waitFor({ state: 'visible' });
    assert.equal(await originalIsFrame(page), true, 'by keyboard');
    await page.keyboard.up('Space');
    await page.locator('#left-original').waitFor({ state: 'hidden' });
    await page.keyboard.down('Enter');
    await page.locator('#left-original').waitFor({ state: 'visible' });
    await page.locator('#play-again').focus(); // a blur ends it
    await page.locator('#left-original').waitFor({ state: 'hidden' });
    await page.keyboard.up('Enter');

    // "Play again" plays both from the start once more.
    await page.locator('#play-again').click();
    await waitForAnswers(page);
    await page.waitForFunction(() => !document.getElementById('play-again').disabled);

    const answers = await answerAll(page, look);
    assert.equal(answers.length, 16);
    await comment(page, '   the edges looked too sharp   ');
    await page.locator('#done').waitFor({ state: 'visible' });
    const { name, data } = await saveFile(page);
    await look();
    checkFile(name, data, shortBytes, { trials: 16, refused: [], basis: 'read-or-watched', label: 'first try', comment: 'the edges looked too sharp' });
    assert.deepEqual(seen.requests.filter((url) => url.includes('sharp')).concat(seen.bodies.filter((line) => line.includes('sharp'))), [], 'a comment is in no request');
    const rated = data.sets[0];
    assert.equal(rated.trials[0].plays, 2, 'the first trial was played twice');
    rated.trials.forEach((trial, n) => {
      assert.equal(trial.answer, answers[n].word);
      assert.equal(trial.close, answers[n].close);
    });

    // The order and the sides: the order seed gives them, each comparison and scene shown twice with the sides swapped.
    const expected = await page.evaluate(({ seed, set }) => [window.rating.trialsFor(seed, set.comparisons, set.scenes), window.rating.trialsFor(seed, set.comparisons, set.scenes), window.rating.trialsFor(seed + 1, set.comparisons, set.scenes)], { seed: rated.order_seed, set: shortSet });
    assert.deepEqual(expected[0], expected[1], 'the same seed gives the same order');
    assert.notDeepEqual(expected[0], expected[2], 'another seed gives another');
    assert.deepEqual(rated.trials.map(({ comparison, scene, left, right }) => ({ comparison, scene, left, right })), expected[0]);
    for (const comparison of shortSet.comparisons) {
      for (const scene of shortSet.scenes) {
        const shown = rated.trials.filter((t) => t.comparison === comparison.id && t.scene === scene);
        assert.equal(shown.length, 2);
        assert.deepEqual([shown[0].left, shown[0].right], [shown[1].right, shown[1].left], 'the second showing swaps the sides');
        assert.deepEqual([shown[0].left, shown[0].right].sort(), [comparison.a, comparison.b].sort());
      }
    }
    // The figures in the file are the page's own count of each clip, made again here on the same api.
    const recount = await page.evaluate(async () => {
      const sitting = await import('./lib/sitting.js');
      const loaded = await sitting.loadSet('rate/sets/ketamine-1.json');
      const out = {};
      for (const scene of loaded.set.scenes) {
        for (const side of Object.keys(loaded.set.sides)) {
          out[`${scene} ${side}`] = (await sitting.countClip(window.rating.api, loaded.photo, loaded.set, scene, side, { profiles: loaded.profiles })).output;
        }
      }
      return out;
    });
    for (const trial of rated.trials) assert.deepEqual(trial.counted, [recount[`${trial.scene} ${trial.left}`], recount[`${trial.scene} ${trial.right}`]]);
    console.log(`# a saved file, made by this test:\n${JSON.stringify(data)}`);

    checkSeen(seen, name);
    assert.deepEqual(await storage(page), { local: 0, session: 0, databases: 0 }, 'nothing is stored');
  } finally {
    await context.close();
  }
});

test('the list on record names the sets the page offers, each a file of web/rate/sets, and rate.js names no set', () => {
  const list = JSON.parse(fs.readFileSync(path.join(WEB, 'rate/sets/index.json'), 'utf8'));
  assert.ok(Array.isArray(list) && list.length >= 1);
  for (const name of list) assert.ok(fs.existsSync(path.join(WEB, 'rate/sets', `${name}.json`)), name);
  assert.equal(/ketamine-1/.test(fs.readFileSync(path.join(WEB, 'rate.js'), 'utf8')), false);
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
