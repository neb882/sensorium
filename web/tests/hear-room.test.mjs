// AU-20: the picture hears the room. Through Chromium's fake camera and fake microphone, each given a file made here with
// ffmpeg: one frame of a test pattern (320 by 240), the same every frame, and 4 seconds at 48 kHz, 2 of silence and 2 of a
// 1 kHz tone at a quarter of full scale, which the browser plays in a loop. With "Let the picture hear the room" ticked the
// microphone is heard live and the picture follows it; nothing is played; unticking, stopping the camera, a refusal and a
// track that ends by itself each stop it. The flags are per browser process, so this file launches a browser of its own.
// Nobody listens to anything.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { serve, openPage, BROWSER_FLAGS, ROOT, useOwn, tempFolder } from './support.mjs';
import { openAndWait, setSlider, draws, drawnAfter, chooseProfile, soon } from './uitools.mjs';

const HEARD = 'The microphone\'s sound is heard on this device to move the picture. It is never played, kept or sent.';

/** The test profile of check 4: vividness alone, which hears `level` by `depth`. It stands for nothing. */
const profileWith = (depth, name = 'hear-room') => ({
  format: 1,
  name,
  class: 'test',
  about: 'A profile for the tests of the room heard through the microphone (AU-20). It stands for no substance and its figures mean nothing.',
  effects: [{
    effect: 'colour-enhancement',
    standing: 'guessed',
    source: 'Chosen to exercise the page.',
    params: { vividness: { curve: [[0, 0], [1, 0.5]], hears: [{ feature: 'level', depth }] } },
  }],
});

let site, browser, folder;
before(async () => {
  folder = tempFolder('hear-room');
  const picture = path.join(folder, 'pattern.y4m');
  const sound = path.join(folder, 'tone.wav');
  const run = (args) => {
    const done = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { encoding: 'utf8' });
    assert.equal(done.status, 0, done.stderr);
  };
  run(['-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=1', '-frames:v', '1', '-pix_fmt', 'yuv420p', picture]);
  run(['-f', 'lavfi', '-i', "aevalsrc='if(gte(t,2),0.25*sin(2*PI*1000*t),0)':s=48000:d=4", '-ac', '1', '-c:a', 'pcm_s16le', sound]);
  site = await serve();
  const args = [
    ...BROWSER_FLAGS,
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    `--use-file-for-fake-video-capture=${picture}`,
    `--use-file-for-fake-audio-capture=${sound}`,
  ];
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

function pageTest(name, body, options = {}) {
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

// Every connection made in the page, kept so that the test can follow each path to the speakers. Put in place before the page loads.
function spyOnConnections() {
  window.connections = [];
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (target, ...rest) {
    window.connections.push({ from: this, to: target });
    // Each 5 ms block the sound thread hands the page, by the sound's own time (a sample of the features is 10 ms): the page takes in every one of them, but late while it
    // draws, so that a look every 20 ms of the page's clock found few on a slow machine, and too few to judge.
    if (this instanceof MediaStreamAudioSourceNode && target instanceof AudioWorkletNode) {
      const got = [];
      window.listened = got;
      target.port.addEventListener('message', ({ data }) => {
        const h = data.whole && window.sensorium.cameraState().heard;
        if (h) got.push({ t: h.samples / 100, energy: h.energy, level: h.level });
      });
    }
    return connect.call(this, target, ...rest);
  };
}

const cameraState = (page) => page.evaluate(() => window.sensorium.cameraState());
const slider = (page) => page.locator('.param[data-place="0"][data-param="vividness"] input').inputValue().then(Number);

async function cameraOn(page) {
  await useOwn(page, '#camera');
  await page.waitForFunction(() => window.sensorium.cameraState().on);
  await page.waitForFunction(() => document.getElementById('picture').dataset.warm === 'done');
}

async function tick(page) {
  await page.locator('#hear-room').check();
  await page.waitForFunction(() => {
    const s = window.sensorium.cameraState();
    return s.listening === 'running' && s.tracks.some((t) => t.kind === 'audio' && t.state === 'live');
  });
}

/**
 * Waits in the page until `when` (the source of a function of the camera's state) holds, then for a frame drawn after that
 * while it still holds, and reads in that same task the canvas's hash, its marks, the slider and the level heard.
 */
const frameWhen = (page, when) => page.evaluate(`new Promise((resolve) => {
  const holds = ${when};
  let seen = null;
  const look = () => {
    const canvas = document.getElementById('picture');
    const draws = Number(canvas.dataset.draws || 0);
    const state = window.sensorium.cameraState();
    if (!holds(state)) seen = null;
    else if (seen === null) seen = draws;
    else if (draws > seen) {
      const copy = document.createElement('canvas');
      copy.width = canvas.width;
      copy.height = canvas.height;
      const context = copy.getContext('2d', { willReadFrequently: true });
      context.drawImage(canvas, 0, 0);
      const data = context.getImageData(0, 0, copy.width, copy.height).data;
      let hash = 2166136261;
      for (let i = 0; i < data.length; i++) hash = Math.imul(hash ^ data[i], 16777619) >>> 0;
      const input = document.querySelector('.param[data-place="0"][data-param="vividness"] input');
      resolve({ hash, damp: canvas.dataset.damp, warm: canvas.dataset.warm, slider: input ? Number(input.value) : null, level: state.heard?.level ?? null });
      return;
    }
    requestAnimationFrame(look);
  };
  look();
})`);

const IN_TONE = '(s) => s.heard !== null && s.heard.level > 0.9';
const UNHEARD = '(s) => s.heard === null';

/** In one task: the canvas held against the frame last read from the camera, as camera.test.mjs does. */
const againstCamera = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => {
  const canvas = document.getElementById('picture');
  const frame = window.sensorium.cameraFrame();
  const copy = document.createElement('canvas');
  copy.width = canvas.width;
  copy.height = canvas.height;
  const context = copy.getContext('2d', { willReadFrequently: true });
  context.drawImage(canvas, 0, 0);
  const data = context.getImageData(0, 0, copy.width, copy.height).data;
  if (frame.width !== copy.width || frame.height !== copy.height) return resolve({ differ: -1 });
  let differ = 0;
  for (let i = 0; i < data.length; i++) if (data[i] !== frame.data[i]) differ += 1;
  resolve({ differ, damp: canvas.dataset.damp, warm: canvas.dataset.warm });
})));

pageTest('ticked, the room is heard live and the picture follows it, nothing is played, and unticking and Stop end the microphone', async (page) => {
  await chooseProfile(page, profileWith([[0, 0], [1, 0.5]]), 'hear-room.json');
  await setSlider(page, '#intensity', 1);
  await draws(page);
  await cameraOn(page);
  assert.equal(await page.locator('#hear-room').isVisible(), true, 'the box shows while the camera runs');
  assert.equal(await page.locator('#hear-room').isChecked(), false, 'and is off at the start of the camera');
  assert.deepEqual((await cameraState(page)).tracks.map((t) => [t.kind, t.state]), [['video', 'live']], 'unticked, the picture only');
  assert.equal((await cameraState(page)).heard, null);
  const deaf = await frameWhen(page, UNHEARD);
  assert.deepEqual([deaf.damp, deaf.warm, deaf.slider], ['1', 'done', 0.5], `unticked (${JSON.stringify(deaf)})`);

  // Ticked: the picture's track and the microphone's, both live, and the context running.
  await tick(page);
  const on = await cameraState(page);
  assert.deepEqual(on.tracks.map((t) => [t.kind, t.state]), [['video', 'live'], ['audio', 'live']]);
  assert.equal(on.listening, 'running');
  assert.match(await page.locator('#camera-note').textContent(), new RegExp(HEARD.replace(/[.']/g, '\\$&')));

  // Following the tone: the first 14.5 seconds of what is heard, every block of it.
  await page.waitForFunction(() => (window.listened.at(-1)?.t ?? 0) > 14.5);
  const heard = await page.evaluate(() => window.listened.slice());
  const loud = (h) => h.energy > 1e-3; // the tone's energy is about 0.03, the silence's about 0
  // An edge is a change that holds for HOLD seconds of readings. `energy` is one 5 ms block's, so one empty or dropped block
  // of the test's microphone in the middle of the tone reads as silence for one reading; counted as a fall, it put "0.5 to
  // 1.5 s after the fall" inside the tone (HK-17: CI's runner, 2026-12-08, a fall at 10.16 s with the level 0.99997 after
  // it; one empty block put into the page's hearing gives the same message). Until HK-17 every change of one reading was an
  // edge. A tone that stops, and a level that does not fall after it, still make a fall that holds for 2 seconds.
  const HOLD = 0.2; // seconds (guessed: ten readings; the tone and the silence each last 2 seconds)
  const edges = [];
  const blips = []; // changes that did not hold: the times, for the messages
  let state = loud(heard[0]);
  for (let i = 1; i < heard.length; i++) {
    if (loud(heard[i]) === state) continue;
    if (heard[heard.length - 1].t < heard[i].t + HOLD) break; // too near the end to tell
    if (heard.every((h) => h.t < heard[i].t || h.t >= heard[i].t + HOLD || loud(h) !== state)) {
      state = !state;
      edges.push({ t: heard[i].t, rising: state });
    } else blips.push(+heard[i].t.toFixed(3));
  }
  const counted = edges.filter((e) => e.t > 4);
  let checked = 0;
  for (let i = 0; i < counted.length - 1; i++) {
    if (!counted[i].rising || counted[i + 1].rising) continue;
    const [rise, fall] = [counted[i].t, counted[i + 1].t];
    if (fall + 1.5 > heard[heard.length - 1].t) continue;
    const during = heard.filter((h) => h.t >= rise + 0.5 && h.t <= rise + 1.5);
    const quiet = heard.filter((h) => h.t >= fall + 0.5 && h.t <= fall + 1.5);
    assert.ok(during.length > 10 && during.every((h) => h.level > 0.5), `0.5 to 1.5 s after the edge at ${rise.toFixed(2)} s the level is ${Math.min(...during.map((h) => h.level))} at least`);
    const near = (t) => JSON.stringify(heard.filter((h) => Math.abs(h.t - t) <= 0.1).map((h) => [+h.t.toFixed(3), +h.energy.toPrecision(2), +h.level.toFixed(3)]));
    assert.ok(quiet.length > 10 && quiet.every((h) => h.level < 0.2), `0.5 to 1.5 s after the edge at ${fall.toFixed(2)} s the level is ${Math.max(...quiet.map((h) => h.level))} at most (edges ${JSON.stringify(edges)}; [t, energy, level] round the fall ${near(fall)}; changes that did not hold at ${JSON.stringify(blips)})`);
    checked += 1;
  }
  assert.ok(checked >= 1, `a rise and the fall after it were checked (edges ${JSON.stringify(edges)}, changes that did not hold at ${JSON.stringify(blips)})`);

  // The picture follows it: in the tone, ticked draws other pixels than unticked.
  const loudFrame = await frameWhen(page, IN_TONE);
  assert.deepEqual([loudFrame.damp, loudFrame.warm], ['1', 'done'], `the guard softened neither side (${JSON.stringify(loudFrame)})`);
  assert.notEqual(loudFrame.hash, deaf.hash, 'in the tone, ticked draws other pixels than unticked');
  assert.ok(loudFrame.slider > 0.9, `in the tone vividness is ${loudFrame.slider}`);

  // No sound of the microphone plays: the page's player is not attached, and the only nodes joined to the speakers are AU-20's
  // gain of 0 and, while "Play the page's sounds in headphones" is ticked (AU-21), its player, which has no input. Unticked,
  // as here, the one path to the speakers runs through the gain of 0.
  assert.equal(await page.evaluate(() => window.sensorium.soundState().state), 'none');
  const paths = await page.evaluate(() => {
    const kind = (node) => (node instanceof AudioWorkletNode && node.numberOfInputs === 0 ? 'player' : node.constructor.name);
    const into = window.connections.filter((c) => c.to instanceof AudioDestinationNode);
    return {
      into: into.map((c) => [kind(c.from), c.from instanceof GainNode ? c.from.gain.value : null]),
      all: window.connections.map((c) => [kind(c.from), kind(c.to)]),
      gains: window.connections.filter((c) => c.from instanceof GainNode).map((c) => c.from.gain.value),
      ticked: document.getElementById('play-room').checked,
    };
  });
  assert.ok(paths.into.every(([from, gain]) => (from === 'GainNode' && gain === 0) || from === 'player'), `only the gain of 0 and the player reach the speakers (${JSON.stringify(paths)})`);
  assert.ok(paths.all.every(([, to]) => to !== 'player'), 'the player has no input');
  assert.equal(paths.ticked, false);
  assert.deepEqual(paths.into, [['GainNode', 0]], `unticked, the only way to the speakers is a gain of 0 (${JSON.stringify(paths)})`);
  assert.deepEqual(paths.all, [['MediaStreamAudioSourceNode', 'AudioWorkletNode'], ['AudioWorkletNode', 'GainNode'], ['GainNode', 'AudioDestinationNode']]);
  assert.deepEqual(paths.gains, [0]);

  // Unticking: the microphone's track ends, nothing is heard, and the frames are those of the box unticked from the next on.
  await page.locator('#hear-room').uncheck();
  await soon(page, () => window.sensorium.cameraState().listening === 'closed', null, { within: 3 });
  const off = await cameraState(page);
  assert.deepEqual(off.tracks.map((t) => [t.kind, t.state]), [['video', 'live'], ['audio', 'ended']]);
  assert.equal(off.heard, null);
  const deafAgain = await frameWhen(page, UNHEARD);
  assert.equal(deafAgain.slider, 0.5);
  assert.equal(deafAgain.hash, deaf.hash, 'unticked again, the frame is the frame unticked');
  assert.doesNotMatch(await page.locator('#camera-note').textContent(), /microphone/);

  // Ticked again, it starts afresh; with a depth of 0 the frame in the tone is the frame unticked.
  await page.evaluate(() => { window.listened = null; });
  await tick(page);
  assert.deepEqual((await cameraState(page)).tracks.map((t) => [t.kind, t.state]), [['video', 'live'], ['audio', 'live']], 'the ended entry goes');
  // By the first block the page took in, and not by a look at the count now: that one passes 3 seconds before a slow machine has answered.
  await page.waitForFunction(() => window.listened?.length > 0);
  const start = await page.evaluate(() => window.listened[0].t);
  assert.ok(start < 3, `an empty history: its first block is at ${start} s`);
  const before = await draws(page);
  await chooseProfile(page, profileWith([[0, 0], [1, 0]], 'hear-room-flat'), 'hear-room-flat.json');
  await drawnAfter(page, before);
  const flat = await frameWhen(page, IN_TONE);
  assert.deepEqual([flat.damp, flat.warm, flat.slider], ['1', 'done', 0.5], JSON.stringify(flat));
  assert.equal(flat.hash, deaf.hash, 'with a depth of 0, ticked in the tone draws the frame unticked');

  // Intensity 0 with the box ticked is the camera's frame unchanged.
  await chooseProfile(page, profileWith([[0, 0], [1, 0.5]]), 'hear-room.json');
  await setSlider(page, '#intensity', 0);
  await page.waitForFunction(`(${IN_TONE})(window.sensorium.cameraState())`);
  await drawnAfter(page, await draws(page));
  const zero = await againstCamera(page);
  assert.equal(zero.differ, 0, `at intensity 0 the canvas is the camera's frame (${JSON.stringify(zero)})`);

  // Stopping the camera ends both tracks and closes the context.
  await useOwn(page, '#camera');
  await soon(page, () => !window.sensorium.cameraState().on, null, { within: 3 });
  await soon(page, () => window.sensorium.cameraState().listening === 'closed', null, { within: 3 });
  const stopped = await cameraState(page);
  assert.deepEqual(stopped.tracks.map((t) => [t.kind, t.state]), [['video', 'ended'], ['audio', 'ended']]);
  assert.equal(stopped.heard, null);
  assert.equal(await page.locator('#hear-room').isVisible(), false);
}, { init: spyOnConnections });

pageTest('a refused microphone unticks the box and says why, and the camera runs on', async (page) => {
  await cameraOn(page);
  await page.locator('#hear-room').click(); // unticked again at once, so not `check()`, which waits for it to stay ticked
  await soon(page, () => !document.getElementById('hear-room').checked, null, { within: 3 });
  assert.match(await page.locator('#camera-note').textContent(), /The microphone was not allowed, so the picture does not hear the room\.$/);
  const state = await cameraState(page);
  assert.equal(state.on, true);
  assert.deepEqual(state.tracks.map((t) => [t.kind, t.state]), [['video', 'live']]);
  assert.equal(state.heard, null);
  await soon(page, () => window.sensorium.cameraState().listening === 'closed', null, { within: 3 });
  await drawnAfter(page, await draws(page)); // the camera is still drawn
}, {
  init: () => {
    const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = (wanted) => (wanted?.audio ? Promise.reject(new DOMException('refused for a test', 'NotAllowedError')) : ask(wanted));
  },
});

pageTest('a microphone track that ends by itself unticks the box and says so', async (page) => {
  await cameraOn(page);
  await tick(page);
  await page.evaluate(() => window.microphoneStream.getAudioTracks()[0].dispatchEvent(new Event('ended')));
  await soon(page, () => !document.getElementById('hear-room').checked, null, { within: 3 });
  assert.match(await page.locator('#camera-note').textContent(), /The microphone stopped, so the picture no longer hears the room\.$/);
  await soon(page, () => window.sensorium.cameraState().listening === 'closed', null, { within: 3 });
  const state = await cameraState(page);
  assert.equal(state.on, true);
  assert.deepEqual(state.tracks.map((t) => [t.kind, t.state]), [['video', 'live'], ['audio', 'ended']]);
  assert.equal(state.heard, null);
}, {
  init: () => {
    const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (wanted) => {
      const stream = await ask(wanted);
      if (wanted?.audio) window.microphoneStream = stream;
      return stream;
    };
  },
});

test('the page manual and PROFILES name the room heard, and the page keeps its camera words', () => {
  const manual = fs.readFileSync(path.join(ROOT, 'docs/page/camera.md'), 'utf8');
  assert.match(manual, /Let the picture hear the room/);
  assert.match(manual, /live\.js/);
  assert.match(manual, /listen-worklet\.js/);
  assert.match(fs.readFileSync(path.join(ROOT, 'docs/PROFILES.md'), 'utf8'), /Let the picture hear the room/);
  assert.match(fs.readFileSync(path.join(ROOT, 'web/index.html'), 'utf8'), /Let the picture hear the room/);
});
