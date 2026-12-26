// WB-54: the camera that faces the room, and "Flip camera". Through Chromium's fake cameras, two of them
// (`device-count=2`), each with an id of its own and a live track, and its fake microphone. The first start of the camera
// wishes for the camera that faces away from the visitor; with two cameras "Flip camera" shows on the picture and changes to
// the other one in place, with one live picture track at the end, the clock, the microphone and the boxes kept; with one it
// does not show; a refused flip goes back, and a refused going back stops the camera with a line. The flags are per browser
// process, so this file launches a browser of its own. Nothing here is shown to a person.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Not checked: no test
// runs on a phone.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serve, openPage, BROWSER_FLAGS, useOwn } from './support.mjs';
import { openAndWait, draws, drawnAfter, messageOf, setSlider, chooseProfile, soon } from './uitools.mjs';

const FLAGS = ['--use-fake-device-for-media-stream=device-count=2', '--use-fake-ui-for-media-stream'];
/**
 * The test profile of the flip that keeps the boxes: one light picture effect and one made sound, so that the headphones'
 * sounds play, and little is drawn. It stands for nothing. [With the deliriant draft at 1 drawn at 1280 the room's box could
 * not be ticked within 15 seconds on CI's runner, 2026-12-08, and three tests of draw-size.test.mjs beside it timed out.]
 */
const LIGHT = {
  format: 1,
  name: 'camera-flip',
  class: 'test',
  about: 'A profile for the tests of the camera\'s flip (WB-54). It stands for no substance and its figures mean nothing.',
  effects: [{
    effect: 'colour-enhancement',
    standing: 'guessed',
    source: 'Chosen to exercise the page.',
    params: { vividness: { curve: [[0, 0], [1, 0.5]] } },
  }],
  sound: [{
    effect: 'heartbeat',
    standing: 'guessed',
    source: 'Chosen to exercise the page.',
    params: { amount: { curve: [[0, 0], [1, 0.8]] } },
  }],
};

const REFUSED = 'The other camera could not be started, so the page went back to the camera it had.';
const STOPPED = 'The other camera could not be started, and the camera it had could not be started again, so the camera stopped.';

let site, browser;
before(async () => {
  site = await serve();
  const args = [...BROWSER_FLAGS, ...FLAGS];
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

/**
 * Put in place before the page loads: every constraint the page passes to `getUserMedia` (`window.asked`) and every stream it
 * got (`window.streams`), so that live tracks are counted from what the browser gave and not from the page's own list.
 * `window.refuse(constraints)` true makes a request fail as a refused one; `window.facing`, where set, is what every track's
 * `getSettings()` says of the way it faces; `window.oneCamera` lists only the first camera.
 */
function spy() {
  window.asked = [];
  window.streams = [];
  window.refuse = () => false;
  window.facing = null;
  const devices = navigator.mediaDevices;
  window.changes = []; // the times of each `devicechange`, which unticks the headphones' box (AU-21)
  devices.addEventListener('devicechange', () => window.changes.push(performance.now()));
  const ask = devices.getUserMedia.bind(devices);
  devices.getUserMedia = async (constraints) => {
    window.asked.push(JSON.parse(JSON.stringify(constraints)));
    if (window.refuse(constraints)) throw new DOMException('refused by the test', 'NotReadableError');
    // `window.small` gives a picture of 640 by 480 for a camera asked for by an exact id: another camera of another size.
    if (window.small && constraints.video?.deviceId?.exact) constraints = { ...constraints, video: { ...constraints.video, width: { exact: 640 }, height: { exact: 480 } } };
    const stream = await ask(constraints);
    window.streams.push(stream);
    return stream;
  };
  const list = devices.enumerateDevices.bind(devices);
  devices.enumerateDevices = async () => {
    const all = await list();
    if (!window.oneCamera) return all;
    const first = all.find((device) => device.kind === 'videoinput');
    return all.filter((device) => device.kind !== 'videoinput' || device === first);
  };
  const settings = MediaStreamTrack.prototype.getSettings;
  MediaStreamTrack.prototype.getSettings = function () {
    const said = settings.call(this);
    return this.kind === 'video' && window.facing ? { ...said, facingMode: window.facing } : said;
  };
}

function pageTest(name, body, options = {}) {
  test(name, { timeout: 240000 }, async () => {
    const opened = await openAndWait(browser, site, openPage, { init: spy, ...options });
    try {
      await body(opened.page, opened);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

const cameraState = (page) => page.evaluate(() => window.sensorium.cameraState());

/** The live tracks of every stream the browser gave the page, with the device each came from. */
const live = (page, kind = 'video') => page.evaluate((k) => window.streams.flatMap((s) => s.getTracks())
  .filter((t) => t.kind === k && t.readyState === 'live').map((t) => t.getSettings().deviceId), kind);

/** The picture constraints of the requests for a camera, in order. */
const askedVideo = (page) => page.evaluate(() => window.asked.filter((c) => c.video).map((c) => c.video));

const cameraIds = (page) => page.evaluate(async () => (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput').map((d) => d.deviceId));

async function cameraOn(page) {
  await useOwn(page, '#camera');
  await page.waitForFunction(() => window.sensorium.cameraState().on);
  await soon(page, () => window.sensorium.cameraState().cameras > 0, null, { within: 3 });
}

/** Presses "Flip camera" and waits for the flip to end. */
async function flip(page) {
  await page.locator('#flip-camera').click();
  await soon(page, () => !window.sensorium.cameraState().flipping, null, { within: 5 });
}

const note = (page) => page.locator('#camera-note').textContent();

pageTest('the first start wishes for the camera that faces the room, and a camera with no facing starts all the same', async (page) => {
  assert.equal(await page.locator('#flip-camera').isVisible(), false, 'no button before the camera runs');
  await cameraOn(page);
  const [first] = await askedVideo(page);
  assert.deepEqual(first.facingMode, { ideal: 'environment' }, 'the back camera is wished for');
  assert.equal(await page.evaluate(() => window.streams[0].getVideoTracks()[0].getSettings().facingMode), undefined, 'the made-up camera says nothing of its facing');
  // A demand, and not a wish, would have failed here.
  const demanded = await page.evaluate(() => navigator.mediaDevices.getUserMedia({ video: { facingMode: { exact: 'environment' } } }).then((s) => { s.getTracks().forEach((t) => t.stop()); return 'given'; }, (e) => e.name));
  assert.equal(demanded, 'OverconstrainedError');
  assert.equal((await live(page)).length, 1);
});

pageTest('with two cameras the button flips to the other, with one live picture track, and back; it is a plain button', async (page) => {
  await cameraOn(page);
  const ids = await cameraIds(page);
  assert.equal(ids.length, 2, 'two made-up cameras');
  const button = page.locator('#flip-camera');
  assert.equal(await button.isVisible(), true, 'the button shows while the camera runs');
  assert.equal(await button.evaluate((b) => b.tagName), 'BUTTON');
  assert.equal(await button.getAttribute('aria-pressed'), null, 'an act, not a state');
  assert.equal(await button.getAttribute('aria-label'), 'Flip camera');
  assert.equal(await button.evaluate((b) => b.closest('#stage-tools') !== null), true, 'with the picture\'s own buttons');
  const [start] = await live(page);
  const other = ids.find((id) => id !== start);
  await flip(page);
  assert.deepEqual(await live(page), [other], 'exactly one live picture track, from the other camera');
  assert.deepEqual((await askedVideo(page)).at(-1).deviceId, { exact: other }, 'the next camera is asked for by its id');
  let n = await draws(page);
  await drawnAfter(page, n);
  await drawnAfter(page, n + 1);
  assert.equal((await cameraState(page)).on, true);
  assert.match(await note(page), /The other camera is on\./);
  await flip(page);
  assert.deepEqual(await live(page), [start], 'a second press goes back');
  n = await draws(page);
  await drawnAfter(page, n);
  // By the keyboard: the button takes the focus and Enter presses it.
  await button.focus();
  await page.keyboard.press('Enter');
  await soon(page, () => !window.sensorium.cameraState().flipping, null, { within: 5 });
  await page.waitForFunction((id) => window.streams.flatMap((s) => s.getVideoTracks()).some((t) => t.readyState === 'live' && t.getSettings().deviceId === id), other);
  assert.deepEqual(await live(page), [other]);
});

// A camera that comes on brings a version of its own (WB-75), and a flip keeps it. The visit opens on 7: version 0 would stay whatever a flip did.
pageTest('a flip that works brings no new version: the camera is on already', async (page) => {
  const version = () => page.evaluate(() => [document.getElementById('app').dataset.version, document.getElementById('picture').dataset.drawnVersion].map(Number));
  await cameraOn(page);
  await drawnAfter(page, await draws(page));
  const [before, drawn] = await version();
  assert.ok(before > 0 && before !== 7, `the camera's version is ${before}`);
  assert.equal(drawn, before);
  const [start] = await live(page);
  await flip(page);
  const [now] = await live(page);
  assert.ok(now && now !== start, 'the other camera is on');
  await drawnAfter(page, await draws(page));
  assert.deepEqual(await version(), [before, before], 'the version stays, and is the one drawn');
}, { version: 7 });

pageTest('a flip to a camera of another size draws on at the new size, in place', async (page) => {
  await cameraOn(page);
  const before = await cameraState(page);
  await page.evaluate(() => { window.small = true; });
  await flip(page);
  const n = await draws(page);
  await drawnAfter(page, n);
  await drawnAfter(page, n + 1);
  assert.deepEqual(await page.evaluate(() => { const f = window.sensorium.cameraFrame(); return [f.width, f.height]; }), [640, 480], 'the frame is read at the new size');
  const after = await cameraState(page);
  assert.ok(after.seconds > before.seconds, 'the same clock');
  assert.equal((await live(page)).length, 1);
});

pageTest('where the track says which way it faces, the other way is demanded', async (page) => {
  await cameraOn(page);
  // The made-up cameras refuse a demanded facing, so each flip here then goes back: the flip's own request is the first after the press.
  let asked = (await askedVideo(page)).length;
  await page.evaluate(() => { window.facing = 'environment'; });
  await flip(page);
  let flipped = (await askedVideo(page))[asked];
  assert.deepEqual(flipped.facingMode, { exact: 'user' });
  assert.equal(flipped.deviceId, undefined, 'by the side, not by an id');
  assert.deepEqual([flipped.width, flipped.height], [{ ideal: 1280 }, { ideal: 720 }], 'with the same wish for the size');
  asked = (await askedVideo(page)).length;
  await page.evaluate(() => { window.facing = 'user'; });
  await flip(page);
  flipped = (await askedVideo(page))[asked];
  assert.deepEqual(flipped.facingMode, { exact: 'environment' });
  assert.equal((await live(page)).length, 1);
});

pageTest('with one camera the button stays hidden while the camera runs', async (page) => {
  await page.evaluate(() => { window.oneCamera = true; });
  await cameraOn(page);
  assert.equal((await cameraState(page)).cameras, 1);
  assert.equal(await page.locator('#flip-camera').isVisible(), false);
  assert.equal(await page.locator('#flip-camera').evaluate((b) => b.hidden && !b.disabled), true, 'hidden, not disabled');
});

pageTest('a refused flip goes back to the camera it had and says so; refused again, the camera stops with a line', async (page) => {
  await cameraOn(page);
  const [start] = await live(page);
  const other = (await cameraIds(page)).find((id) => id !== start);
  await page.evaluate((id) => { window.refuse = (c) => c.video?.deviceId?.exact === id; }, other);
  await flip(page);
  assert.deepEqual(await live(page), [start], 'the first camera runs, one live picture track');
  assert.match(await note(page), new RegExp(REFUSED.replace(/[.()]/g, '\\$&')));
  await page.waitForTimeout(1000);
  assert.match(await note(page), new RegExp(REFUSED.replace(/[.()]/g, '\\$&')), 'and still says it a second later');
  const n = await draws(page);
  await drawnAfter(page, n);
  await page.evaluate(() => { window.refuse = (c) => Boolean(c.video); });
  await page.locator('#flip-camera').click();
  await page.waitForFunction(() => !window.sensorium.cameraState().on);
  assert.deepEqual(await live(page), [], 'no track is live');
  assert.equal(await messageOf(page), STOPPED);
});

pageTest('after a flip, a stop and a start, the camera last used is asked for', async (page) => {
  await cameraOn(page);
  const [start] = await live(page);
  const other = (await cameraIds(page)).find((id) => id !== start);
  await flip(page);
  await useOwn(page, '#camera'); // Stop the camera
  await page.waitForFunction(() => !window.sensorium.cameraState().on);
  assert.deepEqual(await live(page), []);
  await cameraOn(page);
  assert.deepEqual((await askedVideo(page)).at(-1).deviceId, { ideal: other }, 'a wish for the camera last used');
  assert.equal((await askedVideo(page)).at(-1).facingMode, undefined, 'and no side, where none was known');
  // Which camera comes is the browser's choice: Chromium's made-up cameras give the first for a wished-for id.
  assert.equal((await live(page)).length, 1);
  // Where the side was known, the side is wished for.
  await page.evaluate(() => { window.facing = 'user'; });
  await flip(page); // asks for `environment`, which the made-up cameras refuse: it goes back, and the camera it has says `user`
  await useOwn(page, '#camera');
  await page.waitForFunction(() => !window.sensorium.cameraState().on);
  await cameraOn(page);
  assert.deepEqual((await askedVideo(page)).at(-1).facingMode, { ideal: 'user' });
});

pageTest('a flip keeps the room\'s box, the headphones\' box, the microphone and the clock; one flip at a time; Stop during a flip leaves nothing live', async (page) => {
  let n = await draws(page);
  await chooseProfile(page, LIGHT, 'camera-flip.json');
  await drawnAfter(page, n);
  await setSlider(page, '#intensity', 1);
  await cameraOn(page);
  // Drawn at 640, the smallest rung, so that the page keeps up on a busy runner.
  await page.locator('#draw-size').evaluate((select) => { select.value = '640'; select.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.evaluate(() => document.getElementById('hear-room').click()); // pressed in the page, as the headphones' box below
  await page.waitForFunction(() => window.sensorium.cameraState().heard?.samples > 0);
  // The box is pressed in the page, as live-sound.test.mjs presses, once the warm-up is over and no `devicechange` (which
  // unticks it, AU-21) has come for 2 seconds.
  await page.waitForFunction(() => performance.now() - (window.changes.at(-1) ?? 0) > 2000 && document.getElementById('picture').dataset.warm === 'done');
  await page.evaluate(() => document.getElementById('play-room').click());
  assert.equal(await page.locator('#play-room').isChecked(), true, 'the headphones\' box is ticked');
  await page.waitForFunction(() => window.sensorium.cameraState().playing?.first != null);
  const before = await cameraState(page);
  await flip(page);
  const after = await cameraState(page);
  assert.equal(await page.locator('#hear-room').isChecked(), true, 'the room\'s box is still ticked');
  assert.equal(await page.locator('#play-room').isChecked(), true, 'the headphones\' box is still ticked');
  assert.equal((await live(page, 'audio')).length, 1, 'one microphone track, live');
  assert.equal((await live(page)).length, 1, 'one picture track, live');
  assert.deepEqual(after.tracks.map((t) => `${t.kind} ${t.state}`).sort(), ['audio live', 'video live']);
  assert.ok(after.seconds > before.seconds, `the clock goes on (${before.seconds} then ${after.seconds})`);
  assert.equal(after.listening, 'running');
  assert.ok(after.playing?.first != null && after.playing.first === before.playing.first, 'the same stream of sounds plays on');
  assert.ok(after.guardDrawn >= before.guardDrawn, 'the guard was not reset');
  n = await draws(page);
  await drawnAfter(page, n);
  const later = await cameraState(page);
  assert.ok(later.seconds >= after.seconds && later.seconds > 3, 'no come-up from 0');
  // No microphone track and no player that the page does not show as on: unticked, both stop.
  await page.evaluate(() => document.getElementById('hear-room').click()); // pressed in the page, as the headphones' box above
  assert.equal(await page.locator('#hear-room').isChecked(), false);
  assert.deepEqual(await live(page, 'audio'), [], 'unticked, no microphone track');
  assert.equal((await cameraState(page)).playing?.level ?? 0, 0);
  // A press during a flip does nothing: two presses ask for one camera.
  const asked = (await askedVideo(page)).length;
  await page.evaluate(() => { const b = document.getElementById('flip-camera'); b.click(); b.click(); });
  await soon(page, () => !window.sensorium.cameraState().flipping, null, { within: 5 });
  assert.equal((await askedVideo(page)).length, asked + 1, 'one camera asked for');
  assert.equal((await live(page)).length, 1);
  // Stop pressed during a flip: nothing is left live once the browser has answered.
  const streams = await page.evaluate(() => window.streams.length);
  await page.evaluate(() => { document.getElementById('flip-camera').click(); document.getElementById('camera').click(); });
  await page.waitForFunction((k) => window.streams.length > k && !window.sensorium.cameraState().flipping, streams);
  await page.waitForTimeout(300);
  assert.equal((await cameraState(page)).on, false);
  assert.deepEqual(await live(page), [], 'no picture track live');
});
