// The rating page (WB-17): whole sittings driven by a test on the short test set (web/tests/rate-set-24.json, 24 frames a
// clip, given to the page in place of the set on record through page.route). It holds the saved file's fields, the order
// and the swapped sides, a refused side leaving out both showings of its trials, the blinding (no name in the page's text,
// attributes, title, console or the download's name), that nothing is sent or stored, the hold button by mouse, touch and
// keyboard, and the layout on a phone. The clips are drawn after they were counted, on canvases nobody watches.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, WEB } from './support.mjs';
import { SHORT_SET_FILE, readSet } from './ratetools.mjs';

const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self'";
const TRIAL_FIELDS = ['comparison', 'scene', 'left', 'right', 'answer', 'chosen', 'close', 'ms', 'plays', 'rate', 'damped', 'counted'];
const FILE_FIELDS = ['kind', 'format', 'set', 'set_sha256', 'sitting', 'order_seed', 'basis', 'label', 'parity', 'shown_size', 'refused', 'trials'];
const LONG = 120000; // a sitting's count and plays in software

const shortBytes = fs.readFileSync(SHORT_SET_FILE);
const shortSet = readSet(SHORT_SET_FILE);

/** The whole names the page must never say: the profiles, `draft`, each effect's name and title, each file, each side, 0.5. */
function forbidden() {
  const effects = JSON.parse(fs.readFileSync(path.join(WEB, 'effects.json'), 'utf8'));
  const used = new Set();
  for (const name of Object.keys(shortSet.profiles)) {
    for (const use of JSON.parse(fs.readFileSync(path.join(WEB, 'tests', 'rate-set-24', `${name}.json`), 'utf8')).effects) used.add(use.effect);
  }
  const words = ['ketamine-draft', 'psilocybin-draft', 'psilocybin', 'draft', '0.5', 'ketamine-1', 'rate-set-24', 'parity.png', 'sets/'];
  for (const effect of effects.filter((e) => used.has(e.name))) words.push(effect.name, effect.title);
  for (const name of Object.keys(shortSet.profiles)) words.push(`${name}.json`);
  for (const side of Object.keys(shortSet.sides)) words.push(side);
  return words.filter(Boolean).map((word) => ({ word, pattern: new RegExp(`(?<![\\w-])${word.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}(?![\\w-])`, 'i') }));
}
const FORBIDDEN = forbidden();

function namesIn(text) {
  return FORBIDDEN.filter(({ pattern }) => pattern.test(text)).map(({ word }) => word);
}

/** Everything a rater could read of the page now: the whole document as HTML (text and every attribute) and its title. */
const pageText = (page) => page.evaluate(() => `${document.title}\n${document.documentElement.outerHTML}`);

let site, browser;
before(async () => {
  site = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** A page of its own context with the set given by a route. Collects the console, errors and every request. */
async function openRating({ width = 1280, height = 800, setBytes = shortBytes, touch = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(LONG);
  const seen = { console: [], errors: [], requests: [], texts: [] };
  page.on('console', (m) => seen.console.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => seen.errors.push(e.message));
  page.on('requestfailed', (r) => seen.errors.push(`request failed: ${r.url()}`));
  page.on('request', (r) => seen.requests.push(r.url()));
  await page.route('**/rate/sets/ketamine-1.json', (route) => route.fulfill({ body: setBytes, contentType: 'application/json' }));
  // The set's own copies of the profiles are read from the folder beside it (WB-35), so the short set's are given too.
  await page.route('**/rate/sets/ketamine-1/*.json', (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop();
    return route.fulfill({ body: fs.readFileSync(path.join(WEB, 'tests/rate-set-24', name)), contentType: 'application/json' });
  });
  await page.goto(`${site.url}rate.html`);
  await page.waitForSelector('#status[data-state]', { state: 'attached' });
  assert.equal(await page.locator('#status').getAttribute('data-state'), 'ready', await page.locator('#status').innerText());
  const look = async () => seen.texts.push(await pageText(page));
  return { context, page, seen, look };
}

/** Ticks the flash box, begins, and waits for the first trial's first play to end. */
async function beginSitting(page, look) {
  assert.equal(await page.locator('#begin').isDisabled(), true, 'the sitting cannot begin before the box is ticked');
  await page.locator('#flash-ok').check();
  await page.locator('#begin').click();
  await look();
  await page.locator('#trial').waitFor({ state: 'visible' });
  const bar = await page.evaluate(() => { const b = document.getElementById('count-progress'); return { value: b.value, max: b.max }; });
  assert.deepEqual(bar, { value: 2 * 5 * 24, max: 2 * 5 * 24 }, 'every frame of every clip was counted before the first trial');
  await look();
}

async function waitForAnswers(page) {
  await page.waitForFunction(() => !document.getElementById('answer-left').disabled);
}

/** Answers every trial: left, right and no difference in turn, with a closeness for some. */
async function answerAll(page, look) {
  const answers = [];
  for (let n = 0; ; n++) {
    if (await page.locator('#done').isVisible()) break;
    await waitForAnswers(page);
    const word = ['left', 'right', 'none'][n % 3];
    await page.locator(`#answer-${word}`).click();
    let close = null;
    if (word !== 'none') {
      assert.equal(await page.locator('#closeness').isVisible(), true, 'the closeness row shows after a choice');
      if (n % 2 === 0) {
        close = 1 + (n % 4);
        await page.locator(`label[for="close-${close}"]`).click();
      }
    } else {
      assert.equal(await page.locator('#closeness').isVisible(), false, 'the closeness row is hidden for no difference');
    }
    answers.push({ word, close });
    if (n === 1) await look();
    await page.locator('#next').click();
  }
  await look();
  return answers;
}

async function saveFile(page) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#save').click()]);
  const name = download.suggestedFilename();
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  return { name, data };
}

function checkFile(name, data, setBytes, { trials, refused, basis, label }) {
  assert.match(name, /^rating-[0-9a-f]{16}\.json$/);
  assert.deepEqual(Object.keys(data), FILE_FIELDS, 'the fields are exactly the table\'s, and the rater\'s label');
  assert.equal(data.kind, 'sensorium-rating');
  assert.equal(data.format, 1);
  assert.equal(data.set, shortSet.name);
  assert.equal(data.set_sha256, crypto.createHash('sha256').update(setBytes).digest('hex'));
  assert.equal(name, `rating-${data.sitting}.json`);
  assert.match(data.sitting, /^[0-9a-f]{16}$/);
  assert.ok(Number.isInteger(data.order_seed) && data.order_seed >= 0 && data.order_seed < 2 ** 32);
  assert.equal(data.basis, basis);
  assert.equal(data.label, label);
  assert.deepEqual(Object.keys(data.parity), ['max', 'mean']);
  assert.ok(data.parity.max <= 2 && data.parity.mean <= 0.5, `parity ${JSON.stringify(data.parity)}`);
  assert.equal(data.shown_size.length, 2);
  assert.ok(data.shown_size[0] > 0 && data.shown_size[0] <= 480 && data.shown_size[1] > 0 && data.shown_size[1] <= 270, `shown at ${data.shown_size}`);
  assert.deepEqual(data.refused, refused);
  assert.equal(data.trials.length, trials);
  for (const trial of data.trials) {
    assert.deepEqual(Object.keys(trial), TRIAL_FIELDS);
    assert.ok(['left', 'right', 'none'].includes(trial.answer));
    assert.equal(trial.chosen, trial.answer === 'none' ? null : trial[trial.answer]);
    if (trial.answer === 'none') assert.equal(trial.close, null);
    assert.ok(trial.close === null || [1, 2, 3, 4].includes(trial.close));
    assert.ok(Number.isInteger(trial.ms) && trial.ms >= 0);
    assert.ok(Number.isInteger(trial.plays) && trial.plays >= 1);
    assert.ok(trial.rate > 0 && trial.rate <= 1.2, `rate ${trial.rate}`);
    assert.equal(typeof trial.damped, 'boolean');
    assert.equal(trial.counted.length, 2);
    trial.counted.forEach((figure, k) => assert.ok(Math.abs(figure - shortSet.python[trial.scene][[trial.left, trial.right][k]].output) <= 0.5, `counted ${trial.counted}`));
  }
}

function checkSeen(seen, name) {
  assert.deepEqual(seen.errors, []);
  assert.deepEqual(seen.console.filter((line) => line.startsWith('error')), [], 'no console errors');
  assert.deepEqual(namesIn(seen.console.join('\n')), [], 'the console names nothing');
  assert.deepEqual(namesIn(name), [], 'the download\'s name names nothing');
  for (const text of seen.texts) assert.deepEqual(namesIn(text), [], 'the page names nothing');
  const away = seen.requests.filter((url) => !url.startsWith(site.url) && !url.startsWith('blob:') && !url.startsWith('data:'));
  assert.deepEqual(away, [], 'no request leaves the page\'s own site');
}

async function storage(page) {
  return page.evaluate(async () => ({ local: localStorage.length, session: sessionStorage.length, databases: (await indexedDB.databases()).length }));
}

/** The pixels of the original's canvas on the left and the right, and whether they are a scene's frame `i`. */
async function originalIsFrame(page) {
  return page.evaluate(async () => {
    const sitting = await import('./lib/sitting.js');
    const { readPhoto } = await import('./lib/test-clip.js');
    const photo = await readPhoto();
    const set = { size: [480, 270], fps: 24 };
    const read = (id) => document.getElementById(id).getContext('2d').getImageData(0, 0, 480, 270).data;
    const left = read('left-original');
    const right = read('right-original');
    const same = (a, b) => a.length === b.length && a.every((v, k) => v === b[k]);
    for (const scene of ['rise', 'across']) {
      for (let i = 0; i < 24; i++) {
        const frame = sitting.sceneFrame(photo, set, scene, i).data;
        if (same(frame, left)) return same(left, right);
      }
    }
    return false;
  });
}

const originalShown = (page) => page.locator('#left-original').isVisible();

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
    assert.match(intro, /closer to ketamine/);
    assert.match(intro, /approximations, and neither is right/);
    assert.match(intro, /photosensitive epilepsy/);
    assert.match(intro, /not been checked against an established flash tester/);
    assert.match(intro, /saturated red/);
    assert.match(intro, /Nothing you choose leaves this device/);
    assert.match(intro, /says something about you/);
    assert.match(intro, /Path through moss into Gullmarsskogen ravine" by W\.carter, CC0 1\.0, commons\.wikimedia\.org/);
    assert.equal(await page.locator('#basis-none').isChecked(), true, '"rather not say" is chosen until changed');
    await page.locator('label[for="basis-read"]').click();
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
    const { name, data } = await saveFile(page);
    await look();
    checkFile(name, data, shortBytes, { trials: 16, refused: [], basis: 'read-or-watched', label: 'first try' });
    assert.equal(data.trials[0].plays, 2, 'the first trial was played twice');
    data.trials.forEach((trial, n) => {
      assert.equal(trial.answer, answers[n].word);
      assert.equal(trial.close, answers[n].close);
    });

    // The order and the sides: the order seed gives them, each comparison and scene shown twice with the sides swapped.
    const expected = await page.evaluate(({ seed, set }) => [window.rating.trialsFor(seed, set.comparisons, set.scenes), window.rating.trialsFor(seed, set.comparisons, set.scenes), window.rating.trialsFor(seed + 1, set.comparisons, set.scenes)], { seed: data.order_seed, set: shortSet });
    assert.deepEqual(expected[0], expected[1], 'the same seed gives the same order');
    assert.notDeepEqual(expected[0], expected[2], 'another seed gives another');
    assert.deepEqual(data.trials.map(({ comparison, scene, left, right }) => ({ comparison, scene, left, right })), expected[0]);
    for (const comparison of shortSet.comparisons) {
      for (const scene of shortSet.scenes) {
        const shown = data.trials.filter((t) => t.comparison === comparison.id && t.scene === scene);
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
    for (const trial of data.trials) assert.deepEqual(trial.counted, [recount[`${trial.scene} ${trial.left}`], recount[`${trial.scene} ${trial.right}`]]);
    console.log(`# a saved file, made by this test:\n${JSON.stringify(data)}`);

    checkSeen(seen, name);
    assert.deepEqual(await storage(page), { local: 0, session: 0, databases: 0 }, 'nothing is stored');
  } finally {
    await context.close();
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
    assert.equal(await page.locator('#left-out').isVisible(), true, 'the page says clips were left out, and not which');
    const { name, data } = await saveFile(page);
    checkFile(name, data, setBytes, { trials: 14, refused: [{ scene: 'rise', side: 's2', why: 'disagrees' }], basis: 'rather-not-say', label: null });
    assert.equal(data.trials.some((t) => t.scene === 'rise' && (t.left === 's2' || t.right === 's2')), false);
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
