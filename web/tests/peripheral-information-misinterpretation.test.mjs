// Peripheral information misinterpretation (FX-61), a page prototype: its own checks, beside those every prototype gets
// (prototype.test.mjs: unchanged at 0, the same twice, changed at 1 on frame 60 of the test video at 2.5 seconds, seed 7).
// Seed 7 and `every` 9: the first misreading starts at 1.5 seconds, grows to 2.5, holds to 4.3 and is gone at 4.5. The
// picture is made here: a black square 0.2 of the height across on grey 128, its middle at 0.12 of the width across and
// half the height down, 640 by 360, repeated as a still clip at 24 frames a second.
// - `amount` 0 and intensity 0 give the input, bit for bit, over 6 seconds; at `amount` 0.8 the same frames differ from it
//   outside the clear ellipse.
// - At `amount` 1, a figure (`legs` 0) and a spider (`legs` 1): at 3.5 seconds at least 400 pixels of the window grown by its
//   own side on each edge differ from the input by more than 8 levels and none on or inside the ellipse differs; at 4.8
//   seconds the frame equals the input.
// - A pan that carries the square inward across the ellipse during the hold: within `snap` plus one frame of the drawn
//   shape's middle entering the ellipse (read from `seen`), the whole frame equals the input, and it stays so to the end of
//   that misreading. [Until 2026-12-08 it timed from the square's middle, 6.8 pixels from the shape's, and failed by a frame.]
// - Two draws of the same frames and seed are the same; versions 0 and 1 give other starts (`startsOf`) and other frames.
// No flash test: the main session counts the flashing on its own clips.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken to prove it:
// drawing at intensity 0 (the module and `isOff` both broken) fails the intensity 0 test; a random choice of window
// fails the repeatability test; the fall on entry put off by two frames fails the pan test. Its FX-65 parameters
// (`ground`, `margin`, `thick`, each off at its default) and its FX-67 parameter `sharp` (off at its default) and
// side margin for a spider are checked in `web/tests/moved-and-misread.test.mjs`.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { startsOf, envelopeOf, ellipseAt, windowOf } from '../effects/peripheral-information-misinterpretation.js';
import { versionSeed } from '../lib/seed.js';

const NAME = 'peripheral-information-misinterpretation';
const W = 640;
const H = 360;
const FPS = 24;
const DEFAULTS = { every: 9, hold: 1.8, snap: 0.2, clear: 0.5 };

/** A profile of the effect alone, `amount` rising from 0 to `top` over the slider, the others as given. */
const profileOf = (top, rest = {}) => ({
  format: 1,
  name: 'pim-check',
  class: 'test',
  about: 'Made by a test.',
  effects: [{ effect: NAME, standing: 'guessed', source: 'For a test.', params: { amount: [[0, 0], [1, top]], every: [[0, 9], [1, 9]], ...Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, [[0, v], [1, v]]])) } }],
});

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/**
 * Draws frames in order through one clip and measures each against its input. `frames` is a list of { seconds, pan }: the
 * picture is the square scene seen through a window `pan` pixels to the left of where it starts (so the scene moves right
 * by `pan`). Returns for each frame: { equal, count8, inside, outside, seen, square } — whether it is the input bit for bit,
 * the pixels in `box` (or the whole frame) that differ by more than 8 levels, the pixels on or inside the ellipse that
 * differ at all, the pixels outside it that differ, `seen.drawn`, and the square's middle in this frame.
 */
function drawn(page, { frames, profile, intensity = 1, seed = 7, version = undefined, grow = true }) {
  return page.evaluate(async ({ frames, profile, intensity, seed, version, grow, W, H }) => {
    const tools = await import('./effects/peripheral-information-misinterpretation.js');
    const SIDE = Math.round(0.2 * H);
    const SPARE = 400;
    // The scene: SPARE pixels of grey to the left of the window's first place, then the frame's own picture.
    const sceneW = W + SPARE;
    const scene = new Uint8ClampedArray(sceneW * H * 4);
    const sx = SPARE + 0.12 * W;
    for (let y = 0; y < H; y++) for (let x = 0; x < sceneW; x++) {
      const i = 4 * (y * sceneW + x);
      const inside = Math.abs(x + 0.5 - sx) < SIDE / 2 && Math.abs(y + 0.5 - H / 2) < SIDE / 2;
      // A faint fixed mottle, so that the follow has something to hold in the grey.
      const v = inside ? 0 : 128 + (((x * 7 + y * 13) % 9) - 4) + (((x >> 4) + (y >> 4)) % 2 ? 6 : -6);
      scene[i] = scene[i + 1] = scene[i + 2] = v;
      scene[i + 3] = 255;
    }
    const windowAt = (pan) => {
      const left = SPARE - Math.round(pan);
      const data = new Uint8ClampedArray(W * H * 4);
      for (let y = 0; y < H; y++) data.set(scene.subarray(4 * (y * sceneW + left), 4 * (y * sceneW + left + W)), 4 * y * W);
      return new ImageData(data, W, H);
    };
    const clear = 0.5;
    const r = (x, y) => Math.hypot((x - W / 2) / ((clear * W) / 2), (y - H / 2) / ((clear * H) / 2));
    const options = { allowFlicker: true };
    if (version === undefined) options.seeds = [seed];
    else options.version = version;
    const clip = window.sensorium.clip(profile, options);
    const out = [];
    try {
      for (const { seconds, pan = 0 } of frames) {
        const picture = windowAt(pan);
        const frame = clip.frame(picture, intensity, {}, { seconds });
        const s = tools.seen.drawn && { ...tools.seen.drawn };
        let equal = true, count8 = 0, inside = 0, outside = 0;
        const box = s && grow ? [s.x - 1.5 * s.s, s.y - 1.5 * s.s, s.x + 1.5 * s.s, s.y + 1.5 * s.s] : [-Infinity, -Infinity, Infinity, Infinity];
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const i = 4 * (y * W + x);
          const d = Math.max(Math.abs(frame.data[i] - picture.data[i]), Math.abs(frame.data[i + 1] - picture.data[i + 1]), Math.abs(frame.data[i + 2] - picture.data[i + 2]));
          if (d === 0) continue;
          equal = false;
          if (r(x + 0.5, y + 0.5) <= 1) inside += 1;
          else outside += 1;
          if (d > 8 && x + 0.5 >= box[0] && x + 0.5 <= box[2] && y + 0.5 >= box[1] && y + 0.5 <= box[3]) count8 += 1;
        }
        out.push({ seconds, equal, count8, inside, outside, seen: s, square: { x: sx - SPARE + Math.round(pan), y: H / 2 } });
      }
    } finally {
      clip.dispose();
    }
    return out;
  }, { frames, profile, intensity, seed, version, grow, W, H });
}

/** Frames 0, 1, ... at 24 a second up to `until` seconds, each with no pan. */
const still = (until) => Array.from({ length: Math.floor(until * FPS) + 1 }, (_, i) => ({ seconds: i / FPS }));

test('the schedule: seed 7 and every 9 start at 1.5, and the envelope grows to 2.5, holds to 4.3 and is gone at 4.5', () => {
  const starts = startsOf(7, DEFAULTS, 60);
  assert.equal(starts[0], 1.5);
  for (let i = 1; i < starts.length; i++) assert.ok(starts[i] - starts[i - 1] >= 1 + 1.8 + 0.2 + 0.5 - 1e-9, `a gap of ${starts[i] - starts[i - 1]}`);
  assert.ok(starts[1] > 4.8, 'the second starts after 4.8 seconds');
  assert.equal(envelopeOf(1.0 - 1e-3, 1.8, 0.2) < 1, true);
  assert.equal(envelopeOf(1.0, 1.8, 0.2), 1);
  assert.equal(envelopeOf(2.8, 1.8, 0.2), 1);
  assert.equal(envelopeOf(3.0, 1.8, 0.2), 0);
  assert.equal(envelopeOf(-0.01, 1.8, 0.2), 0);
});

test('the window: on a made-up grid it is a dark one outside the ellipse, and none where nothing is darker than its ring', () => {
  // 64 by 36 cells of 10 pixels: grey 0.2, a dark block 0.01 at cells 4 to 10 across, 15 to 21 down; another in the middle.
  const grid = { w: 64, h: 36, step: 10, lum: new Float64Array(64 * 36).fill(0.2) };
  for (let j = 15; j <= 21; j++) for (let i = 4; i <= 10; i++) grid.lum[j * 64 + i] = 0.01;
  for (let j = 15; j <= 21; j++) for (let i = 29; i <= 35; i++) grid.lum[j * 64 + i] = 0.001;
  for (const seed of [0, 7, 99]) {
    for (let n = 0; n < 5; n++) {
      const w = windowOf(grid, n, seed, 640, 360, 0.5);
      assert.ok(w, 'a window is found');
      assert.ok(ellipseAt(w.x, w.y, 640, 360, 0.5) > 1, 'outside the ellipse');
      assert.ok(w.x > 40 && w.x < 110 && w.y > 150 && w.y < 220, `the window ${w.x}, ${w.y} is over the dark block`);
      assert.ok(w.s >= 30 && w.s <= 90);
      // Near the misreading before it: left out, so none is found.
      assert.equal(windowOf(grid, n, seed, 640, 360, 0.5, { x: w.x, y: w.y }), null);
    }
  }
  assert.equal(windowOf({ ...grid, lum: new Float64Array(64 * 36).fill(0.2) }, 0, 7, 640, 360, 0.5), null);
});

test('amount 0 and intensity 0 give the input over 6 seconds, and amount 0.8 changes it outside the ellipse', async () => {
  const frames = still(6).filter((_, i) => i % 3 === 0);
  const off = await drawn(session.page, { frames, profile: profileOf(0) });
  assert.ok(off.every((f) => f.equal), 'amount 0 is the input');
  const zero = await drawn(session.page, { frames, profile: profileOf(0.8), intensity: 0 });
  assert.ok(zero.every((f) => f.equal), 'intensity 0 is the input');
  const on = await drawn(session.page, { frames, profile: profileOf(0.8) });
  const changed = on.filter((f) => !f.equal);
  assert.ok(changed.length > 0, 'amount 0.8 changes some frames');
  assert.ok(on.every((f) => f.inside === 0), 'nothing on or inside the ellipse changes');
  assert.ok(changed.every((f) => f.seconds > 1.5 && f.seconds < 4.5), `changed at ${changed.map((f) => f.seconds)}`);
});

for (const legs of [0, 1]) {
  test(`a ${legs ? 'spider' : 'figure'}: at 3.5 seconds 400 pixels near the window differ by more than 8 levels, none in the ellipse; at 4.8 none`, async () => {
    // Frames at 24 a second, and one at 4.8 seconds exactly (115.2 frames in).
    const frames = [...still(4.8), { seconds: 4.8 }];
    const got = await drawn(session.page, { frames, profile: profileOf(1, { legs }) });
    const at = (s) => got.find((f) => Math.abs(f.seconds - s) < 1e-9);
    const mid = at(3.5);
    console.log(`# ${legs ? 'a spider' : 'a figure'} at 3.5 s: ${mid.count8} pixels by more than 8 levels; window ${JSON.stringify(mid.seen)}`);
    assert.equal(mid.seen.kind, legs ? 'spider' : 'figure');
    assert.ok(mid.count8 >= 400, `${mid.count8} pixels`);
    assert.ok(got.every((f) => f.inside === 0), 'nothing on or inside the ellipse changes');
    assert.ok(at(4.8).equal, 'at 4.8 seconds the frame is the input');
    assert.ok(at(1).equal, 'before the first start the frame is the input');
  });
}

test('a pan that carries the shape into the ellipse turns it back within snap and a frame, and it stays gone', async () => {
  // The scene moves right 6 pixels a frame from 2.6 seconds until 4.0.
  const frames = still(4.6).map(({ seconds }, i) => ({ seconds, pan: seconds < 2.6 ? 0 : 6 * Math.min(i - Math.round(2.6 * FPS), Math.round(1.4 * FPS)) }));
  const got = await drawn(session.page, { frames, profile: profileOf(1, { legs: 0 }) });
  // The frame in which the drawn shape's middle, as `seen` gives it, is first on or inside the ellipse.
  const enter = got.findIndex((f) => f.seen && ellipseAt(f.seen.x, f.seen.y, W, H, 0.5) <= 1);
  assert.ok(enter > 0 && got[enter].seconds < 4.3, `the shape's middle enters during the hold (${got[enter]?.seconds})`);
  assert.ok(!got[enter - 1].equal, 'it is drawn before it enters');
  const by = enter + Math.ceil(0.2 * FPS) + 1;
  console.log(`# the shape's middle entered at ${got[enter].seconds.toFixed(3)} s (the square's at ${got[got.findIndex((f) => ellipseAt(f.square.x, f.square.y, W, H, 0.5) <= 1)].seconds.toFixed(3)} s); drawn at ${JSON.stringify(got[enter].seen)}; last changed frame ${got.findLastIndex((f) => !f.equal)}, by ${by}`);
  for (let i = by; i < got.length; i++) assert.ok(got[i].equal, `frame ${i} (${got[i].seconds.toFixed(3)} s) is not the input`);
});

test('the same frames and seed draw the same; versions 0 and 1 give other starts and other frames', async () => {
  const frames = still(3.5).filter((_, i) => i % 6 === 0);
  const a = await drawn(session.page, { frames, profile: profileOf(1) });
  const b = await drawn(session.page, { frames, profile: profileOf(1) });
  assert.deepEqual(a, b);
  const seeds = [0, 1].map((v) => versionSeed(v, 0, NAME));
  const starts = seeds.map((s) => startsOf(s, DEFAULTS, 60));
  assert.notDeepEqual(starts[0], starts[1], 'versions 0 and 1 have other starts');
  // Frames up to the second start of either, and a little past it, by version.
  const until = Math.max(starts[0][1], starts[1][1]) + 1.5;
  const many = still(until).filter((_, i) => i % 4 === 0);
  const v0 = await drawn(session.page, { frames: many, profile: profileOf(1), version: 0 });
  const v1 = await drawn(session.page, { frames: many, profile: profileOf(1), version: 1 });
  const differ = v0.filter((f, i) => f.equal !== v1[i].equal || f.count8 !== v1[i].count8).length;
  assert.ok(differ > 0, 'versions 0 and 1 draw other frames');
});

test('no console errors or failed requests while it was drawn', () => {
  assert.deepEqual(session.problems, []);
});
