// What a blink changes keeps its shape (FX-109): `object-alteration`'s map from where a point is drawn to where it is read, in
// its JavaScript copy (`readAt`), over the page's room and moss path, the dream's street and an upright piece of the room (and the
// hillside where it says so), versions 0 to 31, the first six blinks of each. And on the hillside, where nothing is a thing, a
// blink changes nothing (DR-22). The coarse light the effect chooses by is read from the pictures once,
// in the page; all else is arithmetic in node. Every figure is guessed.
// 1. At the deliriant draft's values at 0.5 and at 1: near points of the picture are nowhere read less than 0.5 nor more than
//    1.6 times as far apart as they are drawn, by differences over a finer grid than the effect's own, and nowhere the other
//    way round. The same for the change at a third and two thirds of its size, as on the way down from the top, in versions 0 to 5.
// 2. The same limits at the top of every parameter, with the smallest squares there are, the hillside too: the limit is the effect's, not a profile's.
// 3. On a light profile with squares of 0.16 (the hillside too) and the largest `tilt`, `stretch` and `shift` there are: in nine things of
//    ten the middle is carried 0.03 of the height or more, or the thing turns by 6 degrees or more, so the limit of 1 and 2 leaves room for
//    a change that is seen. In the draft at 1, which asks for half of that (DR-22), 0.015 and 3 degrees. On every picture and in every
//    version of the draft at least one thing changes at a blink.
// 4. The copy reads where the shader reads: over a picture whose colours say where each pixel is, within 0.05 pixel.
// 5. What is read beyond the picture is the picture mirrored. Over the 192 blinks of the draft at 1, the strip of it at an edge is deeper than 0.02 of the
//    height at 30 blinks or fewer in the room and 70 on the upright room, and nowhere deeper than 0.045 and 0.06. Round 1 had 113 and 102.
// 6. The zones of two things of one blink never meet, and both of them are drawn (in 4, with two things).
// 7. DR-22: at the draft's values at 0.7, on each of the 240 frames of the page's clip of the hillside no square scores `apart` or
//    more, and on one of them versions 0 to 31 change nothing at blinks 0 to 2. In the room and the street each of those blinks
//    changes at least one thing.
// 8. What 7 counts is what is drawn: version 0 of the hillside, the room and the street, with the draft's `object-alteration` and
//    `blinks` alone. The open frames after a blink are the input but for the zones of the things counted for that blink, and each
//    of those has changed by 4 levels or more on average over its square. On the hillside they are the input.
// Broken to prove it: ZONE at 1.6 with `held` taken out fails 1 and 2; SIZES at 0.625 and 1.375, a quarter where today's is
// about a third, fails 3; the shader's weight read from 1.1 half-sides on fails 4; `besideEdge` left out fails 5; `meet` that says no fails 6, and the shader's second thing left out fails 4 and 8;
// `apart` left out fails 7 and 8, and left out only where the effect draws it fails 8.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from './support.mjs';
import { ready } from './pagetools.mjs';
import { ZONE, candidatesOf, freshOf, readAt, stripOf } from '../effects/object-alteration.js';
import { versionSeed } from '../lib/seed.js';

const PICTURES = [['hillside', './scenes/hillside.jpg'], ['room', './scenes/room.jpg'], ['moss path', './photo.png'], ['street', './scenes/dream/street.jpg'], ['upright room', './scenes/room.jpg', 540, 960]];
const VERSIONS = Array.from({ length: 32 }, (_, v) => v);
const SPELLS = [0, 1, 2, 3, 4, 5];
/** The pictures the draft changes a thing in: not the hillside (DR-22). */
const withThings = () => grids.filter(({ name }) => name !== 'hillside');
const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/deliriants-draft.json'), 'utf8'));
const place = draft.effects.findIndex((e) => e.effect === 'object-alteration');
/** A curve's value at `x`, straight between its points. */
const valueAt = (curve, x) => {
  const i = curve.findIndex(([at]) => at >= x);
  if (i <= 0) return i < 0 ? curve.at(-1)[1] : curve[0][1];
  const [[x0, y0], [x1, y1]] = [curve[i - 1], curve[i]];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
};
const draftAt = (level) => Object.fromEntries(Object.entries(draft.effects[place].params).map(([name, curve]) => [name, valueAt(curve, level)]));

let site, browser, session, grids;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  grids = await session.page.evaluate(async (pictures) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { coarseLightOf } = await import('./effects/apparitions.js');
    const gpu = createGpu(document.createElement('canvas'));
    const light = coarseLightOf(gpu);
    const out = [];
    for (const [name, url, width = 960, height = 540] of pictures) {
      const image = await createImageBitmap(await (await fetch(url)).blob());
      const context = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
      const scale = Math.max(width / image.width, height / image.height);
      context.drawImage(image, (width - image.width * scale) / 2, (height - image.height * scale) / 2, image.width * scale, image.height * scale);
      const texture = gpu.acquire(width, height, 'rgba8');
      gpu.upload(texture, width, height, context.getImageData(0, 0, width, height).data);
      const { w, h, step, lum } = light(texture, width, height);
      gpu.release(texture);
      out.push({ name, width, height, grid: { w, h, step, lum: [...lum] } });
    }
    return out;
  }, PICTURES);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** Every new thing of the versions and blinks at `values`: [{ version, spell, patch }], worked out once. */
const found = new Map();
function thingsOf({ name, grid, width, height }, values, versions = VERSIONS, spells = SPELLS) {
  const key = JSON.stringify([name, values, versions, spells]);
  if (!found.has(key)) found.set(key, versions.flatMap((version) => spells.flatMap((spell) => freshOf(grid, width, height, values, versionSeed(version, place, 'object-alteration'), spell).map((patch) => ({ version, spell, patch })))));
  return found.get(key);
}

/** The least and most singular value and the least determinant of a patch's map, by differences of 0.4 pixel over 30 radii and 28 directions. */
function measured(patch) {
  let [least, most, turned] = [Infinity, 0, Infinity];
  for (let i = 0; i <= 30; i++) for (let j = 0; j < 28; j++) {
    const [far, way] = [(i / 30) * (ZONE + 0.02) * patch.h, (2 * Math.PI * (j + 0.3)) / 28];
    const [x, y] = [patch.x + far * Math.cos(way), patch.y + far * Math.sin(way)];
    const [l, r, u, d] = [readAt(patch, x - 0.2, y), readAt(patch, x + 0.2, y), readAt(patch, x, y - 0.2), readAt(patch, x, y + 0.2)];
    const [a, b, c, f] = [r[0] - l[0], d[0] - u[0], r[1] - l[1], d[1] - u[1]].map((v) => v / 0.4);
    const [sum, det] = [a * a + b * b + c * c + f * f, a * f - b * c];
    const root = Math.sqrt(Math.max(sum * sum - 4 * det * det, 0));
    least = Math.min(least, Math.sqrt(Math.max((sum - root) / 2, 0)));
    most = Math.max(most, Math.sqrt((sum + root) / 2));
    turned = Math.min(turned, det);
  }
  return { least, most, turned };
}
const scaled = (p, k) => ({ ...p, tilt: k * p.tilt, stretch: k * p.stretch, dx: k * p.dx, dy: k * p.dy });
/** The extremes over `things`, each at the shares `shares` of its change. */
function extremes(things, shares = [1]) {
  const all = things.flatMap(({ patch }) => shares.map((k) => measured(scaled(patch, k))));
  return { least: Math.min(...all.map((m) => m.least)), most: Math.max(...all.map((m) => m.most)), turned: Math.min(...all.map((m) => m.turned)) };
}
const keepsShape = (got, where) => {
  console.log(`# ${where}: read between ${got.least.toFixed(3)} and ${got.most.toFixed(3)} times as far apart as drawn, least determinant ${got.turned.toFixed(3)}`);
  assert.ok(got.least >= 0.5 && got.most <= 1.6, `${where}: near points are read ${got.least} to ${got.most} times as far apart as they are drawn`);
  assert.ok(got.turned > 0, `${where}: the picture is folded over`);
};

test('at a blink no part of the picture is drawn over twice as large or under 1 / 1.6 of its size, and none is folded', () => {
  for (const picture of withThings()) for (const level of [0.5, 1]) {
    const things = thingsOf(picture, draftAt(level));
    assert.ok(things.length >= VERSIONS.length, `${picture.name}: ${things.length} things`);
    keepsShape(extremes(things), `${picture.name} at ${level}, ${things.length} things`);
    keepsShape(extremes(things.filter(({ version }) => version < 6), [1 / 3, 2 / 3]), `${picture.name} at ${level}, on the way down`);
  }
});

test('no profile can fold a picture: the same at the top of every parameter, with small squares', () => {
  const most = { amount: 1, tilt: 12, stretch: 0.2, shift: 0.05, patches: 3, keep: 0, least: 1, smallest: 0.08, largest: 0.1, whole: 0 };
  for (const picture of grids) {
    const things = thingsOf(picture, most, [0, 1, 2, 3]);
    assert.ok(things.length >= 24, `${things.length} things`);
    keepsShape(extremes(things), `${picture.name}, squares of a tenth of the height, ${things.length} things`);
  }
});

test('nine things of ten are carried or turned as far as they are asked, and every blink changes one', () => {
  const small = { amount: 1, tilt: 12, stretch: 0.2, shift: 0.05, least: draftAt(1).least, patches: 2, smallest: 0.16, largest: 0.16, whole: 0 };
  for (const [name, values, pictures, far, turn] of [['the draft at 1', draftAt(1), withThings(), 0.015, 3], ['squares of 0.16', small, grids, 0.03, 6]]) for (const picture of pictures) {
    const things = thingsOf(picture, values);
    // The point drawn from the thing's middle is where the change carried that middle to.
    const carried = things.map(({ patch }) => Math.hypot(patch.dx, patch.dy) / picture.height);
    const seen = things.filter(({ patch }, i) => carried[i] >= far || Math.abs(patch.tilt) >= turn).length;
    const blinks = new Set(things.map(({ version, spell }) => `${version} ${spell}`)).size;
    const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
    console.log(`# ${name}, ${picture.name}: ${things.length} things at ${blinks} blinks, ${seen} of them carried or turned enough; the middle one is carried ${middle(carried).toFixed(3)} and turned ${middle(things.map(({ patch }) => Math.abs(patch.tilt))).toFixed(1)} degrees`);
    assert.equal(blinks, VERSIONS.length * SPELLS.length, `${name}, ${picture.name}: a blink changed nothing`);
    assert.ok(seen >= 0.9 * things.length, `${name}, ${picture.name}: only ${seen} of ${things.length} things are carried ${far} or turned ${turn} degrees`);
  }
});

test('the strip mirrored at the picture\'s edge is rare and never deep', () => {
  for (const [name, most, deepestOf] of [['room', 30, 0.045], ['upright room', 70, 0.06]]) {
    const picture = grids.find((g) => g.name === name);
    const deepest = new Map();
    for (const { version, spell, patch } of thingsOf(picture, draftAt(1))) {
      const key = `${version} ${spell}`;
      deepest.set(key, Math.max(deepest.get(key) ?? 0, stripOf(patch, picture.width, picture.height)));
    }
    const deep = [...deepest.values()].filter((d) => d > 0.02).length;
    console.log(`# ${name}: a strip deeper than 0.02 of the height at ${deep} of ${deepest.size} blinks, the deepest ${Math.max(...deepest.values()).toFixed(3)}`);
    assert.equal(deepest.size, VERSIONS.length * SPELLS.length);
    assert.ok(deep <= most, `${name}: ${deep} blinks have a strip deeper than 0.02`);
    assert.ok(Math.max(...deepest.values()) <= deepestOf, `${name}: a strip of ${Math.max(...deepest.values())}`);
  }
});

test('the zones of two things of one blink never meet', () => {
  let pairs = 0;
  for (const picture of grids) {
    const blinks = new Map();
    for (const { version, spell, patch } of thingsOf(picture, draftAt(1))) blinks.set(`${version} ${spell}`, [...(blinks.get(`${version} ${spell}`) ?? []), patch]);
    for (const [key, [a, b]] of blinks) {
      if (!b) continue;
      pairs++;
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= ZONE * (a.h + b.h) - 1e-6, `${picture.name}, ${key}: two zones meet`);
    }
  }
  assert.ok(pairs > 500, `${pairs} blinks change two things`);
});

test('the JavaScript copy of the map reads where the shader reads', async () => {
  const [width, height] = [480, 180];
  const got = await session.page.evaluate(async ({ width, height }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const tools = await import('./effects/object-alteration.js');
    const { COLOUR_GLSL } = await import('./lib/colour-glsl.js');
    const gpu = createGpu(document.createElement('canvas'));
    // Red and green are in linear light the pixel's own place, with two light squares for the effect to choose.
    const where = gpu.program('test/where', `out vec4 outColour;\n${COLOUR_GLSL}\nvoid main() { vec2 p = gl_FragCoord.xy; bool thing = (abs(p.x - 100.0) < 24.0 || abs(p.x - 370.0) < 24.0) && abs(p.y - 90.0) < 24.0; outColour = vec4(linearToSrgb(vec3(p.x / ${width}.0, p.y / ${height}.0, thing ? 1.0 : 0.0)), 1.0); }`);
    const back = gpu.program('test/back', `uniform sampler2D uImage;\nout vec4 outColour;\n${COLOUR_GLSL}\nvoid main() { outColour = vec4(srgbToLinear(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb), 1.0); }`);
    const [input, output, linear] = [0, 1, 2].map(() => gpu.acquire(width, height, 'rgba32f'));
    gpu.pass({ program: where, target: input });
    const made = tools.default.create(gpu, { seed: 5 });
    made.apply({ input, output, width, height, info: { repeat: false, shut: 1, spell: 0, moved: { x: 0, y: 0, turn: 0, zoom: 1 } }, values: { amount: 1, tilt: 12, stretch: 0.2, shift: 0.05, patches: 2, keep: 0, least: 0.75, smallest: 0.24, largest: 0.3, whole: 1 } });
    gpu.pass({ program: back, inputs: { uImage: output }, target: linear });
    return { patches: tools.seen.patches, read: [...gpu.readFloats(linear)] };
  }, { width, height });
  assert.equal(got.patches.length, 2);
  let worst = 0;
  const carried = [0, 0];
  for (let y = 2; y < height - 2; y += 3) for (let x = 2; x < width - 2; x += 3) {
    const i = got.patches.findIndex((p) => Math.hypot(x - p.x, y - p.y) < ZONE * p.h);
    const [u, v] = i >= 0 ? readAt(got.patches[i], x, y) : [x, y];
    if (u < 1 || v < 1 || u > width - 2 || v > height - 2) continue; // mirrored at the edge
    const k = 4 * (y * width + x);
    worst = Math.max(worst, Math.hypot(got.read[k] * width - 0.5 - u, got.read[k + 1] * height - 0.5 - v));
    if (i >= 0) carried[i] += Math.hypot(u - x, v - y) > 1;
  }
  console.log(`# the two differ by at most ${worst.toFixed(4)} pixel; ${carried.join(' and ')} of the points read are carried more than a pixel`);
  assert.ok(Math.min(...carried) > 300, `${carried} points are carried`);
  assert.ok(worst < 0.05, `the copy is ${worst} pixels off the shader`);
});

const at07 = draftAt(0.7);
const seedOf = (version) => versionSeed(version, place, 'object-alteration');

test('on the hillside no blink changes anything, and in the room and the street every blink does', async () => {
  const [width, height] = [640, 360]; // the size the page opens at
  // One call a stretch of the clip, so that no call is long on a slow machine.
  const frames = [];
  for (let from = 0; from < 240; from += 40) {
    frames.push(...await session.page.evaluate(async ({ from, width, height }) => {
      const { createGpu } = await import('./lib/gpu.js');
      const { coarseLightOf } = await import('./effects/apparitions.js');
      const gpu = (window.lightGpu ??= createGpu(document.createElement('canvas')));
      const light = (window.lightOf ??= coarseLightOf(gpu));
      const context = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
      const out = [];
      for (let i = from; i < from + 40; i++) {
        const frame = await createImageBitmap(await window.sensorium.testFrame(i, 'hillside'));
        context.drawImage(frame, 0, 0, width, height);
        const texture = gpu.acquire(width, height, 'rgba8');
        gpu.upload(texture, width, height, context.getImageData(0, 0, width, height).data);
        const { w, h, step, lum } = light(texture, width, height);
        gpu.release(texture);
        out.push({ w, h, step, lum: [...lum] });
      }
      return out;
    }, { from, width, height }));
  }
  assert.equal(frames.length, 240);
  const best = frames.map((grid) => Math.max(...candidatesOf(grid, width, height, at07.largest, at07.whole, at07.smallest).map((c) => c.score)));
  console.log(`# the best square of the hillside's clip scores ${Math.min(...best).toFixed(4)} to ${Math.max(...best).toFixed(4)}; the draft takes ${at07.apart} or more`);
  assert.ok(Math.max(...best) < at07.apart, `a square of frame ${best.indexOf(Math.max(...best))} scores ${Math.max(...best)}`);
  const changed = (grid, w, h, version, spell) => freshOf(grid, w, h, at07, seedOf(version), spell).length;
  for (const version of VERSIONS) for (const spell of [0, 1, 2]) {
    assert.equal(changed(frames[100], width, height, version, spell), 0, `the hillside, version ${version}, blink ${spell}: a thing is changed`);
    for (const name of ['room', 'street']) {
      const picture = grids.find((g) => g.name === name);
      assert.ok(changed(picture.grid, picture.width, picture.height, version, spell) >= 1, `the ${name}, version ${version}, blink ${spell}: nothing is changed`);
    }
  }
});

test('what is counted is what is drawn: after a blink the picture differs where the things are and nowhere else', async () => {
  const { format, name: called, class: kind, about } = draft;
  const profile = { format, name: called, class: kind, about, effects: draft.effects.filter((e) => ['object-alteration', 'blinks'].includes(e.effect)) };
  const seeds = profile.effects.map((e) => versionSeed(0, draft.effects.indexOf(e), e.effect)); // each entry's own, by its place in the whole draft
  for (const name of ['hillside', 'room', 'street']) {
    const got = await session.page.evaluate(async ({ url, profile, seeds, width, height }) => {
      const { coarseLightOf } = await import('./effects/apparitions.js');
      const { createGpu } = await import('./lib/gpu.js');
      const { seen } = await import('./effects/object-alteration.js');
      const image = await createImageBitmap(await (await fetch(url)).blob());
      const context = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
      const scale = Math.max(width / image.width, height / image.height);
      context.drawImage(image, (width - image.width * scale) / 2, (height - image.height * scale) / 2, image.width * scale, image.height * scale);
      const input = context.getImageData(0, 0, width, height);
      const gpu = (window.lightGpu ??= createGpu(document.createElement('canvas')));
      const texture = gpu.acquire(width, height, 'rgba8');
      gpu.upload(texture, width, height, input.data);
      const { w, h, step, lum } = (window.lightOf ??= coarseLightOf(gpu))(texture, width, height);
      gpu.release(texture);
      const clip = window.sensorium.clip(profile, { allowFlicker: true, seeds });
      const open = new Map(); // the first open frame after each blink, as how far each pixel is from the input
      let shut = null;
      try {
        for (let i = 0; i < 160 && open.size < 2; i++) {
          const frame = clip.frame(input, 0.7, {}, { seconds: i / 2 });
          if (seen.shut >= 0.999) shut = seen.spell;
          if (shut === null || seen.shut > 0 || open.has(shut)) continue;
          const away = [];
          for (let k = 0; k < width * height; k++) away.push(Math.max(...[0, 1, 2].map((c) => Math.abs(frame.data[4 * k + c] - input.data[4 * k + c]))));
          open.set(shut, away);
        }
      } finally {
        clip.dispose();
      }
      return { grid: { w, h, step, lum: [...lum] }, open: [...open] };
    }, { url: PICTURES.find(([n]) => n === name)[1], profile, seeds, width: 480, height: 270 });
    assert.equal(got.open.length, 2, `${name}: ${got.open.length} blinks`);
    for (const [spell, away] of got.open) {
      const things = freshOf(got.grid, 480, 270, at07, seedOf(0), spell);
      assert.equal(things.length > 0, name !== 'hillside', `${name}, blink ${spell}: ${things.length} things are counted`);
      const outside = away.filter((d, k) => d > 0 && !things.some((p) => Math.hypot((k % 480) - p.x, Math.floor(k / 480) - p.y) < ZONE * p.h + 1)).length;
      assert.equal(outside, 0, `${name}, blink ${spell}: ${outside} pixels differ where nothing was counted`);
      const means = things.map((p) => {
        const square = away.filter((_, k) => Math.abs((k % 480) - p.x) <= p.h && Math.abs(Math.floor(k / 480) - p.y) <= p.h);
        return square.reduce((a, b) => a + b, 0) / square.length;
      });
      console.log(`# ${name}, blink ${spell}: ${things.length} things, changed by ${means.map((m) => m.toFixed(1)).join(' and ') || 'nothing'} levels over their squares`);
      assert.ok(means.every((m) => m >= 4), `${name}, blink ${spell}: a thing that was counted was not changed: ${means}`);
    }
  }
});

test('no console errors or failed requests', () => {
  assert.deepEqual(session.problems, []);
});
