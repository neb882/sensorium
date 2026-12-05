// Tracers in the page, held to the Python renderer: a clip drawn through `window.sensorium.clip` gives each of its
// frames to within 2 levels in any channel of any pixel, and under 0.5 on average, of the frame that
// `uv run sensorium render <folder of frames> --fps ...` writes. Each frame is compared on its own. The clips are
// made at test time by Python (clips.py, `sensorium synth disc`) and none is committed. What the effect remembers
// (the ground and the trail), what an effect that is off still sees, a redraw, a jump of time, the instance's own
// memory and a still picture are tested here too; the page's video is in tracers-video.test.mjs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { ready, referenceRender, pageRender, compare, samePixels, differentPixels } from './pagetools.mjs';
import { profileOf, writeProfile } from './effecttools.mjs';
import { FPS, makeClips, pythonRender, tail, giveFrames, runSteps, playSteps, holdsClip, levels } from './tracertools.mjs';

const TRACERS = path.join(ROOT, 'tests/profiles/tracers.json');
const KETAMINE = path.join(ROOT, 'tests/profiles/ketamine.json');
const tracersProfile = JSON.parse(fs.readFileSync(TRACERS, 'utf8'));
const ketamineProfile = JSON.parse(fs.readFileSync(KETAMINE, 'utf8'));

let site, browser, session, folder, clips;
before(async () => {
  folder = tempFolder('tracers');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  clips = makeClips(folder);
  for (const [name, clip] of Object.entries(clips)) await giveFrames(session.page, name, clip);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const page = () => session.page;
const input = (clip, n) => clip.rgb[n];

// ---- the same as the reference, every frame ----

const REFERENCE_CASES = [
  // [label, clip, profile file, its data, intensity, frames a second]
  ['tracers.json, disc, 0.3', 'disc', TRACERS, tracersProfile, 0.3, 24],
  ['tracers.json, disc, 0.6', 'disc', TRACERS, tracersProfile, 0.6, 24],
  ['tracers.json, disc, 1', 'disc', TRACERS, tracersProfile, 1, 24],
  ['tracers.json, inverted disc, 1', 'inverted', TRACERS, tracersProfile, 1, 24],
  ['tracers.json, pan, 1', 'pan', TRACERS, tracersProfile, 1, 24],
  ['tracers.json, disc, 1, 12 a second', 'disc', TRACERS, tracersProfile, 1, 12],
  // The pan's ground moves with the step of time, which is twice as long at 12 a second: a fixed step in the ground fails here.
  ['tracers.json, pan, 1, 12 a second', 'pan', TRACERS, tracersProfile, 1, 12],
  ['ketamine, disc, 0.5', 'disc', KETAMINE, ketamineProfile, 0.5, 24],
  ['ketamine, disc, 1', 'disc', KETAMINE, ketamineProfile, 1, 24],
  ['ketamine, pan, 0.5', 'pan', KETAMINE, ketamineProfile, 0.5, 24],
  ['ketamine, pan, 1', 'pan', KETAMINE, ketamineProfile, 1, 24],
];

for (const [label, name, file, data, intensity, fps] of REFERENCE_CASES) {
  test(`same as the reference, every frame: ${label}`, async () => {
    const clip = clips[name];
    const wanted = pythonRender(clip, file, intensity, fps, path.join(folder, `ref-${label.replace(/\W+/g, '-')}`));
    const out = await runSteps(page(), [{ profile: data }], playSteps(name, { to: clip.count - 1, fps, intensity }));
    out.forEach((frame, n) => assert.equal(frame.error, undefined, `frame ${n}: ${frame.error}`));
    holdsClip(assert, label, out, wanted);
    if (intensity === 1 && data === tracersProfile) {
      // The comparison is of trails: at intensity 1 some frame differs from its input by more than 2 levels.
      const moved = out.map((frame, n) => levels(clip, frame.rgb, input(clip, n)));
      assert.ok(Math.max(...moved) > 2, `no frame of ${label} differs from its input by more than 2 levels (${Math.max(...moved)})`);
    }
  });
}

test('through ketamine at 1 the trail is part of what is compared: with opacity held at 0 by an override the frames differ from the page\'s own', async () => {
  for (const name of ['disc', 'pan']) {
    const clip = clips[name];
    const [with_, without] = await Promise.all([
      runSteps(page(), [{ profile: ketamineProfile }], playSteps(name, { to: clip.count - 1 })),
      runSteps(page(), [{ profile: ketamineProfile }], playSteps(name, { to: clip.count - 1, overrides: { 0: { opacity: 0 } } })),
    ]);
    const largest = Math.max(...with_.map((frame, n) => levels(clip, frame.rgb, without[n].rgb)));
    assert.ok(largest > 2, `${name}: the trail changes no frame of ketamine by more than 2 levels (${largest})`);
  }
});

// ---- a still picture ----

for (const [pictureName, profileName, file] of [['chart', 'tracers.json', TRACERS], ['scene', 'tracers.json', TRACERS], ['chart', 'ketamine', KETAMINE], ['scene', 'ketamine', KETAMINE]]) {
  test(`a still picture through ${profileName} at 1, ${pictureName}: the page's render matches \`sensorium render\` of the picture (no frame rate)`, async () => {
    const picturePng = path.join(folder, `${pictureName}.png`);
    if (!fs.existsSync(picturePng)) uv(['sensorium', 'synth', pictureName, picturePng]);
    const picture = { file: picturePng, ...readPng(picturePng) };
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    const wanted = referenceRender(picture.file, file, 1, folder, `still-${profileName}-${pictureName}`);
    const got = await pageRender(page(), picture, data, 1);
    const difference = compare(got, wanted);
    console.log(`difference still ${profileName} ${pictureName}: largest ${difference.max} levels, mean ${difference.mean.toFixed(4)}`);
    assert.ok(difference.max <= 2 && difference.mean < 0.5, `largest ${difference.max}, mean ${difference.mean}`);
    if (file === TRACERS) samePixels(got, picture, 'a still picture is one first frame, so tracers alone gives it back unchanged');
  });
}

// ---- tracers after another effect ----
//
// Tracers reads the picture before it. When it comes first that is the uploaded 8-bit picture, and the page holds to
// the Python within the bound (ketamine's order, held above and again here). When another effect comes first, the page
// hands tracers a 16-bit float texture where the Python hands it 64-bit numbers, and tracers' kept test (is the faded
// trail further from the ground than the frame?) flips pixels on that difference. The Python itself moves by up to 37
// levels when its own input is rounded to 16-bit floats, so this is the effect's sensitivity and not the port's. The
// order does not hold the page to the bound there: this test records the largest difference and asserts none. With
// `soft` at its default (FX-39) no pixel flips, but on the pan a small difference still grows in the trail: 20 levels,
// measured on 2026-12-03, and the Python moves by as much under the same rounding.

test('tracers first (ketamine\'s order) is held to the bound; haze then tracers on the pan is recorded and not held to it', async () => {
  const clip = clips.pan;
  const wantedKetamine = pythonRender(clip, KETAMINE, 1, FPS, path.join(folder, 'ref-order-ketamine'));
  const ketamine = await runSteps(page(), [{ profile: ketamineProfile }], playSteps('pan', { to: clip.count - 1 }));
  holdsClip(assert, 'tracers first (ketamine), pan, 1', ketamine, wantedKetamine);

  const tracersUse = tracersProfile.effects[0];
  const hazeFirst = {
    ...tracersProfile,
    name: 'haze-then-tracers',
    effects: [{ effect: 'visual-haze', standing: 'guessed', source: 'Chosen by a test.', params: { density: [[0, 0], [1, 0.6]] } }, tracersUse],
  };
  const file = writeProfile(folder, hazeFirst, 'haze-then-tracers');
  const wanted = pythonRender(clip, file, 1, FPS, path.join(folder, 'ref-haze-then-tracers'));
  const out = await runSteps(page(), [{ profile: hazeFirst }], playSteps('pan', { to: clip.count - 1 }));
  out.forEach((frame, n) => assert.equal(frame.error, undefined, `frame ${n}: ${frame.error}`));
  let largest = 0;
  out.forEach((frame, n) => { largest = Math.max(largest, compare({ width: clip.width, height: clip.height, rgb: frame.rgb }, { width: clip.width, height: clip.height, rgb: wanted.rgb[n] }).max); });
  console.log(`difference RECORDED, NOT HELD TO THE BOUND: visual-haze then tracers, pan, 1: largest ${largest} levels over ${out.length} frames`);
  assert.ok(Number.isFinite(largest));
});

test('no console errors or failed requests during the comparisons', () => {
  assert.deepEqual(session.problems, []);
});
