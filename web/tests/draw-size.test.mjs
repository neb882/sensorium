// WB-29, part 1: the live page plays faster. A chosen video is drawn with its longer side capped (1280 by default, or 640,
// or its own size, from the choice beside Play), the whole frame is not read back as each frame is drawn ("Save picture"
// reads it from the canvas), and `?timing` in the address shows a line of the milliseconds a frame takes.
// WB-51: Auto, the default, starts at a cap of 1280 and steps down when the play falls behind: a 1280 by 720 video through the
// LSD draft at 1, in these tests' software drawing, narrows; with 1280 chosen it holds; the cap goes back on a new video and a
// new profile and not on a move of the intensity; intensity 0 under Auto is the video's frame at the drawn size.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Where the Auto tests
// run (HK-20): with `SENSORIUM_AUTO_TESTS=apart` (CI's shards) the four Auto tests skip and the 60-second clip is
// not made; with `only` (CI's job `auto`) only they run and the two 1920 by 1080 clips are not made; unset (`npm
// test`) all nine run.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, tempFolder, ROOT, readPng } from './support.mjs';
import { openAndWait, chooseProfile, setSlider, draws, drawnAfter } from './uitools.mjs';
import { loadClip, canvasPixels, notePresented, drawnFrame } from './videotools.mjs';
import { ready, rgbaToRgb } from './pagetools.mjs';
import { encodedClip } from './playtools.mjs';
import { soundClip, soundState, soundMark, soundSettled } from './soundtools.mjs';

/**
 * Where the Auto tests run (HK-20). They judge the page's speed: a 1280 by 720 frame through the LSD draft at 1 is drawn in
 * one long task of several seconds in software WebGL, and the page answers nothing until it ends. On CI's runner, beside two
 * other files that draw as heavily (apparitions and draft-dmt, run 48080895676), that first draw held Playwright's wait for
 * `#transport` past its 15 seconds, though the page had shown it within a tenth of a second. So CI runs them in a job of
 * their own: its shards set SENSORIUM_AUTO_TESTS=apart, which skips them, and the job `auto` sets it to `only`, which runs
 * them and skips the rest of this file. Unset (`npm test`), every test runs.
 */
const AUTO = process.env.SENSORIUM_AUTO_TESTS || '';

const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));

let site, browser, folder, big, bigSound, wide;
before(async () => {
  folder = tempFolder('draw-size');
  site = await serve();
  browser = await launch();
  const maker = await openPage(browser, site);
  try {
    if (AUTO !== 'only') {
      big = await encodedClip(maker.page, { width: 1920, height: 1080, seconds: 1, fps: 24 });
      bigSound = await soundClip(maker.page, { width: 1920, height: 1080, seconds: 4, fps: 10 });
    }
    if (AUTO !== 'apart') wide = await encodedClip(maker.page, { width: 1280, height: 720, seconds: 60, fps: 5 });
  } finally {
    await maker.page.close();
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/**
 * A test with its own page, closed afterwards, that must end with no console errors. `auto` marks an Auto test (WB-51),
 * which runs where SENSORIUM_AUTO_TESTS is not `apart`; every other test runs where it is not `only`.
 */
function pageTest(name, body, options, timeout = 180000, auto = false) {
  const skip = auto
    ? AUTO === 'apart' && 'SENSORIUM_AUTO_TESTS=apart: the Auto tests run in a job of their own'
    : AUTO === 'only' && 'SENSORIUM_AUTO_TESTS=only: only the Auto tests run';
  test(name, { timeout, skip }, async () => {
    const opened = await openAndWait(browser, site, openPage, options);
    try {
      await body(opened.page, opened);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

const canvasSize = (page) => page.evaluate(() => [document.getElementById('picture').width, document.getElementById('picture').height]);

pageTest('a 1920 by 1080 clip is drawn at 1280 by 720 by default, at 640 by 360 and at its own size by the choice beside Play', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadClip(page, big, 'big.webm');
  assert.equal(await page.locator('#draw-size').isVisible(), true, 'the choice shows with a chosen video');
  assert.equal(await page.locator('#draw-size').inputValue(), 'auto', 'Auto is the default (WB-51)');
  assert.deepEqual(await canvasSize(page), [1280, 720], 'Auto starts at a cap of 1280');
  for (const [value, wanted] of [['640', [640, 360]], ['0', [1920, 1080]], ['1280', [1280, 720]]]) {
    const count = await draws(page);
    await page.locator('#draw-size').selectOption(value);
    await drawnAfter(page, count);
    assert.deepEqual(await canvasSize(page), wanted, `${value}: drawn at ${wanted.join(' by ')}`);
  }
  // It plays at the cap.
  const count = await draws(page);
  await page.locator('#play').click();
  await drawnAfter(page, count + 1);
  await page.locator('#play').click();
  assert.deepEqual(await canvasSize(page), [1280, 720]);
});

pageTest('"Save picture" saves the whole frame on show, as it is drawn, though no frame is read back as it is drawn', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, big, 'big.webm');
  await page.waitForTimeout(400);
  const shown = await canvasPixels(page);
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#save').click()]);
  const file = path.join(folder, 'saved.png');
  await download.saveAs(file);
  const saved = readPng(file);
  assert.deepEqual([saved.width, saved.height], [1280, 720], 'the frame as it is drawn');
  assert.ok(Buffer.from(saved.rgb).equals(Buffer.from(rgbaToRgb(shown.rgba))), 'the saved picture is the canvas, every pixel');
});

pageTest('without a read-back, the canvas holds the very pixels the read-back gives, on a moving picture with three effects', async (page) => {
  const result = await page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const modules = (await import('./effects/index.js')).default;
    const catalogue = await (await fetch('effects.json')).json();
    const canvas = document.createElement('canvas');
    const gpu = createGpu(canvas);
    const renderer = createRenderer(gpu, (name) => modules.find((m) => m.name === name));
    const effects = catalogue.filter((e) => ['colour-enhancement', 'visual-acuity-suppression', 'visual-haze'].includes(e.name));
    const values = effects.map((e) => Object.fromEntries(e.params.map((p) => [p.name, typeof p.default === 'number' && typeof p.low === 'number' ? p.low + 0.6 * (p.high - p.low) : p.default])));
    const width = 96;
    const height = 54;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < width * height; i++) data.set([(i * 7) % 256, (i * 13) % 256, (i * 3) % 256, 255], i * 4);
    const image = new ImageData(data, width, height);
    const a = new Session(renderer, width, height, effects);
    const b = new Session(renderer, width, height, effects);
    const read = a.frame(image, values, { index: 0, seconds: 0 }, { blocks: true });
    const timing = {};
    const unread = b.frame(image, values, { index: 0, seconds: 0 }, { blocks: true, read: false, timing });
    const reader = document.createElement('canvas');
    reader.width = width;
    reader.height = height;
    const context = reader.getContext('2d', { willReadFrequently: true });
    context.drawImage(canvas, 0, 0);
    const shown = context.getImageData(0, 0, width, height).data;
    let differ = 0;
    for (let i = 0; i < shown.length; i++) if (shown[i] !== read.data[i]) differ += 1;
    const sameBlocks = unread.blocks.output.every((v, i) => v === read.blocks.output[i]) && unread.blocks.input.every((v, i) => v === read.blocks.input[i]);
    let changed = 0;
    for (let i = 0; i < data.length; i++) if (read.data[i] !== data[i]) changed += 1;
    return { names: effects.map((e) => e.name), differ, sameBlocks, data: unread.data, timing, changed };
  });
  assert.equal(result.names.length, 3, `three effects: ${result.names}`);
  assert.ok(result.changed > 1000, 'the effects change the picture');
  assert.equal(result.data, null, 'no frame data without a read-back');
  assert.equal(result.differ, 0, `${result.differ} bytes of the canvas differ from the read-back`);
  assert.equal(result.sameBlocks, true, 'the flash count reads the same block means');
  for (const key of ['draw', 'follow', 'count', 'read']) assert.equal(typeof result.timing[key], 'number', `the timing has ${key}`);
});

pageTest('with ?timing in the address a line gives the milliseconds of a frame and the frames drawn a second; without it there is none', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadClip(page, big, 'big.webm');
  assert.equal(await page.locator('#timing').isVisible(), false, 'no line without ?timing');
  await page.goto(`${page.url().split('?')[0]}?timing`);
  await ready(page);
  await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1);
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadClip(page, big, 'big.webm');
  await page.locator('#draw-size').selectOption('1280'); // a fixed size, which Auto would step down from (WB-51)
  await page.locator('#play').click();
  await page.waitForFunction(() => !document.getElementById('timing').hidden, null, { timeout: 20000 });
  await page.waitForTimeout(1200);
  await page.locator('#play').click();
  const line = await page.locator('#timing').textContent();
  console.log(`# ${line}`);
  assert.match(line, /reading the video [\d.]+, the draw [\d.]+, the follow [\d.]+, the flash count [\d.]+, the read-back [\d.]+\. [\d.]+ new frames drawn a second over the last 5 seconds, at 1280 by 720/);
});

// The sound list of docs/drafts/ketamine-7.json alone, as in sound-page.test.mjs: it stands for no substance.
const SOUND_PROFILE = {
  format: 1,
  name: 'sound-test',
  class: 'test',
  about: 'A profile for the tests: the sound list of the ketamine-7 draft and no picture effect. It stands for no substance.',
  effects: [],
  sound: JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/drafts/ketamine-7.json'), 'utf8')).sound,
};

pageTest('the changed sound keeps in step with a 1920 by 1080 video drawn at 1280 by 720, and after a change to 640', async (page) => {
  await loadClip(page, bigSound, 'big-sound.webm');
  const mark = await soundMark(page);
  await chooseProfile(page, SOUND_PROFILE, 'sound-test.json');
  await soundSettled(page, mark);
  assert.deepEqual(await canvasSize(page), [1280, 720]);
  await page.locator('#draw-size').selectOption('1280'); // a fixed size, which Auto would step down from (WB-51)
  await page.locator('#play').click();
  await page.waitForFunction(() => window.sensorium.soundState().playing, null, { timeout: 10000 });
  const inStep = async (what) => {
    const state = await soundState(page);
    assert.ok(state.playing, `${what}: the track plays`);
    assert.ok(Math.abs(state.position - state.videoTime) <= 0.05, `${what}: the track is at ${state.position} and the video at ${state.videoTime}`);
  };
  await page.waitForTimeout(700);
  await inStep('at 1280 by 720');
  await page.locator('#draw-size').selectOption('640');
  await page.waitForTimeout(500);
  assert.deepEqual(await canvasSize(page), [640, 360]);
  await inStep('after a change to 640 by 360');
  await page.locator('#play').click();
  await page.waitForFunction(() => !window.sensorium.soundState().playing, null, { timeout: 5000 });
});

// ---- Auto (WB-51) ----

const playing = (page) => page.evaluate(() => document.getElementById('play').dataset.playing === 'true');
/**
 * Pauses, and waits for the draw the pause asks for, which is at the cap in force by then. On CI's runner a draw at 1280 by
 * 720 took over 9 seconds, in which the page answers nothing: the click and the waits are given 90 seconds.
 */
async function pause(page) {
  const count = await draws(page);
  if (!(await playing(page))) return; // it ended, and its end was drawn
  await page.locator('#play').click({ timeout: 90000 });
  await page.waitForFunction(() => document.getElementById('play').dataset.playing !== 'true', null, { timeout: 90000 });
  await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) > n, count, { timeout: 90000 });
}
/** The LSD draft from the list at `intensity`. */
async function lsd(page, intensity) {
  await page.locator('#profile-list').selectOption('lsd-draft');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await page.waitForFunction(() => document.getElementById('profile-list').value === 'lsd-draft');
  await setSlider(page, '#intensity', intensity);
}
/**
 * Plays until the canvas is narrower than 1280, pauses, and gives the seconds it took and the bound in draws: `narrow`, the
 * number of the first draw after Play at a smaller size, and `due`, the number of the draw in progress 4 seconds after Play
 * (3 seconds of judged play after the unjudged first), which the step must come by, so that the draw after it is smaller.
 * On a page that draws a frame in several seconds, the pause can come after a second step: the tests read the size after it.
 */
async function playUntilStep(page) {
  await page.evaluate(() => {
    const canvas = document.getElementById('picture');
    window.__drawLog?.observer.disconnect();
    const log = { play: null, draws: [], observer: new MutationObserver(() => log.draws.push({ at: performance.now(), width: canvas.width })) };
    window.__drawLog = log;
    log.observer.observe(canvas, { attributes: true, attributeFilter: ['data-draws'] });
    document.getElementById('play').addEventListener('click', () => { log.play = performance.now(); }, { capture: true, once: true });
  });
  const began = Date.now();
  await page.locator('#play').click();
  await page.waitForFunction(() => document.getElementById('picture').width < 1280, null, { timeout: 90000 });
  const took = (Date.now() - began) / 1000;
  await pause(page);
  const { play, draws: drawn } = await page.evaluate(() => ({ play: window.__drawLog.play, draws: window.__drawLog.draws }));
  const after = drawn.filter((d) => d.at >= play);
  const narrow = after.findIndex((d) => d.width < 1280) + 1;
  const due = after.findIndex((d) => d.at >= play + 4000) + 1;
  const times = after.slice(0, narrow).map((d) => ((d.at - play) / 1000).toFixed(1)).join(', ');
  return { took, narrow, due, times };
}

let stepTook = 10; // the seconds check 2 took, which check 3 plays for twice over; 10 if it has not run

pageTest('Auto: a 1280 by 720 video through the LSD draft at 1 falls behind and is drawn smaller, and the note says so', async (page) => {
  await lsd(page, 1);
  await loadClip(page, wide, 'wide.webm');
  assert.equal(await page.locator('#draw-size').inputValue(), 'auto');
  assert.deepEqual(await canvasSize(page), [1280, 720]);
  const before = await page.locator('#preview-size').textContent();
  assert.match(before, /A smaller size under Tune, "Drawn at", plays more smoothly\./, 'before a step the note reads as it did');
  const step = await playUntilStep(page);
  stepTook = step.took;
  const [width, height] = await canvasSize(page);
  console.log(`# stepped down to ${width} by ${height}; the draws after Play ended at ${step.times} seconds, the first smaller one ${step.narrow}, the one in progress 4 seconds after Play ${step.due}`);
  assert.ok([[960, 540], [640, 360], [480, 270]].some(([w, h]) => w === width && h === height), `drawn at ${width} by ${height}, a rung`);
  // a second unjudged after Play, then the step by the draw in progress 3 seconds into judged play: the draw after it is smaller
  assert.ok(step.due > 0 && step.narrow <= step.due + 1, `the first smaller draw is draw ${step.narrow} after Play, and the step was due by draw ${step.due}`);
  const note = await page.locator('#preview-size').textContent();
  assert.ok(note.includes(`drawn smaller, at ${width} by ${height}, so that it keeps up`), note);
  assert.match(note, /"Save video" draws at the size its own panel gives/, note);
  assert.equal(await page.locator('#preview-size').isVisible(), true);
}, undefined, 300000, true);

pageTest('a fixed choice of 1280 holds the same play at 1280 for twice as long as Auto took to step', async (page) => {
  await lsd(page, 1);
  await loadClip(page, wide, 'wide.webm');
  await page.locator('#draw-size').selectOption('1280');
  const until = Date.now() + 2 * stepTook * 1000;
  await page.locator('#play').click();
  const widths = new Set();
  while (Date.now() < until) {
    widths.add((await canvasSize(page))[0]);
    await page.waitForTimeout(250);
  }
  await pause(page);
  widths.add((await canvasSize(page))[0]);
  assert.deepEqual([...widths], [1280], `drawn at ${[...widths]} over ${(2 * stepTook).toFixed(1)} seconds`);
  assert.equal(await page.locator('#draw-size').inputValue(), '1280');
}, undefined, 300000, true);

pageTest('Auto\'s cap goes back on another profile and on another video, and not on a move of the intensity', async (page) => {
  await lsd(page, 1);
  await loadClip(page, wide, 'wide.webm');
  await playUntilStep(page);
  const stepped = await canvasSize(page);
  assert.ok(stepped[0] < 1280);
  // The intensity: still stepped.
  let count = await draws(page);
  await setSlider(page, '#intensity', 0.6);
  await drawnAfter(page, count);
  assert.deepEqual(await canvasSize(page), stepped, 'a move of the intensity leaves the cap');
  // Another profile: back to 1280.
  count = await draws(page);
  await page.locator('#profile-list').selectOption('psilocybin-draft');
  await drawnAfter(page, count);
  await page.waitForFunction(() => document.getElementById('picture').width === 1280, null, { timeout: 20000 });
  assert.deepEqual(await canvasSize(page), [1280, 720], 'another profile puts the cap back');
  assert.match(await page.locator('#preview-size').textContent(), /plays more smoothly/);
  // Step again, then another video: back to 1280.
  await lsd(page, 1);
  await playUntilStep(page);
  assert.ok((await canvasSize(page))[0] < 1280);
  await loadClip(page, wide, 'wide-again.webm');
  // The draw `loadClip` waits for can be a late one of the video before, at the stepped size: the pause's own draw may land
  // after `loadClip` has read its count (seen on CI's runner, 2026-12-08). The new video's frame follows it. A cap that
  // stayed stepped would never come to 1280, since Auto steps down only, and the wait would fail.
  await page.waitForFunction(() => document.getElementById('picture').width === 1280, null, { timeout: 20000 });
  assert.deepEqual(await canvasSize(page), [1280, 720], 'another video puts the cap back');
  assert.match(await page.locator('#preview-size').textContent(), /plays more smoothly/);
  // Step again, then a fixed choice and Auto again: back to 1280.
  await playUntilStep(page);
  assert.ok((await canvasSize(page))[0] < 1280);
  count = await draws(page);
  await page.locator('#draw-size').selectOption('640');
  await drawnAfter(page, count);
  count = await draws(page);
  await page.locator('#draw-size').selectOption('auto');
  await drawnAfter(page, count);
  assert.deepEqual(await canvasSize(page), [1280, 720], 'Auto chosen again starts at 1280');
}, undefined, 400000, true);

pageTest('intensity 0 under Auto is the video\'s frame at the drawn size, before a step and after one', async (page) => {
  await lsd(page, 0);
  await loadClip(page, wide, 'wide.webm');
  const same = async (what) => {
    const shown = await canvasPixels(page);
    const frame = await drawnFrame(page);
    assert.deepEqual([shown.width, shown.height], [frame.width, frame.height], what);
    assert.ok(Buffer.from(rgbaToRgb(shown.rgba)).equals(Buffer.from(frame.rgb)), `${what}: the canvas is the frame drawn from`);
  };
  assert.deepEqual(await canvasSize(page), [1280, 720]);
  await same('before a step');
  await setSlider(page, '#intensity', 1);
  await playUntilStep(page);
  const stepped = await canvasSize(page);
  const count = await draws(page);
  await setSlider(page, '#intensity', 0);
  await drawnAfter(page, count);
  assert.deepEqual(await canvasSize(page), stepped, 'the intensity leaves the cap');
  await same(`after a step, at ${stepped.join(' by ')}`);
}, { init: notePresented }, 300000, true);
