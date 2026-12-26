// WB-72: a save that opens on a friend's phone. The page writes an MP4 of H.264 and AAC where the browser can make the whole of it, a
// chosen photo saves as a 10-second video, and a button hands the file to the device's own share sheet. Proved here, in the page: a clip
// with sound is an MP4 whose sound is in step with its picture and which the test browser plays to its end, the same bytes whatever the
// encoder says its AAC is; without AAC, or without H.264, it is a WebM with Opus and the words say why; with no sound encoder at all it is
// an MP4 without sound, and says so; a video whose first frame stands late keeps every frame; a chosen video of an odd size loses one
// pixel; the lists stand on one line with their labels at 900, 390 and 320 wide; "Share the video" and "Share the picture" each hand over one
// file and nothing else at a live press, tell a refusal and not a closed sheet, and are not there without a sheet; on a phone the words,
// the share and the download are on the screen together; a photo's video starts and ends as the photo, goes on from the second on show
// where the box is unticked, is the photo at intensity 0, has even sizes and is held back in "Reduce flashing"; and nothing is asked for
// from another site. A scene's sound is held in `places.test.mjs`, the dim wall in `save-video.test.mjs` and the writer in `mp4.test.mjs`.
// The test browser has no AAC and no share sheet: both are stand-ins (`savetools.mjs`), the AAC ffmpeg's and not a browser's. No phone,
// no Safari and no chat was tried. docs/reports/WB-72.md lists what was broken to prove it. Everything shown is synthetic.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { serve, launch, openPage, tempFolder, uv, readPng } from './support.mjs';
import { openAndWait, chooseProfile, choosePicture, draws, drawnAfter, messageOf, setSlider } from './uitools.mjs';
import { loadClip, shownPicture } from './videotools.mjs';
import { registerSquare, throttle } from './guardtools.mjs';
import { findFfmpeg, decodeWebm, encodeClip, saveAndWait, download, meanLevels, videoCodec, frameTimes, standInAac, standInShare } from './savetools.mjs';

const RATE = 48000;
const STEP = 1; // the second at which the clip's picture turns bright and its tone starts

/** A light profile that moves with time and keeps something of the frames before, as the drafts do. Its figures mean nothing. */
const moving = {
  format: 1, name: 'moving', class: 'test', about: 'A made-up profile for a test.',
  effects: [
    { effect: 'drifting', standing: 'guessed', source: 'For a test.', params: { amount: [[0, 0], [1, 0.08]], speed: [[0, 0.6]] } },
    { effect: 'colour-enhancement', standing: 'guessed', source: 'For a test.', params: { vividness: [[0, 0], [1, 1.6]] } },
    { effect: 'tracers', standing: 'guessed', source: 'For a test.', params: { opacity: [[0, 0], [1, 0.4]] } },
  ],
};

let site, browser, folder, ffmpeg;
let stepped; // 2 seconds, 160 by 120: dark, and from STEP on bright with a tone
let odd; // 161 by 121, 12 frames, silent
let photo; // 320 by 240

function ffmpegMakes(name, args) {
  const file = path.join(folder, name);
  const done = spawnSync(ffmpeg, ['-v', 'error', '-y', ...args, file], { encoding: 'utf8' });
  assert.equal(done.status, 0, done.stderr);
  return fs.readFileSync(file);
}

/** A synthetic photo: slopes of colour under broad waves, smooth enough that an encoder's loss is small. */
function makePhoto(name, width, height) {
  const file = path.join(folder, `${name}.png`);
  uv(['python', '-c', `import numpy as np
from PIL import Image
y, x = np.mgrid[0:${height}, 0:${width}]
u, v = x / ${width}, y / ${height}
a = np.stack([60 + 130 * u + 30 * np.sin(18 * v), 70 + 90 * v + 40 * np.sin(14 * u + 6 * v), 150 - 80 * u + 30 * np.cos(16 * v)], -1)
a[${height} // 4:${height} // 2, ${width} // 4:${width} // 2] = (225, 215, 175)
Image.fromarray(a.clip(0, 255).astype('uint8')).save(${JSON.stringify(file)})`]);
  return file;
}

before(async () => {
  ffmpeg = findFfmpeg();
  folder = tempFolder('save-share');
  site = await serve();
  browser = await launch();
  stepped = ffmpegMakes('stepped.webm', ['-f', 'lavfi', '-i', `color=c=0x303030:s=160x120:r=24:d=2,drawbox=c=0xc0c0c0:t=fill:enable='gte(t,${STEP})'`,
    '-f', 'lavfi', '-i', `aevalsrc='0.3*sin(2*PI*1000*t)*gte(t,${STEP})':s=48000:c=mono:d=2`, '-c:v', 'libvpx', '-b:v', '2M', '-c:a', 'libopus', '-shortest']);
  odd = ffmpegMakes('odd.webm', ['-f', 'lavfi', '-i', 'testsrc=size=161x121:rate=24', '-t', '0.5', '-pix_fmt', 'yuv444p', '-c:v', 'libvpx-vp9', '-b:v', '2M']);
  photo = makePhoto('photo', 320, 240);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** A test on a page of its own with the Save panel open, which must end with no console errors and nothing asked for elsewhere. */
function pageTest(name, body, options = {}, timeout = 600000) {
  test(name, { timeout }, async () => {
    const opened = await openAndWait(browser, site, openPage, { tune: false, ...options });
    const { page, problems, requests } = opened;
    try {
      await throttle(page);
      await page.locator('#save-open').click();
      await body(page, opened);
      assert.deepEqual(problems, [], 'no console errors or failed requests');
      assert.deepEqual(requests.filter((url) => !url.startsWith(site.url) && !/^(blob|data):/.test(url)), [], 'nothing is asked for from another site');
    } finally {
      await page.close();
    }
  });
}

const profiled = async (page, profile, intensity) => {
  await chooseProfile(page, profile, `${profile.name}.json`);
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', intensity);
};
const example = { ...moving, name: 'example', effects: [moving.effects[1]] };

/** Saves, holds the save to have ended with a file, and gives its words, its bytes, its name and where it was written. */
async function saveFile(page, name, format = 'mp4') {
  const started = Date.now();
  const ended = await saveAndWait(page, 540000, format);
  assert.equal(ended.state, 'done', ended.words);
  const given = await page.locator('#save-video-link').getAttribute('download');
  const file = path.join(folder, `${name}${path.extname(given)}`);
  const bytes = await download(page, file);
  console.log(`# ${name}: ${given}, ${bytes.length} bytes in ${((Date.now() - started) / 1000).toFixed(1)} seconds`);
  return { ...ended, given, file, bytes, saved: decodeWebm(ffmpeg, file, path.join(folder, name)) };
}

/** When the picture of a file turns bright and when its tone starts, in seconds, as ffmpeg decodes them. */
function steps({ file, saved }) {
  const light = saved.rgb.map((rgb) => rgb.reduce((sum, v) => sum + v, 0) / rgb.length);
  const half = (Math.min(...light) + Math.max(...light)) / 2;
  const done = spawnSync(ffmpeg, ['-v', 'error', '-nostdin', '-i', file, '-map', '0:a', '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  const sound = new Float32Array(done.stdout.buffer.slice(done.stdout.byteOffset, done.stdout.byteOffset + done.stdout.length));
  const loudest = sound.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  assert.ok(loudest > 0.05, `the file has the tone (${loudest})`);
  return { picture: frameTimes(ffmpeg, file)[light.findIndex((v) => v > half)], tone: sound.findIndex((v) => Math.abs(v) > loudest / 4) / RATE };
}

/** Plays a file in the test browser to its end, and decodes its sound: { ended, time, sound } in seconds. */
const playThrough = (page, bytes) => page.evaluate(async (text) => {
  const data = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  const video = document.createElement('video');
  video.muted = true;
  video.src = URL.createObjectURL(new Blob([data], { type: 'video/mp4' }));
  await new Promise((resolve, reject) => { video.onended = resolve; video.onerror = () => reject(new Error(video.error.message)); video.play().catch(reject); });
  const out = { ended: video.ended, time: video.currentTime };
  URL.revokeObjectURL(video.src);
  out.sound = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(data.buffer).then((buffer) => buffer.duration);
  return out;
}, bytes.toString('base64'));

pageTest('a clip with sound, where the browser has AAC: an MP4 of H.264 and AAC, its tone in step with its picture, which the test browser plays to its end; and the same bytes where the encoder describes its sound as Safari does', async (page) => {
  await standInAac(page);
  await profiled(page, example, 0.4);
  await loadClip(page, stepped, 'stepped.webm');
  assert.equal(await page.locator('#save-format').inputValue(), 'mp4', 'an MP4 is chosen at first');
  const made = await saveFile(page, 'with-sound', null);
  assert.equal(made.given, 'sensorium.mp4');
  assert.match(made.words, /48 frames, 2\.0 seconds, 160 by 120\. With the video's own sound/);
  assert.doesNotMatch(made.words, /WebM/);
  assert.equal(videoCodec(ffmpeg, made.file).codec, 'h264');
  assert.match(videoCodec(ffmpeg, made.file).line, /tv, smpte170m\/bt709\/iec61966-2-1/);
  assert.match(made.saved.audio, /aac.*48000 Hz/);
  assert.equal(made.saved.count, 48);
  const { picture, tone } = steps(made);
  console.log(`# the picture turns at ${picture.toFixed(3)} and the tone starts at ${tone.toFixed(3)}`);
  assert.ok(Math.abs(picture - tone) <= 0.045, `the picture turns at ${picture} and the tone starts at ${tone}`);
  const played = await playThrough(page, made.bytes);
  assert.equal(played.ended, true);
  assert.ok(Math.abs(played.time - 2) < 0.1, `it plays to ${played.time}`);
  assert.ok(Math.abs(played.sound - 2) < 0.06, `its sound lasts ${played.sound}`);
  // The page reads its own file back as a chosen video, decoded without playing it.
  const track = await page.evaluate(async (text) => {
    const { readContainer } = await import('./lib/demux.js');
    const { codec, frames, colour } = await readContainer(new Blob([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))]));
    return { codec, frames: frames.length, outside: frames.filter((f) => f.outside).length, matrix: colour.matrix, fullRange: colour.fullRange };
  }, made.bytes.toString('base64'));
  assert.match(track.codec, /^avc1\./);
  assert.deepEqual({ ...track, codec: '' }, { codec: '', frames: 48, outside: 0, matrix: 'smpte170m', fullRange: false });

  const other = await openAndWait(browser, site, openPage, { tune: false });
  try {
    await standInAac(other.page, { description: 'esds' });
    await profiled(other.page, example, 0.4);
    await other.page.locator('#save-open').click();
    await loadClip(other.page, stepped, 'stepped.webm');
    const again = await saveFile(other.page, 'with-sound-esds', null);
    assert.ok(again.bytes.equals(made.bytes), 'a whole `esds` in place of the two bytes changes nothing');
  } finally {
    await other.page.close();
  }
});

/** Has `VideoEncoder` refuse H.264. */
const noH264 = (page) => page.evaluate(() => {
  const own = VideoEncoder.isConfigSupported.bind(VideoEncoder);
  VideoEncoder.isConfigSupported = async (config) => (/^avc1/.test(config.codec) ? { supported: false, config } : own(config));
});
const INSTEAD = 'It is a WebM file, since this browser cannot make this one as an MP4. Some phones and chats do not open a WebM.';

pageTest('without AAC, and again without H.264, the clip with sound is a WebM with Opus and the words say why; asked for as a WebM, nothing is said', async (page) => {
  await profiled(page, example, 0.4);
  await loadClip(page, stepped, 'stepped.webm');
  const noAac = await saveFile(page, 'no-aac');
  assert.equal(noAac.given, 'sensorium.webm');
  assert.match(noAac.saved.audio, /opus/);
  assert.match(noAac.words, /With the video's own sound/);
  assert.ok(noAac.words.endsWith(INSTEAD), noAac.words);
  const { picture, tone } = steps(noAac);
  assert.ok(Math.abs(picture - tone) <= 0.045, `the picture turns at ${picture} and the tone starts at ${tone}`);
  const asked = await saveFile(page, 'asked-webm', 'webm');
  assert.equal(asked.given, 'sensorium.webm');
  assert.doesNotMatch(asked.words, /WebM/);
  await page.locator('#save-format').selectOption('mp4'); // the list moved after the save says nothing of the file that is ready
  await page.evaluate(() => document.getElementById('flash-mode').dispatchEvent(new Event('change')));
  assert.doesNotMatch(await page.locator('#save-video-status').textContent(), /WebM/);

  await standInAac(page);
  await noH264(page);
  const noPicture = await saveFile(page, 'no-h264');
  assert.equal(noPicture.given, 'sensorium.webm');
  assert.match(noPicture.saved.audio, /opus/);
  assert.ok(noPicture.words.endsWith(INSTEAD), noPicture.words);
});

pageTest('with no sound encoder at all the clip with sound is an MP4 without sound, and the words say so', async (page) => {
  await page.evaluate(() => { delete window.AudioEncoder; });
  await profiled(page, example, 0.4);
  await loadClip(page, stepped, 'stepped.webm');
  const made = await saveFile(page, 'no-sound-encoder');
  assert.equal(made.given, 'sensorium.mp4');
  assert.equal(made.saved.audio, null);
  assert.equal(made.saved.count, 48);
  assert.ok(made.words.endsWith('Without sound: this browser cannot encode sound.'), made.words);
});

pageTest('a silent clip whose first frame stands 7 milliseconds in keeps all 48 frames in an MP4, the first from 0 and the others at their own times; and a clip of 161 by 121 is an MP4 of 160 by 120', async (page) => {
  await profiled(page, example, 0.4);
  const frame = (n) => Buffer.from(Array.from({ length: 64 * 48 * 3 }, (_, i) => (i * 3 + n * 40) % 200));
  const times = Array.from({ length: 48 }, (_, i) => i / 24 + 0.007);
  const late = await encodeClip(page, { count: 6, width: 64, height: 48, rgb: Array.from({ length: 6 }, (_, n) => frame(n)) }, { repeat: 8, times });
  await loadClip(page, late, 'late.webm');
  const made = await saveFile(page, 'late');
  assert.equal(made.given, 'sensorium.mp4');
  assert.equal(made.saved.count, 48);
  const got = frameTimes(ffmpeg, made.file);
  assert.equal(got[0], 0);
  got.slice(1).forEach((t, i) => assert.ok(Math.abs(t - times[i + 1]) <= 0.001, `frame ${i + 1} is at ${t} and not at ${times[i + 1]}`));
  await loadClip(page, odd, 'odd.webm');
  const even = await saveFile(page, 'odd');
  assert.equal(even.given, 'sensorium.mp4');
  assert.match(even.words, /160 by 120/);
  assert.deepEqual([even.saved.width, even.saved.height, even.saved.count], [160, 120, 12]);
  const whole = await saveFile(page, 'odd-webm', 'webm');
  assert.deepEqual([whole.saved.width, whole.saved.height], [161, 121], 'a WebM keeps every pixel');
});

for (const width of [900, 390, 320]) {
  pageTest(`at ${width} wide each list of the Save panel stands on one line with its label, with its words whole, and nothing scrolls sideways`, async (page) => {
    await choosePicture(page, makePhoto('tall', 600, 800));
    await page.locator('#save-format').waitFor({ state: 'visible' });
    await page.waitForFunction(() => document.getElementById('save-size').checkVisibility());
    const lists = await page.evaluate(() => ['save-size', 'save-file', 'save-format'].map((id) => {
      const list = document.getElementById(id);
      const label = document.querySelector(`label[for="${id}"]`).getBoundingClientRect();
      const box = list.getBoundingClientRect();
      const style = getComputedStyle(list);
      const context = document.createElement('canvas').getContext('2d');
      context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const words = Math.max(...[...list.options].map((option) => context.measureText(option.textContent).width));
      const room = box.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 20; // the arrow's own place
      return { id, line: Math.abs((label.top + label.bottom) / 2 - (box.top + box.bottom) / 2), after: box.left >= label.right, words, room };
    }));
    for (const { id, line, after, words, room } of lists) {
      assert.ok(line < 8 && after, `${id} is beside its label (${line} pixels off its middle)`);
      assert.ok(words <= room, `${id}: its words take ${words.toFixed(0)} pixels of ${room.toFixed(0)}`);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.equal(await page.locator('#save-video').textContent(), 'Save a 10-second video');
    assert.equal(await page.locator('#save-video-note').isVisible(), false);
    // The note speaks of sharing only where the page can share.
    const note = () => page.locator('#save-format-note').innerText();
    assert.equal(await note(), 'An MP4 opens on most phones and in most chats. A WebM keeps dim, smooth pictures finer.');
    await standInShare(page);
    await page.locator('#save-open').click();
    await page.locator('#save-open').click();
    assert.equal(await note(), 'An MP4 opens on most phones and in most chats. A WebM keeps dim, smooth pictures finer. "Share" opens your device\'s own list of where to send the file, and nothing is sent until you choose there.');
  }, { width, height: 844 });
}

const shares = (page) => page.evaluate(() => window.__shares);
const words = (page) => page.locator('#save-video-status').textContent();

pageTest('"Share the video" and "Share the picture" each hand over one file of the right name and type, and nothing else, at a live press; a closed sheet leaves the words as they were, a refusal is told, and a new choice takes both away', async (page) => {
  await standInShare(page);
  await profiled(page, example, 0.4);
  await loadClip(page, odd, 'odd.webm');
  assert.equal(await page.locator('#save-video-share').isVisible(), false, 'nothing is there to share before a save');
  assert.equal(await page.locator('#save-share').isVisible(), false);
  const made = await saveFile(page, 'shared');
  await page.locator('#save-video-share').click();
  await page.waitForFunction(() => window.__shares.length === 1);
  const [sent] = await shares(page);
  assert.deepEqual(sent.fields, ['files'], 'no title and no text');
  assert.equal(sent.live, true);
  assert.equal(sent.files.length, 1);
  assert.deepEqual([sent.files[0].name, sent.files[0].type], ['sensorium.mp4', 'video/mp4']);
  assert.ok(Buffer.from(sent.files[0].base64, 'base64').equals(made.bytes), 'it is the file of the download');
  assert.equal(await words(page), made.words);
  assert.equal(await page.evaluate(() => document.getElementById('save-video-share').compareDocumentPosition(document.getElementById('save-video-link')) === Node.DOCUMENT_POSITION_FOLLOWING), true, 'it stands before the download');

  await page.evaluate(() => { window.__shareAnswer = 'closed'; });
  await page.locator('#save-video-share').click();
  await page.waitForFunction(() => window.__shares.length === 2);
  await page.waitForTimeout(100);
  assert.equal(await words(page), made.words, 'a closed sheet says nothing');
  await page.evaluate(() => { window.__shareAnswer = 'refused'; });
  await page.locator('#save-video-share').click();
  await page.waitForFunction(() => document.getElementById('save-video-share-status').textContent === 'This device did not take the file to share. It can still be downloaded.');
  assert.equal(await words(page), made.words, 'the words of the save stay');
  await page.evaluate(() => { window.__shareAnswer = 'sent'; });
  await page.locator('#save-video-share').click();
  await page.waitForFunction(() => document.getElementById('save-video-share-status').textContent === '');
  // A file over 50 MB, as Chrome refuses it: its size is made up, since a real one takes long to draw.
  await page.evaluate(() => { window.__shareAnswer = 'refused'; Object.defineProperty(File.prototype, 'size', { get: () => 60.2 * 2 ** 20, configurable: true }); });
  await page.locator('#save-video-share').click();
  await page.waitForFunction(() => document.getElementById('save-video-share-status').textContent === 'This file is 61 MB, and this browser shares at most 50. Save it smaller, or download it.');
  await page.evaluate(() => { delete File.prototype.size; window.__shareAnswer = 'sent'; window.__shares = []; });

  const [picture] = await Promise.all([page.waitForEvent('download'), page.locator('#save').click()]);
  await page.locator('#save-share').waitFor({ state: 'visible' });
  await page.locator('#save-share').click();
  await page.waitForFunction(() => window.__shares.length === 1);
  const [still] = await shares(page);
  assert.deepEqual([still.fields, still.live, still.files.length, still.files[0].name, still.files[0].type], [['files'], true, 1, 'sensorium.png', 'image/png']);
  assert.ok(Buffer.from(still.files[0].base64, 'base64').equals(fs.readFileSync(await picture.path())));
  await page.evaluate(() => { window.__shareAnswer = 'refused'; });
  await page.locator('#save-share').click();
  await page.waitForFunction(() => /did not take the file/.test(document.getElementById('save-share-status').textContent));
  assert.equal(await page.locator('#save-share-status').textContent(), 'This device did not take the file to share. It was saved, and is with your downloads.');

  await chooseProfile(page, moving, 'moving.json');
  await page.locator('#save-share').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#save-video-share').isVisible(), false, 'they go with the download');
  assert.equal(await page.locator('#save-video-link').isVisible(), false);
  assert.deepEqual(await page.locator('.share-status').allTextContents(), ['', ''], 'and what was said of them');
  assert.deepEqual(await page.locator('.share-status').evaluateAll((lines) => lines.map((line) => line.getAttribute('role'))), ['status', 'status']);
});

pageTest('where the browser has no share sheet, and where it says it does not take such a file, neither button shows and nothing is said of it', async (page) => {
  await profiled(page, example, 0.4);
  await loadClip(page, odd, 'odd.webm');
  assert.equal(await page.evaluate(() => typeof navigator.canShare), 'undefined', 'the test browser has none');
  for (const step of ['none', 'refuses']) {
    if (step === 'refuses') await standInShare(page, { can: false });
    const made = await saveFile(page, `unshared-${step}`);
    await Promise.all([page.waitForEvent('download'), page.locator('#save').click()]);
    await page.waitForTimeout(200);
    assert.equal(await page.locator('#save-video-link').isVisible(), true);
    assert.equal(await page.locator('#save-video-share').isVisible(), false, step);
    assert.equal(await page.locator('#save-share').isVisible(), false, step);
    assert.doesNotMatch(made.words, /shar/i);
  }
});

/** Whether each of these is on the screen as it stands and not covered. */
const onScreen = (page, ids) => page.evaluate((list) => list.map((id) => {
  const box = document.getElementById(id).getBoundingClientRect();
  const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
  return { id, seen: box.height > 0 && box.top >= 0 && box.bottom <= innerHeight && hit?.id === id, top: Math.round(box.top), bottom: Math.round(box.bottom) };
}), ids);

pageTest('on a phone, 390 by 844, the words, "Share the video" and "Download the video" are on the screen together when a save ends, without scrolling, for a video and for a photo', async (page) => {
  await standInShare(page);
  await profiled(page, example, 0.4);
  for (const kind of ['video', 'photo']) {
    if (kind === 'video') await loadClip(page, odd, 'odd.webm');
    else { await choosePicture(page, makePhoto('little', 64, 48)); await page.waitForFunction(() => /10-second/.test(document.getElementById('save-video').textContent)); }
    await page.locator('#save-open').click(); // closed, and opened again as a visitor comes to it
    await page.evaluate(() => scrollTo(0, 0));
    await page.locator('#save-open').click();
    // The page glides the panel into view. A press from outside comes within that glide on a loaded machine and ends it, as no finger would.
    await page.waitForFunction(() => {
      const still = window.__at === scrollY;
      window.__at = scrollY;
      window.__rest = still && scrollY > 0 ? (window.__rest ?? 0) + 1 : 0;
      return window.__rest >= 3;
    }, null, { polling: 100 });
    await saveAndWait(page, 540000, null);
    const got = await onScreen(page, ['save-video-status', 'save-video-share', 'save-video-link']);
    console.log(`# ${kind}: ${got.map(({ id, top, bottom }) => `${id} from ${top} to ${bottom}`).join(', ')}`);
    for (const { id, seen, top, bottom } of got) assert.equal(seen, true, `${kind}: ${id} is on the screen (${top} to ${bottom})`);
  }
}, { width: 390, height: 844 });

// ---- a photo as a video ----

const seconds = (page) => page.evaluate(() => window.sensorium.shownSeconds());
const playing = (page) => page.evaluate(() => document.querySelector('#play .words').textContent === 'Pause');

/** Chooses a photo, lets it play a little where it does, and pauses it. Gives the picture then on show. */
async function pausedPhoto(page, file) {
  const count = await draws(page);
  await choosePicture(page, file);
  await page.waitForFunction(() => /10-second/.test(document.getElementById('save-video').textContent));
  await drawnAfter(page, count);
  if (!await playing(page)) await page.locator('#play').click();
  await page.waitForFunction(() => window.sensorium.shownSeconds() > 0.7, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('play').click());
  assert.equal(await playing(page), false);
  await page.waitForTimeout(800); // a paused photo that was drawn small is drawn sharp half a second later (WB-70)
  return shownPicture(page);
}

pageTest('a chosen photo saves as 240 frames at 24 a second in an MP4: it starts and ends as the photo and is changed between, stands still meanwhile, and says it has no sound', async (page) => {
  await profiled(page, moving, 0.6);
  const shown = await pausedPhoto(page, photo);
  const at = await seconds(page);
  assert.equal(await page.locator('#save-climb').isChecked(), true);
  assert.equal(await page.locator('#save-climb-gate').textContent().then((t) => t.trim()), 'The video starts as the plain photo, changes, and goes back to it');
  const made = await saveFile(page, 'photo', null);
  assert.equal(made.given, 'sensorium.mp4');
  assert.ok(made.words.endsWith('240 frames, 10.0 seconds, 320 by 240. Without sound: a photo has none.'), made.words);
  assert.deepEqual([made.saved.count, made.saved.fps, made.saved.audio], [240, 24, null]);
  assert.equal(videoCodec(ffmpeg, made.file).codec, 'h264');
  const plain = readPng(photo).rgb;
  const [first, middle, last] = [0, 120, 239].map((i) => meanLevels(made.saved.rgb[i], plain));
  console.log(`# from the photo: ${first.toFixed(1)}, ${middle.toFixed(1)} and ${last.toFixed(1)} levels`);
  assert.ok(first <= 3 && last <= 3, `the ends are ${first} and ${last} levels from the photo`);
  assert.ok(middle > 6, `the middle is ${middle} levels from it`);
  assert.equal(await seconds(page), at, 'the photo stands at its second');
  assert.equal((await shownPicture(page)).hash, shown.hash, 'and is the picture it was');
  assert.equal(await playing(page), false);
});

pageTest('with the box unticked a paused photo\'s video starts as the picture on show, at the second on show; and at intensity 0 every frame is the photo', async (page) => {
  await profiled(page, moving, 0.6);
  await pausedPhoto(page, photo);
  const count = await draws(page);
  await page.keyboard.press('ArrowRight'); // five seconds on
  await drawnAfter(page, count);
  await page.waitForTimeout(800);
  const shown = await shownPicture(page);
  assert.ok(await seconds(page) > 5);
  await page.locator('#save-climb').uncheck();
  const made = await saveFile(page, 'photo-steady');
  const plain = readPng(photo).rgb;
  const near = meanLevels(made.saved.rgb[0], shown.rgb);
  const far = meanLevels(made.saved.rgb[0], plain);
  console.log(`# the first frame is ${near.toFixed(1)} levels from the picture on show and ${far.toFixed(1)} from the photo`);
  assert.ok(near <= far / 3, `${near} levels from the picture on show, ${far} from the photo`);
  assert.ok(meanLevels(made.saved.rgb[120], made.saved.rgb[0]) > 1, 'it moves');
  // What the same settings give at second 0 is another picture, so a video that began there would be seen here.
  const start = await page.evaluate(({ profile, rgb, width, height }) => {
    const data = new Uint8ClampedArray(width * height * 4).fill(255);
    for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) { data[j] = rgb[i]; data[j + 1] = rgb[i + 1]; data[j + 2] = rgb[i + 2]; }
    const clip = window.sensorium.clip(profile);
    try { return Array.from(clip.frame(new ImageData(data, width, height), 0.6, {}, { seconds: 0 }).data).filter((v, i) => i % 4 < 3); } finally { clip.dispose(); }
  }, { profile: moving, rgb: Array.from(plain), width: 320, height: 240 });
  const from = meanLevels(made.saved.rgb[0], start);
  console.log(`# and ${from.toFixed(1)} levels from the picture of second 0`);
  assert.ok(from > near * 1.5, `${from} levels from second 0, ${near} from the picture on show`);

  await page.locator('#save-climb').check();
  await setSlider(page, '#intensity', 0);
  const none = await saveFile(page, 'photo-none');
  assert.equal(none.saved.count, 240);
  const most = none.saved.rgb.reduce((worst, rgb) => Math.max(worst, meanLevels(rgb, plain)), 0);
  console.log(`# at intensity 0 the furthest frame is ${most.toFixed(1)} levels from the photo`);
  assert.ok(most <= 3, `${most} levels`);
});

pageTest('a photo of 391 by 521 comes out at 392 by 522, and one of 3024 by 4032 is drawn at 1080 by 1440, at a rate that keeps ten seconds under 50 MB', async (page) => {
  await profiled(page, example, 0.6);
  await choosePicture(page, makePhoto('uneven', 391, 521));
  await page.waitForFunction(() => /10-second/.test(document.getElementById('save-video').textContent));
  const made = await saveFile(page, 'photo-uneven');
  assert.match(made.words, /392 by 522/);
  assert.deepEqual([made.saved.width, made.saved.height, made.saved.count], [392, 522, 240]);
  // The large one is stopped after a few frames: whole, it takes minutes in software. docs/reports/WB-72.md has a whole one.
  await page.evaluate(() => {
    const { configure } = VideoEncoder.prototype;
    VideoEncoder.prototype.configure = function (config) { window.__config = config; return configure.call(this, config); };
  });
  const count = await draws(page);
  await choosePicture(page, makePhoto('phone', 3024, 4032));
  await drawnAfter(page, count);
  await page.waitForFunction(() => document.getElementById('save-size').value === '1920'); // 1440 by 1920, which a phone's own video does not reach
  await page.locator('#save-video').click();
  await page.waitForFunction(() => /^Saving: frame/.test(document.getElementById('save-video-status').textContent), null, { timeout: 300000 });
  await page.locator('#save-video-stop').click();
  await page.waitForFunction(() => document.getElementById('save-video-box').dataset.state === 'stopped');
  const config = await page.evaluate(() => ({ ...window.__config }));
  assert.match(config.codec, /^avc1/);
  assert.deepEqual([config.width, config.height], [1080, 1440]);
  assert.ok((config.bitrate * 10) / 8 < 50 * 2 ** 20, `${config.bitrate} bits a second`);
});

pageTest('a photo through an effect that flashes: in "Reduce flashing" neither the download nor "Share the video", in "Show as made" both, with the warning beside them', async (page) => {
  await standInShare(page);
  await registerSquare(page);
  await page.locator('#tune-open').click();
  await page.locator('#effect-list').selectOption('test-square');
  await page.locator('#flash-gate').waitFor({ state: 'visible' });
  await page.locator('#flash-ok').check();
  await setSlider(page, '#param-0-depth', 1);
  const grey = path.join(folder, 'grey.png');
  uv(['python', '-c', `from PIL import Image\nImage.new('RGB', (160, 120), (128, 128, 128)).save(${JSON.stringify(grey)})`]);
  await choosePicture(page, grey);
  await page.waitForFunction(() => /10-second/.test(document.getElementById('save-video').textContent));
  assert.equal(await page.locator('#save-climb-gate').isVisible(), false, 'an effect alone has no course');
  const ended = await saveAndWait(page, 540000, 'mp4');
  assert.equal(ended.state, 'flashing', ended.words);
  const seen = () => page.evaluate(() => ['save-video-share', 'save-video-link', 'save-video-warning'].map((id) => document.getElementById(id).checkVisibility()));
  assert.deepEqual(await seen(), [false, false, false]);
  assert.match(ended.words, /more than three times in a second, so the page does not offer it/, 'a photo does not flash by itself, so nothing is said of it');
  await page.locator('#tune .tabs button[data-part="tune-playback"]').click();
  await page.locator('#flash-mode').selectOption('made');
  assert.deepEqual(await seen(), [true, true, true]);
  await page.locator('#flash-mode').selectOption('reduce');
  assert.deepEqual(await seen(), [false, false, false]);
});

pageTest('the page says that nothing leaves the device unless it is shared: under the picture and in About', async (page) => {
  assert.match(await page.locator('#caution').textContent(), /Nothing leaves your device unless you share it\./);
  const about = await page.locator('#notice').textContent();
  assert.match(about, /Your picture stays on your device unless you share it: nothing is uploaded\./);
  assert.match(about, /never leaves it unless you share it\./);
});

// ---- round 2: what two reviewers found (docs/reports/WB-72.md) ----

/** A small photo, quick to save. */
const smallPhoto = () => makePhoto('small', 96, 64);
const ended = (page) => page.waitForFunction(() => ['done', 'offered'].includes(document.getElementById('save-video-box').dataset.state), null, { timeout: 500000 });

/** Chooses the small photo and waits until it is the one on show. */
async function chooseSmall(page) {
  await choosePicture(page, smallPhoto());
  await page.waitForFunction(() => /10-second/.test(document.getElementById('save-video').textContent));
}

/** Presses "Save picture" and waits for "Share the picture". */
async function pictureSaved(page) {
  await Promise.all([page.waitForEvent('download'), page.locator('#save').click()]);
  await page.locator('#save-share').waitFor({ state: 'visible' });
}

/** Has the share sheet end with `name`. `window.__answered` is true once the page has had its answer. */
const sheetEnds = (page, name) => page.evaluate((kind) => {
  window.__answered = false;
  Object.defineProperty(navigator, 'share', { configurable: true, value: async () => { setTimeout(() => { window.__answered = true; }); throw new DOMException('no', kind); } });
}, name);

pageTest('a photo that plays when "Save a 10-second video" is pressed is paused, and stays so when the save has ended', async (page) => {
  await profiled(page, example, 0.4);
  await chooseSmall(page);
  await page.waitForFunction(() => document.querySelector('#play .words').textContent === 'Pause');
  await page.locator('#save-video').click();
  assert.equal(await playing(page), false, 'while it is saved');
  const at = await seconds(page);
  await ended(page);
  assert.equal(await playing(page), false, 'and after');
  assert.equal(await seconds(page), at);
});

pageTest('a second press while the share sheet is open says nothing', async (page) => {
  await standInShare(page);
  await profiled(page, example, 0.4);
  await chooseSmall(page);
  await pictureSaved(page);
  await sheetEnds(page, 'InvalidStateError');
  await page.locator('#save-share').click();
  await page.waitForFunction(() => window.__answered);
  assert.equal(await page.locator('#save-share-status').textContent(), '');
  assert.equal(await messageOf(page), '');
});

/** Presses a share button that is refused, and holds that it and its line are both on the screen, and that the page did not move for it. */
async function refusedInSight(page, button, line) {
  await sheetEnds(page, 'NotAllowedError');
  await page.locator(button).scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  await page.locator(button).click();
  await page.waitForFunction(() => window.__answered);
  const got = await onScreen(page, [button.slice(1), line.slice(1)]);
  for (const { id, seen, top, bottom } of got) assert.equal(seen, true, `${id} stands from ${top} to ${bottom}`);
  assert.ok(got[1].top >= got[0].bottom && got[1].top - got[0].bottom < 20, 'the line is right under its button');
  assert.ok(Math.abs(await page.evaluate(() => scrollY) - before) <= got[1].bottom - got[1].top + 20, 'and the page moved by no more than the line');
}

for (const [width, height] of [[390, 844], [844, 390], [320, 640]]) {
  pageTest(`at ${width} by ${height}, over a video, a refusal of either share button stands right under it, both on the screen, and goes at the next press`, async (page) => {
    await standInShare(page);
    await profiled(page, example, 0.4);
    await loadClip(page, odd, 'odd.webm');
    await pictureSaved(page);
    await refusedInSight(page, '#save-share', '#save-share-status');
    await standInShare(page);
    await page.locator('#save-share').click();
    await page.waitForFunction(() => window.__shares.length === 1);
    assert.equal(await page.locator('#save-share-status').textContent(), '');
    await saveAndWait(page, 540000, null);
    await refusedInSight(page, '#save-video-share', '#save-video-share-status');
  }, { width, height });
}

pageTest('a refusal of a picture that comes late is not written under a photo chosen since, and one that is there goes with the button', async (page) => {
  await standInShare(page);
  await profiled(page, example, 0.4);
  await chooseSmall(page);
  await pictureSaved(page);
  await page.evaluate(() => Object.defineProperty(navigator, 'share', { configurable: true, value: () => new Promise((resolve, reject) => { window.__refuse = () => reject(new DOMException('no', 'NotAllowedError')); }) }));
  await page.locator('#save-share').click();
  const count = await draws(page);
  await choosePicture(page, photo);
  await drawnAfter(page, count);
  await page.locator('#save-share').waitFor({ state: 'hidden' });
  await page.evaluate(() => new Promise((resolve) => { window.__refuse(); setTimeout(resolve); }));
  assert.equal(await page.locator('#save-share-status').textContent(), '');
  await pictureSaved(page);
  await sheetEnds(page, 'NotAllowedError');
  await page.locator('#save-share').click();
  await page.waitForFunction(() => document.getElementById('save-share-status').textContent);
  await setSlider(page, '#intensity', 0.8);
  assert.equal(await page.locator('#save-share-status').textContent(), '');
});

pageTest('the note speaks of sharing where the page can share a picture alone, or a video alone', async (page) => {
  for (const kind of ['image/png', 'video/mp4', null]) {
    await page.evaluate((taken) => {
      Object.defineProperty(navigator, 'share', { configurable: true, value: async () => {} });
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: ({ files }) => files[0].type === taken });
      for (let i = 0; i < 2; i++) document.getElementById('save-open').click();
    }, kind);
    assert.equal(await page.locator('#share-sentence').isVisible(), kind !== null, String(kind));
  }
});

pageTest('"Share the picture" goes when the picture it would hand over is no longer the one on show: at a change of the intensity, a slider, the size, the kind of file, the original beside it, Reset and the flashing choice', async (page) => {
  await standInShare(page);
  await profiled(page, example, 0.4);
  await choosePicture(page, makePhoto('sizes', 300, 400));
  await page.waitForFunction(() => document.getElementById('save-size').checkVisibility());
  await page.locator('#tune-open').click();
  await page.evaluate(() => { for (const row of document.querySelectorAll('#tune details')) row.open = true; });
  const changes = {
    'the intensity': () => setSlider(page, '#intensity', 0.7),
    'the intensity by a key': async () => { await page.locator('#save-share').evaluate((b) => b.blur()); await page.keyboard.press('ArrowUp'); },
    'an effect\'s slider': () => setSlider(page, '#param-0-vividness', 1),
    Reset: () => page.evaluate(() => document.getElementById('reset').click()),
    'the size': () => page.locator('#save-size').selectOption('360'),
    'the kind of file': () => page.locator('#save-file').selectOption('smaller'),
    'the original beside it': () => page.locator('#save-beside').check(),
    'the flashing choice': () => page.evaluate(() => { const list = document.getElementById('flash-mode'); list.value = 'made'; list.dispatchEvent(new Event('change', { bubbles: true })); }),
  };
  for (const [name, change] of Object.entries(changes)) {
    await pictureSaved(page);
    await change();
    assert.equal(await page.locator('#save-share').isVisible(), false, name);
  }
});

const press = (id) => (page) => page.evaluate((name) => document.getElementById(name).click(), id);
const list = (id, value) => (page) => page.evaluate(([name, to]) => { const box = document.getElementById(name); if (box.value === to) throw new Error(`${name} is ${to} already`); box.value = to; box.dispatchEvent(new Event('change', { bubbles: true })); }, [id, value]);
const key = (name) => async (page) => { await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press(name); };

for (const [what, changes] of [
  ['"Close your eyes" by its button and by E', {
    'the eyes closed': press('closed-eyes'),
    'the eyes opened': press('closed-eyes'),
    E: key('e'),
    'E again': key('e'),
  }],
  ['"Come up", "Come down", a move by the slider and by the arrows, and "Drawn at", and stays at Play', {
    'Come up': list('rise', 'half'),
    'Come down': list('fall', 'half'),
    'the position': (page) => setSlider(page, '#position', 1),
    'the right arrow': key('ArrowRight'),
    'the left arrow': key('ArrowLeft'),
    'Drawn at': list('draw-size', '640'),
  }],
]) {
  pageTest(`"Share the picture" goes on a paused video at ${what}`, async (page) => { // two pages: after ten saves the test browser hands over no more
    await standInShare(page);
    await profiled(page, example, 0.4);
    await loadClip(page, stepped, 'stepped.webm');
    for (const [name, change] of Object.entries(changes)) {
      await page.waitForFunction(() => !document.getElementById('save').disabled);
      await pictureSaved(page);
      await change(page);
      assert.equal(await page.locator('#save-share').isVisible(), false, name);
    }
    await pictureSaved(page);
    await press('play')(page);
    assert.equal(await page.locator('#save-share').isVisible(), true, 'Play keeps it');
  });
}

pageTest('"Share the picture" goes when the box that lets a flashing effect be drawn is unticked', async (page) => {
  await standInShare(page);
  await registerSquare(page);
  await page.locator('#tune-open').click();
  await page.locator('#effect-list').selectOption('test-square');
  await page.locator('#flash-ok').check();
  await chooseSmall(page);
  await page.waitForFunction(() => !document.getElementById('save').disabled);
  await pictureSaved(page);
  await page.locator('#flash-ok').uncheck();
  assert.equal(await page.locator('#save-share').isVisible(), false);
});

for (const [name, change] of [
  ['another version', () => document.getElementById('another').click()],
  ['another intensity', () => { const slider = document.getElementById('intensity'); slider.value = '0.9'; slider.dispatchEvent(new Event('input', { bubbles: true })); }],
]) {
  pageTest(`${name} chosen while a picture is made: the picture is saved and not offered to share`, async (page) => {
    await standInShare(page);
    await profiled(page, example, 0.4);
    await chooseSmall(page);
    const download = page.waitForEvent('download');
    await page.evaluate(`{ document.getElementById('save').click(); (${change})(); }`);
    await download;
    await page.waitForFunction(() => !document.getElementById('save').disabled && !document.getElementById('save-picture-status').textContent); // `savePicture` is over
    assert.equal(await page.locator('#save-share').isVisible(), false);
  });
}

pageTest('a photo of 2000 by 500 comes out 1920 wide, the longer side a phone\'s own video has', async (page) => {
  await profiled(page, example, 0.4);
  await page.evaluate(() => {
    const { configure } = VideoEncoder.prototype;
    VideoEncoder.prototype.configure = function (config) { window.__config = config; return configure.call(this, config); };
  });
  await choosePicture(page, makePhoto('wide', 2000, 500));
  await page.waitForFunction(() => /10-second/.test(document.getElementById('save-video').textContent));
  await page.locator('#save-video').click();
  await page.waitForFunction(() => window.__config, null, { timeout: 120000 });
  await page.locator('#save-video-stop').click();
  assert.deepEqual(await page.evaluate(() => [window.__config.width, window.__config.height]), [1920, 480]);
});

pageTest('a new "Save picture" takes the button of the one before away at once', async (page) => {
  await standInShare(page);
  await profiled(page, example, 0.4);
  await chooseSmall(page);
  await pictureSaved(page);
  const download = page.waitForEvent('download');
  assert.equal(await page.evaluate(() => { document.getElementById('save').click(); return document.getElementById('save-share').hidden; }), true);
  await download;
});

pageTest('a refusal that comes late is not written over the words of another save', async (page) => {
  await standInShare(page);
  await profiled(page, example, 0.4);
  await chooseSmall(page);
  await page.locator('#save-video').click();
  await ended(page);
  await page.evaluate(() => Object.defineProperty(navigator, 'share', { configurable: true, value: () => new Promise((resolve, reject) => { window.__refuse = () => reject(new DOMException('no', 'NotAllowedError')); }) }));
  await page.locator('#save-video-share').click();
  await page.locator('#save-video').click();
  await ended(page);
  const before = await words(page);
  await page.evaluate(() => new Promise((resolve) => { window.__refuse(); setTimeout(resolve); })); // the page has had its answer by then
  assert.equal(await words(page), before);
  assert.equal(await page.locator('#save-video-share-status').textContent(), '');
});

/** Blinks that can begin at second 0, as the drafts' do: nothing says when the first comes. */
const blinking = {
  format: 1, name: 'blinking', class: 'test', about: 'A made-up profile for a test.',
  effects: [example.effects[0], { effect: 'blinks', standing: 'guessed', source: 'For a test.', params: { closed: [[0, 0], [1, 1]], every: [[0, 3]], uneven: [[0, 0]], close: [[0, 0.1]], shut: [[0, 0.4]] } }],
};

pageTest('a photo never played, where reduced motion is asked for, with the box unticked: its video opens on the picture on show, and its later blinks are there', async (page) => {
  await profiled(page, blinking, 1);
  await chooseSmall(page);
  assert.equal(await playing(page), false);
  assert.equal(await seconds(page), 0);
  await page.waitForTimeout(800); // a paused photo that was drawn small is drawn sharp half a second later (WB-70)
  const shown = await shownPicture(page);
  await page.locator('#save-climb').uncheck();
  const made = await saveFile(page, 'never-played');
  const far = made.saved.rgb.slice(0, 15).map((rgb) => meanLevels(rgb, shown.rgb));
  console.log(`# the first frames are at most ${Math.max(...far).toFixed(1)} levels from the picture on show`);
  assert.ok(Math.max(...far) < 6, `${far.map((v) => v.toFixed(0)).join(' ')} levels from the picture on show`);
  assert.ok(Math.max(...made.saved.rgb.map((rgb) => meanLevels(rgb, shown.rgb))) > 40, 'a later blink shuts the view');
}, {
  init: () => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query) => (/prefers-reduced-motion/.test(query) ? { matches: true, addEventListener() {}, removeEventListener() {} } : real(query));
  },
});

pageTest('a photo that was played and is paused inside a blink, with the box unticked: its video opens on the closed eyes that are on show', async (page) => {
  // A profile whose first blink has no second of its own opens from closed eyes at second 0. A photo never played is shown open there; one that
  // was played, paused and moved back to it is not.
  await profiled(page, blinking, 1);
  await pausedPhoto(page, smallPhoto());
  const count = await draws(page);
  await key('ArrowLeft')(page);
  await drawnAfter(page, count);
  assert.equal(await seconds(page), 0);
  const shown = await shownPicture(page);
  assert.ok(shown.rgb.reduce((sum, v) => sum + v, 0) / shown.rgb.length < 10, 'the eyes are closed on show');
  await page.locator('#save-climb').uncheck();
  const made = await saveFile(page, 'paused-in-a-blink');
  assert.ok(meanLevels(made.saved.rgb[0], shown.rgb) < 6, `${meanLevels(made.saved.rgb[0], shown.rgb)} levels from the picture on show`);
});
