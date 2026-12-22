// `swarm` (FX-79) and `apparitions`' `against`, page prototypes, so nothing holds them to the Python; these hold them to what
// they say of themselves.
//   1. at `amount` 0 the picture is the input, at 1 there are more than a hundred insects on a wall, at 0.5 fewer;
//   2. a frame is the same reached at once or after others, and no insect jumps from one frame to the next;
//   3. a pour comes from the dark place of a pale wall, and no insect walks into a sky;
//   4. each insect listed is there in the picture, dark on a pale wall, and seen on dark ground by its sheen;
//   5. they move, turn and grow with the scene when the camera moves, to the pixel, and a picture twice the size has them in the
//      same places;
//   6. a figure placed by `against` stands with its feet on darker ground and its upper half before something lighter, smaller the
//      higher its feet are; where nothing is lighter behind, there is no such place;
//   7. the deliriant draft uses both, and at intensity 0 is the input;
//   8. in the thick of a pour no insect is cut: at the draft's size and at the largest, each has its head, waist and tail;
//   9. on the page `against` sets where a figure stands and how tall it is: before the one window of a dark room, the smaller
//      the higher its feet are, and at 0 in the dark.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch, serve, openPage } from './support.mjs';
import { ready, samePixels, pageRender, pictureArgs } from './pagetools.mjs';
import { standAgainst, eventOf, BEHIND } from '../effects/apparitions.js';

const DRAFT = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/deliriants-draft.json'), 'utf8'));

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** A picture made here from `level(x, y)`, both 0 to 1, grey. */
function made(width, height, level) {
  const rgb = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) rgb.fill(Math.round(level((x + 0.5) / width, (y + 0.5) / height)), 3 * (y * width + x), 3 * (y * width + x) + 3);
  return { width, height, rgb };
}
/** A pale wall with one dark round place at 0.7, 0.6. */
const spot = (x, y) => (Math.hypot((x - 0.7) * (16 / 9), y - 0.6) < 0.12 ? 12 : 190);
const WALL = made(640, 360, spot);

/** The swarm alone with `values` over its defaults, one after another at each of `times`, the last with its picture; `moved` as the page's follow says it. */
function draw(picture, values, times = [3], moved = []) {
  return session.page.evaluate(async ({ picture, values, times, moved }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = await import('./effects/swarm.js');
    const gpu = createGpu(document.createElement('canvas'));
    const effect = module.default.create(gpu, { seed: 1 });
    const { width, height } = picture;
    const input = gpu.create(width, height, 'rgba8');
    gpu.upload(input, width, height, Uint8Array.from(atob(picture.base64), (c) => c.charCodeAt(0)));
    const output = gpu.create(width, height, 'rgba8');
    const given = { ...Object.fromEntries(module.default.params.map((p) => [p.name, p.default])), ...values };
    return times.map((seconds, i) => {
      effect.apply({ input, output, values: given, info: { seconds, repeat: 0, moved: moved[i] }, width, height });
      return { width, height, drawn: module.seen.drawn, nests: module.seen.nests, rgb: i === times.length - 1 ? Array.from(gpu.readback(output)).filter((_, k) => k % 4 !== 3) : null };
    });
  }, { picture: pictureArgs(picture), values, times, moved });
}
const levelAt = ({ width, height, rgb }, x, y) => rgb[3 * (Math.min(Math.max(Math.floor(y), 0), height - 1) * width + Math.min(Math.max(Math.floor(x), 0), width - 1))];
const nameOf = (d) => `${d.g} ${d.n} ${d.i}`;

test('1. none at amount 0, more than a hundred on a wall at 1, fewer at a half', async () => {
  const [none] = await draw(WALL, { amount: 0 });
  assert.equal(none.drawn.length, 0);
  samePixels({ ...none, rgb: Uint8Array.from(none.rgb) }, WALL);
  const [all] = await draw(WALL, { amount: 1 });
  const [some] = await draw(WALL, { amount: 0.5 });
  assert.ok(all.drawn.length > 100, `${all.drawn.length} insects`);
  assert.ok(some.drawn.length > 20 && some.drawn.length < 0.7 * all.drawn.length, `${some.drawn.length} at a half of ${all.drawn.length}`);
});

test('2. a frame is the same reached at once or after others, and nothing jumps', async () => {
  const times = Array.from({ length: 49 }, (_, i) => 6 + i / 24);
  const run = await draw(WALL, { amount: 1 }, times);
  const [straight] = await draw(WALL, { amount: 1 }, [8]);
  assert.deepEqual(run.at(-1).rgb, straight.rgb);
  // The fastest runs at 0.09 * 1.45 heights a second, and the file's waver adds to it: under twice that.
  let far = 0;
  for (let i = 1; i < run.length; i++) {
    const before = new Map(run[i - 1].drawn.map((d) => [nameOf(d), d]));
    for (const d of run[i].drawn) if (before.has(nameOf(d))) far = Math.max(far, Math.hypot(d.x - before.get(nameOf(d)).x, d.y - before.get(nameOf(d)).y));
  }
  assert.ok(far > 0.5 && far < (2 * 0.09 * 1.45 * 360) / 24, `the longest step is ${far} pixels`);
});

test('3. a pour comes from a dark place, and none walks into a sky', async () => {
  const pours = await draw(WALL, { amount: 1 }, [1, 20, 41, 63, 87]);
  for (const { nests } of pours) for (const { x, y } of nests) assert.ok(Math.hypot(x - 0.7 * 640, y - 0.6 * 360) < 0.2 * 360, `a nest at ${x}, ${y}`);
  // A dark ground under a pale sky, the line between them at 0.45.
  const land = made(640, 360, (x, y) => (y < 0.45 ? 215 : 60 + 25 * Math.sin(90 * x) * Math.sin(70 * y)));
  let count = 0;
  for (const { drawn } of await draw(land, { amount: 1 }, [3, 12, 25, 40])) for (const d of drawn) {
    count += 1;
    assert.ok(d.y > 0.38 * 360, `an insect at ${d.x}, ${d.y}, in the sky`);
  }
  assert.ok(count > 200, `${count} insects in four frames`);
});

test('4. each insect listed is in the picture: dark on a pale wall, and seen on dark ground', async () => {
  const [wall] = await draw(made(640, 360, spot), { amount: 1, size: 0.03 }, [5]);
  const whole = wall.drawn.filter((d) => d.share > 0.95 && d.x > 4 && d.x < 636 && d.y > 4 && d.y < 356 && Math.hypot(d.x - 448, d.y - 216) > 52);
  assert.ok(whole.length > 60, `${whole.length} whole insects`);
  for (const d of whole) {
    // The darkest pixel within 2 of its middle: the smallest are 6 pixels long, and have a sheen.
    let level = 255;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) level = Math.min(level, levelAt(wall, d.x + x, d.y + y));
    assert.ok(level < 150, `at ${d.x}, ${d.y} the wall's 190 is ${level}`);
  }
  const night = made(640, 360, (x, y) => (Math.hypot((x - 0.7) * (16 / 9), y - 0.6) < 0.1 ? 4 : 40));
  const [dark] = await draw(night, { amount: 1, size: 0.03 }, [5]);
  let lighter = 0;
  let darker = 0;
  dark.rgb.forEach((v, i) => { if (i % 3 === 0) { const was = night.rgb[i]; if (v > was + 4) lighter += 1; if (v < was - 8) darker += 1; } });
  assert.ok(lighter > 150 && darker > 1500, `${lighter} pixels lighter, ${darker} darker`);
});

test('5. they go with the scene when the camera moves, and a larger picture has them in the same places', async () => {
  const still = { x: 0, y: 0, turn: 0, zoom: 1 };
  const [, stayed] = await draw(WALL, { amount: 1 }, [4, 4.5], [still, still]);
  const [, went] = await draw(WALL, { amount: 1 }, [4, 4.5], [still, { x: 24, y: -10, turn: 0, zoom: 1 }]);
  const where = new Map(stayed.drawn.map((d) => [nameOf(d), d]));
  let both = 0;
  for (const d of went.drawn) {
    const was = where.get(nameOf(d));
    if (!was) continue;
    both += 1;
    assert.ok(Math.abs(d.x - was.x - 24) < 1e-6 && Math.abs(d.y - was.y + 10) < 1e-6);
  }
  assert.ok(both > 80, `${both} in both`);
  // A camera that rolls and comes nearer: every place turns and grows about the frame's middle and is then shifted, worked out
  // here on its own, and the insect turns and grows with its place.
  const roll = { x: 24, y: -10, turn: 0.4, zoom: 1.3 };
  const [, rolled] = await draw(WALL, { amount: 1 }, [4, 4.5], [still, roll]);
  let again = 0;
  for (const d of rolled.drawn) {
    const was = where.get(nameOf(d));
    if (!was) continue;
    again += 1;
    const [u, v] = [was.x - 320, was.y - 180];
    const x = 320 + 1.3 * (Math.cos(0.4) * u - Math.sin(0.4) * v) + 24;
    const y = 180 + 1.3 * (Math.sin(0.4) * u + Math.cos(0.4) * v) - 10;
    assert.ok(Math.hypot(d.x - x, d.y - y) < 1e-6, `at ${d.x}, ${d.y} in place of ${x}, ${y}`);
    assert.ok(Math.abs(d.angle - was.angle - 0.4) < 1e-9 && Math.abs(d.size - 1.3 * was.size) < 1e-9, 'it turns and grows as its place does');
  }
  assert.ok(again > 50, `${again} in both once the camera rolled`);
  const [large] = await draw(made(1280, 720, spot), { amount: 1 }, [4.5]);
  const [small] = await draw(WALL, { amount: 1 }, [4.5]);
  const twice = new Map(large.drawn.map((d) => [nameOf(d), d]));
  const near = small.drawn.filter((d) => twice.has(nameOf(d)) && Math.hypot(twice.get(nameOf(d)).x / 2 - d.x, twice.get(nameOf(d)).y / 2 - d.y) < 4).length;
  assert.ok(near > 0.8 * small.drawn.length, `${near} of ${small.drawn.length} in the same place`);
});

test('6. a figure placed by `against` has darker ground at its feet and something lighter behind it', () => {
  const grid = (light) => {
    const [w, h, step] = [64, 36, 10];
    return { w, h, step, lum: Float64Array.from({ length: w * h }, (_, i) => light((i % w) / w, Math.floor(i / w) / h)) };
  };
  const skyline = grid((x, y) => (y < 0.5 ? 0.7 : 0.05));
  let placed = 0;
  for (let n = 0; n < 40; n++) {
    const event = eventOf(3, 0, n);
    const place = standAgainst(event, skyline, 640, 360, [], 3);
    if (!place) continue;
    placed += 1;
    const size = (0.26 + 0.29 * event.look[1]) * place.far * 360;
    const [feet, head] = [place.y + size / 2, place.y - size / 2];
    assert.ok(feet > 0.45 * 360 && head < 0.45 * 360, `feet at ${feet}, head at ${head}, the skyline at 180`);
    assert.ok(place.limit >= BEHIND * place.light && place.far >= 0.3 && place.far <= 1);
    assert.ok(Math.abs(place.far - Math.min(Math.max((feet / 360 - 0.12) / 0.75, 0.3), 1)) < 1e-9, 'the higher its feet, the smaller it is');
  }
  assert.ok(placed > 30, `${placed} of 40 found a place`);
  assert.equal(standAgainst(eventOf(3, 0, 1), grid(() => 0.3), 640, 360, [], 3), null, 'nothing is lighter behind on a plain wall');
});

test('7. the deliriant draft uses both, and at intensity 0 is the input', async () => {
  const use = (name) => DRAFT.effects.find((e) => e.effect === name)?.params;
  assert.ok(use('swarm')?.amount && use('apparitions')?.against);
  samePixels(await pageRender(session.page, WALL, DRAFT, 0, undefined, { seconds: 7 }), WALL);
});

for (const [size, name] of [[0.02, 'the draft\'s size'], [0.06, 'the largest']]) test(`8. in the thick of a pour no insect is cut, at ${name}`, async () => {
  assert.deepEqual(DRAFT.effects.find((e) => e.effect === 'swarm').params.size, [[0, 0.02]]);
  // 80 frames over 40 seconds, for three seeds, on a pale wall of 1280 by 720 with one grey place. Along the middle of a whole
  // insect, from head to tail, no point is nearly as light as the wall: one cut off along a line has points that are.
  const found = await session.page.evaluate(async (size) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { default: module, seen } = await import('./effects/swarm.js');
    const gpu = createGpu(document.createElement('canvas'));
    const [width, height] = [1280, 720];
    const wall = (x, y) => (Math.hypot(x + 0.5 - 0.7 * width, y + 0.5 - 0.6 * height) < 0.12 * height ? 110 : 200);
    const bytes = new Uint8Array(width * height * 4).fill(255);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) bytes.fill(wall(x, y), 4 * (y * width + x), 4 * (y * width + x) + 3);
    const input = gpu.create(width, height, 'rgba8');
    gpu.upload(input, width, height, bytes);
    const output = gpu.create(width, height, 'rgba8');
    const values = { ...Object.fromEntries(module.params.map((p) => [p.name, p.default])), amount: 1, size, shine: 0 };
    const out = { whole: 0, cut: 0, lightest: 0 };
    for (const seed of [1, 2, 3]) {
      const effect = module.create(gpu, { seed });
      for (let f = 0; f < 80; f++) {
        effect.apply({ input, output, values, info: { seconds: 0.5 + f / 2, repeat: false }, width, height });
        const drawn = gpu.readback(output);
        for (const d of seen.drawn) {
          if (d.share < 0.99 || d.x < 30 || d.y < 30 || d.x > width - 30 || d.y > height - 30) continue;
          let light = 0;
          for (const along of [-0.35, -0.25, -0.15, 0.05, 0.1, 0.15, 0.34, 0.38]) {
            const x = Math.floor(d.x + along * d.size * Math.cos(d.angle)), y = Math.floor(d.y + along * d.size * Math.sin(d.angle));
            light = Math.max(light, drawn[4 * (y * width + x)] / wall(x, y));
          }
          out.whole += 1;
          if (light > 0.75) out.cut += 1;
          out.lightest = Math.max(out.lightest, light);
        }
      }
      effect.dispose();
    }
    return out;
  }, size);
  console.log(`size ${size}: ${found.cut} of ${found.whole} cut, the lightest point ${found.lightest.toFixed(2)} of the wall's level`);
  assert.ok(found.whole > 50000, `${found.whole} insects looked at`);
  assert.equal(found.cut, 0, `${found.cut} of ${found.whole} insects are cut`);
});

test('9. on the page `against` stands figures before the one window of a dark room, their height by where their feet are', async () => {
  // A dark room, darker to the right, with one window high in its left half.
  const room = made(640, 360, (x, y) => (x > 0.2 && x < 0.45 && y > 0.1 && y < 0.42 ? 190 : 80 - 40 * x));
  /** Standing figures alone, one at a time: at each second one is wholly there, its place as the effect says it and the box of what it darkened. */
  const figures = (against) => session.page.evaluate(async ({ picture, against }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { default: module, seen } = await import('./effects/apparitions.js');
    const gpu = createGpu(document.createElement('canvas'));
    const { width, height } = picture;
    const bytes = Uint8Array.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const input = gpu.create(width, height, 'rgba8');
    gpu.upload(input, width, height, bytes);
    const output = gpu.create(width, height, 'rgba8');
    const values = { ...Object.fromEntries(module.params.map((p) => [p.name, p.default])), figures: 1, busy: 0, blur: 0, against };
    const effect = module.create(gpu, { seed: 3 });
    const out = [];
    for (let seconds = 0; seconds < 120; seconds += 0.5) {
      effect.apply({ input, output, values, info: { seconds, repeat: false }, width, height });
      if (seen.placed.length !== 1) continue;
      const drawn = gpu.readback(output);
      const box = { left: width, right: -1, top: height, bottom: -1 };
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const i = 4 * (y * width + x);
        if (drawn[i] > 0.9 * bytes[i]) continue;
        Object.assign(box, { left: Math.min(box.left, x), right: Math.max(box.right, x + 1), top: Math.min(box.top, y), bottom: Math.max(box.bottom, y + 1) });
      }
      if (box.right > 0) out.push({ key: seen.placed[0].key, seconds, ...box });
    }
    effect.dispose();
    return out;
  }, { picture: pictureArgs(room), against });
  /** Of each figure the frame that shows most of it: the middle of its box, its feet and its height, in parts of the frame, and its own height. */
  const each = (frames) => [...frames.reduce((map, f) => (map.has(f.key) && map.get(f.key).bottom - map.get(f.key).top >= f.bottom - f.top ? map : map.set(f.key, f)), new Map()).values()]
    .map((f) => ({ x: (f.left + f.right) / 2 / 640, feet: f.bottom / 360, tall: (f.bottom - f.top) / 360, own: 0.26 + 0.29 * eventOf(3, ...f.key.split(' ').map(Number)).look[1] }));
  const [before, dark, some] = [each(await figures(1)), each(await figures(0)), each(await figures(0.5))];
  assert.ok(before.length > 20 && dark.length > 20 && some.length > 20, `${before.length}, ${dark.length} and ${some.length} figures`);
  const places = (list) => JSON.stringify(list);
  // A figure is seen from a little under its head to its feet: 0.84 to 0.92 of its height before the window, 0.79 to 0.84 in the dark.
  // The window's sill is at 0.42, and the light the effect reads is blurred a little past it.
  const byTheWindow = ({ x, feet, tall, own }) => {
    const far = Math.min(Math.max((feet - 0.12) / 0.75, 0.3), 1);
    return x > 0.2 && x < 0.45 && feet > 0.42 && feet < 0.65 && feet - tall < 0.45 && Math.abs(tall / (own * far) - 0.88) < 0.08;
  };
  const inTheDark = ({ x, feet, tall, own }) => x > 0.6 && feet > 0.58 && Math.abs(tall / own - 0.82) < 0.05;
  assert.deepEqual(before.filter((f) => !byTheWindow(f)), [], `with against 1: ${places(before)}`);
  assert.deepEqual(dark.filter((f) => !inTheDark(f)), [], `with against 0: ${places(dark)}`);
  const share = some.filter(byTheWindow).length / some.length;
  assert.ok(some.every((f) => byTheWindow(f) || inTheDark(f)) && share > 0.25 && share < 0.75, `with against 0.5 ${share} stand by the window: ${places(some)}`);
});

test('no console errors or failed requests while the swarm was drawn', () => {
  assert.deepEqual(session.problems, []);
});
