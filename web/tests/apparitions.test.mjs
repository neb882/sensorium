// Apparitions (FX-40), a page prototype: its own checks, beside those every prototype gets (prototype.test.mjs: unchanged
// at intensity 0, the same twice, and the test video at intensity 1 under the flash limit).
//   - The count: over three minutes of the schedule, for four seeds and five values of `busy`, with every kind at 1, the
//     things on screen are never more than `capOf(busy)` (1 to 5); at `busy` 1 there is never none and the busiest
//     moment has 4 or 5. With one kind alone the cap holds as well.
//   - The place: every thing's centre lies where the coarse light is under the frame's median, on the darkest test
//     picture (`sensorium synth chart`) and on the test video's frame 60, each held still and drawn for 40 seconds at 6
//     frames a second with every kind at 1, `dark` at 0 (the loosest it allows). The coarse light is worked out here on
//     its own, from the picture, as the module's comment says it is: the linear luminance averaged over boxes of a
//     thirty-sixth of the height and blurred on them by a Gaussian of a twentieth of the height (FX-54; before, the whole
//     picture blurred). The drawn count never passes the cap there either.
//   - The camera (FX-45): on a window of the forest moving by (12, 5) a frame (web/tests/followtools.mjs), with only
//     figures on and `dark` 0, a figure on screen for all twelve frames is drawn at its place moved with the scene: its
//     entry of `seen.placed` less the scene's place stays within 2 pixels. On a still picture every place stays where it
//     was found. With every kind at 0 the effect is off and still feeds its follow each frame (`observe`).
//   - Round 2 of FX-45: a thing is measured from the middle it is drawn at (`middleOf`, an insect's along its dart). On a
//     window that moves until a followed figure's middle is further outside the frame than its size, the figure is not
//     in `seen.placed`; on the window moving back the same `key` is there again within 2 pixels of where the scene puts it.
//   - DR-11: a figure on a dark mottle (levels 6 to 14) has a pale rim, pixels 8 levels lighter, 10 levels over its body;
//     on a lit mottle (100 to 160) nothing is lighter and nothing outside its box changes; on a near-black mottle (0 to 2)
//     no pixel rises more than 3 levels (the rim held to RIM_GROUND times the ground's light, 2026-12-07).
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken to prove it:
// the darkness filter taken out fails both pictures; a cap one higher fails the count. Broken to prove it: the line
// that skips such a thing deleted fails it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, rgbToRgba, tempFolder } from './support.mjs';
import { ready } from './pagetools.mjs';
import { installForest } from './followtools.mjs';
import fs from 'node:fs';
import { Schedule, onScreen, capOf, KINDS, eventOf, sizeOf, poseOf, middleOf, STREAMS, movesOf, postureOf, walkOf, scuttleOf, footOf, shownOf, envelope, strideOf, weightOf, solidOf } from '../effects/apparitions.js';

const ALL = { figures: 1, walkers: 1, spiders: 1, insects: 1, busy: 1, blur: 0.004, dark: 0.5 };

test('the things on screen never pass what busy allows, and at busy 1 there is never none', () => {
  for (const seed of [0, 1, 7, 12345]) {
    for (const busy of [0, 0.25, 0.5, 0.75, 1]) {
      const schedule = new Schedule(seed);
      const values = { ...ALL, busy };
      let most = 0;
      let none = 0;
      for (let i = 0; i < 24 * 180; i++) {
        const count = onScreen(schedule, i / 24, values).length;
        most = Math.max(most, count);
        if (count === 0) none++;
      }
      assert.ok(most <= capOf(busy), `seed ${seed}, busy ${busy}: ${most} on screen, over the cap of ${capOf(busy)}`);
      if (busy === 1) {
        assert.equal(none, 0, `seed ${seed}: ${none} frames with nothing on screen`);
        assert.ok(most >= 4, `seed ${seed}: the busiest moment has ${most}`);
      }
    }
    for (const kind of KINDS) {
      const schedule = new Schedule(seed);
      const values = { ...ALL, figures: 0, walkers: 0, spiders: 0, insects: 0, [kind]: 1, busy: 0.5 };
      for (let i = 0; i < 24 * 120; i++) {
        const found = onScreen(schedule, i / 24, values);
        assert.ok(found.length <= capOf(0.5));
        assert.ok(found.every((t) => t.e.kind === kind));
      }
    }
  }
  assert.deepEqual([0, 0.25, 0.5, 0.75, 1].map(capOf), [1, 2, 3, 4, 5]);
});

test('the schedule can be sought: a time reached directly shows what it shows when reached in order', () => {
  const inOrder = new Schedule(3);
  const seen = [];
  for (let i = 0; i < 24 * 60; i++) seen.push(onScreen(inOrder, i / 24, ALL).map((t) => `${t.e.s} ${t.e.n} ${t.share}`).join(','));
  for (const i of [1300, 17, 900, 5]) {
    const sought = new Schedule(3);
    assert.equal(onScreen(sought, i / 24, ALL).map((t) => `${t.e.s} ${t.e.n} ${t.share}`).join(','), seen[i]);
  }
});

/**
 * The coarse light of RGBA bytes as the module's comment says it is worked out, here on its own: the linear luminance
 * averaged over boxes of a thirty-sixth of the height (the part of a box outside the picture left out), blurred on the
 * boxes by a Gaussian of a twentieth of the height (its weights to three sigma, the edges held), and read at a point
 * between the boxes' centres. `light(x, y)` and the boxes' median. [Until FX-54 the test blurred the whole picture
 * instead, mirrored at the edges. On the chart (256 by 192, boxes of 5) that reads up to 6 percent off the boxes: FX-54's
 * schedule put a figure at (59.1, 129.7), where the boxes read 0.2373 under their median 0.2383 and the whole picture
 * 0.2527 over its 0.2407.]
 */
function coarse(data, width, height) {
  const lin = new Float64Array(256);
  for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
  const step = Math.max(1, Math.round(height / 36));
  const w = Math.ceil(width / step);
  const h = Math.ceil(height / step);
  const boxes = new Float64Array(w * h);
  for (let by = 0; by < h; by++) for (let bx = 0; bx < w; bx++) {
    let sum = 0, count = 0;
    for (let y = by * step; y < Math.min(height, by * step + step); y++) for (let x = bx * step; x < Math.min(width, bx * step + step); x++) {
      const k = 4 * (y * width + x);
      sum += 0.2126 * lin[data[k]] + 0.7152 * lin[data[k + 1]] + 0.0722 * lin[data[k + 2]];
      count++;
    }
    boxes[by * w + bx] = sum / count;
  }
  const sigma = (0.05 * height) / step;
  const radius = Math.max(1, Math.ceil(3 * sigma));
  const weights = [];
  for (let o = -radius; o <= radius; o++) weights.push(Math.exp(-0.5 * (o / sigma) ** 2));
  const total = weights.reduce((a, b) => a + b, 0);
  const held = (i, n) => Math.min(Math.max(i, 0), n - 1);
  const across = new Float64Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let o = -radius; o <= radius; o++) sum += weights[o + radius] * boxes[y * w + held(x + o, w)];
    across[y * w + x] = sum / total;
  }
  const lum = new Float64Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let o = -radius; o <= radius; o++) sum += weights[o + radius] * across[held(y + o, h) * w + x];
    lum[y * w + x] = sum / total;
  }
  const light = (x, y) => {
    const gx = Math.min(Math.max(x / step - 0.5, 0), w - 1);
    const gy = Math.min(Math.max(y / step - 0.5, 0), h - 1);
    const x0 = Math.floor(gx), y0 = Math.floor(gy), x1 = Math.min(x0 + 1, w - 1), y1 = Math.min(y0 + 1, h - 1);
    const fx = gx - x0, fy = gy - y0;
    const at = (i, j) => lum[j * w + i];
    return (at(x0, y0) * (1 - fx) + at(x1, y0) * fx) * (1 - fy) + (at(x0, y1) * (1 - fx) + at(x1, y1) * fx) * fy;
  };
  return { light, median: Float64Array.from(lum).sort()[Math.floor(lum.length / 2)] };
}

let site, browser, session, folder;
before(async () => {
  folder = tempFolder('apparitions');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  await installForest(session.page);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** Draws `picture` (or the test video's frame `frame`) held still for 40 seconds at 6 frames a second, and returns the
 *  picture and every place found, with the most drawn on one frame. */
function placesOn(page, picture, frame) {
  return page.evaluate(async ({ picture, frame, all }) => {
    const api = window.sensorium;
    const { seen } = await import('./effects/apparitions.js');
    const image = picture
      ? new ImageData(Uint8ClampedArray.from(atob(picture.b64), (c) => c.charCodeAt(0)), picture.width, picture.height)
      : await api.testFrame(frame);
    const values = { ...all, dark: 0 };
    const params = Object.fromEntries(Object.entries(values).map(([name, v]) => [name, ['figures', 'walkers', 'spiders', 'insects'].includes(name) ? [[0, 0], [1, v]] : [[0, v]]]));
    const profile = { format: 1, name: 'apparitions-places', class: 'test', about: 'Made by a test.', effects: [{ effect: 'apparitions', standing: 'guessed', source: 'For a test.', params }] };
    const clip = api.clip(profile, { seeds: [5] });
    const places = new Map();
    let most = 0;
    try {
      for (let i = 0; i < 240; i++) {
        clip.frame(image, 1, {}, { seconds: i / 6 });
        most = Math.max(most, seen.placed.length);
        for (const p of seen.placed) places.set(`${p.kind} ${p.x} ${p.y}`, p);
      }
    } finally {
      clip.dispose();
    }
    return { width: image.width, height: image.height, data: Array.from(image.data), places: [...places.values()], most };
  }, { picture, frame, all: ALL });
}

for (const [label, source] of [['the darkest test picture (chart)', 'chart'], ['the test video\'s frame 60', 60]]) {
  test(`every thing's centre lies where the coarse light is under the frame's median, on ${label}`, async () => {
    let picture = null;
    if (typeof source === 'string') {
      const file = path.join(folder, `${source}.png`);
      uv(['sensorium', 'synth', source, file]);
      const { width, height, rgb } = readPng(file);
      picture = { width, height, b64: Buffer.from(rgbToRgba(rgb)).toString('base64') };
    }
    const got = await placesOn(session.page, picture, source);
    const { light, median } = coarse(got.data, got.width, got.height);
    const kinds = new Set(got.places.map((p) => p.kind));
    console.log(`# ${label}: ${got.places.length} places (${[...kinds].join(', ')}), at most ${got.most} on a frame`);
    assert.ok(got.places.length >= 10, `only ${got.places.length} places were found`);
    assert.equal(kinds.size, 4, 'every kind was placed');
    assert.ok(got.most <= capOf(ALL.busy));
    for (const p of got.places) {
      const here = light(p.x, p.y);
      assert.ok(here < median, `a ${p.kind} at (${p.x.toFixed(1)}, ${p.y.toFixed(1)}) sits where the light is ${here.toFixed(4)}, at or over the median ${median.toFixed(4)}`);
    }
  });
}

/** Draws twelve windows of the forest at 1/24 of a second, the window at (300 + a i, 200 + b i), through a fresh api whose
 *  apparitions module keeps its instances, for each of `seeds` in turn until `enough(frames)` says so. Returns the seed,
 *  each frame's `seen.placed` and the follow's answer. */
function moving(page, { a, b, values, intensity = 1, seeds }) {
  return page.evaluate(async ({ a, b, values, intensity, seeds }) => {
    const { createApi } = await import('./lib/api.js');
    const { createGpu } = await import('./lib/gpu.js');
    const tools = await import('./effects/apparitions.js');
    const kept = [];
    const module = { ...tools.default, create(gpu, options) { const instance = tools.default.create(gpu, options); kept.push(instance); return instance; } };
    const effects = await (await fetch('effects.json')).json();
    const api = createApi({ effects, modules: [module], gpu: createGpu(document.createElement('canvas')) }).public;
    const params = Object.fromEntries(Object.entries(values).map(([name, v]) => [name, tools.KINDS.includes(name) ? [[0, 0], [1, v]] : [[0, v]]]));
    const profile = { format: 1, name: 'apparitions-camera', class: 'test', about: 'Made by a test.', effects: [{ effect: 'apparitions', standing: 'guessed', source: 'For a test.', params }] };
    const { windowAt } = window.forestWindows;
    let last = null;
    for (const seed of seeds) {
      const clip = api.clip(profile, { seeds: [seed] });
      const frames = [];
      try {
        for (let i = 0; i < 12; i++) {
          clip.frame(windowAt(300 + a * i, 200 + b * i), intensity, {}, { seconds: 5 + i / 24 });
          frames.push({ placed: tools.seen.placed.map((p) => ({ ...p })), moved: kept.at(-1).moved });
        }
      } finally {
        clip.dispose();
      }
      last = { seed, frames };
      const counts = new Map();
      for (const f of frames) for (const p of f.placed) if (p.kind === 'figures') counts.set(p.key, (counts.get(p.key) ?? 0) + 1);
      if ([...counts.values()].some((n) => n === 12)) return last;
    }
    return last;
  }, { a, b, values, intensity, seeds });
}

const FIGURES = { figures: 1, walkers: 0, spiders: 0, insects: 0, busy: 1, blur: 0.004, dark: 0 };

test('on a window moving by (12, 5) a frame, a figure stays where it was put in the scene, within 2 pixels', async () => {
  const got = await moving(session.page, { a: 12, b: 5, values: FIGURES, seeds: [1, 2, 3, 4, 5, 6, 7, 8] });
  const tracks = new Map();
  got.frames.forEach((f, i) => {
    for (const p of f.placed) if (p.kind === 'figures') (tracks.get(p.key) ?? tracks.set(p.key, []).get(p.key)).push({ i, x: p.x + 12 * i, y: p.y + 5 * i });
  });
  const whole = [...tracks.entries()].filter(([, t]) => t.length === 12);
  assert.ok(whole.length >= 1, `seed ${got.seed}: no figure was on screen for all twelve frames`);
  for (const [key, track] of whole) {
    const most = Math.max(...track.map((t) => Math.hypot(t.x - track[0].x, t.y - track[0].y)));
    console.log(`# seed ${got.seed}, figure ${key}: moved at most ${most.toFixed(2)} pixels against the scene; the follow's total (${got.frames[11].moved.x.toFixed(1)}, ${got.frames[11].moved.y.toFixed(1)})`);
    assert.ok(most <= 2, `figure ${key} moved ${most} pixels against the scene`);
  }
});

test('on a still picture every place stays where it was found, and the follow does not move', async () => {
  const got = await moving(session.page, { a: 0, b: 0, values: { ...FIGURES, spiders: 1, insects: 1, walkers: 1 }, seeds: [3] });
  const first = new Map();
  for (const f of got.frames) {
    assert.deepEqual(f.moved, { x: 0, y: 0 });
    for (const p of f.placed) {
      if (!first.has(p.key)) first.set(p.key, p);
      else assert.deepEqual([p.x, p.y], [first.get(p.key).x, first.get(p.key).y], `${p.kind} ${p.key} moved on a still picture`);
    }
  }
  assert.ok(first.size >= 1);
});

test('with every kind at 0 the effect is off and still follows the scene through observe', async () => {
  const got = await moving(session.page, { a: 12, b: 5, values: FIGURES, intensity: 0, seeds: [1] });
  const end = got.frames[11].moved;
  assert.ok(Math.abs(end.x + 132) <= 2 && Math.abs(end.y + 55) <= 2, `the follow's total is (${end.x}, ${end.y})`);
});

test('a thing is measured from the middle it is drawn at: an insect\'s along its dart, not its place', () => {
  // Every insect of a stream darts across its place; at its start and end it is half its path from it, which is more
  // than its own size, so a rule from the place would drop it while it is on the frame, or keep it while it is off.
  const height = 540;
  const place = { x: 100, y: 100 };
  let far = 0;
  STREAMS.forEach((kind, s) => {
    if (kind !== 'insects') return;
    for (let n = 0; n < 20; n++) {
      const e = eventOf(3, s, n);
      e.start = 0;
      e.end = e.fin + e.hold + e.fout;
      for (const t of [0.001, e.end / 2, e.end - 0.001]) {
        const pose = poseOf(e, place, t, height);
        const m = middleOf(e, place, t, height);
        assert.deepEqual(m, { x: pose.ax, y: pose.ay });
        if (Math.hypot(m.x - place.x, m.y - place.y) > sizeOf(e) * height) far++;
      }
    }
  });
  assert.ok(far > 0, 'no insect was ever drawn further from its place than its size');
  // A figure's middle is half a height above its feet: its place.
  const figure = eventOf(3, 0, 0);
  figure.start = 0;
  figure.end = 10;
  const m = middleOf(figure, place, 1, height);
  assert.ok(Math.abs(m.x - place.x) < 1e-9 && Math.abs(m.y - place.y) < 1e-9);
});

test('a figure carried further off the frame than its size is not drawn, and comes back where the scene puts it', async () => {
  // The window moves left 40 pixels a frame for 24 frames (the scene moves right by 960), then back.
  const got = await session.page.evaluate(async ({ values }) => {
    const { createApi } = await import('./lib/api.js');
    const { createGpu } = await import('./lib/gpu.js');
    const tools = await import('./effects/apparitions.js');
    const effects = await (await fetch('effects.json')).json();
    const api = createApi({ effects, modules: [tools.default], gpu: createGpu(document.createElement('canvas')) }).public;
    const params = Object.fromEntries(Object.entries(values).map(([name, v]) => [name, tools.KINDS.includes(name) ? [[0, 0], [1, v]] : [[0, v]]]));
    const profile = { format: 1, name: 'apparitions-off', class: 'test', about: 'Made by a test.', effects: [{ effect: 'apparitions', standing: 'guessed', source: 'For a test.', params }] };
    const { windowAt } = window.forestWindows;
    const path = [...Array.from({ length: 25 }, (_, i) => 960 - 40 * i), ...Array.from({ length: 24 }, (_, i) => 40 * (i + 1))];
    const runs = [];
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const clip = api.clip(profile, { seeds: [seed] });
      const frames = [];
      try {
        path.forEach((x, i) => {
          clip.frame(windowAt(x, 200), 1, {}, { seconds: 5 + i / 24 });
          frames.push({ shift: 960 - x, placed: tools.seen.placed.map((p) => ({ ...p })) });
        });
      } finally {
        clip.dispose();
      }
      runs.push({ seed, frames });
    }
    return runs;
  }, { values: { ...FIGURES, insects: 1 } });
  let checked = 0;
  for (const { seed, frames } of got) {
    // A figure on screen in the first frame and in the last (its life covers the whole walk).
    const first = frames[0].placed.filter((p) => p.kind === 'figures');
    for (const f0 of first) {
      if (!frames.at(-1).placed.some((p) => p.key === f0.key)) continue;
      const [s, n] = f0.key.split(' ').map(Number);
      const size = sizeOf(eventOf(seed, s, n)) * 540;
      let off = 0;
      frames.forEach((f, i) => {
        const x = f0.x + f.shift; // where the scene puts its middle
        const outside = Math.max(x - 960, -x, 0);
        const here = f.placed.find((p) => p.key === f0.key);
        if (outside > size + 3) {
          off++;
          assert.equal(here, undefined, `seed ${seed}, figure ${f0.key}, frame ${i}: drawn ${outside.toFixed(0)} pixels off the frame, over its size ${size.toFixed(0)}`);
        } else if (outside < size - 3) {
          assert.ok(here, `seed ${seed}, figure ${f0.key}, frame ${i}: not drawn ${outside.toFixed(0)} pixels off the frame, under its size ${size.toFixed(0)}`);
          assert.ok(Math.abs(here.x - x) <= 2 && Math.abs(here.y - f0.y) <= 2, `seed ${seed}, figure ${f0.key}, frame ${i}: at (${here.x.toFixed(1)}, ${here.y.toFixed(1)}), the scene puts it at (${x.toFixed(1)}, ${f0.y.toFixed(1)})`);
        }
      });
      if (off > 0) {
        checked++;
        console.log(`# seed ${seed}, figure ${f0.key}: off the frame for ${off} frames, back where the scene puts it`);
      }
    }
  }
  assert.ok(checked >= 1, 'no figure was carried far enough off the frame and back');
});

// DR-11: a dark thing shows on dark ground by a faint pale rim, and on lit ground nothing is lighter.

/** Draws a mottle of levels lo to hi (smooth value noise, no hard edge) through apparitions with figures alone, `busy` 0,
 *  through a clip (`repeat: true`) at a moment a figure is fully shown, for the first of `seeds` that has one in 5 to 40
 *  seconds. Returns the seed, the moment, and over the figure's box (its place and `sizeOf`, widened by a tenth of the
 *  height): the pixels whose light (sRGB levels) rose by 8 or more, the most any pixel's light rose, the mean light of the
 *  output's lightened and darkened pixels, any channel lighter anywhere, and any pixel changed outside the box. */
function rimOn(page, { lo, hi, seeds }) {
  return page.evaluate(async ({ lo, hi, seeds }) => {
    const tools = await import('./effects/apparitions.js');
    const width = 640, height = 360;
    const data = new Uint8ClampedArray(width * height * 4);
    const h = (x, y, k) => { let v = Math.imul(x * 374761393 + y * 668265263 + k * 2246822519, 1) >>> 0; v = Math.imul(v ^ (v >>> 13), 1274126177) >>> 0; return ((v ^ (v >>> 16)) >>> 0) / 2 ** 32; };
    const noise = (x, y, k) => {
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const a = h(xi, yi, k), b = h(xi + 1, yi, k), c = h(xi, yi + 1, k), d = h(xi + 1, yi + 1, k);
      return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
    };
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const n = 0.5 * noise(x / 60, y / 60, 1) + 0.3 * noise(x / 25, y / 25, 2) + 0.2 * noise(x / 11, y / 11, 3);
        const i = 4 * (y * width + x);
        data[i] = data[i + 1] = data[i + 2] = Math.round(lo + (hi - lo) * n);
        data[i + 3] = 255;
      }
    }
    const image = new ImageData(data, width, height);
    const values = { figures: 1, walkers: 0, spiders: 0, insects: 0, busy: 0, blur: 0.01, dark: 0.5 };
    const params = Object.fromEntries(Object.entries(values).map(([name, v]) => [name, tools.KINDS.includes(name) ? [[0, 0], [1, v]] : [[0, v]]]));
    const profile = { format: 1, name: 'apparitions-rim', class: 'test', about: 'Made by a test.', effects: [{ effect: 'apparitions', standing: 'guessed', source: 'For a test.', params }] };
    for (const seed of seeds) {
      const schedule = new tools.Schedule(seed);
      let moment = null;
      for (let t = 5; t < 40 && moment === null; t += 0.25) {
        const things = tools.onScreen(schedule, t, values);
        if (things.length === 1 && things[0].e.kind === 'figures' && tools.envelope(things[0].e, t) === 1) moment = { t, e: things[0].e };
      }
      if (!moment) continue;
      const clip = window.sensorium.clip(profile, { seeds: [seed] });
      let drawn;
      try { drawn = clip.frame(image, 1, {}, { seconds: moment.t, repeat: true }); } finally { clip.dispose(); }
      const place = tools.seen.placed.find((p) => p.kind === 'figures');
      if (!place) continue;
      const size = tools.sizeOf(moment.e) * height;
      const wide = 0.1 * height;
      const box = { x0: place.x - size / 2 - wide, x1: place.x + size / 2 + wide, y0: place.y - size / 2 - wide, y1: place.y + size / 2 + wide };
      let risen = 0, lighter = 0, outsideChanged = 0, most = 0;
      let upSum = 0, up = 0, downSum = 0, down = 0;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = 4 * (y * width + x);
          const l = (d) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
          const a = l(image.data), b = l(drawn.data);
          if ([0, 1, 2].some((c) => drawn.data[i + c] > image.data[i + c])) lighter += 1;
          const inside = x + 0.5 >= box.x0 && x + 0.5 <= box.x1 && y + 0.5 >= box.y0 && y + 0.5 <= box.y1;
          if (!inside) {
            if ([0, 1, 2].some((c) => drawn.data[i + c] !== image.data[i + c])) outsideChanged += 1;
            continue;
          }
          if (b - a >= 8) risen += 1;
          most = Math.max(most, b - a);
          if (b - a >= 1) { upSum += b; up += 1; }
          else if (b - a <= -1) { downSum += b; down += 1; }
        }
      }
      return { seed, t: moment.t, risen, most, lighter, outsideChanged, up, down, upMean: up ? upSum / up : null, downMean: down ? downSum / down : null };
    }
    return null;
  }, { lo, hi, seeds });
}

const RIM_SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

test('a figure on dark ground (a mottle of levels 6 to 14) has a pale rim: pixels 8 levels lighter, 10 levels over its body', async () => {
  const got = await rimOn(session.page, { lo: 6, hi: 14, seeds: RIM_SEEDS });
  assert.ok(got, 'no seed had a figure fully shown');
  console.log(`# seed ${got.seed} at ${got.t} s: ${got.risen} pixels 8 levels lighter; ${got.up} lightened at a mean of ${got.upMean?.toFixed(1)}, ${got.down} darkened at a mean of ${got.downMean?.toFixed(1)}`);
  assert.ok(got.risen > 0, 'no pixel in the figure\'s box is 8 levels lighter than the input');
  // 20 until 2026-12-07, when RIM_LIGHT was halved to 0.01 (it measured 14.2 there); 12 until later that night, when the
  // rim was held to RIM_GROUND times the ground's light (it measured 11.6 there); with no rim there is no lightened pixel.
  assert.ok(got.upMean - got.downMean >= 10, `the lightened pixels are ${(got.upMean - got.downMean).toFixed(1)} levels over the darkened ones`);
});

test('a figure on lit ground (a mottle of levels 100 to 160) has no rim: nothing is lighter, and outside its box the output is the input', async () => {
  const got = await rimOn(session.page, { lo: 100, hi: 160, seeds: RIM_SEEDS });
  assert.ok(got, 'no seed had a figure fully shown');
  console.log(`# seed ${got.seed} at ${got.t} s: ${got.lighter} pixels lighter, ${got.down} darkened, ${got.outsideChanged} changed outside the box`);
  assert.ok(got.down > 100, `only ${got.down} pixels were darkened: the figure was not drawn`);
  assert.equal(got.lighter, 0, `${got.lighter} pixels are lighter than the input`);
  assert.equal(got.outsideChanged, 0, `${got.outsideChanged} pixels changed outside the figure's box`);
});

// 2026-12-07: the rim is never more than RIM_GROUND times the ground's own light, so on black it adds nothing (on the
// apartment walk a walker crossing a black door frame wore a pale outline). The ground here is levels 0 to 2, since a
// figure is placed under a quantile of the light that all-black ground does not pass; there the rim may add 2.4 levels at
// most, and with the rim at RIM_LIGHT alone a pixel rose by 20.
test('a figure on near-black ground (a mottle of levels 0 to 2) has next to no rim: no pixel rises more than 3 levels', async () => {
  const got = await rimOn(session.page, { lo: 0, hi: 2, seeds: RIM_SEEDS });
  assert.ok(got, 'no seed had a figure fully shown');
  console.log(`# seed ${got.seed} at ${got.t} s: ${got.lighter} pixels lighter, the most by ${got.most.toFixed(1)} levels`);
  assert.ok(got.most <= 3, `a pixel rose by ${got.most.toFixed(1)} levels`);
});

// FX-53: things that move. Round 2's figures are from the second model's measurements of five works (reply 049), guessed
// for the page.

/** Today's poseOf, as it was before FX-53: the reference for the poses at 0. */
function poseBefore(e, place, seconds, height) {
  const clamp = (x) => Math.min(Math.max(x, 0), 1);
  const smoothed = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
  const size0 = sizeOf(e) * height;
  const since = seconds - e.start;
  const life = e.end - e.start;
  const [, , l2, l3, l4, l5] = e.look;
  if (e.kind === 'figures') {
    const sway = (0.005 * height * Math.sin((2 * Math.PI * seconds) / (4 + 3 * l2) + 2 * Math.PI * l3)) / size0;
    return { ax: place.x, ay: place.y + size0 / 2, size: size0, angle: 0, phase: 0, sway, look: [l4, l5] };
  }
  if (e.kind === 'walkers') {
    const f = clamp(since / life);
    const size = size0 * (1 - f / 3);
    const feet = place.y + size0 / 2 - 0.05 * height * f;
    const x = place.x + (l2 - 0.5) * 0.06 * height * f;
    return { ax: x, ay: feet, size, angle: 0, phase: 2 * Math.PI * 0.9 * since + 2 * Math.PI * l3, sway: 0, look: [l4, l5] };
  }
  if (e.kind === 'spiders') {
    const speed = l2 < 0.5 ? 0 : (0.004 + 0.014 * (l2 - 0.5) * 2) * height;
    const heading = 2 * Math.PI * l3;
    const x = place.x + Math.cos(heading) * speed * since;
    const y = place.y + Math.sin(heading) * speed * since;
    return { ax: x, ay: y, size: size0, angle: heading + Math.PI / 2, phase: 0, sway: 0, look: [l4, l5] };
  }
  const length = (0.08 + 0.17 * l2) * height;
  const heading = 2 * Math.PI * l3;
  const bend = (l4 - 0.5) * 0.8 * length;
  const dx = Math.cos(heading);
  const dy = Math.sin(heading);
  const p0 = [place.x - (dx * length) / 2, place.y - (dy * length) / 2];
  const p2 = [place.x + (dx * length) / 2, place.y + (dy * length) / 2];
  const c = [place.x - dy * bend, place.y + dx * bend];
  const t = smoothed(since / life);
  const at = (k) => (1 - t) * (1 - t) * p0[k] + 2 * (1 - t) * t * c[k] + t * t * p2[k];
  const tangent = (k) => 2 * (1 - t) * (c[k] - p0[k]) + 2 * t * (p2[k] - c[k]);
  return { ax: at(0), ay: at(1), size: size0, angle: Math.atan2(tangent(1), tangent(0)), phase: 0, sway: 0, look: [l4, l5] };
}

const W = 960;
const H = 540;

/** Event `n` of the `k`th stream of `kind`, with a start of 0 (or `start`) and its end. */
function eventAt(seed, kind, n, start = 0) {
  const streams = STREAMS.map((x, s) => (x === kind ? s : -1)).filter((s) => s >= 0);
  const e = eventOf(seed, streams[n % streams.length], Math.floor(n / streams.length));
  e.start = start;
  e.end = start + e.fin + e.hold + e.fout;
  return e;
}

const FIELDS = ['ax', 'ay', 'size', 'angle', 'phase', 'sway', 'look'];
const pick = (pose) => Object.fromEntries(FIELDS.map((f) => [f, pose[f]]));

// FX-54 changed the walkers' walk on purpose (its own test is below): for a walker the two ways are held equal to each
// other, and for the other kinds to the poses before FX-53.
test('FX-53: with stir, cross and scuttle at 0, or left out, every pose is as before (a walker\'s as FX-54 walks it)', () => {
  const place = { x: 300, y: 280 };
  const zero = { stir: 0, cross: 0, scuttle: 0, found: { ...place } };
  let count = 0;
  for (const seed of [0, 1, 7, 12345]) {
    for (const kind of KINDS) {
      for (let n = 0; n < 200; n++) {
        const e = eventAt(seed, kind, n, 3);
        for (let i = 0; i < 20; i++) {
          const t = e.start + ((i + 0.5) / 20) * (e.end - e.start);
          const want = kind === 'walkers' ? pick(poseOf(e, place, t, H, W, zero)) : poseBefore(e, place, t, H);
          assert.deepEqual(pick(poseOf(e, place, t, H, W, zero)), want, `${kind} ${seed} ${n} at ${t}`);
          assert.deepEqual(pick(poseOf(e, place, t, H, W)), want);
          count++;
        }
      }
    }
  }
  console.log(`# ${count} poses, each as before both ways`);
});

test('FX-53: a figure walking across the room moves only sideways, at its speed within 2 percent, toward its facing', () => {
  let checked = 0;
  for (const seed of [0, 1, 7]) {
    for (let n = 0; n < 60; n++) {
      const e = eventAt(seed, 'figures', n, 2);
      for (const found of [{ x: 200, y: 300 }, { x: 760, y: 300 }]) {
        const kept = { stir: 0, cross: 1, scuttle: 0, found };
        const { facing, speed } = walkOf(e, kept, W, H);
        assert.ok(speed >= 0.4 * sizeOf(e) * H - 1e-9 && speed <= 0.6 * sizeOf(e) * H + 1e-9);
        const a = poseOf(e, found, e.start + 0.3, H, W, kept);
        const b = poseOf(e, found, e.start + 1.3, H, W, kept);
        const ma = middleOf(e, found, e.start + 0.3, H, W, kept);
        const mb = middleOf(e, found, e.start + 1.3, H, W, kept);
        assert.ok(a.facing === 1 || a.facing === -1);
        assert.equal(mb.y, ma.y, 'the middle moved up or down');
        assert.equal(b.ay, found.y + sizeOf(e) * H / 2, 'the feet are not at the place\'s height');
        const moved = mb.x - ma.x;
        assert.ok(Math.sign(moved) === a.facing, `it moved ${moved} facing ${a.facing}`);
        assert.ok(Math.abs(Math.abs(moved) - speed) <= 0.02 * speed, `it moved ${moved} pixels in a second at a speed of ${speed}`);
        // At the middle of its hold its feet are at its place.
        const middle = poseOf(e, found, e.start + e.fin + e.hold / 2, H, W, kept);
        assert.ok(Math.abs(middle.ax - found.x) < 1e-6);
        checked++;
      }
    }
  }
  // It faces the side with more room, but for those whose field 13 turns them (about a quarter).
  const facings = [];
  for (let n = 0; n < 200; n++) facings.push(walkOf(eventAt(3, 'figures', n), { cross: 1, found: { x: 100, y: 300 } }, W, H).facing);
  const away = facings.filter((f) => f === -1).length / facings.length;
  console.log(`# ${checked} walks; from the left side, ${(100 * away).toFixed(0)} percent face the wall`);
  assert.ok(away > 0.15 && away < 0.35);
});

test('FX-53: a walking figure\'s planted foot keeps still on the floor: over each stance it moves less than 0.02 of its height', () => {
  let stances = 0;
  let worst = 0;
  const halves = [];
  for (const seed of [0, 1, 7]) {
    for (let n = 0; n < 40; n++) {
      const e = eventAt(seed, 'figures', n, 2);
      const found = { x: n % 2 ? 250 : 700, y: 320 };
      const kept = { stir: 0, cross: 1, scuttle: 0, found };
      const { steps, half } = walkOf(e, kept, W, H);
      halves.push((half * 180) / Math.PI);
      const size = sizeOf(e) * H;
      // Each leg's stance: the frames where its knee is straight, in one run of them; its foot's x in the frame.
      for (const leg of [0, 1]) {
        let run = [];
        const finish = () => {
          if (run.length > 20) {
            const spread = Math.max(...run) - Math.min(...run);
            worst = Math.max(worst, spread / size);
            assert.ok(spread < 0.02 * size, `seed ${seed}, figure ${n}, leg ${leg}: the planted foot moved ${spread.toFixed(2)} pixels, ${(spread / size).toFixed(4)} of its height`);
            stances++;
          }
          run = [];
        };
        for (let t = e.start + e.fin; t < e.end - e.fout; t += 0.002) {
          const pose = poseOf(e, found, t, H, W, kept);
          const [thigh, knee] = pose.stride.slice(3 * leg, 3 * leg + 2);
          if (knee === 0) run.push(pose.ax + pose.facing * size * footOf(thigh, knee));
          else finish();
        }
        finish();
      }
      assert.ok(steps >= 1.5 && steps <= 1.9);
    }
  }
  console.log(`# ${stances} stances; the planted foot moved at most ${worst.toFixed(5)} of the figure's height; half-angles ${Math.min(...halves).toFixed(1)} to ${Math.max(...halves).toFixed(1)} degrees`);
  assert.ok(stances > 200);
});

test('FX-53: stir: at 1 every beat that fits moves, at 0.5 about half, at 0 none, and each of the three movements occurs (FX-54: no head)', () => {
  const fits = (b, e) => (b.kind === 'glide' ? b.start + b.rise : b.end) <= e.end - e.fout;
  const kinds = new Set();
  const tally = { 1: [0, 0], 0.5: [0, 0], 0: [0, 0] };
  for (let n = 0; n < 200; n++) {
    const e = eventAt(5, 'figures', n);
    for (const stir of [1, 0.5, 0]) {
      for (const b of movesOf(e, stir)) {
        assert.ok(b.end - b.start >= 1.5 - 1e-9 && b.end - b.start <= 3 + 1e-9);
        assert.ok(b.rise <= b.end - b.start - 0.3 + 1e-9, `an in-time of ${b.rise} in a beat of ${b.end - b.start}`);
        if (!fits(b, e)) { assert.equal(b.moving, false); continue; }
        tally[stir][0] += 1;
        if (b.moving) tally[stir][1] += 1;
        if (stir === 1) kinds.add(b.kind);
      }
    }
  }
  console.log(`# beats that fit, and those that move: ${JSON.stringify(tally)}`);
  assert.equal(tally[1][1], tally[1][0], 'at stir 1 a beat that fits did not move');
  const half = tally[0.5][1] / tally[0.5][0];
  assert.ok(half >= 0.4 && half <= 0.6, `at stir 0.5, ${half} of the beats move`);
  assert.equal(tally[0][1], 0, 'at stir 0 a beat moved');
  assert.deepEqual([...kinds].sort(), ['arm', 'glide', 'lean']);
});

test('FX-53: a glide\'s shift is kept through the rest of the figure\'s life', () => {
  const place = { x: 480, y: 300 };
  let checked = 0;
  for (let n = 0; n < 200 && checked < 20; n++) {
    const e = eventAt(9, 'figures', n, 1);
    const kept = { stir: 1, cross: 0, scuttle: 0, found: place };
    if (postureOf(e, kept) !== 'stands') continue;
    const glides = movesOf(e, 1).filter((b) => b.moving && b.kind === 'glide');
    if (glides.length !== 1) continue;
    const [g] = glides;
    const size = sizeOf(e) * H;
    for (let t = g.start + g.rise; t < e.end; t += 0.05) {
      const pose = poseOf(e, place, t, H, W, kept);
      assert.ok(Math.abs(pose.ax - place.x - g.side * g.amount * size) < 1e-6, `${n} at ${t}: shifted ${pose.ax - place.x}, the glide was ${g.side * g.amount * size}`);
    }
    checked++;
  }
  console.log(`# ${checked} figures with one glide each`);
  assert.ok(checked >= 5);
});

test('FX-53: a scuttling spider keeps still, runs at its speed, and stays inside the frame for 60 seconds', () => {
  const sides = [{ x: 0.04 * W, y: H / 2 }, { x: 0.96 * W, y: H / 2 }, { x: W / 2, y: 0.04 * H }, { x: W / 2, y: 0.96 * H }];
  let runs = 0;
  let stills = 0;
  let eased = 0;
  let fastest = 0;
  for (const [i, found] of sides.entries()) {
    for (const n of [0, 1, 2]) {
      const e = eventAt(11 + i, 'spiders', n, 4);
      e.end = e.start + 60;
      const kept = { stir: 0, cross: 0, scuttle: 1, found };
      assert.equal(postureOf(e, kept), 'scuttles');
      const dt = 0.005;
      let last = null;
      let spell = null; // the middle at the start of a still spell
      for (let t = e.start + dt; t < e.end; t += dt) {
        const pose = poseOf(e, found, t, H, W, kept);
        const m = middleOf(e, found, t, H, W, kept);
        assert.ok(m.x >= 0 && m.x <= W && m.y >= 0 && m.y <= H, `spider from (${found.x}, ${found.y}) at ${t.toFixed(2)} s is outside the frame at (${m.x.toFixed(1)}, ${m.y.toFixed(1)})`);
        const at = scuttleOf(e, found, t - e.start, W, H);
        assert.equal(pose.legs[1], at.swing);
        assert.ok(at.running ? at.swing >= 4 && at.swing <= 20 : at.swing === 4);
        if (!at.running) {
          if (!spell) { spell = m; stills++; }
          assert.ok(Math.hypot(m.x - spell.x, m.y - spell.y) < 0.5, `it moved ${Math.hypot(m.x - spell.x, m.y - spell.y)} pixels in a still spell`);
        } else {
          spell = null;
          // At full speed (past the 0.08 seconds it takes to come to speed and before it slows to stop).
          if (last?.running && last.ease === 1 && at.ease === 1) {
            const speed = Math.hypot(m.x - last.m.x, m.y - last.m.y) / dt;
            if (speed > 0) {
              assert.ok(Math.abs(speed - at.speed) <= 0.02 * at.speed, `it ran at ${speed}, its speed is ${at.speed}`);
              assert.ok(at.speed <= 0.6 * H + 1e-9);
              fastest = Math.max(fastest, at.speed / H);
              runs++;
            }
          }
          if (last?.running && at.running && at.ease < 1) eased++;
        }
        last = { running: at.running, ease: at.ease, m };
      }
    }
  }
  console.log(`# ${stills} still spells and ${runs} steps of a run at full speed checked, ${eased} steps coming to speed or stopping; the fastest run ${fastest.toFixed(3)} of the height a second`);
  assert.ok(runs > 100 && stills > 100 && eased > 100);
  assert.ok(fastest > 0.5, 'no run was near the top of its range');
});

test('FX-53: a pose reached directly equals the pose reached in order', () => {
  const found = { x: 200, y: 330 };
  const cases = [
    [eventAt(2, 'figures', 4, 1), { stir: 0, cross: 1, scuttle: 0, found }, 'walks'],
    [eventAt(2, 'figures', 5, 1), { stir: 1, cross: 0, scuttle: 0, found }, 'stands'],
    [eventAt(2, 'spiders', 3, 1), { stir: 0, cross: 0, scuttle: 1, found }, 'scuttles'],
  ];
  for (const [e, kept, posture] of cases) {
    assert.equal(postureOf(e, kept), posture);
    const times = Array.from({ length: 40 }, (_, i) => e.start + ((i + 0.5) / 40) * (e.end - e.start));
    const inOrder = times.map((t) => poseOf(e, found, t, H, W, kept));
    for (const i of [39, 3, 20, 0, 31, 7]) assert.deepEqual(poseOf(e, found, times[i], H, W, kept), inOrder[i]);
  }
});

test('FX-53: a scuttling spider leaves 3 to 6 seconds after its place is found, and every other thing shows as before', () => {
  let checked = 0;
  for (let n = 0; n < 60; n++) {
    const e = eventAt(4, 'spiders', n, 2);
    const foundAt = e.start + e.fin / 2;
    const scuttling = { stir: 0, cross: 0, scuttle: 1, found: { x: 100, y: 200 }, foundAt };
    const still = { ...scuttling, scuttle: 0 };
    let left = null;
    for (let t = e.start; t < e.end + 0.5; t += 0.01) {
      assert.equal(shownOf(e, still, t), envelope(e, t));
      const shown = shownOf(e, scuttling, t);
      assert.ok(shown <= envelope(e, t) + 1e-12);
      if (left === null && t > e.start + e.fin && shown < 1) left = t;
    }
    // Its fade-out begins at the earlier of its own and 3 to 6 seconds after it was found.
    const own = e.end - e.fout;
    assert.ok(left !== null);
    assert.ok(left <= Math.min(own, foundAt + 6) + 0.011 && (left >= Math.min(own, foundAt + 3) - 0.011), `spider ${n}: its fade-out began at ${left - foundAt} s after it was found, its own at ${own - foundAt}`);
    if (own > foundAt + 6) checked++;
  }
  console.log(`# ${checked} spiders left before their own fade-out`);
  assert.ok(checked >= 20);
  for (const kind of ['figures', 'walkers', 'insects']) {
    const e = eventAt(4, kind, 3, 2);
    for (let t = e.start; t < e.end; t += 0.05) assert.equal(shownOf(e, { stir: 1, cross: 1, scuttle: 1, found: { x: 1, y: 1 }, foundAt: e.start }, t), envelope(e, t));
  }
});

/** Puts `window.mottleOf(lo, hi)` in the page: a 640 by 360 mottle of levels lo to hi, as the rim tests draw. */
function installMottle(page) {
  return page.evaluate(() => {
    window.mottleOf = (lo, hi) => {
      const width = 640, height = 360;
      const data = new Uint8ClampedArray(width * height * 4);
      const h = (x, y, k) => { let v = Math.imul(x * 374761393 + y * 668265263 + k * 2246822519, 1) >>> 0; v = Math.imul(v ^ (v >>> 13), 1274126177) >>> 0; return ((v ^ (v >>> 16)) >>> 0) / 2 ** 32; };
      const noise = (x, y, k) => {
        const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
        const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
        const a = h(xi, yi, k), b = h(xi + 1, yi, k), c = h(xi, yi + 1, k), d = h(xi + 1, yi + 1, k);
        return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
      };
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const n = 0.5 * noise(x / 60, y / 60, 1) + 0.3 * noise(x / 25, y / 25, 2) + 0.2 * noise(x / 11, y / 11, 3);
          const i = 4 * (y * width + x);
          data[i] = data[i + 1] = data[i + 2] = Math.round(lo + (hi - lo) * n);
          data[i + 3] = 255;
        }
      }
      return new ImageData(data, width, height);
    };
  });
}

/** The legs' test (FX-53, check 3): the count above which a walking figure's legs are taken to move, midway between
 *  what was measured on 2026-12-07 with seed 1 in round 2: 878 pixels with the legs moving, 0 with them stopped
 *  (`poseOf`'s phase held, or the shader's leg angles at 0). Round 1 measured 745 and 0. */
const LEGS_MOVE = 439;

test('FX-53: a figure walking across the room moves its legs: half a step apart, its lower part differs once its stride is taken back', async () => {
  await installMottle(session.page);
  const got = await session.page.evaluate(async () => {
    const tools = await import('./effects/apparitions.js');
    const image = window.mottleOf(100, 160);
    const width = 640, height = 360;
    const values = { figures: 1, walkers: 0, spiders: 0, insects: 0, busy: 0, blur: 0.004, dark: 0, stir: 0, cross: 1, scuttle: 0 };
    const params = Object.fromEntries(Object.entries(values).map(([name, v]) => [name, tools.KINDS.includes(name) ? [[0, 0], [1, v]] : [[0, v]]]));
    const profile = { format: 1, name: 'apparitions-legs', class: 'test', about: 'Made by a test.', effects: [{ effect: 'apparitions', standing: 'guessed', source: 'For a test.', params }] };
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const schedule = new tools.Schedule(seed);
      let moment = null;
      for (let t = 5; t < 60 && moment === null; t += 0.25) {
        const things = tools.onScreen(schedule, t, values);
        if (things.length !== 1 || tools.envelope(things[0].e, t) !== 1) continue;
        const e = things[0].e;
        const middle = e.start + e.fin + e.hold / 2;
        if (Math.abs(t - middle) < 1) moment = { t, e };
      }
      if (!moment) continue;
      const clip = window.sensorium.clip(profile, { seeds: [seed] });
      const frames = [];
      let placed;
      try {
        const steps = tools.walkOf(moment.e, { cross: 1, found: { x: 0, y: 0 } }, width, height).steps;
        const quarter = 1 / (2 * steps); // a quarter of a leg cycle: half a step
        for (const t of [moment.t, moment.t + quarter]) {
          frames.push({ t, data: Array.from(clip.frame(image, 1, {}, { seconds: t }).data) });
          placed = tools.seen.placed.find((p) => p.kind === 'figures');
        }
      } finally {
        clip.dispose();
      }
      if (!placed || placed.pose !== 'walks') continue;
      const poses = frames.map((f) => tools.poseOf(moment.e, placed, f.t, height, width, placed.kept));
      return { seed, poses, frames, input: Array.from(image.data), width, height };
    }
    return null;
  });
  assert.ok(got, 'no seed had a walking figure fully shown');
  const { poses, frames, input, width, height } = got;
  // Each frame's darkening (input less output, levels), the second taken back by the figure's sideways step.
  const dark = (data) => { const out = new Float64Array(width * height); for (let k = 0; k < width * height; k++) out[k] = input[4 * k + 1] - data[4 * k + 1]; return out; };
  const [d0, d1] = frames.map((f) => dark(f.data));
  const step = poses[1].ax - poses[0].ax;
  const at = (d, x, y) => {
    const x0 = Math.floor(x), f = x - x0;
    const v = (i) => (i >= 0 && i < width ? d[y * width + i] : 0);
    return v(x0) * (1 - f) + v(x0 + 1) * f;
  };
  const size = poses[0].size;
  let differ = 0;
  for (let y = Math.floor(poses[0].ay - 0.45 * size); y < Math.min(height, Math.ceil(poses[0].ay)); y++) {
    for (let x = Math.floor(poses[0].ax - 0.55 * size); x <= Math.ceil(poses[0].ax + 0.55 * size); x++) {
      if (x < 0 || x >= width || y < 0) continue;
      if (Math.abs(d0[y * width + x] - at(d1, x + step, y)) > 10) differ++;
    }
  }
  console.log(`# seed ${got.seed}: a figure of ${size.toFixed(0)} pixels, a step of ${step.toFixed(1)} pixels; ${differ} pixels of its lower part differ by more than 10 levels (the threshold ${LEGS_MOVE})`);
  assert.ok(differ > LEGS_MOVE, `only ${differ} pixels differ: the legs did not move`);
});

/** Draws a thing found at `first` values and then 4 frames with `then` as an override, on the lit mottle, and returns
 *  each frame's `seen.placed` entries of `kind`. */
function keptOn(page, { kind, first, then }) {
  return page.evaluate(async ({ kind, first, then }) => {
    const tools = await import('./effects/apparitions.js');
    const image = window.mottleOf(100, 160);
    // `busy` 1 since FX-54: the things of the kinds that are off now hold places under the cap, and at `busy` 0 (a cap of
    // 1) a spider was seldom let on.
    const values = { figures: 0, walkers: 0, spiders: 0, insects: 0, busy: 1, blur: 0.004, dark: 0, stir: 0, cross: 0, scuttle: 0, [kind]: 1, ...first };
    const params = Object.fromEntries(Object.entries(values).map(([name, v]) => [name, tools.KINDS.includes(name) ? [[0, 0], [1, v]] : [[0, v]]]));
    const profile = { format: 1, name: 'apparitions-kept', class: 'test', about: 'Made by a test.', effects: [{ effect: 'apparitions', standing: 'guessed', source: 'For a test.', params }] };
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const schedule = new tools.Schedule(seed);
      let moment = null;
      for (let t = 5; t < 80 && moment === null; t += 0.25) {
        const things = tools.onScreen(schedule, t, values);
        if (things.length === 1 && tools.envelope(things[0].e, t) === 1 && tools.envelope(things[0].e, t + 2) === 1) moment = { t, e: things[0].e };
      }
      if (!moment) continue;
      const clip = window.sensorium.clip(profile, { seeds: [seed] });
      const frames = [];
      try {
        for (let i = 0; i < 5; i++) {
          clip.frame(image, 1, i === 0 ? {} : { 0: then }, { seconds: moment.t + 0.4 * i });
          frames.push(tools.seen.placed.filter((p) => p.kind === kind).map((p) => ({ key: p.key, pose: p.pose, kept: p.kept, x: p.x, y: p.y, t: moment.t + 0.4 * i })));
        }
      } finally {
        clip.dispose();
      }
      if (frames.every((f) => f.length === 1)) return { seed, e: moment.e, frames };
    }
    return null;
  }, { kind, first, then });
}

for (const [kind, name, at1, at0] of [['figures', 'cross', 'walks', 'stands'], ['spiders', 'scuttle', 'scuttles', 'still']]) {
  test(`FX-53: a ${kind === 'figures' ? 'figure' : 'spider'} keeps how it moves from the frame its place is found: ${name} moved after it does not change it`, async () => {
    await installMottle(session.page);
    for (const [from, to, want] of [[1, 0, at1], [0, 1, at0]]) {
      const got = await keptOn(session.page, { kind, first: { [name]: from }, then: { [name]: to } });
      assert.ok(got, `no seed had one ${kind} on screen for two seconds`);
      for (const f of got.frames) {
        assert.equal(f[0].pose, want, `seed ${got.seed}, found at ${name} ${from}, then ${to}: ${f[0].pose} at ${f[0].t}`);
        assert.equal(f[0].kept[name], from);
      }
    }
  });
}

test('FX-53: in the page a scuttling spider is gone once it has left, while the schedule still holds it and a spider that does not scuttle is still drawn', async () => {
  await installMottle(session.page);
  const got = await session.page.evaluate(async () => {
    const tools = await import('./effects/apparitions.js');
    const image = window.mottleOf(100, 160);
    // `busy` 1 since FX-54, as in keptOn.
    const base = { figures: 0, walkers: 0, spiders: 1, insects: 0, busy: 1, blur: 0.004, dark: 0, stir: 0, cross: 0 };
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const schedule = new tools.Schedule(seed);
      let moment = null;
      for (let t = 5; t < 120 && moment === null; t += 0.25) {
        const things = tools.onScreen(schedule, t, { ...base, scuttle: 1 });
        // One spider, found here, whose own fade-out begins more than 8 seconds on.
        if (things.length === 1 && tools.envelope(things[0].e, t) === 1 && things[0].e.end - things[0].e.fout > t + 8.5) moment = { t, e: things[0].e };
      }
      if (!moment) continue;
      const late = moment.t + 6 + moment.e.fout + 0.2; // after it has left: found + 6 at the latest, and its fade-out
      const runs = {};
      for (const scuttle of [1, 0]) {
        const values = { ...base, scuttle };
        const params = Object.fromEntries(Object.entries(values).map(([name, v]) => [name, tools.KINDS.includes(name) ? [[0, 0], [1, v]] : [[0, v]]]));
        const profile = { format: 1, name: 'apparitions-leave', class: 'test', about: 'Made by a test.', effects: [{ effect: 'apparitions', standing: 'guessed', source: 'For a test.', params }] };
        const clip = window.sensorium.clip(profile, { seeds: [seed] });
        try {
          clip.frame(image, 1, {}, { seconds: moment.t });
          const first = tools.seen.placed.map((p) => ({ key: p.key, pose: p.pose }));
          clip.frame(image, 1, {}, { seconds: late });
          runs[scuttle] = { first, late: tools.seen.placed.map((p) => ({ key: p.key, pose: p.pose })) };
        } finally {
          clip.dispose();
        }
      }
      const held = tools.onScreen(new tools.Schedule(seed), late, { ...base, scuttle: 1 }).map((t) => `${t.e.s} ${t.e.n}`);
      return { seed, key: `${moment.e.s} ${moment.e.n}`, t: moment.t, late, held, runs };
    }
    return null;
  });
  assert.ok(got, 'no seed had a long-lived spider alone');
  console.log(`# seed ${got.seed}: spider ${got.key} found at ${got.t} s, looked for at ${got.late.toFixed(2)} s`);
  assert.deepEqual(got.runs[1].first, [{ key: got.key, pose: 'scuttles' }]);
  assert.ok(got.held.includes(got.key), 'the schedule no longer holds the spider');
  assert.deepEqual(got.runs[1].late, [], 'the scuttling spider is still drawn after it has left');
  assert.deepEqual(got.runs[0].late, [{ key: got.key, pose: 'still' }], 'the spider that does not scuttle is not drawn');
});

test('FX-53: a figure keeps its stir from the frame its place is found, and is posed by the beats of that value', async () => {
  await installMottle(session.page);
  const got = await keptOn(session.page, { kind: 'figures', first: { stir: 1 }, then: { stir: 0 } });
  assert.ok(got, 'no seed had one figure on screen for two seconds');
  const e = got.e;
  const beats = movesOf(e, 1);
  let moving = 0;
  for (const f of got.frames) {
    const p = f[0];
    assert.equal(p.kept.stir, 1);
    const pose = poseOf(e, { x: p.x, y: p.y }, p.t, 360, 640, p.kept);
    const still = poseOf(e, { x: p.x, y: p.y }, p.t, 360, 640, { ...p.kept, stir: 0 });
    const inBeat = beats.some((b) => b.moving && b.start < p.t && (b.kind === 'glide' || p.t < b.end));
    const moved = pose.ax !== still.ax || pose.sway !== still.sway || pose.head.some((v) => v !== 0) || pose.arms.some((v) => v !== 0);
    assert.equal(moved, inBeat, `at ${p.t}: moved ${moved}, in a moving beat ${inBeat}`);
    if (moved) moving++;
  }
  console.log(`# seed ${got.seed}: ${moving} of ${got.frames.length} frames in a movement`);
  assert.ok(moving >= 1);
});

// FX-54: things that move, round two, from the second model's readings (replies 049 and 050), guessed for the page.

test('FX-54: over 10 minutes of the schedule every figure is held 1 to 4.5 s, every walker 2.2 to 4 and every insect 0.4 to 1.6', () => {
  const ranges = { figures: [1, 4.5], walkers: [2.2, 4], insects: [0.4, 1.6] };
  const counts = { figures: 0, walkers: 0, insects: 0 };
  for (const seed of [0, 1, 7]) {
    const schedule = new Schedule(seed);
    schedule.at(600, capOf(1));
    for (const e of schedule.events) {
      if (e.start < 0 || e.start > 600 || !ranges[e.kind]) continue;
      const [low, high] = ranges[e.kind];
      assert.ok(e.hold >= low && e.hold <= high, `seed ${seed}, a ${e.kind} held ${e.hold} s`);
      counts[e.kind]++;
    }
  }
  console.log(`# held: ${JSON.stringify(counts)}`);
  assert.ok(counts.figures > 100 && counts.walkers > 20 && counts.insects > 100);
});

test('FX-54: over 2,000 beats at stir 1 no figure turns its head, and lean, arm and glide come 0.3, 0.1 and 0.6 of the time', () => {
  const tally = { lean: 0, arm: 0, glide: 0, head: 0 };
  let beats = 0;
  for (let n = 0; beats < 2000; n++) {
    for (const b of movesOf(eventAt(6, 'figures', n), 1)) {
      tally[b.kind]++;
      beats++;
    }
  }
  console.log(`# ${beats} beats: ${JSON.stringify(tally)}`);
  assert.equal(tally.head, 0, 'a head turn');
  for (const [kind, share] of [['lean', 0.3], ['arm', 0.1], ['glide', 0.6]]) {
    assert.ok(Math.abs(tally[kind] / beats - share) <= 0.05, `${kind}: ${(tally[kind] / beats).toFixed(3)} of the beats`);
  }
});

test('FX-54: at the stride\'s widest each arm swings at least as far as the leg\'s half-angle, against its leg', () => {
  const degrees = Math.PI / 180;
  // The half-angles walkOf gives: 13 to 25 degrees over its range of speeds and steps, and its clamps, 12 and 28.
  const halves = [12, 13, 15, 17, 19, 21, 23, 25, 28];
  let lowest = Infinity;
  let highest = 0;
  for (const h of halves) {
    const half = h * degrees;
    const [t1, , a1, t2, , a2] = strideOf(0, half); // the stride's widest: the first leg forward, the second back
    assert.ok(Math.abs(Math.abs(t1) - half) < 1e-12 && Math.abs(Math.abs(t2) - half) < 1e-12);
    for (const [thigh, arm] of [[t1, a1], [t2, a2]]) {
      assert.ok(Math.abs(arm) >= half - 1e-12, `half-angle ${h}: an arm at ${(arm / degrees).toFixed(2)} degrees`);
      assert.ok(Math.sign(arm) === -Math.sign(thigh), 'an arm swings with its leg');
      lowest = Math.min(lowest, Math.abs(arm) / degrees);
      highest = Math.max(highest, Math.abs(arm) / degrees);
    }
  }
  // And the half-angles of real walks lie in that range.
  let low = Infinity;
  let high = 0;
  for (let n = 0; n < 400; n++) {
    const { half } = walkOf(eventAt(2, 'figures', n), { cross: 1, found: { x: 100, y: 0 } }, W, H);
    low = Math.min(low, half / degrees);
    high = Math.max(high, half / degrees);
  }
  console.log(`# arms at the widest ${lowest.toFixed(1)} to ${highest.toFixed(1)} degrees; walks' half-angles ${low.toFixed(1)} to ${high.toFixed(1)}`);
  assert.ok(low >= 12 && high <= 28);
});

test('FX-54: a scuttling spider\'s heading turns by at most 40 degrees from one frame to the next at 30 frames a second, over 60 seconds, and it runs the way it faces', () => {
  const sides = [{ x: 0.04 * W, y: H / 2 }, { x: 0.96 * W, y: H / 2 }, { x: W / 2, y: 0.04 * H }, { x: W / 2, y: 0.96 * H }];
  let worst = 0;
  let frames = 0;
  let turning = 0;
  let astray = 0;
  let running = 0;
  for (const [i, found] of sides.entries()) {
    for (const n of [0, 1, 2]) {
      const e = eventAt(11 + i, 'spiders', n, 4);
      e.end = e.start + 60;
      const kept = { stir: 0, cross: 0, scuttle: 1, found };
      let last = null;
      for (let f = 1; f < 60 * 30; f++) {
        const angle = poseOf(e, found, e.start + f / 30, H, W, kept).angle;
        // In a run its middle moves along its heading (the angle less a quarter turn), within 5 degrees.
        const a = middleOf(e, found, e.start + f / 30, H, W, kept);
        const b = middleOf(e, found, e.start + f / 30 + 0.002, H, W, kept);
        if (scuttleOf(e, found, f / 30, W, H).running && Math.hypot(b.x - a.x, b.y - a.y) > 0.01) {
          const facing = poseOf(e, found, e.start + f / 30 + 0.001, H, W, kept).angle - Math.PI / 2;
          const off = Math.abs(Math.atan2(Math.sin(Math.atan2(b.y - a.y, b.x - a.x) - facing), Math.cos(Math.atan2(b.y - a.y, b.x - a.x) - facing))) * (180 / Math.PI);
          astray = Math.max(astray, off);
          running++;
          assert.ok(off <= 5, `spider ${i} ${n} at frame ${f}: it runs ${off.toFixed(1)} degrees off the way it faces`);
        }
        if (last !== null) {
          const turn = Math.abs(Math.atan2(Math.sin(angle - last), Math.cos(angle - last))) * (180 / Math.PI);
          worst = Math.max(worst, turn);
          if (turn > 1) turning++;
          assert.ok(turn <= 40, `spider ${i} ${n} at frame ${f}: turned ${turn.toFixed(1)} degrees in a frame`);
          frames++;
        }
        last = angle;
      }
    }
  }
  console.log(`# ${frames} frames, ${turning} turning by more than a degree; the most in a frame ${worst.toFixed(1)} degrees; ${running} frames running, at most ${astray.toFixed(2)} degrees off the way it faces`);
  assert.ok(turning > 200 && worst > 10 && running > 1000);
});

/** The deliriant draft's apparitions curves, and their values at `x` of its slider: the draft as written, version 0, whose
 * spreads (PF-02) scale nothing, so a parameter written as `{ curve, spread }` is read by its curve. */
const DRAFT = JSON.parse(fs.readFileSync(new URL('../profiles/deliriants-draft.json', import.meta.url), 'utf8')).effects.find((x) => x.effect === 'apparitions').params;
// The four kinds as the draft had them until FX-95 and FX-93 took them out of it: this is about the module's own schedule, which any profile may use.
const KINDS_ONCE = {
  insects: [[0, 0], [0.3, 0], [0.5, 0.6], [1, 1]], spiders: [[0, 0], [0.4, 0], [0.6, 0.6], [1, 1]],
  walkers: [[0, 0], [0.45, 0], [0.7, 0.7], [1, 1]], figures: [[0, 0], [0.5, 0], [0.75, 0.8], [1, 1]],
};
function draftAt(x, extra = {}) {
  const curve = (points) => {
    if (x <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1];
      const [x1, y1] = points[i];
      if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
    return points.at(-1)[1];
  };
  return { ...Object.fromEntries(Object.entries({ ...DRAFT, ...KINDS_ONCE }).map(([k, p]) => [k, curve(Array.isArray(p) ? p : p.curve)])), ...extra };
}

// The rise from 0 s and the rise from 20 s: the old reset (the schedule laid again when a kind turned on) let things
// pop in on the second, not the first (at 25.03 s a spider grew by 0.2 in a frame, measured on the code before FX-54).
test('FX-54: along a rise from 0 to 1 over 10 s no figure, walker or spider pops in: its share grows by at most 0.15 a frame', () => {
  assert.equal(draftAt(0.5).busy, 1);
  let worst = 0;
  let things = 0;
  for (const from of [0, 20]) for (let seed = 0; seed < 40; seed++) {
    const schedule = new Schedule(seed);
    let before = new Map();
    for (let i = 0; i <= 30 * (from + 10); i++) {
      const now = new Map();
      for (const t of onScreen(schedule, i / 30, draftAt(Math.max(i / 30 - from, 0) / 10))) {
        if (t.e.kind === 'insects') continue;
        const key = `${t.e.s} ${t.e.n}`;
        now.set(key, t.share);
        const grew = t.share - (before.get(key) ?? 0);
        worst = Math.max(worst, grew);
        assert.ok(grew <= 0.15, `seed ${seed}, a ${t.e.kind} ${key} at ${(i / 30).toFixed(3)} s grew from ${before.get(key) ?? 0} to ${t.share}`);
      }
      for (const key of now.keys()) if (!before.has(key)) things++;
      before = now;
    }
  }
  console.log(`# 40 seeds, two rises, ${things} things came in; the most a share grew in a frame ${worst.toFixed(3)}`);
  assert.ok(things > 100);
});

test('FX-54: at scuttle 0 no insect stops; at 1 every insect stops once, for 0.1 to 0.3 s and no more than 0.35 of its hold, its middle still', () => {
  const place = { x: 480, y: 270 };
  const dt = 0.002;
  let checked = 0;
  let shortest = Infinity;
  let longest = 0;
  for (const seed of [0, 1, 7]) {
    for (let n = 0; n < 80; n++) {
      const e = eventAt(seed, 'insects', n, 2);
      for (const scuttle of [0, 1]) {
        const kept = { stir: 0, cross: 0, scuttle, found: place };
        assert.equal(postureOf(e, kept), scuttle ? 'scuttles' : 'still');
        // The spells over which its middle does not move at all.
        const spells = [];
        let last = null;
        let spell = 0;
        for (let t = e.start + dt; t < e.end - dt / 2; t += dt) {
          const m = middleOf(e, place, t, H, W, kept);
          if (last && m.x === last.x && m.y === last.y) spell += dt;
          else if (spell > 0) { spells.push(spell); spell = 0; }
          last = m;
        }
        if (spell > 0) spells.push(spell);
        if (!scuttle) {
          assert.deepEqual(spells, [], `seed ${seed}, insect ${n} stopped at scuttle 0`);
          continue;
        }
        assert.equal(spells.length, 1, `seed ${seed}, insect ${n}: ${spells.length} stops`);
        const [stop] = spells;
        assert.ok(stop >= 0.1 - 2 * dt && stop <= 0.3 + 2 * dt, `seed ${seed}, insect ${n}: stopped ${stop} s`);
        assert.ok(stop <= 0.35 * e.hold + 2 * dt, `seed ${seed}, insect ${n}: stopped ${stop} s of a hold of ${e.hold}`);
        shortest = Math.min(shortest, stop);
        longest = Math.max(longest, stop);
        checked++;
      }
    }
  }
  console.log(`# ${checked} insects stopped once each, for ${shortest.toFixed(3)} to ${longest.toFixed(3)} s`);
  assert.ok(checked === 240);
});

test('FX-54: a walker\'s feet move 0.20 to 0.32 of the height, 35 to 55 degrees above the horizontal, toward the nearer side, as it shrinks by 0.2 to 0.25', () => {
  let checked = 0;
  const seen = { reach: [Infinity, 0], up: [Infinity, 0], shrink: [Infinity, 0] };
  const widen = (k, v) => { seen[k] = [Math.min(seen[k][0], v), Math.max(seen[k][1], v)]; };
  for (const seed of [0, 1, 7]) {
    for (let n = 0; n < 100; n++) {
      const e = eventAt(seed, 'walkers', n, 3);
      for (const [found, side] of [[{ x: 200, y: 400 }, -1], [{ x: 700, y: 400 }, 1], [{ x: W / 2, y: 400 }, 1]]) {
        for (const kept of [{ stir: 0, cross: 0, scuttle: 0, found }, undefined]) {
          const a = poseOf(e, found, e.start, H, W, kept);
          const b = poseOf(e, found, e.end, H, W, kept);
          const mid = poseOf(e, found, (e.start + e.end) / 2, H, W, kept);
          const dx = b.ax - a.ax;
          const rise = a.ay - b.ay; // up the picture
          const reach = Math.hypot(dx, rise) / H;
          const up = (Math.atan2(rise, Math.abs(dx)) * 180) / Math.PI;
          const shrink = 1 - b.size / a.size;
          assert.ok(reach >= 0.2 - 1e-9 && reach <= 0.32 + 1e-9, `a walk of ${reach} of the height`);
          assert.ok(up >= 35 - 1e-9 && up <= 55 + 1e-9, `a walk ${up} degrees above the horizontal`);
          assert.equal(Math.sign(dx), side, `from ${found.x}, it walked ${dx} across`);
          assert.ok(shrink >= 0.2 - 1e-9 && shrink <= 0.25 + 1e-9, `it shrank by ${shrink}`);
          // At an even pace: half way through its life it is half way along.
          assert.ok(Math.abs(mid.ax - (a.ax + b.ax) / 2) < 1e-6 && Math.abs(mid.ay - (a.ay + b.ay) / 2) < 1e-6);
          widen('reach', reach);
          widen('up', up);
          widen('shrink', shrink);
          checked++;
        }
      }
    }
  }
  console.log(`# ${checked} walks: ${JSON.stringify(Object.fromEntries(Object.entries(seen).map(([k, [a, b]]) => [k, [+a.toFixed(3), +b.toFixed(3)]])))}`);
});

test('FX-54: along a rise, the things on screen and their poses at 12 s reached directly equal those reached frame by frame from 0', () => {
  const values = (t) => draftAt(Math.min(t / 10, 1), { stir: 0.55, cross: 0.2, scuttle: 0.6 });
  const keptOf = (e) => ({ stir: 0.55, cross: 0.2, scuttle: 0.6, found: { x: 60 + ((97 * e.s + 31 * e.n) % 840), y: 120 + ((53 * e.n) % 360) }, foundAt: e.start });
  const posesAt = (things, t) => things.map(({ e, share }) => ({ key: `${e.s} ${e.n}`, share, pose: poseOf(e, keptOf(e).found, t, H, W, keptOf(e)) }));
  for (const seed of [0, 1, 7]) {
    const inOrder = new Schedule(seed);
    let last = null;
    for (let i = 0; i <= 360; i++) last = posesAt(onScreen(inOrder, i / 30, values(i / 30)), i / 30);
    const direct = posesAt(onScreen(new Schedule(seed), 12, values(12)), 12);
    assert.ok(direct.length >= 1);
    assert.deepEqual(direct, last, `seed ${seed}`);
  }
});

/** Draws a spider alone on a picture whose left half is a dark mottle (levels 6 to 14) and right half a lit one (100 to
 *  160), for the first of `seeds` with a scuttling spider found on the left half whose run takes it wholly onto the right.
 *  Returns, for each frame with it there at a share of 0.25 or more, the pixels of its box on the right half lighter
 *  than the input by 8 levels or more. */
function spiderCrossing(page, seeds) {
  return page.evaluate(async (seeds) => {
    const tools = await import('./effects/apparitions.js');
    const dark = window.mottleOf(6, 14);
    const lit = window.mottleOf(100, 160);
    const width = 640, height = 360;
    const image = new ImageData(width, height);
    for (let k = 0; k < width * height; k++) {
      const from = k % width < width / 2 ? dark : lit;
      for (let c = 0; c < 4; c++) image.data[4 * k + c] = from.data[4 * k + c];
    }
    const values = { figures: 0, walkers: 0, spiders: 1, insects: 0, busy: 1, blur: 0.004, dark: 0, stir: 0, cross: 0, scuttle: 1 };
    const params = Object.fromEntries(Object.entries(values).map(([name, v]) => [name, tools.KINDS.includes(name) ? [[0, 0], [1, v]] : [[0, v]]]));
    const profile = { format: 1, name: 'apparitions-crossing', class: 'test', about: 'Made by a test.', effects: [{ effect: 'apparitions', standing: 'guessed', source: 'For a test.', params }] };
    for (const seed of seeds) {
      const schedule = new tools.Schedule(seed);
      for (let t = 5; t < 120; t += 0.5) {
        const things = tools.onScreen(schedule, t, values);
        const e = things.find((x) => x.e.start > t - 0.5)?.e;
        if (!e || things.length !== 1) continue;
        const clip = window.sensorium.clip(profile, { seeds: [seed] });
        const frames = [];
        try {
          clip.frame(image, 1, {}, { seconds: t });
          const placed = tools.seen.placed.find((p) => p.key === `${e.s} ${e.n}`);
          if (!placed || placed.x >= width / 2 || placed.pose !== 'scuttles') continue;
          const size = tools.sizeOf(e) * height;
          for (let f = 1; f <= 6 * 30; f++) {
            const at = t + f / 30;
            const m = tools.middleOf(e, placed, at, height, width, placed.kept);
            const share = tools.shownOf(e, placed.kept, at) * tools.weightOf(1, e.p) * tools.solidOf(e);
            if (m.x - 0.6 * size < width / 2 || share < 0.25) continue;
            const drawn = clip.frame(image, 1, {}, { seconds: at });
            let lighter = 0;
            for (let y = Math.max(0, Math.floor(m.y - 0.6 * size)); y < Math.min(height, Math.ceil(m.y + 0.6 * size)); y++) {
              for (let x = Math.max(width / 2, Math.floor(m.x - 0.6 * size)); x < Math.min(width, Math.ceil(m.x + 0.6 * size)); x++) {
                const i = 4 * (y * width + x);
                const l = (d) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
                if (l(drawn.data) - l(image.data) >= 8) lighter++;
              }
            }
            frames.push({ at, x: m.x, share, lighter });
          }
        } finally {
          clip.dispose();
        }
        if (frames.length) return { seed, key: `${e.s} ${e.n}`, found: t, frames };
      }
    }
    return null;
  }, seeds);
}

test('FX-54: a spider that runs from dark ground onto lit ground stays seen: its box there is lighter than the input by 8 levels in 50 pixels or more', async () => {
  await installMottle(session.page);
  const got = await spiderCrossing(session.page, Array.from({ length: 40 }, (_, i) => i + 1));
  assert.ok(got, 'no seed had a scuttling spider run from the dark half onto the lit half');
  const counts = got.frames.map((f) => f.lighter);
  console.log(`# seed ${got.seed}, spider ${got.key} found at ${got.found} s: ${got.frames.length} frames on the lit half, ${Math.min(...counts)} to ${Math.max(...counts)} pixels 8 levels lighter`);
  for (const f of got.frames) assert.ok(f.lighter >= 50, `at ${f.at.toFixed(2)} s, at x ${f.x.toFixed(0)} and a share of ${f.share.toFixed(2)}: only ${f.lighter} pixels 8 levels lighter`);
});

// --- FX-72: the figures go with the room when the camera turns or zooms ---------------------------------------------
// On `turnedAt` windows of the forest (followtools.mjs), turned 10 degrees about the window's middle over 20 frames, or
// zoomed to 1.1 over 20 frames, with only figures on, a standing figure found at least 100 pixels from the middle is
// drawn with its middle within 3 pixels of its place carried by the known map, and turned within 1 degree of 10 (or
// scaled within 3 percent of 1.1); on the turn, what its pixels darken leans clockwise by 10 degrees more at the end than
// at the start, within 3 (the long axis of the darkening within 90 pixels of its middle). Over the turning run the deliriant draft at intensity 0 gives the input to the byte,
// and at 1 two draws give the same pixels.

/** The known map of frame k of 20 frames, as `turnedAt` takes it: the turn or zoom grown evenly to `to` by frame 20. */
const mapsOf = (kind) => Array.from({ length: 21 }, (_, k) => (kind === 'turn' ? { turn: (10 * Math.PI / 180) * k / 20, zoom: 1 } : { turn: 0, zoom: 1.1 ** (k / 20) }));

/** Where a point at `p` in frame j of `maps` is in frame k: the map of k after the inverse of the map of j, about (480, 270). */
function carriedBy(maps, j, k, p) {
  const turn = maps[k].turn - maps[j].turn;
  const zoom = maps[k].zoom / maps[j].zoom;
  const u = p.x - 480;
  const v = p.y - 270;
  return { x: 480 + zoom * (Math.cos(turn) * u - Math.sin(turn) * v), y: 270 + zoom * (Math.sin(turn) * u + Math.cos(turn) * v) };
}

/** Draws `maps`' windows at 1/24 of a second from 5 seconds with only standing figures on, for each of `seeds` until a
 *  figure is on screen on every frame at least 100 pixels from the middle when first seen; returns the seed and each
 *  frame's `seen.placed`. */
function turning(page, maps, seeds) {
  return page.evaluate(async ({ maps, seeds, values }) => {
    const tools = await import('./effects/apparitions.js');
    const params = Object.fromEntries(Object.entries(values).map(([name, v]) => [name, tools.KINDS.includes(name) ? [[0, 0], [1, v]] : [[0, v]]]));
    const profile = { format: 1, name: 'apparitions-turning', class: 'test', about: 'Made by a test.', effects: [{ effect: 'apparitions', standing: 'guessed', source: 'For a test.', params }] };
    const { turnedAt } = window.forestWindows;
    const images = maps.map((m) => turnedAt(m));
    // The lean of what a figure darkened, in degrees clockwise from upright: the long axis of the darkening (the input's
    // light less the output's) within `reach` pixels of its middle, by its second moments.
    const lum = (d, k) => 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2];
    const leanOf = (input, output, middle, reach) => {
      let sw = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
      for (let y = Math.max(0, Math.round(middle.y - reach)); y < Math.min(540, Math.round(middle.y + reach)); y++) {
        for (let x = Math.max(0, Math.round(middle.x - reach)); x < Math.min(960, Math.round(middle.x + reach)); x++) {
          const k = 4 * (y * 960 + x);
          const w = Math.max(0, lum(input, k) - lum(output, k) - 4);
          sw += w; sx += w * x; sy += w * y; sxx += w * x * x; syy += w * y * y; sxy += w * x * y;
        }
      }
      const mx = sx / sw, my = sy / sw;
      const cxx = sxx / sw - mx * mx, cyy = syy / sw - my * my, cxy = sxy / sw - mx * my;
      let phi = 0.5 * Math.atan2(2 * cxy, cxx - cyy) * 180 / Math.PI;
      if (phi < 0) phi += 180;
      return phi - 90;
    };
    let last = null;
    for (const seed of seeds) {
      const clip = window.sensorium.clip(profile, { seeds: [seed] });
      const frames = [];
      const outputs = [];
      try {
        images.forEach((image, i) => {
          const out = clip.frame(image, 1, {}, { seconds: 5 + i / 24 });
          frames.push(tools.seen.placed.map((p) => ({ ...p })));
          if (i === 0 || i === images.length - 1) outputs.push(new Uint8ClampedArray(out.data));
        });
      } finally {
        clip.dispose();
      }
      last = { seed, frames };
      const first = new Map();
      for (const f of frames) for (const p of f) if (p.kind === 'figures' && !first.has(p.key)) first.set(p.key, p);
      const whole = [...first.values()].filter((p) => p.pose === 'stands' && frames.every((f) => f.some((q) => q.key === p.key)) && Math.hypot(p.middle.x - 480, p.middle.y - 270) >= 100);
      if (whole.length) {
        const key = whole[0].key;
        const at = (i) => frames[i].find((p) => p.key === key).middle;
        const leans = [leanOf(images[0].data, outputs[0], at(0), 90), leanOf(images.at(-1).data, outputs[1], at(frames.length - 1), 90)];
        return { ...last, key, leans };
      }
    }
    return last;
  }, { maps, seeds, values: { figures: 1, walkers: 0, spiders: 0, insects: 0, busy: 1, blur: 0.004, dark: 0, stir: 0, cross: 0 } });
}

for (const kind of ['turn', 'zoom']) {
  test(`a figure stays by its door when the camera ${kind === 'turn' ? 'turns 10 degrees' : 'zooms to 1.1'} over 20 frames`, async () => {
    const maps = mapsOf(kind);
    const got = await turning(session.page, maps, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    assert.ok(got.key, `no standing figure stayed on screen at least 100 pixels from the middle (seeds to ${got.seed})`);
    const track = got.frames.map((f) => f.find((p) => p.key === got.key));
    const j = 0;
    let most = 0;
    track.forEach((p, k) => {
      const want = carriedBy(maps, j, k, track[j].middle);
      most = Math.max(most, Math.hypot(p.middle.x - want.x, p.middle.y - want.y));
    });
    const end = track.at(-1);
    console.log(`# ${kind}: seed ${got.seed}, figure ${got.key} first at (${track[0].middle.x.toFixed(1)}, ${track[0].middle.y.toFixed(1)}); its middle off the carried place by at most ${most.toFixed(2)} pixels; drawn turned ${(end.turn * 180 / Math.PI).toFixed(3)} degrees, scaled ${end.scale.toFixed(4)}; the lean of its pixels ${got.leans.map((l) => l.toFixed(2)).join(' then ')} degrees`);
    assert.ok(most <= 3, `the figure's middle was ${most} pixels from its carried place`);
    if (kind === 'turn') {
      assert.ok(Math.abs(end.turn * 180 / Math.PI - 10) <= 1, `the figure was turned ${end.turn * 180 / Math.PI} degrees`);
      // Drawn on the screen: its pixels lean clockwise by about the turn since the first frame (guessed within 3 degrees).
      assert.ok(Math.abs(got.leans[1] - got.leans[0] - 10) <= 3, `the figure's pixels leaned ${got.leans[0]} then ${got.leans[1]} degrees`);
    }
    else assert.ok(Math.abs(end.scale / track[0].scale - 1.1) <= 0.033, `the figure was scaled ${end.scale / track[0].scale}`);
  });
}

test('the deliriant draft over the turning run: at intensity 0 the input to the byte, and at 1 the same pixels twice', async () => {
  const deliriants = JSON.parse(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'profiles', 'deliriants-draft.json'), 'utf8'));
  const got = await session.page.evaluate(async ({ profile, maps }) => {
    const { turnedAt } = window.forestWindows;
    const images = maps.map((m) => turnedAt(m));
    const draw = (intensity) => {
      const clip = window.sensorium.clip(profile, { allowFlicker: true });
      const sums = [];
      let same = true;
      try {
        images.forEach((image, i) => {
          const out = clip.frame(image, intensity, {}, { seconds: 5 + i / 24 });
          let sum = 0;
          for (let k = 0; k < out.data.length; k++) {
            sum = (Math.imul(sum, 31) + out.data[k]) | 0;
            if (same && out.data[k] !== image.data[k]) same = false;
          }
          sums.push(sum);
        });
      } finally {
        clip.dispose();
      }
      return { sums, same };
    };
    return { zero: draw(0), one: draw(1), two: draw(1) };
  }, { profile: deliriants, maps: mapsOf('turn') });
  assert.equal(got.zero.same, true, 'intensity 0 is the input unchanged');
  assert.equal(got.one.same, false, 'intensity 1 changes the frames');
  assert.deepEqual(got.two.sums, got.one.sums, 'two draws at 1 give the same pixels');
});

test('no console errors or failed requests while the apparitions were drawn', () => {
  assert.deepEqual(session.problems, []);
});
