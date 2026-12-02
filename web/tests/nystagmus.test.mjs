// Nystagmus in the page (WB-13), held to the Python renderer. The effect moves the picture over time, and at 0 seconds a
// beat is half way through and the picture is in its own place (nystagmus.py, `beat`), so a check at 0 seconds alone
// cannot see `rate`, `direction`, `unevenness` or the travel. Every comparison below that must see them is made at a
// time where the picture is moved: with `rate` 2 the beats change at 0.25 seconds and every half second after, and 0.25
// and 5 / 24 seconds put the picture 1.08 pixels one way and 0.9 the other on a span of 144 (the test pictures are 256 by
// 192). With `rate` 0.5 the snap is at 1.0 seconds, so 0.9, 1.0 and 1.4 are used. The bound is the one everywhere else:
// 2 levels at most in any channel of any pixel and under 0.5 on average, with the seed that the Python drew.
//
// What the small pictures can and cannot show: on a picture of 53 by 41 or smaller the travel is under a tenth of a
// pixel to a quarter of one, so the shapes below hold that nothing breaks, that the edges mirror, and (on pictures of
// pseudo-random pixels, where a tenth of a pixel is some levels) the size of the travel against the fitted height.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { pageRender, ready, compare, samePixels, differentPixels, rgbaToRgb, pictureArgs } from './pagetools.mjs';
import { profileOf, writeProfile, pythonSeeds, referenceClip, holdsBound, noisyPicture } from './effecttools.mjs';

const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];
const TIMES = [0, 5 / 24, 0.25]; // the time of a still picture, a time before the beat at 0.25 and the start of that beat
const PROFILE = path.join(ROOT, 'tests/profiles/nystagmus.json');

let site, browser, session, folder, seeds;
const pictures = {};

before(async () => {
  folder = tempFolder('nystagmus');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  for (const name of PICTURES) {
    const file = path.join(folder, `${name}.png`);
    uv(['sensorium', 'synth', name, file]);
    pictures[name] = { file, ...readPng(file) };
  }
  seeds = pythonSeeds(PROFILE); // the seed the Python's nystagmus drew, as the list the page's render takes
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const testData = JSON.parse(fs.readFileSync(PROFILE, 'utf8'));
const SPEED = [[0, 0], [1, 0.03]];
/** A profile of nystagmus alone, with the parameters named (a curve for each, [[0, value]] for one value). */
const nystagmus = (params) => profileOf('nystagmus', { speed: SPEED, ...params });
let counter = 0;

/** The Python's render of a picture at a moment (`render_at.py`), read back as raw RGB. */
function reference(picture, file, intensity, seconds, label) {
  const out = path.join(folder, `ref-${label}-${counter++}.png`);
  uv(['web/tests/render_at.py', picture.file, file, String(intensity), String(seconds), out]);
  return readPng(out);
}

/** The page's render at a moment, with the Python's seed for the profile in this file. */
async function drawn(picture, data, file, intensity, seconds, seedList = pythonSeeds(file)) {
  return pageRender(session.page, picture, data, intensity, undefined, { seconds, seeds: seedList });
}

/** Compares page and Python at each time; holds the bound. Returns the page's pictures, one for each time. */
async function holds(label, picture, data, file, intensity, times) {
  const out = [];
  for (const seconds of times) {
    const wanted = reference(picture, file, intensity, seconds, label.replace(/[^a-z0-9]+/gi, '-'));
    const got = await drawn(picture, data, file, intensity, seconds);
    holdsBound(assert, `${label} at ${seconds} s`, got, wanted);
    out.push(got);
  }
  return out;
}

// ---- the number the page works out once a frame, held to the Python's ----

/** The numbers of the Python's helper, as an array. */
const python = (...args) => JSON.parse(uv(['web/tests/nystagmus_numbers.py', ...args.map(String)]));

test('the beat, the place, the fitted height and the number of reads are the Python\'s, to the last bit', async () => {
  const seconds = [0, 0.1, 0.25, 5 / 24, 0.2499999, 0.2500001, 0.5, 0.75, 0.9, 1.0, 1.4, 2.5, 12.3, 100.25, 4999.75];
  const got = await session.page.evaluate(async (seconds) => {
    const { beat, place } = await import('./effects/nystagmus.js');
    const out = {};
    for (const [rate, speed, unevenness, seed] of [[2, 0.03, 0.5, 5], [0.5, 0.03, 0.5, 1624783088], [1, 0.01, 0, 0], [1.3, 0.017, 0.31, 2147483647]]) {
      out[[rate, speed, unevenness, seed]] = seconds.map((s) => [...beat(s, rate), ...place(s, speed, rate, unevenness, seed)]);
    }
    return out;
  }, seconds);
  for (const [key, rows] of Object.entries(got)) {
    const [rate, speed, unevenness, seed] = key.split(',');
    const wanted = python('place', seed, rate, speed, unevenness, ...seconds);
    // Each row is [n, u, place, own], as the Python's helper gives them.
    assert.deepEqual(rows, wanted, `beat and place for ${key}`);
  }
});

test('the fitted height is the Python\'s for pictures of every shape', async () => {
  const sizes = [[256, 192], [192, 256], [16, 9], [9, 16], [53, 41], [41, 53], [1, 9], [9, 1], [1, 1], [1920, 1080], [1080, 1920], [640, 360], [641, 360], [4, 3]];
  const got = await session.page.evaluate(async (sizes) => {
    const { span } = await import('./effects/nystagmus.js');
    return sizes.map(([w, h]) => span(h, w));
  }, sizes);
  assert.deepEqual(got, python('span', ...sizes.flat()));
  assert.equal(got[1], 108, 'a picture 192 wide and 256 high is 9/16 of its width: 108');
  assert.equal(got[0], 144, 'a picture 256 wide and 192 high is 144 high where it fits');
});

// The number of reads steps from 1 to 3 just above a length of 0, then at each whole 2: reads(L) = 2 * ceil(L / 2 - 1e-6) + 1, so
// the steps are at L = 2j + 2e-6 for j = 0, 1, 2, 3, 4 (1, 3, 5, 7, 9 reads at and below it).
const STEPS = [0, 2, 4, 6, 8, 10].flatMap((s) => [s - 1e-3, s - 1e-5, s, s + 1e-9, s + 1e-6, s + 2e-6 - 1e-9, s + 2e-6, s + 2e-6 + 1e-9, s + 3e-6, s + 1e-5, s + 1e-3]).filter((v) => v >= 0);
test('the number of reads is the Python\'s at and either side of each step from 1 to 9 reads', async () => {
  const lengths = [...STEPS, 0.2, 0.86, 2.16, 4.32, 6.48, 6.0000001, 11.99, 12.01, 20.3];
  const got = await session.page.evaluate(async (lengths) => {
    const { reads } = await import('./effects/nystagmus.js');
    return lengths.map((v) => reads(v));
  }, lengths);
  const wanted = python('reads', ...lengths);
  assert.deepEqual(got, wanted);
  // The steps are where they are said to be: 1, 3, 5, 7, 9 reads at and under 0, 2, 4, 6, 8 pixels, and one more just over.
  const edges = [0, 1, 2, 2.0001, 4, 4.0001, 6, 6.0001, 8, 8.0001];
  assert.deepEqual(new Set(wanted.filter((v) => v <= 9)), new Set([1, 3, 5, 7, 9]), 'every count from 1 to 9 is tried');
  const atEdges = await session.page.evaluate(async (edges) => { const { reads } = await import('./effects/nystagmus.js'); return edges.map((v) => reads(v)); }, edges);
  assert.deepEqual(atEdges, [1, 3, 3, 5, 5, 7, 7, 9, 9, 11]);
});

// ---- the hash in script ----

/** The five numbers pinned in tests/test_visual_noise.py, read from that file so that the two cannot drift apart. */
function pinned() {
  const text = fs.readFileSync(path.join(ROOT, 'tests/test_visual_noise.py'), 'utf8');
  const block = text.slice(text.indexOf('PINNED = ['), text.indexOf(']\n', text.indexOf('PINNED = [')));
  const found = [...block.matchAll(/\(\((\d+), (\d+), (\d+), (\d+), (\d+)\), (\d+)\)/g)].map((m) => ({ inputs: m.slice(1, 6).map(Number), hash: Number(m[6]) }));
  assert.equal(found.length, 5, 'five pinned hashes are found in tests/test_visual_noise.py');
  return found;
}

test('the hash in script gives the five hashes pinned in the Python tests', async () => {
  const got = await session.page.evaluate(async (cases) => {
    const { grainHash } = await import('./lib/hash.js');
    return cases.map((inputs) => grainHash(...inputs));
  }, pinned().map((p) => p.inputs));
  assert.deepEqual(got, pinned().map((p) => p.hash));
});

test('the hash in script is the shader\'s own HASH_GLSL and the Python\'s on a block of cells, whatever the five numbers', async () => {
  const cases = [
    [0, 0, 0, 0, 0], [7, 3, 24, 1624783088, 4], [100000, 200000, 4000, 2147483647, 12], [0, 0, 3000000000, 5, 8], [5, 5, 4294967295, 2147483647, 15],
    [0, 0, 1, 5, 0], [0, 0, 2, 1624783088, 0], [1, 0, 0, 0, 0], [0, 1, 0, 0, 0], [0, 0, 0, 1, 0], [0, 0, 0, 0, 1], [3, 0, 0, 0, 0], [0, 4, 0, 0, 0],
  ];
  const got = await session.page.evaluate(async ({ cases, width, height }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { HASH_GLSL } = await import('./lib/hash-glsl.js');
    const { grainHash } = await import('./lib/hash.js');
    const gpu = createGpu(document.createElement('canvas'));
    const program = gpu.program('test/nystagmus-hash', `
      uniform ivec2 uOffset;
      uniform int uN, uSeed, uK;
      out vec4 outColour;
      ${HASH_GLSL}
      void main() {
        ivec2 cell = ivec2(gl_FragCoord.xy) + uOffset;
        uint h = grainHash(cell.x, cell.y, uN, uSeed, uK);
        outColour = vec4(float(h >> 16u), float(h & 65535u), 0.0, 0.0);
      }`);
    const target = gpu.acquire(width, height, 'rgba32f');
    const results = [];
    for (const [cx, cy, n, seed, k] of cases) {
      gpu.pass({ program, uniforms: { uOffset: [cx, cy], uN: n | 0, uSeed: seed, uK: k }, target });
      const out = new Float32Array(width * height * 4);
      gpu.gl.bindFramebuffer(gpu.gl.FRAMEBUFFER, target.framebuffer);
      gpu.gl.readPixels(0, 0, width, height, gpu.gl.RGBA, gpu.gl.FLOAT, out);
      const shader = [], script = [];
      for (let i = 0; i < width * height; i++) {
        shader.push(out[i * 4] * 65536 + out[i * 4 + 1]);
        script.push(grainHash(cx + (i % width), cy + Math.floor(i / width), n, seed, k));
      }
      results.push({ shader, script });
    }
    return results;
  }, { cases, width: 16, height: 8 });
  cases.forEach(([cx, cy, n, seed, k], i) => {
    const wanted = python('hash', ...Array.from({ length: 16 * 8 }, (_, j) => [cx + (j % 16), cy + Math.floor(j / 16), n, seed, k]).flat());
    assert.deepEqual(got[i].script, wanted, `the script's hashes for ${[cx, cy, n, seed, k]} are the Python's`);
    assert.deepEqual(got[i].shader, wanted, `the shader's hashes for ${[cx, cy, n, seed, k]} are the Python's`);
  });
});

// ---- the test profile, on both pictures ----

for (const pictureName of PICTURES) {
  for (const intensity of INTENSITIES) {
    test(`same as the reference: nystagmus on ${pictureName} at ${intensity}, at 0, 5 / 24 and 0.25 seconds`, async () => {
      const picture = pictures[pictureName];
      const got = await holds(`nystagmus ${pictureName} ${intensity}`, picture, testData, PROFILE, intensity, TIMES);
      if (intensity === 1) {
        assert.ok(compare(got[2], picture).max > 2, `nystagmus left ${pictureName} as it was at 0.25 seconds`);
        assert.ok(compare(got[1], picture).max > 2, `nystagmus left ${pictureName} as it was at 5 / 24 seconds`);
        // The picture is moved one way before the beat that starts at 0.25 seconds and the other way after it.
        assert.ok(compare(got[1], got[2]).max > 2, `${pictureName}: the picture at 5 / 24 and at 0.25 seconds is one picture`);
        // At 0 seconds the picture is in its own place (a beat is half way through), but for the blur of the default exposure,
        // which is a fifth of a pixel: it is nearer the input than the picture a beat's start moves.
        assert.ok(compare(got[0], picture).mean < compare(got[2], picture).mean / 2, `${pictureName}: at 0 seconds the picture is not near its own place`);
      }
    });
  }
}

test('at 0 seconds the picture is in its own place for every rate, direction and unevenness, so a check there cannot see them', async () => {
  for (const params of [{ rate: [[0, 0.5]] }, { rate: [[0, 2]], direction: [[0, 90]] }, { rate: [[0, 2]], unevenness: [[0, 0.5]] }, { rate: [[0, 1.3]], direction: [[0, 33]], unevenness: [[0, 0.4]] }]) {
    const data = nystagmus({ ...params, exposure: [[0, 0]] });
    const file = writeProfile(folder, data, `at-zero-${counter++}`);
    const got = await drawn(pictures.scene, data, file, 1, 0);
    samePixels(got, pictures.scene, 'at 0 seconds the picture is not its own');
  }
});

// ---- a clip ----

/** The page's frames through `clip`: one session, a frame at each of the seconds. Returns raw RGB for each. */
async function pageClip(picture, data, times, seedList, intensity = 1) {
  const frames = await session.page.evaluate(({ picture, data, times, seedList, intensity }) => {
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const made = window.sensorium.clip(data, { seeds: seedList });
    const out = [];
    try {
      for (const seconds of times) {
        const image = new ImageData(bytes.slice(), picture.width, picture.height);
        const result = made.frame(image, intensity, {}, { seconds });
        let text = '';
        for (let i = 0; i < result.data.length; i += 8192) text += String.fromCharCode(...result.data.subarray(i, i + 8192));
        out.push(btoa(text));
      }
    } finally {
      made.dispose();
    }
    return out;
  }, { picture: pictureArgs(picture), data, times, seedList, intensity });
  return frames.map((text) => ({ width: picture.width, height: picture.height, rgb: rgbaToRgb(new Uint8Array(Buffer.from(text, 'base64'))) }));
}

test('the frames of a clip of scene at 24 a second (0 to 48) match the Python\'s: a snap, and frames inside a beat', async () => {
  const count = 49;
  const wanted = referenceClip(pictures.scene.file, PROFILE, 24, folder, 'clip-nystagmus', count, 1);
  const times = Array.from({ length: count }, (_, n) => n / 24);
  const got = await pageClip(pictures.scene, testData, times, seeds);
  let worst = 0;
  for (let n = 0; n < count; n++) worst = Math.max(worst, holdsBound(assert, `clip frame ${n}`, got[n], wanted[n]).max);
  // The beats start at 0.25 seconds and every half second after, which is frames 6, 18, 30, 42 of 24 a second. The frame before
  // a beat's start is at the end of the last beat's slow phase, and the frame at it is at the start of the next.
  for (const start of [6, 18, 30, 42]) {
    assert.ok(compare(got[start - 1], got[start]).max > 2, `the page's frames ${start - 1} and ${start} (a snap) do not differ`);
    assert.ok(compare(wanted[start - 1], wanted[start]).max > 2, `the Python's frames ${start - 1} and ${start} (a snap) do not differ`);
  }
  // Frames inside a beat are moved, and move on from one frame to the next. Frames 12, 24, 36 and 48 are half way through
  // a beat, where the picture is in its own place.
  for (const inside of [7, 8, 9, 10, 11, 13, 14, 25, 26]) assert.ok(compare(got[inside], pictures.scene).max > 2, `frame ${inside} is not moved`);
  for (const half of [12, 24, 36, 48]) assert.ok(compare(got[half], pictures.scene).mean < compare(got[7], pictures.scene).mean / 2, `frame ${half} is half way through a beat and is not near its own place`);
  for (const [a, b] of [[7, 8], [8, 9], [13, 14]]) assert.ok(compare(got[a], got[b]).max > 2, `frames ${a} and ${b} are one picture inside one beat`);
  console.log(`clip of 49 frames: the largest difference over all frames is ${worst} levels`);
});

// ---- every parameter ----

const RATE2 = { rate: [[0, 2]] };
const without = (params, name) => Object.fromEntries(Object.entries(params).filter(([key]) => key !== name));
const CASES = [
  // [label, the parameters, the times (seconds), the control the picture must differ from: a profile's parameters, or null for the input]
  ['rate 0.5', { rate: [[0, 0.5]] }, [0.9, 1.0, 1.4], {}],
  ['rate 2', RATE2, [0.25, 5 / 24], {}],
  ['direction -180', { ...RATE2, direction: [[0, -180]] }, [0.25, 5 / 24], RATE2],
  ['direction 90', { ...RATE2, direction: [[0, 90]] }, [0.25, 5 / 24], RATE2],
  ['direction 30', { ...RATE2, direction: [[0, 30]] }, [0.25, 5 / 24], RATE2],
  ['exposure 0', { ...RATE2, exposure: [[0, 0]] }, [0.25, 5 / 24], RATE2],
  ['exposure 0.2', { ...RATE2, exposure: [[0, 0.2]] }, [0.25, 5 / 24], RATE2],
  ['unevenness 0', { ...RATE2, unevenness: [[0, 0]] }, [0.25, 0.75, 1.25], { ...RATE2, unevenness: [[0, 0.5]] }],
  ['unevenness 0.5', { ...RATE2, unevenness: [[0, 0.5]] }, [0.25, 0.75, 1.25], RATE2],
  ['speed 0.01', { speed: [[0, 0], [1, 0.01]], ...RATE2 }, [0.25, 5 / 24], null],
];

for (const [label, params, times, control] of CASES) {
  test(`a parameter set away from its default matches the reference: ${label}`, async () => {
    const data = profileOf('nystagmus', { speed: SPEED, ...params });
    const file = writeProfile(folder, data, `param-${label}`);
    const controlData = control === null ? null : profileOf('nystagmus', { speed: SPEED, ...control });
    const controlFile = control === null ? null : writeProfile(folder, controlData, `control-${label}`);
    for (const pictureName of PICTURES) {
      const picture = pictures[pictureName];
      const got = await holds(`nystagmus ${label} ${pictureName}`, picture, data, file, 1, times);
      // The parameter moves the page's picture, as it moves the Python's: the profile without it is another picture
      // at some time (at 0 seconds nothing differs, so the times are ones where the picture is moved).
      let differs = false;
      for (let i = 0; i < times.length; i++) {
        const other = control === null ? picture : await drawn(picture, controlData, controlFile, 1, times[i]);
        if (compare(got[i], other).max > 0) differs = true;
      }
      assert.ok(differs, `${label} on ${pictureName}: the parameter changed nothing from ${control === null ? 'the input' : 'its other value'} at ${times}`);
    }
  });
}

test('rate 0.5: the snap is at 1 second, so a frame just before it and a frame at it are two places', async () => {
  const data = nystagmus({ rate: [[0, 0.5]], exposure: [[0, 0]] });
  const file = writeProfile(folder, data, 'rate-half-snap');
  const before = await drawn(pictures.scene, data, file, 1, 0.99);
  const at = await drawn(pictures.scene, data, file, 1, 1.0);
  const after = await drawn(pictures.scene, data, file, 1, 1.01);
  assert.ok(compare(before, at).max > 20, 'the picture is a long way from its place just before the snap and at it');
  assert.ok(compare(at, after).max < compare(before, at).max, 'after the snap the picture moves on slowly');
  holdsBound(assert, 'at the snap', at, reference(pictures.scene, file, 1, 1.0, 'snap-at'));
  holdsBound(assert, 'just before the snap', before, reference(pictures.scene, file, 1, 0.99, 'snap-before'));
});

test('unevenness 0.5: two beats travel differently and unevenness 0 gives them the same travel', async () => {
  const even = nystagmus({ ...RATE2, unevenness: [[0, 0]], exposure: [[0, 0]] });
  const uneven = nystagmus({ ...RATE2, unevenness: [[0, 0.5]], exposure: [[0, 0]] });
  const evenFile = writeProfile(folder, even, 'even-beats');
  const unevenFile = writeProfile(folder, uneven, 'uneven-beats');
  // The start of each beat (0.25 + k / 2 seconds) is where the picture is furthest back, by its own beat's travel.
  const starts = [0.25, 0.75, 1.25, 1.75, 2.25];
  const evens = [], unevens = [];
  for (const seconds of starts) {
    evens.push(await drawn(pictures.scene, even, evenFile, 1, seconds));
    unevens.push(await drawn(pictures.scene, uneven, unevenFile, 1, seconds));
  }
  for (let i = 1; i < starts.length; i++) samePixels(evens[i], evens[0], `with unevenness 0 the beats starting at ${starts[0]} and ${starts[i]} s travel the same`);
  const distinct = new Set(unevens.map((p) => Buffer.from(p.rgb).toString('base64')));
  assert.ok(distinct.size >= 4, `with unevenness 0.5 the five beats' starts give ${distinct.size} different pictures`);
  // And the pictures are the Python's.
  for (const [i, seconds] of starts.entries()) {
    holdsBound(assert, `uneven beat starting at ${seconds}`, unevens[i], reference(pictures.scene, unevenFile, 1, seconds, `uneven-${i}`));
  }
});

// ---- the blur's reads past 3 ----

test('the test pictures give 3 reads at most, and the larger pictures below give 5, 7 and 9', () => {
  // speed 0.03, exposure 0.2, rate 2: a blur of 0.006 of the fitted height, in pixels.
  assert.deepEqual(python('reads', 0.006 * 144, 0.006 * 360, 0.006 * 720, 0.006 * 1080), [3, 5, 7, 9]);
});

for (const [width, height] of [[640, 360], [1280, 720], [1920, 1080]]) {
  test(`the blur's reads match the reference on a picture of ${width} by ${height} (span ${height})`, async () => {
    const file = path.join(folder, `big-${width}.png`);
    uv(['web/tests/noise_picture.py', file, String(width), String(height)]);
    const picture = { file, ...readPng(file) };
    const data = nystagmus({ ...RATE2, exposure: [[0, 0.2]] });
    const profile = writeProfile(folder, data, `reads-${width}`);
    for (const seconds of [0.25, 5 / 24]) {
      const wanted = reference(picture, profile, 1, seconds, `big-${width}`);
      const got = await drawn(picture, data, profile, 1, seconds);
      holdsBound(assert, `nystagmus ${width}x${height} at ${seconds}`, got, wanted);
      assert.ok(compare(got, picture).max > 2, `nystagmus left the ${width} by ${height} picture as it was at ${seconds} seconds`);
    }
  });
}

// ---- pictures of other shapes ----

for (const [width, height] of [[53, 41], [41, 53], [9, 16], [16, 9], [1, 9], [9, 1], [1, 1]]) {
  test(`a shape matches the reference: ${width} by ${height}, at the times where the picture is moved`, async () => {
    const picture = noisyPicture(folder, `shape-${width}x${height}`, width, height);
    assert.equal(picture.width, width);
    assert.equal(picture.height, height);
    const got = await holds(`nystagmus ${width}x${height}`, picture, testData, PROFILE, 1, [0.25, 5 / 24]);
    // Those that can move (a width over 1 for the slide to the right) are not the input: the travel is a part of the fitted height
    // and is under a quarter of a pixel here, but noise shows a tenth of one.
    if (width > 1 && Math.min(height, (9 * width) / 16) * 0.0075 > 0.03) assert.ok(compare(got[0], picture).max > 0, `${width} by ${height} was not moved`);
  });
}

test('the travel of a tall frame is a part of the fitted height: 41 by 53 and 9 by 16 move less than 53 by 41 and 16 by 9, as the Python does', async () => {
  // The same pictures' travel, in the Python and in the page, is 0.0075 of the fitted height: 41 by 53 has a fitted height of 23.06, and 53 by 41 of 29.81.
  // A page that used the picture's own height would move 41 by 53 by 0.40 pixels and not by 0.17, and on noise that is 20 levels or more.
  for (const [width, height] of [[41, 53], [9, 16], [53, 41], [16, 9]]) {
    const picture = noisyPicture(folder, `tall-${width}x${height}`, width, height);
    const got = await holds(`nystagmus travel ${width}x${height}`, picture, testData, PROFILE, 1, [0.25]);
    const moved = compare(got[0], picture);
    console.log(`travel on ${width} by ${height}: the page differs from the input by ${moved.max} levels at most, ${moved.mean.toFixed(3)} on average`);
    assert.ok(moved.max > 0, `${width} by ${height} was not moved`);
  }
});

// A flat picture is flat: nothing the reads do can make a level from a flat one, and the mirrored edge puts no other colour in.
test('a flat picture stays flat, at every time', async () => {
  const file = path.join(folder, 'flat.png');
  uv(['web/tests/tiny_png.py', file, '40', ...Array.from({ length: 40 * 30 }, () => '120,60,200')]);
  const picture = { file, ...readPng(file) };
  const data = nystagmus({ ...RATE2, exposure: [[0, 0.2]], direction: [[0, 30]] });
  const dataFile = writeProfile(folder, data, 'flat-nystagmus');
  for (const seconds of [0, 0.25, 5 / 24, 0.4]) {
    const got = await drawn(picture, data, dataFile, 1, seconds);
    samePixels(got, picture, `a flat picture changed at ${seconds}`);
  }
});

// ---- a bright line at the edge is mirrored, not smeared ----

test('a bright line at each edge is mirrored when the picture slides: no band is smeared in from the edge', async () => {
  const file = path.join(folder, 'edge.png');
  uv(['web/tests/edge_picture.py', file, '640', '360']);
  const picture = { file, ...readPng(file) };
  const data = nystagmus({ ...RATE2, exposure: [[0, 0.2]] });
  const profile = writeProfile(folder, data, 'edge-nystagmus');
  // At 0.25 seconds the picture stands 0.0075 * 360 = 2.7 pixels back (to the left), with a blur of 2.16.
  const [got] = await holds('nystagmus edge lines', picture, data, profile, 1, [0.25]);
  const column = (x) => Math.max(...Array.from({ length: picture.height }, (_, y) => got.rgb[(y * picture.width + x) * 3]));
  // The picture moved 2.7 pixels to the left: each pixel reads from its right, so the right edge reads past the end and the mirror
  // puts the picture's last column (white) back at the 2 or 3 pixels in. Nothing white spreads over the columns between.
  for (let x = 8; x < 632; x++) assert.equal(column(x), 0, `column ${x} is not black`);
});

// ---- seeds ----

test('without a seed the page makes one, the same on every run, and it is the one given when that number is given', async () => {
  const data = nystagmus({ ...RATE2, unevenness: [[0, 0.5]], exposure: [[0, 0]] });
  const at = (options) => pageRender(session.page, pictures.scene, data, 1, undefined, { seconds: 0.75, ...options });
  const a = await at({});
  const b = await at({});
  samePixels(a, b, 'two renders without a seed differ');
  const made = await session.page.evaluate(async () => {
    const { defaultSeed } = await import('./lib/seed.js');
    return defaultSeed(0, 'nystagmus');
  });
  samePixels(await at({ seeds: [made] }), a, 'the default seed is not the seed that defaultSeed makes for the first place and the name');
  samePixels(await at({ seeds: [null] }), a, 'a null seed is not no seed');
});

test('two seeds give beats of different travel with unevenness 0.5, and the same travel with unevenness 0', async () => {
  const uneven = nystagmus({ ...RATE2, unevenness: [[0, 0.5]], exposure: [[0, 0]] });
  const even = nystagmus({ ...RATE2, unevenness: [[0, 0]], exposure: [[0, 0]] });
  const at = (data, seed) => pageRender(session.page, pictures.scene, data, 1, undefined, { seconds: 0.25, seeds: [seed] });
  // The seeds are picked so that beat 1 travels differently under the two: the script says which own speeds they give.
  const own = await session.page.evaluate(async () => {
    const { place } = await import('./effects/nystagmus.js');
    return [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => place(0.25, 0.03, 2, 0.5, seed)[1]);
  });
  const [low, high] = [own.indexOf(Math.min(...own)) + 1, own.indexOf(Math.max(...own)) + 1];
  assert.ok(own[high - 1] - own[low - 1] > 0.002, `seeds ${low} and ${high} give own speeds ${own[low - 1]} and ${own[high - 1]}`);
  differentPixels(await at(uneven, low), await at(uneven, high), 'two seeds gave one picture with unevenness 0.5');
  samePixels(await at(even, low), await at(even, high), 'a seed changed the picture with unevenness 0');
  // And the Python draws one, a whole number below 2**31, that the page is given: the other seed gives another picture in the Python too.
  assert.ok(Number.isInteger(seeds[0]) && seeds[0] >= 0 && seeds[0] < 2 ** 31);
  const second = pythonSeeds(PROFILE, 5)[0];
  assert.notEqual(second, seeds[0], 'the Python draws another seed for another render seed');
});

// ---- nothing breaks ----

test('speed 0 draws nothing (the page does not even draw the effect), and intensity 0 gives the input back', async () => {
  const data = profileOf('nystagmus', {});
  samePixels(await pageRender(session.page, pictures.scene, data, 1, undefined, { seconds: 0.25, seeds }), pictures.scene, 'speed 0 changed the picture');
  samePixels(await pageRender(session.page, pictures.scene, testData, 0, undefined, { seconds: 0.25, seeds }), pictures.scene, 'intensity 0 changed the picture');
});

test('the list of effects with modules has nystagmus, and its profile can be drawn without the flash box', async () => {
  const has = await session.page.evaluate(() => window.sensorium.effects.some((e) => e.name === 'nystagmus'));
  assert.ok(has, 'nystagmus is in the page\'s list of effects');
  // It does not flash by its own flag, so it needs no opt-in (a count of what it does is in the next test).
  const flicker = await session.page.evaluate(() => window.sensorium.effects.find((e) => e.name === 'nystagmus').flicker);
  assert.equal(flicker, false);
});

// ---- flashing, counted in the page ----

test('the flashes the page counts in the frames of the clip are the Python\'s', async () => {
  const count = 49;
  const times = Array.from({ length: count }, (_, n) => n / 24);
  const figures = await session.page.evaluate(async ({ picture, data, times, seedList }) => {
    const { FlashCounter } = await import('./lib/flash.js');
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const made = window.sensorium.clip(data, { seeds: seedList, blocks: true });
    const counted = new FlashCounter();
    let last;
    try {
      for (const seconds of times) {
        const frame = made.frame(new ImageData(bytes.slice(), picture.width, picture.height), 1, {}, { seconds });
        last = counted.push(frame.blocks, seconds);
      }
    } finally {
      made.dispose();
    }
    return last.worst;
  }, { picture: pictureArgs(pictures.scene), data: testData, times, seedList: seeds });
  const input = path.join(folder, 'flash-in');
  fs.mkdirSync(input, { recursive: true });
  for (let n = 0; n < count; n++) fs.copyFileSync(pictures.scene.file, path.join(input, `${String(n).padStart(4, '0')}.png`));
  const text = uv(['sensorium', 'render', input, '-p', PROFILE, '-i', '1', '--fps', '24', '-o', path.join(folder, 'flash-out')]);
  const line = text.split('\n').find((l) => l.includes('flashing')) ?? '';
  console.log(`flashing, the page's worst block: ${figures.output.worstBlock} a second; the Python's line: ${line}`);
  const match = /most flashes any one block makes in a second is ([0-9.]+)/.exec(line);
  assert.ok(match, `no count of flashing in the Python's output: ${text}`);
  assert.ok(Math.abs(figures.output.worstBlock - Number(match[1])) <= 0.5, `the page counts ${figures.output.worstBlock} a second and the Python ${match[1]}`);
  assert.ok(figures.output.worstBlock <= 3, `the clip flashes ${figures.output.worstBlock} times a second in a block`);
});

test('no console errors or failed requests while nystagmus was tested', () => {
  assert.deepEqual(session.problems, []);
});
