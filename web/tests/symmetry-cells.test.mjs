// The arithmetic of symmetrical texture repetition in the page (WB-12), held to the Python's: the cells' names, centres,
// distances and weights from the page's own shader text (web/lib/cells-glsl.js with the hash and the lattice), the fold,
// and the texture gate of the page's four passes against `texture_gate`. The page's shader text is run on a block of
// points, and the Python (web/tests/cells_values.py, gate_values.py) is given the same points.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder } from './support.mjs';
import { ready } from './pagetools.mjs';
import { madePicture, pageGate } from './symmetrytools.mjs';
import { noisyPicture } from './effecttools.mjs';

let site, browser, session, folder;
const pictures = {};

before(async () => {
  folder = tempFolder('symmetry-cells');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  for (const name of ['chart', 'scene']) {
    const file = path.join(folder, `${name}.png`);
    uv(['sensorium', 'synth', name, file]);
    pictures[name] = { file, ...readPng(file) };
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

// ---- the cells ----

/**
 * The page's own shader text run on the points (u0 + x * stepU, v0 + y * stepV), a block of width by height. Returns, for
 * each point in rows, the nearest centre's name and place, d1, d2, whether its cell is on and the cell's weight, as the
 * card computed them in 32-bit floats.
 */
async function pageCells(seed, scatter, share, u0, v0, stepU, stepV, width, height) {
  return session.page.evaluate(async (args) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { HASH_GLSL } = await import('./lib/hash-glsl.js');
    const { LATTICE_GLSL } = await import('./lib/lattice-glsl.js');
    const { CELLS_GLSL } = await import('./lib/cells-glsl.js');
    const gpu = createGpu(document.createElement('canvas'));
    const program = gpu.program('test/cells', `
      uniform vec2 uStart, uStep;
      uniform int uSeed, uWhich;
      uniform float uScatter, uShare;
      out vec4 outColour;
      ${HASH_GLSL}
      ${LATTICE_GLSL}
      ${CELLS_GLSL}
      void main() {
        vec2 point = uStart + (gl_FragCoord.xy - 0.5) * uStep;
        Nearest cell = nearestCentre(point, uSeed, uScatter);
        float on = cellOn(cell.name, uSeed, uShare);
        if (uWhich == 0) outColour = vec4(float(cell.name.x), float(cell.name.y), cell.centre);
        else outColour = vec4(cell.d1, cell.d2, on, cellWeight(cell.d1, cell.d2, on));
      }`);
    const target = gpu.acquire(args.width, args.height, 'rgba32f');
    const read = (which) => {
      gpu.pass({ program, uniforms: { uStart: [args.u0, args.v0], uStep: [args.stepU, args.stepV], uSeed: args.seed, uWhich: which, uScatter: args.scatter, uShare: args.share }, target });
      return gpu.readFloats(target);
    };
    const named = Array.from(read(0));
    const measured = Array.from(read(1));
    return { named, measured };
  }, { seed, scatter, share, u0, v0, stepU, stepV, width, height });
}

/** The Python's cells at the same points (cells_values.py). */
function pythonCells(seed, scatter, share, u0, v0, stepU, stepV, width, height) {
  return JSON.parse(uv(['web/tests/cells_values.py', seed, scatter, share, u0, v0, stepU, stepV, width, height]));
}

// Blocks of 64 by 64 points a whole step of 25/32 apart (whole in 32-bit floats, so the card and the Python are given
// the very same points), from 25 cell distances left of and above the middle to 25 right and below: negative u and v,
// odd and even negative rows. [seed, scatter, share, u0, v0, stepU, stepV]
const BLOCKS = [
  [1624783088, 0.4, 0.5, -25, -25, 25 / 32, 25 / 32],
  [7, 0.2, 0.3, -24.5, -25.25, 25 / 32, 25 / 32],
  [2147483647, 0.4, 1, -25, -24.75, 25 / 32, 25 / 32],
  [0, 0, 0.5, -25, -25, 25 / 32, 25 / 32],
  // With scatter 0 the grid is regular: a row at v = 0 steps across centres (whole u) and the lines between two cells
  // (half u), a row at v = S / 2 is not whole in 32-bit floats and is left to the block above, and the steps of 1/4
  // along both axes lie on lines between cells and at centres as well.
  [5, 0, 0.5, -8, -8, 0.25, 0.25],
  [123456, 0.4, 0.7, 0.03125, 0.0625, 0.5, 0],
];

for (const [seed, scatter, share, u0, v0, stepU, stepV] of BLOCKS) {
  const [width, height] = stepV === 0 ? [64, 1] : [64, 64];
  test(`the cells match the Python's: seed ${seed}, scatter ${scatter}, share ${share}, from (${u0}, ${v0})`, async () => {
    const got = await pageCells(seed, scatter, share, u0, v0, stepU, stepV, width, height);
    const wanted = pythonCells(seed, scatter, share, u0, v0, stepU, stepV, width, height);
    const count = width * height;
    let wrongName = 0, wrongOn = 0, clear = 0, worstD = 0, worstWeight = 0, lines = 0;
    const negativeRows = new Set();
    for (let k = 0; k < count; k++) {
      const gap = wanted.d2[k] - wanted.d1[k];
      const [i, j] = [got.named[k * 4], got.named[k * 4 + 1]];
      const [d1, d2, on, weight] = got.measured.slice(k * 4, k * 4 + 4);
      if (wanted.j[k] < 0) negativeRows.add(Math.abs(wanted.j[k]) % 2);
      worstD = Math.max(worstD, Math.abs(d1 - wanted.d1[k]), Math.abs(d2 - wanted.d2[k]));
      worstWeight = Math.max(worstWeight, Math.abs(weight - wanted.weight[k]));
      if (gap > 1e-4) {
        clear++;
        if (i !== wanted.i[k] || j !== wanted.j[k]) wrongName++;
        if (on !== wanted.on[k]) wrongOn++;
        // The centre's place too (it is what the fold turns about).
        assert.ok(Math.abs(got.named[k * 4 + 2] - wanted.cu[k]) < 1e-5 && Math.abs(got.named[k * 4 + 3] - wanted.cv[k]) < 1e-5, `the centre of point ${k} is at (${got.named[k * 4 + 2]}, ${got.named[k * 4 + 3]}), the Python's (${wanted.cu[k]}, ${wanted.cv[k]})`);
      } else lines++;
    }
    console.log(`cells ${seed}/${scatter}/${share}: ${count} points, ${lines} within 1e-4 of a line between two cells, the largest difference of d1 or d2 ${worstD.toExponential(2)}, of the weight ${worstWeight.toExponential(2)}`);
    assert.equal(wrongName, 0, `${wrongName} of ${clear} points found another cell than the Python's`);
    assert.equal(wrongOn, 0, `${wrongOn} of ${clear} points found a cell with the other on or off`);
    assert.ok(worstD < 1e-5, `d1 or d2 differs by ${worstD}`);
    assert.ok(worstWeight < 1e-4, `the weight differs by ${worstWeight}`);
    if (height > 1) {
      assert.ok(wanted.i.some((i) => i < 0) && wanted.j.some((j) => j < 0), 'the block has negative names');
      assert.deepEqual([...negativeRows].sort(), [0, 1], 'the block has odd and even negative rows');
    }
    if (share > 0 && share < 1 && width * height > 100) assert.equal(new Set(wanted.on).size, 2, "the block has cells on and off");
  });
}

test('on a line between two cells the weight is 0 in the page and in the Python', async () => {
  // Scatter 0, v = 0: the points at half-whole u are the same distance from two centres.
  const got = await pageCells(5, 0, 1, -8.5, 0, 1, 0, 16, 1);
  const wanted = pythonCells(5, 0, 1, -8.5, 0, 1, 0, 16, 1);
  for (let k = 0; k < 16; k++) {
    assert.ok(wanted.d2[k] - wanted.d1[k] < 1e-9, `the Python has a gap of ${wanted.d2[k] - wanted.d1[k]} at point ${k}`);
    assert.equal(wanted.weight[k], 0);
    assert.ok(got.measured[k * 4 + 3] < 1e-4, `the page's weight is ${got.measured[k * 4 + 3]} at point ${k}`);
  }
});

test('the weight is 1 at a centre of a cell that is on, and 0 at a centre of one that is off', async () => {
  // Scatter 0, whole u at v = 0: a centre (the nearest at distance 0, the second at 1, a gap above the seam of 0.35).
  const on = await pageCells(5, 0, 1, -8, 0, 1, 0, 16, 1);
  const off = await pageCells(5, 0, 0, -8, 0, 1, 0, 16, 1);
  for (let k = 0; k < 16; k++) {
    assert.ok(Math.abs(on.measured[k * 4 + 3] - 1) < 1e-6, `weight ${on.measured[k * 4 + 3]} at a centre that is on`);
    assert.equal(off.measured[k * 4 + 3], 0);
  }
});

// ---- the fold ----

/** The page's `foldPoint` on points (u0 + x * step, v0 + y * step), a block of width by height, a turn and a count of folds. */
async function pageFolds(u0, v0, step, turn, n, width, height) {
  return session.page.evaluate(async (args) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { HASH_GLSL } = await import('./lib/hash-glsl.js');
    const { LATTICE_GLSL } = await import('./lib/lattice-glsl.js');
    const { CELLS_GLSL } = await import('./lib/cells-glsl.js');
    const gpu = createGpu(document.createElement('canvas'));
    const program = gpu.program('test/fold', `
      uniform vec2 uStart;
      uniform float uStep, uTurn;
      uniform int uFolds;
      out vec4 outColour;
      ${HASH_GLSL}
      ${LATTICE_GLSL}
      ${CELLS_GLSL}
      void main() {
        vec2 point = uStart + (gl_FragCoord.xy - 0.5) * uStep;
        outColour = vec4(foldPoint(point, uTurn, uFolds), 0.0, 1.0);
      }`);
    const target = gpu.acquire(args.width, args.height, 'rgba32f');
    gpu.pass({ program, uniforms: { uStart: [args.u0, args.v0], uStep: args.step, uTurn: args.turn, uFolds: args.n }, target });
    const out = gpu.readFloats(target);
    return Array.from({ length: args.width * args.height }, (_, k) => [out[k * 4], out[k * 4 + 1]]);
  }, { u0, v0, step, turn, n, width, height });
}

const PYTHON_FOLD = `
import json, sys
import numpy as np
from sensorium.effects.symmetrical_texture_repetition import fold
u0, v0, step, turn, n, width, height = json.loads(sys.argv[1])
du = u0 + np.arange(width)[None, :] * step + 0 * np.arange(height)[:, None]
dv = v0 + np.arange(height)[:, None] * step + 0 * np.arange(width)[None, :]
fu, fv = fold(du, dv, turn, n)
print(json.dumps([[float(a), float(b)] for a, b in zip(fu.ravel(), fv.ravel())]))`;

// 4.5 puts the angle in the fourth quarter turn of `cosSin`, which the others do not reach (WB-12's review).
for (const [turn, n] of [[0, 2], [0, 6], [2.5, 3], [5.9, 7], [1.2, 16], [4.5, 5]]) {
  test(`the fold matches the Python's, on points in every direction: turn ${turn}, ${n} folds`, async () => {
    const [u0, v0, step, width, height] = [-1.5, -1.5, 3 / 32, 32, 32];
    const got = await pageFolds(u0, v0, step, Math.fround(turn), n, width, height);
    const wanted = JSON.parse(uv(['python', '-c', PYTHON_FOLD, JSON.stringify([u0, v0, step, Math.fround(turn), n, width, height])]));
    let worst = 0;
    got.forEach(([a, b], k) => { worst = Math.max(worst, Math.abs(a - wanted[k][0]), Math.abs(b - wanted[k][1])); });
    console.log(`fold turn ${turn}, ${n} folds: the largest difference over ${got.length} points is ${worst.toExponential(2)}`);
    assert.ok(worst < 5e-6, `the fold differs by ${worst}`);
  });
}

test('the fold of the centre itself is the centre: no angle is asked of a point at 0, 0', async () => {
  // Both numbers 0 at the first point of a block that steps away from it.
  const got = await pageFolds(0, 0, 0.5, 1.3, 6, 2, 2);
  assert.deepEqual(got[0], [0, 0], 'the folded centre is not 0, 0');
  assert.ok(got.slice(1).every(([a, b]) => Number.isFinite(a) && Number.isFinite(b)));
  const source = fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '../lib/cells-glsl.js'), 'utf8');
  assert.match(source, /if \(d\.x == 0\.0 && d\.y == 0\.0\) return vec2\(0\.0\);\s*\n\s*float r = length\(d\);[\s\S]*atan\(/, 'the guard comes before the call of atan');
});

// ---- the gate ----

/** The page's gate against the Python's `texture_gate` of the same picture. */
async function holdsGate(picture, label) {
  const got = await pageGate(session.page, picture);
  const wanted = JSON.parse(uv(['web/tests/gate_values.py', picture.file]));
  assert.equal(wanted.width, picture.width);
  assert.equal(got.length, wanted.gate.length);
  let worst = 0, open = 0, partial = 0;
  for (let k = 0; k < got.length; k++) {
    worst = Math.max(worst, Math.abs(got[k] - wanted.gate[k]));
    if (wanted.gate[k] > 0.999) open++;
    else if (wanted.gate[k] > 0.001) partial++;
  }
  console.log(`gate ${label}: ${picture.width} by ${picture.height}, the largest difference from the Python's ${worst.toExponential(2)}; ${open} pixels open, ${partial} part open, ${got.length - open - partial} shut`);
  assert.ok(worst < 1e-4, `the gate differs by ${worst}`);
  return { open, partial, shut: got.length - open - partial };
}

for (const name of ['chart', 'scene']) {
  test(`the gate matches the Python's on ${name}, and is open in places and shut in others`, async () => {
    const { open, shut } = await holdsGate(pictures[name], name);
    assert.ok(open > 0 && shut > 0, 'the gate is the same everywhere');
  });
}

for (const [width, height] of [[53, 41], [41, 53], [1, 9], [9, 1], [1, 1]]) {
  test(`the gate matches the Python's on an odd shape: ${width} by ${height}`, async () => {
    const picture = noisyPicture(folder, `gate-${width}x${height}`, width, height);
    await holdsGate(picture, `${width}x${height}`);
  });
}

test('the gate matches the Python\'s on a picture of 1920 by 1080, where the boxes reach the frame\'s edges', async () => {
  const picture = madePicture(folder, 'big', 'big-gate', 1920, 1080);
  const { open, shut } = await holdsGate(picture, '1920x1080');
  assert.ok(open > 0 && shut > 0);
});
