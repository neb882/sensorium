// The corridor (FX-64, FX-89), a page prototype. Its own `apply` at `amount` 0 hands the input on unchanged, and intensity 0
// gives the input. At `amount` 1, in versions 0 to 3 at 4, 12 and 20 seconds: it is mostly dark, with a mean, a share under 12
// levels and a 95th percentile in bounds, and nearly colourless; every face near the view, found by the mask the module draws,
// runs over 15 levels or more, so none is lit evenly; and at 1280 by 720 it is drawn at the size the module says, with no step
// across an outline larger than LARGEST_STEP. It moves without a jump, is repeatable, and draws other stones for another
// version or another seed. Light is the Rec. 709 luma of the 8-bit output. Every bound is guessed, to what a person would see.
//
// What was broken to prove these tests is in docs/reports/FX-89.md, and for the tests of FX-64 that stay (the first, the
// motion and the repeatability) in docs/history/TESTS-2026-12-22.md.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder } from './support.mjs';
import { ready, pictureArgs, samePixels } from './pagetools.mjs';

let site, browser, session, folder;
const pictures = {};

/** A flat picture, every channel at `level` (0 to 255). */
function flat(width, height, level) {
  return { width, height, rgb: new Uint8Array(width * height * 3).fill(level) };
}

before(async () => {
  folder = tempFolder('corridor');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  const file = path.join(folder, 'chart.png');
  uv(['sensorium', 'synth', 'chart', file]);
  pictures.chart = readPng(file);
  pictures.black = flat(320, 180, 0);
  pictures.grey = flat(320, 180, Math.round(0.1 * 255)); // a flat grey of 0.1
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const DEFAULTS = { amount: 0, speed: 0.18, scale: 1.2, carve: 0.55, fog: 0.75, roll: 3.5, tint: 0.14, light: 0.15 };

/** A profile of the corridor alone: amount climbs from 0 to `amount`, the rest are held. */
function corridorProfile(values) {
  const params = Object.fromEntries(Object.entries({ ...DEFAULTS, ...values }).map(([k, v]) => [k, k === 'amount' ? [[0, 0], [1, v]] : [[0, v]]]));
  return { format: 1, name: 'made-for-a-test', class: 'test', about: 'x', effects: [{ effect: 'corridor', standing: 'guessed', source: 'x', params }] };
}

/** The corridor's own `apply`, called directly with `values`, on an 8-bit texture of the picture. */
function applyDirectly(page, picture, values, seconds) {
  return page.evaluate(async ({ picture, values, seconds }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/corridor.js')).default;
    const gpu = createGpu(document.createElement('canvas'));
    const { width, height } = picture;
    const bytes = Uint8Array.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const input = gpu.acquire(width, height, 'rgba8');
    gpu.upload(input, width, height, bytes);
    const output = gpu.acquire(width, height, 'rgba8');
    const instance = module.create(gpu, { width, height, seed: 7 });
    instance.apply({ input, output, values, info: { seconds }, width, height });
    const out = gpu.readback(output);
    instance.dispose();
    const rgb = [];
    for (let k = 0; k < out.length; k += 4) rgb.push(out[k], out[k + 1], out[k + 2]);
    return { width, height, rgb };
  }, { picture: pictureArgs(picture), values, seconds });
}

/**
 * Draws `times` (seconds, in order) through one new clip of the profile at `intensity`, with clip `options`, and returns
 * for each frame what `measure` asks: 'rgb' (the frame) or 'stats' (mean light, the share under 12 levels, 95th percentile, largest spread of a
 * pixel's channels); or with 'motion', the largest mean change of a 16 by 16 block between each pair of frames in a row
 * (`changes`) and the mean change of light between the first frame and the one at `options.keep` seconds (`apart`).
 */
function drawClip(page, picture, profile, times, { intensity = 1, options = { seeds: [7] }, measure = 'rgb' } = {}) {
  return page.evaluate(async ({ picture, profile, times, intensity, options, measure }) => {
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const image = new ImageData(bytes, picture.width, picture.height);
    const { keep, ...rest } = options;
    const clip = window.sensorium.clip(profile, { allowFlicker: true, ...rest });
    const got = [];
    let previous = null, first = null, apart = null;
    try {
      for (const seconds of times) {
        const out = await clip.frame(image, intensity, {}, { seconds });
        const d = out.data;
        if (measure === 'rgb') {
          const rgb = [];
          for (let k = 0; k < d.length; k += 4) rgb.push(d[k], d[k + 1], d[k + 2]);
          got.push({ width: out.width, height: out.height, rgb });
          continue;
        }
        const luma = new Float32Array(d.length / 4);
        let spread = 0;
        for (let k = 0, i = 0; k < d.length; k += 4, i++) {
          luma[i] = (0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]) / 255;
          spread = Math.max(spread, (Math.max(d[k], d[k + 1], d[k + 2]) - Math.min(d[k], d[k + 1], d[k + 2])) / 255);
        }
        if (measure === 'motion') {
          // The largest mean change of a 16 by 16 block against the frame before, and the frame's light kept for the
          // first frame and the one asked for (`keep`).
          if (previous) {
            let largest = 0;
            for (let by = 0; by + 16 <= out.height; by += 16) {
              for (let bx = 0; bx + 16 <= out.width; bx += 16) {
                let sum = 0;
                for (let y = by; y < by + 16; y++) for (let x = bx; x < bx + 16; x++) sum += Math.abs(luma[y * out.width + x] - previous[y * out.width + x]);
                largest = Math.max(largest, sum / 256);
              }
            }
            got.push(largest);
          }
          if (!first) first = luma;
          if (seconds === keep) apart = luma.reduce((a, v, i) => a + Math.abs(v - first[i]), 0) / luma.length;
          previous = luma;
          continue;
        }
        const sorted = Float32Array.from(luma).sort();
        got.push({ dark: luma.reduce((n, v) => n + (v * 255 < 12 ? 1 : 0), 0) / luma.length, mean: luma.reduce((a, b) => a + b, 0) / luma.length, p95: sorted[Math.floor(0.95 * (sorted.length - 1))], spread });
      }
    } finally {
      clip.dispose();
    }
    return measure === 'motion' ? { changes: got, apart } : got;
  }, { picture: pictureArgs(picture), profile, times, intensity, options, measure });
}

const FPS = 24;
const framesOver = (seconds, every = 1) => Array.from({ length: Math.floor((seconds * FPS) / every) + 1 }, (_, i) => (i * every) / FPS);

test('the corridor\'s own apply at amount 0 gives the chart exactly, and intensity 0 gives the input', async () => {
  for (const seconds of [0, 7]) {
    const got = await applyDirectly(session.page, pictures.chart, { ...DEFAULTS, amount: 0, roll: 12, speed: 0.6 }, seconds);
    samePixels(got, pictures.chart, `amount 0 changed the chart at ${seconds} seconds`);
  }
  const [got] = await drawClip(session.page, pictures.chart, corridorProfile({ amount: 1 }), [3], { intensity: 0 });
  samePixels(got, pictures.chart, 'intensity 0 changed the chart');
});

// Where the look is measured (FX-89): the versions a visitor meets first, at three moments of the glide.
const VERSIONS = [0, 1, 2, 3];
const MOMENTS = [4, 12, 20];

test('at amount 1 it is mostly dark, softly lit and nearly colourless, over black and over a flat grey of 0.1, in four versions', async () => {
  for (const name of ['black', 'grey']) {
    for (const version of VERSIONS) {
      const got = await drawClip(session.page, pictures[name], corridorProfile({ amount: 1 }), MOMENTS, { measure: 'stats', options: { version } });
      got.forEach(({ mean, p95, spread, dark }, i) => {
        const at = `over ${name}, version ${version} at ${MOMENTS[i]} seconds`;
        assert.ok(mean * 255 >= 8 && mean * 255 <= 34, `the mean light ${(mean * 255).toFixed(1)} ${at} is outside 8 to 34 levels`);
        assert.ok(dark >= 0.5, `${(100 * dark).toFixed(1)}% of the frame is under 12 levels ${at}, less than half`);
        assert.ok(p95 * 255 >= 35 && p95 * 255 <= 130, `the 95th percentile ${(p95 * 255).toFixed(1)} ${at} is outside 35 to 130 levels`);
        assert.ok(spread <= 0.08, `a pixel's channels differ by ${spread.toFixed(3)} ${at}, over 0.08`);
      });
    }
  }
});

/**
 * Draws the effect at its defaults over black through its own `apply`, and its mask of faces, at each of VERSIONS and
 * MOMENTS, and gives for each: `rows`, the rows of the largest texture it drew the stones into; `step`, the most levels that
 * two neighbouring pixels on different faces are apart; and `faces`, for each stone's face the share of the frame it fills
 * (of the pixels whose 9 by 9 neighbourhood is all on it), how near it comes and the 10th and 90th percentiles of its light
 * after a mean over 9 by 9.
 */
function measureFaces(page, width, height, values) {
  return page.evaluate(async ({ width, height, values, versions, moments }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { versionSeed } = await import('./lib/seed.js');
    const module = (await import('./effects/corridor.js')).default;
    const gpu = createGpu(document.createElement('canvas'));
    const found = [];
    for (const version of versions) for (const seconds of moments) {
      let rows = 0;
      const watched = { ...gpu, acquire: (w, h, format) => { if (format === 'rgba32f') rows = Math.max(rows, h); return gpu.acquire(w, h, format); } };
      const instance = module.create(watched, { width, height, seed: versionSeed(version, 0, 'corridor') });
      const input = gpu.acquire(width, height, 'rgba8'), output = gpu.acquire(width, height, 'rgba8');
      gpu.upload(input, width, height, new Uint8Array(width * height * 4));
      instance.apply({ input, output, values, info: { seconds }, width, height });
      const mask = gpu.acquire(width, height, 'rgba32f');
      instance.mask({ output: mask, values, info: { seconds } });
      const seen = gpu.readback(output), face = gpu.readFloats(mask);
      const light = Float32Array.from({ length: width * height }, (_, i) => 0.2126 * seen[4 * i] + 0.7152 * seen[4 * i + 1] + 0.0722 * seen[4 * i + 2]);
      let step = 0, outlines = 0;
      for (let y = 0; y < height - 1; y++) for (let x = 0; x < width - 1; x++) {
        const i = y * width + x;
        for (const j of [i + 1, i + width]) if (face[4 * i] !== face[4 * j]) { outlines += 1; step = Math.max(step, Math.abs(light[i] - light[j])); }
      }
      const faces = {};
      for (let y = 4; y < height - 4; y++) for (let x = 4; x < width - 4; x++) {
        const id = face[4 * (y * width + x)];
        if (id < 8) continue;
        let sum = 0, whole = true;
        for (let b = -4; b <= 4 && whole; b++) for (let a = -4; a <= 4; a++) {
          const k = (y + b) * width + x + a;
          if (face[4 * k] !== id) { whole = false; break; }
          sum += light[k];
        }
        if (!whole) continue;
        faces[id] ??= { means: [], near: Infinity };
        faces[id].means.push(sum / 81);
        faces[id].near = Math.min(faces[id].near, face[4 * (y * width + x) + 1]);
      }
      const listed = Object.entries(faces).map(([id, { means, near }]) => {
        means.sort((a, b) => a - b);
        return { id, near, share: means.length / (width * height), p10: means[Math.floor(0.1 * (means.length - 1))], p90: means[Math.floor(0.9 * (means.length - 1))] };
      });
      found.push({ version, seconds, rows, step, outlines, faces: listed });
      for (const texture of [input, output, mask]) gpu.release(texture);
      instance.dispose();
    }
    return found;
  }, { width, height, values, versions: VERSIONS, moments: MOMENTS });
}

test('no face near the view is lit evenly', async () => {
  // Near: closer than 2 units of `scale`, and a fiftieth of the frame or more. Both guessed.
  const found = await measureFaces(session.page, 640, 360, { ...DEFAULTS, amount: 1 });
  let near = 0;
  for (const { version, seconds, faces } of found) {
    for (const { id, p10, p90 } of faces.filter((face) => face.near < 2 && face.share >= 0.02)) {
      near += 1;
      assert.ok(p90 - p10 >= 15, `face ${id} of version ${version} at ${seconds} seconds runs only from ${p10.toFixed(1)} to ${p90.toFixed(1)} levels`);
    }
  }
  assert.ok(near >= 12, `only ${near} faces are near the view in the twelve frames`);
});

// The most levels two neighbouring pixels across an outline may be apart at 1280 by 720. The hall before FX-89, drawn at half
// the size, had steps of up to 35 in the same versions and moments.
const LARGEST_STEP = 32;

test('at 1280 by 720 it is drawn at the size the module says, and its outlines are smooth', async () => {
  const { size, tall } = await session.page.evaluate(async () => {
    const { drawnSize } = await import('./effects/corridor.js');
    return { size: drawnSize(1280, 720), tall: drawnSize(1920, 1080) };
  });
  assert.deepEqual(size, { width: 1280, height: 720 });
  assert.deepEqual(tall, { width: 1280, height: 720 });
  for (const { version, seconds, rows, step, outlines } of await measureFaces(session.page, 1280, 720, { ...DEFAULTS, amount: 1 })) {
    const at = `in version ${version} at ${seconds} seconds`;
    assert.equal(rows, size.height, `drawn ${rows} rows high ${at}`);
    assert.ok(outlines > 1000, `only ${outlines} pairs of pixels lie across an outline ${at}`);
    assert.ok(step <= LARGEST_STEP, `two neighbours across an outline are ${step.toFixed(1)} levels apart ${at}, over ${LARGEST_STEP}`);
  }
});

// Measured on the test browser on 2026-12-24 (FX-89) with seed 7 at 320 by 180, at the defaults: frame 0 against the frame 4
// seconds on differs by 0.076 on average (the block changes of frames in a row: median 0.014, largest 0.025). The test asks
// for more than half of it.
const MEASURED = 0.076;

test('the corridor moves and does not jump: no pair of frames in a row changes a block far more than the usual pair', async () => {
  const times = framesOver(10);
  const { changes, apart } = await drawClip(session.page, pictures.black, corridorProfile({ amount: 1 }), times, { measure: 'motion', options: { seeds: [7], keep: times[4 * FPS] } });
  const sorted = [...changes].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const largest = sorted[sorted.length - 1];
  const at = times[changes.indexOf(largest) + 1];
  assert.ok(largest <= Math.max(3 * median, 0.05), `the largest change of a block between frames in a row, ${largest.toFixed(4)} at ${at.toFixed(2)} seconds, is over three times the median ${median.toFixed(4)} and over 0.05`);
  assert.ok(apart > 0.5 * MEASURED, `frame 0 and the frame 4 seconds on differ by ${apart.toFixed(4)} on average, not more than half of ${MEASURED}`);
});

test('the corridor is repeatable, and another version or another seed lays other slabs', async () => {
  const profile = corridorProfile({ amount: 1 });
  const [first] = await drawClip(session.page, pictures.black, profile, [5]);
  const [again] = await drawClip(session.page, pictures.black, profile, [5]);
  const [after] = await drawClip(session.page, pictures.black, profile, [1, 5]).then((got) => got.slice(1));
  samePixels(again, first, 'two new clips drew different pixels at 5 seconds');
  samePixels(after, first, 'a clip that drew 1 second first drew different pixels at 5 seconds');
  const differs = (a, b) => a.rgb.filter((v, k) => Math.abs(v - b.rgb[k]) > 8).length / a.rgb.length;
  const [v0] = await drawClip(session.page, pictures.black, profile, [5], { options: { version: 0 } });
  const [v1] = await drawClip(session.page, pictures.black, profile, [5], { options: { version: 1 } });
  assert.ok(differs(v0, v1) > 0.05, `version 0 and version 1 draw much the same frame (${(100 * differs(v0, v1)).toFixed(1)}% of channels differ)`);
  const [s8] = await drawClip(session.page, pictures.black, profile, [5], { options: { seeds: [8] } });
  assert.ok(differs(first, s8) > 0.05, `seeds 7 and 8 draw much the same frame (${(100 * differs(first, s8)).toFixed(1)}% of channels differ)`);
});

test('no console errors or failed requests while the corridor was drawn', () => {
  assert.deepEqual(session.problems, []);
});
