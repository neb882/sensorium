// Slow blinks and sudden jolts in the page (FX-30), held to the Python renderer: at most 2 levels in any channel of any
// pixel, and under 0.5 on average.
//   - Each through its test profile (`tests/profiles/blinks.json`, `tests/profiles/jolts.json`) on both pictures at
//     three intensities: a still picture is open and stands in its place, so it comes back unchanged, as the Python's.
//   - Each on every frame of the disc and of the pan, each frame at its own seconds, with the Python's seed: at 24
//     frames a second (the first second: the first blink's opening, the whole first jolt) and at 8 (three seconds: the
//     whole second blink, the first two jolts).
//   - `first` (FX-91): with the first blink at 0.4 seconds every frame is the Python's, the ones before it the input, and
//     the sound's view of the blinks is the Python's `view_closed`.
//   - The starts of the blinks and the jolts, and the closedness and the knock, worked out in script equal the
//     Python's.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, samePixels } from './pagetools.mjs';
import { holdsBound, pythonSeeds } from './effecttools.mjs';
import { makeClips, pythonRender, giveFrames, runSteps, playSteps, holdsClip, levels } from './tracertools.mjs';
import { Schedule, floorGap, closedness } from '../effects/blinks.js';
import { floorGap as joltGap, knock, direction } from '../effects/jolts.js';

const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];
const FILES = { blinks: path.join(ROOT, 'tests/profiles/blinks.json'), jolts: path.join(ROOT, 'tests/profiles/jolts.json') };
const PROFILES = Object.fromEntries(Object.entries(FILES).map(([name, file]) => [name, JSON.parse(fs.readFileSync(file, 'utf8'))]));

let site, browser, session, folder, clips;
const seeds = {};
const pictures = {};

before(async () => {
  folder = tempFolder('blinks-jolts');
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
  await giveFrames(session.page, 'pan', clips.pan);
  for (const [name, file] of Object.entries(FILES)) seeds[name] = pythonSeeds(file);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const page = () => session.page;

for (const name of Object.keys(FILES)) {
  for (const pictureName of PICTURES) {
    for (const intensity of INTENSITIES) {
      test(`same as the reference, a still picture: ${name} on ${pictureName} at ${intensity}`, async () => {
        const picture = pictures[pictureName];
        const wanted = referenceRender(picture.file, FILES[name], intensity, folder, `${name}-${pictureName}-${intensity}`);
        const got = await pageRender(page(), picture, PROFILES[name], intensity);
        holdsBound(assert, `${name} ${pictureName} ${intensity}`, got, wanted);
        samePixels(got, picture, `${name}: a still picture comes back unchanged`);
      });
    }
  }
}

// A frame the effect changed, and one it left as it was, so that a test that holds every frame proves something.
for (const name of Object.keys(FILES)) {
  for (const clipName of ['disc', 'pan']) {
    for (const [intensity, fps] of [[1, 24], [0.5, 24], [1, 8], [0.5, 8]]) {
      test(`same as the reference, every frame: ${name}, ${clipName}, ${intensity}, ${fps} a second`, async () => {
        const clip = clips[clipName];
        const label = `${name}, ${clipName}, ${intensity}, ${fps} a second`;
        const wanted = pythonRender(clip, FILES[name], intensity, fps, path.join(folder, `${name}-${clipName}-${intensity}-${fps}`));
        const out = await runSteps(page(), [{ profile: PROFILES[name], options: { seeds: seeds[name] } }], playSteps(clipName, { to: clip.count - 1, fps, intensity }));
        out.forEach((frame, n) => assert.equal(frame.error, undefined, `frame ${n}: ${frame.error}`));
        holdsClip(assert, label, out, wanted);
        const changed = out.filter((frame, n) => levels(clip, frame.rgb, clip.rgb[n]) > 10).length;
        const same = out.filter((frame, n) => levels(clip, frame.rgb, clip.rgb[n]) === 0).length;
        assert.ok(changed >= 2 && same >= 2, `${label}: ${changed} frames changed and ${same} left as they were`);
      });
    }
  }
}

test('`first`: the page\'s frames are the Python\'s, open until the first blink begins, and the sound follows the same blinks', async () => {
  const profile = structuredClone(PROFILES.blinks);
  profile.name = 'blinks-first';
  profile.effects[0].params.first = [[0, 0.4]];
  const file = path.join(folder, 'blinks-first.json');
  fs.writeFileSync(file, JSON.stringify(profile));
  const clip = clips.pan;
  const wanted = pythonRender(clip, file, 1, 24, path.join(folder, 'first'));
  const out = await runSteps(page(), [{ profile, options: { seeds: pythonSeeds(file) } }], playSteps('pan', { to: clip.count - 1, fps: 24, intensity: 1 }));
  holdsClip(assert, 'blinks first 0.4', out, wanted);
  out.forEach((frame, n) => { if (n / 24 <= 0.4) assert.equal(levels(clip, frame.rgb, clip.rgb[n]), 0, `frame ${n} is open`); });
  assert.ok(out.some((frame, n) => levels(clip, frame.rgb, clip.rgb[n]) > 10), 'and a blink comes');
  const seed = pythonSeeds(file)[0];
  const count = 1200;
  const rate = 100;
  const python = JSON.parse(uv(['python', '-c', [
    'import json, numpy as np',
    'from sensorium.profile import load_profile',
    'from sensorium.effects.blinks import view_closed',
    `print(json.dumps(view_closed(load_profile(${JSON.stringify(file)}), 1.0, np.arange(${count}) / ${rate}).tolist()))`,
  ].join('\n')]));
  const script = await page().evaluate(async ({ profile, seed, count, rate }) => {
    const { viewClosed } = await import('./lib/sound/render.js');
    const { parseProfile } = await import('./lib/profile.js');
    const catalogue = await (await fetch('./effects.json')).json();
    return Array.from(viewClosed(parseProfile(profile, catalogue).effects, 1, count, rate, { seed }));
  }, { profile, seed, count, rate });
  script.forEach((value, n) => assert.ok(Math.abs(value - python[n]) < 1e-9, `the view at ${n / rate}: ${value} against ${python[n]}`));
});

test('the starts, the closedness and the knock the script works out are the Python\'s', () => {
  const [blinkSeed] = seeds.blinks;
  const [joltSeed] = seeds.jolts;
  const python = JSON.parse(uv(['python', '-c', [
    'import json',
    'from sensorium.effects import blinks, jolts',
    `b = blinks.Schedule(${blinkSeed}); b.event(120.0, 2.0, 1.0, blinks.floor_gap(0.1, 0.0), -0.1)`,
    `j = jolts.Schedule(${joltSeed}); j.event(120.0, 2.5, 0.4, jolts.floor_gap(0.5), 0.0)`,
    'c = [blinks.closedness(t / 50, 0.3, 0.4) for t in range(60)]',
    'k = [jolts.knock(t / 50, 0.5) for t in range(30)]',
    `d = [jolts.direction(n, ${joltSeed}) for n in range(8)]`,
    'print(json.dumps([b.starts, j.starts, c, k, d]))',
  ].join('\n')]));
  const b = new Schedule(blinkSeed);
  b.event(120.0, 2.0, 1.0, floorGap(0.1, 0.0), -0.1);
  const j = new Schedule(joltSeed);
  j.event(120.0, 2.5, 0.4, joltGap(0.5), 0.0);
  const c = Array.from({ length: 60 }, (_, t) => closedness(t / 50, 0.3, 0.4));
  const k = Array.from({ length: 30 }, (_, t) => knock(t / 50, 0.5));
  const d = Array.from({ length: 8 }, (_, n) => direction(n, joltSeed));
  assert.deepEqual(b.starts, python[0], 'the starts of the blinks');
  assert.deepEqual(j.starts, python[1], 'the starts of the jolts');
  assert.deepEqual(c, python[2], 'the closedness');
  k.forEach((value, n) => assert.ok(Math.abs(value - python[3][n]) < 1e-12, `the knock at ${n}: ${value} against ${python[3][n]}`));
  d.forEach((value, n) => assert.ok(Math.abs(value - python[4][n]) < 1e-12, `the direction of jolt ${n}`));
});

test('no console errors or failed requests during the tests of blinks and jolts', () => {
  assert.deepEqual(session.problems, []);
});
