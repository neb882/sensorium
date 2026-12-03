// Recursion in the page (FX-28), held to the Python renderer (sensorium/effects/recursion.py): at most 2 levels in any
// channel of any pixel, and under 0.5 on average.
//   - `tests/profiles/recursion.json` on both test pictures at three intensities (a still picture is at phase 0).
//   - Two settings at the ends of the ranges on the scene.
//   - The disc clip through the test profile, each frame at its own seconds, at two intensities, so that the phase is
//     held to the Python's as the tunnel flows.
//   - The feathered edge (FX-34): `tests/profiles/recursion-feathered.json` on both pictures at three intensities and
//     on the disc clip at 1, and a feather of 1 about a corner centre.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare } from './pagetools.mjs';
import { profileOf, writeProfile, holdsBound, slug } from './effecttools.mjs';
import { FPS, makeClips, pythonRender, giveFrames, runSteps, playSteps, holdsClip, levels } from './tracertools.mjs';

const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];
const PROFILE = path.join(ROOT, 'tests/profiles/recursion.json');
const profile = JSON.parse(fs.readFileSync(PROFILE, 'utf8'));
const FEATHERED = path.join(ROOT, 'tests/profiles/recursion-feathered.json');
const feathered = JSON.parse(fs.readFileSync(FEATHERED, 'utf8'));

let site, browser, session, folder, clips;
const pictures = {};

before(async () => {
  folder = tempFolder('recursion');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  for (const name of PICTURES) {
    const file = path.join(folder, `${name}.png`);
    uv(['sensorium', 'synth', name, file]);
    pictures[name] = { file, ...readPng(file) };
  }
  clips = makeClips(folder);
  await giveFrames(session.page, 'disc', clips.disc);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const page = () => session.page;
const steady = (v) => [[0, v], [1, v]];
const rising = (v) => [[0, 0], [1, v]];

for (const [stem, file, data] of [['recursion', PROFILE, profile], ['recursion-feathered', FEATHERED, feathered]]) {
  for (const pictureName of PICTURES) {
    for (const intensity of INTENSITIES) {
      test(`same as the reference: ${stem}.json on ${pictureName} at ${intensity}`, async () => {
        const picture = pictures[pictureName];
        const wanted = referenceRender(picture.file, file, intensity, folder, `${stem}-${pictureName}-${intensity}`);
        const got = await pageRender(page(), picture, data, intensity);
        holdsBound(assert, `${stem} ${pictureName} ${intensity}`, got, wanted);
        if (intensity === 1) assert.ok(compare(got, picture).max > 2, `${stem} left ${pictureName} as it was`);
      });
    }
  }
}

const SETTINGS = {
  'many small copies turned the other way, darkest': { amount: rising(1), copies: steady(24), scale: steady(0.8), turn: steady(-15), fade: steady(0.6) },
  'few large copies, unturned, a corner centre': { amount: rising(0.7), copies: steady(2.6), scale: steady(0.98), turn: steady(0), fade: steady(1), x: steady(0.1), y: steady(0.9) },
  'feathered all the way, many small copies, a corner centre': { amount: rising(1), copies: steady(24), scale: steady(0.8), turn: steady(12), fade: steady(0.9), feather: steady(1), x: steady(0.1), y: steady(0.2) },
};

for (const [label, params] of Object.entries(SETTINGS)) {
  test(`a setting matches the reference: ${label}`, async () => {
    const data = profileOf('recursion', params);
    const file = writeProfile(folder, data, label);
    const wanted = referenceRender(pictures.scene.file, file, 1, folder, `${slug(label)}-ref`);
    const got = await pageRender(page(), pictures.scene, data, 1);
    holdsBound(assert, `recursion ${label}`, got, wanted);
    assert.ok(compare(got, pictures.scene).max > 2, `${label} left the scene as it was`);
  });
}

for (const [stem, file, data, intensity] of [['recursion', PROFILE, profile, 0.5], ['recursion', PROFILE, profile, 1], ['recursion-feathered', FEATHERED, feathered, 1]]) {
  test(`same as the reference, every frame: ${stem}.json, disc, ${intensity}`, async () => {
    const clip = clips.disc;
    const label = `${stem}, disc, ${intensity}`;
    const wanted = pythonRender(clip, file, intensity, FPS, path.join(folder, `${stem}-disc-${intensity}`));
    const out = await runSteps(page(), [{ profile: data, options: {} }], playSteps('disc', { to: clip.count - 1, fps: FPS, intensity }));
    out.forEach((frame, n) => assert.equal(frame.error, undefined, `frame ${n}: ${frame.error}`));
    holdsClip(assert, label, out, wanted);
    // The tunnel flows: the frames of the page differ from one another by more than the disc alone moves them.
    assert.ok(levels(clip, out[0].rgb, out[6].rgb) > 20, `${label}: the tunnel did not move`);
  });
}

test('no console errors or failed requests during the tests of recursion', () => {
  assert.deepEqual(session.problems, []);
});
