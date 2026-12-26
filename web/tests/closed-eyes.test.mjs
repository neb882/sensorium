// FX-47: closed eyes. A profile's `closed` list is drawn over a flat grey field behind the eyelids: it comes up out of the
// black of the profile's own blinks over `arrive` seconds, and the visitor's button takes the scene to the field over 0.25
// seconds and brings the list up. These tests hold the machinery: a profile without the key draws as before and builds no
// second session; the test profile's frames through one of its spells (open, shut, arriving, there); repeatability; the seeds
// of the closed list; the button over a paused video and a still; reduce flashing with the button held; a saved video; and the
// loaders. The test profiles are made here and written to no file under tests/profiles/. Nothing here is shown to a person.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken to prove it
// (FX-47): the guard's blend softening toward the input itself, not the field, fails the flashing test (brightest
// 225 against 28); `w_b` without the arrival (`c` alone) fails the spell test. Held open (`open`, the camera's
// warm-up, 2026-12-06): a frame inside a spell drawn with a damper of 0 is the input exactly, and not held open it
// is the field; with the option ignored the test fails. Broken to prove it (WB-50): the pass's `uL` set to 0 fails
// checks 2, 3 and 5; `max` taken out fails check 2 (the bright half 13.4 levels apart); a fade twice as long fails
// the near-end checks (11 levels); a default `linger` of 1 fails check 1; the intensity 0 gate taken out fails check
// 4, and the `open` gate check 5; the page loader without its top bound fails the loader test, and the Python's
// `tests/test_profile.py`; `eyesLoop` or `eyesNow` stopping when `p` reaches 0 fails the still test; the button's
// linger starting from `from` fails the button test (`L` 0.800 against `w` 0.000), and the blink's from `closed`
// alone the blink test (`L` 1.000 against `w` 0.498); the words without `linger` fail the page's loader test and
// `tests/test_profile.py`.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, pressControl, uv, tempFolder, ROOT } from './support.mjs';
import { ready } from './pagetools.mjs';
import { openAndWait, chooseProfile, choosePicture, setSlider, draws, drawnAfter } from './uitools.mjs';
import { makeClip, loadClip, canvasPixels } from './videotools.mjs';
import { findFfmpeg, decodeWebm, encodeClip, saveAndWait, download, meanLevels } from './savetools.mjs';
import { Schedule, floorGap } from '../effects/blinks.js';
import { defaultSeed, versionSeed } from '../lib/seed.js';
import { parseProfile, interpolate } from '../lib/profile.js';
import { closedInfoOf, closedPlaceSeeds } from '../lib/render.js';
import { placeAt, staysOf, worldOf, stayCountOf, lookWorldOf, WHOS } from '../effects/geometry.js';

const catalogue = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/effects.json'), 'utf8'));

// The list behind the eyelids: grain and a haze, on a field of 0.05 (13 of 255), arriving over half a second. Guessed, for a test.
const CLOSED_LIST = [
  { effect: 'visual-noise', standing: 'guessed', source: 'For a test.', params: { amount: [[0, 0], [1, 0.15]], colour: [[0, 0.5]] } },
  { effect: 'visual-haze', standing: 'guessed', source: 'For a test.', params: { density: [[0, 0], [1, 0.3]], lightness: [[0, 0.3]], patchy: [[0, 1]] } },
];
const CLOSED = { light: 0.05, arrive: 0.5, effects: CLOSED_LIST };
const FIELD = Math.round(0.05 * 255);
// The blinks of the order's test profile: `closed` 1, `shut` 2 and `lids` 1; a blink every 4 seconds with no unevenness, so that
// the spells fall where the schedule below says.
const BLINKS = {
  effect: 'blinks',
  standing: 'guessed',
  source: 'For a test.',
  params: { closed: [[0, 0], [1, 1]], every: [[0, 4]], uneven: [[0, 0]], close: [[0, 0.3]], shut: [[0, 2]], lids: [[0, 1]] },
};
const base = (name, effects, extra = {}) => ({ format: 1, name, class: 'test', about: 'For a test of closed eyes. It stands for no substance.', effects, ...extra });
const PLAIN = base('closed-plain', [BLINKS]); // the test profile without `closed`
const TEST = base('closed-test', [BLINKS], { closed: CLOSED }); // the test profile
const NO_BLINKS = base('closed-button', [{ effect: 'colour-shifting', standing: 'guessed', source: 'For a test.', params: {} }], { closed: CLOSED });
const ALONE = base('closed-alone', CLOSED_LIST); // the closed list as a plain profile
const ALONE_SEEDS = CLOSED_LIST.map((use, i) => defaultSeed(i, `closed ${use.effect}`));

// The test profile's blinks, from the blink's own schedule (its seed is the page's default for blinks at place 0).
const CLOSE = 0.3;
const SHUT = 2;
const schedule = new Schedule(defaultSeed(0, 'blinks'));
const [, secondStart] = schedule.event(3, 4, 0, floorGap(CLOSE, SHUT), -(CLOSE + SHUT));
const FULLY_SHUT = secondStart + CLOSE; // the second blink's e = 0
const AT = {
  open: secondStart - 0.5, // between the first blink's opening and the second's closing
  shut: FULLY_SHUT,
  quarter: FULLY_SHUT + 0.25,
  second: FULLY_SHUT + 1,
};

const W = 160;
const H = 90;

let site, browser, session, folder;
before(async () => {
  folder = tempFolder('closed-eyes');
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

/** A bright chart's colour at (x, y): smooth ramps of colour, all of them bright (smooth, so that a saved video keeps it). */
const chartAt = (x, y) => [160 + Math.round(x * 0.5), 200 + Math.round(y * 0.5), 150 + Math.round((x + y) * 0.4)];

/**
 * Draws `steps` in the page through one clip of `profile`: each step is { seconds } for a frame of the bright chart, or
 * { alone: seconds } for the closed list drawn as a plain profile over a flat picture of the field at that time, with the closed
 * seeds. Returns the frames' bytes as arrays, and the page's closed-eyes counts before and after.
 */
function drawSteps(profile, steps, intensity = 1, page = session.page) {
  return page.evaluate(async ({ profile, steps, intensity, alone, aloneSeeds, field, W, H }) => {
    const { closedCounts } = await import('./lib/render.js');
    const before = { ...closedCounts };
    const chart = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      chart.set([160 + Math.round(x * 0.5), 200 + Math.round(y * 0.5), 150 + Math.round((x + y) * 0.4), 255], i);
    }
    const picture = new ImageData(chart, W, H);
    const flat = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < flat.length; i += 4) { flat[i] = flat[i + 1] = flat[i + 2] = field; flat[i + 3] = 255; }
    const clip = window.sensorium.clip(profile);
    const frames = [];
    try {
      for (const step of steps) {
        const out = step.alone !== undefined
          ? await window.sensorium.render(new ImageData(flat, W, H), alone, intensity, {}, { seconds: step.alone, seeds: aloneSeeds })
          : clip.frame(picture, intensity, {}, { seconds: step.seconds });
        frames.push(Array.from(out.data));
      }
    } finally {
      clip.dispose();
    }
    return { frames, before, after: { ...closedCounts } };
  }, { profile, steps, intensity, alone: ALONE, aloneSeeds: ALONE_SEEDS, field: FIELD, W, H });
}

/** The largest difference of any channel of any pixel (alpha left out), and how many bytes differ. */
function worst(a, b) {
  let most = 0;
  let differ = 0;
  for (let i = 0; i < a.length; i++) {
    if (i % 4 === 3) continue;
    const d = Math.abs(a[i] - b[i]);
    if (d > most) most = d;
    if (d) differ += 1;
  }
  return { most, differ };
}

const brightest = (rgba) => { let top = 0; for (let i = 0; i < rgba.length; i++) if (i % 4 !== 3 && rgba[i] > top) top = rgba[i]; return top; };

test('a profile with no closed key builds no second session and runs no mix pass; its frames are as they were', async () => {
  const got = await drawSteps(PLAIN, [AT.open, AT.shut, AT.quarter, AT.second, 0].map((seconds) => ({ seconds })));
  assert.deepEqual(got.after, got.before, 'the closed-eyes counts did not move');
  const withKey = await drawSteps(TEST, [{ seconds: AT.second }]);
  assert.equal(withKey.after.sessions - withKey.before.sessions, 1, 'a profile with the key builds one closed session');
  assert.equal(withKey.after.mixes - withKey.before.mixes, 1, 'and runs the mix in its spell');
});

test('the test profile over a bright chart through a spell: open and at the shut it is the profile without closed, exactly; arriving it lies between black and the closed picture; once there it is the closed picture alone within 2 levels', async () => {
  const times = [AT.open, AT.shut, AT.quarter, AT.second];
  const plain = await drawSteps(PLAIN, times.map((seconds) => ({ seconds })));
  const got = await drawSteps(TEST, [...times.map((seconds) => ({ seconds })), { alone: AT.quarter }, { alone: AT.second }]);
  const [open, shut, quarter, second, aloneQuarter, aloneSecond] = got.frames;
  assert.deepEqual(worst(open, plain.frames[0]), { most: 0, differ: 0 }, `open at ${AT.open.toFixed(3)} s`);
  assert.ok(brightest(open) > 150, 'the open frame shows the chart');
  assert.deepEqual(worst(shut, plain.frames[1]), { most: 0, differ: 0 }, `fully shut at ${AT.shut.toFixed(3)} s (e 0)`);
  assert.equal(brightest(shut), 0, 'and it is black');
  // e of 0.25 of an arrive of 0.5: w is smooth(0.5) = 0.5, so the frame is half the closed picture over black.
  const above = quarter.filter((v, i) => i % 4 !== 3 && v > 0).length;
  assert.ok(above > 0, 'arriving, the closed picture shows');
  let over = 0;
  for (let i = 0; i < quarter.length; i++) if (i % 4 !== 3 && quarter[i] > aloneQuarter[i] + 1) over += 1;
  assert.equal(over, 0, 'arriving, no channel is above the closed picture');
  const half = worst(quarter, aloneQuarter.map((v, i) => (i % 4 === 3 ? 255 : Math.round(v * 0.5))));
  assert.ok(half.most <= 2, `arriving, it is half the closed picture within 2 levels: ${half.most}`);
  const there = worst(second, aloneSecond);
  assert.ok(there.most <= 2, `at e of 1 second it is the closed picture alone: ${there.most} levels off at most`);
  assert.ok(brightest(aloneSecond) > FIELD + 5, 'the closed picture is more than the flat field');
});

test('a frame inside a spell is the same drawn first, drawn again and drawn after a later frame', async () => {
  const t = AT.quarter;
  const got = await drawSteps(TEST, [{ seconds: t }, { seconds: t }, { seconds: AT.second }, { seconds: t }]);
  const [first, again, , afterLater] = got.frames;
  assert.deepEqual(worst(again, first), { most: 0, differ: 0 }, 'drawn again');
  assert.deepEqual(worst(afterLater, first), { most: 0, differ: 0 }, 'drawn after a later frame');
  const fresh = await drawSteps(TEST, [{ seconds: t }]);
  assert.deepEqual(worst(fresh.frames[0], first), { most: 0, differ: 0 }, 'drawn by a new clip');
});

test('seeds: an effect added at the end of effects leaves the closed picture as it was, and the same visual-noise at place 0 of both lists draws two different fields', async () => {
  const more = base('closed-more', [BLINKS, { effect: 'visual-noise', standing: 'guessed', source: 'For a test.', params: { amount: [[0, 0], [1, 0.2]] } }], { closed: CLOSED });
  const a = await drawSteps(TEST, [{ seconds: AT.second }]);
  const b = await drawSteps(more, [{ seconds: AT.second }]);
  assert.deepEqual(worst(b.frames[0], a.frames[0]), { most: 0, differ: 0 }, 'the closed picture\'s bytes are the same');
  // visual-noise at place 0 of both lists, blinks after it.
  const noise = { effect: 'visual-noise', standing: 'guessed', source: 'For a test.', params: { amount: [[0, 0], [1, 0.3]] } };
  const both = base('closed-both', [noise, BLINKS], { closed: { light: 0.05, arrive: 0.5, effects: [noise] } });
  const behind = await drawSteps(both, [{ seconds: AT.second }]);
  const mainField = await session.page.evaluate(async ({ noise, seconds, field, W, H }) => {
    const flat = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < flat.length; i += 4) { flat[i] = flat[i + 1] = flat[i + 2] = field; flat[i + 3] = 255; }
    const profile = { format: 1, name: 'main-noise', class: 'test', about: 'For a test.', effects: [noise] };
    return Array.from((await window.sensorium.render(new ImageData(flat, W, H), profile, 1, {}, { seconds })).data);
  }, { noise, seconds: AT.second, field: FIELD, W, H });
  const apart = worst(behind.frames[0], mainField);
  assert.ok(apart.differ > W * H, `the field the main list's seed draws is not the closed list's: ${apart.differ} bytes differ`);
});

/** Freezes the page's clock (performance.now) where it is, so that a test moves the button's time itself. */
const FREEZE = () => {
  const real = performance.now.bind(performance);
  window.__realNow = real;
  window.__frozen = null;
  performance.now = () => (window.__frozen ?? real());
};
const setClock = (page, ms) => page.evaluate((value) => { window.__frozen = value; }, ms);
const realNow = (page) => page.evaluate(() => window.__realNow());
/** Waits for two more draws of the page, so that the canvas is drawn at the clock as it is now. */
async function settle(page) {
  const start = await draws(page);
  await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) >= n + 2, start);
}
const allNear = (rgba, level, by = 2) => { let most = 0; for (let i = 0; i < rgba.length; i++) if (i % 4 !== 3) most = Math.max(most, Math.abs(rgba[i] - level)); return most <= by ? true : most; };

/** The closed list alone over the field, as the button draws it: at the closed picture's clock `seconds`. */
async function aloneAt(page, seconds, width, height, intensity = 1) {
  return page.evaluate(async ({ alone, seeds, seconds, field, width, height, intensity }) => {
    const flat = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < flat.length; i += 4) { flat[i] = flat[i + 1] = flat[i + 2] = field; flat[i + 3] = 255; }
    return Array.from((await window.sensorium.render(new ImageData(flat, width, height), alone, intensity, {}, { seconds, seeds })).data);
  }, { alone: ALONE, seeds: ALONE_SEEDS, seconds, field: FIELD, width, height, intensity });
}

test('the button over a paused video: the scene is gone 0.3 seconds after the press, the closed picture is there once arrive has passed, and 0.3 seconds after the release it is the open picture again; at intensity 0 it still takes the picture to the field', { timeout: 240000 }, async () => {
  const clip = await makeClip(browser, { width: 160, height: 90, seconds: 2 });
  const opened = await openAndWait(browser, site, openPage, { init: FREEZE });
  const { page } = opened;
  try {
    await chooseProfile(page, NO_BLINKS, 'closed-button.json');
    await page.locator('#intensity').waitFor({ state: 'visible' });
    await setSlider(page, '#intensity', 1);
    await loadClip(page, clip, 'clip.webm');
    assert.notEqual(await page.locator('#play').getAttribute('data-playing'), 'true', 'the video waits paused');
    const t0 = await realNow(page);
    await setClock(page, t0);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const open = await canvasPixels(page);
    assert.equal(await page.locator('#closed-eyes').getAttribute('aria-pressed'), 'false');
    await pressControl(page, '#closed-eyes');
    assert.equal(await page.locator('#closed-eyes').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#closed-eyes').getAttribute('aria-label'), 'Open your eyes');
    await setClock(page, t0 + 300);
    await settle(page);
    const gone = await canvasPixels(page);
    assert.equal(allNear(gone.rgba, FIELD), true, `0.3 seconds after the press every pixel is within 2 levels of the field (${FIELD})`);
    const there = t0 + 900; // p reached 1 at 0.25 seconds; 0.65 seconds later is past the arrive of 0.5
    await setClock(page, there);
    await settle(page);
    const shown = await canvasPixels(page);
    const wanted = await aloneAt(page, there / 1000, shown.width, shown.height);
    const off = worst(shown.rgba, wanted);
    assert.ok(off.most <= 2, `once arrive has passed it is the closed picture: ${off.most} levels off at most`);
    await page.keyboard.press('e'); // the E key opens them again
    assert.equal(await page.locator('#closed-eyes').getAttribute('aria-pressed'), 'false');
    // The redraws stop once p is back at 0: one drawn after the clock was moved, which is counted in the same turn, shows it.
    const drawn = await page.evaluate((ms) => { window.__frozen = ms; return Number(document.getElementById('picture').dataset.draws || 0); }, there + 300);
    await drawnAfter(page, drawn);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const back = await canvasPixels(page);
    assert.ok(worst(back.rgba, open.rgba).most <= 2, '0.3 seconds after the release it is the open picture again');
    // Intensity 0: the effects are off, and the button still takes the picture to the field.
    await setSlider(page, '#intensity', 0);
    await page.keyboard.press('e');
    await setClock(page, there + 1000);
    await settle(page);
    assert.equal(allNear((await canvasPixels(page)).rgba, FIELD), true, 'at intensity 0 the button takes the picture to the field');
    await page.keyboard.press('e');
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});

test('the button on a still: two frames a second apart differ while held, and the open still afterwards is the still before the press, exactly', { timeout: 120000 }, async () => {
  const opened = await openAndWait(browser, site, openPage, { init: FREEZE });
  const { page } = opened;
  try {
    await chooseProfile(page, NO_BLINKS, 'closed-button.json');
    await page.locator('#intensity').waitFor({ state: 'visible' });
    await setSlider(page, '#intensity', 1);
    const t0 = await realNow(page);
    await setClock(page, t0);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const before = await canvasPixels(page);
    await pressControl(page, '#closed-eyes');
    await setClock(page, t0 + 1000);
    await settle(page);
    const a = await canvasPixels(page);
    await setClock(page, t0 + 2000);
    await settle(page);
    const b = await canvasPixels(page);
    assert.ok(worst(a.rgba, b.rgba).differ > 0, 'two frames a second apart differ while held');
    assert.ok(worst(a.rgba, before.rgba).most > 20, 'the still is gone while held');
    await pressControl(page, '#closed-eyes');
    await setClock(page, t0 + 2400);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
    const afterwards = await canvasPixels(page);
    assert.equal(afterwards.hash, before.hash, 'the open still afterwards is the still before the press, exactly');
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});

test('reduce flashing with the button held: the guard acts (damp below 1), and no frame\'s brightest pixel is above the closed picture\'s brightest by more than 2 levels', async () => {
  const got = await session.page.evaluate(async ({ closedProfile, aloneSeeds, W, H }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const { parseProfile, closedValues, closedLight } = await import('./lib/profile.js');
    const { Guard } = await import('./lib/guard.js');
    const modules = (await import('./effects/index.js')).default;
    const catalogue = await (await fetch('./effects.json')).json();
    // A made-up effect that flashes the picture dark and back on alternate frames, so that the guard acts.
    const flasher = { name: 'test-flash', summary: '', flicker: true, built_to: '', params: [{ name: 'depth', low: 0, high: 1, default: 0, does: '', strength: true, steady: false }] };
    const flashModule = {
      name: 'test-flash',
      create(gpu) {
        const program = gpu.program('test-flash', 'uniform sampler2D uImage; uniform float uDepth; out vec4 outColour; void main() { outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb * (1.0 - uDepth), 1.0); }');
        return { apply({ input, output, values }) { gpu.pass({ program, inputs: { uImage: input }, uniforms: { uDepth: values.depth }, target: output }); }, dispose() {} };
      },
    };
    const gpu = createGpu(document.createElement('canvas'));
    const renderer = createRenderer(gpu, (name) => (name === 'test-flash' ? flashModule : modules.find((m) => m.name === name)));
    const parsed = parseProfile(closedProfile, catalogue);
    const made = new Session(renderer, W, H, [flasher], [1], parsed.closed);
    const alone = new Session(renderer, W, H, parsed.closed.effects.map((use) => use.effect), aloneSeeds);
    const guard = new Guard();
    // The input: a bright picture that flickers a little by itself.
    const picture = (n) => {
      const data = new Uint8ClampedArray(W * H * 4);
      for (let i = 0; i < data.length; i += 4) { data[i] = data[i + 1] = data[i + 2] = n % 2 ? 235 : 225; data[i + 3] = 255; }
      return { width: W, height: H, data };
    };
    const flat = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < flat.length; i += 4) { flat[i] = flat[i + 1] = flat[i + 2] = Math.round(closedLight(parsed, 1) * 255); flat[i + 3] = 255; }
    const rows = [];
    const press = 24; // the button goes down after a second of flashing, by which time the guard has acted
    for (let n = 0; n < 96; n++) {
      const seconds = n / 24;
      const damp = guard.begin(seconds, false);
      const eyes = n >= press ? { p: Math.min(1, (n - press) / 6), since: Math.max(0, (n - press - 6) / 24), seconds } : null;
      const shut = closedValues(parsed, 1, seconds);
      const out = made.frame(picture(n), [{ depth: n % 2 ? 0.9 : 0 }], { index: n, seconds, repeat: false }, { blocks: true, damp, eyes, closedValues: shut, light: closedLight(parsed, 1) });
      guard.finish(out.blocks, seconds, false);
      let top = 0;
      for (let i = 0; i < out.data.length; i++) if (i % 4 !== 3 && out.data[i] > top) top = out.data[i];
      let closedTop = 0;
      if (eyes && eyes.p === 1) {
        const pic = alone.frame({ width: W, height: H, data: flat }, shut, { index: n, seconds, repeat: false });
        for (let i = 0; i < pic.data.length; i++) if (i % 4 !== 3 && pic.data[i] > closedTop) closedTop = pic.data[i];
      }
      rows.push({ n, damp, p: eyes?.p ?? 0, top, closedTop });
    }
    made.dispose();
    alone.dispose();
    return rows;
  }, { closedProfile: NO_BLINKS, aloneSeeds: ALONE_SEEDS, W, H });
  const held = got.filter((row) => row.p === 1);
  assert.ok(held.some((row) => row.damp < 1), `the guard acts while the button is held: damp ${held.map((row) => row.damp.toFixed(2)).join(' ')}`);
  assert.ok(got.some((row) => row.p === 0 && row.top > 200), 'before the press the bright scene shows');
  for (const row of held) assert.ok(row.top <= row.closedTop + 2, `frame ${row.n} (damp ${row.damp.toFixed(2)}): brightest ${row.top}, the closed picture's ${row.closedTop}`);
});

test('held open, as the camera\'s warm-up is: a frame inside a spell drawn with a damper of 0 is the input, exactly; not held open it is not', async () => {
  // The warm-up of the camera draws its frames as they are (WB-33). On 2026-12-06 the ketamine draft, whose blinks were new
  // that day, gave the field of closed eyes in place of the camera's first frames (web/tests/camera.test.mjs failed in CI
  // when its first warming frame fell in the spell a steady intensity opens on).
  const got = await session.page.evaluate(async ({ profile, seconds, W, H }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const { parseProfile, profileValues, closedValues, closedLight } = await import('./lib/profile.js');
    const modules = (await import('./effects/index.js')).default;
    const catalogue = await (await fetch('./effects.json')).json();
    const gpu = createGpu(document.createElement('canvas'));
    const renderer = createRenderer(gpu, (name) => modules.find((m) => m.name === name));
    const parsed = parseProfile(profile, catalogue);
    const chart = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) chart.set([160 + Math.round(x * 0.5), 200 + Math.round(y * 0.5), 150 + Math.round((x + y) * 0.4), 255], (y * W + x) * 4);
    const draw = (open) => {
      const made = new Session(renderer, W, H, parsed.effects.map((use) => use.effect), [], parsed.closed);
      const out = made.frame({ width: W, height: H, data: chart }, profileValues(parsed, 1, {}, seconds), { index: 0, seconds, repeat: false }, { damp: 0, open, closedValues: closedValues(parsed, 1, seconds), light: closedLight(parsed, 1) });
      made.dispose();
      return Array.from(out.data);
    };
    return { chart: Array.from(chart), held: draw(true), free: draw(false) };
  }, { profile: TEST, seconds: AT.second, W, H });
  assert.equal(worst(got.held, got.chart).most, 0, 'held open, the frame is the input');
  assert.ok(worst(got.free, got.chart).most > 100, 'not held open, the same frame is the field of closed eyes');
});

test('a saved video of the test profile holds the closed picture in its spell: the frame at e of 1 second within a mean of 3 levels', { timeout: 300000 }, async () => {
  const ffmpeg = findFfmpeg();
  const width = 160;
  const height = 120;
  const rgb = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    rgb.set(chartAt(x, y), (y * width + x) * 3);
  }
  const fps = 24;
  const count = Math.ceil((AT.second + 0.5) * fps);
  const bytes = await encodeClip(session.page, { count: 1, width, height, rgb: [rgb] }, { fps, repeat: count });
  const opened = await openAndWait(browser, site, openPage);
  const { page } = opened;
  try {
    await chooseProfile(page, TEST, 'closed-test.json');
    await page.locator('#intensity').waitFor({ state: 'visible' });
    await setSlider(page, '#intensity', 1);
    await loadClip(page, bytes, 'chart.webm');
    const ended = await saveAndWait(page);
    assert.equal(ended.state, 'done', ended.words);
    const file = path.join(folder, 'closed-saved.webm');
    await download(page, file);
    const saved = decodeWebm(ffmpeg, file, path.join(folder, 'closed-saved'));
    const index = Math.round(AT.second * fps);
    const seconds = Math.round((index * 1000) / fps) / 1000;
    const wanted = await aloneAt(page, seconds, width, height);
    const wantedRgb = wanted.filter((_, i) => i % 4 !== 3);
    const mean = meanLevels(saved.rgb[index], wantedRgb);
    assert.ok(mean <= 3, `frame ${index} (${seconds} s, e ${(seconds - FULLY_SHUT).toFixed(3)}) is ${mean.toFixed(2)} levels off the closed picture on average`);
    const openIndex = Math.round(AT.open * fps);
    const openMean = meanLevels(saved.rgb[openIndex], rgb);
    assert.ok(openMean <= 3, `and an open frame is the chart: ${openMean.toFixed(2)} levels off on average`);
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});

// WB-50: the closed picture lingers when the eyes open. The blink used is the test profile's second: its lids begin to open at
// OPENS (4.0 seconds by the schedule above) and the next blink begins at NEXT (5.7), more than the linger of 1.5 and 0.2 after.
const OPENS = secondStart + CLOSE + SHUT;
const [, NEXT] = schedule.event(secondStart + 4 + 0.01, 4, 0, floorGap(CLOSE, SHUT), -(CLOSE + SHUT));
const LINGER = 1.5;
const withLinger = (profile, linger) => (linger === undefined ? profile : { ...profile, closed: { ...profile.closed, linger } });
const DARK = 8; // the left half of the halves picture
const BRIGHT = 230; // the right half

/**
 * WB-50: frames drawn by `Session.frame` directly, each through a new Session, over a picture whose left half is DARK and right
 * half BRIGHT. Each step is { linger (left out: the key is left out), seconds, intensity (1), eyes, open, still (info without
 * `repeat`, as a still picture's) }. Returns the input's bytes and each frame's.
 */
function drawHalves(profile, steps, page = session.page) {
  return page.evaluate(async ({ steps, W, H, DARK, BRIGHT }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const { parseProfile, profileValues, closedValues, closedLight } = await import('./lib/profile.js');
    const modules = (await import('./effects/index.js')).default;
    const catalogue = await (await fetch('./effects.json')).json();
    const gpu = createGpu(document.createElement('canvas'));
    const renderer = createRenderer(gpu, (name) => modules.find((m) => m.name === name));
    const picture = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = x < W / 2 ? DARK : BRIGHT;
      picture.set([v, v, v, 255], (y * W + x) * 4);
    }
    const frames = steps.map(({ profile, seconds, intensity = 1, eyes = null, open = false, still = false }) => {
      const parsed = parseProfile(profile, catalogue);
      const made = new Session(renderer, W, H, parsed.effects.map((use) => use.effect), [], parsed.closed);
      try {
        const info = still ? { index: 0, seconds } : { index: 0, seconds, repeat: false };
        const out = made.frame({ width: W, height: H, data: picture }, profileValues(parsed, intensity, {}, seconds), info, { closedValues: closedValues(parsed, intensity, seconds), light: closedLight(parsed, intensity), eyes, open, intensity });
        return Array.from(out.data);
      } finally {
        made.dispose();
      }
    });
    return { input: Array.from(picture), frames };
  }, { steps: steps.map((step) => ({ ...step, profile: withLinger(profile, step.linger) })), W, H, DARK, BRIGHT });
}

/** The mean difference of the RGB channels of two frames in the left half and in the right, and how many channels are darker in `a` than in `b`. */
function halves(a, b) {
  const sum = [0, 0];
  const count = [0, 0];
  let darker = 0;
  for (let i = 0; i < a.length; i++) {
    if (i % 4 === 3) continue;
    const side = ((i >> 2) % W) < W / 2 ? 0 : 1;
    sum[side] += Math.abs(a[i] - b[i]);
    count[side] += 1;
    if (a[i] < b[i]) darker += 1;
  }
  return { left: sum[0] / count[0], right: sum[1] / count[1], darker };
}

test('WB-50: the blink chosen opens at 4.0 seconds and the next begins at least the linger and 0.2 seconds later', () => {
  assert.ok(Math.abs(OPENS - 4) < 1e-9, `the lids begin to open at ${OPENS}`);
  assert.ok(NEXT - OPENS >= LINGER + 0.2 - 1e-9, `the next blink begins at ${NEXT}`);
});

test('WB-50 check 1: past the linger the frame is the frame without it (and near its end within 2 levels of it), and inside it a linger of 0 and one left out give the same pixels', async () => {
  const got = await drawHalves(TEST, [
    { linger: LINGER, seconds: OPENS + 1.6 },
    { linger: 0, seconds: OPENS + 1.6 },
    { linger: LINGER, seconds: OPENS + 1.4 },
    { linger: 0, seconds: OPENS + 1.4 },
    ...[0.3, 0.6, 1.0].flatMap((a) => [{ linger: 0, seconds: OPENS + a }, { seconds: OPENS + a }]),
  ]);
  const [past, pastNone, end, endNone, ...pairs] = got.frames;
  assert.deepEqual(worst(past, pastNone), { most: 0, differ: 0 }, 'at a = 1.6 the linger of 1.5 is over');
  const ending = worst(end, endNone).most;
  assert.ok(ending <= 2, `at a = 1.4 the linger has all but faded: ${ending} levels from the frame without it`);
  [0.3, 0.6, 1.0].forEach((a, n) => {
    assert.deepEqual(worst(pairs[2 * n], pairs[2 * n + 1]), { most: 0, differ: 0 }, `at a = ${a} a linger of 0 is the key left out`);
  });
});

test('WB-50 check 2: as the lids begin to open the linger changes nothing; 0.6 seconds later it shows in the dark half more than in the bright one, and darkens nothing', async () => {
  const got = await drawHalves(TEST, [
    { linger: LINGER, seconds: OPENS },
    { linger: 0, seconds: OPENS },
    { linger: LINGER, seconds: OPENS + 0.6 },
    { linger: 0, seconds: OPENS + 0.6 },
  ]);
  const [start, startNone, later, laterNone] = got.frames;
  const atStart = worst(start, startNone);
  assert.ok(atStart.most <= 2, `at a = 0 within 2 levels of the frame without the linger: ${atStart.most}`);
  assert.equal(worst(laterNone, got.input).most, 0, 'without the linger the frame at a = 0.6 is the input (the lids are open)');
  const sides = halves(later, laterNone);
  console.log(`WB-50 check 2, a = 0.6: the dark half ${sides.left.toFixed(2)} levels apart on average, the bright half ${sides.right.toFixed(2)}`);
  assert.ok(sides.left > 3, `the linger shows in the dark half: ${sides.left.toFixed(2)} levels on average`);
  assert.ok(sides.left > sides.right, `more in the dark half (${sides.left.toFixed(2)}) than in the bright (${sides.right.toFixed(2)})`);
  assert.equal(sides.darker, 0, 'no channel of any pixel is darker');
});

test('WB-50 check 3: the button, let go 0.6 seconds ago, lingers as a blink does, and 1.6 seconds after it does not', async () => {
  const eyes = (gone) => ({ p: 0, since: 2, seconds: 12, from: 1, gone });
  const profile = NO_BLINKS; // colour-shifting at its defaults, so that the open frame is the input
  const got = await drawHalves(profile, [
    { linger: LINGER, seconds: 10, still: true, eyes: eyes(0.6) },
    { linger: 0, seconds: 10, still: true, eyes: eyes(0.6) },
    { linger: LINGER, seconds: 10, still: true, eyes: eyes(1.6) },
    { linger: 0, seconds: 10, still: true, eyes: eyes(1.6) },
    { linger: LINGER, seconds: 10, still: true, eyes: { p: 1, since: 2, seconds: 12 } },
    { linger: 0, seconds: 10, still: true, eyes: { p: 1, since: 2, seconds: 12 } },
    { linger: LINGER, seconds: 10, still: true, eyes: eyes(1.4) },
  ]);
  const [lingering, none, past, pastNone, held, heldNone, end] = got.frames;
  const ending = worst(end, none).most;
  assert.ok(ending <= 2, `1.4 seconds after the release the linger has all but faded: ${ending} levels from the frame without it`);
  assert.equal(worst(none, got.input).most, 0, 'without the linger the frame is the input once p is 0');
  assert.deepEqual(worst(past, pastNone), { most: 0, differ: 0 }, 'at 1.6 seconds the linger of 1.5 is over');
  assert.deepEqual(worst(held, heldNone), { most: 0, differ: 0 }, 'while the button is held there is no linger');
  const sides = halves(lingering, none);
  console.log(`WB-50 check 3, gone 0.6: the dark half ${sides.left.toFixed(2)} levels apart on average, the bright half ${sides.right.toFixed(2)}`);
  assert.ok(sides.left > 3, `the linger shows in the dark half: ${sides.left.toFixed(2)} levels on average`);
  assert.ok(sides.left > sides.right, `more in the dark half (${sides.left.toFixed(2)}) than in the bright (${sides.right.toFixed(2)})`);
  assert.equal(sides.darker, 0, 'no channel of any pixel is darker');
});

test('WB-50 check 4: at intensity 0, with the linger in the profile, the frame just after a blink is the input, and the button\'s linger adds nothing to its fall to the field', async () => {
  const falling = { p: 0.2, since: 2, seconds: 12, from: 1, gone: 0.2 };
  const got = await drawHalves(TEST, [
    { linger: LINGER, seconds: OPENS + 0.1, intensity: 0 },
    { linger: LINGER, seconds: OPENS + 0.6, intensity: 0 },
    { linger: LINGER, seconds: OPENS + 0.6, intensity: 0, eyes: { ...falling, p: 0 } },
    { linger: LINGER, seconds: 10, still: true, intensity: 0, eyes: falling },
    { linger: 0, seconds: 10, still: true, intensity: 0, eyes: falling },
  ]);
  const [soon, later, button, fallingLinger, fallingNone] = got.frames;
  assert.equal(worst(soon, got.input).most, 0, 'at a = 0.1 the frame is the input');
  assert.equal(worst(later, got.input).most, 0, 'at a = 0.6 the frame is the input');
  assert.equal(worst(button, got.input).most, 0, 'with the button let go 0.2 seconds ago the frame is the input');
  assert.deepEqual(worst(fallingLinger, fallingNone), { most: 0, differ: 0 }, 'while p falls the frame is the one without the linger');
});

test('WB-50 check 5: held open, as the camera\'s warm-up is, there is no linger', async () => {
  const eyes = { p: 0, since: 2, seconds: 12, from: 1, gone: 0.6 };
  const got = await drawHalves(TEST, [
    { linger: LINGER, seconds: OPENS + 0.6, open: true },
    { linger: LINGER, seconds: OPENS + 0.6, open: true, eyes },
    { linger: LINGER, seconds: OPENS + 0.6 },
  ]);
  const [held, heldButton, free] = got.frames;
  assert.equal(worst(held, got.input).most, 0, 'held open, the frame after a blink is the input');
  assert.equal(worst(heldButton, got.input).most, 0, 'held open, the frame after the button is let go is the input');
  const sides = halves(free, got.input);
  assert.ok(sides.left > 3, `not held open, the same frame lingers: ${sides.left.toFixed(2)} levels on average in the dark half`);
});

// WB-50, round 2: the linger starts from the weight the closed picture had as the eyes began to open, not from the button's `p`
// or the blink's `closed`. With `arrive` 0.6: the button let go 0.2 seconds after a press (p 0.8, the closed picture not yet
// begun to arrive), and a blink whose `shut` of 0.3 is shorter than `arrive`.
const SHORT_CLOSE = 0.3;
const SHORT_SHUT = 0.3;
const SHORT = base('closed-short', [{ ...BLINKS, params: { ...BLINKS.params, close: [[0, SHORT_CLOSE]], shut: [[0, SHORT_SHUT]] } }], { closed: { ...CLOSED, arrive: 0.6, linger: LINGER } });
const shortSchedule = new Schedule(defaultSeed(0, 'blinks'));
const [, SHORT_START] = shortSchedule.event(3.5, 4, 0, floorGap(SHORT_CLOSE, SHORT_SHUT), -(SHORT_CLOSE + SHORT_SHUT));
const SHORT_OPENS = SHORT_START + SHORT_CLOSE + SHORT_SHUT; // the second blink's lids begin to open

/** `w` (the larger of `blinkWeight` and `buttonWeight`) and `L` (`lingerShare`) of a Session of `profile` at intensity 1, for each { seconds, eyes }. */
function weights(profile, steps, page = session.page) {
  return page.evaluate(async ({ profile, steps, W, H }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const { parseProfile, profileValues, isOff } = await import('./lib/profile.js');
    const modules = (await import('./effects/index.js')).default;
    const catalogue = await (await fetch('./effects.json')).json();
    const gpu = createGpu(document.createElement('canvas'));
    const renderer = createRenderer(gpu, (name) => modules.find((m) => m.name === name));
    const parsed = parseProfile(profile, catalogue);
    const made = new Session(renderer, W, H, parsed.effects.map((use) => use.effect), [], parsed.closed);
    try {
      return steps.map(({ seconds, eyes = null, still = false }) => {
        const values = profileValues(parsed, 1, {}, seconds);
        const info = still ? { index: 0, seconds } : { index: 0, seconds, repeat: false };
        const active = made.effects.map((effect, i) => !isOff(effect, values[i]));
        return { w: Math.max(made.blinkWeight(values, info, active), made.buttonWeight(eyes)), L: made.lingerShare(values, info, active, eyes) };
      });
    } finally {
      made.dispose();
    }
  }, { profile, steps, W, H });
}

test('WB-50: the button let go 0.2 seconds after a press, with arrive 0.6, lingers no more than the closed picture showed before the release', async () => {
  // As eyesState gives it: pressed from p 0 at 0 seconds, so p climbs 1 in 0.25 seconds and `since` stays 0 until it is 1.
  const before = { p: 0.199 / 0.25, since: 0, seconds: 0.199 };
  const released = { p: 0.8, since: 0, seconds: 0.2, from: 0.8, gone: 0 };
  // And held long enough for the closed picture to be partly there: p 1 from 0.25 seconds, `since` 0.15 at a release at 0.4.
  const longBefore = { p: 1, since: 0.149, seconds: 0.399 };
  const longReleased = { p: 1, since: 0.15, seconds: 0.4, from: 1, gone: 0 };
  const [b, r, lb, lr] = await weights(SHORT, [before, released, longBefore, longReleased].map((eyes) => ({ seconds: 10, eyes, still: true })));
  assert.ok(r.L <= b.w + 0.01, `at the release L is ${r.L.toFixed(3)}, and w the frame before was ${b.w.toFixed(3)}`);
  assert.ok(lr.L <= lb.w + 0.01, `held 0.4 seconds: at the release L is ${lr.L.toFixed(3)}, and w the frame before was ${lb.w.toFixed(3)}`);
  assert.ok(lr.L > 0.1, `held 0.4 seconds it lingers: L ${lr.L.toFixed(3)}`);
});

test('WB-50: a blink whose shut (0.3) is shorter than arrive (0.6) lingers no more than the closed picture showed as its lids began to open', async () => {
  assert.ok(Math.abs(SHORT_OPENS - 4) < 1e-9, `the lids begin to open at ${SHORT_OPENS}`);
  // A millisecond either side of the moment: at the moment itself the sum of the schedule's starts and `close + shut` can fall a
  // hair short of it in 64-bit numbers.
  const [b, opening] = await weights(SHORT, [{ seconds: SHORT_OPENS - 0.001 }, { seconds: SHORT_OPENS + 0.001 }]);
  assert.ok(opening.L <= b.w + 0.01, `a millisecond after the lids begin to open L is ${opening.L.toFixed(3)}, and w a millisecond before was ${b.w.toFixed(3)}`);
  assert.ok(b.w < 0.9 && opening.L > 0.1, `the closed picture had not fully arrived (w ${b.w.toFixed(3)}), and it lingers (L ${opening.L.toFixed(3)})`);
});

test('WB-50: over a still the page keeps drawing through the button\'s linger, and once it is over the still is the still before the press, exactly', { timeout: 120000 }, async () => {
  const opened = await openAndWait(browser, site, openPage, { init: FREEZE });
  const { page } = opened;
  try {
    // A still whose left half is dark, where the closed picture is brighter than the scene and so can linger.
    const still = path.join(folder, 'halves.png');
    uv(['python', '-c', `from PIL import Image\nim = Image.new('RGB', (${W}, ${H}), (${BRIGHT},) * 3)\nim.paste((${DARK},) * 3, (0, 0, ${W / 2}, ${H}))\nim.save(${JSON.stringify(still)})`]);
    await chooseProfile(page, withLinger(NO_BLINKS, LINGER), 'closed-button.json');
    await page.locator('#intensity').waitFor({ state: 'visible' });
    await page.emulateMedia({ reducedMotion: 'reduce' }); // a photo that plays is drawn by its own frames; so that the photo waits at second 0 (WB-66)
    const start = await draws(page);
    await choosePicture(page, still);
    await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) > n, start);
    await setSlider(page, '#intensity', 1);
    const t0 = await realNow(page);
    await setClock(page, t0);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const before = await canvasPixels(page);
    await pressControl(page, '#closed-eyes');
    await setClock(page, t0 + 1000);
    await settle(page);
    await pressControl(page, '#closed-eyes'); // let go: p falls to 0 by 0.25 seconds, and the linger runs to 1.5
    await setClock(page, t0 + 1600);
    await settle(page); // the draws go on past p's fall: this waits for two of them
    const lingering = await canvasPixels(page);
    assert.ok(worst(lingering.rgba, before.rgba).most > 10, `0.6 seconds after the release the closed picture lingers: ${worst(lingering.rgba, before.rgba).most} levels at most`);
    await setClock(page, t0 + 2700);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
    const afterwards = await canvasPixels(page);
    assert.equal(afterwards.hash, before.hash, 'once the linger is over the still is the still before the press, exactly');
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});

const soundCatalogue = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/sound-effects.json'), 'utf8'));
const hum = (params, effect = 'static') => ({ effect, standing: 'guessed', source: 'x', params });

test('the loaders refuse a closed with an unknown key, an effect that does not exist, light out of range, arrive out of range and linger out of range or not a number (WB-50 check 6), each naming the place; a profile with the key loads and check names closed eyes as page only', () => {
  const cases = [
    [{ ...CLOSED, colour: 1 }, /closed: unknown key 'colour'/],
    [{ ...CLOSED, effects: [{ effect: 'no-such-effect', standing: 'guessed', source: 'x', params: {} }] }, /closed\.effects\[0\]: no effect named 'no-such-effect'/],
    [{ ...CLOSED, light: 0.3 }, /closed\.light: must be a number from 0 to 0\.25/],
    [{ ...CLOSED, light: [[0, 0.02], [1, 0.4]] }, /closed\.light: a grey runs from 0 to 0\.25/],
    [{ ...CLOSED, arrive: 6 }, /closed\.arrive: must be a number of seconds from 0 to 5/],
    [{ ...CLOSED, arrive: -1 }, /closed\.arrive: must be a number of seconds from 0 to 5/],
    [{ ...CLOSED, linger: -0.1 }, /closed\.linger: must be a number of seconds from 0 to 5/],
    [{ ...CLOSED, linger: 5.5 }, /closed\.linger: must be a number of seconds from 0 to 5/],
    [{ ...CLOSED, linger: '1' }, /closed\.linger: must be a number of seconds from 0 to 5/],
    [[1], /closed: must be an object with "effects", and optionally "sound", "light", "arrive" and "linger"/],
    // AU-28: the sound of the closed eyes, by the rules of `sound`, and with no spread.
    [{ ...CLOSED, sound: {} }, /closed\.sound: must be a list/],
    [{ ...CLOSED, sound: [hum({}, 'no-such-effect')] }, /closed\.sound\[0\]: no sound effect named 'no-such-effect'/],
    [{ ...CLOSED, sound: [hum({ amount: [[0, 0.1], [1, 0.5]] })] }, /closed\.sound\[0\] \(static\)\.amount: a strength parameter/],
    [{ ...CLOSED, sound: [hum({ volume: [[0, 0]] })] }, /closed\.sound\[0\] \(static\): no parameter named 'volume'/],
    [{ ...CLOSED, sound: [{ ...hum({}), standing: 'sure' }] }, /closed\.sound\[0\] \(static\): standing must be one of/],
    [{ ...CLOSED, sound: [hum({ amount: { curve: [[0, 0], [1, 0.5]], spread: 0.2 } })] }, /closed\.sound\[0\] \(static\)\.amount\.spread: the versions do not reach this list, so a spread here does nothing/],
  ];
  const files = cases.map(([closed], n) => {
    const file = path.join(folder, `bad-${n}.json`);
    fs.writeFileSync(file, JSON.stringify(base(`bad-${n}`, [BLINKS], { closed })));
    return file;
  });
  cases.forEach(([closed, pattern], n) => {
    assert.throws(() => parseProfile(base(`bad-${n}`, [BLINKS], { closed }), catalogue, () => true, null, soundCatalogue), pattern, `the page, case ${n}`);
    const said = uv(['python', '-c', [
      'import sys',
      'from sensorium.profile import load_profile, ProfileError',
      'try:',
      `    load_profile(${JSON.stringify(files[n])})`,
      '    print("loaded")',
      'except ProfileError as error:',
      '    print(error)',
    ].join('\n')]);
    assert.match(said, pattern, `the Python, case ${n}: ${said}`);
  });
  const good = parseProfile(TEST, catalogue);
  assert.equal(good.closed.effects.length, 2);
  assert.equal(good.closed.light, 0.05);
  assert.equal(good.closed.arrive, 0.5);
  assert.equal(good.closed.linger, 0, 'linger left out is 0');
  assert.equal(parseProfile(withLinger(TEST, 1.5), catalogue).closed.linger, 1.5);
  assert.equal(parseProfile(PLAIN, catalogue).closed, null);
  assert.deepEqual(good.closed.sound, [], 'sound left out is none');
  const heard = base('heard', [BLINKS], { closed: { ...CLOSED, sound: [hum({ amount: [[0, 0], [1, 0.5]] })] } });
  assert.equal(parseProfile(heard, catalogue, () => true, null, soundCatalogue).closed.sound[0].effect.name, 'static');
  const file = path.join(folder, 'closed-test.json');
  fs.writeFileSync(file, JSON.stringify(TEST));
  assert.match(uv(['sensorium', 'check', file]), /page only: closed eyes/);
});

// FX-50: the DMT draft's closed geometry chooses the open view's places. Versions 0 to 5 and a hold of 56 seconds, as the order has it.
const DRAFT = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/dmt-draft.json'), 'utf8'));
const OPEN_GEOMETRY = DRAFT.effects.findIndex((use) => use.effect === 'geometry');
const CLOSED_GEOMETRY = DRAFT.closed.effects.findIndex((use) => use.effect === 'geometry');
const HOLD = 56;
/** A use's values of the given names at intensity 1, from its curves (a missing one left out). */
const valuesAtOne = (use, names) => Object.fromEntries(names.filter((n) => use.params[n]).map((n) => [n, interpolate(1, use.params[n].curve ?? use.params[n])]));
const PLACE_NAMES = ['places', 'visits'];

/** The middles of the stays of the open list's geometry at intensity 1, for a version, and its seed. */
function openStays(version) {
  const seed = versionSeed(version, OPEN_GEOMETRY, 'geometry');
  const values = valuesAtOne(DRAFT.effects[OPEN_GEOMETRY], PLACE_NAMES);
  const count = stayCountOf(values.visits, HOLD, worldOf(seed));
  const lengths = staysOf(seed, values.places, count, HOLD);
  const middles = lengths.map((length, n) => lengths.slice(0, n).reduce((a, b) => a + b, 0) + length / 2);
  return { seed, values, middles };
}

test('FX-50: with the button down the closed list is told how long the top has lasted, so its place is the open view\'s stay', () => {
  const blink = closedInfoOf({ seconds: 30, sinceTop: 20, topLasts: HOLD, repeat: true, index: 7 }, 3);
  assert.deepEqual(blink, { seconds: 30, sinceTop: 20, topLasts: HOLD, repeat: true, index: 3 }, 'under a blink the info is the frame\'s own with the closed index');
  const below = closedInfoOf({ seconds: 30, repeat: true, index: 7 }, 3, { p: 1, seconds: 2 });
  assert.deepEqual(below, { index: 3, seconds: 2, repeat: false }, 'below the top the button gives its own clock and nothing of the top');
  for (let version = 0; version < 6; version++) {
    const { seed, values, middles } = openStays(version);
    const closedValues = valuesAtOne(DRAFT.closed.effects[CLOSED_GEOMETRY], PLACE_NAMES);
    middles.forEach((sinceTop, n) => {
      const info = { seconds: sinceTop + 4, sinceTop, topLasts: HOLD, repeat: false, index: 100 + n };
      const pressed = closedInfoOf(info, n, { p: 1, since: 3, seconds: 3 });
      assert.equal(pressed.seconds, 3, 'the clock is the time the eyes have been shut');
      const open = placeAt(values, info, seed);
      const shut = placeAt(closedValues, { ...pressed, placeSeed: seed }, 99);
      assert.equal(shut.number, open.number, `version ${version}, stay ${n}: the same stay with the button down`);
      assert.deepEqual(shut.place, open.place, `version ${version}, stay ${n}: the same place with the button down`);
    });
  }
});

test('FX-57: behind the eyelids the draft\'s geometry has the open view\'s world, stays and change kinds, and keeps its own looks', () => {
  for (let version = 0; version < 6; version++) {
    const { seed, values, middles } = openStays(version);
    const closedValues = valuesAtOne(DRAFT.closed.effects[CLOSED_GEOMETRY], PLACE_NAMES);
    const ownSeed = versionSeed(version, CLOSED_GEOMETRY, 'closed geometry');
    // Every moment of the hold a tenth of a second apart, so that the changes are met at their start.
    for (let sinceTop = -1; sinceTop < HOLD + 1; sinceTop += 0.1) {
      const info = { seconds: sinceTop + 4, sinceTop, topLasts: HOLD };
      const open = placeAt(values, info, seed);
      const shut = placeAt(closedValues, { ...info, placeSeed: seed }, ownSeed);
      assert.equal(shut.world, open.world, `version ${version}: the same world`);
      assert.deepEqual([shut.number, shut.kind, shut.cover, shut.mix, shut.place, shut.other], [open.number, open.kind, open.cover, open.mix, open.place, open.other], `version ${version}, sinceTop ${sinceTop.toFixed(1)}: the closed list's change is not the open list's`);
      assert.equal(lookWorldOf(open, info), open.world, 'the open list takes its world\'s looks');
      assert.equal(lookWorldOf(shut, { ...info, placeSeed: seed }), null, 'the closed list keeps its own looks');
    }
    assert.ok(middles.length >= 2);
  }
});

test('FX-50: behind the eyelids the draft\'s geometry is at the open view\'s place, in versions 0 to 5, and without the place seed it is not', () => {
  const report = [];
  let differ = 0;
  for (let version = 0; version < 6; version++) {
    const { seed, values, middles } = openStays(version);
    const names = closedPlaceSeeds(DRAFT.effects.map((use) => use.effect), DRAFT.closed.effects.map((use) => use.effect), [], version);
    assert.equal(names[CLOSED_GEOMETRY], seed, `version ${version}: the closed geometry's place seed is the open geometry's seed`);
    const closedValues = valuesAtOne(DRAFT.closed.effects[CLOSED_GEOMETRY], PLACE_NAMES);
    const ownSeed = versionSeed(version, CLOSED_GEOMETRY, 'closed geometry');
    const whos = [];
    let anyOther = false;
    middles.forEach((sinceTop, n) => {
      const info = { seconds: sinceTop + 4, sinceTop, topLasts: HOLD };
      const open = placeAt(values, info, seed);
      const shut = placeAt(closedValues, { ...info, placeSeed: names[CLOSED_GEOMETRY] }, ownSeed);
      assert.ok(open && shut, `version ${version}, stay ${n}: a place in both lists (closed ${JSON.stringify(closedValues)})`);
      assert.deepEqual(shut.place, open.place, `version ${version}, stay ${n}: the closed place is the open place`);
      assert.equal(shut.number, open.number, `version ${version}, stay ${n}: the same stay`);
      const alone = placeAt(closedValues, info, ownSeed);
      if (alone.place.who !== open.place.who) anyOther = true;
      whos.push(WHOS[open.place.who]);
    });
    if (anyOther) differ += 1;
    report.push(`version ${version}: ${whos.join(', ')}${anyOther ? '' : ' (the closed seed alone gives the same whos)'}`);
  }
  console.log(report.join('\n'));
  assert.equal(differ, 6, `without the place seed the whos differ in ${differ} of the six versions`);
});

/**
 * FX-50: the DMT draft at 1 drawn through a Session of its own, as a clip's frame is (`repeat` false, so that its blinks
 * close the view), at `seconds` with a hold's `sinceTop` and `topLasts` beside it, over the test video's frame 96.
 * `closedPlaces` (when given) replaces the closed geometry's `places`. Returns the RGB bytes.
 */
function drawDraft(page, { version, seconds, sinceTop, closedPlaces = null }) {
  const profile = structuredClone(DRAFT);
  if (closedPlaces !== null) profile.closed.effects[CLOSED_GEOMETRY].params.places = [[0, closedPlaces]];
  return page.evaluate(async ({ profile, version, seconds, sinceTop, hold }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const { parseProfile, profileValues, closedValues, closedLight } = await import('./lib/profile.js');
    const { prototypeEntries } = await import('./lib/prototypes.js');
    const modules = (await import('./effects/index.js')).default;
    const effects = await (await fetch('./effects.json')).json();
    const catalogue = [...effects, ...prototypeEntries(modules, effects)];
    const gpu = createGpu(document.createElement('canvas'));
    const renderer = createRenderer(gpu, (name) => modules.find((m) => m.name === name));
    const parsed = parseProfile(profile, catalogue);
    const frame = await window.sensorium.testFrame(96);
    const made = new Session(renderer, frame.width, frame.height, parsed.effects.map((use) => use.effect), [], parsed.closed, version);
    try {
      const out = made.frame(frame, profileValues(parsed, 1, {}, seconds), { index: 0, seconds, repeat: false, sinceTop, topLasts: hold }, { closedValues: closedValues(parsed, 1, seconds), light: closedLight(parsed, 1) });
      const rgb = [];
      for (let k = 0; k < out.data.length; k += 4) rgb.push(out.data[k], out.data[k + 1], out.data[k + 2]);
      return { width: out.width, height: out.height, rgb };
    } finally {
      made.dispose();
    }
  }, { profile, version, seconds, sinceTop, hold: HOLD });
}

/** FX-50: a time inside a spell of the draft's own blinks at intensity 1, `e` seconds after the lids are shut, after 10 seconds. */
function inSpell(version, e) {
  const use = DRAFT.effects.find((u) => u.effect === 'blinks');
  const at = (name) => interpolate(1, use.params[name]);
  const [close, shut, every, uneven] = [at('close'), at('shut'), at('every'), at('uneven')];
  assert.ok(e < shut, `e ${e} is inside a shut of ${shut}`);
  const place = DRAFT.effects.indexOf(use);
  const schedule = new Schedule(versionSeed(version, place, 'blinks'));
  let t = 10;
  for (;;) {
    const [, start] = schedule.event(t, every, uneven, floorGap(close, shut), -(close + shut));
    if (start >= 10) return start + close + e;
    t = start + every * (1 - uneven) + 0.01;
    while (schedule.event(t, every, uneven, floorGap(close, shut), -(close + shut))[1] === start) t += 0.5;
  }
}

test('FX-50: the closed picture follows the open place: in a hall stay inside a spell of the draft\'s blinks it differs from the closed list without places, which shows the wheel', { timeout: 240000 }, async () => {
  let chosen = null;
  for (let version = 0; version < 40 && !chosen; version++) {
    const { middles, seed, values } = openStays(version);
    for (let n = 2; n < middles.length && !chosen; n += 2) {
      const at = placeAt(values, { sinceTop: middles[n], topLasts: HOLD }, seed);
      if (at.place.who === 2) chosen = { version, n, sinceTop: middles[n] };
    }
  }
  assert.ok(chosen, 'no version up to 39 has the hall alone in an even stay');
  const arrive = DRAFT.closed.arrive;
  const seconds = inSpell(chosen.version, Math.max(arrive, 1.2) + 0.5);
  const followed = await drawDraft(session.page, { ...chosen, seconds });
  const wheel = await drawDraft(session.page, { ...chosen, seconds, closedPlaces: 0 });
  let total = 0;
  for (let k = 0; k < followed.rgb.length; k++) total += Math.abs(followed.rgb[k] - wheel.rgb[k]);
  const mean = total / followed.rgb.length;
  console.log(`version ${chosen.version}, stay ${chosen.n} (the hall), ${seconds.toFixed(2)} s: ${mean.toFixed(1)} levels apart on average`);
  assert.ok(mean > 40, `the closed picture with places and without differ by ${mean.toFixed(1)} levels on average`);
});

test('no console errors or failed requests during the tests of closed eyes', () => {
  assert.deepEqual(session.problems, []);
});
