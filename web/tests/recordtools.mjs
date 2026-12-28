// What the two test files of the camera's recording share (WB-76): camera-record.test.mjs and camera-record-ends.test.mjs. A page whose
// requests of the browser are noted and can be held, changed or failed (`spy`), and the steps of a visitor who records.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve, openPage, tempFolder, useOwn, pressControl, BROWSER_FLAGS, ROOT } from './support.mjs';
import { openAndWait, chooseProfile, choosePicture, setSlider, draws, drawnAfter } from './uitools.mjs';

export const FLAGS = ['--use-fake-device-for-media-stream=device-count=2', '--use-fake-ui-for-media-stream', '--js-flags=--expose-gc'];
export const PICTURE = path.join(ROOT, 'web/icon-32.png');
export const light = (name, vividness) => ({
  format: 1, name, class: 'test', about: 'For a test of the camera\'s recording. It stands for no substance.',
  effects: [{ effect: 'colour-enhancement', standing: 'guessed', source: 'For a test.', params: { vividness: { curve: [[0, 0], [1, vividness]] } } }],
});
export const WHILE = 'Recording the camera as it is, without sound. The effects come on when it plays.';
export const SHORT = 'That was too short to keep.';
export const WAITS = 'Your recording is made. It opens if the file you chose cannot be shown.';
export const FAILED = 'The camera could not be recorded.';
export const HOLDS = ' Only this page holds it, until you close it or open another picture or video.';
export const KEEP = ` To keep or share it, press "Save", then "Save video".${HOLDS}`;
export const OPENED = new RegExp(`^Your recording: \\d+ seconds?, without sound\\.${KEEP}$`);

/** The site, the browser and a folder of one test file, made and put away by its `useSuite()`. */
export const suite = { site: null, browser: null, folder: null };

export function useSuite() {
  before(async () => {
    suite.site = await serve();
    suite.folder = tempFolder('camera-record');
    const args = [...BROWSER_FLAGS, ...FLAGS];
    try {
      suite.browser = await chromium.launch({ args });
    } catch (error) {
      if (!process.env.CHROMIUM_EXECUTABLE) throw error;
      suite.browser = await chromium.launch({ args, executablePath: process.env.CHROMIUM_EXECUTABLE });
    }
  });
  after(async () => {
    await suite.browser?.close();
    await suite.site?.close();
    if (suite.folder) fs.rmSync(suite.folder, { recursive: true, force: true });
  });
}

/** Put in the page before it loads: what the page asks of the browser is noted, and the test can hold it, change it or make it fail. */
export function spy() {
  window.recorders = []; // each recorder made, with the kinds of its stream's tracks
  window.limit = 1e8; // milliseconds that stand in for the recording's ten seconds
  window.gate = null; // a promise that every reading of a picture waits for
  window.cameraGate = null; // and every request for a camera
  window.made = []; // the files the page made an address for, as weak references
  window.cameraStream = null; // a stream to give in the camera's place
  const Recorder = window.MediaRecorder;
  window.MediaRecorder = class extends Recorder {
    constructor(stream, options) {
      if (window.refuseRecorder) throw new DOMException('refused by the test', 'NotSupportedError');
      super(stream, options);
      this.kinds = stream.getTracks().map((track) => track.kind);
      this.bits = options.videoBitsPerSecond;
      this.addEventListener('start', () => { this.startedAt = performance.now(); });
      window.recorders.push(this);
    }

    start(...given) { this.at = performance.now(); super.start(...given); }

    stop() { if (window.slowRecorder) window.giveFile = () => super.stop(); else super.stop(); }
  };
  const later = window.setTimeout.bind(window);
  window.rested = 0; // how often the page's 2.5 seconds after a touch have run out
  window.setTimeout = (callback, ms, ...rest) => later(ms === 2500 ? (...given) => { callback(...given); window.rested += 1; } : callback, ms === 10000 ? window.limit : ms, ...rest);
  const every = window.setInterval.bind(window); // the page counts a recorder's 20 seconds to give its file one at a time: in turns of 10 ms where a test sets `quick`
  window.waits = 0;
  window.setInterval = (callback, ms, ...rest) => (ms === 1000 && window.quick ? every(() => { window.waits += 1; callback(); }, 10) : every(callback, ms, ...rest));
  const clock = performance.now.bind(performance);
  window.stopped = null; // a time at which the page's clock stands
  performance.now = () => window.stopped ?? clock();
  /** The page's clock stands at `seconds` of the recording. */
  window.stopAt = (seconds) => { window.stopped = window.recorders.at(-1).startedAt + seconds * 1000; };
  const bitmap = window.createImageBitmap.bind(window);
  window.createImageBitmap = async (...given) => { if (window.gate) await window.gate; return bitmap(...given); };
  const address = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (blob) => { window.made.push(new WeakRef(blob)); return address(blob); };
  const devices = navigator.mediaDevices;
  const ask = devices.getUserMedia.bind(devices);
  devices.getUserMedia = async (constraints) => {
    if (constraints.video && window.cameraGate) await window.cameraGate;
    if (constraints.video && window.cameraStream) return window.cameraStream();
    return ask(constraints.video ? { ...constraints, video: { ...constraints.video, width: { exact: 320 }, height: { exact: 240 } } } : constraints);
  };
  // A page that is left: a hidden page's animation frames do not come.
  let hidden = false;
  let held = [];
  Object.defineProperty(Document.prototype, 'hidden', { configurable: true, get: () => hidden });
  Object.defineProperty(Document.prototype, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
  const frame = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) => frame((time) => { if (hidden) held.push(callback); else callback(time); });
  window.leave = (gone) => {
    hidden = gone;
    document.dispatchEvent(new Event('visibilitychange'));
    if (gone) return;
    const late = held;
    held = [];
    for (const callback of late) frame(callback);
  };
  /** Holds `window[name]` shut; `open()` lets it go, `open(error)` fails it. */
  window.shut = (name) => {
    let settle;
    const gate = new Promise((resolve, reject) => { settle = [resolve, reject]; });
    gate.catch(() => {});
    window[name] = gate;
    window.open = (error) => { window[name] = null; if (error) settle[1](new Error(error)); else settle[0](); };
  };
}

export function pageTest(name, body, { problems = true, ...options } = {}) {
  test(name, { timeout: 240000 }, async () => {
    const opened = await openAndWait(suite.browser, suite.site, openPage, { version: null, tune: false, init: spy, ...options });
    try {
      await chooseProfile(opened.page, light('light', 1), 'light.json');
      await opened.page.waitForFunction(() => document.getElementById('profile-title').textContent.includes('light'));
      await setSlider(opened.page, '#intensity', 0.6);
      await body(opened.page, opened);
      if (problems) assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

export async function cameraOn(page) {
  await useOwn(page, '#camera');
  await page.waitForFunction(() => window.sensorium.cameraState().on);
}

/**
 * Turns the camera on and does `act` in the page at a frame drawn while the camera warms up, once it has been on for `from` seconds. Gives what
 * `act` gave. The watch is in the page before the camera is turned on: the warm-up lasts 3 seconds, and a look sent after it began can come too late.
 */
export async function whileWarming(page, act, from = 0) {
  await page.evaluate(`(() => {
    window.warmed = null;
    const picture = document.getElementById('picture');
    const observer = new MutationObserver(() => {
      const { on, seconds } = window.sensorium.cameraState();
      const { warm } = picture.dataset;
      if (!warm || (warm === 'counting' && !(on && seconds >= ${from}))) return;
      observer.disconnect();
      window.warmed = warm === 'counting' ? { got: (${act})() } : { missed: true };
    });
    observer.observe(picture, { attributes: true, attributeFilter: ['data-warm', 'data-draws'] });
  })()`);
  await cameraOn(page);
  const warmed = await (await page.waitForFunction(() => window.warmed)).jsonValue();
  assert.ok(!warmed.missed, `no frame was drawn from ${from} s of the camera to the end of its warm-up`);
  return warmed.got;
}

/** Two seconds are recorded, as the page counts them. */
export const twoSeconds = (page) => page.waitForFunction(() => Number(document.getElementById('record-seconds').textContent) >= 2 && !document.getElementById('record-count').hidden);

export async function record(page) {
  await pressControl(page, '#record');
  await twoSeconds(page);
}

/** The recording is on show: a video, and not the camera. */
export const opened = (page, options) => page.waitForFunction(() => !window.sensorium.cameraState().on && window.sensorium.videoElement() && document.getElementById('stage').dataset.recording === 'false', null, options);

/** What `look` gives, read in the page. */
export const lookNow = () => {
  const video = window.sensorium.videoElement();
  const camera = window.sensorium.cameraState();
  const note = document.getElementById('recording-note');
  const count = document.getElementById('record-count');
  return {
    camera: camera.on,
    tracks: camera.tracks.map((track) => track.state),
    note: note.hidden ? '' : note.textContent,
    button: document.getElementById('record').hidden ? null : document.getElementById('record').getAttribute('aria-label'),
    count: count.hidden ? null : count.textContent,
    recording: document.getElementById('stage').dataset.recording,
    recorders: window.recorders.map((one) => one.state),
    length: camera.on || !video ? null : video.duration,
    paused: camera.on || !video ? null : video.paused,
    version: document.getElementById('app').dataset.version,
    profile: document.getElementById('profile-title').textContent,
    intensity: document.getElementById('intensity').value,
  };
};
export const look = (page) => page.evaluate(lookNow);

/**
 * Saves the recording as an MP4 with the tab counted as hidden from the press to the end, and gives the recording's own file and the film.
 * [A save that plays the file waits while the tab is hidden, and says so (HK-16): so one that ends has decoded it.]
 */
export async function savedHidden(page) {
  await pressControl(page, '#save-open');
  await page.locator('#save-format').selectOption('mp4');
  await page.evaluate(() => { document.getElementById('save-video').click(); window.leave(true); });
  await page.waitForFunction(() => {
    const { state } = document.getElementById('save-video-box').dataset;
    return (state && state !== 'saving') || document.getElementById('save-video-status').textContent.includes('waits');
  }, null, { polling: 100 }); // a hidden page gives no animation frame
  const saved = await page.evaluate(() => ({ state: document.getElementById('save-video-box').dataset.state, words: document.getElementById('save-video-status').textContent, hidden: document.hidden }));
  await page.evaluate(() => window.leave(false));
  assert.equal(saved.state, 'done', saved.words);
  assert.equal(saved.hidden, true, 'the tab counted as hidden to the end');
  const base64 = await page.evaluate(async () => {
    const text = async (blob) => { const bytes = new Uint8Array(await blob.arrayBuffer()); let out = ''; for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(out); };
    const files = window.made.map((one) => one.deref()).filter(Boolean);
    return { own: await text(files.find((file) => file.name?.startsWith('recording.'))), film: await text(files.at(-1)), name: files.at(-1).name };
  });
  assert.match(base64.name, /^sensorium/);
  return { words: saved.words, own: Buffer.from(base64.own, 'base64'), film: Buffer.from(base64.film, 'base64') };
}

/** The camera is still on show, and the effects are drawn over it again. */
export async function goesOn(page, line) {
  await page.waitForFunction(() => document.getElementById('stage').dataset.recording === 'false');
  const now = await look(page);
  assert.equal(now.camera, true, 'the camera goes on');
  assert.deepEqual(now.tracks, ['live']);
  assert.equal(now.note, line);
  assert.equal(now.button, 'Record 10 seconds');
  await drawnAfter(page, await draws(page));
}

/**
 * A canvas in the camera's place, that `window.turn()` stands on its side. It gives a picture about each 33 ms. With `pairs` it gives every third
 * time two, as Chromium's made-up camera does now and then on a slow machine (docs/reports/WB-76.md): by a track made of frames, since a canvas's
 * own track gives one picture of such two (tried). Every other time a third comes with them, and all three are handed over in one go. [The recorder
 * goes by when a picture comes, not by its own time. Of two in one go it set the second a tick or more after the first in every pair measured, and
 * at one time, as on a machine of CI, only the second and the third: WB-77.]
 */
export function turning({ pairs = false } = {}) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: 320, height: 180 });
  const context = canvas.getContext('2d');
  const givers = [];
  let n = 0;
  const give = (late) => {
    n += 1;
    context.fillStyle = `hsl(${(n * 7) % 360} 60% 50%)`;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#fff';
    context.fillRect((n * 5) % canvas.width, 20, 30, 30);
    // A canvas gives a new recorder its picture by itself, so the next one waits a moment.
    if (performance.now() - (window.recorders.at(-1)?.at ?? -1000) > 200) for (const giver of givers) giver(late);
  };
  const draw = () => {
    give(0);
    if (pairs && n % 4 === 3) give(1000);
    setTimeout(draw, 33);
  };
  draw();
  window.turn = () => { [canvas.width, canvas.height] = [canvas.height, canvas.width]; };
  window.cameraStream = () => {
    if (!pairs) {
      const stream = canvas.captureStream(0);
      givers.push(() => { for (const track of stream.getVideoTracks()) if (track.readyState === 'live') track.requestFrame(); });
      return stream;
    }
    const track = new MediaStreamTrackGenerator({ kind: 'video' });
    const writer = track.writable.getWriter();
    let time = 0;
    let kept = null; // the first of a pair that goes with the second
    givers.push((late) => {
      if (track.readyState !== 'live') return;
      if (!late) time = Math.round(performance.now() * 1000); // microseconds
      const frame = new VideoFrame(canvas, { timestamp: time + late });
      if (n % 8 === 3) { kept = frame; return; }
      const together = kept ? [kept, frame, new VideoFrame(canvas, { timestamp: time + 2 * late })] : [frame];
      kept = null;
      for (const one of together) writer.write(one);
    });
    return new MediaStream([track]);
  };
}

/** A file is chosen whose reading waits. */
export async function chooseSlowly(page) {
  await page.evaluate(() => window.shut('gate'));
  await choosePicture(page, PICTURE);
}
export const photoShown = (page) => page.waitForFunction(() => !window.sensorium.cameraState().on && document.getElementById('picture').width === 32);
