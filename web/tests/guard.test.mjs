// WB-10: the guard's state machine (web/lib/guard.js), with no graphics: frames are made of flat grids of block
// luminance, so that every step of its rules can be held to what the order says. A picture that flashes here is a
// list of numbers and is never drawn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Guard, FALL, CLIMB, CALM, MAX_STEP } from '../lib/guard.js';
import { GRID } from '../lib/flash.js';

const BLOCKS = GRID[0] * GRID[1];
const flat = (value) => new Float32Array(BLOCKS).fill(value);
const FPS = 30;

/** Relative luminance of a grey given as an sRGB number from 0 to 1, rounded to 8 bits as a drawn frame is. */
const lum8 = (v) => {
  const s = Math.round(Math.min(1, Math.max(0, v)) * 255) / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

/**
 * Feeds the guard frames of a flat grey (0.5 sRGB) through a made-up effect that multiplies it by `1 - depth` (dark first) and
 * by 1 in turn, `hz` cycles a second, from `from` to `to` seconds, drawn with the guard's `d`: the lane's model of the damper.
 * Returns what each frame was drawn with and the guard.
 */
function simulate({ hz, depth = 0.5, seconds = 10, fps = FPS, from = 0, to = Infinity, guard = new Guard(), start = 0 }) {
  const drawn = [];
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    const t = start + i / fps;
    const dark = t >= from && t < to && Math.floor(t * 2 * hz + 1e-9) % 2 === 0;
    const render = 0.5 * (dark ? 1 - depth : 1);
    const d = guard.begin(t, false);
    const out = 0.5 + d * (render - 0.5);
    guard.finish({ input: flat(lum8(0.5)), output: flat(lum8(out)) }, t, false);
    drawn.push({ t, d, acts: guard.acts.length, stay: guard.stay, mode: guard.mode, videoFlash: guard.videoFlash });
  }
  return { drawn, guard };
}

/** One frame given as two flat levels, with the guard's usual calls. Returns the `d` it was drawn with. */
function feed(guard, t, { input = 0.3, output = 0.3, repeat = false } = {}) {
  const d = guard.begin(t, repeat);
  guard.finish({ input: flat(input), output: flat(output) }, t, repeat);
  return d;
}

const round2 = (list) => list.map((x) => Math.round(x * 100) / 100);

test('a source of 4 flashes a second: the guard acts at 0.5, 3.9 and 7.13 seconds of drawn time, and stays down after the third', () => {
  const { drawn, guard } = simulate({ hz: 4 });
  assert.deepEqual(round2(guard.acts), [0.5, 3.9, 7.13], 'the lane\'s model of the damper gave these');
  assert.equal(guard.stay, true);
  assert.equal(drawn.at(-1).d, 0);
  assert.equal(drawn.find((f) => f.d < 1)?.t.toFixed(3), '0.533', 'the first frame drawn with d below 1 is the one after the first act');
});

test('d falls in a straight line to 0 over a quarter of a second, and the line met while it falls is not another act', () => {
  const { drawn } = simulate({ hz: 4, seconds: 3 });
  const first = drawn.findIndex((f) => f.d < 1);
  for (let k = 0; k < 7; k++) {
    assert.ok(Math.abs(drawn[first + k].d - (1 - ((k + 1) / FPS) / FALL)) < 1e-9, `frame ${k} of the fall: ${drawn[first + k].d}`);
  }
  assert.equal(drawn[first + 7].d, 0, 'the eighth step reaches 0 and stops there');
  assert.ok(drawn.slice(first, first + 60).every((f) => f.acts === 1), 'one act: the line, met while d falls and while it is 0, is no act');
});

test('d stays at 0 until the worst block has made under one flash for a second, then climbs in a straight line over two seconds', () => {
  const { drawn, guard } = simulate({ hz: 4, seconds: 12, to: 1.5 }); // the source stops flashing at 1.5 seconds
  const at0 = drawn.findIndex((f) => f.d === 0);
  const climbing = drawn.findIndex((f, i) => i > at0 && f.d > 0);
  assert.ok(climbing > 0);
  // The first climbing frame: the calm began at the first frame with the worst block under 1 and held for 1 second.
  assert.ok(drawn[climbing].t - drawn[at0].t >= CALM, `d is held at 0 for ${drawn[climbing].t - drawn[at0].t} seconds`);
  for (let k = 0; k < 20; k++) assert.ok(Math.abs(drawn[climbing + k].d - (k + 1) / FPS / CLIMB) < 1e-9, `step ${k} of the climb`);
  const top = drawn.findIndex((f, i) => i > climbing && f.d === 1);
  assert.ok(top > 0 && Math.abs(drawn[top].t - drawn[climbing - 1].t - CLIMB) < 1 / FPS, `it climbs over ${drawn[top].t - drawn[climbing - 1].t} seconds`);
  assert.equal(guard.acts.length, 1);
  assert.equal(guard.stay, false);
  assert.equal(drawn.at(-1).d, 1);
});

test('the worst block must stay under one flash for the whole second: a flash that comes back starts the second again', () => {
  const guard = new Guard();
  // An act first: the output swings where the input is flat, 4 times a second, for the first second.
  let t = 0;
  for (; t < 1.2; t += 1 / FPS) feed(guard, t, { input: 0.3, output: Math.floor(t * 8) % 2 ? 0.3 : 0.1 });
  assert.equal(guard.acts.length, 1);
  assert.equal(guard.mode === 'fall' || guard.mode === 'down', true);
  // Now the output is flat as the input. The window drains, the worst block falls under 1, and the second begins.
  const calmFrom = () => guard.calm;
  let began = null;
  for (; t < 6; t += 1 / FPS) {
    // At 3 seconds one flash comes back: the output dips once and returns, in two frames.
    const dip = Math.abs(t - 3) < 1 / FPS;
    feed(guard, t, { input: 0.3, output: dip ? 0.1 : 0.3 });
    if (began === null && calmFrom() !== null) began = t;
    if (guard.mode === 'climb' || guard.mode === 'up') break;
  }
  // A single dip and its return is one flash (two swings): the worst block is 1, which is not under 1, so the calm starts over.
  assert.ok(began !== null && began < 3, 'the calm began before the flash that came back');
  // The flash that came back stays in the window for a second, with the worst block at 1 (not under it), and then the calm
  // must hold for a whole second again: it lets go a second and a second after 3, not a second after.
  assert.ok(t > 3 + 2 - 0.1, `it let go at ${t}: the window of the flash that came back (1 second) and a whole second of calm after 3`);
});

test('an act during the climb starts a fall from where d is', () => {
  const { drawn, guard } = simulate({ hz: 4, seconds: 5 });
  assert.equal(guard.acts.length, 2);
  const secondAct = guard.acts[1];
  const i = drawn.findIndex((f) => f.t > secondAct - 1e-9) ; // the frame on which the guard acted is drawn before it acts
  const before = drawn[i].d;
  assert.ok(before > 0.2 && before < 1, `d was ${before} when the second act came`);
  assert.ok(Math.abs(drawn[i + 1].d - (before - 1 / FPS / FALL)) < 1e-9, 'it falls from there, in the same straight line');
  assert.equal(drawn[i + 1].mode, 'fall');
});

test('three acts within 60 seconds of the guard\'s own clock keep d at 0; a jump does not move that clock', () => {
  // Three bursts of flashing, 100 seconds apart in the video's seconds, each reached by a jump.
  const guard = new Guard();
  // Each burst flashes for 1.5 seconds and then the picture is steady for 6.5 more, long enough for d to climb back to 1.
  simulate({ hz: 4, seconds: 8, guard, start: 0, to: 1.5 });
  assert.equal(guard.acts.length, 1);
  assert.equal(guard.stay, false);
  assert.equal(guard.d, 1);
  guard.jump();
  simulate({ hz: 4, seconds: 8, guard, start: 100, to: 101.5 });
  assert.equal(guard.acts.length, 2);
  assert.equal(guard.stay, false);
  guard.jump();
  const { drawn } = simulate({ hz: 4, seconds: 8, guard, start: 200 });
  assert.equal(guard.acts.length, 3, 'three acts');
  assert.ok(guard.acts[2] - guard.acts[0] < 60, `within ${guard.acts[2] - guard.acts[0]} seconds of the clock, though 200 seconds apart in the video`);
  assert.equal(guard.stay, true);
  assert.equal(drawn.at(-1).d, 0);
});

test('acts spread over more than 60 seconds of drawn time do not make it stay', () => {
  const guard = new Guard();
  // A burst of 1.5 seconds, then calm frames of a flat picture for 40 seconds, three times.
  let t = 0;
  for (let round = 0; round < 3; round++) {
    simulate({ hz: 4, seconds: 1.5, guard, start: t });
    t += 1.5;
    for (let end = t + 40; t < end; t += 1 / FPS) feed(guard, t, { input: 0.3, output: 0.3 });
  }
  assert.equal(guard.acts.length, 3, 'three acts, 41.5 seconds apart');
  assert.equal(guard.stay, false, 'the first has left the minute by the third');
});

test('while it stays, d never climbs; retry lets it climb from the next new frame and forgets the acts', () => {
  const { guard } = simulate({ hz: 4, seconds: 9 });
  assert.equal(guard.stay, true);
  let t = 9;
  for (; t < 40; t += 1 / FPS) assert.equal(feed(guard, t, { input: 0.3, output: 0.3 }), 0, 'd holds at 0 through 30 seconds of calm');
  guard.retry();
  assert.equal(guard.stay, false);
  assert.deepEqual(guard.acts, []);
  assert.equal(guard.d, 0, 'pressing the button moves nothing by itself');
  const first = feed(guard, t, { input: 0.3, output: 0.3 }); // the first new frame: its step is from the last new frame, 1/30
  assert.ok(Math.abs(first - 1 / FPS / CLIMB) < 1e-9, `the first frame after the button is drawn with ${first}`);
  assert.ok(feed(guard, t + 1 / FPS, { input: 0.3, output: 0.3 }) > first);
});

test('retry while d is still falling turns the fall into a climb', () => {
  const guard = new Guard();
  simulate({ hz: 4, seconds: 7.2, guard });
  // The third act came at 7.13: the guard is falling now.
  assert.equal(guard.stay, true);
  assert.equal(guard.mode, 'fall');
  guard.retry();
  assert.equal(guard.mode, 'climb');
});

test('the step is held to half a second, and is 0 for the first frame, after a jump and after the second goes back', () => {
  const guard = new Guard();
  // Fall: an act at once from a flashing output.
  for (let t = 0; t < 1; t += 1 / FPS) feed(guard, t, { input: 0.3, output: Math.floor(t * 8) % 2 ? 0.3 : 0.1 });
  assert.equal(guard.mode === 'fall' || guard.mode === 'down', true);
  // Let it settle at 0 and climb a little.
  let t = 1;
  for (; guard.mode !== 'climb'; t += 1 / FPS) feed(guard, t, { input: 0.3, output: 0.3 });
  const d0 = guard.d;
  assert.equal(d0, 0, 'the climb has not yet moved');
  // Frames far apart: a skipped stretch of 30 seconds moves d by the held 0.5 seconds only.
  assert.ok(Math.abs(feed(guard, t + 30, { input: 0.3, output: 0.3 }) - MAX_STEP / CLIMB) < 1e-9);
  const d1 = guard.d;
  // A jump: the first new frame after it does not move d, wherever it is.
  guard.jump();
  assert.equal(feed(guard, 500, { input: 0.3, output: 0.3 }), d1, 'the frame after a jump is drawn with the d it had');
  assert.ok(feed(guard, 500 + 1 / FPS, { input: 0.3, output: 0.3 }) > d1);
  // The second goes back (a video played again): the same, and the counter has started again.
  const d2 = guard.d;
  const back = guard.begin(10, false);
  assert.equal(back, d2, 'the first frame after the second went back does not move d');
  guard.finish({ input: flat(0.3), output: flat(0.3) }, 10, false);
  assert.equal(guard.counter.frames, 1, 'the counter started again at that frame');
});

test('a redraw is counted and moves nothing: d stays, and a redraw cannot act', () => {
  const guard = new Guard();
  // A climb part-way: get an act, settle, climb a while.
  simulate({ hz: 4, seconds: 3, guard });
  const d = guard.d;
  assert.ok(d > 0 && d < 1, `d is part-way: ${d}`);
  const mode = guard.mode;
  const acts = guard.acts.length;
  const at = 3 - 1 / FPS;
  let framesBefore = guard.counter.frames;
  // Twenty redraws at the second of the frame on show, the output swinging as a slider moved back and forth does.
  for (let k = 0; k < 20; k++) {
    assert.equal(feed(guard, at, { input: 0.3, output: k % 2 ? 0.3 : 0.1, repeat: true }), d, `redraw ${k} is drawn with the same d`);
  }
  assert.equal(guard.counter.frames - framesBefore, 20, 'each redraw is counted');
  assert.equal(guard.mode, mode, 'no mode change');
  assert.equal(guard.acts.length, acts, 'a redraw is no act');
  assert.ok(guard.counter.window.length >= 20);
  // The window the redraws filled makes the first new frame after them act.
  const next = feed(guard, at + 1 / FPS, { input: 0.3, output: 0.3 });
  assert.ok(next >= d, 'drawn with the d it had (plus the climb of one step)');
  assert.equal(guard.mode, 'fall');
  assert.equal(guard.acts.length, acts + 1);
});

test('only a quarter of the blocks or more make the line: 143 of 576 blocks flashing do not act, 144 do', () => {
  for (const [flashing, acts] of [[143, 0], [144, 1]]) {
    const guard = new Guard();
    for (let t = 0; t < 1.5; t += 1 / FPS) {
      const output = flat(0.3);
      if (Math.floor(t * 8) % 2 === 0) for (let k = 0; k < flashing; k++) output[k] = 0.1; // the blocks that swing, 4 times a second
      guard.begin(t, false);
      guard.finish({ input: flat(0.3), output }, t, false);
    }
    assert.equal(guard.acts.length, acts, `${flashing} blocks flashing at 4 a second: ${acts} acts`);
  }
});

test('the flashing of the input and of the output are told apart: an output that flashes over a steady input is not a video that flashes by itself', () => {
  const { drawn, guard } = simulate({ hz: 4, seconds: 3 });
  assert.ok(drawn.some((f) => f.d < 1), 'the output flashed and the guard acted');
  assert.ok(drawn.every((f) => !f.videoFlash), 'the input is steady, at every frame: the output\'s flashes are not the video\'s');
});

test('the input flashing by itself adds nothing: d stays 1, and the guard says the video itself flashes', () => {
  const guard = new Guard();
  let sawVideo = false;
  for (let t = 0; t < 4; t += 1 / FPS) {
    const level = Math.floor(t * 8) % 2 ? 0.5 : 0.1;
    assert.equal(feed(guard, t, { input: level, output: level }), 1);
    sawVideo ||= guard.videoFlash;
  }
  assert.equal(sawVideo, true, 'the input at 4 flashes a second reaches the line');
  assert.equal(guard.videoFlash, true);
  assert.equal(guard.acts.length, 0);
  // A video that is steady says nothing.
  const calm = new Guard();
  for (let t = 0; t < 4; t += 1 / FPS) feed(calm, t, { input: 0.3, output: 0.3 });
  assert.equal(calm.videoFlash, false);
});

test('the input flashing 1 time a second is under the line', () => {
  const guard = new Guard();
  for (let t = 0; t < 4; t += 1 / FPS) {
    const level = Math.floor(t * 2) % 2 ? 0.5 : 0.1;
    feed(guard, t, { input: level, output: level });
  }
  assert.equal(guard.videoFlash, false);
});

test('reset: d 1, no stay, no acts, a new counter', () => {
  const { guard } = simulate({ hz: 4, seconds: 9 });
  assert.equal(guard.stay, true);
  guard.reset();
  assert.equal(guard.d, 1);
  assert.equal(guard.stay, false);
  assert.deepEqual(guard.acts, []);
  assert.equal(guard.clock, 0);
  assert.equal(guard.softened, false);
  assert.equal(guard.counter.frames, 0);
  assert.equal(feed(guard, 3, { input: 0.3, output: 0.3 }), 1);
});

test('jump keeps d, the stay and the acts, and starts the counter again', () => {
  const { guard } = simulate({ hz: 4, seconds: 9 });
  const { d, acts, stay } = { d: guard.d, acts: [...guard.acts], stay: guard.stay };
  guard.jump();
  assert.equal(guard.d, d);
  assert.deepEqual(guard.acts, acts);
  assert.equal(guard.stay, stay);
  assert.equal(guard.counter.window.length, 0, 'the counter\'s window is empty');
});

test('begin and finish take a frame at a time: a frame whose draw throws leaves the guard able to go on', () => {
  const guard = new Guard();
  guard.begin(0, false); // drawn... and the draw failed: finish was never called
  assert.equal(feed(guard, 1 / FPS, { input: 0.3, output: 0.3 }), 1);
});
