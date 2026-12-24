// Colour cells (FX-97), a page prototype. Its own `apply` is called on pictures made here and on the page's two scenes.
//   1. at `cover` 0 with `live` 1 it hands the input on unchanged; a second is the same bytes from a new instance as from one
//      that drew other seconds first;
//   2. the busy half of a picture is taken before the plain half, by the busyness of `source` and not of `input`, and at 0.85
//      no part of the frame is left;
//   3. at `cover` 1 the coarse light is the scene's, on the hillside and in the room, and the frame is not white;
//   4. every hue is there, and neighbours are alike far more often than hues at random are, which is shown to fail;
//   5. a cell grows, and does not come whole; the middles have no lattice, beside the same cells planted with no scatter;
//   6. the cells keep to a scene that slides, turns or zooms, and a finer cut takes over by the zoom alone;
//   7. no part of the frame changes its light quickly, nor in the dark with a camera's grain;
//   8. a rim is as strong at 720 rows as at 360, and paler than its cell; one light all over a cell; no crease runs through a cell; no cell, family or patch has a twin; a line parts a cell that splits; cells have the sizes the
//      documents give, swell by about a fifth, and some part in two; one in five is of a far hue; the hues go round in 6
//      seconds; the light has a floor, swells above 0.85 and leaves some hue on white;
//   9. in a clip the page's own follow carries them; the DMT draft's entry stands where it should and rises as it should;
//  10. odd, upright and one-pixel frames are drawn; two seeds differ; `size`, `live` and `speed` do what they say.
// Luma is that of sRGB (0.2126, 0.7152, 0.0722). A pixel is taken where a channel differs from the input's by more than 30
// levels, which the dimming between the cells never reaches (it is held here too).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { serve, launch, openPage } from './support.mjs';
import { ready, pictureArgs, samePixels } from './pagetools.mjs';
import { cutOf, LEVELS, STEP } from '../effects/colour-cells.js';

const WIDTH = 640, HEIGHT = 360;
const STAY = { x: 0, y: 0, turn: 0, zoom: 1 };
const SQUARE = Math.round(0.02 * HEIGHT);
const SCENES = ['hillside', 'room'];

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
 * One instance draws each of `shots` in turn: { seconds, moved, picture, ...values }, `picture` a place in `pictures`. `swap` is a
 * list of [from, to] put into the text of the draw's shader, for what a test must see fail or has to know of a cell.
 */
async function draw(pictures, shots, { seed = 7, swap = [], source = null } = {}) {
  const list = Array.isArray(pictures) ? pictures : [pictures], { width, height } = list[0];
  const got = await session.page.evaluate(async ({ list, source, shots, seed, swap, width, height }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { default: module } = await import('./effects/colour-cells.js');
    const gpu = (window.cellsGpu ??= createGpu(document.createElement('canvas')));
    const swapped = Object.create(gpu, { program: { value: (key, body) => {
      if (key !== 'colour-cells' || !swap.length) return gpu.program(key, body);
      for (const [from, to] of swap) {
        if (!body.includes(from)) throw new Error(`the shader has no ${from}`);
        body = body.replace(from, to);
      }
      return gpu.program(`${key}/${JSON.stringify(swap)}`, body);
    } } });
    const bytesOf = (p) => Uint8Array.from(atob(p.base64), (c) => c.charCodeAt(0));
    const [input, came, output] = [0, 1, 2].map(() => gpu.acquire(width, height, 'rgba8'));
    if (source) gpu.upload(came, width, height, bytesOf(source));
    const instance = module.create(swapped, { width, height, seed });
    const out = shots.map(({ seconds = 3, moved, picture = 0, ...values }, index) => {
      gpu.upload(input, width, height, bytesOf(list[picture]));
      instance.apply({ input, source: source ? came : input, output, values: { cover: 1, size: 1, live: 0, speed: 1, ...values }, info: { index, seconds, ...(moved ? { moved } : {}) }, width, height });
      const rgba = gpu.readback(output);
      let text = '';
      for (let k = 0; k < rgba.length; k += 4) text += String.fromCharCode(rgba[k], rgba[k + 1], rgba[k + 2]);
      return btoa(text);
    });
    instance.dispose();
    for (const t of [input, came, output]) gpu.release(t);
    return out;
  }, { list: list.map(pictureArgs), source: source && pictureArgs(source), shots, seed, swap, width, height });
  return got.map((text) => ({ width, height, rgb: Buffer.from(text, 'base64') }));
}

const scenes = new Map();
/** One of the page's scenes, a tenth larger than the frame, seen through a shift of the scene in pixels and a turn. */
async function sceneOf(name, { x = 0, y = 0, turn = 0 } = {}) {
  const key = JSON.stringify([name, x, y, turn]);
  if (!scenes.has(key)) {
    const text = await session.page.evaluate(async ({ name, x, y, turn, width, height }) => {
      const image = new Image();
      image.src = `scenes/${name}.jpg`;
      await image.decode();
      const g = new OffscreenCanvas(width, height).getContext('2d'), k = 1.25 * Math.max(width / image.width, height / image.height);
      g.imageSmoothingQuality = 'high';
      g.translate(width / 2 + x, height / 2 + y);
      g.rotate(turn);
      g.drawImage(image, (-image.width * k) / 2, (-image.height * k) / 2, image.width * k, image.height * k);
      const { data } = g.getImageData(0, 0, width, height);
      let out = '';
      for (let i = 0; i < data.length; i += 4) out += String.fromCharCode(data[i], data[i + 1], data[i + 2]);
      return btoa(out);
    }, { name, x, y, turn, width: WIDTH, height: HEIGHT });
    scenes.set(key, { width: WIDTH, height: HEIGHT, rgb: Buffer.from(text, 'base64') });
  }
  return scenes.get(key);
}

function made(colourAt, width = WIDTH, height = HEIGHT) {
  const rgb = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) rgb.set(colourAt(x, y), (y * width + x) * 3);
  return { width, height, rgb };
}
const grey = (width, height, level = 120) => made(() => [level, level, level], width, height);
const noise = (x, y) => { let h = Math.imul(x + 1, 0x9E3779B1) ^ Math.imul(y + 1, 0x85EBCA77); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32; };
/** Blocks of 3 pixels, light and dark, on the side asked for, and an even grey on the other. */
const half = (left) => made((x, y) => { const v = x < WIDTH / 2 === left ? 50 + 150 * noise(Math.floor(x / 3), Math.floor(y / 3)) : 120; return [v, v, v]; });

const lumaOf = ({ rgb }) => Float32Array.from({ length: rgb.length / 3 }, (_, i) => (0.2126 * rgb[3 * i] + 0.7152 * rgb[3 * i + 1] + 0.0722 * rgb[3 * i + 2]) / 255);
function blurred(values, width, height, sigma) {
  const reach = Math.ceil(3 * sigma), kernel = Array.from({ length: 2 * reach + 1 }, (_, i) => Math.exp((-0.5 * (i - reach) ** 2) / sigma ** 2));
  const total = kernel.reduce((a, b) => a + b);
  const along = (from, w, h, step, other) => {
    const out = new Float32Array(from.length);
    for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) {
      let sum = 0;
      for (let i = -reach; i <= reach; i++) sum += kernel[i + reach] * from[Math.min(w - 1, Math.max(0, a + i)) * step + b * other];
      out[a * step + b * other] = sum / total;
    }
    return out;
  };
  return along(along(values, width, height, 1, width), height, width, width, 1);
}
function correlation(a, b) {
  const mean = (v) => v.reduce((x, y) => x + y, 0) / v.length, ma = mean(a), mb = mean(b);
  let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < a.length; i++) { ab += (a[i] - ma) * (b[i] - mb); aa += (a[i] - ma) ** 2; bb += (b[i] - mb) ** 2; }
  return ab / Math.sqrt(aa * bb);
}
const far = (a, b, i, j = i) => Math.max(Math.abs(a.rgb[3 * i] - b.rgb[3 * j]), Math.abs(a.rgb[3 * i + 1] - b.rgb[3 * j + 1]), Math.abs(a.rgb[3 * i + 2] - b.rgb[3 * j + 2]));
const takenOf = (got, input) => Uint8Array.from({ length: got.width * got.height }, (_, i) => Number(far(got, input, i) > 30));
/** The mean of `values` in each whole square of 0.02 of the height. */
function squares(values, width = WIDTH, height = HEIGHT) {
  const out = [];
  for (let y = 0; y + SQUARE <= height; y += SQUARE) for (let x = 0; x + SQUARE <= width; x += SQUARE) {
    let sum = 0;
    for (let j = 0; j < SQUARE; j++) for (let i = 0; i < SQUARE; i++) sum += values[(y + j) * width + x + i];
    out.push(sum / SQUARE ** 2);
  }
  return out;
}
/** A pixel's hue in turns, or null where it has hardly any. */
function hueAt({ rgb }, i) {
  const [r, g, b] = rgb.subarray(3 * i, 3 * i + 3), most = Math.max(r, g, b), range = most - Math.min(r, g, b);
  if (range < 20) return null;
  const h = most === r ? (g - b) / range : most === g ? 2 + (b - r) / range : 4 + (r - g) / range;
  return (h / 6 + 1) % 1;
}
const apart = (a, b) => { const d = Math.abs(a - b) % 1; return Math.min(d, 1 - d); };

/** In place of the picture: each cell's own number (g, b and seven bits of r), and in r's eighth bit whether a place is within 0.2
 *  of a step of its middle. */
const LABELS = ['return mix(under, colour, shown);', 'return vec3(((length(p - own.at) < 0.2 ? 128.0 : 0.0) + float((own.hash >> 16u) & 127u)) / 255.0, float(own.hash & 255u) / 255.0, float((own.hash >> 8u) & 255u) / 255.0);'];
const GAPS = ['if (grown <= 0.0) return under;', ''];
const labelOf = ({ rgb }, i) => ((rgb[3 * i] & 127) * 256 + rgb[3 * i + 1]) * 256 + rgb[3 * i + 2];
/** In place of the picture: one number from 0 to 1 (r), beside sixteen bits of each cell's own (g, b). */
const showing = (value) => [LABELS[0], `return vec3(clamp(${value}, 0.0, 1.0), float(own.hash & 255u) / 255.0, float((own.hash >> 8u) & 255u) / 255.0);`];
const isMiddle = ({ rgb }, i) => rgb[3 * i] > 127;

test('at cover 0 with live 1 the input\'s bytes', async () => {
  const input = await sceneOf('room');
  const [got] = await draw(input, [{ cover: 0, live: 1 }]);
  samePixels(got, input);
});

test('a second is the same bytes from a new instance as from one that drew others first', async () => {
  const input = await sceneOf('hillside'), moved = { x: 11.3, y: -4.2, turn: 0.03, zoom: 1.3 };
  const shot = { cover: 0.5, live: 1, seconds: 4.25, moved };
  const [fresh] = await draw(input, [shot]);
  const after = await draw(input, [{ cover: 1, live: 1, seconds: 1 }, { cover: 0.3, live: 1, seconds: 9, moved: { ...STAY, zoom: 2 } }, { cover: 0 }, shot]);
  samePixels(after[3], fresh);
});

test('the busy half is taken first, by the frame as it came in, and all of it at 0.85', async () => {
  for (const left of [true, false]) {
    const input = half(left);
    for (const [below, source] of [[input, null], [half(!left), input]]) {   // the second: what the effects before made is busy elsewhere
      const [some, all] = await draw(below, [{ cover: 0.35 }, { cover: 0.85 }], { source });
      const taken = takenOf(some, below);
      let busy = 0, whole = 0;
      taken.forEach((t, i) => { whole += t; if (i % WIDTH < WIDTH / 2 === left) busy += t; });
      assert.ok(whole > 0.1 * taken.length, `only ${whole} pixels are taken at 0.35`);
      assert.ok(busy >= 0.75 * whole, `${(busy / whole).toFixed(3)} of what is taken lies in the busy half`);
      const least = Math.min(...squares(takenOf(all, below)));
      assert.ok(least >= 0.5, `a square has ${least.toFixed(2)} of its pixels taken at 0.85`);
    }
  }
});

test('between the cells the scene is dimmed, by 30 levels at most', async () => {
  const input = grey(WIDTH, HEIGHT, 235);
  const shots = await draw(input, [0.2, 0.5, 0.7, 0.85].map((cover) => ({ cover })), { swap: [['colour = laid(colour, scene, uCut, uStep', 'if (false) colour = laid(colour, scene, uCut, uStep']] });
  const most = shots.map((got) => { let m = 0; for (let i = 0; i < WIDTH * HEIGHT; i++) m = Math.max(m, far(got, input, i)); return m; });
  assert.ok(Math.max(...most) <= 30, `dimmed by ${most}`);
  assert.ok(most[3] > 15, `dimmed by ${most}`);
});

test('at cover 1 the coarse light is the scene\'s, and the frame is not white', async () => {
  for (const name of SCENES) {
    const input = await sceneOf(name);
    const [got] = await draw(input, [{ cover: 1, live: 1 }]);
    const luma = lumaOf(got), sigma = 0.05 * HEIGHT;
    const r = correlation(blurred(luma, WIDTH, HEIGHT, sigma), blurred(lumaOf(input), WIDTH, HEIGHT, sigma));
    const high = [...luma].sort((a, b) => a - b)[Math.floor(0.95 * luma.length)];
    console.log(`${name}: correlation ${r.toFixed(3)}, 95th percentile of the luma ${high.toFixed(3)}`);
    assert.ok(r >= 0.85, `${name}: the light follows the scene's by ${r.toFixed(3)}`);
    assert.ok(high < 0.95, `${name}: the 95th percentile of the luma is ${high.toFixed(3)}`);
  }
});

/** The share of pairs of neighbouring cells whose hues are within 0.1, and the share of the frame of each of twelve sectors. */
async function huesOf(swap = []) {
  const input = grey(WIDTH, HEIGHT), values = { cover: 1, size: 2 };
  const [got] = await draw(input, [values], { swap }), [labels] = await draw(input, [values], { swap: [GAPS, LABELS] });
  const cells = new Map(), pairs = new Set(), sectors = new Array(12).fill(0);
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
    const i = y * WIDTH + x, label = labelOf(labels, i), hue = hueAt(got, i);
    if (hue !== null) sectors[Math.floor(hue * 12) % 12] += 1 / (WIDTH * HEIGHT);
    if (isMiddle(labels, i) && hue !== null) cells.set(label, hue);   // a cell's hue is that at its middle
    for (const j of [x + 1 < WIDTH ? i + 1 : i, y + 1 < HEIGHT ? i + WIDTH : i]) {
      const other = labelOf(labels, j);
      if (other !== label) pairs.add(label < other ? `${label},${other}` : `${other},${label}`);
    }
  }
  let near = 0, all = 0;
  for (const pair of pairs) {
    const [a, b] = pair.split(',').map((v) => cells.get(Number(v)));
    if (a === undefined || b === undefined) continue;
    all += 1;
    if (apart(a, b) < 0.1) near += 1;
  }
  return { near: near / all, all, sectors };
}
test('every hue is there, and neighbours share theirs in families', async () => {
  const { near, all, sectors } = await huesOf();
  console.log(`neighbours alike ${near.toFixed(3)} of ${all}; sectors ${sectors.map((s) => s.toFixed(3)).join(' ')}`);
  assert.ok(all > 1000, `${all} pairs`);
  assert.ok(near >= 0.33, `${near.toFixed(3)} of neighbours are alike`);
  assert.ok(Math.min(...sectors) >= 0.03, `a sector of hue holds ${Math.min(...sectors).toFixed(3)}`);
  const random = await huesOf([['familyOf(own.at, cut) + 0.07 * (a - 0.5)', 'fract(a * 57.0)']]);
  console.log(`hues at random: ${random.near.toFixed(3)}`);
  assert.ok(random.near < 0.33, `hues at random give ${random.near.toFixed(3)}, so this test would not see them`);
});

test('a cell grows from a point, and does not come whole', async () => {
  const input = grey(WIDTH, HEIGHT), size = 2, covers = Array.from({ length: 45 }, (_, i) => 0.41 + 0.01 * i);
  const shots = await draw(input, covers.map((cover) => ({ cover, size }))), [labels] = await draw(input, [{ size }], { swap: [GAPS, LABELS] });
  const area = new Map(), most = new Map(), middle = new Map();
  for (let i = 0; i < WIDTH * HEIGHT; i++) { const l = labelOf(labels, i); area.set(l, (area.get(l) ?? 0) + 1); }
  let first = null;
  for (const got of shots) {
    const now = new Map();
    takenOf(got, input).forEach((t, i) => { if (t) { const l = labelOf(labels, i); now.set(l, (now.get(l) ?? 0) + 1); } });
    first ??= now.size;
    for (const [l, n] of now) { const part = n / area.get(l); if (part >= 0.25 && part <= 0.75) middle.set(l, true); most.set(l, Math.max(most.get(l) ?? 0, part)); }
  }
  const cells = [...area].filter(([, n]) => n >= 20).map(([l]) => l), seen = cells.filter((l) => middle.has(l)).length / cells.length;
  console.log(`${cells.length} cells, ${seen.toFixed(3)} of them seen half grown`);
  assert.ok(cells.length > 500 && first < 0.2 * cells.length, `${cells.length} cells, ${first} there at the first step`);
  assert.ok(seen > 0.5, `${seen.toFixed(3)} of the cells are seen between a quarter and three quarters grown`);
});

test('the middles have no lattice', async () => {
  const peakOf = async (swap) => {
    const size = 2, step = STEP * size * HEIGHT, sums = new Map();
    const [labels] = await draw(grey(WIDTH, HEIGHT), [{ size }], { swap: [GAPS, LABELS, ...swap] });
    for (let i = 0; i < WIDTH * HEIGHT; i++) if (isMiddle(labels, i)) {
      const l = labelOf(labels, i), s = sums.get(l) ?? [0, 0, 0];
      sums.set(l, [s[0] + (i % WIDTH), s[1] + Math.floor(i / WIDTH), s[2] + 1]);
    }
    const at = [...sums.values()].map(([x, y, n]) => [x / n / step, y / n / step]);
    let peak = 0;   // the order of the middles over every wave from 0.7 to 1.4 to a step
    for (let v = 0; v <= 1.4; v += 0.015) for (let u = -1.4; u <= 1.4; u += 0.015) {
      const f = Math.hypot(u, v);
      if (f < 0.7 || f > 1.4) continue;
      let c = 0, s = 0;
      for (const [x, y] of at) { const w = 2 * Math.PI * (u * x + v * y); c += Math.cos(w); s += Math.sin(w); }
      peak = Math.max(peak, Math.hypot(c, s) / at.length);
    }
    return { peak, count: at.length };
  };
  const [own, planted] = [await peakOf([]), await peakOf([['SCATTER = 0.95', 'SCATTER = 0.0']])];
  console.log(`peak ${own.peak.toFixed(3)} of ${own.count} middles, ${planted.peak.toFixed(3)} of ${planted.count} with no scatter`);
  assert.ok(planted.peak > 0.3, 'planted on a lattice the middles should show one');
  assert.ok(own.peak < 0.5 * planted.peak, `the middles' order peaks at ${own.peak.toFixed(3)}, planted ${planted.peak.toFixed(3)}`);
});

/** The mean difference in levels between `later` and `first` carried by a map from a pixel of the later to one of the first, both
 *  softened a little, over pixels that lie `edge` inside both. */
function carriedApart(first, later, back, edge = 30) {
  const soft = (p) => [0, 1, 2].map((c) => blurred(Float32Array.from({ length: WIDTH * HEIGHT }, (_, i) => p.rgb[3 * i + c]), WIDTH, HEIGHT, 1));
  const a = soft(first), b = soft(later);
  let sum = 0, n = 0;
  for (let y = edge; y < HEIGHT - edge; y += 2) for (let x = edge; x < WIDTH - edge; x += 2) {
    const [u, v] = back(x + 0.5, y + 0.5).map((k) => k - 0.5);
    if (u < edge || v < edge || u > WIDTH - 1 - edge || v > HEIGHT - 1 - edge) continue;
    const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
    for (let c = 0; c < 3; c++) {
      const at = (p, q) => a[c][(j + q) * WIDTH + i + p];
      sum += Math.abs((1 - g) * ((1 - f) * at(0, 0) + f * at(1, 0)) + g * ((1 - f) * at(0, 1) + f * at(1, 1)) - b[c][y * WIDTH + x]);
      n += 1;
    }
  }
  return sum / n;
}

test('the cells keep to a scene that slides', async () => {
  const x = 0.1 * HEIGHT, pictures = [await sceneOf('hillside'), await sceneOf('hillside', { x })];
  for (const cover of [0.4, 1]) {
    const [first, with_, without] = await draw(pictures, [{ cover, live: 1 }, { cover, live: 1, picture: 1, moved: { ...STAY, x } }, { cover, live: 1, picture: 1, moved: STAY }]);
    const back = (u, v) => [u - x, v];
    const [kept, lost] = [carriedApart(first, with_, back), carriedApart(first, without, back)];
    console.log(`slid at ${cover}: ${kept.toFixed(2)} levels off, ${lost.toFixed(2)} with no move told`);
    assert.ok(kept < 1.5, `at ${cover} the cells are ${kept.toFixed(2)} levels from where the scene took them`);
    assert.ok(lost > 10, `at ${cover} with no move told they are only ${lost.toFixed(2)} off`);
  }
});

test('and to one that turns', async () => {
  const turn = (5 * Math.PI) / 180, pictures = [await sceneOf('room'), await sceneOf('room', { turn })];
  const [first, with_, without] = await draw(pictures, [{}, { picture: 1, moved: { ...STAY, turn } }, { picture: 1, moved: STAY }]);
  const back = (u, v) => { const p = u - WIDTH / 2, q = v - HEIGHT / 2; return [WIDTH / 2 + Math.cos(turn) * p + Math.sin(turn) * q, HEIGHT / 2 - Math.sin(turn) * p + Math.cos(turn) * q]; };
  const [kept, lost] = [carriedApart(first, with_, back), carriedApart(first, without, back)];
  console.log(`turned: ${kept.toFixed(2)} levels off, ${lost.toFixed(2)} with no turn told`);
  assert.ok(kept < 9 && kept < 0.3 * lost, `${kept.toFixed(2)} levels from where the turn took them, ${lost.toFixed(2)} with none told`);
});

test('and to one that zooms, until a finer cut takes over', async () => {
  const input = grey(WIDTH, HEIGHT), zoom = 1.12;
  const [first, zoomed, near, fine] = await draw(input, [{}, { moved: { ...STAY, zoom } }, { moved: { ...STAY, zoom: LEVELS * (1 - 1e-5) } }, { moved: { ...STAY, zoom: LEVELS * (1 + 1e-5) } }]);
  const back = (u, v) => [WIDTH / 2 + (u - WIDTH / 2) / zoom, HEIGHT / 2 + (v - HEIGHT / 2) / zoom];
  const [kept, lost] = [carriedApart(first, zoomed, back), carriedApart(first, zoomed, (u, v) => [u, v])];
  console.log(`zoomed: ${kept.toFixed(2)} levels off, ${lost.toFixed(2)} beside the frame not zoomed`);
  assert.ok(kept < 0.4 * lost, `${kept.toFixed(2)} levels from where the zoom took them, ${lost.toFixed(2)} beside the frame not zoomed`);
  const step = carriedApart(near, fine, (u, v) => [u, v]);
  console.log(`from one cut to the next: ${step.toFixed(3)} levels`);
  assert.ok(step < 0.5, 'the picture steps where one cut gives way to the next');
  assert.deepEqual(cutOf(1), { cut: 0, next: 0 });
  // Through every zoom the cuts change a little at a time: the share of the finer never steps, nor the size of what is seen.
  let last = cutOf(0.5);
  for (let z = 0.5; z < 4; z *= 1.002) {
    const now = cutOf(z), full = ({ cut, next }) => cut + next;
    assert.ok(Math.abs(full(now) - full(last)) < 0.03, `the cut steps at a zoom of ${z.toFixed(3)}`);
    last = now;
  }
  const steps = await draw(input, Array.from({ length: 21 }, (_, i) => ({ moved: { ...STAY, zoom: LEVELS ** (0.25 + 0.025 * i) } })));
  for (const got of steps) assert.ok(Math.min(...squares(takenOf(got, input))) >= 0.5, 'the scene shows through while one cut gives way to the next');
});

test('one cut gives way to the next patch by patch, not over the whole frame at once', async () => {
  const [got] = await draw(grey(WIDTH, HEIGHT), [{ moved: { ...STAY, zoom: LEVELS ** 0.42 } }], { swap: [showing('float(cut - uCut)')] });
  const side = 24, parts = [];   // squares of a fifteenth of the height
  for (let y = 0; y + side <= HEIGHT; y += side) for (let x = 0; x + side <= WIDTH; x += side) {
    let sum = 0;
    for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) sum += got.rgb[3 * ((y + j) * WIDTH + x + i)] / 255;
    parts.push(sum / side ** 2);
  }
  const [few, most] = [parts.filter((v) => v < 0.25).length / parts.length, parts.filter((v) => v > 0.75).length / parts.length];
  console.log(`part way from one cut to the next ${few.toFixed(2)} of the frame is still the first and ${most.toFixed(2)} the second`);
  assert.ok(few > 0.1 && most > 0.1, `${few.toFixed(2)} and ${most.toFixed(2)}`);
});

test('no part of the frame changes its light quickly', async () => {
  const room = await sceneOf('room'), over = [];
  for (const [name, pictures, cover, size, seed = 7] of [['room', [room], 0.45, 1], ['room', [room], 1, 1], ['room', [room], 0.45, 1.25], ['room', [room], 1, 1.25]]) {
    const count = 13;
    const shots = await draw(pictures, Array.from({ length: count }, (_, i) => ({ cover, size, live: 1, seconds: 5 + i / 12, picture: i % pictures.length })), { seed });
    const light = shots.map((got) => squares(lumaOf(got)));
    let most = 0, moved = 0;
    for (let i = 1; i < light.length; i++) light[i].forEach((v, k) => { most = Math.max(most, Math.abs(v - light[i - 1][k])); });
    for (let i = 0; i < WIDTH * HEIGHT; i++) moved += far(shots[0], shots[count - 1], i) / (WIDTH * HEIGHT);
    console.log(`${name} at ${cover}, size ${size}, seed ${seed}: the most a square changes in a twelfth of a second is ${most.toFixed(3)}; ${moved.toFixed(1)} levels from first to last`);
    if (most > 0.1) over.push(`${name} at ${cover}, size ${size}, seed ${seed}: a square changes by ${most.toFixed(3)} between two frames`);
    assert.ok(moved > 5, 'the cells do not live');
  }
  assert.deepEqual(over, []);
});

test('in the dark a camera\'s grain makes no cells come and go', async () => {
  const draft = JSON.parse(fs.readFileSync(new URL('../profiles/dmt-draft.json', import.meta.url), 'utf8')), at = draft.effects.findIndex((e) => e.effect === 'colour-cells');
  // Normal grain, new in every frame at 24 a second, on an even dark and on the room at a quarter of its light.
  const cases = [[640, 360, 'flat', 2, 3], [640, 360, 'flat', 4, 3], [640, 360, 'flat', 6, 10], [640, 360, 'room', 3, 4], [640, 360, 'room', 6, 10], [1280, 720, 'flat', 6, 3], [1280, 720, 'room', 6, 3]];
  const got = await session.page.evaluate(async ({ cases, draft, at }) => {
    const { createGpu } = await import('./lib/gpu.js'), { default: module } = await import('./effects/colour-cells.js');
    const gpu = (window.cellsGpu ??= createGpu(document.createElement('canvas'))), image = new Image();
    image.src = 'scenes/room.jpg';
    await image.decode();
    let state = 1;
    const random = () => { state = (state + 0x6D2B79F5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
    const covers = [0.5, 0.54, 0.57].map((level) => window.sensorium.values(draft, level)[at].cover), out = [];
    for (const [w, h, what, spread, frames] of cases) {
      const g = new OffscreenCanvas(w, h).getContext('2d'), k = Math.max(w / image.width, h / image.height);
      g.drawImage(image, (w - image.width * k) / 2, (h - image.height * k) / 2, image.width * k, image.height * k);
      const photo = g.getImageData(0, 0, w, h).data, side = Math.round(0.02 * h);
      const clip = Array.from({ length: frames }, () => { const px = new Uint8ClampedArray(w * h * 4).fill(255); for (let j = 0; j < px.length; j += 4) { const n = spread * Math.sqrt(-2 * Math.log(random() + 1e-9)) * Math.cos(2 * Math.PI * random()); for (let c = 0; c < 3; c++) px[j + c] = (what === 'flat' ? 20 : photo[j + c] / 4) + n; } return new Uint8Array(px.buffer); });
      const [input, output] = [0, 1].map(() => gpu.acquire(w, h, 'rgba8'));
      out.push(covers.map((cover) => {
        const instance = module.create(gpu, { width: w, height: h, seed: 7 });
        let last = null, most = 0, taken = 0;
        clip.forEach((data, f) => {
          gpu.upload(input, w, h, data);
          instance.apply({ input, output, values: { cover, size: 1, live: 1, speed: 1 }, info: { index: f, seconds: 5 + f / 24 }, width: w, height: h });
          const px = gpu.readback(output), now = [];
          for (let y = 0; y + side <= h; y += side) for (let x = 0; x + side <= w; x += side) { let sum = 0; for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) { const q = ((y + j) * w + x + i) * 4; sum += 0.2126 * px[q] + 0.7152 * px[q + 1] + 0.0722 * px[q + 2]; } now.push(sum / side ** 2 / 255); }
          if (f === 0) for (let q = 0; q < px.length; q += 4) if (Math.max(Math.abs(px[q] - data[q]), Math.abs(px[q + 1] - data[q + 1]), Math.abs(px[q + 2] - data[q + 2])) > 30) taken += 4 / px.length;
          if (last) now.forEach((v, i) => { most = Math.max(most, Math.abs(v - last[i])); });
          last = now;
        });
        instance.dispose();
        return { most, taken };
      }));
      for (const t of [input, output]) gpu.release(t);
    }
    return out;
  }, { cases, draft, at });
  const over = [];
  cases.forEach(([, h, what, spread], i) => {
    console.log(`${what} at ${h} rows, grain of ${spread}: ${got[i].map((v) => v.most.toFixed(3)).join(' ')} at 0.50, 0.54 and 0.57; ${got[i].map((v) => v.taken.toFixed(2)).join(' ')} taken`);
    const most = Math.max(...got[i].map((v) => v.most));   // the order allows 0.1; a few frames see less than a long clip holds
    if (most > 0.085) over.push(`${what} at ${h} rows, grain of ${spread}: ${most.toFixed(3)}`);
    if (what === 'flat' && got[i][0].taken > 0.001) over.push(`an even dark with grain of ${spread} is taken for busy at 0.50: ${got[i][0].taken.toFixed(3)}`);
  });
  assert.deepEqual(over, []);
});

test('a rim is as strong at 720 rows as at 360', async () => {
  const shares = [];
  for (const [w, h] of [[640, 360], [1280, 720]]) {
    const [got] = await draw(grey(w, h), [{}], { swap: [showing('0.8 * mix(glow * lit, rim, shown)')] });
    let strong = 0;
    for (let i = 0; i < w * h; i++) if (got.rgb[3 * i] > 0.3 * 255) strong += 1 / (w * h);
    shares.push(strong);
  }
  console.log(`rim stronger than 0.3: ${shares.map((v) => v.toFixed(4)).join(' at 360 rows, ')} at 720`);
  assert.ok(shares[0] > 0.002 && Math.max(...shares) < 1.5 * Math.min(...shares), `the rims fill ${shares.map((v) => v.toFixed(4)).join(' and ')} of the frame`);
  assert.ok(Math.max(...shares) < 0.2, 'the rims close into a net');
});

test('no crease runs through a cell', async () => {
  const w = 1280, h = 720, input = grey(w, h), [got] = await draw(input, [{}]), [deep] = await draw(input, [{}], { swap: [showing('inside')] });
  // A step of over 8 levels beyond those before and after it, between two places well inside one cell, past its rim. (The shading
  // of a small cell is steep all along, so a step alone says nothing.)
  let creases = 0;
  const inside = (i, j) => deep.rgb[3 * i] > 0.3 * 255 && deep.rgb[3 * i + 1] === deep.rgb[3 * j + 1] && deep.rgb[3 * i + 2] === deep.rgb[3 * j + 2];
  for (let y = 1; y < h - 2; y++) for (let x = 1; x < w - 2; x++) {
    const i = y * w + x;
    for (const k of [1, w]) if ([i - k, i, i + k, i + 2 * k].every((j) => inside(j, i)) && far(got, got, i, i + k) > 8 + Math.max(far(got, got, i - k, i), far(got, got, i + k, i + 2 * k))) creases += 1;
  }
  console.log(`${creases} steps inside a cell`);
  assert.ok(creases < 4000, `${creases} steps inside a cell`);
});

test('the rim is a thin line paler and less saturated than its cell', async () => {
  const input = grey(1280, 720), at = [{}], [got] = await draw(input, at), [bare] = await draw(input, at, { swap: [['0.8 * rim);', '0.0);']] }), [rims] = await draw(input, at, { swap: [showing('0.8 * rim * shown')] });
  const light = lumaOf(got), under = lumaOf(bare), range = ({ rgb }, i) => Math.max(rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2]) - Math.min(rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2]);
  let all = 0, paler = 0, less = 0, same = 0;
  for (let i = 0; i < 1280 * 720; i++) if (rims.rgb[3 * i] > 0.3 * 255) {
    all += 1;
    if (light[i] > under[i] + 0.02) paler += 1;
    if (range(got, i) < 0.75 * range(bare, i)) less += 1;
  }
  for (let i = 0; i < 1280 * 720; i++) if (rims.rgb[3 * i] === 0 && far(got, bare, i) <= 1) same += 1;
  console.log(`of ${all} pixels of rim ${(paler / all).toFixed(3)} are lighter than the cell and ${(less / all).toFixed(3)} less saturated by a quarter`);
  assert.ok(all > 0.01 * 1280 * 720 && all < 0.15 * 1280 * 720, `the rims are ${all} pixels`);
  assert.ok(paler > 0.95 * all, `${paler} of ${all} pixels of rim are lighter than their cell`);
  assert.ok(less > 0.9 * all, `${less} of ${all} pixels of rim are less saturated than their cell`);
  assert.ok(same > 0.4 * 1280 * 720, 'most of a cell has no rim');
});

test('a cell has one light all over, that under its middle', async () => {
  const input = made((x) => { const v = Math.round((255 * x) / WIDTH); return [v, v, v]; }), values = { size: 2 };
  const [light] = await draw(input, [values], { swap: [showing('at.r')] }), [labels] = await draw(input, [values], { swap: [GAPS, LABELS] }), seen = new Map();
  for (let i = 0; i < WIDTH * HEIGHT; i++) {
    const l = labelOf(labels, i), v = light.rgb[3 * i], [a, b] = seen.get(l) ?? [255, 0];
    seen.set(l, [Math.min(a, v), Math.max(b, v)]);
  }
  const uneven = [...seen.values()].filter(([a, b]) => b - a > 1).length;
  assert.ok(seen.size > 1000 && uneven === 0, `${uneven} of ${seen.size} cells have more than one light`);
});

test('neither the families nor the patches have a twin across the middle', async () => {
  const size = 0.5, step = STEP * size * HEIGHT, values = { size, speed: 0 };
  const [hues] = await draw(grey(WIDTH, HEIGHT), [values], { swap: [showing('fract(familyOf(p, cut))')] });
  const [noises] = await draw(grey(WIDTH, HEIGHT), [values], { swap: [showing('orderAt(gl_FragCoord.xy).b')] });
  const read = (picture, u, v) => { const x = Math.floor(WIDTH / 2 + u * step), y = Math.floor(HEIGHT / 2 + v * step); return x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT ? null : picture.rgb[3 * (y * WIDTH + x)] / 255; };
  // A family's hue leaves out what it gains with its place (0.11 and 0.05 a family), so that twins would give the same number.
  let alike = 0, pairs = 0;
  const a = [], b = [];
  for (let j = 1; j < 40; j += 2) for (let i = -61; i < 62; i += 2) {
    const [p, q] = [read(hues, 5 * (i + 0.5), 5 * (j + 0.5)), read(hues, 5 * (-i + 0.5), 5 * (-j + 0.5))];
    if (p !== null && q !== null) { pairs += 1; if (apart(p + 0.11 * i + 0.05 * j + 100, q - 0.11 * i - 0.05 * j + 100) < 0.02) alike += 1; }
    const [n, m] = [read(noises, 9 * i, 9 * j), read(noises, -9 * i, -9 * j)];
    if (n !== null && m !== null) { a.push(n); b.push(m); }
  }
  const r = correlation(a, b);
  console.log(`${alike} of ${pairs} families and their mirror are alike; the patches and theirs correlate at ${r.toFixed(2)} over ${a.length}`);
  assert.ok(pairs > 100 && alike < 0.15 * pairs, `${alike} of ${pairs} families have a twin`);
  assert.ok(a.length > 60 && Math.abs(r) < 0.4, `the patches follow their mirror at ${r.toFixed(2)}`);
});

test('a line comes between the halves of a cell that parts', async () => {
  const input = grey(WIDTH, HEIGHT), at = [{ size: 2, live: 1, seconds: 1 }], [got] = await draw(input, at), [bare] = await draw(input, at, { swap: [['if (apart > 0.0) rim =', 'if (false) rim =']] });
  const [halves] = await draw(input, at, { swap: [GAPS, showing('apart * 2.0')] });
  let inside = 0, outside = 0;
  for (let i = 0; i < WIDTH * HEIGHT; i++) if (far(got, bare, i) > 12) { if (halves.rgb[3 * i] > 0) inside += 1; else outside += 1; }
  assert.ok(inside > 300 && outside === 0, `${inside} pixels of seam, and ${outside} outside the cells that part`);
});

/** The pixels of each cell that lies whole in the frame. */
function areasOf(labels, { width, height } = labels) {
  const area = new Map(), cut = new Set();
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const l = labelOf(labels, y * width + x);
    area.set(l, (area.get(l) ?? 0) + 1);
    if (x === 0 || y === 0 || x === width - 1 || y === height - 1) cut.add(l);
  }
  for (const l of cut) area.delete(l);
  return area;
}
const share = (sorted, q) => sorted[Math.floor(q * (sorted.length - 1))];

test('no cell has a twin elsewhere in the frame', async () => {
  const [labels] = await draw(grey(WIDTH, HEIGHT), [{ size: 2 }], { swap: [GAPS, LABELS] }), at = new Map();
  for (let i = 0; i < WIDTH * HEIGHT; i++) if (isMiddle(labels, i)) {
    const l = labelOf(labels, i), box = at.get(l) ?? [WIDTH, 0];
    at.set(l, [Math.min(box[0], i % WIDTH), Math.max(box[1], i % WIDTH)]);
  }
  const twins = [...at.values()].filter(([a, b]) => b - a > 20).length;
  console.log(`${twins} of ${at.size} cells have a twin`);
  assert.ok(twins <= 0.005 * at.size, `${twins} of ${at.size} cells have a twin`);
});

test('the cells have the sizes the documents give', async () => {
  const [labels] = await draw(grey(1280, 720), [{}], { swap: [GAPS, LABELS] });
  const across = [...areasOf(labels).values()].map((n) => (2 * Math.sqrt(n / Math.PI)) / 720).sort((a, b) => a - b);
  const [low, median, high] = [0.05, 0.5, 0.95].map((q) => share(across, q));
  console.log(`${across.length} cells, across: 5th percentile ${low.toFixed(4)}, median ${median.toFixed(4)}, 95th ${high.toFixed(4)} of the height`);
  assert.ok(median > 0.008 && median < 0.011, `the median cell is ${median.toFixed(4)} across`);
  assert.ok(high > 0.018 && high < 0.026, `the 95th percentile is ${high.toFixed(4)}`);
});

test('cells swell by about a fifth, and some part in two', async () => {
  const input = grey(WIDTH, HEIGHT), seconds = [1, 1.7, 2.4, 3.1, 3.8, 4.5, 5.2, 5.9];
  const values = { size: 2 }, shots = [{ ...values, live: 0 }, ...seconds.map((s) => ({ ...values, live: 1, seconds: s }))];
  const areas = (await draw(input, shots, { swap: [GAPS, LABELS] })).map((got) => areasOf(got));
  const changes = [];
  for (const [l, n] of areas[0]) if (n > 60) {
    const over = areas.slice(1).map((a) => a.get(l)).filter((v) => v !== undefined);
    if (over.length === seconds.length) changes.push((Math.max(...over) - Math.min(...over)) / 2 / n);
  }
  changes.sort((a, b) => a - b);
  console.log(`a larger cell's area goes up and down by: median ${share(changes, 0.5).toFixed(3)}, 90th percentile ${share(changes, 0.9).toFixed(3)}`);
  assert.ok(share(changes, 0.5) > 0.08 && share(changes, 0.5) < 0.22, `the median cell changes by ${share(changes, 0.5).toFixed(3)}`);
  assert.ok(share(changes, 0.9) < 0.4, `a tenth of the cells change by more than ${share(changes, 0.9).toFixed(3)}`);
  const parted = (await draw(input, shots, { swap: [GAPS, showing('apart * 2.0')] })).map((got) => { const open = new Set(); for (let i = 0; i < WIDTH * HEIGHT; i++) if (got.rgb[3 * i] > 128) open.add(got.rgb[3 * i + 1] * 256 + got.rgb[3 * i + 2]); return open.size; });
  console.log(`cells parted: ${parted.join(' ')} of ${areas[0].size}`);
  assert.equal(parted[0], 0, 'with `live` at 0 no cell parts');
  assert.ok(Math.min(...parted.slice(1)) >= 5 && Math.max(...parted) < 0.1 * areas[0].size, `${parted} cells have parted`);
});

test('about one cell in five is of a hue far from its family\'s', async () => {
  const input = grey(WIDTH, HEIGHT), values = { size: 2 };
  const [got] = await draw(input, [values]), [plain] = await draw(input, [values], { swap: [['hue += 0.3 + 2.0 * b;', ';']] }), [labels] = await draw(input, [values], { swap: [GAPS, LABELS] });
  const off = new Map();
  for (let i = 0; i < WIDTH * HEIGHT; i++) if (isMiddle(labels, i)) off.set(labelOf(labels, i), apart(hueAt(got, i) ?? 0, hueAt(plain, i) ?? 0) > 0.2);
  const part = [...off.values()].filter(Boolean).length / off.size;
  assert.ok(part > 0.15 && part < 0.25, `${part.toFixed(3)} of the cells are of a far hue`);
});

test('the hues go round once in 6 seconds', async () => {
  const [a, b, c] = await draw(grey(WIDTH, HEIGHT), [{ seconds: 0 }, { seconds: 3 }, { seconds: 6 }]);
  samePixels(a, c, 'after 6 seconds the hues are not back');
  let opposite = 0, all = 0;
  for (let i = 0; i < WIDTH * HEIGHT; i++) { const [p, q] = [hueAt(a, i), hueAt(b, i)]; if (p !== null && q !== null) { all += 1; if (apart(p, q) > 0.4) opposite += 1; } }
  assert.ok(opposite > 0.75 * all, `after 3 seconds ${(opposite / all).toFixed(2)} of the frame is of the opposite hue`);
});

test('the light has a floor, swells above 0.85, and leaves some hue on white', async () => {
  const mean = (got) => { const l = lumaOf(got); return l.reduce((x, y) => x + y, 0) / l.length; };
  const [black, blackFull] = (await draw(grey(WIDTH, HEIGHT, 0), [{ cover: 0.85 }, { cover: 1 }])).map(mean);
  console.log(`on black the light is ${black.toFixed(3)} at 0.85 and ${blackFull.toFixed(3)} at 1`);
  assert.ok(black > 0.17 && black < 0.26, `on black the light is ${black.toFixed(3)}`);
  const [before, full] = (await draw(await sceneOf('room'), [{ cover: 0.85 }, { cover: 1 }])).map(mean);
  assert.ok(full > before + 0.02, `the light goes from ${before.toFixed(3)} to ${full.toFixed(3)}`);
  const [white] = await draw(grey(WIDTH, HEIGHT, 255), [{}]);
  let blank = 0;
  for (let i = 0; i < WIDTH * HEIGHT; i++) if (Math.min(...white.rgb.subarray(3 * i, 3 * i + 3)) >= 254) blank += 1 / (WIDTH * HEIGHT);
  assert.ok(blank < 0.001, `${blank.toFixed(4)} of the frame is white with no hue`);
});

test('in a clip the page\'s own follow carries the cells', async () => {
  const step = 5, frames = 7, pictures = [];   // not a whole number of the small copy's pixels, which would be the best case
  for (let i = 0; i <= frames; i++) pictures.push(await sceneOf('hillside', { x: step * i }));
  const got = await session.page.evaluate(async ({ pictures, width, height }) => {
    const curves = { cover: [[0, 0], [1, 1]], speed: [[0, 0]] };
    const profile = { format: 1, name: 'cells-slide', class: 'test', about: 'For a test.', effects: [{ effect: 'colour-cells', standing: 'guessed', source: 'For a test.', params: curves }] };
    const clip = window.sensorium.clip(profile, { seeds: [7], allowFlicker: true });
    const out = pictures.map((p, i) => clip.frame(new ImageData(Uint8ClampedArray.from(atob(p.base64), (c) => c.charCodeAt(0)), width, height), 1, {}, { seconds: i / 24 }));
    clip.dispose();
    return [out[0], out.at(-1)].map(({ data }) => { let t = ''; for (let i = 0; i < data.length; i += 4) t += String.fromCharCode(data[i], data[i + 1], data[i + 2]); return btoa(t); });
  }, { pictures: pictures.map(pictureArgs), width: WIDTH, height: HEIGHT });
  const [first, last] = got.map((text) => ({ width: WIDTH, height: HEIGHT, rgb: Buffer.from(text, 'base64') }));
  const [kept, stayed] = [carriedApart(first, last, (u, v) => [u - step * frames, v]), carriedApart(first, last, (u, v) => [u, v])];
  console.log(`through the page's follow: ${kept.toFixed(2)} levels from where the scene went, ${stayed.toFixed(2)} from where they were`);
  assert.ok(kept < 0.05 * stayed, `${kept.toFixed(2)} levels from where the scene went, ${stayed.toFixed(2)} from where they were`);
});

test('the DMT draft has them after the transformations, from 0.46 to 0.6', async () => {
  const draft = JSON.parse(fs.readFileSync(new URL('../profiles/dmt-draft.json', import.meta.url), 'utf8')), order = draft.effects.map((e) => e.effect), at = order.indexOf('colour-cells');
  assert.ok(at > order.indexOf('transformations') && at < order.indexOf('visual-noise') && at < order.indexOf('tunnel'), order.join(' '));
  const covers = await session.page.evaluate(({ draft, at }) => [0, 1, 2, 3, 4, 5, 6].map((version) => [0.46, 0.48, 0.6, 1].map((level) => window.sensorium.values(draft, level, 0, null, { version })[at].cover)), { draft, at });
  for (const [v, [none, some, all, top]] of covers.entries()) {
    assert.equal(none, 0, `version ${v} has cells at 0.46`);
    assert.ok(some > 0, `version ${v} has no cells at 0.48`);
    assert.ok(all >= 0.85 - 1e-9 && top >= 0.85 - 1e-9, `version ${v} does not take the whole frame: ${all} at 0.6, ${top} at 1`);
  }
});

test('odd, upright and one-pixel frames are drawn', async () => {
  for (const [w, h] of [[1, 1], [1, 40], [40, 1], [33, 57], [180, 320], [321, 181]]) {
    const [got] = await draw(grey(w, h), [{ cover: 1, live: 1, moved: { x: 1.5, y: 0, turn: 0.1, zoom: 1.4 } }]);
    assert.equal(got.rgb.length, w * h * 3);
  }
});

test('two seeds take other places and cut other cells; size, live and speed do what they say', async () => {
  const input = await sceneOf('hillside'), plain = grey(WIDTH, HEIGHT);
  const [a, b] = [await draw(input, [{ cover: 0.35 }], { seed: 1 }), await draw(input, [{ cover: 0.35 }], { seed: 2 })].map(([got]) => takenOf(got, input));
  let both = 0, either = 0;
  a.forEach((t, i) => { both += t & b[i]; either += t | b[i]; });
  assert.ok(both / either < 0.8, `the places two seeds take are ${(both / either).toFixed(2)} the same`);
  const bordersOf = async (values, seed) => {
    const [labels] = await draw(plain, [values], { seed, swap: [GAPS, LABELS] }), out = new Uint8Array(WIDTH * HEIGHT);
    for (let i = 0; i < out.length - 1; i++) out[i] = Number(labelOf(labels, i) !== labelOf(labels, i + 1));
    return out;
  };
  const count = (v) => v.reduce((x, y) => x + y, 0);
  const [one, two, large] = [await bordersOf({}, 1), await bordersOf({}, 2), await bordersOf({ size: 2 }, 1)];
  assert.ok(one.reduce((sum, v, i) => sum + (v & two[i]), 0) < 0.5 * count(one), 'two seeds cut the same cells');
  const ratio = count(one) / count(large);
  assert.ok(ratio > 1.6 && ratio < 2.4, `cells twice the size have ${ratio.toFixed(2)} times fewer borders across`);
  const still = { live: 0, speed: 0 };
  const [p, q, r, s] = await draw(plain, [{ ...still, seconds: 1 }, { ...still, seconds: 3 }, { live: 1, speed: 1, seconds: 2 }, { live: 1, speed: 2, seconds: 1 }]);
  samePixels(p, q, 'at speed 0 nothing moves');
  samePixels(r, s, 'twice the speed is twice the seconds');
  assert.ok(carriedApart(p, (await draw(plain, [{ live: 1, speed: 0, seconds: 1 }]))[0], (u, v) => [u, v]) > 3, '`live` changes nothing');
});
