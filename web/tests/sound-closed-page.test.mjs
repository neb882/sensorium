// AU-28: the button "Close your eyes" and the sound, in the page: on the test video, a round of 10 seconds, with a
// profile that changes only the sound, so that a slow machine's drawing takes no time from it (the drafts' own closed sounds are held
// in sound-closed.test.mjs). Pressed, the closed sound is what goes round; let go, the open track is back, sample for sample, and no render
// was asked for by either. A move of the slider just after a press is not held up by it, and is heard with the eyes
// shut. With the box unticked the worker is asked for nothing. On a still picture, which has no sound, the button still works.
// The samples come from the page's worker and from the nodes the browser was given; nobody listens to anything here.
//
// Broken to prove it (docs/reports/AU-28.md has each line): `sound.shut` taken out of `setEyes`.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { serve, launch, openPage, ROOT, useOwn } from './support.mjs';
import { chooseProfile, openAndWait, setSlider } from './uitools.mjs';
import { soundMark, soundSettled, soundState } from './soundtools.mjs';

const entry = (effect, params) => ({ effect, standing: 'guessed', source: 'test', params });
const PROFILE = {
  format: 1,
  name: 'closed-sound-test',
  class: 'test',
  about: 'A profile for the tests: a sound for open eyes and one for closed eyes, and no picture effect. It stands for no substance.',
  effects: [],
  sound: [entry('auditory-suppression', { muffling: [[0, 0], [1, 0.8]] }), entry('auditory-distortion', { mix: [[0, 0], [1, 0.6]] })],
  closed: { linger: 1.5, effects: [], sound: [entry('auditory-suppression', { muffling: [[0, 0], [0.3, 0.8]], cutoff: [[0, 700]] }), entry('auditory-distortion', { room: [[0, 0], [0.3, 0.8]] })] },
};

let site, browser;
before(async () => { site = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); await site?.close(); });

/** An init script: `window.__told` keeps the types the sound worker is sent, and `window.__nodes` every buffer node started. */
function hear() {
  const Native = window.Worker;
  window.__told = [];
  window.Worker = class extends Native {
    constructor(url, options) {
      super(url, options);
      this.sound = /\/sound\/worker\.js$/.test(String(url));
    }

    postMessage(message, transfer) {
      if (this.sound) window.__told.push({ type: message.type, intensity: message.intensity, eyes: message.eyes });
      return super.postMessage(message, transfer);
    }
  };
  const { start } = AudioBufferSourceNode.prototype;
  window.__nodes = [];
  AudioBufferSourceNode.prototype.start = function started(...args) {
    window.__nodes.push(this.buffer);
    return start.apply(this, args);
  };
}

const told = (page, type) => page.evaluate((t) => window.__told.filter((m) => m.type === t), type);
/** The time a change is given to come in: what `changeWhilePlaying` of sound-page.test.mjs gives a track to be made, and a round more. */
const HEARD = 60000;
const heardWith = (page, eyes) => page.waitForFunction((want) => { const s = window.sensorium.soundState(); return !s.busy && s.heard?.eyes === want && s.heard.serial === s.made.serial; }, eyes, { timeout: HEARD, polling: 50 });
/** Waits until the track the node playing holds is, over all its length, the worker's `which`: the whole track goes round. */
async function goesRound(page, which) {
  await page.waitForFunction(async (w) => {
    const { channels } = await window.sensorium.soundTrack(w);
    const heard = window.__nodes.at(-1);
    return window.sensorium.soundState().playing && channels.every((text, c) => {
      const x = new Float32Array(Uint8Array.from(atob(text), (v) => v.charCodeAt(0)).buffer);
      const y = heard.getChannelData(c);
      return x.length === y.length && x.every((v, n) => v === y[n]);
    });
  }, which, { timeout: HEARD, polling: 500 });
}

/** The page on the test video with that profile, no come-up and no come-down, playing. */
async function playing(page) {
  await useOwn(page, '#test-video');
  await page.locator('#test-video-note').waitFor({ state: 'visible' });
  let mark = await soundMark(page);
  await chooseProfile(page, PROFILE, 'closed-sound-test.json');
  await soundSettled(page, mark);
  for (const end of ['#rise', '#fall']) {
    if (await page.locator(end).inputValue() === 'none') continue;
    mark = await soundMark(page);
    await page.locator(end).selectOption('none');
    await soundSettled(page, mark);
  }
  if (!(await soundState(page)).playing) await page.locator('#play').click();
  await page.waitForFunction(() => window.sensorium.soundState().playing, null, { timeout: 10000 });
}

async function withPage(body) {
  const opened = await openAndWait(browser, site, openPage, { init: hear });
  try {
    await body(opened.page);
    assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
  } finally {
    await opened.page.close();
  }
}

test('pressed, the closed sound goes round, and let go the open track does, sample for sample, with no track made again; a slider moved after a press is not held up, and unticked the button changes no sound', { timeout: 300000 }, async () => {
  await withPage(async (page) => {
    await playing(page);
    const button = page.locator('#closed-eyes');
    const renders = (await told(page, 'render')).length;
    await button.click();
    await heardWith(page, true);
    await goesRound(page, 'closed');
    await button.click();
    await heardWith(page, false);
    await goesRound(page, 'made');
    assert.equal((await told(page, 'render')).length, renders, 'neither ran the open list');
    // The slider just after a press: the closed sound of the new setting comes in, and the open track of it never does.
    const switches = (await told(page, 'switch')).length;
    const { serial } = (await soundState(page)).made;
    const mark = await soundMark(page);
    await button.click();
    await setSlider(page, '#intensity', 0.9);
    const state = await soundSettled(page, mark, HEARD);
    assert.equal(state.made.serial, serial + 1, 'one track was made, that of the slider');
    assert.deepEqual([state.heard.eyes, state.heard.serial], [true, serial + 1]);
    assert.equal((await told(page, 'render')).at(-1).intensity, 0.9);
    assert.ok((await told(page, 'switch')).slice(switches).every((m) => m.eyes), 'only closed sounds came in');
    await button.click();
    await heardWith(page, false);
    // Unticked: the button asks the worker for nothing.
    const off = await soundMark(page);
    await page.locator('#sound-on').click();
    await soundSettled(page, off, HEARD);
    const asks = async () => page.evaluate(() => window.__told.filter((m) => ['switch', 'closed', 'render'].includes(m.type)).length);
    const before = await asks();
    await button.click();
    await page.waitForFunction(() => window.sensorium.soundState().eyes, null, { timeout: 10000 });
    await button.click();
    await page.waitForFunction(() => !window.sensorium.soundState().eyes && !window.sensorium.soundState().busy, null, { timeout: 10000 });
    assert.equal(await asks(), before, 'unticked, the button changes no sound');
  });
});

test('on a still picture, which has no sound, the button shuts and opens the eyes', { timeout: 120000 }, async () => {
  await withPage(async (page) => {
    await page.locator('#picture-file').setInputFiles(path.join(ROOT, 'web/sample.png'));
    await page.locator('#position').waitFor({ state: 'hidden' });
    // The same light profile: on a slow machine one drawing of a draft can keep a press waiting for longer than a click waits.
    await chooseProfile(page, PROFILE, 'closed-sound-test.json');
    await page.locator('#profile-title', { hasText: 'closed-sound-test' }).waitFor({ state: 'attached' });
    const button = page.locator('#closed-eyes');
    await button.click();
    await page.waitForFunction(() => document.getElementById('picture').dataset.eyes === 'closed', null, { timeout: 10000 });
    assert.equal(await button.getAttribute('aria-pressed'), 'true');
    assert.equal((await soundState(page)).state, 'none');
    await button.click();
    await page.waitForFunction(() => document.getElementById('picture').dataset.eyes === 'open', null, { timeout: 10000 });
  });
});
