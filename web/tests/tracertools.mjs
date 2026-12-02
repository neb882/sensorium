// Helpers for the tests of tracers: clips of frames made by Python at test time, the Python's render of a
// folder of frames, and a way to hand a clip to the page's `window.sensorium.clip` one step at a time.
import fs from 'node:fs';
import path from 'node:path';
import { uv, ROOT } from './support.mjs';
import { rgbaToRgb, compare } from './pagetools.mjs';
import { MAX_LEVELS, MEAN_LEVELS } from './effecttools.mjs';

export const FPS = 24;

/** A folder of frames read by the Python tools into {count, width, height, rgb: [Uint8Array of RGB for each frame]}. */
export function readFolder(folder) {
  const raw = uv(['web/tests/clips.py', 'raw', folder], { encoding: 'buffer' });
  const count = raw.readUInt32LE(0);
  const width = raw.readUInt32LE(4);
  const height = raw.readUInt32LE(8);
  const size = width * height * 3;
  const rgb = Array.from({ length: count }, (_, i) => new Uint8Array(raw.buffer, raw.byteOffset + 12 + i * size, size).slice());
  return { count, width, height, rgb, folder };
}

/** Makes the three clips of the order in `folder`, none of them committed: the disc, the disc inverted, and a pan of the scene. */
export function makeClips(folder) {
  const disc = path.join(folder, 'disc');
  const inverted = path.join(folder, 'inverted');
  const pan = path.join(folder, 'pan');
  uv(['sensorium', 'synth', 'disc', disc]);
  uv(['web/tests/clips.py', 'invert', disc, inverted]);
  uv(['web/tests/clips.py', 'pan', pan]);
  return { disc: readFolder(disc), inverted: readFolder(inverted), pan: readFolder(pan) };
}

/** The Python's render of a clip's folder through a profile file, `uv run sensorium render <folder> ...`, as frames. */
export function pythonRender(clip, profileFile, intensity, fps, outFolder) {
  fs.rmSync(outFolder, { recursive: true, force: true });
  uv(['sensorium', 'render', clip.folder, '-p', profileFile, '-i', String(intensity), '--fps', String(fps), '-o', outFolder]);
  return readFolder(outFolder);
}

/** A clip of the frames `from` on, in a folder of its own: the Python's reference for a clip that starts there. */
export function tail(clip, from, folder) {
  fs.rmSync(folder, { recursive: true, force: true });
  uv(['web/tests/clips.py', 'from', clip.folder, folder, String(from)]);
  return readFolder(folder);
}

/** Gives the page a clip's frames under a name, as ImageData, once. */
export async function giveFrames(page, name, clip) {
  const bytes = new Uint8Array(clip.count * clip.width * clip.height * 4);
  clip.rgb.forEach((rgb, n) => {
    const base = n * clip.width * clip.height * 4;
    for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) {
      bytes[base + j] = rgb[i]; bytes[base + j + 1] = rgb[i + 1]; bytes[base + j + 2] = rgb[i + 2]; bytes[base + j + 3] = 255;
    }
  });
  const text = Buffer.from(bytes).toString('base64');
  await page.evaluate(({ name, text, count, width, height }) => {
    const all = Uint8ClampedArray.from(atob(text), (c) => c.charCodeAt(0));
    const size = width * height * 4;
    window.__pictures ??= {};
    window.__pictures[name] = Array.from({ length: count }, (_, n) => new ImageData(all.slice(n * size, (n + 1) * size), width, height));
  }, { name, text, count: clip.count, width: clip.width, height: clip.height });
}

/**
 * Runs steps through clips made with `window.sensorium.clip`, in the page. `clips` is a list of {profile, options};
 * a step is {clip, frames, frame, intensity, overrides, seconds, repeat} (`frames` names a clip given with
 * `giveFrames`, `clip` is the place in `clips`, 0 by default), or {dispose: place}. Returns a result for each step:
 * {width, height, rgb} for a frame, {error} for a refusal. With `timeFrames` the milliseconds of each call are
 * returned too, in `ms`.
 */
export async function runSteps(page, clips, steps) {
  const results = await page.evaluate(({ clips, steps }) => {
    const made = clips.map(({ profile, options }) => window.sensorium.clip(profile, options));
    const out = [];
    for (const step of steps) {
      if (step.dispose !== undefined) { made[step.dispose].dispose(); out.push({ disposed: true }); continue; }
      const image = window.__pictures[step.frames][step.frame];
      try {
        const began = performance.now();
        const picture = made[step.clip ?? 0].frame(image, step.intensity ?? 1, step.overrides ?? {}, { seconds: step.seconds, repeat: step.repeat ?? false });
        const ms = performance.now() - began;
        let text = '';
        for (let i = 0; i < picture.data.length; i += 8192) text += String.fromCharCode(...picture.data.subarray(i, i + 8192));
        out.push({ width: picture.width, height: picture.height, base64: btoa(text), ms });
      } catch (error) {
        out.push({ error: error.message });
      }
    }
    made.forEach((clip) => { try { clip.dispose(); } catch { /* already disposed */ } });
    return out;
  }, { clips, steps });
  return results.map((r) => {
    if (r.base64 === undefined) return r;
    const rgba = new Uint8Array(Buffer.from(r.base64, 'base64'));
    return { width: r.width, height: r.height, rgba, rgb: rgbaToRgb(rgba), ms: r.ms };
  });
}

/** The steps that draw frames `from` to `to` of a clip as new frames at n / fps seconds, at one intensity. */
export function playSteps(frames, { from = 0, to, fps = FPS, intensity = 1, overrides, clip = 0 } = {}) {
  const steps = [];
  for (let n = from; n <= to; n++) steps.push({ clip, frames, frame: n, intensity, overrides, seconds: n / fps });
  return steps;
}

const picture = (clip, rgb) => ({ width: clip.width, height: clip.height, rgb });

/**
 * Holds each frame of `got` (a list of {rgb}) to the bound against `wanted` (a clip read by `readFolder`), each on its
 * own: at most 2 levels in any channel of any pixel and under 0.5 on average. Says the largest and the mean difference
 * over the frames and the frame where the largest is. `from` is the frame `got[0]` stands for. Returns {max, mean, at}.
 */
export function holdsClip(assert, label, got, wanted, from = 0) {
  let worst = { max: -1 };
  let meanOfMeans = 0;
  let largestMean = 0;
  got.forEach((frame, k) => {
    const n = from + k;
    const difference = compare(picture(wanted, frame.rgb), picture(wanted, wanted.rgb[n]));
    meanOfMeans += difference.mean / got.length;
    largestMean = Math.max(largestMean, difference.mean);
    if (difference.max > worst.max) worst = { ...difference, frame: n };
    assert.ok(difference.max <= MAX_LEVELS, `${label}: frame ${n} differs by ${difference.max} levels, at x ${difference.at.x}, y ${difference.at.y}, channel ${difference.at.channel}`);
    assert.ok(difference.mean < MEAN_LEVELS, `${label}: frame ${n} differs by ${difference.mean} on average`);
  });
  console.log(`difference ${label}: largest ${worst.max} levels (frame ${worst.frame}, x ${worst.at.x}, y ${worst.at.y}, channel ${worst.at.channel}), mean ${meanOfMeans.toFixed(4)} (largest mean of a frame ${largestMean.toFixed(4)}), over ${got.length} frames`);
  return { max: worst.max, frame: worst.frame, mean: meanOfMeans };
}

/** The largest difference of a frame from another, in levels. */
export function levels(clip, a, b) {
  return compare(picture(clip, a), picture(clip, b)).max;
}

export { ROOT };
