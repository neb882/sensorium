// Tracers as separate copies in the page (FX-20), held to the Python renderer: the frames of the disc clip drawn
// through `window.sensorium.clip` with `tests/profiles/trail-copies.json` are, each on its own, within 2 levels in any
// channel of any pixel and under 0.5 on average of the frames `uv run sensorium render <folder> --fps ...` writes. A
// still picture comes back unchanged, a redraw takes nothing in, and a time that goes back starts the copies again.
// What tracers remembers as one smooth trail is in tracers.test.mjs and tracers-memory.test.mjs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { ready, referenceRender, pageRender, samePixels } from './pagetools.mjs';
import { holdsBound } from './effecttools.mjs';
import { FPS, makeClips, pythonRender, tail, giveFrames, runSteps, playSteps, holdsClip, levels } from './tracertools.mjs';
import { copyCount, strength } from '../effects/tracers.js';

const COPIES = path.join(ROOT, 'tests/profiles/trail-copies.json');
const profile = JSON.parse(fs.readFileSync(COPIES, 'utf8'));

let site, browser, session, folder, clips;
before(async () => {
  folder = tempFolder('tracers-copies');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  clips = makeClips(folder);
  await giveFrames(session.page, 'disc', clips.disc);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const page = () => session.page;

// The gap of the profile is an eighth of a second: three frames at 24 a second, so every moment lies on a frame. At 30
// a second the moments lie between frames, and each is kept from the first frame after it.
for (const [intensity, fps] of [[0.5, 24], [1, 24], [1, 30]]) {
  test(`same as the reference, every frame: trail-copies.json, disc, ${intensity}, ${fps} a second`, async () => {
    const clip = clips.disc;
    const label = `trail-copies, disc, ${intensity}, ${fps} a second`;
    const wanted = pythonRender(clip, COPIES, intensity, fps, path.join(folder, `ref-${intensity}-${fps}`));
    const out = await runSteps(page(), [{ profile }], playSteps('disc', { to: clip.count - 1, fps, intensity }));
    out.forEach((frame, n) => assert.equal(frame.error, undefined, `frame ${n}: ${frame.error}`));
    holdsClip(assert, label, out, wanted);
    const moved = Math.max(...out.map((frame, n) => levels(clip, frame.rgb, clip.rgb[n])));
    assert.ok(moved > 20, `no frame of ${label} differs from its input by more than 20 levels (${moved}): no copy was drawn`);
  });
}

test('the copies are other pictures than the smooth trail: with `copies` held at 0 by an override the frames differ', async () => {
  const clip = clips.disc;
  const [copies, smooth] = await Promise.all([
    runSteps(page(), [{ profile }], playSteps('disc', { to: clip.count - 1 })),
    runSteps(page(), [{ profile }], playSteps('disc', { to: clip.count - 1, overrides: { 0: { copies: 0 } } })),
  ]);
  assert.ok(Math.max(...copies.map((frame, n) => levels(clip, frame.rgb, smooth[n].rgb))) > 20);
});

for (const name of ['chart', 'scene']) {
  for (const intensity of [0.25, 0.5, 1]) {
    test(`a still picture through trail-copies.json at ${intensity}, ${name}: the page's render matches \`sensorium render\`, and is the picture`, async () => {
      const file = path.join(folder, `${name}.png`);
      if (!fs.existsSync(file)) uv(['sensorium', 'synth', name, file]);
      const picture = { file, ...readPng(file) };
      const wanted = referenceRender(file, COPIES, intensity, folder, `still-${name}-${intensity}`);
      const got = await pageRender(page(), picture, profile, intensity);
      holdsBound(assert, `still ${name} ${intensity}`, got, wanted);
      samePixels(got, picture, 'a still picture is one first frame, so it comes back unchanged');
    });
  }
}

test('a redraw is the same pixels as the draw before it and takes nothing in: the frames after it match the Python', async () => {
  const clip = clips.disc;
  const wanted = pythonRender(clip, COPIES, 1, FPS, path.join(folder, 'ref-redraw'));
  // Frame 11 has three copies on show. Frame 12 lies on a moment: a redraw that took the frame in would keep it twice.
  const redraws = [11, 12].flatMap((n) => [n, n].map(() => ({ frames: 'disc', frame: n, seconds: n / FPS, repeat: true })));
  const steps = [...playSteps('disc', { to: 11 }), redraws[0], redraws[1], ...playSteps('disc', { from: 12, to: 12 }), redraws[2], redraws[3], ...playSteps('disc', { from: 13, to: 23 })];
  const out = await runSteps(page(), [{ profile }], steps);
  out.forEach((frame, n) => assert.equal(frame.error, undefined, `step ${n}: ${frame.error}`));
  samePixels(out[12], out[11], 'a redraw of frame 11');
  samePixels(out[13], out[11], 'and again');
  samePixels(out[15], out[14], 'a redraw of frame 12');
  samePixels(out[16], out[14], 'and again');
  assert.ok(levels(clip, out[11].rgb, clip.rgb[11]) > 20, 'frame 11 has copies on show, so that the redraw is of copies');
  holdsClip(assert, 'redraws of frames 11 and 12, then on to 23', [...out.slice(0, 12), out[14], ...out.slice(17)], wanted);
});

test('a new frame whose time goes back starts the copies again: it is the input, and the frames after it match the Python\'s render of a clip that starts there', async () => {
  const clip = clips.disc;
  const restart = 5 / FPS;
  const wanted = pythonRender(tail(clip, 10, path.join(folder, 'tail')), COPIES, 1, FPS, path.join(folder, 'ref-tail'));
  const steps = [...playSteps('disc', { to: 9 }), { frames: 'disc', frame: 10, seconds: restart }];
  for (let n = 11; n < clip.count; n++) steps.push({ frames: 'disc', frame: n, seconds: restart + (n - 10) / FPS });
  const out = await runSteps(page(), [{ profile }], steps);
  out.forEach((frame, n) => assert.equal(frame.error, undefined, `step ${n}: ${frame.error}`));
  assert.equal(levels(clip, out[10].rgb, clip.rgb[10]), 0, 'the restarting frame is the input');
  holdsClip(assert, 'time goes back, frames 10 to 23 against a clip that starts at 10', out.slice(10), wanted);
  // Without the restart frame 11 would hold the copies kept at frames 3, 6 and 9: it must not.
  const whole = pythonRender(clip, COPIES, 1, FPS, path.join(folder, 'ref-whole'));
  assert.ok(levels(clip, out[11].rgb, whole.rgb[11]) > 20, 'frame 11 is not the frame of a clip that never restarted');
});

test('the count and the strength the script works out are the Python\'s', () => {
  const python = JSON.parse(uv(['python', '-c', [
    'import json',
    'from sensorium.effects.tracers import copy_count, strength',
    'print(json.dumps({"counts": [copy_count(c) for c in (0, 0.49, 0.5, 2.5, 3.49, 6)],',
    '  "left": [strength(a, 3, 0.125, 1.0) for a in (0.0, 1 / 24, 0.2, 0.375, 0.5)]}))',
  ].join('\n')]));
  assert.deepEqual([0, 0.49, 0.5, 2.5, 3.49, 6].map(copyCount), python.counts);
  [0.0, 1 / 24, 0.2, 0.375, 0.5].forEach((age, n) => assert.ok(Math.abs(strength(age, 3, 0.125, 1.0) - python.left[n]) < 1e-12, `age ${age}`));
});

test('no console errors or failed requests during the tests of the copies', () => {
  assert.deepEqual(session.problems, []);
});
