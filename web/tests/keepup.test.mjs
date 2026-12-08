// WB-51: the judgment of Auto, "Drawn at"'s first choice (web/lib/keepup.js), in node with made times and no browser.
// Each bound of the order as a case: a page drawing every frame, five in six, or every frame of an 8 a second video never
// steps down; 9 new frames a second of a 24 a second video, and one draw every 2 seconds, step within about 3 seconds of
// judged play; nothing is judged across a pause, a seek, a hidden tab, the first second of play or the first second after a
// change of size; the rungs give three steps and no fourth, skip a rung the video is within, and none for a video within 480.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createKeepUp, nextCap, RUNGS } from '../lib/keepup.js';

/**
 * Plays a video of `fps` frames a second from `from` to `to` milliseconds, with the page drawing a new frame at each of
 * `draws` (times in milliseconds). Returns the time of the first step down, or null. `shownAt` gives the frames shown by
 * a time (`presentedFrames`), counted from `base`.
 */
function run(keep, { fps, draws, base = 0, start = 0, presented = true }) {
  for (const t of draws) {
    const shown = Math.floor(((t - start) / 1000) * fps) + base;
    const fed = presented ? { presented: shown } : { mediaTime: (t - start) / 1000 };
    if (keep.frame(t, fed)) return t;
  }
  return null;
}

/** Draw times every `every` milliseconds from `first` up to `until`. */
const every = (step, first, until) => {
  const out = [];
  for (let t = first; t <= until; t += step) out.push(t);
  return out;
};

test('a page that draws every frame never steps down, at 24, 30 and 60 frames a second', () => {
  for (const fps of [24, 30, 60]) {
    const keep = createKeepUp();
    keep.play(0);
    assert.equal(run(keep, { fps, draws: every(1000 / fps, 1000 / fps, 60000) }), null, `${fps} a second`);
  }
});

test('a page that draws five frames in six never steps down, whatever the video\'s own rate', () => {
  for (const fps of [6, 12, 24, 30, 60]) {
    const keep = createKeepUp();
    keep.play(0);
    const draws = [];
    for (let frame = 1; frame <= fps * 60; frame++) if (frame % 6 !== 0) draws.push((frame * 1000) / fps + 3);
    assert.equal(run(keep, { fps, draws }), null, `${fps} a second`);
  }
});

test('a video of 8 frames a second drawn at every frame never steps down', () => {
  const keep = createKeepUp();
  keep.play(0);
  assert.equal(run(keep, { fps: 8, draws: every(125, 125, 60000) }), null);
});

test('9 new frames a second of a 24 a second video steps down within 3 seconds of judged play', () => {
  for (const phase of [0, 37, 80]) {
    const keep = createKeepUp();
    keep.play(0);
    const at = run(keep, { fps: 24, draws: every(1000 / 9, 1000 / 9 + phase, 20000) });
    assert.ok(at !== null && at <= 1000 + 3000 + 1000 / 9, `phase ${phase}: stepped at ${at}`);
  }
});

test('one draw every 2 seconds, and every 4, steps down within 3 seconds of judged play and the draw in progress', () => {
  for (const period of [2000, 4000]) {
    for (const first of [100, 990, 1500, 3990]) {
      const keep = createKeepUp();
      keep.play(0);
      const draws = every(period, first, 60000);
      const at = run(keep, { fps: 24, draws });
      // the draw in progress 3 seconds into judged play (which starts at 1000) is the first that ends at or after 4000
      const inProgress = draws.find((t) => t >= 4000);
      assert.ok(at !== null && at <= inProgress, `every ${period} from ${first}: stepped at ${at}, the draw in progress ends at ${inProgress}`);
    }
  }
});

test('between the bounds: under two in three and under 20 a second steps; 30 a second of a 60 a second video does not', () => {
  const slow = createKeepUp();
  slow.play(0);
  assert.notEqual(run(slow, { fps: 30, draws: every(1000 / 15, 50, 20000) }), null, '15 of 30');
  const fast = createKeepUp();
  fast.play(0);
  assert.equal(run(fast, { fps: 60, draws: every(1000 / 30, 20, 20000) }), null, '30 of 60');
});

test('nothing is judged while paused or while the tab is hidden, and nothing before play starts', () => {
  const keep = createKeepUp();
  assert.equal(run(keep, { fps: 24, draws: every(1000, 500, 20000) }), null, 'never played');
  keep.play(0);
  keep.pause(500);
  assert.equal(run(keep, { fps: 24, draws: every(1000, 600, 20000) }), null, 'paused');
  const hidden = createKeepUp();
  hidden.play(0);
  hidden.hide(200);
  assert.equal(run(hidden, { fps: 24, draws: every(1000, 300, 20000) }), null, 'hidden');
  assert.equal(hidden.judging, false);
});

test('the first second of play is not judged, nor the first frame of a new size: a stall in the one and a slow other count for nothing', () => {
  // After a change of size the first draw takes 3 seconds (a new session), then every frame is drawn.
  const keep = createKeepUp();
  keep.play(0);
  keep.resized(0);
  assert.equal(run(keep, { fps: 24, draws: [40, 3040, ...every(1000 / 24, 3040 + 1000 / 24, 30000)] }), null, 'a slow first frame of a new size');
  // Draws are slow for the first second of play only.
  const stall = createKeepUp();
  stall.play(0);
  assert.equal(run(stall, { fps: 24, draws: [400, 900, ...every(1000 / 24, 1000, 30000)] }), null, 'slow in the first second');
});

test('a pause, a seek, a hidden tab and a change of size each start the judgment again, with a second unjudged', () => {
  for (const [name, act, fresh] of [['pause and play', (k, t) => { k.pause(t); k.play(t); }, false], ['seek', (k, t) => k.seek(t), true], ['hide and show', (k, t) => { k.hide(t); k.show(t); }, false], ['resized', (k, t) => k.resized(t), true]]) {
    const keep = createKeepUp();
    keep.play(0);
    // Slow, but the event comes just before the judgment would step: 9 a second until 2900.
    assert.equal(run(keep, { fps: 24, draws: every(1000 / 9, 1000 / 9, 2900) }), null, `${name}: not yet`);
    act(keep, 2950);
    // After it every frame is drawn, after a slow first draw of 2 seconds where the event makes a new session: no step.
    const first = fresh ? [2990, 4990] : [2990];
    assert.equal(run(keep, { fps: 24, draws: [...first, ...every(1000 / 24, first.at(-1) + 1000 / 24, 30000)] }), null, `${name}: nothing carried over`);
  }
});

test('a step starts the judgment again with the frame it draws smaller as the new size\'s first', () => {
  // 9 a second steps; the frame then drawn smaller takes 2 seconds, and after it every frame is drawn: no second step.
  const keep = createKeepUp();
  keep.play(0);
  const at = run(keep, { fps: 24, draws: every(1000 / 9, 1000 / 9, 20000) });
  assert.ok(at !== null);
  assert.equal(run(keep, { fps: 24, draws: [at + 2000, ...every(1000 / 24, at + 2000 + 1000 / 24, at + 30000)] }), null);
  // Slow at the new size too: a second step, by the draw in progress 3 seconds into its judged play.
  const again = createKeepUp();
  again.play(0);
  const first = run(again, { fps: 24, draws: every(1000 / 9, 1000 / 9, 20000) });
  const later = every(1000 / 9, first + 1000 / 9, first + 20000);
  const second = run(again, { fps: 24, draws: later });
  assert.ok(second !== null && second <= later.find((t) => t >= first + 4000), `stepped again at ${second - first} after the first`);
});

test('frames shown are counted from the video\'s time where the browser cannot count them', () => {
  const keep = createKeepUp();
  keep.play(0);
  assert.notEqual(run(keep, { fps: 30, draws: every(1000 / 9, 100, 20000), presented: false }), null, '9 a second of a video taken for 30');
  const full = createKeepUp();
  full.play(0);
  assert.equal(run(full, { fps: 24, draws: every(1000 / 24, 40, 20000), presented: false }), null, 'a 24 a second video drawn at every frame');
});

test('the rungs: 1280, 960, 640, 480, three steps and no fourth', () => {
  assert.deepEqual(RUNGS, [1280, 960, 640, 480]);
  const caps = [];
  let cap = 1280;
  for (;;) { cap = nextCap(1920, 1080, cap); if (cap === null) break; caps.push(cap); }
  assert.deepEqual(caps, [960, 640, 480]);
  assert.equal(nextCap(1280, 720, 480), null);
});

test('a rung the video is within is no step, and a video within 480 never steps', () => {
  assert.equal(nextCap(800, 450, 1280), 640, '800 by 450 goes from its own size to 640');
  assert.equal(nextCap(800, 450, 640), 480);
  assert.equal(nextCap(800, 450, 480), null);
  assert.equal(nextCap(450, 800, 1280), 640, 'upright: the longer side');
  assert.equal(nextCap(960, 540, 1280), 640, 'a video of 960 is within 960');
  for (const [w, h] of [[480, 270], [320, 240], [480, 480]]) assert.equal(nextCap(w, h, 1280), null, `${w} by ${h}`);
});
