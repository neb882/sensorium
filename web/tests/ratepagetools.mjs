// Helpers of the rating page's browser tests (HK-10): what `rate-page-*.test.mjs` share. It is not a test file. A file calls
// `start()` in its `before` and `stop()` in its `after`; `site` and `browser` are live exports that `start()` sets, so a
// helper here and a test there read the same values. Each test file is its own process and loads this module once.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, WEB, closedRead, failedWords } from './support.mjs';
import { SHORT_SET_FILE, SHORT_PARITY_FILE, SET_NAMES, readSet } from './ratetools.mjs';
import { registerSquare, squareProfile } from './guardtools.mjs';

export let site, browser;
/** Serves the site and launches the browser: call it in `before`. */
export async function start() {
  site = await serve();
  browser = await launch();
}
/** Closes them: call it in `after`. */
export async function stop() {
  await browser?.close();
  await site?.close();
}

export const TRIAL_FIELDS = ['comparison', 'scene', 'left', 'right', 'answer', 'chosen', 'close', 'ms', 'plays', 'rate', 'damped', 'counted'];
export const FILE_FIELDS = ['kind', 'format', 'sitting', 'label', 'flashing', 'seen_page', 'code', 'shown_size', 'sets'];
export const RATED_FIELDS = ['set', 'set_sha256', 'basis', 'order_seed', 'parity', 'refused', 'differs', 'trials', 'comment'];
export const LONG = 120000; // a sitting's count and plays in software

export const SHORT_PARITY = fs.readFileSync(SHORT_PARITY_FILE);
export const shortBytes = fs.readFileSync(SHORT_SET_FILE);
export const shortSet = readSet(SHORT_SET_FILE);
export const SECOND_FILE = path.join(WEB, 'tests/rate-set-24b.json');
export const secondBytes = fs.readFileSync(SECOND_FILE);
export const secondSet = readSet(SECOND_FILE);
/** The sets a page is given: each by the name the list holds, its bytes and the folder of its own profile copies. */
export const KETAMINE = { name: 'ketamine-1', bytes: shortBytes, folder: 'rate-set-24' };
export const SECOND = { name: 'second-1', bytes: secondBytes, folder: 'rate-set-24b' };

/** The whole names the page must never say: the profiles, `draft`, each effect's name and title, each file, each side, 0.5. */
export function forbidden() {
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
export const FORBIDDEN = forbidden();

export function namesIn(text) {
  return FORBIDDEN.filter(({ pattern }) => pattern.test(text)).map(({ word }) => word);
}

/** Everything a rater could read of the page now: the whole document as HTML (text and every attribute) and its title. */
export const pageText = (page) => page.evaluate(() => `${document.title}\n${document.documentElement.outerHTML}`);

export const TWO = [KETAMINE, SECOND];

/** The substance the trial on show asks about, and the substances of every trial of a sitting that were shown. */
export const asked = (page) => page.locator('#question .substance').innerText();

export const FLASH_TOTAL = 2 * 2 * 48; // 2 scenes, 2 sides, 48 frames

/** A short set whose first side flashes 4 times a second (a made-up effect, registered in the page), beside the unaltered clip. */
export async function flashingSet() {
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
export async function agreeing() {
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

export async function openFlashing(extra = {}) {
  const set = await agreeing();
  const opened = await openRating({ sets: [{ name: 'flashing-1', bytes: set.bytes, files: { 'squarewave.json': set.profileBytes } }], ...extra });
  await opened.page.evaluate(() => { window.sensorium = { register: window.rating.register }; });
  await registerSquare(opened.page);
  return { ...opened, set };
}

/**
 * A page of its own context with the sets given by routes: the list names them in order (`index` gives a list of its own),
 * each set's bytes are served as given and the folder of its profile copies from web/tests. Collects the console, errors and
 * every request, with the body of each. A set that shares a folder of copies names it in `copies` (WB-74).
 */
export async function openRating({ width = 1280, height = 800, setBytes = shortBytes, touch = false, sets = null, index = null, indexStatus = 200, expectReady = true, basis = 'rather-not-say', reducedMotion = 'no-preference', routes = null } = {}) {
  sets ??= [{ ...KETAMINE, bytes: setBytes }];
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, acceptDownloads: true, reducedMotion });
  const page = await context.newPage();
  page.setDefaultTimeout(LONG);
  const seen = { console: [], errors: [], requests: [], bodies: [], texts: [] };
  page.on('console', (m) => seen.console.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => seen.errors.push(e.message));
  page.on('requestfailed', (r) => { if (!closedRead(r)) seen.errors.push(failedWords(r)); });
  page.on('request', (r) => { seen.requests.push(r.url()); seen.bodies.push(`${r.method()} ${r.postData() ?? ''}`); });
  await page.route('**/rate/sets/index.json', (route) => route.fulfill({ status: indexStatus, body: JSON.stringify(index ?? sets.map((s) => s.name)), contentType: 'application/json' }));
  // The short sets name `parity.png`: since WB-42 the site has none of its own, so the tests serve theirs.
  await page.route('**/rate/parity.png', (route) => route.fulfill({ body: fs.readFileSync(SHORT_PARITY_FILE), contentType: 'image/png' }));
  for (const set of sets) {
    await page.route(`**/rate/sets/${set.name}.json`, (route) => route.fulfill({ body: set.bytes, contentType: 'application/json' }));
    // The set's own copies of the profiles are read from the folder beside it (WB-35), so the short sets' are given too.
    if (set.folder || set.files) {
      await page.route(`**/rate/sets/${set.copies ?? set.name}/*.json`, (route) => {
        const name = new URL(route.request().url()).pathname.split('/').pop();
        if (set.files?.[name]) return route.fulfill({ body: set.files[name], contentType: 'application/json' });
        return route.fulfill({ body: fs.readFileSync(path.join(WEB, 'tests', set.folder, name)), contentType: 'application/json' });
      });
    }
  }
  if (routes) await routes(page);
  await page.goto(`${site.url}rate.html`);
  await page.waitForSelector('#status[data-state]', { state: 'attached' });
  if (expectReady) assert.equal(await page.locator('#status').getAttribute('data-state'), 'ready', await page.locator('#status').innerText());
  // Every substance is skipped at first (WB-74): `basis` is chosen for each here, or null leaves them as a visitor finds them.
  if (expectReady && basis) for (let n = 0; n < await page.locator('#substances fieldset').count(); n++) await choose(page, n, basis);
  const look = async () => seen.texts.push(await pageText(page));
  return { context, page, seen, look };
}

/** Chooses how the clips are shown (as made, or reduced), begins, and waits for the first trial's first play to end. */
export async function beginSitting(page, look, how = 'as-made', total = undefined) {
  assert.equal(await page.locator('#begin').isDisabled(), true, 'the sitting cannot begin before a flashing choice is made');
  await page.locator(how === 'reduced' ? '#flash-reduced' : '#flash-as-made').check();
  await page.locator('#begin').click();
  await look();
  await trialShown(page, total);
}

/** How far the count has gone: the value and the top of `#count-progress`. */
const progressOf = (page) => page.evaluate(() => { const b = document.getElementById('count-progress'); return { value: b.value, max: b.max }; });

/**
 * Waits for a substance's first trial, and holds that every frame of every clip of it was counted first. The page counts
 * every frame of the substance's clips before its first trial, which took 18 seconds on the shared machine and passed
 * 120 on a slow runner (run 47954197856), so the wait is in rounds of `round` milliseconds: it fails when a round ends
 * with the count no further on than at its start (the count stalled), or after `rounds` rounds.
 */
export async function trialShown(page, total = 2 * 5 * 24, { round = LONG, rounds = 8 } = {}) {
  let before = await progressOf(page);
  for (let n = 1; ; n++) {
    try {
      await page.locator('#trial').waitFor({ state: 'visible', timeout: round });
      break;
    } catch (error) {
      if (error.name !== 'TimeoutError') throw error;
      const now = await progressOf(page);
      const words = `status: ${await page.locator('#status').innerText()}; ${await page.locator('#count-status').innerText()}`;
      if (now.value <= before.value) throw new Error(`no trial was shown: the count stalled at ${now.value} of ${now.max} frames over round ${n} of ${round / 1000} seconds; ${words}`);
      if (n >= rounds) throw new Error(`no trial was shown: the count was at ${now.value} of ${now.max} frames after ${rounds} rounds of ${round / 1000} seconds; ${words}`);
      before = now;
    }
  }
  const bar = await page.evaluate(() => { const b = document.getElementById('count-progress'); return { value: b.value, max: b.max }; });
  assert.deepEqual(bar, { value: total, max: total }, 'every frame of every clip was counted before the first trial');
}

/** Chooses the answer of a substance's row on the first screen (`memory`, `read-or-watched`, `rather-not-say`, `skipped`). */
export const choose = (page, n, value) => page.locator(`label[for="basis-${n}-${value}"]`).click();

export async function waitForAnswers(page) {
  await page.waitForFunction(() => !document.getElementById('answer-left').disabled);
}

/** Answers every trial: left, right and no difference in turn, with a closeness for some. */
export async function answerAll(page, look) {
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

/** Waits for something to be on show and then until a screen that a press opened takes presses: it takes none for half a second (WB-74). */
export async function settled(page, what) {
  await page.locator(what).waitFor({ state: 'visible' });
  await page.waitForTimeout(550);
}

/** After a substance's last trial: the comment screen, a comment written into it (or none), and "Go on". */
export async function comment(page, text = null) {
  await settled(page, '#comment');
  if (text !== null) await page.locator('#comment-text').fill(text);
  await page.locator('#comment-go').click();
  await page.waitForTimeout(550); // the screen after it takes no press for half a second (WB-74)
}

export async function saveFile(page) {
  await settled(page, '#save');
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#save').click()]);
  const name = download.suggestedFilename();
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  return { name, data };
}

/** The saved file of a sitting: its top, and the entries of `sets` (each as `rated`, or `skipped`, or `not-reached`) in order. */
export function checkTop(name, data, { label, entries, flashing = 'as-made' }) {
  assert.match(name, /^rating-[0-9a-f]{16}\.json$/);
  assert.deepEqual(Object.keys(data), FILE_FIELDS, 'the top of the file is exactly the table\'s');
  assert.equal(data.kind, 'sensorium-rating');
  assert.equal(data.format, 3);
  assert.ok(['yes', 'no', null].includes(data.seen_page));
  assert.ok(data.code.files > 50 && /^[0-9a-f]{64}$/.test(data.code.sha256), `the file says which code drew its clips: ${JSON.stringify(data.code)}`);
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

export function checkRated(got, { set, trials, refused, basis, comment: said }) {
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
export function checkFile(name, data, setBytes, { trials, refused, basis, label, comment: said = null, flashing = 'as-made' }) {
  checkTop(name, data, { label, flashing, entries: [{ set: shortSet, bytes: setBytes, status: 'rated', trials, refused, basis, comment: said }] });
}

export function checkSeen(seen, name) {
  assert.deepEqual(seen.errors, []);
  assert.deepEqual(seen.console.filter((line) => line.startsWith('error')), [], 'no console errors');
  assert.deepEqual(namesIn(seen.console.join('\n')), [], 'the console names nothing');
  assert.deepEqual(namesIn(name), [], 'the download\'s name names nothing');
  for (const text of seen.texts) assert.deepEqual(namesIn(text), [], 'the page names nothing');
  const away = seen.requests.filter((url) => !url.startsWith(site.url) && !url.startsWith('blob:') && !url.startsWith('data:'));
  assert.deepEqual(away, [], 'no request leaves the page\'s own site');
  assert.deepEqual(seen.bodies.filter((line) => line !== 'GET '), [], 'every request is a plain read with no body');
}

export async function storage(page) {
  return page.evaluate(async () => ({ local: localStorage.length, session: sessionStorage.length, databases: (await indexedDB.databases()).length }));
}

/** The pixels of the original's canvas on the left and the right, and whether they are a scene's frame `i`. */
export async function originalIsFrame(page) {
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

export const originalShown = (page) => page.locator('#left-original').isVisible();
