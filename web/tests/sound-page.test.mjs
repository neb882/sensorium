// WB-28, steps 2 and 3: the page changes a video's sound. A clip with stereo sound is made in the test browser
// (soundtools.mjs), loaded into the page with a profile that has a `sound` list, and the track the page made is read back
// through its test hook and held to the Python's `render_sound` of the same decoded samples. Nobody listens to anything here.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): At three phone widths
// nothing scrolls sideways. Broken to prove it (WB-30): a worker that leaves the rise out fails the track test (0.17
// from the Python's), and a save that leaves it out of the sound fails the saved sound's test. Broken to prove it
// (WB-38): a track made 3 times louder in the worker fails the course test (at the Python comparison, 0.74, before
// the caps are reached).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { serve, launch, openPage, tempFolder, ROOT, uv, useOwn } from './support.mjs';
import { openAndWait, chooseProfile, setSlider } from './uitools.mjs';
import { loadClip, makeClip } from './videotools.mjs';
import { saveAndWait, download } from './savetools.mjs';
import { soundClip, soundState, soundMark, soundSettled, pageTrack, pythonTrack, largestDifference, browserDecode, soundFile } from './soundtools.mjs';
import { caps, windowLevels, channelLevels, level } from '../lib/sound/guard.js';
import { ready } from './pagetools.mjs';
import { renderSound } from '../lib/sound/render.js';
import { BEFORE } from '../lib/sound/compose.js';
import { parseProfile } from '../lib/profile.js';

const ketamine7 = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/drafts/ketamine-7.json'), 'utf8'));
// The sound list of docs/drafts/ketamine-7.json alone: both sound effects, and nothing done to the picture.
const SOUND_PROFILE = {
  format: 1,
  name: 'sound-test',
  class: 'test',
  about: 'A profile for the tests: the sound list of the ketamine-7 draft and no picture effect. It stands for no substance.',
  effects: [],
  sound: ketamine7.sound,
};
const deliriants8 = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/drafts/deliriants-8.json'), 'utf8'));
const EFFECTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/effects.json'), 'utf8'));
const SOUND_EFFECTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/sound-effects.json'), 'utf8'));
const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));

let site, browser, folder, profileFile, clip, silent, quiet, long;
before(async () => {
  folder = tempFolder('sound-page');
  profileFile = path.join(folder, 'sound-test.json');
  fs.writeFileSync(profileFile, JSON.stringify(SOUND_PROFILE));
  site = await serve();
  browser = await launch();
  const maker = await openPage(browser, site);
  try {
    clip = await soundClip(maker.page, { seconds: 6 });
    // The same clip turned down by 30 dB: about -45 dB of full scale, which levelling raises (AU-16).
    quiet = await soundClip(maker.page, { seconds: 4, gain: 10 ** (-30 / 20) });
    long = await soundClip(maker.page, { seconds: 30 }); // a chosen clip of 30 seconds, which loops (WB-53), for WB-56
  } finally {
    await maker.page.close();
  }
  silent = await makeClip(browser, { seconds: 2 }); // recorded with no sound
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** A test with its own page, closed afterwards, that must end with no console errors. */
function pageTest(name, body, options) {
  test(name, { timeout: 240000 }, async () => {
    const opened = await openAndWait(browser, site, openPage, options);
    try {
      await body(opened.page, opened);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

/** Loads the clip and the sound profile, and waits until the track is made. */
async function loadWithSound(page, bytes = clip) {
  await loadClip(page, bytes, 'sound.webm');
  const mark = await soundMark(page);
  await chooseProfile(page, SOUND_PROFILE, 'sound-test.json');
  return soundSettled(page, mark);
}

const f64 = (channels) => channels.map((x) => Float64Array.from(x));

/** Every window of the track and every channel's window is at or under the caps of the input, with the 32-bit rounding. */
function assertUnderCaps(track, input, rate, what) {
  const limits = caps(f64(input), rate);
  const slack = 1 + 1e-6;
  const both = Math.max(...windowLevels(f64(track), rate));
  const single = Math.max(...channelLevels(f64(track), rate).map((levels) => Math.max(...levels)));
  const peak = Math.max(...track.map((x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0)));
  assert.ok(both <= limits.cap * slack, `${what}: a window of ${both} over the cap ${limits.cap}`);
  assert.ok(single <= limits.channelCap * slack, `${what}: a channel's window of ${single} over ${limits.channelCap}`);
  assert.ok(peak <= limits.ceiling * slack, `${what}: a sample of ${peak} over the ceiling ${limits.ceiling}`);
}

/** The page's track held to the Python's render of the same decoded samples at `intensity`. */
async function assertPython(page, intensity, what) {
  const input = await pageTrack(page, 'input');
  const made = await pageTrack(page, 'made');
  const python = pythonTrack(folder, f64(input.channels), input.rate, profileFile, intensity);
  assert.equal(python.head.changed, true, `${what}: the Python changes it`);
  const worst = largestDifference(made.channels, python.channels);
  assert.ok(worst <= 1e-5, `${what}: the page's track is ${worst} from the Python's`);
  assertUnderCaps(made.channels, input.channels, input.rate, what);
  return { input, made };
}

pageTest('the track the page makes is the Python\'s render_sound within 1e-5, under the caps, and the video element is muted', async (page) => {
  const state = await loadWithSound(page);
  assert.equal(state.state, 'ready');
  assert.equal(state.mode, 'web', 'the page plays the track');
  assert.equal(state.muted, true, 'the video element is muted');
  assert.equal(state.made.used, true);
  await assertPython(page, 0.5, 'at 0.5');
  let mark = await soundMark(page);
  await setSlider(page, '#intensity', 1);
  await soundSettled(page, mark);
  const { made } = await assertPython(page, 1, 'at 1');
  // A slider set by hand makes the track again; it is still under the caps.
  mark = await soundMark(page);
  await setSlider(page, '#sound-1-mix', 1);
  await soundSettled(page, mark);
  const held = await pageTrack(page, 'made');
  const input = await pageTrack(page, 'input');
  assert.ok(largestDifference(held.channels, made.channels) > 1e-3, 'the hand-set mix changes the track');
  assertUnderCaps(held.channels, input.channels, input.rate, 'mix 1 by hand');
  assert.equal(await page.locator('.sound-param.fixed').count(), 1, 'the sound row says it is held');
  mark = await soundMark(page);
  await page.locator('#reset').click();
  await soundSettled(page, mark);
  assert.equal(largestDifference((await pageTrack(page, 'made')).channels, made.channels), 0, 'Reset gives back the profile\'s values');
});

pageTest('the tick box: on for a profile that changes the sound, its line, and off plays the video\'s own sound', async (page) => {
  await loadWithSound(page);
  const gate = page.locator('#sound-gate');
  assert.equal(await gate.isVisible(), true);
  assert.equal(await page.locator('#sound-on').isChecked(), true);
  const box = await page.locator('#sound-gate label').boundingBox();
  assert.ok(box.height >= 40, `the tick box's row is ${box.height} pixels high`);
  const words = await page.locator('#sound-note').textContent();
  assert.match(words, /auditory-suppression/);
  assert.match(words, /auditory-distortion/);
  // With "Level the sound" ticked (the default, AU-16) the measure is the levelled sound; this clip is loud enough that
  // levelling leaves it as it is.
  assert.match(words, /never louder than the levelled sound's loudest moment/);
  let mark = await soundMark(page);
  await page.locator('#sound-on').click();
  const state = await soundSettled(page, mark);
  assert.equal(state.made.used, false, 'with the box off the track is the video\'s own sound');
  assert.equal(largestDifference((await pageTrack(page, 'made')).channels, (await pageTrack(page, 'input')).channels), 0);
  mark = await soundMark(page);
  await page.locator('#sound-on').click();
  assert.equal((await soundSettled(page, mark)).made.used, true, 'on again, the changed track');
});

pageTest('playing, the track keeps in step with the video: on play, after a move of the position, and after a change of the settings', async (page) => {
  await loadWithSound(page);
  await page.locator('#play').click();
  await page.waitForFunction(() => window.sensorium.soundState().playing, null, { timeout: 10000 });
  const inStep = async (what) => {
    // The two times are read together in the page.
    const state = await soundState(page);
    assert.ok(state.playing, `${what}: the track plays`);
    assert.ok(Math.abs(state.position - state.videoTime) <= 0.05, `${what}: the track is at ${state.position} and the video at ${state.videoTime}`);
  };
  await page.waitForTimeout(700);
  await inStep('after play');
  await page.locator('#position').evaluate((input) => { input.value = '3'; input.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForFunction(() => window.sensorium.soundState().videoTime >= 3, null, { timeout: 10000 });
  await page.waitForTimeout(400);
  await inStep('after a move to 3 seconds');
  await page.locator('#position').evaluate((input) => { input.value = '0.5'; input.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForFunction(() => { const s = window.sensorium.soundState(); return s.videoTime < 2; }, null, { timeout: 10000 });
  await page.waitForTimeout(400);
  await inStep('after a move back to 0.5 seconds');
  const mark = await soundMark(page);
  await setSlider(page, '#intensity', 0.9);
  await soundSettled(page, mark);
  await page.waitForTimeout(300);
  await inStep('after the settings changed');
  await page.locator('#play').click();
  await page.waitForFunction(() => !window.sensorium.soundState().playing, null, { timeout: 5000 });
});

/**
 * A change of the settings made while the video plays, and the wait for it to be heard (WB-30): the track for the new settings
 * is made, and within `within` seconds of that it is the one that came in (`soundState().heard`), at a place no more than 1.5
 * seconds ahead of the video, and the track is in step with the video. [The crossfade fix of 2026-12-03 asked for the new track
 * 8.75 seconds ahead, so that on a short clip it never came in at all.]
 *
 * `loops` is the clip's length in seconds, for a clip that loops. Near the end of such a clip the page waits for the loop by
 * its own rule (`bringIn`), and a slow runner's retries can take a change there (HK-23). So the wait is widened by the time
 * left to the loop, and a track that came in after the loop (`heard.at` below the video's time when the track was made) is
 * held to have been heard within `within` seconds of the loop; any other within `within` seconds of the track being made.
 */
async function changeWhilePlaying(page, what, change, { within = 2, loops = 0 } = {}) {
  const before = await soundState(page);
  const newer = before.made?.serial ?? 0;
  const timeBefore = before.videoTime;
  await change();
  // The video's time when the new track is made, read in the same look as the serial (a bare number can be 0, which is falsy).
  const made = await page.waitForFunction((n) => { const s = window.sensorium.soundState(); return s.made && s.made.serial > n ? { at: s.videoTime } : null; }, newer, { timeout: 30000, polling: 25 });
  const madeAt = (await made.jsonValue()).at;
  const wait = loops ? within + Math.max(0, loops - madeAt) + 0.05 : within;
  const seen = await page.waitForFunction(() => { const s = window.sensorium.soundState(); return s.heard && s.made && s.heard.serial === s.made.serial ? { at: s.heard.at, videoTime: s.videoTime } : null; }, null, { timeout: wait * 1000, polling: 25 })
    .catch(async () => { throw new Error(`${what}: the track made last (at ${madeAt} seconds of the video) was not heard within ${wait.toFixed(2)} seconds: ${JSON.stringify(await soundState(page))}`); });
  const heard = await seen.jsonValue();
  if (loops && heard.at < madeAt) {
    // It came in after the loop: heard within `within` seconds of the loop.
    assert.ok(heard.videoTime <= within + 0.05, `${what}: the track made at ${madeAt} seconds came in after the loop at ${heard.at}, but was heard only at ${heard.videoTime} seconds of the video`);
  } else {
    let since = heard.videoTime - madeAt;
    if (loops) since = ((since % loops) + loops) % loops;
    assert.ok(since <= within + 0.05, `${what}: the track made at ${madeAt} seconds of the video was heard only ${since} seconds later, at ${heard.videoTime}`);
  }
  const state = await soundState(page);
  assert.ok(state.playing, `${what}: the track plays`);
  let apart = Math.abs(state.position - state.videoTime);
  if (loops) apart = Math.min(apart, loops - apart);
  assert.ok(apart <= 0.05, `${what}: the track is at ${state.position} and the video at ${state.videoTime}`);
  let ahead = state.heard.at - state.videoTime;
  if (loops) ahead = ((ahead + loops * 1.5) % loops) - loops * 0.5;
  assert.ok(ahead <= 1.5, `${what}: the new track came in ${ahead} seconds ahead of the video (it was at ${timeBefore} when the settings changed)`);
  return state;
}

pageTest('a change of the profile or of the intensity while a clip plays is heard within 2 seconds of the track being made, and the track stays in step (WB-30)', async (page) => {
  await loadWithSound(page);
  await page.locator('#position').evaluate((input) => { input.value = '0.5'; input.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#play').click();
  await page.waitForFunction(() => window.sensorium.soundState().playing, null, { timeout: 10000 });
  const voices = { ...SOUND_PROFILE, name: 'voices-test', sound: deliriants8.sound };
  // The clip is 6 seconds long and loops (WB-53): the track and the video are compared within its length, where 5.99 and 0.01
  // are near.
  await changeWhilePlaying(page, 'another profile with a sound list', () => chooseProfile(page, voices, 'voices-test.json'), { loops: 6 });
  // On a slow runner the first change was heard at 4.5 seconds (2026-12-06), and a change near the end of a clip that loops
  // waits for the loop (`bringIn`), so the second change gets the same start as the first: the clip is taken back to half a
  // second, still playing, and is seen to play from there before the slider moves.
  await page.locator('#position').evaluate((input) => { input.value = '0.5'; input.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForFunction(() => { const s = window.sensorium.soundState(); return s.playing && s.videoTime >= 0.5 && s.videoTime < 2 && Math.abs(s.position - s.videoTime) <= 0.05; }, null, { timeout: 10000, polling: 25 });
  await changeWhilePlaying(page, 'the intensity slider', () => setSlider(page, '#intensity', 0.9), { loops: 6 });
  await page.locator('#play').click();
  await page.waitForFunction(() => !window.sensorium.soundState().playing, null, { timeout: 5000 });
});

pageTest('the same on the test video, which loops: a change at 6 seconds of its 10 is heard within 2 seconds of the track being made (WB-30)', async (page) => {
  await useOwn(page, '#test-video');
  await page.locator('#test-video-note').waitFor({ state: 'visible' });
  let mark = await soundMark(page);
  await chooseProfile(page, SOUND_PROFILE, 'sound-test.json');
  await soundSettled(page, mark);
  await page.locator('#position').evaluate((element) => { element.value = '6'; element.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#play').click();
  await page.waitForFunction(() => window.sensorium.soundState().playing, null, { timeout: 10000 });
  const voices = { ...SOUND_PROFILE, name: 'voices-test', sound: deliriants8.sound };
  await changeWhilePlaying(page, 'another profile with a sound list', () => chooseProfile(page, voices, 'voices-test.json'), { loops: 10 });
  await changeWhilePlaying(page, 'the intensity slider', () => setSlider(page, '#intensity', 0.9), { loops: 10 });
  await page.locator('#play').click();
});

// ---- AU-28: the sound pressed before stays gone ----

/** An init script: `window.__nodes` keeps every buffer node the page starts, with its buffer, place, times and speed. */
function hearNodes() {
  const { start, stop } = AudioBufferSourceNode.prototype;
  window.__nodes = [];
  AudioBufferSourceNode.prototype.start = function started(when = 0, offset = 0, ...rest) {
    window.__context = this.context;
    window.__nodes.push({ node: this, buffer: this.buffer, when, offset, rate: this.playbackRate.value, loop: this.loop, stopped: Infinity });
    return start.call(this, when, offset, ...rest);
  };
  AudioBufferSourceNode.prototype.stop = function stopped(when = 0) {
    const mine = window.__nodes.find((one) => one.node === this);
    if (mine) mine.stopped = when;
    return stop.call(this, when);
  };
}

/**
 * The next whole round after the track has come in, by the nodes started: waits for it to have gone by, then gives the seconds
 * of it that were played, and the seconds of those where a node's buffer is not the track made last, looked at ten times a second.
 */
async function roundAfter(page) {
  const { from, seconds } = await page.evaluate(() => {
    const now = window.__context.currentTime;
    const { position } = window.sensorium.soundState();
    const seconds = window.__nodes.at(-1).buffer.duration;
    return { from: now + seconds - position, seconds };
  });
  await page.waitForFunction((end) => window.__context.currentTime > end, from + seconds + 0.2, { timeout: 60000, polling: 100 });
  return page.evaluate(async ({ from, seconds }) => {
    const { channels } = await window.sensorium.soundTrack('made');
    const made = channels.map((text) => new Float32Array(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer));
    let played = 0;
    let wrong = 0;
    for (const one of window.__nodes) {
      const first = Math.max(from, one.when), last = Math.min(from + seconds, one.stopped);
      for (let t = first; t < last; t += 0.1) {
        const span = Math.min(0.1, last - t);
        const at = Math.floor((one.offset + (t - one.when) * one.rate) * one.buffer.sampleRate);
        const count = Math.floor(span * one.rate * one.buffer.sampleRate);
        played += span;
        const same = made.every((x, c) => { const heard = one.buffer.getChannelData(c); for (let n = at; n < at + count; n++) if (heard[n % heard.length] !== x[n % x.length]) return false; return true; });
        if (!same) wrong += span;
      }
    }
    return { played, wrong, seconds };
  }, { from, seconds });
}

pageTest('after two substances are pressed one after the other, the round that follows is the second one\'s from end to end, and with the slider at 0 it is the input (AU-28)', async (page) => {
  await useOwn(page, '#test-video');
  await page.locator('#test-video-note').waitFor({ state: 'visible' });
  let mark = await soundMark(page);
  // The drafts' own sounds with nothing drawn: a machine that draws in software would spend the test on their pictures.
  const press = (name) => {
    const { sound } = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles', `${name}-draft.json`), 'utf8'));
    return chooseProfile(page, { ...SOUND_PROFILE, name: `${name}-sound-test`, sound }, `${name}-sound-test.json`);
  };
  await press('psilocybin');
  await soundSettled(page, mark);
  for (const end of ['#rise', '#fall']) {
    if (await page.locator(end).inputValue() === 'none') continue;
    mark = await soundMark(page);
    await page.locator(end).selectOption('none');
    await soundSettled(page, mark);
  }
  if (!(await soundState(page)).playing) await page.locator('#play').click();
  await page.waitForFunction(() => window.sensorium.soundState().playing, null, { timeout: 10000 });
  for (const name of ['lsd', 'ketamine']) {
    // Pressed part of the way through a round, so that there is an old part to come back.
    await page.waitForFunction(() => { const s = window.sensorium.soundState(); return s.videoTime > 2 && s.videoTime < 7; }, null, { timeout: 30000, polling: 50 });
    mark = await soundMark(page);
    await press(name);
    await soundSettled(page, mark);
  }
  const right = async (what) => {
    const got = await roundAfter(page);
    assert.ok(got.seconds > 9.9 && got.seconds < 10.1, `${what}: a round is ${got.seconds} seconds`);
    assert.ok(got.played > 0.8 * got.seconds, `${what}: ${got.played} seconds of the round were played`);
    assert.equal(got.wrong, 0, `${what}: ${got.wrong.toFixed(1)} of ${got.played.toFixed(1)} seconds were not the track made last`);
  };
  await right('ketamine after LSD');
  mark = await soundMark(page);
  await setSlider(page, '#intensity', 0);
  const state = await soundSettled(page, mark);
  assert.equal(state.made.used, false, 'the track at 0 is the input');
  await right('the slider at 0');
}, { init: hearNodes });

// ---- WB-56: a change of the sound heard on a slow device ----

// The lead a switch asks at on a quick device (player.js, `LEAD`): the guard's stretch before the crossfade and a quarter second.
const LEAD = BEFORE + 0.25;

/**
 * An init script for `openPage` that makes the device slow (WB-56) with no change to the page or the worker: `window.Worker`
 * is replaced by a subclass that, for the sound worker only (`/sound/worker.js`; a bare `worker.js` would match the camera's
 * `stream-worker.js` too), records each `switch` ask (its `id`, `at`, `whole` and the video's time when it is posted) and holds
 * the worker's answer back before the page's handler sees it. It holds the answer, not the ask. The hold is `window.__delay`
 * seconds; or, where `window.__answerTime` is a number, whatever makes the answer come that many seconds after the ask.
 * `window.__switches` keeps the asks, each with `holding` (whether its answer was held: a hold above 0 was worked out),
 * `held` (the seconds its answer was held, measured) and `took` (from the ask to the answer handed to the page). `held` is
 * measured on the page's clock, which steps by 0.1 ms, so an answer handed over at once can measure 0.0001 (HK-29). Asks of other types pass as they are, and a hold of 0 hands the answer over at once.
 */
function slowSwitches() {
  const Native = window.Worker;
  const setter = Object.getOwnPropertyDescriptor(Native.prototype, 'onmessage').set;
  window.__delay = 0;
  window.__answerTime = null;
  window.__switches = [];
  class Slow extends Native {
    constructor(url, options) {
      super(url, options);
      if (!/\/sound\/worker\.js$/.test(String(url))) return;
      const worker = this;
      Object.defineProperty(this, 'onmessage', {
        configurable: true,
        set(handler) {
          setter.call(worker, handler && ((event) => {
            const ask = event.data?.type === 'switch' ? window.__switches.find((s) => s.id === event.data.id) : null;
            if (!ask) { handler.call(worker, event); return; }
            const came = performance.now();
            const hold = typeof window.__answerTime === 'number' ? Math.max(0, window.__answerTime * 1000 - (came - ask.posted)) : window.__delay * 1000;
            ask.holding = hold > 0;
            const give = () => { const now = performance.now(); ask.held = (now - came) / 1000; ask.took = (now - ask.posted) / 1000; handler.call(worker, event); };
            if (hold > 0) setTimeout(give, hold); else give();
          }));
        },
      });
      this.sound = true;
    }

    postMessage(message, transfer) {
      if (this.sound && message?.type === 'switch') {
        window.__switches.push({ id: message.id, at: message.at, whole: Boolean(message.whole), videoTime: window.sensorium?.soundState?.().videoTime ?? null, posted: performance.now(), holding: null, held: null, took: null });
      }
      return super.postMessage(message, transfer);
    }
  }
  window.Worker = Slow;
}

/** A test with its own page made slow by `slowSwitches`. */
const slowTest = (name, body) => pageTest(name, body, { init: slowSwitches });

/** Sets how long each `switch` answer is held (`delay`) or how long each takes (`answerTime`), and forgets the asks so far. */
const slowBy = (page, { delay = 0, answerTime = null } = {}) => page.evaluate(({ delay, answerTime }) => { window.__delay = delay; window.__answerTime = answerTime; window.__switches = []; }, { delay, answerTime });

/** The `switch` asks recorded since `slowBy`, as plain objects. */
const switches = (page) => page.evaluate(() => window.__switches.map((s) => ({ ...s })));

/** The wrapper caught the answers: at least one was held, and each held at least `delay` seconds. */
function assertHeld(asks, delay, what) {
  const held = asks.filter((s) => s.held !== null);
  assert.ok(held.length >= 1, `${what}: the wrapper held no answer (${JSON.stringify(asks)})`);
  for (const s of held) assert.ok(s.held >= delay - 0.002, `${what}: an answer was held only ${s.held} seconds, not ${delay}`);
}

/** Loads the 30-second clip with the sound profile, and plays it from `from` seconds. */
async function playLong(page, from = 10) {
  await loadWithSound(page, long);
  await page.locator('#position').evaluate((input, at) => { input.value = String(at); input.dispatchEvent(new Event('input', { bubbles: true })); }, from);
  await page.locator('#play').click();
  await page.waitForFunction((at) => { const s = window.sensorium.soundState(); return s.playing && s.videoTime >= at && Math.abs(s.position - s.videoTime) <= 0.05; }, from, { timeout: 10000, polling: 25 });
}

const fallbacks = async (page) => (await soundState(page)).fallbacks;

for (const delay of [0.4, 0.8]) {
  slowTest(`on a slow device, with each switch answered ${delay} seconds late, a change while the 30-second clip plays from 10 seconds is heard within ${2 + 3 * delay} seconds of its track being made, in step and with no fallback (WB-56)`, async (page) => {
    await playLong(page);
    const before = await fallbacks(page);
    await slowBy(page, { delay });
    await changeWhilePlaying(page, `held ${delay} s`, () => setSlider(page, '#intensity', 0.9), { within: 2 + 3 * delay, loops: 30 });
    assertHeld(await switches(page), delay, `held ${delay} s`);
    assert.equal(await fallbacks(page), before, `held ${delay} s: no fallback`);
    await page.locator('#play').click();
  });
}

slowTest('on a slow device, with each switch answered 0.4 seconds late, a change while the test video plays is heard within 3.2 seconds of its track being made, in step and with no fallback (WB-56)', async (page) => {
  await useOwn(page, '#test-video');
  await page.locator('#test-video-note').waitFor({ state: 'visible' });
  const mark = await soundMark(page);
  await chooseProfile(page, SOUND_PROFILE, 'sound-test.json');
  await soundSettled(page, mark);
  await page.locator('#position').evaluate((element) => { element.value = '1'; element.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#play').click();
  await page.waitForFunction(() => { const s = window.sensorium.soundState(); return s.playing && s.videoTime >= 1 && s.videoTime < 3; }, null, { timeout: 10000, polling: 25 });
  const before = await fallbacks(page);
  await slowBy(page, { delay: 0.4 });
  // Made before 5 seconds of the 10: a track made later can take the loop's path (`bringIn`), which this test is not about.
  const madeAt = await page.evaluate(() => window.sensorium.soundState().made.serial).then(async (serial) => {
    await setSlider(page, '#intensity', 0.9);
    const got = await page.waitForFunction((n) => { const s = window.sensorium.soundState(); return s.made.serial > n ? { at: s.videoTime } : null; }, serial, { timeout: 30000, polling: 25 });
    return (await got.jsonValue()).at;
  });
  assert.ok(madeAt < 5, `the track was made at ${madeAt} seconds of the test video, not before 5`);
  const seen = await page.waitForFunction(() => { const s = window.sensorium.soundState(); return s.heard.serial === s.made.serial ? { at: s.heard.at, videoTime: s.videoTime } : null; }, null, { timeout: 3200, polling: 25 })
    .catch(async () => { throw new Error(`the track made last (at ${madeAt} seconds of the test video) was not heard within 3.2 seconds: ${JSON.stringify(await soundState(page))}`); });
  const heard = await seen.jsonValue();
  assert.ok(heard.videoTime - madeAt <= 3.2 + 0.05, `heard only at ${heard.videoTime}, made at ${madeAt}`);
  const state = await soundState(page);
  assert.ok(state.playing, 'the track plays');
  assert.ok(Math.abs(state.position - state.videoTime) <= 0.05, `the track is at ${state.position} and the video at ${state.videoTime}`);
  assert.ok(state.heard.at - state.videoTime <= 1.5, `the new track came in ${state.heard.at - state.videoTime} seconds ahead of the video`);
  assertHeld(await switches(page), 0.4, 'the test video');
  assert.equal(await fallbacks(page), before, 'no fallback');
  await page.locator('#play').click();
});

slowTest('on a slow device the lead learned is kept: with each switch answered 0.4 seconds late, a second change comes in on its first ask, asked further ahead than LEAD (WB-56)', async (page) => {
  await playLong(page);
  await slowBy(page, { delay: 0.4 });
  await changeWhilePlaying(page, 'the first change', () => setSlider(page, '#intensity', 0.9), { within: 3.2, loops: 30 });
  await slowBy(page, { delay: 0.4 });
  await changeWhilePlaying(page, 'the second change', () => setSlider(page, '#intensity', 0.6), { within: 3.2, loops: 30 });
  const asks = (await switches(page)).filter((s) => !s.whole);
  assertHeld(asks, 0.4, 'the second change');
  assert.equal(asks.length, 1, `the second change took one ask: ${JSON.stringify(asks)}`);
  const { rate } = await soundState(page);
  const lead = asks[0].at / rate - asks[0].videoTime;
  assert.ok(lead > LEAD + 0.03, `the second change asked ${lead} seconds ahead, not more than LEAD (${LEAD})`);
  await page.locator('#play').click();
});

slowTest('on a device too slow for any lead, with every switch taking 3.5 seconds, a change while the 30-second clip plays falls back: it is heard within 15 seconds of its track being made, in step, and the fallbacks rise by 1 (WB-56)', async (page) => {
  await playLong(page);
  const before = await fallbacks(page);
  await slowBy(page, { answerTime: 3.5 });
  const serial = (await soundState(page)).made.serial;
  await setSlider(page, '#intensity', 0.9);
  const made = await page.waitForFunction((n) => { const s = window.sensorium.soundState(); return s.made.serial > n ? { at: s.videoTime } : null; }, serial, { timeout: 30000, polling: 25 });
  const madeAt = (await made.jsonValue()).at;
  const seen = await page.waitForFunction(() => { const s = window.sensorium.soundState(); return s.heard.serial === s.made.serial ? { videoTime: s.videoTime } : null; }, null, { timeout: 15000, polling: 25 })
    .catch(async () => { throw new Error(`the track made last (at ${madeAt} seconds of the video) was not heard within 15 seconds: ${JSON.stringify(await soundState(page))}`); });
  const heard = await seen.jsonValue();
  assert.ok(heard.videoTime - madeAt <= 15, `heard at ${heard.videoTime}, made at ${madeAt}`);
  assert.equal(await fallbacks(page), before + 1, 'the fallbacks rose by 1');
  assertHeld(await switches(page), 0.5, 'answers taking 3.5 seconds');
  await page.waitForTimeout(300);
  const state = await soundState(page);
  assert.ok(state.playing, 'the track plays');
  assert.ok(Math.abs(state.position - state.videoTime) <= 0.05, `the track is at ${state.position} and the video at ${state.videoTime}`);
  await page.locator('#play').click();
});

slowTest('on a quick device nothing changes: with no hold, a change while the 30-second clip plays asks at LEAD within 0.03 seconds, in one ask where the switch took 0.16 seconds or less (WB-56)', async (page) => {
  await playLong(page);
  const before = await fallbacks(page);
  await slowBy(page, { delay: 0 });
  await changeWhilePlaying(page, 'no hold', () => setSlider(page, '#intensity', 0.9), { loops: 30 });
  const asks = (await switches(page)).filter((s) => !s.whole);
  assert.ok(asks.length >= 1, 'a switch was asked');
  const { rate } = await soundState(page);
  const lead = asks[0].at / rate - asks[0].videoTime;
  assert.ok(Math.abs(lead - LEAD) <= 0.03, `the first ask's lead is ${lead}, not LEAD (${LEAD})`);
  for (const s of asks) assert.ok(s.holding === false, `an answer was held ${s.held} seconds with no hold`);
  if (asks[0].took <= 0.16) assert.equal(asks.length, 1, `a switch of ${asks[0].took} seconds took one ask: ${JSON.stringify(asks)}`);
  else console.log(`# the switch took ${asks[0].took.toFixed(3)} seconds on this runner, so one ask is not held`);
  assert.equal(await fallbacks(page), before, 'no fallback');
  await page.locator('#play').click();
});

// ---- AU-24: a track that is out of date is dropped ----

// The sound list three times over, so that a track takes a while to make and a change comes in the middle of it.
const SLOW_PROFILE = { ...SOUND_PROFILE, name: 'slow-test', sound: [...SOUND_PROFILE.sound, ...SOUND_PROFILE.sound, ...SOUND_PROFILE.sound] };

/** An init script: `window.__told` keeps every message the page sends its sound worker, by type, with what tells them apart. */
function hearWorker() {
  const Native = window.Worker;
  window.__told = [];
  window.Worker = class extends Native {
    constructor(url, options) {
      super(url, options);
      this.sound = /\/sound\/worker\.js$/.test(String(url));
    }

    postMessage(message, transfer) {
      if (this.sound) window.__told.push({ type: message.type, id: message.id, render: message.render, whole: Boolean(message.whole), intensity: message.intensity });
      return super.postMessage(message, transfer);
    }
  };
}
const droppingTest = (name, body) => pageTest(name, body, { init: hearWorker });
const told = (page, type) => page.evaluate((t) => window.__told.filter((m) => m.type === t), type);
/** Waits until the page has asked for a render past the first `count`, then for over 100 ms (`updateSound` waits that long). */
async function rendering(page, count) {
  await page.waitForFunction((n) => window.__told.filter((m) => m.type === 'render').length > n, count, { timeout: 30000, polling: 10 });
  await page.waitForTimeout(120);
}
/** The track the page made last is the sound list's over the sound the effects start from, at `intensity`. */
async function assertMade(page, sound, intensity, what) {
  const input = await pageTrack(page, 'input');
  const made = await pageTrack(page, 'made');
  const mine = renderSound(f64(input.channels), input.rate, parseProfile({ ...SOUND_PROFILE, sound }, EFFECTS, () => true, null, SOUND_EFFECTS), intensity);
  assert.equal(mine.changed, true);
  assert.equal(made.channels[0].length, input.channels[0].length, `${what}: the track is of the video on show`);
  const worst = largestDifference(made.channels, mine.samples);
  assert.ok(worst <= 1e-5, `${what}: the track is ${worst} from the one these settings give`);
  assertUnderCaps(made.channels, input.channels, input.rate, what);
}

droppingTest('a change of the intensity while a track is being made drops it: the track that comes in is the last one\'s, and one track was made (AU-24)', async (page) => {
  await loadClip(page, long, 'long.webm');
  let mark = await soundMark(page);
  await chooseProfile(page, SLOW_PROFILE, 'slow-test.json');
  const { made: { serial } } = await soundSettled(page, mark);
  const renders = (await told(page, 'render')).length;
  await setSlider(page, '#intensity', 0.8);
  await rendering(page, renders);
  mark = await soundMark(page);
  await setSlider(page, '#intensity', 1);
  const state = await soundSettled(page, mark);
  const asked = (await told(page, 'render')).slice(renders);
  assert.deepEqual(asked.map((m) => m.intensity), [0.8, 1], 'both were asked for');
  assert.equal((await told(page, 'drop')).at(-1)?.render, asked[0].id, 'the first was named to be dropped');
  assert.equal(state.made.serial, serial + 1, 'the dropped track was not made');
  assert.equal(state.heard.serial, state.made.serial, 'the last one is heard');
  await assertMade(page, SLOW_PROFILE.sound, 1, 'the last change');
});

droppingTest('another video chosen while a track is being made gets its own track (AU-24)', async (page) => {
  await loadClip(page, long, 'long.webm');
  let mark = await soundMark(page);
  await chooseProfile(page, SLOW_PROFILE, 'slow-test.json');
  await rendering(page, (await told(page, 'render')).length);
  mark = await soundMark(page);
  await loadClip(page, clip, 'sound.webm');
  const state = await soundSettled(page, mark);
  assert.equal(state.mode, 'web');
  assert.equal(state.made.used, true);
  assert.equal(state.heard.serial, state.made.serial);
  await assertMade(page, SLOW_PROFILE.sound, 0.5, 'the new video');
});

droppingTest('another video chosen while the readings of the voices are waited for gets its own track (AU-24)', async (page) => {
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  let asked;
  const reading = new Promise((resolve) => { asked = resolve; });
  await page.route('**/sounds/voices/*', async (route) => { asked(); await held; await route.continue(); });
  await loadClip(page, long, 'long.webm');
  await chooseProfile(page, { ...SOUND_PROFILE, name: 'voices-test', sound: deliriants8.sound }, 'voices-test.json');
  await reading;
  const mark = await soundMark(page);
  await loadClip(page, clip, 'sound.webm');
  await page.waitForFunction(() => window.__told.filter((m) => m.type === 'load').length >= 2, null, { timeout: 30000 });
  await page.waitForFunction((before) => { const s = window.sensorium.soundState(); return s.asked > before && s.state === 'ready'; }, mark, { timeout: 30000 });
  await page.waitForTimeout(300); // the new video has asked for its track, and waits for the one that waits for the readings
  release();
  const state = await soundSettled(page, mark);
  assert.equal(state.mode, 'web', 'the new video\'s sound is changed');
  assert.equal(state.made?.used, true);
  assert.equal(state.heard.serial, state.made.serial);
  assert.equal((await pageTrack(page, 'made')).channels[0].length, (await pageTrack(page, 'input')).channels[0].length);
});

droppingTest('the levelling changed and then the intensity, while a track is being made: the next track comes in whole (AU-24, AU-16)', async (page) => {
  await useOwn(page, '#test-video'); // its room is quiet, so levelling raises it
  await page.locator('#test-video-note').waitFor({ state: 'visible' });
  let mark = await soundMark(page);
  await chooseProfile(page, SLOW_PROFILE, 'slow-test.json');
  const first = await soundSettled(page, mark);
  assert.equal(first.levelled, true);
  const renders = (await told(page, 'render')).length;
  const switches = (await told(page, 'switch')).length;
  await page.locator('#sound-level').click();
  await rendering(page, renders);
  mark = await soundMark(page);
  await setSlider(page, '#intensity', 1);
  const state = await soundSettled(page, mark);
  assert.equal(state.levelled, false);
  assert.equal(state.made.serial, first.made.serial + 1, 'the track of the levelling alone was dropped');
  assert.deepEqual((await told(page, 'switch')).slice(switches).map((m) => m.whole), [true], 'the one that came in came in whole');
  await assertMade(page, SLOW_PROFILE.sound, 1, 'not levelled');
  // And only that one: the next change of the intensity is a crossfade again.
  mark = await soundMark(page);
  await setSlider(page, '#intensity', 0.9);
  await soundSettled(page, mark);
  assert.equal((await told(page, 'switch')).at(-1).whole, false);
});

droppingTest('a profile with no sound chosen during the first render: the render is dropped, and the video plays its own sound (AU-24)', async (page) => {
  await loadClip(page, long, 'long.webm'); // loud enough that levelling leaves it as it is, so the element plays it
  const renders = (await told(page, 'render')).length;
  await chooseProfile(page, SLOW_PROFILE, 'slow-test.json');
  await rendering(page, renders);
  const mark = await soundMark(page);
  await chooseProfile(page, example, 'example.json');
  const state = await soundSettled(page, mark);
  assert.equal((await told(page, 'drop')).length, 1);
  assert.equal(state.mode, 'element');
  assert.equal(state.muted, false);
  assert.equal((await told(page, 'switch')).length, 0, 'nothing came in');
});

pageTest('a course: the page\'s track runs over 5 loops of the 6-second clip and is the Python\'s render_sound of the clip laid end to end 5 times with the rise and the fall within 1e-5, under the caps, and a change of the come-up is heard while the clip plays (WB-30, WB-38)', async (page) => {
  await loadWithSound(page);
  // The clip is 6 seconds, so the course runs over 5 loops of it (30 seconds): a third up is 10 seconds, a third down 10.
  let mark = await soundMark(page);
  await page.locator('#rise').selectOption('third');
  await page.locator('#fall').selectOption('third');
  let state = await soundSettled(page, mark);
  assert.equal(state.made.used, true);
  const input = await pageTrack(page, 'input');
  const made = await pageTrack(page, 'made');
  const loops = 5;
  assert.equal(made.channels[0].length, loops * input.channels[0].length, 'the track is 5 loops of the clip long');
  const python = pythonTrack(folder, f64(input.channels), input.rate, profileFile, 0.5, 'input', 10, 10, loops);
  assert.equal(python.head.changed, true);
  const worst = largestDifference(made.channels, python.channels);
  console.log(`# the track of a course a third up and a third down over 5 loops (10 s and 10 s) is ${worst.toExponential(2)} from the Python's render_sound`);
  assert.ok(worst <= 1e-5, `the page's track is ${worst} from the Python's`);
  assertUnderCaps(made.channels, input.channels, input.rate, 'the course');
  // It is not the track without a course: at its start and its end it is nearer the input than the track without is.
  const tiled = input.channels.map((x) => { const out = new Float32Array(x.length * loops); for (let k = 0; k < loops; k++) out.set(x, k * x.length); return out; });
  const plain = pythonTrack(folder, f64(input.channels), input.rate, profileFile, 0.5, 'input', 0, 0, loops);
  assert.ok(largestDifference(made.channels, plain.channels) > 1e-3, 'the course changes the track');
  const size = made.channels[0].length;
  const part = (channels, from, to) => channels.map((x) => x.subarray(from, to));
  const near = (a, b, from, to) => largestDifference(part(a, from, to), part(b, from, to));
  assert.ok(near(made.channels, tiled, 0, 4800) < 0.5 * near(plain.channels, tiled, 0, 4800), 'the first 0.1 s of the course is nearer the input than the track without a course is');
  assert.ok(near(made.channels, tiled, size - 4800, size) < 0.5 * near(plain.channels, tiled, size - 4800, size), 'and so are its last 0.1 s: it comes down');
  // Intensity 0 with a course is the input.
  mark = await soundMark(page);
  await setSlider(page, '#intensity', 0);
  state = await soundSettled(page, mark);
  assert.equal(state.made.used, false, 'intensity 0 leaves the sound as it is, whatever the course: the input, levelled where the box is ticked (this clip is loud enough that levelling leaves it as it is)');
  assert.equal(largestDifference((await pageTrack(page, 'made')).channels, tiled), 0);
  await setSlider(page, '#intensity', 0.5);
  await soundSettled(page, mark);
  // A change of the come-up while the clip plays is switched in as any other change is.
  await page.locator('#rise').selectOption('none');
  await soundSettled(page, mark);
  await page.locator('#position').evaluate((element) => { element.value = '0.5'; element.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#play').click();
  await page.waitForFunction(() => window.sensorium.soundState().playing, null, { timeout: 10000 });
  await changeWhilePlaying(page, 'the come-up changed', () => page.locator('#rise').selectOption('half'));
  const half = await pageTrack(page, 'made');
  assert.ok(largestDifference(half.channels, pythonTrack(folder, f64(input.channels), input.rate, profileFile, 0.5, 'input', 15, 10, loops).channels) <= 1e-5, 'the new track is the Python\'s with a rise of 15 seconds and a fall of 10');
  await page.locator('#play').click();
});

pageTest('a come-down by way of black: the page\'s track is the Python\'s render_sound with the profile\'s comedown within 1e-5, and not the track without it (WB-40)', async (page) => {
  // The sound list of ketamine-7 with a come-down through black: the sound is not dipped, but slides to 0.25 over the dip.
  const down = { ...SOUND_PROFILE, name: 'sound-down-test', comedown: { from: 0.25, dip: 0.5 } };
  const downFile = path.join(folder, 'sound-down-test.json');
  fs.writeFileSync(downFile, JSON.stringify(down));
  await loadClip(page, clip, 'sound.webm');
  let mark = await soundMark(page);
  await chooseProfile(page, down, 'sound-down-test.json');
  await soundSettled(page, mark);
  mark = await soundMark(page);
  await page.locator('#rise').selectOption('none');
  await page.locator('#fall').selectOption('half');
  const state = await soundSettled(page, mark);
  assert.equal(state.made.used, true);
  const input = await pageTrack(page, 'input');
  const made = await pageTrack(page, 'made');
  const loops = 5; // the 6-second clip's course is 5 loops, 30 seconds; the come-down is its last 15
  const python = pythonTrack(folder, f64(input.channels), input.rate, downFile, 0.5, 'input', 0, 15, loops);
  assert.equal(python.head.changed, true);
  const worst = largestDifference(made.channels, python.channels);
  console.log(`# the track of a come-down through black over 5 loops is ${worst.toExponential(2)} from the Python's render_sound`);
  assert.ok(worst <= 1e-5, `the page's track is ${worst} from the Python's`);
  assertUnderCaps(made.channels, input.channels, input.rate, 'a come-down through black');
  const plain = pythonTrack(folder, f64(input.channels), input.rate, profileFile, 0.5, 'input', 0, 15, loops);
  assert.ok(largestDifference(made.channels, plain.channels) > 1e-3, 'the comedown changes the track');
});

pageTest('a come-up that slows over a stretch: the page\'s track is the Python\'s render_sound with the profile\'s comeup within 1e-5, at an intensity equal to its `to`, and not the track without it (WB-47)', async (page) => {
  const stretch = { ...SOUND_PROFILE, name: 'sound-stretch-test', comeup: { from: 0.2, to: 0.5, share: 0.8 } };
  const stretchFile = path.join(folder, 'sound-stretch-test.json');
  fs.writeFileSync(stretchFile, JSON.stringify(stretch));
  await loadClip(page, clip, 'sound.webm');
  let mark = await soundMark(page);
  await chooseProfile(page, stretch, 'sound-stretch-test.json');
  await soundSettled(page, mark);
  mark = await soundMark(page);
  await page.locator('#rise').selectOption('third'); // 10 seconds of the 30, a third of come-down
  await page.locator('#fall').selectOption('third');
  const state = await soundSettled(page, mark);
  assert.equal(state.made.used, true);
  const input = await pageTrack(page, 'input');
  const made = await pageTrack(page, 'made');
  const loops = 5;
  const python = pythonTrack(folder, f64(input.channels), input.rate, stretchFile, 0.5, 'input', 10, 10, loops);
  assert.equal(python.head.changed, true);
  const worst = largestDifference(made.channels, python.channels);
  console.log(`# the track of a come-up with a stretch over 5 loops is ${worst.toExponential(2)} from the Python's render_sound`);
  assert.ok(worst <= 1e-5, `the page's track is ${worst} from the Python's`);
  assertUnderCaps(made.channels, input.channels, input.rate, 'a come-up with a stretch');
  const plain = pythonTrack(folder, f64(input.channels), input.rate, profileFile, 0.5, 'input', 10, 10, loops);
  assert.ok(largestDifference(made.channels, plain.channels) > 1e-3, 'the comeup changes the track');
});

pageTest('Save video puts the course in the file\'s sound, over one pass: its start and its end are the Python\'s render with the rise and the fall and not the render without (WB-30, WB-38)', async (page) => {
  await loadWithSound(page);
  await page.locator('#rise').selectOption('third'); // 2 of the clip\'s 6 seconds: a saved video is one pass of the clip (WB-38)
  await page.locator('#fall').selectOption('third'); // and 2 down at its end
  const mark = await soundMark(page);
  await setSlider(page, '#intensity', 1);
  await soundSettled(page, mark);
  const saved = await saveAndWait(page);
  assert.equal(saved.state, 'done', saved.words);
  const bytes = await download(page, path.join(folder, 'saved-rise.webm'));
  const mine = await browserDecode(page, bytes);
  const theirs = f64(await browserDecode(page, clip));
  const rise = pythonTrack(folder, theirs, 48000, profileFile, 1, 'input', 2, 2).channels;
  const plain = pythonTrack(folder, theirs, 48000, profileFile, 1, 'input', 0).channels;
  // The first channel is a sweep, which the file's lossy coding keeps to within a few percent; the second is noise, which it
  // does not. The coding delays the sound by 24 samples (measured), so each comparison takes the best of a few samples either way.
  const rms = (a, b, from, to) => {
    let best = Infinity;
    for (let d = -64; d <= 64; d++) {
      let sum = 0;
      for (let n = Math.round(from * 48000); n < Math.round(to * 48000); n++) sum += (a[0][n + d] - b[0][n]) ** 2;
      best = Math.min(best, sum);
    }
    return Math.sqrt(best / Math.round((to - from) * 48000));
  };
  for (const [from, to] of [[0.1, 1], [4, 5]]) {
    console.log(`# ${from} to ${to} s: the saved sound is ${rms(mine, rise, from, to).toExponential(2)} from the render with the rise and ${rms(mine, plain, from, to).toExponential(2)} from the render without, ${rms(mine, theirs, from, to).toExponential(2)} from the input`);
  }
  const nearRise = rms(mine, rise, 0.1, 1);
  const nearPlain = rms(mine, plain, 0.1, 1);
  assert.ok(nearRise < 0.5 * nearPlain, `the start of the saved sound is nearer the render with the rise (${nearRise}) than the render without (${nearPlain})`);
  assert.ok(rms(mine, rise, 4, 5) < 0.5 * rms(mine, theirs, 4, 5), 'the end of the saved sound is the changed sound: near the render, and far from the input\'s');
  // WB-38: its last part comes down, nearer the render with the fall than the render without.
  const end = theirs[0].length / 48000;
  const nearFall = rms(mine, rise, end - 0.6, end - 0.1);
  const farFall = rms(mine, plain, end - 0.6, end - 0.1);
  console.log(`# the last 0.6 to 0.1 s: ${nearFall.toExponential(2)} from the render with the fall, ${farFall.toExponential(2)} from the render without`);
  assert.ok(nearFall < 0.5 * farFall, `the end of the saved sound is nearer the render with the fall (${nearFall}) than the render without (${farFall})`);
});

/** The sound of a place's clip at `rate`, made by the page's own module in node. */
async function sceneInNode(place, rate) {
  const { sceneSound } = await import('../lib/sound/scenes.js');
  const { DURATION } = await import('../lib/test-clip.js');
  return sceneSound(place, rate, DURATION, 2);
}

pageTest('the hillside every visit opens on plays its own sound, levelled (AU-25)', async (page) => {
  await page.waitForFunction(() => window.sensorium.soundState().state === 'ready', null, { timeout: 20000 });
  const mark = await soundMark(page);
  await chooseProfile(page, example, 'example.json');
  const state = await soundSettled(page, mark);
  assert.equal(state.made.used, false, 'with no sound list the hillside is played as it is, levelled');
  const input = await pageTrack(page, 'input');
  const hillside = await sceneInNode('hillside', input.rate);
  assert.equal(largestDifference((await pageTrack(page, 'own')).channels, hillside), 0, 'the sound is the hillside of lib/sound/scenes.js at the page\'s rate');
  const levelled = level(f64(hillside), input.rate);
  assert.ok(levelled.gain > 5 && Math.abs(state.levelling - levelled.gain) <= 1e-9 * levelled.gain, `the page levels the hillside by ${state.levelling}, the modules by ${levelled.gain}`);
  assert.ok(largestDifference(input.channels, levelled.samples) <= 1e-6, 'the sound the effects start from is the levelled hillside');
}, { start: null });

pageTest('the test video plays its place\'s sound, and a profile\'s sound list changes it, in step across the loop', async (page) => {
  await useOwn(page, '#test-video');
  await page.locator('#test-video-note').waitFor({ state: 'visible' });
  let mark = await soundMark(page);
  await chooseProfile(page, example, 'example.json');
  let state = await soundSettled(page, mark);
  assert.equal(state.state, 'ready');
  assert.equal(state.made.used, false, 'with no sound list the moss is played as it is, levelled');
  assert.equal(await page.locator('#sound-gate').isVisible(), false);
  const input = await pageTrack(page, 'input');
  const moss = await sceneInNode('moss', input.rate);
  assert.equal(largestDifference((await pageTrack(page, 'own')).channels, moss), 0, 'the sound is the moss of lib/sound/scenes.js at the page\'s rate');
  // "Level the sound" is ticked by default (AU-16): the moss, at -40 dB, is raised, and the effects and the caps start
  // from the levelled moss.
  const levelled = level(f64(moss), input.rate);
  assert.ok(levelled.gain > 5 && Math.abs(state.levelling - levelled.gain) <= 1e-9 * levelled.gain, `the page levels the moss by ${state.levelling}, the modules by ${levelled.gain}`);
  assert.ok(largestDifference(input.channels, levelled.samples) <= 1e-6, 'the sound the effects start from is the levelled moss');
  mark = await soundMark(page);
  await chooseProfile(page, SOUND_PROFILE, 'sound-test.json');
  state = await soundSettled(page, mark);
  assert.equal(state.made.used, true, 'the profile changes the moss');
  assert.equal(await page.locator('#sound-gate').isVisible(), true);
  const made = await pageTrack(page, 'made');
  const profile = parseProfile(SOUND_PROFILE, EFFECTS, () => true, null, SOUND_EFFECTS);
  const mine = renderSound(levelled.samples, input.rate, profile, 0.5);
  assert.ok(largestDifference(made.channels, mine.samples) <= 1e-5, 'the page\'s track is its modules\' own render');
  assertUnderCaps(made.channels, input.channels, input.rate, 'the moss through ketamine-7\'s sound list');
  // Played from 8.5 seconds, the track is in step with the clip's clock before and after the loop at 10.
  await page.locator('#position').evaluate((element) => { element.value = '8.5'; element.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#play').click();
  await page.waitForFunction(() => window.sensorium.soundState().playing, null, { timeout: 10000 });
  const inStep = async (what) => {
    const s = await soundState(page);
    let apart = Math.abs(s.position - s.videoTime);
    apart = Math.min(apart, 10 - apart);
    assert.ok(s.playing && apart <= 0.05, `${what}: the track is at ${s.position} and the clip at ${s.videoTime}`);
    return s;
  };
  await page.waitForTimeout(500);
  await inStep('before the loop');
  await page.waitForFunction(() => window.sensorium.soundState().videoTime < 5, null, { timeout: 10000 });
  await page.waitForTimeout(500);
  await inStep('after the loop');
  await page.locator('#play').click();
});

pageTest('the track follows another video element, with the sound already read', async (page) => {
  await loadWithSound(page);
  await page.locator('#play').click();
  await page.waitForFunction(() => window.sensorium.soundState().playing, null, { timeout: 10000 });
  // A second element playing the same file from 2 seconds, as a rendered copy would play in the page's own one's place.
  await page.evaluate(async () => {
    const main = window.sensorium.videoElement();
    const other = document.createElement('video');
    other.src = main.src;
    other.id = 'other-video';
    other.muted = false;
    document.body.append(other);
    await new Promise((resolve) => other.addEventListener('loadeddata', resolve, { once: true }));
    other.currentTime = 2;
    await new Promise((resolve) => other.addEventListener('seeked', resolve, { once: true }));
    main.pause();
    other.muted = true; // a page may only play an element with sound after a press; the player mutes it anyway
    await other.play();
    window.sensorium.soundFollow(other);
  });
  await page.waitForTimeout(700);
  const found = await page.evaluate(() => {
    const other = document.getElementById('other-video');
    const s = window.sensorium.soundState();
    return { position: s.position, time: other.currentTime, playing: s.playing, otherMuted: other.muted, mainMuted: window.sensorium.videoElement().muted };
  });
  assert.ok(found.playing, 'the track plays');
  assert.ok(Math.abs(found.position - found.time) <= 0.05, `the track is at ${found.position} and the other element at ${found.time}`);
  assert.equal(found.otherMuted, true, 'the element followed is muted');
  assert.equal(found.mainMuted, false, 'the element let go of is unmuted');
  await page.evaluate(() => document.getElementById('other-video').pause());
  await page.waitForFunction(() => !window.sensorium.soundState().playing, null, { timeout: 5000 });
});

pageTest('the voices: the page\'s track is the modules\' own render with the seed of lib/seed.js, and under the caps', async (page) => {
  // The Python draws the voices' seed from its own stream, which the page does not have (lib/sound/render.js), so the
  // track is held to the page's modules in node with the page's seed; sound.test.mjs holds those to the Python.
  const voices = { ...SOUND_PROFILE, name: 'voices-test', sound: deliriants8.sound };
  await loadClip(page, clip, 'sound.webm');
  const mark = await soundMark(page);
  await chooseProfile(page, voices, 'voices-test.json');
  const state = await soundSettled(page, mark);
  assert.equal(state.made.used, true, 'the voices change the sound');
  const input = await pageTrack(page, 'input');
  const made = await pageTrack(page, 'made');
  const profile = parseProfile(voices, EFFECTS, () => true, null, SOUND_EFFECTS);
  // Every voice is cut from the readings (AU-18), so node is given them as the Python reads them; the page decodes its
  // own in the browser. Until AU-18 this draft's voices were made in code and node was given no readings.
  const mine = renderSound(f64(input.channels), input.rate, profile, 0.5, { recordings: pythonReadings() });
  assert.equal(mine.changed, true);
  const worst = largestDifference(made.channels, mine.samples);
  assert.ok(worst <= 1e-5, `the page's track is ${worst} from the modules' render in node`);
  const none = renderSound(f64(input.channels), input.rate, profile, 0.5, { recordings: null });
  assert.ok(largestDifference(mine.samples, none.samples) > 1e-3, 'and the readings are heard in it');
  assert.ok(largestDifference(made.channels, input.channels) > 1e-3, 'the voices are in the track');
  assertUnderCaps(made.channels, input.channels, input.rate, 'the voices at 0.5');
});

pageTest('the wait for the sound waits for the track asked for, though the profile file is read late (CI run 47025809288)', async (page) => {
  await loadClip(page, clip, 'sound.webm');
  await page.waitForFunction(() => { const s = window.sensorium.soundState(); return s.state === 'ready' && !s.busy; }, null, { timeout: 30000 });
  // The page reads a profile file 1.5 seconds late, as a slow machine might be slow to.
  await page.evaluate(() => {
    const text = Blob.prototype.text;
    Blob.prototype.text = function late() { return new Promise((done) => setTimeout(done, 1500)).then(() => text.call(this)); };
  });
  const mark = await soundMark(page);
  await chooseProfile(page, SOUND_PROFILE, 'sound-test.json');
  // The old wait, "read and not busy", is met at once, before the page has the profile: no track has been made yet.
  await page.waitForFunction(() => { const s = window.sensorium.soundState(); return s.state !== 'decoding' && !s.busy; }, null, { timeout: 5000, polling: 50 });
  assert.equal((await soundState(page)).made, null, 'the old wait reads the state before the page has asked');
  const state = await soundSettled(page, mark);
  assert.equal(state.made?.used, true, 'the wait from the mark ends on the profile\'s track');
  assert.equal(state.mode, 'web');
});

pageTest('nothing changes for a profile with no sound list, a video without sound, or a picture', async (page) => {
  await loadClip(page, clip, 'sound.webm');
  let mark = await soundMark(page);
  await chooseProfile(page, example, 'example.json');
  let state = await soundSettled(page, mark);
  assert.equal(state.state, 'ready');
  assert.equal(state.mode, 'element', 'the element plays its own sound');
  assert.equal(state.muted, false);
  assert.equal(await page.locator('#sound-gate').isVisible(), false);
  await chooseProfile(page, SOUND_PROFILE, 'sound-test.json');
  mark = await soundMark(page);
  await loadClip(page, silent, 'silent.webm');
  state = await soundSettled(page, mark);
  assert.equal(state.state, 'unavailable', 'a video without sound');
  assert.equal(state.muted, false);
  assert.equal(await page.locator('#sound-gate').isVisible(), false);
  await page.locator('#picture-file').setInputFiles(path.join(ROOT, 'web/sample.png'));
  await page.locator('#position').waitFor({ state: 'hidden' }); // a photo has a play button and no position (WB-66)
  assert.equal((await soundState(page)).state, 'none', 'a picture');
  assert.equal(await page.locator('#sound-gate').isVisible(), false);
});

pageTest('Save video puts the changed sound in the file, and it is within the caps of the input', async (page) => {
  await loadWithSound(page);
  const saved = await saveAndWait(page);
  assert.equal(saved.state, 'done', saved.words);
  assert.match(saved.words, /With the sound the profile gives/);
  const out = path.join(folder, 'saved.webm');
  const input = path.join(folder, 'input.webm');
  const bytes = await download(page, out);
  fs.writeFileSync(input, clip);
  // Decoded by the browser: the saved sound is changed, and measured as `sensorium loudness` measures, within the caps.
  const mine = await browserDecode(page, bytes);
  const theirs = await browserDecode(page, clip);
  assert.ok(mine && mine.length === 2, 'the saved file has stereo sound');
  const length = Math.min(mine[0].length, theirs[0].length);
  assert.ok(largestDifference(mine.map((x) => x.subarray(0, length)), theirs.map((x) => x.subarray(0, length))) > 0.01, 'the saved sound is not the video\'s own');
  const measured = JSON.parse(uv(['web/tests/sound_values.py', 'loudness', soundFile(folder, f64(mine), 'saved'), soundFile(folder, f64(theirs), 'input'), 48000, 2]));
  assert.equal(measured.within, true, `decoded by the browser: ${JSON.stringify(measured)}`);
  // Decoded by ffmpeg and measured by `sensorium loudness`, where ffmpeg is on PATH. CI's browser job installs it, and there
  // (CI is set) its absence fails the test.
  const ffmpeg = spawnSync('ffmpeg', ['-version']);
  if (process.env.CI) assert.ok(!ffmpeg.error && ffmpeg.status === 0, 'ffmpeg is on PATH in CI, for `sensorium loudness`');
  if (!ffmpeg.error && ffmpeg.status === 0) {
    const said = uv(['sensorium', 'loudness', out, '--against', input]); // fails the test on any status but 0
    assert.match(said, /within the caps of the input/);
  } else {
    console.log('# no ffmpeg on PATH: `sensorium loudness` was not run; the browser-decoded measure above stands for it');
  }
});

for (const [width, height] of [[320, 568], [360, 640], [390, 844]]) {
  pageTest(`at ${width} by ${height} nothing scrolls sideways with the sound controls on show, and the tick box is at least 40 pixels high`, async (page) => {
    await loadWithSound(page);
    await page.locator('#sound-gate').scrollIntoViewIfNeeded();
    const found = await page.evaluate(() => ({
      page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      wide: [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5 && e.getBoundingClientRect().width > 0 && !e.closest('.visually-hidden') && !e.classList.contains('visually-hidden')).map((e) => `${e.tagName}#${e.id}.${e.className}`),
    }));
    assert.ok(found.page <= 0, `the page scrolls sideways by ${found.page} pixels`);
    assert.deepEqual(found.wide, []);
    const box = await page.locator('#sound-gate label').boundingBox();
    assert.ok(box.height >= 40, `the tick box's row is ${box.height} pixels high`);
    // Since WB-36 a sound effect's sliders are in a row under Tune that opens: it is opened before the slider is measured.
    await page.locator('#sound-controls .fx-head').first().click();
    const slider = await page.locator('#sound-0-muffling').boundingBox();
    assert.ok(slider.height >= 40, `a sound slider is ${slider.height} pixels high`);
  }, { width, height });
}

pageTest('the time to make the track for a 60-second stereo clip in the page (measured, not held)', async (page) => {
  const maker = await openPage(browser, site);
  let long;
  try {
    long = await soundClip(maker.page, { seconds: 60, fps: 5, width: 32, height: 18 });
  } finally {
    await maker.page.close();
  }
  await loadClip(page, long, 'long.webm');
  await page.waitForFunction(() => window.sensorium.soundState().state === 'ready', null, { timeout: 60000 });
  let mark = await soundMark(page);
  const started = Date.now();
  await chooseProfile(page, SOUND_PROFILE, 'sound-test.json');
  const state = await soundSettled(page, mark, 120000);
  const whole = Date.now() - started;
  assert.equal(state.made.used, true);
  console.log(`# 60 s of stereo sound at ${state.rate}: the worker made the track in ${state.made.took.toFixed(0)} ms; from choosing the profile to the track in place, ${whole} ms`);
  // The voices of the deliriants-8 draft at 1, beside its suppression.
  const again = Date.now();
  await chooseProfile(page, { ...SOUND_PROFILE, name: 'voices-test', sound: deliriants8.sound }, 'voices-test.json');
  // The profile is in use once its sliders are; the intensity is set after it, so that the track waited for is at 1.
  await page.locator('.sound-param[data-param="voices"]').waitFor({ state: 'attached', timeout: 10000 });
  mark = await soundMark(page);
  await setSlider(page, '#intensity', 1);
  const voiced = await soundSettled(page, mark, 120000);
  assert.equal(voiced.made.used, true);
  // The voices' sliders, and since AU-12 one each for `vary` and `deep`. `recorded` has none: it is gone (AU-18).
  for (const name of ['voices', 'vary', 'deep']) assert.equal(await page.locator(`.sound-param[data-param="${name}"]`).count(), 1, `a slider for ${name}`);
  assert.equal(await page.locator('.sound-param[data-param="recorded"]').count(), 0, 'no slider for recorded');
  console.log(`# 60 s of stereo sound at ${voiced.rate} with the voices at 1: the worker made the track in ${voiced.made.took.toFixed(0)} ms; from choosing the profile to the track in place, ${Date.now() - again} ms`);
  // The voices of deliriants-14 at 1 (the readings were read and decoded for deliriants-8's).
  const recorded = Date.now();
  const draft14 = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/drafts/deliriants-14.json'), 'utf8'));
  mark = await soundMark(page);
  await chooseProfile(page, { ...SOUND_PROFILE, name: 'recorded-test', sound: draft14.sound }, 'recorded-test.json');
  const heard = await soundSettled(page, mark, 120000);
  assert.equal(heard.made.used, true);
  console.log(`# 60 s of stereo sound at ${heard.rate} with the recorded voices of deliriants-14 at 1: the worker made the track in ${heard.made.took.toFixed(0)} ms; from choosing the profile to the track in place, ${Date.now() - recorded} ms`);
});

/** The four readings as the Python reads them, in the order of `RECORDINGS` (`recordings` of sound_values.py). */
function pythonReadings() {
  const bytes = uv(['web/tests/sound_values.py', 'recordings'], { encoding: 'buffer' });
  const end = bytes.indexOf(10);
  const head = JSON.parse(bytes.subarray(0, end).toString('utf8'));
  const all = new Float64Array(bytes.buffer.slice(bytes.byteOffset + end + 1, bytes.byteOffset + bytes.byteLength));
  let at = 0;
  return head.lengths.map((n) => { const part = all.slice(at, at + n); at += n; return part; });
}

/** The Python's `level` of `channels` at `rate`: { gain, same, channels }. */
function pythonLevel(channels, rate, name = 'own') {
  const bytes = uv(['web/tests/sound_values.py', 'level', soundFile(folder, channels, name), rate, channels.length], { encoding: 'buffer' });
  const end = bytes.indexOf(10);
  const head = JSON.parse(bytes.subarray(0, end).toString('utf8'));
  const body = bytes.subarray(end + 1);
  const all = new Float64Array(body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength));
  const size = all.length / channels.length;
  return { ...head, channels: channels.map((_, c) => Float64Array.from({ length: size }, (_, n) => all[n * channels.length + c])) };
}

pageTest('levelling (AU-16): ticked by default, a quiet video plays levelled at every intensity with the Python\'s gain, intensity 0 is the levelled input, and unticked, remembered, the element plays its own sound', async (page) => {
  await loadClip(page, quiet, 'quiet.webm');
  let mark = await soundMark(page);
  await chooseProfile(page, example, 'example.json');
  let state = await soundSettled(page, mark);
  assert.equal(await page.locator('#level-gate').isVisible(), true, 'the box shows for a video with sound');
  assert.equal(await page.locator('#sound-level').isChecked(), true, 'on by default');
  assert.equal(await page.locator('#sound-gate').isVisible(), false, 'a profile with no sound list');
  const box = await page.locator('#level-gate label').boundingBox();
  assert.ok(box.height >= 40, `the box's row is ${box.height} pixels high`);
  // With no sound list, the levelled sound plays here and the element is muted.
  assert.equal(state.levelled, true);
  assert.equal(state.mode, 'web', 'the page plays the levelled sound');
  assert.equal(state.muted, true, 'the element is muted');
  const own = await pageTrack(page, 'own');
  const input = await pageTrack(page, 'input');
  const python = pythonLevel(f64(own.channels), own.rate);
  console.log(`# the quiet clip is levelled by ${(20 * Math.log10(state.levelling)).toFixed(2)} dB in the page and ${(20 * Math.log10(python.gain)).toFixed(2)} dB by the Python (${Math.abs(state.levelling - python.gain).toExponential(1)} apart)`);
  assert.ok(python.gain > 10, `levelling raises the quiet clip (gain ${python.gain})`);
  assert.ok(Math.abs(state.levelling - python.gain) <= 1e-9 * python.gain, `the page's gain ${state.levelling} against the Python's ${python.gain}`);
  assert.ok(largestDifference(input.channels, python.channels) <= 1e-6, 'the sound the effects start from is the Python\'s levelled sound');
  assert.equal(largestDifference((await pageTrack(page, 'made')).channels, input.channels), 0, 'the track is the levelled sound');
  assert.match(await page.locator('#level-note').textContent(), /raises this video's sound by \d+\.\d dB/);
  // Intensity 0 with a sound list: the levelled input, with no effect applied.
  await setSlider(page, '#intensity', 0);
  mark = await soundMark(page);
  await chooseProfile(page, SOUND_PROFILE, 'sound-test.json');
  state = await soundSettled(page, mark);
  assert.equal(state.made.used, false, 'intensity 0 applies no effect');
  const atZero = await pageTrack(page, 'made');
  assert.equal(largestDifference(atZero.channels, input.channels), 0, 'intensity 0 gives the levelled input');
  assert.ok(largestDifference(atZero.channels, own.channels) > 1e-3, 'and not the video\'s own sound');
  assert.equal(state.mode, 'web');
  // At 0.5 the track is the Python's render of the levelled sound, under the levelled sound's caps.
  mark = await soundMark(page);
  await setSlider(page, '#intensity', 0.5);
  await soundSettled(page, mark);
  await assertPython(page, 0.5, 'levelled, at 0.5');
  // Unticked: the track is made again from the video's own sound and its caps.
  mark = await soundMark(page);
  await page.locator('#sound-level').click();
  state = await soundSettled(page, mark);
  assert.equal(state.levelled, false);
  assert.equal(largestDifference((await pageTrack(page, 'input')).channels, own.channels), 0, 'unticked, the effects start from the video\'s own sound');
  assert.equal(state.heard.serial, state.made.serial, 'the new track came in');
  await assertPython(page, 0.5, 'not levelled, at 0.5');
  // Remembered: a new visit finds the box unticked, and with no sound list the element plays its own sound, as before.
  await page.reload();
  await ready(page);
  assert.equal(await page.locator('#sound-level').isChecked(), false, 'remembered');
  await loadClip(page, quiet, 'quiet.webm');
  mark = await soundMark(page);
  await chooseProfile(page, example, 'example.json');
  state = await soundSettled(page, mark);
  assert.equal(state.mode, 'element', 'the element plays its own sound');
  assert.equal(state.muted, false);
  assert.ok(state.levelling > 10, 'levelling would raise it');
  // Ticked again, the levelled sound plays here.
  mark = await soundMark(page);
  await page.locator('#sound-level').click();
  state = await soundSettled(page, mark);
  assert.equal(state.mode, 'web');
  assert.equal(state.levelled, true);
  assert.ok(largestDifference((await pageTrack(page, 'made')).channels, input.channels) <= 1e-6, 'the levelled sound');
});

pageTest('Save video levels the sound when the box is ticked (AU-16): the saved sound is within the caps of the levelled input and over those of the input itself', async (page) => {
  await loadClip(page, quiet, 'quiet.webm');
  let mark = await soundMark(page);
  await chooseProfile(page, SOUND_PROFILE, 'sound-test.json');
  await soundSettled(page, mark);
  const saved = await saveAndWait(page);
  assert.equal(saved.state, 'done', saved.words);
  assert.match(saved.words, /With the sound the profile gives/);
  const out = path.join(folder, 'saved-levelled.webm');
  const input = path.join(folder, 'quiet.webm');
  const bytes = await download(page, out);
  fs.writeFileSync(input, quiet);
  const mine = await browserDecode(page, bytes);
  const theirs = await browserDecode(page, quiet);
  const files = [soundFile(folder, f64(mine), 'saved-levelled'), soundFile(folder, f64(theirs), 'quiet-input')];
  const levelled = JSON.parse(uv(['web/tests/sound_values.py', 'loudness', ...files, 48000, 2, 'level']));
  const plain = JSON.parse(uv(['web/tests/sound_values.py', 'loudness', ...files, 48000, 2]));
  console.log(`# the saved sound's loudest window ${(20 * Math.log10(levelled.window)).toFixed(2)} dB; the levelled input's cap ${(20 * Math.log10(levelled.cap)).toFixed(2)} dB, the input's ${(20 * Math.log10(plain.cap)).toFixed(2)} dB`);
  assert.equal(levelled.within, true, `within the caps of the levelled input: ${JSON.stringify(levelled)}`);
  assert.equal(plain.within, false, `over the caps of the input itself, so the levelling is in the file: ${JSON.stringify(plain)}`);
  const ffmpeg = spawnSync('ffmpeg', ['-version']);
  if (process.env.CI) assert.ok(!ffmpeg.error && ffmpeg.status === 0, 'ffmpeg is on PATH in CI, for `sensorium loudness`');
  if (!ffmpeg.error && ffmpeg.status === 0) {
    assert.match(uv(['sensorium', 'loudness', out, '--against', input, '--level']), /within the caps of the input/);
  }
  // Unticked, the saved sound is the video's own, with no levelling.
  mark = await soundMark(page);
  await page.locator('#sound-level').click();
  await soundSettled(page, mark);
  await page.locator('#sound-on').click();
  const again = await saveAndWait(page);
  assert.equal(again.state, 'done', again.words);
  assert.match(again.words, /own sound, unchanged/);
});

// WB-49: two rows of one name under Tune are told apart.
const soundRows = (page, n) => page.waitForFunction((count) => document.querySelectorAll('#sound-controls .fx').length === count, n);
const headings = (page, list) => page.locator(`#${list} .fx-head > span:first-child`).allTextContents();

pageTest('WB-49: the deliriant draft has auditory-distortion twice under Tune, Sound, and its two rows read ", 1 of 2" and ", 2 of 2"; opening the first leaves the second shut when the rows are built again', async (page) => {
  // The draft is data and changes (it took `static` on 2026-12-07), so the count of its rows is read from its file.
  const rowsOfDraft = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/deliriants-draft.json'), 'utf8')).sound.length;
  await page.locator('#profile-list').selectOption('deliriants-draft');
  await soundRows(page, rowsOfDraft);
  const sound = await headings(page, 'sound-controls');
  const twice = sound.filter((text) => /, \d of 2$/.test(text));
  assert.deepEqual(twice.map((text) => text.slice(-8)), [', 1 of 2', ', 2 of 2'], `the sound rows: ${JSON.stringify(sound)}`);
  assert.equal(new Set(sound).size, sound.length, 'no two sound rows read alike');
  assert.equal(sound.filter((text) => / of /.test(text)).length, 2, 'only the doubled effect is numbered');
  const rows = page.locator('#sound-controls .fx[data-effect="auditory-distortion"]');
  const head = (n) => rows.nth(n).locator('.fx-head');
  assert.equal(await head(0).getAttribute('aria-expanded'), 'false');
  await head(0).click();
  assert.equal(await head(0).getAttribute('aria-expanded'), 'true');
  // The rows are built again by choosing another profile and this one back.
  await page.locator('#profile-list').selectOption('lsd-draft');
  await page.locator('#profile-list').selectOption('deliriants-draft');
  await soundRows(page, rowsOfDraft);
  assert.equal(await head(0).getAttribute('aria-expanded'), 'true', 'the first stays open');
  assert.equal(await head(1).getAttribute('aria-expanded'), 'false', 'the second stays shut');
});

// The page's own drafts are data and change (the DMT draft took a second swept comb and room on 2026-12-06), so the
// case reads each draft's file: a list numbers exactly the rows whose effect it holds more than once, and no other.
pageTest('WB-49: in every draft the page lists, a row is numbered only where its list holds its effect more than once', async (page) => {
  let plain = 0;
  for (const name of JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/index.json'), 'utf8'))) {
    const file = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles', `${name}.json`), 'utf8'));
    await page.locator('#profile-list').selectOption(name);
    const lists = [['effect-controls', file.effects], ['sound-controls', file.sound ?? []]];
    // Wait for this draft's own rows in both lists: two drafts can hold the same number of rows, so a count alone can
    // be met by the rows of the draft chosen before.
    await page.waitForFunction((wanted) => wanted.every(([list, names]) => {
      const rows = [...document.querySelectorAll(`#${list} .fx`)].map((row) => row.dataset.effect);
      return rows.length === names.length && rows.every((effect, at) => effect === names[at]);
    }), lists.map(([list, uses]) => [list, uses.map((use) => use.effect)]));
    for (const [list, uses] of lists) {
      const names = uses.map((use) => use.effect);
      const doubled = names.filter((effect) => names.filter((other) => other === effect).length > 1).length;
      const found = await headings(page, list);
      assert.equal(found.length, names.length, `${name}, ${list}: ${JSON.stringify(found)}`);
      assert.equal(found.filter((text) => /, \d+ of \d+$/.test(text)).length, doubled, `${name}, ${list}: ${JSON.stringify(found)}`);
      if (doubled === 0) plain += 1;
    }
  }
  assert.ok(plain >= 5, `${plain} lists with no effect twice were looked at`);
});

pageTest('WB-49: a profile file with one picture effect twice numbers its two picture rows', async (page) => {
  const twice = { ...example, name: 'twice-test', effects: [example.effects[0], example.effects[0]] };
  await chooseProfile(page, twice, 'twice-test.json');
  await page.waitForFunction(() => document.querySelectorAll('#effect-controls .fx').length === 2);
  const got = await headings(page, 'effect-controls');
  const name = example.effects[0].effect;
  assert.deepEqual(got, [`${name}, 1 of 2`, `${name}, 2 of 2`]);
});
