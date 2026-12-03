// Visual noise's own arithmetic in the page: the hash on unsigned 32-bit numbers, the grain value in 32-bit
// floating point, the time step and the cell's size, and the seeds (the one the Python drew, the one the page makes
// when none is given). The pictures themselves are held to the reference in ported.test.mjs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { pageRender, ready, compare } from './pagetools.mjs';
import { profileOf, writeProfile, pythonSeeds, testProfile } from './effecttools.mjs';

let site, browser, session, folder, scene;
before(async () => {
  folder = tempFolder('noise');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  const file = path.join(folder, 'scene.png');
  uv(['sensorium', 'synth', 'scene', file]);
  scene = { file, ...readPng(file) };
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

// The five numbers pinned in tests/test_visual_noise.py, read from that file so that the two cannot drift apart.
function pinned() {
  const text = fs.readFileSync(path.join(ROOT, 'tests/test_visual_noise.py'), 'utf8');
  const block = text.slice(text.indexOf('PINNED = ['), text.indexOf(']\n', text.indexOf('PINNED = [')));
  const found = [...block.matchAll(/\(\((\d+), (\d+), (\d+), (\d+), (\d+)\), (\d+)\)/g)].map((m) => ({ inputs: m.slice(1, 6).map(Number), hash: Number(m[6]) }));
  assert.equal(found.length, 5, 'five pinned hashes are found in tests/test_visual_noise.py');
  return found;
}

/**
 * Runs the page's own hash and grain value (the text of HASH_GLSL, put into a test shader) for a block of cells.
 * Returns the hashes as whole numbers and the grain values as the card computed them in 32-bit floats.
 */
async function pageArithmetic(cx, cy, n, seed, k, width = 1, height = 1) {
  return session.page.evaluate(async ({ cx, cy, n, seed, k, width, height }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { HASH_GLSL } = await import('./effects/visual-noise.js');
    const gpu = createGpu(document.createElement('canvas'));
    const program = gpu.program('test/hash', `
      uniform ivec2 uOffset;
      uniform int uN, uSeed, uK;
      out vec4 outColour;
      ${HASH_GLSL}
      void main() {
        ivec2 cell = ivec2(gl_FragCoord.xy) + uOffset;
        uint h = grainHash(cell.x, cell.y, uN, uSeed, uK);
        // A float holds 24 bits whole, so the 32-bit hash is read out as its two halves.
        outColour = vec4(float(h >> 16u), float(h & 65535u), grainValue(cell, uN, uSeed, uK), 0.0);
      }`);
    const target = gpu.acquire(width, height, 'rgba32f');
    gpu.pass({ program, uniforms: { uOffset: [cx, cy], uN: n | 0, uSeed: seed, uK: k }, target });
    const out = new Float32Array(width * height * 4);
    gpu.gl.bindFramebuffer(gpu.gl.FRAMEBUFFER, target.framebuffer);
    gpu.gl.readPixels(0, 0, width, height, gpu.gl.RGBA, gpu.gl.FLOAT, out);
    const hashes = [], values = [];
    for (let i = 0; i < width * height; i++) {
      hashes.push(out[i * 4] * 65536 + out[i * 4 + 1]);
      values.push(out[i * 4 + 2]);
    }
    return { hashes, values };
  }, { cx, cy, n, seed, k, width, height });
}

test('the five hashes pinned in the Python tests come out of the page\'s own arithmetic', async () => {
  for (const { inputs, hash } of pinned()) {
    const got = await pageArithmetic(...inputs);
    assert.deepEqual(got.hashes, [hash], `hash of ${inputs}`);
  }
});

test('the hash and the grain value match the Python on a block of cells, with a seed and a time step that wrap', async () => {
  const cases = [
    [0, 0, 0, 0, 0], [7, 3, 24, 1624783088, 4], [100000, 200000, 4000, 2147483647, 12],
    [0, 0, 3000000000, 5, 8], // a time step past 2**31: the Python cuts it to 32 bits
    [5, 5, 4294967295, 2147483647, 15],
  ];
  let worst = 0;
  for (const [cx, cy, n, seed, k] of cases) {
    const wanted = JSON.parse(uv(['web/tests/hash_values.py', ...[cx, cy, n, seed, k, 64, 32].map(String)]));
    const got = await pageArithmetic(cx, cy, n, seed, k, 64, 32);
    assert.deepEqual(got.hashes, wanted.hashes, `hashes for ${[cx, cy, n, seed, k]}`);
    const error = Math.max(...got.values.map((v, i) => Math.abs(v - wanted.values[i])));
    worst = Math.max(worst, error);
    assert.ok(error < 1e-5, `grain values for ${[cx, cy, n, seed, k]} differ by ${error}`);
  }
  console.log(`grain value: the largest difference of the card's 32-bit floats from the Python's 64-bit, over ${cases.length * 64 * 32} cells: ${worst}`);
});

// Sizes, heights and widths: wide frames (the fitted height is the height), and narrow ones (it is 9 / 16 of the width).
const CELLS = [[0.004, 192, 256], [0.005, 500, 889], [0.005, 300, 534], [0.001, 100, 178], [0.004, 600, 1067], [0.005, 1080, 1920],
  [0.005, 500, 40], [0.004, 600, 400], [0.005, 1000, 800], [0.005, 600, 960]];

test('the time step and the grain size are worked out as the Python works them out', async () => {
  const got = await session.page.evaluate(async (CELLS) => {
    const { timeStep, cellSize, roundHalfEven } = await import('./effects/visual-noise.js');
    return {
      steps: [[0, 24], [1, 2], [5 / 30, 30], [123 / 30, 30], [2.5, 0.4 * 10], [100, 60]].map(([s, r]) => timeStep(s, r)),
      cells: CELLS.map(([s, h, w]) => cellSize(s, h, w)),
      halves: [0.5, 1.5, 2.5, 3.5, -0.5, 2.4, 2.6].map(roundHalfEven),
    };
  }, CELLS);
  // From `time_step` and `max(1, round(size * span(height, width)))` in the Python (FL-03: the cell is a part of the
  // fitted height, so a narrow frame gets a finer grain).
  const wanted = JSON.parse(uv(['python', '-c', `
import json
from sensorium.effects.visual_noise import time_step
from sensorium.effects.nystagmus import span
print(json.dumps({
  "steps": [time_step(s, r) for s, r in [(0, 24), (1, 2), (5 / 30, 30), (123 / 30, 30), (2.5, 0.4 * 10), (100, 60)]],
  "cells": [max(1, round(s * span(h, w))) for s, h, w in ${JSON.stringify(CELLS)}],
  "halves": [round(v) for v in [0.5, 1.5, 2.5, 3.5, -0.5, 2.4, 2.6]],
}))`]));
  assert.deepEqual(got.steps, wanted.steps);
  assert.deepEqual(got.cells, wanted.cells);
  assert.deepEqual(got.halves.map((v) => v + 0), wanted.halves.map((v) => v + 0));
  assert.equal(got.steps[3], 123, 'frame 123 at 30 a second is step 123, by the small allowance');
});

// ---- seeds ----

const noise = profileOf('visual-noise', { amount: [[0, 0], [1, 0.2]] });

test('without a seed the page makes one from the effect\'s place and name, the same on every run', async () => {
  const a = await pageRender(session.page, scene, noise, 1);
  const b = await pageRender(session.page, scene, noise, 1);
  assert.deepEqual(a.rgb, b.rgb);
  const seeds = await session.page.evaluate(async () => {
    const { defaultSeed, crc32 } = await import('./lib/seed.js');
    return { first: defaultSeed(0, 'visual-noise'), again: defaultSeed(0, 'visual-noise'), second: defaultSeed(1, 'visual-noise'), other: defaultSeed(0, 'dark-edge'), check: crc32('123456789'), noise: crc32('visual-noise') };
  });
  assert.equal(seeds.first, seeds.again);
  assert.ok(Number.isInteger(seeds.first) && seeds.first >= 0 && seeds.first < 2 ** 31);
  assert.notEqual(seeds.first, seeds.second, 'the place changes the seed');
  assert.notEqual(seeds.first, seeds.other, 'the name changes the seed');
  assert.equal(seeds.check, 0xCBF43926, 'the CRC-32 check value');
  assert.equal(String(seeds.noise), uv(['python', '-c', 'import zlib; print(zlib.crc32(b"visual-noise"))']).trim(), 'the CRC-32 is the Python\'s');
  // Given as the seed, that number is the picture the page makes when none is given; null and nothing are the same.
  const given = await pageRender(session.page, scene, noise, 1, undefined, { seeds: [seeds.first] });
  assert.deepEqual(given.rgb, a.rgb);
  const none = await pageRender(session.page, scene, noise, 1, undefined, { seeds: [null] });
  assert.deepEqual(none.rgb, a.rgb);
});

test('a seed given to the page changes the grain, and the Python\'s seed gives the Python\'s grain', async () => {
  const one = await pageRender(session.page, scene, noise, 1, undefined, { seeds: [1] });
  const two = await pageRender(session.page, scene, noise, 1, undefined, { seeds: [2] });
  assert.ok(compare(one, two).max > 2, 'two seeds give two grains');
  const profile = testProfile('visual-noise');
  const [drawn] = pythonSeeds(profile.file);
  assert.ok(Number.isInteger(drawn) && drawn >= 0 && drawn < 2 ** 31, 'the Python draws a whole number below 2**31');
  const other = pythonSeeds(profile.file, 5)[0];
  assert.notEqual(other, drawn, 'the Python draws another seed for another render seed');
});

test('the seed of the second effect in a profile is the second one in the list', async () => {
  const data = profileOf('visual-noise', { amount: [[0, 0], [1, 0.2]] });
  data.effects.unshift({ effect: 'dark-edge', standing: 'guessed', source: 'For a test.', params: { darkness: [[0, 0], [1, 0.5]] } });
  const file = writeProfile(folder, data, 'edge-then-noise');
  const [edge, seed] = pythonSeeds(file);
  assert.ok(Number.isInteger(edge), 'the seeds are by place: dark edge draws its own first (FX-31)');
  const first = pythonSeeds(path.join(ROOT, 'tests/profiles/noise.json'))[0];
  assert.notEqual(seed, first, 'the place in the profile changes the Python seed');
  const withSeeds = await pageRender(session.page, scene, data, 1, undefined, { seeds: [null, seed] });
  const wrong = await pageRender(session.page, scene, data, 1, undefined, { seeds: [seed] }); // the seed given to dark-edge, which ignores it without smoke
  assert.ok(compare(withSeeds, wrong).max > 2, 'a seed in the second place reaches the second effect');
});

for (const [what, options, message] of [
  ['a seed that is not a whole number', { seeds: [1.5] }, /seeds\[0\]/],
  ['a negative seed', { seeds: [-1] }, /seeds\[0\]/],
  ['a seed of 2**31', { seeds: [2 ** 31] }, /seeds\[0\]/],
  ['more seeds than effects', { seeds: [1, 2] }, /seeds is a list/],
  ['seeds that are not a list', { seeds: 5 }, /seeds is a list/],
  ['seconds below 0', { seconds: -1 }, /seconds/],
  ['seconds that are not a number', { seconds: 'one' }, /seconds/],
]) {
  test(`refused: ${what}`, async () => {
    await assert.rejects(pageRender(session.page, scene, noise, 1, undefined, options), message);
  });
}

test('no console errors or failed requests while the noise was tested', () => {
  assert.deepEqual(session.problems, []);
});
