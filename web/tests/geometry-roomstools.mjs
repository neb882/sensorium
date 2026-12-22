// What the three files of the chamber's tests share (geometry-rooms.test.mjs, geometry-rooms-walk.test.mjs and
// geometry-rooms-colours.test.mjs): the page, the scene, the DMT draft, and the draws and measures more than one uses.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, readPng, ROOT } from './support.mjs';
import { ready, pictureArgs } from './pagetools.mjs';
import { placesOf, staysOf, stayCountOf, worldOf } from '../effects/geometry.js';

/** The page the tests draw in, made by `setUp` before a file's first test. */
export let session;
/** `scene`: the frame they draw over. */
export const pictures = {};
let site, browser;

export async function setUp() {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  // The forest frame (docs/images/README.md says where it is from and its licence), 640 by 360: a frame of 16:9.
  const file = path.join(ROOT, 'docs/images/forest.png');
  pictures.scene = { file, ...readPng(file) };
  assert.equal(pictures.scene.width * 9, pictures.scene.height * 16, 'the scene is not 16:9');
}

export async function tearDown() {
  await browser?.close();
  await site?.close();
}

// The draft as it was before FX-77 drew its top as spaces: these tests are of the flat places, which `space` 0 still draws.
export const DRAFT = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/tests/dmt-flat.json'), 'utf8'));
export const CHAMBER = 4;

/** A profile of geometry alone: its strengths rise from 0 at intensity 0 to their value at 1, the rest hold. */
export function geometryProfile(values) {
  const STRENGTH = ['amount', 'takeover', 'bloom', 'neon', 'face', 'wheel'];
  const params = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, [[0, STRENGTH.includes(k) ? 0 : v], [1, v]]]));
  return { format: 1, name: 'made-for-a-test', class: 'test', about: 'x', effects: [{ effect: 'geometry', standing: 'guessed', source: 'x', params }] };
}

/** A profile drawn by the page's API (a still, so that its blinks hold the eyes open) with `geometry` taken from
 *  `moduleFile`, as RGB. `pillars` (a boolean, or undefined for the stay's own) goes into geometry's info, by a wrapper of
 *  the module that the API's own route cannot give. */
export function drawWith(moduleFile, profile, intensity, options, pillars) {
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

export const NOW = './effects/geometry.js';
export const LASTS = 84;

// The DMT draft's geometry at its top, with chambers: places 1, rooms 1, visits 14, hall 1, folds 12; restyle 0, so that a
// frame's look is the seed's first.
export const TOP = { amount: 1, takeover: 1, form: 1, folds: 12, glow: 1.6, neon: 1, bloom: 1, wheel: 1, face: 1, shine: 1.1, nest: 4, morph: 1, restyle: 0, inward: -0.5, turn: 8, hue: 0.2, visits: 14, burst: 0.6, places: 1, hall: 1, rooms: 1 };

const toLinear = (v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** Each pixel's luminance in levels (lum) and in linear light (linear), with its place in units of half the height from
 *  the centre (x, y with y down, and r). */
export function pixelsOf({ width, height, rgb }) {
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

export const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

/** A ring's pixels, r from `low` to `high` of the half-height from the centre. */
export const ring = (pixels, low, high) => pixels.filter((p) => p.r >= low && p.r <= high);
export const GEOMETRY = DRAFT.effects.findIndex((use) => use.effect === 'geometry');

/** The stays of a hold of LASTS seconds for a seed at places 1 and `rooms`: each with its place, start and length. */
export function staysFor(seed, rooms) {
  const lengths = staysOf(seed, 1, stayCountOf(14, LASTS, worldOf(seed)), LASTS);
  const list = placesOf(seed, 1, lengths.length, rooms);
  let start = 0;
  return list.map((place, n) => {
    const stay = { number: n, place, start, length: lengths[n] };
    start += lengths[n];
    return stay;
  });
}
