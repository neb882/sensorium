// `adrift` (FX-96): the scene hangs far off in an endless dark that the viewer floats in. A page prototype, so nothing holds it
// to the Python; these hold it to what it says of itself.
//   1. at distance 0 the picture is the input byte for byte, and the first of the distance changes little;
//   2. frames asked for in any order are the same frames, and another seed draws another dark;
//   3. where nothing is, the dark is below 0.02 of linear light, and with clouds it is never above 0.055;
//   4. the scene is drawn at the size the order gives, measured between marks in the drawn picture, and it turns: the marks lie
//      where a plane turned by `hangs` puts them, by up to 25 degrees in depth and 15 in the frame;
//   5. no outline of the scene is drawn: along its edges and at its corners a white scene has gone dark;
//   6. two to four great shapes are there at a time, none begins within 3 seconds of another, each takes 4 seconds or more to
//      come and to go, and in the drawn picture none appears at once, and they move;
//   7. over 60 seconds at 12 frames a second no step between frames is more than twice the median of those round it, the
//      scene's middle stays within 0.2 of the height of the frame's, the scene is always seen, and no moment comes again;
//   8. portrait, square, 4 to 1 and one pixel draw;
//   9. the ketamine draft takes the hall in version 0 and this place in about half of the versions, and draws the one it took;
//      at intensity 0 both are the input.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { WEB, launch, serve, openPage } from './support.mjs';
import { ready, samePixels, differentPixels, compare, pageRender, pictureArgs } from './pagetools.mjs';
import { versionedWith } from '../lib/profile.js';
import { hangs, axes, shown, shapeOf, shapesAt, PERIODS, CLOSES } from '../effects/adrift.js';

const DRAFT = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles/ketamine-draft.json'), 'utf8'));
const DRIFT = DRAFT.effects.find((use) => use.effect === 'adrift').params.drift[0][1];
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
const SCENE = made(192, 108, (x, y) => [250, 160, 90].map((v) => v * (0.5 + 0.5 * y) * (Math.floor(x * 8) % 2 ? 1 : 0.55)));
const WHITE = made(320, 180, () => [255, 255, 255]);

/** `adrift` alone, one picture for each of `list` ({ values, seconds }), by one instance of the effect. */
async function drawn(picture, list, seed = 1) {
  const out = await session.page.evaluate(async ({ picture, list, seed }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/adrift.js')).default;
    const gpu = createGpu(document.createElement('canvas'));
    const { width, height } = picture;
    const effect = module.create(gpu, { width, height, seed });
    const input = gpu.create(width, height, 'rgba8');
    gpu.upload(input, width, height, Uint8Array.from(atob(picture.base64), (c) => c.charCodeAt(0)));
    const output = gpu.create(width, height, 'rgba8');
    const defaults = Object.fromEntries(module.params.map((p) => [p.name, p.default]));
    return list.map(({ values, seconds }) => {
      effect.apply({ input, output, values: { ...defaults, ...values }, info: { seconds }, width, height });
      const rgba = gpu.readback(output);
      let text = '';
      for (let i = 0; i < rgba.length; i += 8192) text += String.fromCharCode(...rgba.subarray(i, i + 8192));
      return btoa(text);
    });
  }, { picture: pictureArgs(picture), list, seed });
  return out.map((text) => {
    const rgba = Buffer.from(text, 'base64');
    return { width: picture.width, height: picture.height, rgb: Uint8Array.from({ length: (rgba.length / 4) * 3 }, (_, i) => rgba[4 * Math.floor(i / 3) + (i % 3)]) };
  });
}
const linear = (v) => (v > 10.3 ? ((v / 255 + 0.055) / 1.055) ** 2.4 : v / 255 / 12.92);
const range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));

test('1. distance 0 is the input byte for byte, and the first of the distance changes little', async () => {
  const [none, least] = await drawn(SCENE, [{ values: { distance: 0 }, seconds: 7 }, { values: { distance: 0.01 }, seconds: 7 }]);
  samePixels(none, SCENE);
  assert.ok(compare(least, SCENE).max <= 1, `a hundredth of the distance moved a level by ${compare(least, SCENE).max}`);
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
    const [picture] = await drawn(WHITE, [{ values: { distance, drift: 0, ...EMPTY }, seconds: 20 }], seed);
    const { size, at } = hangs(distance, 0, 20, seed);
    const level = (u, v) => { const x = Math.round((at[0] + u * (8 / 9) * size) * 180 + 160), y = Math.round(90 - (at[1] + v * 0.5 * size) * 180); return linear(picture.rgb[3 * (Math.min(179, Math.max(0, y)) * 320 + Math.min(319, Math.max(0, x))) + 1]); };
    assert.ok(level(0, 0) > 0.8, `the middle is lit: ${level(0, 0)}`);
    for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.85, 0.85], [-0.85, 0.85], [0.85, -0.85], [-0.85, -0.85]]) {
      assert.ok(level(u, v) < 0.12, `distance ${distance}, seed ${seed}: ${level(u, v)} of the light is left at ${u}, ${v} of the scene`);
    }
    for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      // From the middle out the light never falls by a hard step: 6 percent of the way takes less than half of it.
      for (let k = 0.1; k < 1; k += 0.06) assert.ok(level(u * k, v * k) - level(u * (k + 0.06), v * (k + 0.06)) < 0.5, `an edge at ${k} toward ${u}, ${v}`);
    }
  }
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
  const frames = await drawn(SCENE, range(721, (i) => ({ values: { distance, drift: DRIFT }, seconds: i / 12 })));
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
    const x = Math.round((at[0] + 96 / 108) * 108), y = Math.round((0.5 - at[1]) * 108);
    let light = 0;
    for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) light = Math.max(light, frame.rgb[3 * ((y + v) * 192 + x + u)]);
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

test('9. the ketamine draft is the hall in version 0 and adrift in about half of the versions, and draws what it took', async () => {
  const sound = JSON.parse(fs.readFileSync(path.join(WEB, 'sound-effects.json'), 'utf8'));
  const version = (v) => versionedWith(DRAFT, v, entries, () => true, null, sound);
  const place = (v) => version(v).taken.find((t) => t.choice === 'place').option;
  assert.equal(place(0), 'hall');
  const share = range(1000, (i) => place(i + 1)).filter((p) => p === 'adrift').length / 1000;
  assert.ok(Math.abs(share - 0.5) < 0.05, `${share} of the versions are adrift`);
  const names = DRAFT.effects.map((use) => use.effect);
  assert.equal(names.indexOf('adrift'), names.indexOf('receding') + 1);
  const curve = (profile, name) => { const { distance } = profile.effects.find((use) => use.effect === name).params; return distance.curve ?? distance; };
  const afloat = range(20).find((v) => place(v) === 'adrift');
  const [hall, dark] = [version(0).profile, version(afloat).profile];
  assert.ok(curve(hall, 'adrift').every(([, y]) => y === 0) && curve(hall, 'receding').some(([, y]) => y > 0.5));
  assert.ok(curve(dark, 'receding').every(([, y]) => y === 0));
  assert.deepEqual(curve(dark, 'adrift'), [[0, 0], [0.15, 0], [0.5, 0.35], [0.75, 0.72], [1, 0.9]]);
  // Drawn without the blinks: the hall's floor and walls take the light that the dark leaves out.
  const open = (profile) => ({ ...profile, effects: profile.effects.filter((use) => use.effect !== 'blinks') });
  const edge = ({ width, height, rgb }) => { let sum = 0, n = 0; for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (x < 0.15 * width || x > 0.85 * width) { sum += rgb[3 * (y * width + x) + 1]; n++; } return sum / n; };
  const [inHall, inDark] = [await pageRender(session.page, WHITE, open(hall), 0.75, undefined, { seconds: 7 }), await pageRender(session.page, WHITE, open(dark), 0.75, undefined, { seconds: 7 })];
  assert.ok(edge(inHall) > 60 && edge(inDark) < 40, `the hall's sides are at ${edge(inHall)} levels, the dark's at ${edge(inDark)}`);
  for (const profile of [hall, dark]) samePixels(await pageRender(session.page, SCENE, profile, 0, undefined, { seconds: 7 }), SCENE);
});

test('no console errors or failed requests while the dark was drawn', () => {
  assert.deepEqual(session.problems, []);
});
