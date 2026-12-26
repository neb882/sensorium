// Helpers for tests that play a video through the page. A test clip is made at test time inside the test
// browser, by recording a small drawn canvas with the browser's own recorder as WebM. No ffmpeg is used and no
// clip is committed.
import { rgbaToRgb } from './pagetools.mjs';
import { ONE_STEP } from './support.mjs';
import { encodeClip } from './savetools.mjs';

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

/**
 * The clip of `makeClip`, made frame by frame at exact times and not recorded at real time (`encodeClip`; `page` must be on the
 * site). For a test that reads the clip's own frames: on a loaded runner the recorder can miss a third of a second and more, and no
 * seek finds a frame that is not in the file.
 */
export function exactClip(page, { width = 160, height = 90, seconds = 2, fps = 30 } = {}) {
  const side = Math.round(height / 3);
  const count = Math.round(seconds * fps);
  const rgb = Array.from({ length: count }, (_, i) => {
    const out = new Uint8Array(width * height * 3);
    const left = Math.round((i / count) * (width - side));
    const top = Math.round(height * 0.5);
    for (let y = 0, k = 0; y < height; y++) {
      for (let x = 0; x < width; x++, k += 3) {
        const inside = x >= left && x < left + side && y >= top && y < top + side;
        const [r, g, b] = inside ? [0xd8, 0xa0, 0x30] : y < Math.round(height * 0.4) ? [0x3a, 0x78, 0xc8] : [0x7a, 0x6a, 0x4a];
        out[k] = r; out[k + 1] = g; out[k + 2] = b;
      }
    }
    return out;
  });
  return encodeClip(page, { count, width, height, rgb }, { fps });
}

/** Gives the page's file chooser a clip, as a file from the device. */
export function chooseClip(page, buffer, name = 'clip.webm') {
  return page.locator('#picture-file').setInputFiles({ name, mimeType: 'video/webm', buffer });
}

/**
 * Chooses a clip and waits until a frame of it has been drawn. A draw counted after the choice is not enough: a draw of what
 * was on show before can land between the count and the choice (a pause's own draw did, on CI's runner, 2026-12-08, and the
 * canvas was read at the size of the video before). So each draw is asked, as it is counted, whether the page's video is a
 * new one.
 */
export async function loadClip(page, buffer, name) {
  await page.evaluate(() => {
    const was = window.sensorium.videoElement();
    window.__clipDrawn = new Promise((resolve) => {
      const observer = new MutationObserver(() => {
        const now = window.sensorium.videoElement();
        if (!now || now === was) return;
        observer.disconnect();
        resolve(true);
      });
      observer.observe(document.getElementById('picture'), { attributes: true, attributeFilter: ['data-draws'] });
    });
  });
  await chooseClip(page, buffer, name);
  await page.locator('#transport').waitFor({ state: 'visible' });
  await page.evaluate((most) => Promise.race([
    window.__clipDrawn,
    new Promise((resolve, reject) => { setTimeout(() => reject(new Error(`no frame of the chosen video was drawn within ${most / 1000} seconds`)), most); }),
  ]), ONE_STEP);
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

/** The picture on the canvas as `lastPicture` (uitools.mjs) gives a render: with `rgb` beside `rgba`. A chosen photo is a clip, which `lastRender()` does not see (WB-66). */
export async function shownPicture(page) {
  const got = await canvasPixels(page);
  return { ...got, rgb: rgbaToRgb(got.rgba) };
}

/** The colour of one pixel of the visible canvas, as 'r,g,b'. */
export const pixelAt = (pixels, x, y) => {
  const i = (y * pixels.width + x) * 4;
  return `${pixels.rgba[i]},${pixels.rgba[i + 1]},${pixels.rgba[i + 2]}`;
};

/** The frame of a clip at `seconds`, read by a second <video> in the test page the way the page reads its own. Returns {width, height, base64}. */

/**
 * How far past a frame's presented time a second <video> is first sought to read that frame. Sought to the presented time
 * itself it lands on the frame before now and then (a recorded WebM keeps its times in whole milliseconds, and the seek
 * lands on the near side of the boundary: 2 to 13 frames in 90 in `frame-seek.test.mjs`'s measures). The read below does
 * not trust the offset: it takes the frame only when the browser says it is the one (`mediaTime`), and tries smaller
 * offsets if it is not.
 */
export const INSIDE = 0.005;

/**
 * The frame the page showed at a presented time `seconds` (a `mediaTime`), read by a second <video>: the frame whose own
 * `mediaTime` is `seconds`, or an error. Returns {width, height, base64, mediaTime}. `soughtTo`, when given, is the time
 * the page's own video was sought to when it presented that frame; the second <video> is sought there first, since under
 * load two seeks near one time do not always present the same frame (a seek to 1.108 presented 1.093 where another had
 * presented 1.103).
 */
export function presentedFrameOf(page, buffer, seconds, soughtTo = undefined) {
  return readFrame(page, buffer, { presented: seconds, soughtTo });
}

/**
 * The frame of the clip on show at `seconds`, read by a second <video>: the frame whose `mediaTime` is at or before
 * `seconds` and less than 0.1 seconds before it. Returns {width, height, base64, mediaTime}.
 */
export function frameOf(page, buffer, seconds) {
  return readFrame(page, buffer, { seconds });
}

/**
 * Reads one frame of the clip in a second <video>. The frame is drawn inside the `requestVideoFrameCallback` that presents
 * it, and only when that callback's `mediaTime` is the frame asked for: the first callback after a seek can still be the
 * frame the video held before (the frame it loaded, or the one before the boundary), and drawing after 'seeked' until a
 * pixel is opaque, as this did before WB-23, then drew that frame. On CI's loaded runners that read failed now and then
 * (frames.test.mjs, 80 levels off; frame-seek.test.mjs, 1 frame in 90; waves-video.test.mjs), and with the page's
 * processor slowed 8 and 20 times here the first callback was the wrong frame 4 and 6 times in 89.
 */
async function readFrame(page, buffer, want) {
  const got = await page.evaluate(async ({ base64, want, inside }) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'video/webm' }));
    const fits = want.presented !== undefined
      ? (t) => Math.abs(t - want.presented) < 1e-6
      : (t) => t <= want.seconds + 1e-6 && want.seconds - t < 0.1;
    const seen = []; // every presentation's time and the seek it followed, for the message if none fits
    // Draws the frame `video` is on, in the callback that presented it (`mediaTime`): this frame. A draw can still give
    // transparent pixels while the browser is not ready to draw it; the video is paused on this frame, so draw again until a
    // pixel is opaque.
    const drawFrame = async (video, mediaTime) => {
      const canvas = document.createElement('canvas');
      canvas.__testRead = true; // not the page's own read (notePresented)
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true });
      let data;
      for (let tries = 0; ; tries++) {
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(video, 0, 0);
        data = context.getImageData(0, 0, canvas.width, canvas.height, { colorSpace: 'srgb' }).data;
        if (data[3] !== 0) break;
        if (tries > 200) throw new Error('the clip\'s frame could not be drawn');
        await new Promise((later) => requestAnimationFrame(later));
      }
      let text = '';
      for (let i = 0; i < data.length; i += 8192) text += String.fromCharCode(...data.subarray(i, i + 8192));
      return { width: canvas.width, height: canvas.height, base64: btoa(text), mediaTime };
    };
    // Seeks `video` to `at` and resolves with the frame of the first presentation that fits, or null after `ms`. A video
    // `stalled` by a test (`window.__stallVideoReads`) presents nothing that fits.
    const presentAt = (video, stalled, at, ms = 5000, accept = fits) => new Promise((resolve) => {
      if (stalled) { seen.push([Number(at.toFixed(4)), 'stalled by the test']); resolve(null); return; }
      let done = false;
      const timer = setTimeout(() => { done = true; resolve(null); }, ms);
      const step = (now, meta) => {
        if (done) return;
        seen.push([Number(at.toFixed(4)), meta.mediaTime]);
        if (!accept(meta.mediaTime)) { video.requestVideoFrameCallback(step); return; }
        done = true;
        clearTimeout(timer);
        resolve(drawFrame(video, meta.mediaTime));
      };
      video.requestVideoFrameCallback(step);
      video.currentTime = at;
    });
    const target = want.presented !== undefined ? want.presented : want.seconds;
    const tries = want.presented !== undefined
      ? [...(want.soughtTo !== undefined ? [want.soughtTo] : []), want.presented + inside, want.presented + inside / 5, want.presented + inside / 50, want.presented]
      : [want.seconds, want.seconds + 1e-3];
    // Every seek of one <video> can stall: on a deploy run of 2026-12-03 (run 47141295596) each seek of a reading video
    // presented an earlier frame (0, 0.392 or 1.19 seconds, as if a key frame) and nothing after it, for five tries, in
    // two tests, where the same tree had passed an hour before. So when one video gives nothing, a second, new <video>
    // tries again; the read is still taken only from a presentation of the frame asked for. Its use is printed.
    try {
      // HK-04: three videos, the later ones after a pause. On a run of 2026-12-04 (run 47250496864) both videos presented
      // only frame 0 for every seek near 0.066 s, for ten seeks; the stall is the browser's decoder and not a page's, and
      // a third video after a pause gives it time to recover. It could not be made to fail here (see docs/reports/HK-04.md).
      if (!window.__readByPlay) {
        for (let video = 0; video < 3; video++) {
          if (video > 0) await new Promise((later) => setTimeout(later, 500 * video));
          const element = document.createElement('video');
          element.muted = true;
          const stalled = (window.__stallVideoReads ?? 0) > 0;
          if (stalled) window.__stallVideoReads -= 1;
          try {
            await new Promise((resolve, reject) => { element.addEventListener('loadeddata', resolve); element.addEventListener('error', reject); element.src = url; });
            for (const at of tries) {
              // A video already on the frame asked for presents nothing new when sought to it: go elsewhere first.
              await presentAt(element, stalled, target < 0.5 ? target + 1 : target - 0.5, 2000, () => true);
              const got = await presentAt(element, stalled, at);
              if (got) return video > 0 ? { ...got, retried: seen } : got;
            }
          } finally {
            element.removeAttribute('src');
            element.load();
          }
        }
      }
      // HK-30: the play-on. On a run of 2026-12-08 (run 48192130780, job 147922515139) all three seeking videos presented
      // only frame 0 for fifteen seeks near 0.028 s, and each seek away to 1.028 presented 1.003: seeking did not reach the
      // frame however often it was tried. So a fourth, new <video> reads it by playing on to it from before it, a path
      // through the decoder that seeks do not take. It is sought 0.25 s before the frame (or to 0), and that seek's own
      // presentation is taken if it fits: frame 0 is read so, since play from 0 presents 0.04 first. Otherwise it plays at a
      // quarter speed and, in the callback of the first presentation that fits, is paused and drawn there (a pause and a
      // draw in the callback gave the scan's pixels for 21 of 21 frames). A presentation past the frame with none fitting
      // is a miss, tried once more at a tenth of the speed. Only a `presentedFrameOf` read plays on: a `frameOf` read's
      // `fits` is a window of up to 0.1 s, and play would stop at the window's first frame and not at the frame on show
      // at `want.seconds`, so a `frameOf` read takes only the seek's own presentation (for `frameOf(page, clip, 0)`, frame
      // 0). The frame is taken only from a presentation that fits, as above. A test stalls the play-on
      // (`window.__stallPlayReads`, counted down once a play-on) or sends a read straight to it (`window.__readByPlay`).
      const playStalled = (window.__stallPlayReads ?? 0) > 0;
      if (playStalled) window.__stallPlayReads -= 1;
      const start = target < 0.25 ? 0 : target - 0.25;
      if (playStalled) {
        seen.push([Number(start.toFixed(4)), 'play-on stalled by the test'], ['play 0.25', 'stalled by the test'], ['play 0.1', 'stalled by the test']);
      } else {
        const element = document.createElement('video');
        element.muted = true;
        // Plays `element` from where it is at `rate` and resolves with the frame of the first presentation that fits,
        // paused and drawn in its callback, or null at a presentation past the frame or at the time limit.
        const playTo = (rate) => new Promise((resolve) => {
          let done = false;
          const miss = (why) => { if (done) return; done = true; clearTimeout(timer); element.pause(); seen.push([`play ${rate}`, why]); resolve(null); };
          const timer = setTimeout(() => miss('time limit'), ((target - start + 0.1) / rate + 3) * 1000);
          const step = (now, meta) => {
            if (done) return;
            seen.push([`play ${rate}`, meta.mediaTime]);
            if (fits(meta.mediaTime)) {
              done = true;
              clearTimeout(timer);
              element.pause();
              resolve(drawFrame(element, meta.mediaTime));
              return;
            }
            if (meta.mediaTime > target + 1e-6) { miss('past the frame'); return; }
            element.requestVideoFrameCallback(step);
          };
          element.playbackRate = rate;
          element.requestVideoFrameCallback(step);
          element.play().catch(() => miss('play refused'));
        });
        try {
          await new Promise((resolve, reject) => { element.addEventListener('loadeddata', resolve); element.addEventListener('error', reject); element.src = url; });
          const rates = want.presented !== undefined ? [0.25, 0.1] : [];
          for (let round = 0; round <= rates.length; round++) {
            // A video already on the start presents nothing new when sought to it: go elsewhere first. Then the seek to the
            // start, whose presentation is waited for (so no frame held from before is taken for play's), and taken if it fits.
            await presentAt(element, false, target < 0.5 ? target + 1 : target - 0.5, 2000, () => true);
            const sought = await presentAt(element, false, start, 3000, (t) => t <= start + 1e-6 && start - t < 0.1);
            if (sought && fits(sought.mediaTime)) return { ...sought, retried: seen, played: true };
            if (round === rates.length) break;
            const got = await playTo(rates[round]);
            if (got) return { ...got, retried: seen, played: true };
          }
        } finally {
          element.pause();
          element.removeAttribute('src');
          element.load();
        }
      }
      throw new Error(`no frame of the clip presented at ${JSON.stringify(want)}: three seeking videos and a play-on to it presented no such frame (a decoder stall, not the page); seen [seek, mediaTime]: ${JSON.stringify(seen)}`);
    } finally {
      URL.revokeObjectURL(url);
    }
  }, { base64: buffer.toString('base64'), want, inside: INSIDE });
  if (got.retried) {
    // Printed, so that a stall shows in CI's log even when a later video read the frame.
    const how = got.played
      ? 'played on to it, the frame at'
      : 'a new <video> read the frame at';
    console.log(`# videotools: ${how} ${JSON.stringify(want)}, after the seeking videos before it presented nothing that fit (or a test sent it there); seen [seek, mediaTime]: ${JSON.stringify(got.retried)}`);
    delete got.retried;
    delete got.played;
  }
  return got;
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
  // The frame the page itself read from its video for its newest draw (`Clip.grab` reads it with getImageData on a canvas
  // of its own, asking for sRGB): kept with the count of draws before that draw, so that a test compares the canvas with
  // the page's render of the very frame it drew (WB-23). Reads by the tests' own canvases are left out: theirs are in the
  // document, carry no options, or are marked `__testRead`.
  const read = CanvasRenderingContext2D.prototype.getImageData;
  CanvasRenderingContext2D.prototype.getImageData = function (...args) {
    const out = read.apply(this, args);
    const canvas = this.canvas;
    if (args.length >= 5 && args[4]?.colorSpace === 'srgb' && !canvas.isConnected && !canvas.__testRead && out.width * out.height >= 64) {
      window.__grab = { width: out.width, height: out.height, data: new Uint8ClampedArray(out.data), draws: Number(document.getElementById('picture')?.dataset.draws || 0) };
    }
    return out;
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

/**
 * The frame the page drew its canvas from, as {width, height, rgb}: the frame its own video gave for its newest draw
 * (`notePresented` keeps it). It throws if the newest draw did not read a frame of its own, so that a test never compares
 * the canvas with a frame from an earlier draw.
 */
export async function drawnFrame(page) {
  const got = await page.evaluate(() => {
    const grab = window.__grab;
    if (!grab) return null;
    let text = '';
    for (let i = 0; i < grab.data.length; i += 8192) text += String.fromCharCode(...grab.data.subarray(i, i + 8192));
    return { width: grab.width, height: grab.height, base64: btoa(text), draws: grab.draws, now: Number(document.getElementById('picture').dataset.draws || 0) };
  });
  if (!got) throw new Error('the page has read no frame of a video (is `notePresented` the page\'s init?)');
  if (got.draws + 1 !== got.now) throw new Error(`the newest frame read was for draw ${got.draws + 1}, and the canvas is from draw ${got.now}`);
  const rgba = new Uint8Array(Buffer.from(got.base64, 'base64'));
  const rgb = new Uint8Array((rgba.length / 4) * 3);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) { rgb[j] = rgba[i]; rgb[j + 1] = rgba[i + 1]; rgb[j + 2] = rgba[i + 2]; }
  return { width: got.width, height: got.height, rgb };
}
