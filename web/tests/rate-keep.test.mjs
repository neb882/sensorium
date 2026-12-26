// What a rater presses, reads and saves on the rating page's sets of the drafts together (WB-74, round 2): the two rows of fixed
// places, a phone held sideways, that no clip comes slower than another for want of a file, and that answers are not lost: to an
// error, to a browser that refuses a download, or to a page left too soon. Made-up sets of light profiles (`ratepicktools.mjs`).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { WEB } from './support.mjs';
import { registerSquare, squareProfile } from './guardtools.mjs';
import { start, stop, site, browser, openRating, saveFile, comment, choose, settled, pageText, SHORT_PARITY } from './ratepagetools.mjs';
import { LIGHT, OPENS, pickSet, open, letters, answers, none, question, ended, begin, watchAll, pick } from './ratepicktools.mjs';

before(start);
after(stop);

const QUICK = [pickSet('quick-3', 'the first test substance', 'one', { frames: 6 }), pickSet('quick-4', 'the second test substance', 'four', { frames: 6 })];
const boxes = (page, what) => page.evaluate((one) => [...document.querySelectorAll(one)].map((el) => { const b = el.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map((v) => Math.round(v * 10) / 10); }), what);
const PLACES = '#pick-clips button, #pick-answers button, #pick-next';
const marked = (page) => page.evaluate(() => [...document.querySelectorAll('#pick-answers [aria-pressed="true"]')].map((b) => b.textContent));
const made = (page) => page.evaluate(() => window.drawn.length);

for (const width of [320, 360]) {
  test(`${width} wide: two rows of fixed places; an answer takes one tap, plays nothing and stays filled, and none is marked at first`, async () => {
    const { context, page } = await open({ sets: QUICK, width, height: 740 });
    try {
      await begin(page);
      await question(page);
      const at = await boxes(page, PLACES);
      assert.equal(at.length, 5 + 6 + 1);
      assert.deepEqual(await answers(page).evaluateAll((all) => all.map((b) => [b.textContent, b.getAttribute('aria-label')])), [...'ABCDE'].map((l) => [l, `Clip ${l} is the closest`]).concat([['None', 'None of them is close']]));
      assert.deepEqual(await letters(page).evaluateAll((all) => all.map((b) => b.getAttribute('aria-label'))), [...'ABCDE'].map((l) => `Play clip ${l}`));
      assert.equal(await watchAll(page), 5);
      assert.deepEqual(await marked(page), [], 'nothing is marked for the rater');
      assert.equal(await page.locator('#pick-next').isDisabled(), true);
      const before = await made(page);
      await answers(page).nth(1).tap(); // not the clip seen last
      assert.deepEqual(await marked(page), ['B']);
      await page.waitForTimeout(200);
      assert.equal(await made(page), before, 'an answer plays nothing');
      await letters(page).nth(3).tap();
      assert.deepEqual(await marked(page), ['B'], 'the choice is on show while another clip plays');
      assert.deepEqual(await boxes(page, PLACES), at, 'nothing has moved');
      // The line under the clip has room for all it can say: its longest words, and its shortest.
      await page.evaluate(() => { window.hide(true); window.hide(false); });
      for (const words of [null, 'This device took the graphics back. The clip starts again once they return.', 'Playing.', 'Playing. You choose once you have seen all 5.', 'The clip stopped. Press its letter in the upper row again.', 'The pictures of this clip did not come. Press its letter again.']) {
        if (words) await page.evaluate((text) => { document.getElementById('pick-note').textContent = text; }, words);
        assert.deepEqual(await boxes(page, PLACES), at, `nothing has moved: ${words}`);
      }
      const fits = await page.evaluate(() => [document.documentElement.scrollWidth <= window.innerWidth, [...document.querySelectorAll('#pick button')].filter((b) => b.scrollWidth > b.clientWidth).map((b) => b.textContent)]);
      assert.deepEqual(fits, [true, []]);
      await page.locator('#pick-next').tap();
      await question(page);
      assert.deepEqual(await answers(page).allInnerTexts(), ['A', 'B', 'C', 'Cannot tell']);
      assert.deepEqual(await marked(page), []);
      const second = await page.evaluate(() => [...document.querySelectorAll('#pick button')].filter((b) => b.scrollWidth > b.clientWidth).map((b) => b.textContent));
      assert.deepEqual(second, []);
    } finally {
      await context.close();
    }
  });
}

test('held sideways the whole picture and both rows are on show together, and upright a question needs no scrolling', async () => {
  const { context, page } = await open({ sets: QUICK });
  try {
    await begin(page);
    for (const ask of [0, 1]) {
      await question(page);
      for (const [width, height] of [[844, 390], [740, 360], [390, 844]]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => { document.getElementById('pick-note').textContent = 'Playing. You choose once you have seen all 5.'; });
        const found = await boxes(page, `#pick-view, #pick-question, ${PLACES}`);
        for (const [left, top, right, bottom] of found) assert.ok(left >= 0 && top >= 0 && right <= width && bottom <= height, `question ${ask + 1} at ${width} by ${height}: ${[left, top, right, bottom]}`);
        const [[left, top, right, bottom]] = await boxes(page, '#pick-view');
        assert.ok(Math.abs((right - left) / (bottom - top) - 16 / 9) < 0.02, 'the picture keeps its shape');
        assert.ok(right - left > 0.5 * Math.min(width, 640), `the picture is ${right - left} across at ${width}`);
      }
      if (ask === 0) { await watchAll(page); await pick(page, 0); }
    }
  } finally {
    await context.close();
  }
});

/**
 * The site as a real server gives it, for a page with no route, since a page with one keeps no file. `keep` lets the browser keep the
 * files. While `own.cut` is set, a request whose path holds it is cut. `given` are files of the test's own.
 */
async function serving(given, keep) {
  const own = { asked: [], cut: null };
  const server = http.createServer((request, answer) => {
    const name = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    own.asked.push(name);
    if (own.cut && name.includes(own.cut)) { request.socket.destroy(); return; }
    const file = path.join(WEB, name);
    const body = given[name] ?? (file.startsWith(WEB) && fs.existsSync(file) && fs.statSync(file).isFile() ? fs.readFileSync(file) : null);
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
    answer.writeHead(body ? 200 : 404, { 'content-type': types[path.extname(name)] ?? 'application/octet-stream', 'cache-control': keep ? 'max-age=3600' : 'no-store' }).end(body ?? '');
  });
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  own.url = `http://127.0.0.1:${server.address().port}/`;
  own.close = () => new Promise((done) => { server.closeAllConnections(); server.close(done); });
  return own;
}

/** A page with sets of which one draft, `five`, draws people, whose pictures are fetched, and has a list for closed eyes, whose pictures nobody would see. */
async function withPeople({ names = ['people-3'], keep = false } = {}) {
  const people = { effect: 'apparitions', standing: 'guessed', source: 'For a test.', params: { busy: [[0, 1]], people: [[0, 0], [0.1, 1]] } };
  const profiles = { ...LIGHT, five: Buffer.from(JSON.stringify({ format: 1, name: 'five', class: 'test', about: 'People, for a test.', opens: OPENS.five, effects: [people], closed: { effects: [{ effect: 'internal-hallucination', standing: 'guessed', source: 'For a test.', params: { amount: [[0, 0], [1, 1]] } }] } })) };
  const sets = names.map((name, n) => pickSet(name, `test substance ${n + 1}`, 'one', { frames: 6 }, profiles));
  const given = { '/rate/sets/index.json': Buffer.from(JSON.stringify(names)), '/rate/parity.png': SHORT_PARITY };
  for (const set of sets) given[`/rate/sets/${set.name}.json`] = set.bytes;
  for (const [name, bytes] of Object.entries(profiles)) given[`/rate/sets/together/${name}.json`] = bytes;
  const own = await serving(given, keep);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(120000);
  await page.addInitScript(() => {
    // `later(75000)` is 75 seconds gone by: the page's clock is put on, and the look at what may be let go of, each 15 seconds, comes at once.
    const [now, timeout] = [performance.now.bind(performance), window.setTimeout.bind(window)];
    let ahead = 0;
    performance.now = () => now() + ahead;
    Object.defineProperty(Event.prototype, 'timeStamp', { configurable: true, get: () => performance.now() });
    window.setTimeout = (call, ms, ...rest) => timeout(call, ms === 15000 ? 50 : ms, ...rest);
    window.later = async (ms) => {
      const { bytesKept } = await import(new URL('lib/people.js', location.href).href);
      const had = bytesKept();
      ahead += ms;
      while (bytesKept()) await new Promise((done) => { timeout(done, 20); });
      return had;
    };
  });
  await page.goto(`${own.url}rate.html`);
  await page.waitForSelector('#status[data-state="ready"]', { state: 'attached' });
  // The order is by lot. Here it is one in which the clip with the people comes last, so that its files are asked for before the
  // question only where every clip is made ready.
  await page.evaluate(async (set) => {
    const { firstQuestion, mulberry32 } = await import(new URL('rate.js', location.href).href);
    let seed = 0;
    while (firstQuestion(mulberry32(seed), set).clips.at(-1).side !== 's5') seed += 1;
    const random = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = (into) => (into instanceof Uint32Array && into.length === 1 ? into.fill(seed) : random(into));
  }, sets[0].set);
  return { own, page, close: async () => { await context.close(); await own.close(); } };
}
const PEOPLE = '/scenes/people/';
const held = (page) => page.evaluate(async () => (await import('./lib/people.js')).heldBy());

test('no clip asks for a file once the first question is open, the pictures behind closed eyes are never asked for, and no sheet is held between clips', async () => {
  const { own, page, close } = await withPeople({ keep: true });
  try {
    const load = own.asked.length;
    await begin(page);
    await question(page);
    const warm = own.asked.slice(load);
    assert.ok(warm.filter((name) => name.startsWith(PEOPLE)).length > 0, `the people came before the question: ${warm}`);
    assert.deepEqual(own.asked.filter((name) => name.includes('/dream/')), []);
    const open = own.asked.length;
    await settled(page, '#pick');
    const count = await letters(page).count();
    for (let k = 0; k < count; k++) {
      if (k) await letters(page).nth(k).tap();
      await ended(page, k);
      assert.equal(await held(page), 0, `after clip ${k + 1}`);
    }
    await answers(page).nth(4).tap();
    await page.locator('#pick-next').tap();
    await watchAll(page);
    assert.deepEqual(own.asked.slice(open), [], 'every clip was drawn from what the browser had');
  } finally {
    await close();
  }
});

test('pictures that do not come while the clips are made ready: no question opens, "Try again" asks for them again, and "Stop here" is there where there are answers to save', async () => {
  const { own, page, close } = await withPeople({ names: ['people-3', 'people-4'] });
  try {
    own.cut = PEOPLE;
    await begin(page, { rows: [0, 1] });
    for (const cut of [PEOPLE, null]) {
      await settled(page, '#missing');
      assert.match(await page.locator('#missing').innerText(), /^Some pictures did not come\. Check your connection\./);
      assert.equal(await page.locator('#missing-stop').isVisible(), false, 'there is nothing to save yet');
      for (const id of ['#pick', '#preparing']) assert.equal(await page.locator(id).isVisible(), false);
      assert.equal(await held(page), 0, 'the clip was let go of, or its pictures would not be asked for again');
      own.cut = cut;
      const before = own.asked.length;
      await page.locator('#missing-again').tap();
      await page.waitForFunction(() => document.getElementById('missing').hidden === false || !document.getElementById('pick').hidden);
      assert.ok(own.asked.slice(before).some((name) => name.startsWith(PEOPLE)), 'they were asked for once more');
    }
    await watchAll(page);
    await none(page);
    await page.locator('#pick-next').tap();
    await comment(page, 'kept');
    assert.ok(await page.evaluate(() => window.later(75000)) > 0, 'the sheets had been kept, and are let go of');
    own.cut = PEOPLE;
    await page.locator('#between-start').tap();
    await settled(page, '#missing');
    await page.locator('#missing-stop').tap();
    await page.locator('#done').waitFor({ state: 'visible' });
    assert.match(await page.locator('#ended-early').innerText(), /some pictures did not come\. Your answers so far can be saved/);
    const { data } = await saveFile(page);
    assert.deepEqual(data.sets.map((one) => [one.basis, one.comment ?? null]), [['read-or-watched', 'kept'], ['not-reached', null]]);
  } finally {
    await close();
  }
});

test('pictures that do not come for a late replay: the clip does not start and has not ended, a press asks again, and "Stop here" keeps the answers or goes back to the first screen', async () => {
  const { own, page, close } = await withPeople();
  const note = page.locator('#pick-note');
  const LAST = 4;
  const cutReplay = async () => {
    await page.evaluate(() => window.later(75000));
    own.cut = PEOPLE;
    await letters(page).nth(LAST).tap();
    await settled(page, '#pick-stop');
    assert.equal(await note.innerText(), 'The pictures of this clip did not come. Press its letter again.');
    assert.equal(await page.evaluate(() => { const view = document.getElementById('pick-view'); return view.getContext('2d').getImageData(0, 0, view.width, view.height).data.every((v) => v === 0); }), true, 'nothing plainer is drawn in their place');
  };
  try {
    await begin(page);
    await watchAll(page);
    await cutReplay();
    own.cut = null;
    await letters(page).nth(LAST).tap(); // a press asks again
    await page.waitForFunction(() => /Now choose/.test(document.getElementById('pick-note').textContent));
    assert.equal(await page.locator('#pick-stop').isVisible(), false);
    await cutReplay();
    await page.locator('#pick-stop').tap(); // with no answer given
    await settled(page, '#intro');
    assert.equal(await page.locator('#pick').isVisible(), false);
    assert.equal(await page.locator('#home').isVisible(), true);
    assert.equal(await leaving(page), false);
    own.cut = null;
    await page.locator('label[for="flash-reduced"]').tap();
    await page.locator('#begin').tap();
    await watchAll(page);
    await answers(page).nth(1).tap();
    await cutReplay();
    await page.locator('#pick-stop').tap();
    const { data } = await saveFile(page);
    assert.deepEqual(data.sets[0].picks.map((one) => [one.answer, one.clips.map((clip) => clip.plays)]), [['B', [1, 1, 1, 1, 1]]], 'a clip that did not start is no play');
    assert.equal(data.flashing, 'reduced', 'as it was chosen the second time');
  } finally {
    await close();
  }
});

test('a second tap on a letter under which "Stop here" stood gives no answer: the rows have moved up under the finger', async () => {
  const { context, page } = await open({ sets: QUICK });
  try {
    await begin(page);
    await watchAll(page);
    await answers(page).nth(1).tap();
    await page.evaluate(() => { document.getElementById('pick-stop').hidden = false; window.waits = []; }); // as a replay whose pictures did not come leaves it, and now they take a while
    await page.waitForTimeout(550);
    const box = await letters(page).nth(4).boundingBox();
    for (let n = 0; n < 2; n++) {
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(90);
    }
    assert.equal(await page.locator('#pick-answers button[aria-pressed="true"]').innerText(), 'B');
  } finally {
    await context.close();
  }
});

test('a screen that a press opened takes no other press for half a second', async () => {
  const { context, page } = await open({ sets: QUICK });
  /** Presses one button, and 90 milliseconds later another, as a second tap does; gives what is on show then. */
  const twice = (first, second) => page.evaluate(async ([one, two]) => {
    document.querySelector(one).click();
    await new Promise((done) => { setTimeout(done, 90); });
    document.querySelector(two).click();
    return ['pick', 'comment', 'between', 'done', 'saving'].filter((id) => !document.getElementById(id).hidden);
  }, [first, second]);
  try {
    await begin(page, { rows: [0, 1] });
    await watchAll(page);
    await pick(page, 0);
    await watchAll(page);
    await answers(page).nth(0).tap();
    assert.deepEqual(await twice('#pick-next', '#comment-go'), ['comment'], 'the comment screen is not passed over');
    await page.waitForTimeout(550);
    assert.deepEqual(await twice('#comment-go', '#between-skip'), ['between']);
    await page.waitForTimeout(550);
    assert.deepEqual(await twice('#between-stop', '#save'), ['done']);
    await page.waitForTimeout(550);
    await page.locator('#save').tap();
    assert.equal(await page.locator('#saving').isVisible(), true, 'and then it does');
  } finally {
    await context.close();
  }
});

test('in the window of a phone with its browser\'s bars on show, the picture, both rows and "Next" are on show together', async () => {
  const { context, page } = await open({ sets: [pickSet('quick-3', 'psilocybin mushrooms, a long name', 'one', { frames: 6 })] });
  try {
    await begin(page);
    for (const ask of [0, 1]) {
      await question(page);
      for (const [width, height] of [[390, 664], [375, 553], [360, 560]]) {
        await page.setViewportSize({ width, height });
        const where = `question ${ask + 1} at ${width} by ${height}`;
        for (const what of ['#pick-view', '#pick-question', '#pick-letter', '#pick-clips button', '#pick-answers button', '#pick-next', ...(ask ? [] : ['#pick-withdraw'])]) {
          const found = await boxes(page, what);
          assert.ok(found.length);
          for (const [left, top, right, bottom] of found) {
            assert.ok(left >= 0 && top >= 0 && right <= width && bottom <= height, `${where}: ${what} at ${[left, top, right, bottom]}`);
            if (what.endsWith('button') || what === '#pick-next') assert.ok(bottom - top >= 44, `${where}: ${what} is ${bottom - top} high`);
          }
        }
        const [view, letter] = [(await boxes(page, '#pick-view'))[0], (await boxes(page, '#pick-letter'))[0]];
        assert.ok(letter[1] >= view[1] && letter[3] <= view[3], `${where}: the letter lies on the picture`);
        assert.equal(await page.locator('h1').isVisible(), false);
        assert.equal(await page.locator('#pick-about').isVisible(), height >= 600, `${where}: the line is left out only where there is no room`);
        assert.equal(await page.getByRole('group', { name: 'Closest' }).count(), 1, 'the words of the rows are there for a screen reader');
        assert.ok((await boxes(page, '#play-word'))[0][2] - (await boxes(page, '#play-word'))[0][0] <= 1);
      }
      if (ask === 0) { await page.setViewportSize({ width: 390, height: 844 }); await watchAll(page); await pick(page, 0); }
    }
    await watchAll(page);
    assert.equal(await page.locator('#pick-note').innerText(), 'Now choose in the lower row.', 'it names no word that is out of sight here');
  } finally {
    await context.close();
  }
});

test('one lost request takes no substance away, and one lost twice says to reload, above the rows', async () => {
  const lose = (what, times) => async (page) => {
    let left = times;
    await page.route(what, (route) => (left-- > 0 ? route.abort() : route.fallback()));
  };
  for (const what of ['**/rate/sets/quick-4.json', '**/rate/sets/together/three.json', '**/scenes/room.jpg']) {
    const { context, page } = await openRating({ sets: QUICK, basis: null, routes: lose(what, 1) });
    try {
      assert.equal(await page.locator('#substances fieldset').count(), 2, what);
      assert.equal(await page.locator('#left-out-sets').isVisible(), false);
    } finally {
      await context.close();
    }
  }
  // The second set's own file never comes, and so it has no name; and one of its copies, where its name was read.
  const own = pickSet('quick-4', 'the second test substance', 'four', { frames: 6, copies: 'apart' });
  for (const [what, said] of [['**/rate/sets/quick-4.json', 'part 2 of 2'], ['**/rate/sets/apart/*.json', 'the second test substance']]) {
    const { context, page } = await openRating({ sets: [QUICK[0], own], basis: null, routes: lose(what, Infinity) });
    try {
      assert.equal(await page.locator('#left-out-sets').innerText(), `The clips for ${said} could not be loaded. Reload the page to try again.`);
      assert.ok((await boxes(page, '#left-out-sets'))[0][3] <= (await boxes(page, '#substances'))[0][1], 'above the rows');
      assert.equal(await page.locator('#substances fieldset').count(), 1);
    } finally {
      await context.close();
    }
  }
});

test('`damped` and `counted` of a clip that flashes: softened once is softened, and the most of its plays is counted', async () => {
  const profiles = { ...LIGHT, one: Buffer.from(JSON.stringify(squareProfile('squarewave', { hz: 4 }))) };
  const { context, page } = await open({ sets: [pickSet('flash-3', 'the first test substance', 'one', { frames: 48, seeds: { s1: [null] } }, profiles)] });
  try {
    await page.evaluate(() => { window.sensorium = { register: window.rating.register }; });
    await registerSquare(page);
    await begin(page, { how: 'reduced' });
    await watchAll(page);
    const n = await page.evaluate(() => window.drawn.slice(-5).findIndex((d) => d.effects[0] === 'test-square'));
    assert.ok(n >= 0);
    await page.evaluate(() => { window.slow = 400; }); // so few frames that it hardly flashes
    await letters(page).nth(n).tap();
    await page.waitForFunction(() => /Now choose/.test(document.getElementById('pick-note').textContent));
    const plays = await page.evaluate(async (k) => {
      const { FlashCounter } = await import('./lib/flash.js');
      return [window.drawn.slice(-6)[k], window.drawn.at(-1)].map(({ frames, blocks, damped }) => {
        const counter = new FlashCounter();
        frames.forEach(([, seconds], i) => counter.push(blocks[i], seconds));
        return { damped, counted: counter.worst.output.worstBlock };
      });
    }, n);
    assert.ok(plays[0].damped && plays[0].counted > plays[1].counted, JSON.stringify(plays));
    await none(page);
    await page.locator('#pick-next').tap();
    await comment(page);
    const { data } = await saveFile(page);
    const clip = data.sets[0].picks[0].clips[n];
    assert.deepEqual([clip.plays, clip.damped, clip.counted], [2, true, plays[0].counted]);
    for (const other of data.sets[0].picks[0].clips.filter((_, k) => k !== n)) assert.ok(!other.damped && other.counted < plays[0].counted, JSON.stringify(other));
  } finally {
    await context.close();
  }
});

const leaving = (page) => page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));

test('answers are not lost to a page left too soon: it asks while any is unsaved, "Save so far" saves them, and the way out comes back once Save was pressed', async () => {
  const { context, page } = await open({ sets: QUICK });
  try {
    assert.equal(await leaving(page), false, 'nothing is answered yet');
    await begin(page, { rows: [0, 1] });
    await question(page);
    assert.equal(await leaving(page), false, 'no clip has ended yet');
    await watchAll(page);
    assert.equal(await leaving(page), true, 'the clips that were watched would be lost');
    await none(page);
    assert.equal(await leaving(page), true, 'an answer is unsaved');
    await page.locator('#pick-next').tap();
    assert.equal(await leaving(page), true);
    await comment(page, 'a word');
    await page.locator('#between').waitFor({ state: 'visible' });
    assert.equal(await leaving(page), true);
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#between-save').tap()]);
    const sofar = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
    assert.deepEqual(sofar.sets.map((one) => one.basis), ['read-or-watched', 'not-reached']);
    assert.match(await page.locator('#saved').innerText(), /press "Save so far" again/);
    assert.equal(await leaving(page), false, 'and now they are saved');
    assert.equal(await page.locator('#home').isVisible(), false);
    await page.locator('#between-start').tap();
    assert.equal(await page.locator('#saving').isVisible(), false);
    await watchAll(page);
    await none(page);
    await page.locator('#pick-next').tap();
    await comment(page);
    await page.locator('#done').waitFor({ state: 'visible' });
    assert.equal(await leaving(page), true);
    assert.equal(await page.locator('#home').isVisible(), false, 'no way out before Save');
    assert.match(await page.locator('#done').innerText(), /This file holds everything\. Send this one, and not the one you saved before\./);
    const { name, data } = await saveFile(page);
    assert.equal(data.sitting, sofar.sitting);
    assert.equal(await page.locator('#home').isVisible(), true);
    assert.equal(await leaving(page), false);
    // This browser shares no files: the words say where to look, and the text is there to copy.
    assert.equal(await page.locator('#saved').innerText(), `Your browser was asked to save ${name}. Look for it before you close this page. If it is not there, press "Save my choices" again.`);
    assert.equal(await page.locator('#share').isVisible(), false);
    assert.equal(await page.locator('#copy').isVisible(), true);
    assert.deepEqual(JSON.parse(await page.locator('#copy-text').inputValue()), data);
    await page.setViewportSize({ width: 1280, height: 800 });
    const [[done], [saving]] = [await boxes(page, '#done'), await boxes(page, '#saving')];
    assert.equal(saving[0], done[0], 'and stands under the button on a wide screen as well');
  } finally {
    await context.close();
  }
});

test('where the device shares files, the share sheet is given the file, and the text to copy shows only if it is refused', async () => {
  const { context, page } = await open({ sets: [QUICK[0]] });
  try {
    await page.evaluate(() => {
      window.shared = [];
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: ({ files }) => files.length === 1 });
      Object.defineProperty(navigator, 'share', { configurable: true, value: async ({ files: [file] }) => { window.shared.push([file.name, await file.text()]); if (window.shared.length > 1) throw new DOMException('no', 'NotAllowedError'); } });
    });
    await begin(page);
    await watchAll(page);
    await none(page);
    await page.locator('#pick-next').tap();
    await comment(page);
    const { name, data } = await saveFile(page);
    assert.equal(await page.locator('#copy').isVisible(), false);
    await page.locator('#share').tap();
    await page.waitForFunction(() => window.shared.length === 1);
    const [[shared, text]] = await page.evaluate(() => window.shared);
    assert.deepEqual([shared, JSON.parse(text)], [name, data]);
    assert.equal(await page.locator('#copy').isVisible(), false);
    await page.locator('#share').tap();
    await page.locator('#copy').waitFor({ state: 'visible' });
  } finally {
    await context.close();
  }
});

for (const [when, frame] of [['while the second substance is made ready', 0], ['in the middle of a clip of the second substance', 1]]) {
  test(`an error ${when} leaves Save on show, with the first substance's answers in the file`, async () => {
    const { context, page } = await open({ sets: QUICK });
    try {
      await begin(page, { rows: [0, 1] });
      await watchAll(page);
      await none(page);
      await page.locator('#pick-next').tap();
      await comment(page, 'kept');
      await page.evaluate((n) => { window.failAt = n; }, frame);
      await page.locator('#between-start').tap();
      await page.waitForFunction(() => !document.getElementById('done').hidden || document.getElementById('status').dataset.state === 'failed');
      assert.equal(await page.locator('#save').isVisible(), true, await page.locator('#status').innerText());
      assert.match(await page.locator('#ended-early').innerText(), /Something went wrong.*Your answers so far can be saved/);
      for (const id of ['#pick', '#preparing']) assert.equal(await page.locator(id).isVisible(), false);
      assert.doesNotMatch(await pageText(page), /made-up fault/, 'an error of the api names effects and is not shown');
      const { data } = await saveFile(page);
      assert.deepEqual(data.sets.map((one) => one.basis), ['read-or-watched', 'not-reached']);
      assert.deepEqual([data.sets[0].picks.length, data.sets[0].comment], [1, 'kept']);
    } finally {
      await context.close();
    }
  });
}

test('"I do not know this one well enough" ends the substance at the first question, and the file says so; at the second it is not there', async () => {
  const { context, page } = await open({ sets: QUICK });
  try {
    await begin(page, { rows: [0, 1] });
    await settled(page, '#pick');
    await page.locator('#pick-withdraw').tap(); // on from the start
    await settled(page, '#between');
    assert.match(await page.locator('#between-title').innerText(), /the second test substance/);
    await page.locator('#between-start').tap();
    await watchAll(page);
    await pick(page, 0);
    await watchAll(page);
    assert.equal(await page.locator('#pick-withdraw').isVisible(), false, 'one tap would drop the first answer: "Cannot tell" is the answer for it');
    await none(page);
    await page.locator('#pick-next').tap();
    await comment(page);
    const { data } = await saveFile(page);
    assert.deepEqual(data.sets[0], { set: 'quick-3', set_sha256: data.sets[0].set_sha256, basis: 'withdrawn' });
    assert.deepEqual([data.sets[1].basis, data.sets[1].picks.map((one) => one.answer)], ['read-or-watched', ['A', 'none']]);
  } finally {
    await context.close();
  }
});

test('a device too slow for its answers to count is told so after the first question, and only then', async () => {
  const { context, page } = await open({ sets: QUICK });
  try {
    for (const slow of [200, 0]) {
      await page.evaluate((ms) => { window.slow = ms; }, slow);
      if (slow) await begin(page, { rows: [0, 1] }); else await page.locator('#between-start').tap();
      await watchAll(page);
      await none(page);
      await page.locator('#pick-next').tap();
      await page.locator('#comment').waitFor({ state: 'visible' });
      if (slow) assert.match(await page.locator('#too-slow').innerText(), /too slowly for these answers to be counted.*You can stop here/);
      const told = await page.locator('#too-slow').isVisible();
      await comment(page);
      const [download] = await Promise.all([page.waitForEvent('download'), page.locator(slow ? '#between-save' : '#save').tap()]);
      const { sets } = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
      const rates = sets[slow ? 0 : 1].picks[0].clips.map((clip) => clip.rate);
      assert.equal(told, rates.some((rate) => rate < 0.5), `${rates}`); // a machine may be slow of itself
    }
  } finally {
    await context.close();
  }
});

test('the words of the first screen and of a page that cannot go on', async () => {
  const { context, page } = await open({ sets: QUICK });
  try {
    const intro = await page.locator('#intro').innerText();
    assert.match(intro, /Do it in one go\. Going back, reloading or closing the page loses your answers\./);
    assert.match(intro, /Which of these do you know, and from where\? You are asked only about those you do not skip\./);
    assert.equal(await page.locator('label[for="basis-0-rather-not-say"]').innerText(), 'Ask me, but I would rather not say from where');
    assert.match(intro, /A label for your file, not your name \(you may leave this\)/);
    assert.match(intro, /The file also holds how long you took, how often you played each clip and how well this device drew it\./);
    assert.match(fs.readFileSync(path.join(WEB, 'rate.html'), 'utf8'), /<p id="status" role="status">Loading the clips\. This can take half a minute\.<\/p>/);
    assert.equal(await page.locator('#between-stop').textContent(), 'Stop here');
    const NEAREST = /Every clip is only an approximation\. Choose the nearest, even if it is not very near\./;
    assert.match(intro, NEAREST);
    assert.match(await page.locator('#pick-about').textContent(), NEAREST);
    assert.doesNotMatch(await page.locator('#intro, #pick').evaluateAll((all) => all.map((one) => one.textContent).join(' ')), /none is right/, 'it stood right under the button "None"');
    const done = await page.locator('#done').textContent();
    assert.match(done, /Save the file of your choices\. If somebody asked you to do this, send it to them: nobody has your answers until you do\. The file is made on this device and saved by your browser, and nothing is sent\./);
    assert.match(done, /How many people chose what may be published once five or more have rated\. No file, no comment and no name is\./);
    assert.equal(await page.locator('#holds-all').getAttribute('hidden'), '', 'only where another was saved before');
  } finally {
    await context.close();
  }
  const gone = await openRating({ sets: QUICK, indexStatus: 404, expectReady: false });
  try {
    assert.match(await gone.page.locator('#status').innerText(), /Reload the page to try again\.$/);
  } finally {
    await gone.context.close();
  }
  const plain = await browser.newPage();
  try {
    await plain.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
    await plain.goto(`${site.url}rate.html`);
    await plain.waitForSelector('#status[data-state="failed"]');
    assert.match(await plain.locator('#status').innerText(), /Try another browser, or a computer\.$/);
  } finally {
    await plain.close();
  }
});
