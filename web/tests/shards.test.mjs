// `shards` (FX-88), a page prototype, so nothing holds it to the Python; these hold it to what its order asks and to what it
// says of itself. Every bound is the order's or guessed, to what a person would see.
//   1. at `amount` 0 the picture is the input exactly, by the module's own `apply` and through a profile at intensity 0;
//   2. a frame is the same drawn twice, and the same reached at once or after others;
//   3. frames a quarter of a second apart differ, a frame is the one before it grown about the oval's middle, and `pace` 0
//      holds it still; `pace` is one value for a whole clip;
//   4. the seeds reach four arrangements, versions 0 to 3 of the draft all four, and two seeds of one are two pictures;
//   5. the edges are hard, at 1280 by 720;
//   6. neither `amount` nor `fill` makes the picture jump;
//   7. no shard is cut off where a pixel stops looking for its neighbours;
//   8. a portrait frame and a frame of one pixel draw;
//   9. the DMT draft behind closed eyes: versions 0 and 3 are two pictures at 0.45, `shards` and `geometry` are never both on,
//      and from 0.8 the picture is the one drawn with `shards` taken out and `geometry` as it was before the order.
// What was broken to prove them is in docs/reports/FX-88.md.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch, serve, openPage, readPng } from './support.mjs';
import { ready, samePixels, pageRender, pictureArgs } from './pagetools.mjs';
import { heldThroughAFall, profileOf } from './effecttools.mjs';
import { versionSeed } from '../lib/seed.js';
import { interpolate } from '../lib/profile.js';
import { ARRANGEMENTS, arrangementOf, lookOf } from '../effects/shards.js';

const DRAFT = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/dmt-draft.json'), 'utf8'));
const SAMPLE = readPng(path.join(ROOT, 'web/sample.png'));
const flat = (width, height, level) => ({ width, height, rgb: new Uint8Array(width * height * 3).fill(level) });
const DARK = flat(320, 180, 4);
/** The first seed of each arrangement. */
const SEEDS = ARRANGEMENTS.map((_, kind) => { let seed = 1; while (arrangementOf(seed) !== kind) seed++; return seed; });

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  session.page.setDefaultTimeout(120000);
  await ready(session.page);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** The pictures of `frames` (`{ seconds, amount, fill, pace }` each, over 2 seconds, 1, 0.5 and 0.35), drawn in order by one instance of the module's own effect. */
async function draw(picture, frames, { seed = 7, reach } = {}) {
  const got = await session.page.evaluate(async ({ picture, frames, seed, reach }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { default: module } = await import('./effects/shards.js');
    window.shardsGpu ??= createGpu(document.createElement('canvas'));
    const gpu = window.shardsGpu;
    const { width, height } = picture;
    const effect = module.create(gpu, { seed, reach });
    const input = gpu.acquire(width, height, 'rgba8');
    gpu.upload(input, width, height, Uint8Array.from(atob(picture.base64), (c) => c.charCodeAt(0)));
    const output = gpu.acquire(width, height, 'rgba8');
    const out = frames.map(({ seconds = 2, ...values }) => {
      effect.apply({ input, output, values: { amount: 1, fill: 0.5, pace: 0.35, ...values }, info: { seconds }, width, height });
      const bytes = gpu.readback(output);
      let text = '';
      for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return btoa(text);
    });
    gpu.release(input);
    gpu.release(output);
    effect.dispose();
    return out;
  }, { picture: pictureArgs(picture), frames, seed, reach });
  return got.map((text) => ({ width: picture.width, height: picture.height, rgb: Uint8Array.from(Buffer.from(text, 'base64').filter((_, i) => i % 4 !== 3)) }));
}

/** The mean difference of two pictures over red, green and blue, in levels. */
function apart(a, b) {
  let sum = 0;
  for (let i = 0; i < a.rgb.length; i++) sum += Math.abs(a.rgb[i] - b.rgb[i]);
  return sum / a.rgb.length;
}
const lumaOf = ({ rgb }) => Float32Array.from({ length: rgb.length / 3 }, (_, i) => 0.2126 * rgb[3 * i] + 0.7152 * rgb[3 * i + 1] + 0.0722 * rgb[3 * i + 2]);

test('1. at amount 0 the picture is the input, by its own apply and through a profile', async () => {
  const [own] = await draw(SAMPLE, [{ amount: 0 }]);
  samePixels(own, SAMPLE);
  const profile = profileOf('shards', { amount: [[0, 0], [1, 1]] });
  samePixels(await pageRender(session.page, SAMPLE, profile, 0, undefined, { seconds: 2 }), SAMPLE);
  assert.ok(apart(await pageRender(session.page, SAMPLE, profile, 1, undefined, { seconds: 2 }), SAMPLE) > 20, 'and at 1 it is not');
});

test('2. a frame is the same twice, and reached at once or after others', async () => {
  for (const seed of SEEDS) {
    const run = await draw(DARK, [{ seconds: 0.5 }, { seconds: 1.9 }, { seconds: 2 }, { seconds: 2 }], { seed });
    const [once] = await draw(DARK, [{}], { seed });
    samePixels(run[2], once);
    samePixels(run[3], once);
  }
});

test('3. the shards move away from the oval, and pace 0 holds them still', async () => {
  for (const seed of SEEDS) {
    const [here, soon, later, still, stillLater] = await draw(DARK, [{ seconds: 2 }, { seconds: 2 + 1 / 12 }, { seconds: 2.25 }, { pace: 0, seconds: 2 }, { pace: 0, seconds: 31 }], { seed });
    assert.ok(apart(here, later) > 5, `${apart(here, later)} levels in a quarter of a second`);
    samePixels(stillLater, still);
    // The first frame, grown by `times` about the oval's middle, against the second: which growth fits best? In a twelfth of a
    // second the sheets grow by 1.037 to 1.06.
    const look = lookOf(seed);
    const { width, height } = DARK;
    const x0 = width / 2 + look.middle[0] * (look.kind === 1 ? 0.8 * width : height);
    const y0 = height / 2 + look.middle[1] * height;
    const [a, b] = [lumaOf(here), lumaOf(soon)];
    const misfit = (times) => {
      let sum = 0;
      let count = 0;
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        // A path of the twisted stream turns as it goes out.
        const turn = -look.twist * Math.log(times);
        const [u, v] = [(x + 0.5 - x0) / times, (y + 0.5 - y0) / times];
        const from = [Math.floor(x0 + Math.cos(turn) * u - Math.sin(turn) * v), Math.floor(y0 + Math.sin(turn) * u + Math.cos(turn) * v)];
        if (from[0] < 0 || from[1] < 0 || from[0] >= width || from[1] >= height) continue;
        sum += Math.abs(b[y * width + x] - a[from[1] * width + from[0]]);
        count += 1;
      }
      return sum / count;
    };
    const tried = Array.from({ length: 21 }, (_, i) => 0.9 + 0.01 * i);
    const best = tried.reduce((p, q) => (misfit(q) < misfit(p) ? q : p));
    assert.ok(best > 1.02 && best < 1.08, `${ARRANGEMENTS[look.kind]}: the growth that fits best is ${best}`);
  }
  heldThroughAFall('shards', 'pace', [[0, 0.1], [1, 0.4]]);
});

test('4. the seeds reach four arrangements, and two seeds of one arrangement are two pictures', async () => {
  const count = ARRANGEMENTS.map(() => 0);
  for (let seed = 0; seed < 4000; seed++) count[arrangementOf(seed)] += 1;
  assert.ok(count.length >= 4 && count.every((n) => n > 850 && n < 1150), `${count}`);
  const place = DRAFT.closed.effects.findIndex((e) => e.effect === 'shards');
  assert.equal(new Set([0, 1, 2, 3].map((version) => arrangementOf(versionSeed(version, place, 'closed shards')))).size, 4);
  for (const [kind, first] of SEEDS.entries()) {
    let second = first + 1;
    while (arrangementOf(second) !== kind) second++;
    const [a] = await draw(DARK, [{}], { seed: first });
    const [b] = await draw(DARK, [{}], { seed: second });
    assert.ok(apart(a, b) > 15, `${ARRANGEMENTS[kind]}, seeds ${first} and ${second}: ${apart(a, b)} levels`);
  }
});

test('5. the edges are hard', async () => {
  const [picture] = await draw(flat(1280, 720, 4), [{}]);
  const luma = lumaOf(picture);
  const steps = new Uint32Array(2561);
  let count = 0;
  for (let y = 0; y < 720; y++) for (let x = 0; x < 1280; x++) {
    const i = y * 1280 + x;
    if (x < 1279) { steps[Math.floor(10 * Math.abs(luma[i + 1] - luma[i]))] += 1; count += 1; }
    if (y < 719) { steps[Math.floor(10 * Math.abs(luma[i + 1280] - luma[i]))] += 1; count += 1; }
  }
  let above = 0;
  let level = steps.length;
  while (above < 0.01 * count) above += steps[--level];
  console.log(`the 99th percentile of the step to a neighbour: ${level / 10} levels`);
  assert.ok(level / 10 >= 60, `${level / 10} levels`);
});

test('6. neither amount nor fill makes the picture jump', async () => {
  const twenty = Array.from({ length: 21 }, (_, i) => i / 20);
  for (const [name, frames] of [['amount', twenty.map((amount) => ({ amount }))], ['fill', twenty.map((fill) => ({ fill }))]]) {
    const run = await draw(flat(1280, 720, 4), frames);
    const steps = run.slice(1).map((picture, i) => apart(picture, run[i]));
    const middle = [...steps].sort((a, b) => a - b).slice(9, 11).reduce((a, b) => a + b) / 2;
    console.log(`${name}: ${steps.map((s) => s.toFixed(1)).join(' ')}`);
    assert.ok(middle > 0.5 && Math.max(...steps) <= 3 * middle, `${name}: the largest step is ${Math.max(...steps)} levels, the median ${middle}`);
  }
});

test('7. no shard is cut off: looking three rows and columns away draws the same', async () => {
  for (const seed of SEEDS) {
    const frames = [0, 0.25, 0.5, 0.75, 1].map((fill) => ({ fill }));
    const near = await draw(DARK, frames, { seed });
    const far = await draw(DARK, frames, { seed, reach: 3 });
    near.forEach((picture, n) => {
      let other = 0;
      for (let i = 0; i < picture.rgb.length; i += 3) if ([0, 1, 2].some((c) => Math.abs(picture.rgb[i + c] - far[n].rgb[i + c]) > 8)) other += 1;
      assert.ok(other < 0.001 * (picture.rgb.length / 3), `${ARRANGEMENTS[arrangementOf(seed)]} at fill ${frames[n].fill}: ${other} pixels differ`);
    });
  }
});

test('8. a portrait frame and a frame of one pixel draw', async () => {
  for (const seed of SEEDS) {
    const [tall] = await draw(flat(180, 320, 4), [{}], { seed });
    assert.ok(apart(tall, flat(180, 320, 4)) > 10);
    const [one] = await draw(flat(1, 1, 4), [{}], { seed });
    assert.equal(one.rgb.length, 3);
  }
});

/** The sample picture at 640 by 360: its middle 256 by 144, each pixel taken from the nearest. */
const WIDE = flat(640, 360, 0);
for (let y = 0; y < 360; y++) for (let x = 0; x < 640; x++) {
  const from = 3 * ((24 + Math.floor(y / 2.5)) * SAMPLE.width + Math.floor(x / 2.5));
  WIDE.rgb.set(SAMPLE.rgb.subarray(from, from + 3), 3 * (y * 640 + x));
}
/** The draft behind closed eyes, the lids shut for ten seconds. */
const shut = (profile, level, version) => pageRender(session.page, WIDE, profile, level, undefined, { seconds: 2, version, eyes: { p: 1, since: 10, seconds: 2 } });

test('9. the DMT draft behind closed eyes', async () => {
  const levels = apart(await shut(DRAFT, 0.45, 0), await shut(DRAFT, 0.45, 3));
  console.log(`versions 0 and 3 at 0.45: ${levels.toFixed(1)} levels apart`);
  assert.ok(levels >= 15, `${levels} levels`);

  const listed = DRAFT.closed.effects;
  const [shards, geometry] = ['shards', 'geometry'].map((name) => listed.find((e) => e.effect === name).params);
  for (let i = 1; i <= 1000; i++) {
    const on = [shards, geometry].map((params) => interpolate(i / 1000, params.amount) > 0);
    assert.deepEqual(on, [i < 800, i >= 800], `at ${i / 1000}`);
  }

  const before = structuredClone(DRAFT);
  before.closed.effects = before.closed.effects.filter((e) => e.effect !== 'shards');
  Object.assign(before.closed.effects.find((e) => e.effect === 'geometry').params, {
    amount: [[0, 0], [0.1, 0], [0.5, 0.7], [0.7, 1]],
    wheel: [[0, 0], [0.5, 0], [0.75, 1]],
  });
  for (const level of [0.8, 0.9, 1]) samePixels(await shut(DRAFT, level, 0), await shut(before, level, 0));
});

test('no console errors or failed requests while the shards were drawn', () => {
  assert.deepEqual(session.problems, []);
});
