// FX-63: a room with depth at the top (web/effects/geometry.js, a page prototype). Checked here: nothing moves at `rooms` 0
// against the module as it was (geometry-rooms-before.mjs, held by its hash; check 1), which stays are chambers and which
// have pillars (check 2), a chamber's frame against the wheel's and twice drawn (check 3), its depth (check 4), the eye at
// its far end (check 5) and its pillars (check 6). Every figure the code uses is guessed; these tests say only that the
// code does what the order asks. Nothing here is shown to a person. FX-68's checks are at the end, with their own header.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): In a copy of the DMT
// draft with `rooms` 1 in both lists, drawn whole at 1 (a still, so its blinks hold the eyes open), version 0's stay
// 3, a chamber with no pillars, at three moments: the inner ring is 1/6.5 to 1/7.7 of the outer ring's linear light
// (between an eighth and a quarter needed since FX-68; FX-66's was 1/34 to 1/43, FX-63's 1/2.3 to 1/2.5). The upper
// half of each ring (the vault) gives 0.155 to 0.175 and the lower (mostly floor) 0.255 to 0.303.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { Buffer } from 'node:buffer';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { serve, launch, openPage, readPng, ROOT } from './support.mjs';
import { ready, samePixels, pictureArgs } from './pagetools.mjs';
import { placesOf, staysOf, stayCountOf, worldOf, lookOf, stayValues, speeds, placeAt, changeKind, CHAMBER_FLOOR } from '../effects/geometry.js';
import { placesOf as placesBefore } from './geometry-rooms-before.mjs';
import { versionSeed } from '../lib/seed.js';

// The draft as it was before FX-77 drew its top as spaces: these tests are of the flat places, which `space` 0 still draws.
const DRAFT = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/tests/dmt-flat.json'), 'utf8'));
const BEFORE_FILE = path.join(ROOT, 'web/tests/geometry-rooms-before.mjs');
// The text of geometry-rooms-before.mjs: web/effects/geometry.js at 772da04, before FX-63, with the header, import and
// program keys its own header names. When a change is meant to move pixels at `rooms` 0, the copy and the tests of check 1
// that load it are removed in that change.
const BEFORE_SHA256 = '286f8c1ec8f7daac617ab0de0c6a93b6498e4bb2eb39535c9ec0a24994509a03';
const CHAMBER = 4;

let site, browser, session;
const pictures = {};

before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  // The forest frame (docs/images/README.md says where it is from and its licence), 640 by 360: a frame of 16:9.
  const file = path.join(ROOT, 'docs/images/forest.png');
  pictures.scene = { file, ...readPng(file) };
  assert.equal(pictures.scene.width * 9, pictures.scene.height * 16, 'the scene is not 16:9');
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** A profile of geometry alone: its strengths rise from 0 at intensity 0 to their value at 1, the rest hold. */
function geometryProfile(values) {
  const STRENGTH = ['amount', 'takeover', 'bloom', 'neon', 'face', 'wheel'];
  const params = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, [[0, STRENGTH.includes(k) ? 0 : v], [1, v]]]));
  return { format: 1, name: 'made-for-a-test', class: 'test', about: 'x', effects: [{ effect: 'geometry', standing: 'guessed', source: 'x', params }] };
}

/** A profile drawn by the page's API (a still, so that its blinks hold the eyes open) with `geometry` taken from
 *  `moduleFile`, as RGB. `pillars` (a boolean, or undefined for the stay's own) goes into geometry's info, by a wrapper of
 *  the module that the API's own route cannot give. */
function drawWith(moduleFile, profile, intensity, options, pillars) {
  return session.page.evaluate(async ({ picture, moduleFile, profile, intensity, options, pillars }) => {
    window.fx68apis ??= {};
    const key = `${moduleFile} ${pillars}`;
    if (!window.fx68apis[key]) {
      const { createApi } = await import('./lib/api.js');
      const { createGpu } = await import('./lib/gpu.js');
      const own = (await import(moduleFile)).default;
      const wrapped = typeof pillars === 'boolean'
        ? { ...own, create(gpu, made) {
          const instance = own.create(gpu, made);
          return { ...instance, apply: (args) => instance.apply({ ...args, info: { ...args.info, pillars } }) };
        } }
        : own;
      const modules = (await import('./effects/index.js')).default.map((m) => (m.name === 'geometry' ? wrapped : m));
      const effects = await (await fetch('effects.json')).json();
      window.fx68apis[key] = createApi({ effects, modules, gpu: createGpu(document.createElement('canvas')) });
    }
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const out = await window.fx68apis[key].public.render(new ImageData(bytes, picture.width, picture.height), profile, intensity, undefined, { allowFlicker: true, ...options });
    const rgb = [];
    for (let k = 0; k < out.data.length; k += 4) rgb.push(out.data[k], out.data[k + 1], out.data[k + 2]);
    return { width: out.width, height: out.height, rgb };
  }, { picture: pictureArgs(pictures.scene), moduleFile, profile, intensity, options, pillars });
}

/** Geometry alone at intensity 1, drawn through a Session of the page's renderer with its seed and the frame's info
 *  (`sinceTop`, `topLasts`, and `pillars` where given), as RGB. */
function drawGeometry(values, seconds, seed, { sinceTop, topLasts, pillars } = {}) {
  return session.page.evaluate(async ({ picture, profile, seconds, seed, sinceTop, topLasts, pillars }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const { parseProfile, profileValues } = await import('./lib/profile.js');
    const { prototypeEntries } = await import('./lib/prototypes.js');
    const modules = (await import('./effects/index.js')).default;
    const effects = await (await fetch('./effects.json')).json();
    const catalogue = [...effects, ...prototypeEntries(modules, effects)];
    window.fx63renderer ??= createRenderer(createGpu(document.createElement('canvas')), (name) => modules.find((m) => m.name === name));
    const parsed = parseProfile(profile, catalogue);
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const made = new Session(window.fx63renderer, picture.width, picture.height, parsed.effects.map((use) => use.effect), [seed], null, 0);
    const info = { index: 0, seconds, repeat: false };
    if (sinceTop !== undefined) info.sinceTop = sinceTop;
    if (topLasts !== undefined) info.topLasts = topLasts;
    if (pillars !== undefined) info.pillars = pillars;
    try {
      const out = made.frame(new ImageData(bytes, picture.width, picture.height), profileValues(parsed, 1, {}, seconds), info);
      const rgb = [];
      for (let k = 0; k < out.data.length; k += 4) rgb.push(out.data[k], out.data[k + 1], out.data[k + 2]);
      return { width: out.width, height: out.height, rgb };
    } finally {
      made.dispose();
    }
  }, { picture: pictureArgs(pictures.scene), profile: geometryProfile(values), seconds, seed, sinceTop, topLasts, pillars });
}

const NOW = './effects/geometry.js';
const THEN = './tests/geometry-rooms-before.mjs';
const LASTS = 84;
// The DMT draft's geometry at its top, with chambers: places 1, rooms 1, visits 14, hall 1, folds 12; restyle 0, so that a
// frame's look is the seed's first.
const TOP = { amount: 1, takeover: 1, form: 1, folds: 12, glow: 1.6, neon: 1, bloom: 1, wheel: 1, face: 1, shine: 1.1, nest: 4, morph: 1, restyle: 0, inward: -0.5, turn: 8, hue: 0.2, visits: 14, burst: 0.6, places: 1, hall: 1, rooms: 1 };

/** The middle of stay n of a hold of LASTS seconds at places 1. */
function middleOf(seed, n) {
  const lengths = staysOf(seed, 1, stayCountOf(14, LASTS, worldOf(seed)), LASTS);
  return lengths.slice(0, n).reduce((a, b) => a + b, 0) + lengths[n] / 2;
}

/** The first `count` seeds from 1 whose stay 1 is a chamber at `rooms` 1 (it always is) and whose first look is filled. */
function chamberSeeds(count) {
  const out = [];
  for (let seed = 1; out.length < count; seed++) {
    if (placesOf(seed, 1, 2, 1)[1].who === CHAMBER && lookOf(seed, 0, worldOf(seed)).style === 0) out.push(seed);
  }
  return out;
}

const toLinear = (v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** Each pixel's luminance in levels (lum) and in linear light (linear), with its place in units of half the height from
 *  the centre (x, y with y down, and r). */
function pixelsOf({ width, height, rgb }) {
  const out = [];
  const unit = height / 2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const k = 3 * (y * width + x);
      const [r, g, b] = [rgb[k], rgb[k + 1], rgb[k + 2]];
      const ux = (x + 0.5 - width / 2) / unit;
      const uy = (y + 0.5 - height / 2) / unit;
      out.push({ ux, uy, r: Math.hypot(ux, uy), k, lum: 0.2126 * r + 0.7152 * g + 0.0722 * b, linear: 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b) });
    }
  }
  return out;
}

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

/** The mean absolute difference of two frames over every channel, in levels. */
function meanDifference(a, b) {
  let total = 0;
  for (let k = 0; k < a.rgb.length; k++) total += Math.abs(a.rgb[k] - b.rgb[k]);
  return total / a.rgb.length;
}

// ---- check 1: nothing moves at rooms 0 ----

test('the module as it was is the text the hash names', () => {
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(BEFORE_FILE)).digest('hex'), BEFORE_SHA256);
});

test('FX-63: at rooms 0 placesOf gives the places it gave before FX-63, over seeds 1 to 200 at places 1 and 0.5', () => {
  const KEYS = ['who', 'factor', 'form', 'inwardSign', 'turnSign', 'wheelForm'];
  for (let seed = 1; seed <= 200; seed++) {
    for (const places of [1, 0.5]) {
      const now = placesOf(seed, places, 10, 0);
      const then = placesBefore(seed, places, 10);
      now.forEach((place, n) => {
        assert.ok(!('pillars' in place), `seed ${seed}, stay ${n}: a place with pillars at rooms 0`);
        for (const key of KEYS) assert.equal(place[key], then[n][key], `seed ${seed}, places ${places}, stay ${n}: ${key}`);
      });
      assert.deepEqual(placesOf(seed, places, 10), now, 'placesOf with no rooms is placesOf at rooms 0');
    }
  }
});

test('FX-63: the DMT draft at 1, with rooms 0 in both lists, draws the frames it drew before FX-63, in versions 0 and 4', async () => {
  // Since 2026-12-08 the draft names `rooms` (0.35, guessed): a copy with it at 0 is drawn now, and a copy without it,
  // which the module of before does not know, then.
  const withRooms = (rooms) => {
    const copy = structuredClone(DRAFT);
    for (const list of [copy.effects, copy.closed?.effects ?? []]) {
      for (const use of list) {
        if (use.effect !== 'geometry') continue;
        if (rooms === null) delete use.params.rooms;
        else use.params.rooms = [[0, rooms]];
      }
    }
    return copy;
  };
  const now = withRooms(0);
  const then = withRooms(null);
  for (const version of [0, 4]) {
    for (const [seconds, sinceTop] of [[6, 3], [24.6, 14.6], [40, 30]]) {
      const options = { seconds, sinceTop, topLasts: 56, version };
      samePixels(await drawWith(NOW, now, 1, options), await drawWith(THEN, then, 1, options), `the draft at 1 moved at ${JSON.stringify(options)}`);
    }
  }
});

// ---- check 2: which stays are chambers ----

test('FX-63: at rooms 0.4 stay 0 is never a chamber, no two are neighbours, a stay after one that is not is a chamber about 0.4 of the time, and about half have pillars', () => {
  let after = 0;
  let chambers = 0;
  let pillars = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const list = placesOf(seed, 1, 8, 0.4);
    assert.notEqual(list[0].who, CHAMBER, `seed ${seed}: stay 0 is a chamber`);
    for (let n = 1; n < 8; n++) {
      if (list[n].who === CHAMBER) assert.notEqual(list[n - 1].who, CHAMBER, `seed ${seed}: stays ${n - 1} and ${n} are chambers`);
      if (list[n - 1].who === CHAMBER) continue;
      after += 1;
      if (list[n].who === CHAMBER) {
        chambers += 1;
        if (list[n].pillars) pillars += 1;
      }
    }
    for (const place of list) assert.equal('pillars' in place, place.who === CHAMBER, `seed ${seed}: pillars on a place that is ${place.who === CHAMBER ? '' : 'not '}a chamber`);
  }
  console.log(`${chambers} chambers of ${after} stays after one that is not a chamber (${(chambers / after).toFixed(3)}); ${pillars} with pillars (${(pillars / chambers).toFixed(3)})`);
  assert.ok(Math.abs(chambers / after - 0.4) < 0.06, `a share of ${(chambers / after).toFixed(3)} chambers`);
  assert.ok(Math.abs(pillars / chambers - 0.5) < 0.1, `a share of ${(pillars / chambers).toFixed(3)} chambers with pillars`);
});

// ---- check 3: the chamber's frame ----

test('FX-63: a chamber\'s frame differs from the wheel\'s that stay 1 shows at rooms 0, and two draws of it are the same', async () => {
  let seed = 1;
  while (placesOf(seed, 1, 2, 0)[1].who !== 0) seed += 1;
  assert.equal(placesOf(seed, 1, 2, 1)[1].who, CHAMBER, 'stay 1 is not a chamber at rooms 1');
  const sinceTop = middleOf(seed, 1);
  const options = { sinceTop, topLasts: LASTS };
  const wheel = await drawGeometry({ ...TOP, rooms: 0 }, sinceTop + 10, seed, options);
  const chamber = await drawGeometry(TOP, sinceTop + 10, seed, options);
  const difference = meanDifference(wheel, chamber);
  console.log(`seed ${seed}: the chamber and the wheel differ by ${difference.toFixed(1)} levels on average`);
  assert.ok(difference > 10, `the chamber and the wheel differ by only ${difference.toFixed(1)} levels`);
  samePixels(await drawGeometry(TOP, sinceTop + 10, seed, options), chamber, 'two draws of the chamber differ');
});

// ---- checks 4 to 6: depth, the eye, the pillars ----

/** A chamber at stay 1 of a seed, with or without pillars. */
async function chamberFrame(seed, pillars, extra = 0) {
  const sinceTop = middleOf(seed, 1) + extra;
  return drawGeometry(TOP, sinceTop + 10, seed, { sinceTop, topLasts: LASTS, pillars });
}

/** A ring's pixels, r from `low` to `high` of the half-height from the centre. */
const ring = (pixels, low, high) => pixels.filter((p) => p.r >= low && p.r <= high);

/** The ridges' contrast in a ring: the standard deviation of its linear light over its mean. */
function contrastOf(list) {
  const values = list.map((p) => p.linear);
  const m = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - m) ** 2))) / m;
}

test('FX-66, FX-68: depth: the ring 0.8 to 0.9 of the half-height from the centre is four to eight times as bright in linear light as the ring 0.25 to 0.3, and in the upper half, where both rings show the vault, the inner ring\'s contrast is under 0.7 of the outer\'s', async () => {
  for (const seed of chamberSeeds(3)) {
    const pixels = pixelsOf(await chamberFrame(seed, false));
    const [outer, inner] = [ring(pixels, 0.8, 0.9), ring(pixels, 0.25, 0.3)];
    const near = mean(outer.map((p) => p.linear));
    const far = mean(inner.map((p) => p.linear));
    // FX-68: the lower half of the inner ring is mostly floor, nearer than the vault at the same distance from the centre,
    // so its pattern keeps more of its contrast; the contrast is read where both rings are the vault.
    const [nearContrast, farContrast] = [contrastOf(outer.filter((p) => p.uy < 0)), contrastOf(inner.filter((p) => p.uy < 0))];
    console.log(`seed ${seed} (${worldOf(seed).name}): near ${near.toFixed(4)}, far ${far.toFixed(4)}, ${(near / far).toFixed(2)} times; contrast in the upper half near ${nearContrast.toFixed(3)}, far ${farContrast.toFixed(3)}; whole rings near ${contrastOf(outer).toFixed(3)}, far ${contrastOf(inner).toFixed(3)}`);
    assert.ok(near >= 4 * far, `seed ${seed}: the near ring's ${near.toFixed(4)} against the far ring's ${far.toFixed(4)}`);
    assert.ok(near <= 8 * far, `seed ${seed}: the far ring's ${far.toFixed(4)} is under an eighth of the near ring's ${near.toFixed(4)}`);
    assert.ok(farContrast < 0.7 * nearContrast, `seed ${seed}: the far ring's contrast ${farContrast.toFixed(3)} against the near ring's ${nearContrast.toFixed(3)}`);
  }
});

/** The DMT draft with `rooms` at 1 in both lists, made here and never kept as a profile. */
function draftWithRooms() {
  const copy = structuredClone(DRAFT);
  for (const list of [copy.effects, copy.closed?.effects ?? []]) for (const use of list) if (use.effect === 'geometry') use.params.rooms = [[0, 1]];
  return copy;
}

test('FX-66, FX-68: in the DMT draft as drawn at 1, with rooms 1, the walls beside the eye are between an eighth and a quarter as bright in linear light as at the frame\'s outside', async () => {
  const profile = draftWithRooms();
  const index = profile.effects.findIndex((use) => use.effect === 'geometry');
  // A version and a stay that is a chamber with no pillars, at a hold of LASTS seconds at the top.
  let found = null;
  for (let version = 0; !found && version < 20; version++) {
    const seed = versionSeed(version, index, 'geometry');
    const lengths = staysOf(seed, 1, stayCountOf(14, LASTS, worldOf(seed)), LASTS);
    const list = placesOf(seed, 1, lengths.length, 1);
    let start = 0;
    for (let n = 0; n < list.length; n++) {
      if (list[n].who === CHAMBER && !list[n].pillars) {
        found = { version, seed, start, length: lengths[n] };
        break;
      }
      start += lengths[n];
    }
  }
  assert.ok(found, 'no chamber stay with no pillars in versions 0 to 19');
  // Three moments, each past the change into the stay (its cover lasts at most 1.2 seconds) and before its end. A still is
  // drawn with its eyes open (blinks.js).
  for (const share of [0.3, 0.55, 0.8]) {
    const sinceTop = found.start + share * found.length;
    const out = await drawWith(NOW, profile, 1, { seconds: sinceTop + 10, sinceTop, topLasts: LASTS, version: found.version });
    const pixels = pixelsOf(out);
    const [outer, inner] = [ring(pixels, 0.8, 0.9), ring(pixels, 0.25, 0.3)];
    const near = mean(outer.map((p) => p.linear));
    const far = mean(inner.map((p) => p.linear));
    console.log(`version ${found.version} (${worldOf(found.seed).name}), ${sinceTop.toFixed(1)} s into the top: outer ${mean(outer.map((p) => p.lum)).toFixed(1)} levels, ${near.toFixed(4)} linear; inner ${mean(inner.map((p) => p.lum)).toFixed(1)} levels, ${far.toFixed(4)} linear; ${(near / far).toFixed(2)} times`);
    assert.ok(far <= near / 4, `version ${found.version} at ${sinceTop.toFixed(1)} s: the inner ring's ${far.toFixed(4)} against the outer ring's ${near.toFixed(4)}`);
    assert.ok(far >= near / 8, `version ${found.version} at ${sinceTop.toFixed(1)} s: the inner ring's ${far.toFixed(4)} is under an eighth of the outer ring's ${near.toFixed(4)}`);
  }
});

test('FX-63: the eye: its rim (0.17 to 0.19 of the half-height) is brighter than its pupil (inside 0.06) by over 60 levels', async () => {
  for (const seed of chamberSeeds(3)) {
    for (const pillars of [false, true]) {
      const pixels = pixelsOf(await chamberFrame(seed, pillars));
      const rim = mean(pixels.filter((p) => p.r >= 0.17 && p.r <= 0.19).map((p) => p.lum));
      const pupil = mean(pixels.filter((p) => p.r < 0.06).map((p) => p.lum));
      console.log(`seed ${seed}, pillars ${pillars}: rim ${rim.toFixed(1)}, pupil ${pupil.toFixed(1)}`);
      assert.ok(rim - pupil > 60, `seed ${seed}: the rim ${rim.toFixed(1)} and the pupil ${pupil.toFixed(1)} levels`);
    }
  }
});

test('FX-66, FX-68: the pillars recede: along the row through the centre, at two moments, at least two runs of columns and one that stands clear (about 0.44 of its middle\'s distance wide, 0.24 / 0.55) show, the nearer of two clear columns is the wider, the nearest clear column is brighter than the run nearest the centre, on both sides, and the eye\'s disc is within 2 levels', async () => {
  for (const seed of chamberSeeds(3)) {
    for (const extra of [-2, 3.1]) {
      const [with_, without] = [await chamberFrame(seed, true, extra), await chamberFrame(seed, false, extra)];
      const pixels = pixelsOf(with_);
      const differs = (p) => [0, 1, 2].some((c) => Math.abs(with_.rgb[p.k + c] - without.rgb[p.k + c]) > 8);
      // The row through the centre: the frame's height is even, so the row just under it (y from 0 to one pixel down).
      const unit = with_.height / 2;
      const row = pixels.filter((p) => p.uy > 0 && p.uy < 1 / unit);
      for (const side of [-1, 1]) {
        // The runs of column pixels out from the centre on this side, each with its edges, middle and mean light; a run that
        // meets the frame's edge is left out, as are runs of two columns that overlap on the screen (too wide for one).
        // A gap of two pixels or less inside a run is bridged: a column's dark body can match a dark wall behind it.
        const line = row.filter((p) => side * p.ux > 0).sort((a, b) => side * a.ux - side * b.ux);
        const on = line.map(differs);
        const bridged = on.map((v, i) => v || (on.slice(Math.max(0, i - 2), i).some(Boolean) && on.slice(i + 1, i + 3).some(Boolean)));
        const runs = [];
        let run = null;
        for (const [i, p] of [...line, null].entries()) {
          if (p && bridged[i]) {
            run ??= { pixels: [] };
            run.pixels.push(p);
          } else if (run) {
            const inner = side * run.pixels[0].ux - 0.5 / unit;
            const outer = side * run.pixels.at(-1).ux + 0.5 / unit;
            runs.push({ inner, outer, middle: (inner + outer) / 2, light: mean(run.pixels.filter(differs).map((q) => q.linear)), edge: p === null });
            run = null;
          }
        }
        const clear = runs.filter((r) => !r.edge && Math.abs((r.outer - r.inner) / r.middle - 0.44) < 0.12);
        console.log(`seed ${seed}, ${extra} s, ${side < 0 ? 'left' : 'right'}: runs ${runs.map((r) => `${r.inner.toFixed(3)} to ${r.outer.toFixed(3)} (${r.light.toFixed(4)})`).join(', ')}; ${clear.length} stand clear`);
        assert.ok(clear.length >= 1, `seed ${seed} at ${extra} s: no column stands clear on the ${side < 0 ? 'left' : 'right'}`);
        assert.ok(runs.length >= 2, `seed ${seed} at ${extra} s: under two runs of columns on the ${side < 0 ? 'left' : 'right'}`);
        // Nearer is wider and brighter: the clear columns out from the centre grow wider; the nearest clear one is brighter
        // than the run nearest the centre.
        for (let k = 1; k < clear.length; k++) {
          assert.ok(clear[k].outer - clear[k].inner > clear[k - 1].outer - clear[k - 1].inner, `seed ${seed} at ${extra} s, ${side < 0 ? 'left' : 'right'}: a clear column further out is not wider than the one before`);
        }
        const nearest = clear.at(-1);
        if (nearest !== runs[0]) assert.ok(nearest.light > runs[0].light, `seed ${seed} at ${extra} s, ${side < 0 ? 'left' : 'right'}: the nearest clear column's light ${nearest.light.toFixed(4)} against the run nearest the centre's ${runs[0].light.toFixed(4)}`);
      }
      let eye = 0;
      for (const p of pixels.filter((q) => q.r < 0.19)) for (let c = 0; c < 3; c++) eye = Math.max(eye, Math.abs(with_.rgb[p.k + c] - without.rgb[p.k + c]));
      console.log(`seed ${seed}, ${extra} s: the eye's disc differs by ${eye} levels at most`);
      assert.ok(eye <= 2, `seed ${seed} at ${extra} s: the eye's disc differs by ${eye} levels`);
    }
  }
});

// ---- FX-68: a chamber with a floor, whose columns pass as the view goes down it ----
// Checked here: the far wall's light with the columns off (check 2; the module before FX-68 gives 1/24 to 1/30 there, as
// docs/reports/FX-68.md has it, and is not drawn here, to keep the browser tests' time), the columns' walk against the
// walls' travel (check 3), no column popping in or out (check 4), every stay that is not a chamber unchanged against
// geometry as it was before FX-68 (geometry-chamber-before.mjs; check 5) and a chamber frame drawn twice (check 6). They
// stand in this file, and not one of their own, so that the browser tests' shards (node's --test-shard, by a file's place
// in the list) hold the same files as before FX-68.

const GEOMETRY = DRAFT.effects.findIndex((use) => use.effect === 'geometry');
const BEFORE_FX68 = './tests/geometry-chamber-before.mjs';

/** The mask of the pixels the columns change (by more than 8 levels in a channel) in a frame of the DMT draft as the page's
 *  API draws it, with the columns and without (by drawWith's wrapper), worked out in the page; as bytes, one a pixel. */
async function draftColumnMask(options) {
  const base64 = await session.page.evaluate(async ({ picture, profile, options }) => {
    if (!window.fx68masks) {
      const { createApi } = await import('./lib/api.js');
      const { createGpu } = await import('./lib/gpu.js');
      const own = (await import('./effects/geometry.js')).default;
      const effects = await (await fetch('effects.json')).json();
      const apiWith = async (pillars) => {
        const wrapped = { ...own, create(gpu, made) {
          const instance = own.create(gpu, made);
          return { ...instance, apply: (args) => instance.apply({ ...args, info: { ...args.info, pillars } }) };
        } };
        const modules = (await import('./effects/index.js')).default.map((m) => (m.name === 'geometry' ? wrapped : m));
        return createApi({ effects, modules, gpu: createGpu(document.createElement('canvas')) });
      };
      window.fx68masks = {
        on: await apiWith(true),
        off: await apiWith(false),
        image: new ImageData(Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0)), picture.width, picture.height),
      };
    }
    const { on, off, image } = window.fx68masks;
    const a = (await on.public.render(image, profile, 1, undefined, { allowFlicker: true, ...options })).data;
    const b = (await off.public.render(image, profile, 1, undefined, { allowFlicker: true, ...options })).data;
    let text = '';
    for (let i = 0; i < a.length; i += 4) {
      const differs = Math.abs(a[i] - b[i]) > 8 || Math.abs(a[i + 1] - b[i + 1]) > 8 || Math.abs(a[i + 2] - b[i + 2]) > 8;
      text += differs ? '\x01' : '\x00';
    }
    return btoa(text);
  }, { picture: pictureArgs(pictures.scene), profile: DRAFT, options });
  return new Uint8Array(Buffer.from(base64, 'base64'));
}

/** Geometry alone at intensity 1 from `moduleFile`, drawn through a Session of the page's renderer with its seed and the
 *  frame's info (`sinceTop`, `topLasts`, and `pillars` where given), as RGB. */
function drawGeometryWith(moduleFile, values, seconds, seed, { sinceTop, topLasts, pillars } = {}) {
  return session.page.evaluate(async ({ picture, moduleFile, profile, seconds, seed, sinceTop, topLasts, pillars }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const { parseProfile, profileValues } = await import('./lib/profile.js');
    const { prototypeEntries } = await import('./lib/prototypes.js');
    const own = (await import(moduleFile)).default;
    const modules = (await import('./effects/index.js')).default.map((m) => (m.name === 'geometry' ? own : m));
    const effects = await (await fetch('./effects.json')).json();
    const catalogue = [...effects, ...prototypeEntries(modules, effects)];
    window.fx68renderers ??= {};
    window.fx68renderers[moduleFile] ??= createRenderer(createGpu(document.createElement('canvas')), (name) => modules.find((m) => m.name === name));
    const parsed = parseProfile(profile, catalogue);
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const made = new Session(window.fx68renderers[moduleFile], picture.width, picture.height, parsed.effects.map((use) => use.effect), [seed], null, 0);
    const info = { index: 0, seconds, repeat: false };
    if (sinceTop !== undefined) info.sinceTop = sinceTop;
    if (topLasts !== undefined) info.topLasts = topLasts;
    if (pillars !== undefined) info.pillars = pillars;
    try {
      const out = made.frame(new ImageData(bytes, picture.width, picture.height), profileValues(parsed, 1, {}, seconds), info);
      const rgb = [];
      for (let k = 0; k < out.data.length; k += 4) rgb.push(out.data[k], out.data[k + 1], out.data[k + 2]);
      return { width: out.width, height: out.height, rgb };
    } finally {
      made.dispose();
    }
  }, { picture: pictureArgs(pictures.scene), moduleFile, profile: geometryProfile(values), seconds, seed, sinceTop, topLasts, pillars });
}

/** The stays of a hold of LASTS seconds for a seed at places 1 and `rooms`: each with its place, start and length. */
function staysFor(seed, rooms) {
  const lengths = staysOf(seed, 1, stayCountOf(14, LASTS, worldOf(seed)), LASTS);
  const list = placesOf(seed, 1, lengths.length, rooms);
  let start = 0;
  return list.map((place, n) => {
    const stay = { number: n, place, start, length: lengths[n] };
    start += lengths[n];
    return stay;
  });
}

/** The three moments of a stay (the order's): 1.5 seconds in, its middle, and 1 second before its end. */
const momentsOf = (stay) => [stay.start + 1.5, stay.start + stay.length / 2, stay.start + stay.length - 1];

/** The first stay of the DMT draft as it is, in versions from 0, that is a chamber with or without its pillars. */
function draftChamber(pillars) {
  const rooms = DRAFT.effects[GEOMETRY].params.rooms.at(-1)[1];
  for (let version = 0; version < 40; version++) {
    const seed = versionSeed(version, GEOMETRY, 'geometry');
    for (const stay of staysFor(seed, rooms)) {
      if (stay.place.who === CHAMBER && stay.place.pillars === pillars && stay.length >= 12.5) return { version, seed, ...stay };
    }
  }
  throw new Error(`no chamber stay ${pillars ? 'with' : 'without'} pillars in versions 0 to 39`);
}

/** The rings of check 2 in linear light: the ring 0.25 to 0.3 of the half-height from the centre over the ring 0.8 to
 *  0.9, whole and by halves (upper: y above the centre). */
function ringsOf(frame) {
  const pixels = pixelsOf(frame);
  const light = (low, high, keep = () => true) => mean(pixels.filter((p) => p.r >= low && p.r <= high && keep(p)).map((p) => p.linear));
  const upper = (p) => p.uy < 0;
  const lower = (p) => p.uy > 0;
  const ratio = light(0.25, 0.3) / light(0.8, 0.9);
  return { ratio, upper: light(0.25, 0.3, upper) / light(0.8, 0.9, upper), lower: light(0.25, 0.3, lower) / light(0.8, 0.9, lower), inner: light(0.25, 0.3), outer: light(0.8, 0.9) };
}

/** Is a moment under a change of place (a cover, or a dissolve between two places): light is measured only where not. */
function changing(values, seed, sinceTop) {
  const at = placeAt(values, { sinceTop, topLasts: LASTS, seconds: sinceTop + 10 }, seed);
  return at.cover > 0 || (at.other && at.mix > 0 && at.mix < 1);
}

const describe = (rings) => `inner ${rings.inner.toFixed(4)}, outer ${rings.outer.toFixed(4)}, ratio ${rings.ratio.toFixed(3)} (1/${(1 / rings.ratio).toFixed(1)}); upper half ${rings.upper.toFixed(3)}, lower half ${rings.lower.toFixed(3)}`;

/** The runs of a mask along the row just under the centre, on the right of the centre: each with its inner and outer
 *  edge and its middle, in units of the half-height from the centre. */
function rightRuns(mask, width, height) {
  const unit = height / 2;
  const y = height / 2;
  const runs = [];
  let start = null;
  // A gap of two pixels or less inside a run is bridged: a column's dark body can match a dark wall behind it.
  const at = (x) => x >= Math.floor(width / 2) && x < width && mask[y * width + x] === 1;
  for (let x = Math.floor(width / 2); x <= width; x++) {
    const on = at(x) || ((at(x - 1) || at(x - 2)) && (at(x + 1) || at(x + 2)));
    if (on && start === null) start = x;
    if (!on && start !== null) {
      const inner = (start - width / 2) / unit;
      const outer = (x - width / 2) / unit;
      runs.push({ inner, outer, middle: (inner + outer) / 2, edge: x === width });
      start = null;
    }
  }
  return runs;
}

// ---- check 2: a far wall, not a hole ----

test('FX-68: with the columns off, the ring 0.25 to 0.3 of the half-height holds between an eighth and a quarter of the light of the ring 0.8 to 0.9, in geometry alone and in the draft\'s chamber with no pillars, at the stay\'s three moments', async () => {
  // Geometry alone: seed 1 (gold), stay 1, a chamber at rooms 1.
  const alone = staysFor(1, 1)[1];
  assert.equal(alone.place.who, CHAMBER, 'seed 1\'s stay 1 is not a chamber');
  for (const t of momentsOf(alone)) {
    const options = { sinceTop: t, topLasts: LASTS, pillars: false };
    const now = ringsOf(await drawGeometryWith(NOW, TOP, t + 10, 1, options));
    const covered = changing(TOP, 1, t);
    console.log(`geometry alone, seed 1, ${(t - alone.start).toFixed(1)} s into stay 1${covered ? ' (under the change of place: not measured)' : ''}: ${describe(now)}`);
    if (!covered) assert.ok(now.ratio >= 1 / 8 && now.ratio <= 1 / 4, `geometry alone at ${t.toFixed(1)} s: a ratio of ${now.ratio.toFixed(3)}`);
  }
  // The draft as it is, its first chamber stay with no pillars.
  const stay = draftChamber(false);
  for (const t of momentsOf(stay)) {
    const options = { seconds: t + 10, sinceTop: t, topLasts: LASTS, version: stay.version };
    const values = await session.page.evaluate(async ({ profile, version, seconds }) => window.sensorium.values(profile, 1, seconds, null, { version }), { profile: DRAFT, version: stay.version, seconds: t + 10 });
    const covered = changing(values[GEOMETRY], stay.seed, t);
    const now = ringsOf(await drawWith(NOW, DRAFT, 1, options));
    console.log(`the draft, version ${stay.version} (${worldOf(stay.seed).name}), stay ${stay.number}, ${(t - stay.start).toFixed(1)} s in${covered ? ' (under the change of place: not measured)' : ''}: ${describe(now)}`);
    if (!covered) assert.ok(now.ratio >= 1 / 8 && now.ratio <= 1 / 4, `the draft at ${t.toFixed(1)} s: a ratio of ${now.ratio.toFixed(3)}`);
  }
});

// ---- check 3: the columns move with the walls ----

test('FX-68: in the draft\'s pillared chamber the column nearest the centre comes nearer at the walls\' rate in depth, |inward| / 1.6 a second, within a third', async () => {
  const stay = draftChamber(true);
  const t0 = stay.start + stay.length / 2 - 0.5;
  // The stay's effective inward, from the version's values as the page reads them and the stay's place.
  const values = await session.page.evaluate(async ({ profile, version, seconds }) => window.sensorium.values(profile, 1, seconds, null, { version }), { profile: DRAFT, version: stay.version, seconds: t0 + 10 });
  const inward = speeds(stayValues(values[GEOMETRY], stay.place)).inward;
  const expected = Math.abs(inward) / 1.6;
  // Six frames 0.2 seconds apart, with the columns and without; the column followed from frame to frame by its middle.
  const depths = [];
  let middle = null;
  for (let i = 0; i <= 5; i++) {
    const t = t0 + 0.2 * i;
    const options = { seconds: t + 10, sinceTop: t, topLasts: LASTS, version: stay.version };
    const runs = rightRuns(await draftColumnMask(options), pictures.scene.width, pictures.scene.height).filter((run) => !run.edge);
    let run;
    if (middle === null) {
      // The column nearest the centre line that stands clear of its neighbours: a run as wide as one column (a column's
      // width is 0.24 / 0.55 of its middle's distance), past the far end's fade.
      run = runs.filter((one) => one.middle >= 0.4 && Math.abs((one.outer - one.inner) / one.middle - 0.44) < 0.12).sort((a, b) => a.middle - b.middle)[0];
      assert.ok(run, `no clear column on the row through the centre at ${t.toFixed(2)} s: ${JSON.stringify(runs)}`);
    } else {
      run = runs.sort((a, b) => Math.abs(a.middle - middle) - Math.abs(b.middle - middle))[0];
    }
    middle = run.middle;
    depths.push({ t: 0.2 * i, depth: 0.55 / middle });
  }
  // The rate: the least-squares slope of depth over time.
  const mt = mean(depths.map((d) => d.t));
  const md = mean(depths.map((d) => d.depth));
  const slope = depths.reduce((a, d) => a + (d.t - mt) * (d.depth - md), 0) / depths.reduce((a, d) => a + (d.t - mt) ** 2, 0);
  console.log(`version ${stay.version} (${worldOf(stay.seed).name}), stay ${stay.number}, from ${(t0 - stay.start).toFixed(1)} s in: depths ${depths.map((d) => d.depth.toFixed(3)).join(', ')}; the column's depth changes by ${slope.toFixed(4)} a second; the walls' rate is ${expected.toFixed(4)} (inward ${inward})`);
  assert.ok(slope < 0, `the column does not come nearer: its depth changes by ${slope.toFixed(4)} a second`);
  assert.ok(Math.abs(Math.abs(slope) - expected) <= expected / 3, `the column comes nearer at ${(-slope).toFixed(4)} a second, against the walls' ${expected.toFixed(4)}`);
});

// ---- check 4: no column pops ----

/** The 4-connected parts of a mask: for each part its pixels' indices and whether it touches the frame's edge. */
function partsOf(mask, width, height) {
  const label = new Int32Array(mask.length).fill(-1);
  const parts = [];
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || label[start] >= 0) continue;
    const id = parts.length;
    const pixels = [];
    let edge = false;
    const stack = [start];
    label[start] = id;
    while (stack.length) {
      const i = stack.pop();
      pixels.push(i);
      const x = i % width;
      const y = (i - x) / width;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) edge = true;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const j = ny * width + nx;
        if (mask[j] && label[j] < 0) {
          label[j] = id;
          stack.push(j);
        }
      }
    }
    parts.push({ pixels, edge });
  }
  return { label, parts };
}

/** The mask of the pixels that geometry alone's columns change (by more than 8 levels in a channel) in a chamber frame of
 *  the forest frame at half size, drawn with the columns and without through a Session, worked out in the page; as bytes,
 *  one a pixel. */
async function columnMask(values, seconds, seed, sinceTop) {
  const base64 = await session.page.evaluate(async ({ picture, profile, seconds, seed, sinceTop, topLasts }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const { parseProfile, profileValues } = await import('./lib/profile.js');
    const { prototypeEntries } = await import('./lib/prototypes.js');
    const modules = (await import('./effects/index.js')).default;
    const effects = await (await fetch('./effects.json')).json();
    const catalogue = [...effects, ...prototypeEntries(modules, effects)];
    if (!window.fx68mask) {
      // The forest frame at half its width and height (320 by 180), so that the 602 draws fit the browser tests' time.
      const full = document.createElement('canvas');
      full.width = picture.width;
      full.height = picture.height;
      full.getContext('2d').putImageData(new ImageData(Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0)), picture.width, picture.height), 0, 0);
      const half = document.createElement('canvas');
      half.width = picture.width / 2;
      half.height = picture.height / 2;
      const g = half.getContext('2d');
      g.drawImage(full, 0, 0, half.width, half.height);
      window.fx68mask = {
        renderer: createRenderer(createGpu(document.createElement('canvas')), (name) => modules.find((m) => m.name === name)),
        image: g.getImageData(0, 0, half.width, half.height),
      };
    }
    const { renderer, image } = window.fx68mask;
    const parsed = parseProfile(profile, catalogue);
    const draw = (pillars) => {
      const made = new Session(renderer, image.width, image.height, parsed.effects.map((use) => use.effect), [seed], null, 0);
      try {
        return made.frame(image, profileValues(parsed, 1, {}, seconds), { index: 0, seconds, repeat: false, sinceTop, topLasts, pillars }).data;
      } finally {
        made.dispose();
      }
    };
    const [a, b] = [draw(true), draw(false)];
    let text = '';
    for (let i = 0; i < a.length; i += 4) {
      const differs = Math.abs(a[i] - b[i]) > 8 || Math.abs(a[i + 1] - b[i + 1]) > 8 || Math.abs(a[i + 2] - b[i + 2]) > 8;
      text += differs ? '\x01' : '\x00';
    }
    return btoa(text);
  }, { picture: pictureArgs(pictures.scene), profile: geometryProfile(values), seconds, seed, sinceTop, topLasts: LASTS });
  return new Uint8Array(Buffer.from(base64, 'base64'));
}

/** The fewest pixels a column is counted with, at the half size check 4 draws: a column at the far end, where it comes
 *  in, is about 7 by 40. */
const SPECK = 15;

/** Check 4 over `frames` frames at 30 a second from `first` seconds into the top: a column is a part of the mask of the
 *  pixels the columns change. Parts that meet from one frame to the next (columns overlap on the screen, and one passes
 *  out from behind another) are counted together, as one group; a group that meets the frame's edge, or of under SPECK pixels in both frames, is left out. Returns
 *  the largest change and the groups counted; fails on a change over a quarter of a group's own. */
async function noPop(maskAt, first, frames, width, height, where) {
  let before = null;
  let worst = { share: 0 };
  let groups = 0;
  for (let i = 0; i <= frames; i++) {
    const t = first + i / 30;
    const mask = await maskAt(t);
    const now = partsOf(mask, width, height);
    if (before) {
      // Join the parts of the two frames that share a pixel into groups (a union-find over both lists).
      const n = before.parts.length;
      const parent = [...Array(n + now.parts.length).keys()];
      const find = (a) => (parent[a] === a ? a : (parent[a] = find(parent[a])));
      for (let k = 0; k < mask.length; k++) {
        if (before.label[k] >= 0 && now.label[k] >= 0) parent[find(before.label[k])] = find(n + now.label[k]);
      }
      const sums = new Map();
      const add = (root, side, part) => {
        const g = sums.get(root) ?? { before: 0, after: 0, edge: false };
        g[side] += part.pixels.length;
        g.edge ||= part.edge;
        sums.set(root, g);
      };
      before.parts.forEach((part, k) => add(find(k), 'before', part));
      now.parts.forEach((part, k) => add(find(n + k), 'after', part));
      for (const g of sums.values()) {
        // A part of under SPECK pixels in both frames is not a column: a speck where a pixel's change crosses 8 levels.
        if (g.edge || Math.max(g.before, g.after) < SPECK) continue;
        groups += 1;
        const own = Math.max(g.before, g.after);
        const share = Math.abs(g.after - g.before) / own;
        if (share > worst.share) worst = { share, t, before: g.before, after: g.after };
        assert.ok(Math.abs(g.after - g.before) <= own / 4, `${where}: at ${t.toFixed(3)} s a column's pixels went from ${g.before} to ${g.after}`);
      }
    }
    before = now;
  }
  return { worst, groups };
}

test('FX-68: over 10 seconds of a pillared chamber at 30 frames a second, no column\'s pixels change by more than a quarter of its own in one frame, but where it leaves at the frame\'s edge', async () => {
  // Geometry alone, seed 1 (gold), stay 1 (a chamber of about 20 seconds) with its columns, over the forest frame at half
  // size (at full size this test took 13 minutes on CI's runner): the draft's own pillared stay costs about 0.75 seconds a
  // frame to draw (docs/reports/FX-68.md gives its figures, from one run of this count on it).
  const stay = staysFor(1, 1)[1];
  assert.ok(stay.place.who === CHAMBER && stay.length > 12.5, 'seed 1\'s stay 1 is not a chamber of over 12.5 seconds');
  const first = stay.start + 1.5;
  const [width, height] = [pictures.scene.width / 2, pictures.scene.height / 2];
  const { worst, groups } = await noPop((t) => columnMask(TOP, t + 10, 1, t), first, 300, width, height, 'geometry alone, seed 1');
  console.log(`geometry alone, seed 1, stay 1: ${groups} columns from frame to frame; the largest change ${(100 * worst.share).toFixed(1)} percent of its own (${worst.before} to ${worst.after} pixels at ${(worst.t - stay.start).toFixed(3)} s into the stay)`);
});

// ---- check 5: nothing else moves ----

/** The DMT draft at 1 drawn by the page's API with geometry now and as it was before FX-68, compared in the page: null
 *  where every byte is the same, else where the first difference is. */
function firstDifferenceInPage(options) {
  return session.page.evaluate(async ({ picture, profile, options, files }) => {
    if (!window.fx68pair) {
      const { createApi } = await import('./lib/api.js');
      const { createGpu } = await import('./lib/gpu.js');
      const effects = await (await fetch('effects.json')).json();
      const apiOf = async (file) => {
        const own = (await import(file)).default;
        const modules = (await import('./effects/index.js')).default.map((m) => (m.name === 'geometry' ? own : m));
        return createApi({ effects, modules, gpu: createGpu(document.createElement('canvas')) });
      };
      window.fx68pair = {
        now: await apiOf(files[0]),
        then: await apiOf(files[1]),
        image: new ImageData(Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0)), picture.width, picture.height),
      };
    }
    const { now, then, image } = window.fx68pair;
    const a = (await now.public.render(image, profile, 1, undefined, { allowFlicker: true, ...options })).data;
    const b = (await then.public.render(image, profile, 1, undefined, { allowFlicker: true, ...options })).data;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return `first at byte ${i}: ${a[i]} and ${b[i]}`;
    return null;
  }, { picture: pictureArgs(pictures.scene), profile: DRAFT, options, files: [NOW, BEFORE_FX68] });
}

test('FX-68: a wheel stay and a hall stay of the draft, in a version with rooms above 0, draw what they drew before FX-68', async () => {
  const rooms = DRAFT.effects[GEOMETRY].params.rooms.at(-1)[1];
  assert.ok(rooms > 0, 'the draft\'s rooms is 0');
  // Version 1: a wheel stay and a hall stay, neither next to its chamber (a change of place out of a chamber or into one
  // draws the chamber under its cover or dissolve, which may move).
  const version = 1;
  const seed = versionSeed(version, GEOMETRY, 'geometry');
  const stays = staysFor(seed, rooms);
  const apart = (stay) => ![stay.number - 1, stay.number + 1].some((n) => stays[n]?.place.who === CHAMBER);
  const wheel = stays.find((stay) => stay.place.who === 0 && apart(stay));
  const hall = stays.find((stay) => stay.place.who === 2 && apart(stay));
  assert.ok(wheel && hall, `version ${version} has no wheel stay or no hall stay away from a chamber`);
  assert.ok(stays.some((stay) => stay.place.who === CHAMBER), `version ${version} has no chamber`);
  for (const stay of [wheel, hall]) {
    for (const t of momentsOf(stay)) {
      const options = { seconds: t + 10, sinceTop: t, topLasts: LASTS, version };
      const found = await firstDifferenceInPage(options);
      assert.equal(found, null, `stay ${stay.number} (who ${stay.place.who}) moved at ${t.toFixed(1)} s (${found})`);
    }
  }
  console.log(`version ${version} (${worldOf(seed).name}): stay ${wheel.number} (the wheel) and stay ${hall.number} (the hall) unchanged at their three moments; its chamber is stay ${stays.find((stay) => stay.place.who === CHAMBER).number}`);
});

test('FX-68: a chamber is always walked forward: its walls travel toward the view whatever its drawn inwardSign, and a hall keeps its sign', () => {
  for (const inwardSign of [1, -1]) {
    for (const inward of [-0.5, 0.5]) {
      assert.equal(stayValues({ ...TOP, inward }, { who: CHAMBER, factor: 1, form: null, inwardSign, turnSign: -1, pillars: true }).inward, -0.5);
      assert.equal(stayValues({ ...TOP, inward }, { who: CHAMBER, factor: 1, form: null, inwardSign, turnSign: -1, pillars: true }).turn, -TOP.turn);
      assert.equal(stayValues({ ...TOP, inward }, { who: 2, factor: 1, form: 1, inwardSign, turnSign: 1 }).inward, inward * inwardSign);
    }
  }
});

// ---- check 6: repeatable ----

test('FX-68: two draws of the same chamber frame, with its columns, are the same', async () => {
  const stay = draftChamber(true);
  const t = stay.start + stay.length / 2;
  const options = { seconds: t + 10, sinceTop: t, topLasts: LASTS, version: stay.version };
  samePixels(await drawWith(NOW, DRAFT, 1, options), await drawWith(NOW, DRAFT, 1, options), 'two draws of the chamber differ');
  samePixels(await drawGeometryWith(NOW, TOP, t + 10, 1, { sinceTop: staysFor(1, 1)[1].start + 3, topLasts: LASTS, pillars: true }), await drawGeometryWith(NOW, TOP, t + 10, 1, { sinceTop: staysFor(1, 1)[1].start + 3, topLasts: LASTS, pillars: true }), 'two draws of geometry alone differ');
});

// ---- FX-73: the chamber's walls in their world's colours, with ornament at more than one scale ----
// Checked here, against geometry as it was before FX-73 (geometry-colours-before.mjs, held by its hash): in five chamber
// frames of the DMT draft at 1, one in each world, the grey share of the vault's ground and crests falls under 0.6 of
// today's (check 1; round 2 leaves the large figures out of it, and none stays none) and the vault's fine
// detail rises to at least 1.35 times today's (check 2); and no stay that is not a chamber, no change between two such
// stays and no frame at `rooms` 0 moves a byte (check 3). The frames are the forest scaled to 960 by 540 (Lanczos, by
// ffmpeg), drawn by the page's API as a still. Every figure the code uses is guessed; these tests say only that the code
// does what the order asks.

const COLOURS_BEFORE_FILE = path.join(ROOT, 'web/tests/geometry-colours-before.mjs');
// The text of geometry-colours-before.mjs: web/effects/geometry.js at 68f26f5, before FX-73, with the header, import and
// program keys its own header names, and round 2's hook (`info.figures`). When a change is meant to move these pixels,
// the copy and the FX-73 tests go with it.
const COLOURS_BEFORE_SHA256 = 'ebc9a3f9ee6ff9e8a4414fa78938fbdc1d845824f5f2738e3e61617b2ecf5f75';
const BEFORE_FX73 = './tests/geometry-colours-before.mjs';
// The order's five chamber frames: version and seconds, and the world each is in.
const FX73_FRAMES = [[0, 20, 'cold'], [2, 70, 'neon'], [3, 70, 'rainbow'], [9, 20, 'gold'], [13, 35, 'ember']];

/** The forest frame scaled to 960 by 540 with ffmpeg's Lanczos, made once into a temporary folder, as a picture's args. */
let largeForest = null;
function forestLarge() {
  if (largeForest) return largeForest;
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'fx73-'));
  const file = path.join(folder, 'forest-960.png');
  const made = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', path.join(ROOT, 'docs/images/forest.png'), '-vf', 'scale=960:540:flags=lanczos', file], { encoding: 'utf8' });
  assert.equal(made.status, 0, `ffmpeg could not scale the forest: ${made.error ?? made.stderr}`);
  const picture = readPng(file);
  fs.rmSync(folder, { recursive: true, force: true });
  assert.deepEqual([picture.width, picture.height], [960, 540]);
  largeForest = pictureArgs(picture);
  return largeForest;
}

/** A profile drawn by the page's API at 1 on the forest at 960 by 540, with `geometry` from `moduleFile` and, where
 *  `extra` is given, its entries put into geometry's info by a wrapper, as drawWith does (`pillars` false: no columns;
 *  `figures` false: no large figures; both hooks for tests); as RGB bytes. */
async function drawLarge(moduleFile, profile, options, extra = null) {
  const got = await session.page.evaluate(async ({ picture, moduleFile, profile, options, extra }) => {
    window.fx73apis ??= {};
    const key = `${moduleFile} ${JSON.stringify(extra)}`;
    if (!window.fx73apis[key]) {
      const { createApi } = await import('./lib/api.js');
      const { createGpu } = await import('./lib/gpu.js');
      const own = (await import(moduleFile)).default;
      const wrapped = extra
        ? { ...own, create(gpu, made) {
          const instance = own.create(gpu, made);
          return { ...instance, apply: (args) => instance.apply({ ...args, info: { ...args.info, ...extra } }) };
        } }
        : own;
      const modules = (await import('./effects/index.js')).default.map((m) => (m.name === 'geometry' ? wrapped : m));
      const effects = await (await fetch('effects.json')).json();
      window.fx73apis[key] = createApi({ effects, modules, gpu: createGpu(document.createElement('canvas')) });
    }
    window.fx73image ??= new ImageData(Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0)), picture.width, picture.height);
    const out = await window.fx73apis[key].public.render(window.fx73image, profile, 1, undefined, { allowFlicker: true, ...options });
    let text = '';
    for (let k = 0; k < out.data.length; k += 4) text += String.fromCharCode(out.data[k], out.data[k + 1], out.data[k + 2]);
    return { width: out.width, height: out.height, base64: btoa(text) };
  }, { picture: forestLarge(), moduleFile, profile, options, extra });
  return { width: got.width, height: got.height, rgb: new Uint8Array(Buffer.from(got.base64, 'base64')) };
}

/** The order's figures in a frame's vault: not the eye's disc (r under 0.19 of the half-height), not the floor (below the
 *  centre, where the slant from the level, asin(|y| / r), is over asin(CHAMBER_FLOOR): |y| / r over CHAMBER_FLOOR), and
 *  not the columns (pixels that differ by more than 8 levels in a channel from `bare`, the frame with its columns off).
 *  `grey` is the share of the mask's pixels with HSV saturation under 0.2 and value over 0.35; `detail` the mean absolute
 *  difference of a pixel's luminance (0 to 255) from the mean of its 5 by 5 neighbourhood. Pixels within 2 of the frame's
 *  edge are left out, so that every neighbourhood is whole. With `plain` (round 2), the frame with its large figures off,
 *  the large figures are left out as well, found the same way, and so is the eye's rim drawn past 0.19 (the shader draws
 *  the eye out to 0.19 and two pixels, and its white edge there is grey in today's frame and the new alike). */
function vaultFigures(frame, bare, plain = null) {
  const { width, height, rgb } = frame;
  const unit = height / 2;
  const lum = new Float64Array(width * height);
  for (let i = 0; i < width * height; i++) lum[i] = 0.2126 * rgb[3 * i] + 0.7152 * rgb[3 * i + 1] + 0.0722 * rgb[3 * i + 2];
  let count = 0;
  let grey = 0;
  let detail = 0;
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      const i = y * width + x;
      const ux = (x + 0.5 - width / 2) / unit;
      const uy = (y + 0.5 - height / 2) / unit; // down
      const r = Math.hypot(ux, uy);
      if (r < (plain ? 0.19 + 2 / unit : 0.19)) continue;
      if (uy > 0 && uy / r > CHAMBER_FLOOR) continue;
      if ([0, 1, 2].some((c) => Math.abs(rgb[3 * i + c] - bare.rgb[3 * i + c]) > 8)) continue;
      if (plain && [0, 1, 2].some((c) => Math.abs(rgb[3 * i + c] - plain.rgb[3 * i + c]) > 8)) continue;
      const most = Math.max(rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2]);
      const least = Math.min(rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2]);
      if (most / 255 > 0.35 && (most - least) / most < 0.2) grey++;
      let sum = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) sum += lum[i + dy * width + dx];
      detail += Math.abs(lum[i] - sum / 25);
      count++;
    }
  }
  return { count, greyCount: grey, grey: grey / count, detail: detail / count };
}

/** The figures of the five frames, now and before FX-73, drawn once for checks 1 and 2. */
let fx73Figures = null;
async function chamberFigures() {
  if (fx73Figures) return fx73Figures;
  fx73Figures = [];
  for (const [version, seconds, world] of FX73_FRAMES) {
    const seed = versionSeed(version, GEOMETRY, 'geometry');
    const at = placeAt(await session.page.evaluate(async ({ profile, version, seconds }) => window.sensorium.values(profile, 1, seconds, null, { version }), { profile: DRAFT, version, seconds }).then((values) => values[GEOMETRY]), { seconds }, seed);
    assert.equal(at.place.who, CHAMBER, `version ${version} at ${seconds} s is not a chamber`);
    assert.equal(worldOf(seed).name, world, `version ${version} is not in ${world}`);
    const figures = {};
    for (const [name, file] of [['now', NOW], ['today', BEFORE_FX73]]) {
      const options = { seconds, version };
      const [own, bare, plain] = [await drawLarge(file, DRAFT, options), await drawLarge(file, DRAFT, options, { pillars: false }), await drawLarge(file, DRAFT, options, { figures: false })];
      figures[name] = { ...vaultFigures(own, bare), ground: vaultFigures(own, bare, plain) };
    }
    fx73Figures.push({ version, seconds, world, ...figures });
  }
  return fx73Figures;
}

test('FX-73: geometry as it was before FX-73 is the text the hash names', () => {
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(COLOURS_BEFORE_FILE)).digest('hex'), COLOURS_BEFORE_SHA256);
});

test('FX-73: in five chamber frames of the DMT draft at 1, one in each world, the grey share of the vault\'s ground and crests (its large figures left out) is under 0.6 of today\'s, or none where today\'s has none', async () => {
  for (const f of await chamberFigures()) {
    const [now, today] = [f.now.ground, f.today.ground];
    console.log(`version ${f.version} at ${f.seconds} s (${f.world}): ground and crests, ${today.count} pixels today and ${now.count} now: grey ${today.grey.toFixed(4)} (${today.greyCount}) today, ${now.grey.toFixed(4)} (${now.greyCount}) now; the whole vault, ${f.now.count} pixels: grey ${f.today.grey.toFixed(3)} today, ${f.now.grey.toFixed(3)} now (${(f.now.grey / f.today.grey).toFixed(2)} of it); fine detail ${f.today.detail.toFixed(2)} today, ${f.now.detail.toFixed(2)} now (${(f.now.detail / f.today.detail).toFixed(2)} times)`);
    // A frame whose ground and crests have no grey today (ember's) passes only with none now.
    if (today.greyCount === 0) assert.equal(now.greyCount, 0, `version ${f.version} at ${f.seconds} s: ${now.greyCount} grey pixels of ground and crests, where today has none`);
    else assert.ok(now.grey < 0.6 * today.grey, `version ${f.version} at ${f.seconds} s: the ground and crests' grey ${now.grey.toFixed(4)} against today's ${today.grey.toFixed(4)}`);
  }
});

test('FX-73: in the same five frames the vault\'s fine detail is at least 1.35 times today\'s', async () => {
  for (const f of await chamberFigures()) {
    assert.ok(f.now.detail >= 1.35 * f.today.detail, `version ${f.version} at ${f.seconds} s: fine detail ${f.now.detail.toFixed(2)} against today's ${f.today.detail.toFixed(2)}`);
  }
});

test('FX-73: a wheel, a being, a hall and a being over the hall away from a chamber, a flare and a fall to black between two such places a quarter of the way through, and rooms 0 over a chamber\'s time draw what they drew before FX-73, byte for byte', async () => {
  const rooms = DRAFT.effects[GEOMETRY].params.rooms.at(-1)[1];
  const moments = [];
  const wanted = new Set([0, 1, 2, 3, 'flare', 'black']);
  let chamber = null;
  for (let version = 0; version < 40 && wanted.size; version++) {
    const seed = versionSeed(version, GEOMETRY, 'geometry');
    const stays = staysFor(seed, rooms);
    const near = (n) => [n - 1, n, n + 1].some((k) => stays[k]?.place.who === CHAMBER);
    for (const stay of stays) {
      const { who } = stay.place;
      if (who === CHAMBER) {
        chamber ??= { version, t: stay.start + stay.length / 2 };
        continue;
      }
      if (wanted.has(who) && !near(stay.number)) {
        wanted.delete(who);
        moments.push({ what: `stay ${stay.number}, ${['the wheel', 'the being', 'the hall', 'the being over the hall'][who]}`, version, t: stay.start + stay.length / 2 });
      }
      // A change into this stay from the one before, neither a chamber: a quarter of the way through its cover.
      const before = stays[stay.number - 1];
      if (!before || before.place.who === CHAMBER) continue;
      const kind = changeKind(seed, stay.number, worldOf(seed));
      if (!wanted.has(kind)) continue;
      const t = stay.start + 0.25 * Math.min(1.2, stay.length / 3);
      const at = placeAt({ places: 1, visits: 14, rooms }, { sinceTop: t, topLasts: LASTS }, seed);
      if (!(at.cover > 0) || at.kind !== kind) continue;
      wanted.delete(kind);
      moments.push({ what: `the ${kind} from stay ${before.number} into stay ${stay.number}, cover ${at.cover.toFixed(2)}`, version, t });
    }
  }
  assert.equal(wanted.size, 0, `not found in versions 0 to 39: ${[...wanted].join(', ')}`);
  assert.ok(chamber, 'no chamber in versions 0 to 39');
  for (const m of moments) {
    const options = { seconds: m.t + 10, sinceTop: m.t, topLasts: LASTS, version: m.version };
    samePixels(await drawLarge(NOW, DRAFT, options), await drawLarge(BEFORE_FX73, DRAFT, options), `version ${m.version}, ${m.what}, moved`);
    console.log(`version ${m.version}, ${m.what}, at ${m.t.toFixed(1)} s into the top: unchanged`);
  }
  // Rooms 0 in both lists, over the time of a chamber stay of the draft as it is.
  const none = structuredClone(DRAFT);
  for (const list of [none.effects, none.closed?.effects ?? []]) for (const use of list) if (use.effect === 'geometry') use.params.rooms = [[0, 0]];
  const options = { seconds: chamber.t + 10, sinceTop: chamber.t, topLasts: LASTS, version: chamber.version };
  samePixels(await drawLarge(NOW, none, options), await drawLarge(BEFORE_FX73, none, options), `rooms 0 moved at version ${chamber.version}, ${chamber.t.toFixed(1)} s`);
  console.log(`rooms 0, version ${chamber.version} at ${chamber.t.toFixed(1)} s into the top (a chamber at the draft's rooms): unchanged`);
});

test('no console errors or failed requests while geometry was drawn', () => {
  assert.deepEqual(session.problems, []);
});
