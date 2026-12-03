// WB-29, part 1: the live page plays faster. A chosen video is drawn with its longer side capped (1280 by default, or 640,
// or its own size, from the choice beside Play), the whole frame is not read back as each frame is drawn ("Save picture"
// reads it from the canvas), and `?timing` in the address shows a line of the milliseconds a frame takes.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, tempFolder, ROOT, readPng } from './support.mjs';
import { openAndWait, chooseProfile, setSlider, draws, drawnAfter } from './uitools.mjs';
import { loadClip, canvasPixels } from './videotools.mjs';
import { ready, rgbaToRgb } from './pagetools.mjs';
import { encodedClip } from './playtools.mjs';
import { soundClip, soundState, soundSettled } from './soundtools.mjs';

const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));

let site, browser, folder, big, bigSound;
before(async () => {
  folder = tempFolder('draw-size');
  site = await serve();
  browser = await launch();
  const maker = await openPage(browser, site);
  try {
    big = await encodedClip(maker.page, { width: 1920, height: 1080, seconds: 1, fps: 24 });
    bigSound = await soundClip(maker.page, { width: 1920, height: 1080, seconds: 4, fps: 10 });
  } finally {
    await maker.page.close();
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** A test with its own page, closed afterwards, that must end with no console errors. */
function pageTest(name, body, options) {
  test(name, { timeout: 180000 }, async () => {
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
  assert.equal(await page.locator('#draw-size').inputValue(), '1280');
  assert.deepEqual(await canvasSize(page), [1280, 720]);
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
  for (const key of ['draw', 'count', 'read']) assert.equal(typeof result.timing[key], 'number', `the timing has ${key}`);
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
  await page.locator('#play').click();
  await page.waitForFunction(() => !document.getElementById('timing').hidden, null, { timeout: 20000 });
  await page.waitForTimeout(1200);
  await page.locator('#play').click();
  const line = await page.locator('#timing').textContent();
  console.log(`# ${line}`);
  assert.match(line, /reading the video [\d.]+, the draw [\d.]+, the flash count [\d.]+, the read-back [\d.]+\. [\d.]+ new frames drawn a second over the last 5 seconds, at 1280 by 720/);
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
  await chooseProfile(page, SOUND_PROFILE, 'sound-test.json');
  await page.waitForFunction(() => window.sensorium.soundState().state !== 'decoding', null, { timeout: 30000 });
  await soundSettled(page);
  assert.deepEqual(await canvasSize(page), [1280, 720]);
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
