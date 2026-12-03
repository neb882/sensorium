// WB-30, part B: the come-up. A list beside Intensity brings the effects up from nothing to the intensity set over the
// first fifth, third or half of a video, as `sensorium render --rise` does (`sensorium/render.py`, `_render`). Each frame is
// held to the Python's render of the same frame with that rise, through the test video, whose frames are the Python's
// (testclip.py); the sliders show the frame's values; the saved file is held to the Python's render of its frames. The
// track of the sound is held to `render_sound` with a rise in `sound-page.test.mjs`. Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { compare, rgbaToRgb } from './pagetools.mjs';
import { draws, drawnAfter, openAndWait, chooseProfile, choosePicture, setSlider } from './uitools.mjs';
import { canvasPixels, loadClip } from './videotools.mjs';
import { readFolder } from './tracertools.mjs';
import { findFfmpeg, decodeWebm, encodeClip, saveAndWait, download, meanLevels } from './savetools.mjs';
import { MAX_LEVELS, MEAN_LEVELS } from './effecttools.mjs';

const FPS = 24;
const TEST_VIDEO_SECONDS = 10;
// Brightness with a wave and a steady parameter, and a greying: the frame at a moment depends on the intensity the climb has
// reached (`stops`, `swell`, `greyness` and the wave's depth) and on the intensity set (`period`, steady).
const PROFILE = {
  format: 1,
  name: 'come-up-test',
  class: 'test',
  about: 'A profile for the tests of the come-up: brightness with a wave and a steady period, and a greying. It stands for no substance and its figures mean nothing.',
  effects: [
    {
      effect: 'brightness-alteration',
      standing: 'guessed',
      source: 'Chosen to exercise the come-up: a curve, a wave, a swell and a steady period.',
      params: {
        stops: { curve: [[0, 0], [1, -1.5]], waves: [{ period: 2, depth: [[0, 0], [1, 0.5]], phase: 0.25 }] },
        swell: [[0, 0], [1, 0.8]],
        period: [[0, 3], [1, 9]],
      },
    },
    { effect: 'colour-suppression', standing: 'guessed', source: 'Chosen to exercise the come-up.', params: { greyness: [[0, 0], [1, 0.8]] } },
  ],
};

let site, browser, folder, profileFile, ffmpeg;
before(async () => {
  folder = tempFolder('come-up');
  profileFile = path.join(folder, 'come-up-test.json');
  fs.writeFileSync(profileFile, JSON.stringify(PROFILE));
  ffmpeg = findFfmpeg();
  site = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** A test with its own page, closed afterwards, that must end with no console errors. */
function pageTest(name, body) {
  test(name, { timeout: 240000 }, async () => {
    const opened = await openAndWait(browser, site, openPage);
    try {
      await body(opened.page, opened);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

/** Presses "Try the test video" and waits until its first frame has been drawn. */
async function loadTestVideo(page) {
  const before = await draws(page);
  await page.locator('#test-video').click();
  await page.locator('#transport').waitFor({ state: 'visible' });
  await drawnAfter(page, before);
}

/** Moves the position slider to frame `i` of the test video and waits for it to be drawn. */
async function seekFrame(page, i) {
  const before = await draws(page);
  await setSlider(page, '#position', i / FPS);
  await drawnAfter(page, before);
  await page.waitForTimeout(400); // nothing more is drawn: the move brings one frame
  const position = Number(await page.locator('#position').inputValue());
  assert.equal(Math.round(position * FPS), i, `the slider shows frame ${i}'s second (${position})`);
}

/** Chooses a share in the list "Come up" and waits for the picture to be drawn again. */
async function chooseRise(page, name) {
  const before = await draws(page);
  await page.locator('#rise').selectOption(name);
  await drawnAfter(page, before);
  await page.waitForTimeout(300);
}

const rgbOf = (pixels) => ({ width: pixels.width, height: pixels.height, rgb: rgbaToRgb(pixels.rgba) });

/** The Python's frame i of the test video, written by testclip.py: its file. */
function pythonFrame(i) {
  const out = path.join(folder, `frame-${i}`);
  if (!fs.existsSync(out)) uv(['web/tests/testclip.py', out, String(i), '1']);
  return path.join(out, '0000.png');
}

/** The Python's render of frame i of the test video through the profile at 1, at i / 24 seconds, with a come-up of `rise` seconds. */
function pythonAt(i, rise) {
  const out = path.join(folder, `at-${i}-${rise}.png`);
  uv(['web/tests/render_at.py', pythonFrame(i), profileFile, '1', String(i / FPS), out, '0', String(rise)]);
  return readPng(out);
}

const sliderText = (page, param) => page.locator(`.param[data-param="${param}"] output`).textContent();

pageTest('the list "Come up" shows beside Intensity for a video, the test video included, and not for a picture or with no profile; its default is None', async (page) => {
  const list = page.locator('#rise');
  assert.equal(await page.locator('#rise-group').isVisible(), false, 'no profile, a picture');
  await chooseProfile(page, PROFILE, 'come-up-test.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#rise-group').isVisible(), false, 'a profile and a picture');
  await loadTestVideo(page);
  assert.equal(await page.locator('#rise-group').isVisible(), true, 'a profile and a video');
  assert.equal(await list.inputValue(), 'none');
  assert.deepEqual(await list.locator('option').allTextContents(), ['None', 'Over the first fifth', 'Over the first third', 'Over the first half']);
  assert.equal(await page.locator('label[for="rise"]').textContent(), 'Come up');
  assert.match(await page.locator('#rise-note').textContent(), /start from nothing and climb to the intensity set over that part of the video, and the rest plays at the intensity set/);
  const box = await list.boundingBox();
  assert.ok(box.height >= 40, `the list is ${box.height} pixels high`);
  await choosePicture(page, path.join(ROOT, 'web/sample.png'));
  await page.locator('#transport').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#rise-group').isVisible(), false, 'a picture again');
  await loadTestVideo(page);
  assert.equal(await page.locator('#rise-group').isVisible(), true, 'the test video again');
  await page.locator('#profile-list').selectOption('');
  assert.equal(await page.locator('#rise-group').isVisible(), false, 'no profile, a video');
});

pageTest('through the test video: a frame drawn with a come-up is the Python\'s render of that frame with --rise, inside the climb and after it; the sliders show the frame\'s values; frame 0 is the input', async (page) => {
  await chooseProfile(page, PROFILE, 'come-up-test.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadTestVideo(page);
  const held = (shown, i, rise, what) => {
    const difference = compare(shown, pythonAt(i, rise));
    console.log(`# ${what}: frame ${i}, rise ${rise} s: largest ${difference.max} levels, mean ${difference.mean.toFixed(4)}`);
    assert.ok(difference.max <= MAX_LEVELS && difference.mean < MEAN_LEVELS, `${what}: frame ${i} largest ${difference.max} at ${JSON.stringify(difference.at)}, mean ${difference.mean}`);
  };
  // Over the first fifth of 10 seconds, 2 seconds: frame 12 (0.5 s) is a quarter of the way, frame 24 (1 s) halfway up the curve, frame 72 (3 s) is past it.
  await chooseRise(page, 'fifth');
  await seekFrame(page, 12); // a quarter of the way: the curve is 0.156 there, a straight line would be 0.25
  held(rgbOf(await canvasPixels(page)), 12, 2, 'the first fifth, a quarter of the way up');
  await seekFrame(page, 24);
  const inside = rgbOf(await canvasPixels(page));
  held(inside, 24, 2, 'the first fifth, inside the climb');
  // `stops` is -1.5 * 0.5 = -0.75 at the climb's half way, the wave adds its depth at that intensity (0.25) times the sine of
  // its place at 1 s (period 2, phase 0.25: sin(2 pi 0.75) = -1); `period` is steady, read at the intensity set: 9.
  assert.equal(await sliderText(page, 'period'), '9', 'a steady parameter is at the intensity set');
  const stops = Number(await sliderText(page, 'stops'));
  assert.ok(Math.abs(stops - (-0.75 - 0.25)) < 0.01, `stops shows the frame's value at the climb's halfway: ${stops}`);
  const noRise = compare(inside, pythonAt(24, 0));
  assert.ok(noRise.max > MAX_LEVELS, `a frame inside the climb is not the render without a come-up (${noRise.max}), so the check can tell them apart`);
  await seekFrame(page, 72);
  held(rgbOf(await canvasPixels(page)), 72, 2, 'the first fifth, after the climb');
  assert.equal(await sliderText(page, 'period'), '9');
  assert.ok(Math.abs(Number(await sliderText(page, 'stops')) - (-1.5 + 0.5 * Math.sin(2 * Math.PI * (3 / 2 + 0.25)))) < 0.01, 'after the climb the sliders show the values at the intensity set');
  // Over the first half, 5 seconds: frame 84 (3.5 s) is 0.7 of the way, where the curve is 0.784 and a straight line 0.7.
  await chooseRise(page, 'half');
  await seekFrame(page, 84);
  held(rgbOf(await canvasPixels(page)), 84, 5, 'the first half, inside the climb');
  // Moved back to frame 0, a frame of the video at the start of the climb again (as a loop is) is the input unchanged.
  await seekFrame(page, 0);
  const start = compare(rgbOf(await canvasPixels(page)), readPng(pythonFrame(0)));
  assert.ok(start.max <= MAX_LEVELS, `at 0 seconds of a climb the picture is the input (${start.max})`);
  // The list put back to None: the frame is the render with no come-up.
  await chooseRise(page, 'none');
  await seekFrame(page, 24);
  held(rgbOf(await canvasPixels(page)), 24, 0, 'back to none');
});

pageTest('intensity 0 with a come-up is the input unchanged, and the list sets the share of the video\'s own length', async (page) => {
  await chooseProfile(page, PROFILE, 'come-up-test.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadTestVideo(page);
  await setSlider(page, '#intensity', 0);
  await chooseRise(page, 'third');
  for (const i of [30, 120]) {
    await seekFrame(page, i);
    const difference = compare(rgbOf(await canvasPixels(page)), readPng(pythonFrame(i)));
    assert.ok(difference.max <= MAX_LEVELS, `at intensity 0 frame ${i} is the input (${difference.max})`);
  }
  // A third of 10 seconds is 3.33 s: at 1.67 s (frame 40) the climb is halfway.
  await setSlider(page, '#intensity', 1);
  await page.waitForTimeout(300);
  await seekFrame(page, 40);
  assert.ok(Math.abs(Number(await sliderText(page, 'greyness')) - 0.8 * 0.5) < 0.01, `the climb is half way at half the third: greyness shows ${await sliderText(page, 'greyness')}`);
  const frame40 = compare(rgbOf(await canvasPixels(page)), pythonAt(40, TEST_VIDEO_SECONDS / 3));
  assert.ok(frame40.max <= MAX_LEVELS && frame40.mean < MEAN_LEVELS, `a third of the video: ${frame40.max}`);
});

pageTest('Save video writes the come-up: the saved file\'s frames are the Python\'s render of the frames with --rise', async (page) => {
  // A clip of the disc, one turn of 24 frames played twice, 2 seconds at 24 frames a second, made in the test browser.
  const frames = path.join(folder, 'disc');
  uv(['sensorium', 'synth', 'disc', frames]);
  const disc = readFolder(frames);
  const clip = await encodeClip(page, disc, { fps: FPS, repeat: 2 });
  await chooseProfile(page, PROFILE, 'come-up-test.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, clip, 'disc.webm');
  await chooseRise(page, 'half'); // 1 second of the 2
  const ended = await saveAndWait(page);
  assert.equal(ended.state, 'done', ended.words);
  const file = path.join(folder, 'disc-saved.webm');
  await download(page, file);
  const saved = decodeWebm(ffmpeg, file, path.join(folder, 'disc-saved'));
  assert.equal(saved.count, 48);
  // The Python: the same 48 frames rendered at 24 a second with a rise of 1 second.
  const input = path.join(folder, 'disc-twice');
  fs.mkdirSync(input, { recursive: true });
  for (let i = 0; i < 48; i++) fs.copyFileSync(path.join(frames, `${String(i % 24).padStart(4, '0')}.png`), path.join(input, `${String(i).padStart(4, '0')}.png`));
  const rendered = (name, ...extra) => {
    const out = path.join(folder, name);
    uv(['sensorium', 'render', input, '-p', profileFile, '-i', '1', '--fps', String(FPS), ...extra, '-o', out]);
    return readFolder(out);
  };
  const withRise = rendered('python-rise', '--rise', '1');
  const without = rendered('python-plain');
  const near = saved.rgb.map((rgb, i) => meanLevels(rgb, withRise.rgb[i]));
  const far = saved.rgb.map((rgb, i) => meanLevels(rgb, without.rgb[i]));
  console.log(`# saved frames against the Python's render with --rise: worst mean ${Math.max(...near).toFixed(3)} levels; frame 2 against the plain render ${far[2].toFixed(3)}`);
  near.forEach((mean, i) => assert.ok(mean <= 3, `saved frame ${i} is ${mean.toFixed(2)} levels off the Python's render with a rise on average`));
  console.log(`# frames 0 to 23 of the saved file, mean levels off the render with the rise: ${near.slice(0, 24).map((v) => v.toFixed(2)).join(' ')}; off the render without: ${far.slice(0, 24).map((v) => v.toFixed(2)).join(' ')}`);
  assert.ok(far[2] > near[2] + 2, `the start of the saved file is nearer the render with the rise (${near[2].toFixed(2)}) than the render without (${far[2].toFixed(2)}): the climb is in the file`);
});
