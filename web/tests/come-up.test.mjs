// WB-30, part B, and WB-38: the course. "Come up" brings the effects up from nothing to the intensity set over the first fifth,
// third or half of a video's course, and "Come down" brings them down to nothing over its last, as `sensorium render --rise`
// and `--fall` do (`sensorium/render.py`, `course`). A video's course runs over the fewest whole loops of it that last 30
// seconds: three loops of the 10-second test video. Each frame of the first loop is held to the Python's render of the same
// frame with that rise and fall, through the test video, whose frames are the Python's (testclip.py); the sliders and the
// number beside Intensity show the frame's values; the course goes on across the loops as the video plays; the saved file,
// one pass of the video, is held to the Python's render of its frames. The track of the sound is held to `render_sound` in
// `sound-page.test.mjs`. Nothing here is shown to a person.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken to prove it
// (WB-38): a floor of 0.05 under the page's course fails the intensity 0 test (38 levels at frame 30). Broken to
// prove it (WB-30): the steady parameters read at the climb's intensity fail the Python comparison, a straight line
// in place of the curve fails it, and a save that drops the rise fails the saved-frames test.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { compare, rgbaToRgb, ready } from './pagetools.mjs';
import { draws, drawnAfter, openAndWait, chooseProfile, choosePicture, setSlider, loadTestVideo } from './uitools.mjs';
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

/** A test with its own page, closed afterwards, that must end with no console errors. `options` go to `openPage`. */
function pageTest(name, body, options = undefined) {
  test(name, { timeout: 240000 }, async () => {
    const opened = await openAndWait(browser, site, openPage, options);
    try {
      await body(opened.page, opened);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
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

/** Chooses a share in the list "Come up" (or `list`, "Come down") and waits for the picture to be drawn again. */
async function chooseRise(page, name, list = '#rise') {
  if ((await page.locator(list).inputValue()) === name) return;
  const before = await draws(page);
  await page.locator(list).selectOption(name);
  await drawnAfter(page, before);
  await page.waitForTimeout(300);
}

const COURSE = 30; // the test video's course: three loops of its 10 seconds (WB-38)

const rgbOf = (pixels) => ({ width: pixels.width, height: pixels.height, rgb: rgbaToRgb(pixels.rgba) });

/** The Python's frame i of the test video, written by testclip.py: its file. */
function pythonFrame(i) {
  const out = path.join(folder, `frame-${i}`);
  if (!fs.existsSync(out)) uv(['web/tests/testclip.py', out, String(i), '1']);
  return path.join(out, '0000.png');
}

/**
 * The Python's render of frame i of the test video through the profile at 1, at i / 24 seconds, with a come-up of `rise` seconds
 * and a come-down of `fall` seconds of a course `length` seconds long; at `seconds` of the course where given (the waves are read
 * there too).
 */
function pythonAt(i, rise, fall = 0, length = COURSE, seconds = i / FPS, file = profileFile) {
  const out = path.join(folder, `at-${path.basename(file, '.json')}-${i}-${rise}-${fall}-${length}-${seconds}.png`);
  uv(['web/tests/render_at.py', pythonFrame(i), file, '1', String(seconds), out, '0', String(rise), String(fall), String(length)]);
  return readPng(out);
}

/** What the page says of the course: the loop the frame on show is in, the loops, the course in seconds and the frame's intensity. */
const courseState = (page) => page.evaluate(() => window.sensorium.courseState());

/** The number beside Intensity as a visitor sees it, and the part of it a screen reader is told. */
async function intensityLabel(page) {
  return page.evaluate(() => {
    const now = document.getElementById('intensity-now');
    return { seen: (now.hidden ? '' : now.textContent) + document.getElementById('intensity-value').textContent, told: document.getElementById('intensity-value').textContent, hidden: now.getAttribute('aria-hidden') };
  });
}

/**
 * Plays the test video until the frame on show is in loop `lap` of the course, at `from` seconds of it or later, and pauses. The page looks at each
 * frame it draws, from before Play, and pauses in the look that finds it: a pause sent from outside comes later in the loop on a slow machine.
 */
async function playToLap(page, lap, from = 0) {
  await page.evaluate(([want, at]) => {
    const [picture, play] = ['picture', 'play'].map((id) => document.getElementById(id));
    window.foundAt = null; // the count of draws at the frame found
    const observer = new MutationObserver(() => {
      const c = window.sensorium.courseState();
      if (play.dataset.playing !== 'true' || c.lap !== want || c.seconds < at) return;
      observer.disconnect();
      window.foundAt = Number(picture.dataset.draws);
      play.click();
    });
    observer.observe(picture, { attributes: true, attributeFilter: ['data-draws'] });
    play.click();
  }, [lap, from]);
  const found = await page.waitForFunction(() => window.foundAt, null, { timeout: 60000 });
  await drawnAfter(page, await found.jsonValue()); // the redraw a pause asks for
  await draws(page); // where a last frame of the play came first, the pause's own redraw is the next
}

const sliderText = (page, param) => page.locator(`.param[data-param="${param}"] output`).textContent();

pageTest('"Come up" and "Come down" show beside Intensity for a video, the test video included, and not for a picture or with no profile; the camera has no come-down', async (page) => {
  const list = page.locator('#rise');
  assert.equal(await page.locator('#rise-group').isVisible(), false, 'no profile, a picture');
  await chooseProfile(page, PROFILE, 'come-up-test.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#rise-group').isVisible(), false, 'a profile and a picture');
  assert.equal(await page.locator('#fall-group').isVisible(), false);
  await loadTestVideo(page);
  assert.equal(await page.locator('#rise-group').isVisible(), true, 'a profile and a video');
  assert.equal(await page.locator('#fall-group').isVisible(), true);
  assert.equal(await list.inputValue(), 'none', 'openPage kept a course of None in memory, as a visitor who chose it');
  assert.deepEqual(await list.locator('option').allTextContents(), ['None', 'Over the first fifth', 'Over the first third', 'Over the first half']);
  assert.deepEqual(await page.locator('#fall option').allTextContents(), ['None', 'Over the last fifth', 'Over the last third', 'Over the last half']);
  assert.equal(await page.locator('label[for="rise"]').textContent(), 'Come up');
  assert.equal(await page.locator('label[for="fall"]').textContent(), 'Come down');
  const note = await page.locator('#rise-note').textContent();
  assert.match(note, /over 3 loops of this video \(30 seconds\)/);
  assert.match(note, /A saved video is one pass of the video, so its course runs over the video's own length once/);
  for (const id of ['#rise', '#fall']) {
    const box = await page.locator(id).boundingBox();
    assert.ok(box.height >= 40, `${id} is ${box.height} pixels high`);
  }
  await choosePicture(page, path.join(ROOT, 'web/sample.png'));
  await page.locator('#position').waitFor({ state: 'hidden' }); // a photo has a play button and no position (WB-66)
  assert.equal(await page.locator('#rise-group').isVisible(), false, 'a picture again');
  assert.equal(await page.locator('#fall-group').isVisible(), false);
  await loadTestVideo(page);
  assert.equal(await page.locator('#rise-group').isVisible(), true, 'the test video again');
  await page.locator('#profile-list').selectOption('');
  assert.equal(await page.locator('#rise-group').isVisible(), false, 'no profile, a video');
  assert.equal(await page.locator('#fall-group').isVisible(), false);
});

pageTest('a first visit to a video starts with a third up and a third down, which is not written to memory; a link made before WB-38 has no come-down', async (page) => {
  await chooseProfile(page, PROFILE, 'come-up-test.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadTestVideo(page);
  assert.equal(await page.locator('#rise').inputValue(), 'third');
  assert.equal(await page.locator('#fall').inputValue(), 'third');
  const state = await courseState(page);
  assert.deepEqual([state.loops, state.span.rise, state.span.fall, state.span.length], [3, 10, 10, 30]);
  assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('sensorium.settings')) ?? '{}').fall, undefined, 'nothing chosen for the visitor is written');
  // A link of before WB-38: a come-up and no `down`. It draws as it did: no come-down, and the come-up a share of the course.
  await page.goto('about:blank');
  await page.goto(`${site.url}#p=ketamine-draft&i=0.4&up=fifth`);
  await ready(page);
  await page.waitForFunction(() => document.getElementById('app').dataset.link === 'applied');
  assert.equal(await page.locator('#rise').inputValue(), 'fifth');
  assert.equal(await page.locator('#fall').inputValue(), 'none', 'a link with no `down` has no come-down');
  // And it draws as it did before WB-38: with no come-down the climb is a fifth of each pass of the video, 2 of its 10 seconds.
  await loadTestVideo(page);
  const old = await courseState(page);
  assert.deepEqual([old.loops, old.span.rise, old.span.fall, old.span.length], [1, 2, 0, 10]);
  await page.goto('about:blank');
  await page.goto(`${site.url}#p=ketamine-draft&i=0.4`);
  await ready(page);
  await page.waitForFunction(() => document.getElementById('app').dataset.link === 'applied');
  assert.equal(await page.locator('#rise').inputValue(), 'none', 'nor one with neither');
  assert.equal(await page.locator('#fall').inputValue(), 'none');
}, { course: null });

pageTest('through the test video: a frame of the first loop drawn under a course is the Python\'s render of that frame with --rise and --fall, inside the climb and after it; the sliders show the frame\'s values; frame 0 is the input', async (page) => {
  await chooseProfile(page, PROFILE, 'come-up-test.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadTestVideo(page);
  const held = (shown, i, rise, fall, what) => {
    const difference = compare(shown, pythonAt(i, rise, fall));
    console.log(`# ${what}: frame ${i}, rise ${rise} s, fall ${fall} s of ${COURSE}: largest ${difference.max} levels, mean ${difference.mean.toFixed(4)}`);
    assert.ok(difference.max <= MAX_LEVELS && difference.mean < MEAN_LEVELS, `${what}: frame ${i} largest ${difference.max} at ${JSON.stringify(difference.at)}, mean ${difference.mean}`);
  };
  // Over the first fifth of the 30-second course, 6 seconds: frame 36 (1.5 s) is a quarter of the way, frame 72 (3 s) halfway, frame 168 (7 s) past it.
  await chooseRise(page, 'fifth');
  await chooseRise(page, 'third', '#fall');
  await seekFrame(page, 36); // a quarter of the way: the curve is 0.156 there, a straight line would be 0.25
  held(rgbOf(await canvasPixels(page)), 36, 6, 10, 'the first fifth, a quarter of the way up');
  await seekFrame(page, 72);
  const inside = rgbOf(await canvasPixels(page));
  held(inside, 72, 6, 10, 'the first fifth, inside the climb');
  // `stops` is -1.5 * 0.5 = -0.75 at the climb's half way, the wave adds its depth at that intensity (0.25) times the sine of
  // its place at 3 s (period 2, phase 0.25: sin(2 pi 1.75) = -1); `period` is steady, read at the intensity set: 9.
  assert.equal(await sliderText(page, 'period'), '9', 'a steady parameter is at the intensity set');
  const stops = Number(await sliderText(page, 'stops'));
  assert.ok(Math.abs(stops - (-0.75 - 0.25)) < 0.01, `stops shows the frame's value at the climb's halfway: ${stops}`);
  const noRise = compare(inside, pythonAt(72, 0, 0));
  assert.ok(noRise.max > MAX_LEVELS, `a frame inside the climb is not the render without a course (${noRise.max}), so the check can tell them apart`);
  await seekFrame(page, 168);
  held(rgbOf(await canvasPixels(page)), 168, 6, 10, 'the first fifth, after the climb');
  assert.equal(await sliderText(page, 'period'), '9');
  assert.ok(Math.abs(Number(await sliderText(page, 'stops')) - (-1.5 + 0.5 * Math.sin(2 * Math.PI * (7 / 2 + 0.25)))) < 0.01, 'after the climb the sliders show the values at the intensity set');
  // Over the first third, 10 seconds: frame 168 (7 s) is 0.7 of the way, where the curve is 0.784 and a straight line 0.7.
  await chooseRise(page, 'third');
  await seekFrame(page, 167);
  held(rgbOf(await canvasPixels(page)), 167, 10, 10, 'the first third, inside the climb');
  // Moved back to frame 0, a frame of the video at the start of the climb is the input unchanged.
  await seekFrame(page, 0);
  const start = compare(rgbOf(await canvasPixels(page)), readPng(pythonFrame(0)));
  assert.ok(start.max <= MAX_LEVELS, `at 0 seconds of a climb the picture is the input (${start.max})`);
  // Both lists put back to None: the frame is the render with no course.
  await chooseRise(page, 'none');
  await chooseRise(page, 'none', '#fall');
  await seekFrame(page, 72);
  held(rgbOf(await canvasPixels(page)), 72, 0, 0, 'back to none');
});

// WB-47: a profile's `comeup` slows the climb over a stretch of the slider. The same effects with {from, to, share}: at intensity 1
// and a come-up of 10 seconds, 7 seconds in the plain climb is at 0.784 and this one at about 0.65.
const STRETCH_PROFILE = { ...PROFILE, name: 'come-up-stretch', comeup: { from: 0.3, to: 0.8, share: 0.8 } };

pageTest('a profile\'s comeup: a frame inside the slowed stretch is the Python\'s render with --rise of the profile with the key, and not the frame of the profile without it; intensity 0 is the input (WB-47)', async (page) => {
  const stretchFile = path.join(folder, 'come-up-stretch.json');
  fs.writeFileSync(stretchFile, JSON.stringify(STRETCH_PROFILE));
  await chooseProfile(page, STRETCH_PROFILE, 'come-up-stretch.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadTestVideo(page);
  await chooseRise(page, 'third'); // 10 seconds of the 30, with a third of come-down
  await chooseRise(page, 'third', '#fall');
  await seekFrame(page, 167);
  const shown = rgbOf(await canvasPixels(page));
  const held = compare(shown, pythonAt(167, 10, 10, COURSE, 167 / FPS, stretchFile));
  console.log(`# a frame inside a comeup's stretch: largest ${held.max} levels, mean ${held.mean.toFixed(4)}`);
  assert.ok(held.max <= MAX_LEVELS && held.mean < MEAN_LEVELS, `frame 167 largest ${held.max} at ${JSON.stringify(held.at)}, mean ${held.mean}`);
  const without = compare(shown, pythonAt(167, 10, 10));
  assert.ok(without.max > MAX_LEVELS, `the frame is not the one of the profile without the key (${without.max}), so the check can tell them apart`);
  // Intensity 0 with a course and a comeup is the input.
  const count = await draws(page);
  await setSlider(page, '#intensity', 0);
  await drawnAfter(page, count);
  const zero = compare(rgbOf(await canvasPixels(page)), readPng(pythonFrame(167)));
  assert.ok(zero.max <= MAX_LEVELS, `at intensity 0 the picture is the input (${zero.max})`);
});

pageTest('the course runs over three loops of the test video: late in loop 1 it is on the climb, in loop 2 at the intensity set, late in loop 3 near 0; a move stays in its loop; the number beside Intensity shows the frame\'s own', async (page) => {
  await chooseProfile(page, PROFILE, 'come-up-test.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadTestVideo(page);
  await chooseRise(page, 'third');
  await chooseRise(page, 'third', '#fall');
  // Loop 1, frame 216 (9 s): the climb is at s(0.9) = 0.972.
  await seekFrame(page, 216);
  let state = await courseState(page);
  assert.equal(state.lap, 0);
  assert.ok(Math.abs(state.now - 0.972) < 1e-6, `late in loop 1 the frame is on the climb: ${state.now}`);
  const late1 = compare(rgbOf(await canvasPixels(page)), pythonAt(216, 10, 10));
  assert.ok(late1.max <= MAX_LEVELS && late1.mean < MEAN_LEVELS, `late in loop 1: ${late1.max}, mean ${late1.mean}`);
  let label = await intensityLabel(page);
  assert.equal(label.seen, '0.97 of 1.00', 'the number shows the frame\'s intensity and the one set');
  assert.equal(label.told, '1.00', 'a screen reader is told the intensity set');
  assert.equal(label.hidden, 'true', 'and not the frame\'s, which changes on every frame');
  assert.equal(await page.locator('#intensity').inputValue(), '1', 'the thumb stays at the intensity set');
  // Played on into loop 2, then moved within it: the frame is at the intensity set, the render with no course.
  await playToLap(page, 1, 1);
  await seekFrame(page, 120);
  state = await courseState(page);
  assert.equal(state.lap, 1, 'a move stays in the loop the video is in');
  assert.equal(state.now, 1);
  const held2 = compare(rgbOf(await canvasPixels(page)), pythonAt(120, 0, 0, COURSE, 10 + 120 / FPS)); // at 15 s of the course: the effects go by its clock (FX-100)
  assert.ok(held2.max <= MAX_LEVELS && held2.mean < MEAN_LEVELS, `loop 2 is at the intensity set: ${held2.max}, mean ${held2.mean}`);
  label = await intensityLabel(page);
  assert.equal(label.seen, '1.00', 'while the course holds, the one number');
  // Played on into loop 3, then moved late in it: frame 230 (29.58 s of the course) is near 0.
  await playToLap(page, 2, 1);
  await seekFrame(page, 230);
  state = await courseState(page);
  assert.equal(state.lap, 2);
  assert.ok(state.now < 0.01, `late in loop 3 the frame is near 0: ${state.now}`);
  // The profile's one wave has a period of 2 seconds, so its place at 29.58 s of the course is its place at 9.58 s of the clip:
  // the Python's render of the frame at 29.58 s of a 30-second clip with the rise and the fall is this frame.
  const late3 = compare(rgbOf(await canvasPixels(page)), pythonAt(230, 10, 10, COURSE, 20 + 230 / FPS));
  assert.ok(late3.max <= MAX_LEVELS && late3.mean < MEAN_LEVELS, `late in loop 3: ${late3.max}, mean ${late3.mean}`);
  const plain3 = compare(rgbOf(await canvasPixels(page)), pythonAt(230, 0, 0));
  assert.ok(plain3.max > MAX_LEVELS, `and it is not the render at the intensity set (${plain3.max})`);
  assert.equal((await intensityLabel(page)).seen, `${state.now.toFixed(2)} of 1.00`);
  // The course starts again after loop 3.
  await playToLap(page, 0, 0.1);
  state = await courseState(page);
  assert.ok(state.seconds < 3 && state.now < 0.25, `the course starts again from nothing: ${state.now} at ${state.seconds} s`);
});

pageTest('a swell runs on through the loops of a course: in loop 2 the picture and the slider are where the swell is at the time in the course, as the sound is', async (page) => {
  // A wave of 4 seconds is at the other side of its swing after a loop of 10 seconds. Until 2026-12-22 it started again.
  const waved = structuredClone(PROFILE);
  waved.name = 'swell-test';
  waved.effects[0].params = { stops: { curve: [[0, 0], [1, -1]], waves: [{ period: 4, depth: [[0, 0], [1, 0.8]], phase: 0 }] } };
  const file = path.join(folder, 'swell-test.json');
  fs.writeFileSync(file, JSON.stringify(waved));
  await chooseProfile(page, waved, 'swell-test.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadTestVideo(page);
  await chooseRise(page, 'third');
  await chooseRise(page, 'third', '#fall'); // a course of several loops has a come-down
  await seekFrame(page, 216); // a second before the loop, so that a slow machine has little to play
  await playToLap(page, 1, 1);
  await seekFrame(page, 72); // 3 s of the clip and 13 s of the course: past the climb, before the fall
  const state = await courseState(page);
  assert.deepEqual([state.lap, state.now], [1, 1]);
  const at = (seconds) => -1 + 0.8 * Math.sin((2 * Math.PI * seconds) / 4);
  assert.ok(Math.abs(Number(await sliderText(page, 'stops')) - at(13)) < 0.01, `the slider shows ${await sliderText(page, 'stops')}: ${at(13)} at 13 s of the course, ${at(3)} at 3 s`);
  const drawn = compare(rgbOf(await canvasPixels(page)), pythonAt(72, 10, 10, COURSE, 13, file));
  assert.ok(drawn.max <= MAX_LEVELS && drawn.mean < MEAN_LEVELS, `the picture is the Python's at 13 s of the course: ${drawn.max}, mean ${drawn.mean}`);
});

pageTest('intensity 0 under a course is the input unchanged, and the lists set shares of the course', async (page) => {
  await chooseProfile(page, PROFILE, 'come-up-test.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadTestVideo(page);
  await setSlider(page, '#intensity', 0);
  await chooseRise(page, 'third');
  await chooseRise(page, 'half', '#fall');
  for (const i of [30, 120, 239]) {
    await seekFrame(page, i);
    const difference = compare(rgbOf(await canvasPixels(page)), readPng(pythonFrame(i)));
    assert.ok(difference.max <= MAX_LEVELS, `at intensity 0 frame ${i} is the input (${difference.max})`);
  }
  // A third of the 30-second course is 10 s: at 5 s (frame 120) the climb is halfway.
  await setSlider(page, '#intensity', 1);
  await page.waitForTimeout(300);
  await seekFrame(page, 120);
  assert.ok(Math.abs(Number(await sliderText(page, 'greyness')) - 0.8 * 0.5) < 0.01, `the climb is half way at half the third: greyness shows ${await sliderText(page, 'greyness')}`);
  const frame120 = compare(rgbOf(await canvasPixels(page)), pythonAt(120, 10, 15));
  assert.ok(frame120.max <= MAX_LEVELS && frame120.mean < MEAN_LEVELS, `a third of the course: ${frame120.max}`);
});

pageTest('Save video writes the course over one pass of the video: the saved file\'s frames are the Python\'s render of the frames with --rise and --fall', async (page) => {
  // A clip of the disc, one turn of 24 frames played twice, 2 seconds at 24 frames a second, made in the test browser.
  const frames = path.join(folder, 'disc');
  uv(['sensorium', 'synth', 'disc', frames]);
  const disc = readFolder(frames);
  const clip = await encodeClip(page, disc, { fps: FPS, repeat: 2 });
  await chooseProfile(page, PROFILE, 'come-up-test.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, clip, 'disc.webm');
  await chooseRise(page, 'half'); // 1 second of the 2: the saved file is one pass of the video (WB-38)
  await chooseRise(page, 'half', '#fall'); // and 1 second down at its end
  const ended = await saveAndWait(page);
  assert.equal(ended.state, 'done', ended.words);
  const file = path.join(folder, 'disc-saved.webm');
  await download(page, file);
  const saved = decodeWebm(ffmpeg, file, path.join(folder, 'disc-saved'));
  assert.equal(saved.count, 48);
  // The Python: the same 48 frames rendered at 24 a second with a rise of 1 second and a fall of 1.
  const input = path.join(folder, 'disc-twice');
  fs.mkdirSync(input, { recursive: true });
  for (let i = 0; i < 48; i++) fs.copyFileSync(path.join(frames, `${String(i % 24).padStart(4, '0')}.png`), path.join(input, `${String(i).padStart(4, '0')}.png`));
  const rendered = (name, ...extra) => {
    const out = path.join(folder, name);
    uv(['sensorium', 'render', input, '-p', profileFile, '-i', '1', '--fps', String(FPS), ...extra, '-o', out]);
    return readFolder(out);
  };
  const withCourse = rendered('python-course', '--rise', '1', '--fall', '1');
  const riseOnly = rendered('python-rise', '--rise', '1');
  const without = rendered('python-plain');
  const near = saved.rgb.map((rgb, i) => meanLevels(rgb, withCourse.rgb[i]));
  const far = saved.rgb.map((rgb, i) => meanLevels(rgb, without.rgb[i]));
  const noFall = saved.rgb.map((rgb, i) => meanLevels(rgb, riseOnly.rgb[i]));
  console.log(`# saved frames against the Python's render with --rise and --fall: worst mean ${Math.max(...near).toFixed(3)} levels; frame 2 against the plain render ${far[2].toFixed(3)}; frame 45 against the render with no fall ${noFall[45].toFixed(3)}`);
  near.forEach((mean, i) => assert.ok(mean <= 3, `saved frame ${i} is ${mean.toFixed(2)} levels off the Python's render with the course on average`));
  assert.ok(far[2] > near[2] + 2, `the start of the saved file is nearer the render with the rise (${near[2].toFixed(2)}) than the render without (${far[2].toFixed(2)}): the climb is in the file`);
  assert.ok(noFall[45] > near[45] + 2, `the end of the saved file is nearer the render with the fall (${near[45].toFixed(2)}) than the render with none (${noFall[45].toFixed(2)}): the come-down is in the file`);
});

pageTest('Tune\'s names mark the part in view when the visitor scrolls, at a phone\'s width', async (page) => {
  // At a phone's width the mark stayed on the name last pressed as the visitor scrolled (the owner's phone, 2026-12-04). Since
  // WB-71 the row of names stays under the held picture, and a part that is scrolled to stops under the two. A profile with a sound list makes Sound tall enough to reach the top.
  // The screen is 560 high: since "Save picture" and "Save video" left Tune for the main row, the parts under Sound fit on a
  // screen of 844, where bringing Sound to the top is the end of the page and the last part takes the mark.
  await page.setViewportSize({ width: 390, height: 560 });
  await page.locator('#profile-list').selectOption('deliriants-draft');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await page.waitForTimeout(500);
  const marked = () => page.evaluate(() => [...document.querySelectorAll('#tune .tabs button')].filter((b) => b.getAttribute('aria-current') === 'true').map((b) => b.dataset.part));
  /** The mark comes a frame or more after the scroll. */
  const comes = (part) => page.waitForFunction((name) => { const on = [...document.querySelectorAll('#tune .tabs button')].filter((b) => b.getAttribute('aria-current') === 'true'); return on.length === 1 && on[0].dataset.part === name; }, part);
  const scrollTo = async (id, block = 'start') => {
    await page.evaluate(([part, where]) => document.getElementById(part).scrollIntoView({ block: where }), [id, block]);
    await page.waitForTimeout(300);
  };
  await comes('tune-effects');
  assert.deepEqual(await marked(), ['tune-effects']);
  await scrollTo('tune-sound');
  const { top, row, held } = await page.evaluate(() => {
    const box = (selector) => document.querySelector(selector).getBoundingClientRect();
    return { top: box('#tune-sound').top, row: box('#tune .tabs'), held: box('#output').bottom };
  });
  assert.ok(Math.abs(row.top - held) < 2 && top >= row.bottom - 1 && top < row.bottom + 10, `Sound stopped under the row of names (${top}), and the row under the held picture (${row.top} to ${row.bottom}, ${held}), so the check below means something`);
  await comes('tune-sound');
  assert.deepEqual(await marked(), ['tune-sound'], 'a scroll to Sound marks Sound');
  await page.evaluate(() => window.scrollTo(0, document.scrollingElement.scrollHeight));
  await page.waitForTimeout(300);
  await comes('tune-save');
  assert.deepEqual(await marked(), ['tune-save'], 'at the end of the page the last part is marked');
  await scrollTo('tune-effects');
  await comes('tune-effects');
  assert.deepEqual(await marked(), ['tune-effects'], 'back at the top, Effects');
  // A press of a name marks it, and its own scroll does not take the mark away; the visitor's scroll after it does.
  await page.locator('#tune .tabs button[data-part="tune-playback"]').click();
  await page.waitForTimeout(1500);
  assert.deepEqual(await marked(), ['tune-playback'], 'the name pressed stays marked through its own scroll');
  await scrollTo('tune-effects');
  await comes('tune-effects');
  assert.deepEqual(await marked(), ['tune-effects'], 'the visitor scrolled back up: the mark follows');
});
