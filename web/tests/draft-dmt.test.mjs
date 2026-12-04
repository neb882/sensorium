// The DMT draft in the page, rebuilt on its arc by DR-05. It names two page prototypes (geometry, FX-36, and
// transformations, FX-37), which the Python does not draw, so it is no longer held to the Python render. What is held
// instead: drafttools.mjs's tests (it can be chosen and is drawn at 1); intensity 0 is each test picture unchanged; each
// stage changes the picture; geometry with DR-05's new parameters at 0 draws the pixels it drew before them
// (geometry-before.mjs), so no other profile moves; and the face in the golden mandala is the same left and right.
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

test('geometry with bloom, neon and face at 0 draws the pixels it drew before DR-05, on the scene, in each of its families', async () => {
  for (const form of [0, 1, 2.5]) {
    const params = { amount: 0.8, takeover: 0.6, form, folds: 12, glow: 1.3 };
    const now = await drawAlone(session.page, pictures.scene, 'geometry', { ...params, bloom: 0, neon: 0, face: 0 }, ['./effects/geometry.js']);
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

test('the face in the golden mandala is the same left and right over the scene, and leaves the corners as they were', async () => {
  const picture = pictures.scene;
  const got = await drawAlone(session.page, picture, 'geometry', { face: 1, shine: 1 }, ['./effects/geometry.js']);
  const { width, height } = got;
  const radius = 0.45 * height;
  let worst = 0;
  let counted = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width / 2; x++) {
      const dx = x + 0.5 - width / 2;
      const dy = y + 0.5 - height / 2;
      if (dx * dx + dy * dy > (0.75 * radius) ** 2) continue; // inside the inner rings, where the mandala covers all
      const a = (y * width + x) * 3;
      const b = (y * width + (width - 1 - x)) * 3;
      for (let c = 0; c < 3; c++) worst = Math.max(worst, Math.abs(got.rgb[a + c] - got.rgb[b + c]));
      counted += 1;
    }
  }
  assert.ok(counted > 1000, `${counted} pixels compared`);
  assert.ok(worst <= 1, `the mandala differs left and right by up to ${worst} levels`);
  const corner = (rgb) => rgb.slice(0, 3 * 8);
  assert.deepEqual(corner(got.rgb), corner(Array.from(picture.rgb)), 'the top left corner is the scene as it was');
  assert.ok(compare(got, picture).mean > 2, 'the mandala is drawn');
});

test('no console errors or failed requests while dmt-draft and geometry were drawn', () => {
  assert.deepEqual(session.problems, []);
});
