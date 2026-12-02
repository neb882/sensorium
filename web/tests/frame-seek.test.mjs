// The test tools read the frame a page showed by seeking a second <video> to the frame's presented time
// (`presentedFrameOf` in videotools.mjs). Sought to the presented time itself, the second <video> showed the frame
// before 2 to 5 times in 90 (measured here, 2026-12-02), and waves-video.test.mjs failed in CI with the page's canvas
// right. This holds the read just past each presented time to the frame read half way to the next presented time, for
// every frame of a recorded clip played slowly, and checks that the browser presents those frames.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { makeClip, presentedFrameOf, frameOf, INSIDE } from './videotools.mjs';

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

/** Every frame the browser presents while the clip plays at a quarter speed, with its mediaTime and its pixels. */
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
    const out = [];
    await new Promise((resolve) => {
      const step = (now, meta) => {
        context.drawImage(video, 0, 0); // in the callback, the frame being presented
        const data = context.getImageData(0, 0, canvas.width, canvas.height, { colorSpace: 'srgb' }).data;
        let text = '';
        for (let i = 0; i < data.length; i += 8192) text += String.fromCharCode(...data.subarray(i, i + 8192));
        out.push({ seconds: meta.mediaTime, base64: btoa(text) });
        if (!video.ended) video.requestVideoFrameCallback(step);
      };
      video.requestVideoFrameCallback(step);
      video.addEventListener('ended', resolve);
      video.playbackRate = 0.25; // slowly, so that every frame is presented
      video.play();
    });
    URL.revokeObjectURL(url);
    return out;
  }, buffer.toString('base64'));
}

test('the frame read just past each presented time is the frame in the middle of that frame\'s time, for every frame of the clip', async () => {
  const frames = await presented(session.page, clip);
  assert.ok(frames.length >= 80, `the clip's frames were presented (${frames.length})`);
  let wrongJustPast = 0;
  let wrongAtTime = 0;
  let captureOff = 0;
  for (let i = 0; i < frames.length; i++) {
    // The frame's own pixels: read half way to the next presented time, far from either boundary. (The pixels kept in the
    // callback are not used as the truth: under the load of the whole suite the callback's draw was once another frame.)
    const middle = i + 1 < frames.length ? (frames[i].seconds + frames[i + 1].seconds) / 2 : frames[i].seconds + 0.015;
    const truth = hash((await frameOf(session.page, clip, middle)).base64);
    if (hash((await presentedFrameOf(session.page, clip, frames[i].seconds)).base64) !== truth) wrongJustPast += 1;
    if (hash((await frameOf(session.page, clip, frames[i].seconds)).base64) !== truth) wrongAtTime += 1;
    if (hash(frames[i].base64) !== truth) captureOff += 1;
  }
  console.log(`# ${frames.length} frames: read ${INSIDE} s past the presented time, ${wrongJustPast} wrong; read at the presented time itself, ${wrongAtTime} wrong; the callback's own draw, ${captureOff} not the frame`);
  assert.equal(wrongJustPast, 0, `${wrongJustPast} of ${frames.length} frames read just past their presented time were not the frame`);
  assert.ok(captureOff <= 2, `the frame drawn in the callback that presents it is the frame, but for at most 2 under load (${captureOff})`);
});

test('no console errors', () => {
  assert.deepEqual(session.problems, []);
});
