// PF-05: a press shows. The course starts where the video stands as the visitor chooses something, with a first come-up of 3 seconds,
// whatever second of the video that is; and the sound is made for the same course.
//   - A substance pressed at five places of the course is at a fifth of the intensity set or more on its first frame, and at all of it from
//     2.1 to 18 seconds after, by the video's time. The next round climbs over 10 seconds again, and the length of the come-up changes only
//     as the course starts again.
//   - Over a paused video the press is drawn at the intensity set, with the profile's blinks held open, every byte; "Close your eyes" is
//     heeded; Play does not take it back. A chosen video that was never played is drawn so too, and so is the opening video where the device
//     asks for reduced motion. Behind the flash notice's answer the opening video starts at 0.
//   - A press inside one of the profile's blinks shows no black for 3 seconds.
//   - "Come up" and "Come down" put the plain course back. At intensity 0 the picture is the video's own frame, every byte.
//   - The page asks its sound's worker for the short come-up from the press on, and for the slow one once the two are the same.
//   - The worker (web/lib/sound/worker.js), in node: the track of a course that starts anywhere, before the video's start too, is that of the
//     sound turned to it, turned back and held to the real sound's caps, sample for sample, for the five drafts; and no figure of its caps is
//     over the input's, for a sound that is loud at both ends too. The closed eyes' sound the same.
// The profiles drawn are light, so that they play in software; the drafts are only drawn at 0. Nothing here is shown or played to a person.
//
// Broken to prove it: docs/reports/PF-05.md has each line.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ONE_STEP, serve, launch, openPage, pressControl, ROOT, WEB } from './support.mjs';
import { ready } from './pagetools.mjs';
import { canvasPixels, loadClip } from './videotools.mjs';
import { encodedClip } from './playtools.mjs';
import { parsed, rawDraft } from './scenetools.mjs';
import { parseProfile } from '../lib/profile.js';
import { caps, guard, toneLevels } from '../lib/sound/guard.js';
import { closedSteps, renderSteps } from '../lib/sound/render.js';
import { sceneSound } from '../lib/sound/scenes.js';

const LIGHT = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));
const TITLES = { psilocybin: 'Psilocybin, a draft.', lsd: 'LSD, a draft.', dmt: 'DMT, a draft.', ketamine: 'Ketamine, a draft.', deliriants: 'Deliriants, a draft.' };
const guessed = { standing: 'guessed', source: 'Chosen for a test.' };
// The view is shut by a blink from second 1 to 7 of the video.
const BLINKING = { ...LIGHT, effects: [...LIGHT.effects, { effect: 'blinks', ...guessed, params: { closed: [[0, 0], [0.1, 1]], every: [[0, 10]], uneven: [[0, 0]], close: [[0, 0.3]], shut: [[0, 5.5]], first: [[0, 1]], lids: [[0, 1]] } }] };
const OPEN = structuredClone(BLINKING);
OPEN.effects[1].params.closed = [[0, 0]];
const SOUNDING = { ...LIGHT, sound: [{ effect: 'pulse', ...guessed, params: { pulse: [[0, 0], [1, 0.5]] } }] };

let site, browser;
before(async () => {
  site = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** The page's clock runs `window.__speed` times as fast from when a test sets it: the test video, and nothing it draws, goes by it. */
function fastClock() {
  const real = performance.now.bind(performance);
  let [speed, from, at] = [1, 0, 0];
  performance.now = () => at + (real() - from) * speed;
  Object.defineProperty(window, '__speed', { set(value) { at = performance.now(); from = real(); speed = value; } });
}

/**
 * A later visit, or a first one with `flashing` null, on the opening video, with the course on as it is by default. Each draft is answered with
 * a light profile under its own name (`profiles`, by the draft's short name), and with itself where `drafts` is true.
 */
async function visit(body, { profiles = {}, drafts = false, flashing = 'made', reduced = false, init = null, memory = { profile: 'psilocybin-draft', intensity: 0.5, byHand: true, rise: 'third', fall: 'third', course: 2 } } = {}) {
  const wrapped = {
    async newPage(options) {
      const page = await browser.newPage(options);
      if (!drafts) {
        await page.route('**/profiles/*-draft.json', (route) => {
          const name = path.basename(new URL(route.request().url()).pathname, '.json');
          return route.fulfill({ json: { ...(profiles[name.replace('-draft', '')] ?? LIGHT), name } });
        });
      }
      if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript(fastClock);
      if (memory) await page.addInitScript((kept) => { if (localStorage.getItem('sensorium.settings') === null) localStorage.setItem('sensorium.settings', JSON.stringify(kept)); }, memory);
      return page;
    },
  };
  const opened = await openPage(wrapped, site, { flashing, tune: false, course: null, start: null, init });
  const { page } = opened;
  page.setDefaultTimeout(ONE_STEP);
  try {
    await ready(page);
    if (flashing && !reduced) await playing(page, true);
    await body(page, opened);
    assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
  } finally {
    await page.close();
  }
}

/** An init script: `window.__asked` keeps each sound the page asks its worker for, and the course's second then. At ask number `__slowAt` the clock is slowed (`fastClock`). */
function spyOnAsks() {
  window.__asked = [];
  const post = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function (message, ...rest) {
    if (message.type === 'render') window.__asked.push({ rise: message.rise, start: message.start, at: window.sensorium.courseState().at });
    if (window.__asked.length === window.__slowAt) window.__speed = 0.001;
    return post.call(this, message, ...rest);
  };
}

const course = (page) => page.evaluate(() => window.sensorium.courseState());
const playing = (page, on) => page.waitForFunction((want) => document.getElementById('play').dataset.playing === want, String(on));
const pressPlay = async (page, on) => { await page.evaluate(() => document.getElementById('play').click()); await playing(page, on); };
const speed = (page, value) => page.evaluate((x) => { window.__speed = x; }, value);
/** Presses a substance's button, and waits until it is in use. */
async function press(page, name) {
  await page.evaluate((profile) => document.querySelector(`#substances [data-profile="${profile}"]`).click(), `${name}-draft`);
  // Its button is marked at the press; its name stands under the controls once its file has been read.
  await page.waitForFunction((profile) => document.getElementById('profile-title').textContent.startsWith(document.querySelector(`#substances [data-profile="${profile}"]`).textContent), `${name}-draft`);
}
const drawnSince = async (page, what) => {
  const before = await page.evaluate(() => Number(document.getElementById('picture').dataset.draws || 0));
  await what();
  await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) > n, before);
  await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
};
/** Past the quarter second in which the eyes shut or open, and until what was asked for by then is drawn: a slow page draws it later than any sleep. */
const pastRamp = async (page) => { await page.waitForTimeout(600); await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); })); };
const moveTo = (page, seconds) => page.locator('#position').evaluate((input, at) => { input.value = String(at); input.dispatchEvent(new Event('input', { bubbles: true })); }, seconds);

/** Notes every frame drawn from now on in `window.__frames`, with the substance in use, the course and how light the picture is. */
const trace = (page) => page.evaluate(() => {
  window.__frames = [];
  const small = new OffscreenCanvas(8, 8).getContext('2d', { willReadFrequently: true });
  let drawn = document.getElementById('picture').dataset.draws;
  const step = () => {
    const canvas = document.getElementById('picture');
    if (canvas.dataset.draws !== drawn) {
      drawn = canvas.dataset.draws;
      small.drawImage(canvas, 0, 0, 8, 8);
      const light = small.getImageData(0, 0, 8, 8).data.reduce((sum, v, k) => sum + (k % 4 === 3 ? 0 : v), 0) / 192;
      const { lap, seconds, at, now, rise } = window.sensorium.courseState();
      window.__frames.push({ on: document.getElementById('profile-title').textContent, clip: lap * 10 + seconds, at, now, rise, light });
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
});

test('a substance pressed at seconds 2, 8, 15, 22 and 28 of the course shows on its first frame and is whole from 2.1 to 18 seconds after; the next round climbs over 10 seconds again', { timeout: 240000 }, async () => {
  await visit(async (page) => {
    await trace(page);
    const names = ['lsd', 'dmt', 'ketamine', 'deliriants', 'psilocybin'];
    const presses = [2, 8, 15, 22, 28];
    for (const [k, at] of presses.entries()) {
      // The plain course again, as the lists give it, and played to the second of the press.
      await page.evaluate(() => { const list = document.getElementById('rise'); list.dispatchEvent(new Event('change', { bubbles: true })); });
      await speed(page, 5);
      await page.waitForFunction((want) => { const c = window.sensorium.courseState(); return !c.quick && c.at >= want && c.at < want + 1.5; }, at, { polling: 'raf' });
      await speed(page, 1);
      await page.evaluate(() => { window.__frames.length = 0; });
      await press(page, names[k]);
      await speed(page, 5);
      const last = k === presses.length - 1;
      await page.waitForFunction((end) => { const c = window.sensorium.courseState(); return end ? !c.quick && c.at > 12 : c.at > 20 && c.quick; }, last, { polling: 'raf' });
      const frames = (await page.evaluate(() => window.__frames.slice())).filter((f) => f.on === TITLES[names[k]]);
      let turns = 0;
      const since = frames.map((f, i) => { if (i && f.clip < frames[i - 1].clip) turns += 30; return f.clip + turns - frames[0].clip; });
      const held = frames.filter((_, i) => since[i] >= 2.1 && since[i] <= 18);
      const lowest = Math.min(...held.map((f) => f.now / 0.5));
      console.log(`# pressed at ${at} s: ${(frames[0].now / 0.5).toFixed(2)} of the intensity on the first frame, the lowest from 2.1 to 18 s ${lowest.toFixed(2)}, over ${held.length} frames`);
      assert.ok(frames[0].now >= 0.2 * 0.5, `the first frame after a press at ${at} s is at ${frames[0].now}`);
      // However few frames a slow machine draws: some at the start of the stretch, in its middle and at its end.
      for (const [a, b] of [[2.1, 7.4], [7.4, 12.7], [12.7, 18]]) assert.ok(since.some((s) => s >= a && s <= b), `no frame was drawn from ${a} to ${b} s after`);
      assert.equal(lowest, 1, `a frame from 2.1 to 18 s after a press at ${at} s is at ${lowest} of the intensity`);
      if (!last) continue;
      const again = frames.findIndex((f, i) => i > 0 && f.at < frames[i - 1].at - 15);
      assert.ok(again > 0, 'the course started again');
      assert.ok(frames.slice(0, again).every((f) => f.rise === 3) && frames.slice(again).every((f) => f.rise === 10), 'its come-up changes as it starts again, and at no other place');
      const up = frames.slice(again).filter((f) => f.at < 10);
      const wanted = (at) => 0.5 * (at / 10) ** 2 * (3 - (2 * at) / 10);
      assert.ok(up.length > 2 && up.every((f) => Math.abs(f.now - wanted(f.at)) < 1e-9), 'each frame of the climb is where the slow one has it');
      assert.ok(frames.at(-1).now === 0.5, 'and whole after it');
    }
  });
});

test('a press over a paused video is drawn at the intensity set with the blinks held open, every byte; "Close your eyes" is heeded; Play and a new round do not take it back at once', { timeout: 120000 }, async () => {
  await visit(async (page) => {
    await pressPlay(page, false);
    await drawnSince(page, () => moveTo(page, 3)); // in the middle of the blink of the profile below
    await drawnSince(page, () => press(page, 'lsd'));
    const { now, seconds, at } = await course(page);
    assert.deepEqual([now, seconds], [0.5, 3]);
    assert.ok(at > 3 && at < 3.2, `just past the come-up: ${at}`);
    assert.equal(await page.locator('#intensity-now').isVisible(), false, 'the number beside Intensity is the one set');
    assert.doesNotMatch(await page.locator('#seeing-line').textContent(), /nothing is changed/);
    const drawn = await canvasPixels(page);
    await drawnSince(page, () => press(page, 'dmt')); // the same profile, whose blinks never close
    const open = await canvasPixels(page);
    assert.equal(drawn.hash, open.hash, 'the frame is the one with the eyes open');
    const input = await page.evaluate(async () => {
      const { data } = await window.sensorium.testFrame(72, 'hillside');
      let hash = 2166136261;
      for (let i = 0; i < data.length; i++) hash = Math.imul(hash ^ data[i], 16777619) >>> 0;
      return hash;
    });
    assert.notEqual(drawn.hash, input, 'and it is changed');
    await press(page, 'lsd');
    const mean = (picture) => picture.rgba.reduce((sum, v) => sum + v, 0) / picture.rgba.length;
    await pressControl(page, '#closed-eyes');
    await pastRamp(page);
    const shut = await canvasPixels(page);
    assert.ok(mean(shut) < 0.75 * mean(open), `the visitor's own button shuts the eyes: ${mean(shut)} of ${mean(open)}`);
    await pressControl(page, '#closed-eyes');
    await pastRamp(page);
    assert.equal((await canvasPixels(page)).hash, open.hash, 'and opens them');
    await trace(page);
    await pressPlay(page, true);
    await page.waitForFunction(() => window.sensorium.courseState().at > 5);
    const frames = await page.evaluate(() => window.__frames);
    assert.ok(frames.length > 5 && frames.every((f) => f.now === 0.5), 'played on, it stays at the intensity set');
  }, { profiles: { lsd: BLINKING, dmt: OPEN } });
});

test('a press while the video plays, inside one of the profile\'s blinks, shows no black for 3 seconds', { timeout: 120000 }, async () => {
  await visit(async (page) => {
    await trace(page);
    await page.waitForFunction(() => { const c = window.sensorium.courseState(); return c.lap === 0 && c.seconds > 1.4 && c.seconds < 2; }, null, { polling: 'raf' });
    await press(page, 'lsd');
    await page.waitForFunction(() => window.sensorium.courseState().at > 13);
    const frames = (await page.evaluate(() => window.__frames)).filter((f) => f.on === TITLES.lsd);
    const within = frames.filter((f) => f.at < 3.9);
    const darkest = Math.min(...within.map((f) => f.light));
    console.log(`# the darkest of ${within.length} frames is at ${darkest.toFixed(0)} of 255; the first at ${frames[0].light.toFixed(0)}`);
    assert.ok(within.length > 5 && darkest > 0.8 * frames[0].light && frames[0].light > 40, `${darkest} after ${frames[0].light}`);
    // Since FX-100 the blink, which began at the second of the press and lasts to 7.1, is passed by whole; the profile's next one begins at 11.
    const passed = frames.filter((f) => f.at < 10.9);
    assert.ok(passed.some((f) => f.at > 5 && f.at < 7) && Math.min(...passed.map((f) => f.light)) > 0.8 * frames[0].light, 'nor for the rest of that blink');
    assert.ok(frames.some((f) => f.at > 11.4 && f.light < 0.3 * frames[0].light), 'and after that the profile blinks as it did');
  }, { profiles: { lsd: BLINKING } });
});

test('a chosen video that was never played is drawn at the intensity set, and goes on so once it is played; the opening video starts at 0 at the answer to the notice, and is drawn whole where it waits for reduced motion', { timeout: 120000 }, async () => {
  await visit(async (page) => {
    const clip = await encodedClip(page, { width: 64, height: 36, seconds: 8, fps: 12 });
    await loadClip(page, clip, 'mine.webm');
    const waits = await course(page);
    assert.deepEqual([waits.now, waits.loops, waits.seconds], [0.5, 4, 0]);
    assert.ok(waits.from < -3 && waits.from > -3.2, `its course starts ${waits.from} s from its start`);
    assert.equal(await page.locator('#play').textContent(), 'Play', 'it waits for Play');
    assert.doesNotMatch(await page.locator('#seeing-line').textContent(), /nothing is changed/);
    await page.locator('#play').click();
    await page.waitForFunction(() => window.sensorium.courseState().seconds > 1);
    const goes = await course(page);
    assert.deepEqual([goes.now, goes.from], [0.5, waits.from], 'Play does not move the start');
  });
  await visit(async (page) => {
    await trace(page);
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.unanswered) >= 1);
    await page.locator('#flash-made').click();
    await page.waitForFunction(() => window.sensorium.courseState().at > 3.2);
    const [first, ...rest] = await page.evaluate(() => window.__frames);
    assert.ok(first.at < 0.8 && first.now < 0.25 * 0.5, `the first frame is at ${first.at} s, at ${first.now}`);
    assert.equal(rest.at(-1).now, 0.5, 'and it is whole after 3 seconds');
  }, { flashing: null, memory: null });
  await visit(async (page) => {
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws) >= 1);
    const { now, seconds } = await course(page);
    assert.deepEqual([now, seconds, await page.locator('#play').textContent()], [0.5, 0, 'Play']);
  }, { reduced: true });
});

/** A video of the visitor's own, `seconds` long and small, paused on its first frame. */
async function ownVideo(page, seconds) {
  await pressPlay(page, false);
  await loadClip(page, await encodedClip(page, { width: 64, height: 36, seconds, fps: 6 }), 'mine.webm');
}

test('a move back over the place of a press begins the course again there, paused and playing; any other move leaves it as it is', { timeout: 120000 }, async () => {
  await visit(async (page) => {
    await ownVideo(page, 60);
    await drawnSince(page, () => moveTo(page, 30));
    await drawnSince(page, () => press(page, 'lsd'));
    const { from } = await course(page);
    assert.ok(Math.abs(from - 26.95) < 0.2, `the course starts before the press: ${from}`);
    for (const to of [28, 26.5, 26, 9]) { // each a move back, by more and by less than the climb
      await drawnSince(page, () => moveTo(page, to));
      const { now, at, seconds, from: begins } = await course(page);
      assert.equal(now, 0.5, `a paused picture moved to ${to} is at the intensity set, not at ${now}`);
      assert.ok(Math.abs(at - 3.05) < 1e-6 && Math.abs(begins - seconds + 3.05) < 1e-6, `just past the climb: ${at}, from ${begins}`);
    }
    const begins = (await course(page)).from;
    for (const to of [20, 12, 9.5, 50]) {
      await drawnSince(page, () => moveTo(page, to));
      assert.equal((await course(page)).from, begins, `a move to ${to} does not go over it`);
    }
    // Playing, it comes in a second up the climb.
    await pressPlay(page, true);
    await moveTo(page, 5);
    await page.waitForFunction(() => { const c = window.sensorium.courseState(); return c.seconds >= 5 && c.seconds < 8; });
    const playing = await course(page);
    assert.ok(Math.abs(playing.from - 4) < 1e-6 && playing.at >= 1 && playing.quick, `from ${playing.from}, at ${playing.at}`);
    assert.ok(playing.now >= 0.2 * 0.5);
  });
  // On the opening scene, which has a sound: it is made for the course that begins there.
  await visit(async (page) => {
    await pressPlay(page, false);
    await drawnSince(page, () => moveTo(page, 8));
    await drawnSince(page, () => press(page, 'lsd'));
    for (const to of [6, 3]) {
      await drawnSince(page, () => moveTo(page, to));
      await page.waitForFunction(() => { const s = window.sensorium.soundState(); return s.state === 'ready' && s.done >= s.asked && !s.busy; });
      const { from, now } = await course(page);
      assert.ok(now === 0.5 && Math.abs(from - to + 3.05) < 1e-6, `moved to ${to}: ${now}, from ${from}`);
      assert.equal(await page.evaluate(() => window.__asked.at(-1).start), from);
    }
  }, { profiles: { lsd: SOUNDING }, init: spyOnAsks });
});

test('a move far back inside the first round, not over its start, leaves its come-up the short one', { timeout: 60000 }, async () => {
  await visit(async (page) => {
    await ownVideo(page, 60);
    await drawnSince(page, () => moveTo(page, 2));
    await drawnSince(page, () => press(page, 'lsd'));
    const { from } = await course(page);
    await drawnSince(page, () => moveTo(page, 45));
    await drawnSince(page, () => moveTo(page, 4)); // over half the course back, which going round to its start would be too
    const { rise, quick, from: still } = await course(page);
    assert.deepEqual([rise, quick, still], [3, true, from]);
  });
});

test('where the visitor\'s own come-up is shorter than the short one it is theirs, and one sound is made for every round', { timeout: 60000 }, async () => {
  await visit(async (page) => {
    await page.waitForFunction(() => { const s = window.sensorium.soundState(); return s.state === 'ready' && s.done >= s.asked && !s.busy; });
    await page.evaluate(() => { window.__asked.length = 0; });
    await press(page, 'lsd');
    const { rise, span } = await course(page);
    assert.deepEqual([rise, span.length], [2, 10]);
    await page.waitForFunction(() => !window.sensorium.courseState().quick);
    await page.waitForFunction(() => window.sensorium.courseState().at > 3); // well after the turn, where the other sound would be asked for
    assert.deepEqual((await page.evaluate(() => window.__asked)).map((ask) => ask.rise), [2], 'the sound was asked for once, and not again as the next round began');
  }, { profiles: { lsd: SOUNDING }, init: spyOnAsks, memory: { profile: 'psilocybin-draft', intensity: 0.5, byHand: true, rise: 'fifth', fall: 'none', course: 2 } });
  await visit(async (page) => { // and over a video of six seconds
    await ownVideo(page, 6);
    await press(page, 'lsd');
    const { rise, span } = await course(page);
    assert.deepEqual([rise, span.length], [2, 6]);
  }, { memory: { profile: 'psilocybin-draft', intensity: 0.5, byHand: true, rise: 'third', fall: 'none', course: 2 } });
});

test('"Come down" puts the plain course back, from the video\'s start', { timeout: 60000 }, async () => {
  await visit(async (page) => {
    await pressPlay(page, false);
    await drawnSince(page, () => moveTo(page, 5));
    await drawnSince(page, () => press(page, 'lsd'));
    assert.equal((await course(page)).now, 0.5);
    await page.locator('#tune-open').click();
    await drawnSince(page, () => page.locator('#fall').selectOption('fifth'));
    const { at, from, rise, now } = await course(page);
    assert.deepEqual([at, from, rise], [5, 0, 10]);
    assert.ok(Math.abs(now - 0.25) < 1e-9, `half way up: ${now}`);
  });
});

test('at intensity 0 the picture after a press on LSD, DMT and the deliriants is the opening video\'s own frame, every byte', { timeout: 120000 }, async () => {
  await visit(async (page) => {
    for (const name of ['lsd', 'dmt', 'deliriants']) {
      await press(page, name);
      await page.waitForFunction(() => window.sensorium.courseState().at > 1.2);
      await drawnSince(page, () => pressPlay(page, false)); // the redraw a pause asks for
      const { seconds } = await course(page);
      const drawn = await canvasPixels(page);
      const same = await page.evaluate(async ([i, hash]) => {
        const { data } = await window.sensorium.testFrame(i, 'hillside');
        let own = 2166136261;
        for (let k = 0; k < data.length; k++) own = Math.imul(own ^ data[k], 16777619) >>> 0;
        return own === hash;
      }, [Math.round(seconds * 24), drawn.hash]);
      assert.equal(same, true, `${name} at ${seconds} s`);
      await pressPlay(page, true);
    }
  }, { drafts: true, memory: { profile: 'psilocybin-draft', intensity: 0, byHand: true, rise: 'third', fall: 'third', course: 2 } });
});

test('the page asks for the sound of the short come-up at the press, and for that of the slow one once the two are the same, and no sooner; a sound that follows the picture\'s places waits for the come-down', { timeout: 120000 }, async () => {
  const following = structuredClone(SOUNDING);
  following.sound[0].params.pulse = { curve: [[0, 0], [1, 0.5]], places: { hall: 1.5 } };
  await visit(async (page) => {
    const newest = () => page.evaluate(() => window.__asked.at(-1));
    const settled = () => page.waitForFunction(() => { const s = window.sensorium.soundState(); return s.state === 'ready' && window.__asked.length && s.done >= s.asked && !s.busy; });
    /** The video is put on a new round's first seconds and `name` pressed; gives the course's start. */
    const pressed = async (name) => {
      await settled();
      await speed(page, 0.001); // however slow the machine, the press comes in the loop's first second
      await moveTo(page, 0.2);
      await page.waitForFunction(() => window.sensorium.courseState().seconds < 1);
      await settled(); // the move may have begun the course again, with a sound of its own
      await page.evaluate(() => { window.__asked.length = 0; });
      await press(page, name);
      await settled();
      await speed(page, 1);
      const { from } = await course(page);
      assert.deepEqual([(await newest()).rise, (await newest()).start], [3, from], `${name}: the short come-up, from the press`);
      return from;
    };
    const from = await pressed('lsd');
    const { lap } = await course(page);
    await page.waitForTimeout(500);
    assert.deepEqual(await page.evaluate(() => window.__asked), [await newest()], 'nothing more is asked for on the climb');
    const later = from - lap * 10 + 9.6; // of the video: a little before the end of the slow come-up
    // The clock all but stands from the ask itself, so that the video does not go round before the move back, however slow the machine: it has
    // less than a second to go, and a look from here came after that on a sixth of a core.
    await page.evaluate(() => { window.__slowAt = 2; });
    await moveTo(page, later);
    await page.waitForFunction(() => window.__asked.length === 2);
    await settled();
    const slow = await newest();
    assert.deepEqual([slow.rise, slow.start], [10, from]);
    assert.ok(slow.at >= 10 && slow.at < 14, `asked for at ${slow.at} s of the course`);
    await moveTo(page, later - 5);
    await page.waitForFunction(() => window.__asked.length === 3);
    await page.evaluate(() => { window.__slowAt = 0; });
    await speed(page, 1);
    assert.equal((await newest()).rise, 3, 'back on the climb, its own sound is asked for again');
    // Where the sound follows the picture's places it is another one all through the top.
    await settled();
    const start = await pressed('dmt');
    await moveTo(page, start - (await course(page)).lap * 10 + 9.9);
    await page.waitForFunction(() => window.sensorium.courseState().at > 11.5);
    assert.equal(await page.evaluate(() => window.__asked.length), 1);
  }, { profiles: { lsd: SOUNDING, dmt: following }, init: spyOnAsks });
});

// ---- the sound worker, in node ----

const RATE = 16000;
const answers = new Map();
globalThis.self = { postMessage: (message) => answers.get(message.id)?.(message) };
await import('../lib/sound/worker.js');
let seq = 0;
const ask = (message) => new Promise((resolve, reject) => {
  const id = ++seq;
  answers.set(id, (got) => (got.error ? reject(new Error(got.error)) : resolve(got)));
  globalThis.self.onmessage({ data: { ...message, id } });
});
const run = (steps) => { for (;;) { const step = steps.next(); if (step.done) return step.value; } };
const alike = (a, b) => a.length === b.length && a.every((x, c) => x.length === b[c].length && x.every((v, n) => v === b[c][n]));
const f32 = (sound) => sound.map((x) => Float32Array.from(x));
/** The sound from sample `by` on, and round to it: written another way than the worker's. */
const from = (sound, by) => sound.map((x) => x.map((_, n) => x[(((n + by) % x.length) + x.length) % x.length]));
const laid = (sound) => sound.map((x) => Float64Array.from({ length: 3 * x.length }, (_, n) => x[n % x.length]));
const OPENS = { psilocybin: 0.5, lsd: 0.5, dmt: 0.95, deliriants: 0.7, ketamine: 0.7 };

/** The highest of the figures `caps` gives of `track`, as a share of the input's. */
const figures = (track, limits) => { const own = caps(track, RATE); return Math.max(...Object.keys(limits).map((name) => own[name] / limits[name])); };
/**
 * How far `track` is over the input's caps, at the worst. The tones are measured (`toneLevels`): the tone figures of `caps` have a floor
 * that goes by the whole sound's level, and over a sound with next to nothing high in it they are that floor.
 */
function overs(track, limits) {
  const own = caps(track, RATE);
  const { short, held } = toneLevels(track, RATE);
  return Math.max(...['cap', 'channelCap', 'ceiling'].map((name) => own[name] / limits[name]), short / limits.toneCap, held / limits.heldCap);
}

test('the worker\'s track of a course that starts at 0, 7.25 seconds in or 4 seconds before the video\'s start: the turned input\'s, turned back and held to the real input\'s caps, for the five drafts', { timeout: 240000 }, async () => {
  const scene = sceneSound('hillside', RATE, 10, 2);
  const input = laid(scene.map((x) => Float64Array.from(x)));
  const limits = caps(input, RATE);
  await ask({ type: 'load', channels: scene.map((x) => x.slice()), rate: RATE });
  let highest = 0;
  for (const [name, intensity] of Object.entries(OPENS)) {
    const profile = parsed(rawDraft(name));
    for (const [start, rise] of [[0, 10], [7.25, 3], [-4, 3]].slice(name === 'lsd' ? 0 : 1)) {
      await ask({ type: 'render', profile, intensity, fixed: [], rise, fall: 10, start, loops: 3, on: true });
      const made = (await ask({ type: 'track', which: 'made' })).samples;
      const by = start * RATE;
      const whole = run(renderSteps(start ? from(input, by) : input, RATE, profile, intensity, { rise, fall: 10 })).samples;
      const wanted = start ? guard(from(whole, -by), RATE, { limits }).samples : whole;
      assert.ok(alike(made, f32(wanted)), `${name} from ${start} s`);
      highest = Math.max(highest, figures(wanted, limits), overs(wanted, limits));
    }
  }
  console.log(`# the highest figure of the caps is ${highest.toFixed(4)} of the input's`);
  assert.ok(highest <= 1 + 1e-9, `${highest} of the input's`);
});

test('a track that nothing changes is the input at every sample, whatever second the course starts at: at intensity 0, and with the box unticked', { timeout: 60000 }, async () => {
  const scene = sceneSound('hillside', RATE, 10, 2);
  await ask({ type: 'load', channels: scene.map((x) => x.slice()), rate: RATE });
  const input = f32(laid(scene.map((x) => Float64Array.from(x))));
  for (const start of [0, 7.25, -4]) {
    for (const [what, intensity, on] of [['intensity 0', 0, true], ['the box unticked', 0.5, false]]) {
      const told = await ask({ type: 'render', profile: parsed(rawDraft('lsd')), intensity, fixed: [], rise: 3, fall: 10, start, held: 4, loops: 3, on });
      assert.equal(told.used, false);
      for (const which of ['made', 'input']) {
        const { samples } = await ask({ type: 'track', which });
        assert.ok(alike(samples, which === 'made' ? input : f32(scene)) || (which === 'input' && alike(samples, input)), `${what} from ${start} s: ${which}`);
      }
    }
  }
});

test('the worker passes by a blink that begins before `held`: through it the track is the one of open eyes, and without `held` it is not', { timeout: 60000 }, async () => {
  const scene = sceneSound('hillside', RATE, 10, 2);
  await ask({ type: 'load', channels: scene.map((x) => x.slice()), rate: RATE });
  const profile = parsed(rawDraft('ketamine'));
  const place = profile.effects.findIndex((use) => use.effect.name === 'blinks');
  const made = async (held, fixed) => {
    const pictureFixed = profile.effects.map((_, i) => (i === place ? fixed : {}));
    await ask({ type: 'render', profile, intensity: 0.7, fixed: [], rise: 3, fall: 10, start: 0, held, loops: 3, on: true, pictureFixed });
    return (await ask({ type: 'track', which: 'made' })).samples;
  };
  // The first blink begins at 3 and the next long after it.
  const [passed, heard, open] = [await made(4, { first: 3, uneven: 0 }), await made(0, { first: 3, uneven: 0 }), await made(4, { first: 3, uneven: 0, closed: 0 })];
  const part = (track) => track.map((x) => x.subarray(0, 14 * RATE));
  assert.ok(alike(part(passed), part(open)), 'passed by, the blink is not in the sound');
  assert.ok(!alike(part(heard), part(open)), 'and with no `held` it is');
  assert.ok(!alike(passed, open), 'the blink after it is heard');
});

test('a sound that is loud at both its ends and quiet between passes no cap of its own, whatever second the course starts at, with the eyes open and shut', { timeout: 60000 }, async () => {
  const tone = Float64Array.from({ length: 10 * RATE }, (_, n) => (n < 0.2 * RATE || n >= 9.8 * RATE ? 0.2 : 0.01) * Math.sin((2 * Math.PI * 200 * n) / RATE));
  const limits = caps([tone], RATE);
  const raise = { effect: 'auditory-enhancement', ...guessed, params: { amount: [[0, 0], [1, 1]], warm: [[0, 1]] } };
  const data = { ...LIGHT, sound: Array(30).fill(raise), closed: { effects: [], sound: [raise] } };
  const read = (file) => JSON.parse(fs.readFileSync(path.join(WEB, file), 'utf8'));
  const profile = parseProfile(data, read('effects.json'), () => true, null, read('sound-effects.json'));
  await ask({ type: 'load', channels: [Float32Array.from(tone)], rate: RATE });
  for (const start of [0, 5, -5.5]) {
    const told = await ask({ type: 'render', profile, intensity: 1, fixed: [], rise: 0, fall: 0, start, loops: 1, on: true });
    assert.equal(told.used, true, 'the sound is changed');
    const by = start * RATE;
    const input = [Float64Array.from(Float32Array.from(tone))];
    const whole = run(renderSteps(from(input, by), RATE, profile, 1, {}));
    const once = overs(from(whole.samples, -by), limits);
    if (start) assert.ok(once > 1.2, `held to the turned sound's caps alone it would be ${once} times the input's`);
    const open = overs((await ask({ type: 'track', which: 'made' })).samples.map((x) => Float64Array.from(x)), limits);
    await ask({ type: 'closed' });
    const shut = (await ask({ type: 'track', which: 'closed' })).samples;
    const closed = overs(shut.map((x) => Float64Array.from(x)), limits);
    console.log(`# from ${start} s: held once ${once.toFixed(3)}, open ${open.toFixed(6)}, shut ${closed.toFixed(6)} of the input's caps`);
    assert.ok(open <= 1 + 1e-6 && closed <= 1 + 1e-6, `open ${open}, shut ${closed}`);
    // The closed sound is the turned one's, turned back, too.
    const behind = run(closedSteps(f32(whole.open).map((x) => Float64Array.from(x)), from(input, by), RATE, profile, 1, {})).samples;
    const wanted = (start ? guard(from(behind, -by), RATE, { limits: caps(input, RATE) }).samples : behind).map((x) => Float32Array.from(x, (v) => v * (1 - 2 ** -22)));
    assert.ok(alike(shut, wanted), 'the closed sound, sample for sample');
  }
});
