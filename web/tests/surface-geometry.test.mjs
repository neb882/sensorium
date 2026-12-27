// Geometry on surfaces (FX-82), a page prototype. Its own `apply` is called on pictures made here:
//   1. at `amount` 0 and `lift` 0 it hands the input on unchanged;
//   2. it is repeatable, holds nothing from one frame to the next, and moves;
//   3. no patch blinks: from one frame to the next no part of the picture changes by more than a small share of the effect;
//   4. it stands on textured ground and leaves a plain bright sky exactly as it is while `lift` is 0; with `lift` it crosses it;
//   5. textured green ground, as leaves and moss are, takes at least 0.8 of what the same ground in grey takes;
//   6. the surface keeps its hue between the lines, to 3 degrees;
//   7. it sticks to the scene: a wall that `info.moved` says moved, turned and zoomed carries its lines with it;
//   8. `amount` brings the figures in a few at a time, each joined to two others at least that stand, and no pixel jumps as it rises; at 1
//      it is the picture that a lot for each figure gave (FX-107);
//   9. figures are whole: every point of each tiling lies inside the tile it is given to, and no line stands on the border
//      of two patches, where it would be cut (9 and 15 with `lead` at 0: past 0.15 a border cuts them, lead.test.mjs);
//  10. a groove's strongest step is within the 25 to 45 levels read from video 21, the tiles are seen by their tones, and the
//      surface's own texture runs on under them;
//  11. `speed` is one value for a whole clip;
//  12. on a plain wall no patch takes a grain; on stripes every patch lies along them to 15 degrees, half the step between its
//      directions, also where the camera has turned; and a patch turns only while it is all but gone, as stripes grow or turn and on
//      photographs that pan, roll and come nearer, for eight seeds;
//  13. with the values the LSD draft had before FX-92 it moves at least 1.4 times as much of two photographs as it did then, in the mean
//      of four seeds;
//  14. on photographs that move few blocks change by much from one frame to the next at one place in the scene, and the table of figures gives
//      the very picture that working each out at each pixel gives;
//  15. every figure is whole, the small ones at a patch's edge and those beside a front that crosses it too; there are small ones;
//      and a front takes seconds to cross;
//  16. the lines have four colours of their own;
//  17. with the LSD draft's values at 1 the pattern is thin lines and not filled shapes, on grey and on pale cloth (DR-27);
//  18. on rough ground a line keeps more of the ground's own colour than on plain cloth (DR-27);
//  19. past `lead` 0.15 every star is pointed at every moment of its sway, a tile is 1.8 times as wide, and a line is lit on dark cloth and
//      pressed in on pale (DR-27);
//  20. with the LSD draft pale cloth has no less of a pattern at 0.65 than at 0.5, the lines are whole at 0.58, and in a room the pattern is no
//      weaker at 1 than at 0.6 (DR-27).
// That lines pass over and under each other by turns is looked at and not tested. So is it that past `lead` 0.15 they run unbroken over a
// crossing, and that they even out the grain they cross.
// Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { serve, launch, openPage } from './support.mjs';
import { ready, pictureArgs, samePixels } from './pagetools.mjs';
import { heldThroughAFall } from './effecttools.mjs';
import { slide, installMoves, seedsOf, MOVES } from './slidetools.mjs';
import { draftAt } from './scenetools.mjs';
import { valuesOf } from '../lib/profile.js';
import { versionSeed } from '../lib/seed.js';
import { grainHash } from '../lib/hash.js';
import { PATCH } from '../effects/surface-geometry.js';

const WIDTH = 480, HEIGHT = 270;
const DEFAULTS = { amount: 1, size: 0.15, line: 0.0036, depth: 0.2, tone: 1, edge: 1, tint: 0.1, speed: 1, texture: 0.65, ceiling: 0.85, adapt: 1, lift: 0 };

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
const outdoors = () => picture((x, y, n) => (y < HORIZON ? [190, 205, 215] : [90 + 40 * n, 80 + 36 * n, 70 + 30 * n]));
const grey = () => picture((x, y, n) => [1, 1, 1].map((v) => v * (90 + 40 * n)));
const green = () => picture((x, y, n) => [0.55, 1.1, 0.4].map((v) => v * (90 + 40 * n)));
const wall = () => picture(() => [120, 120, 120]);
const redWall = () => picture(() => [150, 90, 70]);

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

/** The effect's `apply`, once for each of `infos` in turn on one instance; every output as RGB. */
async function drawAll(input, values, infos) {
  const drawn = await session.page.evaluate(async ({ input, values, infos }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/surface-geometry.js')).default;
    const gpu = createGpu(document.createElement('canvas'));
    const { width, height } = input;
    const source = gpu.acquire(width, height, 'rgba8');
    gpu.upload(source, width, height, Uint8Array.from(atob(input.base64), (c) => c.charCodeAt(0)));
    const output = gpu.acquire(width, height, 'rgba8');
    const instance = module.create(gpu, { width, height, seed: 7 });
    const all = infos.map((info) => {
      instance.apply({ input: source, output, values, info, width, height });
      const out = gpu.readback(output);
      let text = '';   // handed over as text: a list of numbers takes seconds
      for (let k = 0; k < out.length; k += 4) text += String.fromCharCode(out[k], out[k + 1], out[k + 2]);
      return btoa(text);
    });
    instance.dispose();
    return all;
  }, { input: pictureArgs(input), values: { ...DEFAULTS, ...values }, infos });
  return drawn.map((text) => ({ width: input.width, height: input.height, rgb: new Uint8Array(Buffer.from(text, 'base64')) }));
}
const draw = async (input, values, ...infos) => (await drawAll(input, values, infos)).at(-1);

/** The mean and the largest difference between two pictures over a box. */
function change(a, b, top = 0, bottom = HEIGHT, left = 0, right = WIDTH) {
  let sum = 0, most = 0;
  for (let y = top; y < bottom; y++) for (let k = (y * WIDTH + left) * 3; k < (y * WIDTH + right) * 3; k++) {
    const d = Math.abs(a.rgb[k] - b.rgb[k]);
    sum += d;
    most = Math.max(most, d);
  }
  return { mean: sum / ((bottom - top) * (right - left) * 3), most };
}

test('amount 0 and lift 0 give the input exactly', async () => {
  for (const input of [outdoors(), wall()]) {
    for (const seconds of [0, 3]) samePixels(await draw(input, { amount: 0, tint: 1, texture: 0 }, { seconds }), input, `amount 0 changed the picture at ${seconds} seconds`);
  }
});

test('it is repeatable, holds nothing from frame to frame, and moves', async () => {
  const input = outdoors();
  for (const lift of [0, 1]) {
    const first = await draw(input, { lift }, { seconds: 9 });
    samePixels(await draw(input, { lift }, { seconds: 9 }), first, 'two instances drew different pixels at 9 seconds');
    samePixels(await draw(input, { lift }, { seconds: 1 }, { seconds: 9 }), first, 'an instance that drew 1 second first drew different pixels at 9 seconds');
    const whole = change(first, input, HORIZON), later = change(await draw(input, { lift }, { seconds: 12 }), first, HORIZON);
    assert.ok(later.mean > 0.15 * whole.mean, `the ground hardly moves in 3 seconds: ${later.mean.toFixed(2)} levels of ${whole.mean.toFixed(2)}`);
  }
});

test('no patch blinks: a frame differs little from the one before it, in every part of the picture', async () => {
  const input = grey();
  // 25 seconds hold the end of one life and the start of the next for many patches.
  // Worked out in the page: a hundred frames are too many to send here.
  const { worst, whole } = await session.page.evaluate(async ({ input, values }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/surface-geometry.js')).default;
    const gpu = createGpu(document.createElement('canvas'));
    const { width, height } = input;
    const source = gpu.acquire(width, height, 'rgba8'), output = gpu.acquire(width, height, 'rgba8');
    gpu.upload(source, width, height, Uint8Array.from(atob(input.base64), (c) => c.charCodeAt(0)));
    const instance = module.create(gpu, { width, height, seed: 7 });
    const at = (seconds, own = {}) => { instance.apply({ input: source, output, values: { ...values, ...own }, info: { seconds }, width, height }); return gpu.readback(output).slice(); };
    /** The largest mean difference of a block of `w` by `h`. */
    const most = (a, b, w, h) => {
      let top = 0;
      for (let y = 0; y + h <= height; y += h) for (let x = 0; x + w <= width; x += w) {
        let sum = 0;
        for (let v = y; v < y + h; v++) for (let k = (v * width + x) * 4; k < (v * width + x + w) * 4; k += 4) sum += Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]);
        top = Math.max(top, sum / (w * h * 3));
      }
      return top;
    };
    const own = at(0, { amount: 0 });
    let worst = 0, whole = 0;
    for (let s = 0; s < 25; s += 0.5) {
      const now = at(s);
      whole = Math.max(whole, most(now, own, width, height));
      worst = Math.max(worst, most(now, at(s + 1 / 24), 48, 45));
    }
    return { worst, whole };
  }, { input: pictureArgs(input), values: DEFAULTS });
  console.log(`the largest change of a block in a frame: ${worst.toFixed(2)} levels; the effect's own mean: ${whole.toFixed(2)}`);
  assert.ok(worst < 0.35 * whole, `a block changed by ${worst.toFixed(2)} levels in one frame, against ${whole.toFixed(2)} for the whole effect`);
});

test('it stands on the ground and leaves the plain sky, until `lift` takes it across', async () => {
  const input = outdoors();
  for (const texture of [0, 0.65]) {
    const got = await draw(input, { ceiling: 1, texture }, { seconds: 2 });
    const sky = change(got, input, 0, HORIZON - 12), ground = change(got, input, HORIZON + 12);
    console.log(`texture ${texture}: sky mean ${sky.mean.toFixed(3)}, most ${sky.most}; ground mean ${ground.mean.toFixed(2)}`);
    assert.ok(ground.mean > 2, `the ground changed by ${ground.mean.toFixed(2)} levels`);
    assert.equal(sky.most, 0, `the sky changed by up to ${sky.most} levels`);
  }
  const lifted = change(await draw(input, { lift: 1 }, { seconds: 2 }), input, 0, HORIZON - 12);
  assert.ok(lifted.mean > 0.5, `at lift 1 the sky changed by ${lifted.mean.toFixed(2)} levels`);
});

test('leaves, moss and grass take as much as stone, or nearly', async () => {
  const values = { tint: 0 };   // so that a line's own colour, further from green than from grey, is not counted
  // By luma, as the eye weighs the channels: a step of light moves a green's dark red and blue by few levels, and a mean of the
  // three channels would count that as a weaker figure.
  const luma = (a, b) => ({ mean: [0.2126, 0.7152, 0.0722].reduce((sum, share, c) => sum + share * a.rgb.reduce((s, v, k) => s + (k % 3 === c ? Math.abs(v - b.rgb[k]) : 0), 0), 0) / (WIDTH * HEIGHT) });
  const [stone, moss] = [luma(await draw(grey(), values, { seconds: 2 }), grey()), luma(await draw(green(), values, { seconds: 2 }), green())];
  console.log(`stone ${stone.mean.toFixed(2)}, moss ${moss.mean.toFixed(2)} levels`);
  assert.ok(moss.mean >= 0.8 * stone.mean, `moss ${moss.mean.toFixed(2)} against stone ${stone.mean.toFixed(2)}`);
});

test('between the lines the surface keeps its hue', async () => {
  const input = redWall();
  const linear = (v) => (v <= 10.31475 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  const hueOf = (r, g, b) => Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b);
  const own = hueOf(...[150, 90, 70].map(linear));
  // Where the lines are is found with a second drawing: `tint` moves the lines' colour and nothing between them.
  const [plain, tinted] = [await draw(input, { tint: 0, texture: 0 }, { seconds: 2 }), await draw(input, { tint: 1, texture: 0 }, { seconds: 2 })];
  // The mean alone would let a turn one way on the light faces hide one the other way in the grooves: the shaded pixels are
  // also taken one by one.
  const turns = [];
  let x = 0, y = 0, between = 0, on = 0, shaded = 0;
  for (let k = 0; k < tinted.rgb.length; k += 3) {
    if ([0, 1, 2].some((c) => Math.abs(plain.rgb[k + c] - tinted.rgb[k + c]) > 1)) { on++; continue; }
    const hue = hueOf(...[0, 1, 2].map((c) => linear(tinted.rgb[k + c])));
    x += Math.cos(hue - own); y += Math.sin(hue - own); between++;
    if (Math.abs(tinted.rgb[k] - 150) > 3) { shaded++; turns.push(Math.abs(Math.atan2(Math.sin(hue - own), Math.cos(hue - own))) * (180 / Math.PI)); }
  }
  const turn = Math.abs(Math.atan2(y, x)) * (180 / Math.PI);
  turns.sort((a, b) => a - b);
  const most = turns[Math.floor(0.95 * turns.length)];
  console.log(`${on} pixels on lines, ${between} between, ${shaded} of them shaded; mean hue turned by ${turn.toFixed(2)} degrees, that of a shaded pixel by ${most.toFixed(2)} at the 95th percentile`);
  assert.ok(on > 3000 && shaded > 3000, `too little to judge by: ${on} on lines, ${shaded} shaded`);
  assert.ok(turn <= 3 && most <= 3, `the hue between the lines turned by ${turn.toFixed(2)} degrees, ${most.toFixed(2)} at the 95th percentile`);
});

/** The correlation of the change on the grey wall in `other` with that of `first` moved by `move`, worked out here on its own. */
function match(other, first, { x = 0, y = 0, turn = 0, zoom = 1 }) {
  const [cx, cy] = [WIDTH / 2, HEIGHT / 2];
  const at = (u, v) => first.rgb[(v * WIDTH + u) * 3] - 120;
  let n = 0, a1 = 0, b1 = 0, ab = 0, aa = 0, bb = 0;
  for (let v = 30; v < HEIGHT - 30; v++) for (let u = 30; u < WIDTH - 30; u++) {
    const [dx, dy] = [(u - cx - x) / zoom, (v - cy - y) / zoom];
    const px = cx + Math.cos(turn) * dx + Math.sin(turn) * dy, py = cy - Math.sin(turn) * dx + Math.cos(turn) * dy;
    const i = Math.floor(px), j = Math.floor(py);
    if (i < 0 || j < 0 || i > WIDTH - 2 || j > HEIGHT - 2) continue;
    const [f, g] = [px - i, py - j];
    const a = (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
    const b = other.rgb[(v * WIDTH + u) * 3] - 120;
    n++; a1 += a; b1 += b; ab += a * b; aa += a * a; bb += b * b;
  }
  return (ab - a1 * b1 / n) / Math.sqrt((aa - a1 * a1 / n) * (bb - b1 * b1 / n));
}

test('it goes with the scene: a wall that moved, turned or zoomed carries its lines along', async () => {
  // Wide lines and no small pattern: what is checked is the place of the lines, which thin ones lose to resampling.
  const values = { texture: 0, line: 0.01, depth: 0, size: 0.15 };
  const first = await draw(wall(), values, { seconds: 2 });
  for (const move of [{ x: 24, y: 14, turn: 0, zoom: 1 }, { x: 24, y: 14, turn: 0.2, zoom: 1 }, { x: 0, y: 0, turn: -0.35, zoom: 1 }, { x: -12, y: 8, turn: 0, zoom: 1.1 }, { x: 10, y: -6, turn: 0.2, zoom: 1.08 }]) {
    const moved = await draw(wall(), values, { seconds: 2, moved: { ...move, speed: 0 } });
    const carried = match(moved, first, move), stayed = match(moved, first, {});
    const said = `${JSON.stringify(move)}: ${carried.toFixed(3)} carried with the wall, ${stayed.toFixed(3)} at the same place on the screen`;
    console.log(said);
    assert.ok(carried > 0.85, said);
    assert.ok(Math.abs(stayed) < 0.4, said);
  }
});

test('a small amount shows a first few figures, and 1 many more', async () => {
  const touched = async (amount) => (await draw(wall(), { amount, texture: 0 }, { seconds: 2 })).rgb.filter((v) => Math.abs(v - 120) > 4).length;
  const [few, many] = [await touched(0.35), await touched(1)];
  console.log(`${few} values moved at 0.35, ${many} at 1`);
  assert.ok(few > 0 && few < 0.6 * many, `${few} at 0.35 against ${many} at 1`);
});

test('every point of a tiling lies inside its tile', async () => {
  const outside = await session.page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const { TILES_GLSL } = await import('./effects/surface-geometry.js');
    const gpu = createGpu(document.createElement('canvas'));
    const program = gpu.program('made-for-a-test/tiles', `uniform int uKind; out vec4 outColour; ${TILES_GLSL}
void main() {
  vec2 p = (gl_FragCoord.xy - 128.0) / 40.0;
  Tile t = tileOf(p, uKind);
  vec2 d = p - t.middle;
  float w = 6.2831853 / t.sides, a = t.way + floor((atan(d.y, d.x) - t.way) / w + 0.5) * w;
  outColour = vec4(dot(d, vec2(cos(a), sin(a))) > t.off + 1e-3 ? 1.0 : 0.0, 0.0, 0.0, 1.0);
}`);
    const target = gpu.acquire(256, 256, 'rgba8');
    return [0, 1, 2].map((kind) => {
      gpu.pass({ program, inputs: {}, uniforms: { uKind: kind }, target });
      return gpu.readback(target).filter((v, i) => i % 4 === 0 && v > 0).length;
    });
  });
  assert.deepEqual(outside, [0, 0, 0], 'points outside the tile they are given to, by tiling');
});

test('no line stands on the border of two patches', async () => {
  const chance = (c, k) => grainHash(c[0], c[1], 0, 7, k) / 4294967296;
  const middle = (c) => [c[0] + 0.5 + 0.5 * (chance(c, 0) - 0.5), c[1] + 0.5 + 0.5 * (chance(c, 1) - 0.5)];
  const borders = [];
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
    const q = [x / HEIGHT / PATCH, y / HEIGHT / PATCH];
    const near = [];
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const m = middle([Math.floor(q[0]) + i, Math.floor(q[1]) + j]);
      near.push({ m, r: (q[0] - m[0]) ** 2 + (q[1] - m[1]) ** 2 });
    }
    near.sort((a, b) => a.r - b.r);
    const off = (near[1].r - near[0].r) / (2 * Math.hypot(near[0].m[0] - near[1].m[0], near[0].m[1] - near[1].m[1]));
    if (off * PATCH * HEIGHT < 0.6) borders.push(y * WIDTH + x);
  }
  assert.ok(borders.length > 500, `only ${borders.length} pixels on borders`);
  let drawn = 0;
  for (const out of await drawAll(wall(), { texture: 0 }, [{ seconds: 2 }, { seconds: 9 }, { seconds: 16 }])) {
    drawn += out.rgb.filter((v) => Math.abs(v - 120) > 4).length;
    assert.equal(borders.filter((k) => Math.abs(out.rgb[k * 3] - 120) > 1).length, 0, 'pixels of a line on a border');
  }
  assert.ok(drawn > 10000, 'nothing was drawn to judge by');
  // Along a grain the tiles are drawn out and reach further.
  for (const degrees of [25, 57, 125]) {
    const input = stripes(degrees, 40), [out] = await drawAll(input, { texture: 0 }, [{ seconds: 9 }]);
    const on = borders.filter((k) => [0, 1, 2].some((c) => Math.abs(out.rgb[k * 3 + c] - input.rgb[k * 3 + c]) > 1)).length;
    assert.equal(on, 0, `${on} pixels of a line on a border, on stripes at ${degrees} degrees`);
  }
});

test('grooves are slight, tiles are toned, and the texture runs on under them', async () => {
  const steps = (await draw(wall(), { texture: 0, tone: 0, tint: 0 }, { seconds: 2 })).rgb.map((v) => Math.abs(v - 120));
  const most = Math.max(...[0, 1, 2, 3].map((q) => steps.slice(q * steps.length / 4, (q + 1) * steps.length / 4).reduce((a, b) => Math.max(a, b), 0)));
  const toned = (await draw(wall(), { texture: 0, edge: 0, tint: 0 }, { seconds: 2 })).rgb.filter((v) => Math.abs(v - 120) > 8).length / steps.length;
  // The slope of a pixel to its neighbour, in the input and in the output: the same grain under the tiles gives a high correlation.
  const input = grey(), out = await draw(input, {}, { seconds: 2 });
  let ab = 0, aa = 0, bb = 0;
  for (let k = 0; k + 3 < input.rgb.length; k += 3) {
    const a = input.rgb[k + 3] - input.rgb[k], b = out.rgb[k + 3] - out.rgb[k];
    ab += a * b; aa += a * a; bb += b * b;
  }
  const grain = ab / Math.sqrt(aa * bb);
  console.log(`a groove's strongest step ${most} levels; ${(100 * toned).toFixed(1)} percent of the wall toned; grain kept ${grain.toFixed(3)}`);
  assert.ok(most >= 25 && most <= 45, `a groove's strongest step is ${most} levels`);
  assert.ok(toned > 0.08, `only ${(100 * toned).toFixed(1)} percent of the wall is toned`);
  assert.ok(grain > 0.9, `the grain under the tiles is lost: ${grain.toFixed(3)}`);
});

/**
 * What a probe reads of each frame: the module served once more with the line that matches `line` followed by `probe`, which
 * writes numbers in place of the colour. A list of four numbers for every pixel, or for one in
 * `stride`, for each [input, seconds].
 */
async function probed(name, line, probe, cases, values, stride = 1) {
  const text = fs.readFileSync(new URL('../effects/surface-geometry.js', import.meta.url), 'utf8');
  const made = text.replace(line, (whole) => `${whole}\n${probe}\n`);
  assert.notEqual(made, text, `the shader has no line to put the probe ${name} after`);
  await session.page.route(`**/effects/surface-geometry-${name}.js`, (route) => route.fulfill({ contentType: 'text/javascript', body: made }));
  const drawn = await session.page.evaluate(async ({ name, cases, values, stride }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import(`./effects/surface-geometry-${name}.js`)).default;
    const gpu = createGpu(document.createElement('canvas'));
    const { width, height } = cases[0].input;
    const source = gpu.acquire(width, height, 'rgba8'), output = gpu.acquire(width, height, 'rgba32f');
    const instance = module.create(gpu, { width, height, seed: 7 });
    return cases.map(({ input, seconds }) => {
      gpu.upload(source, width, height, Uint8Array.from(atob(input.base64), (c) => c.charCodeAt(0)));
      instance.apply({ input: source, output, values, info: { seconds }, width, height });
      const bytes = new Uint8Array(new Float32Array(gpu.readFloats(output)).filter((_, k) => (k >> 2) % stride === 0).buffer);
      let out = '';
      for (let k = 0; k < bytes.length; k += 32768) out += String.fromCharCode(...bytes.subarray(k, k + 32768));
      return btoa(out);
    });
  }, { name, cases: cases.map(([input, seconds]) => ({ input: pictureArgs(input), seconds })), values: { ...DEFAULTS, ...values }, stride });
  return drawn.map((one) => new Float32Array(new Uint8Array(Buffer.from(one, 'base64')).buffer));
}

/**
 * The table of patches the effect makes for each of `cases` ({ input, moved, seconds } or { picture, move, frames }: a photograph moved),
 * for each of `seeds`, without drawing: a list by case (and frame) of { patch: { way, stands, x, y } }, `way` in degrees in the scene
 * or null where the patch keeps its own turn, and its middle on the lattice in heights.
 */
function tables(cases, values, seeds = [7]) {
  return session.page.evaluate(async ({ cases, values, seeds }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { default: module, PATCH } = await import('./effects/surface-geometry.js');
    const gpu = createGpu(document.createElement('canvas'));
    const pass = gpu.pass;
    let table = null;
    const [width, height] = cases[0].input ? [cases[0].input.width, cases[0].input.height] : [640, 360];
    const instances = seeds.map((seed) => module.create(gpu, { width, height, seed }));
    const [made, ...drawn] = ['patches', 'figures', ''].map((name) => gpu.program(`surface-geometry${name && `/${name}`}`, ''));
    gpu.pass = (one) => {
      if (drawn.includes(one.program)) return;
      pass(one);
      if (one.program !== made) return;
      const out = gpu.readFloats(one.target);
      table = {};
      for (let k = 0; k < out.length / 4; k += 9) {
        const [way, stands, x, y] = out.slice(4 * k, 4 * k + 4);
        table[`${one.uniforms.uBase[0] + (k % one.target.width) / 9},${one.uniforms.uBase[1] + Math.floor(k / one.target.width)}`] = { way: way < 0 ? null : 30 * way, stands, x: x * PATCH, y: y * PATCH };
      }
    };
    const output = gpu.acquire(width, height, 'rgba8'), source = gpu.acquire(width, height, 'rgba8');
    const run = (instance, input, info) => { instance.apply({ input, output, values, info, width, height }); return table; };
    const all = [];
    for (const { input, moved, seconds = 2, picture, move, frames } of cases) {
      if (picture) {
        const at = await window.movedPhotograph(gpu, picture, width, height);
        const bySeed = seeds.map(() => []);
        for (let k = 0; k < frames; k++) {
          const now = window.moveAt(move, k), texture = at(now);
          instances.forEach((instance, i) => bySeed[i].push(run(instance, texture, { seconds: 14, moved: { ...now, speed: 0 } })));
        }
        all.push(bySeed);
      } else {
        gpu.upload(source, width, height, Uint8Array.from(atob(input.base64), (c) => c.charCodeAt(0)));
        all.push(run(instances[0], source, { seconds, moved: moved && { ...moved, speed: 0 } }));
      }
    }
    return all;
  }, { cases: cases.map((one) => (one.input ? { ...one, input: pictureArgs(one.input) } : one)), values: { ...DEFAULTS, ...values }, seeds });
}
/** The angle between two turns, which are the same half a turn on. */
const between = (a, b) => { const d = Math.abs(a - b) % 180; return Math.min(d, 180 - d); };
const stripes = (degrees, strong = 50) => picture((x, y) => {
  const along = (degrees * Math.PI) / 180;
  return [1, 1, 1].map(() => 120 + strong * Math.sin((y * Math.cos(along) - x * Math.sin(along)) / 5));
});
/**
 * The turns of patches from one table of a run to the next: how many, the strongest that any stood beside its turn, and the largest
 * change of strength.
 */
function turnsIn(run) {
  let turned = 0, stood = 0, step = 0;
  run.slice(1).forEach((now, i) => Object.keys(now).forEach((key) => {
    const [a, b] = [run[i][key], now[key]];
    if (!a) return;
    step = Math.max(step, Math.abs(a.stands - b.stands));
    if (a.way === b.way) return;
    turned++;
    stood = Math.max(stood, a.stands, b.stands);
  }));
  return { turned, stood, step };
}

test('on a plain wall no patch takes a grain, and on stripes every patch lies along them, also as the camera turns', async () => {
  // A wall with faint dapples, as the relief leaves on one, and a level of noise that is another in every frame.
  const walls = Array.from({ length: 6 }, (_, k) => ({ input: picture((x, y, n) => {
    const own = 120 + 1.5 * Math.sin(x / 9) * Math.sin(y / 7) + Math.sin(7919 * n + 13 * k);
    return [own, own, own];
  }) }));
  for (const one of await tables(walls, { texture: 0 })) assert.ok(Object.values(one).every(({ way, stands }) => way === null && stands === 1), 'a patch took a grain from a plain wall, or faded');
  // `turn` is how far the scene has turned on the screen: the stripes lie at their angle on the screen, and the patches in the scene.
  const cases = [[25, 0], [57, 0], [125, 0], [25, 0.5], [57, -0.6], [125, 0.5]];
  const found = await tables(cases.map(([degrees, turn]) => ({ input: stripes(degrees), moved: { x: 0, y: 0, turn, zoom: 1 } })), { texture: 0 });
  found.forEach((one, i) => {
    const [degrees, turn] = cases[i];
    let read = 0, least = 90, most = 0;
    for (const { way, x, y } of Object.values(one)) {
      const [dx, dy] = [x * HEIGHT - WIDTH / 2, y * HEIGHT - HEIGHT / 2];
      const [u, v] = [Math.cos(turn) * dx - Math.sin(turn) * dy, Math.sin(turn) * dx + Math.cos(turn) * dy];
      if (Math.abs(u) > WIDTH / 2 - 50 || Math.abs(v) > HEIGHT / 2 - 50) continue;   // its middle is near the edge or beyond it
      read++;
      assert.notEqual(way, null, `a patch took no grain from stripes at ${degrees} degrees`);
      const off = between(way + (turn * 180) / Math.PI, degrees);
      [least, most] = [Math.min(least, off), Math.max(most, off)];
    }
    console.log(`stripes at ${degrees} degrees, the camera turned by ${turn}: ${read} patches, off by ${least.toFixed(1)} to ${most.toFixed(1)} degrees`);
    assert.ok(read >= 1 && most <= 15.5, `a patch lies ${most.toFixed(1)} degrees off stripes at ${degrees}, turned by ${turn}`);
  });
  // Each patch has six directions of its own, so that no slope leaves all of them between two.
  const firsts = Object.values(found[0]).filter(({ way }) => way !== null).map(({ way }) => way % 30);
  assert.ok(Math.max(...firsts) - Math.min(...firsts) > 3, `the patches share their directions: ${firsts.map((v) => v.toFixed(1)).join(', ')}`);
  // What the picture is drawn with is what the table says.
  const [[turn, , , way]] = [await probed('turns', /laidAt\(p, stand\.g[^;]*;/, 'outColour = vec4(l.turn, 0.0, 0.0, patchAt(l.cell, 0).x); return;', [[stripes(25), 2]], { texture: 0 }, WIDTH * 135 + 240)].map((all) => all[0].slice(4, 8));
  assert.ok(way >= 0 && Math.abs(turn - (way * Math.PI) / 6) < 1e-4, `the picture is drawn with a turn of ${turn}, and the table says ${way}`);
});

test('a patch turns only while it is faded: as stripes grow, and as they turn by fractions of a degree', async () => {
  for (const [name, run] of [
    ['growing', Array.from({ length: 80 }, (_, k) => stripes(25, 3 + 0.12 * k))],
    ['turning', Array.from({ length: 80 }, (_, k) => stripes(10 + 0.4 * k))],
  ]) {
    const made = await tables(run.map((input) => ({ input })), { texture: 0 });
    const { turned, stood } = turnsIn(made);
    if (name === 'growing') {
      // Each patch asks a strength of its own of the grain before it follows it.
      const taken = new Set(Object.keys(made[0]).map((key) => made.findIndex((one) => one[key]?.way != null)).filter((k) => k > 0));
      console.log(`patches take the grain at stripes of ${[...taken].map((k) => (3 + 0.12 * k).toFixed(1)).join(' and ')} levels`);
      for (const k of taken) assert.ok(k > 40, `a patch takes the grain of stripes as faint as ${(3 + 0.12 * k).toFixed(1)} levels`);
      assert.ok(taken.size >= 2, `every patch took the grain at one step: ${[...taken]}`);
    }
    console.log(`stripes ${name}: ${turned} turns, at a strength of ${stood.toFixed(2)} at most`);
    assert.ok(turned >= 2, `only ${turned} patches turned`);
    assert.ok(stood <= 0.12, `a patch turned while it stood at ${stood.toFixed(2)}`);
  }
});

test('on photographs that pan, roll and come nearer no patch turns while it stands, whatever the seed', async () => {
  // Its place in the LSD draft: the fifth since FX-107, which laid the fringe before the ridges.
  const seeds = seedsOf(4, 'surface-geometry');
  const cases = [['scenes/hillside.jpg', 'slide'], ['scenes/hillside.jpg', 'roll'], ['scenes/hillside.jpg', 'zoom'], ['scenes/room.jpg', 'slide'], ['photo.png', 'roll']]
    .map(([picture, name]) => ({ picture, name, move: MOVES[name], frames: 12 }));
  const all = await tables(cases, LSD, seeds);
  const wrong = [];
  let turns = 0;
  cases.forEach(({ picture, name }, i) => {
    const runs = all[i].map(turnsIn);
    turns += runs.reduce((sum, { turned }) => sum + turned, 0);
    console.log(`${picture}, ${name}: ${runs.map(({ turned, stood, step }) => `${turned} at ${stood.toFixed(2)}, step ${step.toFixed(2)}`).join('; ')}`);
    runs.forEach(({ stood, step }, s) => { if (stood > 0.1 || step > 0.5) wrong.push(`${picture}, ${name}, seed ${seeds[s]}: turned at ${stood.toFixed(2)}, a step of ${step.toFixed(2)}`); });
  });
  assert.deepEqual(wrong, []);
});

// The LSD draft's values at 1 (web/profiles/lsd-draft.json).
const LSD = { ...DEFAULTS, size: 0.062, line: 0.0022, depth: 0, tone: 0.45, edge: 1.4, tint: 0.45, texture: 0.4 };

test('on a photograph that pans, rolls or comes nearer the picture does not jump', async () => {
  const seeds = seedsOf(4, 'surface-geometry');
  for (const [picture, move, seed] of [['scenes/hillside.jpg', 'slide', seeds[0]], ['scenes/hillside.jpg', 'zoom', seeds[3]], ['scenes/room.jpg', 'roll', seeds[1]], ['photo.png', 'slide', seeds[3]]]) {
    const { share, most } = await slide(session.page, { effect: 'surface-geometry', values: LSD, picture, move: MOVES[move], seed, frames: 12 });
    console.log(`${picture}, ${move}: ${(100 * share).toFixed(2)} percent of the blocks change by over 10 levels in a frame; the most ${most.toFixed(1)}`);
    assert.ok(share < 0.01, `${picture}, ${move}: ${(100 * share).toFixed(1)} percent of the blocks`);
  }
});

test('the table of figures gives the picture that working out each figure at each pixel gives', async () => {
  const text = fs.readFileSync(new URL('../effects/surface-geometry.js', import.meta.url), 'utf8');
  const direct = text.replace('distance(one.zw, middle) < 1e-4', 'false');
  assert.notEqual(direct, text, 'the shader does not look for a figure in the table');
  await session.page.route('**/effects/surface-geometry-direct.js', (route) => route.fulfill({ contentType: 'text/javascript', body: direct }));
  const differ = await session.page.evaluate(async (values) => {
    const { createGpu } = await import('./lib/gpu.js');
    const drawn = [];
    for (const name of ['surface-geometry', 'surface-geometry-direct']) {
      const module = (await import(`./effects/${name}.js`)).default;
      const gpu = createGpu(document.createElement('canvas'));
      const at = await window.movedPhotograph(gpu, 'scenes/hillside.jpg', 640, 360);
      const output = gpu.acquire(640, 360, 'rgba8');
      const instance = module.create(gpu, { width: 640, height: 360, seed: 7 });
      drawn.push([[0.062, 5, { x: 0, y: 0, turn: 0, zoom: 1 }], [0.062, 20, { x: 9, y: 5, turn: 0.1, zoom: 1.1 }], [0.15, 14, { x: 0, y: 0, turn: 0, zoom: 1 }]].map(([size, seconds, moved]) => {
        instance.apply({ input: at(moved), output, values: { ...values, size }, info: { seconds, moved: { ...moved, speed: 0 } }, width: 640, height: 360 });
        return gpu.readback(output).slice();
      }));
    }
    return drawn[0].map((one, i) => one.reduce((most, v, k) => Math.max(most, Math.abs(v - drawn[1][i][k])), 0));
  }, LSD);
  console.log(`the largest differences: ${differ.join(', ')} levels`);
  assert.ok(Math.max(...differ) <= 1, `${Math.max(...differ)} levels`);   // the middle of a tile, worked out from another pixel, is rounded otherwise
});

test('every figure is whole, beside a border and beside a front, and a front takes seconds to cross', async () => {
  // Each pixel's figure: the place of its middle within its patch, whether it is a small one, its sides, its patch and its life.
  const probe = `Tile seen_ = tileOf(on_, l.kind); vec2 far_ = strengthOf(l, seen_);
      outColour = vec4(floor(seen_.middle * 64.0 + 0.5), float(l.cell.x + 50) + 100.0 * float(l.cell.y + 50) + 1e4 * float(l.life & 1), far_.x > 0.0 && far_.y > 0.0 ? seen_.sides + (l.small ? 100.0 : 0.0) : -1.0); return;`;
  const times = Array.from({ length: 12 }, (_, k) => 1 + 3 * k);
  const all = await probed('figures', /laidAt\(p, stand\.g[^;]*;/, probe, times.map((s) => [wall(), s]), { ...LSD, texture: 0 });
  let small = 0, cut = 0, whole = 0, crossed = 0, patches = 0;
  for (const out of all) {
    const figures = new Map(), lives = new Map();
    for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
      const k = (y * WIDTH + x) * 4;
      const patch = out[k + 2] % 1e4;
      lives.set(patch, (lives.get(patch) ?? new Set()).add(out[k + 2] >= 1e4));
      if (out[k + 3] < 0) continue;
      const key = `${out[k]},${out[k + 1]},${out[k + 2]},${out[k + 3]}`;
      const one = figures.get(key) ?? { count: 0, edge: false, kind: `${out[k + 2]},${out[k + 3]}`, small: out[k + 3] > 100 };
      one.count++;
      one.edge ||= x === 0 || y === 0 || x === WIDTH - 1 || y === HEIGHT - 1;
      figures.set(key, one);
    }
    for (const set of lives.values()) { patches++; if (set.size > 1) crossed++; }
    // A figure's pixels against the most of its own kind in its own patch.
    const most = new Map();
    for (const one of figures.values()) if (!one.edge) most.set(one.kind, Math.max(most.get(one.kind) ?? 0, one.count));
    for (const one of figures.values()) {
      if (one.edge || most.get(one.kind) < 25) continue;
      if (one.small) small++;
      if (one.count < 0.7 * most.get(one.kind)) cut++; else whole++;
    }
  }
  console.log(`${whole} whole figures and ${cut} cut, ${small} of them small; ${crossed} of ${patches} patches with a front in them`);
  assert.ok(whole > 1000 && cut <= 0.01 * whole, `${cut} figures are cut, against ${whole} whole`);
  assert.ok(small > 60, `only ${small} small figures`);
  assert.ok(crossed > 0.12 * patches, `a front was met in ${crossed} of ${patches} patches: it is over too soon`);
});

// The line of the shader that says when a figure comes, as it was before FX-107: by a lot, wherever it lay in its patch.
const BY_LOT = 'float mine = turnOf(2.3 * t.middle + 0.7);\n  if (t.sides < 5.0) mine = 0.55 + 0.45 * mine;';
const GROWS = /float mine = min\(\(length\(at_ - l\.origin\)[^;]*;/;
// At one pixel: which figure it is in (its middle and patch), and how many figures that share an edge with it stand at over half; -1 where it
// does not itself, and 100 beside a front or its patch's border, where it is not judged.
const NEIGHBOURS = `Tile one_ = tileOf(on_, l.kind); vec2 own_ = figure(l, one_); int near_ = 0; bool out_ = l.small || own_.x < 1.0;
      for (int k = 0; k < int(one_.sides); k++) {
        float a_ = one_.way + 2.0 * PI * float(k) / one_.sides;
        Tile next_ = tileOf(one_.middle + 1.02 * one_.off * vec2(cos(a_), sin(a_)), l.kind);
        if (roomOf(l, next_) <= 0.008 || drawnBy(l, next_) < 1.0) out_ = true;
        if (figure(l, next_).y > 0.5) near_++;
      }
      outColour = vec4(floor(one_.middle * 64.0 + 0.5), float(l.cell.x + 50) + 100.0 * float(l.cell.y + 50), own_.y <= 0.5 ? -1.0 : out_ ? 100.0 : float(near_)); return;`;

/** The module served under another name with its text changed by `change`, which has to change it. */
async function served(name, change) {
  const text = fs.readFileSync(new URL('../effects/surface-geometry.js', import.meta.url), 'utf8'), made = change(text);
  assert.notEqual(made, text, `nothing was changed for ${name}`);
  await session.page.route(`**/effects/surface-geometry-${name}.js`, (route) => route.fulfill({ contentType: 'text/javascript', body: made }));
}

test('the figures that stand are joined: at any amount each has two neighbours at least that stand', async () => {
  await served('neighbours', (text) => text.replace(/laidAt\(p, stand\.g[^;]*;/, (whole) => `${whole}\n${NEIGHBOURS}\n`));
  for (const amount of [0.3, 0.5, 0.7]) {
    // On a plain wall in versions 0 to 39 of the draft. Counted in the page: the numbers are too many to send here.
    const { near, least } = await session.page.evaluate(async ({ values, width, height }) => {
      const { createGpu } = await import('./lib/gpu.js');
      const { versionSeed } = await import('./lib/seed.js');
      const module = (await import('./effects/surface-geometry-neighbours.js')).default;
      const gpu = createGpu(document.createElement('canvas'));
      const source = gpu.acquire(width, height, 'rgba8'), output = gpu.acquire(width, height, 'rgba32f');
      gpu.upload(source, width, height, new Uint8Array(width * height * 4).map((_, k) => (k % 4 === 3 ? 255 : 120)));
      const near = {};
      let least = Infinity;
      for (let version = 0; version < 40; version++) {
        const instance = module.create(gpu, { width, height, seed: versionSeed(version, 4, 'surface-geometry') });
        instance.apply({ input: source, output, values, info: { seconds: 14 }, width, height });
        const out = gpu.readFloats(output), found = new Map();
        for (let y = 1; y < height; y += 3) for (let x = 1; x < width; x += 3) {
          const k = (y * width + x) * 4;
          if (out[k + 3] >= 0) found.set(`${out[k]},${out[k + 1]},${out[k + 2]}`, out[k + 3]);
        }
        for (const n of found.values()) near[n] = (near[n] ?? 0) + 1;
        least = Math.min(least, found.size);
        instance.dispose();
      }
      return { near, least };
    }, { values: { ...LSD, texture: 0, amount }, width: WIDTH, height: HEIGHT });
    console.log(`amount ${amount}: figures by how many neighbours stand ${JSON.stringify(near)} (100: at a border or a front); at least ${least} stand in a version`);
    const judged = Object.entries(near).filter(([n]) => n !== '100').reduce((sum, [, count]) => sum + count, 0);
    assert.ok(judged > 1000, `only ${judged} figures to judge by at ${amount}`);
    assert.equal((near[0] ?? 0) + (near[1] ?? 0), 0, `figures with one neighbour or none at ${amount}`);
    if (amount === 0.5) assert.ok(least > 100, `only ${least} figures stand in a version at 0.5`);
  }
});

test('as `amount` rises no pixel jumps, and at 1 the picture is the one that a lot for each figure gave', async () => {
  await served('by-lot', (text) => text.replace(GROWS, BY_LOT));
  const { most, apart, drawn } = await session.page.evaluate(async ({ values, width, height }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const [gpu, other] = [0, 1].map(() => createGpu(document.createElement('canvas')));   // a program is kept by its name
    const on = async (gpu, name) => {
      const module = (await import(`./effects/${name}.js`)).default;
      const source = gpu.acquire(width, height, 'rgba8'), output = gpu.acquire(width, height, 'rgba8');
      gpu.upload(source, width, height, new Uint8Array(width * height * 4).map((_, k) => (k % 4 === 3 ? 255 : 120)));
      const instance = module.create(gpu, { width, height, seed: 7 });
      return (amount) => { instance.apply({ input: source, output, values: { ...values, amount }, info: { seconds: 14 }, width, height }); return gpu.readback(output).slice(); };
    };
    const [now, before] = [await on(gpu, 'surface-geometry'), await on(other, 'surface-geometry-by-lot')];
    let most = 0, last = now(0);
    for (let i = 1; i <= 200; i++) {
      const next = now(i / 200);
      for (let k = 0; k < next.length; k++) most = Math.max(most, Math.abs(next[k] - last[k]));
      last = next;
    }
    const was = before(1);
    return { most, apart: last.filter((v, k) => v !== was[k]).length, drawn: last.filter((v, k) => k % 4 !== 3 && Math.abs(v - 120) > 4).length };
  }, { values: { ...LSD, texture: 0 }, width: WIDTH, height: HEIGHT });
  console.log(`the largest step of a pixel over 200 steps of amount: ${most} levels; at 1 ${apart} values differ from those by lot, of ${drawn} drawn`);
  assert.ok(drawn > 10000, 'nothing was drawn to judge by');
  assert.ok(most <= 30, `a pixel jumped by ${most} levels in one of 200 steps (15 is what it draws in version 0, and 51 is what a lot gave)`);
  assert.equal(apart, 0, 'values that differ at amount 1');
});

test('the lines have four colours of their own', async () => {
  const tinted = { rgb: (await drawAll(wall(), { tint: 1, texture: 0 }, [{ seconds: 2 }, { seconds: 12 }])).flatMap((one) => Array.from(one.rgb)) };
  const found = { cyan: 0, magenta: 0, violet: 0, gold: 0 };
  for (let k = 0; k < tinted.rgb.length; k += 3) {
    const [r, g, b] = [0, 1, 2].map((c) => tinted.rgb[k + c]);
    if (Math.max(r, g, b) - Math.min(r, g, b) < 40) continue;
    const hue = ((Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180) / Math.PI + 360) % 360;
    for (const [name, at] of [['cyan', 177], ['magenta', 320], ['violet', 250], ['gold', 48]]) if (Math.abs(((hue - at + 540) % 360) - 180) < 20) found[name]++;
  }
  console.log(`pixels by colour: ${JSON.stringify(found)}`);
  for (const [name, count] of Object.entries(found)) assert.ok(count > 100, `only ${count} pixels of ${name}`);
});

/** The values and seeds the page gives the tiles in a version of the LSD draft at 1, at second 10. */
function lsdAtOne(version) {
  const draft = draftAt('lsd', version), place = draft.effects.findIndex((use) => use.effect.name === 'surface-geometry');
  return { values: valuesOf(draft.effects[place], 1, {}, 10, 1), seed: versionSeed(version, place, 'surface-geometry'), shared: versionSeed(version, 0, 'surfaces') };
}

test('with the LSD draft at 1 the pattern is thin lines and not filled shapes', async () => {
  const versions = [0, 2, 3, 7];
  // As docs/work-orders/DR-27/lines.mjs measures it: how much of the change of light is left when it is blurred over 9 pixels, which leaves a filled
  // shape and not a line, as a share of all of it; the mean over the blocks of 20 pixels that the tiles reach.
  const body = await session.page.evaluate(async (runs) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/surface-geometry.js')).default;
    const [W, H] = [640, 360], gpu = createGpu(document.createElement('canvas')), [input, output] = [0, 1].map(() => gpu.acquire(W, H, 'rgba8'));
    const light = (a, k) => 0.2126 * a[k] + 0.7152 * a[k + 1] + 0.0722 * a[k + 2];
    const strays = (field) => Array.from({ length: 576 }, (_, b) => {
      let sum = 0, squares = 0;
      for (let k = 0; k < 400; k++) { const v = field[((b / 32 | 0) * 20 + (k / 20 | 0)) * W + (b % 32) * 20 + k % 20]; sum += v; squares += v * v; }
      return Math.sqrt(Math.max(0, squares / 400 - (sum / 400) ** 2));
    });
    const blurred = (field) => {   // a square of 9 pixels, the edges held
      const along = (from, at) => Float32Array.from({ length: W * H }, (_, k) => { let sum = 0; for (let i = -4; i <= 4; i++) sum += from[at(k % W, k / W | 0, i)]; return sum / 9; });
      const across = along(field, (x, y, i) => y * W + Math.min(W - 1, Math.max(0, x + i)));
      return along(across, (x, y, i) => Math.min(H - 1, Math.max(0, y + i)) * W + x);
    };
    const out = {};
    for (const [name, colour] of Object.entries({ grey: [110, 110, 110], pale: [205, 200, 195] })) {
      const own = new Uint8Array(W * H * 4).fill(255);
      let n = 7;
      for (let k = 0; k < own.length; k += 4) { n = (n * 16807) % 2147483647; for (let j = 0; j < 3; j++) own[k + j] = colour[j] + (n % 7) - 3; }
      gpu.upload(input, W, H, own);
      out[name] = runs.map(({ values, seed, shared }) => {
        module.create(gpu, { width: W, height: H, seed, shared }).apply({ input, output, values, info: { seconds: 10 }, width: W, height: H });
        const drawn = gpu.readback(output), change = Float32Array.from({ length: W * H }, (_, k) => light(drawn, 4 * k) - light(own, 4 * k));
        const all = strays(change), left = strays(blurred(change)), reached = all.map((_, b) => b).filter((b) => all[b] > 1);
        return { blocks: reached.length, share: reached.reduce((sum, b) => sum + left[b] / all[b], 0) / reached.length };
      });
    }
    return out;
  }, versions.map(lsdAtOne));
  for (const [name, bound] of [['grey', 0.26], ['pale', 0.3]]) {
    console.log(`# filled shapes on ${name} cloth: ${body[name].map(({ share }) => (100 * share).toFixed(1)).join(', ')} percent of the pattern`);
    for (const [i, { blocks, share }] of body[name].entries()) {
      assert.ok(blocks > 100, `version ${versions[i]}: the tiles reach only ${blocks} blocks of ${name} cloth`);
      assert.ok(share <= bound, `version ${versions[i]} on ${name} cloth: ${share}`);
    }
  }
});

test('on rough ground a line keeps more of the ground\'s own colour than on plain cloth', async () => {
  const rough = green(), mean = [0, 1, 2].map((c) => { let sum = 0; for (let k = c; k < rough.rgb.length; k += 3) sum += rough.rgb[k]; return sum / (WIDTH * HEIGHT); });
  const { values } = lsdAtOne(0);
  // How far the lines' own colour turns them, by the three channels as shares of their sum: the mean over the pixels that `tint` changes at all.
  const turn = async (input) => {
    const [bare, tinted] = [await draw(input, { ...values, texture: 0, tint: 0 }, { seconds: 10 }), await draw(input, { ...values, texture: 0, tint: 0.8 }, { seconds: 10 })];
    let sum = 0, count = 0;
    for (let k = 0; k < bare.rgb.length; k += 3) {
      const [a, b] = [bare, tinted].map(({ rgb }) => { const all = rgb[k] + rgb[k + 1] + rgb[k + 2]; return [0, 1, 2].map((c) => rgb[k + c] / Math.max(all, 1)); });
      if ([0, 1, 2].every((c) => bare.rgb[k + c] === tinted.rgb[k + c])) continue;
      sum += Math.hypot(...a.map((v, c) => v - b[c]));
      count += 1;
    }
    assert.ok(count > 5000, `only ${count} pixels are lines`);
    return sum / count;
  };
  const [onRough, onPlain] = [await turn(rough), await turn(picture(() => mean))];
  console.log(`# a line's colour turns by ${onRough.toFixed(4)} on rough ground and ${onPlain.toFixed(4)} on plain cloth: ${(onRough / onPlain).toFixed(3)} of it`);
  assert.ok(onRough < 0.7 * onPlain, `${onRough} on rough ground and ${onPlain} on plain cloth`);
});

test('where the lines lead every star is pointed: its clear middle is small in its tile, at every moment of its sway', async () => {
  // The clear middle of a star is cos(contact) of its tile, as `lines` has it. The angles sway over 23 seconds.
  const all = await probed('pointed', /laidAt\(p, stand\.g[^;]*;/, 'outColour = vec4(cos(contact), float(l.kind), 0.0, 1.0); return;', Array.from({ length: 12 }, (_, k) => [wall(), 2 * k]), { ...LSD, lead: 1, texture: 0 }, 97);
  const most = [0, 0, 0];
  for (const out of all) for (let k = 0; k < out.length; k += 4) most[out[k + 1]] = Math.max(most[out[k + 1]], out[k]);
  console.log(`# the clear middle of a star is at most ${most.map((v) => v.toFixed(3)).join(', ')} of its tile: hexagons, octagons, twelve sides`);
  assert.ok(most.every((v) => v > 0.2), 'every tiling was met');
  assert.ok(most[0] <= 0.501 && Math.max(most[1], most[2]) <= 0.41, `${most}`);
});

/** How strong the ridges and the tiles of the LSD draft are together at each of `levels`, on the room (`room`) or on pale cloth: how far the change of light
 * strays from its own mean in a block of 20 pixels, the mean over the blocks and over versions 0, 2, 3 and 7 (`all` of docs/work-orders/DR-27/lines.mjs). */
async function patternAt(levels, room) {
  const names = ['surface-relief', 'surface-geometry'];
  const runs = levels.map((level) => [0, 2, 3, 7].map((version) => { const draft = draftAt('lsd', version); return names.map((name) => {
    const place = draft.effects.findIndex((use) => use.effect.name === name);
    return { values: valuesOf(draft.effects[place], level, {}, 10, level), seed: versionSeed(version, place, name), shared: versionSeed(version, 0, 'surfaces') };
  }); }));
  return session.page.evaluate(async ({ names, runs, room }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const modules = await Promise.all(names.map(async (name) => (await import(`./effects/${name}.js`)).default));
    const [W, H] = [640, 360], gpu = createGpu(document.createElement('canvas')), [input, between, output] = [0, 1, 2].map(() => gpu.acquire(W, H, 'rgba8'));
    let own = new Uint8Array(W * H * 4).fill(255);
    if (room) {
      const image = new Image(); image.src = './scenes/room.jpg'; await image.decode();
      const canvas = new OffscreenCanvas(W, H).getContext('2d'); canvas.imageSmoothingQuality = 'high'; canvas.drawImage(image, 0, 0, W, H);
      own = new Uint8Array(canvas.getImageData(0, 0, W, H).data.buffer);
    } else {
      let n = 7;
      for (let k = 0; k < own.length; k += 4) { n = (n * 16807) % 2147483647; for (let j = 0; j < 3; j++) own[k + j] = [205, 200, 195][j] + (n % 7) - 3; }
    }
    gpu.upload(input, W, H, own);
    const light = (a, k) => 0.2126 * a[k] + 0.7152 * a[k + 1] + 0.0722 * a[k + 2];
    return runs.map((versions) => versions.reduce((all, both) => {
      both.forEach(({ values, seed, shared }, i) => modules[i].create(gpu, { width: W, height: H, seed, shared }).apply({ input: i ? between : input, source: input, output: i ? output : between, values, info: { seconds: 10 }, width: W, height: H }));
      const drawn = gpu.readback(output);
      let strays = 0;
      for (let b = 0; b < 576; b++) { let sum = 0, squares = 0; for (let k = 0; k < 400; k++) { const at = 4 * (((b / 32 | 0) * 20 + (k / 20 | 0)) * W + (b % 32) * 20 + k % 20), v = light(drawn, at) - light(own, at); sum += v; squares += v * v; } strays += Math.sqrt(Math.max(0, squares / 400 - (sum / 400) ** 2)); }
      return all + strays / 576 / versions.length;
    }, 0));
  }, { names, runs, room });
}

test('with the LSD draft pale cloth has no less of a pattern at 0.65 than at 0.5: the lines are there as the tones go', async () => {
  const [half, above] = await patternAt([0.5, 0.65], false);
  console.log(`# on pale cloth the pattern strays by ${half.toFixed(2)} levels at 0.5 and ${above.toFixed(2)} at 0.65: ${(above / half).toFixed(3)} times`);
  assert.ok(above >= half, `${above} at 0.65 and ${half} at 0.5`);
});

test('with the LSD draft the pattern in a room grows to the top of the slider: it is no weaker at 1 than at 0.6', async () => {
  const [low, top] = await patternAt([0.6, 1], true);
  console.log(`# in the room the pattern strays by ${low.toFixed(2)} levels at 0.6 and ${top.toFixed(2)} at 1`);
  assert.ok(top >= low, `${top} at 1 and ${low} at 0.6`);
});

test('the lines of the LSD draft are as wide and as coloured at 0.58 as at 1', () => {
  const draft = draftAt('lsd', 0), tiles = draft.effects.find((use) => use.effect.name === 'surface-geometry');
  const [early, top] = [0.58, 1].map((level) => { const { line, tint } = valuesOf(tiles, level, {}, 10, level); return { line, tint }; });
  assert.deepEqual(early, top);
});

test('where the lines lead a tile is 1.8 times as wide, and a line is lit on dark cloth and pressed in on pale', async () => {
  // The width of the patch's own tiles at every 97th pixel; the small ones at a border, which stand only at a low `lead`, are left out.
  const [low, high] = await Promise.all([0.1, 1].map((lead, i) => probed(`wide${i}`, /laidAt\(p, stand\.g[^;]*;/, 'outColour = vec4(l.tile, float(l.small), 0.0, 1.0); return;', [[wall(), 10]], { ...LSD, lead, texture: 0 }, 97)));
  const times = [];
  for (let k = 0; k < low[0].length; k += 4) if (!low[0][k + 1]) times.push(high[0][k] / low[0][k]);
  console.log(`# ${times.length} places: tiles ${Math.min(...times).toFixed(3)} to ${Math.max(...times).toFixed(3)} times as wide`);
  assert.ok(times.length > 500 && times.every((v) => Math.abs(v - 1.8) < 0.001), `${Math.min(...times)} to ${Math.max(...times)}`);
  const turned = [];
  for (const colour of [[50, 45, 45], [205, 200, 195]]) {
    const cloth = picture(() => colour), out = await draw(cloth, { ...LSD, lead: 1, texture: 0, tone: 0, tint: 0 }, { seconds: 10 });
    turned.push(out.rgb.reduce((sum, v, k) => sum + v - cloth.rgb[k], 0) / out.rgb.length);
  }
  console.log(`# lines alone move dark cloth by ${turned[0].toFixed(2)} levels and pale cloth by ${turned[1].toFixed(2)}`);
  // 3.68 and -0.91. With the light taken out of the line it is 0.11 and -0.02, and lit on every ground 3.68 and 3.33.
  assert.ok(turned[0] > 1.8 && turned[1] < -0.45, `${turned}`);
});

test('with edge, tone and tint at 0 no line is left, whether the lines lead or not', async () => {
  // A line also evens out the grain it crosses, so the cloth has a grain. With `edge` 1 it is there.
  let n = 11;
  const cloth = picture(() => { n = (n * 16807) % 2147483647; const v = 96 + (n % 64); return [v, v, v]; });
  const changed = async (lead, edge) => { const out = await draw(cloth, { ...LSD, lead, edge, tone: 0, tint: 0, texture: 0 }, { seconds: 10 }); return out.rgb.reduce((count, v, k) => count + (Math.abs(v - cloth.rgb[k]) > 1), 0); };
  for (const lead of [0, 1]) {
    assert.equal(await changed(lead, 0), 0, `lead ${lead}`);
    assert.ok(await changed(lead, 1) > 1000, `lead ${lead}: with an edge the lines are there`);
  }
});

test('over four seeds it covers at least 1.4 times what it did before FX-92, on a hillside and on moss', async () => {
  // The share of the frame's lower 55 percent that moves by more than 20 levels in some channel, over three moments, the mean of seeds
  // 1, 2, 3 and 7. `before` is what the module gave at 6787cdd, measured the same way (docs/reports/FX-92.md). With `tone`, `edge` and
  // `tint` as they were then.
  const values = { ...DEFAULTS, size: 0.062, line: 0.0022, depth: 0, tone: 0.6, edge: 1.4, tint: 0.45, texture: 0.4 };
  for (const [name, before] of [['scenes/hillside.jpg', 0.204], ['photo.png', 0.104]]) {
    const share = await session.page.evaluate(async ({ name, values }) => {
      const { createGpu } = await import('./lib/gpu.js');
      const module = (await import('./effects/surface-geometry.js')).default;
      const [width, height] = [640, 360];
      const image = new Image();
      image.src = `./${name}`;
      await image.decode();
      const context = new OffscreenCanvas(width, height).getContext('2d');
      context.imageSmoothingQuality = 'high';
      const scale = Math.max(width / image.width, height / image.height);
      context.drawImage(image, 0, 0, image.width * scale, image.height * scale);
      const own = new Uint8Array(context.getImageData(0, 0, width, height).data.buffer);
      const gpu = createGpu(document.createElement('canvas'));
      const [source, output] = [gpu.acquire(width, height, 'rgba8'), gpu.acquire(width, height, 'rgba8')];
      gpu.upload(source, width, height, own);
      let moved = 0, all = 0;
      for (const seed of [1, 2, 3, 7]) for (const seconds of [5, 14, 40]) {
        const instance = module.create(gpu, { width, height, seed });
        instance.apply({ input: source, output, values, info: { seconds }, width, height });
        const out = gpu.readback(output);
        for (let k = Math.floor(0.45 * height) * width * 4; k < out.length; k += 4) {
          all++;
          if ([0, 1, 2].some((c) => Math.abs(out[k + c] - own[k + c]) > 20)) moved++;
        }
      }
      return moved / all;
    }, { name, values });
    console.log(`${name}: ${share.toFixed(3)} of the lower part moves, ${(share / before).toFixed(2)} times what it was`);
    assert.ok(share >= 1.4 * before, `${name}: ${share.toFixed(3)}, against ${before} before`);
  }
});

test('the speed is steady: it takes no wave, and a fall leaves it as it was', () => {
  heldThroughAFall('surface-geometry', 'speed', [[0, 0.5], [1, 1.5]]);
});

test('no console errors while it was drawn', () => {
  assert.deepEqual(session.problems, []);
});
