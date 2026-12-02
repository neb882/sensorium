// Helpers for tests that play a video through the page. A test clip is made at test time inside the test
// browser, by recording a small drawn canvas with the browser's own recorder as WebM. No ffmpeg is used and no
// clip is committed.
import { draws } from './uitools.mjs';

/**
 * Records a canvas of `width` by `height` for `seconds`, as WebM, and returns the file's bytes. A square moves
 * across a ground from the left edge to the right edge over the clip's length, so that two frames a second
 * apart differ and a frame's time can be told from the square's place.
 */
export async function makeClip(browser, { width = 160, height = 90, seconds = 2, fps = 30 } = {}) {
  const page = await browser.newPage();
  try {
    await page.goto('about:blank');
    const base64 = await page.evaluate(async ({ width, height, seconds, fps }) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      const recorder = new MediaRecorder(canvas.captureStream(fps), { mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 2_000_000 });
      const chunks = [];
      recorder.ondataavailable = (event) => chunks.push(event.data);
      const stopped = new Promise((resolve) => { recorder.onstop = resolve; });
      const side = Math.round(height / 3);
      const paint = (t) => {
        context.fillStyle = '#7a6a4a'; // the ground
        context.fillRect(0, 0, width, height);
        context.fillStyle = '#3a78c8'; // the sky
        context.fillRect(0, 0, width, Math.round(height * 0.4));
        context.fillStyle = '#d8a030'; // the square
        context.fillRect(Math.round((t / seconds) * (width - side)), Math.round(height * 0.5), side, side);
      };
      recorder.start();
      const began = performance.now();
      await new Promise((resolve) => {
        const step = () => {
          const t = (performance.now() - began) / 1000;
          paint(Math.min(t, seconds));
          if (t < seconds) requestAnimationFrame(step); else resolve();
        };
        step();
      });
      recorder.stop();
      await stopped;
      const bytes = new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer());
      let text = '';
      for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return btoa(text);
    }, { width, height, seconds, fps });
    return Buffer.from(base64, 'base64');
  } finally {
    await page.close();
  }
}

/** Gives the page's file chooser a clip, as a file from the device. */
export function chooseClip(page, buffer, name = 'clip.webm') {
  return page.locator('#picture-file').setInputFiles({ name, mimeType: 'video/webm', buffer });
}

/** Chooses a clip and waits until its first frame has been drawn. */
export async function loadClip(page, buffer, name) {
  const before = await draws(page);
  await chooseClip(page, buffer, name);
  await page.locator('#transport').waitFor({ state: 'visible' });
  await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) > n, before, { timeout: 20000 });
}

/** The page's visible canvas as {width, height, rgba} (base64 decoded) and a short hash of its pixels. */
export async function canvasPixels(page) {
  const got = await page.evaluate(() => {
    const canvas = document.getElementById('picture');
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    const context = copy.getContext('2d', { willReadFrequently: true });
    context.drawImage(canvas, 0, 0);
    const data = context.getImageData(0, 0, copy.width, copy.height).data;
    let hash = 2166136261;
    for (let i = 0; i < data.length; i++) hash = Math.imul(hash ^ data[i], 16777619) >>> 0;
    let text = '';
    for (let i = 0; i < data.length; i += 8192) text += String.fromCharCode(...data.subarray(i, i + 8192));
    return { width: copy.width, height: copy.height, hash, base64: btoa(text) };
  });
  const rgba = new Uint8Array(Buffer.from(got.base64, 'base64'));
  return { width: got.width, height: got.height, hash: got.hash, rgba };
}

/** The colour of one pixel of the visible canvas, as 'r,g,b'. */
export const pixelAt = (pixels, x, y) => {
  const i = (y * pixels.width + x) * 4;
  return `${pixels.rgba[i]},${pixels.rgba[i + 1]},${pixels.rgba[i + 2]}`;
};

/** The frame of a clip at `seconds`, read by a second <video> in the test page the way the page reads its own. Returns {width, height, base64}. */
/**
 * The smallest of the largest differences, in levels, between `shown` (RGB, as `compare` in pagetools.mjs takes it) and
 * the clip's frames at `seconds` and one frame either side, read by a second <video>, with the step that gave it.
 * A frame's presented time and the picture drawn at it agree only to within a frame: sought to a presented time, a
 * second video showed another frame for 1 to 4 of 90 frames, by 76 to 80 levels, and a nudge of up to 10 ms did not
 * cure it (the lane's probe, 2026-12-02). So a test that rebuilds the frame on show takes the closest of the three.
 * A check that the canvas is the frame (`<= 2`) and one that it is not (`> 2`) are then both at least as strict as
 * against one frame. `toRgb` turns a frame as `frameOf` gives it into what `compare` takes.
 */
export async function closestFrame(page, buffer, seconds, shown, compare, toRgb, fps = 30) {
  let best = null;
  for (const step of [0, -1, 1]) {
    const at = seconds + step / fps + INSIDE;
    if (at < 0) continue;
    const max = compare(shown, toRgb(await frameOf(page, buffer, at))).max;
    if (best === null || max < best.max) best = { max, step };
    if (max === 0) break;
  }
  return best;
}

/**
 * How far past a frame's presented time a second <video> is sought to read that frame. Sought to the presented time
 * itself it shows the frame before about 2 times in 90 (a recorded WebM keeps its times in whole milliseconds, and the
 * seek lands on the near side of the boundary): measured in `frame-seek.test.mjs`, and the cause of the waves-video
 * failures in CI ("closest in the clip: frame 1.5 at time 1.47"). 5 ms is past that boundary and well inside a frame,
 * whose recorded frames lie about 33 ms apart.
 */
export const INSIDE = 0.005;

/** The frame the page showed at a presented time `seconds` (a `mediaTime`), read by a second <video>. */
export function presentedFrameOf(page, buffer, seconds) {
  return frameOf(page, buffer, seconds + INSIDE);
}

export function frameOf(page, buffer, seconds) {
  return page.evaluate(async ({ base64, seconds }) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'video/webm' }));
    try {
      const video = document.createElement('video');
      await new Promise((resolve, reject) => { video.addEventListener('loadeddata', resolve); video.addEventListener('error', reject); video.src = url; });
      await new Promise((resolve) => { video.addEventListener('seeked', resolve, { once: true }); video.currentTime = seconds; });
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true });
      // 'seeked' is not the moment the frame can be drawn: just after it a draw can still give transparent pixels
      // (a video that is already at that time most often). Draw again until a frame comes, as an opaque pixel shows.
      let data;
      for (let tries = 0; ; tries++) {
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(video, 0, 0);
        data = context.getImageData(0, 0, canvas.width, canvas.height, { colorSpace: 'srgb' }).data;
        if (data[3] !== 0) break;
        if (tries > 200) throw new Error('the clip\'s frame could not be read');
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      let text = '';
      for (let i = 0; i < data.length; i += 8192) text += String.fromCharCode(...data.subarray(i, i + 8192));
      return { width: canvas.width, height: canvas.height, base64: btoa(text) };
    } finally {
      URL.revokeObjectURL(url);
    }
  }, { base64: buffer.toString('base64'), seconds });
}

/** A made-up effect that counts the sessions made for it and notes each frame's number and time. It darkens a little. */
export function registerCounter(page) {
  return page.evaluate(() => {
    window.__creates = 0;
    window.__frames = [];
    window.__slow = 0;
    window.sensorium.register(
      { name: 'test-count', summary: 'Darkens the picture a little. Made up, for a test.', flicker: false, built_to: '', params: [{ name: 'amount', low: 0, high: 1, default: 0, does: 'How dark.', strength: true }] },
      {
        create(gpu) {
          window.__creates += 1;
          const program = gpu.program('test-count', 'uniform sampler2D uImage; uniform float uAmount; out vec4 outColour; void main() { outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb * (1.0 - uAmount), 1.0); }');
          return {
            apply({ input, output, values, info }) {
              window.__frames.push({ index: info?.index, seconds: info?.seconds, repeat: info?.repeat, presented: window.__presented ?? null });
              // A made-up slow effect: the page cannot keep up with the clip while this is set.
              const until = performance.now() + window.__slow;
              while (performance.now() < until) { /* spin */ }
              gpu.pass({ program, inputs: { uImage: input }, uniforms: { uAmount: values.amount }, target: output });
            },
            dispose() {},
          };
        },
      },
    );
  });
}

/** A profile of the counting effect at a fixed strength. */
export const counterProfile = (name = 'counter') => ({
  format: 1,
  name,
  class: 'test',
  about: 'A made-up profile for a test.',
  effects: [{ effect: 'test-count', standing: 'guessed', source: 'For a test.', params: { amount: [[0, 0], [0.1, 0.3], [1, 0.3]] } }],
});

/**
 * An init script for a page: notes the `mediaTime` of each frame that the browser presents to the page's own
 * frame callbacks, in `window.__presented`, just before the page's callback runs. The counting effect records
 * it beside the time it was handed, so that a test can require the two to match.
 */
export function notePresented() {
  const original = HTMLVideoElement.prototype.requestVideoFrameCallback;
  HTMLVideoElement.prototype.requestVideoFrameCallback = function (callback) {
    return original.call(this, (now, meta) => {
      window.__presented = meta.mediaTime;
      // The draws made before this frame's own draw, so that a test can wait for the draw of this frame and not take an
      // earlier draw for it (the page draws the frame already on show 300 ms after a jump that brings no new frame).
      window.__presentedDraws = Number(document.getElementById('picture')?.dataset.draws || 0);
      return callback(now, meta);
    });
  };
}

/** A made-up effect that can flash, which counts how many times it has been run, in `window.__applied`. */
export function registerFlashCounter(page) {
  return page.evaluate(() => {
    window.__applied = 0;
    window.sensorium.register(
      { name: 'test-flash-count', summary: 'Darkens the picture. Made up, for a test.', flicker: true, built_to: '', params: [{ name: 'depth', low: 0, high: 1, default: 0, does: 'How dark.', strength: true }] },
      {
        create(gpu) {
          const program = gpu.program('test-flash-count', 'uniform sampler2D uImage; uniform float uDepth; out vec4 outColour; void main() { outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb * (1.0 - uDepth), 1.0); }');
          return {
            apply({ input, output, values }) { window.__applied += 1; gpu.pass({ program, inputs: { uImage: input }, uniforms: { uDepth: values.depth }, target: output }); },
            dispose() {},
          };
        },
      },
    );
  });
}

/** A profile of the flash-counting effect. */
export const flashProfile = (name = 'flashcount') => ({
  format: 1,
  name,
  class: 'test',
  about: 'A made-up profile for a test.',
  effects: [{ effect: 'test-flash-count', standing: 'guessed', source: 'For a test.', params: { depth: [[0, 0], [1, 0.6]] } }],
});
