// FX-63: a room with depth at the top (web/effects/geometry.js, a page prototype). Checked here: nothing moves at `rooms` 0
// against the module as it was (geometry-rooms-before.mjs, held by its hash; check 1), which stays are chambers and which
// have pillars (check 2), a chamber's frame against the wheel's and twice drawn (check 3), its depth (check 4), the eye at
// its far end (check 5) and its pillars (check 6). Every figure the code uses is guessed; these tests say only that the
// code does what the order asks. Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, readPng, ROOT } from './support.mjs';
import { ready, samePixels, pictureArgs } from './pagetools.mjs';
import { placesOf, staysOf, stayCountOf, worldOf, lookOf } from '../effects/geometry.js';
import { placesOf as placesBefore } from './geometry-rooms-before.mjs';
import { versionSeed } from '../lib/seed.js';

const DRAFT = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/dmt-draft.json'), 'utf8'));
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

/** A profile drawn by the page's API with `geometry` taken from `moduleFile`, in an API of its own, as RGB. */
function drawWith(moduleFile, profile, intensity, options) {
  return session.page.evaluate(async ({ picture, moduleFile, profile, intensity, options }) => {
    window.fx63apis ??= {};
    if (!window.fx63apis[moduleFile]) {
      const { createApi } = await import('./lib/api.js');
      const { createGpu } = await import('./lib/gpu.js');
      const own = (await import(moduleFile)).default;
      const modules = (await import('./effects/index.js')).default.map((m) => (m.name === 'geometry' ? own : m));
      const effects = await (await fetch('effects.json')).json();
      window.fx63apis[moduleFile] = createApi({ effects, modules, gpu: createGpu(document.createElement('canvas')) });
    }
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const out = await window.fx63apis[moduleFile].public.render(new ImageData(bytes, picture.width, picture.height), profile, intensity, undefined, { allowFlicker: true, ...options });
    const rgb = [];
    for (let k = 0; k < out.data.length; k += 4) rgb.push(out.data[k], out.data[k + 1], out.data[k + 2]);
    return { width: out.width, height: out.height, rgb };
  }, { picture: pictureArgs(pictures.scene), moduleFile, profile, intensity, options });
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

test('FX-66, FX-68: the pillars recede: along the row through the centre, at three moments, at least two runs of columns and one that stands clear (about 0.44 of its middle\'s distance wide, 0.24 / 0.55) show, the nearer of two clear columns is the wider, the nearest clear column is brighter than the run nearest the centre, on both sides, and the eye\'s disc is within 2 levels', async () => {
  for (const seed of chamberSeeds(3)) {
    for (const extra of [-2, 1.3, 3.1]) {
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

test('no console errors or failed requests while geometry was drawn', () => {
  assert.deepEqual(session.problems, []);
});
