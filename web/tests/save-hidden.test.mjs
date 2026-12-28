// HK-16: a save waits while the tab is hidden. A browser calls neither `requestVideoFrameCallback` nor `requestAnimationFrame`
// for a hidden tab. Headless Chromium does not stop them for a page that is only behind another, so each page here fakes being
// hidden (`fakeHidden`): it sets its own `document.hidden` and `document.visibilityState`, sends `visibilitychange`, and holds
// back the page's two callbacks until it is shown again, when it calls them late. The real video keeps playing under it unless
// the save pauses it. A known limit: a real hidden tab also slows timers and may pause a video by itself, which is not faked.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, tempFolder, ROOT, uv, useOwn } from './support.mjs';
import { openAndWait, chooseProfile } from './uitools.mjs';
import { loadClip } from './videotools.mjs';
import { readFolder } from './tracertools.mjs';
import { findFfmpeg, decodeWebm, encodeClip, meanLevels } from './savetools.mjs';
import { saveIn } from './decodetools.mjs';

const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));
const FPS = 24;
// The waits the direct saves are given, and how long each is held hidden: longer than the stall wait, and than all the moves a
// save makes before it gives up on a frame and starts again, so that a save that counted hidden time ends or gives up while
// it is hidden. [With 3 and 0.6 seconds held for 4, a save that counted hidden time was still trying when the page was shown,
// went back for every frame it had missed, and gave all 48.]
const WAITS = { stall: 1500, settle: 400 };
const HOLD = 8000;
const NOTE_WORDS = /A video saves behind other windows where this browser can decode it without playing it; where it cannot, the save waits while this tab is in the background\./;
const WAIT_WORDS = /^Saving waits while this tab is in the background\. Come back to this tab and it goes on\.$/;

let site, browser, folder, ffmpeg, discClip, longClip;
before(async () => {
  ffmpeg = findFfmpeg();
  folder = tempFolder('save-hidden');
  site = await serve();
  browser = await launch();
  const frames = path.join(folder, 'disc');
  uv(['sensorium', 'synth', 'disc', frames]);
  const disc = readFolder(frames); // 24 frames of 160 by 120: one turn of the disc
  const maker = await openPage(browser, site);
  try {
    discClip = await encodeClip(maker.page, disc, { fps: FPS, repeat: 2 }); // 2 seconds at 24 frames a second, 48 frames
    longClip = await encodeClip(maker.page, disc, { fps: FPS, repeat: 4 }); // 4 seconds, 96 frames
  } finally {
    await maker.page.close();
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/**
 * A test with its own page that fakes being hidden, closed afterwards, that must end with no console errors. The page has no
 * `VideoDecoder` (WB-55), so that its saves of a chosen video use the played reader, whose waits these tests hold, as a browser
 * with no decoder does; where `init` is given, that script is put in the page instead.
 */
function pageTest(name, body, timeout = 240000, init = `delete window.VideoDecoder; (${fakeHidden})();`) {
  test(name, { timeout }, async () => {
    const opened = await openAndWait(browser, site, openPage, { init });
    try {
      await body(opened.page, opened);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

/**
 * Put in the page before it loads: `window.tab.hide()` and `window.tab.show()`. Hidden, `document.hidden` is true, and the
 * callbacks of `requestAnimationFrame` and `requestVideoFrameCallback` that come due are held; shown, they are called a turn
 * after `visibilitychange`, with what they were given then, as frames presented late. `tab.video` is the last <video> that
 * was played or moved, and `tab.moved` how far its time went while it was hidden last. Where `tab.hideOn` is 'play' or
 * 'move', the next play or move of a video hides the page at once, under way, for `tab.hold` milliseconds. Where
 * `tab.skipAt` is a number, the callback of that presented frame of a playing video is passed over, so that the save goes
 * back for a frame with moves.
 */
function fakeHidden() {
  let hidden = false;
  let next = 1;
  const ids = new Map(); // the page's number for an animation frame: the browser's
  const heldFrames = new Map();
  const heldVideo = [];
  Object.defineProperty(Document.prototype, 'hidden', { configurable: true, get: () => hidden });
  Object.defineProperty(Document.prototype, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
  const raf = window.requestAnimationFrame.bind(window);
  const caf = window.cancelAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) => {
    const id = next++;
    ids.set(id, raf((time) => {
      ids.delete(id);
      if (hidden) heldFrames.set(id, callback); else callback(time);
    }));
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    if (ids.has(id)) caf(ids.get(id));
    ids.delete(id);
    heldFrames.delete(id);
  };
  const tab = {
    video: null, moved: null, at: null, hideOn: null, hold: 0, skipAt: null, presented: 0, hides: 0,
    hide() {
      hidden = true;
      tab.hides += 1;
      tab.at = tab.video ? tab.video.currentTime : null;
      document.dispatchEvent(new Event('visibilitychange'));
    },
    show() {
      tab.moved = tab.video && tab.at !== null ? tab.video.currentTime - tab.at : null;
      hidden = false;
      document.dispatchEvent(new Event('visibilitychange'));
      setTimeout(() => {
        for (const call of heldVideo.splice(0)) call();
        const frames = [...heldFrames.values()];
        heldFrames.clear();
        for (const call of frames) call(performance.now());
      }, 0);
    },
    trigger(kind) {
      if (tab.hideOn !== kind) return;
      tab.hideOn = null;
      tab.hide();
      setTimeout(() => tab.show(), tab.hold);
    },
  };
  window.tab = tab;
  const request = HTMLVideoElement.prototype.requestVideoFrameCallback;
  HTMLVideoElement.prototype.requestVideoFrameCallback = function held(callback) {
    const video = this;
    return request.call(video, function wrapped(now, metadata) {
      if (hidden) { heldVideo.push(() => callback(now, metadata)); return; }
      if (tab.skipAt !== null && !video.paused && !video.seeking && ++tab.presented === tab.skipAt) {
        request.call(video, wrapped); // passed over: the save is told of the frame after it
        return;
      }
      callback(now, metadata);
    });
  };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function played() {
    tab.video = this;
    const promise = play.call(this);
    tab.trigger('play');
    return promise;
  };
  const time = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
  Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', {
    ...time,
    set(value) {
      tab.video = this;
      time.set.call(this, value);
      tab.trigger('move');
    },
  });
}

/**
 * Saves the disc clip through the example profile at 1 by calling `saveVideo` in the page with WAITS, hidden as `plan` says
 * ({ hideOn, atFrame, skipAt }: the page is hidden at the first play or move after frame `atFrame` is drawn, for HOLD), or
 * never where `plan` is null. Resolves with { error, frames, words, waits: [the onWait calls], moved, hides, bytes }.
 */
async function savedInPage(page, plan) {
  const result = await page.evaluate(async ({ profileData, text, waits, plan, hold }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer } = await import('./lib/render.js');
    const { parseProfile } = await import('./lib/profile.js');
    const { prototypeEntries } = await import('./lib/prototypes.js');
    const { saveVideo } = await import('./lib/save-video.js');
    const modules = (await import('./effects/index.js')).default;
    const effects = await (await fetch('effects.json')).json();
    const soundEffects = await (await fetch('sound-effects.json')).json();
    const catalogue = [...effects, ...prototypeEntries(modules, effects)];
    const moduleMap = new Map(modules.map((m) => [m.name, m]));
    const profile = parseProfile(profileData, catalogue, (name) => moduleMap.has(name), 'example', soundEffects);
    const renderer = createRenderer(createGpu(document.createElement('canvas')), (name) => moduleMap.get(name));
    const file = new File([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], 'input.webm', { type: 'video/webm' });
    const tab = window.tab;
    tab.hold = hold;
    tab.skipAt = plan?.skipAt ?? null;
    tab.presented = 0;
    tab.hides = 0;
    tab.moved = null;
    const calls = [];
    try {
      const saved = await saveVideo({
        source: { file, width: 160, height: 120, duration: 2 }, renderer, profile, intensity: 1, overrides: {}, waits, reader: 'played',
        onProgress: ({ frames }) => { if (plan && frames === plan.atFrame) tab.hideOn = plan.hideOn; },
        onWait: (waiting) => calls.push(waiting),
      });
      const bytes = new Uint8Array(await saved.blob.arrayBuffer());
      let out = '';
      for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return { error: null, frames: saved.frames, waits: calls, moved: tab.moved, hides: tab.hides, bytes: btoa(out) };
    } catch (error) {
      return { error: error.message, frames: null, waits: calls, moved: tab.moved, hides: tab.hides, bytes: null };
    } finally {
      tab.hideOn = null;
      tab.skipAt = null;
    }
  }, { profileData: example, text: discClip.toString('base64'), waits: WAITS, plan, hold: HOLD });
  return { ...result, bytes: result.bytes ? Buffer.from(result.bytes, 'base64') : null };
}

/** Decodes a save's bytes with ffmpeg into `name` under the test's folder. */
function decoded(bytes, name) {
  const file = path.join(folder, `${name}.webm`);
  fs.writeFileSync(file, bytes);
  return decodeWebm(ffmpeg, file, path.join(folder, name));
}

/** Checks a hidden save against one never hidden: no error, the same number of frames, frames 0, 24 and 47 within 3 levels. */
function sameAsShown(hidden, shown, name) {
  assert.equal(shown.error, null, `the save never hidden: ${shown.error}`);
  assert.equal(hidden.hides, 1, 'the page was hidden once during the save (twice: the save gave up on a frame while hidden and started again)');
  assert.equal(hidden.error, null, `the save hidden for ${HOLD} ms ends with no error: ${hidden.error}`);
  const a = decoded(hidden.bytes, `${name}-hidden`);
  const b = decoded(shown.bytes, `${name}-shown`);
  assert.equal(b.count, 48, `the save never hidden has ${b.count} frames`);
  assert.equal(a.count, b.count, `the hidden save has ${a.count} frames, the save never hidden ${b.count}`);
  for (const i of [0, 24, 47]) {
    const off = meanLevels(a.rgb[i], b.rgb[i]);
    assert.ok(off <= 3, `frame ${i} of the hidden save is ${off.toFixed(2)} levels off the save never hidden`);
  }
  assert.deepEqual(hidden.waits, [true, false], 'onWait is called once as the wait starts and once as it ends');
}

pageTest('HK-16: a save hidden while it plays through, at about frame 20 of 48, for longer than its stall wait, waits with its video paused and gives the file of a save never hidden', async (page) => {
  const shown = await savedInPage(page, null);
  const hidden = await savedInPage(page, { hideOn: 'play', atFrame: 20 });
  console.log(`# hidden while playing: ${hidden.error ?? `${hidden.frames} frames`}, the video moved ${hidden.moved?.toFixed(3)} s while hidden`);
  sameAsShown(hidden, shown, 'play');
  assert.ok(hidden.moved !== null && Math.abs(hidden.moved) < 0.1, `the save's video is paused while hidden (it moved ${hidden.moved} s in ${HOLD} ms)`);
});

pageTest('HK-16: a save hidden during a move, for longer than its moves and settle waits, makes the move again once shown and gives the file of a save never hidden', async (page) => {
  const shown = await savedInPage(page, null);
  // The callback of the 10th frame presented in play is passed over, so the save goes back for it with moves; the first move
  // after frame 5 hides the page.
  const hidden = await savedInPage(page, { hideOn: 'move', atFrame: 5, skipAt: 10 });
  console.log(`# hidden during a move: ${hidden.error ?? `${hidden.frames} frames`}`);
  sameAsShown(hidden, shown, 'move');
});

/**
 * Presses "Save video" and hides the tab once the save's status line says it has drawn a few frames. The page hides it itself, by a watch from before
 * the press: the save lasts some 2 seconds.
 */
async function saveAndHide(page) {
  await page.evaluate(() => {
    const status = document.getElementById('save-video-status');
    window.hidAt = null;
    const observer = new MutationObserver(() => {
      if (!/frame ([3-9]|\d\d)/.test(status.textContent)) return;
      observer.disconnect();
      window.hidAt = status.textContent;
      window.tab.hide();
    });
    observer.observe(status, { childList: true, characterData: true, subtree: true });
  });
  await page.locator('#save-video').click();
  await page.waitForFunction(() => window.hidAt, null, { timeout: 60000, polling: 50 }); // by a timer: a hidden tab gives no animation frame
}

pageTest('HK-16: a save started with the button and hidden for 2 seconds says it waits, gives the progress back as soon as the page is shown, and ends done', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadClip(page, discClip, 'disc.webm');
  assert.match(await page.locator('#save-video-note').textContent(), NOTE_WORDS);
  await saveAndHide(page);
  await page.waitForFunction((words) => new RegExp(words).test(document.getElementById('save-video-status').textContent), WAIT_WORDS.source, { timeout: 5000 }); // judged: the words come as the tab is hidden, long before the page's own 15 seconds
  await page.waitForTimeout(2000);
  const during = await page.locator('#save-video-status').textContent();
  assert.match(during, WAIT_WORDS, 'the waiting sentence while hidden');
  assert.equal(await page.locator('#save-video-box').getAttribute('data-state'), 'saving');
  // In one turn: shown, and the line read at once.
  const after = await page.evaluate(() => { window.tab.show(); return document.getElementById('save-video-status').textContent; });
  assert.match(after, /^Saving: frame \d+, [\d.]+ of 2\.0 seconds\.$/, `the progress text again as soon as the page is shown: "${after}"`);
  await page.waitForFunction(() => document.getElementById('save-video-box').dataset.state !== 'saving', null, { timeout: 120000 });
  const ended = await page.evaluate(() => ({ state: document.getElementById('save-video-box').dataset.state, words: document.getElementById('save-video-status').textContent }));
  assert.equal(ended.state, 'done', ended.words);
  assert.match(ended.words, /48 frames/);
});

/** Starts a save with the button, hides the page while it saves, and stops it there: the page is as after any stopped save. */
async function stopWhileHidden(page) {
  let downloads = 0;
  page.on('download', () => { downloads += 1; });
  await saveAndHide(page);
  await page.waitForFunction((words) => new RegExp(words).test(document.getElementById('save-video-status').textContent), WAIT_WORDS.source, { timeout: 5000 }); // judged: the words come as the tab is hidden, long before the page's own 15 seconds
  await page.locator('#save-video-stop').click();
  await page.waitForFunction(() => document.getElementById('save-video-box').dataset.state !== 'saving', null, { timeout: 10000 }); // under the 15 seconds after which the page gives a save up by itself
  assert.equal(await page.locator('#save-video-box').getAttribute('data-state'), 'stopped');
  assert.match(await page.locator('#save-video-status').textContent(), /stopped\. No file was made/);
  assert.equal(await page.locator('#save-video-link').isVisible(), false, 'no file is offered');
  assert.equal(await page.locator('#save-video-stop').isVisible(), false, '"Stop" is hidden');
  assert.equal(await page.locator('#save-video').isDisabled(), false, '"Save video" can be pressed again');
  await page.evaluate(() => window.tab.show());
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#save-video-box').getAttribute('data-state'), 'stopped', 'shown again, the box still says stopped');
  assert.equal(downloads, 0, 'nothing was downloaded');
}

pageTest('HK-16: a save of a chosen video stopped while it waits for the hidden tab ends stopped, offers nothing, and can be started again', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadClip(page, discClip, 'disc.webm');
  await stopWhileHidden(page);
});

pageTest('HK-16: a save of the test video stopped while it waits for the hidden tab ends stopped, offers nothing, and can be started again; the note says where a save waits', async (page) => {
  await useOwn(page, '#test-video');
  await page.locator('#transport').waitFor({ state: 'visible' });
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#save-video-note').isVisible(), true);
  assert.match(await page.locator('#save-video-note').textContent(), NOTE_WORDS);
  await stopWhileHidden(page);
});

/**
 * Put in the page after `fakeHidden` (WB-55): while the page is hidden, `setTimeout` and `setInterval` wait at least 1000 ms, as
 * a browser slows a hidden tab's timers, and `window.hiddenTimers` counts the timers set while hidden. `MessageChannel` is left
 * as it is.
 */
function slowTimers() {
  const later = window.setTimeout.bind(window);
  const every = window.setInterval.bind(window);
  window.hiddenTimers = 0;
  const slow = (ms) => {
    if (!document.hidden) return ms;
    window.hiddenTimers += 1;
    return Math.max(1000, Number(ms) || 0);
  };
  window.setTimeout = (callback, ms, ...rest) => later(callback, slow(ms), ...rest);
  window.setInterval = (callback, ms, ...rest) => every(callback, slow(ms), ...rest);
}

pageTest('WB-55: a decoded save hidden after its third frame, with the hidden page\'s timers slowed to a second, goes on behind and ends with all 96 frames within 90 seconds; it never says it waits and sets no timer for its frames', async (page) => {
  const options = { name: 'disc.webm', type: 'video/webm', width: 160, height: 120, duration: 4, profile: example, intensity: 1, reader: 'decoded' };
  const shown = await saveIn(page, longClip, options);
  assert.equal(shown.error, null, `the save never hidden: ${shown.error}`);
  const hidden = await saveIn(page, longClip, { ...options, hideAt: 3 });
  const after = await page.evaluate(() => { const still = document.hidden; const timers = window.hiddenTimers; window.tab.show(); return { still, timers }; });
  console.log(`# a decoded save of 96 frames: ${(shown.took / 1000).toFixed(1)} seconds shown, ${(hidden.took / 1000).toFixed(1)} seconds hidden from its third frame on; ${after.timers} timers set while hidden`);
  assert.equal(hidden.error, null, `the hidden save: ${hidden.error}`);
  assert.equal(after.still, true, 'the page was still hidden when the save ended');
  assert.equal(hidden.reader, 'decoded');
  assert.equal(hidden.count, 96, `the hidden save has ${hidden.count} frames`);
  assert.ok(hidden.took < 90000, `the hidden save took ${(hidden.took / 1000).toFixed(1)} seconds`);
  assert.deepEqual(hidden.waits, [], 'the save never says it waits');
  assert.ok(after.timers < 10, `${after.timers} timers were set while hidden: a save takes no timer for each frame`);
  hidden.frames.forEach((frame, i) => assert.ok(Math.abs(frame.seconds - shown.frames[i].seconds) < 1e-6, `frame ${i} at ${frame.seconds}`));
}, 240000, `(${fakeHidden})(); (${slowTimers})();`);
