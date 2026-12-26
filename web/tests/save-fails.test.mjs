// WB-72, round 2: a save whose encoder says that it can and then fails, and "Stop" while the browser keeps a save waiting. Proved here, in
// the page: a photo that the browser's own H.264 encoder fails on, and a clip whose encoder fails at once, at a late frame or as it ends,
// are saved whole as a WebM with their sound, and the words say why; AAC that fails on a tenth of a second of silence makes a WebM with Opus;
// so does AAC that gives nothing, never answers or fails on two channels; AAC that fails later gives an MP4 without sound and words that are true; "Stop" ends a save at once while its sound is read and while an
// encoder does not answer, or the voices' readings are loaded; a WebM reads its sound only at the end; an encoder of the picture that ends with no error and gave nothing makes an
// MP4 a WebM and ends a WebM in words, before any sound is made (WB-73). The encoders that fail are stand-ins, but for the first. Each test was
// seen to fail with its mend taken out (docs/reports/WB-72.md). Everything shown is synthetic.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { serve, launch, openPage, tempFolder, uv, ROOT } from './support.mjs';
import { openAndWait, chooseProfile, choosePicture } from './uitools.mjs';
import { loadClip } from './videotools.mjs';
import { throttle } from './guardtools.mjs';
import { findFfmpeg, decodeWebm, saveAndWait, download, standInAac } from './savetools.mjs';

const example = { format: 1, name: 'example', class: 'test', about: 'A made-up profile for a test.', effects: [{ effect: 'colour-enhancement', standing: 'guessed', source: 'For a test.', params: { vividness: [[0, 0], [1, 1.6]] } }] };
const INSTEAD = 'It is a WebM file, since this browser cannot make this one as an MP4. Some phones and chats do not open a WebM.';

let site, browser, folder, ffmpeg;
let clip; // 2 seconds at 24 frames a second, 161 by 121, with a tone in one channel

before(async () => {
  ffmpeg = findFfmpeg();
  folder = tempFolder('save-fails');
  site = await serve();
  browser = await launch();
  const file = path.join(folder, 'clip.webm');
  const done = spawnSync(ffmpeg, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=161x121:rate=24:d=2', '-f', 'lavfi', '-i', 'sine=frequency=600:sample_rate=48000:duration=2',
    '-ac', '1', '-pix_fmt', 'yuv444p', '-c:v', 'libvpx-vp9', '-b:v', '2M', '-c:a', 'libopus', file], { encoding: 'utf8' });
  assert.equal(done.status, 0, done.stderr);
  clip = fs.readFileSync(file);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** A test on a page of its own with the Save panel open and the clip on show, which must end with nothing in the console. */
function pageTest(name, body) {
  test(name, { timeout: 300000 }, async () => {
    const { page, problems } = await openAndWait(browser, site, openPage, { tune: false });
    try {
      await throttle(page);
      await page.locator('#save-open').click();
      await chooseProfile(page, example, 'example.json');
      await page.locator('#intensity').waitFor({ state: 'visible' });
      await loadClip(page, clip, 'clip.webm');
      await body(page);
      assert.deepEqual(problems, [], 'nothing in the console');
    } finally {
      await page.close();
    }
  });
}

async function saveFile(page, name) {
  const ended = await saveAndWait(page, 240000, 'mp4');
  assert.equal(ended.state, 'done', ended.words);
  const given = await page.locator('#save-video-link').getAttribute('download');
  const file = path.join(folder, `${name}${path.extname(given)}`);
  await download(page, file);
  return { ...ended, given, ...decodeWebm(ffmpeg, file, path.join(folder, name)) };
}

pageTest('a photo of noise, every pixel fully on or off in each colour, which the browser\'s own H.264 encoder says it takes and fails on, is saved whole as a WebM, and the words say why', async (page) => {
  const file = path.join(folder, 'noise.png');
  uv(['python', '-c', `import numpy as np
from PIL import Image
Image.fromarray((np.random.default_rng(1).integers(0, 2, (240, 320, 3)) * 255).astype('uint8')).save(${JSON.stringify(file)})`]);
  await page.evaluate(() => {
    window.__failed = 0;
    const Own = window.VideoEncoder;
    window.VideoEncoder = class extends Own { constructor(calls) { super({ ...calls, error: (error) => { window.__failed += 1; calls.error(error); } }); } };
  });
  await choosePicture(page, file);
  await page.waitForFunction(() => /10-second/.test(document.getElementById('save-video').textContent));
  const made = await saveFile(page, 'noise');
  const failed = await page.evaluate(() => window.__failed);
  console.log(`# the browser's own encoder failed ${failed} times`);
  if (!failed) return assert.equal(made.given, 'sensorium.mp4', 'a browser whose encoder takes it makes the MP4');
  assert.equal(made.given, 'sensorium.webm');
  assert.equal(made.count, 240);
  assert.ok(made.words.endsWith(INSTEAD), made.words);
  return undefined;
});

/**
 * Has the H.264 encoder fail as it is configured, with an error told ('configure') or thrown ('throws'), at the frame `at`, while its queue is
 * full ('full'), or as it is flushed ('end'), or give nothing at all with no error ('nothing'). The others are the browser's own, or fail too where `all` is true. `window.__encoders` counts them.
 */
const pictureFails = (page, at, all = false) => page.evaluate(({ when, all }) => {
  const Own = window.VideoEncoder;
  window.__encoders = 0;
  window.VideoEncoder = class extends Own {
    constructor(calls) { super({ ...calls, output: (...given) => { if (!(this.h264 && when === 'nothing')) calls.output(...given); } }); window.__encoders += 1; this.calls = calls; this.frames = 0; }
    fail() { super.close(); setTimeout(() => this.calls.error(new DOMException('The encoder is gone.', 'EncodingError'))); }
    get encodeQueueSize() { return this.h264 && when === 'full' ? 3 : super.encodeQueueSize; }
    addEventListener(...args) { if (this.h264 && when === 'full') this.fail(); else super.addEventListener(...args); } // no frame is ever taken
    configure(config) { this.h264 = all || /^avc1/.test(config.codec); if (this.h264 && when === 'throws') throw new DOMException('No such codec.', 'NotSupportedError'); super.configure(config); if (this.h264 && when === 'configure') this.fail(); }
    encode(...args) { if (this.h264 && this.frames++ === when) this.fail(); super.encode(...args); }
    async flush() { if (this.h264 && when === 'end') this.fail(); return super.flush(); }
  };
}, { when: at, all });

for (const [when, words] of [['configure', 'as it is configured'], ['throws', 'by throwing as it is configured'], [20, 'at frame 20'], ['full', 'while its queue is full'], ['end', 'as it ends'], ['nothing', 'by giving no picture and no error']]) {
  pageTest(`an H.264 encoder that says that it can and fails ${words}: the clip is saved whole as a WebM of its own size, with its sound, and the words say why`, async (page) => {
    await standInAac(page);
    await pictureFails(page, when);
    const made = await saveFile(page, `picture-${when}`);
    assert.equal(made.given, 'sensorium.webm');
    assert.deepEqual([made.count, made.width, made.height], [48, 161, 121]);
    assert.match(made.audio ?? '', /opus/);
    assert.match(made.words, /48 frames, 2\.0 seconds, 161 by 121\. With the video's own sound/);
    assert.ok(made.words.endsWith(INSTEAD), made.words);
  });
}

pageTest('where the H.264 encoder and the WebM\'s both fail the save ends in words, after two encoders and no more', async (page) => {
  await standInAac(page);
  await pictureFails(page, 5, true);
  const ended = await saveAndWait(page, 240000, 'mp4');
  assert.equal(ended.state, 'failed');
  assert.equal(ended.words, 'The video could not be saved: The encoder is gone.');
  assert.equal(await page.evaluate(() => window.__encoders), 2);
  assert.equal(await page.locator('#save-video').isDisabled(), false);
});

pageTest('where no encoder gives a picture, and none an error, the save ends in words before any sound is made, and offers no file', async (page) => {
  await pictureFails(page, 'nothing', true);
  await page.evaluate(() => {
    window.__sounds = 0;
    const { decodeAudioData } = OfflineAudioContext.prototype;
    OfflineAudioContext.prototype.decodeAudioData = function (...args) { window.__sounds += 1; return decodeAudioData.apply(this, args); };
  });
  const ended = await saveAndWait(page, 240000, 'webm');
  assert.deepEqual(ended, { state: 'failed', words: 'The browser\'s encoder gave no picture, so no file was made.' });
  assert.equal(await page.evaluate(() => window.__sounds), 0, 'no sound was read');
  assert.equal(await page.locator('#save-video-link').isVisible(), false);
  assert.equal(await page.locator('#save-video').isDisabled(), false);
});

for (const [fails, words] of [['always', 'fails on a tenth of a second of silence'], ['two', 'fails on two channels alone, which a profile can make of one'], ['nothing', 'gives nothing'], ['never', 'never answers']]) {
  pageTest(`an AAC encoder that says that it can and ${words}: a WebM with Opus, and the words say why`, async (page) => {
    await standInAac(page, { fails });
    const made = await saveFile(page, `aac-${fails}`);
    assert.equal(made.given, 'sensorium.webm');
    assert.match(made.audio ?? '', /opus/);
    assert.ok(made.words.endsWith(INSTEAD), made.words);
  });
}

pageTest('an AAC encoder that fails later: an MP4 without sound, and the words say that a WebM keeps it, which it does', async (page) => {
  await standInAac(page, { fails: 'late' });
  const made = await saveFile(page, 'aac-late');
  assert.equal(made.given, 'sensorium.mp4');
  assert.equal(made.audio, null);
  assert.equal(made.count, 48);
  assert.ok(made.words.endsWith('Without sound: this browser could not put the sound into the MP4. Saved as a WebM, the file keeps it.'), made.words);
  const again = await saveAndWait(page, 240000, 'webm');
  assert.match(again.words, /With the video's own sound/);
});

/** Presses "Stop" and gives the milliseconds until the page says that the save was stopped. */
const stopped = (page) => page.evaluate(() => new Promise((resolve, reject) => {
  const box = document.getElementById('save-video-box');
  const from = performance.now();
  const timer = setTimeout(() => reject(new Error(`"Stop" was pressed 10 seconds ago, and the save is "${box.dataset.state}"`)), 10000);
  new MutationObserver(() => { if (box.dataset.state === 'stopped') { clearTimeout(timer); resolve(performance.now() - from); } }).observe(box, { attributes: true });
  document.getElementById('save-video-stop').click();
}));

/** Has decoding of sound wait for ever. `window.__reads` counts how often it was asked for. */
const soundNeverRead = (page) => page.evaluate(() => {
  window.__reads = 0;
  OfflineAudioContext.prototype.decodeAudioData = () => { window.__reads += 1; return new Promise(() => {}); };
});

pageTest('"Stop" ends a save at once while its sound is read: an MP4\'s before its first frame, a WebM\'s after its last', async (page) => {
  await soundNeverRead(page);
  await page.locator('#save-format').selectOption('mp4');
  await page.locator('#save-video').click();
  await page.waitForFunction(() => window.__reads === 1);
  const first = await stopped(page);
  await page.locator('#save-format').selectOption('webm');
  await page.evaluate(() => {
    const box = document.getElementById('save-video-status');
    window.__readAt = null;
    new MutationObserver(() => { const frame = box.textContent.match(/frame (\d+)/); if (frame && window.__reads === 1) window.__readAt = Number(frame[1]); }).observe(box, { childList: true });
  });
  await page.locator('#save-video').click();
  await page.waitForFunction(() => window.__reads === 2, null, { timeout: 120000 });
  assert.equal(await page.evaluate(() => window.__readAt), 48, 'every frame was drawn before the sound was asked for');
  const second = await stopped(page);
  console.log(`# stopped in ${first.toFixed(0)} and ${second.toFixed(0)} milliseconds`);
  assert.ok(first < 1000 && second < 1000);
});

for (const [name, stall] of [
  ['the picture\'s encoder does not take its frames', () => { const { encode } = VideoEncoder.prototype; VideoEncoder.prototype.encode = function (...args) { window.__stuck = this.encodeQueueSize > 2; return encode.apply(this, args); }; Object.defineProperty(VideoEncoder.prototype, 'encodeQueueSize', { configurable: true, get: () => 3 }); VideoEncoder.prototype.addEventListener = () => {}; }],
  ['the picture\'s encoder does not end', () => { VideoEncoder.prototype.flush = () => { window.__stuck = true; return new Promise(() => {}); }; }],
  ['the sound\'s encoder does not end', () => { AudioEncoder.prototype.flush = () => { window.__stuck = true; return new Promise(() => {}); }; }],
]) {
  pageTest(`"Stop" ends a save at once while ${name}`, async (page) => {
    await page.evaluate(stall);
    await page.locator('#save-format').selectOption('webm');
    await page.locator('#save-video').click();
    await page.waitForFunction(() => window.__stuck, null, { timeout: 120000 });
    await page.evaluate(() => new Promise((resolve) => { setTimeout(resolve, 100); })); // the save is at its wait
    const took = await stopped(page);
    assert.ok(took < 1000, `${took} milliseconds`);
    assert.equal(await page.locator('#save-video').isDisabled(), false, 'and another save can be begun');
  });
}

pageTest('"Stop" ends a save at once while AAC is tried, and while the browser is asked what it can encode', async (page) => {
  await standInAac(page, { fails: 'never' });
  await page.locator('#save-format').selectOption('mp4');
  await page.locator('#save-video').click();
  await page.waitForFunction(() => window.__waits);
  const tried = await stopped(page);
  assert.ok(tried < 1000, `${tried} milliseconds`);
  for (const name of ['AudioEncoder', 'VideoEncoder']) {
    await page.evaluate((kind) => { window.__asked = false; window[kind].isConfigSupported = () => { window.__asked = true; return new Promise(() => {}); }; }, name);
    await page.locator('#save-video').click();
    await page.waitForFunction(() => window.__asked);
    const asked = await stopped(page);
    assert.ok(asked < 1000, `${name}: ${asked} milliseconds`);
  }
});

pageTest('"Stop" ends a save at once while the readings its voices are cut from are loaded', async (page) => {
  const speaking = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/misinterpretation.json'), 'utf8'));
  await chooseProfile(page, speaking, 'misinterpretation.json');
  await page.waitForFunction(() => document.getElementById('profile-title').textContent.toLowerCase().includes('misinterpretation'));
  await page.evaluate(() => { document.getElementById('intensity').value = '1'; document.getElementById('intensity').dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#save-format').selectOption('webm');
  await page.evaluate(() => {
    const own = window.fetch;
    window.fetch = (address, ...rest) => (/sounds\/voices\//.test(String(address)) && document.getElementById('save-video-status').textContent.includes('frame 48') ? new Promise(() => { window.__asked = true; }) : own(address, ...rest));
  });
  await page.locator('#save-video').click();
  await page.waitForFunction(() => window.__asked, null, { timeout: 120000 });
  const took = await stopped(page);
  assert.ok(took < 1000, `${took} milliseconds`);
});
