// Helpers for tests that compare the page with the Python reference.
import assert from 'node:assert/strict';
import path from 'node:path';
import { ONE_STEP, uv, readPng, rgbToRgba } from './support.mjs';

/** The reference's render of a picture file: `uv run sensorium render`, read back as raw RGB. */
export function referenceRender(inputPng, profilePath, intensity, folder, label) {
  const out = path.join(folder, `${label}.png`);
  uv(['sensorium', 'render', inputPng, '-p', profilePath, '-i', String(intensity), '-o', out]);
  return readPng(out);
}

/** The largest and the mean absolute difference between two RGB pictures, in levels, and where the largest is. */
export function compare(a, b) {
  if (a.width !== b.width || a.height !== b.height) throw new Error(`sizes differ: ${a.width}x${a.height} and ${b.width}x${b.height}`);
  let max = 0, total = 0, where = 0;
  for (let i = 0; i < a.rgb.length; i++) {
    const d = Math.abs(a.rgb[i] - b.rgb[i]);
    total += d;
    if (d > max) { max = d; where = i; }
  }
  const pixel = Math.floor(where / 3);
  return { max, mean: total / a.rgb.length, at: { x: pixel % a.width, y: Math.floor(pixel / a.width), channel: where % 3 } };
}

function firstDifference(a, b) {
  if (a.width !== b.width || a.height !== b.height) return `sizes ${a.width}x${a.height} and ${b.width}x${b.height}`;
  for (let i = 0; i < a.rgb.length; i++) if (a.rgb[i] !== b.rgb[i]) return `first at byte ${i}: ${a.rgb[i]} and ${b.rgb[i]}`;
  return null;
}

/**
 * Two pictures hold the same pixels. Used in place of deepEqual on the bytes, which on a failure builds a
 * line-by-line diff of every byte and has used up the machine's memory.
 */
export function samePixels(a, b, message = 'the pictures differ') {
  const found = firstDifference(a, b);
  if (found) assert.fail(`${message} (${found})`);
}

/** Two pictures differ somewhere. */
export function differentPixels(a, b, message = 'the pictures are the same') {
  if (!firstDifference(a, b)) assert.fail(message);
}

/** RGBA bytes to RGB, dropping alpha. */
export function rgbaToRgb(rgba) {
  const out = new Uint8Array((rgba.length / 4) * 3);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) { out[j] = rgba[i]; out[j + 1] = rgba[i + 1]; out[j + 2] = rgba[i + 2]; }
  return out;
}

/** What a page evaluation gets for a picture: base64 text of its RGBA bytes. */
export function pictureArgs(picture) {
  return { base64: Buffer.from(rgbToRgba(picture.rgb)).toString('base64'), width: picture.width, height: picture.height };
}

/**
 * Renders in the page through window.sensorium.render. The picture goes in as a base64 string of RGBA bytes
 * (a plain list of numbers is too slow at larger sizes). Returns {width, height, rgba, rgb}, or throws an Error
 * with the message the page's promise was rejected with.
 */
export async function pageRender(page, picture, profile, intensity, overrides = undefined, options = undefined) {
  const result = await page.evaluate(async ({ picture, profile, intensity, overrides, options }) => {
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    try {
      const out = await window.sensorium.render(new ImageData(bytes, picture.width, picture.height), profile, intensity, overrides, options);
      let text = '';
      for (let i = 0; i < out.data.length; i += 8192) text += String.fromCharCode(...out.data.subarray(i, i + 8192));
      return { width: out.width, height: out.height, base64: btoa(text), sameSize: out.width === picture.width && out.height === picture.height };
    } catch (error) {
      return { error: error.message, isError: error instanceof Error };
    }
  }, { picture: pictureArgs(picture), profile, intensity, overrides, options });
  if (result.error !== undefined) {
    const error = new Error(result.error);
    error.isError = result.isError;
    throw error;
  }
  const rgba = new Uint8Array(Buffer.from(result.base64, 'base64'));
  return { width: result.width, height: result.height, rgba, rgb: rgbaToRgb(rgba) };
}

/** Waits for the page to have made window.sensorium, and fails if it says it cannot draw. */
export async function ready(page) {
  await page.waitForSelector('#status[data-state]', { state: 'attached' });
  const state = await page.locator('#status').getAttribute('data-state');
  if (state !== 'ready') throw new Error(`the page cannot draw: ${await page.locator('#status').innerText()}`);
}

/**
 * Waits until the opening video itself is on show: the page has chosen what the visit opens with, the video is the page's own and a frame of it
 * has been drawn, through the effects or as it is. Its note alone says nothing: it is in the markup from the first paint (PF-05).
 */
export const openingVideo = (page) => page.waitForFunction(() => !document.getElementById('app').dataset.starting && !document.getElementById('first')
  && !document.getElementById('test-video-note').hidden && !document.getElementById('transport').hidden, null, { timeout: ONE_STEP });

/** Waits until the scene of `place` is on show, after a press on its button or where the page goes back to it: its button is marked and its note is there. */
export const sceneShown = (page, place = 'moss') => page.waitForFunction((name) => !document.getElementById('test-video-note').hidden && !document.getElementById('transport').hidden
  && document.querySelector(`#places [data-place="${name}"]`).getAttribute('aria-pressed') === 'true', place, { timeout: ONE_STEP });
