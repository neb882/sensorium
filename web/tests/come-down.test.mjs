// WB-40: a come-down by way of black. A profile's `comedown` ({from, dip}) takes the picture to black over the first half of
// the dip, brings it back at the intensity `from` over the second, and comes down from there to the input. `courseDark` and
// `courseHeard` of lib/profile.js are held to the Python's `course_dark` and `course_heard` to the last bit; frames of the test
// video under a come-down through black are held to the Python's renders of the same frames (`render_at.py`); every effect off
// at `from` still leaves the dip dark; compare with the original is not dark; the effects' info carries `sinceTop` and
// `topLasts`; and the note under the two lists says the profile comes down by way of black. Nothing here is shown to a person.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken to prove it
// (WB-40): the early return with every effect off that ignores the darkness fails the every-effect-off test (with
// the compare break beside it), and the compare view alone that does not set the darkness to 0 fails the compare
// check (255 levels). Save video of the disc clip (2 s) with a come-down over the last half puts a black frame in
// the file at the dip's middle (frame 30, measured: mean 0.05 levels) and ends within 3 levels on average of the
// input (measured: 1.98). Broken to prove it (round 2): `uDark` 0 in the blend pass fails the guard test; `dark`
// left out of `save-video.js`'s call, and left out of the pass that fills the result, each fail the save test;
// `viewClosed` ignoring `comedown` fails the view test (0.59 apart).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT, useOwn, BROWSER_FLAGS } from './support.mjs';
import { compare, rgbaToRgb } from './pagetools.mjs';
import { draws, drawnAfter, openAndWait, chooseProfile, setSlider } from './uitools.mjs';
import { canvasPixels, loadClip } from './videotools.mjs';
import { readFolder } from './tracertools.mjs';
import { findFfmpeg, decodeWebm, encodeClip, saveAndWait, download, meanLevels } from './savetools.mjs';
import { MAX_LEVELS, MEAN_LEVELS } from './effecttools.mjs';
import { courseDark, courseHeard, parseProfile } from '../lib/profile.js';
import { viewClosed } from '../lib/sound/render.js';

const FPS = 24;
const COURSE = 30; // the test video's course with a come-down: three loops of its 10 seconds (WB-38)
const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));
// The example profile with a come-down through black: back at 0.25, half the come-down spent going to black and back. With
// "Come down" over the last half (15 seconds of the 30), the dip is 7.5 seconds from 15: black at 18.75, back at 22.5.
const PROFILE = { ...example, name: 'come-down-test', comedown: { from: 0.25, dip: 0.5 } };
// Every effect off at 0.25: the curve is 0 under 0.3.
const OFF = { ...example, name: 'come-down-off', effects: [{ ...example.effects[0], params: { vividness: [[0, 0], [0.3, 0], [1, 1.2]] } }], comedown: { from: 0.25, dip: 0.5 } };

let site, browser, folder;
before(async () => {
  folder = tempFolder('come-down');
  for (const profile of [PROFILE, OFF]) fs.writeFileSync(path.join(folder, `${profile.name}.json`), JSON.stringify(profile));
  site = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

test('courseDark and courseHeard are the Python\'s course_dark and course_heard to the last bit, at 50 times of a clip, with and without a comedown and a comeup', () => {
  const stretch = { from: 0.52, to: 0.78, share: 0.5 };
  const cases = [
    { intensity: 0.9, span: { rise: 6, fall: 12, length: 30 }, comedown: { from: 0.25, dip: 0.12 } },
    { intensity: 1, span: { rise: 20, fall: 15, length: 30 }, comedown: { from: 0.4, dip: 0.5 } }, // the climb and the fall overlap
    { intensity: 0.7, span: { rise: 0, fall: 10, length: 30 }, comedown: { from: 0.3, dip: 0.2 } },
    { intensity: 0.2, span: { rise: 3, fall: 10, length: 30 }, comedown: { from: 0.25, dip: 0.12 } }, // at or under `from`: `course`
    { intensity: 0.9, span: { rise: 6, fall: 12, length: 30 }, comedown: null },
    // WB-47: a comeup alone, with a comedown, under its `to`, with `to` equal to the intensity, and a stretch that takes its share already.
    { intensity: 1, span: { rise: 10, fall: 0, length: 30 }, comedown: null, comeup: stretch },
    { intensity: 0.9, span: { rise: 10, fall: 12, length: 30 }, comedown: { from: 0.25, dip: 0.12 }, comeup: stretch },
    { intensity: 0.7, span: { rise: 10, fall: 12, length: 30 }, comedown: { from: 0.25, dip: 0.12 }, comeup: stretch },
    { intensity: 0.78, span: { rise: 10, fall: 0, length: 30 }, comedown: null, comeup: stretch },
    { intensity: 0.78, span: { rise: 10, fall: 15, length: 30 }, comedown: { from: 0.3, dip: 0.4 }, comeup: stretch },
    { intensity: 1, span: { rise: 10, fall: 0, length: 30 }, comedown: null, comeup: { from: 0.1, to: 0.9, share: 0.5 } },
  ];
  for (const { intensity, span, comedown, comeup = null } of cases) {
    const times = Array.from({ length: 50 }, (_, k) => (k * 30.4) / 49 - 0.2).map((t) => Math.max(t, 0));
    const c = comeup ? [comeup.from, comeup.to, comeup.share] : ['-', '-', '-'];
    const lines = uv(['web/tests/course_at.py', intensity, span.rise, span.fall, span.length, comedown?.from ?? 0, comedown?.dip ?? 0, ...c, ...times]).trim().split('\n');
    assert.equal(lines.length, 50);
    lines.forEach((line, k) => {
      const [now, dark, heard] = line.split(' ').map(Number);
      const page = courseDark(intensity, times[k], span, comedown, comeup);
      const which = JSON.stringify({ intensity, span, comedown, comeup });
      assert.equal(page.intensity, now, `courseDark's intensity at ${times[k]} s of ${which}`);
      assert.equal(page.dark, dark, `courseDark's darkness at ${times[k]} s`);
      assert.equal(courseHeard(intensity, times[k], span, comedown, comeup), heard, `courseHeard at ${times[k]} s`);
    });
  }
});

test('a comeup changes nothing under its `to` or where the stretch takes its share already, and slows the stretch to its share otherwise (WB-47)', () => {
  const stretch = { from: 0.52, to: 0.78, share: 0.5 };
  const span = { rise: 10, fall: 0, length: 30 };
  for (const t of [0, 0.5, 1.7, 3, 4.2, 9.9, 12]) {
    assert.equal(courseDark(0.7, t, span, null, stretch).intensity, courseDark(0.7, t, span, null, null).intensity, `under to, at ${t}`);
    assert.equal(courseDark(1, t, span, null, { from: 0.1, to: 0.9, share: 0.5 }).intensity, courseDark(1, t, span, null, null).intensity, `already its share, at ${t}`);
  }
  const timeAt = (level) => {
    let lo = 0;
    let hi = 10;
    for (let i = 0; i < 60; i += 1) {
      const mid = (lo + hi) / 2;
      if (courseDark(1, mid, span, null, stretch).intensity < level) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  assert.ok(Math.abs(timeAt(0.78) - timeAt(0.52) - 5) < 1e-6, 'the stretch takes 5 seconds of the 10');
  assert.equal(courseDark(0.78, 12, span, null, stretch).intensity, 0.78, 'with `to` equal to the intensity, after the climb it is the intensity');
});

// WB-40 round 2: blinks shut most of the time and a `closed` that is the intensity itself, with a come-down through black.
const BLINKS_DOWN = {
  format: 1,
  name: 'blinks-down',
  class: 'test',
  about: 'For a test of the blinks\' view over a come-down through black. It stands for no substance.',
  effects: [{ effect: 'blinks', standing: 'guessed', source: 'For a test.', params: { closed: [[0, 0], [1, 1]], every: [[0, 2]], uneven: [[0, 0]], close: [[0, 0.1]], shut: [[0, 3]] } }],
  comedown: { from: 0.25, dip: 0.5 },
};

test('the blinks\' view, which the sound follows, is the Python\'s view_closed over a come-down through black within 1e-9: the picture\'s course, not the sound\'s', () => {
  const file = path.join(folder, 'blinks-down.json');
  fs.writeFileSync(file, JSON.stringify(BLINKS_DOWN));
  const rate = 100;
  const size = 1200; // 12 seconds; a come-down of 8, so the dip runs from 4 to 8 seconds
  const [seed, ...python] = uv(['web/tests/view_at.py', file, 1, 8, size, rate]).trim().split('\n').map(Number);
  const catalogue = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/effects.json'), 'utf8'));
  const profile = parseProfile(BLINKS_DOWN, catalogue);
  const view = viewClosed(profile.effects, 1, size, rate, { seed, fall: 8, comedown: profile.comedown });
  assert.equal(view.length, size);
  let worst = 0;
  for (let n = 0; n < size; n++) worst = Math.max(worst, Math.abs(view[n] - python[n]));
  console.log(`# the page's view is ${worst.toExponential(2)} from the Python's`);
  assert.ok(worst <= 1e-9, `the page's view is ${worst} from the Python's`);
  assert.ok(python.slice(400, 800).filter((v) => v > 0.1 && v < 0.95).length > 50, 'the view over the dip is neither open nor fully shut: the course shows in it');
});

/** A test with its own page, closed afterwards, that must end with no console errors. `options` go to `openPage`. */
function pageTest(name, body, options = undefined, where = () => browser) {
  test(name, { timeout: 300000 }, async () => {
    const opened = await openAndWait(where(), site, openPage, options);
    try {
      await body(opened.page, opened);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

async function loadTestVideo(page) {
  const before = await draws(page);
  await useOwn(page, '#test-video');
  await page.locator('#transport').waitFor({ state: 'visible' });
  await drawnAfter(page, before);
}

async function seekFrame(page, i) {
  const before = await draws(page);
  await setSlider(page, '#position', i / FPS);
  await drawnAfter(page, before);
  await page.waitForTimeout(400);
  const position = Number(await page.locator('#position').inputValue());
  assert.equal(Math.round(position * FPS), i, `the slider shows frame ${i}'s second (${position})`);
}

async function chooseList(page, list, name) {
  if ((await page.locator(list).inputValue()) === name) return;
  const before = await draws(page);
  await page.locator(list).selectOption(name);
  await drawnAfter(page, before);
  await page.waitForTimeout(300);
}

async function playToLap(page, lap, from = 0) {
  await page.locator('#play').click();
  await page.waitForFunction(([want, at]) => { const c = window.sensorium.courseState(); return c.lap === want && c.seconds >= at; }, [lap, from], { timeout: 60000, polling: 50 });
  await page.locator('#play').click();
  await page.waitForTimeout(300);
}

const rgbOf = (pixels) => ({ width: pixels.width, height: pixels.height, rgb: rgbaToRgb(pixels.rgba) });
const courseState = (page) => page.evaluate(() => window.sensorium.courseState());

function pythonFrame(i) {
  const out = path.join(folder, `frame-${i}`);
  if (!fs.existsSync(out)) uv(['web/tests/testclip.py', out, String(i), '1']);
  return path.join(out, '0000.png');
}

/** The Python's render of frame i of the test video through `profile` at 1, at `seconds` of a 30-second course with a fall of 15. */
function pythonAt(i, profile, seconds) {
  const out = path.join(folder, `at-${profile.name}-${i}-${seconds}.png`);
  uv(['web/tests/render_at.py', pythonFrame(i), path.join(folder, `${profile.name}.json`), '1', String(seconds), out, '0', '0', '15', String(COURSE)]);
  return readPng(out);
}

function held(shown, want, what) {
  const difference = compare(shown, want);
  console.log(`# ${what}: largest ${difference.max} levels, mean ${difference.mean.toFixed(4)}`);
  assert.ok(difference.max <= MAX_LEVELS && difference.mean < MEAN_LEVELS, `${what}: largest ${difference.max} at ${JSON.stringify(difference.at)}, mean ${difference.mean}`);
}

const brightest = (shown) => shown.rgb.reduce((a, v) => Math.max(a, v), 0);

/** Loads `profile` from a file, sets the intensity to 1, loads the test video and chooses no come-up and a come-down over the last half. */
async function setUp(page, profile) {
  await chooseProfile(page, profile, `${profile.name}.json`);
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadTestVideo(page);
  await chooseList(page, '#rise', 'none');
  await chooseList(page, '#fall', 'half');
}

pageTest('through the test video: a frame at a quarter of the dip is the Python\'s, at its middle black, after it the Python\'s again; compare with the original after a dark frame is not dark', async (page) => {
  await setUp(page, PROFILE);
  await playToLap(page, 1, 1);
  // Frame 165 of loop 2 is at 16.875 s of the course: u = 0.125, a quarter of the dip. The intensity set, half dark.
  await seekFrame(page, 165);
  let state = await courseState(page);
  assert.equal(state.lap, 1);
  assert.ok(Math.abs(state.dark - 0.5) < 1e-6 && state.now === 1, `a quarter of the dip: ${JSON.stringify(state)}`);
  held(rgbOf(await canvasPixels(page)), pythonAt(165, PROFILE, 10 + 165 / FPS), 'a quarter of the dip');
  // Frame 210 is at 18.75 s: the dip's middle, black.
  await seekFrame(page, 210);
  state = await courseState(page);
  assert.ok(state.dark > 0.999, `the dip's middle: ${JSON.stringify(state)}`);
  const black = rgbOf(await canvasPixels(page));
  assert.ok(brightest(black) <= MAX_LEVELS, `the frame at the dip's middle is black: its brightest level is ${brightest(black)}`);
  held(black, pythonAt(210, PROFILE, 10 + 210 / FPS), 'the dip\'s middle');
  // Compare with the original, held after the dark frame: the input, not dark.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.down('c');
  assert.equal(await page.locator('#compare').getAttribute('aria-pressed'), 'true');
  await page.waitForTimeout(300);
  const original = rgbOf(await canvasPixels(page));
  held(original, readPng(pythonFrame(210)), 'compare with the original after a dark frame');
  assert.ok(brightest(original) > 100, 'compare with the original is not dark');
  await page.keyboard.up('c');
  await page.waitForTimeout(300);
  assert.ok(brightest(rgbOf(await canvasPixels(page))) <= MAX_LEVELS, 'let go: the dark frame again');
  // Frame 96 of loop 3 is at 24 s: u = 0.6, after the dip. The intensity 0.25 * s(0.8), no darkness.
  await playToLap(page, 2, 1);
  await seekFrame(page, 96);
  state = await courseState(page);
  assert.equal(state.lap, 2);
  assert.equal(state.dark, 0);
  assert.ok(Math.abs(state.now - 0.25 * 0.896) < 1e-9, `after the dip: ${JSON.stringify(state)}`);
  held(rgbOf(await canvasPixels(page)), pythonAt(96, PROFILE, 20 + 96 / FPS), 'after the dip');
});

pageTest('under the flash guard (damp 0.5), Session.frame at the dip\'s middle is black on the canvas and in what is read back, and at a quarter of the dip both are the undarkened blend times the darkness within 2 levels', async (page) => {
  const result = await page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const modules = (await import('./effects/index.js')).default;
    const catalogue = await (await fetch('effects.json')).json();
    const canvas = document.createElement('canvas');
    const gpu = createGpu(canvas);
    const renderer = createRenderer(gpu, (name) => modules.find((m) => m.name === name));
    const effects = catalogue.filter((e) => e.name === 'colour-enhancement');
    const values = [{ vividness: 1.2 }];
    const width = 96;
    const height = 54;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < width * height; i++) data.set([(i * 7) % 256, (i * 13) % 256, 40 + ((i * 3) % 200), 255], i * 4);
    const image = new ImageData(data, width, height);
    const shownNow = () => {
      const reader = document.createElement('canvas');
      reader.width = width;
      reader.height = height;
      const context = reader.getContext('2d', { willReadFrequently: true });
      context.drawImage(canvas, 0, 0);
      return Array.from(context.getImageData(0, 0, width, height).data);
    };
    const draw = (dark) => {
      const session = new Session(renderer, width, height, effects);
      try {
        const out = session.frame(image, values, { index: 0, seconds: 0 }, { damp: 0.5, dark });
        return { read: Array.from(out.data), shown: shownNow() };
      } finally {
        session.dispose();
      }
    };
    return { plain: draw(0), half: draw(0.5), black: draw(1), input: Array.from(data) };
  });
  const colour = (rgba) => rgba.filter((_, i) => i % 4 !== 3);
  const worst = (a, b) => colour(a).reduce((m, v, i) => Math.max(m, Math.abs(v - colour(b)[i])), 0);
  const blend = result.plain.read;
  assert.ok(worst(blend, result.input) > 10, 'the damped render differs from the input, so the checks below mean something');
  assert.equal(worst(result.plain.shown, blend), 0, 'with no darkness the canvas is the read-back');
  for (const what of ['read', 'shown']) {
    const black = Math.max(...colour(result.black[what]));
    assert.ok(black <= 2, `the dip's middle under the guard is black ${what === 'read' ? 'in what is read back' : 'on the canvas'}: ${black}`);
    const half = worst(result.half[what], blend.map((v) => Math.round(v * 0.5)));
    assert.ok(half <= 2, `a quarter of the dip under the guard is the blend times 0.5 ${what === 'read' ? 'in what is read back' : 'on the canvas'}: ${half} levels`);
  }
});

pageTest('Save video puts the come-down through black in the file: the frame at the dip\'s middle is black, and the last frame is the input within the encoding\'s floor', async (page) => {
  // The disc clip, one turn of 24 frames played twice: 2 seconds at 24 a second, 160 by 120 (as come-up.test.mjs saves it).
  // A come-down over the last half, 1 second: the dip of 0.5 runs from 1 to 1.5 s and is black at 1.25 s, frame 30.
  const ffmpeg = findFfmpeg();
  const frames = path.join(folder, 'disc');
  if (!fs.existsSync(frames)) uv(['sensorium', 'synth', 'disc', frames]);
  const disc = readFolder(frames);
  const clip = await encodeClip(page, disc, { fps: FPS, repeat: 2 });
  await chooseProfile(page, PROFILE, `${PROFILE.name}.json`);
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, clip, 'disc.webm');
  await chooseList(page, '#rise', 'none');
  await chooseList(page, '#fall', 'half');
  const ended = await saveAndWait(page);
  assert.equal(ended.state, 'done', ended.words);
  const file = path.join(folder, 'disc-down.webm');
  await download(page, file);
  const saved = decodeWebm(ffmpeg, file, path.join(folder, 'disc-down'));
  assert.equal(saved.count, 48);
  const mean = (rgb) => rgb.reduce((a, v) => a + v, 0) / rgb.length;
  const black = saved.rgb[30];
  console.log(`# the saved frame at the dip's middle: mean ${mean(black).toFixed(3)} levels, brightest ${Math.max(...black)}; the input's mean ${mean(disc.rgb[6]).toFixed(1)}`);
  assert.ok(mean(black) <= 1 && Math.max(...black) <= 16, `the saved frame at the dip's middle is black: mean ${mean(black)}, brightest ${Math.max(...black)}`);
  assert.ok(mean(saved.rgb[24]) > 20, 'the frame at the come-down\'s start is not black');
  // The last frame, at 47/24 s, is at an intensity of 0.25 * s(1/12), 0.005: the input, within the 3 levels on average the
  // saved files of the page's tests are held to.
  const last = meanLevels(saved.rgb[47], disc.rgb[23]);
  console.log(`# the saved last frame is ${last.toFixed(3)} levels from the input on average`);
  assert.ok(last <= 3, `the saved last frame is ${last} levels from the input on average`);
});

pageTest('with every effect off at `from`, the second half of the dip is still dark: the Python\'s frame', async (page) => {
  await setUp(page, OFF);
  await playToLap(page, 1, 1);
  // Frame 228 of loop 2 is at 19.5 s: u = 0.3, in the dip's second half, at 0.25, where every effect is off.
  await seekFrame(page, 228);
  const state = await courseState(page);
  assert.equal(state.now, 0.25);
  assert.ok(Math.abs(state.dark - (1 - 0.104)) < 1e-9, `the dip's second half: ${JSON.stringify(state)}`);
  const shown = rgbOf(await canvasPixels(page));
  held(shown, pythonAt(228, OFF, 10 + 228 / FPS), 'every effect off, in the dip\'s second half');
  const input = readPng(pythonFrame(228));
  const mean = (picture) => picture.rgb.reduce((a, v) => a + v, 0) / picture.rgb.length;
  assert.ok(mean(shown) < 0.15 * mean(input), `the frame is dark: ${mean(shown)} against the input's ${mean(input)}`);
});

/** Registers a made-up effect that passes the picture through and keeps the info of every frame it is given, on or off. */
function registerInfo(page) {
  return page.evaluate(() => {
    window.infos = [];
    window.sensorium.register(
      { name: 'test-info', summary: 'Passes the picture through and keeps what it is told. Made up, for a test.', flicker: false, built_to: '', params: [{ name: 'amount', low: 0, high: 1, default: 0, does: 'Nothing.', strength: true }] },
      {
        create(gpu) {
          const program = gpu.program('test-info', 'uniform sampler2D uImage; out vec4 outColour; void main() { outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0); }');
          return {
            apply({ input, output, info }) { window.infos.push({ ...info }); gpu.pass({ program, inputs: { uImage: input }, target: output }); },
            observe({ info }) { window.infos.push({ ...info }); },
            dispose() {},
          };
        },
      },
    );
  });
}

const INFO = {
  format: 1,
  name: 'info-test',
  class: 'test',
  about: 'A profile for the test of the info: a made-up effect that passes the picture through. It stands for no substance.',
  effects: [{ effect: 'test-info', standing: 'guessed', source: 'For a test.', params: { amount: [[0, 0], [1, 1]] } }],
};

const lastInfo = (page) => page.evaluate(() => window.infos.at(-1));

pageTest('the info: a course with a length gives sinceTop and topLasts, no course neither', async (page) => {
  await registerInfo(page);
  await chooseProfile(page, INFO, 'info-test.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadTestVideo(page);
  await chooseList(page, '#rise', 'third');
  await chooseList(page, '#fall', 'third');
  await seekFrame(page, 120);
  let info = await lastInfo(page);
  const state = await courseState(page);
  assert.equal(info.sinceTop, state.seconds - 10, `sinceTop is the course's own seconds less the come-up: ${JSON.stringify(info)}`);
  assert.equal(info.topLasts, 10, 'topLasts is the course less the come-up and the come-down');
  await chooseList(page, '#fall', 'none');
  await seekFrame(page, 60);
  info = await lastInfo(page);
  assert.ok(Math.abs(info.topLasts - 20 / 3) < 1e-9, 'a come-up of a third of a 10-second pass, and no come-down: the pass less the come-up');
  assert.ok(Math.abs(info.sinceTop - (2.5 - 10 / 3)) < 1e-9, `sinceTop with no come-down: ${info.sinceTop}`);
  await chooseList(page, '#rise', 'none');
  await seekFrame(page, 72);
  info = await lastInfo(page);
  assert.equal('sinceTop' in info, false, 'no course: no sinceTop');
  assert.equal('topLasts' in info, false, 'no course: no topLasts');
});

// A browser with a made-up camera, as camera.test.mjs starts one.
let cameraBrowser = null;
const camera = () => cameraBrowser;
before(async () => {
  const args = [...BROWSER_FLAGS, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'];
  try {
    cameraBrowser = await chromium.launch({ args });
  } catch (error) {
    if (!process.env.CHROMIUM_EXECUTABLE) throw error;
    cameraBrowser = await chromium.launch({ args, executablePath: process.env.CHROMIUM_EXECUTABLE });
  }
});
after(async () => { await cameraBrowser?.close(); });

pageTest('the info: the camera\'s come-up, a course with no length, gives sinceTop alone', async (page) => {
  await registerInfo(page);
  await chooseProfile(page, INFO, 'info-test.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await useOwn(page, '#camera');
  await page.waitForFunction(() => window.sensorium.cameraState().on, null, { timeout: 20000 });
  await page.locator('#rise').selectOption('third');
  await page.waitForFunction(() => window.infos.length > 5 && 'sinceTop' in window.infos.at(-1), null, { timeout: 20000 });
  const info = await lastInfo(page);
  assert.ok(Math.abs(info.sinceTop - (info.seconds - 20)) < 1e-9, `sinceTop is the camera's seconds less its come-up of 20: ${JSON.stringify(info)}`);
  assert.equal('topLasts' in info, false, 'the camera has no length: no topLasts');
  await useOwn(page, '#camera');
}, undefined, camera);

pageTest('the note under the two lists says the profile comes down by way of black, with a comedown and a come-down chosen only', async (page) => {
  const sentence = 'This profile comes down by way of black.';
  await setUp(page, PROFILE);
  assert.ok((await page.locator('#rise-note').textContent()).endsWith(` ${sentence}`), 'a comedown and a come-down');
  assert.match(await page.locator('#rise-note').textContent(), /The course: the effects climb from nothing/, 'its other words stay');
  await chooseList(page, '#fall', 'none');
  assert.equal((await page.locator('#rise-note').textContent()).includes(sentence), false, 'the come-down at None');
  await chooseList(page, '#fall', 'third');
  assert.ok((await page.locator('#rise-note').textContent()).includes(sentence));
  await chooseProfile(page, example, 'example.json');
  await page.waitForTimeout(500);
  assert.equal((await page.locator('#rise-note').textContent()).includes(sentence), false, 'a profile with no comedown');
});
