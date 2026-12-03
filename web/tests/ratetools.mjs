// Helpers for the tests of the rating page's set and its count (WB-17). Every clip here is only counted and compared: the
// counting draws on a canvas that is not in the document, and no frame of it is shown to a person.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { ROOT } from './support.mjs';
import { rgbaToRgb } from './pagetools.mjs';

export const SET_FILE = path.join(ROOT, 'web/rate/sets/ketamine-1.json');
export const SHORT_SET_FILE = path.join(ROOT, 'web/tests/rate-set-24.json');
export const KEEP = [0, 1, 2, 47, 48, 143, 287]; // the frames held to the Python's render

export const readSet = (file = SET_FILE) => JSON.parse(fs.readFileSync(file, 'utf8'));

/** Runs `uv run web/tests/rate_frames.py ...` in a process of its own, beside the browser's work. Resolves when it ends. */
export function rateFramesAsync(args) {
  return new Promise((resolve, reject) => {
    const child = spawn('uv', ['run', 'web/tests/rate_frames.py', ...args.map(String)], { cwd: ROOT, stdio: ['ignore', 'ignore', 'pipe'] });
    let errors = '';
    child.stderr.on('data', (chunk) => { errors += chunk; });
    child.on('error', reject);
    child.on('close', (status) => (status === 0 ? resolve() : reject(new Error(`rate_frames.py ${args.join(' ')} ended with status ${status}: ${errors}`))));
  });
}

/**
 * Makes the counting context in a page of the site (any page: it needs only the site's files) and reads a set. A set
 * file under web/tests/ is given to the page as the address `tests/...`. The page then has `window.__rate`:
 * `{ sitting, test, counting, loaded }`.
 */
export async function setUpCounting(page, setAddress = 'rate/sets/ketamine-1.json') {
  await page.evaluate(async (address) => {
    const sitting = await import('./lib/sitting.js');
    const test = await import('./lib/test-clip.js');
    const counting = await sitting.createCounting();
    const loaded = await sitting.loadSet(address);
    window.__rate = { sitting, test, counting, loaded };
  }, setAddress);
}

/**
 * Counts a clip in the page through `countClip` and returns its figures, with the kept frames as raw RGB pictures.
 * `change(set)` is page source that may change the set before the count (a test set's figure written wrongly).
 */
export async function countInPage(page, scene, side, { frames, keep = [], allowFlicker = false, profiles = null } = {}) {
  const result = await page.evaluate(async ({ scene, side, frames, keep, allowFlicker, profiles }) => {
    const { sitting, counting, loaded } = window.__rate;
    const done = await sitting.countClip(counting.api, loaded.photo, loaded.set, scene, side, {
      frames: frames ?? loaded.set.frames, profiles: profiles ?? loaded.profiles, allowFlicker, keep,
    });
    const kept = {};
    for (const [i, image] of Object.entries(done.kept)) {
      let text = '';
      for (let k = 0; k < image.data.length; k += 8192) text += String.fromCharCode(...image.data.subarray(k, k + 8192));
      kept[i] = { width: image.width, height: image.height, base64: btoa(text) };
    }
    return { ...done, kept };
  }, { scene, side, frames, keep, allowFlicker, profiles });
  for (const [i, image] of Object.entries(result.kept)) {
    result.kept[i] = { width: image.width, height: image.height, rgb: rgbaToRgb(new Uint8Array(Buffer.from(image.base64, 'base64'))) };
  }
  return result;
}

/**
 * The tests of one scene of the set on record: each of the five sides is counted in the page over its 288 frames, its
 * figures are the set's Python figures within one swing (0.5) and it is not refused; and the page's frames 0, 1, 2, 47,
 * 48, 143 and 287 of it are within WB-03's bound (2 levels, 0.5 on average) of the Python's render of the same frames with
 * the set's seeds. The Python renders in a process of its own while the page counts.
 */
export function sceneTests(scene, { test, before, after, assert, serve, launch, openPage, ready, readPng, tempFolder, compare, MAX_LEVELS, MEAN_LEVELS }) {
  const set = readSet();
  const sides = Object.keys(set.sides);
  let site, browser, session, folder;
  const python = {};
  before(async () => {
    site = await serve();
    browser = await launch();
    session = await openPage(browser, site);
    await ready(session.page);
    await setUpCounting(session.page);
    folder = tempFolder(`rate-${scene}`);
    // One Python process at a time, the sides with memory (rendered whole) first, beside the page's counting.
    let chain = Promise.resolve();
    const slow = (side) => (set.sides[side].profile === 'psilocybin-draft' ? 2 : set.sides[side].profile === 'ketamine' ? 1 : 0);
    const order = [...sides].sort((a, b) => slow(b) - slow(a));
    for (const side of order) {
      const out = path.join(folder, side);
      chain = chain.then(() => rateFramesAsync(['render', SET_FILE, scene, side, out, ...KEEP]));
      python[side] = chain.then(() => out);
      python[side].catch(() => {}); // awaited by its test
    }
  });
  after(async () => {
    await browser?.close();
    await site?.close();
    if (folder) fs.rmSync(folder, { recursive: true, force: true });
  });

  for (const side of sides) {
    test(`${scene} through ${side}: the page's count is the set's Python figure, and its frames are within 2 levels of the Python's`, async () => {
      const done = await countInPage(session.page, scene, side, { keep: KEEP });
      console.log(`# ${scene} ${side}: page ${done.output} (input ${done.input}), Python ${JSON.stringify(done.python)}, ${Math.round(done.ms)} ms for ${done.frames} frames`);
      assert.equal(done.frames, 288);
      assert.ok(Math.abs(done.output - set.python[scene][side].output) <= 0.5, `output ${done.output} against ${set.python[scene][side].output}`);
      assert.ok(Math.abs(done.input - set.python[scene][side].input) <= 0.5, `input ${done.input} against ${set.python[scene][side].input}`);
      assert.equal(done.refused, null);
      const out = await python[side];
      for (const i of KEEP) {
        const reference = readPng(path.join(out, `${String(i).padStart(4, '0')}.png`));
        const found = compare(done.kept[i], reference);
        assert.ok(found.max <= MAX_LEVELS && found.mean <= MEAN_LEVELS, `${scene} ${side} frame ${i}: largest ${found.max}, mean ${found.mean.toFixed(3)} at ${JSON.stringify(found.at)}`);
      }
    });
  }

  test(`${scene}: no console errors or failed requests while counting`, () => {
    assert.deepEqual(session.problems, []);
  });
}
