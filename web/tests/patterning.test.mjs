// Patterns on surfaces in the page (WB-25), held to the Python renderer
// (sensorium/effects/environmental_patterning.py): tests/profiles/patterning.json on both test pictures and on
// web/photo.png at three intensities, the frames at 0 and 2 seconds of a clip, and `texture` and `ceiling` (FX-24)
// above their defaults on the three pictures, and `adapt` (FX-70) over tools/scenes.py's scenes. The bound is the same as everywhere: 2 levels at most in any channel of
// any pixel, and under 0.5 on average.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare, samePixels } from './pagetools.mjs';
import { referenceClip, holdsBound, profileOf, writeProfile, slug } from './effecttools.mjs';

const INTENSITIES = [0.25, 0.5, 1];
const PROFILE = path.join(ROOT, 'tests/profiles/patterning.json');

let site, browser, session, folder, profile;
const pictures = {};

before(async () => {
  folder = tempFolder('patterning');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  for (const name of ['chart', 'scene']) {
    const file = path.join(folder, `${name}.png`);
    uv(['sensorium', 'synth', name, file]);
    pictures[name] = { file, ...readPng(file) };
  }
  const photo = path.join(ROOT, 'web/photo.png');
  pictures.photo = { file: photo, ...readPng(photo) };
  profile = JSON.parse(fs.readFileSync(PROFILE, 'utf8'));
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

for (const pictureName of ['chart', 'scene', 'photo']) {
  for (const intensity of INTENSITIES) {
    test(`same as the reference: patterning on ${pictureName} at ${intensity}`, async () => {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, PROFILE, intensity, folder, `${pictureName}-${intensity}`);
      const got = await pageRender(session.page, picture, profile, intensity);
      holdsBound(assert, `patterning ${pictureName} ${intensity}`, got, wanted);
      if (intensity === 1) assert.ok(compare(got, picture).max > 2, `patterning left ${pictureName} as it was`);
    });
  }
}

test('the frames of a clip match the reference at 0 and 2 seconds', async () => {
  // Three copies of the photograph at 1 frame a second: frames 0 and 2 are at 0 and 2 seconds. At `speed` 0.3 the
  // ridges have crept 0.6 of a ridge by then.
  const wanted = referenceClip(pictures.photo.file, PROFILE, 1, folder, 'clip', 3);
  const first = await pageRender(session.page, pictures.photo, profile, 1, undefined, { seconds: 0 });
  const last = await pageRender(session.page, pictures.photo, profile, 1, undefined, { seconds: 2 });
  holdsBound(assert, 'patterning at 0 seconds', first, wanted[0]);
  holdsBound(assert, 'patterning at 2 seconds', last, wanted[2]);
  assert.ok(compare(first, last).max > 2, 'the frames at 0 and 2 seconds do not differ');
});

// FX-24: the test profile with `texture` 1 and `ceiling` 0.8, and with `texture` 0.5 and `ceiling` 0.65, on the three
// pictures at 1. Each moves the scene's picture (its sky and sun lose ridges).
const PLACED = [
  ['texture 1, ceiling 0.8', { texture: [[0, 1]], ceiling: [[0, 0.8]] }],
  ['texture 0.5, ceiling 0.65', { texture: [[0, 0.5]], ceiling: [[0, 0.65]] }],
];

for (const [label, extra] of PLACED) {
  test(`same as the reference: patterning with ${label}`, async () => {
    const placed = profileOf('environmental-patterning', { ...profile.effects[0].params, ...extra });
    const file = writeProfile(folder, placed, `placed ${label}`);
    for (const pictureName of ['chart', 'scene', 'photo']) {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, file, 1, folder, `placed-${slug(label)}-${pictureName}`);
      const got = await pageRender(session.page, picture, placed, 1);
      holdsBound(assert, `patterning with ${label} on ${pictureName}`, got, wanted);
    }
    const plain = await pageRender(session.page, pictures.scene, profile, 1);
    const got = await pageRender(session.page, pictures.scene, placed, 1);
    assert.ok(compare(got, plain).max > 2, `${label} gave the same scene as the test profile`);
  });
}

// --- FX-70: patterns that show at night ------------------------------------------------------------------------------
// tools/scenes.py's scenes at 640 by 360, made by importing `scenes()` from the file by its path (tools/ is not a
// package), and the patterning's figures in the psilocybin and LSD drafts at intensity 1 (version 0), with `speed` 0,
// both read by the Python.
const SCENES = `
import importlib.util, json, sys
import numpy as np
from PIL import Image
from sensorium.profile import parse_profile
folder = sys.argv[1]
spec = importlib.util.spec_from_file_location("fx70_scenes", "tools/scenes.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
for name, levels in module.scenes().items():
    Image.fromarray(levels).save(f"{folder}/{name}.png")
Image.fromarray(np.zeros((90, 160, 3), np.uint8)).save(f"{folder}/black.png")
figures = {}
for draft in ("psilocybin", "lsd"):
    profile = parse_profile(json.load(open(f"web/profiles/{draft}-draft.json", encoding="utf-8")))
    figures[draft] = next(u for u in profile.effects if u.effect.name == "environmental-patterning").values(1.0)
print(json.dumps(figures))
`;

let scenes, figures;
function sceneSetup() {
  if (scenes) return;
  figures = JSON.parse(uv(['python', '-c', SCENES, folder]).trim().split('\n').pop());
  scenes = {};
  for (const name of ['moss', 'forest', 'dusk', 'night', 'room', 'black']) {
    const file = path.join(folder, `${name}.png`);
    scenes[name] = { file, ...readPng(file) };
  }
}

/** A profile of the patterning alone at a draft's figures at intensity 1, with `speed` 0 and this `adapt`. */
function draftPatterning(draft, adapt) {
  const params = {};
  for (const [name, value] of Object.entries(figures[draft])) params[name] = [[0, value]];
  params.depth = [[0, 0], [1, figures[draft].depth]];
  params.speed = [[0, 0]];
  params.adapt = [[0, adapt]];
  return profileOf('environmental-patterning', params);
}

const toLinear = (level) => {
  const s = level / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

/** The order's "change": per pixel the mean over the channels of |out - in| / max(in, 0.002) in linear light, averaged
 * over the pixels whose mean 8-bit level is 5 or more. */
function change(input, output) {
  let total = 0, count = 0;
  for (let i = 0; i < input.rgb.length; i += 3) {
    if ((input.rgb[i] + input.rgb[i + 1] + input.rgb[i + 2]) / 3 < 5) continue;
    let each = 0;
    for (let c = 0; c < 3; c++) {
      const a = toLinear(input.rgb[i + c]);
      each += Math.abs(toLinear(output.rgb[i + c]) - a) / Math.max(a, 0.002);
    }
    total += each / 3;
    count += 1;
  }
  return total / count;
}

for (const draft of ['psilocybin', 'lsd']) {
  test(`FX-70: with adapt 1 at the ${draft} draft's figures, night keeps its ridges and agrees with the Python`, async () => {
    sceneSetup();
    const profile = draftPatterning(draft, 1);
    const file = writeProfile(folder, profile, `fx70-${draft}`);
    const got = {};
    for (const name of ['moss', 'night', 'dusk']) got[name] = await pageRender(session.page, scenes[name], profile, 1);
    const onMoss = change(scenes.moss, got.moss);
    const atNight = change(scenes.night, got.night);
    console.log(`${draft}: change on moss ${onMoss.toFixed(4)}, on night with adapt 1 ${atNight.toFixed(4)}`);
    assert.ok(atNight >= 0.8 * onMoss, `night's change ${atNight} is under 0.8 of moss's ${onMoss}`);
    for (const name of ['night', 'dusk']) {
      const wanted = referenceRender(scenes[name].file, file, 1, folder, `fx70-${draft}-${name}`);
      holdsBound(assert, `patterning at the ${draft} draft's figures with adapt 1 on ${name}`, got[name], wanted);
    }
    // The same pixels a second time.
    samePixels(await pageRender(session.page, scenes.night, profile, 1), got.night, 'two renders of night differ');
  });

  test(`FX-70: adapt 1 leaves moss and forest as adapt 0 draws them, at the ${draft} draft's figures`, async () => {
    sceneSetup();
    for (const name of ['forest', 'moss']) {
      const adapted = await pageRender(session.page, scenes[name], draftPatterning(draft, 1), 1);
      const plain = await pageRender(session.page, scenes[name], draftPatterning(draft, 0), 1);
      samePixels(adapted, plain, `adapt 1 moved ${name}`);
    }
  });

  test(`FX-70: the ${draft} draft at intensity 0 gives the night scene back`, async () => {
    sceneSetup();
    const whole = JSON.parse(fs.readFileSync(path.join(ROOT, `web/profiles/${draft}-draft.json`), 'utf8'));
    samePixels(await pageRender(session.page, scenes.night, whole, 0), scenes.night, `the ${draft} draft at 0 moved night`);
  });
}

test('FX-70: a black frame with adapt 1 stays black', async () => {
  sceneSetup();
  samePixels(await pageRender(session.page, scenes.black, draftPatterning('psilocybin', 1), 1), scenes.black, 'the black frame moved');
});

test('no console errors or failed requests while the effect was rendered', () => {
  assert.deepEqual(session.problems, []);
});
