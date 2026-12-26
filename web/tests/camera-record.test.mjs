// WB-76: ten seconds of the camera. This file proves: a press of the round button records the camera, shown plain meanwhile with no
// effect drawn, and after ten seconds the recording opens by itself as a video, plays (or waits, with reduced motion) in the same
// substance, strength and version, and the camera is off; "Save video" keeps every frame of it and says that it has no sound; the
// recorder is given one track, a picture, with the microphone's box ticked too; and each thing that can happen while it records ends as
// docs/page/camera.md says: a second press, the camera stopped or ending by itself, the page left, the track muted, a picture of another
// size, a file or a scene chosen before the press or after it, settings changed, the graphics lost, a flip under way, a recorder that
// fails. Under one second nothing is kept. It also proves where the button is not shown, that one tap stops a recording at 390 and 320
// wide and in the full view, that a recording is let go of when something else is chosen, and that the page's words on recording are true.
//
// Chromium's made-up cameras, two of them, asked for at 320 by 240 so that little is drawn, or a canvas in the camera's place where the
// size must change. One test records its ten seconds; in the others the page's limit is taken away and the test ends the recording, so
// that a slow machine is never cut off by it. Not checked: a phone, Safari, Firefox, a tab that is really hidden. Nothing here is shown to
// a person. What was broken to prove each: docs/reports/WB-76.md.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve, openPage, tempFolder, useOwn, pressControl, BROWSER_FLAGS, ROOT, ONE_STEP } from './support.mjs';
import { openAndWait, chooseProfile, choosePicture, setSlider, draws, drawnAfter, messageOf } from './uitools.mjs';
import { sceneShown } from './pagetools.mjs';
import { saveAndWait } from './savetools.mjs';

const FLAGS = ['--use-fake-device-for-media-stream=device-count=2', '--use-fake-ui-for-media-stream', '--js-flags=--expose-gc'];
const PICTURE = path.join(ROOT, 'web/icon-32.png');
const light = (name, vividness) => ({
  format: 1, name, class: 'test', about: 'For a test of the camera\'s recording. It stands for no substance.',
  effects: [{ effect: 'colour-enhancement', standing: 'guessed', source: 'For a test.', params: { vividness: { curve: [[0, 0], [1, vividness]] } } }],
});
const WHILE = 'Recording the camera as it is, without sound. The effects come on when it plays.';
const SHORT = 'That was too short to keep.';
const FAILED = 'The camera could not be recorded.';
const KEEP = ' It is in this page only, and goes when you close the page or choose something else. To keep or share it, press "Save" under the picture, then "Save video".';
const OPENED = new RegExp(`^Your recording: \\d+ seconds?, without sound\\.${KEEP}$`);

let site, browser, folder;
before(async () => {
  site = await serve();
  folder = tempFolder('camera-record');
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
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** Put in the page before it loads: what the page asks of the browser is noted, and the test can hold it, change it or make it fail. */
function spy() {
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
      window.recorders.push(this);
    }

    start(...given) { this.at = performance.now(); super.start(...given); }
  };
  const later = window.setTimeout.bind(window);
  window.setTimeout = (callback, ms, ...rest) => later(callback, ms === 10000 ? window.limit : ms, ...rest);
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

function pageTest(name, body, { problems = true, ...options } = {}) {
  test(name, { timeout: 240000 }, async () => {
    const opened = await openAndWait(browser, site, openPage, { version: null, tune: false, init: spy, ...options });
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

async function cameraOn(page) {
  await useOwn(page, '#camera');
  await page.waitForFunction(() => window.sensorium.cameraState().on);
}

/** Two seconds are recorded, as the page counts them. */
const twoSeconds = (page) => page.waitForFunction(() => Number(document.getElementById('record-seconds').textContent) >= 2 && !document.getElementById('record-count').hidden);

async function record(page) {
  await pressControl(page, '#record');
  await twoSeconds(page);
}

/** The recording is on show: a video, and not the camera. */
const opened = (page) => page.waitForFunction(() => !window.sensorium.cameraState().on && window.sensorium.videoElement() && document.getElementById('stage').dataset.recording === 'false');

const look = (page) => page.evaluate(() => {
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
});

/** The camera is still on show, and the effects are drawn over it again. */
async function goesOn(page, line) {
  await page.waitForFunction(() => document.getElementById('stage').dataset.recording === 'false');
  const now = await look(page);
  assert.equal(now.camera, true, 'the camera goes on');
  assert.deepEqual(now.tracks, ['live']);
  assert.equal(now.note, line);
  assert.equal(now.button, 'Record 10 seconds');
  await drawnAfter(page, await draws(page));
}

pageTest('ten seconds of the camera open by themselves and play, in the same substance, strength and version, and no effect is drawn meanwhile', async (page) => {
  await page.evaluate(() => { window.limit = 10000; });
  await cameraOn(page);
  await page.waitForFunction(() => window.sensorium.cameraState().cameras === 2 && document.getElementById('picture').dataset.warm === 'done');
  assert.equal(await page.locator('#flip-camera').isVisible(), true);
  await pressControl(page, '#closed-eyes');
  const was = await look(page);
  assert.notEqual(was.version, '0', 'a version of its own');
  await pressControl(page, '#record');
  // The counts of both kinds of draw in one task, now and once the camera has been drawn plain five times more.
  const from = await page.evaluate(() => {
    const { dataset } = document.getElementById('picture');
    window.counts = () => ({ effects: Number(dataset.draws), plain: Number(dataset.compareDraws ?? 0), seeing: document.getElementById('seeing-line').textContent });
    return window.counts();
  });
  const drawn = await page.waitForFunction((plain) => { const now = window.counts(); return now.plain >= plain + 5 && now; }, from.plain);
  const plain = await drawn.jsonValue();
  assert.equal(plain.effects, from.effects, 'no effect is drawn while it records');
  assert.equal(plain.seeing, 'What am I seeing: nothing is changed');
  const during = await look(page);
  assert.deepEqual([during.button, during.note, during.recording], ['Stop recording', WHILE, 'true']);
  assert.match(during.count, /^\d+ of 10$/);
  assert.equal(await page.locator('#record-count').getAttribute('aria-hidden'), 'true');
  assert.equal(await page.locator('#flip-camera').isVisible(), false, 'no flip while it records');
  assert.equal(await page.locator('#closed-eyes').getAttribute('aria-pressed'), 'false', 'the press opened the eyes');
  await opened(page);
  await page.waitForFunction(() => window.sensorium.videoElement().currentTime > 0.2 && !window.sensorium.videoElement().paused);
  const now = await look(page);
  assert.ok(now.length >= 9 && now.length < 60, `the clip is ${now.length} seconds long`);
  assert.deepEqual(now.tracks, ['ended'], 'the camera is off');
  assert.match(now.note, OPENED);
  assert.ok(now.note.startsWith(`Your recording: ${Math.round(now.length)} seconds`), now.note);
  for (const key of ['version', 'profile', 'intensity']) assert.equal(now[key], was[key], `the ${key} stays`);
  assert.equal(now.button, null);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'play', 'the focus is on Play');
  await drawnAfter(page, await draws(page));
});

pageTest('with reduced motion the recording waits for Play', async (page) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await cameraOn(page);
  await record(page);
  await pressControl(page, '#record');
  await opened(page);
  await page.waitForFunction(() => document.activeElement.id === 'play'); // the last thing the end does
  const now = await look(page);
  assert.equal(now.paused, true);
  assert.match(now.note, OPENED, 'a second press says nothing of an early end');
});

/**
 * A canvas in the camera's place, that `window.turn()` stands on its side. Each picture is given to the stream at least 33 ms after the
 * one before. [Chromium's made-up camera, on a sixth of a core, gives some two pictures a millisecond apart, and a played save can leave one
 * of such a pair out (lib/save-video.js, a known limit) or fail. docs/reports/WB-76.md.]
 */
function turning() {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: 320, height: 180 });
  const context = canvas.getContext('2d');
  const streams = [];
  let n = 0;
  const draw = () => {
    n += 1;
    context.fillStyle = `hsl(${(n * 7) % 360} 60% 50%)`;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#fff';
    context.fillRect((n * 5) % canvas.width, 20, 30, 30);
    // A canvas gives a new recorder its picture by itself, so the next one waits a moment.
    if (performance.now() - (window.recorders.at(-1)?.at ?? -1000) > 200) for (const stream of streams) for (const track of stream.getVideoTracks()) if (track.readyState === 'live') track.requestFrame();
    setTimeout(draw, 33);
  };
  draw();
  window.turn = () => { [canvas.width, canvas.height] = [canvas.height, canvas.width]; };
  window.cameraStream = () => { const stream = canvas.captureStream(0); streams.push(stream); return stream; };
}

/** The picture's frames in a file, counted by ffprobe. */
function framesOf(file) {
  const done = spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  assert.equal(done.status, 0, done.stderr);
  return Number.parseInt(done.stdout, 10);
}

pageTest('a save holds every frame of the recording and says it has no sound, also after the camera was on again', async (page) => {
  await page.evaluate(turning);
  await cameraOn(page);
  await record(page);
  await pressControl(page, '#record');
  await opened(page);
  await cameraOn(page);
  assert.equal((await look(page)).note, '', 'no note on a recording while the camera is on');
  await pressControl(page, '#camera');
  await opened(page);
  assert.match((await look(page)).note, OPENED, 'the recording is back');
  await pressControl(page, '#save-open');
  const saved = await saveAndWait(page, undefined, 'mp4');
  assert.equal(saved.state, 'done', saved.words);
  const base64 = await page.evaluate(async () => {
    const text = async (blob) => { const bytes = new Uint8Array(await blob.arrayBuffer()); let out = ''; for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(out); };
    const files = window.made.map((one) => one.deref()).filter(Boolean);
    return { own: await text(files.find((file) => file.name?.startsWith('recording.'))), saved: await text(files.at(-1)), names: files.map((file) => file.name) };
  });
  const own = path.join(folder, 'own');
  const film = path.join(folder, 'film');
  fs.writeFileSync(own, Buffer.from(base64.own, 'base64'));
  fs.writeFileSync(film, Buffer.from(base64.saved, 'base64'));
  assert.match(base64.names.at(-1), /^sensorium/);
  const [recorded, kept] = [framesOf(own), framesOf(film)];
  console.log(`# the recording has ${recorded} frames, the saved film ${kept}`);
  assert.ok(recorded >= 5, `${recorded} frames recorded`);
  assert.equal(kept, recorded, 'the same frames');
  assert.match(saved.words, /Without sound: a recording of the camera has none\./);
});

pageTest('no sound is recorded, with the microphone\'s box ticked', async (page) => {
  await cameraOn(page);
  await pressControl(page, '#hear-room');
  await page.waitForFunction(() => window.sensorium.cameraState().heard?.samples > 0);
  await pressControl(page, '#record');
  assert.deepEqual(await page.evaluate(() => window.recorders.map((one) => one.kinds)), [['video']]);
  await twoSeconds(page);
  await pressControl(page, '#record');
  await opened(page);
  assert.deepEqual((await look(page)).tracks, ['ended', 'ended'], 'the camera and the microphone are off');
});

pageTest('a second press within the first second keeps nothing, and the camera goes on with its warm-up started again', async (page) => {
  await cameraOn(page);
  await page.waitForFunction(() => document.getElementById('picture').dataset.warm === 'counting');
  const warm = await page.evaluate(() => {
    document.getElementById('record').click();
    const pressed = window.recorders.length;
    document.getElementById('record').click();
    return { pressed, before: window.sensorium.cameraState().seconds };
  });
  assert.equal(warm.pressed, 1, 'Record can be pressed in the camera\'s first three seconds');
  await goesOn(page, SHORT);
  const until = await page.evaluate(() => new Promise((resolve) => {
    const step = () => { if (document.getElementById('picture').dataset.warm === 'done') resolve(window.sensorium.cameraState().seconds); else requestAnimationFrame(step); };
    step();
  }));
  assert.ok(until >= warm.before + 3, `the warm-up is counted afresh: over at ${until}, from ${warm.before}`);
});

pageTest('"Stop the camera" ends the recording and opens it; under a second the page goes back as it does without one', async (page) => {
  await cameraOn(page);
  await page.evaluate(() => { document.getElementById('record').click(); document.getElementById('camera').click(); });
  await page.waitForFunction(() => !window.sensorium.cameraState().on);
  let now = await look(page);
  assert.deepEqual([now.note, now.length, now.tracks, await messageOf(page)], ['', null, ['ended'], '']);
  await cameraOn(page);
  await record(page);
  await pressControl(page, '#camera');
  await opened(page);
  now = await look(page);
  assert.deepEqual(now.tracks, ['ended']);
  assert.match(now.note, /^The recording ended when the camera stopped\. Your recording: /);
});

/** The camera's track ends as an unplugged camera's does. */
const unplug = () => { const { stream } = window.recorders.at(-1); const [track] = stream.getTracks(); track.stop(); track.dispatchEvent(new Event('ended')); };

pageTest('a camera that ends by itself ends the recording and opens it; under a second the page goes back with the line it has today', async (page) => {
  await cameraOn(page);
  await page.evaluate(`document.getElementById('record').click(); (${unplug})();`);
  await page.waitForFunction(() => !window.sensorium.cameraState().on);
  await page.waitForFunction(() => document.getElementById('message').textContent === 'The camera stopped.');
  assert.equal((await look(page)).note, '');
  await cameraOn(page);
  await record(page);
  await page.evaluate(`(${unplug})()`);
  await opened(page);
  assert.match((await look(page)).note, /^The recording ended when the camera stopped\. Your recording: /);
});

pageTest('a page that is left ends the recording, which opens once the page is shown; under a second the camera goes on', async (page) => {
  await cameraOn(page);
  await page.evaluate(() => { document.getElementById('record').click(); window.leave(true); });
  await page.evaluate(() => window.leave(false));
  await goesOn(page, SHORT);
  await record(page);
  await page.evaluate(() => window.leave(true));
  await page.waitForFunction(() => window.recorders.at(-1).state === 'inactive', null, { polling: 50 });
  await page.waitForTimeout(1000); // time in which it would open
  assert.equal((await look(page)).camera, true, 'nothing opens behind the visitor\'s back');
  await page.evaluate(() => window.leave(false));
  await opened(page);
  assert.match((await look(page)).note, /^The recording ended when you left the page\. Your recording: /);
});

pageTest('a muted track ends the recording and opens it; under a second the camera goes on', async (page) => {
  const mute = () => window.recorders.at(-1).stream.getTracks()[0].dispatchEvent(new Event('mute'));
  await cameraOn(page);
  await page.evaluate(`document.getElementById('record').click(); (${mute})();`);
  await goesOn(page, SHORT);
  await record(page);
  await page.evaluate(`(${mute})()`);
  await opened(page);
  assert.match((await look(page)).note, /^The recording ended when the camera stopped\. Your recording: /);
});

pageTest('a picture that changes shape ends the recording at once, and what opens plays to its end with no error', async (page) => {
  await page.evaluate(turning);
  await cameraOn(page);
  await record(page);
  await page.evaluate(() => window.turn());
  await opened(page);
  assert.match((await look(page)).note, /^The recording ended when the picture changed shape\. Your recording: /);
  assert.match(await page.evaluate(() => window.recorders[0].mimeType), /avc1/, 'H.264, the kind asked for first');
  const end = await page.evaluate(() => new Promise((resolve) => {
    const video = window.sensorium.videoElement();
    video.loop = false;
    const over = () => resolve({ error: video.error?.message ?? null, ended: video.ended, size: [video.videoWidth, video.videoHeight] });
    for (const name of ['ended', 'error']) video.addEventListener(name, over);
    if (video.error || video.ended) over();
    video.play().catch(() => {});
  }));
  assert.deepEqual(end, { error: null, ended: true, size: [320, 180] });
});

pageTest('a recording that breaks before its last frame is dropped with a line', async (page) => {
  await page.evaluate(turning);
  await cameraOn(page);
  await pressControl(page, '#record');
  // The video says it broke once it has been moved to its last frame.
  await page.evaluate(() => {
    const time = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
    window.toEnd = 0;
    Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', { ...time, set(value) { if (value > 1 && value < 1e6) { this.broke = true; window.toEnd += 1; } time.set.call(this, value); } });
    Object.defineProperty(HTMLMediaElement.prototype, 'error', { configurable: true, get() { return this.broke ? { message: 'made up' } : null; } });
  });
  await twoSeconds(page);
  await page.evaluate(() => window.turn());
  await goesOn(page, FAILED);
  assert.equal(await page.evaluate(() => window.toEnd), 1, 'the page looked at the last frame');
});

pageTest('a file or a scene chosen after the press wins, and the recording is let go of', async (page) => {
  await cameraOn(page);
  await record(page);
  await choosePicture(page, PICTURE);
  await page.waitForFunction(() => !window.sensorium.cameraState().on);
  let now = await look(page);
  assert.deepEqual([now.recorders, now.tracks, now.note, now.recording], [['inactive'], ['ended'], '', 'false']);
  assert.equal(await page.evaluate(() => window.made.length), 0, 'no recording was opened');
  await cameraOn(page);
  await record(page);
  await useOwn(page, '#test-video');
  await sceneShown(page);
  now = await look(page);
  assert.deepEqual([now.recorders, now.tracks, now.note], [['inactive', 'inactive'], ['ended'], '']);
});

/** A file is chosen whose reading waits. */
async function chooseSlowly(page) {
  await page.evaluate(() => window.shut('gate'));
  await choosePicture(page, PICTURE);
}
const photoShown = (page) => page.waitForFunction(() => !window.sensorium.cameraState().on && document.getElementById('picture').width === 32);

pageTest('a file chosen before the press and still being read wins as it comes, while the camera records', async (page) => {
  await cameraOn(page);
  await chooseSlowly(page);
  await record(page);
  await page.evaluate(() => window.open());
  await photoShown(page);
  const now = await look(page);
  assert.deepEqual([now.recorders, now.note, now.recording], [['inactive'], '', 'false']);
});

for (const when of ['before', 'after']) {
  pageTest(`a file chosen ${when} the press and still being read as the recording ends wins, and one that cannot be read leaves the recording`, async (page) => {
    for (const [round, broken] of [[1, null], [2, 'broken by the test']]) {
      await cameraOn(page);
      if (when === 'before') await chooseSlowly(page);
      await record(page);
      if (when === 'after') await chooseSlowly(page);
      await pressControl(page, '#record');
      await page.waitForFunction((n) => window.recorders.length === n && window.recorders.at(-1).state === 'inactive', round);
      await page.waitForTimeout(500); // time in which the recording would open
      assert.equal((await look(page)).camera, true, 'the recording waits for the file');
      await page.evaluate((error) => window.open(error), broken);
      if (!broken) {
        await photoShown(page);
        await page.waitForTimeout(500); // time in which the recording would come over it
        const now = await look(page);
        assert.deepEqual([now.length, now.note], [null, '']);
      } else {
        await opened(page);
        assert.match((await look(page)).note, OPENED);
        assert.equal(await messageOf(page), 'This file could not be read as a picture.', 'why the file did not come is still said');
      }
    }
  });
}

pageTest('a scene still being read as the recording ends wins', async (page) => {
  await cameraOn(page);
  await page.evaluate(() => window.shut('gate'));
  await useOwn(page, '[data-place="moss"]');
  await record(page);
  await pressControl(page, '#record');
  await page.waitForFunction(() => window.recorders.at(-1).state === 'inactive');
  await page.evaluate(() => window.open());
  await sceneShown(page);
  await page.waitForTimeout(500); // time in which the recording would come over it
  assert.deepEqual([await page.locator('#test-video-note').isVisible(), (await look(page)).note], [true, '']);
});

pageTest('substance, strength and version changed while it records: it goes on, and opens with what is set then', async (page) => {
  await cameraOn(page);
  await record(page);
  const before = await look(page);
  await chooseProfile(page, light('other', 2), 'other.json');
  await page.waitForFunction(() => document.getElementById('profile-title').textContent.includes('other'));
  await setSlider(page, '#intensity', 0.9);
  await pressControl(page, '#another');
  const during = await look(page);
  assert.deepEqual([during.recorders, during.recording], [['recording'], 'true']);
  assert.notEqual(during.version, before.version);
  await pressControl(page, '#record');
  await opened(page);
  const now = await look(page);
  assert.deepEqual([now.profile, now.intensity, now.version], [during.profile, '0.9', during.version]);
});

pageTest('the graphics lost while it records: the recording goes on, and opens and plays once they are back', async (page) => {
  await cameraOn(page);
  await record(page);
  await page.evaluate(() => new Promise((resolve) => {
    const canvas = document.getElementById('picture');
    window.graphics = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    canvas.addEventListener('webglcontextlost', () => setTimeout(resolve, 0), { once: true });
    window.graphics.loseContext();
  }));
  assert.deepEqual((await look(page)).recorders, ['recording']);
  await pressControl(page, '#record');
  await opened(page);
  assert.equal((await look(page)).paused, true, 'it does not run on unseen');
  await page.evaluate(() => window.graphics.restoreContext());
  await page.waitForFunction(() => window.sensorium.videoElement().currentTime > 0.1 && !window.sensorium.videoElement().paused);
  await drawnAfter(page, await draws(page));
});

pageTest('a press during a flip does nothing', async (page) => {
  await cameraOn(page);
  await page.waitForFunction(() => window.sensorium.cameraState().cameras === 2);
  await page.evaluate(() => window.shut('cameraGate'));
  await pressControl(page, '#flip-camera');
  await pressControl(page, '#record');
  const now = await look(page);
  assert.deepEqual([now.recorders, now.recording, now.note], [[], 'false', '']);
  await page.evaluate(() => window.open());
  await page.waitForFunction(() => !window.sensorium.cameraState().flipping);
  await record(page); // and once it is over the other camera is recorded
});

pageTest('a recorder that cannot start or fails leaves a line, and the camera goes on', async (page) => {
  await cameraOn(page);
  await page.evaluate(() => { window.refuseRecorder = true; });
  await pressControl(page, '#record');
  await goesOn(page, FAILED);
  await page.evaluate(() => { window.refuseRecorder = false; });
  await record(page);
  await page.evaluate(() => window.recorders.at(-1).dispatchEvent(new Event('error')));
  await goesOn(page, FAILED);
  await record(page); // it can be tried again, and the line is gone
  assert.equal((await look(page)).note, WHILE);
});

pageTest('no button over a picture, a photo, a scene or a video', async (page) => {
  assert.equal(await page.locator('#record').isVisible(), false, 'the sample picture');
  await choosePicture(page, PICTURE);
  await page.waitForFunction(() => document.getElementById('picture').width === 32);
  assert.equal(await page.locator('#record').isVisible(), false, 'a photo');
  await useOwn(page, '#test-video');
  await sceneShown(page);
  assert.equal(await page.locator('#record').isVisible(), false, 'a scene');
  await cameraOn(page);
  assert.equal(await page.locator('#record').isVisible(), true, 'the camera');
  await record(page);
  await pressControl(page, '#record');
  await opened(page);
  assert.equal(await page.locator('#record').isVisible(), false, 'a video');
});

for (const name of ['MediaRecorder', 'VideoEncoder']) {
  pageTest(`no button where the browser has no ${name}`, async (page) => {
    await cameraOn(page);
    assert.equal(await page.locator('#record').isVisible(), false);
  }, { init: `(${spy})(); delete window.${name};` });
}

/** The things on the bar that are seen, with the count at its widest, and the pairs of them that overlap. */
const bar = (page) => page.evaluate(() => {
  const seconds = document.getElementById('record-seconds');
  const was = seconds.textContent;
  seconds.textContent = '10';
  const seen = [...document.querySelectorAll('#transport > *, #stage-tools > *')].filter((one) => one.checkVisibility());
  const boxes = seen.map((one) => ({ id: one.id, box: one.getBoundingClientRect() }));
  seconds.textContent = was;
  const over = [];
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
    const wide = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
    const high = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
    if (wide > 0.5 && high > 0.5) over.push(`${a.id} and ${b.id}`);
  }));
  const picture = document.getElementById('frame').getBoundingClientRect();
  const out = boxes.filter(({ box }) => box.left < picture.left - 0.5 || box.right > picture.right + 0.5).map(({ id }) => id);
  return { ids: boxes.map(({ id }) => id), over, out, side: boxes.find(({ id }) => id === 'record')?.box.width };
});

/** The opacity a visitor sees the button at: its own and that of all it lies in. */
const opacity = (page) => page.evaluate(() => { let seen = 1; for (let one = document.getElementById('record'); one; one = one.parentElement) seen *= Number(getComputedStyle(one).opacity); return seen; });

/** A finger's tap, by the browser's own input. */
async function tap(page, selector) {
  const box = await page.locator(selector).boundingBox();
  const input = await page.context().newCDPSession(page);
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await input.detach();
}

for (const [width, height] of [[390, 844], [320, 568]]) {
  for (const full of [false, true]) {
    pageTest(`at ${width} wide${full ? ' in the full view' : ''} nothing on the bar overlaps, the button stays in sight while it records, and one tap stops it`, async (page) => {
      const session = await page.context().newCDPSession(page);
      await session.send('Emulation.setTouchEmulationEnabled', { enabled: true });
      await cameraOn(page);
      await page.waitForFunction(() => window.sensorium.cameraState().cameras === 2);
      if (full) {
        await page.evaluate(() => { document.documentElement.requestFullscreen = () => Promise.reject(new Error('not in a test')); });
        await pressControl(page, '#full-screen');
      }
      const before = await bar(page);
      assert.ok(before.ids.includes('record') && before.ids.includes('flip-camera'), before.ids.join(' '));
      assert.deepEqual([before.over, before.out, before.side], [[], [], 40]);
      // The steps after which the bar fades: a touch, and no focus and no pointer on the picture. The page's own mark of a touch goes
      // after a moment, and the fade is over a third of a second later.
      const quiet = async () => {
        await page.evaluate(() => { document.getElementById('picture').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' })); document.activeElement.blur(); });
        if (full) await page.waitForTimeout(3500); // there the mark is what must stay, so no end of it can be waited for
        else await page.waitForFunction(() => document.getElementById('stage').dataset.active === 'false');
        await page.waitForTimeout(600);
      };
      await quiet();
      const faded = await opacity(page);
      assert.ok(faded < 0.5, `without a recording the button fades (${faded})`);
      // A touch brings the controls back, and the button is pressed in the turn in which they take presses again.
      await tap(page, '#picture');
      await page.waitForFunction((view) => {
        if (view && document.getElementById('app').dataset.live !== 'true') return false;
        document.getElementById('record').click();
        return true;
      }, full);
      await twoSeconds(page);
      const during = await bar(page);
      assert.ok(during.ids.includes('record-count') && !during.ids.includes('flip-camera'), during.ids.join(' '));
      assert.deepEqual([during.over, during.out, during.side], [[], [], 40]);
      await quiet();
      assert.equal(await opacity(page), 1, 'while it records the button stays');
      assert.equal(await page.locator('#recording-note').isVisible(), true);
      await tap(page, '#record');
      await opened(page);
      if (!full) return;
      assert.match((await look(page)).note, /To keep or share it, leave full screen, press "Save", then "Save video"\.$/);
      // The note goes with the controls once the recording plays, and says the other words on the page.
      await page.waitForFunction(() => getComputedStyle(document.getElementById('recording-note')).opacity === '0');
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.getElementById('app').dataset.full === 'false');
      assert.match((await look(page)).note, OPENED);
    }, { width, height });
  }
}

pageTest('at 320 wide in the full view, held upright with an upright picture, the number stands alone beside the button, and nothing overlaps', async (page) => {
  await page.evaluate(turning);
  await page.evaluate(() => { window.turn(); document.documentElement.requestFullscreen = () => Promise.reject(new Error('not in a test')); });
  await cameraOn(page);
  await page.waitForFunction(() => window.sensorium.cameraState().cameras === 2);
  await pressControl(page, '#full-screen');
  const before = await bar(page);
  assert.deepEqual([before.over, before.out, before.ids.includes('flip-camera')], [[], [], true]);
  await page.evaluate(() => document.getElementById('record').click());
  await twoSeconds(page);
  const during = await bar(page);
  assert.deepEqual([during.over, during.out, during.side], [[], [], 40]);
  assert.match(await page.locator('#record-count').innerText(), /^\d+$/);
}, { width: 320, height: 568 });

pageTest('a recording is let go of when something else is chosen', async (page) => {
  await cameraOn(page);
  await record(page);
  await pressControl(page, '#record');
  await opened(page);
  const held = () => page.evaluate(() => window.made.filter((one) => one.deref()?.name?.startsWith('recording.')).length);
  assert.equal(await held(), 1);
  await choosePicture(page, PICTURE);
  await page.waitForFunction(() => document.getElementById('picture').width === 32);
  await page.evaluate(() => { window.recorders = []; });
  await page.waitForFunction(() => { window.gc(); return window.made.every((one) => !one.deref()?.name?.startsWith('recording.')); }, null, { polling: 200, timeout: ONE_STEP });
});

test('the page never says that nothing is recorded without "unless you press Record"', () => {
  for (const file of ['web/app.js', 'web/index.html']) {
    const words = fs.readFileSync(path.join(ROOT, file), 'utf8');
    for (const [, after_] of words.matchAll(/nothing is recorded([^.]*)/gi)) assert.match(after_, /^ unless you press Record/, file);
  }
  const page = fs.readFileSync(path.join(ROOT, 'web/index.html'), 'utf8');
  assert.match(page, /If you press Record, up to ten seconds are kept in this page until you close it or choose something else\./);
  assert.match(fs.readFileSync(path.join(ROOT, 'web/app.js'), 'utf8'), /Nothing is recorded unless you press Record, and nothing is sent\./);
});
