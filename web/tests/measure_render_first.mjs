// Not a test: WB-29's measurements of where a frame's time goes, in the page's live play and in the render pass (Save
// video's pass, which render-first play runs), for a clip of 1280 by 720 and one of 1920 by 1080, through `ketamine`.
// The browser is the tests' Chromium, drawing WebGL 2 in software (SwiftShader).
//   node web/tests/measure_render_first.mjs [seconds of the long pass, default 10] [720 or 1080: one size only] [the page's folder]
// The page's folder is web/ by default; another (a copy of an earlier commit's web/) measures that page.
//
// Two runs of each: one plain, for the totals (draws a second while playing live, seconds a frame in the pass), and one
// timed in parts, in which every `readPixels` is made twice (the first waits for the card's work, the second is the read
// alone): the effects' draw, the block means (the two passes of blocks-glsl.js, and their read-back of 576 floats), the
// read-back of the whole frame, the upload of the frame, and the read of the video's frame through a 2D canvas
// (`drawImage` of the video and `getImageData`). In the pass, the wait
// for the next frame (`requestVideoFrameCallback` asked for, to its call) is the video's own decoding. The YUV conversion
// (`toI420`) and the VP8 encoder are timed on their own, on frames of the same size.
import { serve, launch, openPage } from './support.mjs';
import { openAndWait } from './uitools.mjs';
import { chooseClip } from './videotools.mjs';
import { encodedClip } from './playtools.mjs';

const LONG = Number(process.argv[2] || 10);
const ONLY = process.argv[3] ?? '';
const FOLDER = process.argv[4] || undefined;

const INSTRUMENT = () => {
  const t = { on: false, parts: {}, counts: {} };
  window.__timing = t;
  const add = (name, ms) => { if (!t.on) return; t.parts[name] = (t.parts[name] ?? 0) + ms; t.counts[name] = (t.counts[name] ?? 0) + 1; };
  const proto = WebGL2RenderingContext.prototype;
  // `gl.finish()` does not wait for SwiftShader's work in Chrome's graphics process: a read of pixels is what waits. So each
  // read is made twice. The first waits for the work the read needs and is charged to that work; the second, of pixels
  // already made, is the read itself.
  const read = proto.readPixels;
  proto.readPixels = function (...args) {
    if (!t.on) return read.apply(this, args);
    const floats = args[5] === this.FLOAT;
    let began = performance.now();
    read.apply(this, args);
    add(floats ? 'count: the block passes' : 'draw: the effects (waited for)', performance.now() - began);
    began = performance.now();
    const out = read.apply(this, args);
    add(floats ? 'count: read-back of 576' : 'read-back of the whole frame', performance.now() - began);
    return out;
  };
  const upload = (original) => function (...args) {
    if (!t.on) return original.apply(this, args);
    const began = performance.now();
    const out = original.apply(this, args);
    add('upload (the call)', performance.now() - began);
    return out;
  };
  proto.texImage2D = upload(proto.texImage2D);
  proto.texSubImage2D = upload(proto.texSubImage2D);
  const draw2d = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (...args) {
    if (!t.on || !(args[0] instanceof HTMLVideoElement)) return draw2d.apply(this, args);
    const began = performance.now();
    const out = draw2d.apply(this, args);
    add('video read (2D)', performance.now() - began);
    return out;
  };
  const getImage = CanvasRenderingContext2D.prototype.getImageData;
  CanvasRenderingContext2D.prototype.getImageData = function (...args) {
    if (!t.on || this.canvas.width < 64) return getImage.apply(this, args);
    const began = performance.now();
    const out = getImage.apply(this, args);
    add('video read (2D)', performance.now() - began);
    return out;
  };
  const rvfc = HTMLVideoElement.prototype.requestVideoFrameCallback;
  HTMLVideoElement.prototype.requestVideoFrameCallback = function (callback) {
    const asked = performance.now();
    return rvfc.call(this, (now, meta) => {
      if (this.muted && !this.isConnected) add('next frame (decoding)', performance.now() - asked); // the pass's own <video>
      callback(now, meta);
    });
  };
};

const site = await serve(FOLDER);
const browser = await launch();
console.log(`browser: Chromium ${browser.version()}, WebGL 2 drawn in software (SwiftShader through ANGLE)`);

const fmt = (ms) => ms.toFixed(1).padStart(7);

function showParts(title, timing, frames) {
  console.log(`  ${title}, milliseconds a frame (${frames} frames):`);
  for (const [name, ms] of Object.entries(timing.parts).sort((a, b) => b[1] - a[1])) console.log(`    ${name.padEnd(24)} ${fmt(ms / frames)}`);
}

async function pageWith(bytes, name) {
  const { page } = await openAndWait(browser, site, openPage, { init: INSTRUMENT });
  page.setDefaultTimeout(600000);
  await page.locator('#profile-list').selectOption('ketamine');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  const before = await page.evaluate(() => Number(document.getElementById('picture').dataset.draws || 0));
  await chooseClip(page, bytes, name);
  await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) > n, before, { timeout: 120000 });
  if (await page.locator('#play-live').count()) await page.locator('#play-live').check();
  return page;
}

async function live(page, seconds, instrumented) {
  await page.evaluate((on) => { window.__timing.on = on; window.__timing.parts = {}; window.__timing.counts = {}; }, instrumented);
  const start = await page.evaluate(() => Number(document.getElementById('picture').dataset.draws || 0));
  const began = Date.now();
  await page.locator('#play').click();
  await page.waitForTimeout(seconds * 1000);
  // A clip that has ended is paused already, and a click would play it again: pause only one that plays.
  if ((await page.locator('#play').textContent()) === 'Pause') await page.locator('#play').click();
  const elapsed = (Date.now() - began) / 1000;
  const drawn = (await page.evaluate(() => Number(document.getElementById('picture').dataset.draws || 0))) - start;
  const timing = await page.evaluate(() => { window.__timing.on = false; return window.__timing; });
  await page.evaluate(() => document.getElementById('position').value = '0');
  await page.evaluate(() => { const p = document.getElementById('position'); p.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(800);
  return { drawn, elapsed, timing };
}

async function pass(page, instrumented) {
  await page.evaluate((on) => { window.__timing.on = on; window.__timing.parts = {}; window.__timing.counts = {}; }, instrumented);
  const began = Date.now();
  await page.locator('#save-video').click();
  await page.waitForFunction(() => {
    const box = document.getElementById('save-video-box');
    return !box.hidden && box.dataset.state && box.dataset.state !== 'saving';
  }, null, { timeout: 1200000 });
  const seconds = (Date.now() - began) / 1000;
  const words = await page.locator('#save-video-status').textContent();
  const frames = Number(words.match(/(\d+) frames/)?.[1] ?? NaN);
  const timing = await page.evaluate(() => { window.__timing.on = false; return window.__timing; });
  return { seconds, frames, words, timing };
}

async function alone(page, width, height) {
  return page.evaluate(async ({ width, height }) => {
    const { toI420, bitrateFor, COLOUR } = await import('./lib/save-video.js');
    const data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < data.length; i++) data[i] = (i * 2654435761) >>> 24;
    let began = performance.now();
    const planes = [];
    for (let i = 0; i < 10; i++) planes.push(toI420(data, width, height));
    const yuv = (performance.now() - began) / 10;
    const encoder = new VideoEncoder({ output: () => {}, error: () => {} });
    encoder.configure({ codec: 'vp8', width, height, bitrate: bitrateFor(width, height, 30), framerate: 30, latencyMode: 'quality' });
    began = performance.now();
    for (let i = 0; i < 30; i++) {
      const frame = new VideoFrame(planes[i % 10], { format: 'I420', codedWidth: width, codedHeight: height, timestamp: Math.round((i / 30) * 1e6), colorSpace: COLOUR });
      encoder.encode(frame, { keyFrame: i % 60 === 0 });
      frame.close();
      while (encoder.encodeQueueSize > 2) await new Promise((resolve) => encoder.addEventListener('dequeue', resolve, { once: true }));
    }
    await encoder.flush();
    const encode = (performance.now() - began) / 30;
    encoder.close();
    return { yuv, encode };
  }, { width, height });
}

for (const [width, height, passSeconds] of [[1280, 720, LONG], [1920, 1080, 3]].filter(([, h]) => !ONLY || String(h) === ONLY)) {
  console.log(`\n${width} by ${height}, 30 frames a second, through ketamine at 0.5`);
  const maker = await openPage(browser, site);
  const short = await encodedClip(maker.page, { width, height, seconds: 4, fps: 30 });
  const long = passSeconds === 4 ? short : await encodedClip(maker.page, { width, height, seconds: passSeconds, fps: 30 });
  await maker.page.close();

  const page = await pageWith(short, 'clip.webm');
  const plain = await live(page, 3, false);
  console.log(`  live play, plain: ${plain.drawn} draws in ${plain.elapsed.toFixed(1)} s, ${(plain.drawn / plain.elapsed).toFixed(1)} a second (the clip has 30)`);
  const timed = await live(page, 3, true);
  showParts(`live play, timed in parts (${(timed.drawn / timed.elapsed).toFixed(1)} draws a second)`, timed.timing, timed.drawn);
  const partsPass = await pass(page, true);
  showParts(`the pass, timed in parts (${(partsPass.seconds / partsPass.frames * 1000).toFixed(0)} ms a frame in all)`, partsPass.timing, partsPass.frames);
  const own = await alone(page, width, height);
  console.log(`  on their own: toI420 ${fmt(own.yuv)} ms a frame, VP8 encode ${fmt(own.encode)} ms a frame (30 frames, to flush)`);
  await page.close();

  const passPage = await pageWith(long, 'long.webm');
  const plainPass = await pass(passPage, false);
  console.log(`  the pass, plain, ${passSeconds} s clip: ${plainPass.frames} frames in ${plainPass.seconds.toFixed(1)} s, ${(plainPass.seconds / plainPass.frames * 1000).toFixed(0)} ms a frame (${plainPass.words})`);
  await passPage.close();
}

await browser.close();
await site.close();
process.exit(0);
