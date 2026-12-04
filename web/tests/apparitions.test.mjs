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
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, rgbToRgba, tempFolder } from './support.mjs';
import { ready } from './pagetools.mjs';
import { installForest } from './followtools.mjs';
import { Schedule, onScreen, capOf, KINDS, eventOf, sizeOf, poseOf, middleOf, STREAMS } from '../effects/apparitions.js';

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

test('no console errors or failed requests while the apparitions were drawn', () => {
  assert.deepEqual(session.problems, []);
});
