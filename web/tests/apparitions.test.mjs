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
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, rgbToRgba, tempFolder } from './support.mjs';
import { ready } from './pagetools.mjs';
import { Schedule, onScreen, capOf, KINDS } from '../effects/apparitions.js';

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

test('no console errors or failed requests while the apparitions were drawn', () => {
  assert.deepEqual(session.problems, []);
});
