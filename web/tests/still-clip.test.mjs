// WB-66: a picture the visitor chooses is a clip of that one picture (lib/still-clip.js), so what a profile moves with time moves
// over a photo too. This file proves, on small synthetic pictures: with a first visit's settings a chosen photo plays with no
// press, drawn at the intensity set, and has none of what a video's length gives (the course's lists, the position, the time,
// "Save video") and no line that calls it a video; at intensity 0 it is on the canvas exactly, whatever its second; paused, it
// stands; where reduced motion is asked for it waits for Play; nothing moves behind the flash notice; Left and Right move its
// second, with no top; the flash guard acts on it; "Save picture" draws it whole, larger than it plays; where the device cannot
// draw it so large, a line says so and the next size down is chosen; after the camera it comes back; one clip runs at a time; and
// it is made smaller once for a size, with a count of frames that a seek does not move.
// Broken to prove it (2026-12-24): `playStill` made to do nothing fails the first test, and `grab` handing back a copy with one
// level added to its first byte fails the second. docs/work-orders/WB-66-a-chosen-photo-moves.md.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve, openPage, readPng, tempFolder, useOwn, uv, BROWSER_FLAGS } from './support.mjs';
import { choosePicture, draws, drawnAfter, messageOf, openAndWait, registerFlasher, setSlider } from './uitools.mjs';
import { canvasPixels } from './videotools.mjs';
import { compare, rgbaToRgb, samePixels } from './pagetools.mjs';

let site;
let browser;
let folder;
let small; // 320 by 240, within every size a photo is drawn at
let large; // 1600 by 1200, over Auto's 1280

/** A synthetic picture: two slopes of colour under a fine pattern, so that a pixel out of place or a level off shows. */
function makePicture(name, width, height) {
  const file = path.join(folder, `${name}.png`);
  uv(['python', '-c', `import numpy as np
from PIL import Image
y, x = np.mgrid[0:${height}, 0:${width}]
a = np.stack([x * 255 // ${width - 1}, y * 255 // ${height - 1}, (x * 7 + y * 13) % 256], -1)
a[${height >> 2}:${height >> 1}, ${width >> 2}:${width >> 1}] = (230, 220, 180)
Image.fromarray(a.astype('uint8')).save(${JSON.stringify(file)})`]);
  return file;
}

before(async () => {
  folder = tempFolder('still-clip');
  site = await serve();
  browser = await chromium.launch({ args: [...BROWSER_FLAGS, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  small = makePicture('small', 320, 240);
  large = makePicture('large', 1600, 1200);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** Keeps the photos the page watches and has not let go of in `window.__stills`, the newest last. The module is the page's own. */
const noteStills = (page) => page.evaluate(async () => {
  const { StillClip } = await import('./lib/still-clip.js');
  window.__stills = [];
  const { watch, dispose } = StillClip.prototype;
  StillClip.prototype.watch = function (callback) { window.__stills.push(this); return watch.call(this, callback); };
  StillClip.prototype.dispose = function () { window.__stills = window.__stills.filter((clip) => clip !== this); return dispose.call(this); };
});

/** A test on a page of its own, in the page's own first settings (no course remembered), with nothing in the console at its end. */
function pageTest(name, body, { opener = openAndWait, reduced = false, ...options } = {}) {
  test(name, { timeout: 180000 }, async () => {
    const init = reduced ? () => {
      const real = window.matchMedia.bind(window);
      window.matchMedia = (query) => (/prefers-reduced-motion/.test(query) ? { matches: true, addEventListener() {}, removeEventListener() {} } : real(query));
    } : null;
    const opened = opener === openAndWait
      ? await openAndWait(browser, site, openPage, { course: null, init, ...options })
      : await opener(browser, site, { course: null, init, ...options });
    try {
      await opened.page.waitForFunction(() => document.getElementById('status').dataset.state === 'ready');
      await noteStills(opened.page);
      await body(opened.page);
      assert.deepEqual(opened.problems, [], 'nothing in the console');
    } finally {
      await opened.page.close();
    }
  });
}

/** Chooses a photo and waits until it is the one on show and has been drawn. */
async function choose(page, file, count = 1) {
  await page.evaluate(() => { window.__before = window.__stills.at(-1) ?? null; });
  const drawn = await draws(page);
  await choosePicture(page, file);
  await page.waitForFunction(() => window.__stills.length && window.__stills.at(-1) !== window.__before, null, { timeout: 20000 });
  await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) >= n, drawn + count, { timeout: 60000 });
}

const seconds = (page) => page.evaluate(() => window.sensorium.shownSeconds());
const clips = (page) => page.evaluate(() => window.__stills.length);
const playWords = (page) => page.locator('#play .words').evaluate((e) => e.textContent);
const playsPast = (page, at) => page.waitForFunction((s) => window.sensorium.shownSeconds() > s, at, { timeout: 60000 });
const pictureOf = async (page) => { const got = await canvasPixels(page); return { width: got.width, height: got.height, rgb: rgbaToRgb(got.rgba) }; };

/** Moves the photo to `at` seconds and waits until that second is drawn. */
async function moveTo(page, at) {
  const count = await draws(page);
  await page.evaluate((s) => window.__stills.at(-1).seek(s), at);
  await page.waitForFunction((s) => window.sensorium.shownSeconds() === s, at);
  await drawnAfter(page, count);
}

/** Presses "Save picture" and gives the file's name and pixels. */
async function save(page) {
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.locator('#save').click()]);
  const file = path.join(folder, `saved-${Math.random().toString(36).slice(2)}.png`);
  await download.saveAs(file);
  return { name: download.suggestedFilename(), ...readPng(file) };
}

pageTest('with a first visit\'s settings a chosen photo moves with no press, at the intensity set, with no course, position, time or "Save video"', async (page) => {
  await page.locator('#profile-list').selectOption('psilocybin-draft');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await choose(page, small);
  const first = await canvasPixels(page);
  const from = await seconds(page);
  await playsPast(page, from + 2);
  const later = await canvasPixels(page);
  assert.notEqual(later.hash, first.hash, 'the canvas has changed over two seconds');
  assert.equal(await playWords(page), 'Pause');
  assert.equal(await page.locator('#play').isVisible(), true);
  const course = await page.evaluate(() => window.sensorium.courseState());
  assert.equal(course.now, 1, 'drawn at the intensity set from its first second');
  assert.deepEqual([course.span, course.loops], [{ rise: 0, fall: 0, length: 0 }, 1]);
  for (const id of ['rise-group', 'fall-group', 'intensity-now', 'position', 'time', 'save-video', 'save-video-note', 'preview-note', 'test-video-note', 'video-flash-note']) {
    assert.equal(await page.locator(`#${id}`).isVisible(), false, `#${id} is hidden`);
  }
  assert.equal(await page.locator('#draw-size').isVisible(), true, '"Drawn at" is offered, as for a chosen video');
  assert.equal(await page.locator('#draw-size').getAttribute('aria-label'), 'The size the photo is drawn at');
  assert.doesNotMatch(await page.locator('#output').innerText(), /video/i, 'no line at the picture calls it a video');
  assert.equal((await page.evaluate(() => window.sensorium.soundState())).state, 'none', 'and it has no sound');
  // A scene's button opens the scene as it does after a picture: paused.
  await useOwn(page, '#test-video');
  await page.locator('#test-video-note').waitFor({ state: 'visible' });
  assert.equal(await playWords(page), 'Play');
  assert.equal(await clips(page), 0, 'the photo was let go of');
  assert.equal(await page.locator('#position').isVisible(), true);
  assert.equal(await page.locator('#rise-group').isVisible(), true);
});

pageTest('at intensity 0 a photo within the drawing size is on the canvas exactly, playing and at seconds 0, 1 and 2', async (page) => {
  const wanted = readPng(small);
  await page.locator('#profile-list').selectOption('psilocybin-draft');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 0);
  await choose(page, small, 3);
  samePixels(await pictureOf(page), wanted, 'while it plays');
  await page.locator('#play').click();
  for (const at of [0, 1, 2]) {
    await moveTo(page, at);
    samePixels(await pictureOf(page), wanted, `at second ${at}`);
  }
});

pageTest('paused, it stands at the second it was paused on; Left and Right move that second by 5, not below 0 and with no top', async (page) => {
  await page.locator('#profile-list').selectOption('psilocybin-draft');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await choose(page, small);
  await playsPast(page, 0.5);
  await page.locator('#play').click();
  assert.equal(await playWords(page), 'Play');
  await draws(page);
  const at = await seconds(page);
  const first = await canvasPixels(page);
  await page.waitForTimeout(1000);
  assert.equal(await seconds(page), at);
  assert.equal((await canvasPixels(page)).hash, first.hash, 'the same bytes a second later');
  await page.locator('body').click({ position: { x: 1, y: 1 } });
  const press = async (key, wanted) => {
    const count = await draws(page);
    await page.keyboard.press(key);
    await page.waitForFunction((s) => Math.abs(window.sensorium.shownSeconds() - s) < 1e-6, wanted, { timeout: 5000 });
    await drawnAfter(page, count);
  };
  for (let i = 1; i <= 3; i++) await press('ArrowRight', at + 5 * i);
  assert.notEqual((await canvasPixels(page)).hash, first.hash, 'another second is another picture');
  for (let now = at + 10; now > 0; now -= 5) await press('ArrowLeft', now);
  await press('ArrowLeft', 0);
  await page.keyboard.press('Space');
  await playsPast(page, 0.2);
});

pageTest('where reduced motion is asked for a photo waits at second 0, drawn, for a press of Play', async (page) => {
  await page.locator('#profile-list').selectOption('psilocybin-draft');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await choose(page, small);
  const first = await canvasPixels(page);
  await page.waitForTimeout(1000);
  assert.equal(await seconds(page), 0);
  assert.equal((await canvasPixels(page)).hash, first.hash);
  assert.equal(await playWords(page), 'Play');
  await page.locator('#play').click();
  await playsPast(page, 0.5);
  assert.notEqual((await canvasPixels(page)).hash, first.hash, 'and moves after it');
}, { reduced: true });

pageTest('behind the flash notice a chosen photo is shown as it is and does not move, and the answer plays it', async (page) => {
  await page.evaluate(() => { document.getElementById('own-open').click(); });
  await choosePicture(page, small);
  await page.waitForFunction(() => window.__stills.length === 1 && document.getElementById('picture').width === 320);
  await page.waitForTimeout(1000);
  assert.equal(await seconds(page), 0);
  samePixels(await pictureOf(page), readPng(small), 'the photo with no effect');
  assert.equal(await page.locator('#picture').getAttribute('data-draws'), null, 'nothing was drawn through an effect');
  await page.locator('#flash-reduce').click();
  await playsPast(page, 0.2);
  assert.equal(await playWords(page), 'Pause');
}, { opener: openPage, flashing: null });

pageTest('in "Reduce flashing" the guard acts on a photo under an effect that flashes: data-damp falls below 1 and the note shows', async (page) => {
  await registerFlasher(page);
  await page.locator('#effect-list').selectOption('test-flash');
  await page.locator('#flash-gate').waitFor({ state: 'visible' });
  await page.locator('#flash-ok').check();
  await choose(page, small);
  assert.equal(await page.locator('#picture').getAttribute('data-damp'), '1');
  // Its strength goes from none to all and back 4 times a second, and the photo's own frames draw it.
  await page.evaluate(() => {
    const slider = document.getElementById('param-0-depth');
    setInterval(() => { slider.value = slider.value === '0' ? '1' : '0'; slider.dispatchEvent(new Event('input', { bubbles: true })); }, 125);
  });
  await page.waitForFunction(() => Number(document.getElementById('picture').dataset.damp) < 1 && !document.getElementById('guard-note').hidden, null, { timeout: 60000 });
  assert.equal(await page.locator('#guard-note').isVisible(), true);
  assert.equal(await page.locator('#video-flash-note').isVisible(), false, 'the photo itself does not flash');
});

pageTest('"Save picture" draws a photo larger than it plays whole: at intensity 0 the photo exactly, with the original beside it if asked; the canvas goes back to the drawing size and plays on', async (page) => {
  const wanted = readPng(large);
  await page.locator('#profile-list').selectOption('psilocybin-draft');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 0);
  await choose(page, large);
  const size = () => page.evaluate(() => { const c = document.getElementById('picture'); return [c.width, c.height]; });
  assert.ok(Math.max(...await size()) <= 1280, 'played within Auto\'s first size');
  await page.locator('#draw-size').selectOption('1280'); // Auto may step down on a slow runner
  await page.waitForFunction(() => document.getElementById('picture').width === 1280);
  assert.deepEqual(await page.locator('#save-size option').allTextContents(), ['Full size', '1080 pixels high', '720 pixels high', '480 pixels high', '360 pixels high']);
  const plain = await save(page);
  assert.equal(plain.name, 'sensorium.png');
  samePixels(plain, wanted, 'the file is the photo');
  assert.deepEqual(await size(), [1280, 960]);
  await playsPast(page, (await seconds(page)) + 0.2);
  // With an effect: another picture, of the photo's own size, beside the whole photo.
  await page.locator('#play').click();
  await page.locator('#profile-list').selectOption('');
  await page.locator('#effect-list').selectOption('colour-enhancement');
  const count = await draws(page);
  await setSlider(page, '#param-0-vividness', 0.8);
  await drawnAfter(page, count);
  await page.locator('#save-beside').check();
  const beside = await save(page);
  assert.deepEqual([beside.width, beside.height], [3200, 1200]);
  const half = (left) => {
    const rgb = new Uint8Array(1600 * 1200 * 3);
    for (let y = 0; y < 1200; y++) rgb.set(beside.rgb.subarray((y * 3200 + left) * 3, (y * 3200 + left + 1600) * 3), y * 1600 * 3);
    return { width: 1600, height: 1200, rgb };
  };
  samePixels(half(0), wanted, 'the left half is the whole photo');
  assert.ok(compare(half(1600), wanted).max > 10, 'the right half is drawn through the effect');
});

pageTest('where the device cannot draw the photo so large, "Save picture" and "Drawn at" say so and name the next size down, which is then drawn', async (page) => {
  await page.evaluate(() => {
    const read = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (name) { return name === this.MAX_TEXTURE_SIZE ? 1400 : read.call(this, name); };
  });
  await choose(page, large);
  await page.locator('#save').click();
  await page.locator('#message').waitFor({ state: 'visible' });
  // 1080 high would be 1440 wide, which this device cannot draw either.
  assert.equal(await messageOf(page), 'This device cannot draw this photo at 1600 by 1200. The next size down, 720 pixels high, is chosen now: press "Save picture" again.');
  assert.deepEqual(await page.locator('#save-size option').allTextContents(), ['720 pixels high', '480 pixels high', '360 pixels high']);
  assert.equal(await page.locator('#save-size').inputValue(), '720');
  const saved = await save(page);
  assert.deepEqual([saved.width, saved.height], [960, 720]);
  await page.locator('#draw-size').selectOption('0');
  await page.waitForFunction(() => /Drawn at/.test(document.getElementById('message').textContent));
  assert.equal(await messageOf(page), 'This device cannot draw this photo at 1600 by 1200. Choose 1280 under Tune, "Drawn at".');
  await page.locator('#draw-size').selectOption('1280');
  await page.locator('#message').waitFor({ state: 'hidden' });
});

pageTest('after the camera is stopped the photo is back from its start, playing; a photo chosen while another plays leaves one clip running', async (page) => {
  await choose(page, small);
  await playsPast(page, 1);
  await useOwn(page, '#camera');
  await page.waitForFunction(() => window.sensorium.cameraState().on, null, { timeout: 20000 });
  assert.equal(await clips(page), 0);
  const count = await draws(page);
  await useOwn(page, '#camera');
  await page.waitForFunction(() => window.__stills.length === 1, null, { timeout: 20000 });
  assert.ok((await page.evaluate(() => window.__stills[0].start)) === 0, 'its clock started from second 0');
  await drawnAfter(page, count);
  await playsPast(page, 0.2);
  assert.deepEqual(await page.evaluate(() => { const c = document.getElementById('picture'); return [c.width, c.height]; }), [320, 240]);
  await choose(page, large);
  assert.equal(await clips(page), 1, 'one clip');
  await playsPast(page, 0.2);
});

pageTest('the clip makes the photo smaller once for a size, and counts the frames of its clock, 24 a second, without the frames a seek passes', async (page) => {
  const got = await page.evaluate(async () => {
    const { StillClip } = await import('./lib/still-clip.js');
    const clip = new StillClip(new ImageData(400, 300));
    clip.limit(200);
    const once = clip.grab() === clip.grab();
    const size = [clip.grab().width, clip.grab().height];
    const calls = [];
    const stop = clip.watch((count) => calls.push({ count, time: clip.frameTime, at: performance.now() }));
    const until = (test) => new Promise((resolve) => { const look = () => (test() ? resolve() : setTimeout(look, 5)); look(); });
    await clip.play();
    await until(() => clip.time >= 0.5);
    const before = calls.at(-1);
    await clip.seek(1000);
    await until(() => clip.time >= 1000.5);
    const after = calls.at(-1);
    clip.pause();
    const paused = clip.time;
    await clip.seek(-3);
    const low = clip.time;
    stop();
    clip.dispose();
    return { once, size, before, after, paused, low, first: calls[0] };
  });
  assert.equal(got.once, true, 'the same pixels each time');
  assert.deepEqual(got.size, [200, 150]);
  assert.equal(got.first.count, 0);
  assert.equal(got.before.count, Math.round(got.before.time * 24));
  const played = ((got.after.at - got.before.at) / 1000) * 24;
  assert.ok(Math.abs(got.after.count - got.before.count - played) <= 3, `${got.after.count - got.before.count} frames counted over a play of ${played.toFixed(1)}`);
  assert.equal(got.low, 0);
});
