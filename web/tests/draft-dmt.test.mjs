// The DMT draft in the page, rebuilt on its arc by DR-05. It names two page prototypes (geometry, FX-36, and
// transformations, FX-37), which the Python does not draw, so it is no longer held to the Python render. What is held
// instead: drafttools.mjs's tests (it can be chosen and is drawn at 1); intensity 0 is each test picture unchanged; each
// stage changes the picture; geometry with FX-42's wheel and being at 0 draws the pixels it drew before them
// (geometry-before.mjs, the module as DR-05 left it), so no other profile moves; and FX-42's being is the same left and
// right, is repeatable, never holds still, shows more fine detail with more levels, and changes its look only at a change.
// FX-43's flat honeycomb: at 0 it draws today's pixels; at 1 its cells are one size, come whole, come first over fine
// detail at `rooted`, turn white one by one at `piecemeal`, and come from the seed.
// Nothing here is shown to a person.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): A spiral hall whose
// arms are not a multiple of 3 keeps each arm's colour across the line where the angle wraps (2026-12-06: the
// colours one row above and one below the middle row are no further apart left of the centre than right; without the
// mend 0.412 against 0.080, and it failed).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { pageRender, ready, compare, samePixels, differentPixels, pictureArgs } from './pagetools.mjs';
import { draftTests } from './drafttools.mjs';
import { placeAt, placesOf, staysOf, stayValues, worldOf, stayCountOf, changeKind, WHOS } from '../effects/geometry.js';
import { versionSeed } from '../lib/seed.js';
import { parseProfile, versioned, settledValues, courseDark, courseInfo } from '../lib/profile.js';
import { prototypeEntries } from '../lib/prototypes.js';
import modules from '../effects/index.js';

/** FX-49: geometry's place in the draft's list, which its version seed is made from. */
const GEOMETRY_PLACE = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/dmt-draft.json'), 'utf8')).effects.findIndex((use) => use.effect === 'geometry');

draftTests('dmt-draft');

const PROFILE = path.join(ROOT, 'web/profiles/dmt-draft.json');
const profile = JSON.parse(fs.readFileSync(PROFILE, 'utf8'));

let site, browser, session, folder;
const pictures = {};

before(async () => {
  folder = tempFolder('draft-dmt');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  for (const name of ['chart', 'scene']) {
    const file = path.join(folder, `${name}.png`);
    uv(['sensorium', 'synth', name, file]);
    pictures[name] = { file, ...readPng(file) };
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

for (const name of ['chart', 'scene']) {
  test(`dmt-draft at intensity 0 is the ${name} unchanged, and at 0.25, 0.5, 0.75 and 1 changes it, each differently`, async () => {
    const picture = pictures[name];
    samePixels(await pageRender(session.page, picture, profile, 0, undefined, { seconds: 1.5 }), picture, `dmt-draft at 0 changed the ${name}`);
    const drawn = [];
    for (const intensity of [0.25, 0.5, 0.75, 1]) {
      const got = await pageRender(session.page, picture, profile, intensity, undefined, { seconds: 1.5 });
      assert.ok(compare(got, picture).mean > 2, `dmt-draft at ${intensity} left the ${name} nearly as it was`);
      for (const [other, earlier] of drawn) assert.ok(compare(got, earlier).mean > 2, `dmt-draft at ${intensity} is nearly what it is at ${other}`);
      drawn.push([intensity, got]);
    }
  });
}

/** One effect drawn alone with an api made from the given modules (the page's own and the test's), as RGB. */
function drawAlone(page, picture, effect, params, modules, seconds = 1.3) {
  return page.evaluate(async ({ picture, effect, params, modules, seconds }) => {
    const { createApi } = await import('./lib/api.js');
    const { createGpu } = await import('./lib/gpu.js');
    const loaded = [];
    for (const file of modules) loaded.push((await import(file)).default);
    const effects = await (await fetch('effects.json')).json();
    const api = createApi({ effects, modules: loaded, gpu: createGpu(document.createElement('canvas')) });
    const data = { format: 1, name: 'made-for-a-test', class: 'test', about: 'x', effects: [{ effect, standing: 'guessed', source: 'x', params: Object.fromEntries(Object.entries(params).map(([k, v]) => [k, [[0, k === 'form' || k === 'folds' || k === 'shine' || k === 'glow' ? v : 0], [1, v]]])) }] };
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const out = await api.public.render(new ImageData(bytes, picture.width, picture.height), data, 1, undefined, { seconds });
    const rgb = [];
    for (let k = 0; k < out.data.length; k += 4) rgb.push(out.data[k], out.data[k + 1], out.data[k + 2]);
    return { width: out.width, height: out.height, rgb };
  }, { picture: pictureArgs(picture), effect, params, modules, seconds });
}

test('geometry with wheel and face at 0 draws the pixels it drew before FX-42, on the scene, in each of its families', async () => {
  for (const [form, bloom, neon] of [[0, 0, 0], [1, 0.7, 0], [2.5, 0.4, 0.8]]) {
    const params = { amount: 0.8, takeover: 0.6, form, folds: 12, glow: 1.3, bloom, neon };
    const now = await drawGeometry(session.page, pictures.scene, { ...params, wheel: 0, face: 0, nest: 5, morph: 2, restyle: 3 }, 1.3);
    const before = await drawAlone(session.page, pictures.scene, 'geometry-before', params, ['./tests/geometry-before.mjs']);
    assert.ok(compare(now, pictures.scene).mean > 2, 'the geometry is drawn');
    samePixels(now, before, `form ${form}: geometry moved with its new parameters at 0`);
  }
});

test('geometry\'s iris (FX-48): the wheel only inside its disc, the picture with wheel 0 beyond the rim, and with iris 0 everywhere', async () => {
  const picture = pictures.scene;
  const base = { amount: 0, form: 0, folds: 12, glow: 1.3, shine: 1 };
  const plain = await drawGeometry(session.page, picture, { ...base, wheel: 0 }, 1.3);
  const whole = await drawGeometry(session.page, picture, { ...base, wheel: 1, iris: 1 }, 1.3);
  const half = await drawGeometry(session.page, picture, { ...base, wheel: 1, iris: 0.5 }, 1.3);
  const none = await drawGeometry(session.page, picture, { ...base, wheel: 1, iris: 0 }, 1.3);
  const { width, height } = half;
  // The disc is about the centre as the shader has it, (width / 2, height / 2) from a pixel's corner.
  const r = 0.5 * Math.hypot(width / 2, height / 2);
  let outside = 0, inside = 0, outsideBad = 0, insideBad = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dist = Math.hypot(x + 0.5 - width / 2, y + 0.5 - height / 2);
      const k = (y * width + x) * 3;
      const same = (other) => other.rgb[k] === half.rgb[k] && other.rgb[k + 1] === half.rgb[k + 1] && other.rgb[k + 2] === half.rgb[k + 2];
      if (dist > r + 0.12 * height) { outside += 1; if (!same(plain)) outsideBad += 1; }
      if (dist < r - 0.05 * height) { inside += 1; if (!same(whole)) insideBad += 1; }
    }
  }
  assert.ok(outside > 1000 && inside > 1000, `both parts are there: ${outside} pixels outside, ${inside} inside`);
  assert.equal(outsideBad, 0, 'beyond the rim the picture is the one with wheel 0');
  assert.equal(insideBad, 0, 'well inside the disc the picture is the one with iris 1');
  assert.ok(compare(whole, plain).mean > 2, 'the wheel is drawn');
  samePixels(none, plain, 'iris 0 is the picture with wheel 0');
});

test('geometry\'s bloom whitens the picture, neon darkens its gaps, and each changes it', async () => {
  const params = { amount: 1, takeover: 1, form: 1, folds: 12, glow: 1.3 };
  const mean = (picture) => picture.rgb.reduce((a, b) => a + b, 0) / picture.rgb.length;
  const plain = await drawAlone(session.page, pictures.scene, 'geometry', params, ['./effects/geometry.js']);
  const bloom = await drawAlone(session.page, pictures.scene, 'geometry', { ...params, bloom: 1 }, ['./effects/geometry.js']);
  const neon = await drawAlone(session.page, pictures.scene, 'geometry', { ...params, bloom: 1, neon: 1 }, ['./effects/geometry.js']);
  assert.ok(mean(bloom) > mean(plain) + 40, `the white-out is lighter: ${mean(bloom).toFixed(1)} against ${mean(plain).toFixed(1)}`);
  assert.ok(mean(neon) < mean(bloom) - 40, `neon covers the white-out with dark gaps: ${mean(neon).toFixed(1)} against ${mean(bloom).toFixed(1)}`);
});

/** Geometry drawn alone at intensity 1 with each value held (the strength values climb from 0), at `seconds` and a seed.
 *  `options` hands on `sinceTop` and `topLasts` (FX-44) and an `intensity` other than 1. */
function drawGeometry(page, picture, values, seconds, seed = 7, { sinceTop = null, topLasts = null, intensity = 1 } = {}) {
  return page.evaluate(async ({ picture, values, seconds, seed, sinceTop, topLasts, intensity }) => {
    const STRENGTH = ['amount', 'takeover', 'bloom', 'neon', 'face', 'wheel'];
    const params = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, [[0, STRENGTH.includes(k) ? 0 : v], [1, v]]]));
    const data = { format: 1, name: 'made-for-a-test', class: 'test', about: 'x', effects: [{ effect: 'geometry', standing: 'guessed', source: 'x', params }] };
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const out = await window.sensorium.render(new ImageData(bytes, picture.width, picture.height), data, intensity, undefined, { seconds, seeds: [seed], sinceTop, topLasts });
    const rgb = [];
    for (let k = 0; k < out.data.length; k += 4) rgb.push(out.data[k], out.data[k + 1], out.data[k + 2]);
    return { width: out.width, height: out.height, rgb };
  }, { picture: pictureArgs(picture), values, seconds, seed, sinceTop, topLasts, intensity });
}

/** The largest difference between a picture and its mirror image, left for right, in levels. */
function mirrorWorst(got) {
  const { width, height } = got;
  let worst = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width / 2; x++) {
      const a = (y * width + x) * 3;
      const b = (y * width + (width - 1 - x)) * 3;
      for (let c = 0; c < 3; c++) worst = Math.max(worst, Math.abs(got.rgb[a + c] - got.rgb[b + c]));
    }
  }
  return worst;
}

/** Fine detail: the mean absolute difference of each pixel's luminance from the mean of its four neighbours. */
function fineDetail(got) {
  const { width, height, rgb } = got;
  const y = (x, row) => { const i = (row * width + x) * 3; return 0.2126 * rgb[i] + 0.7152 * rgb[i + 1] + 0.0722 * rgb[i + 2]; };
  let total = 0;
  let count = 0;
  for (let row = 1; row < height - 1; row++) {
    for (let x = 1; x < width - 1; x++) {
      total += Math.abs(y(x, row) - (y(x - 1, row) + y(x + 1, row) + y(x, row - 1) + y(x, row + 1)) / 4);
      count += 1;
    }
  }
  return total / count;
}

const BEING = { face: 1, shine: 1, nest: 4, morph: 1, restyle: 2.5 };

test('the being is the same left and right, over the whole frame, at several times and looks', async () => {
  for (const seconds of [0, 3.7, 21.15]) {
    const got = await drawGeometry(session.page, pictures.scene, BEING, seconds);
    assert.ok(compare(got, pictures.scene).mean > 20, 'the being is drawn');
    const worst = mirrorWorst(got);
    assert.ok(worst <= 1, `at ${seconds} s the being differs left and right by up to ${worst} levels`);
  }
});

test('the wheel and the being draw the same pixels twice for the same seed and time, and two frames half a second apart differ by more than the grain does', async () => {
  for (const values of [BEING, { wheel: 1, shine: 1, nest: 3, morph: 1, restyle: 2.5 }, { ...BEING, restyle: 0 }]) {
    const one = await drawGeometry(session.page, pictures.scene, values, 12.3);
    samePixels(await drawGeometry(session.page, pictures.scene, values, 12.3), one, 'the same seed and time drew different pixels');
    const later = await drawGeometry(session.page, pictures.scene, values, 12.8);
    // The grain: the DMT draft's visual-noise at its top, between the same two times.
    const grain = (await Promise.all([12.3, 12.8].map((seconds) => session.page.evaluate(async ({ picture, seconds }) => {
      const data = { format: 1, name: 'grain', class: 'test', about: 'x', effects: [{ effect: 'visual-noise', standing: 'guessed', source: 'x', params: { amount: [[0, 0], [1, 0.06]], size: [[0, 0.0015]], rate: [[0, 1.5]], colour: [[0, 1]] } }] };
      const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
      const out = await window.sensorium.render(new ImageData(bytes, picture.width, picture.height), data, 1, undefined, { seconds, seeds: [7] });
      const rgb = [];
      for (let k = 0; k < out.data.length; k += 4) rgb.push(out.data[k], out.data[k + 1], out.data[k + 2]);
      return { width: out.width, height: out.height, rgb };
    }, { picture: pictureArgs(pictures.scene), seconds }))));
    const grainMoves = compare(grain[0], grain[1]).mean;
    const moves = compare(one, later).mean;
    assert.ok(moves > 3 * grainMoves && moves > 10, `half a second apart the frames differ by ${moves.toFixed(1)} levels on average, the grain by ${grainMoves.toFixed(1)} (restyle ${values.restyle})`);
  }
});

/** Where a picture's luminance changes by more than 40 levels to the next pixel across or down: its outlines. */
function outlines(got) {
  const { width, height, rgb } = got;
  const y = (i) => 0.2126 * rgb[i * 3] + 0.7152 * rgb[i * 3 + 1] + 0.0722 * rgb[i * 3 + 2];
  const edge = new Uint8Array(width * height);
  for (let row = 0; row < height - 1; row++) {
    for (let x = 0; x < width - 1; x++) {
      const i = row * width + x;
      edge[i] = Math.abs(y(i) - y(i + 1)) > 40 || Math.abs(y(i) - y(i + width)) > 40 ? 1 : 0;
    }
  }
  return edge;
}

test('with the look held, the being\'s outlines move: frames half a second apart differ in their edges, not only in colour', async () => {
  const held = { ...BEING, restyle: 0 };
  for (const seconds of [4.1, 17.6]) {
    const a = outlines(await drawGeometry(session.page, pictures.scene, held, seconds));
    const b = outlines(await drawGeometry(session.page, pictures.scene, held, seconds + 0.5));
    let either = 0;
    let both = 0;
    for (let i = 0; i < a.length; i++) {
      if (a[i] || b[i]) either += 1;
      if (a[i] && b[i]) both += 1;
    }
    const kept = both / either;
    assert.ok(kept < 0.5, `at ${seconds} s, ${(100 * kept).toFixed(0)} percent of the edges are where they were half a second before`);
  }
});

test('nest at its top draws more fine detail than at 1, in the being and the wheel', async () => {
  // A plain grey frame of 960 by 540, which the wheel and the being cover: the test pictures are too small for the
  // deeper levels, which fade out under a few pixels.
  const grey = { width: 960, height: 540, rgb: new Uint8Array(960 * 540 * 3).fill(128) };
  for (const values of [{ face: 1, shine: 1, morph: 1 }, { wheel: 1, shine: 1, morph: 1 }]) {
    const one = fineDetail(await drawGeometry(session.page, grey, { ...values, nest: 1 }, 2.2));
    const top = fineDetail(await drawGeometry(session.page, grey, { ...values, nest: 6 }, 2.2));
    assert.ok(top > 1.15 * one, `fine detail ${top.toFixed(2)} at nest 6 against ${one.toFixed(2)} at nest 1 (${values.face ? 'the being' : 'the wheel'})`);
  }
});

test('restyle changes the colours between two changes and not within one', async () => {
  // Held still (morph 0), so that only the look can change. At 2 a second the changes fall at 0.5, 1 and 1.5 seconds.
  for (const values of [{ face: 1, shine: 1, nest: 3, morph: 0, restyle: 2 }, { wheel: 1, shine: 1, nest: 3, morph: 0, restyle: 2 }]) {
    const early = await drawGeometry(session.page, pictures.scene, values, 0.65);
    const late = await drawGeometry(session.page, pictures.scene, values, 0.95);
    samePixels(late, early, 'the look changed within one change');
    for (const seconds of [1.2, 1.7]) {
      const next = await drawGeometry(session.page, pictures.scene, values, seconds);
      assert.ok(compare(next, late).mean > 10, `the look at ${seconds} s is nearly the one before it`);
    }
    const held = await drawGeometry(session.page, pictures.scene, { ...values, restyle: 0 }, 0.65);
    samePixels(await drawGeometry(session.page, pictures.scene, { ...values, restyle: 0 }, 1.7), held, 'at restyle 0 the look changed');
  }
});

// ---- FX-43: the flat honeycomb (`fine`, `cell`), its cells one at a time (`rooted`) and the white field cell by cell
// (`piecemeal`). The pictures here are 256 by 192, so `cell` is 0.1 or more: below about 10 pixels the shader fades a cell
// to its mean.

test('FX-43: with fine, rooted and piecemeal at 0, geometry draws the pixels it drew before, in each form', async () => {
  for (const [form, bloom, neon] of [[0, 0, 0], [0, 0.5, 0], [1, 0.7, 0], [2.5, 0.4, 0.8]]) {
    const params = { amount: 0.8, takeover: 0.6, form, folds: 12, glow: 1.3, bloom, neon };
    const now = await drawGeometry(session.page, pictures.scene, { ...params, fine: 0, rooted: 0, piecemeal: 0, cell: 0.13 }, 1.3);
    const before = await drawAlone(session.page, pictures.scene, 'geometry-before', params, ['./tests/geometry-before.mjs']);
    samePixels(now, before, `form ${form}, bloom ${bloom}: geometry moved with FX-43's parameters at 0`);
  }
});

/** The flat cells of a frame, as the shader finds them about the centre (x, y as fractions): for each cell its place,
 *  the column of its centre, and the pixels of its inner part (rim under 0.7, where the cell's own pixels are). */
function flatCells(width, height, cell, x = 0.5, y = 0.5) {
  const px = cell * height;
  const s3 = Math.sqrt(3);
  const cells = new Map();
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      // The shader's pixel, counted from the bottom, less the centre.
      const p = [(col + 0.5 - x * width) / px, (height - row - 0.5 - (1 - y) * height) / px];
      const ca = [(Math.floor(p[0]) + 0.5), (Math.floor(p[1] / s3) + 0.5) * s3];
      const cb = [Math.floor(p[0] + 0.5), Math.floor(p[1] / s3 + 0.5) * s3];
      const da = (p[0] - ca[0]) ** 2 + (p[1] - ca[1]) ** 2;
      const db = (p[0] - cb[0]) ** 2 + (p[1] - cb[1]) ** 2;
      const c = da < db ? ca : cb;
      const q = [Math.abs(p[0] - c[0]), Math.abs(p[1] - c[1])];
      const rim = 2 * Math.max(q[0], 0.5 * q[0] + 0.5 * s3 * q[1]);
      if (rim > 0.7) continue;
      const key = `${Math.round(2 * c[0])},${Math.round((2 * c[1]) / s3)}`;
      if (!cells.has(key)) cells.set(key, { key, column: x * width + c[0] * px, row: (1 - y) * height - c[1] * px, pixels: [] });
      cells.get(key).pixels.push(row * width + col);
    }
  }
  // Only whole cells, inside the frame.
  return [...cells.values()].filter((c) => c.pixels.length > 0.3 * px * px && c.column > 0.4 * px && c.column < width - 0.4 * px && c.row > 0.4 * px && c.row < height - 0.4 * px);
}

/** The share of a cell's pixels (each channel) within `levels` of another picture. */
function within(a, b, cell, levels = 3) {
  let near = 0;
  for (const i of cell.pixels) {
    if ([0, 1, 2].every((c) => Math.abs(a.rgb[i * 3 + c] - b.rgb[i * 3 + c]) <= levels)) near += 1;
  }
  return near / cell.pixels.length;
}

/** How many cells are drawn whole (as at amount 1), absent (the input), and neither. */
function wholeOrAbsent(got, full, input, cells) {
  const counts = { whole: 0, absent: 0, neither: 0, drawn: new Set() };
  for (const cell of cells) {
    if (within(got, full, cell) > 0.9) {
      counts.whole += 1;
      counts.drawn.add(cell.key);
    } else if (within(got, input, cell) > 0.9) counts.absent += 1;
    else counts.neither += 1;
  }
  return counts;
}

const FLAT = { takeover: 1, form: 0, folds: 12, glow: 1.3, fine: 1, cell: 0.12, edge: 0 };

test('FX-43: at fine 1 the cells near the frame\'s edge and near its middle are one size, within a tenth', async (t) => {
  // A plain grey frame, so that the lines are the only edges; the centre row runs through a row of cells' centres and
  // crosses their upright sides.
  const grey = { width: 256, height: 192, rgb: new Uint8Array(256 * 192 * 3).fill(128) };
  const got = await drawGeometry(session.page, grey, { ...FLAT, amount: 1, cell: 0.1 }, 1.3);
  const row = 96;
  const light = Array.from({ length: 256 }, (_, x) => { const i = (row * 256 + x) * 3; return 0.2126 * got.rgb[i] + 0.7152 * got.rgb[i + 1] + 0.0722 * got.rgb[i + 2]; });
  const mean = light.reduce((a, b) => a + b, 0) / light.length;
  // The crossings: the brightest pixel of each run brighter than the row's mean by 20 levels.
  const crossings = [];
  for (let x = 0; x < 256;) {
    if (light[x] > mean + 20) {
      let top = x;
      while (x < 256 && light[x] > mean + 20) { if (light[x] > light[top]) top = x; x += 1; }
      crossings.push(top);
    } else x += 1;
  }
  const spacing = (from, to) => {
    const at = crossings.filter((x) => x >= from && x < to);
    assert.ok(at.length >= 3, `only ${at.length} crossings between ${from} and ${to}: ${crossings}`);
    return (at[at.length - 1] - at[0]) / (at.length - 1);
  };
  const edge = spacing(0, 80);
  const middle = spacing(88, 168);
  t.diagnostic(`crossings ${edge.toFixed(2)} pixels apart at the edge, ${middle.toFixed(2)} in the middle (19.2 asked)`);
  assert.ok(Math.abs(edge - 19.2) < 1.92 && Math.abs(middle - 19.2) < 1.92, `crossings ${edge.toFixed(1)} pixels apart at the edge and ${middle.toFixed(1)} in the middle, against 19.2`);
  assert.ok(Math.abs(edge - middle) < 0.1 * middle, `crossings ${edge.toFixed(1)} pixels apart at the edge and ${middle.toFixed(1)} in the middle`);
});

test('FX-43: at fine 1 and amount 0.4 most cells are drawn whole or absent, not all at part strength', async (t) => {
  const cells = flatCells(256, 192, FLAT.cell);
  const full = await drawGeometry(session.page, pictures.scene, { ...FLAT, amount: 1 }, 1.3);
  const got = await drawGeometry(session.page, pictures.scene, { ...FLAT, amount: 0.4 }, 1.3);
  const counts = wholeOrAbsent(got, full, pictures.scene, cells);
  t.diagnostic(`of ${cells.length} cells ${counts.whole} whole, ${counts.absent} absent, ${counts.neither} neither`);
  assert.ok(counts.whole + counts.absent >= 0.75 * cells.length, `of ${cells.length} cells ${counts.whole} are whole, ${counts.absent} absent and ${counts.neither} neither`);
  assert.ok(counts.whole >= 0.15 * cells.length && counts.absent >= 0.15 * cells.length, `of ${cells.length} cells ${counts.whole} are whole and ${counts.absent} absent`);
});

/** Fine noise in 2-pixel blocks on the left half, finer than the coarse light's blur, and flat grey of the same mean
 *  on the right half, 256 by 192. */
function noiseAndGrey() {
  const width = 256;
  const height = 192;
  const rgb = new Uint8Array(width * height * 3).fill(128);
  let state = 12345;
  const next = () => { state = (Math.imul(state, 1103515245) + 12345) >>> 0; return state / 4294967296; };
  for (let by = 0; by < height / 2; by++) {
    for (let bx = 0; bx < width / 4; bx++) {
      const v = Math.round(255 * next());
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) rgb.fill(v, ((2 * by + dy) * width + 2 * bx + dx) * 3, ((2 * by + dy) * width + 2 * bx + dx) * 3 + 3);
    }
  }
  let sum = 0;
  for (let row = 0; row < height; row++) for (let x = 0; x < width / 2; x++) sum += rgb[(row * width + x) * 3];
  for (let row = 0; row < height; row++) rgb.fill(Math.round(sum / (height * width / 2)), (row * width + width / 2) * 3, (row * width + width) * 3);
  const picture = { width, height, rgb };
  return picture;
}

test('FX-43: at rooted 1 and amount 0.3 the cells come first where the scene has fine detail', async (t) => {
  const picture = noiseAndGrey();
  const { width, height } = picture;
  const values = { ...FLAT, cell: 0.1, amount: 0.3, rooted: 1 };
  const got = await drawGeometry(session.page, picture, values, 1.3);
  // A cell is drawn where its pixels have moved from the input by more than 10 levels on average. Cells within 20
  // pixels of the halves' border are left out: the coarse light reaches across it.
  const cells = flatCells(width, height, values.cell).filter((c) => Math.abs(c.column - width / 2) > 20);
  const drawn = { left: 0, right: 0 };
  const all = { left: 0, right: 0 };
  for (const cell of cells) {
    const side = cell.column < width / 2 ? 'left' : 'right';
    all[side] += 1;
    let moved = 0;
    for (const i of cell.pixels) for (let c = 0; c < 3; c++) moved += Math.abs(got.rgb[i * 3 + c] - picture.rgb[i * 3 + c]);
    if (moved / (3 * cell.pixels.length) > 10) drawn[side] += 1;
  }
  const share = (side) => drawn[side] / all[side];
  t.diagnostic(`drawn: ${drawn.left} of ${all.left} cells on the noise, ${drawn.right} of ${all.right} on the grey`);
  assert.ok(share('left') >= 2 * share('right') && drawn.left >= 2 * drawn.right, `drawn: ${drawn.left} of ${all.left} cells on the noise, ${drawn.right} of ${all.right} on the grey`);
});

/** Fine noise in 2-pixel blocks over the whole of a 256 by 192 picture. */
function noiseEverywhere() {
  const width = 256;
  const height = 192;
  const rgb = new Uint8Array(width * height * 3);
  let state = 777;
  const next = () => { state = (Math.imul(state, 1103515245) + 12345) >>> 0; return state / 4294967296; };
  for (let by = 0; by < height / 2; by++) {
    for (let bx = 0; bx < width / 2; bx++) {
      const v = Math.round(255 * next());
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) rgb.fill(v, ((2 * by + dy) * width + 2 * bx + dx) * 3, ((2 * by + dy) * width + 2 * bx + dx) * 3 + 3);
    }
  }
  return { width, height, rgb };
}

/** How well the best axis-aligned rectangle explains which cells are absent: the largest share of cells for which "absent"
 *  is "its centre lies inside the rectangle", over every rectangle whose sides fall between cells' centres. A front with
 *  straight sides about a clear middle scores 1. */
function bestRectangle(cells, absent) {
  const xs = [...new Set(cells.map((c) => c.column))].sort((a, b) => a - b);
  const ys = [...new Set(cells.map((c) => c.row))].sort((a, b) => a - b);
  const cutsX = [xs[0] - 1, ...xs.slice(1).map((x, i) => (x + xs[i]) / 2), xs[xs.length - 1] + 1];
  const cutsY = [ys[0] - 1, ...ys.slice(1).map((y, i) => (y + ys[i]) / 2), ys[ys.length - 1] + 1];
  let best = 0;
  for (let a = 0; a < cutsX.length; a++) {
    for (let b = a + 1; b < cutsX.length; b++) {
      for (let c = 0; c < cutsY.length; c++) {
        for (let d = c + 1; d < cutsY.length; d++) {
          let right = 0;
          for (let i = 0; i < cells.length; i++) {
            const inside = cells[i].column > cutsX[a] && cells[i].column < cutsX[b] && cells[i].row > cutsY[c] && cells[i].row < cutsY[d];
            if (inside === absent[i]) right += 1;
          }
          best = Math.max(best, right / cells.length);
        }
      }
    }
  }
  return best;
}

test('FX-43 round 3: at edge 1 and rooted 1 on fine detail everywhere, the cells\' front is not a straight-sided rectangle', async (t) => {
  const picture = noiseEverywhere();
  const values = { ...FLAT, cell: 0.08, rooted: 1, edge: 1 };
  const cells = flatCells(picture.width, picture.height, values.cell);
  // The amount at which the share of drawn cells is nearest a half.
  let chosen = null;
  for (const amount of [0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.5]) {
    const got = await drawGeometry(session.page, picture, { ...values, amount }, 1.3);
    const absent = cells.map((cell) => {
      let moved = 0;
      for (const i of cell.pixels) for (let c = 0; c < 3; c++) moved += Math.abs(got.rgb[i * 3 + c] - picture.rgb[i * 3 + c]);
      return moved / (3 * cell.pixels.length) <= 10;
    });
    const drawn = absent.filter((a) => !a).length / cells.length;
    if (!chosen || Math.abs(drawn - 0.5) < Math.abs(chosen.drawn - 0.5)) chosen = { amount, drawn, absent };
  }
  const fit = bestRectangle(cells, chosen.absent);
  t.diagnostic(`amount ${chosen.amount}: ${(100 * chosen.drawn).toFixed(0)} percent of ${cells.length} cells drawn; the best rectangle explains ${(100 * fit).toFixed(1)} percent of them`);
  assert.ok(chosen.drawn > 0.3 && chosen.drawn < 0.7, `${(100 * chosen.drawn).toFixed(0)} percent drawn at the nearest amount`);
  assert.ok(fit < 0.85, `a rectangle explains ${(100 * fit).toFixed(1)} percent of which cells are drawn`);
});

test('FX-43: at piecemeal 1 and bloom 0.5 most cells are white or not, and not all half white', async (t) => {
  const cells = flatCells(256, 192, FLAT.cell);
  const values = { ...FLAT, amount: 1, piecemeal: 1 };
  const none = await drawGeometry(session.page, pictures.scene, { ...values, bloom: 0 }, 1.3);
  const white = await drawGeometry(session.page, pictures.scene, { ...values, bloom: 1 }, 1.3);
  const got = await drawGeometry(session.page, pictures.scene, { ...values, bloom: 0.5 }, 1.3);
  const counts = wholeOrAbsent(got, white, none, cells);
  t.diagnostic(`of ${cells.length} cells ${counts.whole} white, ${counts.absent} not, ${counts.neither} neither`);
  assert.ok(counts.whole + counts.absent >= 0.75 * cells.length, `of ${cells.length} cells ${counts.whole} are white, ${counts.absent} not and ${counts.neither} neither`);
  assert.ok(counts.whole >= 0.15 * cells.length && counts.absent >= 0.15 * cells.length, `of ${cells.length} cells ${counts.whole} are white and ${counts.absent} not`);
});

test('FX-43: at rooted 1 the white field still fills at bloom\'s pace: at bloom 0.5 a third to two thirds of the cells on each half are white', async (t) => {
  const picture = noiseAndGrey();
  const values = { ...FLAT, cell: 0.1, amount: 1, rooted: 1, piecemeal: 1 };
  const white = await drawGeometry(session.page, picture, { ...values, bloom: 1 }, 1.3);
  const got = await drawGeometry(session.page, picture, { ...values, bloom: 0.5 }, 1.3);
  const cells = flatCells(picture.width, picture.height, values.cell).filter((c) => Math.abs(c.column - picture.width / 2) > 20);
  const counts = { left: [0, 0], right: [0, 0] };
  for (const cell of cells) {
    const side = cell.column < picture.width / 2 ? 'left' : 'right';
    counts[side][1] += 1;
    if (within(got, white, cell) > 0.9) counts[side][0] += 1;
  }
  t.diagnostic(`white: ${counts.left[0]} of ${counts.left[1]} cells on the noise, ${counts.right[0]} of ${counts.right[1]} on the grey`);
  for (const side of ['left', 'right']) {
    const share = counts[side][0] / counts[side][1];
    assert.ok(share >= 0.3 && share <= 0.7, `${counts[side][0]} of ${counts[side][1]} cells on the ${side} are white`);
  }
});

test('FX-43: the flat cells draw the same pixels twice for the same seed and time, and another seed brings other cells first', async (t) => {
  const cells = flatCells(256, 192, FLAT.cell);
  const values = { ...FLAT, amount: 0.4, rooted: 0.8, piecemeal: 1, bloom: 0.5 };
  const one = await drawGeometry(session.page, pictures.scene, values, 2.1, 7);
  samePixels(await drawGeometry(session.page, pictures.scene, values, 2.1, 7), one, 'the same seed and time drew different pixels');
  const full = await drawGeometry(session.page, pictures.scene, { ...values, amount: 1 }, 2.1, 7);
  const fullOther = await drawGeometry(session.page, pictures.scene, { ...values, amount: 1 }, 2.1, 8);
  const other = await drawGeometry(session.page, pictures.scene, values, 2.1, 8);
  const a = wholeOrAbsent(one, full, pictures.scene, cells).drawn;
  const b = wholeOrAbsent(other, fullOther, pictures.scene, cells).drawn;
  const differ = [...a].filter((k) => !b.has(k)).length + [...b].filter((k) => !a.has(k)).length;
  t.diagnostic(`seeds 7 and 8 drew ${a.size} and ${b.size} cells whole, ${differ} of ${cells.length} different`);
  assert.ok(a.size > 0 && b.size > 0, `${a.size} and ${b.size} cells drawn`);
  assert.ok(differ >= 0.2 * cells.length, `seeds 7 and 8 drew ${a.size} and ${b.size} cells, ${differ} of ${cells.length} different`);
});

const TOP = { amount: 1, takeover: 1, form: 1, folds: 12, glow: 1.4, neon: 1, wheel: 1, face: 1, shine: 1.1, nest: 3, morph: 1, restyle: 1 };

test('FX-44: with visits 10 the frames are the being\'s or the wheel\'s alone, by turns, to the last level', async () => {
  const draw = (values, seconds, options) => drawGeometry(session.page, pictures.scene, { ...TOP, ...values }, seconds, 7, options);
  const turns = { visits: 10, burst: 1 };
  // No sinceTop: the being from the first frame, then the wheel.
  samePixels(await draw(turns, 2), await draw({ visits: 0 }, 2), 'at 2 seconds the being is not whole');
  samePixels(await draw(turns, 13), await draw({ face: 0 }, 13), 'at 13 seconds the wheel is not alone');
  // With sinceTop: the wheel first, then the being.
  samePixels(await draw(turns, 13, { sinceTop: 3 }), await draw({ face: 0 }, 13), 'at sinceTop 3 the wheel is not alone');
  samePixels(await draw(turns, 23, { sinceTop: 13 }), await draw({ visits: 0 }, 23), 'at sinceTop 13 the being is not whole');
  differentPixels(await draw({ face: 0 }, 13), await draw({ visits: 0 }, 13), 'the wheel and the being drew the same frame');
});

test('FX-44: the burst lightens the frame as the being arrives and not once it is whole', async () => {
  const draw = (values, sinceTop) => drawGeometry(session.page, pictures.scene, { ...TOP, visits: 10, ...values }, sinceTop + 10, 7, { sinceTop });
  const mean = (picture) => picture.rgb.reduce((a, b) => a + b, 0) / picture.rgb.length;
  const flared = await draw({ burst: 1 }, 10.6);
  const plain = await draw({ burst: 0 }, 10.6);
  assert.ok(mean(flared) > mean(plain) + 20, `the flare is lighter: ${mean(flared).toFixed(1)} against ${mean(plain).toFixed(1)}`);
  samePixels(await draw({ burst: 1 }, 11.5), await draw({ burst: 0 }, 11.5), 'the burst changed the frame once the being was whole');
});

test('FX-44: at intensity 0 with visits, burst and sinceTop in the middle of the flare the frame is the input, and with no being nothing flares', async () => {
  const got = await drawGeometry(session.page, pictures.scene, { ...TOP, visits: 10, burst: 1 }, 20.6, 7, { sinceTop: 10.6, intensity: 0 });
  samePixels(got, pictures.scene, 'intensity 0 changed the scene');
  // The renderer skips an effect whose strengths are all 0, so this second frame reaches the shader: `takeover` is up but
  // draws nothing with `amount` 0, and with no being (`face` 0) nothing may flare.
  const none = { amount: 0, takeover: 1, wheel: 0, face: 0, visits: 10, burst: 1 };
  samePixels(await drawGeometry(session.page, pictures.scene, none, 20.6, 7, { sinceTop: 10.6 }), pictures.scene, 'the frame flared with no being');
});

test('FX-44: the API refuses a sinceTop that is not a number and a topLasts under 0, naming the option', async () => {
  for (const [options, name] of [[{ sinceTop: '3' }, 'sinceTop'], [{ sinceTop: NaN }, 'sinceTop'], [{ topLasts: -1 }, 'topLasts'], [{ topLasts: Infinity }, 'topLasts']]) {
    const refused = await session.page.evaluate(async ({ picture, profile, options }) => {
      const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
      try {
        await window.sensorium.render(new ImageData(bytes, picture.width, picture.height), profile, 1, undefined, options);
        return null;
      } catch (error) {
        return { message: error.message, name: error.name };
      }
    }, { picture: pictureArgs(pictures.chart), profile, options });
    assert.ok(refused, `${JSON.stringify(options)} was not refused`);
    assert.match(refused.message, new RegExp(name), `the refusal of ${JSON.stringify(options)} does not name ${name}: ${refused.message}`);
  }
});

/** FX-49: the spread of a frame's luminance, the 90th less the 10th percentile, in levels; over the middle third (of the
 *  width and the height) with `middle`. */
function spread(got, middle = false) {
  const { width, height, rgb } = got;
  const ys = [];
  const [x0, x1, y0, y1] = middle ? [width / 3, (2 * width) / 3, height / 3, (2 * height) / 3] : [0, width, 0, height];
  for (let y = Math.ceil(y0); y < y1; y++) {
    for (let x = Math.ceil(x0); x < x1; x++) {
      const k = (y * width + x) * 3;
      ys.push(0.2126 * rgb[k] + 0.7152 * rgb[k + 1] + 0.0722 * rgb[k + 2]);
    }
  }
  ys.sort((a, b) => a - b);
  return ys[Math.floor(0.9 * (ys.length - 1))] - ys[Math.floor(0.1 * (ys.length - 1))];
}

/** FX-49: the mean absolute difference of two frames over the middle third of the width and the height, in levels. */
function middleDifference(a, b) {
  const { width, height } = a;
  let total = 0;
  let count = 0;
  for (let y = Math.ceil(height / 3); y < (2 * height) / 3; y++) {
    for (let x = Math.ceil(width / 3); x < (2 * width) / 3; x++) {
      const k = (y * width + x) * 3;
      for (let c = 0; c < 3; c++) total += Math.abs(a.rgb[k + c] - b.rgb[k + c]);
      count += 3;
    }
  }
  return total / count;
}

/** FX-49: the starts and lengths of the stays of a hold of `lasts` seconds in stays of `visits`, for a seed at places 1.
 *  FX-57: the count of stays follows the seed's world's pace. */
function stays(seed, visits, lasts) {
  const count = stayCountOf(visits, lasts, worldOf(seed));
  const lengths = staysOf(seed, 1, count, lasts);
  const starts = lengths.map((_, n) => lengths.slice(0, n).reduce((a, b) => a + b, 0));
  return { lengths, starts, list: placesOf(seed, 1, count) };
}

const PLACES = { ...TOP, visits: 14, burst: 0.6 };

test('FX-49: places 0 and places left out draw the same pixels, at three moments of a hold', async () => {
  for (const sinceTop of [3, 14.6, 20]) {
    const options = { sinceTop, topLasts: 56 };
    const without = await drawGeometry(session.page, pictures.scene, { ...PLACES }, sinceTop + 4, 7, options);
    samePixels(await drawGeometry(session.page, pictures.scene, { ...PLACES, places: 0 }, sinceTop + 4, 7, options), without, `places 0 moved the frame at sinceTop ${sinceTop}`);
  }
});

test('FX-111: at places 1 no change of place is a flat field at its middle, a flare, a fall to black or a dissolve; FX-49: nor is a stay with the wheel or the being half a stay later', async () => {
  // The changes are walked as the list has them, seed by seed from 3, until at least 9 flares or falls to black have been met. Until
  // FX-111 each of those was held to be one flat field.
  const report = [];
  const kinds = new Set();
  let covers = 0;
  for (let seed = 3; seed < 40 && covers < 9; seed++) {
    const { lengths, starts, list } = stays(seed, 14, 56);
    for (let n = 1; n < list.length; n++) {
      if (JSON.stringify(list[n]) === JSON.stringify(list[n - 1])) continue;
      const kind = changeKind(seed, n, worldOf(seed));
      kinds.add(kind);
      const cover = Math.min(1.2, lengths[n] / 3);
      const middle = starts[n] + (kind === 'dissolve' ? cover : cover / 2);
      const got = await drawGeometry(session.page, pictures.scene, { ...PLACES, places: 1 }, middle + 4, seed, { sinceTop: middle, topLasts: 56 });
      const flat = spread(got);
      report.push(`seed ${seed} stay ${n} (${WHOS[list[n].who]}, ${kind}): ${flat.toFixed(1)}`);
      if (kind === 'dissolve') assert.ok(flat > 20, `seed ${seed}, the dissolve into stay ${n}: a spread of ${flat.toFixed(1)} levels`);
      else {
        assert.ok(flat > 15, `seed ${seed}, the ${kind} into stay ${n}: a spread of ${flat.toFixed(1)} levels`);
        covers += 1;
      }
      if (list[n].who !== 2) {
        const later = starts[n] + lengths[n] / 2;
        const open = spread(await drawGeometry(session.page, pictures.scene, { ...PLACES, places: 1 }, later + 4, seed, { sinceTop: later, topLasts: 56 }));
        report.push(`  the middle of the stay: ${open.toFixed(1)}`);
        assert.ok(open > 40, `seed ${seed}, the middle of stay ${n} (${WHOS[list[n].who]}): a spread of ${open.toFixed(1)} levels`);
      }
    }
  }
  console.log(report.join('\n'));
  assert.ok(covers >= 9, `only ${covers} flares or falls to black were met`);
  assert.ok(kinds.has('dissolve') && kinds.size === 3, `the kinds met: ${[...kinds]}`);
});

test('FX-49: the same seed, values and info draw the same pixels twice at places 1', async () => {
  const { starts } = stays(3, 14, 56);
  for (const sinceTop of [starts[1] + 0.2, starts[2] + 5]) {
    const draw = (seed) => drawGeometry(session.page, pictures.scene, { ...PLACES, places: 1 }, sinceTop + 4, seed, { sinceTop, topLasts: 56 });
    samePixels(await draw(3), await draw(3), `places 1 drew two frames at sinceTop ${sinceTop}`);
  }
});

test('FX-49: the draft at intensity 0 is the input at the middle of a change, and geometry with nothing drawn is the input there', async () => {
  const seed = versionSeed(0, GEOMETRY_PLACE, 'geometry');
  const { lengths, starts } = stays(seed, 14, 56);
  const middle = starts[1] + Math.min(1.2, lengths[1] / 3) / 2;
  const options = { seconds: middle + 4, sinceTop: middle, topLasts: 56 };
  assert.ok(placeAt({ places: 1, visits: 14 }, options, seed).cover === 1, 'the moment is the middle of a change at intensity 1');
  samePixels(await pageRender(session.page, pictures.scene, profile, 0, undefined, options), pictures.scene, 'the draft at 0 changed the scene at the middle of a change');
  // The renderer skips an effect whose strengths are all 0, so `takeover` is up to reach the shader; it draws nothing.
  const none = { amount: 0, takeover: 1, wheel: 0, face: 0, visits: 14, burst: 1, places: 1 };
  samePixels(await drawGeometry(session.page, pictures.scene, none, middle + 4, seed, { sinceTop: middle, topLasts: 56 }), pictures.scene, 'geometry with nothing drawn covered the frame');
});

test('FX-49: two versions of the draft whose last stays have different whos differ at the middle of the last stay', async () => {
  // FX-57 changed this test from the third stay to the last: at a world's pace a hold of 56 seconds can have two stays.
  const of = (version) => {
    const seed = versionSeed(version, GEOMETRY_PLACE, 'geometry');
    const { lengths, starts, list } = stays(seed, 14, 56);
    const n = list.length - 1;
    return { version, who: list[n].who, middle: starts[n] + lengths[n] / 2 };
  };
  const first = of(0);
  let other = null;
  for (let v = 1; v < 40 && !other; v++) if (of(v).who !== first.who) other = of(v);
  assert.ok(other, 'no version up to 39 has another who in its last stay');
  const draw = ({ version, middle }) => pageRender(session.page, pictures.scene, profile, 1, undefined, { seconds: middle + 4, sinceTop: middle, topLasts: 56, version, allowFlicker: true });
  const difference = middleDifference(await draw(first), await draw(other));
  console.log(`versions ${first.version} (${WHOS[first.who]}) and ${other.version} (${WHOS[other.who]}): ${difference.toFixed(1)} levels apart`);
  assert.ok(difference > 12, `versions ${first.version} and ${other.version} differ by ${difference.toFixed(1)} levels in the middle third`);
});

/** FX-50: luminance of each pixel of a drawn picture's RGB, in levels. */
function luminance({ rgb }) {
  const ys = [];
  for (let k = 0; k < rgb.length; k += 3) ys.push(0.2126 * rgb[k] + 0.7152 * rgb[k + 1] + 0.0722 * rgb[k + 2]);
  return ys;
}

/** FX-50: the 20th percentile of luminance, in levels. */
function lowFifth(got) {
  const ys = luminance(got).sort((a, b) => a - b);
  return ys[Math.floor(0.2 * (ys.length - 1))];
}

/** FX-50: the mean difference of luminance between a pixel and its right neighbour, in levels. */
function besideDifference(got) {
  const ys = luminance(got);
  let total = 0;
  let count = 0;
  for (let y = 0; y < got.height; y++) {
    for (let x = 0; x < got.width - 1; x++) {
      total += Math.abs(ys[y * got.width + x] - ys[y * got.width + x + 1]);
      count += 1;
    }
  }
  return total / count;
}

/** FX-50: the mean absolute difference of two drawn pictures over every channel, in levels. */
function meanDifference(a, b) {
  let total = 0;
  for (let k = 0; k < a.rgb.length; k++) total += Math.abs(a.rgb[k] - b.rgb[k]);
  return total / a.rgb.length;
}

/** FX-50: for each family, the first seed (from 1) with a stay of the hall alone of that family, and that stay's middle. */
function hallStays() {
  const found = [];
  for (let seed = 1; seed < 400 && found.filter(Boolean).length < 4; seed++) {
    const { lengths, starts, list } = stays(seed, 14, 56);
    for (let n = 1; n < list.length; n++) {
      if (list[n].who === 2 && !found[list[n].form]) found[list[n].form] = { seed, n, middle: starts[n] + lengths[n] / 2 };
    }
  }
  return found;
}

const HALL = { ...PLACES, places: 1 };

test('FX-50: hall 0 and hall left out draw the same pixels at the middle of a hall stay', async () => {
  const { seed, middle } = hallStays()[2];
  const options = { sinceTop: middle, topLasts: 56 };
  samePixels(await drawGeometry(session.page, pictures.scene, { ...HALL, hall: 0 }, middle + 4, seed, options), await drawGeometry(session.page, pictures.scene, HALL, middle + 4, seed, options), 'hall 0 moved the frame');
});

test('FX-50: hall changes only a stay without the wheel: the wheel alone and the being over it are as at hall 0, the hall alone is not', async () => {
  let chosen = null;
  for (let seed = 1; seed < 400 && !chosen; seed++) {
    const { list } = stays(seed, 14, 56);
    const whos = list.map((place) => place.who);
    if (whos.includes(1) && whos.includes(2)) chosen = seed;
  }
  assert.ok(chosen, 'no seed up to 399 has the being over the wheel and the hall alone in a hold of 56 seconds');
  const { lengths, starts, list } = stays(chosen, 14, 56);
  const report = [];
  for (const who of [0, 1, 2]) {
    const n = list.findIndex((place) => place.who === who);
    const middle = starts[n] + lengths[n] / 2;
    const draw = (hall) => drawGeometry(session.page, pictures.scene, { ...HALL, hall }, middle + 4, chosen, { sinceTop: middle, topLasts: 56 });
    const [zero, one] = [await draw(0), await draw(1)];
    if (who < 2) {
      samePixels(one, zero, `hall 1 moved the frame of ${WHOS[who]} (seed ${chosen}, stay ${n})`);
    } else {
      const difference = meanDifference(one, zero);
      report.push(`seed ${chosen}, stay ${n} (the hall): ${difference.toFixed(1)} levels apart`);
      assert.ok(difference > 12, `hall 1 and 0 differ by ${difference.toFixed(1)} levels on average in a hall stay`);
    }
  }
  console.log(report.join('\n'));
});

test('FX-50: at hall 1 a hall stay of each family is black between its lines and crisper than at hall 0', async () => {
  const report = [];
  for (const [form, at] of hallStays().entries()) {
    assert.ok(at, `no seed up to 399 has a hall stay of family ${form}`);
    const draw = (hall) => drawGeometry(session.page, pictures.scene, { ...HALL, hall }, at.middle + 4, at.seed, { sinceTop: at.middle, topLasts: 56 });
    const [zero, one] = [await draw(0), await draw(1)];
    const low = lowFifth(one);
    const [crisp, soft] = [besideDifference(one), besideDifference(zero)];
    report.push(`family ${form} (seed ${at.seed}, stay ${at.n}): 20th percentile ${low.toFixed(1)} (hall 0: ${lowFifth(zero).toFixed(1)}); beside ${crisp.toFixed(2)} against ${soft.toFixed(2)}`);
    assert.ok(low < 8, `family ${form}: the 20th percentile of luminance is ${low.toFixed(1)} levels`);
    assert.ok(crisp >= 2 * soft, `family ${form}: neighbours differ by ${crisp.toFixed(2)} at hall 1 and ${soft.toFixed(2)} at hall 0`);
  }
  console.log(report.join('\n'));
});

/** How far the colours of the rows one above and one below the middle row are apart, over the columns from `from` up to
 *  `to`: the mean, over the columns where both pixels are lit (a channel over 50 levels), of 1 less the cosine of the
 *  angle between the two colours. 0 is the same colour at any two brightnesses. */
function colourAcrossMiddle(got, from, to) {
  const { width, height, rgb } = got;
  const mid = Math.floor(height / 2);
  let total = 0;
  let count = 0;
  for (let x = from; x < to; x++) {
    const a = [0, 1, 2].map((c) => rgb[((mid - 1) * width + x) * 3 + c]);
    const b = [0, 1, 2].map((c) => rgb[((mid + 1) * width + x) * 3 + c]);
    if (Math.max(...a) <= 50 || Math.max(...b) <= 50) continue;
    const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    total += 1 - dot / (Math.hypot(...a) * Math.hypot(...b));
    count += 1;
  }
  return { apart: count ? total / count : 0, count };
}

test('a spiral hall whose arms are not a multiple of 3 keeps each arm\'s colour across the line where the angle wraps', async () => {
  // The angle wraps along the middle row, left of the centre. Counted on without end, the arms' three colours broke
  // there in halls of 8, 14 and 16 arms (seen on the published page, 2026-12-06).
  let found = null;
  for (let seed = 1; seed < 2000 && !found; seed++) {
    const { lengths, starts, list } = stays(seed, 14, 56);
    for (let n = 1; n < list.length && !found; n++) {
      const folds = stayValues(HALL, list[n]).folds;
      if (list[n].who === 2 && list[n].form === 2 && folds % 3 !== 0) found = { seed, n, folds, middle: starts[n] + lengths[n] / 2 };
    }
  }
  assert.ok(found, 'no seed up to 1999 has a spiral hall whose arms are not a multiple of 3');
  const got = await drawGeometry(session.page, pictures.scene, { ...HALL, hall: 1 }, found.middle + 4, found.seed, { sinceTop: found.middle, topLasts: 56 });
  const edge = Math.floor(got.width * 0.08);
  const centre = Math.floor(got.width / 2);
  const reach = Math.floor(got.width * 0.12);
  const left = colourAcrossMiddle(got, edge, centre - reach);
  const right = colourAcrossMiddle(got, centre + reach, got.width - edge);
  console.log(`  spiral hall of ${found.folds} arms (seed ${found.seed}, stay ${found.n}), ${got.width} by ${got.height}: colours across the middle row are ${left.apart.toFixed(3)} apart on the left (${left.count} columns) and ${right.apart.toFixed(3)} on the right (${right.count})`);
  assert.ok(left.count >= 10 && right.count >= 10, `lit columns on each side: ${left.count} and ${right.count}`);
  assert.ok(left.apart < 2 * right.apart + 0.03, `the left of the centre changes colour across the middle row: ${left.apart.toFixed(3)} against ${right.apart.toFixed(3)} on the right`);
});

test('FX-50: a hall stay draws the same pixels twice; with nothing drawn it is the input, and the draft at 0 is the input there', async () => {
  const { seed, middle } = hallStays()[0];
  const options = { sinceTop: middle, topLasts: 56 };
  const draw = (values) => drawGeometry(session.page, pictures.scene, values, middle + 4, seed, options);
  samePixels(await draw({ ...HALL, hall: 1 }), await draw({ ...HALL, hall: 1 }), 'hall 1 drew two frames');
  // The renderer skips an effect whose strengths are all 0, so `takeover` is up to reach the shader; it draws nothing.
  samePixels(await draw({ amount: 0, takeover: 1, wheel: 0, face: 0, visits: 14, places: 1, hall: 1 }), pictures.scene, 'geometry with nothing drawn changed the scene in a hall stay');
  const version = Array.from({ length: 40 }, (_, v) => v).find((v) => stays(versionSeed(v, GEOMETRY_PLACE, 'geometry'), 14, 56).list.some((place) => place.who === 2));
  const { lengths, starts, list } = stays(versionSeed(version, GEOMETRY_PLACE, 'geometry'), 14, 56);
  const n = list.findIndex((place) => place.who === 2);
  const at = starts[n] + lengths[n] / 2;
  samePixels(await pageRender(session.page, pictures.scene, profile, 0, undefined, { seconds: at + 4, sinceTop: at, topLasts: 56, version }), pictures.scene, 'the draft at 0 changed the scene in a hall stay');
});

test('FX-111: on the way down the eyes are open: after second 20 of the default course at 1 no blink holds them shut for over 0.65 seconds, and cells of colour come back with the scene, in versions 0 to 31', () => {
  // No picture: the blinks' own `view`, by the values and the seeds the page gives them. The black that the way down goes by is at 20.6.
  const [effects, sounds] = ['effects.json', 'sound-effects.json'].map((file) => JSON.parse(fs.readFileSync(path.join(ROOT, 'web', file), 'utf8')));
  const catalogue = [...effects, ...prototypeEntries(modules, effects)];
  const inPage = (name) => modules.some((m) => m.name === name);
  const blinks = modules.find((m) => m.name === 'blinks');
  const span = { rise: 10, fall: 10, length: 30 };
  let shutAtTheTop = 0;
  for (let version = 0; version < 32; version++) {
    const parsed = parseProfile(versioned(profile, version, catalogue, inPage, 'dmt-draft', sounds), catalogue, inPage, 'dmt-draft', sounds);
    const place = parsed.effects.findIndex((use) => use.effect.name === 'blinks');
    const own = blinks.create({ program: () => null }, { seed: versionSeed(version, place, 'blinks') });
    const shut = (seconds) => {
      const now = courseDark(1, seconds, span, parsed.comedown, parsed.comeup).intensity;
      const values = settledValues(parsed, now, now, {}, seconds, 1, null)[place];
      return own.view(values, { seconds, repeat: false, ...courseInfo(span, seconds) }).c > 0.1; // lids a tenth down are counted, so that none stay half shut
    };
    // The way down begins high enough for the cells: `comedown.from`. At 0.25 their `cover` is 0 all the way.
    const cells = parsed.effects.findIndex((use) => use.effect.name === 'colour-cells');
    const covers = [21.2, 21.4, 21.6, 21.8, 22].map((seconds) => {
      const now = courseDark(1, seconds, span, parsed.comedown, parsed.comeup).intensity;
      return settledValues(parsed, now, now, {}, seconds, 1, null)[cells].cover;
    });
    assert.ok(Math.max(...covers) > 0, `version ${version}: no cells of colour from second 21.2 to 22`);
    for (let k = 10 * 24; k < 20 * 24; k++) if (shut(k / 24)) shutAtTheTop += 1;
    let run = 0;
    for (let k = 20 * 24; k <= 30 * 24; k++) {
      run = shut(k / 24) ? run + 1 / 24 : 0;
      assert.ok(run < 0.65, `version ${version}: at second ${(k / 24).toFixed(2)} the eyes have been shut for ${run.toFixed(2)} seconds`);
    }
  }
  assert.ok(shutAtTheTop > 32 * 24, `at the top the eyes are still shut for spells (${(shutAtTheTop / 24).toFixed(0)} seconds in 32 versions)`);
});

test('no console errors or failed requests while dmt-draft and geometry were drawn', () => {
  assert.deepEqual(session.problems, []);
});
