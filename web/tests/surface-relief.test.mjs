// Relief on surfaces (FX-76), a page prototype. Its own `apply` is called on pictures made here:
//   1. at `amount` 0 it hands the input on unchanged;
//   2. it is repeatable, holds nothing from one frame to the next, and moves;
//   3. it stands on textured ground and leaves a plain bright sky exactly as it is, at noon and at dusk, up to a hard edge
//      between them (the halo of the first try, where one edge was taken for texture);
//   4. with `tint` 0 it keeps the surface's hue; with `tint` 1 it does not;
//   5. it sticks to the scene: a wall moved on the screen, with `info.moved` saying so, carries its ridges along, and one
//      turned and zoomed about a point turns and zooms them with it, the same way round;
//   6. `speed` is one value for a whole clip: a wave on it is refused, and the fall of a course does not slow it;
//   7. a pan dims an effect whose `dims` is a number by that share of what it dims one that says `true` (lib/render.js),
//      held on an effect made here that turns every pixel black, whose change is the input itself;
//   8. a pale plain sky over snow is left exactly as it is, and a pale plain wall in a room is not (FX-84);
//   9. with `swell` each patch sinks nearly flat and rises again in its own time, and the frame as a whole never does;
//  10. with `gaze` some whorls have a dark middle, none does without it and none stands on a sky, the surface keeps its hue,
//      and an eye opens over many frames, not between two;
//  11. the swell and the eyes keep to a scene that moved.
// Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready, pictureArgs, samePixels } from './pagetools.mjs';
import { installForest } from './followtools.mjs';
import { heldThroughAFall } from './effecttools.mjs';
import { MOST } from '../lib/follow.js';
import relief from '../effects/surface-relief.js';

const WIDTH = 480, HEIGHT = 270;
const DEFAULTS = { amount: 1, size: 0.03, whorls: 0.8, paint: 0.012, tint: 0, speed: 0.15, texture: 0.9, ceiling: 0.8, swell: 0, breath: 4.3, gaze: 0, adapt: 1 };

/** A picture from a function of the place and a noise of -1 to 1 there (a whole-number hash, the same every run). */
function picture(colourAt) {
  const rgb = new Uint8Array(WIDTH * HEIGHT * 3);
  let h = 12345;
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      h = (Math.imul(h ^ (h >>> 15), 2246822519) + 3266489917) >>> 0;
      const colour = colourAt(x, y, (h & 0xffff) / 32768 - 1);
      for (let c = 0; c < 3; c++) rgb[(y * WIDTH + x) * 3 + c] = Math.max(0, Math.min(255, Math.round(colour[c])));
    }
  }
  return { width: WIDTH, height: HEIGHT, rgb };
}

const HORIZON = 120;
/** A pale plain sky over grainy green ground, its light scaled by `light`. */
const outdoors = (light) => picture((x, y, n) => (y < HORIZON ? [190, 205, 215] : [60 + 30 * n, 90 + 45 * n, 40 + 20 * n]).map((v) => v * light));
/** Grainy ground of one hue: the same three shares of a light that varies. */
const oneHue = () => picture((x, y, n) => [0.5, 0.8, 0.3].map((v) => v * (120 + 60 * n)));
/** A plain grey wall. */
const wall = () => picture(() => [120, 120, 120]);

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

/** The effect's `apply`, once for each of `infos` in turn on one instance, on `input`; the last output as RGB. */
const draw = async (input, values, ...infos) => (await frames(input, values, infos, 1))[0];

/** The same, with the last `keep` outputs: one instance for many moments, as a page has, since making one is the slow part. */
async function frames(input, values, infos, keep = infos.length) {
  const drawn = await session.page.evaluate(async ({ input, values, infos, keep }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/surface-relief.js')).default;
    const gpu = createGpu(document.createElement('canvas'));
    const { width, height } = input;
    const source = gpu.acquire(width, height, 'rgba8');
    gpu.upload(source, width, height, Uint8Array.from(atob(input.base64), (c) => c.charCodeAt(0)));
    const output = gpu.acquire(width, height, 'rgba8');
    const instance = module.create(gpu, { width, height, seed: 7 });
    const kept = [];
    infos.forEach((info, i) => {
      instance.apply({ input: source, output, values, info, width, height });
      if (i < infos.length - keep) return;
      const out = gpu.readback(output);
      let text = '';   // handed over as text: a list of numbers takes seconds
      for (let k = 0; k < out.length; k += 4) text += String.fromCharCode(out[k], out[k + 1], out[k + 2]);
      kept.push(btoa(text));
    });
    instance.dispose();
    return kept;
  }, { input: pictureArgs(input), values: { ...DEFAULTS, ...values }, infos, keep });
  return drawn.map((text) => ({ width: input.width, height: input.height, rgb: Buffer.from(text, 'base64') }));
}

/** The mean and the largest difference between two pictures over the rows from `top` up to `bottom`. */
function change(a, b, top = 0, bottom = HEIGHT) {
  let sum = 0, most = 0;
  for (let k = top * WIDTH * 3; k < bottom * WIDTH * 3; k++) {
    const d = Math.abs(a.rgb[k] - b.rgb[k]);
    sum += d;
    most = Math.max(most, d);
  }
  return { mean: sum / ((bottom - top) * WIDTH * 3), most };
}

test('amount 0 gives the input exactly', async () => {
  for (const seconds of [0, 3]) samePixels(await draw(outdoors(1), { amount: 0, tint: 1 }, { seconds }), outdoors(1), `amount 0 changed the picture at ${seconds} seconds`);
});

test('it is repeatable, holds nothing from frame to frame, and moves', async () => {
  const input = outdoors(1);
  const first = await draw(input, {}, { seconds: 9 });
  samePixels(await draw(input, {}, { seconds: 9 }), first, 'two instances drew different pixels at 9 seconds');
  samePixels(await draw(input, {}, { seconds: 1 }, { seconds: 9 }), first, 'an instance that drew 1 second first drew different pixels at 9 seconds');
  const later = change(await draw(input, {}, { seconds: 11 }), first, HORIZON);
  assert.ok(later.mean > 2, `the ground hardly moves in 2 seconds: ${later.mean.toFixed(2)} levels`);
});

for (const [name, light] of [['noon', 1], ['dusk', 0.4]]) {
  test(`it stands on the ground and leaves the plain sky, at ${name}`, async () => {
    const input = outdoors(light);
    // `ceiling` 1: what spares the sky here is that it is plain and lighter than the frame, not that it is near white.
    const got = await draw(input, { ceiling: 1, texture: 0.6 }, { seconds: 2 });
    const sky = change(got, input, 0, HORIZON - 12), ground = change(got, input, HORIZON + 12);
    console.log(`${name}: sky mean ${sky.mean.toFixed(3)}, most ${sky.most}; ground mean ${ground.mean.toFixed(2)}`);
    assert.ok(ground.mean > 6 * light, `the ground changed by ${ground.mean.toFixed(2)} levels`);
    assert.ok(sky.most <= 1, `the sky changed by up to ${sky.most} levels`);
    const plain = change(await draw(input, { ceiling: 1, texture: 0 }, { seconds: 2 }), input, 0, HORIZON - 12);
    assert.ok(plain.most <= 1, `with texture 0 the sky changed by up to ${plain.most} levels`);
  });
}

test('a plain wall of the frame\'s own light takes ridges where texture is below 1, and none at 1', async () => {
  assert.ok(change(await draw(wall(), { texture: 0.5 }, { seconds: 2 }), wall()).mean > 2, 'the wall took none');
  samePixels(await draw(wall(), { texture: 1 }, { seconds: 2 }), wall(), 'texture 1 changed a plain wall');
});

test('without tint it keeps the hue of the surface, and with it it does not', async () => {
  const input = oneHue();
  /** The widest turn of hue, in degrees round grey, of the pixels with light enough to tell. */
  const turn = (out, without = null) => {
    const hueOf = (r, g, b) => Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b);
    const linear = (v) => ((v / 255 + 0.055) / 1.055) ** 2.4;
    const own = hueOf(...[0.5, 0.8, 0.3].map((v) => linear(v * 120)));
    const turns = [];
    for (let k = 0; k < out.rgb.length; k += 3) {
      if (out.rgb[k + 1] < 60) continue;
      if (without && Math.abs(out.rgb[k + 1] - without.rgb[k + 1]) < 12) continue;
      const d = hueOf(linear(out.rgb[k]), linear(out.rgb[k + 1]), linear(out.rgb[k + 2])) - own;
      turns.push(Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * (180 / Math.PI));
    }
    turns.sort((a, b) => a - b);
    assert.ok(turns.length > 1000, `only ${turns.length} pixels to judge`);
    return turns[Math.floor(0.99 * turns.length)];
  };
  const kept = turn(await draw(input, { tint: 0 }, { seconds: 2 }));
  // The eyes are a small part of the frame, so they are judged alone: on the pixels they changed.
  const [eyes, coils] = [await draw(input, { tint: 0, gaze: 1 }, { seconds: 7 }), await draw(input, { tint: 0 }, { seconds: 7 })];
  const gazing = turn(eyes, coils);
  console.log(`hue turn where there are eyes: ${gazing.toFixed(2)} degrees`);
  assert.ok(gazing < 6, `in the eyes the hue turned by ${gazing.toFixed(2)} degrees`);
  const tinted = turn(await draw(input, { tint: 1 }, { seconds: 2 }));
  console.log(`hue turn, 99th percentile: ${kept.toFixed(2)} degrees at tint 0, ${tinted.toFixed(1)} at tint 1`);
  assert.ok(kept < 6, `at tint 0 the hue turned by ${kept.toFixed(2)} degrees`);
  assert.ok(tinted > 20, `at tint 1 the hue turned by only ${tinted.toFixed(2)} degrees`);
});

/**
 * How well the change made on a grey wall in `other` is that of `first` moved by `move` ({ x, y, turn, zoom } about the
 * frame's middle, y down, as lib/follow.js says a scene moves): their correlation, away from the borders. Worked out here on
 * its own, not with the effect's or the follow's code.
 */
function match(other, first, { x = 0, y = 0, turn = 0, zoom = 1 }) {
  const [cx, cy] = [WIDTH / 2, HEIGHT / 2];
  const at = (u, v) => first.rgb[(v * WIDTH + u) * 3] - 120;
  let ab = 0, aa = 0, bb = 0;
  for (let v = 30; v < HEIGHT - 30; v++) {
    for (let u = 30; u < WIDTH - 30; u++) {
      // Where this point of the moved wall was before the move.
      const [dx, dy] = [(u - cx - x) / zoom, (v - cy - y) / zoom];
      const px = cx + Math.cos(turn) * dx + Math.sin(turn) * dy, py = cy - Math.sin(turn) * dx + Math.cos(turn) * dy;
      const i = Math.floor(px), j = Math.floor(py);
      if (i < 30 || j < 30 || i > WIDTH - 31 || j > HEIGHT - 31) continue;
      const [f, g] = [px - i, py - j];
      const a = (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
      const b = other.rgb[(v * WIDTH + u) * 3] - 120;
      ab += a * b;
      aa += a * a;
      bb += b * b;
    }
  }
  return ab / Math.sqrt(aa * bb);
}

test('it sticks to the scene: a wall that moved carries its ridges along', async () => {
  const still = { seconds: 2 };
  const [dx, dy] = [24, 14];
  const first = await draw(wall(), { texture: 0 }, still);
  const moved = await draw(wall(), { texture: 0 }, { ...still, moved: { x: dx, y: dy, turn: 0, zoom: 1, speed: 0 } });
  const carried = match(moved, first, { x: dx, y: dy }), stayed = match(moved, first, {});
  console.log(`correlation: ${carried.toFixed(3)} carried with the wall, ${stayed.toFixed(3)} at the same place on the screen`);
  assert.ok(carried > 0.95, `the ridges did not move with the wall: ${carried.toFixed(3)}`);
  assert.ok(Math.abs(stayed) < 0.5, `the ridges stayed on the screen: ${stayed.toFixed(3)}`);
});

test('it turns and zooms with the scene: a wall that rolled carries its ridges round with it', async () => {
  const still = { seconds: 2 };
  const first = await draw(wall(), { texture: 0 }, still);
  for (const move of [{ x: 24, y: 14, turn: 0.2, zoom: 1 }, { x: 0, y: 0, turn: -0.35, zoom: 1 }, { x: -12, y: 8, turn: 0, zoom: 1.1 }, { x: 10, y: -6, turn: 0.2, zoom: 1.08 }]) {
    const moved = await draw(wall(), { texture: 0 }, { ...still, moved: { ...move, speed: 0 } });
    const carried = match(moved, first, move);
    const others = [{ ...move, turn: -move.turn, zoom: 1 / move.zoom }, { ...move, turn: 0, zoom: 1 }].map((other) => match(moved, first, other));
    const said = `${JSON.stringify(move)}: ${carried.toFixed(3)} carried with the wall, ${others[0].toFixed(3)} the wrong way round, ${others[1].toFixed(3)} shifted alone`;
    console.log(said);
    // Under 1: the ridges keep their width where the wall is nearer, and the light on them still comes from above.
    assert.ok(carried > 0.85, said);
    for (const other of others) assert.ok(Math.abs(other) < 0.3, said);
  }
});

test('a pale sky over snow is left as it is, and a pale wall in a room is not', async () => {
  const plain = { ceiling: 1, texture: 0, gaze: 1 };
  /** Pale and plain down to the horizon, growing lighter toward it, over grainy ground of nearly its own light. */
  const scene = (above, below) => picture((x, y, n) => (y < HORIZON ? above.map((v) => v + 0.1 * (y - HORIZON)) : below.map((v) => v + 26 * n)));
  const cases = [
    ['a grey sky over snow', scene([206, 208, 210], [200, 203, 208]), true],
    ['a misty sky over pale ground', scene([170, 176, 182], [160, 158, 150]), true],
    ['a dull sky over lighter snow', scene([180, 184, 190], [215, 218, 222]), true],
    ['a cream wall over a pale floor', scene([222, 212, 196], [190, 176, 155]), false],
    ['a cream wall over a dark floor', scene([222, 212, 196], [90, 70, 50]), false],
    // White with a cool cast, but broken along the top by hangings, as in web/scenes/room.jpg.
    ['a white wall between curtains', picture((x, y, n) => (y > 200 ? [120, 30, 35] : x < 170 ? [205, 205, 212] : [150 + 40 * n, 100 + 26 * n, 70 + 20 * n])), false],
  ];
  for (const [name, input, sky] of cases) {
    const got = await draw(input, plain, { seconds: 2 });
    let sum = 0, most = 0, count = 0;
    for (let y = 0; y < HORIZON - 12; y++) for (let x = 0; x < 140; x++) for (let c = 0; c < 3; c++) {
      const d = Math.abs(got.rgb[(y * WIDTH + x) * 3 + c] - input.rgb[(y * WIDTH + x) * 3 + c]);
      sum += d;
      most = Math.max(most, d);
      count++;
    }
    console.log(`${name}: mean ${(sum / count).toFixed(2)}, most ${most}`);
    if (sky) assert.ok(most <= 1, `${name} changed by up to ${most} levels`);
    else assert.ok(sum / count > 3, `${name} took next to no ridges: ${(sum / count).toFixed(2)} levels`);
  }
});

test('with swell each patch sinks nearly flat and rises again, and the frame never does', async () => {
  const SIDE = 30, STEPS = 12, BREATH = 4;
  const patches = [], whole = [];
  const times = Array.from({ length: STEPS }, (_, k) => ({ seconds: 3 + (k * BREATH) / STEPS }));
  for (const got of await frames(wall(), { texture: 0, swell: 1, breath: BREATH }, times)) {
    const here = [];
    for (let y = 0; y + SIDE <= HEIGHT; y += SIDE) for (let x = 0; x + SIDE <= WIDTH; x += SIDE) {
      let sum = 0;
      for (let v = y; v < y + SIDE; v++) for (let u = x; u < x + SIDE; u++) sum += (got.rgb[(v * WIDTH + u) * 3] - 120) ** 2;
      here.push(Math.sqrt(sum) / SIDE);
    }
    patches.push(here);
    whole.push(here.reduce((a, b) => a + b) / here.length);
  }
  const falls = patches[0].map((_, i) => {
    const over = patches.map((p) => p[i]);
    return Math.min(...over) / Math.max(...over);
  });
  const sunk = falls.filter((v) => v <= 0.25).length / falls.length;
  // The steps go once round a breath, so a patch that has sunk has risen again: its peak and its trough are both among them.
  const least = Math.min(...whole) / Math.max(...whole);
  console.log(`patches that sink to a quarter of their peak: ${(100 * sunk).toFixed(0)}%; the frame's least over its most: ${least.toFixed(2)}`);
  assert.ok(sunk > 0.4, `only ${(100 * sunk).toFixed(0)}% of the patches sink to a quarter of their peak`);
  assert.ok(least >= 0.4, `the whole frame sinks to ${least.toFixed(2)} of its most`);
});

/** The dark middles in a drawing on a plain wall: round spots of 5 pixels far darker than the wall, with lighter ridges round. */
function middles(got) {
  const at = (x, y) => got.rgb[(y * WIDTH + x) * 3];
  const found = [];
  for (let y = 14; y < HEIGHT - 14; y++) for (let x = 14; x < WIDTH - 14; x++) {
    if (at(x, y) > 70) continue;
    let sum = 0;
    for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) sum += at(x + u, y + v);
    if (sum / 25 > 68) continue;
    let round = 0, lightest = 0;
    for (let k = 0; k < 24; k++) {
      const v = at(Math.round(x + 12 * Math.cos((k * Math.PI) / 12)), Math.round(y + 12 * Math.sin((k * Math.PI) / 12)));
      round += v / 24;
      lightest = Math.max(lightest, v);
    }
    if (round < 95 || lightest < 130) continue;
    if (found.every(([a, b]) => Math.hypot(a - x, b - y) > 14)) found.push([x, y]);
  }
  return found;
}

test('with gaze some whorls have a dark middle, and a sky has none', async () => {
  const times = [{ seconds: 2 }, { seconds: 7 }, { seconds: 30 }];
  const [with1, with0] = [await frames(wall(), { texture: 0, gaze: 1 }, times), await frames(wall(), { texture: 0 }, times)];
  for (const [i, { seconds }] of times.entries()) {
    const [eyes, none] = [middles(with1[i]), middles(with0[i])];
    console.log(`dark middles at ${seconds} seconds: ${eyes.length} with gaze 1, ${none.length} with gaze 0`);
    assert.ok(eyes.length >= 4, `only ${eyes.length} dark middles at ${seconds} seconds`);
    assert.equal(none.length, 0, `a dark middle without gaze at ${seconds} seconds`);
  }
  const input = outdoors(1);
  const got = change(await draw(input, { ceiling: 1, texture: 0, gaze: 1, swell: 1 }, { seconds: 7 }), input, 0, HORIZON - 12);
  assert.ok(got.most <= 1, `the sky changed by up to ${got.most} levels`);
});

test('an eye opens and closes over many frames, never between two', async () => {
  const values = { texture: 0, gaze: 1, speed: 0 };
  /** The mean change of the most changed block of 12 pixels between two frames. */
  const jump = (a, b) => {
    let most = 0;
    for (let y = 0; y + 12 <= HEIGHT; y += 6) for (let x = 0; x + 12 <= WIDTH; x += 6) {
      let sum = 0;
      for (let v = y; v < y + 12; v++) for (let u = x; u < x + 12; u++) sum += Math.abs(a.rgb[(v * WIDTH + u) * 3] - b.rgb[(v * WIDTH + u) * 3]);
      most = Math.max(most, sum / 144);
    }
    return most;
  };
  const times = [...Array.from({ length: 16 }, (_, k) => ({ seconds: 4 + k / 24 })), { seconds: 9 }];
  const drawn = await frames(wall(), values, times), last = drawn.pop();
  const most = Math.max(...drawn.slice(1).map((now, i) => jump(drawn[i], now))), far = jump(drawn[0], last);
  console.log(`the most changed block: ${most.toFixed(1)} levels from one frame to the next, ${far.toFixed(1)} over 5 seconds`);
  assert.ok(far > 20, `the eyes hardly change in 5 seconds: ${far.toFixed(1)}`);
  assert.ok(most < 0.5 * far, `a block changed by ${most.toFixed(1)} levels between two frames`);
});

test('the swell and the eyes keep to a scene that moved', async () => {
  const values = { texture: 0, swell: 1, gaze: 1 };
  const moves = [{ x: 24, y: 14, turn: 0, zoom: 1 }, { x: 10, y: -6, turn: 0.2, zoom: 1.08 }];
  const [first, ...rest] = await frames(wall(), values, [{ seconds: 7 }, ...moves.map((move) => ({ seconds: 7, moved: { ...move, speed: 0 } }))]);
  for (const [i, move] of moves.entries()) {
    const moved = rest[i];
    const carried = match(moved, first, move), stayed = match(moved, first, {});
    console.log(`${JSON.stringify(move)}: ${carried.toFixed(3)} carried with the wall, ${stayed.toFixed(3)} where it was`);
    assert.ok(carried > 0.85, `they did not move with the wall: ${carried.toFixed(3)}`);
    assert.ok(Math.abs(stayed) < 0.5, `they stayed on the screen: ${stayed.toFixed(3)}`);
  }
});

test('the breath is steady: it takes no wave, and a fall leaves it as it was', () => {
  heldThroughAFall('surface-relief', 'breath', [[0, 3], [1, 6]]);
});

test('the speed is steady: it takes no wave, and a fall leaves it as it was', () => {
  heldThroughAFall('surface-relief', 'speed', [[0, 0.1], [1, 0.5]]);
});

test('a pan dims an effect by the share its `dims` names, and the relief by a third', async () => {
  assert.equal(relief.dims, 0.33);
  await installForest(session.page);
  const kept = await session.page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const { windowAt, W, H } = window.forestWindows;
    const gpu = createGpu(document.createElement('canvas'));
    const black = (dims) => ({ name: 'black', dims, params: [{ name: 'amount', low: 0, high: 1, default: 0, strength: true }], create: () => ({
      apply: ({ output }) => gpu.pass({ program: gpu.program('made-for-a-test/black', 'out vec4 outColour;\nvoid main() { outColour = vec4(0.0, 0.0, 0.0, 1.0); }'), inputs: {}, target: output }),
      dispose() {},
    }) });
    const shares = [];
    for (const dims of [undefined, 0.33, true]) {
      const module = black(dims);
      const run = new Session(createRenderer(gpu, () => module), W, H, [module], [7], null, 0);
      let share;
      // Half a second and a bit of a pan of 9 pixels a frame, 0.4 of the height a second: the dimming is at its most.
      for (let index = 0; index < 20; index++) {
        const image = windowAt(9 * index, 270);
        const out = run.frame(image, [{ amount: 1 }], { index, seconds: index / 24, repeat: false }, { show: false });
        let left = 0, all = 0;
        for (let i = 0; i < out.data.length; i += 4) { left += out.data[i + 1]; all += image.data[i + 1]; }
        share = 1 - left / all;
      }
      run.dispose();
      shares.push(share);
    }
    return shares;
  });
  console.log(`change kept at the end of the pan: ${kept.map((v) => v.toFixed(3)).join(', ')}`);
  const wanted = [1, 1 - 0.33 * MOST, 1 - MOST];
  kept.forEach((share, i) => assert.ok(Math.abs(share - wanted[i]) < 0.02, `kept ${share}, wanted ${wanted[i]}`));
});

test('no console errors while the relief was drawn', () => {
  assert.deepEqual(session.problems, []);
});
