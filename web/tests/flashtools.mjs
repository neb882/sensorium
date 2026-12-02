// Helpers for the tests of the flash counter and the block luminance (WB-09). Nothing here is shown to a person: the
// clips of these tests flash by design and are only counted.
import fs from 'node:fs';
import path from 'node:path';
import { uv, readPng } from './support.mjs';
import { pictureArgs } from './pagetools.mjs';

/** A synthetic test picture of `kind` (chart or scene) at a size, written to the folder and read back: {file, width, height, rgb}. */
export function makePicture(folder, kind, width, height) {
  const file = path.join(folder, `${kind}-${width}x${height}.png`);
  uv(['web/tests/blocks.py', 'make', kind, String(width), String(height), file]);
  return { file, ...readPng(file) };
}

/** `sensorium.flash.block_luminance` of a picture file, 576 numbers, rows first. */
export const blocksOfFile = (file) => JSON.parse(uv(['web/tests/blocks.py', 'png', file]));

/** `sensorium.flash.block_luminance` of raw RGBA bytes (a frame as the page returned it). */
export function blocksOfBytes(folder, rgba, width, height) {
  const file = path.join(folder, `bytes-${width}x${height}-${process.hrtime.bigint()}.rgba`);
  fs.writeFileSync(file, rgba);
  try {
    return JSON.parse(uv(['web/tests/blocks.py', 'raw', file, String(width), String(height)]));
  } finally {
    fs.rmSync(file, { force: true });
  }
}

/**
 * One frame of a picture through `clip(profile, { blocks: true })` in the page, at an intensity: the bytes it returned
 * and the two grids it handed back, as plain arrays.
 */
export async function pageBlocks(page, picture, profile, intensity = 1, seconds = 0) {
  const got = await page.evaluate(({ picture, profile, intensity, seconds }) => {
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const made = window.sensorium.clip(profile, { blocks: true });
    try {
      const out = made.frame(new ImageData(bytes, picture.width, picture.height), intensity, {}, { seconds });
      let text = '';
      for (let i = 0; i < out.data.length; i += 8192) text += String.fromCharCode(...out.data.subarray(i, i + 8192));
      return { base64: btoa(text), input: Array.from(out.blocks.input), output: Array.from(out.blocks.output), isFloat32: out.blocks.input instanceof Float32Array };
    } finally {
      made.dispose();
    }
  }, { picture: pictureArgs(picture), profile, intensity, seconds });
  return { ...got, rgba: new Uint8Array(Buffer.from(got.base64, 'base64')) };
}

/** The largest absolute difference between two lists of numbers. */
export function largest(a, b) {
  if (a.length !== b.length) throw new Error(`${a.length} numbers and ${b.length}`);
  let most = 0;
  for (let i = 0; i < a.length; i++) most = Math.max(most, Math.abs(a[i] - b[i]));
  return most;
}
