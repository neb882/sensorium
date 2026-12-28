// WB-33: the camera as the input, through Chromium's fake camera. The page draws the camera's frames; its first 3 seconds are
// shown as they are while the guard counts them, and the effects come after; intensity 0 shows the frame read from the camera
// byte for byte; the guard counts every frame; "Stop the camera" ends its track and goes back to the picture before. A camera
// that is refused leaves the page as it was, with one line. On a phone the buttons on the picture are small and fade while a
// video plays. Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve, openPage, BROWSER_FLAGS, ROOT, useOwn } from './support.mjs';
import { openAndWait, setSlider, draws, drawnAfter, messageOf, soon } from './uitools.mjs';
import { canvasPixels } from './videotools.mjs';

// The fake camera draws a moving test pattern; the fake prompt allows it without asking.
const CAMERA_FLAGS = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'];
const PROFILE = 'ketamine-draft'; // none of its picture effects can flash, so no box needs ticking

let site, browser;
before(async () => {
  site = await serve();
  const args = [...BROWSER_FLAGS, ...CAMERA_FLAGS];
  try {
    browser = await chromium.launch({ args });
  } catch (error) {
    if (!process.env.CHROMIUM_EXECUTABLE) throw error;
    browser = await chromium.launch({ args, executablePath: process.env.CHROMIUM_EXECUTABLE });
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
});

function pageTest(name, body, options = {}) {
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

const cameraState = (page) => page.evaluate(() => window.sensorium.cameraState());

async function chooseProfile(page, name) {
  const before = await draws(page);
  await page.locator('#profile-list').selectOption(name);
  await drawnAfter(page, before);
}

/** Turns the camera on and waits for its warm-up to end: the effects are drawn from then on. */
async function cameraOn(page) {
  await useOwn(page, '#camera');
  await soon(page, () => window.sensorium.cameraState().on, null, { within: 5 });
  await page.waitForFunction(() => document.getElementById('picture').dataset.warm === 'done');
}

/** In one task: the canvas and the frame last read from the camera, and how many bytes differ between them. Run in the page. */
const AGAINST = `() => {
  const canvas = document.getElementById('picture');
  const frame = window.sensorium.cameraFrame();
  const copy = document.createElement('canvas');
  copy.width = canvas.width;
  copy.height = canvas.height;
  const context = copy.getContext('2d', { willReadFrequently: true });
  context.drawImage(canvas, 0, 0);
  const data = context.getImageData(0, 0, copy.width, copy.height).data;
  let differ = 0;
  if (frame.width !== copy.width || frame.height !== copy.height) return { differ: -1, size: [copy.width, copy.height, frame.width, frame.height] };
  for (let i = 0; i < data.length; i++) if (data[i] !== frame.data[i]) differ += 1;
  return { differ, size: [copy.width, copy.height], damp: Number(canvas.dataset.damp ?? 1), warm: canvas.dataset.warm ?? null };
}`;
const canvasAgainstCamera = (page) => page.evaluate(`(${AGAINST})()`);

/**
 * Starts a watch in the page and gives its promise: at the first animation frame on which the picture says the camera is
 * warming, the canvas is held against the camera's frame in that same task. The page grabs a frame, draws it and marks the
 * picture in one task, so nothing is drawn between the look and the comparison. [Until 2026-12-04 the test waited for the
 * mark and compared in a second call. On CI the warm-up's 3 seconds ended between the two, twice (229f326, c6884ec): the
 * canvas then held a frame drawn through the effects, and the message's own \`damp\` of 1 said so.] `{ missed: true }` if the
 * warm-up was over before any warming frame was seen.
 */
const whileWarming = (page) => page.evaluate(`new Promise((resolve) => {
  const against = ${AGAINST};
  const look = () => {
    const warm = document.getElementById('picture').dataset.warm;
    if (warm === 'counting') resolve(against());
    else if (warm === 'done') resolve({ missed: true });
    else requestAnimationFrame(look);
  };
  look();
})`);

pageTest('the camera is drawn: its first seconds as they are and counted, then through the effects, at 0 unchanged; Stop ends its track', async (page) => {
  await chooseProfile(page, PROFILE);
  await setSlider(page, '#intensity', 0.6);
  // The draft's blinks are held open. Its first one begins about 5 seconds in (FX-91), which is when a slow runner comes to the
  // comparison below, and a softened frame goes toward the grey of closed eyes there and not toward the camera's frame.
  const place = JSON.parse(fs.readFileSync(path.join(ROOT, `web/profiles/${PROFILE}.json`), 'utf8')).effects.findIndex((use) => use.effect === 'blinks');
  await setSlider(page, `#param-${place}-closed`, 0);
  await draws(page);
  const picture = await canvasPixels(page);
  // The camera is drawn at 640 on its longer side, the draw size a visitor can pick, so that software drawing on a shared runner
  // still draws a few frames in the warm-up (at 1280 by 720 CI drew 2 in 3 seconds).
  await page.evaluate(() => { document.getElementById('draw-size').value = '640'; });
  const watched = whileWarming(page); // started before the camera, so that its first warming frame is the one compared
  await useOwn(page, '#camera');
  await soon(page, () => window.sensorium.cameraState().on, null, { within: 5 });
  assert.equal(await page.locator('#camera').textContent(), 'Stop the camera');
  assert.equal(await page.locator('#save-video').isVisible(), false, 'no video is saved from the camera itself: a recording of it is opened as one (WB-76)');
  assert.equal(await page.locator('#preview-note').isVisible(), false, 'the camera has no note on saving a video: a recording has, once it is open');
  for (const id of ['play', 'position', 'time']) assert.equal(await page.locator(`#${id}`).isVisible(), false, `the camera has no #${id}`);
  assert.equal(await page.locator('#camera-note').isVisible(), true);

  // The warm-up: frames are drawn with a `d` of 0, which is the frame as it was read, and the guard counts each one.
  // The look and the comparison are one task in the page (`whileWarming`), so the warm-up cannot end between them.
  const warming = await watched;
  assert.deepEqual([warming.missed ?? false, warming.warm, warming.damp], [false, 'counting', 0], `a warming frame was seen, drawn with a damper of 0 (${JSON.stringify(warming)})`);
  assert.equal(warming.differ, 0, `while warming the canvas is the camera's frame (${JSON.stringify(warming)})`);
  await page.waitForFunction(() => document.getElementById('picture').dataset.warm === 'done');
  const warm = await cameraState(page);
  assert.ok(warm.warm.frames >= 2, `the warm-up counted ${warm.warm.frames} frames`);
  // The fake camera's pattern changes a little each second (1 flash in its worst window was measured here): it is counted, not judged.
  assert.ok(Number.isFinite(warm.warm.worstArea) && warm.warm.worstArea >= 0, `the room's worst window is ${warm.warm.worstArea}`);

  // The guard counts every frame drawn, and the effects are on.
  const before = await cameraState(page);
  await page.waitForFunction((n) => window.sensorium.cameraState().guardDrawn >= n + 5, before.guardDrawn);
  const after = await cameraState(page);
  assert.ok(after.guardClock > before.guardClock, 'the guard\'s clock moves with the camera\'s frames');
  assert.ok(after.counted >= before.counted + 5, `the flash counter took in ${after.counted - before.counted} frames`);
  assert.equal(after.counted, after.guardDrawn, 'every frame drawn is counted');
  assert.ok(after.seconds > 3, `the camera's time is ${after.seconds} seconds`);
  // HK-04: the guard softens when the output's worst window flashes more than the input's, and it counts the frames it is given.
  // On a slow runner (CPU slowed 8 times here: about 5 frames a second, the guard acting in 1 run of 3) the effects' grain
  // changes from one frame to the next by a whole step, which the counter takes for a flash, so the page softens and says so:
  // that is the guard as built, not a fault. "Nothing flashes, so nothing is softened" is therefore held where the camera
  // drew 10 frames a second or more; below that the test holds that what is drawn and what the page says agree.
  const framesPerSecond = (after.guardDrawn - before.guardDrawn) / (after.guardClock - before.guardClock);
  if (framesPerSecond >= 10) assert.equal(after.damp, 1, `nothing flashes, so nothing is softened (${framesPerSecond.toFixed(1)} frames a second)`);
  else {
    assert.ok(after.damp === 0 || after.damp === 1, `at ${framesPerSecond.toFixed(1)} frames a second the damper is ${after.damp}`);
    // Read in one task, so that no frame is drawn between the damper and the words.
    const said = await page.evaluate(() => ({ damp: Number(document.getElementById('picture').dataset.damp), shown: !document.getElementById('guard-note').hidden }));
    assert.equal(said.shown, said.damp < 1, `the page says it softened exactly when it did (${JSON.stringify(said)})`);
  }
  const drawn = await canvasAgainstCamera(page);
  // A frame drawn while the guard has the damper at 0 is the camera's frame as it is (read in the same task as the canvas).
  if (drawn.damp === 1) assert.ok(drawn.differ > 0, 'at 0.6 the effects change the camera\'s picture');
  else assert.equal(drawn.differ, 0, 'a softened frame is the camera\'s frame');

  // Intensity 0 is the camera's frame unchanged.
  await setSlider(page, '#intensity', 0);
  const n = await draws(page);
  await drawnAfter(page, n + 2);
  const zero = await canvasAgainstCamera(page);
  assert.equal(zero.differ, 0, `at intensity 0 the canvas is the camera's frame (${JSON.stringify(zero)})`);

  // "Save picture" saves the frame on show.
  assert.equal(await page.locator('#save').isDisabled(), false);
  const download = page.waitForEvent('download');
  await page.locator('#save').click();
  assert.equal((await download).suggestedFilename(), 'sensorium.png');

  // Stop: the track ends and the picture from before is back.
  const tracks = (await cameraState(page)).tracks;
  assert.deepEqual(tracks.map((t) => [t.kind, t.state]), [['video', 'live']], 'the picture only, no microphone');
  const stopped = await draws(page);
  await useOwn(page, '#camera');
  await drawnAfter(page, stopped);
  const done = await cameraState(page);
  assert.equal(done.on, false);
  assert.deepEqual(done.tracks.map((t) => t.state), ['ended'], 'stopping ends the camera\'s track');
  assert.equal(await page.locator('#camera').textContent(), 'Camera');
  assert.equal(await page.locator('#camera-note').isVisible(), false);
  await setSlider(page, '#intensity', 0.6);
  await draws(page); // its frame callback runs after the draw the slider asked for
  const back = await canvasPixels(page);
  assert.equal(back.hash, picture.hash, 'the picture from before the camera is drawn again, as it was');
});

pageTest('a camera that is refused leaves the page as it was, with one line', async (page) => {
  const before = await canvasPixels(page);
  const count = await draws(page);
  await useOwn(page, '#camera');
  await soon(page, () => !document.getElementById('message').hidden, null, { within: 3 });
  assert.equal(await messageOf(page), 'The camera was not allowed, so the picture is as it was.');
  assert.equal(await page.locator('#camera').textContent(), 'Camera');
  assert.equal(await page.locator('#transport').isVisible(), false);
  assert.equal(await draws(page), count, 'nothing was drawn again');
  assert.equal((await canvasPixels(page)).hash, before.hash);
}, {
  init: () => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('refused for a test', 'NotAllowedError'));
  },
});

pageTest('at 390 by 844 the buttons on the picture are icons of 40 pixels, cover under 8 percent of it, and fade while the camera plays', async (page) => {
  for (const id of ['compare', 'record', 'full-screen']) {
    const label = await page.locator(`#${id}`).getAttribute('aria-label');
    assert.ok(label && label.length > 4, `#${id} has its words in aria-label`);
    assert.ok((await page.locator(`#${id}`).getAttribute('title'))?.length > 4, `#${id} has its words in title`);
  }
  await cameraOn(page);
  await page.mouse.move(380, 830); // off the picture
  await page.waitForTimeout(3000); // past the moment a touch keeps them up
  const measured = await page.evaluate(() => {
    const box = (id) => document.getElementById(id).getBoundingClientRect();
    const picture = box('picture');
    const buttons = ['compare', 'record', 'full-screen'].filter((id) => !document.getElementById(id).hidden).map((id) => {
      const b = box(id);
      return { id, width: b.width, height: b.height, x: b.x, y: b.y };
    });
    const opacity = Number(getComputedStyle(document.getElementById('stage-tools')).opacity);
    return { picture: { width: picture.width, height: picture.height, x: picture.x, y: picture.y }, buttons, opacity, wide: document.documentElement.scrollWidth <= innerWidth };
  });
  assert.equal(measured.wide, true, 'nothing scrolls sideways');
  let covered = 0;
  for (const b of measured.buttons) {
    assert.ok(b.width >= 40 && b.height >= 40, `#${b.id} is ${b.width} by ${b.height}`);
    covered += b.width * b.height;
  }
  const share = covered / (measured.picture.width * measured.picture.height);
  assert.ok(share < 0.08, `the buttons cover ${(share * 100).toFixed(1)} percent of the picture`);
  assert.ok(measured.opacity < 0.5, `while the camera plays the buttons fade (opacity ${measured.opacity})`);
  if (process.env.SENSORIUM_SHOT) await page.screenshot({ path: path.join(process.env.SENSORIUM_SHOT, 'phone-camera-faded.png') });
  // A touch on the picture brings them back.
  // The look begins with the touch, and keeps the most it sees: they stay for 2.5 seconds.
  await page.evaluate(() => {
    window.brightest = 0;
    const look = () => {
      window.brightest = Math.max(window.brightest, Number(getComputedStyle(document.getElementById('stage-tools')).opacity));
      if (window.brightest <= 0.99) setTimeout(look, 20);
    };
    document.getElementById('picture').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, composed: true, pointerType: 'touch' }));
    look();
  });
  await soon(page, () => window.brightest > 0.99, null, { within: 3 });
  if (process.env.SENSORIUM_SHOT) await page.screenshot({ path: path.join(process.env.SENSORIUM_SHOT, 'phone-camera-touched.png') });

  // A video that plays fades them too.
  await useOwn(page, '#test-video');
  await page.locator('#play').waitFor({ state: 'visible' });
  await page.locator('#play').click();
  await page.mouse.move(380, 830);
  await page.waitForTimeout(3000);
  assert.ok(Number(await page.locator('#stage-tools').evaluate((e) => getComputedStyle(e).opacity)) < 0.5, 'while a video plays the buttons fade');
  await page.locator('#play').click(); // paused: back to full
  await soon(page, () => Number(getComputedStyle(document.getElementById('stage-tools')).opacity) > 0.99, null, { within: 3 });
}, { width: 390, height: 844 });

test('the page manual names the camera, and the page says its picture never leaves the device', () => {
  const words = fs.readFileSync(path.join(ROOT, 'web/app.js'), 'utf8');
  for (const name of ['CAMERA_WARM', 'CAMERA_ON']) assert.match(words, new RegExp(`const ${name} = .*never leaves (it|this device) unless you share it\\.`), `${name}: a saved picture can be shared (WB-72)`);
  const manual = fs.readFileSync(path.join(ROOT, 'docs/page/camera.md'), 'utf8');
  assert.match(manual, /## The camera/);
  assert.match(fs.readFileSync(path.join(ROOT, 'web/index.html'), 'utf8'), /camera[^<]*never leaves it unless you share it/);
});
