// FX-68: a chamber with a floor, whose columns pass as the view goes down it.
// Checked here: the far wall's light with the columns off (check 2; the module before FX-68 gives 1/24 to 1/30 there, as
// docs/reports/FX-68.md has it, and is not drawn here, to keep the browser tests' time), the columns' walk against the
// walls' travel (check 3), no column popping in or out (check 4), every stay that is not a chamber unchanged against
// geometry as it was before FX-68 (geometry-chamber-before.mjs; check 5) and a chamber frame drawn twice (check 6). They
// stood in geometry-rooms.test.mjs until HK-31, when the shards began to be made from each file's seconds.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): In a copy of the DMT
// draft with `rooms` 1 in both lists, drawn whole at 1 (a still, so its blinks hold the eyes open), version 0's stay
// 3, a chamber with no pillars, at three moments: the inner ring is 1/6.5 to 1/7.7 of the outer ring's linear light
// (between an eighth and a quarter needed since FX-68; FX-66's was 1/34 to 1/43, FX-63's 1/2.3 to 1/2.5). The upper
// half of each ring (the vault) gives 0.155 to 0.175 and the lower (mostly floor) 0.255 to 0.303.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { samePixels, pictureArgs } from './pagetools.mjs';
import { setUp, tearDown, session, pictures, DRAFT, GEOMETRY, CHAMBER, NOW, LASTS, TOP, geometryProfile, drawWith, staysFor, pixelsOf, mean, ring } from './geometry-roomstools.mjs';
import { worldOf, stayValues, speeds, placeAt } from '../effects/geometry.js';
import { versionSeed } from '../lib/seed.js';

before(setUp);
after(tearDown);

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

test('no console errors or failed requests while geometry was drawn', () => {
  assert.deepEqual(session.problems, []);
});
