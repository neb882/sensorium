// The dark edge as moving smoke (FX-31) in the page, held to the Python render: tests/profiles/edge.json as it is
// and tests/profiles/smoky-edge.json (`smoke` 1, `surge` 1, `spare` 0.7), each with the Python's seed given, on both
// pictures at three intensities, and the smoky edge at 0, 2.5 and 5 seconds of a clip, where the smoke has drifted
// and the edge has surged. The bound is the same as everywhere: 2 levels at most in any channel of any pixel, and
// under 0.5 on average.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare } from './pagetools.mjs';
import { pythonSeeds, referenceClip, holdsBound } from './effecttools.mjs';

const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];
const PROFILES = ['edge', 'smoky-edge'];

let site, browser, session, folder;
const pictures = {};
const profiles = {};

before(async () => {
  folder = tempFolder('smoky-edge');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  for (const name of PICTURES) {
    const file = path.join(folder, `${name}.png`);
    uv(['sensorium', 'synth', name, file]);
    pictures[name] = { file, ...readPng(file) };
  }
  for (const name of PROFILES) {
    const file = path.join(ROOT, 'tests/profiles', `${name}.json`);
    profiles[name] = { file, data: JSON.parse(fs.readFileSync(file, 'utf8')), seeds: pythonSeeds(file) };
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

for (const name of PROFILES) {
  test(`${name} matches the reference on both pictures at three intensities`, async () => {
    const profile = profiles[name];
    assert.ok(Number.isInteger(profile.seeds[0]), 'the Python effect drew a seed');
    for (const pictureName of PICTURES) {
      for (const intensity of INTENSITIES) {
        const label = `${name}-${pictureName}-${intensity}`;
        const wanted = referenceRender(pictures[pictureName].file, profile.file, intensity, folder, label);
        const got = await pageRender(session.page, pictures[pictureName], profile.data, intensity, undefined, { seeds: profile.seeds });
        holdsBound(assert, label, got, wanted);
        if (name === 'smoky-edge' && intensity === 1) {
          // The comparison is of a picture the smoke changed: the still edge is another one.
          const still = await pageRender(session.page, pictures[pictureName], profiles.edge.data, 1, undefined, { seeds: profile.seeds });
          assert.ok(compare(got, still).max > 2, `${label}: the smoky edge gave the same picture as the still edge`);
        }
      }
    }
  });
}

test('smoky-edge matches the reference at 0, 2.5 and 5 seconds of a clip', async () => {
  const profile = profiles['smoky-edge'];
  const fps = 0.4; // frame n is at 2.5n seconds
  const wanted = referenceClip(pictures.scene.file, profile.file, fps, folder, 'smoky-edge-clip', 3);
  const got = [];
  for (let i = 0; i < wanted.length; i++) {
    got.push(await pageRender(session.page, pictures.scene, profile.data, 1, undefined, { seeds: profile.seeds, seconds: i / fps }));
    holdsBound(assert, `smoky-edge clip, frame ${i}`, got[i], wanted[i]);
  }
  assert.ok(compare(got[0], got[2]).max > 2, 'the frames at 0 and 5 seconds do not differ');
});

test('no console errors or failed requests while the smoky edge was rendered', () => {
  assert.deepEqual(session.problems, []);
});
