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
import { SHORT_SET_FILE, SHORT_PARITY_FILE, SET_NAMES, readSet } from './ratetools.mjs';
import { registerSquare, squareProfile } from './guardtools.mjs';

const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self'";
const TRIAL_FIELDS = ['comparison', 'scene', 'left', 'right', 'answer', 'chosen', 'close', 'ms', 'plays', 'rate', 'damped', 'counted'];
const FILE_FIELDS = ['kind', 'format', 'sitting', 'label', 'flashing', 'shown_size', 'sets'];
const RATED_FIELDS = ['set', 'set_sha256', 'basis', 'order_seed', 'parity', 'refused', 'differs', 'trials', 'comment'];
const LONG = 120000; // a sitting's count and plays in software

const shortBytes = fs.readFileSync(SHORT_SET_FILE);
const shortSet = readSet(SHORT_SET_FILE);
const SECOND_FILE = path.join(WEB, 'tests/rate-set-24b.json');
const secondBytes = fs.readFileSync(SECOND_FILE);
const secondSet = readSet(SECOND_FILE);
/** The sets a page is given: each by the name the list holds, its bytes and the folder of its own profile copies. */
const KETAMINE = { name: 'ketamine-1', bytes: shortBytes, folder: 'rate-set-24' };
const SECOND = { name: 'second-1', bytes: secondBytes, folder: 'rate-set-24b' };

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

/**
 * A page of its own context with the sets given by routes: the list names them in order (`index` gives a list of its own),
 * each set's bytes are served as given and the folder of its profile copies from web/tests. Collects the console, errors and
 * every request, with the body of each.
 */
async function openRating({ width = 1280, height = 800, setBytes = shortBytes, touch = false, sets = null, index = null, indexStatus = 200, expectReady = true, reducedMotion = 'no-preference' } = {}) {
  sets ??= [{ ...KETAMINE, bytes: setBytes }];
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, acceptDownloads: true, reducedMotion });
  const page = await context.newPage();
  page.setDefaultTimeout(LONG);
  const seen = { console: [], errors: [], requests: [], bodies: [], texts: [] };
  page.on('console', (m) => seen.console.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => seen.errors.push(e.message));
  page.on('requestfailed', (r) => seen.errors.push(`request failed: ${r.url()}`));
  page.on('request', (r) => { seen.requests.push(r.url()); seen.bodies.push(`${r.method()} ${r.postData() ?? ''}`); });
  await page.route('**/rate/sets/index.json', (route) => route.fulfill({ status: indexStatus, body: JSON.stringify(index ?? sets.map((s) => s.name)), contentType: 'application/json' }));
  // The short sets name `parity.png`: since WB-42 the site has none of its own, so the tests serve theirs.
  await page.route('**/rate/parity.png', (route) => route.fulfill({ body: fs.readFileSync(SHORT_PARITY_FILE), contentType: 'image/png' }));
  for (const set of sets) {
    await page.route(`**/rate/sets/${set.name}.json`, (route) => route.fulfill({ body: set.bytes, contentType: 'application/json' }));
    // The set's own copies of the profiles are read from the folder beside it (WB-35), so the short sets' are given too.
    if (set.folder || set.files) {
      await page.route(`**/rate/sets/${set.name}/*.json`, (route) => {
        const name = new URL(route.request().url()).pathname.split('/').pop();
        if (set.files?.[name]) return route.fulfill({ body: set.files[name], contentType: 'application/json' });
        return route.fulfill({ body: fs.readFileSync(path.join(WEB, 'tests', set.folder, name)), contentType: 'application/json' });
      });
    }
  }
  await page.goto(`${site.url}rate.html`);
  await page.waitForSelector('#status[data-state]', { state: 'attached' });
  if (expectReady) assert.equal(await page.locator('#status').getAttribute('data-state'), 'ready', await page.locator('#status').innerText());
  const look = async () => seen.texts.push(await pageText(page));
  return { context, page, seen, look };
}

/** Chooses how the clips are shown (as made, or reduced), begins, and waits for the first trial's first play to end. */
async function beginSitting(page, look, how = 'as-made', total = undefined) {
  assert.equal(await page.locator('#begin').isDisabled(), true, 'the sitting cannot begin before a flashing choice is made');
  await page.locator(how === 'reduced' ? '#flash-reduced' : '#flash-as-made').check();
  await page.locator('#begin').click();
  await look();
  await trialShown(page, total);
}

/** Waits for a substance's first trial, and holds that every frame of every clip of it was counted first. */
async function trialShown(page, total = 2 * 5 * 24) {
  try {
    await page.locator('#trial').waitFor({ state: 'visible' });
  } catch (error) {
    throw new Error(`no trial was shown; status: ${await page.locator('#status').innerText()}; ${await page.locator('#count-status').innerText()}; ${error.message}`);
  }
  const bar = await page.evaluate(() => { const b = document.getElementById('count-progress'); return { value: b.value, max: b.max }; });
  assert.deepEqual(bar, { value: total, max: total }, 'every frame of every clip was counted before the first trial');
}

/** Chooses the answer of a substance's row on the first screen (`memory`, `read-or-watched`, `rather-not-say`, `skipped`). */
const choose = (page, n, value) => page.locator(`label[for="basis-${n}-${value}"]`).click();

async function waitForAnswers(page) {
  await page.waitForFunction(() => !document.getElementById('answer-left').disabled);
}

/** Answers every trial: left, right and no difference in turn, with a closeness for some. */
async function answerAll(page, look) {
  const answers = [];
  for (let n = 0; ; n++) {
    if (await page.locator('#comment').isVisible() || await page.locator('#done').isVisible()) break;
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

/** After a substance's last trial: the comment screen, a comment written into it (or none), and "Go on". */
async function comment(page, text = null) {
  await page.locator('#comment').waitFor({ state: 'visible' });
  if (text !== null) await page.locator('#comment-text').fill(text);
  await page.locator('#comment-go').click();
}

async function saveFile(page) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#save').click()]);
  const name = download.suggestedFilename();
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  return { name, data };
}

/** The saved file of a sitting: its top, and the entries of `sets` (each as `rated`, or `skipped`, or `not-reached`) in order. */
function checkTop(name, data, { label, entries, flashing = 'as-made' }) {
  assert.match(name, /^rating-[0-9a-f]{16}\.json$/);
  assert.deepEqual(Object.keys(data), FILE_FIELDS, 'the top of the file is exactly the table\'s');
  assert.equal(data.kind, 'sensorium-rating');
  assert.equal(data.format, 2);
  assert.equal(name, `rating-${data.sitting}.json`);
  assert.match(data.sitting, /^[0-9a-f]{16}$/);
  assert.equal(data.label, label);
  assert.equal(data.flashing, flashing, 'the file says how the clips were shown');
  assert.equal(data.shown_size.length, 2);
  assert.ok(data.shown_size[0] > 0 && data.shown_size[0] <= 480 && data.shown_size[1] > 0 && data.shown_size[1] <= 270, `shown at ${data.shown_size}`);
  assert.equal(data.sets.length, entries.length);
  entries.forEach((entry, n) => {
    const got = data.sets[n];
    assert.equal(got.set, entry.set.name);
    assert.equal(got.set_sha256, crypto.createHash('sha256').update(entry.bytes).digest('hex'));
    if (entry.status === 'rated') {
      checkRated(got, entry);
    } else {
      assert.deepEqual(Object.keys(got), ['set', 'set_sha256', 'basis'], `a ${entry.status} set holds nothing but its name, its hash and its basis`);
      assert.equal(got.basis, entry.status);
    }
  });
}

function checkRated(got, { set, trials, refused, basis, comment: said }) {
  assert.deepEqual(Object.keys(got), RATED_FIELDS);
  assert.ok(Number.isInteger(got.order_seed) && got.order_seed >= 0 && got.order_seed < 2 ** 32);
  assert.equal(got.basis, basis);
  assert.equal(got.comment, said);
  assert.deepEqual(Object.keys(got.parity), ['max', 'mean']);
  assert.ok(got.parity.max <= 2 && got.parity.mean <= 0.5, `parity ${JSON.stringify(got.parity)}`);
  assert.deepEqual(got.refused, refused);
  assert.deepEqual(got.differs, [], 'no clip of the short sets differs from its record');
  assert.equal(got.trials.length, trials);
  for (const trial of got.trials) {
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
    trial.counted.forEach((figure, k) => assert.ok(Math.abs(figure - set.python[trial.scene][[trial.left, trial.right][k]].output) <= 0.5, `counted ${trial.counted}`));
  }
}

/** The file of a sitting of the one short set, as before WB-41 but for its new shape. */
function checkFile(name, data, setBytes, { trials, refused, basis, label, comment: said = null, flashing = 'as-made' }) {
  checkTop(name, data, { label, flashing, entries: [{ set: shortSet, bytes: setBytes, status: 'rated', trials, refused, basis, comment: said }] });
}

function checkSeen(seen, name) {
  assert.deepEqual(seen.errors, []);
  assert.deepEqual(seen.console.filter((line) => line.startsWith('error')), [], 'no console errors');
  assert.deepEqual(namesIn(seen.console.join('\n')), [], 'the console names nothing');
  assert.deepEqual(namesIn(name), [], 'the download\'s name names nothing');
  for (const text of seen.texts) assert.deepEqual(namesIn(text), [], 'the page names nothing');
  const away = seen.requests.filter((url) => !url.startsWith(site.url) && !url.startsWith('blob:') && !url.startsWith('data:'));
  assert.deepEqual(away, [], 'no request leaves the page\'s own site');
  assert.deepEqual(seen.bodies.filter((line) => line !== 'GET '), [], 'every request is a plain read with no body');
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

const TWO = [KETAMINE, SECOND];

/** The substance the trial on show asks about, and the substances of every trial of a sitting that were shown. */
const asked = (page) => page.locator('#question .substance').innerText();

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

test('the list on record names the sets the page offers, each a file of web/rate/sets, and rate.js names no set', () => {
  const list = JSON.parse(fs.readFileSync(path.join(WEB, 'rate/sets/index.json'), 'utf8'));
  assert.ok(Array.isArray(list) && list.length >= 1);
  for (const name of list) assert.ok(fs.existsSync(path.join(WEB, 'rate/sets', `${name}.json`)), name);
  assert.equal(/ketamine-1/.test(fs.readFileSync(path.join(WEB, 'rate.js'), 'utf8')), false);
});

// ---- WB-42: flashing is warned of and not capped, and the rater chooses how the clips are shown ----

const FLASH_TOTAL = 2 * 2 * 48; // 2 scenes, 2 sides, 48 frames

/** A short set whose first side flashes 4 times a second (a made-up effect, registered in the page), beside the unaltered clip. */
async function flashingSet() {
  const profile = squareProfile('squarewave', { hz: 4 });
  const profileBytes = Buffer.from(JSON.stringify(profile));
  const made = JSON.parse(shortBytes.toString('utf8'));
  made.name = 'flashing-1';
  made.substance = 'the flashing test substance';
  made.frames = 48;
  made.profiles = { squarewave: crypto.createHash('sha256').update(profileBytes).digest('hex') };
  made.sides = { s1: { profile: 'squarewave', without: [] }, s3: { profile: null, without: [] } };
  made.seeds = { s1: [null], s3: [] };
  made.comparisons = [{ id: 'c1', a: 's1', b: 's3' }];
  made.python = { rise: { s1: { output: 0, input: 0 }, s3: { output: 0, input: 0 } }, across: { s1: { output: 0, input: 0 }, s3: { output: 0, input: 0 } } };
  return { made, profileBytes };
}

/** The page's own count of the flashing side, written into the set as its Python figure so that the page and the set agree. */
async function agreeing() {
  const { made, profileBytes } = await flashingSet();
  const { context, page } = await openRating({ setBytes: Buffer.from(JSON.stringify(made)), sets: [{ name: 'flashing-1', bytes: Buffer.from(JSON.stringify(made)), files: { 'squarewave.json': profileBytes } }] });
  try {
    await page.evaluate(() => { window.sensorium = { register: window.rating.register }; });
    await registerSquare(page);
    const figures = await page.evaluate(async () => {
      const sitting = await import('./lib/sitting.js');
      const loaded = await sitting.loadSet('rate/sets/flashing-1.json');
      const out = {};
      for (const scene of loaded.set.scenes) for (const side of Object.keys(loaded.set.sides)) {
        const done = await sitting.countClip(window.rating.api, loaded.photo, loaded.set, scene, side, { profiles: loaded.profiles, allowFlicker: true });
        (out[scene] ??= {})[side] = { output: done.output, input: done.input };
      }
      return out;
    });
    made.python = figures;
    return { made, bytes: Buffer.from(JSON.stringify(made)), profileBytes };
  } finally {
    await context.close();
  }
}

async function openFlashing(extra = {}) {
  const set = await agreeing();
  const opened = await openRating({ sets: [{ name: 'flashing-1', bytes: set.bytes, files: { 'squarewave.json': set.profileBytes } }], ...extra });
  await opened.page.evaluate(() => { window.sensorium = { register: window.rating.register }; });
  await registerSquare(opened.page);
  return { ...opened, set };
}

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
      for (const profile of Object.keys(set.profiles)) for (const use of JSON.parse(fs.readFileSync(path.join(WEB, 'rate/sets', name, `${profile}.json`), 'utf8')).effects) used.add(use.effect);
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
