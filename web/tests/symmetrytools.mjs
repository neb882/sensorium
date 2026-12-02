// Helpers for the tests of symmetrical texture repetition in the page (WB-12): profiles written at test time with
// `solidity` turned up so that the effect is on, the render of a picture through a profile in both the page and the
// Python (the Python's own seed given to the page), pictures the tests need, and the page's gate read back as floats.
import path from 'node:path';
import { uv, readPng } from './support.mjs';
import { referenceRender, pageRender } from './pagetools.mjs';
import { profileOf, writeProfile, holdsBound, pythonSeeds } from './effecttools.mjs';

export const EFFECT = 'symmetrical-texture-repetition';
/** `solidity` that is 0.9 at intensity 1 and 0 at 0, as tests/profiles/symmetry.json has it. */
export const SOLIDITY = [[0, 0], [1, 0.9]];

/**
 * A profile of the effect with `solidity` as given (SOLIDITY unless said) and one more curve for each parameter named
 * in `others`: a number is held at that value, whatever the intensity.
 */
export function symmetryProfile(others = {}, solidity = SOLIDITY) {
  const params = { solidity };
  for (const [name, value] of Object.entries(others)) params[name] = typeof value === 'number' ? [[0, value]] : value;
  return profileOf(EFFECT, params);
}

/**
 * The page's render and the Python's render of one picture through one profile, the Python's seed given to the page and
 * the bound held between them. Returns both pictures and the seeds.
 */
export async function bothRenders(assert, session, folder, picture, profile, label, intensity = 1) {
  const file = writeProfile(folder, profile, label);
  const seeds = pythonSeeds(file);
  const wanted = referenceRender(picture.file, file, intensity, folder, `${label}-ref`);
  const got = await pageRender(session.page, picture, profile, intensity, undefined, { seeds });
  holdsBound(assert, label, got, wanted);
  return { got, wanted, seeds };
}

/** A picture made by web/tests/symmetry_pictures.py: 'halves' or 'big'. */
export function madePicture(folder, kind, name, width, height) {
  const file = path.join(folder, `${name}.png`);
  uv(['web/tests/symmetry_pictures.py', kind, file, String(width), String(height)]);
  return { file, ...readPng(file) };
}

/** The part of the pixels of two pictures that differ at all, between two columns (from, up to but not including `to`). */
export function changedColumns(a, b, from, to) {
  const columns = [];
  for (let x = from; x < to; x++) {
    for (let y = 0; y < a.height; y++) {
      const at = (y * a.width + x) * 3;
      if (a.rgb[at] !== b.rgb[at] || a.rgb[at + 1] !== b.rgb[at + 1] || a.rgb[at + 2] !== b.rgb[at + 2]) { columns.push(x); break; }
    }
  }
  return columns;
}

/** The share of the pixels between two columns that differ from the other picture by more than `levels`. */
export function changedShare(a, b, from, to, levels = 2) {
  let changed = 0;
  for (let y = 0; y < a.height; y++) {
    for (let x = from; x < to; x++) {
      const at = (y * a.width + x) * 3;
      if (Math.max(Math.abs(a.rgb[at] - b.rgb[at]), Math.abs(a.rgb[at + 1] - b.rgb[at + 1]), Math.abs(a.rgb[at + 2] - b.rgb[at + 2])) > levels) changed++;
    }
  }
  return changed / (a.height * (to - from));
}

/** The page's texture gate for a picture, as the floats the card made (the first row at the top), one for each pixel. */
export async function pageGate(page, picture) {
  const base64 = Buffer.from(Uint8Array.from({ length: picture.width * picture.height * 4 }, (_, i) => (i % 4 === 3 ? 255 : picture.rgb[Math.floor(i / 4) * 3 + (i % 4)]))).toString('base64');
  const out = await page.evaluate(async ({ base64, width, height }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { default: modules } = await import('./effects/index.js');
    const gpu = createGpu(document.createElement('canvas'));
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const input = gpu.acquire(width, height, 'rgba8');
    gpu.upload(input, width, height, bytes);
    const effect = modules.find((m) => m.name === 'symmetrical-texture-repetition').create(gpu, { width, height, seed: 1 });
    const gate = effect.gate(input, width, height);
    const floats = gpu.readFloats(gate);
    const red = new Float32Array(width * height);
    for (let i = 0; i < red.length; i++) red[i] = floats[i * 4];
    const bits = new Uint8Array(red.buffer);
    let text = '';
    for (let i = 0; i < bits.length; i += 8192) text += String.fromCharCode(...bits.subarray(i, i + 8192));
    return btoa(text);
  }, { base64, width: picture.width, height: picture.height });
  const bytes = Buffer.from(out, 'base64');
  return new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
}
