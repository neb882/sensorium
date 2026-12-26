// `adrift` (FX-96): the scene hangs far off in an endless dark that the viewer floats in. A page prototype, so nothing holds it
// to the Python; these hold it to what it says of itself.
//   1. at distance 0 the picture is the input byte for byte, and the first of the distance changes little; the first of the dark is
//      as deep in one corner as in another (FX-110);
//   2. frames asked for in any order are the same frames, and another seed draws another dark;
//   3. where nothing is, the dark is below 0.02 of linear light, and with clouds it is never above 0.055, and somewhere in the frame
//      a cloud reaches 0.02 at every moment of every version;
//   4. the scene is drawn at the size the order gives, measured between marks in the drawn picture, and it turns: the marks lie
//      where a plane turned by `hangs` puts them, by up to 25 degrees in depth and 15 in the frame;
//   5. no outline of the scene is drawn: along its edges and at its corners a white scene has gone dark; and yet at 0.9 four
//      fifths of its width and of its height can be made out, over versions and time, the shapes and clouds with it;
//   6. two to four great shapes are there at a time, none begins within 3 seconds of another, each takes 4 seconds or more to
//      come and to go, and in the drawn picture none appears at once, and they move; a pillar's side toward the scene is lit,
//      the side turned away is darker than what is behind it, and one shape more is there at the top of `distance`;
//   7. over 60 seconds at 12 frames a second no step between frames is more than twice the median of those round it, the
//      scene's middle stays within 0.2 of the height of the frame's, the scene is always seen, and no moment comes again;
//   8. portrait, square, 4 to 1 and one pixel draw;
//  15. a shape's unlit side keeps at least three tenths of the light of the clouds behind it, and a slab's corners are rounded;
//  10. to 13. each part of the picture is seen in it: the torn opening and its width, the clouds' banks, fields and hues, the
//      scene's blurred edge, its light on the mist, its averaging and the dither, the shapes before and behind it, a tall frame;
//   9. the ketamine draft takes the hall in version 0 and this place in about a third of the versions, and draws the one it took;
//      at intensity 0 both are the input.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { WEB, launch, serve, openPage } from './support.mjs';
import { ready, samePixels, differentPixels, compare, pageRender, pictureArgs, rgbaToRgb } from './pagetools.mjs';
import { versionedWith } from '../lib/profile.js';
import { hangs, axes, shown, shapeOf, shapesAt, bankAt, huesOf, PERIODS, CLOSES } from '../effects/adrift.js';

const DRAFT = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles/ketamine-draft.json'), 'utf8'));
const DRIFT = DRAFT.effects.find((use) => use.effect === 'adrift').params.drift[0][1];
const CREASE = 0.18; // the sharpest bend a face may have, of the brightest light on the line; the creases of round 2 gave 0.25 to 0.34
const EMPTY = { clouds: 0, shapes: 0 };

let site, browser, session, entries;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  entries = await session.page.evaluate(() => window.sensorium.effects);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** A picture made here from `colour(x, y)`, both 0 to 1, in levels. */
function made(width, height, colour) {
  const rgb = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) colour((x + 0.5) / width, (y + 0.5) / height).forEach((v, c) => { rgb[3 * (y * width + x) + c] = Math.round(v); });
  return { width, height, rgb };
}
const striped = (width, height) => made(width, height, (x, y) => [250, 160, 90].map((v) => v * (0.5 + 0.5 * y) * (Math.floor(x * 8) % 2 ? 1 : 0.55)));
const SCENE = striped(192, 108);
const WHITE = made(320, 180, () => [255, 255, 255]);
const WIDE_WHITE = made(640, 360, () => [255, 255, 255]);

/** `adrift` alone, one picture for each of `list` ({ values, seconds }), by one instance of the effect. */
async function drawn(picture, list, seed = 1) {
  const out = await session.page.evaluate(async ({ picture, list, seed }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/adrift.js')).default;
    window.oneGpu ??= createGpu(document.createElement('canvas')); // one for the file: its shaders take a second to compile
    const gpu = window.oneGpu;
    const { width, height } = picture;
    const effect = module.create(gpu, { width, height, seed });
    const input = gpu.acquire(width, height, 'rgba8');
    gpu.upload(input, width, height, Uint8Array.from(atob(picture.base64), (c) => c.charCodeAt(0)));
    const output = gpu.acquire(width, height, 'rgba8');
    const defaults = Object.fromEntries(module.params.map((p) => [p.name, p.default]));
    const drawings = list.map(({ values, seconds }) => {
      effect.apply({ input, output, values: { ...defaults, ...values }, info: { seconds }, width, height });
      const rgba = gpu.readback(output);
      let text = '';
      for (let i = 0; i < rgba.length; i += 8192) text += String.fromCharCode(...rgba.subarray(i, i + 8192));
      return btoa(text);
    });
    effect.dispose();
    gpu.release(input);
    gpu.release(output);
    return drawings;
  }, { picture: pictureArgs(picture), list, seed });
  return out.map((text) => ({ width: picture.width, height: picture.height, rgb: rgbaToRgb(Buffer.from(text, 'base64')) }));
}
const linear = (v) => (v > 10.3 ? ((v / 255 + 0.055) / 1.055) ** 2.4 : v / 255 / 12.92);
const range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));

test('1. distance 0 is the input byte for byte, and the first of the distance changes little', async () => {
  const [none, least] = await drawn(SCENE, [{ values: { distance: 0 }, seconds: 7 }, { values: { distance: 0.01 }, seconds: 7 }]);
  samePixels(none, SCENE);
  assert.ok(compare(least, SCENE).max <= 1, `a hundredth of the distance moved a level by ${compare(least, SCENE).max}`);
});

test('1. the first of the dark comes in from all four corners alike, and is torn only as it closes', async () => {
  const flat = made(192, 108, () => [128, 128, 128]), was = linear(128);
  const spreads = [], DIMMED = 0.75;   // the part of its light that no corner may have left at 0.2
  let deepest = 0;
  for (const seed of range(8, (i) => i + 1)) {
    const [first, further] = (await drawn(flat, [0.1, 0.2].map((distance) => ({ values: { distance }, seconds: 15 })), seed)).map(({ rgb }) => [[0, 0], [174, 0], [0, 90], [174, 90]].map(([x0, y0]) => range(18 * 18, (i) => linear(rgb[3 * ((y0 + Math.floor(i / 18)) * 192 + x0 + (i % 18)) + 1]) / was).reduce((a, b) => a + b, 0) / 324));
    assert.ok(Math.max(...further) < DIMMED, `seed ${seed}: a corner is still without the dark at 0.2: ${further}`);
    deepest = Math.max(deepest, ...further);
    spreads.push(Math.max(...first) - Math.min(...first));
  }
  console.log(`over 8 seeds the light left in the four corners differs by up to ${Math.max(...spreads).toFixed(3)} at 0.1, and at 0.2 no corner has more than ${deepest.toFixed(3)} left`);
  // 0.044 with the tear growing by the square of how far the dark has come in, about 0.1 by that alone, and 0.41 with the whole tear.
  assert.ok(Math.max(...spreads) < 0.075, `one corner is darker than another by up to ${Math.max(...spreads)} of the light: ${spreads}`);
});

test('2. the same second gives the same bytes in any order, and another seed another dark', async () => {
  const at = (seconds) => ({ values: { distance: 0.9 }, seconds });
  const times = [3, 40, 11.5, 3600];
  const there = await drawn(SCENE, times.map(at));
  const back = (await drawn(SCENE, [...times].reverse().map(at))).reverse();
  times.forEach((t, i) => samePixels(there[i], back[i], `second ${t} differs with the order`));
  differentPixels(there[0], (await drawn(SCENE, [at(3)], 2))[0]);
});

test('3. where nothing is the dark is nearly black, and the clouds stay dim', async () => {
  // The frame's outer tenth, which the scene and the light about it do not reach.
  const outer = ({ width, height, rgb }) => {
    let most = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (Math.min(x / width, 1 - x / width, y / height, 1 - y / height) < 0.1) for (let c = 0; c < 3; c++) most = Math.max(most, linear(rgb[3 * (y * width + x) + c]));
    return most;
  };
  let brightest = 0;
  for (const seed of range(8, (i) => i + 1)) {
    const [bare, cloudy] = await drawn(WHITE, [{ values: { distance: 1, ...EMPTY }, seconds: 10 * seed }, { values: { distance: 1, shapes: 0 }, seconds: 10 * seed }], seed);
    assert.ok(outer(bare) < 0.02, `seed ${seed}: ${outer(bare)} where nothing is`);
    assert.ok(outer(cloudy) < 0.055, `seed ${seed}: a cloud of ${outer(cloudy)}`);
    brightest = Math.max(brightest, outer(cloudy));
  }
  assert.ok(brightest > 0.02, `the clouds are seen: ${brightest}`);
});

/** Marks on a dark scene, in parts of its width and height from its middle: red to the left, green to the right, blue above. */
const MARKS = [[-0.24, 0], [0.24, 0], [0, -0.24]];
const MARKED = made(640, 360, (x, y) => { const c = [0, 0, 0]; MARKS.forEach(([u, v], i) => { if (Math.hypot((x - 0.5 - u) * (16 / 9), y - 0.5 - v) < 0.045) c[i] = 255; }); return c; });
/** The middle of each mark in a drawn picture, in frame heights from the frame's middle, up above 0. */
const found = ({ width, height, rgb }) => MARKS.map((_, c) => {
  let [n, sx, sy] = [0, 0, 0];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const i = 3 * (y * width + x), v = rgb[i + c]; if (v > 90 && v > 2 * rgb[i + ((c + 1) % 3)] && v > 2 * rgb[i + ((c + 2) % 3)]) { const w = linear(v); n += w; sx += w * (x + 0.5); sy += w * (y + 0.5); } }
  assert.ok(n > 0, `mark ${c} is not seen`);
  return [(sx / n - width / 2) / height, (height / 2 - sy / n) / height];
});

test('3. a dim cloud is somewhere in the frame at every moment of every version', async () => {
  let least = Infinity;
  for (const seed of range(10, (i) => 7 * i + 1)) {
    const times = range(8, (i) => 3 + 47 * i);
    const both = await drawn(SCENE, times.flatMap((seconds) => [1, 0].map((clouds) => ({ values: { distance: 0.9, drift: DRIFT, clouds }, seconds }))), seed);
    times.forEach((t, i) => {
      const [on, off] = [both[2 * i].rgb, both[2 * i + 1].rgb];
      let most = 0;
      for (let k = 0; k < on.length; k++) most = Math.max(most, linear(on[k]) - linear(off[k]));
      assert.ok(most >= 0.019, `seed ${seed}, second ${t}: no cloud is brighter than ${most}`);
      least = Math.min(least, most);
    });
  }
  console.log(`the brightest cloud, over 10 versions and 6 minutes, is never below ${least.toFixed(4)}`);
});

test('4. the scene has the size the order gives, and turns as `hangs` says', async () => {
  for (const [distance, size] of [[CLOSES, 1], [0.72, 0.573], [0.9, 0.365], [1, 0.25]]) {
    assert.ok(Math.abs(shown(distance) - size) < 0.001);
    const [left, right] = found((await drawn(MARKED, [{ values: { distance, drift: 0, ...EMPTY }, seconds: 5 }]))[0]);
    const is = Math.hypot(right[0] - left[0], right[1] - left[1]) / (0.48 * (16 / 9));
    assert.ok(Math.abs(is - size) < 0.02, `at ${distance} the scene is ${is} of its size, not ${size}`);
  }
  const times = range(12, (i) => 7 * i);
  const pictures = await drawn(MARKED, times.map((seconds) => ({ values: { distance: 0.9, drift: 1, ...EMPTY }, seconds })));
  const rolls = [];
  const narrow = [];
  pictures.forEach((picture, i) => {
    const hung = hangs(0.9, 1, times[i], 1), [across, up] = axes(hung);
    const marks = found(picture);
    MARKS.forEach(([u, v], k) => {
      const [x, y, z] = range(3, (j) => ([...hung.at, 1.5][j] / hung.size) + u * (16 / 9) * across[j] - v * up[j]);
      const should = [(1.5 * x) / z, (1.5 * y) / z];
      const off = Math.hypot(should[0] - marks[k][0], should[1] - marks[k][1]);
      assert.ok(off < 0.012, `second ${times[i]}: mark ${k} is ${off} from its place`);
    });
    rolls.push((Math.atan2(marks[1][1] - marks[0][1], marks[1][0] - marks[0][0]) * 180) / Math.PI);
    narrow.push(Math.hypot(marks[1][0] - marks[0][0], marks[1][1] - marks[0][1]) / (0.48 * (16 / 9) * hung.size));
  });
  assert.ok(Math.max(...rolls) - Math.min(...rolls) > 15, `the drawn scene rolls: ${rolls.map((r) => r.toFixed(1))}`);
  assert.ok(Math.min(...narrow) < 0.96, `the drawn scene turns in depth: ${narrow.map((r) => r.toFixed(3))}`);
  let [deep, rolled] = [0, 0];
  for (const seed of range(6)) for (let t = 0; t < 2000; t += 1) {
    const hung = hangs(1, 1, t, seed), [across, up] = axes({ ...hung, roll: 0 });
    deep = Math.max(deep, (Math.acos(across[0] * up[1] - across[1] * up[0]) * 180) / Math.PI);
    rolled = Math.max(rolled, (Math.abs(hung.roll) * 180) / Math.PI);
  }
  assert.ok(deep <= 25 && deep > 20 && rolled <= 15.001 && rolled > 13, `${deep} degrees in depth and ${rolled} in the frame`);
  const periods = Object.values(PERIODS);
  for (const a of periods) for (const b of periods) assert.ok(a >= 20 && (a === b || a % b !== 0), `${a} and ${b}`);
});

test('5. no outline of the scene is drawn: a white scene is dark at its edges and corners', async () => {
  for (const distance of [CLOSES, 0.72, 1]) for (const seed of [1, 2, 3]) {
    const [picture] = await drawn(WIDE_WHITE, [{ values: { distance, drift: 0, ...EMPTY }, seconds: 20 }], seed);
    const { size, at } = hangs(distance, 0, 20, seed);
    const level = (u, v) => { const x = Math.round((at[0] + u * (8 / 9) * size) * 360 + 320), y = Math.round(180 - (at[1] + v * 0.5 * size) * 360); return linear(picture.rgb[3 * (Math.min(359, Math.max(0, y)) * 640 + Math.min(639, Math.max(0, x))) + 1]); };
    assert.ok(level(0, 0) > 0.8, `the middle is lit: ${level(0, 0)}`);
    for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.85, 0.85], [-0.85, 0.85], [0.85, -0.85], [-0.85, -0.85]]) {
      assert.ok(level(u, v) < 0.12, `distance ${distance}, seed ${seed}: ${level(u, v)} of the light is left at ${u}, ${v} of the scene`);
    }
    for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      // From the middle out the light never falls by a hard step: 6 percent of the way takes less than two thirds of it.
      for (let k = 0.1; k < 1; k += 0.06) assert.ok(level(u * k, v * k) - level(u * (k + 0.06), v * (k + 0.06)) < 0.65, `an edge at ${k} toward ${u}, ${v}`);
    }
  }
});

test('5. four fifths of the scene can be made out at 0.9, over versions and time', async () => {
  // Black and white squares: a place can be made out where the light still changes by 0.02 or more from one to the next.
  const squares = made(640, 360, (x, y) => ((Math.floor(x * 32) + Math.floor(y * 18)) % 2 ? [255, 255, 255] : [0, 0, 0]));
  let [least, count] = [1, 0];
  for (const seed of range(6, (i) => 11 * i + 1)) {
    const times = range(5, (i) => 5 + 37 * i);
    const pictures = await drawn(squares, times.map((seconds) => ({ values: { distance: 0.9, drift: DRIFT }, seconds })), seed);
    pictures.forEach((picture, i) => {
      const hung = hangs(0.9, DRIFT, times[i], seed), [across, up] = axes(hung);
      const level = (u, v) => {
        const [x, y, z] = range(3, (j) => [...hung.at, 1.5][j] / hung.size + u * (8 / 9) * across[j] + v * 0.5 * up[j]);
        return linear(picture.rgb[3 * (Math.round(180 - (360 * 1.5 * y) / z) * 640 + Math.round(320 + (360 * 1.5 * x) / z)) + 1]);
      };
      for (const way of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        // The edge is torn, so it may dip at one place: along the middle of each side some of the scene reaches that far.
        const seen = Math.max(...range(7, (m) => 0.1 * m - 0.27).map((off) => {
          const near = range(13, (k) => 0.74 + 0.01 * k).map((k) => level(way[0] * k + off * way[1], way[1] * k + off * way[0]));
          return Math.max(...near) - Math.min(...near);
        }));
        least = Math.min(least, seen);
        count += 1;
        assert.ok(seen > 0.02, `seed ${seed}, second ${times[i]}: only ${seen.toFixed(3)} of the light tells the squares apart at 0.8 toward ${way}`);
      }
    });
  }
  console.log(`${count} places at four fifths of the scene: the squares differ by ${least.toFixed(3)} of the light or more`);
});

/** Whether a point is on a great shape or within its blur: in the box round it, turned as it is. */
const near = (s, [x, y], { at, roll }) => {
  const [dx, dy, a] = [x - s.at[0] - 0.5 * s.near * at[0], y - s.at[1] - 0.5 * s.near * at[1], s.turn + 0.7 * roll];
  const across = [1.5 * s.wide, s.wide, 0.45 * s.long + s.wide, 3 * s.wide][s.kind];
  return Math.abs(Math.cos(a) * dx + Math.sin(a) * dy) < across + 0.08 && Math.abs(Math.cos(a) * dy - Math.sin(a) * dx) < s.long + s.wide + 0.08;
};

test('6. a pillar is lit on the side toward the scene and darker than the dark on the other, and the top has a shape more', async () => {
  const moments = [];
  for (let t = 0; t < 1500 && moments.length < 16; t += 5) {
    const { at: scene, roll } = hangs(1, DRIFT, t, 1), all = shapesAt(t, DRIFT, 1);
    for (const one of all.filter((s) => s.kind === 0 && s.there > 0.97)) {
      const at = [0, 1].map((k) => one.at[k] + 0.5 * one.near * scene[k]), a = one.turn + 0.7 * roll;
      const [nx, ny] = [Math.cos(a), Math.sin(a)], side = Math.sign((scene[0] - at[0]) * nx + (scene[1] - at[1]) * ny);
      const point = (s) => [at[0] + s * side * 0.6 * one.wide * nx, at[1] + s * side * 0.6 * one.wide * ny];
      const toward = Math.abs((scene[0] - at[0]) * nx + (scene[1] - at[1]) * ny) / Math.hypot(scene[0] - at[0], scene[1] - at[1]);
      const alone = all.every((s) => s === one || Math.hypot(s.at[0] - one.at[0], s.at[1] - one.at[1]) > 1.05 * s.long + one.wide + 0.1);
      if (alone && toward > 0.8 && [point(1), point(-1)].every(([x, y]) => Math.abs(x) < 0.85 && Math.abs(y) < 0.47 && Math.hypot(x - scene[0], y - scene[1]) > 0.32)) moments.push({ t, lit: point(1), away: point(-1) });
    }
  }
  assert.ok(moments.length >= 5, `${moments.length} moments with a pillar by itself`);
  const pairs = await drawn(WHITE, moments.flatMap(({ t }) => [1, 0].map((shapes) => ({ values: { distance: 1, drift: DRIFT, shapes }, seconds: t }))));
  const level = (picture, [x, y]) => { const at = 3 * (Math.round(90 - 180 * y) * 320 + Math.round(160 + 180 * x)); return (linear(picture.rgb[at]) + linear(picture.rgb[at + 1]) + linear(picture.rgb[at + 2])) / 3; };
  const lights = moments.map(({ lit, away }, i) => [level(pairs[2 * i], lit), level(pairs[2 * i], away), level(pairs[2 * i + 1], away)]);
  console.log(`pillars, lit side, side turned away, and what is behind that: ${lights.map((v) => v.map((x) => x.toFixed(4)).join(' ')).join(' | ')}`);
  for (const [lit, away, behind] of lights) {
    assert.ok(lit > 2 * away && lit > 0.008, `the lit side is at ${lit}, the other at ${away}`);
    assert.ok(away < behind, `the side turned away is at ${away}, the dark behind it at ${behind}`);
  }
  for (const seed of range(5)) for (let t = 0; t < 1000; t += 1) {
    const all = shapesAt(t, DRIFT, seed);
    assert.ok(all.filter((s) => s.late).length <= 1 && all.filter((s) => !s.late).length >= 2, `at ${t}`);
  }
  // At its middle a late shape is drawn at 1 and not at 0.74.
  const spots = [];
  for (const seed of range(8, (i) => i + 1)) for (let t = 0; t < 1200 && spots.length < 2 * seed; t += 7) for (const one of shapesAt(t, DRIFT, seed)) {
    const at = (distance) => [0, 1].map((k) => one.at[k] + 0.5 * one.near * hangs(distance, DRIFT, t, seed).at[k]);
    if (one.late && one.there > 0.97 && one.kind < 2 && Math.abs(at(1)[0]) < 0.8 && Math.abs(at(1)[1]) < 0.45 && Math.hypot(...at(1)) > 0.45 && [1, 0.74].every((distance) => shapesAt(t, DRIFT, seed).every((s) => s.n === one.n || !near(s, at(distance), hangs(distance, DRIFT, t, seed))))) spots.push({ t, at, seed });
  }
  assert.ok(spots.length >= 5, `${spots.length} moments with a late shape by itself`);
  let shows = 0; // a side turned away, over black, changes nearly nothing
  for (const { t, at, seed } of spots) {
    const four = await drawn(WHITE, [1, 0.74].flatMap((distance) => [1, 0].map((shapes) => ({ values: { distance, drift: DRIFT, shapes }, seconds: t }))), seed);
    const change = (i, distance) => Math.abs(level(four[i], at(distance)) - level(four[i + 1], at(distance)));
    assert.ok(change(2, 0.74) < 0.0002, `second ${t}: a late shape changes the picture by ${change(2, 0.74)} at 0.74`);
    if (change(0, 1) > 0.0008) shows += 1;
  }
  assert.ok(shows >= 0.6 * spots.length, `${shows} of ${spots.length} late shapes are seen at 1`);
});

test('6. great shapes come and go through the dark, two to four at a time, and pass', async () => {
  for (const seed of range(5)) {
    let last = -Infinity;
    for (const n of range(200)) {
      const one = shapeOf(n, seed);
      assert.ok(one.begins - last >= 3 && one.fades >= 4 && one.lasts > 2 * one.fades, `seed ${seed}, shape ${n}`);
      last = one.begins;
    }
    for (let t = 0; t < 1000; t += 0.5) { const n = shapesAt(t, DRIFT, seed).length; assert.ok(n >= 2 && n <= 4, `${n} shapes at ${t}`); }
    for (const n of range(50)) assert.deepEqual(new Set(range(4, (i) => shapeOf(4 * n + i, seed).kind)).size, 4, 'each four holds every kind');
  }
  // In the picture: what the shapes alone change, either side of every beginning and end in the first 60 seconds.
  const change = async (list) => {
    const both = await drawn(SCENE, list.flatMap((seconds) => [1, 0].map((shapes) => ({ values: { distance: 0.9, clouds: 1, drift: DRIFT, shapes }, seconds }))));
    return list.map((_, i) => ({ ...both[2 * i], rgb: Int16Array.from(both[2 * i].rgb, (v, k) => v - both[2 * i + 1].rgb[k]) }));
  };
  const events = range(9).flatMap((n) => { const one = shapeOf(n - 2, 1); return [one.begins, one.begins + one.lasts]; }).filter((t) => t > 1 && t < 60);
  const round = await change(events.flatMap((t) => [t - 0.005, t + 0.005]));
  events.forEach((t, i) => { const jump = compare(round[2 * i], round[2 * i + 1]); assert.ok(jump.mean < 0.3, `at ${t} a shape appears or is gone at once: ${jump.mean} levels`); });
  const seen = await change(range(20, (i) => 3 * i));
  const strength = seen.map((d) => compare(d, { ...d, rgb: new Int16Array(d.rgb.length) }).mean);
  assert.ok(Math.min(...strength) > 0.3, `shapes are seen at every moment: ${strength.map((v) => v.toFixed(2))}`);
  // And each goes a good way while it is there.
  for (const n of range(10)) {
    const one = shapeOf(n, 1), [a, b] = [one.begins + 6, one.begins + one.lasts - 6].map((t) => shapesAt(t, DRIFT, 1).find((s) => s.n === n).at);
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.4, `shape ${n} passes`);
  }
  // And it is drawn where it is: a slab or a pillar changes the picture at its own middle, wherever that has gone.
  const moments = [];
  for (let t = 0; t < 400; t += 2) {
    const { at: scene } = hangs(0.9, DRIFT, t, 1);
    for (const one of shapesAt(t, DRIFT, 1)) {
      const at = [0, 1].map((k) => one.at[k] + 0.5 * one.near * scene[k]);
      if (one.kind < 2 && one.there > 0.9 && Math.abs(at[0]) < 0.8 && Math.abs(at[1]) < 0.45 && Math.hypot(at[0] - scene[0], at[1] - scene[1]) > 0.4) moments.push({ t, at });
    }
  }
  const some = moments.filter((_, i) => i % Math.ceil(moments.length / 24) === 0);
  const pairs = await drawn(WHITE, some.flatMap(({ t }) => [1, 0].map((shapes) => ({ values: { distance: 0.9, clouds: 0, drift: DRIFT, shapes }, seconds: t }))));
  const there = some.map(({ at }, i) => {
    const x = Math.round(160 + 180 * at[0]), y = Math.round(90 - 180 * at[1]);
    let sum = 0;
    for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const k = 3 * ((y + v) * 320 + x + u) + 1; sum += (pairs[2 * i].rgb[k] - pairs[2 * i + 1].rgb[k]) / 25; }
    return Math.abs(sum);
  });
  const places = new Set(some.map(({ at }) => at.map((v) => Math.round(4 * v)).join())).size;
  console.log(`${some.length} moments in ${places} places: at a shape's own middle the picture changes by ${there.map((v) => v.toFixed(1)).join(' ')}`);
  assert.ok(places >= 6 && there.filter((v) => v > 1.5).length >= 0.75 * there.length, 'a shape is not drawn where it is');
});

for (const distance of [0.9, 1]) test(`7. at ${distance} the float is smooth for 60 seconds, and the scene stays`, async () => {
  const frames = await drawn(striped(128, 72), range(721, (i) => ({ values: { distance, drift: DRIFT }, seconds: i / 12 })));
  const steps = range(720, (i) => compare(frames[i], frames[i + 1]).mean);
  let worst = 0;
  steps.forEach((step, i) => {
    const near = [...steps.slice(Math.max(0, i - 10), i), ...steps.slice(i + 1, i + 11)].sort((a, b) => a - b);
    worst = Math.max(worst, step / near[near.length >> 1]);
  });
  let far = 0;
  frames.forEach((frame, i) => {
    const { at } = hangs(distance, DRIFT, i / 12, 1);
    far = Math.max(far, Math.hypot(...at));
    // The brightest thing in the frame is the scene, and it is where it should be.
    const x = Math.round((at[0] + 64 / 72) * 72), y = Math.round((0.5 - at[1]) * 72);
    let light = 0;
    for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) light = Math.max(light, frame.rgb[3 * ((y + v) * 128 + x + u)]);
    assert.ok(light > 90, `second ${i / 12}: the scene's middle is at ${light} levels`);
  });
  const each = frames.filter((_, i) => i % 24 === 0);
  let alike = Infinity;
  for (let i = 0; i < each.length; i++) for (let j = i + 3; j < each.length; j++) alike = Math.min(alike, compare(each[i], each[j]).mean);
  console.log(`at ${distance}: the largest step is ${worst.toFixed(2)} times its neighbours' median, the middle goes ${far.toFixed(3)} out, two moments 6 seconds apart or more differ by ${alike.toFixed(2)} levels or more, a step is ${(steps.reduce((a, b) => a + b) / 720).toFixed(3)}`);
  assert.ok(worst <= 2, `a step of ${worst} times the median of those round it`);
  assert.ok(far <= 0.2, `the scene's middle is ${far} of the height from the frame's`);
  assert.ok(alike > 1, `a moment comes again, within ${alike} levels`);
});

test('8. any shape of frame draws, down to one pixel', async () => {
  for (const [width, height] of [[108, 192], [120, 120], [320, 80], [1, 1], [1, 40]]) {
    const picture = made(width, height, () => [200, 180, 160]);
    const [far, none] = await drawn(picture, [{ values: { distance: 0.9 }, seconds: 9 }, { values: { distance: 0 }, seconds: 9 }]);
    samePixels(none, picture);
    if (width > 1) assert.ok(Math.max(...far.rgb) > 120 && Math.min(...far.rgb) < 60, `${width} by ${height}: the scene and the dark are both there`);
  }
});

test('9. the ketamine draft is the hall in version 0 and adrift in about a third of the versions, and draws what it took', async () => {
  const sound = JSON.parse(fs.readFileSync(path.join(WEB, 'sound-effects.json'), 'utf8'));
  const version = (v) => versionedWith(DRAFT, v, entries, () => true, null, sound);
  const place = (v) => version(v).taken.find((t) => t.choice === 'place').option;
  assert.equal(place(0), 'hall');
  const share = range(1000, (i) => place(i + 1)).filter((p) => p === 'adrift').length / 1000;
  assert.ok(Math.abs(share - 0.33) < 0.05, `${share} of the versions are adrift`);
  const names = DRAFT.effects.map((use) => use.effect);
  assert.equal(names.indexOf('adrift'), names.indexOf('receding') + 1);
  const curve = (profile, name) => { const { distance } = profile.effects.find((use) => use.effect === name).params; return distance.curve ?? distance; };
  const afloat = range(20).find((v) => place(v) === 'adrift');
  const [hall, dark] = [version(0).profile, version(afloat).profile];
  assert.ok(curve(hall, 'adrift').every(([, y]) => y === 0) && curve(hall, 'receding').some(([, y]) => y > 0.5));
  assert.ok(curve(dark, 'receding').every(([, y]) => y === 0));
  // DR-24: the scene is larger than FX-96 had it, half its size at 1, or it is a scrap at the top; and no great shape hides it.
  assert.deepEqual(curve(dark, 'adrift'), [[0, 0], [0.3, 0], [0.5, 0.35], [0.75, 0.6], [1, 0.78]]);
  assert.deepEqual(dark.effects.find((use) => use.effect === 'adrift').params.shapes, [[0, 0]], 'the draft leaves the great shapes out');
  // Drawn without the blinks: the hall's floor and walls take the light that the dark leaves out.
  const open = (profile) => ({ ...profile, effects: profile.effects.filter((use) => use.effect !== 'blinks') });
  const edge = ({ width, height, rgb }) => { let sum = 0, n = 0; for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (x < 0.15 * width || x > 0.85 * width) { sum += rgb[3 * (y * width + x) + 1]; n++; } return sum / n; };
  const [inHall, inDark] = [await pageRender(session.page, WHITE, open(hall), 0.75, undefined, { seconds: 7 }), await pageRender(session.page, WHITE, open(dark), 0.75, undefined, { seconds: 7 })];
  assert.ok(edge(inHall) > 60 && edge(inDark) < 40, `the hall's sides are at ${edge(inHall)} levels, the dark's at ${edge(inDark)}`);
  for (const profile of [hall, dark]) samePixels(await pageRender(session.page, SCENE, profile, 0, undefined, { seconds: 7 }), SCENE);
});

// ---- round 3: what the picture is made of, each part seen in the picture ----

/** The light of a picture's channel at a place in frame heights from its middle, up above 0. */
const lightAt = ({ width, height, rgb }, [x, y], c = 1) => linear(rgb[3 * (Math.min(height - 1, Math.max(0, Math.floor(height / 2 - y * height))) * width + Math.min(width - 1, Math.max(0, Math.floor(width / 2 + x * height)))) + c]);
/** The place on the scene's plane at `u`, `v` of its halves, with the view held level (`drift` 0). */
const onScene = ({ at, size }, u, v) => [at[0] + u * (8 / 9) * size, at[1] + v * 0.5 * size];
/** How far out the light of a white scene falls to `share`, 48 ways round, in halves of the scene. */
const outline = (picture, hung, share) => range(48, (k) => {
  let out = 0;
  for (let q = 0.2; q < 1.3; q += 0.01) if (lightAt(picture, onScene(hung, q * Math.cos((k * Math.PI) / 24), q * Math.sin((k * Math.PI) / 24))) > share) out = q;
  return out;
});
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const apart = (a, b) => mean(a.map((v, i) => Math.abs(v - b[i])));

test('10. the opening is torn: its outline differs between versions and seconds, at 0.72 and at 1, and `soft` widens its edge', async () => {
  for (const distance of [0.72, 1]) {
    const lines = [];
    for (const seed of [1, 2, 3, 4]) {
      const pictures = await drawn(WIDE_WHITE, [5, 45].map((seconds) => ({ values: { distance, drift: 0, ...EMPTY }, seconds })), seed);
      lines.push(pictures.map((picture, i) => outline(picture, hangs(distance, 0, [5, 45][i], seed), 0.5)));
    }
    const versions = mean(range(4).flatMap((i) => range(i).map((j) => apart(lines[i][0], lines[j][0])))), seconds = mean(lines.map(([a, b]) => apart(a, b)));
    console.log(`at ${distance} the outline differs by ${versions.toFixed(3)} between versions and by ${seconds.toFixed(3)} between seconds`);
    assert.ok(versions > 0.04 && seconds > 0.035, `the outline differs by ${versions} between versions and ${seconds} between seconds`);
  }
  const [sharp, wide] = (await drawn(WIDE_WHITE, [0.1, 1].map((soft) => ({ values: { distance: 1, drift: 0, soft, ...EMPTY }, seconds: 5 })))).map((picture) => {
    const hung = hangs(1, 0, 5, 1);
    return apart(outline(picture, hung, 0.1), outline(picture, hung, 0.8));
  });
  console.log(`the edge is ${sharp.toFixed(3)} of the scene's half wide at soft 0.1 and ${wide.toFixed(3)} at 1`);
  assert.ok(wide > 1.35 * sharp, `the edge is ${sharp} wide at soft 0.1 and ${wide} at 1`);
});

test('11. the banks of cloud are torn, the fields of cloud lie beyond them, and the hues are the version\'s own', async () => {
  const wide = made(320, 90, () => [0, 0, 0]);
  const strip = 320 / 90, uneven = [[], []];
  let beyond = 0;
  for (const seed of range(16, (i) => 5 * i + 1)) {
    const [picture] = await drawn(wide, [{ values: { distance: 1, drift: 0, shapes: 0 }, seconds: 10 }], seed);
    const bank = bankAt(0, 10, seed, strip);
    const brightest = (at) => Math.max(...range(3, (c) => lightAt(picture, at, c)));
    for (let x = -1.7; x <= 1.7; x += 0.05) for (let y = -0.45; y <= 0.45; y += 0.05) if (Math.hypot(x - bank[0], y - bank[1]) > 1.15 && Math.hypot(x + bank[0], y + bank[1]) > 1.15) beyond = Math.max(beyond, brightest([x, y]));
    // On a ring round a bank's middle a plain disc is as bright on every side: the spread of the light there against its mean.
    [1, -1].forEach((side, which) => {
      for (const reach of [0.2, 0.3, 0.4]) {
        const lights = range(36, (k) => [side * bank[0] + reach * Math.cos((k * Math.PI) / 18), side * bank[1] + reach * Math.sin((k * Math.PI) / 18)])
          .filter(([x, y]) => Math.abs(x) < 1.75 && Math.abs(y) < 0.48).map(brightest);
        if (lights.length >= 12) uneven[which].push(Math.sqrt(mean(lights.map((v) => (v - mean(lights)) ** 2))) / mean(lights));
      }
    });
  }
  // The fields of cloud lie over many banks and are uneven themselves, so the evenest quarter of the rings is what tells.
  const quarter = uneven.map((list) => list.sort((a, b) => a - b)[Math.floor(list.length / 4)]);
  console.log(`beyond the banks a cloud reaches ${beyond.toFixed(4)}; on a quarter of the rings round each bank the light is uneven by less than ${quarter.map((v) => v.toFixed(3)).join(' and ')} of its mean`);
  assert.ok(beyond > 0.01, `beyond the banks there is no cloud over ${beyond}`);
  assert.ok(Math.min(...quarter) > 0.08, `a bank is a smooth disc: ${quarter}`);
  // One seed for each set of hues: the share of red, green and blue in all the clouds of three moments.
  const sets = new Map();
  for (const seed of range(60)) if (!sets.has(JSON.stringify(huesOf(seed)))) sets.set(JSON.stringify(huesOf(seed)), seed);
  assert.equal(sets.size, 4, 'four sets of hues');
  const tints = [];
  for (const seed of sets.values()) {
    const pictures = await drawn(wide, [5, 60, 120].map((seconds) => ({ values: { distance: 1, shapes: 0 }, seconds })), seed);
    const sum = range(3, (c) => mean(pictures.map((p) => mean(Array.from({ length: 320 * 90 }, (_, i) => linear(p.rgb[3 * i + c]))))));
    tints.push(sum.map((v) => v / (sum[0] + sum[1] + sum[2])));
  }
  console.log(`the clouds' red, green and blue by set: ${tints.map((t) => t.map((v) => v.toFixed(2)).join(' ')).join(' | ')}`);
  tints.forEach((a, i) => tints.slice(0, i).forEach((b) => assert.ok(Math.max(...a.map((v, c) => Math.abs(v - b[c]))) > 0.03, `two sets draw one hue: ${a} and ${b}`)));
});

test('12. the scene\'s edge is its own blur the right way up, its light is on the mist, small it is averaged, and the dark is dithered', async () => {
  const halves = made(640, 360, (x, y) => (y < 0.5 ? [255, 0, 0] : [0, 255, 0]));
  const [edged] = await drawn(halves, [{ values: { distance: 0.72, drift: 0, ...EMPTY }, seconds: 5 }]);
  const hung = hangs(0.72, 0, 5, 1);
  // Where the opening has nearly closed only the blurred scene is left.
  for (const [v, own, other] of [[1, 0, 1], [-1, 1, 0]]) {
    let seen = 0;
    for (const u of range(9, (i) => 0.1 * i - 0.4)) for (let q = 0.6; q < 1; q += 0.02) {
      const at = onScene(hung, u, v * q), [mine, its] = [lightAt(edged, at, own), lightAt(edged, at, other)];
      if (mine + its > 0.05 && mine + its < 0.3) { seen += 1; assert.ok(mine > 1.5 * its, `at ${u}, ${v * q} the scene's edge has the other half's colour: ${mine} and ${its}`); }
    }
    assert.ok(seen > 5, `${seen} places at the edge`);
  }
  // The mist beside a white scene is lit, and less so further off; beside a black one it is dark.
  const mist = async (level) => { const [p] = await drawn(made(320, 180, () => [level, level, level]), [{ values: { distance: 1, drift: 0, ...EMPTY }, seconds: 5 }]); const h = hangs(1, 0, 5, 1); return [1.25, 3].map((q) => mean(range(24, (k) => lightAt(p, [h.at[0] + q * 0.22 * Math.cos((k * Math.PI) / 12), h.at[1] + q * 0.125 * Math.sin((k * Math.PI) / 12)])))); };
  const [[close, off], [closeBlack]] = [await mist(255), await mist(0)];
  console.log(`the mist beside a white scene is at ${close.toFixed(4)}, further off at ${off.toFixed(4)}, and beside a black one at ${closeBlack.toFixed(4)}`);
  assert.ok(close > closeBlack + 0.004 && close > 1.3 * off, `the mist: ${close}, ${off}, and ${closeBlack} beside a black scene`);
  // Black and white pixels at a quarter of the size are grey.
  const fine = made(640, 360, (x, y) => ((Math.floor(x * 640) + Math.floor(y * 360)) % 2 ? [255, 255, 255] : [0, 0, 0]));
  const [small] = await drawn(fine, [{ values: { distance: 1, drift: DRIFT, ...EMPTY }, seconds: 9 }]);
  const mid = hangs(1, DRIFT, 9, 1).at;
  const greys = range(81, (i) => lightAt(small, [mid[0] + ((i % 9) - 4) / 360, mid[1] + (Math.floor(i / 9) - 4) / 360]));
  assert.ok(Math.min(...greys) > 0.3 && Math.max(...greys) < 0.7, `the fine squares are drawn from ${Math.min(...greys)} to ${Math.max(...greys)}`);
  // An even dark is not one level: the levels are broken up, so that no band is seen.
  const [dark] = await drawn(made(320, 180, () => [0, 0, 0]), [{ values: { distance: 1, ...EMPTY }, seconds: 9 }]);
  const levels = range(3, (c) => new Set(range(400, (i) => dark.rgb[3 * (320 * (i % 20) + Math.floor(i / 20)) + c])).size);
  assert.ok(levels.every((n) => n >= 2 && n <= 4), `an even dark has ${levels} levels`);
});

test('13. a near shape passes before the scene and a far one behind it, and a tall frame keeps the scene in its middle', async () => {
  const moments = { before: [], behind: [] }, D = 0.72;
  for (const seed of range(12, (i) => i + 1)) for (let t = 0; t < 1200; t += 6) {
    const hung = hangs(D, DRIFT, t, seed), all = shapesAt(t, DRIFT, seed).filter((s) => !s.late);
    for (const [u, v] of [[-0.4, 0], [0.4, 0], [0, 0.4], [0, -0.4]]) {
      const at = onScene(hung, u, v), over = all.filter((s) => {
        const [dx, dy, a] = [at[0] - s.at[0] - 0.5 * s.near * hung.at[0], at[1] - s.at[1] - 0.5 * s.near * hung.at[1], s.turn + 0.7 * hung.roll];
        return s.kind < 2 && s.there > 0.97 && Math.abs(Math.cos(a) * dx + Math.sin(a) * dy) < 0.4 * s.wide && Math.abs(Math.cos(a) * dy - Math.sin(a) * dx) < 0.75 * s.long;
      });
      const list = over.length === 1 && (over[0].before ? moments.before : all.some((s) => s.before) ? null : moments.behind);
      if (list && list.length < 4 && !list.some((m) => m.seed === seed)) list.push({ seed, t, at });
    }
  }
  assert.ok(moments.before.length >= 2 && moments.behind.length >= 2, `${moments.before.length} before and ${moments.behind.length} behind`);
  for (const [where, list] of Object.entries(moments)) for (const { seed, t, at } of list) {
    const [on, off] = await drawn(WHITE, [1, 0].map((shapes) => ({ values: { distance: D, drift: DRIFT, shapes }, seconds: t })), seed);
    const left = lightAt(on, at) / lightAt(off, at);
    if (where === 'before') assert.ok(left < 0.8, `seed ${seed}, second ${t}: ${left} of the scene's light passes a shape before it`);
    else assert.ok(left > 0.98, `seed ${seed}, second ${t}: a shape behind the scene leaves ${left} of its light`);
  }
  // In a frame half as wide as it is tall the scene is moved sideways by no more than its width allows.
  const tall = made(120, 240, () => [255, 255, 255]);
  let most = 0;
  for (const seed of [1, 2, 3, 4]) for (const picture of await drawn(tall, range(12, (i) => ({ values: { distance: 1, drift: 1, ...EMPTY }, seconds: 6 * i })), seed)) {
    let [n, sum] = [0, 0];
    for (let i = 0; i < 120 * 240; i++) { const v = linear(picture.rgb[3 * i + 1]); if (v > 0.5) { n += v; sum += v * ((i % 120) + 0.5); } }
    most = Math.max(most, Math.abs(sum / n - 60) / 120);
  }
  console.log(`in a tall frame the scene's middle goes ${most.toFixed(3)} of the frame's width to a side`);
  assert.ok(most < 0.19, `the scene's middle goes ${most} of a tall frame's width to a side`);
});

test('14. no crease shows on a slab, a pillar or a stair: along each its light changes evenly', async () => {
  // Lines on a shape, from one place to another in its half widths and half lengths: over a slab's long axis, across a
  // pillar's foot and head, where the shaft's own width ends, and up through a stair's blocks.
  const lines = { 0: [[-1.15, 0.93, 1.15, 0.93], [-1.15, -0.93, 1.15, -0.93]], 1: [[-0.6, 0.6, 0.6, 0.6], [-0.6, -0.6, 0.6, -0.6]], 3: [[2.4, -0.85, 2.4, 0.1], [2.4, 0.1, 2.4, 0.8]] };
  const found = { 0: [], 1: [], 3: [] };
  for (const seed of range(10, (i) => i + 1)) for (let t = 0; t < 900; t += 9) {
    const hung = hangs(1, DRIFT, t, seed), all = shapesAt(t, DRIFT, seed);
    for (const one of all) for (const [x0, y0, x1, y1] of lines[one.kind] ?? []) {
      if (one.there < 0.97 || found[one.kind].length >= 6 || found[one.kind].some((f) => f.seed === seed && f.t === t)) continue;
      const a = one.turn + 0.7 * hung.roll, long = Math.hypot((x1 - x0) * one.wide, (y1 - y0) * one.long), count = Math.floor(long / 0.02);
      const places = range(count + 1, (k) => {
        const [x, y] = [(x0 + ((x1 - x0) * k) / count) * one.wide, (y0 + ((y1 - y0) * k) / count) * one.long];
        return [one.at[0] + 0.5 * one.near * hung.at[0] + Math.cos(a) * x - Math.sin(a) * y, one.at[1] + 0.5 * one.near * hung.at[1] + Math.sin(a) * x + Math.cos(a) * y];
      });
      if (places.every(([x, y]) => Math.abs(x) < 0.86 && Math.abs(y) < 0.48 && Math.hypot(x - hung.at[0], y - hung.at[1]) > 0.27) && all.every((s) => s === one || !places.some((at) => near(s, at, hung)))) found[one.kind].push({ seed, t, places });
    }
  }
  const worst = {};
  for (const [kind, list] of Object.entries(found)) {
    assert.ok(list.length >= 3, `${list.length} clear lines on kind ${kind}`);
    const creases = [];
    for (const { seed, t, places } of list) {
      const [picture] = await drawn(WIDE_WHITE, [{ values: { distance: 1, drift: DRIFT, clouds: 0 }, seconds: t }], seed);
      // The mean of 3 by 3 pixels, so that the dither does not tell.
      const lights = places.map(([x, y]) => mean(range(9, (i) => lightAt(picture, [x + ((i % 3) - 1) / 360, y + (Math.floor(i / 3) - 1) / 360]))));
      if (Math.max(...lights) > 0.012) creases.push(Math.max(...lights.slice(1, -1).map((v, k) => Math.abs(lights[k] - 2 * v + lights[k + 2]))) / Math.max(...lights));
    }
    worst[kind] = [creases.length, Math.max(...creases)];
  }
  console.log(`the sharpest bend in the light, of the brightest on the line: ${JSON.stringify(worst)}`);
  for (const [kind, [count, bend]] of Object.entries(worst)) assert.ok(count >= 2 && bend < CREASE, `kind ${kind}: a bend of ${bend} over ${count} lines`);
});

/** The least part of the light of the clouds behind it that a shape's unlit side keeps. */
const SHARE = 0.3;
test('15. a shape\'s unlit side is a darker body in the same air and no hole in the clouds, and a slab has no corner', async () => {
  const sides = [], corners = [];
  for (const seed of range(9, (i) => i + 1)) for (let t = 0; t < 900; t += 9) {
    const hung = hangs(1, DRIFT, t, seed), all = shapesAt(t, DRIFT, seed);
    for (const one of all) {
      if (one.kind > 1 || one.there < 0.97 || [...sides, ...corners].filter((s) => s.seed === seed).length >= 6) continue;
      const a = one.turn + 0.7 * hung.roll, middle = [0, 1].map((k) => one.at[k] + 0.5 * one.near * hung.at[k]);
      const place = (x, y) => [middle[0] + Math.cos(a) * x * one.wide - Math.sin(a) * y * one.long, middle[1] + Math.sin(a) * x * one.wide + Math.cos(a) * y * one.long];
      const clear = (at) => Math.abs(at[0]) < 0.86 && Math.abs(at[1]) < 0.48 && Math.hypot(at[0] - hung.at[0], at[1] - hung.at[1]) > 0.3 && all.every((s) => s === one || !near(s, at, hung));
      const away = -Math.sign((hung.at[0] - middle[0]) * Math.cos(a) + (hung.at[1] - middle[1]) * Math.sin(a));
      for (const y of [-0.5, 0, 0.5]) if (clear(place(away * 0.6, y))) sides.push({ seed, t, at: place(away * 0.6, y) });
      if (one.kind === 1) for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) if (clear(place(x, y))) corners.push({ seed, t, at: place(x, y) });
    }
  }
  // Under a black scene, which lights neither the shapes nor the mist, so that the clouds are all the light there is.
  const black = made(320, 180, () => [0, 0, 0]);
  const compared = async (list) => {
    const out = [];
    for (const { seed, t, at } of list) {
      const [on, off] = await drawn(black, [1, 0].map((shapes) => ({ values: { distance: 1, drift: DRIFT, shapes }, seconds: t })), seed);
      // The light of all three colours over 5 by 5 pixels, where a cloud is there to be hidden.
      const light = (picture) => mean(range(75, (i) => lightAt(picture, [at[0] + ((Math.floor(i / 3) % 5) - 2) / 180, at[1] + (Math.floor(i / 15) - 2) / 180], i % 3)));
      if (light(off) > 0.008) out.push(light(on) / light(off));
    }
    return out;
  };
  const kept = await compared(sides.slice(0, 30)), atCorners = await compared(corners.slice(0, 16));
  console.log(`unlit sides keep ${Math.min(...kept).toFixed(2)} to ${Math.max(...kept).toFixed(2)} of the light behind them over ${kept.length} places; a slab's corners keep ${Math.min(...atCorners).toFixed(2)} or more over ${atCorners.length}`);
  assert.ok(kept.length >= 8 && Math.min(...kept) >= SHARE, `an unlit side keeps ${Math.min(...kept)} of the clouds' light, over ${kept.length} places`);
  assert.ok(atCorners.length >= 4 && Math.min(...atCorners) > 0.9, `a slab's corner hides the clouds: ${Math.min(...atCorners)} is left, over ${atCorners.length}`);
});

test('no console errors or failed requests while the dark was drawn', () => {
  assert.deepEqual(session.problems, []);
});
