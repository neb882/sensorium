// Drifting in the page, held to the Python renderer: the test profile on both pictures at three intensities, every
// parameter, time, the count of reads of a stroke, the lattice's slope, seeds, and pictures of odd and thin shapes. The
// bound is the same as everywhere: 2 levels at most in any channel of any pixel, and under 0.5 on average.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare, samePixels, differentPixels } from './pagetools.mjs';
import { profileOf, writeProfile, pythonSeeds, referenceClip, holdsBound, noisyPicture } from './effecttools.mjs';
import { runEffectOnFloats, randomFloats, enlargedPicture } from './floattools.mjs';

const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];
const PROFILE = path.join(ROOT, 'tests/profiles/drifting.json');

let site, browser, session, folder, profile, seed;
const pictures = {};

before(async () => {
  folder = tempFolder('drifting');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  for (const name of PICTURES) {
    const file = path.join(folder, `${name}.png`);
    uv(['sensorium', 'synth', name, file]);
    pictures[name] = { file, ...readPng(file) };
  }
  profile = JSON.parse(fs.readFileSync(PROFILE, 'utf8'));
  [seed] = pythonSeeds(PROFILE); // the seed the Python's drifting drew, which the page is given
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const withSeed = (extra = {}) => ({ seeds: [seed], ...extra });
const curve = (value) => [[0, 0], [1, value]];

// ---- the test profile, on both pictures, at three intensities ----

for (const pictureName of PICTURES) {
  for (const intensity of INTENSITIES) {
    test(`same as the reference: drifting on ${pictureName} at ${intensity}`, async () => {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, PROFILE, intensity, folder, `${pictureName}-${intensity}`);
      const got = await pageRender(session.page, picture, profile, intensity, undefined, withSeed());
      holdsBound(assert, `drifting ${pictureName} ${intensity}`, got, wanted);
      // The comparison is of a picture the effect changed: at intensity 1 the page's picture is not the input.
      if (intensity === 1) assert.ok(compare(got, picture).max > 2, `drifting left ${pictureName} as it was`);
    });
  }
}

// ---- every parameter ----

const strong = { amount: curve(0.03), smear: curve(0.03) };
// [label, the parameters, the same without the parameter being tried (null: the profile is then off, the input)].
const PARAMETERS = [
  ['smear 0 and amount 0.08', { amount: curve(0.08) }, null],
  ['amount 0 and smear 0.08', { smear: curve(0.08) }, null],
  ['size 0.03', { ...strong, size: [[0, 0.03]] }, strong],
  ['size 0.5', { ...strong, size: [[0, 0.5]] }, strong],
  ['reach 0.05', { ...strong, reach: [[0, 0.05]] }, strong],
  ['reach 0.5', { ...strong, reach: [[0, 0.5]] }, strong],
  ['reach 0.75', { ...strong, reach: [[0, 0.75]] }, strong],
  // 1 is the default of reach, so the profile without it is this very one. It is compared with reach 0.35 instead.
  ['reach 1', { ...strong, reach: [[0, 1]] }, { ...strong, reach: [[0, 0.35]] }],
];

for (const [label, params, base] of PARAMETERS) {
  test(`a parameter set away from its default matches the reference: ${label}`, async () => {
    const data = profileOf('drifting', params);
    const file = writeProfile(folder, data, `param-${label}`);
    const [first] = pythonSeeds(file);
    for (const pictureName of PICTURES) {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, file, 1, folder, `param-${label}-${pictureName}`);
      const got = await pageRender(session.page, picture, data, 1, undefined, { seeds: [first] });
      holdsBound(assert, `drifting ${label} ${pictureName}`, got, wanted);
      assert.ok(compare(got, picture).max > 2, `drifting (${label}) left ${pictureName} as it was`);
      // The parameter moves the page's picture, as it moves the Python's: without it the picture is another one.
      const other = base === null ? picture : await pageRender(session.page, picture, profileOf('drifting', base), 1, undefined, { seeds: [first] });
      assert.ok(compare(got, other).max > 2, `drifting (${label}) gave the same picture as its default on ${pictureName}`);
    }
  });
}

test('reach 0.5 and reach 0.75 are not the same picture', async () => {
  const half = await pageRender(session.page, pictures.scene, profileOf('drifting', { ...strong, reach: [[0, 0.5]] }), 1, undefined, withSeed());
  const more = await pageRender(session.page, pictures.scene, profileOf('drifting', { ...strong, reach: [[0, 0.75]] }), 1, undefined, withSeed());
  assert.ok(compare(half, more).max > 2);
});

// ---- time: speed 0.5 at 0, 0.5, 1 and 3 seconds ----

const TIME = { ...strong, speed: [[0, 0.5]], reach: [[0, 0.5]] };

test('the frames of a clip match the reference: speed 0.5 at 0, 0.5, 1 and 3 seconds', async () => {
  const data = profileOf('drifting', TIME);
  const file = writeProfile(folder, data, 'clip-speed-half');
  const [first] = pythonSeeds(file);
  // Seven copies of the picture at 2 frames a second: frames 0, 1, 2 and 6 are at 0, 0.5, 1 and 3 seconds. For the
  // larger eddies the step is 0.5 * seconds: 0 (a whole step), 0.25 (a quarter), 0.5 (a half) and 1.5.
  const wanted = referenceClip(pictures.scene.file, file, 2, folder, 'clip-speed-half', 7);
  const got = {};
  for (const [frame, seconds] of [[0, 0], [1, 0.5], [2, 1], [6, 3]]) {
    got[frame] = await pageRender(session.page, pictures.scene, data, 1, undefined, { seeds: [first], seconds });
    holdsBound(assert, `drifting speed 0.5 at ${seconds} seconds`, got[frame], wanted[frame]);
  }
  const frames = Object.keys(got);
  for (let i = 0; i < frames.length; i++) {
    for (let j = i + 1; j < frames.length; j++) {
      assert.ok(compare(got[frames[i]], got[frames[j]]).max > 2, `the frames at ${frames[i]} and ${frames[j]} do not differ`);
    }
  }
});

// A second witness for time. With speed 0.3 the larger eddies' step is 0.3 * seconds and the smaller's is 0.3 * seconds /
// 0.45, so at 1, 1.5, 2.5 and 4 seconds both are part-way through a mix of one set into the next: the steps are 0.3 and
// 0.667, 0.45 and 1, 0.75 and 1.667, 1.2 and 2.667. (At 1.5 seconds the smaller eddies are at a whole step, so the
// mix there is of the larger ones alone.) What the mix does to the length (`keep`) and which set it mixes in (the
// step after this one, for the same stream) show in the frames.
test('the frames of a second clip match the reference: speed 0.3 at 1, 1.5, 2.5 and 4 seconds', async () => {
  const data = profileOf('drifting', { ...strong, speed: [[0, 0.3]], reach: [[0, 0.8]] });
  const file = writeProfile(folder, data, 'clip-speed-third');
  const [first] = pythonSeeds(file);
  // Nine copies at 2 frames a second: frames 2, 3, 5 and 8 are at 1, 1.5, 2.5 and 4 seconds.
  const wanted = referenceClip(pictures.scene.file, file, 2, folder, 'clip-speed-third', 9);
  const got = [];
  for (const [frame, seconds] of [[2, 1], [3, 1.5], [5, 2.5], [8, 4]]) {
    const picture = await pageRender(session.page, pictures.scene, data, 1, undefined, { seeds: [first], seconds });
    holdsBound(assert, `drifting speed 0.3 at ${seconds} seconds`, picture, wanted[frame]);
    got.push(picture);
  }
  for (let i = 0; i < got.length; i++) for (let j = i + 1; j < got.length; j++) assert.ok(compare(got[i], got[j]).max > 2, `frames ${i} and ${j} of the second clip do not differ`);
});

test('speed 0 holds the eddies still across seconds, and agrees with the reference', async () => {
  const data = profileOf('drifting', { ...strong, speed: [[0, 0]] });
  const file = writeProfile(folder, data, 'clip-speed-zero');
  const [first] = pythonSeeds(file);
  const wanted = referenceClip(pictures.scene.file, file, 2, folder, 'clip-speed-zero', 4);
  const at = [];
  for (const seconds of [0, 0.5, 1, 3, 40]) at.push(await pageRender(session.page, pictures.scene, data, 1, undefined, { seeds: [first], seconds }));
  for (let i = 1; i < at.length; i++) samePixels(at[i], at[0], `speed 0 moved the picture at ${i}`);
  holdsBound(assert, 'drifting speed 0', at[0], wanted[3]);
  // And the same profile with speed above 0 does move.
  const moving = await pageRender(session.page, pictures.scene, profileOf('drifting', { ...strong, speed: [[0, 0.5]] }), 1, undefined, { seeds: [first], seconds: 3 });
  assert.ok(compare(moving, at[0]).max > 2, 'speed 0.5 and speed 0 are the same picture at 3 seconds');
});

// ---- the count of reads of a stroke ----

/** The Python's longest stroke and number of reads for a drifting profile file on a picture of this size. */
const pythonStrokes = (file, width, height) => JSON.parse(uv(['web/tests/stroke_count.py', file, String(width), String(height)]));

/** The longest stroke and reads the page's drifting took in its last render. */
const pageStrokes = () => session.page.evaluate(async () => {
  const { lastStroke } = await import('./effects/drifting.js');
  return { longest: lastStroke.longest, reads: lastStroke.reads };
});

/** A smear at which 2 * longest is `target` for a picture of this size, with the test profile's other settings. */
function smearFor(width, height, fraction, whole) {
  const probe = 0.03;
  const file = writeProfile(folder, profileOf('drifting', { amount: curve(0.03), smear: curve(probe), reach: [[0, 0.35]] }), 'probe');
  const { longest } = pythonStrokes(file, width, height);
  // The longest stroke is in proportion to `smear`, with the flow and the edge weight the same.
  const target = Math.floor(2 * longest) + whole + fraction;
  return probe * (target / (2 * longest));
}

// Each is tried with 2 * longest at one whole number past and at the next, so that the count of reads is odd by the
// ceiling alone in one and by the `| 1` in the other.
for (const [name, width, height, fraction] of [
  ['scene, 2 * longest a half past a whole number', 256, 192, 0.5],
  ['scene, 2 * longest a fifth past a whole number', 256, 192, 0.2],
  ['scene, 2 * longest four fifths past a whole number', 256, 192, 0.8],
  ['a flat picture 640 by 360, 2 * longest a half past a whole number', 640, 360, 0.5],
  ['a flat picture 200 by 120, 2 * longest a third past a whole number', 200, 120, 0.35],
]) for (const whole of [0, 1]) {
  const label = `${name}${whole ? ', one whole number up' : ''}`;
  test(`the page takes the Python's number of reads: ${label}`, async () => {
    const smear = smearFor(width, height, fraction, whole);
    const data = profileOf('drifting', { amount: curve(0.03), smear: curve(smear), reach: [[0, 0.35]] });
    const file = writeProfile(folder, data, `count-${width}x${height}-${fraction}-${whole}`);
    const python = pythonStrokes(file, width, height);
    const part = (2 * python.longest) % 1;
    assert.ok(part > 0.01 && part < 0.99, `the setup put 2 * longest at ${2 * python.longest}, within 0.01 of a whole number`);
    const picture = width === 256 ? pictures.scene : { width, height, rgb: new Uint8Array(width * height * 3).fill(128) };
    await pageRender(session.page, picture, data, 1, undefined, { seeds: [python.seed] });
    const got = await pageStrokes();
    assert.equal(got.reads, python.reads, `reads: the page's longest stroke is ${got.longest}, the Python's ${python.longest}`);
    assert.ok(Math.abs(got.longest - python.longest) / python.longest < 1e-4, `the longest stroke is ${got.longest}, the Python's is ${python.longest}`);
    console.log(`reads ${label}: smear ${smear.toFixed(5)}, longest ${got.longest.toFixed(4)} (Python ${python.longest.toFixed(4)}), reads ${got.reads} (Python ${python.reads})`);
  });
}

test('with no smear the page makes one read: nothing is counted', async () => {
  const data = profileOf('drifting', { amount: curve(0.03) });
  const before = await pageStrokes();
  await pageRender(session.page, pictures.scene, data, 1, undefined, withSeed());
  assert.deepEqual(await pageStrokes(), before);
});

// ---- the reduction, on made-up textures ----

/**
 * `reduceLargest` on a texture of this size whose red numbers are pseudo-random below 1, with one of 7.25 at (x, y) (and
 * 100 in the other channels everywhere, which it must not read). Returns what it gives back.
 */
const reduced = (width, height, x, y, extra = []) => session.page.evaluate(async (args) => {
  const { createGpu } = await import('./lib/gpu.js');
  const { reduceLargest } = await import('./effects/drifting.js');
  // One context for all the calls: a page that makes many loses its own.
  const gpu = (window.reductionGpu ??= createGpu(document.createElement('canvas')));
  const data = new Float32Array(args.width * args.height * 4);
  let h = args.width * 31 + args.height;
  for (let i = 0; i < data.length; i += 4) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    data[i] = h / 4294967296;
    data[i + 1] = 100;
    data[i + 2] = 100;
    data[i + 3] = 1;
  }
  data[(args.y * args.width + args.x) * 4] = 7.25;
  for (const [ex, ey, value] of args.extra) data[(ey * args.width + ex) * 4] = value;
  const texture = gpu.acquire(args.width, args.height, 'rgba32f');
  gpu.gl.bindTexture(gpu.gl.TEXTURE_2D, texture.handle);
  gpu.gl.pixelStorei(gpu.gl.UNPACK_ALIGNMENT, 1);
  gpu.gl.texSubImage2D(gpu.gl.TEXTURE_2D, 0, 0, 0, args.width, args.height, gpu.gl.RGBA, gpu.gl.FLOAT, data);
  const largest = reduceLargest(gpu, texture);
  // The source is not given up by the reduction, and what it holds is not changed.
  const again = reduceLargest(gpu, texture);
  gpu.release(texture);
  gpu.trim();
  return { largest, again };
}, { width, height, x, y, extra });

for (const [width, height] of [[300, 5], [1793, 1025], [4100, 1], [1, 4100], [17, 17], [1, 1], [16, 16], [257, 1], [1, 257], [4097, 3], [256, 256], [257, 257]]) {
  test(`the reduction finds the largest number wherever it is: ${width} by ${height}`, async () => {
    const lastColumn = width - 1, lastRow = height - 1;
    // The corners, the last texel, the middle, and the last partial blocks of the second pass (the texels from the first
    // pass's 256th pixel on, which in the second pass are in a block that is the last of its row or its column).
    const places = new Set([
      [0, 0], [lastColumn, 0], [0, lastRow], [lastColumn, lastRow], [width >> 1, height >> 1],
      [Math.max(0, lastColumn - 1), lastRow], [lastColumn, Math.max(0, lastRow - 1)],
      [Math.min(lastColumn, 256 * Math.floor(lastColumn / 256)), lastRow], [lastColumn, Math.min(lastRow, 256 * Math.floor(lastRow / 256))],
      [Math.min(lastColumn, 16 * Math.floor(lastColumn / 16)), Math.min(lastRow, 16 * Math.floor(lastRow / 16))],
      [(width * 3) >> 2, (height * 3) >> 2],
    ].map(([x, y]) => `${x},${y}`));
    for (const place of places) {
      const [x, y] = place.split(',').map(Number);
      const got = await reduced(width, height, x, y);
      assert.equal(got.largest, 7.25, `${width} by ${height}, the largest at (${x}, ${y}): got ${got.largest}`);
      assert.equal(got.again, 7.25, 'a second reduction of the same texture');
    }
  });
}

test('the reduction gives the largest of the red numbers, and of two big ones the bigger, in different blocks', async () => {
  const got = await reduced(1793, 1025, 1792, 0, [[0, 1024, 9], [1792, 1024, 8], [800, 500, 8.5]]);
  assert.equal(got.largest, 9);
  const other = await reduced(1793, 1025, 1792, 1024, [[0, 1024, 7], [1792, 0, 7.2], [800, 500, 6]]);
  assert.equal(other.largest, 7.25);
});

// ---- the count of reads at 1920 by 1080, with the longest stroke in a last partial block ----

// A frame 1920 by 1080 is 120 by 68 blocks of 16 pixels, then 8 by 5 blocks of those, and the last of each is partial: the
// pixels from x = 1792 across, and from y = 1024 down. `reach` 0.05 puts all the flow within 54 pixels of an edge, so
// the longest stroke is at an edge. `web/tests/stroke_count.py --fields-only` works out where the Python's longest
// stroke is, and what the count would be if those pixels were missed: for each seed below the longest is in a last
// partial block and the count would differ.
for (const [seedValue, where] of [[15, 'in the last column of blocks (x 1914, y 776)'], [2, 'in the last row of blocks (x 167, y 1079)'], [5, 'in the last row of blocks (x 1778, y 1079)']]) {
  test(`the page takes the Python's number of reads at 1920 by 1080, with the longest stroke ${where}`, async () => {
    const data = profileOf('drifting', { amount: curve(0.03), smear: curve(0.03), reach: [[0, 0.05]] });
    const file = writeProfile(folder, data, `big-count-${seedValue}`);
    const python = JSON.parse(uv(['web/tests/stroke_count.py', file, '1920', '1080', '--seed', String(seedValue), '--fields-only']));
    const [x, y] = python.at;
    assert.ok(x >= 1792 || y >= 1024, `the setup put the longest stroke at (${x}, ${y}), not in a last partial block`);
    assert.notEqual(python.reads, python.reads_outside_last_blocks, 'a reduction that missed the last blocks would give the same count');
    const part = (2 * python.longest) % 1;
    assert.ok(part > 0.01 && part < 0.99, `2 * longest is ${2 * python.longest}, within 0.01 of a whole number`);
    const picture = { width: 1920, height: 1080, rgb: new Uint8Array(1920 * 1080 * 3).fill(128) };
    await pageRender(session.page, picture, data, 1, undefined, { seeds: [seedValue] });
    const got = await pageStrokes();
    assert.equal(got.reads, python.reads, `reads: the page's longest stroke is ${got.longest}, the Python's ${python.longest}`);
    assert.ok(Math.abs(got.longest - python.longest) / python.longest < 1e-4, `the longest stroke is ${got.longest}, the Python's is ${python.longest}`);
    console.log(`reads at 1920x1080, seed ${seedValue}: longest ${got.longest.toFixed(4)} at (${x}, ${y}) (Python ${python.longest.toFixed(4)}), reads ${got.reads} (Python ${python.reads}, ${python.reads_outside_last_blocks} if the last blocks were missed)`);
  });
}

// ---- the constants in the shader ----

test('the flow scale in the shader text is the constant as written, and the Python\'s', async () => {
  const got = await session.page.evaluate(async () => {
    const { FLOW_SCALE, FLOW_GLSL, glslFloat } = await import('./effects/drifting.js');
    return { scale: FLOW_SCALE, text: FLOW_GLSL.match(/const float FLOW_SCALE = ([^;]+);/)[1], floats: [1.58, 1.5849, 2, 0.25, 1e-7, 123456.5].map(glslFloat) };
  });
  assert.equal(Number(got.text), got.scale, `the shader says ${got.text} and the constant is ${got.scale}`);
  assert.ok(/\./.test(got.text) || /e/.test(got.text), 'a shader float literal has a point or an exponent');
  assert.deepEqual(got.floats, ['1.58', '1.5849', '2.0', '0.25', '1e-7', '123456.5']);
  const python = fs.readFileSync(path.join(ROOT, 'sensorium/effects/drifting.py'), 'utf8').match(/^FLOW_SCALE = ([0-9.]+)$/m);
  assert.ok(python, 'FLOW_SCALE is found in sensorium/effects/drifting.py');
  assert.equal(got.scale, Number(python[1]), 'the page\'s constant is the Python\'s');
});

// ---- the lattice ----

/** The five slopes pinned in tests/test_lattice.py, read from that file so that the two cannot drift apart. */
function pinned() {
  const text = fs.readFileSync(path.join(ROOT, 'tests/test_lattice.py'), 'utf8');
  const block = text.slice(text.indexOf('PINNED = ['), text.indexOf(']\n', text.indexOf('PINNED = [')));
  const found = [...block.matchAll(/\(\((-?[0-9.]+), (-?[0-9.]+), (\d+), (\d+|2\*\*31 - 1), (\d+)\), \((-?[0-9.]+), (-?[0-9.]+)\)\)/g)].map((m) => ({
    inputs: [Number(m[1]), Number(m[2]), Number(m[3]), m[4].startsWith('2') ? 2 ** 31 - 1 : Number(m[4]), Number(m[5])],
    slope: [Number(m[6]), Number(m[7])],
  }));
  assert.equal(found.length, 5, 'five pinned slopes are found in tests/test_lattice.py');
  return found;
}

/**
 * Runs the page's own lattice slope (the text of HASH_GLSL and LATTICE_GLSL, put into a test shader) at points
 * u0 + i * du, v0 + j * dv for a block of width by height of them. Returns [du, dv] for each, row by row, as the
 * card computed them in 32-bit floats.
 */
async function pageSlopes(u0, v0, stepU, stepV, n, seedValue, k, width = 1, height = 1) {
  return session.page.evaluate(async (args) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { HASH_GLSL } = await import('./lib/hash-glsl.js');
    const { LATTICE_GLSL } = await import('./lib/lattice-glsl.js');
    const gpu = createGpu(document.createElement('canvas'));
    const program = gpu.program('test/slope', `
      uniform vec2 uStart, uStep;
      uniform int uN, uSeed, uK;
      out vec4 outColour;
      ${HASH_GLSL}
      ${LATTICE_GLSL}
      void main() {
        vec2 point = uStart + (gl_FragCoord.xy - 0.5) * uStep;
        outColour = vec4(latticeSlope(point, uN, uSeed, uK), 0.0, 1.0);
      }`);
    const target = gpu.acquire(args.width, args.height, 'rgba32f');
    gpu.pass({ program, uniforms: { uStart: [args.u0, args.v0], uStep: [args.stepU, args.stepV], uN: args.n | 0, uSeed: args.seed, uK: args.k }, target });
    const out = gpu.readFloats(target);
    const slopes = [];
    for (let i = 0; i < args.width * args.height; i++) slopes.push([out[i * 4], out[i * 4 + 1]]);
    return slopes;
  }, { u0, v0, stepU, stepV, n, seed: seedValue, k, width, height });
}

const PYTHON_SLOPES = `
import json, sys
from sensorium.lattice import slope
cases = json.loads(sys.argv[1])
print(json.dumps([[float(a) for a in slope(*case)] for case in cases]))`;

test('the five slopes pinned in the Python tests come out of the page\'s own shader text', async () => {
  let worst = 0;
  for (const { inputs, slope } of pinned()) {
    const [u, v, n, seedValue, k] = inputs;
    const [got] = await pageSlopes(Math.fround(u), Math.fround(v), 0, 0, n, seedValue, k);
    // The card is given the point in 32-bit floats (12.3 and -4.6 are not whole in them), so the Python's slope at
    // that very point is the tight comparison, and the pinned value, at the point as written, a looser one.
    const [exact] = JSON.parse(uv(['python', '-c', PYTHON_SLOPES, JSON.stringify([[Math.fround(u), Math.fround(v), n, seedValue, k]])]));
    for (let axis = 0; axis < 2; axis++) {
      assert.ok(Math.abs(got[axis] - exact[axis]) < 2e-6, `slope ${axis} at ${inputs}: ${got[axis]}, Python ${exact[axis]}`);
      assert.ok(Math.abs(got[axis] - slope[axis]) < 1e-4, `slope ${axis} at ${inputs}: ${got[axis]}, pinned ${slope[axis]}`);
      worst = Math.max(worst, Math.abs(got[axis] - exact[axis]));
    }
  }
  console.log(`lattice slope: the largest difference of the card's 32-bit floats from the Python's at the same point, over the five pinned: ${worst}`);
});

test('the slope matches the Python on a block of points, left of and above the origin as well', async () => {
  const cases = [
    [-37.5, -20.25, 0, 0, 0], [3.5, 2.0, 24, 1624783088, 1], [-0.0625, -0.03125, 3, 7, 1], [100.5, -90.75, 4000, 2147483647, 0],
    [-5000.5, 300.25, 2, 123456789, 1],
  ];
  const stepU = 13 / 128, stepV = 11 / 128; // whole in 32-bit floats, so the card and the Python are given the same points
  let worst = 0;
  for (const [u0, v0, n, seedValue, k] of cases) {
    const got = await pageSlopes(u0, v0, stepU, stepV, n, seedValue, k, 64, 32);
    const points = [];
    for (let j = 0; j < 32; j++) for (let i = 0; i < 64; i++) points.push([u0 + i * stepU, v0 + j * stepV, n, seedValue, k]);
    const wanted = JSON.parse(uv(['python', '-c', PYTHON_SLOPES, JSON.stringify(points)]));
    const error = Math.max(...got.flatMap((s, i) => [Math.abs(s[0] - wanted[i][0]), Math.abs(s[1] - wanted[i][1])]));
    assert.ok(error < 1e-5, `slopes for ${[u0, v0, n, seedValue, k]} differ by ${error}`);
    worst = Math.max(worst, error);
  }
  console.log(`lattice slope: the largest difference of the card's 32-bit floats from the Python's, over ${cases.length * 64 * 32} points: ${worst}`);
});

test('the page\'s time step and mix are the Python\'s', async () => {
  const got = await session.page.evaluate(async () => {
    const { stepOf, readsFor } = await import('./effects/drifting.js');
    const cases = [[0, 0.5, 1.0], [0.5, 0.5, 1.0], [1, 0.5, 1.0], [3, 0.5, 1.0], [3, 0.5, 0.45], [7.3, 0.2, 0.45], [100, 1, 1.0]];
    return { steps: cases.map(([s, v, r]) => stepOf(s, v, r)), reads: [0, 0.4, 1.0, 2.5, 3.2, 40.1, 40.5].map(readsFor) };
  });
  const wanted = JSON.parse(uv(['python', '-c', `
import json
import numpy as np
cases = [(0, 0.5, 1.0), (0.5, 0.5, 1.0), (1, 0.5, 1.0), (3, 0.5, 1.0), (3, 0.5, 0.45), (7.3, 0.2, 0.45), (100, 1, 1.0)]
steps = []
for seconds, speed, rel in cases:
    step = seconds * speed / rel
    n = int(np.floor(step))
    f = step - n
    mix = f * f * (3.0 - 2.0 * f)
    keep = 1.0 / np.sqrt((1.0 - mix) ** 2 + mix ** 2) if mix > 0.0 else 1.0
    steps.append({"n": n, "mix": float(mix), "keep": float(keep)})
reads = [max(3, int(np.ceil(2.0 * v)) | 1) for v in [0, 0.4, 1.0, 2.5, 3.2, 40.1, 40.5]]
print(json.dumps({"steps": steps, "reads": reads}))`]));
  assert.deepEqual(got.steps, wanted.steps);
  assert.deepEqual(got.reads, wanted.reads);
});

// ---- seeds ----

const drifting = profileOf('drifting', { ...strong });

test('without a seed the page makes one from the effect\'s place and name, the same on every run', async () => {
  const a = await pageRender(session.page, pictures.scene, drifting, 1);
  const b = await pageRender(session.page, pictures.scene, drifting, 1);
  samePixels(a, b, 'two renders with no seed differ');
  const made = await session.page.evaluate(async () => (await import('./lib/seed.js')).defaultSeed(0, 'drifting'));
  const given = await pageRender(session.page, pictures.scene, drifting, 1, undefined, { seeds: [made] });
  samePixels(given, a, 'the default seed is not the one the page makes from the place and name');
  const none = await pageRender(session.page, pictures.scene, drifting, 1, undefined, { seeds: [null] });
  samePixels(none, a, 'null is not the same as no seed');
});

test('two seeds give two flows, and a seed given to the page gives the Python\'s flow', async () => {
  const one = await pageRender(session.page, pictures.scene, drifting, 1, undefined, { seeds: [1] });
  const two = await pageRender(session.page, pictures.scene, drifting, 1, undefined, { seeds: [2] });
  assert.ok(compare(one, two).max > 2, 'two seeds give the same picture');
  assert.ok(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 31, 'the Python draws a whole number below 2**31');
  assert.notEqual(pythonSeeds(PROFILE, 5)[0], seed, 'the Python draws another seed for another render seed');
});

for (const [label, order] of [['second', ['dark-edge', 'drifting']], ['third, after two others', ['dark-edge', 'visual-haze', 'drifting']], ['second, after visual noise', ['visual-noise', 'drifting']]]) {
  test(`drifting in the ${label} place of a profile matches the reference, with a seed in its place`, async () => {
    const strongest = {
      'dark-edge': { darkness: curve(0.5) },
      'visual-haze': { density: curve(0.3) },
      'visual-noise': { amount: curve(0.1) },
      drifting: strong,
    };
    const use = (effect) => profileOf(effect, strongest[effect]).effects[0];
    const data = { ...profileOf('drifting', {}), effects: order.map(use) };
    const file = writeProfile(folder, data, `places-${order.join('-')}`);
    const seeds = pythonSeeds(file);
    assert.equal(seeds.length, order.length);
    const place = order.indexOf('drifting');
    assert.ok(Number.isInteger(seeds[place]), 'a seed for drifting');
    assert.deepEqual(seeds.map((value) => value !== null), order.map((effect) => effect === 'drifting' || effect === 'visual-noise' || effect === 'visual-haze' || effect === 'dark-edge'), 'a seed for each effect that draws one and nothing for the others');
    const wanted = referenceRender(pictures.scene.file, file, 1, folder, `places-${order.join('-')}-ref`);
    const got = await pageRender(session.page, pictures.scene, data, 1, undefined, { seeds });
    holdsBound(assert, `drifting in the ${label} place`, got, wanted);
    // A seed in the first place instead is a seed for another effect, and drifting makes its own: another flow.
    const wrong = await pageRender(session.page, pictures.scene, data, 1, undefined, { seeds: [seeds[place]] });
    assert.ok(compare(got, wrong).max > 2, 'a seed in the wrong place gives the same flow');
  });
}

// ---- pictures of odd shapes ----

for (const [width, height] of [[53, 41], [41, 53], [1, 9], [9, 1], [1, 1]]) {
  test(`an odd shape matches the reference: ${width} by ${height}`, async () => {
    const picture = noisyPicture(folder, `odd-${width}x${height}`, width, height);
    assert.equal(picture.width, width);
    assert.equal(picture.height, height);
    const wanted = referenceRender(picture.file, PROFILE, 1, folder, `odd-${width}x${height}-ref`);
    const got = await pageRender(session.page, picture, profile, 1, undefined, withSeed());
    holdsBound(assert, `drifting ${width}x${height}`, got, wanted);
  });
}

// A strong flow on small pictures, so that the carry crosses an edge and folds back, and the strokes are many.
for (const [width, height] of [[53, 41], [41, 53], [9, 1], [1, 9]]) {
  test(`a strong flow on an odd shape matches the reference: ${width} by ${height}`, async () => {
    const picture = noisyPicture(folder, `strong-${width}x${height}`, width, height);
    const data = profileOf('drifting', { amount: curve(0.08), smear: curve(0.08), size: [[0, 0.3]], reach: [[0, 1]] });
    const file = writeProfile(folder, data, `strong-${width}x${height}`);
    const [first] = pythonSeeds(file);
    const wanted = referenceRender(picture.file, file, 1, folder, `strong-${width}x${height}-ref`);
    const got = await pageRender(session.page, picture, data, 1, undefined, { seeds: [first] });
    holdsBound(assert, `drifting strong ${width}x${height}`, got, wanted);
  });
}

test('a flat frame stays flat where nothing carries it (reach leaves the middle alone) and elsewhere to within a level', async () => {
  const picture = { width: 60, height: 40, rgb: new Uint8Array(60 * 40 * 3).fill(97) };
  const got = await pageRender(session.page, picture, profile, 1, undefined, withSeed());
  assert.ok(compare(got, picture).max <= 1, 'a flat frame moved by more than a level');
  // The middle, beyond reach, keeps the input's own number exactly.
  for (let y = 15; y < 25; y++) for (let x = 25; x < 35; x++) for (let c = 0; c < 3; c++) assert.equal(got.rgb[(y * 60 + x) * 3 + c], 97);
});

test('the pixels the flow does not reach keep the input\'s own numbers', async () => {
  // Reach 0.05 of the height of the scene is 9.6 pixels; a pixel further in than that is untouched.
  const data = profileOf('drifting', { ...strong, reach: [[0, 0.05]] });
  const got = await pageRender(session.page, pictures.scene, data, 1, undefined, withSeed());
  const { width, height } = pictures.scene;
  let checked = 0;
  for (let y = 12; y < height - 12; y++) {
    for (let x = 12; x < width - 12; x++) {
      for (let c = 0; c < 3; c++) {
        assert.equal(got.rgb[(y * width + x) * 3 + c], pictures.scene.rgb[(y * width + x) * 3 + c], `(${x}, ${y}) changed`);
      }
      checked++;
    }
  }
  assert.ok(checked > 10000);
  differentPixels(got, pictures.scene, 'nothing moved at the edge either');
});

test('the pixels the flow does not reach keep the input\'s floats, bit for bit, with and without strokes', async () => {
  const [width, height] = [48, 40];
  const floats = randomFloats(width, height, 3);
  for (const smear of [0, 0.05]) {
    // Reach 0.05 of 40 pixels is 2 pixels: a pixel 4 or more in from every edge has no weight at all.
    const values = { amount: 0.05, smear, size: 0.1, speed: 0.2, reach: 0.05 };
    const out = await runEffectOnFloats(session.page, 'drifting', width, height, floats, values, { seed });
    let kept = 0;
    for (let y = 4; y < height - 4; y++) {
      for (let x = 4; x < width - 4; x++) {
        for (let c = 0; c < 3; c++) assert.equal(out[(y * width + x) * 4 + c], floats[(y * width + x) * 4 + c], `smear ${smear}: (${x}, ${y}) channel ${c} changed`);
        kept++;
      }
    }
    assert.equal(kept, 40 * 32);
    assert.notDeepEqual(Array.from(out), Array.from(floats), 'something at the edge moved');
  }
});

// At 1920 by 1080 with small eddies the lattice coordinates reach about 130, where a 32-bit float has the least room
// left for the fraction. The scene enlarged to that size is smooth, with hard edges here and there, so a flow that is off
// by a few hundredths of a pixel would show.
test('a picture 1920 by 1080 matches the reference: amount 0.08, no smear, size 0.03', async () => {
  const picture = enlargedPicture(folder, pictures.scene.file, 1920, 1080, 'scene-1080p');
  const data = profileOf('drifting', { amount: curve(0.08), size: [[0, 0.03]] });
  const file = writeProfile(folder, data, 'big-drifting');
  const [first] = pythonSeeds(file);
  const wanted = referenceRender(picture.file, file, 1, folder, 'big-drifting-ref');
  const got = await pageRender(session.page, picture, data, 1, undefined, { seeds: [first] });
  holdsBound(assert, 'drifting 1920x1080', got, wanted);
  assert.ok(compare(got, picture).max > 2);
});

test('no console errors or failed requests while drifting was rendered', () => {
  assert.deepEqual(session.problems, []);
});
