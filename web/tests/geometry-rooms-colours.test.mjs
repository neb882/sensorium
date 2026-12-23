// FX-73: the chamber's walls in their world's colours, with ornament at more than one scale.
// Checked here, against geometry as it was before FX-73 (geometry-colours-before.mjs, held by its hash): in five chamber
// frames of the DMT draft at 1, one in each world, the grey share of the vault's ground and crests falls under 0.6 of
// today's (check 1; round 2 leaves the large figures out of it, and none stays none) and the vault's fine
// detail rises to at least 1.35 times today's (check 2); and no stay that is not a chamber, no change between two such
// stays and no frame at `rooms` 0 moves a byte (check 3). The frames are the forest scaled to 960 by 540 (Lanczos, by
// ffmpeg), drawn by the page's API as a still. Every figure the code uses is guessed; these tests say only that the code
// does what the order asks.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { Buffer } from 'node:buffer';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { readPng, ROOT } from './support.mjs';
import { samePixels, pictureArgs } from './pagetools.mjs';
import { setUp, tearDown, session, DRAFT, GEOMETRY, CHAMBER, NOW, LASTS, drawWith, staysFor, mean } from './geometry-roomstools.mjs';
import { worldOf, placeAt, changeKind, CHAMBER_FLOOR } from '../effects/geometry.js';
import { versionSeed } from '../lib/seed.js';

before(setUp);
after(tearDown);

const COLOURS_BEFORE_FILE = path.join(ROOT, 'web/tests/geometry-colours-before.mjs');
// The text of geometry-colours-before.mjs: web/effects/geometry.js at 68f26f5, before FX-73, with the header, import and
// program keys its own header names, round 2's hook (`info.figures`) and the mend of the wheel's and the being's clocks.
// When a change is meant to move these pixels, the copy and the FX-73 tests go with it.
const COLOURS_BEFORE_SHA256 = 'dc64668445eeddd7e6e0546b5febefd52dd2306f373967c29a2446989b149b64';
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
