// Apparitions (FX-40), a page prototype: its own checks, beside those every prototype gets (prototype.test.mjs: unchanged
// at intensity 0, the same twice, and the test video at intensity 1 under the flash limit).
//   - The count: over three minutes of the schedule, for four seeds and five values of `busy`, with every kind at 1, the
//     things on screen are never more than `capOf(busy)` (1 to 5); at `busy` 1 there is never none and the busiest
//     moment has 4 or 5. With one kind alone the cap holds as well.
//   - The place: every thing's centre lies where the coarse light is under the frame's median, on the darkest test
//     picture (`sensorium synth chart`) and on the test video's frame 60, each held still and drawn for 40 seconds at 6
//     frames a second with every kind at 1, `dark` at 0 (the loosest it allows). The coarse light is worked out here on
//     its own, from the picture: the linear luminance blurred by a Gaussian of a twentieth of the height. The drawn count
//     never passes the cap there either.
//   - The camera (FX-45): on a window of the forest moving by (12, 5) a frame (web/tests/followtools.mjs), with only
//     figures on and `dark` 0, a figure on screen for all twelve frames is drawn at its place moved with the scene: its
//     entry of `seen.placed` less the scene's place stays within 2 pixels. On a still picture every place stays where it
//     was found. With every kind at 0 the effect is off and still feeds its follow each frame (`observe`).
//   - Round 2 of FX-45: a thing is measured from the middle it is drawn at (`middleOf`, an insect's along its dart). On a
//     window that moves until a followed figure's middle is further outside the frame than its size, the figure is not
//     in `seen.placed`; on the window moving back the same `key` is there again within 2 pixels of where the scene puts it.
//   - DR-11: a figure on a dark mottle (levels 6 to 14) has a pale rim, pixels 8 levels lighter, 12 levels over its body;
//     on a lit mottle (100 to 160) nothing is lighter and nothing outside its box changes.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, rgbToRgba, tempFolder } from './support.mjs';
import { ready } from './pagetools.mjs';
import { installForest } from './followtools.mjs';
import { Schedule, onScreen, capOf, KINDS, eventOf, sizeOf, poseOf, middleOf, STREAMS, movesOf, postureOf, walkOf, scuttleOf, footOf, shownOf, envelope } from '../effects/apparitions.js';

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

/** The linear luminance of RGBA bytes, blurred by a Gaussian of `sigma` pixels (mirrored at the edges). */
function coarse(data, width, height, sigma) {
  const lin = new Float64Array(256);
  for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
  const lum = new Float64Array(width * height);
  for (let k = 0; k < width * height; k++) lum[k] = 0.2126 * lin[data[4 * k]] + 0.7152 * lin[data[4 * k + 1]] + 0.0722 * lin[data[4 * k + 2]];
  const radius = Math.ceil(3 * sigma);
  const weights = [];
  for (let o = -radius; o <= radius; o++) weights.push(Math.exp(-0.5 * (o / sigma) ** 2));
  const total = weights.reduce((a, b) => a + b, 0);
  const mirror = (i, n) => { while (i < 0 || i >= n) i = i < 0 ? -i - 1 : 2 * n - i - 1; return i; };
  const across = new Float64Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let sum = 0;
    for (let o = -radius; o <= radius; o++) sum += weights[o + radius] * lum[y * width + mirror(x + o, width)];
    across[y * width + x] = sum / total;
  }
  const out = new Float64Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let sum = 0;
    for (let o = -radius; o <= radius; o++) sum += weights[o + radius] * across[mirror(y + o, height) * width + x];
    out[y * width + x] = sum / total;
  }
  return out;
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
    const light = coarse(got.data, got.width, got.height, 0.05 * got.height);
    const median = Float64Array.from(light).sort()[Math.floor(light.length / 2)];
    const kinds = new Set(got.places.map((p) => p.kind));
    console.log(`# ${label}: ${got.places.length} places (${[...kinds].join(', ')}), at most ${got.most} on a frame`);
    assert.ok(got.places.length >= 10, `only ${got.places.length} places were found`);
    assert.equal(kinds.size, 4, 'every kind was placed');
    assert.ok(got.most <= capOf(ALL.busy));
    for (const p of got.places) {
      const x = Math.min(got.width - 1, Math.max(0, Math.round(p.x)));
      const y = Math.min(got.height - 1, Math.max(0, Math.round(p.y)));
      const here = light[y * got.width + x];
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
 *  height): the pixels whose light (sRGB levels) rose by 8 or more, the mean light of the output's lightened and darkened
 *  pixels, any channel lighter anywhere, and any pixel changed outside the box. */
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
      let risen = 0, lighter = 0, outsideChanged = 0;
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
          if (b - a >= 1) { upSum += b; up += 1; }
          else if (b - a <= -1) { downSum += b; down += 1; }
        }
      }
      return { seed, t: moment.t, risen, lighter, outsideChanged, up, down, upMean: up ? upSum / up : null, downMean: down ? downSum / down : null };
    }
    return null;
  }, { lo, hi, seeds });
}

const RIM_SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

test('a figure on dark ground (a mottle of levels 6 to 14) has a pale rim: pixels 8 levels lighter, 12 levels over its body', async () => {
  const got = await rimOn(session.page, { lo: 6, hi: 14, seeds: RIM_SEEDS });
  assert.ok(got, 'no seed had a figure fully shown');
  console.log(`# seed ${got.seed} at ${got.t} s: ${got.risen} pixels 8 levels lighter; ${got.up} lightened at a mean of ${got.upMean?.toFixed(1)}, ${got.down} darkened at a mean of ${got.downMean?.toFixed(1)}`);
  assert.ok(got.risen > 0, 'no pixel in the figure\'s box is 8 levels lighter than the input');
  // 20 until 2026-12-07, when RIM_LIGHT was halved to 0.01 (it measured 14.2 there); with no rim it is far under.
  assert.ok(got.upMean - got.downMean >= 12, `the lightened pixels are ${(got.upMean - got.downMean).toFixed(1)} levels over the darkened ones`);
});

test('a figure on lit ground (a mottle of levels 100 to 160) has no rim: nothing is lighter, and outside its box the output is the input', async () => {
  const got = await rimOn(session.page, { lo: 100, hi: 160, seeds: RIM_SEEDS });
  assert.ok(got, 'no seed had a figure fully shown');
  console.log(`# seed ${got.seed} at ${got.t} s: ${got.lighter} pixels lighter, ${got.down} darkened, ${got.outsideChanged} changed outside the box`);
  assert.ok(got.down > 100, `only ${got.down} pixels were darkened: the figure was not drawn`);
  assert.equal(got.lighter, 0, `${got.lighter} pixels are lighter than the input`);
  assert.equal(got.outsideChanged, 0, `${got.outsideChanged} pixels changed outside the figure's box`);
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

test('FX-53: with stir, cross and scuttle at 0, or left out, every pose is as before', () => {
  const place = { x: 300, y: 280 };
  const zero = { stir: 0, cross: 0, scuttle: 0, found: { ...place } };
  let count = 0;
  for (const seed of [0, 1, 7, 12345]) {
    for (const kind of KINDS) {
      for (let n = 0; n < 200; n++) {
        const e = eventAt(seed, kind, n, 3);
        for (let i = 0; i < 20; i++) {
          const t = e.start + ((i + 0.5) / 20) * (e.end - e.start);
          const want = poseBefore(e, place, t, H);
          assert.deepEqual(pick(poseOf(e, place, t, H, W, zero)), want, `${kind} ${seed} ${n} at ${t}`);
          assert.deepEqual(pick(poseOf(e, place, t, H)), want);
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
          const [thigh, knee] = pose.stride.slice(2 * leg, 2 * leg + 2);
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

test('FX-53: stir: at 1 every beat that fits moves, at 0.5 about half, at 0 none, and each of the four movements occurs', () => {
  const fits = (b, e) => (b.kind === 'glide' ? b.start + b.rise : b.end) <= e.end - e.fout;
  const kinds = new Set();
  const tally = { 1: [0, 0], 0.5: [0, 0], 0: [0, 0] };
  for (let n = 0; n < 200; n++) {
    const e = eventAt(5, 'figures', n);
    for (const stir of [1, 0.5, 0]) {
      for (const b of movesOf(e, stir)) {
        assert.ok(b.end - b.start >= 2 - 1e-9 && b.end - b.start <= 4 + 1e-9);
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
  assert.deepEqual([...kinds].sort(), ['arm', 'glide', 'head', 'lean']);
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
    const values = { figures: 0, walkers: 0, spiders: 0, insects: 0, busy: 0, blur: 0.004, dark: 0, stir: 0, cross: 0, scuttle: 0, [kind]: 1, ...first };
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
    const base = { figures: 0, walkers: 0, spiders: 1, insects: 0, busy: 0, blur: 0.004, dark: 0, stir: 0, cross: 0 };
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

test('no console errors or failed requests while the apparitions were drawn', () => {
  assert.deepEqual(session.problems, []);
});
