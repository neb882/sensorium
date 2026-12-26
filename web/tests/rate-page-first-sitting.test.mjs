// The rating page (WB-17, WB-41): the page's own words and policy, one whole sitting on the short test set (web/tests/rate-set-24.json) with the hold button by mouse, touch and keyboard and the saved file, and the list on record. The clips are drawn after they were counted, on canvases nobody watches. The helpers are in ratepagetools.mjs.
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
    assert.match(intro, /Which is closest\?/);
    assert.match(intro, /the substance asked about/);
    assert.match(await page.locator('#substances').innerText(), /ketamine[\s\S]*16 pairs, about 1 minute/);
    assert.equal(await page.title(), 'sensorium: which is closest?');
    assert.match(intro, /Every clip is only an approximation\. Choose the nearest, even if it is not very near\./);
    assert.match(intro, /photosensitive epilepsy/);
    assert.match(intro, /not been checked against an established flash tester/);
    assert.match(intro, /saturated red/);
    assert.match(intro, /Nothing you choose leaves this device/);
    assert.match(intro, /says something about you/);
    assert.match(intro, /Path through moss into Gullmarsskogen ravine" by W\.carter, CC0 1\.0, commons\.wikimedia\.org/);
    assert.equal(await page.locator('#basis-0-rather-not-say').isChecked(), true);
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

/** Every line of the address's text, from the page: the last character of each line, and whether that line is the address's last. */
const lineEnds = (page, selector) => page.evaluate((sel) => {
  const span = document.querySelector(sel);
  const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
  const lines = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (let i = 0; i < node.length; i++) {
      const range = document.createRange();
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getClientRects()[0];
      if (!rect) continue;
      const top = Math.round(rect.top);
      if (!lines.length || lines[lines.length - 1].top !== top) lines.push({ top, last: '' });
      lines[lines.length - 1].last = node.data[i];
    }
  }
  return { ends: lines.map((line) => line.last), count: lines.length, right: span.getBoundingClientRect().right, width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth };
}, selector);

const ADDRESS = 'commons.wikimedia.org/wiki/File:Path_through_moss_into_Gullmarsskogen_ravine.jpg';

// WB-49: the credit's address breaks only after a slash, a colon or an underscore.
for (const width of [430, 320]) {
  test(`WB-49: at ${width} wide every line of the credit's address ends after a slash, a colon or an underscore, or is the address's last, and the credit fits the page`, async () => {
    const { context, page } = await openRating({ width, height: 800 });
    try {
      assert.ok((await page.locator('.credit').textContent()).includes(`CC0 1.0, ${ADDRESS}`), 'the credit holds the address as it was');
      const got = await lineEnds(page, '.credit .address');
      assert.ok(got.count >= 2, `the address takes ${got.count} lines at this width`);
      got.ends.slice(0, -1).forEach((end, n) => assert.match(end, /[\/:_]/, `line ${n + 1} ends with "${end}": ${JSON.stringify(got.ends)}`));
      assert.ok(got.right <= got.width + 0.5, `the address reaches ${got.right} in a page ${got.width} wide`);
      assert.ok(got.scroll <= got.width, 'the page does not scroll sideways');
    } finally {
      await context.close();
    }
  });
}

test('WB-49: the link back to the page, "sensorium" to "./", is shown before a sitting, at least 40 pixels tall, hidden while a sitting is under way and shown again on the last screen once Save was pressed', async () => {
  const { context, page, look } = await openRating();
  try {
    const home = page.locator('a#home');
    assert.equal(await home.textContent(), 'sensorium');
    assert.equal(await home.getAttribute('href'), './');
    assert.equal(await home.isVisible(), true, 'shown before a sitting');
    assert.ok((await home.boundingBox()).height >= 40, 'at least 40 pixels tall');
    await beginSitting(page, look);
    assert.equal(await home.isVisible(), false, 'hidden once the sitting starts');
    await answerAll(page, look);
    assert.equal(await home.isVisible(), false, 'hidden through the comment screen');
    await comment(page);
    await page.locator('#done').waitFor({ state: 'visible' });
    assert.equal(await home.isVisible(), false, 'no way out before Save: nothing is stored (WB-74)');
    await saveFile(page);
    assert.equal(await home.isVisible(), true, 'shown again on the last screen once Save was pressed');
    assert.ok((await home.boundingBox()).height >= 40);
  } finally {
    await context.close();
  }
});
