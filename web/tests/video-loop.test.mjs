// WB-53: a chosen video loops, as the test video does, until the visitor pauses it, and its course runs through all its loops
// and starts again with no press: an 8-second clip's course over 4 loops goes 0, 1, 2, 3 and back to 0, near 0 in the course's last
// half second (since PF-05 the course starts 3 seconds before a chosen video's start, so its end is in loop 3 and not at that loop's end);
// a 30-second clip's course over one pass comes down near 0 and starts again; a clip the visitor paused,
// part-way or dragged to its end, does not start by itself, and at its end is drawn with its length as its time; and the
// sound goes round with the video, in step after the wrap and started no more than once across it. The clips are made in the
// test browser (`encodedClip`, `soundClip`) and never committed. Nothing here is shown to a person.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): With the default
// course and one press of Play, an 8-second clip's course over 4 loops goes 0, 1, 2, 3 and back to 0, traced on
// every animation frame (each loop jumped to 2 seconds before its end, each wrap played through), below 0.01 of the
// intensity set in the last half second of the course and climbing again after it; with `video.loop` left unset it
// stays in loop 0. Over a wrap of a clip with sound the track plays after it within 0.05 seconds of the video, and
// `AudioBufferSourceNode.start` is called at most once across it (three times without the player's in-step check).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from './support.mjs';
import { openAndWait, chooseProfile, setSlider, draws } from './uitools.mjs';
import { loadClip } from './videotools.mjs';
import { encodedClip } from './playtools.mjs';
import { soundClip, soundMark, soundSettled } from './soundtools.mjs';

const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));
const ketamine7 = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/drafts/ketamine-7.json'), 'utf8'));
const SOUND_PROFILE = {
  format: 1,
  name: 'loop-sound-test',
  class: 'test',
  about: 'A profile for the tests: the sound list of the ketamine-7 draft and no picture effect. It stands for no substance.',
  effects: [],
  sound: ketamine7.sound,
};
const INTENSITY = 0.8;

let site, browser, short, long, sounding;
before(async () => {
  site = await serve();
  browser = await launch();
  const maker = await openPage(browser, site);
  try {
    short = await encodedClip(maker.page, { width: 64, height: 36, seconds: 8, fps: 12 });
    long = await encodedClip(maker.page, { width: 64, height: 36, seconds: 30, fps: 12 });
    sounding = await soundClip(maker.page, { seconds: 4 });
  } finally {
    await maker.page.close();
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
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

/** Records `courseState()` on every animation frame into `window.__course`, with the video's own `paused`. */
const traceCourse = (page) => page.evaluate(() => {
  window.__course = [];
  const step = () => {
    const s = window.sensorium.courseState();
    window.__course.push({ lap: s.lap, seconds: s.seconds, at: s.at, rise: s.rise, now: s.now, paused: window.sensorium.videoElement()?.paused ?? null });
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
});

/** Moves the video to `seconds` as the position slider does: a jump, which stays in the loop of the course it is in. */
const moveTo = (page, seconds) => page.locator('#position').evaluate((input, at) => {
  input.value = String(at);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}, seconds);

const lapNow = (page) => page.evaluate(() => window.sensorium.courseState().lap);
const videoOf = (page) => page.evaluate(() => { const v = window.sensorium.videoElement(); return { time: v.currentTime, paused: v.paused, ended: v.ended, loop: v.loop, duration: v.duration }; });

/** The laps a trace went through, each run of the same lap once. */
const lapsOf = (trace) => trace.map((r) => r.lap).filter((lap, i, all) => i === 0 || lap !== all[i - 1]);

/** The example profile at INTENSITY with a chosen clip, and the default course (a third up and a third down). */
async function withCourse(page, bytes, name) {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', INTENSITY);
  await loadClip(page, bytes, name);
  assert.equal(await page.locator('#rise').inputValue(), 'third');
  assert.equal(await page.locator('#fall').inputValue(), 'third');
}

pageTest('a chosen 8-second clip loops with no press: its course over 4 loops goes 0, 1, 2, 3 and back to 0, comes down near 0 in the last half second of the course and climbs again after it', async (page) => {
  await withCourse(page, short, 'short.webm');
  const length = (await videoOf(page)).duration;
  assert.ok(Math.abs(length - 8) < 0.1, `the clip is 8 seconds: ${length}`);
  assert.equal((await page.evaluate(() => window.sensorium.courseState())).loops, 4, 'the course runs over 4 loops of it');
  assert.equal((await videoOf(page)).loop, true, 'the video loops');
  await traceCourse(page);
  const started = Date.now();
  // Each loop is jumped to 2 seconds before its end (a jump stays in its loop), and the wrap itself is played through. The page goes the whole
  // way by itself, by looks at what `traceCourse` records: each move is made in the look that finds its place, and no look comes after it.
  await page.evaluate((clip) => {
    window.__passed = []; // the loops gone through
    const input = document.getElementById('position');
    const move = (at) => { input.value = String(at); input.dispatchEvent(new Event('input', { bubbles: true })); return window.__course.length; };
    const until = (done, from = 0) => new Promise((resolve) => {
      const look = () => { if (window.__course.slice(from).some(done)) resolve(); else requestAnimationFrame(look); };
      look();
    });
    (async () => {
      await until((s) => s.paused === false, window.__course.length);
      for (const lap of [0, 1, 2, 3]) {
        let from = window.__course.length;
        await until((s) => s.lap === lap, from);
        if (lap === 3) {
          // The course ends in this loop, as many seconds in as it had when the clip was chosen: played through from 2 seconds before.
          const { from: start, span } = window.sensorium.courseState();
          const end = start + span.length - 3 * clip;
          window.__end = end;
          from = move(end - 2);
          await until((s) => s.lap === 3 && s.at < 5 && s.seconds > end + 1, from);
        }
        from = move(clip - 2);
        await until((s) => s.lap === lap && s.seconds >= clip - 1.9, from);
        await until((s) => s.lap === (lap + 1) % 4, from);
        window.__passed.push(lap);
      }
      await until((s) => s.lap === 0 && s.seconds >= 1.5 && s.seconds < 6, window.__course.length); // loop 0 again, played on from its start
      window.__whole = window.__course.slice();
    })();
  }, length);
  await page.locator('#play').click(); // the only press
  for (const lap of [0, 1, 2]) await page.waitForFunction((n) => window.__passed.includes(n), lap);
  const courseEnd = await (await page.waitForFunction(() => window.__end)).jsonValue();
  assert.ok(courseEnd > 2 && courseEnd < length - 2.5, `the course ends ${courseEnd} seconds into loop 3`);
  await page.waitForFunction(() => window.__passed.includes(3));
  const trace = await (await page.waitForFunction(() => window.__whole)).jsonValue();
  console.log(`# the 8-second clip's four loops and the start of the fifth took ${((Date.now() - started) / 1000).toFixed(1)} s, ${trace.length} records`);
  const played = trace.slice(trace.findIndex((r) => r.paused === false));
  assert.ok(played.every((r) => r.paused === false), 'it was never paused after the press: nothing stopped it');
  const laps = lapsOf(played);
  assert.deepEqual(laps, [0, 1, 2, 3, 0], 'the course went through its four loops and started again');
  const end = trace.filter((r) => r.lap === 3 && r.at >= 4 * length - 0.5);
  assert.ok(end.length > 0, 'frames of the last half second of the course were shown');
  const worst = Math.max(...end.map((r) => r.now));
  console.log(`# the last half second of the course: ${end.length} records, the largest intensity ${worst.toFixed(4)} of ${INTENSITY}`);
  assert.ok(worst < 0.01 * INTENSITY, `the come-down is near 0 at the end of the course: ${worst}`);
  const again = trace.slice(trace.findLastIndex((r) => r.at >= 4 * length - 0.5) + 1);
  assert.ok(again.length > 2 && again.at(-1).lap === 0, 'the course was played again, into loop 0');
  assert.ok(again.at(-1).now > again[0].now && again.at(-1).now > 0.01 * INTENSITY, `after it, it climbs again: ${again[0].now} to ${again.at(-1).now}`);
  assert.ok(again.every((r) => Math.abs(r.rise - (4 * length) / 3) < 1e-6), 'over a third of the course, as the list says');
}, { course: null });

pageTest('a chosen 30-second clip loops with no press: its course over one pass comes down near 0 in its last half second and starts again from its start', async (page) => {
  await withCourse(page, long, 'long.webm');
  const length = (await videoOf(page)).duration;
  assert.ok(Math.abs(length - 30) < 0.1, `the clip is 30 seconds: ${length}`);
  assert.equal((await page.evaluate(() => window.sensorium.courseState())).loops, 1, 'the course runs over one pass');
  await traceCourse(page);
  const started = Date.now();
  await page.locator('#play').click();
  await page.waitForFunction(() => window.sensorium.courseState().seconds > 0.1);
  const { from } = await page.evaluate(() => window.sensorium.courseState());
  const over = from + length; // the second of the clip at which its course ends (PF-05)
  await moveTo(page, over - 2.5);
  await page.waitForFunction((at) => window.sensorium.courseState().seconds >= at, over - 2.4);
  await page.waitForFunction(() => window.sensorium.courseState().at < 2); // the end of the course, played through
  await page.waitForTimeout(500);
  await page.waitForFunction(() => window.sensorium.courseState().seconds < 2); // and the wrap of the clip
  // The trace is taken in the look that finds it there, so that no frame after second 2 is in it, however slow the machine.
  const trace = await (await page.waitForFunction(() => { const s = window.sensorium.courseState(); return s.seconds > 0.1 && s.seconds < 2 ? window.__course.slice() : null; })).jsonValue();
  console.log(`# the 30-second clip's last seconds and its wrap took ${((Date.now() - started) / 1000).toFixed(1)} s, ${trace.length} records`);
  const lastEnd = trace.findLastIndex((r) => r.at >= length - 0.5);
  assert.ok(lastEnd >= 0, 'frames of the last half second were shown');
  const end = trace.filter((r) => r.at >= length - 0.5);
  const worst = Math.max(...end.map((r) => r.now));
  console.log(`# the last half second: ${end.length} records, the largest intensity ${worst.toFixed(4)} of ${INTENSITY}`);
  assert.ok(worst < 0.01 * INTENSITY, `the come-down is near 0 at the end of the course: ${worst}`);
  const again = trace.slice(lastEnd + 1);
  assert.ok(again.length > 2 && again.every((r) => r.at < 6 && r.paused === false && r.lap === 0), 'it played on from the start of its course, with no press');
  assert.ok(again.at(-1).seconds < 2, 'and round the clip');
  assert.ok(again.at(-1).now > again[0].now, `and it climbs again: ${again[0].now} to ${again.at(-1).now}`);
}, { course: null });

pageTest('a chosen clip the visitor paused does not start by itself, part-way or dragged to its end, and at its end it is drawn with the video\'s length as its time', async (page) => {
  await withCourse(page, short, 'short.webm');
  await page.locator('#play').click();
  await page.waitForFunction(() => window.sensorium.videoElement().currentTime > 1);
  await page.locator('#play').click(); // paused part-way
  await page.waitForTimeout(300);
  const part = await videoOf(page);
  assert.equal(part.paused, true);
  await page.waitForTimeout(3000);
  const later = await videoOf(page);
  assert.equal(later.paused, true, 'paused part-way, it stays paused');
  assert.equal(later.time, part.time, 'and it stays where it was');
  // Dragged to its end while paused.
  await moveTo(page, part.duration);
  await page.waitForFunction((d) => window.sensorium.videoElement().currentTime >= d, part.duration);
  await page.waitForFunction((d) => window.sensorium.courseState().seconds === d, part.duration); // and its frame is drawn
  await page.waitForTimeout(800);
  const shown = await draws(page);
  const atEnd = await videoOf(page);
  await page.waitForTimeout(3000);
  const after3 = await videoOf(page);
  assert.equal(after3.paused, true, 'dragged to its end, it stays paused');
  assert.equal(after3.time, atEnd.time, 'and stays at its end');
  assert.equal(after3.ended, false, 'a video that loops is never `ended`');
  assert.equal(await draws(page), shown, 'and nothing more is drawn');
  const state = await page.evaluate(() => window.sensorium.courseState());
  assert.equal(state.seconds, part.duration, `the picture at the end is drawn with the video's length as its time: ${state.seconds} of ${part.duration}`);
}, { course: null });

pageTest('the sound goes round with a chosen clip: after the wrap the track plays in step with the video, and it was started no more than once across the wrap', async (page) => {
  await loadClip(page, sounding, 'sound.webm');
  const mark = await soundMark(page);
  await chooseProfile(page, SOUND_PROFILE, 'loop-sound-test.json');
  await soundSettled(page, mark);
  const length = (await videoOf(page)).duration;
  await page.evaluate(() => {
    window.__starts = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.__starts.push({ at: performance.now(), videoTime: window.sensorium.videoElement().currentTime });
      return start.apply(this, args);
    };
  });
  await page.locator('#play').click();
  await page.waitForFunction(() => window.sensorium.soundState().playing);
  await moveTo(page, length - 1.5);
  await page.waitForFunction((at) => { const s = window.sensorium.soundState(); return s.playing && s.videoTime >= at; }, length - 1.4, { polling: 25 });
  await page.waitForTimeout(300); // the start that the move made has been made
  const before = await page.evaluate(() => window.__starts.length);
  await page.waitForFunction(() => window.sensorium.soundState().videoTime < 1, null, { polling: 25 }); // the wrap
  await page.waitForFunction(() => window.sensorium.soundState().videoTime >= 1, null, { polling: 25 });
  const state = await page.evaluate(() => window.sensorium.soundState());
  const starts = (await page.evaluate(() => window.__starts.slice())).slice(before);
  console.log(`# across the wrap the track was started ${starts.length} time(s): ${JSON.stringify(starts)}; after it the track is at ${state.position}, the video at ${state.videoTime}`);
  assert.equal(state.playing, true, 'after the wrap the track plays');
  let apart = Math.abs(state.position - state.videoTime);
  apart = Math.min(apart, length - apart);
  assert.ok(apart <= 0.05, `the track is at ${state.position} and the video at ${state.videoTime}`);
  assert.ok(starts.length <= 1, `the track was started ${starts.length} times across the wrap`);
  await page.locator('#play').click();
});

// HK-26: a frame the browser presented from before a move, whose callback runs after the move, is not taken for the video
// going back a loop. The page's `requestVideoFrameCallback` callback is kept (`window.__rvfc`); while the test calls it itself
// (`window.__calling`) the page's asking for the next frame is swallowed, so that no second chain of calls starts.
const KEEP_FRAME_CALLBACK = () => {
  const ask = HTMLVideoElement.prototype.requestVideoFrameCallback;
  HTMLVideoElement.prototype.requestVideoFrameCallback = function (callback) {
    window.__rvfc = callback;
    if (window.__calling) return 0;
    return ask.call(this, callback);
  };
};

pageTest('a frame from before a move, presented after it, does not send the course back a loop: a paused 8-second clip in loop 0 moved to 6 seconds stays in loop 0', async (page) => {
  await withCourse(page, short, 'short.webm');
  assert.equal((await page.evaluate(() => window.sensorium.courseState())).loops, 4, 'the course runs over 4 loops of it');
  assert.equal((await videoOf(page)).paused, true, 'the clip is paused');
  assert.equal(await lapNow(page), 0, 'it starts in loop 0');
  const laps = await page.evaluate(() => {
    const input = document.getElementById('position');
    input.value = '6';
    input.dispatchEvent(new Event('input', { bubbles: true })); // the move, as `moveTo` makes it
    const call = (mediaTime) => {
      window.__calling = true;
      try { window.__rvfc(performance.now(), { mediaTime }); } finally { window.__calling = false; }
      return window.sensorium.courseState().lap;
    };
    return { stale: call(0.1), moved: call(6.0) }; // a frame from before the move, then the move's own frame
  });
  console.log(`# after the stale frame the loop is ${laps.stale}, after the move's own frame ${laps.moved}`);
  assert.equal(laps.moved, 0, `the move stays in loop 0: ${JSON.stringify(laps)}`);
  await page.waitForFunction(() => window.sensorium.videoElement().currentTime >= 5.9 && !window.sensorium.videoElement().seeking);
  await page.waitForTimeout(300);
  assert.equal(await lapNow(page), 0, 'and is still in loop 0 once the move has landed');
}, { course: null, init: KEEP_FRAME_CALLBACK });
