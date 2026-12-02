// WB-22: every profile the page offers, held to the Python on the test video. The list is read from
// `web/profiles/index.json` when the tests run, so a profile added to it later is held with no change here.
//
// For each listed profile: its file is there and named as its stem, and the page fetches `profiles/<name>.json` itself and
// draws that object, while the Python reads the file on disk; frames 0 to 48 of WB-15's test video through `clip(...)` at
// i / 24 seconds, at intensity 1, in order, are `sensorium render FOLDER --fps 24 --allow-flicker`'s within WB-03's bound:
// at most MAX_LEVELS in any channel of any pixel and a mean under MEAN_LEVELS in each frame. A profile that names tracers,
// and only such a profile, has WB-15's allowance for tracers' near ties (below). Each case prints its largest difference
// and its largest mean of a frame, and must differ from its input by more than MAX_LEVELS somewhere.
//
// The test video's frames show only a CC0 photograph and a yellow disc. The clips are only compared, never shown.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, tempFolder, WEB } from './support.mjs';
import { ready, compare, rgbaToRgb } from './pagetools.mjs';
import { readFolder } from './tracertools.mjs';
import { MAX_LEVELS, MEAN_LEVELS } from './effecttools.mjs';

const FPS = 24;
const FRAMES = 49; // frames 0 to 48
const INTENSITY = 1;
const names = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles', 'index.json'), 'utf8'));

// ---- WB-15's allowance for near ties of tracers' kept test ----
//
// These constants and `holdsClipWithTies` are copied from `web/tests/test-clip.test.mjs` (WB-15), which cannot be
// imported without running its tests. They are WB-15's and must stay equal to its own: change both or neither.
//
// Per pixel, tracers keeps the faded trail where its squared distance from the ground, A, is above the frame's, B. Where A
// and B lie within a few parts in a million the page, in 32-bit floats on the card, can decide the other way from the
// Python's 64-bit floats, and the pixel's trail then differs for as long as the trail lasts. `tracer_ties.py` runs the
// real Python render and lists, frame by frame, the pixels whose two sides lie within TIE_MARGIN of each other. A pixel
// over the bound is let pass only where it was such a tie in that frame or in the TIE_FRAMES frames before it, and then
// only to TIE_LEVELS; at most TIE_PER_FRAME such pixels a frame, in at most TIE_FRAMES_IN_CLIP frames. Every other pixel
// keeps the bound, and the mean bound is over all pixels. A tie is not required to happen.
const TIE_MARGIN = 1e-5;
const TIE_FRAMES = 33;
const TIE_LEVELS = 8;
const TIE_PER_FRAME = 2;
const TIE_FRAMES_IN_CLIP = 4;

/** Holds `got` to `wanted` frame by frame, with the allowance for near ties of tracers' kept test above. */
function holdsClipWithTies(label, got, wanted, ties) {
  const width = wanted.width;
  const near = ties.frames.map((list) => new Set(list.map(([x, y]) => y * width + x)));
  const tiedLately = (n, p) => {
    for (let k = Math.max(0, n - TIE_FRAMES); k <= n; k++) if (near[k]?.has(p)) return true;
    return false;
  };
  let allowed = 0;
  let framesAllowed = 0;
  let largest = 0;
  let largestMean = 0;
  const used = [];
  got.forEach((frame, n) => {
    const a = frame.rgb;
    const b = wanted.rgb[n];
    let total = 0;
    let here = 0;
    for (let p = 0; p < a.length / 3; p++) {
      let most = 0;
      for (let c = 0; c < 3; c++) {
        const d = Math.abs(a[p * 3 + c] - b[p * 3 + c]);
        total += d;
        if (d > most) most = d;
      }
      if (most <= MAX_LEVELS) { if (most > largest) largest = most; continue; }
      const x = p % width;
      const y = Math.floor(p / width);
      assert.ok(tiedLately(n, p), `${label}: frame ${n} differs by ${most} levels at x ${x}, y ${y}, which was not a near tie of tracers' kept test in this frame or the ${TIE_FRAMES} before it`);
      assert.ok(most <= TIE_LEVELS, `${label}: frame ${n} differs by ${most} levels at the near tie x ${x}, y ${y}, more than ${TIE_LEVELS}`);
      here += 1;
      used.push(`frame ${n} x ${x} y ${y}: ${most} levels`);
    }
    const mean = total / a.length;
    largestMean = Math.max(largestMean, mean);
    assert.ok(mean < MEAN_LEVELS, `${label}: frame ${n} differs by ${mean} on average`);
    assert.ok(here <= TIE_PER_FRAME, `${label}: frame ${n} has ${here} pixels over the bound at near ties, more than ${TIE_PER_FRAME}`);
    allowed += here;
    if (here) framesAllowed += 1;
  });
  assert.ok(framesAllowed <= TIE_FRAMES_IN_CLIP, `${label}: ${framesAllowed} frames have pixels over the bound at near ties, more than ${TIE_FRAMES_IN_CLIP}`);
  const tieCount = ties.frames.reduce((n, list) => n + list.length, 0);
  console.log(`# ${label}: largest ${largest} levels outside the allowance, largest mean of a frame ${largestMean.toFixed(4)}; ${tieCount} near ties of tracers' kept test in the Python render (margin ${ties.margin}); ${allowed} pixels in ${framesAllowed} frames used the allowance${used.length ? ` (${used.join('; ')})` : ''}`);
}

// ---- the plain bound ----

const pixelAt = (picture, x, y) => Array.from(picture.rgb.subarray((y * picture.width + x) * 3, (y * picture.width + x) * 3 + 3));

/** Holds each frame of `got` to the same frame of `wanted` to the bound. Every frame is compared before anything is
 *  asserted, so that the line printed gives the figures of the whole clip, failing or not. */
function holdsClip(label, got, wanted) {
  let worst = null;
  let largestMean = 0;
  let meanFrame = 0;
  const over = [];
  got.forEach((frame, n) => {
    const d = compare(frame, wanted[n]);
    if (!worst || d.max > worst.max) worst = { ...d, n };
    if (d.mean > largestMean) { largestMean = d.mean; meanFrame = n; }
    if (d.max > MAX_LEVELS || d.mean >= MEAN_LEVELS) over.push(n);
  });
  const { x, y, channel } = worst.at;
  const where = `frame ${worst.n}, x ${x}, y ${y}, channel ${channel}: the page ${JSON.stringify(pixelAt(got[worst.n], x, y))}, the Python ${JSON.stringify(pixelAt(wanted[worst.n], x, y))}`;
  console.log(`# ${label}: largest ${worst.max} levels (${where}), largest mean of a frame ${largestMean.toFixed(4)} (frame ${meanFrame}); ${over.length} of ${got.length} frames outside the bound${over.length ? ` (${over.join(', ')})` : ''}`);
  assert.ok(worst.max <= MAX_LEVELS, `${label}: the largest difference is ${worst.max} levels, at ${where}`);
  assert.ok(largestMean < MEAN_LEVELS, `${label}: frame ${meanFrame} differs by ${largestMean} on average`);
}

// ---- the page and the Python ----

let site, browser, session, folder, frames, inputs;
before(async () => {
  folder = tempFolder('listed');
  frames = path.join(folder, 'test-video');
  uv(['web/tests/testclip.py', frames, '0', String(FRAMES)]);
  const read = readFolder(frames);
  inputs = read.rgb.map((rgb) => ({ width: read.width, height: read.height, rgb }));
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const page = () => session.page;
const fromPage = ({ width, height, base64 }) => ({ width, height, rgb: rgbaToRgb(new Uint8Array(Buffer.from(base64, 'base64'))) });

/** The page's frames 0 to 48 of the test video through `clip(...)` of the profile it fetched, in order. */
async function pageClip(name, seeds) {
  await page().evaluate(async ({ name, seeds }) => {
    const profile = await (await fetch(`profiles/${name}.json`)).json();
    window.__made = window.sensorium.clip(profile, { seeds, allowFlicker: true });
  }, { name, seeds });
  const out = [];
  try {
    for (let i = 0; i < FRAMES; i++) {
      out.push(fromPage(await page().evaluate(async ({ i, intensity }) => {
        const drawn = window.__made.frame(await window.sensorium.testFrame(i), intensity, {}, { seconds: i / 24 });
        let text = '';
        for (let k = 0; k < drawn.data.length; k += 8192) text += String.fromCharCode(...drawn.data.subarray(k, k + 8192));
        return { width: drawn.width, height: drawn.height, base64: btoa(text) };
      }, { i, intensity: INTENSITY })));
    }
  } finally {
    await page().evaluate(() => window.__made.dispose());
  }
  return out;
}

test('index.json lists profiles, and each has its file, named as its stem, which the page fetches', async () => {
  assert.ok(Array.isArray(names) && names.length > 0, 'web/profiles/index.json lists profiles');
  for (const name of names) {
    const file = path.join(WEB, 'profiles', `${name}.json`);
    assert.ok(fs.existsSync(file), `index.json lists ${name}, and profiles/${name}.json is there`);
    assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).name, name, `the profile in ${name}.json is named after the file`);
    const fetched = await page().evaluate(async (name) => {
      const response = await fetch(`profiles/${name}.json`);
      return { status: response.status, name: response.ok ? (await response.json()).name : null };
    }, name);
    assert.deepEqual(fetched, { status: 200, name }, `the page fetches profiles/${name}.json`);
  }
});

for (const name of names) {
  const file = path.join(WEB, 'profiles', `${name}.json`);
  const tracers = fs.existsSync(file) && JSON.parse(fs.readFileSync(file, 'utf8')).effects.some((use) => use.effect === 'tracers');
  test(`${name}: frames 0 to 48 of the test video at ${INTENSITY}, in order, are \`sensorium render FOLDER --fps 24\`'s within the bound${tracers ? ' but for near ties of tracers\' kept test' : ''}`, async () => {
    const out = path.join(folder, `${name}-clip`);
    uv(['sensorium', 'render', frames, '-p', file, '-i', String(INTENSITY), '--fps', String(FPS), '--allow-flicker', '-o', out]);
    const read = readFolder(out);
    assert.equal(read.count, FRAMES);
    const got = await pageClip(name, JSON.parse(uv(['web/tests/noise_seed.py', file])));
    const label = `${name}, test video, ${INTENSITY}`;
    if (tracers) {
      const ties = JSON.parse(uv(['web/tests/tracer_ties.py', frames, file, String(INTENSITY), String(FPS), String(TIE_MARGIN)]));
      assert.equal(ties.frames.length, FRAMES, 'the Python render gave tracers every frame');
      assert.equal(ties.decided, FRAMES - 1, 'and its kept test was checked on each frame after the first');
      holdsClipWithTies(label, got, { width: read.width, rgb: read.rgb }, ties);
    } else {
      holdsClip(label, got, read.rgb.map((rgb) => ({ width: read.width, height: read.height, rgb })));
    }
    const moved = Math.max(...got.map((frame, n) => compare(frame, inputs[n]).max));
    assert.ok(moved > MAX_LEVELS, `${label}: the profile changes its input by ${moved} levels at most, not more than ${MAX_LEVELS}`);
  });
}

test('no console errors, and no request leaves the page', () => {
  assert.deepEqual(session.problems, []);
  const outside = session.requests.filter((url) => !url.startsWith(site.url) && !url.startsWith('blob:') && !url.startsWith('data:'));
  assert.deepEqual(outside, []);
});
