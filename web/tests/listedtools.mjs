// WB-22: every profile the page offers, held to the Python. `listed-profiles-a.test.mjs` and `listed-profiles-b.test.mjs`
// each call `listedProfileTests` for the profiles at even and at odd places in `web/profiles/index.json`, so that
// `node --test` runs the two halves side by side, each file with its own Python helper. The list is read when the tests
// run, so a profile added to it later is held with no change here.
//
// For each listed profile: its file is there and named as its stem; the page fetches `profiles/<name>.json` itself and
// renders that object, while the Python reads the file on disk; `chart`, `scene` and `web/photo.png` at 0.5 and 1 through
// `window.sensorium.render` with the Python's seeds against `sensorium render` (and at 1.5 seconds against
// `render_at.py` for a profile with waves); and frames 0 to 48 of WB-15's test video through `clip(...)` at i / 24
// seconds against `sensorium render FOLDER --fps 24 --allow-flicker`, at 0.5 and 1, in order. The bound is WB-03's: at
// most MAX_LEVELS in any channel of any pixel and a mean under MEAN_LEVELS in each picture or frame; for a profile that
// names tracers, and only then, with WB-15's allowance for its near ties (below). Every case prints its largest
// difference and its largest mean, and at intensity 1 must differ from its input by more than MAX_LEVELS somewhere.
//
// The test video's frames show only a CC0 photograph and a yellow disc. The clips are only compared, never shown.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, WEB } from './support.mjs';
import { ready, compare, pictureArgs, rgbaToRgb } from './pagetools.mjs';
import { readFolder } from './tracertools.mjs';
import { MAX_LEVELS, MEAN_LEVELS } from './effecttools.mjs';

const FPS = 24;
const CLIP_FRAMES = 49; // frames 0 to 48
const INTENSITIES = [0.5, 1];
const WAVE_SECONDS = 1.5;

/** The names `web/profiles/index.json` lists, in its order. */
export function listedNames(site = WEB) {
  return JSON.parse(fs.readFileSync(path.join(site, 'profiles', 'index.json'), 'utf8'));
}

/** Whether any parameter of the profile has waves. */
export const hasWaves = (profile) => profile.effects.some((use) => Object.values(use.params ?? {}).some((value) => value !== null && typeof value === 'object' && !Array.isArray(value) && 'waves' in value));

/** Whether the profile names tracers. */
export const hasTracers = (profile) => profile.effects.some((use) => use.effect === 'tracers');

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
export const TIE_MARGIN = 1e-5;
export const TIE_FRAMES = 33;
export const TIE_LEVELS = 8;
export const TIE_PER_FRAME = 2;
export const TIE_FRAMES_IN_CLIP = 4;

/** Holds `got` to `wanted` frame by frame, with the allowance for near ties of tracers' kept test above. */
export function holdsClipWithTies(label, got, wanted, ties) {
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

/**
 * Holds each of `got` to the same place in `wanted` (both lists of {width, height, rgb}) to the bound. Every frame is
 * compared before anything is asserted, so that the line printed gives the figures of the whole case, failing or not.
 */
export function holdsFrames(label, got, wanted) {
  assert.equal(got.length, wanted.length, `${label}: ${got.length} pictures from the page and ${wanted.length} from the Python`);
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
  const clip = got.length > 1;
  const where = `${clip ? `frame ${worst.n}, ` : ''}x ${x}, y ${y}, channel ${channel}: the page ${JSON.stringify(pixelAt(got[worst.n], x, y))}, the Python ${JSON.stringify(pixelAt(wanted[worst.n], x, y))}`;
  const frames = clip ? `; ${over.length} of ${got.length} frames outside the bound${over.length ? ` (${over.join(', ')})` : ''}` : '';
  console.log(`# ${label}: largest ${worst.max} levels (${where}), largest mean ${largestMean.toFixed(4)}${clip ? ` (frame ${meanFrame})` : ''}${frames}`);
  assert.ok(worst.max <= MAX_LEVELS, `${label}: the largest difference is ${worst.max} levels, at ${where}`);
  assert.ok(largestMean < MEAN_LEVELS, `${label}: ${clip ? `frame ${meanFrame} differs` : 'the picture differs'} by ${largestMean} on average`);
}

/** The page's pictures differ from their inputs by more than the bound somewhere: the profile does something. */
function moves(label, got, inputs) {
  const moved = Math.max(...got.map((frame, n) => compare(frame, inputs[n]).max));
  assert.ok(moved > MAX_LEVELS, `${label}: the profile changes its input by ${moved} levels at most, not more than ${MAX_LEVELS}`);
}

// ---- the page ----

/** What a page evaluation returns for an ImageData, made back into {width, height, rgb}. */
const fromPage = ({ width, height, base64 }) => ({ width, height, rgb: rgbaToRgb(new Uint8Array(Buffer.from(base64, 'base64'))) });

/**
 * Registers the tests for the listed profiles at the places `index.json` gives them that `pick(place)` keeps.
 * `site` is the folder served as the page (web/ unless given: a test of a break serves a copy) and `prepare(page)` is
 * called once the page is open, before any profile is fetched (a test of a break routes a request there).
 */
export function listedProfileTests({ pick = () => true, site = WEB, prepare = null } = {}) {
  const names = listedNames(site).filter((_, place) => pick(place));
  let server, browser, session, folder, clipFrames, clipInputs;
  const pictures = {};

  before(async () => {
    folder = tempFolder('listed');
    for (const name of ['chart', 'scene']) {
      const file = path.join(folder, `${name}.png`);
      uv(['sensorium', 'synth', name, file]);
      pictures[name] = { file, ...readPng(file) };
    }
    const photo = path.join(WEB, 'photo.png');
    pictures.photo = { file: photo, ...readPng(photo) };
    server = await serve(site);
    browser = await launch();
    session = await openPage(browser, server);
    if (prepare) await prepare(session.page);
    await ready(session.page);
    await session.page.evaluate(() => { window.__listed = {}; });
  });
  after(async () => {
    await browser?.close();
    await server?.close();
    if (folder) fs.rmSync(folder, { recursive: true, force: true });
  });

  const page = () => session.page;

  /** The Python's frames 0 to 48 of the test video, made once for the file. */
  function testVideo() {
    if (!clipFrames) {
      clipFrames = path.join(folder, 'test-video');
      uv(['web/tests/testclip.py', clipFrames, '0', String(CLIP_FRAMES)]);
      const read = readFolder(clipFrames);
      clipInputs = read.rgb.map((rgb) => ({ width: read.width, height: read.height, rgb }));
    }
    return { folder: clipFrames, inputs: clipInputs };
  }

  /** The page's render of a picture through the profile it fetched, as {width, height, rgb}. */
  async function pageStill(name, picture, intensity, seeds, seconds) {
    const got = await page().evaluate(async ({ name, picture, intensity, seeds, seconds }) => {
      const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
      const out = await window.sensorium.render(new ImageData(bytes, picture.width, picture.height), window.__listed[name], intensity, {}, { seeds, seconds, allowFlicker: true });
      let text = '';
      for (let k = 0; k < out.data.length; k += 8192) text += String.fromCharCode(...out.data.subarray(k, k + 8192));
      return { width: out.width, height: out.height, base64: btoa(text) };
    }, { name, picture: pictureArgs(picture), intensity, seeds, seconds });
    return fromPage(got);
  }

  /** The page's render of frames 0 to 48 of the test video through `clip(...)` of the profile it fetched, in order. */
  async function pageClip(name, intensity, seeds) {
    await page().evaluate(({ name, seeds }) => { window.__made = window.sensorium.clip(window.__listed[name], { seeds, allowFlicker: true }); }, { name, seeds });
    const out = [];
    try {
      for (let i = 0; i < CLIP_FRAMES; i++) {
        out.push(fromPage(await page().evaluate(async ({ i, intensity }) => {
          const drawn = window.__made.frame(await window.sensorium.testFrame(i), intensity, {}, { seconds: i / 24 });
          let text = '';
          for (let k = 0; k < drawn.data.length; k += 8192) text += String.fromCharCode(...drawn.data.subarray(k, k + 8192));
          return { width: drawn.width, height: drawn.height, base64: btoa(text) };
        }, { i, intensity })));
      }
    } finally {
      await page().evaluate(() => window.__made.dispose());
    }
    return out;
  }

  test('the file has listed profiles to hold', () => {
    assert.ok(Array.isArray(listedNames(site)) && listedNames(site).length > 0, 'web/profiles/index.json lists profiles');
    assert.ok(names.length > 0, 'this file holds at least one of them');
  });

  for (const name of names) {
    const file = path.join(site, 'profiles', `${name}.json`);
    // Known when the tests are registered, from the file on disk: whether the profile has waves and names tracers.
    const onDisk = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { effects: [] };
    const waves = hasWaves(onDisk);
    const tracers = hasTracers(onDisk);
    let seeds;
    const seedsOf = () => (seeds ??= JSON.parse(uv(['web/tests/noise_seed.py', file])));

    test(`${name}: profiles/${name}.json is there, is named ${name}, and the page fetches it`, async () => {
      assert.ok(fs.existsSync(file), `index.json lists ${name}, and profiles/${name}.json is there`);
      assert.equal(onDisk.name, name, `the profile in ${name}.json is named after the file`);
      const fetched = await page().evaluate(async (name) => {
        const response = await fetch(`profiles/${name}.json`);
        if (!response.ok) return { status: response.status };
        window.__listed[name] = await response.json();
        return { status: response.status, name: window.__listed[name].name };
      }, name);
      assert.equal(fetched.status, 200, `the page fetches profiles/${name}.json`);
      assert.equal(fetched.name, name, 'the profile the page fetches is named after its file');
    });

    for (const pictureName of ['chart', 'scene', 'photo']) {
      for (const intensity of INTENSITIES) {
        for (const seconds of waves ? [0, WAVE_SECONDS] : [0]) {
          const at = seconds ? ` at ${seconds} seconds` : '';
          test(`${name}: ${pictureName} at ${intensity}${at} is ${seconds ? 'render_at.py' : '`sensorium render`'}'s within the bound`, async () => {
            const picture = pictures[pictureName];
            const out = path.join(folder, `${name}-${pictureName}-${intensity}-${seconds}.png`);
            if (seconds) uv(['web/tests/render_at.py', picture.file, file, String(intensity), String(seconds), out]);
            else uv(['sensorium', 'render', picture.file, '-p', file, '-i', String(intensity), '--allow-flicker', '-o', out]);
            const wanted = readPng(out);
            const got = await pageStill(name, picture, intensity, seedsOf(), seconds);
            const label = `${name}, ${pictureName}, ${intensity}${at}`;
            holdsFrames(label, [got], [wanted]);
            if (intensity === 1) moves(label, [got], [picture]);
          });
        }
      }
    }

    for (const intensity of INTENSITIES) {
      test(`${name}: frames 0 to 48 of the test video at ${intensity}, in order, are \`sensorium render FOLDER --fps 24\`'s within the bound${tracers ? ' but for near ties of tracers\' kept test' : ''}`, async () => {
        const video = testVideo();
        const out = path.join(folder, `${name}-clip-${intensity}`);
        uv(['sensorium', 'render', video.folder, '-p', file, '-i', String(intensity), '--fps', String(FPS), '--allow-flicker', '-o', out]);
        const read = readFolder(out);
        assert.equal(read.count, CLIP_FRAMES);
        const wanted = read.rgb.map((rgb) => ({ width: read.width, height: read.height, rgb }));
        const got = await pageClip(name, intensity, seedsOf());
        const label = `${name}, test video, ${intensity}`;
        if (tracers) {
          const ties = JSON.parse(uv(['web/tests/tracer_ties.py', video.folder, file, String(intensity), String(FPS), String(TIE_MARGIN)]));
          assert.equal(ties.frames.length, CLIP_FRAMES, 'the Python render gave tracers every frame');
          assert.equal(ties.decided, CLIP_FRAMES - 1, 'and its kept test was checked on each frame after the first');
          holdsClipWithTies(label, got, { width: read.width, rgb: read.rgb }, ties);
        } else {
          holdsFrames(label, got, wanted);
        }
        if (intensity === 1) moves(label, got, video.inputs);
      });
    }
  }

  test('no console errors, and no request leaves the page', () => {
    assert.deepEqual(session.problems, []);
    const outside = session.requests.filter((url) => !url.startsWith(server.url) && !url.startsWith('blob:') && !url.startsWith('data:'));
    assert.deepEqual(outside, []);
  });
}
