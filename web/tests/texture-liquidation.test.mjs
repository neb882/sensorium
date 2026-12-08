// Texture liquidation in the page (FX-25), held to the Python renderer (sensorium/effects/texture_liquidation.py):
// tests/profiles/liquid.json on both test pictures and the photograph at three intensities, the top of the ranges on
// the photograph, pictures of odd and thin shapes, and `adapt` (FX-70) over tools/scenes.py's scenes. The bound is the same as everywhere: 2 levels at most in any
// channel of any pixel, and under 0.5 on average. Sized to what a person would see (docs/PIPELINE.md, "Working
// fast").
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare, samePixels } from './pagetools.mjs';
import { holdsBound, noisyPicture, profileOf, writeProfile } from './effecttools.mjs';

const PICTURES = ['chart', 'scene', 'photograph'];
const INTENSITIES = [0.25, 0.5, 1];
const PROFILE = path.join(ROOT, 'tests/profiles/liquid.json');
const PHOTOGRAPH = path.join(ROOT, 'docs/images/source.png');
const profile = JSON.parse(fs.readFileSync(PROFILE, 'utf8'));

let site, browser, session, folder;
const pictures = {};

before(async () => {
  folder = tempFolder('texture-liquidation');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  for (const name of ['chart', 'scene']) {
    const file = path.join(folder, `${name}.png`);
    uv(['sensorium', 'synth', name, file]);
    pictures[name] = { file, ...readPng(file) };
  }
  pictures.photograph = { file: PHOTOGRAPH, ...readPng(PHOTOGRAPH) };
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

for (const pictureName of PICTURES) {
  for (const intensity of INTENSITIES) {
    test(`same as the reference: liquid.json on ${pictureName} at ${intensity}`, async () => {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, PROFILE, intensity, folder, `${pictureName}-${intensity}`);
      const got = await pageRender(session.page, picture, profile, intensity);
      holdsBound(assert, `texture liquidation ${pictureName} ${intensity}`, got, wanted);
      // The chart is smooth gradients and flat patches, which the effect keeps: at 0.25 it changes it by under 2 levels.
      if (intensity >= 0.5) assert.ok(compare(got, picture).max > 2, `the effect left ${pictureName} as it was`);
    });
  }
}

for (const [radius, sharpness] of [[0.03, 16], [0.003, 1]]) {
  test(`same as the reference on the photograph: radius ${radius}, sharpness ${sharpness}, amount 1`, async () => {
    const data = profileOf('texture-liquidation', { amount: [[0, 0], [1, 1]], radius: [[0, radius], [1, radius]], sharpness: [[0, sharpness], [1, sharpness]] });
    const file = writeProfile(folder, data, `radius-${radius}-sharpness-${sharpness}`);
    const wanted = referenceRender(PHOTOGRAPH, file, 1, folder, `photograph-${radius}-${sharpness}`);
    const got = await pageRender(session.page, pictures.photograph, data, 1);
    holdsBound(assert, `texture liquidation radius ${radius} sharpness ${sharpness}`, got, wanted);
  });
}

for (const [width, height] of [[53, 41], [41, 53], [1, 9], [9, 1], [1, 1]]) {
  test(`an odd shape matches the reference: ${width} by ${height}`, async () => {
    const picture = noisyPicture(folder, `odd-${width}x${height}`, width, height);
    assert.deepEqual([picture.width, picture.height], [width, height]);
    const wanted = referenceRender(picture.file, PROFILE, 1, folder, `odd-${width}x${height}-ref`);
    const got = await pageRender(session.page, picture, profile, 1);
    holdsBound(assert, `texture liquidation ${width}x${height}`, got, wanted);
  });
}

// --- FX-70: edges kept at night ---------------------------------------------------------------------------------------
// tools/scenes.py's scenes at 640 by 360, made by importing `scenes()` from the file by its path (tools/ is not a
// package). The figures are the psilocybin draft's at intensity 1: amount 0.75, radius 0.01, sharpness at its default 8
// (tests/test_texture_liquidation.py holds them to the draft).
const SCENES = `
import importlib.util, sys
import numpy as np
from PIL import Image
folder = sys.argv[1]
spec = importlib.util.spec_from_file_location("fx70_scenes", "tools/scenes.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
for name, levels in module.scenes().items():
    Image.fromarray(levels).save(f"{folder}/{name}.png")
Image.fromarray(np.zeros((54, 96, 3), np.uint8)).save(f"{folder}/black.png")
`;

let scenes;
function sceneSetup() {
  if (scenes) return;
  uv(['python', '-c', SCENES, folder]);
  scenes = {};
  for (const name of ['moss', 'forest', 'dusk', 'night', 'black']) {
    const file = path.join(folder, `${name}.png`);
    scenes[name] = { file, ...readPng(file) };
  }
}

const draftLiquidation = (adapt) =>
  profileOf('texture-liquidation', { amount: [[0, 0], [1, 0.75]], radius: [[0, 0.01]], sharpness: [[0, 8]], adapt: [[0, adapt]] });

/** The order's "kept": the mean of the length of numpy's gradient of the output's lightness, over the same of the input's. */
function kept(input, output) {
  const edges = (picture) => {
    const { width, height, rgb } = picture;
    const lightness = new Float64Array(width * height);
    for (let i = 0; i < lightness.length; i++) {
      const [r, g, b] = [0, 1, 2].map((c) => {
        const s = rgb[3 * i + c] / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      lightness[i] = Math.cbrt(0.2126 * r + 0.7152 * g + 0.0722 * b);
    }
    const at = (x, y) => lightness[y * width + x];
    // numpy's gradient: the central difference inside, the one-sided difference at the two ends.
    const along = (p, n, read) => (p === 0 ? read(1) - read(0) : p === n - 1 ? read(p) - read(p - 1) : 0.5 * (read(p + 1) - read(p - 1)));
    let total = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const down = along(y, height, (j) => at(x, j));
        const across = along(x, width, (i) => at(i, y));
        total += Math.hypot(down, across);
      }
    }
    return total / (width * height);
  };
  return edges(output) / edges(input);
}

test('FX-70: with adapt 1 night keeps its edges as moss does, and agrees with the Python on night and dusk', async () => {
  sceneSetup();
  const profile = draftLiquidation(1);
  const file = writeProfile(folder, profile, 'fx70-liquidation');
  const got = {};
  for (const name of ['moss', 'night', 'dusk']) got[name] = await pageRender(session.page, scenes[name], profile, 1);
  const onMoss = kept(scenes.moss, got.moss);
  const atNight = kept(scenes.night, got.night);
  console.log(`kept on moss ${onMoss.toFixed(4)}, on night with adapt 1 ${atNight.toFixed(4)}`);
  assert.ok(Math.abs(atNight - onMoss) <= 0.15 * onMoss, `kept on night ${atNight} is not within 15 percent of moss's ${onMoss}`);
  for (const name of ['night', 'dusk']) {
    const wanted = referenceRender(scenes[name].file, file, 1, folder, `fx70-liquidation-${name}`);
    holdsBound(assert, `texture liquidation with adapt 1 on ${name}`, got[name], wanted);
  }
  samePixels(await pageRender(session.page, scenes.night, profile, 1), got.night, 'two renders of night differ');
});

test('FX-70: adapt 1 leaves moss and forest as adapt 0 draws them', async () => {
  sceneSetup();
  for (const name of ['forest', 'moss']) {
    const adapted = await pageRender(session.page, scenes[name], draftLiquidation(1), 1);
    const plain = await pageRender(session.page, scenes[name], draftLiquidation(0), 1);
    samePixels(adapted, plain, `adapt 1 moved ${name}`);
  }
});

test('FX-70: a black frame with adapt 1 stays black', async () => {
  sceneSetup();
  samePixels(await pageRender(session.page, scenes.black, draftLiquidation(1), 1), scenes.black, 'the black frame moved');
});

test('no console errors or failed requests while the texture was smoothed', () => {
  assert.deepEqual(session.problems, []);
});
