// WB-27: "Save video". The page goes through every frame of the video, draws each through the render, counts the clip for
// flashing and offers a WebM file. The saved files are decoded here by ffmpeg (savetools.mjs). The made-up flashing effect
// (guardtools.mjs) flashes by design: its clips and saved files are only counted and decoded by the test, never shown to a
// person.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): With a later frame
// ending the search, as in round 2, the both-sides and CI cases fail; with no 1-millisecond stop the narrow window
// is hit by chance and its case fails; with no move half way between, the later-then-earlier case fails.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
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

pageTest('a clip with uneven frame times and no frame hidden (HK-13): the gap check takes its long steps for skips and goes back, a move that shows another frame is searched from both sides, and the file has all 48 frames, each at its own time and within 3 levels of its own render', async (page) => {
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

/**
 * Walks the search for the frame at `seconds` (HK-13) as the save makes it, over a model of the browser: `shows(t)` is the
 * frame a move to `t` shows. The first move is to `to`. Returns { found, moves: every move made, in order, the first included }.
 */
async function walkSearch({ seconds, to, shows, step, before, mean, duration }) {
  const { searchPlan, searchTarget } = await import('../lib/save-video.js');
  const plan = searchPlan({ seconds, step, before, mean });
  const moves = [to];
  let shown = shows(to);
  let lo = null;
  let hi = null;
  for (let tries = 0; Math.abs(shown - seconds) > 0.0005;) {
    const next = searchTarget({ seconds, to, shown: [shown], lo, hi, ...plan, tries, duration });
    if (next === null) {
      // The sides as the search stopped, the last move's included.
      if (shown < seconds) lo = lo === null ? to : Math.max(lo, to); else hi = hi === null ? to : Math.min(hi, to);
      return { found: false, moves, lo, hi, plan };
    }
    ({ to, lo, hi } = next);
    tries += 1;
    moves.push(to);
    shown = shows(to);
  }
  return { found: true, moves, lo, hi, plan };
}

/** A model of the browser: a move before `from` shows `earlier`, from `from` to before `until` the frame `seconds`, after that `later`. */
const windowed = (earlier, from, seconds, until, later) => (t) => (t < from ? earlier : t < until ? seconds : later);
const near = (a, b) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1e-9);

test('HK-13: a frame gone back for whose move shows another frame is searched for from both sides: later after an earlier frame, earlier after a later one, half way between once both are known, and the search stops short of a frame narrower than 1 ms', async () => {
  const { searchPlan, searchTarget } = await import('../lib/save-video.js');
  // The plan: half the smallest step, enough moves to cross twice the mean step, at most 16, none before a step ahead.
  const plan = searchPlan({ seconds: 1.926, step: 0.019, before: 1.907, mean: 0.0415 });
  assert.ok(Math.abs(plan.half - 0.0095) < 1e-12 && plan.most === 9 && Math.abs(plan.least - 1.907) < 1e-12, JSON.stringify(plan));
  assert.deepEqual(searchPlan({ seconds: 0.081, step: null, before: 0.031, mean: null }), { half: 0.025, most: 4, least: 0.031 });
  assert.equal(searchPlan({ seconds: 0, step: null, before: null, mean: null }), null, 'no frame given: no step known');
  assert.equal(searchPlan({ seconds: 1, step: 0.001, before: 0.999, mean: 0.5 }).most, 16, 'at most 16 moves');

  // The uneven clip's last frame, 1.926, after a frame of 19 ms: Chrome showed 1.907 up to past 1.9355, 1.926 at 1.95.
  const last = await walkSearch({ seconds: 1.926, to: 1.9355, shows: windowed(1.907, 1.9485, 1.926, 1.9675, 1.992), step: 0.019, before: 1.907, mean: 0.0415, duration: 2 });
  assert.ok(last.found && near(last.moves, [1.9355, 1.945, 1.9545]), `earlier frames, then the frame: ${last.moves}`);

  // A run of earlier frames, then a later one, then the frame: a step of 25 ms passes over a window of 5.
  const both = await walkSearch({ seconds: 1.0, to: 1.0, shows: windowed(0.95, 1.052, 1.0, 1.057, 1.1), step: 0.05, before: 0.95, mean: 0.075, duration: 2 });
  assert.ok(both.found, `found: ${both.moves}`);
  assert.ok(near(both.moves, [1.0, 1.025, 1.05, 1.075, 1.0625, 1.05625]), `earlier, earlier, earlier, later, then half way between: ${both.moves}`);

  // The CI case of 2026-12-07: the move for the frame at 0.681 showed 0.697, the frame after it.
  const ci = await walkSearch({ seconds: 0.681, to: 0.714, shows: windowed(0.664, 0.69, 0.681, 0.71, 0.697), step: 0.016, before: 0.664, mean: 0.033, duration: 1 });
  assert.ok(ci.found && near(ci.moves, [0.714, 0.706]), `a later frame, then the frame: ${ci.moves}`);
  // A later frame first, then an earlier one: half way between.
  const back = await walkSearch({ seconds: 0.681, to: 0.714, shows: windowed(0.664, 0.703, 0.681, 0.705, 0.697), step: 0.016, before: 0.664, mean: 0.033, duration: 1 });
  assert.ok(back.found && near(back.moves, [0.714, 0.706, 0.698, 0.702, 0.704]), `later, later, earlier, earlier, then the frame: ${back.moves}`);

  // A frame shown only in a window of 0.2 ms: the search closes in from both sides and stops, before its cap, with the two
  // moves either side less than 1 ms apart, and the save then fails as before, naming the frame.
  const narrow = await walkSearch({ seconds: 0.5, to: 0.51, shows: windowed(0.49, 0.5047, 0.5, 0.5049, 0.52), step: 0.02, before: 0.48, mean: 0.05, duration: 1 });
  assert.equal(narrow.found, false, `never shown: ${narrow.moves}`);
  assert.ok(narrow.hi - narrow.lo < 0.001 && narrow.moves.length - 1 < narrow.plan.most, `stopped by the two sides, ${(1000 * (narrow.hi - narrow.lo)).toFixed(3)} ms apart, after ${narrow.moves.length - 1} moves of ${narrow.plan.most}: ${narrow.moves}`);

  // The stops by themselves.
  const base = { seconds: 1.926, half: 0.0095, least: 1.907, most: 9, duration: 2 };
  assert.equal(searchTarget({ ...base, to: 1.9355, shown: [], tries: 0 }), null, 'a move that showed nothing');
  assert.equal(searchTarget({ ...base, to: 1.9355, shown: [1.907], tries: 9 }), null, 'the moves have run out');
  assert.equal(searchTarget({ ...base, to: 2, shown: [1.907], tries: 0 }), null, 'an earlier frame at the video\'s end');
  assert.equal(searchTarget({ ...base, to: 1.999, shown: [1.907], tries: 0 }).to, 2, 'never past the end');
  assert.equal(searchTarget({ ...base, to: 1.907, shown: [1.992], tries: 0 }), null, 'a later frame a step before the frame');
  assert.equal(searchTarget({ ...base, to: 1.91, shown: [1.992], tries: 0 }).to, 1.907, 'never before a step ahead of it');
  assert.equal(searchTarget({ ...base, to: 1.94, shown: [1.907, 1.992], tries: 0 }).hi, 1.94, 'the last frame shown is the one the move came to');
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
