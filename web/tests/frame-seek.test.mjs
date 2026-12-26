// The test tools read the frame a page showed by seeking a second <video> (`presentedFrameOf` and `frameOf` in
// videotools.mjs). Since WB-23 a read is taken only in the `requestVideoFrameCallback` whose `mediaTime` is the frame
// asked for: before, the tools drew after 'seeked' until a pixel was opaque, and on CI's loaded runners that drew the
// frame the video held before now and then (WB-21's 5 ms offset alone did not hold: 1 frame in 90 on main's deploy of
// 2309cb0). This holds the read to every presented frame of a clip, as it is and with the page's processor
// slowed 8 times (CDP), where the first callback after a seek was the wrong frame 4 times in 89 when measured.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Each retry is printed
// in the log.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { exactClip, presentedFrameOf } from './videotools.mjs';
import { readContainer } from '../lib/demux.js';

let site, browser, session, clip;
let scanned; // the clip's frames as the scan found them, once for every test: `presented`
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  // 160 by 90, 30 frames a second, a square moving across. Made at exact times: recorded at real time, run 51936092913 (2026-12-26)
  // had no frame between 0 and 0.361 seconds in its file, and a recorder held up for 0.34 seconds gives the same failure here.
  clip = await exactClip(session.page, { seconds: 3 });
  scanned = await presented(session.page, clip);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

const hash = (base64) => {
  let h = 2166136261;
  for (const byte of Buffer.from(base64, 'base64')) h = Math.imul(h ^ byte, 16777619) >>> 0;
  return h;
};

/**
 * Every frame a seek of the clip presents, with its mediaTime and its pixels: the clip is sought every 12 ms, and each
 * frame is taken in the callback that presents it once its time is at or just before the seek's (the first callback after
 * a seek can be the frame held before). The times are a seek's, as the page's paused frames are (a playing video can
 * report times a seek never lands on: 0.609 where every seek near it presented 0.585, on this machine).
 *
 * A seek that presents nothing that fits in 3 seconds is tried again with a new <video>, and once more after a longer pause, as the reads
 * do (HK-04), and the scan goes on with that one. [HK-36: on CI's run 51857502346 every seek of the first 0.4 seconds was let go, so
 * that there was nothing to read. The clip was then recorded at real time, and a hole in the file may have been the cause there too:
 * nobody kept the file.] After RENEWALS new ones a seek is let go at once: a decoder that stands still for good
 * does not hold the file for an hour. `window.__stallScanVideos` makes that many <video>s, the next ones, present nothing. `until` ends
 * the scan early.
 */
async function presented(page, buffer, until = Infinity) {
  const { frames, renewed, letGo } = await page.evaluate(async ({ base64, until }) => {
    const RENEWALS = 20;
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'video/webm' }));
    let video, stalled;
    const open = async () => {
      if (video) { video.removeAttribute('src'); video.load(); }
      stalled = (window.__stallScanVideos ?? 0) > 0;
      if (stalled) window.__stallScanVideos -= 1;
      video = document.createElement('video');
      video.muted = true;
      await new Promise((resolve, reject) => { video.addEventListener('loadeddata', resolve); video.addEventListener('error', reject); video.src = url; });
    };
    await open();
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true });
    const out = new Map();
    /** Seeks to `at` and resolves true once a frame that fits was presented and is held, false after 3 seconds. */
    const seek = (at) => new Promise((resolve) => {
      if (stalled) { resolve(false); return; }
      const from = video;
      let done = false;
      const end = (got) => { done = true; clearTimeout(timer); resolve(got); };
      const timer = setTimeout(() => end(false), 3000);
      const step = (now, meta) => {
        if (done) return;
        if (!(meta.mediaTime <= at + 1e-6 && at - meta.mediaTime < 0.1)) { from.requestVideoFrameCallback(step); return; }
        if (!out.has(meta.mediaTime)) {
          context.clearRect(0, 0, canvas.width, canvas.height);
          context.drawImage(from, 0, 0);
          const data = context.getImageData(0, 0, canvas.width, canvas.height, { colorSpace: 'srgb' }).data;
          if (data[3] === 0) { end(false); return; } // the browser was not ready to draw it
          let text = '';
          for (let i = 0; i < data.length; i += 8192) text += String.fromCharCode(...data.subarray(i, i + 8192));
          out.set(meta.mediaTime, { base64: btoa(text), at });
        }
        end(true);
      };
      from.requestVideoFrameCallback(step);
      from.currentTime = at;
    });
    let renewed = 0;
    let letGo = 0;
    const last = Math.min(video.duration, until);
    for (let at = 0.012; at < last; at += 0.012) {
      let got = await seek(at);
      for (let again = 1; again <= 2 && !got && renewed < RENEWALS; again++) {
        await new Promise((later) => setTimeout(later, 500 * again));
        await open();
        renewed += 1;
        got = await seek(at);
      }
      if (!got) letGo += 1;
    }
    URL.revokeObjectURL(url);
    return { frames: [...out].sort((a, b) => a[0] - b[0]).map(([seconds, { base64, at }]) => ({ seconds, base64, at })), renewed, letGo };
  }, { base64: buffer.toString('base64'), until: Number.isFinite(until) ? until : 1e9 });
  if (renewed || letGo) console.log(`# the scan: ${frames.length} frames, with ${renewed} new <video>s after seeks that presented nothing that fit, and ${letGo} seeks let go`);
  return frames;
}

/** Reads every presented frame, and checks each is the frame of its own time, with the pixels the scan drew for it. */
async function readAll(page, frames) {
  let wrong = 0;
  let drawnUnlike = 0;
  for (let i = 0; i < frames.length; i++) {
    const got = await presentedFrameOf(page, clip, frames[i].seconds, frames[i].at);
    if (Math.abs(got.mediaTime - frames[i].seconds) > 1e-6) wrong += 1;
    if (hash(got.base64) !== hash(frames[i].base64)) drawnUnlike += 1;
  }
  return { wrong, drawnUnlike };
}

test('the clip holds every one of its 90 frames, a thirtieth of a second apart', async () => {
  const { frames } = await readContainer(new Blob([clip]));
  assert.equal(frames.length, 90);
  frames.forEach((frame, i) => assert.ok(Math.abs(frame.time - i / 30) < 0.001, `frame ${i} is at ${frame.time}`));
});

test('every frame a seek presents is read as the frame of its own time, with the pixels drawn when it was presented', async () => {
  const frames = scanned;
  // The scan is only a source of frames to read: what is held is that each read is right. On CI's loaded runners the
  // scan presented 64 and 66 of the clip's 90 frames on 2026-12-02 (a seek whose callbacks never reach its time is let
  // go after 3 seconds), and a floor of 80 failed three runs that day. Half the clip is enough to read.
  assert.ok(frames.length >= 45, `the clip's frames were presented (${frames.length})`);
  const { wrong, drawnUnlike } = await readAll(session.page, frames);
  console.log(`# ${frames.length} frames: ${wrong} read at another time, ${drawnUnlike} unlike the frame the scan's seek presented`);
  assert.equal(wrong, 0);
  assert.equal(drawnUnlike, 0);
});

test('with the page\'s processor slowed 8 times, the reads still hold, for 30 frames', async () => {
  const all = scanned;
  const middle = Math.max(0, Math.floor(all.length / 2) - 15);
  const frames = all.slice(middle, middle + 30);
  assert.equal(frames.length, 30, `the clip's frames were presented (${all.length})`);
  const cdp = await session.page.context().newCDPSession(session.page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 8 });
  try {
    const { wrong, drawnUnlike } = await readAll(session.page, frames);
    console.log(`# slowed 8 times, ${frames.length} frames: ${wrong} read at another time, ${drawnUnlike} unlike the frame the scan's seek presented`);
    assert.equal(wrong, 0);
    assert.equal(drawnUnlike, 0);
  } finally {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await cdp.detach();
  }
});

// Deploy run 47141295596 (2026-12-03): every seek of one reading <video> presented an earlier frame and nothing after it,
// five tries running, in both tests above, where the same tree had passed an hour before. The read now tries once more
// with a new <video>, and a third after a pause (HK-04). On run 48192130780 (2026-12-08) all three presented only frame 0,
// so a fourth reads the frame by playing on to it (HK-30). A video the test stalls (`window.__stallVideoReads`) presents
// nothing that fits, and so does a stalled play-on (`window.__stallPlayReads`): with one or two seeking videos stalled the
// read is the frame asked for from the next, with three the play-on reads it, and with the play-on stalled too it fails
// in words.
test('when a reading video presents nothing that fits, a new one reads the frame, then the play-on, and all stalled fail in words', async () => {
  const frames = scanned;
  const frame = frames[Math.floor(frames.length / 2)];
  await session.page.evaluate(() => { window.__stallVideoReads = 1; });
  const got = await presentedFrameOf(session.page, clip, frame.seconds, frame.at);
  assert.equal(await session.page.evaluate(() => window.__stallVideoReads), 0, 'the first video was stalled');
  assert.ok(Math.abs(got.mediaTime - frame.seconds) < 1e-6, `read at ${got.mediaTime}, not ${frame.seconds}`);
  assert.equal(hash(got.base64), hash(frame.base64), 'the pixels the scan drew for that frame');
  assert.equal('retried' in got, false);
  await session.page.evaluate(() => { window.__stallVideoReads = 2; });
  const third = await presentedFrameOf(session.page, clip, frame.seconds, frame.at);
  assert.ok(Math.abs(third.mediaTime - frame.seconds) < 1e-6, 'with two videos stalled the third reads the frame');
  await session.page.evaluate(() => { window.__stallVideoReads = 3; });
  const played = await presentedFrameOf(session.page, clip, frame.seconds, frame.at);
  assert.equal(await session.page.evaluate(() => window.__stallVideoReads), 0, 'the three seeking videos were stalled');
  assert.ok(Math.abs(played.mediaTime - frame.seconds) < 1e-6, `with three videos stalled the play-on read at ${played.mediaTime}, not ${frame.seconds}`);
  assert.equal(hash(played.base64), hash(frame.base64), 'the play-on read the pixels the scan drew for that frame');
  await session.page.evaluate(() => { window.__stallVideoReads = 3; window.__stallPlayReads = 1; });
  await assert.rejects(
    presentedFrameOf(session.page, clip, frame.seconds, frame.at),
    /no frame of the clip presented at .*: three seeking videos and a play-on to it presented no such frame/,
  );
  assert.deepEqual(await session.page.evaluate(() => [window.__stallVideoReads, window.__stallPlayReads]), [0, 0], 'all four were stalled');
});

// The play-on alone (`window.__readByPlay`), on the clip's first 0.4 seconds, where two of the three stalls were (frame 0
// among them, read from the seek to 0, since play from 0 presents its second frame first), and on 10 frames of its middle:
// each read is the frame of its own time, with the pixels the scan drew for it.
test('the play-on reads every frame of the clip\'s first 0.4 seconds and 10 of its middle at its own time, with the scan\'s pixels', async () => {
  const all = scanned;
  const first = all.filter((frame) => frame.seconds < 0.4);
  const middle = Math.max(0, Math.floor(all.length / 2) - 5);
  const frames = [...first, ...all.slice(middle, middle + 10).filter((frame) => frame.seconds >= 0.4)];
  assert.ok(first.length >= 6 && first[0].seconds === 0, `the clip's first frames were presented (${first.map((frame) => frame.seconds)})`);
  assert.ok(frames.length >= first.length + 10, `10 frames of the middle were presented (${all.length})`);
  await session.page.evaluate(() => { window.__readByPlay = true; });
  try {
    const { wrong, drawnUnlike } = await readAll(session.page, frames);
    console.log(`# by play, ${frames.length} frames (${first.length} in the first 0.4 s): ${wrong} read at another time, ${drawnUnlike} unlike the frame the scan's seek presented`);
    assert.equal(wrong, 0);
    assert.equal(drawnUnlike, 0);
  } finally {
    await session.page.evaluate(() => { delete window.__readByPlay; });
  }
});

test('the scan stands a <video> that presents nothing, and a second one: a third gives the clip\'s first frames, with the same pixels', async () => {
  await session.page.evaluate(() => { window.__stallScanVideos = 2; });
  const frames = await presented(session.page, clip, 0.4);
  assert.equal(await session.page.evaluate(() => window.__stallScanVideos), 0, 'two were stalled');
  const whole = new Map(scanned.map((frame) => [frame.seconds, hash(frame.base64)]));
  const both = frames.filter((frame) => whole.has(frame.seconds));
  // Held to the whole scan and not to a number: a clip recorded on a slow machine has fewer frames.
  const first = scanned.filter((frame) => frame.seconds < 0.4);
  assert.ok(both.some((frame) => frame.seconds === 0) && both.length >= first.length / 2, `${both.length} of the ${first.length} first frames were presented again`);
  assert.ok(both.every((frame) => hash(frame.base64) === whole.get(frame.seconds)), 'with the pixels of the whole scan');
});

test('no console errors', () => {
  assert.deepEqual(session.problems, []);
});
