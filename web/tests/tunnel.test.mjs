// The tunnel (FX-48), a page prototype: its own `apply` at bend 0 hands the input on unchanged; it is repeatable and holds
// nothing from one frame to the next; at bend 1 it leaves no seam round the centre or along the depth; and its flight's
// speed is one value for a whole clip. Nothing here is shown to a person.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Its own `apply`,
// called directly at `bend` 0, gives the chart, the scene and a noisy picture back exactly at 0 and 3 seconds
// (broken to prove it: the copy skipped and the fog left at full strength fails it).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder } from './support.mjs';
import { ready, pictureArgs, samePixels } from './pagetools.mjs';
import { heldThroughAFall } from './effecttools.mjs';
import { LENGTH, placeAt } from '../effects/tunnel.js';

let site, browser, session, folder;
const pictures = {};

/** A noisy picture: every channel of every pixel from a whole-number hash, 160 by 90. */
function noisy() {
  const width = 160, height = 90;
  const rgb = new Uint8Array(width * height * 3);
  let h = 12345;
  for (let k = 0; k < rgb.length; k++) {
    h = (Math.imul(h ^ (h >>> 15), 2246822519) + 3266489917) >>> 0;
    rgb[k] = h & 255;
  }
  return { width, height, rgb };
}

/** A smooth picture with no people, 480 by 270: colour that turns four times round the centre and rises and falls with
 *  the log of the distance from it. Four turns put the four rays a quarter turn apart on the same part of the pattern, so
 *  their steps across can be held against one another; the pattern itself has no seam at any angle. */
function smooth() {
  const width = 480, height = 270;
  const cx = 0.5 * (width - 1), cy = 0.5 * (height - 1);
  const rgb = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = Math.atan2(y - cy, x - cx);
      const l = Math.log(Math.max(Math.hypot(x - cx, y - cy), 1) / height);
      const k = (y * width + x) * 3;
      rgb[k] = Math.round(127 + 60 * Math.sin(4 * a + 0.4) + 20 * Math.sin(5 * l));
      rgb[k + 1] = Math.round(127 + 60 * Math.sin(4 * a + 2.3) + 20 * Math.sin(5 * l + 1.9));
      rgb[k + 2] = Math.round(127 + 60 * Math.cos(4 * a + 4.1) + 20 * Math.cos(5 * l));
    }
  }
  return { width, height, rgb };
}

before(async () => {
  folder = tempFolder('tunnel');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  for (const name of ['chart', 'scene']) {
    const file = path.join(folder, `${name}.png`);
    uv(['sensorium', 'synth', name, file]);
    pictures[name] = readPng(file);
  }
  pictures.noisy = noisy();
  pictures.smooth = smooth();
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** The tunnel's own `apply`, called directly with `values` (not through a profile), on an 8-bit texture of the picture. */
function applyDirectly(page, picture, values, seconds) {
  return page.evaluate(async ({ picture, values, seconds }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/tunnel.js')).default;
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

const DEFAULTS = { bend: 0, speed: 0.6, turn: 4, far: 0.6, end: 0.08, x: 0.5, y: 0.5 };

/** A profile of the tunnel alone: bend climbs from 0 to `bend`, the rest are held. */
function tunnelProfile(values) {
  const params = Object.fromEntries(Object.entries({ ...DEFAULTS, ...values }).map(([k, v]) => [k, k === 'bend' ? [[0, 0], [1, v]] : [[0, v]]]));
  return { format: 1, name: 'made-for-a-test', class: 'test', about: 'x', effects: [{ effect: 'tunnel', standing: 'guessed', source: 'x', params }] };
}

/** Draws `times` (seconds, in order) through one new clip of the profile at intensity 1, and returns the last as RGB. */
function drawClip(page, picture, profile, times) {
  return page.evaluate(async ({ picture, profile, times }) => {
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const image = new ImageData(bytes, picture.width, picture.height);
    const clip = window.sensorium.clip(profile, { allowFlicker: true, seeds: [7] });
    let out;
    try {
      for (const seconds of times) out = await clip.frame(image, 1, {}, { seconds });
    } finally {
      clip.dispose();
    }
    const rgb = [];
    for (let k = 0; k < out.data.length; k += 4) rgb.push(out.data[k], out.data[k + 1], out.data[k + 2]);
    return { width: out.width, height: out.height, rgb };
  }, { picture: pictureArgs(picture), profile, times });
}

test('the tunnel\'s own apply at bend 0 gives the input exactly, on the chart, the scene and a noisy picture, at 0 and 3 seconds', async () => {
  for (const name of ['chart', 'scene', 'noisy']) {
    for (const seconds of [0, 3]) {
      const got = await applyDirectly(session.page, pictures[name], { ...DEFAULTS, bend: 0, turn: 12, speed: 2 }, seconds);
      samePixels(got, pictures[name], `bend 0 changed the ${name} at ${seconds} seconds`);
    }
  }
});

test('the tunnel is repeatable and holds nothing from frame to frame: seconds 1 then 9 gives at 9 what a first draw at 9 gives', async () => {
  const profile = tunnelProfile({ bend: 0.8, turn: 10 });
  const first = await drawClip(session.page, pictures.scene, profile, [9]);
  const again = await drawClip(session.page, pictures.scene, profile, [9]);
  const after = await drawClip(session.page, pictures.scene, profile, [1, 9]);
  samePixels(again, first, 'two new clips drew different pixels at 9 seconds');
  samePixels(after, first, 'a clip that drew 1 second first drew different pixels at 9 seconds');
  const other = await drawClip(session.page, pictures.scene, profile, [1]);
  assert.ok(other.rgb.some((v, k) => v !== first.rgb[k]), 'the tunnel moves: 1 second and 9 seconds differ');
});

// The seams at bend 1, on a smooth picture (smooth(), above). The shader takes no angle: it turns the pixel's own
// offset from the centre, so nothing wraps round the centre. Where an angle read with atan would wrap, at turn 0, is the
// ray from the centre to the left (atan2 of a point straight left of the centre is plus or minus a half turn); that ray
// is held against the rays a quarter, a half and three quarters of a turn from it (down, right and up).
const luma = (p, x, y) => {
  const k = (y * p.width + x) * 3;
  return 0.2126 * p.rgb[k] + 0.7152 * p.rgb[k + 1] + 0.0722 * p.rgb[k + 2];
};

test('the tunnel at bend 1 leaves no seam round the centre and none where one copy of the scene meets the next', async () => {
  const seconds = 1.3;
  // The fog is off (far 0): its darkening toward the far end is a slope of its own, steepest where the rings crowd.
  const values = { bend: 1, turn: 0, speed: 0.6, end: 0.08, far: 0 };
  const got = await drawClip(session.page, pictures.smooth, tunnelProfile(values), [seconds]);
  const { width, height } = got;
  const cx = 0.5 * (width - 1);
  const cy = 0.5 * (height - 1);
  const reach = Math.hypot(cx, cy);
  const inner = (values.end * height) / 2 + 2;

  // Round the centre: along each ray, from the far end to the frame's edge, the mean step between the pixels on its two
  // sides (two pixels apart across the ray).
  const across = (angle) => {
    const dx = Math.cos(angle), dy = Math.sin(angle);
    let total = 0, count = 0;
    for (let r = inner; ; r += 1) {
      const x = cx + r * dx, y = cy + r * dy;
      const ax = Math.round(x - dy), ay = Math.round(y + dx);
      const bx = Math.round(x + dy), by = Math.round(y - dx);
      if ([ax, bx].some((v) => v < 0 || v >= width) || [ay, by].some((v) => v < 0 || v >= height)) break;
      total += Math.abs(luma(got, ax, ay) - luma(got, bx, by));
      count += 1;
    }
    return total / count;
  };
  const wrap = across(Math.PI);
  const others = [Math.PI / 2, 0, -Math.PI / 2].map(across);
  const usual = others.reduce((a, b) => a + b, 0) / others.length;
  assert.ok(wrap <= 2 * usual, `a seam on the ray to the left: ${wrap.toFixed(2)} levels across it against ${usual.toFixed(2)} on the others`);

  // Along the depth: on the rays to the left and right, the mean step between neighbouring pixels along the ray (per unit
  // of the log of the distance, below), over the rings where a layer's place wraps (where one copy meets the next), against the mean step along the rest of the ray.
  const place = placeAt(seconds, values.speed);
  const rings = [];
  for (const half of [0, 0.5]) {
    for (let n = -10; n <= 10; n++) {
      const r = reach * Math.exp(LENGTH * (place + half - n));
      if (r > inner && r < cx - 2) rings.push(r);
    }
  }
  assert.ok(rings.length >= 2, `the frame holds rings where copies meet (${rings.length})`);
  let atRing = 0, nRing = 0, rest = 0, nRest = 0;
  for (const side of [-1, 1]) {
    for (let r = Math.ceil(inner); r < cx - 1; r++) {
      const x = Math.round(cx + side * r), y = Math.round(cy);
      // A step per unit of the log of the distance (the step times the distance): the walls repeat evenly in that log,
      // so the rings crowd toward the centre, where a step of one pixel crosses more of a copy.
      const step = Math.abs(luma(got, x + side, y) - luma(got, x, y)) * (r + 0.5);
      if (rings.some((ring) => Math.abs(ring - (r + 0.5)) < 1.5)) { atRing += step; nRing += 1; } else { rest += step; nRest += 1; }
    }
  }
  const ringMean = atRing / nRing;
  const restMean = rest / nRest;
  assert.ok(ringMean <= 2 * restMean, `a line where copies meet: ${ringMean.toFixed(2)} (levels times pixels) a step there against ${restMean.toFixed(2)} elsewhere`);
});

test('the speed is steady: it takes no wave, and a fall leaves it as it was', () => {
  heldThroughAFall('tunnel', 'speed', [[0, 0.2], [1, 1]]);
});
