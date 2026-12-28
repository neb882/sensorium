// WB-66: a picture the visitor chooses is a clip of that one picture (lib/still-clip.js), so what a profile moves with time moves
// over a photo too. This file proves, on small synthetic pictures: with a first visit's settings a chosen photo plays with no
// press, drawn at the intensity set, and has none of what a video's length gives (the course's lists, the position, the time,
// the note on saving a video) and no line that calls it a video ("Save video" offers a 10-second one of it: `save-share.test.mjs`); at intensity 0 it is on the canvas exactly, whatever its second; paused, it
// stands; where reduced motion is asked for it waits for Play; nothing moves behind the flash notice; Left and Right move its
// second, with no top; the flash guard acts on it; "Save picture" draws it whole, larger than it plays; where the device cannot
// draw it so large, a line says so and the next size down is chosen; after the camera it comes back; one clip runs at a time; and
// it is made smaller once for a size, with a count of frames that a seek does not move. From a review: a photo that waits for its
// first Play is the picture drawn alone; the saved picture is the one on show (its second, its version, a blink, closed eyes) at the
// size chosen, and leaves the canvas alone; a texture, a memory error, a read-back or graphics that fail are each said in a line, and
// no empty file is saved; Auto takes no slow save for a slow play.
// From WB-70: a photo that Auto made smaller is drawn larger half a second after it is paused, by itself and softened as the guard left
// it, not while Compare or "Eyes closed" is held, not at a size chosen by hand, and once only where the device cannot; "Save picture"
// says so in a line, has a frame painted and then draws, gives one file however often it is pressed, and says where a file cannot be
// written; and what WB-66's review broke with no test failing. docs/reports/WB-70.md lists each break and the test that caught it.
// Broken to prove it (2026-12-24): `playStill` made to do nothing fails the first test, and `grab` handing back a copy with one
// level added to its first byte fails the second. The breaks of the later tests are listed in docs/reports/WB-66.md. docs/work-orders/WB-66-a-chosen-photo-moves.md.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve, openPage, readPng, tempFolder, pressControl, useOwn, uv, ONE_STEP, BROWSER_FLAGS } from './support.mjs';
import { choosePicture, chooseProfile, draws, drawnAfter, messageOf, openAndWait, registerFlasher, setSlider } from './uitools.mjs';
import { canvasPixels } from './videotools.mjs';
import { compare, rgbaToRgb, samePixels, sceneShown } from './pagetools.mjs';

let site;
let browser;
let folder;
let small; // 320 by 240, within every size a photo is drawn at
let middle; // 500 by 375, just over Auto's last size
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
  middle = makePicture('middle', 500, 375);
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
      ? await openAndWait(browser, site, openPage, { course: 'third', init, ...options })
      : await opener(browser, site, { course: 'third', init, ...options });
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
  await page.waitForFunction(() => window.__stills.length && window.__stills.at(-1) !== window.__before);
  await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) >= n, drawn + count, { timeout: 60000 });
}

const seconds = (page) => page.evaluate(() => window.sensorium.shownSeconds());
const clips = (page) => page.evaluate(() => window.__stills.length);
const playWords = (page) => page.locator('#play .words').evaluate((e) => e.textContent);
const playsPast = (page, at) => page.waitForFunction((s) => window.sensorium.shownSeconds() > s, at, { timeout: 60000 });
const pictureOf = async (page) => { const got = await canvasPixels(page); return { width: got.width, height: got.height, rgb: rgbaToRgb(got.rgba) }; };

/**
 * Presses Pause from inside the page. [While a heavy draft plays, drawn in software, a press from outside can wait past its limit on a
 * loaded runner.]
 */
const pauseNow = async (page) => {
  await page.evaluate(() => document.getElementById('play').click());
  assert.equal(await playWords(page), 'Play');
};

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

pageTest('with a first visit\'s settings a chosen photo moves with no press, at the intensity set, with no course, position, time or note on a video, and is offered as a 10-second video', async (page) => {
  await page.locator('#profile-list').selectOption('psilocybin-draft');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await choose(page, small);
  const first = await canvasPixels(page);
  const from = await seconds(page);
  await playsPast(page, from + 2);
  const later = await canvasPixels(page);
  assert.notEqual(later.hash, first.hash, 'the canvas has changed over two seconds');
  // Read in one turn of the page, since each question waits for a drawing of the draft at 1. Asked one by one, they brought the test to
  // 109 of its 180 seconds on CI's slowest machine.
  const hidden = ['rise-group', 'fall-group', 'intensity-now', 'position', 'time', 'save-video-note', 'preview-note', 'test-video-note', 'video-flash-note'];
  const now = await page.evaluate((ids) => {
    const seen = (id) => { const element = document.getElementById(id); const box = element.getBoundingClientRect(); return box.width > 0 && box.height > 0 && getComputedStyle(element).visibility === 'visible'; };
    return {
      play: document.querySelector('#play .words').textContent,
      save: document.getElementById('save-video').hidden ? null : document.getElementById('save-video').textContent,
      shown: ['play', 'draw-size', ...ids].filter(seen),
      course: window.sensorium.courseState(),
      size: document.getElementById('draw-size').getAttribute('aria-label'),
      output: document.getElementById('output').innerText,
      sound: window.sensorium.soundState().state,
    };
  }, hidden);
  assert.equal(now.play, 'Pause');
  assert.deepEqual(now.shown, ['play', 'draw-size'], 'Play and "Drawn at" are offered, as for a chosen video, and nothing of a course, a position, a time or a video\'s note');
  assert.equal(now.save, 'Save a 10-second video', 'under "Save"');
  assert.equal(now.course.now, 1, 'drawn at the intensity set from its first second');
  assert.deepEqual([now.course.span, now.course.loops], [{ rise: 0, fall: 0, length: 0 }, 1]);
  assert.equal(now.size, 'The size the photo is drawn at');
  assert.doesNotMatch(now.output, /video/i, 'no line at the picture calls it a video');
  assert.equal(now.sound, 'none', 'and it has no sound');
  // A scene's button opens the scene as it does after a picture: paused. At intensity 0, where a frame costs little: with the draft at 1
  // drawn in software the press waited past its 15 seconds on CI's runner (run 51485184782, 2026-12-24).
  await setSlider(page, '#intensity', 0);
  await useOwn(page, '#test-video');
  await sceneShown(page);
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
  await pauseNow(page);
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
    await page.waitForFunction((s) => Math.abs(window.sensorium.shownSeconds() - s) < 1e-6, wanted);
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
  await page.waitForFunction(() => window.sensorium.cameraState().on);
  assert.equal(await clips(page), 0);
  const count = await draws(page);
  await useOwn(page, '#camera');
  await page.waitForFunction(() => window.__stills.length === 1);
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
    const upright = new StillClip(new ImageData(300, 400));   // most photos off a phone are upright
    upright.limit(200);
    const tall = [upright.grab().width, upright.grab().height];
    upright.dispose();
    const calls = [];
    const stop = clip.watch((count) => calls.push({ count, time: clip.frameTime, at: performance.now() }));
    const until = (test) => new Promise((resolve) => { const look = () => (test() ? resolve() : setTimeout(look, 5)); look(); });
    await until(() => calls.length); // the first frame is told before the clock runs: told 42 ms into the play it would be frame 1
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
    return { once, size, tall, before, after, paused, low, first: calls[0] };
  });
  assert.equal(got.once, true, 'the same pixels each time');
  assert.deepEqual(got.tall, [150, 200], 'the cap is on the longer side of an upright photo too');
  assert.deepEqual(got.size, [200, 150]);
  assert.equal(got.first.count, 0);
  assert.equal(got.before.count, Math.round(got.before.time * 24));
  const played = ((got.after.at - got.before.at) / 1000) * 24;
  assert.ok(Math.abs(got.after.count - got.before.count - played) <= 3, `${got.after.count - got.before.count} frames counted over a play of ${played.toFixed(1)}`);
  assert.equal(got.low, 0);
});

// ---- round 2: what a review of the page found ----

const DRAFTS = ['psilocybin-draft', 'lsd-draft', 'dmt-draft', 'deliriants-draft', 'ketamine-draft'];

pageTest('a photo that waits for Play is the picture drawn alone, under every draft at 0.5, on the canvas and in "Save picture"', async (page) => {
  await choose(page, small);
  await page.evaluate(async (base64) => {
    const { decodePicture } = await import('./lib/image.js');
    window.__photo = await decodePicture(new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], { type: 'image/png' }));
  }, fs.readFileSync(small).toString('base64'));
  for (const name of DRAFTS) {
    const count = await draws(page);
    await page.locator('#profile-list').selectOption(name);
    await page.waitForFunction((n) => document.getElementById('app') && document.querySelector('#substances [aria-pressed="true"]')?.dataset.profile === n, name);
    await setSlider(page, '#intensity', 0.5);
    await drawnAfter(page, count);
    await page.waitForTimeout(100);
    await draws(page);
    const shown = await pictureOf(page);
    const alone = await page.evaluate(async (n) => {
      const data = await (await fetch(`profiles/${n}.json`)).json();
      return Array.from((await window.sensorium.render(window.__photo, data, 0.5, {}, { allowFlicker: true })).data);
    }, name);
    samePixels(shown, { width: 320, height: 240, rgb: rgbaToRgb(Uint8Array.from(alone)) }, `${name}: the waiting photo is the picture drawn alone`);
    assert.equal(await seconds(page), 0);
    if (name === 'ketamine-draft') samePixels(await save(page), { width: 320, height: 240, rgb: rgbaToRgb(Uint8Array.from(alone)) }, 'and so is the file');
  }
}, { reduced: true });

/** Turns one effect on, so that the graphics card has something to draw. */
async function pickEffect(page) {
  await page.locator('#effect-list').selectOption('colour-enhancement');
  await setSlider(page, '#param-0-vividness', 0.8);
}

/** Holds the page's clock where it is, so that what is behind the eyelids stands still between the canvas and the file. */
const holdClock = (page) => page.evaluate(() => { const now = performance.now(); performance.now = () => now; });

pageTest('"Save picture" gives the picture on show: at the second on show, in the version on show, in a blink, and with the eyes closed; the canvas is as it was', async (page) => {
  // The ketamine draft blinks, and it has no settle, which a saved picture leaves out. Version 5 is chosen, by a link: one the visit opened on
  // would go with the photo, which brings its own (WB-75).
  await page.evaluate(() => { location.hash = '#p=ketamine-draft&i=0.7&v=5'; });
  await page.waitForFunction(() => document.getElementById('app').dataset.link === 'applied');
  await choose(page, small);
  await pauseNow(page);
  const pictures = [];
  const check = async (what) => {
    const before = await pictureOf(page);
    const file = await save(page);
    assert.equal(file.name, 'sensorium-v5.png');
    const { max } = compare(file, before);
    assert.ok(max <= 1, `${what}: the file is within 1 level of the canvas (largest ${max})`);
    samePixels(await pictureOf(page), before, `${what}: the canvas is as it was`);
    pictures.push(file);
  };
  // From a later second: a move back starts the session afresh. [Paused on its first frame by a slow runner, the photo went forward to this one, and
  // `frame-rate-suppression` held the first on the canvas, which a file does not (run 51648897333).]
  // And not from the second it was paused at, where a move draws nothing: a slow runner paused it at 1 (run 51985546414).
  await moveTo(page, (await seconds(page)) === 1 ? 2 : 1);
  await moveTo(page, 1 / 24); // the first blink's lids have only begun to open
  await check('in a blink');
  await moveTo(page, 9);
  await check('at second 9');
  await pressControl(page, '#closed-eyes');
  await page.waitForTimeout(1500);
  await holdClock(page);
  await drawnAfter(page, await draws(page));
  await check('with the eyes closed');
  assert.ok(compare(pictures[0], pictures[1]).max > 20 && compare(pictures[1], pictures[2]).max > 20, 'and they are three pictures');
});

pageTest('a size chosen in the Save panel is the size the photo is drawn at: no texture is larger; the canvas is left alone', async (page) => {
  await pickEffect(page);
  await choose(page, large);
  // A size chosen by hand: where Auto has stepped down on a slow runner, a paused photo is drawn sharp half a second later (WB-70), which
  // came between the two readings below (run 51747540674).
  await page.locator('#draw-size').selectOption('1280');
  await becomes(page, 1280);
  await page.locator('#play').click();
  await draws(page);
  const before = await pictureOf(page);
  assert.deepEqual([(await save(page)).width, (await pictureOf(page)).width], [1600, before.width], 'a save larger than the canvas leaves its size alone');
  samePixels(await pictureOf(page), before, 'and its pixels');
  await page.locator('#save-size').selectOption('360');
  await page.evaluate(() => {
    const make = WebGL2RenderingContext.prototype.texStorage2D;
    window.__side = 0;
    WebGL2RenderingContext.prototype.texStorage2D = function (target, levels, format, width, height) { window.__side = Math.max(window.__side, width, height); return make.call(this, target, levels, format, width, height); };
  });
  const file = await save(page);
  assert.deepEqual([file.width, file.height], [480, 360]);
  assert.equal(await page.evaluate(() => window.__side), 480);
});

for (const [how, refuse] of Object.entries({
  'a texture that is not made': () => {
    const make = WebGL2RenderingContext.prototype.texStorage2D;
    WebGL2RenderingContext.prototype.texStorage2D = function (target, levels, format, width, height) { if (width <= 1400) make.call(this, target, levels, format, width, height); };
  },
  'an error of memory that nothing else tells of': () => {
    const { texStorage2D, getError } = WebGL2RenderingContext.prototype;
    let over = false;
    WebGL2RenderingContext.prototype.texStorage2D = function (...args) { if (args[3] > 1400) over = true; return texStorage2D.apply(this, args); };
    WebGL2RenderingContext.prototype.getError = function () { if (over) { over = false; return this.OUT_OF_MEMORY; } return getError.call(this); };
  },
  'a read-back there is no memory for': () => {
    const read = WebGL2RenderingContext.prototype.readPixels;
    WebGL2RenderingContext.prototype.readPixels = function (...args) { if (args[2] > 1400) throw new RangeError('Array buffer allocation failed'); return read.apply(this, args); };
  },
})) {
  pageTest(`${how}: "Save picture" says that the device cannot draw the photo so large and chooses the next size down; the line and the size go with a save that works and with the next photo`, async (page) => {
    await pickEffect(page);
    await page.evaluate(refuse);
    await choose(page, large);
    const refused = async () => {
      await page.locator('#save').click();
      await page.waitForFunction(() => !document.getElementById('message').hidden);
    };
    await refused();
    // 1080 high is 1440 wide, which is within the device's largest texture: the next size down is tried in its turn.
    if (/1080 pixels high/.test(await messageOf(page))) await page.locator('#save').click();
    await page.waitForFunction(() => /720 pixels high/.test(document.getElementById('message').textContent));
    assert.equal(await page.locator('#save-size').inputValue(), '720');
    assert.doesNotMatch(await messageOf(page), /null/);
    const file = await save(page);
    assert.deepEqual([file.width, file.height], [960, 720]);
    assert.equal(await messageOf(page), '', 'a save that works takes the line away');
    await choose(page, large);
    assert.equal(await page.locator('#save-size').inputValue(), '0', 'another photo is offered its own size again');
    await refused();
    await choose(page, small);
    assert.equal(await messageOf(page), '', 'another photo takes the line away');
  });
}

pageTest('graphics lost while the picture is read back: nothing is saved, and the line says so and to choose a smaller size', async (page) => {
  await pickEffect(page);
  await choose(page, large);
  await page.evaluate(() => {
    const read = WebGL2RenderingContext.prototype.readPixels;
    WebGL2RenderingContext.prototype.readPixels = function (...args) {
      if (args[2] === 1600) this.getExtension('WEBGL_lose_context').loseContext();
      return read.apply(this, args);
    };
  });
  let downloads = 0;
  page.on('download', () => { downloads += 1; });
  await page.locator('#save').click();
  await page.waitForFunction(() => !document.getElementById('message').hidden);
  const words = 'The picture was not saved, because this device took the graphics back. Choose a smaller size and save again.';
  assert.equal(await messageOf(page), words);
  await page.waitForTimeout(800); // the photo goes on asking for its frames
  assert.equal(await messageOf(page), words, 'and no other line takes its place');
  assert.equal(downloads, 0);
});

/** Adds a made-up effect that takes `window.__slow` milliseconds a frame, picks it and turns it on. */
async function pickSlow(page) {
  await page.evaluate(() => {
    window.__slow = 0;
    window.sensorium.register(
      { name: 'test-slow', summary: 'Takes its time. Made up, for a test.', flicker: false, built_to: '', params: [{ name: 'amount', low: 0, high: 1, default: 0, does: 'Nothing to see.', strength: true }] },
      {
        create(gpu) {
          const program = gpu.program('test-slow', 'uniform sampler2D uImage; out vec4 outColour; void main() { outColour = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0); }');
          return {
            apply({ input, output, width }) { const takes = window.__slowAt?.[width] ?? window.__slow; if (window.__spend) window.__spend(takes); else { const until = performance.now() + takes; while (performance.now() < until); } gpu.pass({ program, inputs: { uImage: input }, target: output }); },
            dispose() {},
          };
        },
      },
    );
  });
  await page.locator('#effect-list').selectOption('test-slow');
  await setSlider(page, '#param-0-amount', 1);
}
const width = (page) => page.evaluate(() => document.getElementById('picture').width);

/**
 * Gives the page a clock of the test's own in place of `performance.now`: it goes on by one frame of the photo at each animation frame,
 * and by what `pickSlow`'s effect says a drawing took. Auto then judges those times and not the machine's. [A runner slow enough makes
 * Auto step down over any photo, and is right to.]
 */
const ownClock = (page) => page.evaluate(() => {
  let now = performance.now();
  performance.now = () => now;
  window.__spend = (ms) => { now += ms; };
  const tick = () => { now += 1000 / 24; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});
const clock = (page) => page.evaluate(() => performance.now());

pageTest('Auto counts a slow save as nothing, and steps down over a photo that is slow to draw', async (page) => {
  await pickSlow(page);
  await ownClock(page);
  await choose(page, middle);
  assert.equal(await width(page), 500);
  await playsPast(page, 1.5);
  await page.locator('#save-size').selectOption('360');
  await page.evaluate(() => { window.__slowAt = { 480: 4000 }; }); // the save alone, which is 480 wide: the photo plays at 500
  const began = await clock(page);
  assert.equal((await save(page)).width, 480);
  assert.ok(await clock(page) - began > 4000, 'the save was slow');
  await page.evaluate(() => { window.__slowAt = null; });
  const at = await seconds(page);
  await playsPast(page, at + 5);
  assert.equal(await width(page), 500, 'the photo is as sharp after a slow save');
  await page.evaluate(() => { window.__slow = 250; });
  const slow = await clock(page);
  const stepped = await (await page.waitForFunction(() => document.getElementById('picture').width === 480 && performance.now())).jsonValue();
  assert.ok(stepped - slow < 10000, `Auto stepped down ${((stepped - slow) / 1000).toFixed(1)} seconds of the page's clock after the drawing had become slow`);
});

pageTest('a photo\'s alpha is dropped before it is made smaller: a transparent part keeps its colour', async (page) => {
  const got = await page.evaluate(async () => {
    const { StillClip } = await import('./lib/still-clip.js');
    const image = new ImageData(40, 40);
    for (let i = 0; i < image.data.length; i += 4) image.data.set([200, 100, 50, i % 8 ? 0 : 128], i);
    const clip = new StillClip(image);
    const own = [...clip.grab().data.slice(0, 8)];
    clip.limit(20);
    return { own, small: [...clip.grab().data.slice(0, 4)] };
  });
  assert.deepEqual(got, { own: [200, 100, 50, 255, 200, 100, 50, 255], small: [200, 100, 50, 255] });
});

// ---- WB-70: a paused photo is drawn sharp, and a save says so ----

const status = (page) => page.locator('#save-picture-status').evaluate((e) => e.textContent);
/** Has the page draw the photo on show within `side` pixels, as Auto does once it has stepped down. */
const shrinkTo = async (page, side) => {
  await page.evaluate((s) => window.__stills.at(-1).limit(s), side);
  await becomes(page, side); // the width itself, not the next draw: a frame between a count and the limit was taken for the smaller one (run 51634195783)
};
/**
 * Moves a slider of a photo that stands paused, and is done once the small picture (250 wide) is drawn. It is looked for from inside the page: nothing
 * may hold it, and then it is on show for half a second only. A look from outside came after that on a slow machine and waited for good (run 52183309188).
 * `press` is done in the very step that finds it: a control to click, or a key to hold.
 */
const changes = (page, selector, value, press = {}) => page.evaluate(async ({ selector, value, press, limit }) => {
  const slider = document.querySelector(selector);
  slider.value = String(value);
  slider.dispatchEvent(new Event('input', { bubbles: true }));
  const by = performance.now() + limit;
  while (document.getElementById('picture').width !== 250) {
    if (performance.now() > by) throw new Error(`the picture is ${document.getElementById('picture').width} wide, and never 250, after ${selector} was moved`);
    await new Promise(requestAnimationFrame);
  }
  if ((press.click || press.key) && window.__widths) window.__widths.length = 0; // what is drawn from here on
  if (press.click) document.querySelector(press.click).click();
  if (press.key) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: press.key, bubbles: true }));
}, { selector, value, press, limit: ONE_STEP });
const becomes = (page, wide, timeout = ONE_STEP) => page.waitForFunction((w) => document.getElementById('picture').width === w, wide, { timeout });

/** Keeps the width of every texture that is held, in `window.__held`. */
const noteTextures = (page) => page.evaluate(() => {
  const { texStorage2D, deleteTexture, bindTexture } = WebGL2RenderingContext.prototype;
  window.__held = new Map();
  let bound = null;
  WebGL2RenderingContext.prototype.bindTexture = function (target, texture) { bound = texture; return bindTexture.call(this, target, texture); };
  WebGL2RenderingContext.prototype.texStorage2D = function (...args) { window.__held.set(bound, args[3]); window.__widest = Math.max(window.__widest ?? 0, args[3]); return texStorage2D.apply(this, args); };
  WebGL2RenderingContext.prototype.deleteTexture = function (texture) { window.__held.delete(texture); return deleteTexture.call(this, texture); };
});
const widestHeld = (page) => page.evaluate(() => Math.max(0, ...window.__held.values()));

pageTest('a photo that Auto made smaller as it played is drawn at 1280 within two seconds of a pause, and plays on at the small size', async (page) => {
  await pickSlow(page);
  // A watch from before the photo is chosen makes the drawing quick again and pauses at 960: some 3 seconds later Auto takes the next size.
  await page.evaluate(() => {
    window.__slow = 250;
    window.__stopped = false;
    const picture = document.getElementById('picture');
    const observer = new MutationObserver(() => {
      if (picture.width !== 960) return;
      observer.disconnect();
      window.__slow = 0;
      document.getElementById('play').click();
      window.__stopped = true;
    });
    observer.observe(picture, { attributes: true, attributeFilter: ['width'] });
  });
  await choose(page, large);
  await page.waitForFunction(() => window.__stopped, null, { timeout: 60000 });
  await becomes(page, 1280, 2000); // judged
  assert.equal(await playWords(page), 'Play');
  const count = await draws(page);
  await page.locator('#play').click();
  await drawnAfter(page, count);
  assert.equal(await width(page), 960, 'it plays on at the size Auto had');
});

pageTest('the sharper picture is the one "Save picture" gives, keeps no large texture, and waits for Compare and for the eyes', async (page) => {
  await page.locator('#profile-list').selectOption('psilocybin-draft');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 0.6);
  await noteTextures(page);
  await choose(page, middle);
  await playsPast(page, 0.5);
  await shrinkTo(page, 250);
  await pauseNow(page);
  await becomes(page, 500);
  assert.equal(await widestHeld(page), 250, 'the large textures are let go of');
  samePixels(await save(page), await pictureOf(page), 'the file is the picture on show');
  await page.evaluate(() => { window.__widest = 0; });
  await page.waitForTimeout(900);
  assert.equal(await page.evaluate(() => window.__widest), 0, 'a save does not have the sharper picture drawn again');
  // A change: Auto's size at once, and the larger one later.
  await page.evaluate(() => {
    window.__widths = [];
    const canvas = document.getElementById('picture');
    new MutationObserver(() => window.__widths.push(canvas.width)).observe(canvas, { attributes: true, attributeFilter: ['width'] });
  });
  await changes(page, '#intensity', 0.9);
  await becomes(page, 500);
  assert.deepEqual(await page.evaluate(() => window.__widths), [250, 500]);
  // Compare and the eyes: held from within the half second after a change, and for longer than it.
  // The eyes are pressed from inside the page, as `pauseNow` presses: while they are held every animation frame is drawn, and a press
  // from outside waited past its 15 seconds on CI's runner (run 51629578753, 2026-12-24).
  const pressEyes = () => page.evaluate(() => document.getElementById('closed-eyes').click());
  for (const [what, down, up] of [
    ['Compare', { key: 'c' }, () => page.keyboard.up('c')],
    ['the eyes', { click: '#closed-eyes' }, pressEyes],
  ]) {
    await page.locator('body').click({ position: { x: 1, y: 1 } });
    await changes(page, '#intensity', 0.7, down);
    await page.waitForTimeout(1200);
    assert.deepEqual(await page.evaluate(() => window.__widths.filter((w) => w !== 250)), [], `${what}: nothing larger while it is held`);
    await up();
    await becomes(page, 500, 60000);
  }
});

pageTest('the sharper picture is softened as the flash guard left it: with the effects turned down to nothing it is the photo', async (page) => {
  await registerFlasher(page);
  await page.locator('#effect-list').selectOption('test-flash');
  await page.locator('#flash-ok').check();
  await choose(page, middle);
  await shrinkTo(page, 250);
  await page.evaluate(() => {
    const slider = document.getElementById('param-0-depth');
    window.__flashing = setInterval(() => { slider.value = slider.value === '0' ? '1' : '0'; slider.dispatchEvent(new Event('input', { bubbles: true })); }, 125);
  });
  await page.waitForFunction(() => document.getElementById('picture').dataset.damp === '0', null, { timeout: 60000 });
  await page.evaluate(() => { document.getElementById('play').click(); clearInterval(window.__flashing); });
  await setSlider(page, '#param-0-depth', 1); // black, were it not softened
  assert.equal(await page.locator('#picture').getAttribute('data-damp'), '0');
  await becomes(page, 500);
  samePixels(await pictureOf(page), readPng(middle), 'the photo');
  // With the box unticked within the half second after a change, nothing is drawn, a larger picture neither.
  await changes(page, '#param-0-depth', 0.5, { click: '#flash-ok' });
  await page.waitForFunction(() => !document.getElementById('message').hidden);
  const before = await pictureOf(page);
  assert.equal(before.width, 250); // or the larger one had been drawn before this look
  await page.waitForTimeout(1000);
  samePixels(await pictureOf(page), before, 'and nothing is drawn unasked');
});

for (const [how, refuse] of Object.entries({
  'cannot make the larger textures': () => {
    const make = WebGL2RenderingContext.prototype.texStorage2D;
    window.__tries = 0;
    WebGL2RenderingContext.prototype.texStorage2D = function (...args) { if (args[3] !== 500) return make.apply(this, args); window.__tries += 1; return undefined; };
  },
  'loses its graphics over the larger draw': () => {
    const read = WebGL2RenderingContext.prototype.readPixels;
    window.__tries = 0;
    WebGL2RenderingContext.prototype.readPixels = function (...args) {
      if (args[2] === 500) {
        window.__tries += 1;
        const lose = this.getExtension('WEBGL_lose_context');
        lose.loseContext();
        setTimeout(() => lose.restoreContext(), 300);
      }
      return read.apply(this, args);
    };
  },
})) {
  pageTest(`a device that ${how}: the smaller picture stays, nothing is said and it is not tried again`, async (page) => {
    await pickEffect(page);
    await choose(page, middle);
    await shrinkTo(page, 250);
    await page.evaluate(refuse);
    await pauseNow(page);
    await page.waitForFunction(() => window.__tries > 0);
    const tries = await page.evaluate(() => window.__tries);
    await page.waitForFunction(() => document.getElementById('graphics-note').hidden && !document.getElementById('save').disabled);
    const count = await draws(page);
    await setSlider(page, '#param-0-vividness', 0.6);
    await drawnAfter(page, count);
    await page.waitForTimeout(1200);
    assert.deepEqual([await width(page), await messageOf(page), await page.evaluate(() => window.__tries)], [250, '', tries]);
  });
}

pageTest('"Save picture" says that it saves, has a frame painted and only then draws; the words go and the button comes back; pressed on meanwhile, with the photo playing, it gives one file', async (page) => {
  await pickEffect(page);
  await choose(page, middle);
  await shrinkTo(page, 250);
  let downloads = 0;
  page.on('download', () => { downloads += 1; });
  const got = await page.evaluate(async () => {
    const line = document.getElementById('save-picture-status');
    const button = document.getElementById('save');
    const log = [];
    // A slow file, so that the photo plays on meanwhile and its draws could turn the button on.
    const { toBlob } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.toBlob = function (done, ...rest) { toBlob.call(this, (blob) => setTimeout(() => done(blob), 700), ...rest); };
    const read = WebGL2RenderingContext.prototype.readPixels;
    WebGL2RenderingContext.prototype.readPixels = function (...args) {
      if (args[2] === 500) log.push(`draw, "${line.textContent}"`);
      return read.apply(this, args);
    };
    // This callback is asked for after the page's own, so a draw made in the page's callback, and not in a task after it, comes before it.
    new MutationObserver((_, observer) => {
      observer.disconnect();
      log.push('words');
      requestAnimationFrame(() => log.push('frame'));
    }).observe(line, { childList: true });
    const count = Number(document.getElementById('picture').dataset.draws);
    button.click();
    let presses = 0;
    while (line.textContent) {
      await new Promise((resolve) => { setTimeout(resolve, 15); });
      if (line.textContent) { button.click(); presses += 1; }
    }
    return { log, presses, drawn: Number(document.getElementById('picture').dataset.draws) - count, off: button.disabled };
  });
  assert.deepEqual(got.log, ['words', 'frame', 'draw, "Saving the picture..."']);
  assert.ok(got.presses > 5 && got.drawn > 3, `${got.presses} presses over ${got.drawn} draws of the photo`);
  assert.equal(got.off, false, 'the button is back');
  await page.waitForTimeout(1000);
  assert.equal(downloads, 1);
  assert.equal(await page.locator('#save-picture-status').getAttribute('role'), 'status');
});

pageTest('a file that cannot be written is told in a line: the words go, the button is back with the focus, and the next save works', async (page) => {
  await pickEffect(page);
  await choose(page, small);
  await page.evaluate(() => {
    const { toBlob } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.toBlob = function (done) { HTMLCanvasElement.prototype.toBlob = toBlob; setTimeout(() => done(null), 100); };
  });
  await page.locator('#save').focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !document.getElementById('message').hidden);
  assert.equal(await messageOf(page), 'The picture could not be saved: the picture could not be written as a PNG.');
  assert.equal(await status(page), '');
  assert.equal(await page.locator('#save').isEnabled(), true);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'save');
  await save(page);
  assert.equal(await messageOf(page), '');
});

pageTest('a size chosen by hand stays as chosen over a pause, and a save lets go of its large textures', async (page) => {
  await pickEffect(page);
  await noteTextures(page);
  await choose(page, large);
  await page.locator('#draw-size').selectOption('640');
  await becomes(page, 640);
  await pauseNow(page);
  await page.waitForTimeout(1200);
  assert.equal(await width(page), 640);
  assert.equal((await save(page)).width, 1600);
  assert.equal(await page.evaluate(() => window.__widest), 1600, 'they were made');
  assert.ok(await widestHeld(page) <= 640, `the widest texture held is ${await widestHeld(page)}`);
});

const guessed = { standing: 'guessed', source: 'Made up for a test.' };
/** A test profile over the made-up figures given: it stands for no substance. */
const testProfile = (rest) => ({ format: 1, name: 'made-up', class: 'test', about: 'A profile for a test. It stands for no substance and its figures mean nothing.', ...rest });

pageTest('a photo moved with Right while it waits for Play is no longer drawn alone: at second 5 it is in the blink a clip has there', async (page) => {
  // The first blink starts at -0.6 and the third at -0.6 + 2 * 2.575 = 4.55: from 4.85 to 5.15 it is shut.
  const at = (x) => [[0, x], [1, x]];
  await chooseProfile(page, testProfile({ effects: [{ effect: 'blinks', ...guessed, params: { closed: [[0, 0], [1, 1]], every: at(2.575), uneven: at(0), close: at(0.3), shut: at(0.3), lids: at(1) } }] }), 'made-up.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await choose(page, small);
  samePixels(await pictureOf(page), readPng(small), 'waiting, it is open');
  await page.locator('body').click({ position: { x: 1, y: 1 } });
  const count = await draws(page);
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => window.sensorium.shownSeconds() === 5);
  await drawnAfter(page, count);
  assert.ok((await pictureOf(page)).rgb.every((v) => v === 0), 'moved, it is shut');
}, { reduced: true });

pageTest('a saved photo\'s closed-eyes picture is that of the second on show, where the closed list has a wave', async (page) => {
  const stops = { curve: [[0, 0]], waves: [{ period: 2, depth: [[0, 0], [1, 1]], phase: 0.25 }] };
  await chooseProfile(page, testProfile({
    effects: [{ effect: 'colour-enhancement', ...guessed, params: { vividness: [[0, 0], [1, 0.5]] } }],
    closed: { light: 0.2, effects: [{ effect: 'brightness-alteration', ...guessed, params: { stops } }] },
  }), 'made-up.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await choose(page, small);
  await pauseNow(page);
  await pressControl(page, '#closed-eyes');
  await page.waitForTimeout(1500);
  await holdClock(page);
  const files = [];
  for (const second of [0, 1]) {
    await moveTo(page, second);
    const file = await save(page);
    assert.ok(compare(file, await pictureOf(page)).max <= 1, `second ${second}: the file is the canvas`);
    files.push(file);
  }
  assert.ok(compare(files[0], files[1]).max > 20, 'and the two seconds differ');
});

pageTest('the clip: its count goes on over a pause, its height is rounded and not cut, and once let go of it holds no pixels', async (page) => {
  const got = await page.evaluate(async () => {
    const { StillClip } = await import('./lib/still-clip.js');
    const clip = new StillClip(new ImageData(500, 333));
    clip.limit(250);
    const height = clip.drawHeight; // 166.5
    let last = null;
    const stop = clip.watch((count) => { last = { count, frame: Math.round(clip.time * 24) }; });
    const until = (test) => new Promise((resolve) => { const look = () => (test() ? resolve() : setTimeout(look, 5)); look(); });
    await clip.play();
    await until(() => clip.time >= 0.5);
    clip.pause();
    await clip.play();
    await until(() => clip.time >= 1 && last.frame >= 24);
    stop();
    clip.grab();
    const held = [clip.photo !== null, clip.kept !== null];
    clip.dispose();
    return { height, last, held, after: [clip.photo !== null, clip.kept !== null] };
  });
  assert.equal(got.height, 167);
  assert.equal(got.last.count, got.last.frame, 'every frame its clock has shown, those before the pause too');
  assert.deepEqual([got.held, got.after], [[true, true], [false, false]]);
});

// ---- WB-70, round 2 ----

/**
 * Keeps, in `window.__larger`, when each texture 500 wide was made and when the draw before it ended, in milliseconds: the photo's own size, which
 * is drawn only by the sharper picture and by a save.
 */
const noteLarger = (page) => page.evaluate(() => {
  const make = WebGL2RenderingContext.prototype.texStorage2D;
  const canvas = document.getElementById('picture');
  window.__larger = [];
  let drawn = null; // the end of the last draw at Auto's size, which is when the half second starts
  new MutationObserver(() => { drawn = performance.now(); }).observe(canvas, { attributes: true, attributeFilter: ['data-draws'] });
  WebGL2RenderingContext.prototype.texStorage2D = function (...args) {
    if (args[3] === 500) window.__larger.push({ at: performance.now(), drawn });
    return make.apply(this, args);
  };
});
const largerSoFar = (page) => page.evaluate(() => window.__larger.length);
/** A photo of 500 by 375 drawn at 250, under an effect that costs next to nothing, with every larger texture noted. */
async function smallAndCheap(page) {
  await pickEffect(page);
  await choose(page, middle);
  await shrinkTo(page, 250);
  await noteLarger(page);
}

pageTest('the sharper picture is begun half a second after the last draw, and not at all where the photo plays again before that', async (page) => {
  await smallAndCheap(page);
  await pauseNow(page);
  await becomes(page, 500);
  await changes(page, '#param-0-vividness', 0.6);
  await becomes(page, 500);
  const waits = await page.evaluate(() => window.__larger.map(({ at, drawn }) => at - drawn));
  assert.ok(waits.length >= 2 && waits.every((ms) => ms >= 490), `the larger draws were begun ${waits.map(Math.round)} ms after the draw before them`);
  // Paused and played within the half second. The clock stands, so that no frame of the play takes the place of the look at whether it plays.
  await page.locator('#play').click();
  await becomes(page, 250);
  const before = await largerSoFar(page);
  await page.evaluate(async () => {
    const canvas = document.getElementById('picture');
    const count = canvas.dataset.draws;
    document.getElementById('play').click();
    while (canvas.dataset.draws === count) await new Promise(requestAnimationFrame);
    const now = performance.now();
    performance.now = () => now;
    document.getElementById('play').click();
  });
  assert.equal(await playWords(page), 'Pause');
  await page.waitForTimeout(1200);
  assert.equal(await largerSoFar(page), before, 'no larger draw while it plays');
});

pageTest('a photo that Auto draws at its own size keeps its trails over a pause', async (page) => {
  const at = (x) => [[0, 0], [1, x]];
  await chooseProfile(page, testProfile({ effects: [
    { effect: 'drifting', ...guessed, params: { amount: at(0.08), speed: [[0, 1], [1, 1]] } },
    { effect: 'tracers', ...guessed, params: { opacity: at(0.9), persistence: [[0, 0.9], [1, 0.9]] } },
  ] }), 'made-up.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await choose(page, small);
  await playsPast(page, 3);
  await pauseNow(page);
  await draws(page);
  const before = await pictureOf(page);
  await page.waitForTimeout(1200);
  samePixels(await pictureOf(page), before, 'the same picture');
  assert.ok(compare(await save(page), before).max > 10, 'which has trails: the file, which has none, differs');
});

pageTest('the larger draw waits while a pointer is down on a slider, and comes half a second after it is let go', async (page) => {
  await smallAndCheap(page);
  await pauseNow(page);
  await becomes(page, 500);
  const slider = page.locator('#param-0-vividness');
  await slider.scrollIntoViewIfNeeded();
  const box = await slider.boundingBox();
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.3, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, y);
  await becomes(page, 250);
  const before = await largerSoFar(page);
  await page.waitForTimeout(1200);
  assert.equal(await largerSoFar(page), before, 'nothing larger while the slider is held');
  await page.evaluate(() => { document.addEventListener('pointerup', () => { window.__up = performance.now(); }, { once: true }); });
  await page.mouse.up();
  await becomes(page, 500);
  const after = await page.evaluate((n) => window.__larger[n].at - window.__up, before);
  assert.ok(after >= 490, `${Math.round(after)} ms after the release`);
});

pageTest('Pause pressed just after the graphics come back, before the photo plays on, still gives the sharper picture', async (page) => {
  // A profile, since a single effect has nothing to be made ready before it plays.
  await chooseProfile(page, testProfile({ effects: [{ effect: 'colour-enhancement', ...guessed, params: { vividness: [[0, 0], [1, 0.8]] } }] }), 'made-up.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await choose(page, middle);
  await shrinkTo(page, 250);
  await noteLarger(page);
  // They come back, the photo is drawn, and its effects are made ready before it plays: that is held up here, by the frames it waits for.
  await page.evaluate(async () => {
    const canvas = document.getElementById('picture');
    const ext = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    const event = (name) => new Promise((resolve) => { canvas.addEventListener(name, () => setTimeout(resolve, 0), { once: true }); });
    const lost = event('webglcontextlost');
    ext.loseContext();
    await lost;
    const real = window.requestAnimationFrame;
    const held = [];
    window.requestAnimationFrame = (callback) => { held.push(callback); return 1; };
    const back = event('webglcontextrestored');
    ext.restoreContext();
    await back;
    window.__goOn = () => { window.requestAnimationFrame = real; for (const callback of held) real(callback); };
  });
  await page.evaluate(() => new Promise((resolve) => { setTimeout(resolve, 1000); })); // the half second from that draw has passed
  assert.deepEqual([await playWords(page), await width(page), await largerSoFar(page)], ['Pause', 250, 0]);
  assert.equal(await page.evaluate(() => window.__stills.at(-1).paused), true, 'it waits still');
  await pauseNow(page);
  await page.evaluate(() => window.__goOn());
  await becomes(page, 500);
  assert.equal(await playWords(page), 'Play', 'and it stays paused');
});

pageTest('another picture chosen in the frame after the press: nothing is saved and nothing is said', async (page) => {
  await pickEffect(page);
  await choose(page, middle);
  await pauseNow(page);
  let downloads = 0;
  page.on('download', () => { downloads += 1; });
  await page.evaluate(() => {
    const real = window.requestAnimationFrame;
    window.requestAnimationFrame = (callback) => { window.__frame = callback; return 1; }; // the save's, held until the other picture is on show
    document.getElementById('save').click();
    window.requestAnimationFrame = real;
  });
  assert.equal(await status(page), 'Saving the picture...');
  await choose(page, small);
  await page.evaluate(() => window.__frame(performance.now()));
  await page.waitForFunction(() => !document.getElementById('save-picture-status').textContent);
  await page.waitForTimeout(500);
  assert.deepEqual([downloads, await messageOf(page), await page.locator('#save').isEnabled()], [0, '', true]);
  await save(page);
});

pageTest('"Save picture" stays off after a save where nothing is drawn any more', async (page) => {
  await registerFlasher(page);
  await page.locator('#effect-list').selectOption('test-flash');
  await page.locator('#flash-ok').check();
  await choose(page, small);
  await pauseNow(page);
  await page.evaluate(() => {
    const { toBlob } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.toBlob = function (done, ...rest) { toBlob.call(this, (blob) => { window.__write = () => done(blob); }, ...rest); };
    document.getElementById('save').click();
  });
  await page.waitForFunction(() => window.__write);
  await page.locator('#flash-ok').uncheck();
  await page.locator('#save-note').waitFor({ state: 'visible' });
  await Promise.all([page.waitForEvent('download'), page.evaluate(() => window.__write())]);
  await page.waitForFunction(() => !document.getElementById('save-picture-status').textContent);
  assert.equal(await page.locator('#save').isDisabled(), true);
  await page.locator('#flash-ok').check();
  await page.waitForFunction(() => !document.getElementById('save').disabled);
});

pageTest('on the sample picture the line of a save that failed goes with the next one that works, and a line about a file that cannot be read stays', async (page) => {
  await page.evaluate(() => {
    const { toBlob } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.toBlob = function (done) { HTMLCanvasElement.prototype.toBlob = toBlob; done(null); };
  });
  await page.locator('#save').click();
  await page.waitForFunction(() => !document.getElementById('message').hidden);
  assert.match(await messageOf(page), /^The picture could not be saved: /);
  await save(page);
  assert.equal(await messageOf(page), '');
  await page.locator('#picture-file').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') });
  await page.waitForFunction(() => !document.getElementById('message').hidden);
  const said = await messageOf(page);
  await save(page);
  assert.equal(await messageOf(page), said);
  assert.match(said, /could not be read/);
});

pageTest('nothing moves as the words of a save come and go, at 320, 360, 390, 412 and 1280 pixels wide', async (page) => {
  await pickEffect(page);
  await choose(page, small);
  await pauseNow(page);
  for (const wide of [320, 360, 390, 412, 1280]) {
    await page.setViewportSize({ width: wide, height: 844 });
    const [before, during] = await page.evaluate(() => {
      const line = document.getElementById('save-picture-status');
      const places = () => [...document.querySelectorAll('#saving, #saving *:not(option), #what')].filter((e) => e !== line).map((e) => { const { x, y, width, height } = e.getBoundingClientRect(); return [e.id || e.tagName, x, y, width, height]; });
      const without = places();
      line.textContent = 'Saving the picture...';
      const withWords = places();
      const fits = line.scrollWidth <= line.clientWidth && line.scrollHeight <= line.clientHeight + 1 && line.clientHeight > 10;
      line.textContent = '';
      return [without, fits ? withWords : 'the words do not fit'];
    });
    assert.deepEqual(during, before, `${wide} wide`);
  }
});

// ---- WB-70, round 3 ----

/** A pointer's event on the slider, or, for its end, wherever it is: `pointerdown`, `pointerup` or `pointercancel`. */
const pointer = (page, type, pointerId, button = 0) => page.evaluate((init) => {
  document.getElementById('param-0-vividness').dispatchEvent(new PointerEvent(init.type, { ...init, bubbles: true }));
}, { type, pointerId, button });

/** Presses the slider of a paused photo with each of `downs` ([pointerId, button]) and moves it. */
async function pressSlider(page, downs) {
  await smallAndCheap(page);
  await pauseNow(page);
  await becomes(page, 500);
  for (const down of downs) await pointer(page, 'pointerdown', ...down);
  await changes(page, '#param-0-vividness', 0.6);
}
/** Holds that nothing larger is drawn for well over the half second. */
async function nothingLarger(page, why) {
  const before = await largerSoFar(page);
  await page.waitForTimeout(1200);
  assert.equal(await largerSoFar(page), before, why);
}

pageTest('a finger the browser takes from the slider, as for a scroll (`pointercancel`), lets it go', async (page) => {
  await pressSlider(page, [[7]]);
  await nothingLarger(page, 'while it is held');
  await pointer(page, 'pointercancel', 7);
  await becomes(page, 500);
});

pageTest('with two fingers on sliders and one let go, the larger draw waits for the other', async (page) => {
  await pressSlider(page, [[7], [8]]);
  await pointer(page, 'pointerup', 7);
  await nothingLarger(page, 'while the other holds');
  await pointer(page, 'pointerup', 8);
  await becomes(page, 500);
});

pageTest('a window that loses the focus lets the slider go: a release outside the page may never be told', async (page) => {
  await pressSlider(page, [[7]]);
  await nothingLarger(page, 'while it is held');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await becomes(page, 500);
});

pageTest('another mouse button than the first does not hold the slider', async (page) => {
  await pressSlider(page, [[1, 2]]);
  await becomes(page, 500);
});

pageTest('the place for the words of a save takes room for a chosen photo, and none for the sample picture, a scene or the camera', async (page) => {
  const room = () => page.locator('#save-picture-status').evaluate((e) => e.getBoundingClientRect().height);
  assert.equal(await page.locator('#save').isVisible(), true, 'the panel is open');
  assert.equal(await room(), 0, 'the sample picture');
  await pickEffect(page);
  await choose(page, small);
  assert.ok(await room() > 10, 'a chosen photo');
  await useOwn(page, '#test-video');
  await sceneShown(page);
  assert.equal(await room(), 0, 'the test video');
  await choose(page, small);
  assert.ok(await room() > 10, 'a chosen photo again');
  await useOwn(page, '#camera');
  await page.waitForFunction(() => window.sensorium.cameraState().on);
  assert.equal(await room(), 0, 'the camera');
});

/** SENSORIUM_SHOT=FILE writes the picture of the line at phone size. */
pageTest('on a phone the line that says why a save failed is in sight, and is said once', async (page) => {
  await choose(page, large);
  await page.locator('#save-open').click();
  await pauseNow(page);
  await page.evaluate(() => {
    HTMLCanvasElement.prototype.toBlob = (done) => setTimeout(() => done(null), 50);
    window.__said = 0;
    new MutationObserver(() => { window.__said += 1; }).observe(document.getElementById('message'), { childList: true });
  });
  await page.locator('#save').click();
  await page.waitForFunction(() => !document.getElementById('message').hidden && !document.getElementById('save-picture-status').textContent);
  const { top, bottom, seen, role } = await page.evaluate(() => {
    const box = document.getElementById('message');
    const at = box.getBoundingClientRect();
    return { top: at.top, bottom: at.bottom, seen: document.elementFromPoint(at.x + at.width / 2, at.y + at.height / 2) === box, role: box.getAttribute('role') };
  });
  assert.ok(seen && top >= 0 && bottom <= 844, `from ${top} to ${bottom} of 844`);
  assert.deepEqual([await page.evaluate(() => window.__said), role], [1, 'alert']);
  if (process.env.SENSORIUM_SHOT) await page.screenshot({ path: process.env.SENSORIUM_SHOT, type: 'jpeg', quality: 85 });
}, { width: 390, height: 844, tune: false });
