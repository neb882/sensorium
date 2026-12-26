// WB-27: "Save video". The page goes through every frame of the video, draws each through the render, counts the clip for
// flashing and offers a WebM file. The saved files are decoded here by ffmpeg (savetools.mjs). The made-up flashing effect
// (guardtools.mjs) flashes by design: its clips and saved files are only counted and decoded by the test, never shown to a
// person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { serve, launch, openPage, tempFolder, ROOT, uv, useOwn, closedRead } from './support.mjs';
import { openAndWait, chooseProfile, setSlider, draws, drawnAfter, soon } from './uitools.mjs';
import { loadClip, presentedFrameOf } from './videotools.mjs';
import { readFolder } from './tracertools.mjs';
import { registerSquare, greyClip, flashingClip, exactFlashingClip } from './guardtools.mjs';
import { findFfmpeg, decodeWebm, encodeClip, saveAndWait, download, meanLevels, soundSeconds, dimWall, flatShare, videoCodec, cropHalf, frameTimes, missingFrames } from './savetools.mjs';
import { playedOnly } from './decodetools.mjs';

const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));
const FPS = 24;

let site, browser, folder, ffmpeg, disc, discClip, discWithSound, grey, flashing, wall;
before(async () => {
  ffmpeg = findFfmpeg();
  folder = tempFolder('save-video');
  site = await serve();
  browser = await launch();
  const frames = path.join(folder, 'disc');
  uv(['sensorium', 'synth', 'disc', frames]);
  disc = readFolder(frames); // 24 frames of 160 by 120: one turn of the disc
  const maker = await openPage(browser, site);
  try {
    discClip = await encodeClip(maker.page, disc, { fps: FPS, repeat: 2 }); // 2 seconds at 24 frames a second
    discWithSound = await encodeClip(maker.page, disc, { fps: FPS, repeat: 2, tone: 440 });
  } finally {
    await maker.page.close();
  }
  grey = await greyClip(browser, 0.5, { seconds: 3 });
  flashing = await flashingClip(browser, 4, { seconds: 3 }); // flashes 4 times a second by itself
  wall = dimWall(ffmpeg, path.join(folder, 'wall.webm')); // 1 second of a dim, smooth wall, lossless
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** A test with its own page, closed afterwards, that must end with no console errors. */
function pageTest(name, body, options, timeout = 240000) {
  test(name, { timeout }, async () => {
    const opened = await openAndWait(browser, site, openPage, options);
    try {
      await body(opened.page, opened);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

/** The frames of a clip as the page decodes them, at the seconds `times`, read one by one by a second <video>. */
async function inputFrames(page, bytes, times) {
  const out = [];
  for (const seconds of times) out.push(await presentedFrameOf(page, bytes, seconds));
  return out;
}

/** The page's own render of those frames through `profile` at `intensity`, one clip, as RGB. */
function pageRender(page, profile, intensity, frames, times) {
  return page.evaluate(({ profile, intensity, frames, times }) => {
    const made = window.sensorium.clip(profile);
    try {
      return frames.map((frame, i) => {
        const data = Uint8ClampedArray.from(atob(frame.base64), (c) => c.charCodeAt(0));
        const out = made.frame(new ImageData(data, frame.width, frame.height), intensity, {}, { seconds: times[i] });
        const rgb = [];
        for (let k = 0; k < out.data.length; k += 4) rgb.push(out.data[k], out.data[k + 1], out.data[k + 2]);
        return rgb;
      });
    } finally {
      made.dispose();
    }
  }, { profile, intensity, frames, times });
}

/** The seconds of frame `i` in a clip made by `encodeClip`: the file keeps milliseconds. */
const msOf = (i) => Math.round((i * 1000) / FPS) / 1000;

pageTest('the disc, 2 seconds at 24 frames a second, through the example profile: the saved file has every frame, at the frame rate and size, each within 3 levels on average of the page\'s own render of that frame', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, discClip, 'disc.webm');
  assert.equal(await page.locator('#save-video').isVisible(), true, '"Save video" shows with a video');
  const ended = await saveAndWait(page);
  assert.equal(ended.state, 'done', ended.words);
  assert.match(ended.words, /48 frames/);
  assert.equal(await page.locator('#save-video-warning').isVisible(), false);
  const file = path.join(folder, 'disc-saved.webm');
  await download(page, file);
  const saved = decodeWebm(ffmpeg, file, path.join(folder, 'disc-saved'));
  assert.equal(saved.count, 48, `the saved file has ${saved.count} frames`);
  assert.deepEqual([saved.width, saved.height], [160, 120]);
  assert.equal(saved.fps, 24, `ffmpeg reads ${saved.fps} frames a second (${saved.video})`);
  assert.equal(saved.audio, null, 'a clip with no sound is saved with none');
  assert.match(saved.video, /Video: av1/, `the test browser has an AV1 encoder, and the page uses it (WB-37): ${saved.video}`);
  const times = Array.from({ length: 48 }, (_, i) => msOf(i));
  const wanted = await pageRender(page, example, 1, await inputFrames(page, discClip, times), times);
  const means = saved.rgb.map((rgb, i) => meanLevels(rgb, wanted[i]));
  console.log(`# mean levels off, worst frame: ${Math.max(...means).toFixed(3)}, all: ${(means.reduce((a, b) => a + b, 0) / means.length).toFixed(3)}`);
  means.forEach((mean, i) => assert.ok(mean <= 3, `frame ${i} is ${mean.toFixed(2)} levels off on average`));
  // Each saved frame is its own frame, not its neighbour: the disc moves between frames.
  const neighbour = meanLevels(saved.rgb[10], wanted[11]);
  assert.ok(neighbour > means[10] + 1, `frame 10 is nearer its own render (${means[10].toFixed(2)}) than frame 11's (${neighbour.toFixed(2)})`);
});

/**
 * Makes the test browser skip frames of a video that plays outside the page, as the save's own reader does: of the frames
 * presented while it plays, the third, the eighth and every fifth after are passed over, and the video plays on to the next,
 * which is the first the save is told of (`presentedFrames` has then stepped by 2). In a clip of 48 frames the last is one of
 * them. `window.skippedFrames` counts them.
 */
function skipFrames() {
  const original = HTMLVideoElement.prototype.requestVideoFrameCallback;
  let calls = 0;
  window.skippedFrames = 0;
  HTMLVideoElement.prototype.requestVideoFrameCallback = function request(callback) {
    const video = this;
    return original.call(video, function wrapped(now, metadata) {
      if (!video.isConnected && !video.paused && !video.seeking && ++calls % 5 === 2) {
        window.skippedFrames += 1;
        original.call(video, wrapped);
        return;
      }
      callback(now, metadata);
    });
  };
  // And, as CI's runner did three times in three (2026-12-04), a move of the save's own video to less than a millisecond
  // after a frame's time shows the frame before it: the times in a file are rounded, and so is each frame's length.
  const time = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
  window.shortMoves = 0;
  Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', {
    ...time,
    set(seconds) {
      const frame = Math.round(seconds * 24);
      const start = Math.round((frame * 1000) / 24) / 1000;
      const short = !this.isConnected && frame > 0 && seconds > start && seconds - start < 0.001;
      if (short) window.shortMoves += 1;
      time.set.call(this, short ? start - 0.002 : seconds);
    },
  });
}

pageTest('a browser that skips frames while a video is saved (the owner\'s report of 2026-12-04): the save goes back for each, the last frame too, and the file has every frame, each its own', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, discClip, 'disc.webm');
  const ended = await saveAndWait(page);
  assert.equal(ended.state, 'done', ended.words);
  const skipped = await page.evaluate(() => window.skippedFrames);
  assert.ok(skipped >= 9, `the browser skipped ${skipped} frames during the save`);
  assert.equal(await page.evaluate(() => window.shortMoves), 0, 'no move was to just after a frame\'s time');
  assert.match(ended.words, /48 frames/);
  const file = path.join(folder, 'disc-skipped.webm');
  await download(page, file);
  const saved = decodeWebm(ffmpeg, file, path.join(folder, 'disc-skipped'));
  assert.equal(saved.count, 48, `the saved file has ${saved.count} frames`);
  assert.equal(saved.fps, 24, `ffmpeg reads ${saved.fps} frames a second (${saved.video})`);
  const times = Array.from({ length: 48 }, (_, i) => msOf(i));
  const wanted = await pageRender(page, example, 1, await inputFrames(page, discClip, times), times);
  const means = saved.rgb.map((rgb, i) => meanLevels(rgb, wanted[i]));
  means.forEach((mean, i) => assert.ok(mean <= 3, `frame ${i} is ${mean.toFixed(2)} levels off on average`));
  // The frames gone back for are their own frames, in their places: frames 2, 7 and 47 were skipped.
  for (const i of [2, 7, 47]) {
    const neighbour = meanLevels(saved.rgb[i], wanted[i - 1]);
    assert.ok(neighbour > means[i] + 1, `frame ${i} is nearer its own render (${means[i].toFixed(2)}) than frame ${i - 1}'s (${neighbour.toFixed(2)})`);
  }
}, { init: playedOnly(skipFrames) });

/**
 * Makes the first frame of the save's own video (the first call for a frame it makes, before the video has an address) come
 * 1.2 seconds late, as a loaded runner's can: later than the wait in the save's `open` (500 ms). HK-06: such a save gave 9
 * frames of a clip of 10.
 */
function lateFirstFrame() {
  const original = HTMLVideoElement.prototype.requestVideoFrameCallback;
  const seen = new WeakSet();
  window.lateFirsts = 0;
  HTMLVideoElement.prototype.requestVideoFrameCallback = function request(callback) {
    if (this.isConnected || seen.has(this)) return original.call(this, callback);
    seen.add(this);
    return original.call(this, (now, metadata) => { window.lateFirsts += 1; setTimeout(() => callback(now, metadata), 1200); });
  };
}

pageTest('a first frame that the browser tells the save of late, after the save has waited for it (HK-06): the save still gives it, and the file has every frame of the clip, the first its own', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, discClip, 'disc.webm');
  const ended = await saveAndWait(page);
  assert.equal(ended.state, 'done', ended.words);
  assert.ok(await page.evaluate(() => window.lateFirsts) >= 1, 'the first frame was told late');
  assert.match(ended.words, /48 frames/);
  const file = path.join(folder, 'disc-late-first.webm');
  await download(page, file);
  const saved = decodeWebm(ffmpeg, file, path.join(folder, 'disc-late-first'));
  assert.equal(saved.count, 48, `the saved file has ${saved.count} frames`);
  const times = [msOf(0), msOf(1)];
  const wanted = await pageRender(page, example, 1, await inputFrames(page, discClip, times), times);
  const own = meanLevels(saved.rgb[0], wanted[0]);
  const next = meanLevels(saved.rgb[0], wanted[1]);
  assert.ok(own <= 3 && next > own + 1, `frame 0 is ${own.toFixed(2)} levels off its own render and ${next.toFixed(2)} off frame 1's`);
}, { init: playedOnly(lateFirstFrame) });

/**
 * HK-12: the last frame of the save's own video is never told of while it plays (the browser passes it over), and the first
 * frame shown by the move to the video's end comes 1.5 seconds late, later than the save waits for it (SETTLE, 1 second), as
 * a loaded runner's can. Before the mend such a save gave up at the end and gave 47 frames of 48, with no error.
 * `window.lateEnds` counts the late frames.
 */
function lateLastFrame() {
  const original = HTMLVideoElement.prototype.requestVideoFrameCallback;
  window.lateEnds = 0;
  window.hiddenLast = 0;
  HTMLVideoElement.prototype.requestVideoFrameCallback = function request(callback) {
    const video = this;
    // The first call for a frame made after the video has played to its end is the save's move to the end.
    const late = !video.isConnected && video.ended && window.lateEnds < 1;
    if (late) window.lateEnds += 1;
    return original.call(video, function wrapped(now, metadata) {
      if (!video.isConnected && !video.paused && !video.seeking && metadata.mediaTime > 1.95) {
        window.hiddenLast += 1; // the last frame, played over: not told of
        original.call(video, wrapped);
        return;
      }
      if (late) setTimeout(() => callback(now, metadata), 1500);
      else callback(now, metadata);
    });
  };
}

pageTest('a last frame that the browser played over and shows late after the move to the video\'s end (HK-12): the save moves to the end again, and the file has every frame, the last its own', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, discClip, 'disc.webm');
  const ended = await saveAndWait(page);
  assert.equal(ended.state, 'done', ended.words);
  assert.equal(await page.evaluate(() => window.hiddenLast), 1, 'the last frame was played over');
  assert.equal(await page.evaluate(() => window.lateEnds), 1, 'the end\'s frame was late');
  const file = path.join(folder, 'disc-late-end.webm');
  await download(page, file);
  const saved = decodeWebm(ffmpeg, file, path.join(folder, 'disc-late-end'));
  assert.equal(saved.count, 48, `the saved file has ${saved.count} frames of 48 (the words: ${ended.words})`);
  assert.match(ended.words, /48 frames/);
  const times = [msOf(46), msOf(47)];
  const wanted = await pageRender(page, example, 1, await inputFrames(page, discClip, times), times);
  const own = meanLevels(saved.rgb[47], wanted[1]);
  const before = meanLevels(saved.rgb[47], wanted[0]);
  assert.ok(own <= 3 && before > own + 1, `frame 47 is ${own.toFixed(2)} levels off its own render and ${before.toFixed(2)} off frame 46's`);
}, { init: playedOnly(lateLastFrame) });

/**
 * HK-13: the browser skips one frame of the save's own video with no count of it, as CI's runner did on 2026-12-07. The
 * callback for the frame at `window.hideAt` seconds, presented while the save's video plays, is swallowed, and the video
 * plays on to the next; every later callback of that video is told a `presentedFrames` lowered by one, so the count shows
 * no skip, and `droppedVideoFrames` stays as the browser gives it. Only one frame is hidden, once. `window.hidden` holds
 * what was seen when it was: the time of the frame the save was told of last on that video, and how far `presentedFrames`
 * had stepped from it (1: the hidden frame came straight after, so the save, playing on from that frame, would have been
 * given it). `window.saveMoves` counts the moves of the save's video (`currentTime` set on a <video> outside the page).
 */
function hideOneFrame() {
  const original = HTMLVideoElement.prototype.requestVideoFrameCallback;
  const lowered = new WeakMap();
  const told = new WeakMap();
  window.hidden = null;
  HTMLVideoElement.prototype.requestVideoFrameCallback = function request(callback) {
    const video = this;
    return original.call(video, function wrapped(now, metadata) {
      if (video.isConnected) { callback(now, metadata); return; }
      const hideAt = window.hideAt;
      if (hideAt !== undefined && window.hidden === null && !video.paused && !video.seeking && Math.abs(metadata.mediaTime - hideAt) < 0.0005) {
        const last = told.get(video);
        window.hidden = { after: last ? last.mediaTime : null, step: last ? metadata.presentedFrames - last.presentedFrames : null };
        lowered.set(video, 1);
        original.call(video, wrapped); // passed over: the video plays on to the next frame
        return;
      }
      told.set(video, { mediaTime: metadata.mediaTime, presentedFrames: metadata.presentedFrames });
      callback(now, { ...metadata, presentedFrames: metadata.presentedFrames - (lowered.get(video) ?? 0) });
    });
  };
  const time = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
  window.saveMoves = 0;
  Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', {
    ...time,
    set(seconds) {
      if (!this.isConnected && this instanceof HTMLVideoElement) window.saveMoves += 1;
      time.set.call(this, seconds);
    },
  });
}

/** Saves the clip `bytes` through the example profile at 1 and decodes the file. Returns { ended, saved, moves }. */
async function saveDecoded(page, bytes, name) {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, bytes, `${name}.webm`);
  const moves = await page.evaluate(() => window.saveMoves);
  const ended = await saveAndWait(page);
  assert.equal(ended.state, 'done', ended.words);
  const file = path.join(folder, `${name}.webm`);
  await download(page, file);
  return { ended, saved: decodeWebm(ffmpeg, file, path.join(folder, name)), moves: (await page.evaluate(() => window.saveMoves)) - moves, file };
}

/** A short digest of decoded frames, so that two saves can be told apart or found the same from the test's output. */
function digest(rgb) {
  let h = 2166136261;
  for (const frame of rgb) for (let i = 0; i < frame.length; i++) h = Math.imul(h ^ frame[i], 16777619);
  return (h >>> 0).toString(16).padStart(8, '0');
}

pageTest('a frame the browser skips with no count of it (HK-13): neither droppedVideoFrames nor presentedFrames moves, and the save still goes back for it by the gap it leaves; the file has all 48 frames, each its own, in order', async (page) => {
  await page.evaluate((at) => { window.hideAt = at; }, msOf(10));
  const { ended, saved } = await saveDecoded(page, discClip, 'disc-hidden');
  const hidden = await page.evaluate(() => window.hidden);
  assert.ok(hidden, 'the frame at 0.417 seconds was presented while the save played, and hidden');
  // The frame came straight after the one the save was told of last, frame 9, while the video played on from it: the save
  // would have been given it.
  assert.deepEqual(hidden, { after: msOf(9), step: 1 }, `what was seen when it was hidden: ${JSON.stringify(hidden)}`);
  assert.equal(saved.count, 48, `the saved file has ${saved.count} frames of 48 (the words: ${ended.words})`);
  assert.match(ended.words, /48 frames/);
  const times = Array.from({ length: 48 }, (_, i) => msOf(i));
  const wanted = await pageRender(page, example, 1, await inputFrames(page, discClip, times), times);
  const means = saved.rgb.map((rgb, i) => meanLevels(rgb, wanted[i]));
  means.forEach((mean, i) => assert.ok(mean <= 3, `frame ${i} is ${mean.toFixed(2)} levels off on average`));
  for (const i of [9, 10, 11]) {
    const before = meanLevels(saved.rgb[i], wanted[i - 1]);
    assert.ok(before > means[i] + 1, `frame ${i} is nearer its own render (${means[i].toFixed(2)}) than frame ${i - 1}'s (${before.toFixed(2)})`);
  }
}, { init: playedOnly(hideOneFrame) });

/**
 * A clip of the disc with uneven frame times, as a clip recorded at real time has (the clip of save-panel.test.mjs read
 * 0.000, 0.031, 0.081, 0.100 and so on): steps of 31, 50, 19 and 66 milliseconds over and over, 48 frames in 2 seconds.
 */
const UNEVEN = [0.031, 0.05, 0.019, 0.066];
const unevenTimes = Array.from({ length: 48 }, (_, i) => {
  let t = 0;
  for (let k = 0; k < i; k++) t += UNEVEN[k % UNEVEN.length];
  return Math.round(t * 1000) / 1000;
});

pageTest('a clip with uneven frame times and no frame hidden (HK-13): the gap check takes its long steps for skips and goes back, a frame that no move shows is played to, and the file has all 48 frames, each at its own time and within 3 levels of its own render', async (page) => {
  const uneven = await encodeClip(page, disc, { fps: FPS, repeat: 2, times: unevenTimes });
  const began = Date.now();
  const { ended, saved, moves } = await saveDecoded(page, uneven, 'disc-uneven');
  assert.equal(await page.evaluate(() => window.hidden), null, 'no frame was hidden');
  console.log(`# moves of the save's video: ${moves}; the save and its decoding took ${((Date.now() - began) / 1000).toFixed(1)} seconds; digest of the decoded frames: ${digest(saved.rgb)}`);
  assert.equal(saved.count, 48, `the saved file has ${saved.count} frames of 48 (the words: ${ended.words})`);
  assert.match(ended.words, /48 frames/);
  const kept = frameTimes(ffmpeg, path.join(folder, 'disc-uneven.webm'));
  assert.equal(missingFrames(unevenTimes, kept, 0.0015), '', 'the save keeps each frame at its own time');
  // The input's frames as ffmpeg decodes them: a move of a <video> to a frame after a short one shows the frame before it in
  // Chrome (the same cause as the save's own moves), so the test's reader of single frames cannot reach them.
  const clipFile = path.join(folder, 'disc-uneven-input.webm');
  fs.writeFileSync(clipFile, uneven);
  const input = decodeWebm(ffmpeg, clipFile, path.join(folder, 'disc-uneven-input'));
  assert.equal(input.count, 48);
  const frames = input.rgb.map((rgb) => {
    const rgba = Buffer.alloc(input.width * input.height * 4, 255);
    for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) { rgba[j] = rgb[i]; rgba[j + 1] = rgb[i + 1]; rgba[j + 2] = rgb[i + 2]; }
    return { width: input.width, height: input.height, base64: rgba.toString('base64') };
  });
  const wanted = await pageRender(page, example, 1, frames, unevenTimes);
  const means = saved.rgb.map((rgb, i) => meanLevels(rgb, wanted[i]));
  console.log(`# mean levels off, worst frame: ${Math.max(...means).toFixed(3)}`);
  means.forEach((mean, i) => assert.ok(mean <= 3, `frame ${i} is ${mean.toFixed(2)} levels off on average`));
}, { init: playedOnly(hideOneFrame) });

/**
 * HK-14: the save's own video presents the frame at `window.holdAt` seconds while it plays, and the save is told of it only
 * when the next frame is presented, as a short frame's callback can run late. The wrapper does not call the save's callback
 * for that frame; it asks for the next frame itself and, when that one is presented, calls the save's callback with the held
 * frame's metadata, so the save pauses on the next frame while it takes itself to be on the held one. Only one frame is held,
 * once. A frame that the browser counts as dropped while the held video plays on (`droppedVideoFrames` rose so in about one
 * run in four here, with no frame lost) is hidden from the save, as the count of a skip it is not: the save would otherwise go
 * back for the held frame as for a skipped one and read it after a move, and nothing would be read late. `window.held` holds
 * what was seen: the held frame's time, the time of the frame on show when the save was told of it, how many times the save's
 * callbacks were called with the held frame's metadata while the video played (1: the held call alone), and how many drops
 * were hidden. `window.saveMoves` counts the moves of the save's video, and `window.lateReads` the frames given during play
 * whose `VideoFrame`, made by the save from its video, is another frame's.
 */
function holdOneFrame() {
  const original = HTMLVideoElement.prototype.requestVideoFrameCallback;
  window.held = null;
  window.lateReads = [];
  let lastPlay = null; // the time of the frame the save was told of last while its video played
  const near = (a, b) => Math.abs(a - b) < 0.0005;
  const quality = HTMLVideoElement.prototype.getVideoPlaybackQuality;
  const hidden = new WeakMap(); // the drops hidden from a video's count
  const since = new WeakMap(); // a video's drops as its frame was held, until the save has read the count after it was told
  HTMLVideoElement.prototype.getVideoPlaybackQuality = function playbackQuality() {
    const own = quality.call(this);
    // Taken as the save reads it: a drop was counted between the save being told and its reading (CI, 2026-12-25).
    if (window.held?.told && since.has(this)) {
      window.held.dropsHidden = own.droppedVideoFrames - since.get(this);
      hidden.set(this, window.held.dropsHidden);
      since.delete(this);
    }
    const less = hidden.get(this) ?? 0;
    if (!less) return own;
    return { creationTime: own.creationTime, totalVideoFrames: own.totalVideoFrames, corruptedVideoFrames: own.corruptedVideoFrames, droppedVideoFrames: own.droppedVideoFrames - less };
  };
  HTMLVideoElement.prototype.requestVideoFrameCallback = function request(callback) {
    const video = this;
    const tell = (now, metadata) => {
      lastPlay = !video.paused && !video.seeking ? metadata.mediaTime : null;
      if (window.held && lastPlay !== null && near(metadata.mediaTime, window.held.at)) window.held.told += 1;
      callback(now, metadata);
    };
    return original.call(video, (now, metadata) => {
      if (video.isConnected) { callback(now, metadata); return; }
      const holdAt = window.holdAt;
      if (holdAt !== undefined && window.held === null && !video.paused && !video.seeking && near(metadata.mediaTime, holdAt)) {
        window.held = { at: metadata.mediaTime, shownWith: null, told: 0, dropsHidden: 0 };
        since.set(video, quality.call(video).droppedVideoFrames);
        original.call(video, (laterNow, later) => {
          window.held.shownWith = later.mediaTime;
          tell(laterNow, metadata); // the save is told of the held frame now, with the next frame on show
        });
        return;
      }
      tell(now, metadata);
    });
  };
  const Frame = window.VideoFrame;
  window.VideoFrame = class extends Frame {
    constructor(source, init) {
      super(source, init);
      if (source instanceof HTMLVideoElement && !source.isConnected && lastPlay !== null) {
        if (!near(this.timestamp / 1e6, lastPlay)) window.lateReads.push([lastPlay, this.timestamp / 1e6]);
        lastPlay = null;
      }
    }
  };
  const time = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
  window.saveMoves = 0;
  Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', {
    ...time,
    set(seconds) {
      if (!this.isConnected && this instanceof HTMLVideoElement) window.saveMoves += 1;
      time.set.call(this, seconds);
    },
  });
}

pageTest('a frame read after the next one is on show (HK-14): the save is told of the frame at 0.417 seconds only once the frame at 0.458 is presented, sees by the frame on show that the picture is not that frame\'s, moves back for it and plays on; the file has all 48 frames, each its own, at its own time', async (page) => {
  // The even disc clip: every step is 41 or 42 milliseconds, so the gap check (1.5 times the smallest step) sends the save
  // back over no frame, and the frames after the first are all given while the video plays.
  await page.evaluate((at) => { window.holdAt = at; }, msOf(10));
  const { ended, saved, moves, file } = await saveDecoded(page, discClip, 'disc-held');
  const held = await page.evaluate(() => window.held);
  const late = await page.evaluate(() => window.lateReads);
  console.log(`# held: ${JSON.stringify(held)}; frames read late: ${JSON.stringify(late)}; moves of the save's video: ${moves}`);
  const { dropsHidden, ...seen } = held ?? {};
  assert.deepEqual(seen, { at: msOf(10), shownWith: msOf(11), told: 1 }, 'the frame at 0.417 seconds was presented while the save played, held, and the save was told of it once, with 0.458 on show');
  assert.equal(saved.count, 48, `the saved file has ${saved.count} frames of 48 (the words: ${ended.words})`);
  assert.match(ended.words, /48 frames/);
  const times = Array.from({ length: 48 }, (_, i) => msOf(i));
  assert.equal(missingFrames(times, frameTimes(ffmpeg, file), 0.0015), '', 'the save keeps each frame at its own time');
  const wanted = await pageRender(page, example, 1, await inputFrames(page, discClip, times), times);
  const means = saved.rgb.map((rgb, i) => meanLevels(rgb, wanted[i]));
  const next = meanLevels(saved.rgb[10], wanted[11]);
  console.log(`# frame 10: ${means[10].toFixed(2)} levels off its own render, ${next.toFixed(2)} off frame 11's`);
  means.forEach((mean, i) => assert.ok(mean <= 3, `frame ${i} is ${mean.toFixed(2)} levels off on average`));
  for (const i of [10, 11]) {
    const other = meanLevels(saved.rgb[i], wanted[i === 10 ? 11 : 10]);
    assert.ok(other > means[i] + 1, `frame ${i} is nearer its own render (${means[i].toFixed(2)}) than frame ${i === 10 ? 11 : 10}'s (${other.toFixed(2)})`);
  }
  assert.deepEqual(late, [[msOf(10), msOf(11)]], 'the frame on show when the save read 0.417 was 0.458, and no other frame was read late');
}, { init: playedOnly(holdOneFrame) });

/**
 * HK-15: a browser whose `VideoFrame` times are not the presenting callback's. While `window.lateClock` is true, a `VideoFrame`
 * made from an `HTMLVideoElement` reports a time 5 ms later than its own; one made from any other source (the frames the save
 * encodes) passes through. `window.lateFrames` counts the frames made late.
 */
function lateClock() {
  const Frame = window.VideoFrame;
  window.lateClock = false;
  window.lateFrames = 0;
  window.VideoFrame = class extends Frame {
    constructor(source, init) {
      super(source, init);
      this.lateBy = window.lateClock && source instanceof HTMLVideoElement ? 5000 : 0;
      if (this.lateBy) window.lateFrames += 1;
    }

    get timestamp() {
      return super.timestamp + this.lateBy;
    }
  };
}

/**
 * Saves `bytes` through the example profile at intensity 1 by calling `saveVideo` in the page, with the clock late where `late`
 * is true: { base64, frames, moves, tries, late }, where `moves` is the save's own record of its moves (HK-19) and `late` the
 * VideoFrames made late during it.
 */
function saveInPage(page, bytes, late) {
  return page.evaluate(async ({ profileData, text, late }) => {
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
    window.lateClock = late;
    const made = window.lateFrames;
    try {
      const saved = await saveVideo({ source: { file, width: 160, height: 120, duration: 2 }, renderer, profile, intensity: 1, overrides: {}, reader: 'played' });
      const data = new Uint8Array(await saved.blob.arrayBuffer());
      let binary = '';
      for (let i = 0; i < data.length; i += 0x8000) binary += String.fromCharCode(...data.subarray(i, i + 0x8000));
      return { base64: btoa(binary), frames: saved.frames, moves: saved.moves, tries: saved.tries, late: window.lateFrames - made };
    } finally {
      window.lateClock = false;
    }
  }, { profileData: example, text: bytes.toString('base64'), late });
}

/** The count of `moves` by reason. */
function byReason(moves) {
  const counts = {};
  for (const { reason } of moves) counts[reason] = (counts[reason] ?? 0) + 1;
  return counts;
}

pageTest('a browser whose VideoFrame times are 5 ms later than the presenting callback\'s (HK-15): the save checks the clock once on a paused frame in each try and does not trust it, so it makes no move back for a frame read late (HK-19: by the save\'s own record of its moves); both saves of the disc have all 48 frames, each its own at its own time', async (page) => {
  const times = Array.from({ length: 48 }, (_, i) => msOf(i));
  const wanted = await pageRender(page, example, 1, await inputFrames(page, discClip, times), times);
  const saves = {};
  for (const late of [false, true]) {
    const name = late ? 'disc-clock-late' : 'disc-clock-own';
    const result = await saveInPage(page, discClip, late);
    const file = path.join(folder, `${name}.webm`);
    fs.writeFileSync(file, Buffer.from(result.base64, 'base64'));
    const saved = decodeWebm(ffmpeg, file, path.join(folder, name));
    saves[name] = { moves: byReason(result.moves), tries: result.tries, late: result.late };
    assert.equal(result.frames, 48, `${name}: the save gave ${result.frames} frames of 48`);
    assert.equal(saved.count, 48, `${name}: the saved file has ${saved.count} frames of 48`);
    assert.equal(missingFrames(times, frameTimes(ffmpeg, file), 0.0015), '', `${name}: the save keeps each frame at its own time`);
    const means = saved.rgb.map((rgb, i) => meanLevels(rgb, wanted[i]));
    means.forEach((mean, i) => assert.ok(mean <= 3, `${name}: frame ${i} is ${mean.toFixed(2)} levels off on average`));
    for (const i of [10, 11]) {
      const other = meanLevels(saved.rgb[i], wanted[i === 10 ? 11 : 10]);
      assert.ok(other > means[i] + 1, `${name}: frame ${i} is nearer its own render (${means[i].toFixed(2)}) than frame ${i === 10 ? 11 : 10}'s (${other.toFixed(2)})`);
    }
  }
  // Printed, not held: a loaded machine adds moves for skips, searches and retries that have nothing to do with the clock.
  console.log(`# the saves' moves by reason, tries and VideoFrames made late: ${JSON.stringify(saves)}`);
  const own = saves['disc-clock-own'];
  const lateSave = saves['disc-clock-late'];
  assert.equal(own.late, 0, 'no frame was made late in the first save');
  assert.ok(lateSave.late >= 1, 'the second save made a VideoFrame from its video, and its time was late');
  assert.equal(lateSave.moves['read-late'] ?? 0, 0, `the save with the late clock made ${lateSave.moves['read-late']} moves back for a frame read late: it trusted the clock`);
  assert.ok(lateSave.late <= lateSave.tries, `the second save made ${lateSave.late} VideoFrames late in ${lateSave.tries} tries: the clock is checked once a try, and not trusted, so no frame read during play is made from the video`);
}, { init: lateClock });

/**
 * HK-15: the disc clip at `msOf(i)`, but frame 24 at 2 ms after frame 23, so the step after it is about 81 ms. Where the save
 * reads frame 24 after the 2 ms step, the smallest step is 2 ms and the gap check takes every later frame for a skip and goes
 * back for it. In about half the runs here (2026-12-07) the video played from frame 22 to frame 24 without presenting frame 23,
 * with no count moving and a gap under the check's, and the save left frame 23 out: a frame shown for 2 ms is not put on show
 * by the browser in play either. That is a known limit (the main session's decision of 2026-12-07), held here.
 */
const shortStepTimes = Array.from({ length: 48 }, (_, i) => (i === 24 ? Math.round((msOf(23) + 0.002) * 1000) / 1000 : msOf(i)));

pageTest('a clip with one step of 2 ms (HK-15), a known limit: frame 23, which the next frame follows by 2 ms, may be left out of the save, and no other; the save ends "done" with 47 or 48 frames, each saved frame at its own time and its own picture', async (page) => {
  const clip = await encodeClip(page, disc, { fps: FPS, repeat: 2, times: shortStepTimes });
  const began = Date.now();
  const { ended, saved, moves, file } = await saveDecoded(page, clip, 'disc-short-step');
  const kept = frameTimes(ffmpeg, file);
  console.log(`# frames saved: ${saved.count}; moves of the save's video: ${moves}; the save and its decoding took ${((Date.now() - began) / 1000).toFixed(1)} seconds; the words: ${ended.words}`);
  // Each saved frame is matched to the clip's frame at its time: the clip's times are kept to the millisecond, 2 ms apart at the
  // least, so a frame within 0.9 ms of one is that one's.
  const at = kept.map((time) => shortStepTimes.findIndex((own) => Math.abs(own - time) <= 0.0009));
  const words = `the save's times: ${kept.map((t) => t.toFixed(3)).join(' ')} (the words: ${ended.words})`;
  assert.equal(kept.length, saved.count, `ffmpeg reads ${kept.length} times and ${saved.count} frames`);
  assert.ok(at.every((i) => i >= 0), `every frame saved is at one of the clip's times: ${words}`);
  assert.ok(at.every((i, k) => k === 0 || i > at[k - 1]), `in order, each once: ${words}`);
  const lacking = shortStepTimes.map((_, i) => i).filter((i) => !at.includes(i));
  assert.ok(lacking.length === 0 || (lacking.length === 1 && lacking[0] === 23), `the only frame that may be left out is frame 23, at 0.958 seconds; left out: ${lacking.join(', ')}; ${words}`);
  assert.match(ended.words, new RegExp(`${saved.count} frames`));
  // The input's frames as ffmpeg decodes them, as in the uneven clip's test.
  const clipFile = path.join(folder, 'disc-short-step-input.webm');
  fs.writeFileSync(clipFile, clip);
  const input = decodeWebm(ffmpeg, clipFile, path.join(folder, 'disc-short-step-input'));
  assert.equal(input.count, 48);
  const frames = input.rgb.map((rgb) => {
    const rgba = Buffer.alloc(input.width * input.height * 4, 255);
    for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) { rgba[j] = rgb[i]; rgba[j + 1] = rgb[i + 1]; rgba[j + 2] = rgb[i + 2]; }
    return { width: input.width, height: input.height, base64: rgba.toString('base64') };
  });
  const wanted = await pageRender(page, example, 1, frames, shortStepTimes);
  const means = saved.rgb.map((rgb, k) => meanLevels(rgb, wanted[at[k]]));
  console.log(`# mean levels off, worst frame: ${Math.max(...means).toFixed(3)}`);
  means.forEach((mean, k) => assert.ok(mean <= 3, `frame ${at[k]} is ${mean.toFixed(2)} levels off on average`));
  // Frames 23, 24 and 25, where saved, are each nearer their own render than their neighbours'.
  for (const i of [23, 24, 25]) {
    const k = at.indexOf(i);
    if (k < 0) continue;
    for (const j of [i - 1, i + 1]) {
      const other = meanLevels(saved.rgb[k], wanted[j]);
      assert.ok(other > means[k] + 1, `frame ${i} is nearer its own render (${means[k].toFixed(2)}) than frame ${j}'s (${other.toFixed(2)})`);
    }
  }
}, { init: playedOnly(hideOneFrame) });

/**
 * Frames of 160 by 120 that carry their own number: frame `i` shows `i + 1` in ten blocks of light and dark, one for each binary
 * digit. No frame is all dark, so a picture that was never drawn is no frame's.
 */
const NUMBERED = { width: 160, height: 120, across: 5, down: 2 };
function numberedFrames(count) {
  const { width, height, across, down } = NUMBERED;
  const rgb = Array.from({ length: count }, (_, i) => {
    const data = new Uint8Array(width * height * 3);
    for (let p = 0; p < width * height; p++) {
      const block = Math.floor(((p % width) * across) / width) + across * Math.floor((Math.floor(p / width) * down) / height);
      data.fill(((i + 1) >> block) & 1 ? 220 : 30, p * 3, p * 3 + 3);
    }
    return data;
  });
  return { count, width, height, rgb };
}

/** The number a decoded frame shows, read in the middle of each block, or null where a block is neither light nor dark. */
function numberOf(rgb) {
  const { width, height, across, down } = NUMBERED;
  let number = 0;
  for (let block = 0; block < across * down; block++) {
    const x = Math.floor((((block % across) + 0.5) * width) / across);
    const y = Math.floor(((Math.floor(block / across) + 0.5) * height) / down);
    const level = rgb[(y * width + x) * 3];
    if (Math.abs(level - 220) > 40 && Math.abs(level - 30) > 40) return null;
    if (level > 125) number |= 1 << block;
  }
  return number;
}

/** A clip of numbered frames at `ms` (milliseconds, whole), which ends `tail` milliseconds after the last. */
function numberedClip(page, ms, tail) {
  return encodeClip(page, numberedFrames(ms.length), { fps: (ms.length * 1000) / (ms.at(-1) + tail), times: ms.map((t) => t / 1000) });
}

/** The same frames in a file made by ffmpeg, which gives every frame a length of 1 ms. Chrome shows other frames after some moves of it. */
function numberedByFfmpeg(ms) {
  const file = path.join(folder, 'numbered.webm');
  const times = ms.map((t, i) => `eq(N,${i})*${t}`).join('+');
  const done = spawnSync(ffmpeg, ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${NUMBERED.width}x${NUMBERED.height}`, '-r', '1000', '-i', '-',
    '-vf', `setpts='${times}'`, '-fps_mode', 'passthrough', '-pix_fmt', 'yuv420p', '-c:v', 'libvpx', '-b:v', '4M', file], { input: Buffer.concat(numberedFrames(ms.length).rgb) });
  assert.equal(done.status, 0, String(done.stderr));
  return fs.readFileSync(file);
}

/**
 * Put in the page for the tests of a played save on a slow browser. Each part acts on the save's own video alone, and only where a
 * test sets it:
 * `window.held` { at, left }: the save is told of the frame at `at` milliseconds, presented in play, only as the next frame is
 * presented, `left` times. `times` counts them.
 * `window.skipped` { at, counted, above }: the save is told nothing of the frame at `at` milliseconds in play at the video's own speed,
 * or at any speed over `above`. `counted` is the count that tells of it each time: 'dropped' (`droppedVideoFrames`), 'presented'
 * (`presentedFrames`) or null.
 * `window.astray` { from, to, shows, left }: a move to between `from` and `to` milliseconds goes to `shows`, `left` times.
 * `window.noFirst`: the save is told nothing of the frame on show as the video loads.
 * `window.lateEnd` { plays, before, from, shows, wait }: the play ends at the frame at `before` milliseconds, which stays on show, and
 * the save is told nothing of the next one, at `from`, as many times as `plays`. A move to the video's end first shows the frame at
 * `shows`, and the last one `wait` milliseconds later. The save is told of what that move shows `told` milliseconds late, where given.
 * `window.stuck`: the video is never moved, and nothing says so.
 * `window.late` milliseconds: the save is told that much late of every frame.
 * `window.noTime` { at }: in the save's first try no `VideoFrame` can be made of its video while the frame it was told of last is the
 * one at `at` milliseconds.
 * `window.asked` { what, at } is what the save asked of its video last, 'a move' or 'a play', and when. `window.replays` holds
 * the speed of each play at less than the video's own.
 */
function slowBrowser() {
  const own = (video) => video instanceof HTMLVideoElement && !video.isConnected;
  const time = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
  const request = HTMLVideoElement.prototype.requestVideoFrameCallback;
  const play = HTMLMediaElement.prototype.play;
  const note = (what) => { window.asked = { what, at: performance.now() }; };
  const quality = HTMLVideoElement.prototype.getVideoPlaybackQuality;
  const past = new WeakSet(); // the save's videos that are past the frame skipped
  let drops = 0; // how many times one has gone past it in play
  const moved = new WeakSet();
  let tellings = 0; // how many frames the save was told of
  HTMLVideoElement.prototype.getVideoPlaybackQuality = function counted() {
    const counts = quality.call(this);
    if (!window.skipped || !own(this)) return counts;
    return { droppedVideoFrames: window.skipped.counted === 'dropped' ? counts.droppedVideoFrames + drops : 0 };
  };
  const Frame = window.VideoFrame;
  let told = null; // the time of the frame the save was told of last, in milliseconds
  const ending = new WeakSet(); // the save's videos moved to their end, with nothing told of since
  window.VideoFrame = class extends Frame {
    constructor(source, init) {
      const { noTime } = window;
      if (noTime?.at === told && own(source) && (noTime.video ??= source) === source) throw new DOMException('no frame', 'InvalidStateError');
      super(source, init);
    }
  };
  HTMLVideoElement.prototype.requestVideoFrameCallback = function asked(answer) {
    const video = this;
    const callback = (now, metadata) => {
      const tell = () => {
        told = Math.round(metadata.mediaTime * 1000);
        tellings += 1;
        answer(now, window.skipped ? { ...metadata, presentedFrames: tellings + (window.skipped.counted === 'presented' ? drops : 0) } : metadata);
      };
      const late = own(video) && ((ending.delete(video) && window.lateEnd?.told) || window.late);
      if (late) setTimeout(tell, late); else tell();
    };
    return request.call(video, (now, metadata) => {
      const ms = Math.round(metadata.mediaTime * 1000);
      const { held, lateEnd, skipped } = window;
      const playing = own(video) && !video.paused && !video.seeking;
      if (own(video) && window.noFirst && !video.played.length && !moved.has(video)) return;
      if (playing && ms >= skipped?.at && video.playbackRate > (skipped.above ?? 0.99)) {
        if (!past.has(video)) drops += 1;
        past.add(video);
        if (ms === skipped.at) {
          request.call(video, callback);
          return;
        }
      }
      if (playing && held?.left > 0 && ms === held.at) {
        held.left -= 1;
        held.times += 1;
        request.call(video, (later) => callback(later, metadata));
        return;
      }
      if (playing && lateEnd?.plays > 0 && ms >= lateEnd.from) {
        lateEnd.plays -= 1;
        video.pause();
        video.addEventListener('seeked', () => video.dispatchEvent(new Event('ended')), { once: true });
        time.set.call(video, (lateEnd.before + 1) / 1000);
        return;
      }
      callback(now, metadata);
    });
  };
  Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', {
    ...time,
    set(seconds) {
      if (own(this)) {
        note('a move');
        moved.add(this);
        if (window.stuck) return;
        const { astray, lateEnd } = window;
        if (astray?.left > 0 && seconds * 1000 >= astray.from && seconds * 1000 < astray.to) {
          astray.left -= 1;
          time.set.call(this, astray.shows / 1000);
          return;
        }
        if (lateEnd && seconds >= this.duration - 1e-6) {
          ending.add(this);
          setTimeout(() => time.set.call(this, seconds), lateEnd.wait);
          time.set.call(this, (lateEnd.shows + 1) / 1000);
          return;
        }
      }
      time.set.call(this, seconds);
    },
  });
  HTMLMediaElement.prototype.play = function played() {
    if (own(this)) {
      note('a play');
      if (this.currentTime * 1000 < window.skipped?.at) past.delete(this); else past.add(this);
      if (this.playbackRate < 1) window.replays.push(this.playbackRate);
    }
    return play.call(this);
  };
}

/**
 * Saves the clip `bytes` through the example profile at 0 with the played reader, the waits `waits` and what `set` sets of
 * `slowBrowser`. With `stopIn` ('a move' or 'a play') Stop is pressed inside a wait: once the save has asked that of its video and then
 * nothing more for a second, with no frame given. Gives { error, frames: [milliseconds, the number shown] of each frame of the
 * saved file as ffmpeg decodes it, silent: the longest time between two frames given, in milliseconds, moves: the save's own
 * record of its moves, tries, waited: the milliseconds from Stop to the save's end, or null with no Stop, times: how often a frame
 * was held, replays: the speed of each stretch of the video that was played again, more slowly }.
 */
async function savePlayed(page, bytes, name, { waits = {}, set = {}, stopIn = null } = {}) {
  const result = await page.evaluate(async ({ profileData, text, waits, set, stopIn, width, height }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer } = await import('./lib/render.js');
    const { parseProfile } = await import('./lib/profile.js');
    const { saveVideo } = await import('./lib/save-video.js');
    const modules = (await import('./effects/index.js')).default;
    const effects = await (await fetch('effects.json')).json();
    const soundEffects = await (await fetch('sound-effects.json')).json();
    const moduleMap = new Map(modules.map((m) => [m.name, m]));
    const profile = parseProfile(profileData, effects, (name) => moduleMap.has(name), 'example', soundEffects);
    const renderer = createRenderer(createGpu(document.createElement('canvas')), (name) => moduleMap.get(name));
    const file = new File([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], 'input.webm', { type: 'video/webm' });
    Object.assign(window, { held: null, lateEnd: null, stuck: false, late: 0, skipped: null, astray: null, noFirst: false, noTime: null, asked: null, replays: [] }, set);
    const stop = new AbortController();
    let silent = 0;
    let before = performance.now();
    let stopped = null;
    const onProgress = () => {
      silent = Math.max(silent, performance.now() - before);
      before = performance.now();
    };
    const watch = setInterval(() => {
      const { asked } = window;
      if (stopped !== null || !asked || asked.what !== stopIn || asked.at < before || performance.now() - asked.at < 1000) return;
      stopped = performance.now();
      stop.abort();
    }, 50);
    const rest = () => ({ silent: Math.round(silent), waited: stopped === null ? null : Math.round(performance.now() - stopped), times: window.held?.times ?? null, replays: window.replays });
    try {
      const saved = await saveVideo({ source: { file, width, height, duration: 2 }, renderer, profile, intensity: 0, overrides: {}, reader: 'played', waits, onProgress, signal: stop.signal });
      const made = new Uint8Array(await saved.blob.arrayBuffer());
      let binary = '';
      for (let i = 0; i < made.length; i += 8192) binary += String.fromCharCode(...made.subarray(i, i + 8192));
      return { error: null, base64: btoa(binary), moves: saved.moves, tries: saved.tries, ...rest() };
    } catch (error) {
      return { error: error.message, base64: null, moves: [], tries: null, ...rest() };
    } finally {
      clearInterval(watch);
    }
  }, { profileData: example, text: bytes.toString('base64'), waits, set, stopIn, width: NUMBERED.width, height: NUMBERED.height });
  const { base64, ...got } = result;
  console.log(`# ${name}: ${JSON.stringify({ ...got, moves: byReason(got.moves) })}`);
  got.frames = [];
  if (base64 !== null) {
    const file = path.join(folder, `${name}.webm`);
    fs.writeFileSync(file, Buffer.from(base64, 'base64'));
    const numbers = decodeWebm(ffmpeg, file, path.join(folder, name)).rgb.map(numberOf);
    got.frames = frameTimes(ffmpeg, file).map((time, i) => [Math.round(time * 1000), numbers[i] ?? null]);
  }
  return got;
}

/** What `savePlayed` gives of a clip saved whole: each time once, in order, with its own frame's number. */
const whole = (ms) => ms.map((time, i) => [time, i + 1]);
const running = (first, steps) => steps.reduce((all, step) => [...all, all.at(-1) + step], [first]);

// Frame 4 comes 1 ms after frame 3 and frame 5 comes 19 ms after it. A move shows frame 4 only at times 1 ms apart, so it is played to.
const closeMs = [0, 40, 80, 81, 100, 140, 180, 220, 260, 300];

pageTest('a frame that no move shows, with the next one close behind it, and the save told of it only once the next one is on show: every frame is saved at its own time with its own picture', async (page) => {
  const clip = await numberedClip(page, closeMs, 33);
  const got = await savePlayed(page, clip, 'close-held', { set: { held: { at: 81, left: 2, times: 0 } } });
  assert.equal(got.times, 2, 'the save was told late of the frame at 81 ms, twice');
  assert.equal(got.error, null);
  assert.deepEqual(got.frames, whole(closeMs));
}, { init: playedOnly(slowBrowser) });

pageTest('a frame that the save is told of only once the next one is on show, every time: the save finds it by a move or ends in words, and never saves the next frame\'s picture in its place', async (page) => {
  const clip = await numberedClip(page, closeMs, 33);
  const got = await savePlayed(page, clip, 'close-always-held', { waits: { settle: 200 }, set: { held: { at: 81, left: 1e9, times: 0 } } });
  assert.ok(got.times >= 1, 'the save was told late of the frame at 81 ms');
  // Which of the two comes first is a matter of the browser's timing: a move shows this frame now and then.
  if (got.error === null) assert.deepEqual(got.frames, whole(closeMs));
  else assert.match(got.error, /kept skipping frames.*the frame at 0\.081 seconds was not shown/);
}, { init: playedOnly(slowBrowser) });

pageTest('a move that shows another frame than the one asked for does not hold the save up: with 10 seconds to wait after a move that shows nothing, no two frames are given as long as that apart', async (page) => {
  // The first step makes every later one of 37 ms or more a gap, so the frames are gone back for. A move to the middle of the span
  // of a frame that comes 3 ms after another shows the other one.
  const ms = running(0, [10, 40, 40, 40, 3, 37, 40, 3, 37, 40, 40]);
  const got = await savePlayed(page, await numberedClip(page, ms, 33), 'quick', { waits: { settle: 10000 } });
  assert.equal(got.error, null);
  assert.deepEqual(got.frames, whole(ms));
  assert.ok(got.silent < 10000, `the save was silent for ${got.silent} ms between two frames`);
}, { init: playedOnly(slowBrowser) });

pageTest('a last frame that no move shows, since the video ends with it, is saved with its own picture', async (page) => {
  // The last step is shorter than the mean step and the video ends 0.1 ms after its last frame, so a move to its very end shows the
  // frame before it. A recorded clip had such an end.
  const ms = running(0, [55, 16, ...Array(20).fill(33), 28]);
  const got = await savePlayed(page, await numberedClip(page, ms, 0.1), 'last-unshown');
  assert.equal(got.error, null);
  assert.deepEqual(got.frames, whole(ms));
}, { init: playedOnly(slowBrowser) });

pageTest('steps of about a second between short uneven ones, and one as the very first step: the save has every frame after them with its own picture', async (page) => {
  // After a long step Chrome takes every frame for longer than it is, so a move back from one frame passes over several.
  const longFirst = [0, 1172, 1197, 1218, 1253, 1275, 1314, 1363, 1410];
  for (const [name, ms, late = 0] of [
    ['long-steps', [
      0, 47, 90, 112, 1325, 1347, 1393, 1439, 1475, 1513, 1532, 1559, 1579, 1599, 1639, 1683, 1717,
      2746, 2776, 2807, 2827, 2848, 2881, 2926, 2975, 3019, 3049, 3074, 3102, 3136,
    ]],
    ['long-first', longFirst],
    // The save is told late of every frame, and is told nothing of a frame shown before it has asked for the next one.
    ['long-first-late', longFirst, 52],
  ]) {
    const got = await savePlayed(page, await numberedClip(page, ms, 33), name, { set: { late } });
    assert.equal(got.error, null, name);
    assert.deepEqual(got.frames, whole(ms), name);
  }
}, { init: playedOnly(slowBrowser) });

pageTest('a move to the video\'s end that shows an earlier frame first and the last one late, or never: the save has every frame', async (page) => {
  const even = Array.from({ length: 12 }, (_, i) => i * 40);
  const longStep = [...Array.from({ length: 11 }, (_, i) => i * 30), 800, 820];
  for (const [name, ms, tail, lateEnd] of [
    // One frame not played, and the frame given last on show again first.
    ['end-late', even, 10, { plays: 1e9, before: 400, from: 440, shows: 400, wait: 400 }],
    // One frame not played, on show at once, and the save told of it after it has stopped waiting.
    ['end-told-late', even, 10, { plays: 1e9, before: 400, from: 440, shows: 440, wait: 0, told: 1500 }],
    // The last frame on show as the play ends, with the save told nothing of it, and never shown by a move to the end.
    ['end-on-show', even, 10, { plays: 1e9, before: 440, from: 440, shows: 400, wait: 60000 }],
    // Two frames not played, and the first of them shown first.
    ['end-earlier', even, 40, { plays: 1e9, before: 360, from: 400, shows: 400, wait: 400 }],
    // One frame not played the first time, and never shown by a move to the end: in an even clip, and after a long step.
    ['end-unshown-even', even, 33, { plays: 1, before: 400, from: 440, shows: 400, wait: 60000 }],
    ['end-unshown', longStep, 33, { plays: 1, before: 800, from: 820, shows: 800, wait: 60000 }],
    // The same with a video that ends just after its last frame.
    ['end-unshown-close', longStep, 1, { plays: 1, before: 800, from: 820, shows: 800, wait: 60000 }],
  ]) {
    const got = await savePlayed(page, await numberedClip(page, ms, tail), name, { set: { lateEnd } });
    assert.equal(got.error, null, name);
    assert.deepEqual(got.frames, whole(ms), name);
  }
}, { init: playedOnly(slowBrowser) });

pageTest('a video of 3 pictures a second apart that ends just after the last, saved from the page: all 3 are in the file, in less than the 15 seconds the save would wait for a frame', async (page) => {
  const ms = [0, 1000, 2000];
  await chooseProfile(page, example, 'example.json');
  await loadClip(page, await numberedClip(page, ms, 1), 'slides.webm');
  const began = Date.now();
  const ended = await saveAndWait(page);
  const took = Date.now() - began;
  console.log(`# the save took ${took} ms: ${ended.words}`);
  assert.equal(ended.state, 'done', ended.words);
  assert.match(ended.words, /: 3 frames/);
  const file = path.join(folder, 'slides.webm');
  await download(page, file);
  assert.deepEqual(frameTimes(ffmpeg, file).map((time) => Math.round(time * 1000)), ms);
  assert.ok(took < 15000, `the save took ${took} ms`);
}, { init: playedOnly() });

pageTest('a frame that the browser skips in play, with either count of it or a step shorter than the others: the save goes back for it, and a move that shows nothing on the way is not waited on for long', async (page) => {
  const between = [0, 40, 80, 100, 120, 160, 200]; // without the frame at 100 ms every step is 40 ms
  // With no count, the frame at 79 ms is missed by the 18 ms from 66 to 84. Where a slow machine skips the one at 66 too, the 51 ms from 33 tell it.
  for (const [name, ms, skipped] of [
    ['skipped-first', [0, 1, 20, 60, 100, 140], { at: 1, counted: 'dropped' }],
    ['skipped-later', closeMs, { at: 81, counted: 'dropped' }],
    ['skipped-again', closeMs, { at: 81, counted: 'dropped', above: 0.1 }], // skipped in the first play for it too, at a fifth of the speed
    ['skipped-dropped', between, { at: 100, counted: 'dropped' }],
    ['skipped-presented', between, { at: 100, counted: 'presented' }],
    ['skipped-uncounted', running(0, [33, 33, 13, 5, 33, 33, 33, 33]), { at: 79, counted: null }],
  ]) {
    const got = await savePlayed(page, await numberedClip(page, ms, 33), name, { waits: { settle: 5000 }, set: { skipped } });
    assert.equal(got.error, null, name);
    assert.deepEqual(got.frames, whole(ms), name);
    assert.ok(got.silent < 5000, `${name}: the save was silent for ${got.silent} ms between two frames`);
  }
}, { init: playedOnly(slowBrowser) });

pageTest('a frame that the save is told of in play only once the next one is on show, every time, and that the first move for it does not show: the save makes the move again, and does not start again', async (page) => {
  const ms = running(0, Array(9).fill(40));
  const got = await savePlayed(page, await numberedClip(page, ms, 40), 'again', { set: { held: { at: 160, left: 1e9, times: 0 }, astray: { from: 160, to: 190, shows: 130, left: 1 } } });
  assert.equal(got.error, null);
  assert.deepEqual(got.frames, whole(ms));
  assert.equal(got.tries, 1);
}, { init: playedOnly(slowBrowser) });

pageTest('a browser that tells nothing of the first frame, and of a later one only once the next is on show: each frame is saved with its own picture', async (page) => {
  const ms = running(0, Array(9).fill(100));
  const got = await savePlayed(page, await numberedClip(page, ms, 100), 'no-first', { set: { noFirst: true, held: { at: 400, left: 1, times: 0 } } });
  assert.equal(got.times, 1);
  assert.equal(got.error, null);
  assert.deepEqual(got.frames, whole(ms));
}, { init: playedOnly(slowBrowser) });

pageTest('a frame that no move shows, on show for 12 ms, or 4 ms after the one before it, on a browser that tells of every frame late: the save finds it, and does not start again', async (page) => {
  for (const [name, ms, late] of [
    ['short-late', running(0, [60, 60, 60, 40, 12, 60, 60, 60]), 52],
    // The frame at 84 ms is on show before the save is told of the one at 80 ms, even at the slowest speed, so it is never told of.
    ['close-late', running(0, [40, 40, 4, 36, 40, 40]), 80],
  ]) {
    const got = await savePlayed(page, await numberedClip(page, ms, 60), name, { set: { late } });
    assert.equal(got.error, null, name);
    assert.deepEqual(got.frames, whole(ms), name);
    assert.equal(got.tries, 1, name);
    assert.ok(got.replays.some((speed) => speed > 0.0625), `${name}: a longer step is not played at the slowest speed: ${got.replays.join(', ')}`);
  }
}, { init: playedOnly(slowBrowser) });

pageTest('pictures that stand still, and a last one with room for a frame after it that is not there: the look for one does not end the save, however soon a play counts as stopped', async (page) => {
  const ms = [0, 10, 1500, 3000];
  const got = await savePlayed(page, await numberedClip(page, ms, 20), 'no-more', { waits: { stall: 3000 } });
  assert.equal(got.error, null);
  assert.deepEqual(got.frames, whole(ms));
}, { init: playedOnly(slowBrowser) });

pageTest('a picture that stands still for a second is moved to its middle, so that the save does not wait for all of it, and back to it where that is past the picture', async (page) => {
  const ms = [0, 40, 1040, 2040, 2080, 2120, 2160];
  const got = await savePlayed(page, await numberedClip(page, ms, 400), 'still', { waits: { brief: 1000 } });
  assert.equal(got.error, null);
  assert.deepEqual(got.frames, whole(ms));
  const moves = got.moves.filter(({ reason }) => reason === 'skip').map(({ to }) => Math.round(to * 1000));
  assert.ok(moves.includes(1540), moves.join(', '));
  assert.equal(moves[moves.indexOf(2540) + 1], 2044, moves.join(', '));
}, { init: playedOnly(slowBrowser) });

pageTest('a still that ends before the place it was moved ahead to, inside the video and at its end: the frames passed over by that move are saved too', async (page) => {
  // The picture at 950 or 1000 ms is moved ahead by half the step before it, past the next frame or two.
  for (const [name, ms] of [
    ['leap', [0, 250, 950, 1200, 1233, 1933, 1966]],
    ['leap-end', [0, 1000, 1300]],
  ]) {
    const got = await savePlayed(page, numberedByFfmpeg(ms), name);
    assert.equal(got.error, null, name);
    assert.deepEqual(got.frames, whole(ms), name);
  }
}, { init: playedOnly(slowBrowser) });

pageTest('a last step shorter than the others, on a browser that tells of every frame late: the video has come to its end by the move for the frame before the last, and the last one is saved all the same', async (page) => {
  // The step of 17 ms makes the last one, of 14 ms, no gap. The video ends 1 ms after its last frame.
  const ms = running(0, [44, 17, 40, 48, 42, 14]);
  const got = await savePlayed(page, await numberedClip(page, ms, 1), 'last-short', { set: { late: 52 } });
  assert.equal(got.error, null);
  assert.deepEqual(got.frames, whole(ms));
}, { init: playedOnly(slowBrowser) });

pageTest('a frame that the save is told of once the next one is on show, where the browser cannot say which one that is: the save starts again, and does not keep the next frame\'s picture', async (page) => {
  const ms = running(0, Array(9).fill(40));
  const got = await savePlayed(page, await numberedClip(page, ms, 40), 'no-time', { set: { held: { at: 160, left: 1, times: 0 }, noTime: { at: 160 } } });
  assert.equal(got.times, 1);
  assert.equal(got.error, null);
  assert.deepEqual(got.frames, whole(ms));
  assert.equal(got.tries, 2);
}, { init: playedOnly(slowBrowser) });

/**
 * An init script for a browser whose `VideoFrame`s of a video all have the time 0, as Firefox 155's have. As there, the save is
 * told after a move of the time moved to, and not of the frame's own. In play it is told of the next frame while the one before
 * it is still on show, and of the last one only just after the video's end. The first play after a move tells of the time moved
 * to once more. `window.frozen` { ms, over, dumb } has the clip's times in milliseconds; the frame at `over` is passed over in
 * play at the video's own speed, which `presentedFrames` counts, and the first move to the frame at `dumb` is told of by nothing.
 */
function frozenClock() {
  const own = (video) => video instanceof HTMLVideoElement && !video.isConnected;
  const Frame = window.VideoFrame;
  window.VideoFrame = class extends Frame {
    constructor(source, init) {
      super(source, init);
      this.ofVideo = own(source);
    }

    get timestamp() {
      return this.ofVideo ? 0 : super.timestamp;
    }
  };
  const time = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
  const request = HTMLVideoElement.prototype.requestVideoFrameCallback;
  const play = HTMLMediaElement.prototype.play;
  const states = new WeakMap();
  const stateOf = (video) => {
    if (!states.has(video)) states.set(video, { asked: [], presented: 0, next: 0, moved: false, again: false, dumb: false });
    return states.get(video);
  };
  const tell = (video, mediaTime, frames = 1) => {
    const state = stateOf(video);
    state.presented += frames;
    for (const answer of state.asked.splice(0)) answer(performance.now(), { mediaTime, presentedFrames: state.presented });
  };
  /** Tells of the next frame of a play, a little later. */
  const ahead = (video) => setTimeout(() => {
    const { ms, over } = window.frozen;
    const state = stateOf(video);
    if (video.paused || !state.asked.length || state.next >= ms.length - 1) return;
    const frames = ms[state.next] === over && video.playbackRate > 0.99 ? 2 : 1;
    state.next += frames;
    tell(video, ms[state.next - 1] / 1000, frames);
  }, 10);
  HTMLVideoElement.prototype.requestVideoFrameCallback = function asked(answer) {
    if (!own(this)) return request.call(this, answer);
    stateOf(this).asked.push(answer);
    if (!this.paused) ahead(this);
    return request.call(this, (now, { mediaTime }) => {
      const { moved, dumb } = stateOf(this);
      if (this.paused && !dumb) tell(this, moved ? this.currentTime : mediaTime);
    });
  };
  Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', {
    ...time,
    set(seconds) {
      if (own(this)) {
        const state = stateOf(this);
        state.moved = true;
        state.again = true;
        state.dumb = Math.abs(seconds * 1000 - window.frozen.dumb) < 1;
        if (state.dumb) window.frozen.dumb = null;
      }
      time.set.call(this, seconds);
    },
  });
  HTMLMediaElement.prototype.play = function played() {
    if (own(this)) {
      const { ms } = window.frozen;
      const state = stateOf(this);
      state.next = ms.filter((t) => t <= this.currentTime * 1000 + 0.1).length;
      this.onended = () => setTimeout(() => { if (state.next === ms.length - 1) { state.next += 1; tell(this, ms.at(-1) / 1000); } }, 10);
      const from = this.currentTime;
      if (state.again) setTimeout(() => { if (!this.paused && state.asked.length) tell(this, from); }, 5); else ahead(this);
      state.again = false;
    }
    return play.call(this);
  };
}

pageTest('a browser whose VideoFrames all have the time 0, that tells of the time moved to after a move and of a frame in play before it is on show: every frame is saved once, with its own picture, one it passed over too', async (page) => {
  // Even steps alone: Chromium shows the frame before a short one after a move to just after its time, which Firefox does not.
  for (const [name, ms, over, dumb] of [
    ['frozen-two', [0, 500]],
    ['frozen-still', [0, 1200], null, 1200],
    ['frozen-three', [0, 40, 80]],
    ['frozen-5', running(0, Array(4).fill(200))],
    ['frozen-25', running(0, Array(24).fill(40))],
    ['frozen-over', running(0, Array(9).fill(100)), 500],
  ]) {
    const got = await savePlayed(page, numberedByFfmpeg(ms), name, { set: { frozen: { ms, over, dumb } } });
    assert.equal(got.error, null, name);
    assert.deepEqual(got.frames, whole(ms), name);
    assert.equal(got.tries, 1, name);
  }
}, { init: playedOnly(frozenClock) });

pageTest('one step of 17 ms early in a clip of 60 frames at 30 a second: every later step is longer, and the save plays fewer than half of them again', async (page) => {
  const ms = Array.from({ length: 60 }, (_, i) => Math.round((i * 1000) / 30) - (i > 4 ? 16 : 0));
  const got = await savePlayed(page, await numberedClip(page, ms, 33), 'one-short');
  assert.equal(got.error, null);
  assert.deepEqual(got.frames, whole(ms));
  assert.ok(got.replays.length < 30, `${got.replays.length} stretches were played again`);
}, { init: playedOnly(slowBrowser) });

pageTest('a first step of 17 ms and then 6 pictures a second: each picture whose step is as long as the one before is moved to its middle, so that the save waits for half of it, and a short one after such a run is saved too', async (page) => {
  const ms = running(0, [17, ...Array(8).fill(160), 40, 120, 160, 160]);
  const got = await savePlayed(page, numberedByFfmpeg(ms), 'steady');
  assert.equal(got.error, null);
  assert.deepEqual(got.frames, whole(ms));
  const moves = got.moves.filter(({ reason }) => reason === 'skip').map(({ to }) => Math.round(to * 1000));
  // The second step of 160 ms is the first that is as long as the one before it.
  for (const time of ms.slice(3, 10)) assert.ok(moves.includes(time + 80), `the picture at ${time} ms was not moved to its middle: ${moves.join(', ')}`);
}, { init: playedOnly(slowBrowser) });

pageTest('Stop ends a played save at once inside each of its waits: a picture that stands still, a move that never ends, and the wait after a move that shows nothing', async (page) => {
  const even = Array.from({ length: 6 }, (_, i) => i * 40);
  for (const [name, ms, stopIn, set] of [
    ['stop-in-play', [...even, 30000], 'a play', {}],
    ['stop-in-move', even, 'a move', { stuck: true }],
    ['stop-after-move', even, 'a move', {}],
  ]) {
    const got = await savePlayed(page, await numberedClip(page, ms, 33), name, { waits: { settle: 20000, brief: 20000 }, set, stopIn });
    assert.equal(got.error, 'Saving was stopped. No file was made.', name);
    assert.ok(got.waited < 2000, `${name}: Stop took ${got.waited} ms`);
  }
}, { init: playedOnly(slowBrowser) });

test('a frame gone back for is asked for at the middle of its span, clear of the rounding of its time and of the frame before it; the last one by the span before it, and never past the video\'s end', async () => {
  const { moveTargets } = await import('../lib/save-video.js');
  // Frames 4, 5 and 6 of a video at 24 frames a second with its times kept to the millisecond, after frame 3 was given.
  const targets = moveTargets([0.167, 0.208, 0.25], 0.125, 2);
  assert.deepEqual(targets.map((x) => x.seconds), [0.167, 0.208, 0.25]);
  for (const [i, x] of targets.entries()) {
    const next = [0.208, 0.25, 0.292][i];
    assert.ok(x.to - x.seconds > 0.015 && next - x.to > 0.015, `frame ${i}: the move to ${x.to} is well inside ${x.seconds} to ${next}`);
  }
  // One frame only: its span is taken from the frame given last. With none given, the move is to just after its time.
  assert.ok(Math.abs(moveTargets([0.208], 0.167, 2)[0].to - 0.2285) < 1e-9);
  assert.ok(Math.abs(moveTargets([0], null, 2)[0].to - 0.0005) < 1e-9);
  // The last frame of the video: the move is never past the end.
  assert.equal(moveTargets([1.958], 1.917, 1.96)[0].to, 1.96);
  assert.equal(moveTargets([1.958], 1.917, 1.9)[0].to, 1.958, 'and never before the frame itself');
});

test('setVp9Colour writes BT.601 at limited range into a VP9 key frame of profile 0, and leaves the bytes alone for RGB, which profile 0 does not allow, and for a frame that is not a key frame', async () => {
  const { setVp9Colour } = await import('../lib/webm.js');
  // frame_marker 2, profile 0, a shown key frame; the sync code; color_space BT.709 (2) at limited range, then the rest.
  const frame = () => Uint8Array.from([0x82, 0x49, 0x83, 0x42, 0x40 | 0x05, 0x77]);
  const bt601 = frame();
  assert.equal(setVp9Colour(bt601, { matrix: 'smpte170m', fullRange: false }), true);
  assert.deepEqual([...bt601], [0x82, 0x49, 0x83, 0x42, 0x60 | 0x05, 0x77]);
  const rgb = frame();
  assert.equal(setVp9Colour(rgb, { matrix: 'rgb', fullRange: true }), false);
  assert.deepEqual([...rgb], [...frame()], 'an RGB colour leaves the frame as it was');
  const inter = Uint8Array.from([0x86, 0x49, 0x83, 0x42, 0x45]);
  assert.equal(setVp9Colour(inter, { matrix: 'smpte170m', fullRange: false }), false);
  assert.deepEqual([...inter], [0x86, 0x49, 0x83, 0x42, 0x45]);
});

/** Refuses AV1 (and VP9 with `vp9`) in `VideoEncoder.isConfigSupported`, as a browser without those encoders would. */
const without = (vp9 = false) => `{
  const own = VideoEncoder.isConfigSupported.bind(VideoEncoder);
  VideoEncoder.isConfigSupported = async (config) => (/^av01/.test(config.codec) || (${vp9} && /^vp09/.test(config.codec)) ? { supported: false, config } : own(config));
}`;

/**
 * Saves the wall through deliriants-draft at 0.05 (DR-05's clip), measures frame 25's flat blocks, and plays the saved file
 * in the page. Returns { share, bytes, codec }.
 */
async function saveWall(page, name, format = 'webm') {
  await page.locator('#profile-list').selectOption('deliriants-draft');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 0.05);
  assert.equal(await page.locator('#intensity').inputValue(), '0.05');
  await loadClip(page, wall, 'wall.webm');
  const ended = await saveAndWait(page, 360000, format);
  assert.equal(ended.state, 'done', ended.words);
  assert.match(ended.words, /30 frames/);
  const file = path.join(folder, `${name}.${format}`);
  const bytes = await download(page, file);
  const share = flatShare(ffmpeg, file);
  const { codec, line } = videoCodec(ffmpeg, file);
  console.log(`# ${name}: ${codec}, ${bytes.length} bytes, ${share.toFixed(3)} of frame 25's blocks flat (${line.trim()})`);
  // The test browser plays it: the page draws the saved file as a video of its own.
  await loadClip(page, bytes, `${name}.${format}`);
  assert.equal(await page.locator('#transport').isVisible(), true);
  return { share, bytes, codec, line };
}

pageTest('a dim, smooth wall saved through deliriants-draft at 0.05 (WB-37): at most 0.04 of frame 25\'s 8 by 8 blocks are flat to within 0.6 of a level (the page\'s VP8 left 0.43), the file is AV1 with its colour tags, and the test browser plays it', async (page) => {
  const { share, codec, line } = await saveWall(page, 'wall-saved');
  assert.ok(share <= 0.04, `${share.toFixed(3)} of the blocks are flat`);
  assert.equal(codec, 'av1', line);
  assert.match(line, /tv, smpte170m\/bt709\/iec61966-2-1/, `the file says BT.601 at limited range: ${line}`);
}, undefined, 480000);

pageTest('the wall saved as an MP4 (WB-72): coarser than the WebM, at most 0.45 of frame 25\'s blocks flat, H.264 with its colour tags, and the test browser plays it', async (page) => {
  const { share, codec, line } = await saveWall(page, 'wall-saved-mp4', 'mp4');
  assert.ok(share <= 0.45, `${share.toFixed(3)} of the blocks are flat`);
  assert.equal(codec, 'h264', line);
  assert.match(line, /tv, smpte170m\/bt709\/iec61966-2-1/, `the file says BT.601 at limited range: ${line}`);
}, undefined, 480000);

pageTest('a browser with no AV1 encoder saves the wall as VP9, fewer flat blocks than VP8 left, and plays it', async (page) => {
  const { share, codec, line } = await saveWall(page, 'wall-saved-vp9');
  assert.equal(codec, 'vp9', line);
  assert.match(line, /tv, smpte170m\/bt709\/iec61966-2-1/, `the file says BT.601 at limited range, in its frames as in its Colour element: ${line}`);
  assert.ok(share <= 0.25, `${share.toFixed(3)} of the blocks are flat`);
}, { init: without(false) }, 480000);

pageTest('a browser with neither AV1 nor VP9 saves the disc as VP8, every frame within 3 levels on average of the page\'s own render', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, discClip, 'disc.webm');
  const ended = await saveAndWait(page);
  assert.equal(ended.state, 'done', ended.words);
  const file = path.join(folder, 'disc-saved-vp8.webm');
  await download(page, file);
  const saved = decodeWebm(ffmpeg, file, path.join(folder, 'disc-saved-vp8'));
  assert.match(saved.video, /Video: vp8/, saved.video);
  assert.equal(saved.count, 48);
  const times = Array.from({ length: 48 }, (_, i) => msOf(i));
  const wanted = await pageRender(page, example, 1, await inputFrames(page, discClip, times), times);
  saved.rgb.forEach((rgb, i) => assert.ok(meanLevels(rgb, wanted[i]) <= 3, `frame ${i}`));
}, { init: without(true) });

pageTest('a clip with sound keeps it: the saved file has an Opus stream, and its sound lasts as long as the input\'s, within a frame', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadClip(page, discWithSound, 'disc-sound.webm');
  const ended = await saveAndWait(page);
  assert.equal(ended.state, 'done', ended.words);
  assert.match(ended.words, /own sound/);
  const file = path.join(folder, 'disc-sound-saved.webm');
  const bytes = await download(page, file);
  const saved = decodeWebm(ffmpeg, file, path.join(folder, 'disc-sound-saved'));
  assert.equal(saved.count, 48);
  assert.match(saved.audio ?? '', /opus/i, `the file has a sound stream: ${saved.audio}`);
  const input = await soundSeconds(page, discWithSound);
  const output = await soundSeconds(page, bytes);
  console.log(`# sound: input ${input} seconds, saved ${output} seconds, picture ${48 / FPS} seconds`);
  assert.ok(input > 1.9, `the input has 2 seconds of sound (${input})`);
  assert.ok(output !== null && Math.abs(output - input) <= 1 / FPS, `the saved sound lasts ${output} seconds, the input's ${input}`);
});

/** Picks the made-up flashing effect with no profile, ticks the flash box, and sets its strength to its end. */
async function pickSquare(page) {
  await registerSquare(page);
  await page.locator('#effect-list').selectOption('test-square');
  await page.locator('#flash-gate').waitFor({ state: 'visible' });
  await page.locator('#flash-ok').check();
  await setSlider(page, '#param-0-depth', 1);
}

pageTest('a save that flashes over the limit: in "Reduce flashing" no file is offered and the words say why; in "Show as made" (FL-07) the file is offered with the warning', async (page) => {
  await loadClip(page, grey, 'grey.webm');
  await pickSquare(page);
  const ended = await saveAndWait(page);
  assert.equal(ended.state, 'flashing', ended.words);
  assert.match(ended.words, /flashes more than three times in a second, more than the video itself does, so the page/);
  assert.equal(await page.locator('#save-video-link').isVisible(), false, 'no file is offered');
  assert.equal(await page.locator('#save-video-link').getAttribute('href'), null, 'and the link has no address');
  assert.match(ended.words, /choose "Show as made"/);
  await page.locator('#flash-mode').selectOption('made');
  assert.equal(await page.locator('#save-video-link').isVisible(), true, 'in "Show as made" the file is offered');
  assert.equal(await page.locator('#save-video-warning').isVisible(), true, 'with the warning beside it');
  assert.match(await page.locator('#save-video-warning').textContent(), /seizures in people with photosensitive epilepsy/);
  const file = path.join(folder, 'flashing-saved.webm');
  await download(page, file);
  const saved = decodeWebm(ffmpeg, file, path.join(folder, 'flashing-saved'));
  assert.ok(saved.count >= 60, `the offered file is the clip (${saved.count} frames)`);
  await page.locator('#flash-mode').selectOption('reduce');
  assert.equal(await page.locator('#save-video-link').isVisible(), false, 'back in "Reduce flashing", it is taken away again');
});

pageTest('a video that flashes by itself, through a profile that does not make it flash more, is offered: the rule counts what the effects raise over the input\'s own worst', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadClip(page, flashing, 'flashing.webm');
  const ended = await saveAndWait(page);
  assert.equal(ended.state, 'done', ended.words);
  assert.equal(await page.locator('#save-video-link').isVisible(), true);
});

pageTest('stopping a save leaves no file and the page usable: the test video, stopped part way, offers nothing, and plays and saves again', async (page) => {
  await useOwn(page, '#test-video');
  await page.locator('#transport').waitFor({ state: 'visible' });
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await page.locator('#save-video').click();
  await page.waitForFunction(() => /frame ([3-9]|\d\d)/.test(document.getElementById('save-video-status').textContent), null, { timeout: 60000 });
  let downloads = 0;
  page.on('download', () => { downloads += 1; });
  await page.locator('#save-video-stop').click();
  await soon(page, () => document.getElementById('save-video-box').dataset.state !== 'saving', null, { within: 5 }); // a save the page gave up by itself is not "stopped"
  assert.equal(await page.locator('#save-video-box').getAttribute('data-state'), 'stopped');
  assert.match(await page.locator('#save-video-status').textContent(), /stopped\. No file was made/);
  assert.equal(await page.locator('#save-video-link').isVisible(), false);
  assert.equal(await page.locator('#save-video-stop').isVisible(), false);
  assert.equal(await page.locator('#save-video').isDisabled(), false, '"Save video" can be pressed again');
  // The page goes on: the video plays and is drawn.
  const before = await draws(page);
  await page.locator('#play').click();
  await drawnAfter(page, before + 2);
  await page.locator('#play').click();
  await page.waitForTimeout(300);
  assert.equal(downloads, 0, 'nothing was downloaded');
});

/** The RGB of a frame as `inputFrames` gives it (RGBA in base64), cropped to the half of a doubled picture's size by `cropHalf`'s own rule. */
function rgbOf(frame) {
  const rgba = Buffer.from(frame.base64, 'base64');
  const rgb = new Uint8Array((rgba.length / 4) * 3);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) { rgb[j] = rgba[i]; rgb[j + 1] = rgba[i + 1]; rgb[j + 2] = rgba[i + 2]; }
  return rgb;
}

/** The disc clip saved through the page's own "Save video", whole, through the example profile at 1; with the box ticked or not. */
async function saveDisc(page, beside, name) {
  if (beside) await page.locator('#save-beside').check();
  const ended = await saveAndWait(page);
  assert.equal(ended.state, 'done', ended.words);
  const file = path.join(folder, `${name}.webm`);
  await download(page, file);
  return decodeWebm(ffmpeg, file, path.join(folder, name));
}

pageTest('WB-46: the disc saved with the original beside it is 320 by 120 with the frames of the save without it: its right half is that save, its left half the input\'s frame, each within 3 levels on average (the two columns at the seam left out)', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, discClip, 'disc.webm');
  const plain = await saveDisc(page, false, 'beside-off');
  const wide = await saveDisc(page, true, 'beside-on');
  assert.deepEqual([wide.width, wide.height], [320, 120]);
  assert.equal(wide.count, plain.count, `${wide.count} frames beside, ${plain.count} without`);
  assert.match(await page.locator('#save-video-status').textContent(), /320 by 120/);
  const times = Array.from({ length: wide.count }, (_, i) => msOf(i));
  const input = (await inputFrames(page, discClip, times)).map(rgbOf);
  /** Columns `from` to `to` of a 160 wide frame, the shape of `cropHalf`'s halves. */
  const columns = (rgb, from, to) => {
    const out = new Uint8Array((to - from) * 120 * 3);
    for (let y = 0; y < 120; y++) out.set(rgb.subarray((y * 160 + from) * 3, (y * 160 + to) * 3), y * (to - from) * 3);
    return out;
  };
  wide.rgb.forEach((frame, i) => {
    const right = meanLevels(cropHalf(frame, 320, 120, 'right'), columns(plain.rgb[i], 2, 160));
    const left = meanLevels(cropHalf(frame, 320, 120, 'left'), columns(input[i], 0, 158));
    assert.ok(right <= 3, `frame ${i}: the right half is ${right.toFixed(2)} levels off the save without the box`);
    assert.ok(left <= 3, `frame ${i}: the left half is ${left.toFixed(2)} levels off the input's frame`);
  });
  // The disc moves: the left half of frame 10 is nearer frame 10 of the input than frame 11.
  const own = meanLevels(cropHalf(wide.rgb[10], 320, 120, 'left'), columns(input[10], 0, 158));
  const next = meanLevels(cropHalf(wide.rgb[10], 320, 120, 'left'), columns(input[11], 0, 158));
  assert.ok(next > own + 0.5, `frame 10 on the left is nearer its own input frame (${own.toFixed(2)}) than the next (${next.toFixed(2)})`);
});

// 2026-12-07: a deploy failed (run 47754675245) on the test above with "request failed: blob:..." and no reason given. A
// <video> closed while it still reads its own `blob:` data ends that read (net::ERR_ABORTED, media); the page closes its
// videos so, and the tests' frame readers close theirs after each read. The harness (support.mjs, `closedRead`) lets
// that pass. Any other failed request still counts, now with its reason and kind.
// 2026-12-07, later: the test itself failed once on CI (run 47887975189) with no read ended. Whether a read is still going
// when its video is closed is a race: the browser may not have begun it after the wait, or may have ended it. The test now
// closes videos after waits of several lengths, round after round, until one read is seen ended, and what `closedRead` lets
// pass is held by the test after it on requests made up here, with no browser.
test('a <video> closed while it reads its own blob leaves no problem; a request that fails still counts, with its reason', { timeout: 120000 }, async () => {
  const opened = await openPage(browser, site);
  const aborted = []; // every closed read, seen here apart from the harness
  opened.page.on('requestfailed', (request) => { if (request.url().startsWith('blob:')) aborted.push(request.failure()?.errorText); });
  try {
    await opened.page.route('**/nothing-here.json', (route) => route.abort());
    let rounds = 0;
    for (; rounds < 30 && !aborted.includes('net::ERR_ABORTED'); rounds++) {
      await opened.page.evaluate(async () => {
        for (const wait of [0, 1, 2, 5, 10, 20, 40]) {
          const url = URL.createObjectURL(new Blob([new Uint8Array(4e6)], { type: 'video/webm' }));
          const video = document.createElement('video');
          video.src = url;
          await new Promise((later) => setTimeout(later, wait));
          video.removeAttribute('src');
          video.load();
          URL.revokeObjectURL(url);
        }
      });
      await new Promise((later) => setTimeout(later, 300));
    }
    await opened.page.evaluate(() => fetch('nothing-here.json').catch(() => null));
    await new Promise((later) => setTimeout(later, 500));
    console.log(`# rounds until a read was ended by its video's closing: ${rounds}; ended: ${JSON.stringify(aborted)}`);
    assert.ok(aborted.includes('net::ERR_ABORTED'), `no read was ended by its video's closing in ${rounds} rounds: ${JSON.stringify(aborted)}`);
    assert.deepEqual(opened.problems.filter((p) => p.startsWith('request failed: blob:')), []);
    assert.ok(opened.problems.some((p) => /nothing-here\.json \(net::ERR_FAILED, fetch\)/.test(p)), JSON.stringify(opened.problems));
  } finally {
    await opened.page.close();
  }
});

test('what counts as a closed read: a media read of a blob ended with net::ERR_ABORTED, and nothing else', () => {
  const request = (url, kind, errorText) => ({ url: () => url, resourceType: () => kind, failure: () => (errorText === null ? null : { errorText }) });
  assert.equal(closedRead(request('blob:http://127.0.0.1/1', 'media', 'net::ERR_ABORTED')), true);
  assert.equal(closedRead(request('blob:http://127.0.0.1/1', 'media', 'net::ERR_FAILED')), false, 'another reason');
  assert.equal(closedRead(request('blob:http://127.0.0.1/1', 'fetch', 'net::ERR_ABORTED')), false, 'not a video\'s read');
  assert.equal(closedRead(request('http://127.0.0.1/clip.webm', 'media', 'net::ERR_ABORTED')), false, 'not the page\'s own data');
  assert.equal(closedRead(request('blob:http://127.0.0.1/1', 'media', null)), false, 'no reason given');
});

pageTest('WB-46: the flash figures of a save with the original beside it equal those of the save without it, and the frame handed to onFrame is the changed one alone', async (page) => {
  const bytes = await exactFlashingClip(page, { cycles: 4, seconds: 2, fps: 30, width: 160, height: 90 });
  const run = (beside) => page.evaluate(async ({ profileData, text, beside }) => {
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
    const seen = new Set();
    const saved = await saveVideo({ source: { file, width: 160, height: 90, duration: 2 }, renderer, profile, intensity: 1, overrides: {}, beside, onFrame: (out) => seen.add(`${out.width}x${out.height}`) });
    return { flash: saved.flash, width: saved.width, seen: [...seen] };
  }, { profileData: example, text: bytes.toString('base64'), beside });
  const plain = await run(false);
  const wide = await run(true);
  assert.deepEqual([plain.width, wide.width], [160, 320]);
  assert.deepEqual(wide.flash, plain.flash, 'the count is of the changed frame, as without the original');
  assert.ok(plain.flash.input.worstArea > 0, `the clip flashes by itself (${plain.flash.input.worstArea}), so the figures are not both zero`);
  assert.deepEqual(wide.seen, ['160x90'], 'onFrame is handed the changed frame alone');
});
