// Perspective distortion and frame rate suppression in the page (FX-26), held to the Python renderer: at most 2 levels
// in any channel of any pixel, and under 0.5 on average.
//   - Perspective distortion through `tests/profiles/perspective.json` on both pictures at three intensities, on odd
//     and thin shapes, and with each strength alone and a line off the default.
//   - Frame rate suppression through `tests/profiles/stutter.json` on the disc clip, each frame at its own seconds, at
//     two intensities and two frame rates, with the Python's seed; a still picture, a redraw, a time that goes back.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare, samePixels } from './pagetools.mjs';
import { profileOf, writeProfile, holdsBound, noisyPicture, pythonSeeds } from './effecttools.mjs';
import { FPS, makeClips, pythonRender, tail, giveFrames, runSteps, playSteps, holdsClip, levels } from './tracertools.mjs';
import { holdLength } from '../effects/frame-rate-suppression.js';

const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];
const PERSPECTIVE = path.join(ROOT, 'tests/profiles/perspective.json');
const STUTTER = path.join(ROOT, 'tests/profiles/stutter.json');
const perspective = JSON.parse(fs.readFileSync(PERSPECTIVE, 'utf8'));
const stutter = JSON.parse(fs.readFileSync(STUTTER, 'utf8'));

let site, browser, session, folder, clips, seeds;
const pictures = {};

before(async () => {
  folder = tempFolder('perspective-stutter');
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
  seeds = pythonSeeds(STUTTER);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const page = () => session.page;

// ---- perspective distortion ----

for (const pictureName of PICTURES) {
  for (const intensity of INTENSITIES) {
    test(`same as the reference: perspective-distortion on ${pictureName} at ${intensity}`, async () => {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, PERSPECTIVE, intensity, folder, `perspective-${pictureName}-${intensity}`);
      const got = await pageRender(page(), picture, perspective, intensity);
      holdsBound(assert, `perspective ${pictureName} ${intensity}`, got, wanted);
      if (intensity === 1) assert.ok(compare(got, picture).max > 2, `perspective-distortion left ${pictureName} as it was`);
    });
  }
}

// Each strength alone, both ways, and the line moved: a test of the sign and the order of each step of the read.
const settings = [
  { stretch: -0.15 }, { stretch: 0.15, anchor: 0.8 }, { lean: -0.03 }, { lean: 0.03 }, { keystone: 0.1 }, { keystone: -0.1 },
];
for (const setting of settings) {
  const label = Object.entries(setting).map(([k, v]) => `${k} ${v}`).join(', ');
  test(`a setting matches the reference: ${label}`, async () => {
    const params = Object.fromEntries(Object.entries(setting).map(([k, v]) => [k, k === 'anchor' ? [[0, v], [1, v]] : [[0, 0], [1, v]]]));
    const data = profileOf('perspective-distortion', params);
    const file = writeProfile(folder, data, `setting-${label.replace(/[^a-z0-9.-]+/g, '_')}`);
    const wanted = referenceRender(pictures.scene.file, file, 1, folder, `setting-${label.replace(/[^a-z0-9.-]+/g, '_')}-ref`);
    const got = await pageRender(page(), pictures.scene, data, 1);
    holdsBound(assert, `perspective ${label}`, got, wanted);
    assert.ok(compare(got, pictures.scene).max > 2, `${label} left the scene as it was`);
  });
}

for (const [width, height] of [[53, 41], [41, 53], [1, 9], [9, 1], [1, 1]]) {
  test(`an odd shape matches the reference: perspective-distortion, ${width} by ${height}`, async () => {
    const picture = noisyPicture(folder, `odd-${width}x${height}`, width, height);
    const wanted = referenceRender(picture.file, PERSPECTIVE, 1, folder, `odd-${width}x${height}-ref`);
    const got = await pageRender(page(), picture, perspective, 1);
    holdsBound(assert, `perspective ${width}x${height}`, got, wanted);
  });
}

// ---- frame rate suppression ----

for (const [intensity, fps] of [[0.5, 24], [1, 24], [1, 30]]) {
  test(`same as the reference, every frame: stutter.json, disc, ${intensity}, ${fps} a second`, async () => {
    const clip = clips.disc;
    const label = `stutter, disc, ${intensity}, ${fps} a second`;
    const wanted = pythonRender(clip, STUTTER, intensity, fps, path.join(folder, `stutter-${intensity}-${fps}`));
    const out = await runSteps(page(), [{ profile: stutter, options: { seeds } }], playSteps('disc', { to: clip.count - 1, fps, intensity }));
    out.forEach((frame, n) => assert.equal(frame.error, undefined, `frame ${n}: ${frame.error}`));
    holdsClip(assert, label, out, wanted);
    const held = out.filter((frame, n) => levels(clip, frame.rgb, clip.rgb[n]) > 20).length;
    assert.ok(held > clip.count / 2, `${label}: only ${held} frames show an earlier frame`);
  });
}

test('the lengths of the holds the script works out are the Python\'s', () => {
  const python = JSON.parse(uv(['python', '-c', [
    'import json',
    'from sensorium.effects.frame_rate_suppression import length',
    `print(json.dumps([length(n, h, u, ${seeds[0]}) for n in range(8) for h, u in ((0.25, 0.5), (0.5, 1.0), (0.0005, 0.0))]))`,
  ].join('\n')]));
  const mine = [];
  for (let n = 0; n < 8; n++) for (const [h, u] of [[0.25, 0.5], [0.5, 1.0], [0.0005, 0.0]]) mine.push(holdLength(n, h, u, seeds[0]));
  mine.forEach((value, k) => assert.ok(value === python[k], `hold ${k}: ${value} against ${python[k]}`));
});

for (const name of PICTURES) {
  test(`a still picture through stutter.json at 1 comes back unchanged: ${name}`, async () => {
    const picture = pictures[name];
    const wanted = referenceRender(picture.file, STUTTER, 1, folder, `still-${name}`);
    const got = await pageRender(page(), picture, stutter, 1);
    samePixels(got, picture, 'a still picture is one first frame');
    samePixels(wanted, picture, 'the Python gives a still picture back');
  });
}

test('a redraw draws the frame on show and takes nothing in: the frames after it match the Python', async () => {
  const clip = clips.disc;
  const wanted = pythonRender(clip, STUTTER, 1, FPS, path.join(folder, 'stutter-redraw'));
  // Frame 9 shows an earlier frame. A redraw of frame 9 with frame 20's picture would show frame 20 if it took it in.
  const redraws = [{ frames: 'disc', frame: 9, seconds: 9 / FPS, repeat: true }, { frames: 'disc', frame: 20, seconds: 9 / FPS, repeat: true }];
  const steps = [...playSteps('disc', { to: 9 }), ...redraws, ...playSteps('disc', { from: 10, to: clip.count - 1 })];
  const out = await runSteps(page(), [{ profile: stutter, options: { seeds } }], steps);
  out.forEach((frame, n) => assert.equal(frame.error, undefined, `step ${n}: ${frame.error}`));
  assert.ok(levels(clip, out[9].rgb, clip.rgb[9]) > 20, 'frame 9 shows an earlier frame, so that the redraw is of a held frame');
  samePixels(out[10], out[9], 'a redraw of frame 9');
  samePixels(out[11], out[9], 'a redraw handed another picture');
  holdsClip(assert, 'redraws of frame 9, then on to the end', [...out.slice(0, 10), ...out.slice(12)], wanted);
});

test('a new frame whose time goes back starts again: it is the input, and the frames after it match the Python\'s render of a clip that starts there', async () => {
  const clip = clips.disc;
  const restart = 5 / FPS;
  const wanted = pythonRender(tail(clip, 10, path.join(folder, 'stutter-tail')), STUTTER, 1, FPS, path.join(folder, 'stutter-ref-tail'));
  const steps = [...playSteps('disc', { to: 9 }), { frames: 'disc', frame: 10, seconds: restart }];
  for (let n = 11; n < clip.count; n++) steps.push({ frames: 'disc', frame: n, seconds: restart + (n - 10) / FPS });
  const out = await runSteps(page(), [{ profile: stutter, options: { seeds } }], steps);
  out.forEach((frame, n) => assert.equal(frame.error, undefined, `step ${n}: ${frame.error}`));
  assert.equal(levels(clip, out[10].rgb, clip.rgb[10]), 0, 'the restarting frame is the input');
  assert.equal(levels(clip, out[11].rgb, clip.rgb[10]), 0, 'and it is held');
  holdsClip(assert, 'time goes back, frames 10 on against a clip that starts at 10', out.slice(10), wanted);
});

test('no console errors or failed requests during the tests of perspective distortion and the stutter', () => {
  assert.deepEqual(session.problems, []);
});
