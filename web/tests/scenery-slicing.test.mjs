// Scenery slicing in the page (FX-32), held to the Python renderer: at most 2 levels in any channel of any pixel, and
// under 0.5 on average.
//   - Through `tests/profiles/slices.json` on both pictures at three intensities (a still is the height of the first
//     cycle), and with upright and slanted cuts.
//   - Through the frames of the disc clip at their own seconds, with the lag of 0.25 seconds that the profile reaches
//     at 1, at two intensities and two frame rates, with the Python's seed; a redraw, and a time that goes back.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare, samePixels } from './pagetools.mjs';
import { profileOf, writeProfile, holdsBound, pythonSeeds } from './effecttools.mjs';
import { FPS, makeClips, pythonRender, giveFrames, runSteps, playSteps, holdsClip, levels } from './tracertools.mjs';
import { cuts, shares, delays, phase } from '../effects/scenery-slicing.js';

const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];
const SLICES = path.join(ROOT, 'tests/profiles/slices.json');
const slices = JSON.parse(fs.readFileSync(SLICES, 'utf8'));

let site, browser, session, folder, clips, seeds;
const pictures = {};

before(async () => {
  folder = tempFolder('scenery-slicing');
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
  seeds = pythonSeeds(SLICES);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const page = () => session.page;

test('the cuts, shares, delays and phases the script works out are the Python\'s', () => {
  const python = JSON.parse(uv(['python', '-c', [
    'import json',
    'from sensorium.effects.scenery_slicing import cuts, shares, delays, phase',
    `s = ${seeds[0]}`,
    'print(json.dumps([[cuts(n, w, u, s), shares(n, s), delays(n, s)] for n in (0, 1, 7) for w, u in ((8.0, 0.5), (13.5, 1.0))] + [phase(t, c) for t in (0.0, 1.0, 2.9999999, 3.0, 7.25) for c in (2.0, 6.0)]))',
  ].join('\n')]));
  const mine = [];
  for (const n of [0, 1, 7]) for (const [w, u] of [[8.0, 0.5], [13.5, 1.0]]) mine.push([cuts(n, w, u, seeds[0]), shares(n, seeds[0]), delays(n, seeds[0])]);
  for (const t of [0.0, 1.0, 2.9999999, 3.0, 7.25]) for (const c of [2.0, 6.0]) mine.push(phase(t, c));
  assert.deepEqual(mine, python);
});

for (const pictureName of PICTURES) {
  for (const intensity of INTENSITIES) {
    test(`same as the reference: scenery-slicing on ${pictureName} at ${intensity}`, async () => {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, SLICES, intensity, folder, `slices-${pictureName}-${intensity}`);
      const got = await pageRender(page(), picture, slices, intensity, undefined, { seeds });
      holdsBound(assert, `slices ${pictureName} ${intensity}`, got, wanted);
      if (intensity === 1) assert.ok(compare(got, picture).max > 2, `scenery-slicing left ${pictureName} as it was`);
    });
  }
}

// Upright cuts, and slanted cuts at their most uneven with a part of a slice: a test of the way across and along.
const settings = [
  { angle: 90, slices: 6, uneven: 0 },
  { angle: 30, slices: 13.5, uneven: 1 },
  { angle: 150, slices: 3, uneven: 0.5 },
];
for (const setting of settings) {
  const label = Object.entries(setting).map(([k, v]) => `${k} ${v}`).join(', ');
  test(`a setting matches the reference: ${label}`, async () => {
    const params = { shift: [[0, 0], [1, 0.1]] };
    for (const [k, v] of Object.entries(setting)) params[k] = [[0, v], [1, v]];
    const data = profileOf('scenery-slicing', params);
    const file = writeProfile(folder, data, `setting-${label}`);
    const wanted = referenceRender(pictures.chart.file, file, 1, folder, `setting-${label.replace(/[^a-z0-9.-]+/g, '_')}-ref`);
    const got = await pageRender(page(), pictures.chart, data, 1, undefined, { seeds: pythonSeeds(file) });
    holdsBound(assert, `slices ${label}`, got, wanted);
    assert.ok(compare(got, pictures.chart).max > 2, `${label} left the chart as it was`);
  });
}

for (const [intensity, fps] of [[0.5, 24], [1, 24], [1, 30]]) {
  test(`same as the reference, every frame: slices.json, disc, ${intensity}, ${fps} a second`, async () => {
    const clip = clips.disc;
    const label = `slices, disc, ${intensity}, ${fps} a second`;
    const wanted = pythonRender(clip, SLICES, intensity, fps, path.join(folder, `slices-${intensity}-${fps}`));
    const out = await runSteps(page(), [{ profile: slices, options: { seeds } }], playSteps('disc', { to: clip.count - 1, fps, intensity }));
    out.forEach((frame, n) => assert.equal(frame.error, undefined, `frame ${n}: ${frame.error}`));
    holdsClip(assert, label, out, wanted);
  });
}

test('with the lag alone, a slice shows an earlier frame than its neighbour, as in the Python', async () => {
  const clip = clips.disc;
  const data = profileOf('scenery-slicing', { lag: [[0, 0], [1, 0.25]], slices: [[0, 4], [1, 4]], uneven: [[0, 0], [1, 0]] });
  const file = writeProfile(folder, data, 'lag-alone');
  const wanted = pythonRender(clip, file, 1, FPS, path.join(folder, 'lag-alone'));
  const out = await runSteps(page(), [{ profile: data, options: { seeds: pythonSeeds(file) } }], playSteps('disc', { to: clip.count - 1 }));
  holdsClip(assert, 'lag alone, disc', out, wanted);
  const late = out.filter((frame, n) => levels(clip, frame.rgb, clip.rgb[n]) > 20).length;
  assert.ok(late > clip.count / 2, `only ${late} frames show some slice from an earlier frame`);
});

test('a redraw takes nothing in: the frames after it match the Python', async () => {
  const clip = clips.disc;
  const wanted = pythonRender(clip, SLICES, 1, FPS, path.join(folder, 'slices-redraw'));
  const redraw = { frames: 'disc', frame: 9, seconds: 9 / FPS, repeat: true };
  const steps = [...playSteps('disc', { to: 9 }), redraw, ...playSteps('disc', { from: 10, to: clip.count - 1 })];
  const out = await runSteps(page(), [{ profile: slices, options: { seeds } }], steps);
  out.forEach((frame, n) => assert.equal(frame.error, undefined, `step ${n}: ${frame.error}`));
  samePixels(out[10], out[9], 'a redraw of frame 9');
  holdsClip(assert, 'a redraw of frame 9, then on to the end', [...out.slice(0, 10), ...out.slice(11)], wanted);
});

test('a new frame whose time goes back starts again: the frames after it match a fresh Python instance handed them at those times', async () => {
  const clip = clips.disc;
  const restart = 5 / FPS;
  const steps = [...playSteps('disc', { to: 9 })];
  for (let n = 10; n < clip.count; n++) steps.push({ frames: 'disc', frame: n, seconds: restart + (n - 10) / FPS });
  const out = await runSteps(page(), [{ profile: slices, options: { seeds } }], steps);
  out.forEach((frame, n) => assert.equal(frame.error, undefined, `step ${n}: ${frame.error}`));
  // The Python's command line starts every clip at 0 seconds, so the reference is a fresh instance of the effect, with
  // the seed the renderer gave it, handed the disc's frames from 10 on at the page's times.
  const fresh = path.join(folder, 'slices-fresh');
  uv(['python', '-c', [
    'import numpy as np',
    'from pathlib import Path',
    'from sensorium.io import read_image, write_image',
    'from sensorium.effects import Context, FrameInfo',
    'from sensorium.effects.scenery_slicing import ScenerySlicing',
    'from sensorium.profile import load_profile',
    `use = load_profile(${JSON.stringify(SLICES)}).effects[0]`,
    `effect = ScenerySlicing(Context(${clip.width}, ${clip.height}, ${FPS}.0, np.random.default_rng(0)))`,
    `effect.seed = ${seeds[0]}`,
    `out = Path(${JSON.stringify(fresh)})`,
    'out.mkdir(parents=True, exist_ok=True)',
    `for k, f in enumerate(sorted(Path(${JSON.stringify(clip.folder)}).glob("*.png"))[10:]):`,
    `    t = ${restart} + k / ${FPS}.0`,
    '    got = effect.apply(read_image(f).astype(np.float64) / 255.0, use.values(1.0, t, 1.0), FrameInfo(k, t))',
    '    write_image(out / f"{k:04d}.png", np.rint(np.clip(got, 0, 1) * 255).astype(np.uint8))',
  ].join('\n')]);
  const files = fs.readdirSync(fresh).filter((f) => f.endsWith('.png')).sort();
  const reference = { count: files.length, width: clip.width, height: clip.height, rgb: files.map((f) => readPng(path.join(fresh, f)).rgb) };
  holdsClip(assert, 'time goes back to 5 / 24 seconds, frames 10 on against a fresh start there', out.slice(10), reference);
});

test('no console errors or failed requests during the tests of scenery slicing', () => {
  assert.deepEqual(session.problems, []);
});
