// FX-57: each version of the DMT draft's top a world of its own (web/effects/geometry.js, a page prototype). Checked here:
// the five worlds and their looks (check 1), the first stay drawn at places 1 (check 2), no hall under 12 folds (check 3),
// the dissolve between places (check 4), the being that shows what is behind it (check 5), today's pixels kept at places 0,
// in the draft at 0.8 and in FX-44's turns against the module as it was (geometry-places-before.mjs, held by its hash;
// check 6), and repeatable frames (check 7). FX-111: a flare and a fall to black keep the drawing in sight and mix their two places. Every figure the code uses is guessed; these tests say only that the code does
// what the order asks. Nothing here is shown to a person.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): At `places` 0, in
// FX-44's turns and in the DMT draft at 0.8 (versions 0 and 4) the module draws the pixels the module as it was
// draws (`geometry-places-before.mjs`, geometry.js at 8992ff4, held by its hash); the being's see-through not gated
// to `places` failed the first two.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { ready, samePixels, pictureArgs } from './pagetools.mjs';
import { placeAt, placesOf, staysOf, stayValues, worldOf, stayCountOf, changeKind, lookOf, WORLDS, WHOS, HALL_LEAST_FOLDS } from '../effects/geometry.js';
import { versionSeed } from '../lib/seed.js';

// The draft as it was before FX-77 drew its top as spaces: these tests are of the flat places, which `space` 0 still draws.
const DRAFT = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/tests/dmt-flat.json'), 'utf8'));
const GEOMETRY_PLACE = DRAFT.effects.findIndex((use) => use.effect === 'geometry');
const BEFORE_FILE = path.join(ROOT, 'web/tests/geometry-places-before.mjs');
// The text of geometry-places-before.mjs: web/effects/geometry.js at 8992ff4, before FX-57, with the header, import and
// program keys its own header names, and the mend of the wheel's and the being's clocks. When a change is meant to move
// pixels at `places` 0, the copy and the tests of check 6 that load it are removed in that change.
const BEFORE_SHA256 = '04fc47d1649e9161aabb983a9eb3b5a6d2fec90a78104e2afc55b94b6cf5fa0d';

let site, browser, session, folder;
const pictures = {};

before(async () => {
  folder = tempFolder('geometry-worlds');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  const file = path.join(folder, 'scene.png');
  uv(['sensorium', 'synth', 'scene', file]);
  pictures.scene = { file, ...readPng(file) };
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** A profile of geometry alone: its strengths rise from 0 at intensity 0 to their value at 1, the rest hold. */
function geometryProfile(values) {
  const STRENGTH = ['amount', 'takeover', 'bloom', 'neon', 'face', 'wheel', 'space'];
  const params = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, [[0, STRENGTH.includes(k) ? 0 : v], [1, v]]]));
  return { format: 1, name: 'made-for-a-test', class: 'test', about: 'x', effects: [{ effect: 'geometry', standing: 'guessed', source: 'x', params }] };
}

/**
 * A profile drawn by the page's API with `geometry` taken from `moduleFile` (the page's own, or the module as it was),
 * each in an API and a canvas of its own, as RGB. `options` are render's (seconds, seeds, sinceTop, topLasts, version).
 */
function drawWith(page, picture, moduleFile, profile, intensity, options) {
  return page.evaluate(async ({ picture, moduleFile, profile, intensity, options }) => {
    window.fx57apis ??= {};
    if (!window.fx57apis[moduleFile]) {
      const { createApi } = await import('./lib/api.js');
      const { createGpu } = await import('./lib/gpu.js');
      const own = (await import(moduleFile)).default;
      const modules = (await import('./effects/index.js')).default.map((m) => (m.name === 'geometry' ? own : m));
      const effects = await (await fetch('effects.json')).json();
      window.fx57apis[moduleFile] = createApi({ effects, modules, gpu: createGpu(document.createElement('canvas')) });
    }
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const out = await window.fx57apis[moduleFile].public.render(new ImageData(bytes, picture.width, picture.height), profile, intensity, undefined, { allowFlicker: true, ...options });
    const rgb = [];
    for (let k = 0; k < out.data.length; k += 4) rgb.push(out.data[k], out.data[k + 1], out.data[k + 2]);
    return { width: out.width, height: out.height, rgb };
  }, { picture: pictureArgs(picture), moduleFile, profile, intensity, options });
}

const NOW = './effects/geometry.js';
const THEN = './tests/geometry-places-before.mjs';

/** Geometry alone, drawn by the page's own module, with `seconds`, a seed, and sinceTop and topLasts where given. */
function drawGeometry(values, seconds, seed, { sinceTop = null, topLasts = null, intensity = 1 } = {}) {
  return drawWith(session.page, pictures.scene, NOW, geometryProfile(values), intensity, { seconds, seeds: [seed], sinceTop, topLasts });
}

/** The starts, lengths and places of the stays of a hold of `lasts` seconds in stays of about `visits`, at places 1. */
function stays(seed, visits, lasts) {
  const count = stayCountOf(visits, lasts, worldOf(seed));
  const lengths = staysOf(seed, 1, count, lasts);
  const starts = lengths.map((_, n) => lengths.slice(0, n).reduce((a, b) => a + b, 0));
  return { count, lengths, starts, list: placesOf(seed, 1, count) };
}

/** Each pixel's luminance, in levels. */
function luminance({ rgb }) {
  const ys = [];
  for (let k = 0; k < rgb.length; k += 3) ys.push(0.2126 * rgb[k] + 0.7152 * rgb[k + 1] + 0.0722 * rgb[k + 2]);
  return ys;
}

/** The spread of a frame's luminance, its 90th less its 10th percentile, in levels: under a few in a flat field. */
function spread(got) {
  const ys = luminance(got).sort((a, b) => a - b);
  return ys[Math.floor(0.9 * (ys.length - 1))] - ys[Math.floor(0.1 * (ys.length - 1))];
}

/** The mean absolute difference of two frames over every channel, in levels. */
function meanDifference(a, b) {
  let total = 0;
  for (let k = 0; k < a.rgb.length; k++) total += Math.abs(a.rgb[k] - b.rgb[k]);
  return total / a.rgb.length;
}

/** A colour's hue in turns (0 to 1) and saturation, measured from each channel of a linear colour to the power 1/2.2. */
function hueOf([r, g, b]) {
  const [R, G, B] = [r, g, b].map((c) => c ** (1 / 2.2));
  const top = Math.max(R, G, B);
  const d = top - Math.min(R, G, B);
  const h = top === R ? ((G - B) / d) % 6 : top === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return { hue: ((h / 6) % 1 + 1) % 1, saturation: d / top };
}

const byName = Object.fromEntries(WORLDS.map((w) => [w.name, w]));

// ---- check 1: the worlds ----

test('FX-57: over seeds 1 to 200 each of the five worlds is drawn at least 20 times, and each world\'s looks are its own', () => {
  const seedsOf = Object.fromEntries(WORLDS.map((w) => [w.name, []]));
  for (let seed = 1; seed <= 200; seed++) seedsOf[worldOf(seed).name].push(seed);
  console.log(Object.entries(seedsOf).map(([name, seeds]) => `${name} ${seeds.length}`).join(', '));
  for (const [name, seeds] of Object.entries(seedsOf)) assert.ok(seeds.length >= 20, `the world ${name} is drawn for ${seeds.length} of 200 seeds`);
  const RANGES = { ember: [-0.04, 0.12], cold: [0.55, 0.78] };
  const styles = Object.fromEntries(WORLDS.map((w) => [w.name, [0, 0, 0]]));
  for (const [name, seeds] of Object.entries(seedsOf)) {
    const world = byName[name];
    for (const seed of seeds) {
      for (let n = -1; n < 30; n++) {
        const look = lookOf(seed, n, world);
        styles[name][look.style] += 1;
        if (name === 'gold') {
          assert.ok(look.gold, `seed ${seed}, look ${n}: a look of the gold world that is not the gold look`);
          assert.deepEqual(look.colours, lookOf(1, 0, world).colours, 'the gold world\'s looks are the fixed gold look');
          continue;
        }
        if (name === 'rainbow') {
          assert.deepEqual(look, lookOf(seed, n), `seed ${seed}, look ${n}: the rainbow world's look is not today's`);
          continue;
        }
        assert.ok(!look.gold, `seed ${seed}, look ${n}: the ${name} world has a gold look`);
        const measured = look.colours.map(hueOf);
        if (RANGES[name]) {
          const [low, high] = RANGES[name];
          for (const { hue } of measured) {
            const h = low < 0 && hue > 0.5 ? hue - 1 : hue;
            assert.ok(h >= low - 1e-9 && h <= high + 1e-9, `seed ${seed}, look ${n}: a hue of ${h.toFixed(4)} in the ${name} world (${low} to ${high})`);
          }
        } else {
          // neon: three a third of a turn apart at any base, at saturation 1.
          const apart = (a, b) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b));
          for (let i = 0; i < 3; i++) {
            assert.ok(Math.abs(measured[i].saturation - 1) < 1e-9, `seed ${seed}, look ${n}: a saturation of ${measured[i].saturation} in the neon world`);
            for (let j = 0; j < i; j++) assert.ok(apart(measured[i].hue, measured[j].hue) > 0.22, `seed ${seed}, look ${n}: two hues near each other in the neon world`);
          }
        }
      }
    }
  }
  console.log(Object.entries(styles).map(([name, s]) => `${name}: filled ${s[0]}, outlines ${s[1]}, one colour ${s[2]}`).join('\n'));
  // The drawings follow each world's shares, roughly.
  for (const world of WORLDS.filter((w) => !w.today)) {
    const s = styles[world.name];
    const total = s[0] + s[1] + s[2];
    world.styles.forEach((share, i) => assert.ok(Math.abs(s[i] / total - share) < 0.06, `${world.name}: ${s[i]} of ${total} looks of drawing ${i}, against a share of ${share}`));
  }
});

// ---- check 2: the first stay ----

test('FX-57: over seeds 1 to 200 at places 1 the first stay is the wheel, the being and the hall at least 40 times each and never the being over the hall; under places 1 it is the wheel', () => {
  const counts = [0, 0, 0, 0];
  for (let seed = 1; seed <= 200; seed++) {
    counts[placesOf(seed, 1, 3)[0].who] += 1;
    for (const places of [0.25, 0.5, 0.99]) assert.equal(placesOf(seed, places, 3)[0].who, 0, `seed ${seed}, places ${places}: the first stay is not the wheel`);
    // Before the hold the place is the wheel with the profile's own values, whatever the seed.
    assert.deepEqual(placeAt({ places: 1, visits: 14 }, { sinceTop: -2, topLasts: 56 }, seed).place, { who: 0, factor: 1, form: null, inwardSign: 1, turnSign: 1 });
  }
  console.log(`first stays: ${counts.map((c, i) => `${WHOS[i]} ${c}`).join(', ')}`);
  for (const who of [0, 1, 2]) assert.ok(counts[who] >= 40, `the first stay is ${WHOS[who]} for ${counts[who]} of 200 seeds`);
  assert.equal(counts[3], 0, 'a first stay of the being over the hall');
});

const TOP = { amount: 1, takeover: 1, form: 1, folds: 12, glow: 1.4, neon: 1, wheel: 1, face: 1, shine: 1.1, nest: 3, morph: 1, restyle: 1, visits: 14, burst: 0.6, places: 1, hall: 1 };

test('FX-57: before the hold the frame is the wheel\'s, also for a seed whose first stay is not the wheel', async () => {
  // A seed whose first stay is the hall and which has a later stay of the wheel with the profile's own folds: before the
  // hold its frame is that stay's frame at the same seconds. FX-60: a later stay whose wheel is the pods, as the wheel
  // before the hold always is.
  let found = null;
  for (let seed = 1; seed < 400 && !found; seed++) {
    const { list, starts, lengths } = stays(seed, 14, 84);
    const n = list.findIndex((place, i) => i > 0 && place.who === 0 && place.factor === 1 && place.wheelForm === 0);
    if (list[0].who === 2 && n > 0) found = { seed, middle: starts[n] + lengths[n] / 2 };
  }
  assert.ok(found, 'no seed up to 399 has a first stay of the hall and a later stay of the wheel');
  const seconds = 30;
  const early = await drawGeometry(TOP, seconds, found.seed, { sinceTop: -3, topLasts: 84 });
  const wheel = await drawGeometry(TOP, seconds, found.seed, { sinceTop: found.middle, topLasts: 84 });
  samePixels(early, wheel, `seed ${found.seed}: before the hold the frame is not the wheel's`);
});

// ---- check 3: the folds of a hall ----

test('FX-57: no hall stay has under 12 folds over seeds 1 to 200, from a profile of 12 folds or of 6', () => {
  let halls = 0;
  let raised = 0;
  for (let seed = 1; seed <= 200; seed++) {
    for (const place of placesOf(seed, 1, 12)) {
      if (place.form === null) continue;
      halls += 1;
      for (const folds of [12, 6]) {
        const got = stayValues({ ...TOP, folds }, place).folds;
        assert.ok(got >= HALL_LEAST_FOLDS && got <= 16, `seed ${seed}: a hall of ${got} folds from a profile of ${folds}`);
      }
      if (place.factor === 0.75) raised += 1;
    }
  }
  assert.ok(halls > 200 && raised > 20, `${halls} hall stays, ${raised} of them with a factor of 0.75`);
  // The wheel's and the being's folds are not changed: foldsOf still gives 8 for 12 times 0.75.
  assert.equal(stayValues({ ...TOP, folds: 12 }, { who: 0, factor: 0.75, form: null, inwardSign: 1, turnSign: 1 }).folds, 8);
});

// ---- check 4: the dissolve ----

/** Each pixel of a mean, in linear light, of two frames, as 8-bit sRGB. */
function meanInLinear(a, b) {
  const toLinear = (v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const toSrgb = (l) => (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055) * 255;
  return { width: a.width, height: a.height, rgb: a.rgb.map((v, k) => toSrgb((toLinear(v) + toLinear(b.rgb[k])) / 2)) };
}

test('FX-57: at the middle of a dissolve the frame is the mean in linear light of the two places\' own frames, not a flat field', async () => {
  const values = { places: 1, visits: 14 };
  let dissolve = null;
  for (let seed = 1; seed < 400 && !dissolve; seed++) {
    const { list, starts, lengths } = stays(seed, 14, 84);
    if (list.length < 3 || JSON.stringify(list[1]) === JSON.stringify(list[2])) continue;
    const kind = changeKind(seed, 2, worldOf(seed));
    const cover = Math.min(1.2, lengths[2] / 3);
    if (kind === 'dissolve' && !dissolve) dissolve = { seed, start: starts[2], ease: 2 * cover, middle: starts[2] + cover, before: starts[1] + lengths[1] / 2, after: starts[2] + lengths[2] / 2, list };
  }
  assert.ok(dissolve, 'no seed up to 399 whose second change is a dissolve');
  const at = placeAt(values, { sinceTop: dissolve.middle, topLasts: 84 }, dissolve.seed);
  assert.ok(Math.abs(at.mix - 0.5) < 1e-9 && at.cover === 0, `the middle of the dissolve: ${JSON.stringify({ mix: at.mix, cover: at.cover })}`);
  const seconds = 40;
  const mixed = await drawGeometry(TOP, seconds, dissolve.seed, { sinceTop: dissolve.middle, topLasts: 84 });
  const a = await drawGeometry(TOP, seconds, dissolve.seed, { sinceTop: dissolve.before, topLasts: 84 });
  const b = await drawGeometry(TOP, seconds, dissolve.seed, { sinceTop: dissolve.after, topLasts: 84 });
  const wanted = meanInLinear(a, b);
  let worst = 0;
  for (let k = 0; k < mixed.rgb.length; k++) worst = Math.max(worst, Math.abs(mixed.rgb[k] - wanted.rgb[k]));
  const open = spread(mixed);
  console.log(`dissolve: seed ${dissolve.seed} (${WHOS[dissolve.list[1].who]} into ${WHOS[dissolve.list[2].who]}), worst ${worst.toFixed(2)} levels from the mean, spread ${open.toFixed(1)}`);
  assert.ok(meanDifference(a, b) > 12, `the two places differ by only ${meanDifference(a, b).toFixed(1)} levels`);
  assert.ok(worst <= 2, `the middle of the dissolve is ${worst.toFixed(2)} levels from the mean of the two places at its worst pixel`);
  assert.ok(open > 20, `the middle of the dissolve is a flat field: a spread of ${open.toFixed(1)} levels`);
  // Its direction: a tenth of the way in the frame is near the place before, nine tenths in near the place after.
  const early = await drawGeometry(TOP, seconds, dissolve.seed, { sinceTop: dissolve.start + 0.1 * dissolve.ease, topLasts: 84 });
  const late = await drawGeometry(TOP, seconds, dissolve.seed, { sinceTop: dissolve.start + 0.9 * dissolve.ease, topLasts: 84 });
  const [earlyA, earlyB, lateA, lateB] = [meanDifference(early, a), meanDifference(early, b), meanDifference(late, a), meanDifference(late, b)];
  console.log(`a tenth in: ${earlyA.toFixed(1)} levels from the place before, ${earlyB.toFixed(1)} from the place after; nine tenths in: ${lateA.toFixed(1)} and ${lateB.toFixed(1)}`);
  assert.ok(earlyA < 0.25 * earlyB, `a tenth into the dissolve the frame is ${earlyA.toFixed(1)} levels from the place before and ${earlyB.toFixed(1)} from the place after`);
  assert.ok(lateB < 0.25 * lateA, `nine tenths into the dissolve the frame is ${lateA.toFixed(1)} levels from the place before and ${lateB.toFixed(1)} from the place after`);
});

// ---- the world's looks in the pixels ----

/** The mean of each channel of a frame, in levels. */
function meanRgb({ rgb }) {
  const sum = [0, 0, 0];
  for (let k = 0; k < rgb.length; k++) sum[k % 3] += rgb[k];
  return sum.map((v) => (3 * v) / rgb.length);
}

/** The first seed from 1 whose world is `name`. */
function seedOf(name) {
  let seed = 1;
  while (worldOf(seed).name !== name) seed += 1;
  return seed;
}

/** How far a look leans to red over blue: the sum over its three colours of red less blue, encoded. */
const redOverBlue = (look) => look.colours.reduce((a, [r, , b]) => a + r ** (1 / 2.2) - b ** (1 / 2.2), 0);

/** A frame under a cover as FX-111 has it, written here apart from the shader: the frame's own bytes, in linear light, mixed by `cover`
 *  toward the drawing in yellow and white (a flare), or toward its brightest lines, dim (a fall to black). */
function underCover({ rgb, ...rest }, kind, cover) {
  const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const encoded = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const [dark, light] = [[1, 0.55, 0.04], [1, 0.97, 0.8]];
  const out = new Array(rgb.length);
  for (let k = 0; k < rgb.length; k += 3) {
    const c = [0, 1, 2].map((i) => linear(rgb[k + i] / 255));
    const y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const s = kind === 'flare' ? step(0.03, 0.45, y) : 0.35 * step(0.12, 0.6, y);
    for (let i = 0; i < 3; i++) {
      const veil = kind === 'flare' ? dark[i] + (light[i] - dark[i]) * s : c[i] * s;
      out[k + i] = 255 * encoded(Math.min(1, Math.max(0, c[i] + (veil - c[i]) * cover)));
    }
  }
  return { ...rest, rgb: out };
}

test('FX-111: at the middle of a flare and of a fall to black the drawing is in sight, one place gives way to the other from 0.35 to 0.65 of the change, and nothing jumps', async () => {
  const values = { places: 1, visits: 14 };
  // The places as the page draws them at the top since FX-77, as spaces, with nobody in them.
  const SPACES = { ...TOP, space: 1, painted: 0.35 };
  const seconds = 40;
  const found = {};
  for (let seed = 1; seed < 400 && !(found.flare && found.black); seed++) {
    const { list, starts, lengths } = stays(seed, 14, 84);
    if (list.length < 3 || JSON.stringify(list[1]) === JSON.stringify(list[2])) continue;
    const kind = changeKind(seed, 2, worldOf(seed));
    if (kind !== 'dissolve') found[kind] ??= { seed, start: starts[2], ease: Math.min(1.2, lengths[2] / 3), before: starts[1] + lengths[1] / 2, after: starts[2] + lengths[2] / 2 };
  }
  for (const kind of ['flare', 'black']) {
    const { seed, start, ease, before, after } = found[kind];
    // The frame's own seconds are held, so that between two frames the change alone moves.
    const draw = (sinceTop) => drawGeometry(SPACES, seconds, seed, { sinceTop, topLasts: 84 });
    const at = (x) => draw(start + x * ease);
    const [a, b, middle] = [await draw(before), await draw(after), await at(0.5)];
    const mean = (got, i) => { let sum = 0; for (let k = i; k < got.rgb.length; k += 3) sum += got.rgb[k]; return (3 * sum) / got.rgb.length; };
    const light = (got) => 0.2126 * mean(got, 0) + 0.7152 * mean(got, 1) + 0.0722 * mean(got, 2);
    const [red, green, blue] = [0, 1, 2].map((i) => mean(middle, i));
    const open = spread(middle);
    console.log(`${kind}: seed ${seed}, spread ${open.toFixed(1)}, red ${red.toFixed(0)}, green ${green.toFixed(0)}, blue ${blue.toFixed(0)}; lightness ${light(middle).toFixed(0)}, the places alone ${light(a).toFixed(0)} and ${light(b).toFixed(0)}`);
    assert.ok(meanDifference(a, b) > 12, `${kind}: the two places differ by only ${meanDifference(a, b).toFixed(1)} levels`);
    assert.ok(open > 15, `the middle of a ${kind} is a flat field: a spread of ${open.toFixed(1)} levels`);
    if (kind === 'flare') {
      assert.ok(red > green && green > blue, `the flare is not yellow and white: ${red}, ${green}, ${blue}`);
      assert.ok(light(middle) > Math.max(light(a), light(b)), 'the flare is no lighter than the places');
    } else assert.ok(light(middle) < Math.min(light(a), light(b)), 'the fall to black is no darker than the places');
    for (const [x, alone, what] of [[0.349, a, 'before'], [0.651, b, 'after']]) {
      const { cover } = placeAt(values, { sinceTop: start + x * ease, topLasts: 84 }, seed);
      const off = meanDifference(await at(x), underCover(alone, kind, cover));
      console.log(`  at ${x} of it ${off.toFixed(2)} levels from the place ${what} alone, under the cover`);
      assert.ok(off < 1, `${kind}: at ${x} the frame is ${off.toFixed(2)} levels from the place ${what} alone`);
    }
    // Which way it goes: early in the mix the place before is the stronger, late in it the place after.
    for (const [x, nearer, farther, what] of [[0.36, a, b, 'before'], [0.64, b, a, 'after']]) {
      const { cover } = placeAt(values, { sinceTop: start + x * ease, topLasts: 84 }, seed);
      const got = await at(x);
      const [own, other] = [nearer, farther].map((alone) => meanDifference(got, underCover(alone, kind, cover)));
      console.log(`  at ${x} of it ${own.toFixed(2)} levels from the place ${what}, ${other.toFixed(2)} from the other`);
      assert.ok(own < 0.5 * other, `${kind}: at ${x} the frame is ${own.toFixed(2)} levels from the place ${what} and ${other.toFixed(2)} from the other`);
    }
    const [early, near, past] = [await at(0.496), await at(0.499), await at(0.501)];
    const [step, over] = [meanDifference(early, near), meanDifference(near, past)];
    console.log(`  over the middle ${over.toFixed(2)} levels, just before it ${step.toFixed(2)}`);
    assert.ok(over <= 1.5 * step + 1, `${kind}: the frame jumps by ${over.toFixed(2)} levels at the middle, for ${step.toFixed(2)} just before`);
  }
});

test('FX-57: the open list\'s frames take their world\'s looks: a cold run is blue and an ember run red, as their looks say', async () => {
  const values = { ...TOP, restyle: 0 };
  const report = [];
  for (const name of ['cold', 'ember']) {
    const seed = seedOf(name);
    const lean = redOverBlue(lookOf(seed, 0, worldOf(seed)));
    // Before the hold the place is the wheel, whatever the seed.
    const [r, , b] = meanRgb(await drawGeometry(values, 30, seed, { sinceTop: -3, topLasts: 84 }));
    report.push(`${name} (seed ${seed}): the look leans ${lean.toFixed(2)} to red; the frame's mean red ${r.toFixed(1)}, blue ${b.toFixed(1)}`);
    assert.ok(Math.abs(lean) > 0.5, `the ${name} look hardly leans: ${lean.toFixed(2)}`);
    assert.ok(Math.sign(r - b) === Math.sign(lean) && Math.abs(r - b) > 20, `the ${name} frame's mean red ${r.toFixed(1)} and blue ${b.toFixed(1)}, against a look that leans ${lean.toFixed(2)} to red`);
  }
  console.log(report.join('\n'));
});

/** Geometry alone drawn as the closed list's session draws it: its own seed `own`, the open list's place seed `place`. */
function drawClosed(values, seconds, own, place, { sinceTop, topLasts }) {
  return session.page.evaluate(async ({ picture, profile, seconds, own, place, sinceTop, topLasts }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const { parseProfile, profileValues } = await import('./lib/profile.js');
    const { prototypeEntries } = await import('./lib/prototypes.js');
    const modules = (await import('./effects/index.js')).default;
    const effects = await (await fetch('./effects.json')).json();
    const catalogue = [...effects, ...prototypeEntries(modules, effects)];
    window.fx57closed ??= createRenderer(createGpu(document.createElement('canvas')), (name) => modules.find((m) => m.name === name));
    const parsed = parseProfile(profile, catalogue);
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const made = new Session(window.fx57closed, picture.width, picture.height, parsed.effects.map((use) => use.effect), [own], null, 0, [place]);
    try {
      const out = made.frame(new ImageData(bytes, picture.width, picture.height), profileValues(parsed, 1, {}, seconds), { index: 0, seconds, repeat: false, sinceTop, topLasts });
      const rgb = [];
      for (let k = 0; k < out.data.length; k += 4) rgb.push(out.data[k], out.data[k + 1], out.data[k + 2]);
      return { width: out.width, height: out.height, rgb };
    } finally {
      made.dispose();
    }
  }, { picture: pictureArgs(pictures.scene), profile: geometryProfile(values), seconds, own, place, sinceTop, topLasts });
}

test('FX-57: the closed list keeps its own looks: told a cold run\'s place seed, its frame is in its own gold look', async () => {
  const values = { ...TOP, restyle: 0 };
  const place = seedOf('cold');
  let own = 1;
  while (!lookOf(own, 0).gold) own += 1;
  const options = { sinceTop: -3, topLasts: 84 };
  const [r, , b] = meanRgb(await drawClosed(values, 30, own, place, options));
  const [openR, , openB] = meanRgb(await drawGeometry(values, 30, place, options));
  console.log(`closed (own seed ${own}, gold): mean red ${r.toFixed(1)}, blue ${b.toFixed(1)}; open (seed ${place}, cold): ${openR.toFixed(1)}, ${openB.toFixed(1)}`);
  assert.ok(r > b + 20, `the closed frame took the cold world's looks: mean red ${r.toFixed(1)}, blue ${b.toFixed(1)}`);
  assert.ok(openB > openR + 20, `the open frame did not take the cold world's looks: mean red ${openR.toFixed(1)}, blue ${openB.toFixed(1)}`);
});

test('FX-57: the world\'s looks come in as places rises: at 0.5 the frame lies between today\'s look and the world\'s, and at 0 it is today\'s to the byte', async () => {
  const seed = seedOf('cold');
  const options = { sinceTop: -3, topLasts: 84 };
  const draw = (places) => drawGeometry({ ...TOP, restyle: 0, places }, 30, seed, options);
  const [zero, half, one] = [await draw(0), await draw(0.5), await draw(1)];
  const then = await drawWith(session.page, pictures.scene, THEN, geometryProfile({ ...TOP, restyle: 0, places: 0 }), 1, { seconds: 30, seeds: [seed], ...options });
  samePixels(zero, then, 'at places 0 the frame is not today\'s');
  let outside = 0;
  for (let k = 0; k < half.rgb.length; k++) {
    const [lo, hi] = [Math.min(zero.rgb[k], one.rgb[k]), Math.max(zero.rgb[k], one.rgb[k])];
    if (half.rgb[k] < lo - 2 || half.rgb[k] > hi + 2) outside += 1;
  }
  const [fromZero, fromOne, apart] = [meanDifference(half, zero), meanDifference(half, one), meanDifference(zero, one)];
  console.log(`places 0.5: ${fromZero.toFixed(1)} levels from places 0, ${fromOne.toFixed(1)} from places 1 (which are ${apart.toFixed(1)} apart); ${outside} of ${half.rgb.length} bytes outside the two by over 2`);
  assert.ok(apart > 12, `today's look and the world's differ by only ${apart.toFixed(1)} levels`);
  // A few lie just outside, where a bright colour is pulled into gamut or clipped (1.3 percent measured).
  assert.ok(outside <= 0.03 * half.rgb.length, `${outside} of ${half.rgb.length} bytes lie outside the two looks' frames`);
  assert.ok(fromZero > 0.2 * apart && fromOne > 0.2 * apart, `at places 0.5 the frame is ${fromZero.toFixed(1)} from today's and ${fromOne.toFixed(1)} from the world's`);
});

// ---- check 5: the being shows what is behind it ----

test('FX-57: at face 1 and restyle 0 the being over the wheel and the being over the hall differ', async () => {
  let found = null;
  for (let seed = 1; seed < 400 && !found; seed++) {
    const { list, starts, lengths } = stays(seed, 14, 84);
    const wheel = list.findIndex((place) => place.who === 1);
    const hall = list.findIndex((place) => place.who === 3);
    if (wheel >= 0 && hall >= 0) found = { seed, wheel: starts[wheel] + lengths[wheel] / 2, hall: starts[hall] + lengths[hall] / 2 };
  }
  assert.ok(found, 'no seed up to 399 has a stay of the being over the wheel and one of the being over the hall');
  const values = { ...TOP, restyle: 0 };
  const seconds = 30;
  const overWheel = await drawGeometry(values, seconds, found.seed, { sinceTop: found.wheel, topLasts: 84 });
  const overHall = await drawGeometry(values, seconds, found.seed, { sinceTop: found.hall, topLasts: 84 });
  const difference = meanDifference(overWheel, overHall);
  console.log(`seed ${found.seed} (${worldOf(found.seed).name}): the being over the wheel and over the hall differ by ${difference.toFixed(1)} levels on average`);
  assert.ok(difference > 12, `the being over the wheel and over the hall differ by ${difference.toFixed(1)} levels on average`);
});

// ---- check 6: today kept ----

test('the module as it was is the text the hash names', () => {
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(BEFORE_FILE)).digest('hex'), BEFORE_SHA256);
});

test('FX-57: at places 0 geometry draws the pixels it drew before FX-57, at moments before, in and after the hold', async () => {
  const values = { ...TOP, places: 0 };
  for (const [seconds, sinceTop, topLasts] of [[9, -3, 56], [14, 3, 56], [20, 14.6, 56], [33, 20, 56], [70, 60, 56], [17, null, null]]) {
    for (const seed of [3, 7]) {
      const options = { seconds, seeds: [seed], sinceTop, topLasts };
      const now = await drawWith(session.page, pictures.scene, NOW, geometryProfile(values), 1, options);
      const then = await drawWith(session.page, pictures.scene, THEN, geometryProfile(values), 1, options);
      samePixels(now, then, `places 0 moved the frame at ${JSON.stringify(options)}`);
    }
  }
});

test('FX-57: FX-44\'s turns (face 1, visits 10, no places) draw the pixels they drew before FX-57', async () => {
  const values = { ...TOP, visits: 10, burst: 1 };
  delete values.places;
  delete values.hall;
  for (const [seconds, sinceTop, topLasts] of [[2, null, null], [13, null, null], [13, 3, null], [20.6, 10.6, null], [23, 13, 40]]) {
    const options = { seconds, seeds: [7], sinceTop, topLasts };
    const now = await drawWith(session.page, pictures.scene, NOW, geometryProfile(values), 1, options);
    const then = await drawWith(session.page, pictures.scene, THEN, geometryProfile(values), 1, options);
    samePixels(now, then, `the turns moved at ${JSON.stringify(options)}`);
  }
});

test('FX-57: the DMT draft at 0.8 draws the pixels it drew before FX-57, in versions 0 and 4', async () => {
  // The module of before FX-57 does not know FX-63's `rooms` (in the draft since 2026-12-08), so it draws a copy without
  // it; the module of now draws the draft as it is (at 0.8 its `places` is 0, so `rooms` can change nothing).
  const before = structuredClone(DRAFT);
  for (const list of [before.effects, before.closed?.effects ?? []]) {
    for (const use of list) if (use.effect === 'geometry') delete use.params.rooms;
  }
  for (const version of [0, 4]) {
    for (const [seconds, sinceTop] of [[6, 3], [24.6, 14.6], [40, 30]]) {
      const options = { seconds, sinceTop, topLasts: 56, version };
      const now = await drawWith(session.page, pictures.scene, NOW, DRAFT, 0.8, options);
      const then = await drawWith(session.page, pictures.scene, THEN, before, 0.8, options);
      samePixels(now, then, `the draft at 0.8 moved at ${JSON.stringify(options)}`);
    }
  }
});

// ---- check 7: repeatable ----

test('FX-57: two runs of the same version draw the same frames, in a dissolve and in a stay of the being', async () => {
  // The first version from 0 with a dissolve into one of its stays, at the dissolve's middle and a quarter in, and in the
  // middle of a stay.
  let found = null;
  for (let version = 0; version < 40 && !found; version++) {
    const seed = versionSeed(version, GEOMETRY_PLACE, 'geometry');
    const { list, starts, lengths } = stays(seed, 14, 84);
    for (let n = 1; n < list.length && !found; n++) {
      if (changeKind(seed, n, worldOf(seed)) === 'dissolve' && JSON.stringify(list[n]) !== JSON.stringify(list[n - 1])) {
        const cover = Math.min(1.2, lengths[n] / 3);
        found = { version, seed, moments: [starts[n] + cover, starts[n] + cover / 2, starts[n] + lengths[n] / 2] };
      }
    }
  }
  assert.ok(found, 'no version up to 39 has a dissolve');
  assert.ok(placeAt({ places: 1, visits: 14 }, { sinceTop: found.moments[0], topLasts: 84 }, found.seed).other, 'the first moment is in a dissolve');
  for (const sinceTop of found.moments) {
    const options = { seconds: sinceTop + 4, sinceTop, topLasts: 84, version: found.version };
    const draw = () => drawWith(session.page, pictures.scene, NOW, DRAFT, 1, options);
    samePixels(await draw(), await draw(), `version ${found.version} drew two frames at ${JSON.stringify(options)}`);
  }
});

test('FX-57: a redraw of a frame in a dissolve gives the same frame', async () => {
  // With no topLasts each stay lasts `visits` seconds; a seed whose change into stay 2 is a dissolve. (Intensity 0 is not
  // tried here: the renderer skips geometry whose strengths are all 0, so no dissolve would be drawn. The test after this
  // one is the guard: geometry with nothing drawn reaches the shader and gives the input.)
  const values = { ...TOP, places: 1 };
  let seed = 1;
  while (!(changeKind(seed, 2, worldOf(seed)) === 'dissolve' && JSON.stringify(placesOf(seed, 1, 3)[1]) !== JSON.stringify(placesOf(seed, 1, 3)[2]))) seed += 1;
  const sinceTop = 28 + 0.6;
  assert.ok(placeAt(values, { sinceTop }, seed).other, `seed ${seed} at sinceTop ${sinceTop} is in a dissolve`);
  const got = await session.page.evaluate(async ({ picture, profile, seed, sinceTop }) => {
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const image = new ImageData(bytes, picture.width, picture.height);
    const clip = window.sensorium.clip(profile, { seeds: [seed] });
    // The clip's frames carry no sinceTop, so the clock is seconds plus 1.5 stays (placeAt).
    const seconds = sinceTop - 1.5 * 14;
    // The first byte at which two frames differ, or -1.
    const firstDifference = (a, b) => a.findIndex((v, k) => v !== b[k]);
    try {
      const first = clip.frame(image, 1, {}, { seconds }).data;
      const again = clip.frame(image, 1, {}, { seconds, repeat: true }).data;
      return { again: firstDifference(again, first), drawn: firstDifference(first, image.data) };
    } finally {
      clip.dispose();
    }
  }, { picture: pictureArgs(pictures.scene), profile: geometryProfile(values), seed, sinceTop });
  assert.equal(got.again, -1, `a redraw in a dissolve gave another frame, first at byte ${got.again}`);
  assert.notEqual(got.drawn, -1, 'nothing was drawn at 1');
});

test('FX-57: geometry with nothing drawn is the input in the middle of a dissolve, and (FX-111) of a flare', async () => {
  const values = { amount: 0, takeover: 1, wheel: 0, face: 0, visits: 14, places: 1, hall: 1 };
  for (const [kind, sinceTop] of [['dissolve', 14 + 1.2], ['flare', 14.55]]) {
    let seed = 1;
    while (!(changeKind(seed, 1, worldOf(seed)) === kind && JSON.stringify(placesOf(seed, 1, 2)[0]) !== JSON.stringify(placesOf(seed, 1, 2)[1]))) seed += 1;
    const at = placeAt(values, { sinceTop }, seed);
    assert.ok(at.kind === kind && at.mix > 0 && at.mix < 1, `in a ${kind}`);
    samePixels(await drawGeometry(values, sinceTop + 4, seed, { sinceTop }), pictures.scene, `geometry with nothing drawn changed the scene in a ${kind}`);
  }
});

test('no console errors or failed requests while geometry was drawn', () => {
  assert.deepEqual(session.problems, []);
});
