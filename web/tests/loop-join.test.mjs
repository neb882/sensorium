// FX-100: the picture goes by the course's clock. The page opens on a scene of 10 seconds that plays three times under a course of
// 30, and a loop is no break: one session draws the 30 seconds and a new one is made as the course starts again; the lids are shut
// for as long as the drafts' own blinks say, inside the stretches the closed sound is heard in; and at second 10 the picture changes
// no more than it does from any frame to the next, for ketamine, the deliriants and DMT behind the lids and for LSD with "Close
// your eyes" pressed. What a visitor does still begins a new session, at the right second of the course: a move of the position, another
// version, a Compare let go over the loop; and a pause does not. The flash guard and the settle go by the same clock.
//
// The page is driven as a visitor opens it, with a clock of the test's own (`ownClock`): the page's time stands until the test moves
// it, so that a slow machine draws every frame it is asked for. Before each frame that is drawn the test waits until nothing the
// page has asked for is still on its way. Where only the seconds and the values are what is asked, the frames are written down and
// not drawn (`drawing` false), and so are the first 9 seconds before the loops that are looked at. Nothing here is shown to a person.
//
// Broken to prove it (docs/reports/FX-100.md): with `renderClipFrame` told the video's own second, as before, every test here fails.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { parsed, rawDraft } from './scenetools.mjs';
import { blinkSpans } from '../lib/sound/render.js';

const FPS = 24;
const LOOP = 10 * FPS; // the opening scene's frames
const COURSE = 3 * LOOP;
const INTENSITY = { psilocybin: 0.5, lsd: 0.5, dmt: 0.95, ketamine: 0.7, deliriants: 0.7 }; // what the list opens each draft on

let site, browser;
before(async () => { site = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); await site?.close(); });

/** An init script: the page's clock stands and its animation frames wait, once `held`, until the test moves them on. */
function ownClock() {
  const real = { ask: window.requestAnimationFrame.bind(window), cancel: window.cancelAnimationFrame.bind(window), fetch: window.fetch.bind(window), bitmap: window.createImageBitmap.bind(window), send: XMLHttpRequest.prototype.send, later: window.setTimeout.bind(window) };
  const clock = { now: 1000, held: false, waiting: [], id: 0, coming: 0, at: 0, base: 0 };
  window.testClock = clock;
  performance.now = () => clock.now;
  window.requestAnimationFrame = (call) => {
    if (!clock.held) return real.ask(() => call(clock.now));
    clock.id -= 1;
    clock.waiting.push([clock.id, call]);
    return clock.id;
  };
  window.cancelAnimationFrame = (id) => { if (id < 0) clock.waiting = clock.waiting.filter(([n]) => n !== id); else real.cancel(id); };
  // What the page has asked for and has not got: files, pictures being decoded, and work it does a turn at a time (`setTimeout` of 0,
  // by which `lib/people.js` makes a person's sheet ready).
  const came = () => real.later(() => { clock.coming -= 1; }, 0);
  window.setTimeout = (call, wait, ...given) => {
    if (wait > 0 || typeof call !== 'function') return real.later(call, wait, ...given);
    clock.coming += 1;
    return real.later(() => { came(); call(...given); }, 0);
  };
  const counted = async (work) => { clock.coming += 1; try { return await work(); } finally { came(); } };
  window.fetch = (...asked) => counted(async () => {
    const answer = await real.fetch(...asked);
    await answer.clone().arrayBuffer().catch(() => {});
    return answer;
  });
  window.createImageBitmap = (...asked) => counted(() => real.bitmap(...asked));
  XMLHttpRequest.prototype.send = function send(...asked) {
    clock.coming += 1;
    this.addEventListener('loadend', came);
    return real.send.apply(this, asked);
  };
  /** Resolves once nothing has been on its way for five looks in a row. */
  clock.quiet = async () => {
    for (let calm = 0; calm < 5;) {
      await new Promise((next) => { real.later(next, 2); });
      calm = clock.coming ? 0 : calm + 1;
    }
  };
  // `n` frames of the scene go by, and what waited for an animation frame runs once. A frame is a hundredth of a millisecond over, so
  // that none falls short by rounding, from a play or a move in the middle too: 7 milliseconds in the 30 seconds.
  clock.step = (n) => {
    clock.at += n;
    clock.now = clock.base + clock.at * (1000 / 24 + 0.01);
    const calls = clock.waiting;
    clock.waiting = [];
    for (const [, call] of calls) call(clock.now);
  };
}

/** The page as a visitor opens it, on `draft` at the intensity the list opens it on, playing, its clock held at the scene's first frame. */
async function opening(draft, version = 0, { drawing = true } = {}) {
  const opened = await openPage(browser, site, { course: null, start: null, flashing: 'made', tune: false, version, init: ownClock });
  const { page } = opened;
  page.setDefaultTimeout(120000);
  await ready(page);
  await page.locator('#test-video-note').waitFor({ state: 'visible' });
  await page.waitForFunction(() => document.getElementById('play').textContent === 'Pause');
  // Every frame handed to a session, as the page hands it: `window.told`.
  await page.evaluate(async (drawing) => {
    const { Session } = await import(new URL('./lib/render.js', location.href));
    // Nor is the scene's own picture made for a frame that is not drawn: the last one made stands for it.
    const { FrameMaker } = await import(new URL('./lib/test-clip.js', location.href));
    const { bytes } = FrameMaker.prototype;
    FrameMaker.prototype.bytes = function made(i) { return window.drawing ? bytes.call(this, i) : this.kept.data; };
    const { frame } = Session.prototype;
    const seen = new Map(); // each session and its number
    window.told = [];
    window.drawing = drawing;
    Session.prototype.frame = function told(image, values, info, options) {
      const place = this.effects.findIndex((effect) => effect.name === 'blinks');
      const { shut } = this.instances[place].shutOf(values[place], info);
      const nothing = () => ({ w: 0, moved: { x: 0, y: 0, speed: 0, cut: window.cutAt === window.testClock.at }, blocks: { input: new Float64Array(576), output: new Float64Array(576) } });
      const out = window.drawing ? frame.call(this, image, values, info, options) : nothing();
      window.told.push({ at: window.testClock.at, index: info.index, seconds: info.seconds, repeat: info.repeat, shut, w: out.w, made: !seen.has(this), session: seen.get(this) ?? seen.size, values: values.map((value) => ({ ...value })) });
      if (!seen.has(this)) seen.set(this, seen.size);
      return out;
    };
  }, drawing);
  const chip = page.locator(`#substances [data-profile="${draft}-draft"]`);
  await chip.click();
  await page.waitForFunction((name) => document.querySelector(`#substances [data-profile="${name}-draft"]`).getAttribute('aria-pressed') === 'true' && document.getElementById('profile-list').value === `${name}-draft`, draft);
  await page.evaluate(() => window.testClock.quiet()); // the draft's file is fetched at the press
  await page.waitForFunction((value) => document.getElementById('intensity').value === value, String(INTENSITY[draft])); // its own, once it is read
  // The course as the two lists give it, a third up and a third down from the scene's start: what a choice in "Come up" gives.
  await page.evaluate(() => { document.getElementById('rise').dispatchEvent(new Event('change', { bubbles: true })); });
  const { span, lap } = await page.evaluate(() => window.sensorium.courseState());
  assert.deepEqual([span.rise, span.fall, span.length, lap], [10, 10, 30, 0]);
  await page.evaluate(async () => {
    const clock = window.testClock;
    await clock.quiet();
    clock.held = true;
    await new Promise((next) => { setTimeout(next, 200); }); // the animation frames asked for before
    clock.base = clock.now;
  });
  return opened;
}

/**
 * Goes on to frame `to` of the visit, `stride` frames at a time, waiting before each for what is on its way. Returns for each step the
 * last frame told, and with `change` the mean change of the canvas from the step before, at 320 by 180 in levels of 255.
 */
const go = (page, to, { stride = 1, change = false, wait = true } = {}) => page.evaluate(async ({ to, stride, change, wait }) => {
  const clock = window.testClock;
  const small = new OffscreenCanvas(320, 180).getContext('2d', { willReadFrequently: true });
  const rows = [];
  let last = null;
  while (clock.at < to) {
    if (wait) await clock.quiet();
    clock.step(Math.min(stride, to - clock.at));
    const row = { ...window.told.at(-1), at: clock.at };
    if (change) {
      small.drawImage(document.getElementById('picture'), 0, 0, 320, 180);
      const now = small.getImageData(0, 0, 320, 180).data;
      if (last) row.change = now.reduce((sum, v, i) => (i % 4 === 3 ? sum : sum + Math.abs(v - last[i])), 0) / (320 * 180 * 3);
      last = now;
    }
    rows.push(row);
  }
  return rows;
}, { to, stride, change, wait });

/** Goes on to second 9 with nothing drawn, and draws from there: the loop is at second 10, and a frame of a draft takes seconds on a slow machine. */
async function near(page) {
  await go(page, 9 * FPS, { stride: 5, wait: false });
  await page.evaluate(() => { window.drawing = true; });
}

const told = (page) => page.evaluate(() => window.told);
const press = (page, id) => page.evaluate((name) => document.getElementById(name).click(), id);

async function withDraft(draft, version, options, body) {
  const opened = await opening(draft, version, options);
  try {
    await body(opened.page);
    assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
  } finally {
    await opened.page.close();
  }
}

// The seconds the lids are wholly shut in the 30, at versions 0, 1 and 2, by the drafts' own blinks (docs/work-orders/FX-100).
const SHUT = {
  psilocybin: [3.0, 3.0, 0.0],
  lsd: [2.2, 5.3, 2.8],
  dmt: [5.9, 4.7, 5.9],
  ketamine: [9.2, 5.7, 4.6],
  deliriants: [5.1, 5.1, 5.1],
};

for (const [draft, seconds] of Object.entries(SHUT)) {
  test(`${draft}: one session draws the 30 seconds and the next begins as the course does; the lids are shut for the seconds of its own blinks, where its closed sound is heard`, { timeout: 300000 }, async () => {
    const profile = parsed(rawDraft(draft));
    for (const [version, shutFor] of seconds.entries()) {
      await withDraft(draft, version, { drawing: false }, async (page) => {
        await go(page, COURSE + 1, { wait: false });
        const all = await told(page);
        const what = `${draft} at version ${version}`;
        assert.deepEqual(all.filter((frame) => frame.made && frame.at > 1).map((frame) => frame.at), [COURSE], `${what}: a session is made as the course starts again, and at no loop`);
        const run = all.filter((frame) => frame.at > 0 && frame.at < COURSE);
        // Not the sessions made by second 0: where the draft's file is slow to come, the draft the page opened on is drawn there first.
        assert.equal(new Set(run.map((frame) => frame.session)).size, 1, `${what}: one session draws every frame before that`);
        assert.equal(run.length, COURSE - 1, `${what}: every frame is told once`);
        run.forEach((frame, k) => {
          assert.ok(Math.abs(frame.seconds - frame.at / FPS) < 1e-9, `${what}: frame ${frame.at} is told second ${frame.seconds}`);
          if (k) assert.equal(frame.index, run[k - 1].index + 1, `${what}: the numbers of the frames run on at frame ${frame.at}`);
        });
        const shut = run.filter((frame) => frame.shut > 0.999);
        console.log(`# ${what}: shut for ${(shut.length / FPS).toFixed(2)} s`);
        assert.ok(Math.abs(shut.length / FPS - shutFor) <= 0.1, `${what}: the lids are wholly shut for ${shut.length / FPS} seconds, not ${shutFor}`);
        const rate = 1000;
        const spans = blinkSpans(profile, INTENSITY[draft], (COURSE / FPS) * rate, rate, { rise: 10, fall: 10, comedown: profile.comedown ?? null, comeup: profile.comeup ?? null, version });
        for (const { seconds: at } of shut) assert.ok(spans.some(({ first, last }) => at >= first / rate && at <= last / rate), `${what}: at second ${at} the lids are shut and the closed sound is not heard`);
      });
    }
  });
}

/** The picture's change at the loop's first frame, against the two frames before it and the two after. */
async function join(page, what) {
  await go(page, LOOP - 4, { stride: 5 }); // six frames come to a hair over the quarter of a second that the follow takes as one run
  const rows = await go(page, LOOP + 2, { change: true });
  const at = (k) => rows.find((row) => row.at === LOOP + k);
  const beside = [-2, -1, 1, 2].map((k) => at(k).change);
  console.log(`# ${what}: ${at(0).change.toFixed(2)} levels at the loop, ${beside.map((v) => v.toFixed(2)).join(', ')} beside it`);
  assert.ok(at(0).w > 0.5, `${what}: the closed picture is what is seen at the loop (${at(0).w})`);
  assert.ok(Math.min(...beside) > 0, `${what}: the picture moves`);
  assert.ok(at(0).change <= 1.2 * Math.max(...beside), `${what}: the picture jumps at the loop: ${at(0).change} levels, beside ${beside}`);
}

for (const draft of ['ketamine', 'deliriants', 'dmt']) {
  test(`${draft}: behind the lids the picture goes on over the loop at second 10`, { timeout: 400000 }, async () => {
    await withDraft(draft, 0, { drawing: false }, async (page) => {
      await near(page);
      await join(page, draft);
    });
  });
}

test('LSD with "Close your eyes" pressed at second 8.5: the picture goes on over the loop', { timeout: 300000 }, async () => {
  await withDraft('lsd', 0, { drawing: false }, async (page) => {
    await go(page, 8.5 * FPS, { stride: 5, wait: false });
    await press(page, 'closed-eyes');
    await near(page);
    await join(page, 'LSD, the button');
  });
});

test('in the second loop a move of the position, another version and a Compare let go each begin a new session at their second of the course, and a pause does not', { timeout: 300000 }, async () => {
  await withDraft('deliriants', 0, { drawing: false }, async (page) => {
    const last = async () => (await told(page)).at(-1);
    const moveTo = async (seconds) => {
      const before = (await told(page)).length;
      await page.evaluate((value) => {
        const slider = document.getElementById('position');
        slider.value = String(value);
        slider.dispatchEvent(new Event('input', { bubbles: true }));
        slider.dispatchEvent(new Event('change', { bubbles: true }));
      }, seconds);
      await page.waitForTimeout(50); // the clip says `seeked` in a task of its own
      await go(page, (await page.evaluate(() => window.testClock.at)) + 1);
      return (await told(page)).slice(before);
    };
    await go(page, LOOP + FPS, { stride: 5, wait: false });
    assert.ok((await last()).shut > 0.999 && !(await last()).made, 'at second 11 the lids are shut, in the session the visit began with');

    // A move lands in the loop the video is in, in a new session. The clock has gone on by one frame since.
    for (const [to, second, shut] of [[5, 15, false], [1, 11, true]]) {
      const [first] = await moveTo(to);
      assert.ok(first.made && first.index === 0, `a move to ${to} begins a new session`);
      assert.ok(first.seconds >= second - 1e-9 && first.seconds <= second + 1.01 / FPS, `a move to ${to} is drawn at second ${first.seconds} of the course`);
      assert.equal(first.shut > 0.999, shut, `with the eyes ${shut ? 'shut' : 'open'}`);
    }

    // Paused and played on, the frame is drawn again as itself and the next follows it.
    const here = await last();
    await press(page, 'play');
    await go(page, (await page.evaluate(() => window.testClock.at)) + 3, { wait: false });
    const paused = await last();
    assert.deepEqual([paused.repeat, paused.made, paused.index, paused.seconds], [true, false, here.index, here.seconds], 'a pause draws the frame on show again');
    await press(page, 'play');
    await go(page, (await page.evaluate(() => window.testClock.at)) + 1, { wait: false });
    const on = await last();
    assert.deepEqual([on.repeat, on.made, on.index], [false, false, here.index + 1], 'and play goes on in the same session');
    assert.ok(Math.abs(on.seconds - here.seconds - 1 / FPS) < 1e-9, `by one frame: ${here.seconds} and ${on.seconds}`);

    await press(page, 'another');
    await go(page, (await page.evaluate(() => window.testClock.at)) + 1, { wait: false });
    const other = await last();
    assert.ok(other.made && other.index === 0, 'another version begins a new session');
    assert.ok(Math.abs(other.seconds - on.seconds - 1 / FPS) < 1e-9, `at the second the course was at: ${other.seconds}`);
  });
  await withDraft('deliriants', 0, { drawing: false }, async (page) => {
    // Held from second 9.5 to 19.5: over a loop, to the very frame of the video it was pressed at.
    await go(page, 9.5 * FPS, { stride: 5, wait: false });
    const before = (await told(page)).length;
    const compare = (kind) => page.evaluate((type) => document.getElementById('compare').dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1 })), kind);
    await compare('pointerdown');
    await go(page, 19.5 * FPS, { stride: 5, wait: false });
    assert.equal((await told(page)).length, before, 'while Compare is held nothing is drawn through the effects');
    await compare('pointerup');
    const after = (await told(page)).slice(before);
    assert.equal(after.length, 1);
    assert.ok(after[0].made && Math.abs(after[0].seconds - 19.5) < 1e-9, `let go it is a new session at second 19.5 of the course: ${JSON.stringify(after[0])}`);
  });
});

test('the flash guard and the settle of a view at rest go by the course too: neither stands still after a loop', { timeout: 300000 }, async () => {
  await withDraft('psilocybin', 0, { drawing: false }, async (page) => {
    // A cut that the follow is said to have seen in the second loop knocks the view back: the frame after it is drawn weaker.
    const cut = LOOP + 5;
    await page.evaluate(async (at) => {
      window.cutAt = at;
      const { Guard } = await import(new URL('./lib/guard.js', location.href));
      window.clocks = [];
      for (const name of ['begin', 'finish']) {
        const own = Guard.prototype[name];
        Guard.prototype[name] = function guarded(...given) {
          window.clocks.push([name, given[name === 'begin' ? 0 : 1]]);
          return own.apply(this, given);
        };
      }
    }, cut);
    await go(page, LOOP + 10, { wait: false });
    const all = (await told(page)).filter((frame) => frame.at > 0);
    const clocks = await page.evaluate(() => window.clocks);
    for (const name of ['begin', 'finish']) {
      const given = clocks.filter(([which]) => which === name).map(([, seconds]) => seconds);
      assert.equal(given.length, all.length);
      all.forEach((frame, k) => assert.ok(Math.abs(given[k] - frame.at / FPS) < 1e-9, `the guard's ${name} is given second ${given[k]} at second ${frame.at / FPS} of the course`));
    }
    // Of the open list's values, those that held still over the frame before: how far the one that falls most does.
    const at = (n) => all.find((frame) => frame.at === n).values;
    const [before, here, next] = [at(cut - 1), at(cut), at(cut + 1)];
    const falls = here.flatMap((value, i) => Object.keys(value).filter((key) => value[key] > 1e-3 && Math.abs(value[key] / before[i][key] - 1) < 0.02).map((key) => 1 - next[i][key] / value[key]));
    assert.ok(Math.max(...falls) > 0.1, `the view is knocked back by a cut in the second loop (${Math.max(...falls)})`);
  });
});
