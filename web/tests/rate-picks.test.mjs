// The rating page's sets of the drafts together (WB-74): which clips a question shows and how, what is asked next, what the
// file holds, that nothing on the page tells the clips apart by name, and that a clip counts as seen only when it was: not when
// it was stopped, hidden, waiting for its pictures or without its graphics. The sets are made up here, of five light profiles and
// clips of one second or less, and served by routes. A wrapper round the page's own `clip` writes down what the page drew.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { WEB } from './support.mjs';
import { start, stop, browser, site, openRating, checkSeen, saveFile, comment, choose, pageText, shortSet, FILE_FIELDS } from './ratepagetools.mjs';

const sha = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');
const use = (effect, params, extra = {}) => ({ effect, standing: 'guessed', source: 'For a test.', params, ...extra });
const EFFECTS = {
  one: use('brightness-alteration', { stops: [[0, 0], [1, -1]] }),
  two: use('colour-suppression', { greyness: [[0, 0], [1, 1]] }),
  three: use('contrast', { amount: [[0, 0], [1, 0.5]] }),
  four: use('visual-haze', { density: [[0, 0], [1, 0.5]] }),
  five: use('colour-enhancement', { vividness: [[0, 0], [1, 0.8]] }),
};
const OPENS = { one: 0.7, two: 0.5, three: 0.95, four: 0.6, five: 0.8 };
const PROFILES = Object.fromEntries(Object.keys(EFFECTS).map((name) => [name, Buffer.from(JSON.stringify({
  format: 1, name, class: 'test', about: 'A light profile, for a test.', opens: OPENS[name],
  effects: [EFFECTS[name], use('blinks', { closed: [[0, 0], [1, 1]] })],
}))]));

function pickSet(name, substance, own, change = {}) {
  const order = [own, ...Object.keys(PROFILES).filter((n) => n !== own)];
  const set = {
    format: 2, name, substance, copies: 'together', seed: 0, frames: 24, fps: 24, size: [640, 360],
    places: Object.fromEntries(['hillside', 'room'].map((place) => [place, sha(fs.readFileSync(path.join(WEB, 'scenes', `${place}.jpg`)))])),
    photo: shortSet.photo, profiles: Object.fromEntries(Object.entries(PROFILES).map(([n, bytes]) => [n, sha(bytes)])),
    sides: Object.fromEntries(order.map((profile, k) => [`s${k + 1}`, { profile, without: ['blinks'], intensity: OPENS[profile] }])),
    levels: [0.5, 0.75, 1], seeds: { s1: [null, null] }, parity: { file: 'parity.png', size: [480, 270], scene: 'rise', side: 's1', seconds: 0.5, without: [] }, ...change,
  };
  return { name, bytes: Buffer.from(JSON.stringify(set)), set, copies: set.copies, files: Object.fromEntries(Object.entries(PROFILES).map(([n, bytes]) => [`${n}.json`, bytes])) };
}
const FIRST = pickSet('first-3', 'the first test substance', 'one');
const SECOND = pickSet('second-3', 'the second test substance', 'four');

before(start);
after(stop);

/** A page with the two sets, whose every clip is written down: the effects, the options, and each frame's level and time. */
async function open(extra = {}) {
  const opened = await openRating({ width: 390, height: 844, touch: true, sets: [FIRST, SECOND], basis: null, ...extra });
  const { page } = opened;
  await page.evaluate(() => {
    const { api } = window.rating;
    const { clip } = api;
    window.drawn = [];
    window.slow = 0; // milliseconds each frame takes at least
    window.waits = null; // a list: each clip made from then on is ready only when the function it puts there is called
    window.loseAt = null; // the graphics are lost under a clip's frame of this number, once
    const read = WebGL2RenderingContext.prototype.readPixels;
    WebGL2RenderingContext.prototype.readPixels = function (...args) { window.gl = this; return read.apply(this, args); };
    window.hide = (hidden) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
      document.dispatchEvent(new Event('visibilitychange'));
    };
    /** Waits, a frame of the screen at a time, for what `when` says. */
    window.until = async (when) => { while (!when()) await new Promise((done) => { requestAnimationFrame(done); }); };
    api.clip = (profile, options = {}) => {
      const made = clip(profile, options);
      const record = { effects: profile.effects.map((e) => e.effect), version: options.version ?? 0, settle: options.settle ?? false, guard: options.guard ?? false, frames: [], took: [], began: null, ended: null };
      window.drawn.push(record);
      const { frame, ready } = made;
      made.ready = async (given) => { await ready(given); if (window.waits) await new Promise((done) => { window.waits.push(done); }); };
      made.frame = (image, intensity, overrides, info) => {
        const from = performance.now();
        const until = from + window.slow;
        if (window.loseAt === record.frames.length) {
          window.loseAt = null;
          window.taken = window.gl.getExtension('WEBGL_lose_context');
          window.taken.loseContext();
        }
        const out = frame(image, intensity, overrides, info);
        record.size = [image.width, image.height];
        while (performance.now() < until);
        record.began ??= performance.now();
        record.ended = performance.now();
        record.took.push(record.ended - from);
        record.frames.push([intensity, info.seconds]);
        return out;
      };
      return made;
    };
  });
  return opened;
}

const letters = (page) => page.locator('#pick-clips button');
/** Waits for a question, and fails at once with the page's own words where it stopped instead. */
async function question(page) {
  await page.waitForFunction(() => !document.getElementById('pick').hidden || document.getElementById('status').dataset.state === 'failed');
  assert.equal(await page.locator('#pick').isVisible(), true, await page.locator('#status').innerText());
}
const ended = (page, n) => page.waitForFunction((k) => document.getElementById('pick-clips').children[k]?.classList.contains('played'), n);
async function begin(page, { rows = [0], how = 'as-made' } = {}) {
  await page.locator(how === 'reduced' ? '#flash-reduced' : '#flash-as-made').check();
  for (const n of rows) await choose(page, n, 'read-or-watched');
  await page.locator('#begin').click();
}
/** Watches every clip of the question on show, and holds that no answer is open before the last has ended. */
async function watchAll(page, look = null) {
  await question(page);
  const count = await letters(page).count();
  for (let k = 0; k < count; k++) {
    assert.equal(await page.locator('#pick-this').isDisabled(), true, `no answer before clip ${k + 1} of ${count} has been seen`);
    assert.equal(await page.locator('#pick-none').isDisabled(), true);
    if (k) await letters(page).nth(k).tap();
    await ended(page, k);
    if (look) await look();
  }
  return count;
}
const pick = async (page, n) => {
  await letters(page).nth(n).tap();
  await page.locator('#pick-this').tap();
  await page.locator('#pick-next').tap();
};

test('a sitting of two substances: five clips at their own levels with the eyes open, then the one chosen at three', async () => {
  const { context, page, seen, look } = await open();
  try {
    assert.equal(await page.locator('#notice').isVisible(), true);
    await begin(page, { rows: [0, 1] });
    await question(page);
    assert.equal(await page.locator('#notice').isVisible(), false, 'the opening paragraph gives way while a question is open');
    assert.equal(await page.locator('#pick-about').innerText(), 'Every clip is an approximation, and none is right.');
    assert.equal(await watchAll(page, look), 5);
    assert.match(await page.locator('#pick-question').innerText(), /^Which of the five is closest to what you remember or know of the first test substance\?$/);
    const parity = await page.evaluate(() => window.drawn.splice(0, window.drawn.length - 5).length); // what was drawn before a clip is the parity frame's
    assert.ok(parity <= 1);
    // A clip that is not the substance's own draft, so that a second question about the own draft is told from one about the clip chosen.
    const n = await page.evaluate(() => window.drawn.slice(-5).findIndex((d, k) => k > 0 && d.effects[0] !== 'brightness-alteration'));
    await pick(page, n);
    assert.equal(await watchAll(page, look), 3);
    await pick(page, 0);
    await page.locator('#comment').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#notice').isVisible(), true, 'and comes back after it');
    await comment(page, 'a word');
    await page.locator('#between-start').click();
    assert.equal(await watchAll(page), 5);
    await page.locator('#pick-none').tap();
    await page.locator('#pick-next').tap();
    await comment(page);
    await page.locator('#done').waitFor({ state: 'visible' });
    const { name, data } = await saveFile(page);
    checkSeen(seen, name);
    for (const text of [...seen.texts, await pageText(page)]) assert.doesNotMatch(text, /together|first-3|\bs[1-5]\b|"room"|brightness|haze|0\.75/i, 'the page names no side, scene, level or effect');
    assert.deepEqual(Object.keys(data).sort(), [...FILE_FIELDS].sort());
    assert.equal(data.format, 3);
    assert.match(data.code.sha256, /^[0-9a-f]{64}$/);
    assert.deepEqual(data.shown_size, [358, 201]);
    const [one, two] = data.sets;
    assert.deepEqual(Object.keys(one), ['set', 'set_sha256', 'basis', 'order_seed', 'parity', 'picks', 'comment']);
    assert.equal(one.set_sha256, sha(FIRST.bytes));
    const [which, strength] = one.picks;
    assert.deepEqual(which.clips.map((c) => c.side).sort(), ['s1', 's2', 's3', 's4', 's5']);
    for (const clip of which.clips) assert.equal(clip.intensity, FIRST.set.sides[clip.side].intensity, `${clip.side} at the level its slider opens at`);
    assert.equal(new Set(which.clips.map((c) => c.version)).size, 5, 'each clip has a version of its own');
    assert.equal(which.answer, 'ABCDE'[n]);
    assert.equal(strength.place, which.place);
    for (const clip of strength.clips) assert.deepEqual([clip.side, clip.version], [which.clips[n].side, which.clips[n].version], 'the second question shows the clip that was chosen');
    assert.deepEqual(strength.clips.map((c) => c.intensity).sort(), [0.5, 0.75, 1]);
    assert.deepEqual(two.picks.map((p) => [p.question, p.answer]), [['which', 'none']], 'none of them ends the substance');
    // What the file says is what the page drew, replays included.
    const drawn = (await page.evaluate(() => window.drawn)).filter((d) => d.frames.length > 1);
    for (const clip of [...which.clips, ...strength.clips]) {
      const found = drawn.filter((d) => d.version === clip.version && d.frames[0][0] === clip.intensity);
      assert.ok(found.length >= clip.plays, `${clip.side} at ${clip.intensity} was drawn`);
      for (const d of found) assert.deepEqual(d.size, [640, 360], 'at the size the main page draws its scenes');
      for (const d of found) assert.deepEqual([d.effects, d.settle, d.guard], [[EFFECTS[FIRST.set.sides[clip.side].profile].effect], true, false], 'the side as the main page plays it, with no blinks');
      assert.ok(clip.rate > 0 && clip.rate <= 1 && clip.counted >= 0 && clip.damped === false);
    }
  } finally {
    await context.close();
  }
});

test('a device too slow for every frame passes frames over, so a clip keeps its length', async () => {
  const { context, page } = await open();
  try {
    await page.evaluate(() => { window.slow = 200; });
    await begin(page);
    await question(page);
    await ended(page, 0);
    const clip = (await page.evaluate(() => window.drawn)).at(-1);
    // Every frame would take 4.8 seconds at least. The last frame begins within the second, so it ends 1 frame's time after it at most.
    const longest = Math.max(...clip.took);
    assert.ok(longest >= 200 && clip.ended - clip.began < 1000 + Math.max(500, longest + 100), `a clip of one second took ${clip.ended - clip.began} ms, its longest frame ${longest}`);
    assert.ok(clip.frames.length >= 2 && clip.frames.length <= 7, `${clip.frames.length} frames`);
  } finally {
    await context.close();
  }
});

test('a clip whose page is hidden stops and is not counted as seen, one pressed while it is hidden does not begin, and one left for another has not ended', async () => {
  const { context, page } = await open();
  try {
    await begin(page, { how: 'reduced' });
    await question(page);
    const guard = await page.evaluate(async () => {
      await window.until(() => window.drawn.at(-1).frames.length > 1 && window.drawn.at(-1).settle);
      window.hide(true);
      return window.drawn.at(-1).guard;
    });
    assert.equal(guard, true, '"Reduce flashing" plays the clip through the guard');
    assert.match(await page.locator('#pick-note').innerText(), /stopped/);
    const made = await page.evaluate(() => window.drawn.length);
    await page.waitForTimeout(1500);
    assert.equal(await page.locator('#pick-clips .played').count(), 0);
    await letters(page).nth(3).tap(); // a page that is hidden draws nothing, and the clock would run on
    assert.match(await page.locator('#pick-note').innerText(), /stopped/);
    await page.evaluate(() => window.hide(false));
    await page.waitForTimeout(1500);
    assert.equal(await page.evaluate(() => window.drawn.length), made, 'nothing began while the page was hidden');
    assert.equal(await page.locator('#pick-clips .played').count(), 0);
    await page.evaluate(async () => {
      const buttons = document.getElementById('pick-clips').children;
      const before = window.drawn.length;
      buttons[1].click();
      await window.until(() => window.drawn.length > before && window.drawn.at(-1).frames.length > 1);
      buttons[2].click();
    });
    await ended(page, 2);
    assert.deepEqual(await page.locator('#pick-clips .played').allInnerTexts(), ['C']);
  } finally {
    await context.close();
  }
});

/** Whether the canvas a rater looks at holds nothing. */
const blank = (page) => page.evaluate(() => {
  const view = document.getElementById('pick-view');
  return view.getContext('2d').getImageData(0, 0, view.width, view.height).data.every((v) => v === 0);
});

test('no frame is drawn before the clip\'s pictures have come, and nothing of the clip before it is on show', async () => {
  const { context, page } = await open();
  try {
    await begin(page);
    await question(page);
    await ended(page, 0);
    assert.equal(await blank(page), false);
    await page.evaluate(() => { window.waits = []; });
    await letters(page).nth(1).tap();
    await page.waitForFunction(() => window.waits.length === 1 || window.drawn.at(-1).frames.length > 0);
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => window.drawn.at(-1).frames.length), 0, 'the clip waits');
    assert.equal(await blank(page), true, 'clip A is not on show under the letter B');
    assert.match(await page.locator('#pick-note').innerText(), /Getting the clip ready/);
    // Another letter pressed meanwhile is the one that plays: the first, once its pictures have come, does not.
    await letters(page).nth(2).tap();
    await page.waitForFunction(() => window.waits.length === 2);
    await page.evaluate(() => { for (const come of window.waits) come(); });
    await ended(page, 2);
    assert.deepEqual(await page.locator('#pick-clips .played').allInnerTexts(), ['A', 'C']);
    assert.equal(await page.evaluate(() => window.drawn.at(-2).frames.length), 0);
  } finally {
    await context.close();
  }
});

test('graphics lost in the middle of a clip: it has not ended, it begins again once they are back, and it can be played again', async () => {
  const { context, page } = await open();
  try {
    await page.evaluate(() => { window.loseAt = 2; });
    await begin(page);
    await question(page);
    await page.waitForFunction(() => /took the graphics back/.test(document.getElementById('pick-note').textContent));
    assert.equal(await page.locator('#pick-clips .played').count(), 0, 'the clip has not ended');
    assert.equal(await page.locator('#status').getAttribute('data-state'), 'ready');
    await page.evaluate(() => window.taken.restoreContext());
    await ended(page, 0);
    const again = (await page.evaluate(() => window.drawn)).at(-1);
    assert.equal(again.frames[0][1], 0, 'from its first frame');
    assert.ok(again.frames.length > 1 && again.frames.at(-1)[1] > 0.4);
    // And the letter pressed again plays it once more.
    const before = await page.evaluate(() => window.drawn.length);
    await letters(page).nth(0).tap();
    await page.waitForFunction((n) => window.drawn.length > n && /ended/.test(document.getElementById('pick-note').textContent), before);
    assert.equal(await page.locator('#pick-clips .played').count(), 1);
  } finally {
    await context.close();
  }
});

test('graphics lost for good at the second question: the sitting ends, says why, and the first answer is in the file', async () => {
  const { context, page } = await open();
  try {
    await begin(page, { rows: [0, 1] });
    await watchAll(page);
    await letters(page).nth(0).tap();
    await page.locator('#pick-this').tap();
    await page.evaluate(() => {
      const later = window.setTimeout.bind(window);
      window.setTimeout = (call, ms, ...rest) => later(call, ms === 3000 ? 20 : ms, ...rest); // the page's waits for the graphics
      const read = WebGL2RenderingContext.prototype.readPixels;
      WebGL2RenderingContext.prototype.readPixels = function (...args) { this.getExtension('WEBGL_lose_context')?.loseContext(); return read.apply(this, args); };
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === 'webgl2' ? null : get.call(this, kind, ...rest); };
    });
    await page.locator('#pick-next').tap();
    await page.locator('#done').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#ended-early').isVisible(), true);
    assert.equal(await page.locator('#pick').isVisible(), false);
    const { data } = await saveFile(page);
    assert.deepEqual(data.sets.map((one) => one.basis), ['read-or-watched', 'not-reached']);
    assert.deepEqual(data.sets[0].picks.map((one) => [one.question, one.answer]), [['which', 'A']]);
  } finally {
    await context.close();
  }
});

for (const given of ['yes', 'no', null]) {
  test(`the answer to "have you used the main page before", ${given ?? 'left open'}, reaches the file`, async () => {
    const { context, page } = await open({ sets: [pickSet('short-3', 'the first test substance', 'one', { frames: 6 })] });
    try {
      if (given) await page.locator(`label[for="seen-${given}"]`).tap();
      await begin(page);
      await watchAll(page);
      await page.locator('#pick-none').tap();
      assert.match(await page.locator('#pick-note').innerText(), /You chose "None of them"/, 'the rater reads what they chose');
      await page.locator('#pick-next').tap();
      await comment(page);
      const { data } = await saveFile(page);
      assert.equal(data.seen_page, given);
    } finally {
      await context.close();
    }
  });
}

test('the order, the scene and the versions are drawn from the order seed: every side comes first, and both scenes are used', async () => {
  const { context, page } = await open();
  try {
    const got = await page.evaluate(async (set) => {
      const { firstQuestion, secondQuestion, mulberry32 } = await import(new URL('rate.js', location.href).href);
      const firsts = {}; const places = {}; const levels = {}; let high = 0;
      for (let seed = 0; seed < 2000; seed++) {
        const next = mulberry32(seed);
        const q = firstQuestion(next, set);
        firsts[q.clips[0].side] = (firsts[q.clips[0].side] ?? 0) + 1;
        places[q.place] = (places[q.place] ?? 0) + 1;
        high = Math.max(high, ...q.clips.map((c) => c.version));
        const two = secondQuestion(next, set, q, q.clips[0]);
        levels[two.clips[0].intensity] = (levels[two.clips[0].intensity] ?? 0) + 1;
      }
      const again = [7, 7].map((seed) => JSON.stringify(firstQuestion(mulberry32(seed), set)));
      return { firsts, places, levels, high, same: again[0] === again[1] };
    }, FIRST.set);
    for (const n of Object.values(got.firsts)) assert.ok(Math.abs(n - 400) < 90, JSON.stringify(got.firsts));
    assert.equal(Object.keys(got.firsts).length, 5);
    for (const n of Object.values(got.places)) assert.ok(Math.abs(n - 1000) < 120, JSON.stringify(got.places));
    assert.equal(Object.keys(got.places).length, 2);
    for (const n of Object.values(got.levels)) assert.ok(Math.abs(n - 667) < 110, JSON.stringify(got.levels));
    assert.ok(got.high > 2 ** 30 && got.high < 2 ** 31);
    assert.equal(got.same, true, 'the same seed gives the same question');
  } finally {
    await context.close();
  }
});

test('every substance is skipped until the rater says otherwise', async () => {
  const { context, page } = await open();
  try {
    await page.locator('#flash-as-made').check();
    assert.equal(await page.locator('#basis-0-skipped').isChecked(), true);
    assert.equal(await page.locator('#begin').isDisabled(), true);
    await choose(page, 1, 'rather-not-say');
    assert.equal(await page.locator('#begin').isDisabled(), false);
  } finally {
    await context.close();
  }
});

for (const [what, address] of [['a copy of a profile', '**/rate/sets/together/three.json'], ['a scene', '**/scenes/room.jpg']]) {
  test(`a set is refused when ${what} has changed by one byte`, async () => {
    const { context, page } = await open();
    try {
      await page.route(address, async (route) => {
        const body = address.includes('three') ? PROFILES.three : fs.readFileSync(path.join(WEB, 'scenes/room.jpg'));
        await route.fulfill({ body: Buffer.concat([body, Buffer.from(' ')]) });
      });
      const words = await page.evaluate(async () => {
        const { loadSet } = await import('./lib/sitting.js');
        try { await loadSet('rate/sets/first-3.json'); return null; } catch (error) { return error.message; }
      });
      assert.match(words, /must be made again/);
      assert.doesNotMatch(words, /three|room/);
    } finally {
      await context.close();
    }
  });
}
