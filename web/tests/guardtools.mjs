// Helpers for the tests of the flash guard (WB-10). The made-up effect below flashes by design, and so do the clips
// the tests make of it. They are only counted: no frame of them is shown to a person, and the page here draws them on
// a canvas that nobody looks at.
import fs from 'node:fs';
import path from 'node:path';
import { uv } from './support.mjs';
import { encodeClip } from './savetools.mjs';

/** The made-up effect's name, and the profile that uses it. */
export const SQUARE = 'test-square';

/**
 * A made-up effect that can flash: it multiplies the picture by `1 - depth / 2` and by 1 in turn, a square wave in the
 * frame's own seconds, `hz` cycles a second (so 2 * hz changes), dark first. It stops at `until` seconds. On a flat grey
 * of 0.5 (sRGB) the swing is about 0.16 of luminance, over the 0.1 that counts. `depth` is the strength: at 0 it is off.
 */
export function registerSquare(page) {
  return page.evaluate((name) => {
    window.sensorium.register(
      {
        name,
        summary: 'Darkens the picture in turn, as fast as asked. Made up, for a test.',
        flicker: true,
        built_to: '',
        params: [
          { name: 'depth', low: 0, high: 1, default: 0, does: 'How dark the dark part is.', strength: true },
          { name: 'hz', low: 0, high: 20, default: 4, does: 'Cycles a second.', strength: false },
          { name: 'until', low: 0, high: 20, default: 20, does: 'The second at which it stops.', strength: false },
          { name: 'part', low: 0, high: 1, default: 1, does: 'The part of the width, from the left, that it acts on.', strength: false },
          { name: 'drawn', low: 0, high: 1, default: 0, does: 'At 1 the wave runs on the frames drawn (30 a second), not on the video\'s own seconds, so that a video that is moved about still flashes.', strength: false },
        ],
      },
      {
        create(gpu) {
          const program = gpu.program('test-square', 'uniform sampler2D uImage; uniform float uFactor; uniform float uPart; out vec4 outColour; void main() { float across = gl_FragCoord.x / float(textureSize(uImage, 0).x); outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb * (across < uPart ? uFactor : 1.0), 1.0); }');
          return {
            apply({ input, output, values, info }) {
              // The wave is worked out here, in double precision, so that a change falls on the frame it belongs to.
              const t = values.drawn ? info.index / 30 : info.seconds;
              const dark = t < values.until && Math.floor(t * 2 * values.hz + 1e-9) % 2 === 0;
              gpu.pass({ program, inputs: { uImage: input }, uniforms: { uFactor: dark ? 1 - values.depth / 2 : 1, uPart: values.part }, target: output });
            },
            dispose() {},
          };
        },
      },
    );
  }, SQUARE);
}

/** A profile of the made-up effect at a depth and a rate (and the second it stops, if given). */
export const squareProfile = (name = 'squarewave', { depth = [[0, 0], [1, 1]], hz = 4, until = 20, part = 1, drawn = 0 } = {}) => ({
  format: 1,
  name,
  class: 'test',
  about: 'A made-up profile for a test.',
  effects: [{ effect: SQUARE, standing: 'guessed', source: 'For a test.', params: { depth, hz: [[0, hz]], until: [[0, until]], part: [[0, part]], drawn: [[0, drawn]] } }],
});

/**
 * Records a canvas for `seconds` as WebM and returns the bytes. `paint(context, t, width, height, args)` runs in the page
 * (it is sent as source, so it holds nothing from here: what it needs comes in `args`). The recording is real time.
 */
export async function recordClip(browser, paint, args = {}, { width = 160, height = 90, seconds = 8, fps = 30 } = {}) {
  const page = await browser.newPage();
  try {
    await page.goto('about:blank');
    const base64 = await page.evaluate(async ({ paintSource, args, width, height, seconds, fps }) => {
      const paint = new Function('return ' + paintSource)();
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      const recorder = new MediaRecorder(canvas.captureStream(fps), { mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 2_000_000 });
      const chunks = [];
      recorder.ondataavailable = (event) => chunks.push(event.data);
      const stopped = new Promise((resolve) => { recorder.onstop = resolve; });
      recorder.start();
      const began = performance.now();
      await new Promise((resolve) => {
        const step = () => {
          const t = (performance.now() - began) / 1000;
          paint(context, Math.min(t, seconds), width, height, args);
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
    }, { paintSource: paint.toString(), args, width, height, seconds, fps });
    return Buffer.from(base64, 'base64');
  } finally {
    await page.close();
  }
}

/** A clip of one flat grey (0 to 1, sRGB). */
export const greyClip = (browser, grey = 0.5, options) => recordClip(browser, (context, t, width, height, args) => {
  const level = Math.round(255 * args.grey);
  context.fillStyle = `rgb(${level}, ${level}, ${level})`;
  context.fillRect(0, 0, width, height);
}, { grey }, options);

/** A clip that flashes by itself: greys of `low` and `high` (sRGB, 0.25 and 0.75 unless given), `cycles` times a second. */
export const flashingClip = (browser, cycles = 4, options, [low, high] = [0.25, 0.75]) => recordClip(browser, (context, t, width, height, args) => {
  const light = Math.floor(t * 2 * args.cycles + 1e-9) % 2 === 1;
  const grey = Math.round(255 * (light ? args.high : args.low));
  context.fillStyle = `rgb(${grey}, ${grey}, ${grey})`;
  context.fillRect(0, 0, width, height);
}, { cycles, low, high }, options);

/**
 * The same clip as `flashingClip`, made frame by frame and not recorded at real time (HK-06): `fps` frames a second for
 * `seconds`, each a flat grey of `low` or `high` (sRGB), changing `cycles * 2` times a second, encoded with the page's own
 * writer and the browser's VP8 encoder at exact times (`encodeClip`). `page` must be on the site. A recording at real time
 * on a loaded runner holds fewer frames (5 a second and fewer were seen, at 30 asked for), which sample a 4 a second flash
 * so thinly that the clip itself flashes 1 or 2 times a second: the guard rightly does not act on it, and a test that waits
 * for it fails.
 */
export function exactFlashingClip(page, { cycles = 4, seconds = 3, fps = 30, width = 160, height = 90 } = {}, [low, high] = [0.25, 0.75]) {
  const count = Math.round(seconds * fps);
  const rgb = Array.from({ length: count }, (_, i) => {
    const light = Math.floor((i / fps) * 2 * cycles + 1e-9) % 2 === 1;
    return new Uint8Array(width * height * 3).fill(Math.round(255 * (light ? high : low)));
  });
  return encodeClip(page, { count, width, height, rgb }, { fps });
}

/**
 * Notes, for each draw of the page's picture, what the guard drew it with and what the page said, in `window.__trace`:
 * { draws, damp, centre: the canvas's middle pixel, note: whether #guard-note shows, retry: whether the button shows,
 * video: whether #video-flash-note shows }. The record is made in a microtask after the attribute changes, in the same
 * task as the draw, so the canvas still holds that draw's picture.
 */
export function traceDraws(page) {
  return page.evaluate(() => {
    window.__trace = [];
    const canvas = document.getElementById('picture');
    const copy = document.createElement('canvas');
    const context = copy.getContext('2d', { willReadFrequently: true });
    const seen = (id) => !document.getElementById(id).hidden;
    new MutationObserver(() => {
      copy.width = canvas.width;
      copy.height = canvas.height;
      context.drawImage(canvas, 0, 0);
      const [r, g, b] = context.getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1).data;
      window.__trace.push({
        draws: Number(canvas.dataset.draws || 0),
        damp: Number(canvas.dataset.damp),
        centre: [r, g, b],
        note: seen('guard-note'),
        retry: seen('guard-retry'),
        video: seen('video-flash-note'),
        time: document.getElementById('time').textContent,
        at: performance.now(),
      });
    }).observe(canvas, { attributes: true, attributeFilter: ['data-draws'] });
  });
}

/**
 * Notes the guard's own counts at each frame it counts, in `window.__figures` (HK-08): the second, whether it was a redraw,
 * the output's and the input's worst area of the last second, and `d`. For a wait that times out to say which of the guard's
 * two conditions (the output at 2 flashes, and more than the input) was not met. It wraps the page's own Guard class.
 */
export function traceFigures(page) {
  return page.evaluate(async () => {
    const { Guard } = await import('./lib/guard.js');
    window.__figures = [];
    const finish = Guard.prototype.finish;
    Guard.prototype.finish = function (blocks, seconds, repeat) {
      const figures = finish.call(this, blocks, seconds, repeat);
      window.__figures.push({ seconds: Number(seconds.toFixed(3)), repeat, output: figures.window.output.worstArea, input: figures.window.input.worstArea, d: this.d });
      return figures;
    };
  });
}

/** What `traceDraws` has noted so far. */
export const traced = (page) => page.evaluate(() => window.__trace.slice());

/**
 * `sensorium.flash.count` of block luminance, in the Python: `frames` is a list of lists of 576 numbers and `times` the
 * second of each. Returns {worst_block, worst_block_at, worst_share, whole_frame, over, over_area, frames}.
 */
export function pythonCount(folder, frames, times) {
  const file = path.join(folder, `count-${process.hrtime.bigint()}.json`);
  fs.writeFileSync(file, JSON.stringify({ times, frames }));
  try {
    return JSON.parse(uv(['web/tests/guardcount.py', file]));
  } finally {
    fs.rmSync(file, { force: true });
  }
}

/**
 * Installs `window.__guarded` on a page: draws a flat grey through a profile with `clip`, one frame at each of `times`,
 * with the guard or without it, and returns for each frame the second, the `d` it was drawn with, its output's block
 * luminance (576 numbers) and the first pixel of the bytes. `edits` maps a frame number to a function's source that
 * is run before that frame and may call `made.guard.retry()` or change `window.__intensity` (a test's hooks).
 */
export function installGuarded(page) {
  return page.evaluate(() => {
    window.__guarded = ({ profile, times, grey = 128, greys = null, moving = false, size = [64, 36], guard, blocks = true, intensity = 1, overrides = {}, repeats = [], jumps = [] }) => {
      const [width, height] = size;
      const made = window.sensorium.clip(profile, { allowFlicker: true, guard, blocks });
      const out = [];
      try {
        // The picture of frame `i`: a flat grey, or the grey of that frame in `greys`, or (`moving`) a gradient that moves a
        // little each frame and has the same mean in every block.
        const picture = (i) => {
          const bytes = new Uint8ClampedArray(width * height * 4);
          for (let p = 0; p < width * height; p++) {
            const x = p % width;
            const y = Math.floor(p / width);
            for (let c = 0; c < 3; c++) bytes[p * 4 + c] = moving ? (x * 3 + y * 2 + i * 5 + c * 40) % 256 : (greys ? greys[i] : grey);
            bytes[p * 4 + 3] = 255;
          }
          return bytes;
        };
        const frame = (seconds, repeat, i) => {
          const drawn = made.frame(new ImageData(picture(i), width, height), intensity, overrides, { seconds, repeat });
          out.push({ seconds, repeat, damp: drawn.damp ?? 1, blocks: Array.from(drawn.blocks?.output ?? []), data: moving ? Array.from(drawn.data) : null, pixel: drawn.data[0], inputBlock: drawn.blocks ? drawn.blocks.input[0] : null, videoFlash: made.guard?.videoFlash ?? false, hasBlocks: Boolean(drawn.blocks) });
        };
        times.forEach((seconds, i) => {
          if (jumps.includes(i)) made.guard?.jump(); // the visitor moved the video: the page tells the guard
          frame(seconds, false, i);
          for (const extra of repeats.filter((r) => r.after === i)) frame(seconds, true, i);
        });
        return { frames: out, acts: made.guard?.acts ?? [], stay: made.guard?.stay ?? false };
      } finally {
        made.dispose();
      }
    };
  });
}

/** The seconds of `frames` frames at `fps` a second, from 0. */
export const secondsOf = (frames, fps = 30) => Array.from({ length: frames }, (_, i) => i / fps);

/**
 * Slows the page's processor by `SENSORIUM_CPU_THROTTLE` times (the Chrome DevTools Protocol's
 * `Emulation.setCPUThrottlingRate`), when that is set, and does nothing when it is not (HK-24). For running the two tests of
 * a video that flashes by itself as a busy runner would: at 15 to 30 times the page draws 5 to 9 frames a second. Returns
 * the rate, 1 when it is not set.
 */
export async function throttle(page) {
  const rate = Number(process.env.SENSORIUM_CPU_THROTTLE || 1);
  if (rate > 1) {
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setCPUThrottlingRate', { rate });
  }
  return rate;
}
