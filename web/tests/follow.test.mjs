// The follow (FX-45, web/lib/follow.js): how far the scene has moved on the screen, summed over a clip.
// - In Node, `stepBetween`: two copies of one picture give exactly { x: 0, y: 0, cut: false }, a zero being +0; a flat grey
//   picture, a black one and one under 16 small pixels the same; a change of exposure alone (the light doubled, or cut by
//   a fifth less a little) moves under 0.05 of a small pixel and is no cut; the forest upside down is a cut.
// - Through the page, on windows of 960 by 540 cut from docs/images/forest.png made 1920 by 1080 in the page's canvas, at
//   1/24 of a second a frame: windows moving by (3, 1), (12, 5) and (30, 12) a frame give a total within 2 pixels each way
//   of the truth after twelve frames (a window that moves by (a, b) moves the scene by (-a, -b)); the same window with a
//   seeded noise of about 2 levels for 60 frames stays under 1 pixel; with a third of the frame covered by a block moving
//   the other way the total is within 3 pixels of the scene's; a redraw returns the same answer, a frame out of order and
//   one 0.3 seconds after the last give a step of 0, and two runs of the same frames give equal totals.
// - In Node, `createMotion` (FX-55): the guessed figures are the order's; a pan's speed is its own in frame heights a second,
//   0 on the first frame; a shake within 2 pixels of a place stays under LO while the speed from one frame to the next would
//   not; the speed lags a stop by half a second; `d` rises by at most dt / TAKE and falls by at most dt / BACK; a frame out
//   of order clears the kept answers and a cut keeps them; a redraw changes nothing.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage, readPng } from './support.mjs';
import { ready } from './pagetools.mjs';
import { stepBetween, createMotion, moving, keepOf, SPAN, LO, HI, MOST, TAKE, BACK, MAX_GAP } from '../lib/follow.js';
import { FOREST, installForest } from './followtools.mjs';

/** The forest's small picture of light, box-averaged over 4 pixels: { w, h, lum } with rows from the top. */
function forestSmall() {
  const { width, height, rgb } = readPng(FOREST);
  const lin = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  const box = 4;
  const w = Math.ceil(width / box);
  const h = Math.ceil(height / box);
  const lum = new Float64Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      let n = 0;
      for (let j = 0; j < box; j++) {
        for (let i = 0; i < box; i++) {
          const X = x * box + i;
          const Y = y * box + j;
          if (X >= width || Y >= height) continue;
          const k = 3 * (Y * width + X);
          sum += 0.2126 * lin(rgb[k]) + 0.7152 * lin(rgb[k + 1]) + 0.0722 * lin(rgb[k + 2]);
          n++;
        }
      }
      lum[y * w + x] = sum / n;
    }
  }
  return { w, h, lum };
}

test('stepBetween: two copies of one picture give exactly no step, and so do a flat, a black and a tiny picture', () => {
  const forest = forestSmall();
  const same = stepBetween(forest, { ...forest, lum: Float64Array.from(forest.lum) });
  assert.deepEqual(same, { x: 0, y: 0, cut: false });
  assert.ok(Object.is(same.x, 0) && Object.is(same.y, 0), 'a zero is +0');
  const grey = { w: 160, h: 90, lum: new Float64Array(160 * 90).fill(0.2) };
  assert.deepEqual(stepBetween(grey, { ...grey, lum: Float64Array.from(grey.lum) }), { x: 0, y: 0, cut: false });
  const black = { w: 160, h: 90, lum: new Float64Array(160 * 90) };
  const fromBlack = stepBetween(black, forest);
  assert.deepEqual(fromBlack, { x: 0, y: 0, cut: false });
  const tiny = { w: 15, h: 40, lum: Float64Array.from({ length: 600 }, (_, i) => (i * 37) % 11 / 11) };
  assert.deepEqual(stepBetween(tiny, { ...tiny, lum: tiny.lum.map((v, i) => tiny.lum[(i + 1) % 600]) }), { x: 0, y: 0, cut: false });
});

test('stepBetween: the same picture at twice the light, or darker by a fifth and less a little, is no move and no cut', () => {
  const forest = forestSmall();
  for (const [gain, less] of [[2, 0], [0.8, 0.002]]) {
    const step = stepBetween(forest, { ...forest, lum: forest.lum.map((v) => Math.max(gain * v - less, 0)) });
    assert.equal(step.cut, false);
    assert.ok(Math.hypot(step.x, step.y) < 0.05, `gain ${gain}: a step of (${step.x}, ${step.y}) small pixels`);
  }
});

test('stepBetween: another picture (the forest upside down) is a cut, with a step of 0', () => {
  const forest = forestSmall();
  const upside = { ...forest, lum: Float64Array.from(forest.lum).reverse() };
  assert.deepEqual(stepBetween(forest, upside), { x: 0, y: 0, cut: true });
});

/** Feeds `xs` (the scene's total move across at each frame, in pixels) to a new motion at `fps`, 540 high; returns each answer and `d`. */
function motionRun(xs, fps = 24, infoOf = (i) => ({ index: i, seconds: i / fps })) {
  const motion = createMotion();
  return xs.map((x, i) => ({ ...motion.see({ x, y: 0 }, infoOf(i), 540), d: motion.d }));
}

test('createMotion: the figures are the order\'s, and moving is 0 at LO, 1 at HI and a straight line between', () => {
  assert.deepEqual({ SPAN, LO, HI, MOST, TAKE, BACK, MAX_GAP }, { SPAN: 0.5, LO: 0.02, HI: 0.25, MOST: 0.75, TAKE: 0.5, BACK: 2, MAX_GAP: 0.25 });
  assert.equal(moving(0.02), 0);
  assert.equal(moving(0.25), 1);
  assert.ok(Math.abs(moving(0.135) - 0.5) < 1e-12);
  assert.equal(keepOf(1), 0.25);
  assert.equal(keepOf(0), 1);
});

test('createMotion: a pan of 9 pixels a frame at 24 a second, 540 high, is 0.4 heights a second from its second frame, and 0 on its first', () => {
  const out = motionRun(Array.from({ length: 40 }, (_, i) => -9 * i));
  assert.equal(out[0].speed, 0);
  for (let i = 1; i < 40; i++) assert.ok(Math.abs(out[i].speed - 0.4) < 1e-9, `frame ${i}: ${out[i].speed}`);
  assert.deepEqual({ x: out[39].x, y: out[39].y, cut: out[39].cut }, { x: -351, y: 0, cut: false });
});

test('createMotion: a shake within 2 pixels of one place stays under LO once half a second is kept, where the speed from frame to frame would not', () => {
  let seed = 7;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
  const xs = Array.from({ length: 96 }, () => Math.round(4 * random() - 2));
  const out = motionRun(xs);
  const most = Math.max(...out.slice(12).map((f) => f.speed));
  assert.ok(most < LO, `the shake's speed reached ${most}`);
  // In the run's first half second the speed is taken over what is kept, so a shake there dims a little, and then not at all.
  assert.ok(out.every((f) => f.d < 0.2), `d reached ${Math.max(...out.map((f) => f.d))}`);
  assert.ok(out.slice(24).every((f) => f.d === 0), 'and nothing is dimmed after the first second');
  const stepwise = Math.max(...xs.slice(1).map((x, i) => (Math.abs(x - xs[i]) * 24) / 540));
  assert.ok(moving(stepwise) > 0.5, `the frame-to-frame speed reaches ${stepwise}`);
});

test('createMotion: the speed lags a stop by half a second, and d rises by at most dt / TAKE and falls by at most dt / BACK', () => {
  // Still for a second, a fast pan (1 height a second) for a second, then still for four.
  const xs = Array.from({ length: 144 }, (_, i) => (i < 24 ? 0 : i < 48 ? -22.5 * (i - 24) : -22.5 * 24));
  const out = motionRun(xs);
  for (let i = 1; i < out.length; i++) {
    assert.ok(out[i].d - out[i - 1].d <= 1 / (24 * TAKE) + 1e-12, `d rises too fast at frame ${i}`);
    assert.ok(out[i - 1].d - out[i].d <= 1 / (24 * BACK) + 1e-12, `d falls too fast at frame ${i}`);
  }
  assert.ok(out[47].d === 1, `d is 1 at the end of the pan (${out[47].d})`);
  // Frame 48 is the last that moves.
  assert.ok(out[48 + 6].speed > HI, 'a quarter second after the stop the speed is still a whole move');
  assert.ok(out[48 + 12].speed === 0, `half a second after the stop the speed is 0 (${out[60].speed})`);
  // d starts falling once the speed is under HI, and takes BACK seconds to reach 0.
  const zero = out.findIndex((f, i) => i > 48 && f.d === 0);
  assert.ok(zero > 48 + 24 * BACK && zero <= 48 + 24 * (BACK + 0.5), `d is 0 again at frame ${zero}`);
});

test('createMotion: a frame out of order clears the kept answers, a cut keeps them, and a redraw changes nothing', () => {
  const motion = createMotion();
  const see = (x, index, seconds, extra = {}) => motion.see({ x, y: 0, cut: extra.cut ?? false }, { index, seconds, repeat: extra.repeat ?? false }, 540);
  for (let i = 0; i < 12; i++) see(-9 * i, i, i / 24);
  const held = { ...see(-9 * 12, 12, 12 / 24) };
  const d = motion.d;
  assert.deepEqual(see(-500, 12, 12 / 24, { repeat: true }), held, 'a redraw gives the frame before\'s answer');
  assert.equal(motion.d, d, 'and does not move d');
  assert.deepEqual(see(-9 * 13, 13, 13 / 24, { cut: true }).cut, true);
  assert.ok(Math.abs(see(-9 * 14, 14, 14 / 24).speed - 0.4) < 1e-9, 'a cut keeps the kept answers');
  assert.equal(see(-9 * 16, 16, 16 / 24).speed, 0, 'an index that skips one clears them');
  assert.ok(Math.abs(see(-9 * 17, 17, 17 / 24).speed - 0.4) < 1e-9, 'and the next frame is measured from it');
  assert.equal(see(-9 * 18, 18, 17 / 24 + 0.3).speed, 0, 'a frame more than MAX_GAP on clears them');
  assert.equal(see(-9 * 19, 19, 0.1).speed, 0, 'a time behind the last clears them');
});

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  await installForest(session.page);
  await session.page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createFollow } = await import('./lib/follow.js');
    const { windowAt, W, H } = window.forestWindows;
    const gpu = createGpu(document.createElement('canvas'));
    /** Feeds `frames` ({ image, index, seconds, repeat }) to a new follow; returns each answer and step. */
    const run = (frames) => {
      const follow = createFollow(gpu);
      const texture = gpu.acquire(W, H, 'rgba8');
      const out = [];
      try {
        for (const f of frames) {
          gpu.upload(texture, W, H, f.image.data);
          const answer = follow.at(texture, W, H, { index: f.index, seconds: f.seconds, repeat: f.repeat ?? false });
          out.push({ answer, step: { ...follow.step } });
        }
      } finally {
        gpu.release(texture);
      }
      return out;
    };
    window.followCheck = { windowAt, run };
  });
});
after(async () => {
  await browser?.close();
  await site?.close();
});

for (const [a, b] of [[3, 1], [12, 5], [30, 12]]) {
  test(`a window moving by (${a}, ${b}) a frame: after twelve frames the total is within 2 pixels of (${-11 * a}, ${-11 * b})`, async () => {
    const got = await session.page.evaluate(({ a, b }) => {
      const { windowAt, run } = window.followCheck;
      const frames = Array.from({ length: 12 }, (_, i) => ({ image: windowAt(300 + a * i, 200 + b * i), index: i, seconds: i / 24 }));
      return run(frames).at(-1).answer;
    }, { a, b });
    console.log(`# (${a}, ${b}): total (${got.x.toFixed(2)}, ${got.y.toFixed(2)}), truth (${-11 * a}, ${-11 * b})`);
    assert.ok(Math.abs(got.x + 11 * a) <= 2, `x ${got.x} against ${-11 * a}`);
    assert.ok(Math.abs(got.y + 11 * b) <= 2, `y ${got.y} against ${-11 * b}`);
  });
}

test('the same window with a seeded noise of about 2 levels, 60 frames: the total stays under 1 pixel', async () => {
  const got = await session.page.evaluate(() => {
    const { windowAt, run } = window.followCheck;
    const frames = Array.from({ length: 60 }, (_, i) => ({ image: windowAt(500, 300, { noise: 2, seed: 1 + i }), index: i, seconds: i / 24 }));
    return run(frames).map((f) => f.answer);
  });
  const most = Math.max(...got.map((t) => Math.hypot(t.x, t.y)));
  console.log(`# noise: the largest total over 60 frames is ${most.toFixed(3)} pixels`);
  assert.ok(most < 1, `the total reached ${most} pixels`);
});

test('a third of the frame covered by a block moving the other way: the total is within 3 pixels of the scene\'s', async () => {
  const got = await session.page.evaluate(() => {
    const { windowAt, run } = window.followCheck;
    const frames = Array.from({ length: 12 }, (_, i) => ({ image: windowAt(300 + 12 * i, 200 + 5 * i, { block: [1500 - 12 * i, 500 - 5 * i] }), index: i, seconds: i / 24 }));
    const out = run(frames);
    return { total: out.at(-1).answer, cuts: out.filter((f) => f.step.cut).length };
  });
  console.log(`# block: total (${got.total.x.toFixed(2)}, ${got.total.y.toFixed(2)}), the scene's (-132, -55), ${got.cuts} cuts`);
  assert.equal(got.cuts, 0, 'a block moving the other way is not a cut');
  assert.ok(Math.abs(got.total.x + 132) <= 3 && Math.abs(got.total.y + 55) <= 3, `total (${got.total.x}, ${got.total.y})`);
});

test('a redraw returns the same answer; a frame out of order and one 0.3 seconds on give a step of 0; two runs agree', async () => {
  const got = await session.page.evaluate(() => {
    const { windowAt, run } = window.followCheck;
    const at = (i) => windowAt(300 + 12 * i, 200 + 5 * i);
    const frames = [
      { image: at(0), index: 0, seconds: 0 },
      { image: at(1), index: 1, seconds: 1 / 24 },
      { image: at(2), index: 1, seconds: 1 / 24, repeat: true }, // a redraw: the same answer, nothing kept
      { image: at(2), index: 2, seconds: 2 / 24 },
      { image: at(3), index: 4, seconds: 3 / 24 }, // an index that skips one
      { image: at(4), index: 5, seconds: 3 / 24 + 0.3 }, // 0.3 seconds on
      { image: at(5), index: 6, seconds: 3 / 24 + 0.3 + 1 / 24 },
      { image: at(6), index: 7, seconds: 3 / 24 + 0.3 - 1 }, // behind the last frame's time
    ];
    const one = run(frames);
    const two = run(frames);
    return { one, two };
  });
  const { one, two } = got;
  assert.deepEqual(one[2].answer, one[1].answer, 'a redraw returns what the frame before returned');
  assert.ok(Math.abs(one[3].answer.x + 24) <= 1 && Math.abs(one[3].answer.y + 10) <= 1, `after the redraw the next frame is followed from frame 1: ${JSON.stringify(one[3].answer)}`);
  for (const k of [4, 5, 7]) assert.deepEqual(one[k].step, { x: 0, y: 0, cut: false }, `frame ${k} takes no step`);
  assert.ok(Math.abs(one[6].step.x + 12) <= 1, `frame 6 follows frame 5: ${JSON.stringify(one[6].step)}`);
  assert.deepEqual(one.map((f) => f.answer), two.map((f) => f.answer), 'two runs of the same frames agree');
  assert.deepEqual(session.problems, []);
});
