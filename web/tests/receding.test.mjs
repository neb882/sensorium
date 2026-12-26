// `receding` (FX-78): the scene draws away down a dark hall that it alone lights. A page prototype, so nothing holds it
// to the Python; these hold it to what it says of itself.
//   1. at distance 0 the picture is the input, and the first of the distance changes little: no corner is cut at once, at the
//      defaults or with the scene's edge at its softest and the vault at its roundest;
//   2. the same frame drawn twice is the same picture, and half a second later the columns have moved by their own pace, with
//      the view held still;
//   3. at distance 1 the middle of the frame holds the scene at 0.22 of its size;
//   4. the hall takes the scene's light: its hue follows the scene's, a black scene and `walls` 0 leave it black, and a lamp
//      on the right of the scene lights the right wall more;
//   5. a dark scene's hall is lit by more than its share, and a nearly black one's by 2.4 times and no more;
//   6. a picture and the same picture twice the size show the same hall;
//   7. the ketamine draft at intensity 0 is the input, and uses the effect;
//   8. at that draft's values nothing jumps in any of its three halls: a millionth of a second either side of each time a row of columns
//      passes out of the count, or comes to the scene, in the first 3 minutes, the picture is the same;
//   9. at that draft's values the stone shows no line along the middle of the left wall, where the grain comes round again;
//  10. while the walls come in, no part of the scene is seen twice: a band along an edge is never wider than the scene makes it;
//  11. a red scene leaves the walls and the wet floor near grey;
//  12. in the ketamine draft's own order the place glides while the world in it sticks: with a still picture at 1 every frame of a
//      second at 24 a second differs from the one before, in the hall and in the endless dark (FX-110);
//  13. the draft's three halls are three pictures at one seed, one second and one scene, and no ring of light lies in the floor of
//      the two without an arch's columns;
//  14. two seeds sway the same hall in two ways, and the seed 0 begins its swings where the effect began them before it had one, and each
//      of the four swings and the drift hang on it;
//  15. through the whole ketamine draft the world at the hall's end is greyer and softer at 1 than at 0.5, and at both within bars
//      that the draft before FX-110 does not keep; the place of lights keeps a blur of its own;
//  16. in the bare tunnel the first of `ribs` fades in, and no pixel of a column's edge is lit at once.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch, serve, openPage } from './support.mjs';
import { ready, samePixels, compare, pageRender, pictureArgs } from './pagetools.mjs';
import { FARTHEST, LEAVES, RINGS, closing, phasesOf, shown } from '../effects/receding.js';
import { versionedWith } from '../lib/profile.js';

const DRAFT = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/ketamine-draft.json'), 'utf8'));
const STILL = { sway: 0, pace: 0 };
/** The draft's halls, each by the name of its option, with the draft as that option writes it. */
const HALLS = DRAFT.choices.find((choice) => choice.name === 'vault').options.map((option) => {
  const profile = structuredClone(DRAFT);
  delete profile.choices;
  for (const { effect, param, value } of option.set ?? []) profile.effects.find((use) => use.effect === effect).params[param] = value;
  return { name: option.name, profile };
});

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

/** A picture made here from `colour(x, y)`, both 0 to 1, in levels. */
function made(width, height, colour) {
  const rgb = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) colour((x + 0.5) / width, (y + 0.5) / height).forEach((v, c) => { rgb[3 * (y * width + x) + c] = Math.round(v); });
  return { width, height, rgb };
}
const bands = (tone) => (x, y) => tone.map((v) => v * (0.5 + 0.5 * y) * (Math.floor(x * 8) % 2 ? 1 : 0.55));
const WARM = made(192, 108, bands([250, 120, 40]));
const COOL = made(192, 108, bands([40, 120, 250]));

/** `receding` alone with `values` over its defaults, at `seconds`. */
const draw = async (picture, values, seconds = 3) => (await drawEach(picture, [values], seconds))[0];
/** The same for each of a list of `values`, by one instance of the effect. */
function drawEach(picture, list, seconds = 3, seed = 1) {
  return session.page.evaluate(async ({ picture, list, seconds, seed }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/receding.js')).default;
    const gpu = createGpu(document.createElement('canvas'));
    const effect = module.create(gpu, { seed });
    const { width, height } = picture;
    const input = gpu.create(width, height, 'rgba8');
    gpu.upload(input, width, height, Uint8Array.from(atob(picture.base64), (c) => c.charCodeAt(0)));
    const output = gpu.create(width, height, 'rgba8');
    const defaults = Object.fromEntries(module.params.map((p) => [p.name, p.default]));
    return list.map((values) => {
      effect.apply({ input, output, values: { ...defaults, ...values }, info: { seconds }, width, height });
      return { width, height, rgb: Array.from(gpu.readback(output)).filter((_, i) => i % 4 !== 3) };
    });
  }, { picture: pictureArgs(picture), list, seconds, seed });
}

/** The mean colour of a part of a picture, its bounds 0 to 1. */
function part({ width, height, rgb }, x0, y0, x1, y1) {
  const sum = [0, 0, 0];
  let n = 0;
  for (let y = Math.round(y0 * height); y < Math.round(y1 * height); y++) for (let x = Math.round(x0 * width); x < Math.round(x1 * width); x++, n++) for (let c = 0; c < 3; c++) sum[c] += rgb[3 * (y * width + x) + c];
  return sum.map((v) => v / n);
}
const light = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

test('1. the scene leaves without a jump: a hundredth of the distance moves the picture little, and its corners stay', async () => {
  assert.equal(closing(0), 0.8);
  assert.equal(closing(0.18), 1);
  assert.equal(closing(1), 1);
  const barely = await draw(WARM, { ...STILL, distance: 0.01 });
  assert.ok(compare(barely, WARM).mean < 5, `a hundredth moved the picture by ${compare(barely, WARM).mean} levels`);
  for (const [x, y] of [[0, 0], [0.95, 0], [0, 0.95], [0.95, 0.95]]) {
    const [was, is] = [light(part(WARM, x, y, x + 0.05, y + 0.05)), light(part(barely, x, y, x + 0.05, y + 0.05))];
    assert.ok(Math.abs(was - is) < 12, `the corner at ${x}, ${y} went from ${was} to ${is}`);
  }
  // On a flat picture, where the scene's own shrinking shows nothing: the least distance changes no pixel, whatever the scene's
  // edge and the vault are set to, and each hundredth on the way out is a small step.
  const flat = made(192, 108, () => [200, 200, 200]);
  const distances = [0.001, ...Array.from({ length: 19 }, (_, i) => (i + 1) / 100)];
  for (const set of [{}, { soft: 0.5 }, { round: 1 }, { round: 0 }, { soft: 0.5, round: 1 }, { soft: 0.5, round: 0 }]) {
    const drawn = await drawEach(flat, distances.map((distance) => ({ ...STILL, ...set, distance })));
    const least = compare(drawn[0], flat);
    const most = Math.max(...drawn.slice(1).map((now, i) => compare(now, drawn[i]).mean));
    const said = `${JSON.stringify(set)}: the least distance changes a level by up to ${least.max}, and a hundredth more changes the picture by up to ${most.toFixed(2)}`;
    console.log(said);
    assert.ok(least.max <= 1 && most < 8, said);
  }
});

test('2. the same frame is the same picture twice, and half a second later the columns have moved', async () => {
  const one = await draw(WARM, { distance: 0.8, pace: 0.3 });
  samePixels(one, await draw(WARM, { distance: 0.8, pace: 0.3 }));
  // The view held still, and between two times at which no row passes out of the count, so that what moves is the columns.
  const still = { distance: 0.8, sway: 0 };
  samePixels(await draw(WARM, { ...still, pace: 0 }, 1), await draw(WARM, { ...still, pace: 0 }, 1.5), 'with no pace and no sway something moved');
  const moved = compare(await draw(WARM, { ...still, pace: 0.3 }, 1), await draw(WARM, { ...still, pace: 0.3 }, 1.5)).mean;
  assert.ok(moved > 1, `the columns moved the picture by ${moved} levels in half a second`);
});

test('3. at distance 1 the middle of the frame holds the scene at 0.22 of its size', async () => {
  const scene = made(192, 108, (x) => (x < 0.5 ? [230, 30, 30] : [30, 30, 230]));
  const far = await draw(scene, { ...STILL, distance: 1 });
  const half = (1 - FARTHEST) / 2;
  const left = part(far, 0.5 - 0.7 * half, 0.5 - 0.5 * half, 0.5 - 0.1 * half, 0.5 + 0.5 * half);
  const right = part(far, 0.5 + 0.1 * half, 0.5 - 0.5 * half, 0.5 + 0.7 * half, 0.5 + 0.5 * half);
  assert.ok(left[0] > 200 && left[2] < 50, `the left half: ${left}`);
  assert.ok(right[2] > 200 && right[0] < 50, `the right half: ${right}`);
  assert.ok(light(part(far, 0, 0.2, 0.1, 0.8)) < 0.4 * light(left), 'far from the scene the hall is dark');
});

test('4. the scene is the hall\'s only light: its hue, its place and its absence are the hall\'s', async () => {
  const values = { ...STILL, distance: 0.7, walls: 1.5 };
  const wall = [0.05, 0.25, 0.25, 0.75]; // the scene stands from 0.27 on
  const warm = part(await draw(WARM, values), ...wall);
  const cool = part(await draw(COOL, values), ...wall);
  assert.ok(warm[0] > warm[2] + 4 && cool[2] > cool[0] + 4, `warm ${warm}, cool ${cool}`);
  assert.ok(light(warm) > 12, `the wall is lit: ${light(warm)}`);
  assert.ok(light(part(await draw(made(192, 108, () => [0, 0, 0]), values), 0, 0, 1, 1)) < 0.6, 'a black scene lights nothing');
  assert.ok(light(part(await draw(WARM, { ...values, walls: 0 }), ...wall)) < 0.6, 'walls 0 leaves the hall black');
  const lamp = await draw(made(192, 108, (x) => (x > 0.75 ? [255, 255, 255] : [20, 20, 20])), values);
  const [near, far] = [light(part(lamp, 0.8, 0.3, 1, 0.7)), light(part(lamp, 0, 0.3, 0.2, 0.7))];
  assert.ok(near > 1.15 * far, `the lamp's side ${near}, the other ${far}`);
});

test('5. a dark scene\'s hall takes more than its share of the light, and no more than 2.4 times', async () => {
  const linear = (v) => (v > 10 ? ((v / 255 + 0.055) / 1.055) ** 2.4 : v / 255 / 12.92);
  const share = async (level) => {
    const drawn = await draw(made(192, 108, () => [level, level, level]), { ...STILL, distance: 0.7, walls: 1.5 });
    // The mean of the light itself, not of its levels, and of the hall alone: the scene stands from 0.27 on.
    return light(part({ ...drawn, rgb: drawn.rgb.map(linear) }, 0.05, 0.25, 0.25, 0.75)) / linear(level);
  };
  const bright = await share(200);
  const gain = (await share(60)) / bright;
  assert.ok(gain > 1.7 && gain < 2.1, `the dark scene's hall takes ${gain} times the share`);
  // A grey of 36 would ask for 3 times, and one of 25 for more than 4.
  for (const level of [36, 25]) {
    const most = (await share(level)) / bright;
    assert.ok(most > 2.3 && most < 2.5, `the hall of a grey of ${level} takes ${most} times the share`);
  }
});

test('6. a picture twice the size shows the same hall', async () => {
  const large = await draw(made(384, 216, bands([250, 120, 40])), { ...STILL, distance: 0.6 });
  const small = await draw(WARM, { ...STILL, distance: 0.6 });
  const halved = made(192, 108, (x, y) => part(large, x - 0.5 / 192, y - 0.5 / 108, x + 0.5 / 192, y + 0.5 / 108));
  assert.ok(compare(halved, small).mean < 5, `the two halls differ by ${compare(halved, small).mean} levels`);
});

test('7. the ketamine draft at intensity 0 is the input, and draws its view back by this effect', async () => {
  const names = DRAFT.effects.map((use) => use.effect);
  assert.ok(names.includes('receding') && !names.includes('visual-disconnection'));
  samePixels(await pageRender(session.page, WARM, DRAFT, 0, undefined, { seconds: 7 }), WARM);
});

for (const { name, profile } of HALLS) for (const intensity of [1, 0.5]) test(`8. at the ketamine draft's values at ${intensity} nothing jumps in the hall of ${name} in the first 3 minutes`, async () => {
  const found = await session.page.evaluate(async ({ picture, profile, intensity, rings, farthest }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/receding.js')).default;
    const gpu = createGpu(document.createElement('canvas'));
    const effect = module.create(gpu, { seed: 1 });
    const { width, height } = picture;
    const input = gpu.create(width, height, 'rgba8');
    gpu.upload(input, width, height, Uint8Array.from(atob(picture.base64), (c) => c.charCodeAt(0)));
    const output = gpu.create(width, height, 'rgba8');
    const place = profile.effects.findIndex((use) => use.effect === 'receding');
    const valuesAt = (seconds) => window.sensorium.values(profile, intensity, seconds)[place];
    const drawn = (seconds) => {
      effect.apply({ input, output, values: valuesAt(seconds), info: { seconds }, width, height });
      return gpu.readback(output);
    };
    /** How far the picture changes over 2 microseconds: the mean, and the share of the values that change by more than 4 levels. */
    const jump = (seconds) => {
      const [a, b] = [drawn(seconds - 1e-6), drawn(seconds + 1e-6)];
      let sum = 0, over = 0;
      for (let i = 0; i < a.length; i++) { sum += Math.abs(a[i] - b[i]); if (Math.abs(a[i] - b[i]) > 4) over += 1; }
      return { seconds, mean: (4 * sum) / (3 * a.length), over: (4 * over) / (3 * a.length) };
    };
    // The count of rows wraps where the rows gone by are whole; a row is at the scene where the rows between the frame's edge
    // and the scene, less those gone by, are whole. The draft's distance swings, so that is sought.
    const { pace } = valuesAt(0);
    const wraps = [];
    for (let n = 1; n / pace <= 180; n++) wraps.push(n / pace);
    const rows = (seconds) => Math.floor(rings / (1 - farthest * valuesAt(seconds).distance) - pace * seconds);
    const meetings = [];
    for (let t = 0; t < 180; t += 0.05) {
      if (rows(t) === rows(t + 0.05)) continue;
      let [a, b] = [t, t + 0.05];
      while (b - a > 1e-8) { const k = (a + b) / 2; if (rows(k) === rows(a)) a = k; else b = k; }
      meetings.push((a + b) / 2);
    }
    const worst = (times) => times.map(jump).sort((p, q) => q.mean - p.mean)[0];
    return { pace, wraps: wraps.length, meetings: meetings.length, wrap: worst(wraps), meeting: worst(meetings) };
  }, { picture: pictureArgs(made(320, 180, bands([250, 120, 40]))), profile, intensity, rings: RINGS, farthest: FARTHEST });
  console.log(JSON.stringify(found));
  // Every wrap that the hall's own pace has in 3 minutes, and about as many meetings: 54 at a pace of 0.3 and 21 at 0.12.
  const due = Math.floor(180 * found.pace + 1e-9);
  assert.ok(due >= 21 && found.wraps >= due - 1 && found.meetings >= due - 4, `${found.wraps} wraps and ${found.meetings} meetings`);
  for (const [what, { seconds, mean, over }] of [['as the count of rows wrapped', found.wrap], ['as a row came to the scene', found.meeting]]) {
    assert.ok(mean < 0.02 && over < 0.001, `${what}, at ${seconds} s, the picture jumped by ${mean} levels, ${(100 * over).toFixed(2)} percent of it by more than 4`);
  }
});

for (const intensity of [1, 0.5]) test(`9. at the ketamine draft's values at ${intensity} no line crosses the left wall where the grain comes round again`, async () => {
  const flat = made(320, 180, () => [200, 200, 200]);
  const place = DRAFT.effects.findIndex((use) => use.effect === 'receding');
  const times = Array.from({ length: 12 }, (_, i) => 1 + 1.7 * i);
  const steps = new Array(flat.height - 1).fill(0); // from each row to the next over the left 16 columns, on the mean
  for (const seconds of times) {
    const values = await session.page.evaluate(({ profile, intensity, seconds, place }) => window.sensorium.values(profile, intensity, seconds)[place], { profile: DRAFT, intensity, seconds, place });
    const { width, rgb } = await draw(flat, { ...values, sway: 0 }, seconds); // held level, so that the place is the middle row
    for (let y = 0; y < steps.length; y++) for (let i = 0; i < 48; i++) steps[y] += Math.abs(rgb[3 * width * (y + 1) + i] - rgb[3 * width * y + i]) / (48 * times.length);
  }
  const middle = steps[flat.height / 2 - 1];
  const others = steps.slice(45, 135).filter((_, i) => i !== 44).sort((a, b) => a - b);
  const said = `the middle rows differ by ${middle.toFixed(2)} levels, other rows by ${others[44].toFixed(2)} and at most ${others.at(-1).toFixed(2)}`;
  console.log(said);
  assert.ok(others[44] > 0.1, `the wall shows its grain: ${said}`);
  assert.ok(middle < 1.5 * others[44], said);
});

/** A grey picture with a band of its own colour along the left, right and top edges, 8 percent of the side wide. */
const BAND = 0.08;
const EDGES = { left: [220, 40, 40], right: [40, 200, 40], top: [40, 60, 220] };
const framed = (width, height) => made(width, height, (x, y) => (x < BAND ? EDGES.left : x > 1 - BAND ? EDGES.right : y < BAND ? EDGES.top : [128, 128, 128]));
/** How many pixels of the middle row (for the left and right bands) and of the middle column (for the top one) are within 30
 *  levels of each band's colour, and how many the scene at `distance` may give. */
function bandsSeen({ width, height, rgb }, distance) {
  const like = (x, y, colour) => colour.every((v, c) => Math.abs(rgb[3 * (y * width + x) + c] - v) <= 30);
  const count = (side, colour, at) => Array.from({ length: side }, (_, i) => like(...at(i), colour)).filter(Boolean).length;
  const row = (i) => [i, height >> 1], column = (i) => [width >> 1, i];
  return [['left', width, row], ['right', width, row], ['top', height, column]].map(([name, side, at]) => ({ name, seen: count(side, EDGES[name], at), most: BAND * side * shown(distance) + 2 }));
}

test('10. no part of the scene is seen twice while the walls come in, with the view still or swaying', async () => {
  assert.ok(LEAVES > 0.105 && LEAVES < 0.107 && shown(LEAVES - 1e-6) === 1 && shown(LEAVES + 0.01) < 1, `the scene leaves at ${LEAVES}`);
  assert.equal(shown(0.18), 1 - FARTHEST * 0.18);
  for (const [width, height] of [[320, 180], [180, 320]]) {
    const picture = framed(width, height);
    const cases = [...[0.06, 0.1, 0.14].map((distance) => ({ distance, sway: 0, seconds: [3] })), { distance: 0.06, sway: 1, seconds: [0, 2, 4, 6, 8, 10, 12, 14, 16] }];
    for (const { distance, sway, seconds } of cases) for (const at of seconds) {
      for (const { name, seen, most } of bandsSeen(await draw(picture, { distance, sway, pace: 0 }, at), distance)) {
        assert.ok(seen <= most, `${width} by ${height}, distance ${distance}, sway ${sway}, ${at} s: the ${name} band is ${seen} pixels wide, and ${most.toFixed(1)} is the most`);
        // It is there to be counted: the top band and the scene's edge lose a little to the hall's own soft edge.
        assert.ok(seen > 0.5 * most, `${width} by ${height}, distance ${distance}, sway ${sway}, ${at} s: only ${seen} pixels of the ${name} band are left`);
      }
    }
    // While the scene fills the frame, `sway` moves nothing: it would push the scene past its own edge.
    for (const distance of [0.06, 0.1]) samePixels(await draw(picture, { distance, sway: 1, pace: 0 }, 4), await draw(picture, { distance, sway: 0, pace: 0 }, 4), `sway moves the scene at ${distance}`);
  }
});

test('11. a red scene leaves the hall near grey, and does not turn it red', async () => {
  const drawn = await draw(made(192, 108, () => [255, 0, 0]), { ...STILL, distance: 0.7, walls: 1.5 });
  /** The mean over a part's pixels of the largest minus the smallest channel. */
  const strength = (x0, y0, x1, y1) => {
    let sum = 0, n = 0;
    for (let y = Math.round(y0 * 108); y < Math.round(y1 * 108); y++) for (let x = Math.round(x0 * 192); x < Math.round(x1 * 192); x++, n++) {
      const pixel = drawn.rgb.slice(3 * (y * 192 + x), 3 * (y * 192 + x) + 3);
      sum += Math.max(...pixel) - Math.min(...pixel);
    }
    return sum / n;
  };
  const [wall, floor] = [strength(0.05, 0.25, 0.25, 0.75), strength(0.3, 0.9, 0.7, 0.98)];
  console.log(`the wall's colour strength is ${wall.toFixed(1)}, the floor's ${floor.toFixed(1)}`);
  assert.ok(wall > 2 && wall <= 23, `the wall: ${wall}`);
  assert.ok(floor > 2 && floor <= 48, `the floor: ${floor}`);
});

test('12. in the ketamine draft\'s own order the place glides at 1 while the world in it sticks', async () => {
  // A small still picture, and of the draft's effects the hold and the two places alone, in the order the draft has them.
  const entries = await session.page.evaluate(() => window.sensorium.effects), sound = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/sound-effects.json'), 'utf8'));
  const taken = (v) => versionedWith(DRAFT, v, entries, () => true, null, sound);
  const place = (v) => taken(v).taken.find((t) => t.choice === 'place').option;
  const alone = ['frame-rate-suppression', 'receding', 'adrift'];
  for (const version of [0, Array.from({ length: 20 }, (_, v) => v).find((v) => place(v) === 'adrift')]) {
    const profile = taken(version).profile;
    profile.effects = profile.effects.filter((use) => alone.includes(use.effect));
    assert.equal(profile.effects.length, 3);
    const steps = await session.page.evaluate(async ({ picture, profile, version }) => {
      const { createGpu } = await import('./lib/gpu.js');
      const { createRenderer, Session } = await import('./lib/render.js');
      const { parseProfile } = await import('./lib/profile.js');
      const modules = (await import('./effects/index.js')).default;
      const named = new Map(modules.map((m) => [m.name, m]));
      delete profile.closed;
      const parsed = parseProfile(profile, window.sensorium.effects, (name) => named.has(name));
      const { width, height } = picture, rgb = Uint8Array.from(atob(picture.base64), (c) => c.charCodeAt(0));
      const image = new ImageData(width, height);
      for (let i = 0; i < width * height; i++) image.data.set([rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2], 255], 4 * i);
      const drawn = new Session(createRenderer(createGpu(document.createElement('canvas')), (name) => named.get(name)), width, height, parsed.effects.map((use) => use.effect), [], null, version);
      const changed = [];
      let last = null;
      for (let i = 0; i <= 24; i++) {
        const seconds = 14 + i / 24;
        const { data } = drawn.frame(image, window.sensorium.values(profile, 1, seconds), { index: i, seconds, repeat: false }, {});
        const now = Uint8Array.from(data);
        if (last) changed.push(now.reduce((n, v, k) => n + (v !== last[k] ? 1 : 0), 0));
        last = now;
      }
      drawn.dispose();
      return changed;
    }, { picture: pictureArgs(WARM), profile, version });
    console.log(`version ${version}, ${place(version)}: ${steps.filter((n) => n > 0).length} of ${steps.length} frames are new, the least of them in ${Math.min(...steps)} values`);
    assert.equal(steps.length, 24);
    assert.ok(steps.every((n) => n > 0), `version ${version}, ${place(version)}: frames stand still: ${steps}`);
  }
});

/** The draft's values of the hall at an intensity and a second. */
const valuesOf = (profile, intensity, seconds) => session.page.evaluate(({ profile, intensity, seconds }) => window.sensorium.values(profile, intensity, seconds)[profile.effects.findIndex((use) => use.effect === 'receding')], { profile, intensity, seconds });

/** How far any two of the three halls differ at the least, in levels, at 0.7 and at 1: under half of the 5.2 measured on 2026-12-26. */
const APART = 2.5;
/** The most that a row of the floor under the world may be brighter than the one above it, in levels, and between what the vault's line rises
 *  over it under `arches`. Measured on 2026-12-26: 0.8 at the most, 30 in `beams` with the old mirror, and 5.3 under `arches`: 0.6 where
 *  its floor mirrors upright sides alone, and 15 where it fades as the others do. */
const RING = 3, VAULT = [2.5, 10];
test('13. the ketamine draft has three halls, and any two are two pictures', async () => {
  assert.deepEqual(HALLS.map((hall) => hall.name), ['arches', 'bore', 'beams']);
  let least = Infinity;
  for (const intensity of [0.7, 1]) {
    const pictures = await drawEach(WARM, await Promise.all(HALLS.map(({ profile }) => valuesOf(profile, intensity, 15))), 15);
    pictures.forEach((a, i) => pictures.slice(0, i).forEach((b, j) => {
      const { mean } = compare(a, b);
      least = Math.min(least, mean);
      assert.ok(mean > APART, `${HALLS[i].name} and ${HALLS[j].name} differ by ${mean} levels at ${intensity}`);
    }));
  }
  console.log(`any two halls differ by ${least.toFixed(2)} levels or more`);
  // Under the world's own likeness in the floor lies nothing: down the frame's middle no row is brighter than the one above it.
  const flat = made(320, 180, () => [200, 200, 200]);
  // Under `arches` the vault's own line does lie there, as it did before there were three halls.
  for (const { name, profile } of HALLS) {
    // At the version's own distance at 15 seconds, and at the farthest that a spread and the swing take it: there more of the
    // floor's likeness of the vault is in the frame, in `beams` above all.
    for (const distance of [null, 0.97]) {
      const values = { ...await valuesOf(profile, 1, 15), sway: 0 };
      if (distance) values.distance = distance;
      const picture = await draw(flat, values, 15);
      const rows = Array.from({ length: 14 }, (_, i) => light(part(picture, 0.4, 0.86 + i / 100, 0.6, 0.87 + i / 100)));
      const rise = Math.max(...rows.slice(1).map((v, i) => v - rows[i]));
      console.log(`${name} at ${values.distance.toFixed(2)}: the floor's rows rise by at most ${rise.toFixed(2)} levels, from ${rows[0].toFixed(1)} to ${rows.at(-1).toFixed(1)}`);
      if (name === 'arches') { assert.ok(!distance || (rise > VAULT[0] && rise < VAULT[1]), `the vault's line in the floor of the arches rises by ${rise} levels`); continue; }
      assert.ok(rise < RING, `${name} at ${values.distance}: a line of light ${rise} levels over the row above it lies in the floor`);
    }
  }
});

test('14. two seeds sway the same hall in two ways, and the seed 0 sways as the effect did before', async () => {
  const values = { distance: 0.85, sway: 0.8 };
  const [one, two, again] = [(await drawEach(WARM, [values], 15, 1))[0], (await drawEach(WARM, [values], 15, 2))[0], (await drawEach(WARM, [values], 15, 1))[0]];
  samePixels(one, again);
  const { mean } = compare(one, two);
  console.log(`two seeds differ by ${mean.toFixed(2)} levels`);
  assert.ok(mean > 1, `two seeds give pictures only ${mean} levels apart`);
  assert.deepEqual(phasesOf(0), [0, 0.3, 0.2, 0.6]);
  // Each of the four swings hangs on the seed: over eight seeds none of them begins twice at one place, or where the seed 0 does.
  const phases = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(phasesOf);
  for (const k of [0, 1, 2, 3]) assert.equal(new Set(phases.map((four) => four[k])).size, 9, `swing ${k}: ${phases.map((four) => four[k])}`);
  for (const phase of phases.flat()) assert.ok(phase >= 0 && phase < 1);
});

/** A small picture of coloured squares with fine upright stripes in them. */
const SQUARES = made(480, 270, (x, y) => [[200, 60, 50], [60, 150, 90], [220, 170, 80], [70, 90, 190]][(Math.floor(x * 40) + Math.floor(y * 22.5)) % 4].map((v) => v * (Math.floor(x * 240) % 2 ? 1 : 0.75)));
test('15. through the ketamine draft the far world is grey and soft, and more so at 1, and the place of lights has its own blur', async () => {
  const entries = await session.page.evaluate(() => window.sensorium.effects), sound = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/sound-effects.json'), 'utf8'));
  const version = (v) => versionedWith(DRAFT, v, entries, () => true, null, sound);
  const hall = version(0).profile;
  hall.effects.find((use) => use.effect === 'blinks').params.closed = [[0, 0]];
  /** In the middle of the world, `half` of the frame to a side: the largest less the smallest channel, and the step to the next pixel. */
  const seen = ({ width, height, rgb }, half) => {
    let [colour, step, n] = [0, 0, 0];
    for (let y = Math.round(height * (0.5 - half)); y < height * (0.5 + 0.6 * half); y++) for (let x = Math.round(width * (0.5 - half)); x < width * (0.5 + half); x++, n++) {
      const i = 3 * (y * width + x), one = [0, 1, 2].map((c) => rgb[i + c]), next = [0, 1, 2].map((c) => rgb[i + 3 + c]);
      colour += Math.max(...one) - Math.min(...one);
      step += Math.abs(one[0] + one[1] + one[2] - next[0] - next[1] - next[2]) / 3;
    }
    return { colour: colour / n, step: step / n };
  };
  const [middling, top] = [seen(await pageRender(session.page, SQUARES, hall, 0.5, undefined, { seconds: 22 }), 0.26), seen(await pageRender(session.page, SQUARES, hall, 1, undefined, { seconds: 22 }), 0.13)];
  const said = `colour ${middling.colour.toFixed(1)} at 0.5 and ${top.colour.toFixed(1)} at 1, step ${middling.step.toFixed(2)} and ${top.step.toFixed(2)}`;
  console.log(said);
  // Measured on 2026-12-26: 61.2, 13.2, 9.33 and 4.89. With the blur before the places 16.9 and 6.31 at 1; with the grey of before 68.5 and
  // 38.2; with the blur of before 12.90 and 5.97.
  assert.ok(middling.colour < 65 && top.colour < 22 && top.colour > 6, said);
  assert.ok(middling.step < 11 && top.step < 5.4 && top.step > 2.5, said);
  // The place of lights keeps the narrower blur that it was made with.
  const blurOf = (v) => version(v).profile.effects.find((use) => use.effect === 'visual-acuity-suppression').params.blur;
  const lights = [1, 2, 3, 4, 5].find((v) => version(v).taken[0].option === 'lights');
  assert.equal(blurOf(lights).at(-1)[1], 0.0135);
  assert.ok(blurOf(0).at(-1)[1] > 1.2 * blurOf(lights).at(-1)[1], 'the hall\'s blur is the wider');
});

test('16. the first touch of `ribs` in the bare tunnel draws no broken ring: no pixel changes by much', async () => {
  const flat = made(320, 180, () => [200, 200, 200]), values = { ...await valuesOf(HALLS.find((hall) => hall.name === 'bore').profile, 1, 15), distance: 0.85 };
  const [none, ...some] = await drawEach(flat, [0, 0.02, 0.05, 0.2].map((ribs) => ({ ...values, ribs })), 15);
  const most = some.map((picture) => compare(picture, none).max);
  console.log(`a level changes by at most ${most.join(', ')} at ribs of 0.02, 0.05 and 0.2`);
  assert.ok(most[0] < 12 && most[1] < 25, `the first of the columns lights a pixel by ${most} levels`);
  assert.ok(most[2] > most[0], 'and columns do come');
});

test('no console errors or failed requests while the hall was drawn', () => {
  assert.deepEqual(session.problems, []);
});
