// AU-24: what the page tells an iPhone its sound is for (web/lib/sound/audio-session.js), with a stand-in for
// `navigator.audioSession`, which no browser of the tests has. The page opens on the test video as on a later visit, with its
// sound held back until a press, as a browser holds it (`holdSoundBack`, as in opening.test.mjs).
//   - Nothing is said as the page loads; `playback` at the press that starts the sound; `play-and-record` while "Let the picture
//     hear the room" is ticked, and `playback` once it is unticked and once the camera stops.
//   - The page works the same with no `audioSession` and with one that throws.
//   - The module alone, in node: `playback` is not said outside a press or while a microphone is heard, and a microphone stopped
//     late does not speak for the next one.
// Nobody has tried it on a phone. Nobody listens to anything here.
//
// Broken to prove it (docs/reports/AU-24.md has each line): the look at the press taken out, `playback` said while a microphone is
// heard, a `doneHearing` that does not look at who is heard, and `say` without its `try`.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serve, openPage, useOwn, BROWSER_FLAGS } from './support.mjs';
import { ready } from './pagetools.mjs';

let site, browser;
before(async () => {
  site = await serve();
  const args = [...BROWSER_FLAGS, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'];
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

/** Holds each AudioContext back until a press (`holdSoundBack` of opening.test.mjs), and puts the stand-in `kind` in place. */
const init = (kind) => `(${(which) => {
  const Real = window.AudioContext;
  const resume = Real.prototype.resume;
  const presses = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'touchend', 'keydown'];
  window.AudioContext = class extends Real {
    constructor(...args) {
      super(...args);
      this.suspend();
    }

    resume() {
      const event = window.event;
      return event?.isTrusted && presses.includes(event.type) ? resume.call(this) : Promise.resolve();
    }
  };
  // The browser's own word on a press is not used: the test tool's looks into the page count as presses to Chrome, so that it
  // says one is active as the page loads. This one counts a real press for 5 seconds, as Chrome does.
  let pressed = -Infinity;
  for (const type of presses) window.addEventListener(type, (event) => { if (event.isTrusted) pressed = performance.now(); }, true);
  Object.defineProperty(navigator, 'userActivation', { configurable: true, value: { get isActive() { return performance.now() - pressed < 5000; } } });
  window.__types = [];
  if (which === 'none') return;
  Object.defineProperty(navigator, 'audioSession', { configurable: true, value: {
    get type() { return window.__types.at(-1) ?? 'auto'; },
    set type(value) {
      window.__types.push(value);
      if (which === 'throws') throw new DOMException('refused for a test', 'InvalidStateError');
    },
  } });
}})(${JSON.stringify(kind)})`;

/** The page as a later visit opens it, on the test video, which plays. */
async function visit(kind, body) {
  const opened = await openPage(browser, site, { start: null, tune: false, init: { content: init(kind) } });
  const { page } = opened;
  try {
    await ready(page);
    await page.waitForFunction(() => document.getElementById('play').textContent === 'Pause', null, { timeout: 30000 });
    await page.waitForFunction(() => window.sensorium.soundState().context === 'suspended', null, { timeout: 30000 });
    await page.waitForTimeout(1000); // the player asks for its sound here too, with no press
    await body(page);
    assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
  } finally {
    await page.close();
  }
}
const types = (page) => page.evaluate(() => [...window.__types]);
const running = (page) => page.waitForFunction(() => window.sensorium.soundState().context === 'running', null, { timeout: 20000 });
const hears = (page, on) => page.waitForFunction((want) => (window.sensorium.cameraState().heard !== null) === want, on, { timeout: 30000 });
async function cameraOn(page) {
  await useOwn(page, '#camera');
  await page.waitForFunction(() => window.sensorium.cameraState().on, null, { timeout: 30000 });
}

test('nothing is said as the page loads, `playback` at the press that starts the sound, `play-and-record` while the room is heard and `playback` after it', { timeout: 180000 }, async () => {
  await visit('kept', async (page) => {
    assert.deepEqual(await types(page), [], 'nothing before a press');
    await page.locator('#picture').click();
    await running(page);
    const pressed = await types(page);
    assert.ok(pressed.length >= 1 && pressed.every((type) => type === 'playback'), `after the press: ${pressed}`);
    await cameraOn(page);
    assert.equal((await types(page)).includes('play-and-record'), false, 'the camera alone records no sound');
    await page.locator('#hear-room').check();
    assert.equal((await types(page)).at(-1), 'play-and-record', 'with the box ticked');
    await page.locator('#hear-room').uncheck();
    assert.equal((await types(page)).at(-1), 'playback', 'after it');
    // The camera stopped while the room is heard.
    await page.locator('#hear-room').check();
    assert.equal((await types(page)).at(-1), 'play-and-record');
    await page.evaluate(() => document.getElementById('camera').click());
    await page.waitForFunction(() => !window.sensorium.cameraState().on, null, { timeout: 30000 });
    assert.equal((await types(page)).at(-1), 'playback', 'after the camera');
  });
});

for (const [kind, words] of [['none', 'no `audioSession`'], ['throws', 'an `audioSession` that throws']]) {
  test(`with ${words} the sound starts with the press, and the room is heard and let go of, as before`, { timeout: 180000 }, async () => {
    await visit(kind, async (page) => {
      assert.equal(await page.evaluate(() => 'audioSession' in navigator), kind !== 'none');
      await page.locator('#picture').click();
      await running(page);
      await cameraOn(page);
      await page.locator('#hear-room').check();
      await page.waitForFunction(() => window.sensorium.cameraState().tracks.some((t) => t.kind === 'audio' && t.state === 'live'), null, { timeout: 20000 });
      await hears(page, true);
      await page.locator('#hear-room').uncheck();
      await hears(page, false);
      assert.equal((await types(page)).length > 0, kind === 'throws', 'it was tried where there is one');
    });
  });
}

test('the module alone: `playback` only inside a press and while no microphone is heard, and a microphone stopped late does not speak for the next', async () => {
  const said = [];
  const press = { isActive: false };
  const was = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userActivation: press, audioSession: { set type(value) { said.push(value); } } } });
  try {
    const { sayPlaying, sayHearing, doneHearing } = await import('../lib/sound/audio-session.js');
    const heardSince = () => said.splice(0);
    sayPlaying();
    assert.deepEqual(heardSince(), [], 'outside a press');
    doneHearing({});
    assert.deepEqual(heardSince(), [], 'a stop with nothing heard, as at every picture shown');
    press.isActive = true;
    sayPlaying();
    assert.deepEqual(heardSince(), ['playback']);
    const one = {}, two = {};
    sayHearing(one);
    sayPlaying();
    assert.deepEqual(heardSince(), ['play-and-record'], '`playback` is not said while the room is heard');
    doneHearing(one);
    doneHearing(one);
    assert.deepEqual(heardSince(), ['playback'], 'once');
    sayHearing(one);
    sayHearing(two);
    doneHearing(one);
    assert.deepEqual(heardSince(), ['play-and-record', 'play-and-record'], 'the first stopped late, while the second is heard');
    doneHearing(two);
    assert.deepEqual(heardSince(), ['playback']);
  } finally {
    if (was) Object.defineProperty(globalThis, 'navigator', was); else delete globalThis.navigator;
  }
});
