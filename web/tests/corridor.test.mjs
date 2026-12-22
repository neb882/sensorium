// The corridor (FX-64), a page prototype: its own `apply` at amount 0 hands the input on unchanged and intensity 0 gives
// the input; at amount 1 the hall is dark (a frame's mean light and its 95th percentile under bounds) and nearly
// colourless; it moves from frame to frame without a jump; and it is repeatable, with other slabs for another version or
// another seed. Light is the Rec. 709 luma of the 8-bit output over 255. Every bound is guessed, to what a person would see.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Its own `apply` at
// `amount` 0 gives the chart back exactly at 0 and 7 seconds, and intensity 0 gives the input (broken to prove it:
// the copy skipped and a fiftieth of the hall laid in fails it). At `amount` 1, over black and over a flat grey of
// 0.1, every sixth frame of 10 seconds at 24 a second has a mean light from 0.04 to 0.18, a 95th percentile at most
// 0.35 and no pixel whose channels differ by more than 0.08 (broken to prove it: `light` doubled fails it). Over
// every pair of frames in a row of 10 seconds the largest mean change of a 16 by 16 block is at most three times the
// median of them, or 0.05, and frame 0 and the frame 4 seconds on differ by more than half of 0.038 on average
// (broken to prove it: the view moved on by a third of a period every other 2 seconds fails the first, the view held
// at the start of its period the second). Two new clips give the same pixels at 5 seconds, and so does a clip that
// drew 1 second first; version 0 and version 1, and seeds 7 and 8, draw other frames (broken to prove it: the seed
// ignored fails it).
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
 * for each frame what `measure` asks: 'rgb' (the frame) or 'stats' (mean light, 95th percentile, largest spread of a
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
        got.push({ mean: luma.reduce((a, b) => a + b, 0) / luma.length, p95: sorted[Math.floor(0.95 * (sorted.length - 1))], spread });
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

test('at amount 1 the hall is dark and nearly colourless, over black and over a flat grey of 0.1, for 10 seconds', async () => {
  // Every sixth frame of 10 seconds at 24 frames a second.
  const times = framesOver(10, 6);
  for (const name of ['black', 'grey']) {
    const got = await drawClip(session.page, pictures[name], corridorProfile({ amount: 1 }), times, { measure: 'stats' });
    got.forEach(({ mean, p95, spread }, i) => {
      const at = `over ${name} at ${times[i].toFixed(2)} seconds`;
      assert.ok(mean >= 0.04 && mean <= 0.18, `the mean light ${mean.toFixed(3)} ${at} is outside 0.04 to 0.18`);
      assert.ok(p95 <= 0.35, `the 95th percentile ${p95.toFixed(3)} ${at} is over 0.35`);
      assert.ok(spread <= 0.08, `a pixel's channels differ by ${spread.toFixed(3)} ${at}, over 0.08`);
    });
  }
});

// Measured on the test browser on 2026-12-08 with seed 7 at 320 by 180, at the defaults: frame 0 against the frame 4
// seconds on differs by 0.038 on average (the block changes of frames in a row: median 0.028, largest 0.064). The test asks for more than half of it.
const MEASURED = 0.038;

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
