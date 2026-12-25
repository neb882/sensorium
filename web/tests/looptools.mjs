// What the tests of the course's clock share (FX-100): the page as a visitor opens it, driven with a clock of the test's own
// (`ownClock`): the page's time stands until the test moves it, so that a slow machine draws every frame it is asked for. Before each
// frame that is drawn the test waits until nothing the page has asked for is still on its way. Where only the seconds and the
// values are asked about, the frames are written down and not drawn (`drawing` false). Used by loop-join.test.mjs and press-lids.test.mjs.
import assert from 'node:assert/strict';
import { openPage } from './support.mjs';
import { ready, openingVideo } from './pagetools.mjs';

export const FPS = 24;
export const LOOP = 10 * FPS; // the opening scene's frames
export const COURSE = 3 * LOOP;
export const INTENSITY = { psilocybin: 0.5, lsd: 0.5, dmt: 0.95, ketamine: 0.7, deliriants: 0.7 }; // what the list opens each draft on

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

/** From here on every sound asked of the worker is in `window.askedSound`, and every frame handed to a session, as the page hands it, in `window.told`; drawn too, or only written down. */
export const tellFrames = (page, drawing) => page.evaluate(async (drawing) => {
    const { Session } = await import(new URL('./lib/render.js', location.href));
    // Nor is the scene's own picture made for a frame that is not drawn: the last one made stands for it.
    const { FrameMaker } = await import(new URL('./lib/test-clip.js', location.href));
    const { bytes } = FrameMaker.prototype;
    FrameMaker.prototype.bytes = function made(i) { return window.drawing ? bytes.call(this, i) : this.kept.data; };
    window.askedSound = [];
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function message(data, ...rest) {
      if (data.type === 'render') window.askedSound.push({ rise: data.rise, fall: data.fall, start: data.start, held: data.held, loops: data.loops, pictureFixed: data.pictureFixed });
      return post.call(this, data, ...rest);
    };
    const { frame } = Session.prototype;
    const seen = new Map(); // each session and its number
    window.told = [];
    window.drawing = drawing;
    Session.prototype.frame = function told(image, values, info, options) {
      const place = this.effects.findIndex((effect) => effect.name === 'blinks');
      const { shut } = this.instances[place].shutOf(values[place], info);
      const lingers = this.instances[place].view(values[place], info, this.closed?.linger ?? 0).a !== undefined; // the closed picture shows through as the lids open
      const shuts = this.instances[place].shutsOf(values[place], info, -1e9, info.seconds + 60); // what the effects are told of the lids
      const nothing = () => ({ w: 0, moved: { x: 0, y: 0, speed: 0, cut: window.cutAt !== undefined && window.cutAt === window.testClock.at }, blocks: { input: new Float64Array(576), output: new Float64Array(576) } });
      const out = window.drawing ? frame.call(this, image, values, info, options) : nothing();
      const c = window.sensorium.courseState();
      window.told.push({ track: c.lap * (c.span.length / c.loops || 10) + c.seconds, asked: window.askedSound.length, at: window.testClock?.at, index: info.index, seconds: info.seconds, repeat: info.repeat, shut, lingers, shuts, w: out.w, made: !seen.has(this), session: seen.get(this) ?? seen.size, values: values.map((value) => ({ ...value })) });
      if (!seen.has(this)) seen.set(this, seen.size);
      return out;
    };
  }, drawing);

/** The page as a visitor opens it, on `draft` at the intensity the list opens it on, playing, its clock held at the scene's first frame. */
async function opening(browser, site, draft, version = 0, { drawing = true } = {}) {
  const opened = await openPage(browser, site, { course: null, start: null, flashing: 'made', tune: false, version, init: ownClock });
  const { page } = opened;
  page.setDefaultTimeout(120000);
  await ready(page);
  await openingVideo(page);
  await page.waitForFunction(() => document.getElementById('play').textContent === 'Pause');
  await tellFrames(page, drawing);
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
export const go = (page, to, { stride = 1, change = false, wait = true } = {}) => page.evaluate(async ({ to, stride, change, wait }) => {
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

export const told = (page) => page.evaluate(() => window.told);
export const press = (page, id) => page.evaluate((name) => document.getElementById(name).click(), id);

/** Runs `body` on the page opened on `draft` (`opening`), which must end with no console errors. */
export async function withPage(browser, site, draft, version, options, body) {
  const opened = await opening(browser, site, draft, version, options);
  try {
    await body(opened.page);
    assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
  } finally {
    await opened.page.close();
  }
}
