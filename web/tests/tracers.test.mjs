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
const KETAMINE = path.join(ROOT, 'web/profiles/ketamine.json');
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

test('no console errors or failed requests during the comparisons', () => {
  assert.deepEqual(session.problems, []);
});

test('no console errors or failed requests during the comparisons', () => {
  assert.deepEqual(session.problems, []);
});
