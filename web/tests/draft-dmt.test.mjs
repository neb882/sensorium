// The DMT draft in the page, rebuilt on its arc by DR-05. It names two page prototypes (geometry, FX-36, and
// transformations, FX-37), which the Python does not draw, so it is no longer held to the Python render. What is held
// instead: drafttools.mjs's tests (it can be chosen and is drawn at 1); intensity 0 is each test picture unchanged; each
// stage changes the picture; geometry with FX-42's wheel and being at 0 draws the pixels it drew before them
// (geometry-before.mjs, the module as DR-05 left it), so no other profile moves; and FX-42's being is the same left and
// right, is repeatable, never holds still, shows more fine detail with more levels, and changes its look only at a change.
// Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { pageRender, ready, compare, samePixels, pictureArgs } from './pagetools.mjs';
import { draftTests } from './drafttools.mjs';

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

test('geometry\'s bloom whitens the picture, neon darkens its gaps, and each changes it', async () => {
  const params = { amount: 1, takeover: 1, form: 1, folds: 12, glow: 1.3 };
  const mean = (picture) => picture.rgb.reduce((a, b) => a + b, 0) / picture.rgb.length;
  const plain = await drawAlone(session.page, pictures.scene, 'geometry', params, ['./effects/geometry.js']);
  const bloom = await drawAlone(session.page, pictures.scene, 'geometry', { ...params, bloom: 1 }, ['./effects/geometry.js']);
  const neon = await drawAlone(session.page, pictures.scene, 'geometry', { ...params, bloom: 1, neon: 1 }, ['./effects/geometry.js']);
  assert.ok(mean(bloom) > mean(plain) + 40, `the white-out is lighter: ${mean(bloom).toFixed(1)} against ${mean(plain).toFixed(1)}`);
  assert.ok(mean(neon) < mean(bloom) - 40, `neon covers the white-out with dark gaps: ${mean(neon).toFixed(1)} against ${mean(bloom).toFixed(1)}`);
});

/** Geometry drawn alone at intensity 1 with each value held (the strength values climb from 0), at `seconds` and a seed. */
function drawGeometry(page, picture, values, seconds, seed = 7) {
  return page.evaluate(async ({ picture, values, seconds, seed }) => {
    const STRENGTH = ['amount', 'takeover', 'bloom', 'neon', 'face', 'wheel'];
    const params = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, [[0, STRENGTH.includes(k) ? 0 : v], [1, v]]]));
    const data = { format: 1, name: 'made-for-a-test', class: 'test', about: 'x', effects: [{ effect: 'geometry', standing: 'guessed', source: 'x', params }] };
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const out = await window.sensorium.render(new ImageData(bytes, picture.width, picture.height), data, 1, undefined, { seconds, seeds: [seed] });
    const rgb = [];
    for (let k = 0; k < out.data.length; k += 4) rgb.push(out.data[k], out.data[k + 1], out.data[k + 2]);
    return { width: out.width, height: out.height, rgb };
  }, { picture: pictureArgs(picture), values, seconds, seed });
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

test('no console errors or failed requests while dmt-draft and geometry were drawn', () => {
  assert.deepEqual(session.problems, []);
});
