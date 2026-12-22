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
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): FX-72: the six named
// answers gain `turn: 0, zoom: 1`. After a change of the scene that then holds, `createTrack` keeps the total
// exactly on every frame (12 distinct totals without the rule that the same picture as the last frame is no move;
// CI's `moved-and-misread.test.mjs` found it).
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
  assert.deepEqual(same, { x: 0, y: 0, turn: 0, zoom: 1, cut: false });
  assert.ok(Object.is(same.x, 0) && Object.is(same.y, 0), 'a zero is +0');
  const grey = { w: 160, h: 90, lum: new Float64Array(160 * 90).fill(0.2) };
  assert.deepEqual(stepBetween(grey, { ...grey, lum: Float64Array.from(grey.lum) }), { x: 0, y: 0, turn: 0, zoom: 1, cut: false });
  const black = { w: 160, h: 90, lum: new Float64Array(160 * 90) };
  const fromBlack = stepBetween(black, forest);
  assert.deepEqual(fromBlack, { x: 0, y: 0, turn: 0, zoom: 1, cut: false });
  const tiny = { w: 15, h: 40, lum: Float64Array.from({ length: 600 }, (_, i) => (i * 37) % 11 / 11) };
  assert.deepEqual(stepBetween(tiny, { ...tiny, lum: tiny.lum.map((v, i) => tiny.lum[(i + 1) % 600]) }), { x: 0, y: 0, turn: 0, zoom: 1, cut: false });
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
  assert.deepEqual(stepBetween(forest, upside), { x: 0, y: 0, turn: 0, zoom: 1, cut: true });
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
  for (const k of [4, 5, 7]) assert.deepEqual(one[k].step, { x: 0, y: 0, turn: 0, zoom: 1, cut: false }, `frame ${k} takes no step`);
  assert.ok(Math.abs(one[6].step.x + 12) <= 1, `frame 6 follows frame 5: ${JSON.stringify(one[6].step)}`);
  assert.deepEqual(one.map((f) => f.answer), two.map((f) => f.answer), 'two runs of the same frames agree');
  assert.deepEqual(session.problems, []);
});

// --- FX-72: the follow finds a turn and a zoom ------------------------------------------------------------------------
// - In Node, `stepBetween` on small pictures of 160 by 90 (640 by 360 at a box of 4, as `forestSmall` makes them), the
//   second drawn from the first by a known map with bilinear reads and edges held: turns of 0.5, 1 and 2 degrees each way
//   and zooms of 0.98 and 1.02, each alone and with a shift of 2 small pixels across or down. On the forest and the moss
//   (docs/images/source.png) the turn is found within 0.1 degree, the zoom within 0.002 and the shift within 0.2 small
//   pixel; on the room scene of tools/scenes.py, which has less structure, within 0.2 degree, 0.005 and 0.2. Pure shifts of
//   the forest give today's shift (FX-45's, measured on 2026-12-08 before FX-72) within 0.05 small pixel, a turn under 0.05
//   degree and a zoom within 0.001 of 1.
// - `carry` takes a point through a turn of 10 degrees and back within 1e-6 pixel, and between equal totals gives the point.
// - `createMotion`: a pure turn's speed is the mean length of the four corners' moves, not the length of their mean (0).
// - Through the page, on `turnedAt` windows of the forest (followtools.mjs): 60 frames, each the last turned 0.5 degree
//   about its middle, zoomed 0.2 percent and shifted 3 pixels right, give a total within 1.5 degrees, 0.003 and 3 pixels of
//   the composition of the 60 maps (the steps added in place of composed are much further off); and windows panned 12 and
//   5 pixels a frame for 300 frames, going back at the larger picture's edges, keep the total zoom within 0.98 to 1.02 and
//   the turn under 1 degree.
import { carry, carried, createTrack, coarse } from '../lib/follow.js';
import { uv, tempFolder } from './support.mjs';
import path from 'node:path';

const DEGREE = Math.PI / 180;

/** A picture's small picture of light, box-averaged over `box` pixels (4, as `forestSmall` makes the forest's). */
function smallOf(file, box = 4) {
  const { width, height, rgb } = readPng(file);
  const lin = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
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

/** `small` drawn by a known map: a point of it at p is at c + zoom * R(turn) * (p - c) + (x, y), c its middle, read
 *  bilinearly with the edges held. */
function warped({ w, h, lum }, { turn = 0, zoom = 1, x = 0, y = 0 }) {
  const cx = (w - 1) / 2;
  const cy = (h - 1) / 2;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const out = new Float64Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = i - cx - x;
      const v = j - cy - y;
      const X = Math.min(Math.max(cx + (c * u + s * v) / zoom, 0), w - 1);
      const Y = Math.min(Math.max(cy + (-s * u + c * v) / zoom, 0), h - 1);
      const x0 = Math.min(Math.floor(X), w - 2);
      const y0 = Math.min(Math.floor(Y), h - 2);
      const fx = X - x0;
      const fy = Y - y0;
      const k = y0 * w + x0;
      out[j * w + i] = (lum[k] * (1 - fx) + lum[k + 1] * fx) * (1 - fy) + (lum[k + w] * (1 - fx) + lum[k + w + 1] * fx) * fy;
    }
  }
  return { w, h, lum: out };
}

/** The room scene of tools/scenes.py, made by importing `scenes()` from the file by its path, as a PNG file. */
function roomFile() {
  const folder = tempFolder('fx72');
  const file = path.join(folder, 'room.png');
  const script = [
    'import importlib.util, sys',
    'from PIL import Image',
    'spec = importlib.util.spec_from_file_location("fx72_scenes", "tools/scenes.py")',
    'module = importlib.util.module_from_spec(spec)',
    'spec.loader.exec_module(module)',
    'Image.fromarray(module.scenes()["room"]).save(sys.argv[1])',
  ].join('\n');
  uv(['python', '-c', script, file]);
  return file;
}

/** The known maps of check 1: turns of 0.5, 1 and 2 degrees each way and zooms of 0.98 and 1.02, alone and shifted. */
const MAPS = (() => {
  const plain = [...[0.5, 1, 2, -0.5, -1, -2].map((d) => ({ turn: d * DEGREE, zoom: 1 })), { turn: 0, zoom: 0.98 }, { turn: 0, zoom: 1.02 }];
  return plain.flatMap((m) => [m, { ...m, x: 2, y: 0 }, { ...m, x: 0, y: 2 }]);
})();

for (const [name, fileOf, bound] of [
  ['the forest', () => FOREST, { turn: 0.1, zoom: 0.002, shift: 0.2 }],
  ['the moss', () => path.join(path.dirname(FOREST), 'source.png'), { turn: 0.1, zoom: 0.002, shift: 0.2 }],
  ['the room scene', roomFile, { turn: 0.2, zoom: 0.005, shift: 0.2 }],
]) {
  test(`stepBetween finds turns of up to 2 degrees, zooms of 2 percent and shifts on ${name}`, () => {
    const small = smallOf(fileOf());
    assert.deepEqual([small.w, small.h], [160, 90]);
    const worst = { turn: 0, zoom: 0, shift: 0 };
    for (const truth of MAPS) {
      const got = stepBetween(small, warped(small, truth));
      const label = `turn ${(truth.turn / DEGREE).toFixed(1)}, zoom ${truth.zoom}, shift (${truth.x ?? 0}, ${truth.y ?? 0})`;
      assert.equal(got.cut, false, `${label} is no cut`);
      const off = { turn: Math.abs(got.turn - truth.turn) / DEGREE, zoom: Math.abs(got.zoom - truth.zoom), shift: Math.hypot(got.x - (truth.x ?? 0), got.y - (truth.y ?? 0)) };
      for (const key of Object.keys(worst)) worst[key] = Math.max(worst[key], off[key]);
      assert.ok(off.turn <= bound.turn, `${label}: the turn ${(got.turn / DEGREE).toFixed(3)} degrees`);
      assert.ok(off.zoom <= bound.zoom, `${label}: the zoom ${got.zoom.toFixed(5)}`);
      assert.ok(off.shift <= bound.shift, `${label}: the shift (${got.x.toFixed(3)}, ${got.y.toFixed(3)})`);
    }
    console.log(`# ${name}: the worst turn off by ${worst.turn.toFixed(3)} degrees, the zoom by ${worst.zoom.toFixed(4)}, the shift by ${worst.shift.toFixed(3)} small pixels`);
  });
}

test('stepBetween: pure shifts of the forest give today\'s shift within 0.05 small pixel, no turn and no zoom', () => {
  const forest = forestSmall();
  // [x, y] drawn, and today's answer (FX-45's follow, measured on 2026-12-08 before FX-72).
  const TODAY = [[[1, 0], [1, 0]], [[0, 1], [0, 1]], [[2.5, -1.5], [2.5027, -1.4702]], [[-3.25, 0.75], [-3.2462, 0.7718]], [[0.4, 0.3], [0.4008, 0.3271]], [[2, 2], [2, 2]]];
  for (const [[x, y], [tx, ty]] of TODAY) {
    const got = stepBetween(forest, warped(forest, { x, y }));
    assert.ok(Math.hypot(got.x - tx, got.y - ty) <= 0.05, `(${x}, ${y}): (${got.x}, ${got.y}) against today's (${tx}, ${ty})`);
    assert.ok(Math.abs(got.turn) < 0.05 * DEGREE, `(${x}, ${y}): a turn of ${got.turn / DEGREE} degrees`);
    assert.ok(Math.abs(got.zoom - 1) <= 0.001, `(${x}, ${y}): a zoom of ${got.zoom}`);
  }
});

test('carry: a point through a turn of 10 degrees and back is where it was, and equal totals leave it where it is', () => {
  const zero = { x: 0, y: 0, turn: 0, zoom: 1 };
  const turned = { x: 30, y: -12, turn: 10 * DEGREE, zoom: 1.08 };
  for (const p of [{ x: 100, y: 50 }, { x: 900, y: 500 }, { x: 480, y: 270 }]) {
    const there = carry(zero, turned, p, 960, 540);
    assert.ok(Math.hypot(there.x - p.x, there.y - p.y) > 1, 'the turn moves it');
    const back = carry(turned, zero, there, 960, 540);
    assert.ok(Math.hypot(back.x - p.x, back.y - p.y) <= 1e-6, `(${p.x}, ${p.y}) came back to (${back.x}, ${back.y})`);
    const same = carry(turned, turned, p, 960, 540);
    assert.ok(Math.hypot(same.x - p.x, same.y - p.y) <= 1e-9, `between equal totals (${p.x}, ${p.y}) went to (${same.x}, ${same.y})`);
  }
  // The middle turns on itself; a point to its right goes down (clockwise on the screen, y down).
  const middle = carry(zero, { ...zero, turn: 90 * DEGREE }, { x: 480, y: 270 }, 960, 540);
  assert.ok(Math.hypot(middle.x - 480, middle.y - 270) < 1e-9);
  const right = carry(zero, { ...zero, turn: 90 * DEGREE }, { x: 580, y: 270 }, 960, 540);
  assert.ok(Math.hypot(right.x - 480, right.y - 370) < 1e-9, `(${right.x}, ${right.y})`);
  assert.deepEqual(carried(turned, turned), { turn: 0, zoom: 1 });
  const since = carried(zero, turned);
  assert.ok(Math.abs(since.turn - 10 * DEGREE) < 1e-12 && Math.abs(since.zoom - 1.08) < 1e-12);
});

test('createMotion: a pure turn of 0.5 degree a frame is the mean move of the four corners, and equal totals give 0', () => {
  const motion = createMotion();
  const W = 960;
  const H = 540;
  let last = null;
  for (let i = 0; i < 24; i++) last = motion.see({ x: 0, y: 0, turn: 0.5 * DEGREE * i, zoom: 1 }, { index: i, seconds: i / 24 }, H, W);
  // Over the last half second, 12 frames, the frame turned 6 degrees: every corner moved along a chord of that turn.
  const chord = 2 * Math.sin((6 * DEGREE) / 2) * Math.hypot(W / 2, H / 2);
  const want = chord / 0.5 / H;
  assert.ok(Math.abs(last.speed - want) < 1e-9, `the speed is ${last.speed}, not ${want}`);
  assert.ok(last.speed > LO, 'a turn of 12 degrees a second counts as a move');
  const still = createMotion();
  for (let i = 0; i < 24; i++) last = still.see({ x: 5, y: -3, turn: 0.2, zoom: 1.1 }, { index: i, seconds: i / 24 }, H, W);
  assert.equal(last.speed, 0);
  assert.ok(Object.is(last.speed, 0));
});

test('createMotion: a pure shift gives exactly the speed of the shift, with the width given or left out', () => {
  const xs = Array.from({ length: 30 }, (_, i) => -9 * i);
  const one = createMotion();
  const two = createMotion();
  for (let i = 0; i < 30; i++) {
    const a = one.see({ x: xs[i], y: 2 * i }, { index: i, seconds: i / 24 }, 540);
    const b = two.see({ x: xs[i], y: 2 * i, turn: 0, zoom: 1 }, { index: i, seconds: i / 24 }, 540, 1000);
    const k = Math.max(0, i - 12);
    const want = i === 0 ? 0 : Math.hypot(xs[i] - xs[k], 2 * i - 2 * k) / ((i - k) / 24) / 540;
    assert.equal(a.speed, b.speed);
    assert.ok(Math.abs(a.speed - want) < 1e-12, `frame ${i}: ${a.speed} against ${want}`);
  }
});

/** The composition of `n` copies of the map { turn, zoom, x, y } about the middle: { turn, zoom, x, y }, and each frame's. */
function composed(step, n) {
  const sa = step.zoom * Math.cos(step.turn);
  const sb = step.zoom * Math.sin(step.turn);
  let t = { a: 1, b: 0, x: 0, y: 0 };
  const frames = [];
  for (let i = 0; i < n; i++) {
    frames.push({ turn: Math.atan2(t.b, t.a), zoom: Math.hypot(t.a, t.b), x: t.x, y: t.y });
    t = { a: sa * t.a - sb * t.b, b: sb * t.a + sa * t.b, x: sa * t.x - sb * t.y + step.x, y: sb * t.x + sa * t.y + step.y };
  }
  return frames;
}

test('a run of 60 frames of the forest, each turned 0.5 degree, zoomed 0.2 percent and shifted 3 pixels: the total is the composition of the steps', async () => {
  const truths = composed({ turn: 0.5 * DEGREE, zoom: 1.002, x: 3, y: 0 }, 60);
  const got = await session.page.evaluate((truths) => {
    const { turnedAt, run } = { ...window.forestWindows, ...window.followCheck };
    return run(truths.map((m, i) => ({ image: turnedAt(m), index: i, seconds: i / 24 }))).map((f) => ({ answer: f.answer, step: f.step }));
  }, truths);
  const truth = truths.at(-1);
  const total = got.at(-1).answer;
  const added = got.reduce((sum, f) => ({ x: sum.x + f.step.x, y: sum.y + f.step.y }), { x: 0, y: 0 });
  const off = Math.hypot(total.x - truth.x, total.y - truth.y);
  const addedOff = Math.hypot(added.x - truth.x, added.y - truth.y);
  console.log(`# 60 frames: the truth turn ${(truth.turn / DEGREE).toFixed(2)} degrees, zoom ${truth.zoom.toFixed(4)}, middle (${truth.x.toFixed(1)}, ${truth.y.toFixed(1)}); found ${(total.turn / DEGREE).toFixed(2)}, ${total.zoom.toFixed(4)}, (${total.x.toFixed(1)}, ${total.y.toFixed(1)}), off by ${off.toFixed(2)} pixels; the steps added (${added.x.toFixed(1)}, ${added.y.toFixed(1)}), off by ${addedOff.toFixed(1)}; ${got.filter((f) => f.step.cut).length} cuts`);
  assert.equal(got.filter((f) => f.step.cut).length, 0, 'no step is a cut');
  assert.ok(Math.abs(total.turn - truth.turn) <= 0.2 * DEGREE, `the turn ${total.turn / DEGREE} degrees against ${truth.turn / DEGREE}`);
  assert.ok(Math.abs(total.zoom - truth.zoom) <= 0.001, `the zoom ${total.zoom} against ${truth.zoom}`);
  assert.ok(off <= 1, `the middle's move (${total.x}, ${total.y}) against (${truth.x}, ${truth.y})`);
  assert.ok(addedOff > 3, `the steps added would be off by only ${addedOff} pixels`);
});

test('no drift on a pan: windows panned 12 and 5 pixels a frame for 300 frames keep the zoom within 0.98 to 1.02, the turn under 0.1 degree and the middle within 2 pixels', async () => {
  const got = await session.page.evaluate(() => {
    const { windowAt, run } = { ...window.forestWindows, ...window.followCheck };
    // Back and forth within the larger picture (960 by 540 of 1920 by 1080): 12 pixels a frame across, 5 down.
    const bounce = (d, most) => { const m = d % (2 * most); return m <= most ? m : 2 * most - m; };
    const frames = Array.from({ length: 300 }, (_, i) => ({ image: windowAt(bounce(12 * i, 960), bounce(5 * i, 540)), index: i, seconds: i / 24 }));
    const out = run(frames);
    // A window at (x, y) moves the scene by (-x, -y) from the first window at (0, 0).
    const truth = { x: -bounce(12 * 299, 960), y: -bounce(5 * 299, 540) };
    return { total: out.at(-1).answer, truth, most: Math.max(...out.map((f) => Math.abs(f.answer.turn))), zooms: [Math.min(...out.map((f) => f.answer.zoom)), Math.max(...out.map((f) => f.answer.zoom))], cuts: out.filter((f) => f.step.cut).length };
  });
  const off = Math.hypot(got.total.x - got.truth.x, got.total.y - got.truth.y);
  console.log(`# pan of 300 frames: the total turn ${(got.total.turn / DEGREE).toFixed(3)} degrees (at most ${(got.most / DEGREE).toFixed(3)}), zoom ${got.total.zoom.toFixed(4)} (${got.zooms.map((z) => z.toFixed(4)).join(' to ')}), middle (${got.total.x.toFixed(1)}, ${got.total.y.toFixed(1)}) against (${got.truth.x}, ${got.truth.y}), off by ${off.toFixed(2)} pixels, ${got.cuts} cuts`);
  assert.ok(got.zooms[0] >= 0.98 && got.zooms[1] <= 1.02, `the zoom went ${got.zooms.join(' to ')}`);
  assert.ok(got.most < 0.1 * DEGREE, `the turn reached ${got.most / DEGREE} degrees`);
  assert.ok(off <= 2, `the middle's move (${got.total.x}, ${got.total.y}) against (${got.truth.x}, ${got.truth.y})`);
});

// --- FX-72, round 3: the keyed follow's core, `createTrack`, in Node -----------------------------------------------------
// - A slow turn: the forest's small picture turned 0.005 degree a step for 300 steps is followed to within 0.1 degree of
//   1.5 degrees.
// - The room scene panned (6, 2) pixels a frame for 96 frames is followed to within 3 pixels of the truth, and panned
//   (12, 5) pixels a frame and back, out to 400 by 200 pixels, for 300 frames keeps the total zoom within 0.98 to 1.02.
// The room's pans are made as check 1 makes its pairs: the room's small picture at a box of 4 moved by the pan with
// bilinear reads and its edges held, a pan of (6, 2) pixels a frame being (1.5, 0.5) small pixels. Made from windows of
// the room at 1920 by 1080 (a box of 6) instead, the guard does not hold the zoom (docs/reports/FX-72.md, round 3).

let roomSmall = null;
const roomOf = () => (roomSmall ??= smallOf(roomFile()));

// --- FX-74: the room at a box of 6, the coarse search on a near-tie, and the guard -----------------------------------
// The pictures: the room scene of tools/scenes.py (640 by 360, as `roomFile` makes it) made 1920 by 1080 in Node, each
// colour read bilinearly at three times the size and then made linear, and windows of 960 by 540 cut from it at whole-pixel
// corners, each window's small picture the mean of linear luminance over boxes of 6 (160 by 90). A pan of (6, 2) pixels a
// frame is then (1, 1/3) small pixel. These are not FX-72's pictures made in the page's canvas, and their figures differ
// (docs/reports/FX-72.md, round 3: 28 pixels off and a zoom of 1.0000 to 1.0245 there; 41 pixels off and 0.9779 here,
// before FX-74).
// - The (6, 2) pan, the window's corner at (6i, 2i) for frames 0 to 95: the total is within 3 pixels of (-570, -190).
// - The (12, 5) pan and back, the corner at (bounce(12i, 960), bounce(5i, 540)) for 300 frames: the zoom keeps within 0.98
//   to 1.02. Without the guard (FIT, FIT_FLOOR) it falls to about 0.78.
// - `coarse` alone on each step of the (6, 2) pan: no step is wrong, a wrong step being one whose shift is off the truth,
//   (-1, -1/3) small pixel, by more than one small pixel on either axis. Before FX-74 steps 87 to 89 came out (-1, -4):
//   the top level of the search (40 by 22) picked a shift of -1 down on a near-tie, and the finer levels, searching one
//   pixel either way about twice it, never reached the truth.

/** The room made 1920 by 1080 as linear luminance, rows from the top: { width, height, lum }. */
let roomLarge = null;
function roomLargeOf() {
  if (roomLarge) return roomLarge;
  const { width, height, rgb } = readPng(roomFile());
  const lin = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  const W = 3 * width;
  const H = 3 * height;
  const lum = new Float64Array(W * H);
  const weights = [0.2126, 0.7152, 0.0722];
  for (let Y = 0; Y < H; Y++) {
    const sy = Math.min(Math.max((Y + 0.5) / 3 - 0.5, 0), height - 1);
    const y0 = Math.min(Math.floor(sy), height - 2);
    const fy = sy - y0;
    for (let X = 0; X < W; X++) {
      const sx = Math.min(Math.max((X + 0.5) / 3 - 0.5, 0), width - 1);
      const x0 = Math.min(Math.floor(sx), width - 2);
      const fx = sx - x0;
      const k = 3 * (y0 * width + x0);
      const r = 3 * width;
      let l = 0;
      for (let c = 0; c < 3; c++) {
        const v = (rgb[k + c] * (1 - fx) + rgb[k + 3 + c] * fx) * (1 - fy) + (rgb[k + r + c] * (1 - fx) + rgb[k + r + 3 + c] * fx) * fy;
        l += weights[c] * lin(v);
      }
      lum[Y * W + X] = l;
    }
  }
  return (roomLarge = { width: W, height: H, lum });
}

/** The small picture of the window of 960 by 540 at the corner (x, y) of the room at 1920 by 1080, over boxes of 6. */
function roomWindow(x, y) {
  const { width, lum: big } = roomLargeOf();
  const box = 6;
  const w = 960 / box;
  const h = 540 / box;
  const lum = new Float64Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      let sum = 0;
      for (let b = 0; b < box; b++) {
        const row = (y + j * box + b) * width + x + i * box;
        for (let a = 0; a < box; a++) sum += big[row + a];
      }
      lum[j * w + i] = sum / (box * box);
    }
  }
  return { w, h, lum };
}

const roomPan = () => Array.from({ length: 96 }, (_, i) => roomWindow(6 * i, 2 * i));

test('createTrack: windows of the room at a box of 6 panned (6, 2) pixels a frame for 96 frames: the total is within 3 pixels of (-570, -190)', () => {
  const track = createTrack();
  let total = null;
  for (const small of roomPan()) total = track.at(small, 6);
  const off = Math.hypot(total.x + 570, total.y + 190);
  console.log(`# the room at a box of 6 panned (6, 2): (${total.x.toFixed(2)}, ${total.y.toFixed(2)}) against (-570, -190), off by ${off.toFixed(2)} pixels`);
  assert.ok(off <= 3, `(${total.x}, ${total.y}) is off by ${off} pixels`);
});

test('createTrack: windows of the room at a box of 6 panned (12, 5) pixels a frame and back for 300 frames keep the zoom within 0.98 to 1.02', () => {
  const bounce = (d, most) => { const m = d % (2 * most); return m <= most ? m : 2 * most - m; };
  const track = createTrack();
  let least = 1;
  let most = 1;
  for (let i = 0; i < 300; i++) {
    const total = track.at(roomWindow(bounce(12 * i, 960), bounce(5 * i, 540)), 6);
    const zoom = Math.hypot(total.a, total.b);
    least = Math.min(least, zoom);
    most = Math.max(most, zoom);
  }
  console.log(`# the room at a box of 6 panned (12, 5) and back: the zoom ${least.toFixed(4)} to ${most.toFixed(4)}`);
  assert.ok(least >= 0.98 && most <= 1.02, `the zoom went ${least} to ${most}`);
});

test('coarse: on each step of the room at a box of 6 panned (6, 2), the whole shift is within one small pixel of (-1, -1/3)', () => {
  const frames = roomPan();
  const wrong = [];
  for (let i = 1; i < frames.length; i++) {
    const found = coarse(frames[i - 1], frames[i]);
    if (Math.abs(found.dx + 1) > 1 || Math.abs(found.dy + 1 / 3) > 1) wrong.push(`step ${i}: (${found.dx}, ${found.dy})`);
  }
  console.log(`# coarse on the room at a box of 6: ${wrong.length} wrong steps${wrong.length ? `, ${wrong.join(', ')}` : ''}`);
  assert.deepEqual(wrong, []);
});

test('createTrack: the forest turned 0.005 degree a step for 300 steps is followed to within 0.1 degree of 1.5 degrees', () => {
  const forest = forestSmall();
  const track = createTrack();
  let total = null;
  for (let i = 0; i < 300; i++) total = track.at(warped(forest, { turn: 0.005 * DEGREE * i }), 4);
  const turn = Math.atan2(total.b, total.a) / DEGREE;
  console.log(`# a slow turn: ${turn.toFixed(4)} degrees after 300 steps of 0.005, zoom ${Math.hypot(total.a, total.b).toFixed(5)}`);
  assert.ok(Math.abs(turn - 1.495) <= 0.1, `the turn ${turn} degrees`);
});

test('createTrack: the room panned (6, 2) pixels a frame for 96 frames is within 3 pixels of the truth', () => {
  const room = roomOf();
  const track = createTrack();
  let total = null;
  for (let i = 0; i < 96; i++) total = track.at(warped(room, { x: -1.5 * i, y: -0.5 * i }), 4);
  const truth = { x: -6 * 95, y: -2 * 95 };
  const off = Math.hypot(total.x - truth.x, total.y - truth.y);
  console.log(`# the room panned (6, 2): (${total.x.toFixed(2)}, ${total.y.toFixed(2)}) against (${truth.x}, ${truth.y}), off by ${off.toFixed(2)} pixels; turn ${(Math.atan2(total.b, total.a) / DEGREE).toFixed(4)} degrees`);
  assert.ok(off <= 3, `off by ${off} pixels`);
});

test('createTrack: the room panned (12, 5) pixels a frame and back for 300 frames keeps the zoom within 0.98 to 1.02', () => {
  const room = roomOf();
  const bounce = (d, most) => { const m = d % (2 * most); return m <= most ? m : 2 * most - m; };
  const track = createTrack();
  let least = 1;
  let most = 1;
  let total = null;
  for (let i = 0; i < 300; i++) {
    total = track.at(warped(room, { x: -bounce(3 * i, 100), y: -bounce(1.25 * i, 50) }), 4);
    const zoom = Math.hypot(total.a, total.b);
    least = Math.min(least, zoom);
    most = Math.max(most, zoom);
  }
  console.log(`# the room panned (12, 5) and back: the zoom ${least.toFixed(4)} to ${most.toFixed(4)}; the total (${total.x.toFixed(1)}, ${total.y.toFixed(1)}), truth (${-4 * bounce(3 * 299, 100)}, ${-4 * bounce(1.25 * 299, 50)})`);
  assert.ok(least >= 0.98 && most <= 1.02, `the zoom went ${least} to ${most}`);
});

test('createTrack: after the scene changes once and then holds, the total holds exactly', () => {
  // A key frame, then a frame with a patch of the forest changed (as a thing taken out of the room), then the same
  // changed frame again and again: the total after the change is the same to the last bit on every frame.
  const forest = forestSmall();
  const changed = { ...forest, lum: Float64Array.from(forest.lum, (v, i) => (i % 160 >= 20 && i % 160 < 32 && i >= 160 * 30 && i < 160 * 42 ? 0.15 : v)) };
  const track = createTrack();
  track.at(warped(forest, { x: 0.3, y: 0.2 }), 4);
  const totals = [];
  for (let i = 0; i < 12; i++) totals.push(track.at(warped(changed, { x: 0.3, y: 0.2 }), 4));
  for (let i = 1; i < totals.length; i++) assert.deepEqual(totals[i], totals[0], `frame ${i + 2} moved from the frame before`);
});

// FX-72, round 4: a scene that does not move leaves the total as it was, to the bit.
test('createTrack: one small picture 30 times, and a pan of 10 frames held for 20, leave the total the same to the bit', () => {
  const forest = forestSmall();
  const still = createTrack();
  const once = warped(forest, { x: 0.25, y: -0.4 });
  const totals = Array.from({ length: 30 }, () => still.at(once, 4));
  for (let i = 1; i < 30; i++) assert.deepEqual(totals[i], totals[0], `the still picture's total moved at frame ${i}`);
  const panned = createTrack();
  const frames = Array.from({ length: 30 }, (_, i) => warped(forest, { x: -0.7 * Math.min(i, 9), y: -0.3 * Math.min(i, 9) }));
  const got = frames.map((f) => panned.at(f, 4));
  assert.ok(Math.abs(got[9].x + 0.7 * 9 * 4) < 1, `the pan was followed: ${got[9].x}`);
  for (let i = 10; i < 30; i++) assert.deepEqual(got[i], got[9], `the held total moved at frame ${i}`);
});
