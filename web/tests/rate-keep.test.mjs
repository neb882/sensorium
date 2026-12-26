// What a rater presses, reads and saves on the rating page's sets of the drafts together (WB-74, round 2): the two rows of fixed
// places, a phone held sideways, that no clip comes slower than another for want of a file, and that answers are not lost: to an
// error, to a browser that refuses a download, or to a page left too soon. Made-up sets of light profiles (`ratepicktools.mjs`).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { WEB } from './support.mjs';
import { start, stop, site, browser, openRating, saveFile, comment, pageText, SHORT_PARITY } from './ratepagetools.mjs';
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
      for (const words of [null, 'This device took the graphics back. The clip starts again once they return.', 'Playing.', 'Playing. You choose once you have seen all 5.', 'The clip stopped. Press its letter under "Play" to play it again.']) {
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

/** The site as a real server gives it, with files the browser may keep: a page with a route keeps none. `given` are files of the test's own. */
async function caching(given) {
  const asked = [];
  const server = http.createServer((request, answer) => {
    const name = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    asked.push(name);
    const file = path.join(WEB, name);
    const body = given[name] ?? (file.startsWith(WEB) && fs.existsSync(file) && fs.statSync(file).isFile() ? fs.readFileSync(file) : null);
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
    answer.writeHead(body ? 200 : 404, { 'content-type': types[path.extname(name)] ?? 'application/octet-stream', 'cache-control': 'max-age=3600' }).end(body ?? '');
  });
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  return { asked, url: `http://127.0.0.1:${server.address().port}/`, close: () => new Promise((done) => { server.closeAllConnections(); server.close(done); }) };
}

test('no clip asks for a file once the first question is open, the pictures behind closed eyes are never asked for, and no sheet is held between clips', async () => {
  // One of the five draws people, whose pictures are fetched, and has a list for closed eyes, whose pictures nobody would see.
  const people = { effect: 'apparitions', standing: 'guessed', source: 'For a test.', params: { busy: [[0, 1]], people: [[0, 0], [0.1, 1]] } };
  const profiles = { ...LIGHT, five: Buffer.from(JSON.stringify({ format: 1, name: 'five', class: 'test', about: 'People, for a test.', opens: OPENS.five, effects: [people], closed: { effects: [{ effect: 'internal-hallucination', standing: 'guessed', source: 'For a test.', params: { amount: [[0, 0], [1, 1]] } }] } })) };
  const set = pickSet('people-3', 'the first test substance', 'one', { frames: 6 }, profiles);
  const given = { '/rate/sets/index.json': Buffer.from('["people-3"]'), '/rate/sets/people-3.json': set.bytes, '/rate/parity.png': SHORT_PARITY };
  for (const [name, bytes] of Object.entries(profiles)) given[`/rate/sets/together/${name}.json`] = bytes;
  const own = await caching(given);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(120000);
  try {
    await page.goto(`${own.url}rate.html`);
    await page.waitForSelector('#status[data-state="ready"]', { state: 'attached' });
    // The order is by lot. Here it is one in which the clip with the people comes last, so that its files are asked for before the
    // question only where every clip is made ready.
    await page.evaluate(async (given) => {
      const { firstQuestion, mulberry32 } = await import(new URL('rate.js', location.href).href);
      let seed = 0;
      while (firstQuestion(mulberry32(seed), given).clips.at(-1).side !== 's5') seed += 1;
      const random = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = (into) => (into instanceof Uint32Array && into.length === 1 ? into.fill(seed) : random(into));
    }, set.set);
    const load = own.asked.length;
    await begin(page);
    await question(page);
    const warm = own.asked.slice(load);
    assert.ok(warm.filter((name) => name.startsWith('/scenes/people/')).length > 0, `the people came before the question: ${warm}`);
    assert.deepEqual(own.asked.filter((name) => name.includes('/dream/')), []);
    const open = own.asked.length;
    const held = () => page.evaluate(async () => (await import('./lib/people.js')).heldBy());
    const count = await letters(page).count();
    for (let k = 0; k < count; k++) {
      if (k) await letters(page).nth(k).tap();
      await ended(page, k);
      assert.equal(await held(), 0, `after clip ${k + 1}`);
    }
    await answers(page).nth(4).tap();
    await page.locator('#pick-next').tap();
    await watchAll(page);
    assert.deepEqual(own.asked.slice(open), [], 'every clip was drawn from what the browser had');
  } finally {
    await context.close();
    await own.close();
  }
});

const leaving = (page) => page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));

test('answers are not lost to a page left too soon: it asks while any is unsaved, "Save so far" saves them, and the way out comes back once Save was pressed', async () => {
  const { context, page } = await open({ sets: QUICK });
  try {
    assert.equal(await leaving(page), false, 'nothing is answered yet');
    await begin(page, { rows: [0, 1] });
    await watchAll(page);
    assert.equal(await leaving(page), false);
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
    assert.match(await page.locator('#saved').innerText(), /press Save so far again/);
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
    const { name, data } = await saveFile(page);
    assert.equal(data.sitting, sofar.sitting);
    assert.equal(await page.locator('#home').isVisible(), true);
    assert.equal(await leaving(page), false);
    // This browser shares no files: the words say where to look, and the text is there to copy.
    assert.equal(await page.locator('#saved').innerText(), `Your browser was asked to save ${name}. Look for it before you close this page. If it is not there, press Save again.`);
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

test('"I do not know this one well enough" ends the substance at either question, and the file says so and holds none of its answers', async () => {
  const { context, page } = await open({ sets: QUICK });
  try {
    await begin(page, { rows: [0, 1] });
    await question(page);
    await page.locator('#pick-withdraw').tap(); // on from the start
    await page.locator('#between').waitFor({ state: 'visible' });
    assert.match(await page.locator('#between-title').innerText(), /the second test substance/);
    await page.locator('#between-start').tap();
    await watchAll(page);
    await pick(page, 0);
    await question(page);
    await page.locator('#pick-withdraw').tap();
    const { data } = await saveFile(page);
    assert.deepEqual(data.sets, QUICK.map(({ name }, n) => ({ set: name, set_sha256: data.sets[n].set_sha256, basis: 'withdrawn' })));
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
