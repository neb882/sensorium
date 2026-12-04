// The test tools read the frame a page showed by seeking a second <video> (`presentedFrameOf` and `frameOf` in
// videotools.mjs). Since WB-23 a read is taken only in the `requestVideoFrameCallback` whose `mediaTime` is the frame
// asked for: before, the tools drew after 'seeked' until a pixel was opaque, and on CI's loaded runners that drew the
// frame the video held before now and then (WB-21's 5 ms offset alone did not hold: 1 frame in 90 on main's deploy of
// 2309cb0). This holds the read to every presented frame of a recorded clip, as it is and with the page's processor
// slowed 8 times (CDP), where the first callback after a seek was the wrong frame 4 times in 89 when measured.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { makeClip, presentedFrameOf } from './videotools.mjs';

let site, browser, session, clip;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  clip = await makeClip(browser, { seconds: 3 }); // 160 by 90, 30 frames a second, a square moving across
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
 */
function presented(page, buffer) {
  return page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'video/webm' }));
    const video = document.createElement('video');
    video.muted = true;
    await new Promise((resolve) => { video.addEventListener('loadeddata', resolve); video.src = url; });
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true });
    const out = new Map();
    for (let at = 0.012; at < video.duration; at += 0.012) {
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, 3000);
        const step = (now, meta) => {
          if (!(meta.mediaTime <= at + 1e-6 && at - meta.mediaTime < 0.1)) { video.requestVideoFrameCallback(step); return; }
          clearTimeout(timer);
          if (!out.has(meta.mediaTime)) {
            context.drawImage(video, 0, 0);
            const data = context.getImageData(0, 0, canvas.width, canvas.height, { colorSpace: 'srgb' }).data;
            let text = '';
            for (let i = 0; i < data.length; i += 8192) text += String.fromCharCode(...data.subarray(i, i + 8192));
            out.set(meta.mediaTime, { base64: btoa(text), at });
          }
          resolve();
        };
        video.requestVideoFrameCallback(step);
        video.currentTime = at;
      });
    }
    URL.revokeObjectURL(url);
    return [...out].sort((a, b) => a[0] - b[0]).map(([seconds, { base64, at }]) => ({ seconds, base64, at }));
  }, buffer.toString('base64'));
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

test('every frame a seek presents is read as the frame of its own time, with the pixels drawn when it was presented', async () => {
  const frames = await presented(session.page, clip);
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
  const all = await presented(session.page, clip);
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
// with a new <video>. A video the test stalls (`window.__stallVideoReads`) presents nothing that fits; with one stalled
// the read still gives the frame asked for, from the second video, with two from the third (HK-04), and with three it fails in words.
test('when one reading video presents nothing that fits, a new one reads the frame, and three stalled fail in words', async () => {
  const frames = await presented(session.page, clip);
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
  await assert.rejects(presentedFrameOf(session.page, clip, frame.seconds, frame.at), /no frame of the clip presented at .* in three videos/);
});

test('no console errors', () => {
  assert.deepEqual(session.problems, []);
});
