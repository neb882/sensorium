// Geometry on surfaces (FX-82), a page prototype. Its own `apply` is called on pictures made here:
//   1. at `amount` 0 and `lift` 0 it hands the input on unchanged;
//   2. it is repeatable, holds nothing from one frame to the next, and moves;
//   3. no patch blinks: from one frame to the next no part of the picture changes by more than a small share of the effect;
//   4. it stands on textured ground and leaves a plain bright sky exactly as it is while `lift` is 0; with `lift` it crosses it;
//   5. textured green ground, as leaves and moss are, takes at least 0.8 of what the same ground in grey takes;
//   6. the surface keeps its hue between the lines, to 3 degrees;
//   7. it sticks to the scene: a wall that `info.moved` says moved, turned and zoomed carries its lines with it;
//   8. `amount` brings the figures in a few at a time;
//   9. figures are whole: every point of each tiling lies inside the tile it is given to, and no line stands on the border
//      of two patches, where it would be cut;
//  10. a groove's strongest step is within the 25 to 45 levels read from video 21, the tiles are seen by their tones, and the
//      surface's own texture runs on under them;
//  11. `speed` is one value for a whole clip;
//  12. on a plain wall no patch turns by more than 2 degrees as the camera's noise changes, on stripes every patch lies along
//      them, and as faint stripes grow strong the patches come round by degrees;
//  13. with the values the LSD draft had before FX-92 it moves at least 1.6 times as much of two photographs as it did then.
// That lines pass over and under each other by turns is looked at and not tested.
// Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { serve, launch, openPage } from './support.mjs';
import { ready, pictureArgs, samePixels } from './pagetools.mjs';
import { heldThroughAFall } from './effecttools.mjs';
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
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** The effect's `apply`, once for each of `infos` in turn on one instance; every output as RGB. */
function drawAll(input, values, infos) {
  return session.page.evaluate(async ({ input, values, infos }) => {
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
      const out = gpu.readback(output), rgb = [];
      for (let k = 0; k < out.length; k += 4) rgb.push(out[k], out[k + 1], out[k + 2]);
      return { width, height, rgb };
    });
    instance.dispose();
    return all;
  }, { input: pictureArgs(input), values: { ...DEFAULTS, ...values }, infos });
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
 * How far each patch is turned, in degrees, on each of `inputs`: a map from the patch to its turn. The module is served once more
 * with one line added, which writes the turn in place of the colour.
 */
async function turnsOn(inputs, values) {
  const text = fs.readFileSync(new URL('../effects/surface-geometry.js', import.meta.url), 'utf8');
  const probe = text.replace(/\n( +l\.stretch = .*)\n/, '\n$1\n      outColour = vec4(l.turn, vec2(cell), 7.0); return;\n');
  assert.notEqual(probe, text, 'the shader has no line that sets l.stretch');
  await session.page.route('**/effects/surface-geometry-turns.js', (route) => route.fulfill({ contentType: 'text/javascript', body: probe }));
  return session.page.evaluate(async ({ inputs, values }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/surface-geometry-turns.js')).default;
    const gpu = createGpu(document.createElement('canvas'));
    const { width, height } = inputs[0];
    const source = gpu.acquire(width, height, 'rgba8'), output = gpu.acquire(width, height, 'rgba32f');
    const instance = module.create(gpu, { width, height, seed: 7 });
    return inputs.map(({ base64 }) => {
      gpu.upload(source, width, height, Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
      instance.apply({ input: source, output, values, info: { seconds: 2 }, width, height });
      const out = gpu.readFloats(output), turns = {};
      for (let k = 0; k < out.length; k += 4) if (out[k + 3] === 7) turns[`${out[k + 1]},${out[k + 2]}`] = (out[k] * 180) / Math.PI;
      return turns;
    });
  }, { inputs: inputs.map(pictureArgs), values: { ...DEFAULTS, ...values } });
}
/** The angle between two turns, which are the same half a turn on. */
const between = (a, b) => { const d = Math.abs(a - b) % 180; return Math.min(d, 180 - d); };
/** The most that a patch turned from one of `turns` to the next. */
const mostTurned = (turns) => Math.max(...turns.slice(1).flatMap((now, i) => Object.keys(now).filter((key) => key in turns[i]).map((key) => between(now[key], turns[i][key]))));

test('on a plain wall no patch turns with the noise, and on stripes every patch lies along them', async () => {
  // A wall with faint dapples, as the relief leaves on one, and a level of noise that is another in every frame.
  const walls = Array.from({ length: 6 }, (_, k) => picture((x, y, n) => {
    const own = 120 + 1.5 * Math.sin(x / 9) * Math.sin(y / 7) + Math.sin(7919 * n + 13 * k);
    return [own, own, own];
  }));
  const plain = await turnsOn(walls, { texture: 0 });
  assert.ok(Object.keys(plain[0]).length >= 5, 'too few patches to judge by');
  console.log(`the most a patch turned with the noise: ${mostTurned(plain).toFixed(2)} degrees`);
  assert.ok(mostTurned(plain) <= 2, `a patch turned by ${mostTurned(plain).toFixed(1)} degrees`);
  // Stripes that run at 30 degrees, from none to strong ones.
  const along = Math.PI / 6;
  const stripes = (strong) => picture((x, y) => [1, 1, 1].map(() => 120 + strong * Math.sin((y * Math.cos(along) - x * Math.sin(along)) / 5)));
  const grown = await turnsOn(Array.from({ length: 41 }, (_, k) => stripes(1.5 * k)), { texture: 0 });
  const off = Math.max(...Object.values(grown.at(-1)).map((turn) => between(turn, 30)));
  console.log(`off strong stripes by ${off.toFixed(1)} degrees at most; the most between two steps ${mostTurned(grown).toFixed(1)}`);
  // A patch's own turn still pulls it by up to asin(0.4 / (2.2 * 0.45)) / 2, 12 degrees, where the grain is just sure.
  assert.ok(off < 14, `a patch lies ${off.toFixed(1)} degrees off strong stripes`);
  assert.ok(mostTurned(grown) < 45, `a patch jumped by ${mostTurned(grown).toFixed(1)} degrees as the stripes grew by a little`);
});

test('it covers at least 1.6 times what it did before FX-92, on a hillside and on moss', async () => {
  // The share of the frame's lower 55 percent that moves by more than 20 levels in some channel, over three moments. `before`
  // is what the module gave at 6787cdd, measured the same way (docs/reports/FX-92.md).
  const values = { ...DEFAULTS, size: 0.062, line: 0.0022, depth: 0, tone: 0.6, edge: 1.4, tint: 0.45, texture: 0.4 };
  for (const [name, before] of [['scenes/hillside.jpg', 0.209], ['photo.png', 0.099]]) {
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
      const instance = module.create(gpu, { width, height, seed: 7 });
      let moved = 0, all = 0;
      for (const seconds of [5, 14, 40]) {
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
    assert.ok(share >= 1.6 * before, `${name}: ${share.toFixed(3)}, against ${before} before`);
  }
});

test('the speed is steady: it takes no wave, and a fall leaves it as it was', () => {
  heldThroughAFall('surface-geometry', 'speed', [[0, 0.5], [1, 1.5]]);
});

test('no console errors while it was drawn', () => {
  assert.deepEqual(session.problems, []);
});
