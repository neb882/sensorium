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
//   8. a plain sky is left as it is, over dark ground and over snow, in any light and between trees, and a room's pale walls
//      are not; each thing the rule for a sky asks has a picture here that it alone decides (FX-84);
//   9. with `swell` each patch sinks nearly flat and rises again in its own time, and the frame as a whole never does;
//  10. with `gaze` some whorls have a dark middle, none does without it and none stands on a sky, the surface keeps its hue,
//      and an eye opens over many frames, not between two;
//  11. the swell and the eyes keep to a scene that moved, and an eye is whole when the scene is zoomed out;
//  12. `breath` and `gaze` are used at the values given, the eyes follow the seed, blink and look elsewhere;
//  13. every texture taken is given back, and no zoom asks for more eyes than MOST_CELLS each way;
//  14. the copy it works on has one of three heights over the whole range of `size`, and never fewer rows for finer ridges;
//  15. with `corners` 0 it draws the very bytes the module drew before `corners` was added (surface-relief-before.mjs, held by
//      its hash), with the values of the psilocybin and DMT drafts among others;
//  16. with `corners` 1 the ridges' sides gather on six directions, where at 0 they lie every way, and nothing jumps as `corners`
//      goes from 0 to 1 or from one frame to the next;
//  17. the checks of 5, 8 and a portrait frame, a frame of one pixel and the textures given back hold at `corners` 1 too;
//  18. at `corners` 1 nothing changes at once on a photograph that slides; ridges lie along a strong grain; they are lit from one side,
//      travel, swell, have the four colours and close into eyes; no figure or eye is cut short by the
//      search for them; and a thin trunk before the sky takes no ridges;
//  19. with `skyline` the edge of a hill stays one line with its stems on it, in eight versions of the psilocybin draft and of LSD's, a thin
//      trunk takes no ridges, and the ground further in keeps its own (FX-106; the straight ridges of `corners` 1 since DR-23). Pale walls, indoors
//      and drawn, and pale stones keep their ridges; the fade is one ridge wide; psilocybin's eight versions have all three widths of ridge.
// Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { serve, launch, openPage } from './support.mjs';
import { ready, pictureArgs, samePixels } from './pagetools.mjs';
import { installForest } from './followtools.mjs';
import { heldThroughAFall } from './effecttools.mjs';
import { slide, installMoves } from './slidetools.mjs';
import { MOST } from '../lib/follow.js';
import relief, { cellsSeen, fieldRows, FIELD_HEIGHTS, MOST_CELLS } from '../effects/surface-relief.js';

const WIDTH = 480, HEIGHT = 270;
const DEFAULTS = { skyline: 0, amount: 1, size: 0.03, whorls: 0.8, corners: 0, paint: 0.012, tint: 0, speed: 0.15, texture: 0.9, ceiling: 0.8, swell: 0, breath: 4.3, gaze: 0, adapt: 1 };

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
  await installMoves(session.page);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** The effect's `apply`, once for each of `infos` in turn on one instance, on `input`; the last output as RGB. */
const draw = async (input, values, ...infos) => (await frames(input, values, infos, 1))[0];

/** The same, with the last `keep` outputs: one instance for many moments, as a page has, since making one is the slow part. */
async function frames(input, values, infos, keep = infos.length, seed = 7) {
  const drawn = await session.page.evaluate(async ({ input, values, infos, keep, seed }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/surface-relief.js')).default;
    const gpu = createGpu(document.createElement('canvas'));
    const { width, height } = input;
    const source = gpu.acquire(width, height, 'rgba8');
    gpu.upload(source, width, height, Uint8Array.from(atob(input.base64), (c) => c.charCodeAt(0)));
    const output = gpu.acquire(width, height, 'rgba8');
    const instance = module.create(gpu, { width, height, seed });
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
  }, { input: pictureArgs(input), values: { ...DEFAULTS, ...values }, infos, keep, seed });
  return drawn.map((text) => ({ width: input.width, height: input.height, rgb: Buffer.from(text, 'base64') }));
}

/** Each of `inputs`, pictures of one size, drawn at 2 seconds by one instance. */
async function drawEach(inputs, values) {
  const drawn = await session.page.evaluate(async ({ inputs, values }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/surface-relief.js')).default;
    const gpu = createGpu(document.createElement('canvas'));
    const { width, height } = inputs[0];
    const [source, output] = [gpu.acquire(width, height, 'rgba8'), gpu.acquire(width, height, 'rgba8')];
    const instance = module.create(gpu, { width, height, seed: 7 });
    return inputs.map(({ base64 }) => {
      gpu.upload(source, width, height, Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
      instance.apply({ input: source, output, values, info: { seconds: 2 }, width, height });
      const out = gpu.readback(output);
      let text = '';
      for (let k = 0; k < out.length; k += 4) text += String.fromCharCode(out[k], out[k + 1], out[k + 2]);
      return btoa(text);
    });
  }, { inputs: inputs.map(pictureArgs), values: { ...DEFAULTS, ...values } });
  return drawn.map((text) => ({ width: WIDTH, height: HEIGHT, rgb: Buffer.from(text, 'base64') }));
}

/** One of the page's own scenes at the size of these tests, each channel times its share of `tint`. */
async function photograph(name, tint = [1, 1, 1]) {
  const text = await session.page.evaluate(async ({ name, width, height }) => {
    const image = new Image();
    image.src = `./scenes/${name}`;
    await image.decode();
    const context = new OffscreenCanvas(width, height).getContext('2d');
    context.drawImage(image, 0, 0, width, height);
    const { data } = context.getImageData(0, 0, width, height);
    let text = '';
    for (let k = 0; k < data.length; k += 4) text += String.fromCharCode(data[k], data[k + 1], data[k + 2]);
    return btoa(text);
  }, { name, width: WIDTH, height: HEIGHT });
  return { width: WIDTH, height: HEIGHT, rgb: new Uint8Array(Buffer.from(text, 'base64')).map((v, k) => Math.round(v * tint[k % 3])) };
}

/** The mean change of `got` from `input` over a box [left, top, right, bottom]. */
function moved(got, input, [x0, y0, x1, y1]) {
  let sum = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) for (let c = 0; c < 3; c++) sum += Math.abs(got.rgb[(y * WIDTH + x) * 3 + c] - input.rgb[(y * WIDTH + x) * 3 + c]);
  return sum / ((y1 - y0) * (x1 - x0) * 3);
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

for (const corners of [0, 1]) for (const [name, light] of [['noon', 1], ['dusk', 0.4]]) {
  test(`it stands on the ground and leaves the plain sky, at ${name}, corners ${corners}`, async () => {
    const input = outdoors(light);
    // `ceiling` 1: what spares the sky here is that it is plain and lighter than the frame, not that it is near white.
    const got = await draw(input, { corners, ceiling: 1, texture: 0.6 }, { seconds: 2 });
    const sky = change(got, input, 0, HORIZON - 12), ground = change(got, input, HORIZON + 12);
    console.log(`${name}: sky mean ${sky.mean.toFixed(3)}, most ${sky.most}; ground mean ${ground.mean.toFixed(2)}`);
    assert.ok(ground.mean > 6 * light, `the ground changed by ${ground.mean.toFixed(2)} levels`);
    assert.ok(sky.most <= 1, `the sky changed by up to ${sky.most} levels`);
    const plain = change(await draw(input, { corners, ceiling: 1, texture: 0 }, { seconds: 2 }), input, 0, HORIZON - 12);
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

for (const corners of [0, 1]) test(`it sticks to the scene at corners ${corners}: a wall that moved carries its ridges along`, async () => {
  const still = { seconds: 2 };
  const [dx, dy] = [24, 14];
  const first = await draw(wall(), { texture: 0, corners }, still);
  const moved = await draw(wall(), { texture: 0, corners }, { ...still, moved: { x: dx, y: dy, turn: 0, zoom: 1, speed: 0 } });
  const carried = match(moved, first, { x: dx, y: dy }), stayed = match(moved, first, {});
  console.log(`correlation: ${carried.toFixed(3)} carried with the wall, ${stayed.toFixed(3)} at the same place on the screen`);
  assert.ok(carried > 0.95, `the ridges did not move with the wall: ${carried.toFixed(3)}`);
  assert.ok(Math.abs(stayed) < 0.5, `the ridges stayed on the screen: ${stayed.toFixed(3)}`);
});

for (const corners of [0, 1]) test(`it turns and zooms with the scene at corners ${corners}: a wall that rolled carries its ridges round with it`, async () => {
  const still = { seconds: 2 };
  const first = await draw(wall(), { texture: 0, corners }, still);
  for (const move of [{ x: 24, y: 14, turn: 0.2, zoom: 1 }, { x: 0, y: 0, turn: -0.35, zoom: 1 }, { x: -12, y: 8, turn: 0, zoom: 1.1 }, { x: 10, y: -6, turn: 0.2, zoom: 1.08 }]) {
    const moved = await draw(wall(), { texture: 0, corners }, { ...still, moved: { ...move, speed: 0 } });
    const carried = match(moved, first, move);
    const others = [{ ...move, turn: -move.turn, zoom: 1 / move.zoom }, { ...move, turn: 0, zoom: 1 }].map((other) => match(moved, first, other));
    const said = `${JSON.stringify(move)}: ${carried.toFixed(3)} carried with the wall, ${others[0].toFixed(3)} the wrong way round, ${others[1].toFixed(3)} shifted alone`;
    console.log(said);
    // Under 1: the ridges keep their width where the wall is nearer, and the light on them still comes from above.
    assert.ok(carried > 0.85, said);
    for (const other of others) assert.ok(Math.abs(other) < 0.3, said);
  }
});

/** Draws every case [name, picture, box, clean] and holds each box to nearly no change, or to ridges. */
async function holdSkies(cases, values) {
  const drawn = await drawEach(cases.map(([, input]) => input), values);
  const wrong = [];
  cases.forEach(([name, input, box, clean], i) => {
    const mean = moved(drawn[i], input, box);
    console.log(`${name}: ${mean.toFixed(2)} levels`);
    if (clean ? mean > 2 : mean < 3) wrong.push(`${name} moved by ${mean.toFixed(2)} levels`);
  });
  assert.deepEqual(wrong, []);
}

// The relief of the psilocybin draft at 1, and a harder one: plain places take all of it, and nothing is spared as too light.
const DRAFT = { amount: 0.9, size: 0.024, texture: 0.6, ceiling: 0.7 };
const HARD = { ceiling: 1, texture: 0, gaze: 1 };
const rough = (n, r, g, b, by = 0.5) => [r, g, b].map((v) => v * (1 + by * n));
const trees = (n) => rough(n, 50, 60, 35, 0.7);
const snow = (n) => [200 + 26 * n, 203 + 26 * n, 208 + 26 * n];

test('a real sky is left as it is, also in a warm light, and the pale walls of a real room are not', async () => {
  const sky = [0, 0, 200, 40];
  const [hill, warm, dusk, room] = [await photograph('hillside.jpg'), await photograph('hillside.jpg', [1, 0.8, 0.62]), await photograph('hillside.jpg', [0.6, 0.48, 0.45]), await photograph('room.jpg')];
  for (const values of [DRAFT, HARD, { ...HARD, corners: 1 }]) {
    await holdSkies([
      ['hillside', hill, sky, true], ['hillside in warm light', warm, sky, true], ['hillside at dusk', dusk, sky, true],
      ['room, left wall', room, [10, 10, 110, 80], false], ['room, right wall', room, [335, 20, 355, 150], false],
    ], values);
  }
});

test('a drawn sky is left as it is: between trees, over snow, at sunset, in mist', async () => {
  const cases = [];
  // A tree crosses in a pan: no share of the top is one where the sky fills.
  for (const share of [0.7, 0.6, 0.55, 0.5, 0.47, 0.4, 0.2]) {
    cases.push([`a grey sky, ${share} of the top, over dark ground`, picture((x, y, n) => (y > 130 || x >= share * WIDTH ? trees(n) : [140, 140, 140])), [0, 0, 80, 110], true]);
  }
  for (const share of [0.7, 0.55, 0.4]) {
    cases.push([`a grey sky, ${share} of the top, over snow`, picture((x, y, n) => (y > 130 ? snow(n) : x >= share * WIDTH ? trees(n) : [206, 208, 210])), [0, 0, 150, 110], true]);
  }
  const wide = [0, 0, WIDTH, 110];
  cases.push(
    ['a misty sky over pale ground', picture((x, y, n) => (y < HORIZON ? [170, 176, 182] : rough(n, 160, 158, 150, 0.16))), wide, true],
    ['a dull sky over lighter smooth snow', picture((x, y) => (y < HORIZON ? [185, 187, 190] : [228, 230, 233])), wide, true],
    ['peach mist over pale sand', picture((x, y, n) => (y < HORIZON ? [225, 205, 185] : rough(n, 200, 180, 155, 0.13))), wide, true],
    ['a sunset over a calm sea', picture((x, y) => (y < HORIZON ? [230, 130 + y / 3, 70 + y / 4] : [95, 60, 50])), wide, true],
    ['a sky seen under branches', picture((x, y, n) => (y > 60 && y < 110 ? [190, 190, 190] : trees(n))), [0, 70, WIDTH, 100], true],
  );
  for (const corners of [0, 1]) await holdSkies(cases, { ...HARD, corners });
});

test('what is no sky takes ridges, though it is plain and pale', async () => {
  const wide = [0, 0, WIDTH, 100];
  await holdSkies([
    ['a warm wall over a smooth floor', picture((x, y) => (y < 150 ? [205, 192, 172] : [175, 158, 135])), wide, false],
    ['a pale post, a tenth of the top, in snow', picture((x, y, n) => (y > 130 ? snow(n) : x >= 0.1 * WIDTH ? trees(n) : [206, 208, 210])), [6, 10, 40, 110], false],
    ['a dark ceiling over light ground', picture((x, y, n) => (y < HORIZON ? [100, 100, 100] : snow(n))), wide, false],
    ['a pale slab under trees', picture((x, y, n) => (y < 40 ? [206, 208, 210] : y < 130 ? trees(n) : y < 180 ? [206, 208, 210] : snow(n))), [0, 142, WIDTH, 168], false],
    ['a darker wall under the sky', picture((x, y, n) => (y < 90 ? [206, 208, 210] : y < 130 ? [100, 101, 102] : snow(n))), [0, 102, WIDTH, 118], false],
  ], HARD);
});

test('a room is known by four things together, and a frame that lacks one keeps its sky', async () => {
  /** Light plain walls, cool at the left and warm at the right, beside dark hangings, over a dark floor. */
  const room = ({ foot = 200, across = 0.4, uneven = true, floor = () => [70, 50, 45] }) => picture((x, y, n) => {
    if (y >= foot) return floor(n);
    if (x >= across * WIDTH) return rough(n, 80, 60, 45);
    return uneven && x > 0.2 * WIDTH ? [225, 195, 165] : [200, 203, 215];
  });
  const box = [10, 10, 80, 110];
  await holdSkies([
    ['walls', room({}), box, false],
    ['over rough ground', room({ floor: trees }), box, true],
    ['that end above the middle', room({ foot: 125 }), box, true],
    ['along the whole top', room({ across: 1, foot: 160 }), box, true],
    ['of one colour', room({ uneven: false }), box, true],
  ], HARD);
});

for (const corners of [0, 1]) test(`with swell each patch sinks nearly flat and rises again, and the frame never does, at corners ${corners}`, async () => {
  const SIDE = 30, STEPS = 12, BREATH = 4;
  const patches = [], whole = [];
  const times = Array.from({ length: STEPS }, (_, k) => ({ seconds: 3 + (k * BREATH) / STEPS }));
  for (const got of await frames(wall(), { corners, texture: 0, swell: 1, breath: BREATH }, times)) {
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

test('the breath takes the seconds it is given', async () => {
  // At 8 seconds a breath, patches that stand high have sunk after 4 and stand high again after 8.
  const SIDE = 30;
  const levels = (await frames(wall(), { texture: 0, swell: 1, breath: 8 }, [{ seconds: 3 }, { seconds: 7 }, { seconds: 11 }])).map((got) => {
    const here = [];
    for (let y = 0; y + SIDE <= HEIGHT; y += SIDE) for (let x = 0; x + SIDE <= WIDTH; x += SIDE) {
      let sum = 0;
      for (let v = y; v < y + SIDE; v++) for (let u = x; u < x + SIDE; u++) sum += (got.rgb[(v * WIDTH + u) * 3] - 120) ** 2;
      here.push(Math.sqrt(sum));
    }
    const mean = here.reduce((a, b) => a + b) / here.length;
    return here.map((v) => v - mean);
  });
  const like = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0) / Math.sqrt(a.reduce((sum, v) => sum + v * v, 0) * b.reduce((sum, v) => sum + v * v, 0));
  const [half, full] = [like(levels[0], levels[1]), like(levels[0], levels[2])];
  console.log(`patches after half a breath: ${half.toFixed(2)}; after a whole one: ${full.toFixed(2)}`);
  assert.ok(half < -0.5, `half a breath on, the patches are alike: ${half.toFixed(2)}`);
  assert.ok(full > 0.7, `a whole breath on, the patches are unlike: ${full.toFixed(2)}`);
});

test('gaze sets how many eyes there are, and the seed which', async () => {
  const times = [2, 7, 12, 17, 22, 30].map((seconds) => ({ seconds }));
  const count = async (gaze, seed) => (await frames(wall(), { texture: 0, gaze }, times, times.length, seed)).map(middles);
  const [some, all, other] = [await count(0.35, 7), await count(1, 7), await count(1, 8)];
  const sum = (list) => list.reduce((total, found) => total + found.length, 0);
  console.log(`dark middles over ${times.length} moments: ${sum(some)} at gaze 0.35, ${sum(all)} at 1, ${sum(other)} at 1 with another seed`);
  assert.ok(sum(some) > 0 && sum(some) < 0.7 * sum(all), `gaze 0.35 drew ${sum(some)} dark middles and gaze 1 ${sum(all)}`);
  const same = all.reduce((total, found, i) => total + found.filter(([x, y]) => other[i].some(([a, b]) => Math.hypot(a - x, b - y) < 6)).length, 0);
  assert.ok(same < 0.3 * sum(all), `${same} of ${sum(all)} eyes stand where they do with another seed`);
});

/** A small wall for looking closely at one eye: its dark middle within 16 pixels of (x, y), as [x, y, pixels] or null. */
const SMALL = { width: 320, height: 180, rgb: new Uint8Array(320 * 180 * 3).fill(120) };
function middleNear(got, x, y) {
  let [sx, sy, count] = [0, 0, 0];
  for (let v = y - 16; v <= y + 16; v++) for (let u = x - 16; u <= x + 16; u++) {
    let sum = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) sum += got.rgb[((v + b) * got.width + u + a) * 3];
    if (sum / 9 < 52) { sx += u; sy += v; count++; }
  }
  return count ? [sx / count, sy / count, count] : null;
}

test('an eye blinks, and looks from one place to another', async () => {
  // Two eyes of seed 7, found by looking the whole time through: one that blinks at 9.5 seconds, and one that looks up and
  // to the right between 7.9 and 8.4.
  const times = [9, 9.25, 9.5, 9.75, 10, 7.5, 7.75, 8.5, 8.75].map((seconds) => ({ seconds }));
  const got = await frames(SMALL, { size: 0.06, speed: 0, texture: 0, gaze: 1 }, times);
  const blink = got.slice(0, 5).map((one) => middleNear(one, 85, 72)?.[2] ?? 0);
  console.log(`pixels of the dark middle from 9 to 10 seconds: ${blink.join(', ')}`);
  assert.ok(Math.min(blink[0], blink[4]) > 40, 'the eye is not open before and after');
  assert.ok(blink[2] < 10, `the eye did not shut: ${blink[2]} pixels of its middle are seen`);
  const [a, b, c, d] = got.slice(5).map((one) => middleNear(one, 157, 30));
  const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  console.log(`the middle moved ${far(a, b).toFixed(1)}, ${far(b, c).toFixed(1)} and ${far(c, d).toFixed(1)} pixels`);
  assert.ok(far(b, c) > 4, `it looks the same way still: ${far(b, c).toFixed(1)} pixels`);
  assert.ok(Math.max(far(a, b), far(c, d)) < 1, 'it does not hold its look before and after');
});

test('the copy it works on has one of three heights, and as many rows as fine ridges need', () => {
  const { low, high } = relief.params.find((p) => p.name === 'size');
  const rows = Array.from({ length: 200 }, (_, k) => fieldRows(low + ((high - low) * k) / 199));
  assert.deepEqual([...new Set(rows)], [...FIELD_HEIGHTS].reverse(), 'the heights met as ridges widen');
  assert.deepEqual([0.016, 0.024, 0.026, 0.03].map(fieldRows), [360, 288, 288, 240], 'the heights of LSD\'s ridges until DR-23, of psilocybin\'s, of LSD\'s since and of DMT\'s, at 1');
});

test('no zoom or turn leaves out an eye that the frame may show, or asks for more than can be drawn', () => {
  const [width, height, cell] = [640, 360, 40];
  for (const zoom of [0.6, 1, 1.4]) for (const turn of [0, 0.5, -2]) for (const uMoved of [[0, 0], [-333, 170]]) {
    const uInverse = [Math.cos(turn) / zoom, Math.sin(turn) / zoom], uCentre = [320, 180];
    const { base, count } = cellsSeen({ uMoved, uInverse, uCentre }, width, height, cell);
    for (const x of [0, 320, 639]) for (const y of [0, 180, 359]) {
      const [dx, dy] = [x - 320 - uMoved[0], y - 180 - uMoved[1]];
      const at = [320 + uInverse[0] * dx + uInverse[1] * dy, 180 - uInverse[1] * dx + uInverse[0] * dy].map((v) => Math.floor(v / cell));
      at.forEach((v, i) => assert.ok(v - 2 >= base[i] && v + 2 < base[i] + count[i], `zoom ${zoom}, turn ${turn}: the cells round ${v} are not all in ${base[i]} and ${count[i]} on`));
    }
  }
  const out = cellsSeen({ uMoved: [0, 0], uInverse: [100, 0], uCentre: [320, 180] }, width, height, 4);
  assert.deepEqual(out.count, [MOST_CELLS, MOST_CELLS]);
  out.base.forEach((v, i) => assert.ok(Math.abs(v + MOST_CELLS / 2 - [80, 45][i]) <= 2, 'the cells kept are not those about the middle'));
});

test('no eye and no figure is cut short by how far it is looked for, zoomed out or not', async () => {
  // The same module made to look twice as many cells away must draw the same pixels: if not, one was cut short. Made to look one
  // cell away it must not, or the module does not look as far as it says.
  const text = fs.readFileSync(new URL('../effects/surface-relief.js', import.meta.url), 'utf8');
  for (const [name, reach] of [['wider', 4], ['narrower', 1]]) {
    const body = text.replace(/const REACH = 2;/, `const REACH = ${reach};`);
    assert.notEqual(body, text, 'the module names no REACH of 2 to change');
    await session.page.route(`**/effects/surface-relief-${name}.js`, (route) => route.fulfill({ contentType: 'text/javascript', body }));
  }
  const differ = await session.page.evaluate(async (values) => {
    const { createGpu } = await import('./lib/gpu.js');
    const [width, height] = [480, 270];
    const draws = {};
    for (const name of ['surface-relief', 'surface-relief-wider', 'surface-relief-narrower']) {
      const module = (await import(`./effects/${name}.js`)).default;
      const gpu = createGpu(document.createElement('canvas'));
      const [source, output] = [gpu.acquire(width, height, 'rgba8'), gpu.acquire(width, height, 'rgba8')];
      gpu.upload(source, width, height, new Uint8Array(width * height * 4).fill(120));
      const instance = module.create(gpu, { width, height, seed: 7 });
      draws[name] = (own, zoom, seconds) => {
        instance.apply({ input: source, output, values: { ...values, ...own }, info: { seconds, moved: { x: 0, y: 0, turn: 0, zoom, speed: 0 } }, width, height });
        return gpu.readback(output);
      };
    }
    const unlike = (other, ...at) => {
      const [a, b] = [draws['surface-relief'](...at), draws[other](...at)];
      return a.reduce((count, v, i) => count + (Math.abs(v - b[i]) > 1), 0);
    };
    const eyes = { gaze: 1 }, straight = { gaze: 1, corners: 1, size: 0.016 };
    return {
      wider: [...[1, 0.6, 0.45, 0.15].flatMap((zoom) => [7, 11].map((seconds) => unlike('surface-relief-wider', eyes, zoom, seconds))),
        ...[5, 9, 14, 20, 40].map((seconds) => unlike('surface-relief-wider', straight, 1, seconds))],
      narrower: [5, 7, 9, 14, 20].reduce((sum, seconds) => sum + unlike('surface-relief-narrower', { corners: 1, size: 0.016 }, 1, seconds), 0),
    };
  }, { ...DEFAULTS, texture: 0 });
  console.log(`values that change with a wider search: ${differ.wider.join(', ')}; with a narrower one: ${differ.narrower}`);
  assert.deepEqual(differ.wider, Array(13).fill(0), 'values that change when eyes and figures are looked for further away');
  assert.ok(differ.narrower > 100, `only ${differ.narrower} values change when figures are looked for one cell away`);
  await draw(wall(), { texture: 0, gaze: 1, swell: 1, size: 0.012 }, { seconds: 7, moved: { x: 0, y: 0, turn: 0, zoom: 0.01, speed: 0 } });
});

for (const [width, height, frames] of [[640, 360, 16], [1280, 720, 6]]) test(`with corners nothing changes at once on a photograph that slides, at the LSD draft's own values, on ${height} rows`, async () => {
  // The bars are for 640 by 360 and hold at twice that. Each lay between what the ridges did and what they did with no shrink before a change (0.59, 0.49, 2.53
  // percent). The values are the draft's, read here: a list of them had gone stale, and stronger, wider ridges jumped on 1 to 5 percent (DR-23).
  // 16 frames on 360 rows, as when the bars were set: over the first 8 the room missed a nest at its border that snapped in the others (0.83 percent).
  // `lead` 0, so that every nest is judged and not those of half the patches.
  for (const level of [0.5, 0.75, 1]) {
    const values = { ...DEFAULTS, ...draftValues('lsd', level), lead: 0 };
    assert.equal(values.corners, 1, 'the draft has straight ridges');
    for (const [picture, bar] of [['scenes/room.jpg', 0.003], ['scenes/hillside.jpg', 0.002], ['photo.png', 0.008]]) {
      const { share, most } = await slide(session.page, { effect: 'surface-relief', values, picture, frames, width, height });
      console.log(`${picture}, ${height} rows, at ${level}: ${(100 * share).toFixed(2)} percent of the blocks change by over 10 levels in a frame; the most ${most.toFixed(1)}`);
      assert.ok(share < bar, `${picture}, ${height} rows, at ${level}: ${(100 * share).toFixed(2)} percent of the blocks`);
    }
  }
});

test('with corners the nests hold still on the page\'s own moving hillside, at the LSD draft\'s own values', async () => {
  // A clip of twigs wavers where a slid photograph does not, and the scene is followed as the page follows it. The mean and the worst of 24 frames, in percent
  // of the blocks: 0.0 and 0.3 (DR-23), and with a nest that goes by any grain, as before, over 1.
  const values = { ...DEFAULTS, ...draftValues('lsd', 0.5), lead: 0 };
  const shares = await session.page.evaluate(async (values) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const own = (await import('./effects/surface-relief.js')).default;
    let told = null;   // where the effect is told the scene is: the turn and the zoom are in no frame's result
    const module = { ...own, create: (...given) => { const made = own.create(...given); return { ...made, apply(call) { told = { ...call.info.moved }; return made.apply(call); } }; } };
    const [width, height] = [640, 360], canvas = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
    const drawer = new Session(createRenderer(createGpu(document.createElement('canvas')), () => module), width, height, [module], [], null, 0);
    canvas.imageSmoothingQuality = 'high';
    let before = null, last = null;
    const shares = [];
    for (let k = 0; k <= 24; k++) {
      canvas.drawImage(await createImageBitmap(await window.sensorium.testFrame(k, 'hillside')), 0, 0, width, height);
      const out = drawer.frame(canvas.getImageData(0, 0, width, height), [values], { index: k, seconds: k / 24, repeat: false }, { blocks: true, show: false, follow: true });
      const [now, moved] = [out.data.slice(), told];
      if (before) { const all = window.changedBlocks(now, before, moved, last, width, height); if (all.length < 300) throw new Error(`only ${all.length} blocks compared`); shares.push(all.filter((change) => change > 10).length / all.length); }
      [before, last] = [now, moved];
    }
    drawer.dispose();
    return shares;
  }, values);
  const [mean, worst] = [shares.reduce((a, b) => a + b, 0) / shares.length, Math.max(...shares)];
  console.log(`the moving hillside: ${(100 * mean).toFixed(2)} percent of the blocks change by over 10 levels in a frame, ${(100 * worst).toFixed(2)} at worst`);
  assert.ok(mean < 0.005 && worst < 0.02, `${(100 * mean).toFixed(2)} percent, ${(100 * worst).toFixed(2)} at worst`);
});

test('with corners the ridges lie along a strong grain', async () => {
  // Fine stripes that run at 30 degrees and at 120. What is judged is the light the relief adds, not the stripes' own.
  // Also where the camera has turned: the stripes lie at their angle on the screen, and so must the ridges.
  for (const [angle, turn, bar] of [[30, 0, 0.6], [120, 0, 0.6], [30, 0.5, 0.72], [120, -0.5, 0.71]]) {
    const along = (angle * Math.PI) / 180;
    const input = picture((x, y) => [1, 1, 1].map(() => 120 + 40 * Math.sin((y * Math.cos(along) - x * Math.sin(along)) / 2.5)));
    const got = await draw(input, { corners: 1, texture: 0, size: 0.045, paint: 0.002 }, { seconds: 2, moved: { x: 0, y: 0, turn, zoom: 1, speed: 0 } });
    const added = (x, y) => {
      let sum = 0;
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const k = ((y + v) * WIDTH + x + u) * 3; sum += Math.log((got.rgb[k] + 8) / (input.rgb[k] + 8)); }
      return sum;
    };
    let near = 0, all = 0;
    for (let y = 50; y < HEIGHT - 50; y++) for (let x = 50; x < WIDTH - 50; x++) {
      const [gx, gy] = [added(x + 1, y) - added(x - 1, y), added(x, y + 1) - added(x, y - 1)];
      const strong = Math.hypot(gx, gy), off = Math.abs(((((Math.atan2(gy, gx) - along) * 180) / Math.PI + 90 + 720) % 180) - 90);
      all += strong;
      if (90 - off <= 25) near += strong;
    }
    console.log(`stripes at ${angle} degrees, the camera turned by ${turn}: ${(near / all).toFixed(3)} of the ridges' slope lies within 25 degrees of across them`);
    assert.ok(near / all > bar, `only ${(near / all).toFixed(3)} of the slope lies across stripes at ${angle} degrees`);
  }
});

test('with corners the ridges are lit from one side, travel, and have four colours of their own', async () => {
  const values = { texture: 0, size: 0.05, paint: 0.002, corners: 1 };
  const [straight, later] = await frames(wall(), { ...values, speed: 1 }, [{ seconds: 2 }, { seconds: 2.4 }]);
  const [still, stillLater] = await frames(wall(), { ...values, speed: 0 }, [{ seconds: 2 }, { seconds: 2.4 }]);
  // The line of colour marks the crests. The lamp is the round ridges' own: the side under a crest is the lighter.
  const { rgb } = await draw(wall(), { ...values, speed: 1, tint: 1 }, { seconds: 2 });
  let [above, below, crests] = [0, 0, 0];
  for (let y = 4; y < HEIGHT - 4; y++) for (let x = 0; x < WIDTH; x++) {
    const k = (y * WIDTH + x) * 3;
    if ([0, 1, 2].every((c) => Math.abs(rgb[k + c] - straight.rgb[k + c]) < 60)) continue;
    above += straight.rgb[k - 9 * WIDTH]; below += straight.rgb[k + 9 * WIDTH]; crests++;
  }
  console.log(`3 pixels above a crest ${(above / crests).toFixed(1)} levels, 3 below it ${(below / crests).toFixed(1)}, at ${crests} places`);
  assert.ok(crests > 1000 && below - above > 10 * crests, 'the sides under the crests are not the lighter');
  const [goes, stands] = [change(later, straight).mean, change(stillLater, still).mean];
  console.log(`in 0.4 seconds they change by ${goes.toFixed(1)} levels at speed 1 and ${stands.toFixed(1)} at speed 0`);
  assert.ok(goes > 3 * stands && goes > 10, `they do not travel: ${goes.toFixed(1)} against ${stands.toFixed(1)}`);
  const found = { cyan: 0, magenta: 0, violet: 0, gold: 0 };
  for (let k = 0; k < rgb.length; k += 3) {
    const [r, g, b] = rgb.subarray(k, k + 3);
    if (Math.max(r, g, b) - Math.min(r, g, b) < 40) continue;
    const hue = ((Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180) / Math.PI + 360) % 360;
    for (const [name, at] of [['cyan', 177], ['magenta', 320], ['violet', 250], ['gold', 48]]) if (Math.abs(((hue - at + 540) % 360) - 180) < 20) found[name]++;
  }
  console.log(`pixels by colour: ${JSON.stringify(found)}`);
  for (const [name, count] of Object.entries(found)) assert.ok(count > 200, `only ${count} pixels of ${name}`);
});

test('with corners a thin trunk before the sky takes no ridges, and a wide one does', async () => {
  const wood = (wide) => picture((x, y, n) => (y > 180 ? trees(n) : Math.abs(x - 240) < wide / 2 ? [70 + 6 * n, 60 + 6 * n, 50 + 6 * n] : [190, 205, 215]));
  const values = { corners: 1, texture: 0.5, size: 0.03, paint: 0.002, ceiling: 0.7 };
  const [thin, wide] = await drawEach([wood(6), wood(90)], values);
  const [on, off] = [moved(thin, wood(6), [238, 20, 243, 150]), moved(wide, wood(90), [215, 20, 266, 150])];
  console.log(`a trunk of 6 pixels changes by ${on.toFixed(2)} levels, one of 90 by ${off.toFixed(2)}`);
  assert.ok(on < 1, `the thin trunk changed by ${on.toFixed(2)} levels`);
  assert.ok(off > 3, `the wide trunk changed by only ${off.toFixed(2)} levels`);
  // The edge of a hill has the sky on one side alone, and keeps its ridges.
  const hill = outdoors(0.6), got = await draw(hill, values, { seconds: 2 });
  const [edge, deep] = [change(got, hill, HORIZON + 3, HORIZON + 12).mean, change(got, hill, HORIZON + 40, HORIZON + 90).mean];
  console.log(`a hill changes by ${edge.toFixed(2)} levels along its edge and ${deep.toFixed(2)} further down`);
  assert.ok(edge > 0.6 * deep, `the edge of a hill takes ${edge.toFixed(2)} levels, and the ground below it ${deep.toFixed(2)}`);
});

test('with corners and gaze some figures close into eyes', async () => {
  const [eyes, none] = [await draw(wall(), { corners: 1, texture: 0, gaze: 1 }, { seconds: 7 }), await draw(wall(), { corners: 1, texture: 0 }, { seconds: 7 })];
  // A dark middle of 5 by 5 pixels, which no ridge has: the darkest such places, one a cell of 24 pixels.
  const dark = (got) => {
    let found = 0;
    for (let y = 6; y + 24 < HEIGHT; y += 24) for (let x = 6; x + 24 < WIDTH; x += 24) {
      let least = 255;
      for (let v = y; v < y + 24; v++) for (let u = x; u < x + 24; u++) {
        let sum = 0;
        for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) sum += got.rgb[((v + b) * WIDTH + u + a) * 3];
        least = Math.min(least, sum / 25);
      }
      if (least < 55) found++;
    }
    return found;
  };
  console.log(`cells with a dark middle: ${dark(eyes)} with gaze 1, ${dark(none)} with gaze 0`);
  assert.ok(dark(eyes) >= 4 && dark(none) === 0, `${dark(eyes)} cells with a dark middle at gaze 1 and ${dark(none)} at 0`);
});

// The module as it was at 6787cdd, before `corners`.
const BEFORE_FILE = new URL('./surface-relief-before.mjs', import.meta.url);
const BEFORE_SHA256 = '5d30c6e7f6a00ebc5f53bc001cbc4a1e13edf55bc97e980a1b892895484a9946';

/** What a draft gives the relief at a level: each curve read there, waves and versions aside. */
function draftValues(name, level) {
  const draft = JSON.parse(fs.readFileSync(new URL(`../profiles/${name}-draft.json`, import.meta.url), 'utf8'));
  const { params } = draft.effects.find(({ effect }) => effect === 'surface-relief');
  return Object.fromEntries(Object.entries(params).map(([key, given]) => {
    const points = given.curve ?? given;
    const i = points.findIndex(([at]) => at >= level);
    if (i <= 0) return [key, points[i === 0 ? 0 : points.length - 1][1]];
    const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
    return [key, y0 + ((y1 - y0) * (level - x0)) / (x1 - x0)];
  }));
}

test('with corners 0 it draws the bytes it drew before there were corners, as psilocybin and DMT ask', async () => {
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(BEFORE_FILE)).digest('hex'), BEFORE_SHA256, 'the kept module is not the one it was');
  const sets = [{}, ...['psilocybin', 'dmt'].flatMap((name) => [0.5, 1].map((level) => draftValues(name, level)))].map((values) => ({ ...DEFAULTS, ...values, skyline: 0 }));
  for (const values of sets) assert.equal(values.corners, 0, 'a draft asks for corners');
  const inputs = [outdoors(1), await photograph('hillside.jpg'), await photograph('room.jpg')].map(pictureArgs);
  // Each module on a context of its own: programs are kept by name, so on one the second would draw with the first's.
  const differ = await session.page.evaluate(async ({ inputs, sets }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const hold = [];
    for (const path of ['./tests/surface-relief-before.mjs', './effects/surface-relief.js']) {
      const module = (await import(path)).default;
      const gpu = createGpu(document.createElement('canvas'));
      const { width, height } = inputs[0];
      const [source, output] = [gpu.acquire(width, height, 'rgba8'), gpu.acquire(width, height, 'rgba8')];
      const drawn = [];
      for (const seed of [7, 8]) {
        const instance = module.create(gpu, { width, height, seed });
        for (const { base64 } of inputs) {
          gpu.upload(source, width, height, Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
          for (const values of sets) for (const seconds of [2, 11.3]) {
            instance.apply({ input: source, output, values, info: { seconds }, width, height });
            drawn.push(gpu.readback(output).slice());
          }
        }
      }
      hold.push(drawn);
    }
    const [before, now] = hold;
    return { frames: now.length, unlike: now.map((one, i) => one.reduce((n, v, k) => n + (v !== before[i][k]), 0)), moved: now.filter((one, i) => i % 2 && one.some((v, k) => v !== now[i - 1][k])).length };
  }, { inputs, sets });
  assert.equal(differ.frames, 60);
  assert.equal(differ.moved, 30, 'two times give the same frame, so nothing was drawn to judge by');
  assert.deepEqual(differ.unlike, Array(60).fill(0), 'bytes that differ from the module as it was, frame by frame');
});

/**
 * How far the sides of the ridges in `got` gather on six directions 30 degrees apart: of the slope of its light, weighed by its
 * strength, the share within 5 degrees of one of them. Directions spread evenly give a third.
 */
function gathered(got) {
  const { width, height } = got;
  // Averaged over 3 by 3, so that the picture's own grain does not count for the ridges.
  const at = (x, y) => {
    let sum = 0;
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) sum += got.rgb[((y + v) * width + x + u) * 3 + 1];
    return sum / 9;
  };
  let near = 0, all = 0;
  for (let y = 3; y < height - 3; y++) for (let x = 3; x < width - 3; x++) {
    const [gx, gy] = [at(x + 1, y) - at(x - 1, y), at(x, y + 1) - at(x, y - 1)];
    const strong = Math.hypot(gx, gy);
    if (strong < 12) continue;
    const turn = ((Math.atan2(gy, gx) * 180) / Math.PI + 375) % 30;
    all += strong;
    if (Math.abs(turn - 15) <= 5) near += strong;
  }
  return near / all;
}

test('with corners the ridges run in six directions, and without them every way', async () => {
  const ground = picture((x, y, n) => [120 + 8 * n, 120 + 8 * n, 120 + 8 * n]);   // flat and textured
  const shares = [];
  for (const corners of [0, 1]) shares.push(gathered(await draw(ground, { corners, texture: 0, size: 0.045, paint: 0.002 }, { seconds: 2 })));
  console.log(`within 5 degrees of the six directions: ${shares.map((v) => v.toFixed(3)).join(' at corners 0, ')} at corners 1`);
  assert.ok(shares[0] < 0.42, `the round ridges gather on them too: ${shares[0].toFixed(3)}`);
  assert.ok(shares[1] > 0.62, `the straight ridges do not gather on them: ${shares[1].toFixed(3)}`);
});

test('nothing jumps as corners rises from 0 to 1, or from one frame to the next at 1', async () => {
  const input = outdoors(1), values = { texture: 0, tint: 1, swell: 0.45, gaze: 0.4 };
  const steps = [];
  for (const corners of [0, 0.001, 0.25, 0.5, 0.75, 0.999, 1]) steps.push(await draw(input, { ...values, corners }, { seconds: 7 }));
  const jumps = steps.slice(1).map((now, i) => change(now, steps[i], HORIZON).mean), whole = change(steps[0], steps.at(-1), HORIZON).mean;
  console.log(`from step to step ${jumps.map((v) => v.toFixed(2)).join(', ')} levels, ${whole.toFixed(2)} from end to end`);
  assert.ok(jumps[0] < 0.02 * whole && jumps.at(-1) < 0.05 * whole, `at an end it jumps: ${jumps[0].toFixed(2)}, ${jumps.at(-1).toFixed(2)} of ${whole.toFixed(2)}`);
  const run = await frames(input, { ...values, corners: 1 }, Array.from({ length: 12 }, (_, k) => ({ seconds: 5 + k / 24 })));
  const most = Math.max(...run.slice(1).map((now, i) => change(now, run[i], HORIZON).mean));
  console.log(`at most ${most.toFixed(2)} levels between two frames`);
  assert.ok(most > 0.05 && most < 0.15 * whole, `${most.toFixed(2)} levels between two frames`);
});

test('with corners a portrait frame and a frame of one pixel draw', async () => {
  const tall = { width: 180, height: 320, rgb: new Uint8Array(180 * 320 * 3).fill(120) };
  const drawn = await draw(tall, { corners: 1, texture: 0, gaze: 1, swell: 1 }, { seconds: 7 });
  const moved = drawn.rgb.filter((v) => Math.abs(v - 120) > 4).length / drawn.rgb.length;
  assert.ok(moved > 0.3, `only ${moved.toFixed(2)} of the portrait frame has ridges`);
  const one = await draw({ width: 1, height: 1, rgb: new Uint8Array([120, 90, 60]) }, { corners: 1, texture: 0, gaze: 1, swell: 1 }, { seconds: 7 });
  assert.equal(one.rgb.length, 3);
});

test('every texture it takes is given back', async () => {
  const left = await session.page.evaluate(async (values) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/surface-relief.js')).default;
    const real = createGpu(document.createElement('canvas'));
    const held = new Set();
    const gpu = { ...real, acquire: (...size) => { const t = real.acquire(...size); held.add(t); return t; }, release: (t) => { held.delete(t); real.release(t); } };
    const [source, output] = [real.acquire(160, 90, 'rgba8'), real.acquire(160, 90, 'rgba8')];
    const instance = module.create(gpu, { width: 160, height: 90, seed: 7 });
    return [{}, { swell: 1 }, { gaze: 1 }, { swell: 1, gaze: 1 }, { corners: 1 }, { corners: 0.5, swell: 1, gaze: 1 }, { skyline: 1 }].map((more) => {
      instance.apply({ input: source, output, values: { ...values, ...more }, info: { seconds: 2 }, width: 160, height: 90 });
      const count = held.size;
      held.clear();
      return count;
    });
  }, DEFAULTS);
  assert.deepEqual(left, [0, 0, 0, 0, 0, 0, 0], 'textures still held after a frame with neither, the swell, the eyes, both, with corners, and with skyline');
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

for (const draft of ['psilocybin', 'lsd']) test(`with skyline a hill keeps one whole edge with its stems on it, as the ${draft} draft draws it`, async () => {
  const profile = JSON.parse(fs.readFileSync(new URL(`../profiles/${draft}-draft.json`, import.meta.url), 'utf8'));
  const found = await session.page.evaluate(async (data) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { versioned, parseProfile, settledValues } = await import('./lib/profile.js');
    const { versionSeed } = await import('./lib/seed.js');
    const { prototypeEntries } = await import('./lib/prototypes.js');
    const modules = (await import('./effects/index.js')).default;
    const [effects, sounds] = await Promise.all(['effects.json', 'sound-effects.json'].map(async (file) => (await fetch(file)).json()));
    const catalogue = [...effects, ...prototypeEntries(modules, effects)], known = (name) => modules.some((m) => m.name === name);
    const place = data.effects.findIndex(({ effect }) => effect === 'surface-relief'), module = modules.find((m) => m.name === 'surface-relief');
    const [width, height] = [640, 360], edge = (x) => 150 + 22 * Math.sin(x / 47) + 9 * Math.sin(x / 13 + 1);
    const stems = [60, 130, 205, 270, 345, 420, 500, 575];
    const pixels = new Uint8Array(width * height * 4).fill(255);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const dark = y >= edge(x) || stems.some((at) => Math.abs(x - at) <= 1 && y > edge(at) - 60);
      pixels.fill(dark ? 60 : 220, 4 * (y * width + x), 4 * (y * width + x) + 3);
    }
    const gpu = createGpu(document.createElement('canvas'));
    const [source, output] = [gpu.acquire(width, height, 'rgba8'), gpu.acquire(width, height, 'rgba8')];
    gpu.upload(source, width, height, pixels);
    /** The sizes of the dark pieces that touch no other dark, corners counted as touching, but the largest: the hill. */
    const loose = (out) => {
      const left = new Uint8Array(width * height).map((_, k) => out[4 * k + 1] < 140), sizes = [];
      for (let k = 0; k < left.length; k++) {
        if (!left[k]) continue;
        const open = [k];
        let size = 0;
        left[k] = 0;
        while (open.length) {
          const at = open.pop(), x = at % width, y = (at - x) / width;
          size++;
          for (let v = Math.max(y - 1, 0); v <= Math.min(y + 1, height - 1); v++) for (let u = Math.max(x - 1, 0); u <= Math.min(x + 1, width - 1); u++) {
            if (left[v * width + u]) { left[v * width + u] = 0; open.push(v * width + u); }
          }
        }
        sizes.push(size);
      }
      return sizes.sort((a, b) => b - a).slice(1).filter((size) => size > 6);
    };
    return Array.from({ length: 8 }, (_, version) => {
      const read = parseProfile(versioned(data, version, catalogue, known, data.name, sounds), catalogue, known, data.name, sounds);
      const instance = module.create(gpu, { width, height, seed: versionSeed(version, place, 'surface-relief') });
      const draw = (own) => {
        instance.apply({ input: source, output, values: { ...settledValues(read, 1, 1, {}, 7, 1, null)[place], ...own }, info: { seconds: 7 }, width, height });
        return gpu.readback(output);
      };
      const [with_, without] = [draw({ lead: 0 }), draw({ lead: 0, skyline: 0 })];
      /** How many pixels in the band of the hill's edge are on the other side of light and dark than they were. */
      const ragged = (out) => { let n = 0; for (let k = 4 * width * 80; k < 4 * width * 200; k += 4) n += (out[k + 1] < 140) !== (pixels[k + 1] < 140); return n; };
      // Further in than two ridges from any sky: the lowest third.
      let apart = 0;
      for (let k = 4 * width * 240; k < with_.length; k++) apart = Math.max(apart, Math.abs(with_[k] - without[k]));
      return { with: loose(with_), without: loose(without), ragged: [ragged(with_), ragged(without)], apart, size: settledValues(read, 1, 1, {}, 7, 1, null)[place].size };
    });
  }, profile);
  console.log(`loose pieces by version: ${found.map((one) => `[${one.with}] and [${one.without}] without`).join('; ')}`);
  const sizes = found.map((one) => one.size);
  console.log(`pixels of the edge that changed sides: ${found.map((one) => one.ragged.join(' and ')).join('; ')} without`);
  if (draft === 'psilocybin') assert.ok(sizes[0] === 0.024 && sizes.includes(0.036) && sizes.some((size) => size > 0.027 && size < 0.031), `the versions' ridges: ${sizes}`);
  for (const [version, one] of found.entries()) {
    assert.deepEqual(one.with, [], `version ${version}: pieces of the hill or its stems are loose`);
    // Straight ridges tear nothing loose there. They draw the edge itself as a zigzag.
    if (draft === 'psilocybin') assert.ok(one.without.length >= 2, `version ${version}: without skyline nothing is torn, so the picture proves nothing`);
    assert.ok(one.ragged[0] === 0 && one.ragged[1] > 150, `version ${version}: ${one.ragged[0]} pixels of the edge changed sides, and ${one.ragged[1]} without skyline`);
    assert.equal(one.apart, 0, `version ${version}: the ground far from the sky is changed too`);
  }
});

test('with skyline a thin trunk takes no ridges, a wide one does, round or straight', async () => {
  const wood = (wide) => picture((x, y, n) => (y > 180 ? trees(n) : Math.abs(x - 240) < wide / 2 ? [70 + 6 * n, 60 + 6 * n, 50 + 6 * n] : [190, 205, 215]));
  const values = { texture: 0.5, size: 0.03, ceiling: 0.7 };
  const box = [238, 20, 243, 150];
  const change_ = [];
  for (const skyline of [0, 1]) {
    const [thin, wide] = await drawEach([wood(6), wood(90)], { ...values, skyline });
    change_.push([moved(thin, wood(6), box), moved(wide, wood(90), box)]);
  }
  console.log(`a trunk of 6 pixels changes by ${change_[0][0].toFixed(2)} levels, and by ${change_[1][0].toFixed(2)} with skyline; one of 90 by ${change_[0][1].toFixed(2)} and ${change_[1][1].toFixed(2)}`);
  assert.ok(change_[0][0] > 3, 'the trunk takes no ridges without skyline, so it proves nothing');
  assert.ok(change_[1][0] < 0.5, `the trunk changed by ${change_[1][0].toFixed(2)} levels`);
  assert.ok(Math.abs(change_[1][1] - change_[0][1]) < 0.1, 'the wide trunk lost its ridges');
  const [thin, wide] = await drawEach([wood(6), wood(90)], { ...values, corners: 1, skyline: 1 }), [, before] = await drawEach([wood(6), wood(90)], { ...values, corners: 1, skyline: 0 });
  const straight = [moved(thin, wood(6), box), moved(wide, wood(90), box), moved(before, wood(90), box)];
  console.log(`straight: ${straight.map((v) => v.toFixed(2)).join(', ')}`);
  assert.ok(straight[0] < 0.5 && straight[2] > 3 && Math.abs(straight[1] - straight[2]) < 0.1, `straight ridges on the thin trunk, on the wide one and on that without skyline: ${straight}`);
});

/** A frame of one of the page's own moving scenes, at the tests' size. */
async function ofScene(place, frame) {
  const text = await session.page.evaluate(async ({ place, frame, width, height }) => {
    const context = new OffscreenCanvas(width, height).getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(await createImageBitmap(await window.sensorium.testFrame(frame, place)), 0, 0, width, height);
    const { data } = context.getImageData(0, 0, width, height);
    let text = '';
    for (let k = 0; k < data.length; k += 4) text += String.fromCharCode(data[k], data[k + 1], data[k + 2]);
    return btoa(text);
  }, { place, frame, width: WIDTH, height: HEIGHT });
  return { width: WIDTH, height: HEIGHT, rgb: new Uint8Array(Buffer.from(text, 'base64')) };
}

/** How much of the change that the relief makes in each of `boxes` it still makes with `skyline`, on `input`. With `bare` a box it leaves alone either way gives null. */
async function kept(input, boxes, values, bare = false) {
  const [without, with_] = [await draw(input, { ...values, skyline: 0 }, { seconds: 2 }), await draw(input, { ...values, skyline: 1 }, { seconds: 2 })];
  return boxes.map((box) => {
    const [all, left] = [moved(without, input, box), moved(with_, input, box)];
    if (bare && all <= 1) return null;
    assert.ok(all > 1, `without skyline the relief changes ${box} by ${all.toFixed(2)} levels, so it proves nothing`);
    return left / all;
  });
}

for (const corners of [0, 1]) test(`with skyline pale walls and pale stones keep their ridges: they are no sky, at corners ${corners}`, async () => {
  const values = { texture: 0.6, ceiling: 1, size: 0.036, corners };
  // A plain wall under a dark ceiling, its lightness 1.4 times that of a rough floor, and a rough pale stone on dark ground under a sky.
  const pale = picture((x, y, n) => (y < 25 ? trees(n) : y < 125 ? [145, 145, 145] : rough(n, 90, 90, 90, 0.2)));
  const stone = picture((x, y, n) => (y < 90 ? [220, 220, 220] : x > 190 && x < 290 && y > 160 && y < 235 ? rough(n, 205, 205, 205, 0.2) : trees(n)));
  // Straight ridges leave some pale plain places clean of themselves (STANDING): those say nothing here.
  const bare = corners === 1;
  const told = [['a pale wall', (await kept(pale, [[20, 45, 460, 105]], values, bare))[0]], ['a pale stone', (await kept(stone, [[205, 175, 275, 220]], values, bare))[0]]];
  // The page's own photographs of rooms, each wall or thing in parts of the frame.
  for (const [name, ...boxes] of [['waiting-room', [0.09, 0.17, 0.16, 0.78], [0.38, 0.32, 0.65, 0.51]], ['living-room', [0.55, 0.17, 0.81, 0.48]], ['stairs', [0.1, 0.2, 0.2, 0.41]], ['car-park', [0.05, 0.21, 0.18, 0.48]], ['kitchen', [0.74, 0.37, 0.93, 0.8]]]) {
    const at = boxes.map(([x0, y0, x1, y1]) => [x0 * WIDTH, y0 * HEIGHT, x1 * WIDTH, y1 * HEIGHT].map(Math.round));
    (await kept(await photograph(`dream/${name}.jpg`), at, values, bare)).forEach((share, i) => told.push([`${name} ${i}`, share]));
  }
  // The page's bedroom as its camera moves, which is not wholly sure to be a room: its walls lost their straight ridges (DR-23). The round ones still lose some.
  if (corners) for (const frame of [0, 120]) told.push([`the bedroom at frame ${frame}`, (await kept(await ofScene('room', frame), [[30, 10, 125, 100]], { ...values, texture: 0.2 }))[0]]);
  if (bare) told.splice(0, told.length, ...told.filter(([, share]) => share !== null));
  console.log(`kept with skyline: ${told.map(([name, share]) => `${name} ${share.toFixed(2)}`).join(', ')}`);
  assert.ok(told.length >= (bare ? 6 : 8), `only ${told.length} places judged`);
  for (const [name, share] of told) assert.ok(share > 0.8, `${name} keeps only ${share.toFixed(2)} of its ridges`);
});

for (const corners of [0, 1]) test(`with skyline the ridges fade over one ridge before a sky, dim and blue or pale, at corners ${corners}`, async () => {
  const size = 0.03, ridge = size * HEIGHT, horizon = 100;
  // Between two depths under the horizon, in ridges.
  const row = (from, to) => [0, Math.round(horizon + from * ridge), WIDTH, Math.round(horizon + to * ridge)];
  for (const [name, sky] of [['pale', [220, 220, 220]], ['blue', [60, 95, 170]]]) {
    const [edge, near, deep] = await kept(picture((x, y, n) => (y < horizon ? sky : trees(n))), [row(0, 0.3), row(1.2, 1.5), row(3, 5)], { texture: 0.6, ceiling: 1, size, corners });
    console.log(`a ${name} sky: ${edge.toFixed(2)} kept at its edge, ${near.toFixed(2)} a ridge and a third under it, ${deep.toFixed(2)} at four`);
    assert.ok(edge < 0.4, `the ridges run up to the ${name} sky: ${edge.toFixed(2)}`);
    assert.ok(near > 0.85 && deep > 0.99, `the fade under the ${name} sky is wider than a ridge: ${near.toFixed(2)}, ${deep.toFixed(2)}`);
  }
});

test('no console errors while the relief was drawn', () => {
  assert.deepEqual(session.problems, []);
});
