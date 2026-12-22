// Twitches (FX-52), a page prototype: its own checks, beside those every prototype gets (prototype.test.mjs: unchanged at
// 0, the same twice, changed at 1).
// - The schedule (blinks.js, the effect's own seed, `every` 5 and the draft's 6): its starts up to 60 seconds number 5 to 20
//   and none is under 1 second after the one before it; the first is at `every / 2`; the same seed gives the same starts.
// - A twitch frame (2.5 seconds, the first event): at least one pixel and fewer than a twentieth of the pixels differ
//   from the frame at `amount` 0, every changed pixel lies within the patch, and `hold` seconds later none differs. A
//   frame before the first event is the input. A still picture is left as it is.
// - Where: the place is the candidate with the largest change of light of the 16 the hash gives (a pure check on a made-up
//   coarse grid), and on a picture that is dark on one side and bright on the other it lies near the edge between them.
// - The same seed and seconds give the same pixels on two fresh clips; another seed gives another picture.
// - The camera (FX-45), on windows of the forest that move (web/tests/followtools.mjs): the patch moves with the scene.
// No flash test: flashing is warned of, not capped (the owner's word of 2026-12-04).
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken to prove it
// (the jump removed): the frame, edge, camera and generic prototype tests fail.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { installForest } from './followtools.mjs';
import { Schedule } from '../effects/blinks.js';
import { UNEVEN, LEAST, CANDIDATES, changeAt, placeOf, candidatesOf } from '../effects/twitches.js';

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  await installForest(session.page);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

test('the starts up to 60 seconds number 5 to 20, none is under a second after the one before, the first is at every / 2', () => {
  for (const every of [5, 6]) {
    for (const seed of [0, 1, 7, 12345, 2 ** 31 - 1]) {
      const schedule = new Schedule(seed);
      schedule.event(60, every, UNEVEN, LEAST, every / 2);
      const starts = schedule.starts.filter((s) => s <= 60);
      assert.ok(starts.length >= 5 && starts.length <= 20, `every ${every}, seed ${seed}: ${starts.length} starts up to 60 seconds`);
      assert.equal(starts[0], every / 2);
      for (let i = 1; i < starts.length; i++) assert.ok(starts[i] - starts[i - 1] >= LEAST, `a gap of ${starts[i] - starts[i - 1]} seconds`);
      const again = new Schedule(seed);
      again.event(60, every, UNEVEN, LEAST, every / 2);
      assert.deepEqual(again.starts.filter((s) => s <= 60), starts, 'the same seed gives the same starts');
    }
  }
});

test('the place is the hashed candidate with the largest change of light', () => {
  // A made-up coarse grid: 40 by 24 cells of a step of 15, light rising to the right with a hard step at column 25.
  const grid = { w: 40, h: 24, step: 15, lum: new Float64Array(40 * 24) };
  for (let y = 0; y < 24; y++) for (let x = 0; x < 40; x++) grid.lum[y * 40 + x] = (x >= 25 ? 0.4 : 0.02) + 0.001 * x;
  const width = 600;
  const height = 360;
  assert.ok(changeAt(grid, 25 * 15 + 3, 100) > 0.3 && changeAt(grid, 24 * 15 + 3, 100) > 0.3, 'the step is seen from either side');
  assert.ok(changeAt(grid, 100, 100) < 0.01, 'and not on flat ground');
  for (const seed of [0, 7, 99]) {
    for (let n = 0; n < 6; n++) {
      const candidates = candidatesOf(seed, n, width, height);
      assert.equal(candidates.length, CANDIDATES);
      const most = Math.max(...candidates.map((c) => changeAt(grid, c.x, c.y)));
      const place = placeOf(grid, n, seed, width, height);
      assert.equal(place.change, most);
      assert.ok(candidates.some((c) => c.x === place.x && c.y === place.y), 'it is one of the candidates');
    }
  }
});

/** The profile of twitches alone, `amount` rising from 0 to 1 over the slider (and any other values given). */
const PROFILE = { format: 1, name: 'twitches-check', class: 'test', about: 'Made by a test.', effects: [{ effect: 'twitches', standing: 'guessed', source: 'For a test.', params: { amount: [[0, 0], [1, 1]] } }] };

/** Draws `frame` through a fresh clip of PROFILE with seed `seed` at the given seconds (each a new frame, in order) and
 *  returns, for each, the changed pixels against the input: { count, box: [x0, y0, x1, y1] | null, seen }. */
function drawn(page, { seconds, seed = 7, image = 'test', profile = PROFILE, intensity = 1 }) {
  return page.evaluate(async ({ seconds, seed, image, profile, intensity }) => {
    const tools = await import('./effects/twitches.js');
    const picture = image === 'edge'
      ? (() => {
          // 640 by 360, grey 40 on the left half, 200 on the right, with a faint fixed mottle.
          const data = new Uint8ClampedArray(640 * 360 * 4);
          for (let y = 0; y < 360; y++) for (let x = 0; x < 640; x++) {
            const i = 4 * (y * 640 + x);
            const v = (x < 320 ? 40 : 200) + ((x * 7 + y * 13) % 5);
            data[i] = data[i + 1] = data[i + 2] = v;
            data[i + 3] = 255;
          }
          return new ImageData(data, 640, 360);
        })()
      : await window.sensorium.testFrame(60);
    const clip = window.sensorium.clip(profile, { allowFlicker: true, seeds: [seed] });
    const out = [];
    try {
      for (const s of seconds) {
        const frame = clip.frame(picture, intensity, {}, { seconds: s });
        let count = 0;
        let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
        for (let y = 0; y < picture.height; y++) {
          for (let x = 0; x < picture.width; x++) {
            const i = 4 * (y * picture.width + x);
            if (frame.data[i] !== picture.data[i] || frame.data[i + 1] !== picture.data[i + 1] || frame.data[i + 2] !== picture.data[i + 2]) {
              count += 1;
              x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
            }
          }
        }
        out.push({ count, box: count ? [x0, y0, x1, y1] : null, seen: tools.seen.drawn && { ...tools.seen.drawn }, width: picture.width, height: picture.height });
      }
    } finally {
      clip.dispose();
    }
    return out;
  }, { seconds, seed, image, profile, intensity });
}

test('in a twitch frame some pixels and under a twentieth of them differ, all inside the patch, and hold seconds later none does', async () => {
  const [before, during, later, after] = await drawn(session.page, { seconds: [1, 2.5, 2.55, 2.6] });
  const total = during.width * during.height;
  console.log(`# a twitch frame of the test video: ${during.count} of ${total} pixels differ`);
  assert.equal(before.count, 0, 'before the first event the picture is the input');
  assert.ok(during.count >= 1, 'a twitch changes a pixel');
  assert.ok(during.count < total / 20, `a twitch changes ${during.count} of ${total} pixels, a twentieth or more`);
  assert.ok(later.count >= 1 && later.count < total / 20, 'and it holds for hold seconds');
  assert.equal(after.count, 0, 'hold seconds later none differs');
  // Every changed pixel lies within the patch: a radius of size * height / 2 round the place.
  const { x, y } = during.seen;
  const radius = (0.12 * during.height) / 2;
  const [x0, y0, x1, y1] = during.box;
  assert.ok(x0 >= x - radius - 1 && x1 <= x + radius + 1 && y0 >= y - radius - 1 && y1 <= y + radius + 1, `the changes ${during.box} lie within ${radius} of (${x}, ${y})`);
});

test('on a picture that is dark on one side and bright on the other, the patch is near the edge between them and many pixels change', async () => {
  const [during] = await drawn(session.page, { seconds: [2.5], image: 'edge' });
  assert.ok(during.count > 100, `${during.count} pixels differ`);
  // The step in light is at x = 320: the one of 16 candidates nearest it with the largest change is within a tenth of the width.
  assert.ok(Math.abs(during.seen.x - 320) < 0.12 * during.width, `the place is at x = ${during.seen.x}`);
});

test('a still picture is left as it is, and at amount 0 nothing is drawn', async () => {
  const got = await session.page.evaluate(async (profile) => {
    const image = await window.sensorium.testFrame(60);
    const still = await window.sensorium.render(image, profile, 1, {}, { allowFlicker: true, seeds: [7] });
    let changed = 0;
    for (let i = 0; i < still.data.length; i++) if (still.data[i] !== image.data[i]) changed += 1;
    const clip = window.sensorium.clip(profile, { allowFlicker: true, seeds: [7] });
    let zero = 0;
    try {
      const frame = clip.frame(image, 0, {}, { seconds: 2.5 });
      for (let i = 0; i < frame.data.length; i++) if (frame.data[i] !== image.data[i]) zero += 1;
    } finally {
      clip.dispose();
    }
    return { changed, zero };
  }, PROFILE);
  assert.equal(got.changed, 0);
  assert.equal(got.zero, 0);
});

test('the same seed and seconds give the same pixels on two fresh clips, and another seed gives another picture', async () => {
  const a = await drawn(session.page, { seconds: [2.5], seed: 7 });
  const b = await drawn(session.page, { seconds: [2.5], seed: 7 });
  const c = await drawn(session.page, { seconds: [2.5], seed: 8 });
  assert.deepEqual(a[0].seen, b[0].seen);
  assert.equal(a[0].count, b[0].count);
  assert.deepEqual(a[0].box, b[0].box);
  assert.ok(a[0].seen.x !== c[0].seen.x || a[0].seen.y !== c[0].seen.y || a[0].seen.move[0] !== c[0].seen.move[0], 'seed 8 twitches elsewhere or another way');
});

test('on windows of the forest that move, the patch moves with the scene', async () => {
  const got = await session.page.evaluate(async (profile) => {
    const tools = await import('./effects/twitches.js');
    const { windowAt, H } = window.forestWindows;
    const clip = window.sensorium.clip(profile, { allowFlicker: true, seeds: [7] });
    const out = [];
    try {
      // Frames at 2.5 + i / 24 seconds: the window moves by (12, 5) a frame, so the scene by (-12, -5). The twitch is on for
      // the first three of them (0.1 seconds).
      for (let i = 0; i < 4; i++) {
        const image = windowAt(100 + 12 * i, 100 + 5 * i);
        const frame = clip.frame(image, 1, {}, { seconds: 2.5 + i / 24 });
        let count = 0;
        for (let k = 0; k < image.data.length; k++) if (frame.data[k] !== image.data[k]) count += 1;
        out.push({ count, seen: tools.seen.drawn && { x: tools.seen.drawn.x, y: tools.seen.drawn.y, number: tools.seen.drawn.number } });
      }
    } finally {
      clip.dispose();
    }
    return out;
  }, PROFILE);
  assert.ok(got[0].count > 0 && got[2].count > 0, 'the first three frames twitch');
  assert.equal(got[3].count, 0, 'the fourth, 0.125 seconds on, does not');
  const dx = got[2].seen.x - got[0].seen.x;
  const dy = got[2].seen.y - got[0].seen.y;
  console.log(`# the patch moved by (${dx.toFixed(1)}, ${dy.toFixed(1)}) over two frames in which the scene moved by (-24, -10)`);
  assert.ok(Math.abs(dx + 24) < 4 && Math.abs(dy + 10) < 4, `the patch moved by (${dx}, ${dy}), the scene by (-24, -10)`);
  assert.equal(got[0].seen.number, got[2].seen.number);
});

test('no console errors or failed requests while the twitches were drawn', () => {
  assert.deepEqual(session.problems, []);
});
