// The test video (WB-15): a clip the page makes itself, frame by frame, from one photograph, so that a visitor can try the
// effects on something that moves without bringing a file. No video file exists: each frame is worked out in script from
// the photograph's bytes, by plain arithmetic, with no use of the graphics card. `web/tests/testclip.py` makes the same
// frames in the Python, and the tests hold the two to the same bytes.
//
// The clip, number for number (docs/work-orders/WB-15-test-clip-in-the-page.md, "The clip"):
// - 640 by 360, 24 frames a second, 240 frames, 10 seconds, looping. Frame i is at t = i / 24 seconds.
// - The slide: `frame_at(photo, 640, 360, u)` of tools/make_test_clip.py, with u = t / 5 up to 5 seconds and (10 - t) / 5
//   after, in 64-bit floats, rounded half to even as NumPy's `rint`.
// - The lights (since 2026-12-22, WB-58; a flat yellow disc before): three small lights that drift over the moss, so that
//   trails have something to follow. Each goes round an ellipse a whole number of times in the clip. At q, the square of a
//   pixel's distance from it over its radius's, it gives g = min(1, 1.35 / (1 + q)^2 * (1 - q / 25)^2), nothing from q 25 on,
//   and the byte is rint(f + g * colour * (1 - f / 255)): light laid over light, which never passes white.
//
// `frameAt` also makes the rating page's two pans (WB-17), `rise` and `across`, of 12 seconds at u = t / 12.
//
// The photograph is `photo.png` (CC0 1.0; web/README.md, "Files", gives its title, author and source). Since WB-60 a visitor
// can start from two others, a hillside and a room (`PLACES`; `scenes/SOURCES.md`): the same slide, with no lights. The page
// opens on the hillside (`OPENING`, the owner's word of 2026-12-22). A function here that is given no place means the moss:
// that is the clip the Python makes too, and the one the rating page's clips come from.
//
// Its sound (WB-28, AU-25): the sound of its place made in code (lib/sound/scenes.js), wind and three calls for the hillside,
// leaves, water and a bird for the moss, a clock and a quiet house for the room: 10 seconds that loop with the picture, so
// that a profile's `sound` list can be heard without a video of one's own.
import { decodePicture } from './image.js';
import { roundHalfEven } from '../effects/visual-noise.js';
import { sceneSound } from './sound/scenes.js';

export const WIDTH = 640;
export const HEIGHT = 360;
export const FPS = 24;
export const FRAMES = 240;
export const DURATION = FRAMES / FPS; // 10 seconds

const SLIDE = 0.1; // of the view's height, over u from 0 to 1 (tools/make_test_clip.py)
const ENLARGE = 0.05;

/** The lights: how often round in the clip, where on the way it starts, the middle and half-axes of its ellipse and its
 *  radius in pixels, and its colour. The first is the old disc's path. */
export const LIGHTS = [
  { turns: 2, from: 0, x: 320, y: 180, across: 192, down: 108, r: 16, colour: [255, 214, 140] },
  { turns: 2, from: 0.35, x: 250, y: 215, across: 150, down: 60, r: 8, colour: [170, 235, 255] },
  { turns: -1, from: 0.6, x: 400, y: 190, across: 180, down: 90, r: 7, colour: [255, 170, 215] },
];

/** The places a visitor can start from (WB-60): each photograph, by an address relative to this file, and the lights over it. */
export const PLACES = {
  hillside: { photo: new URL('../scenes/hillside.jpg', import.meta.url), lights: [] },
  moss: { photo: new URL('../photo.png', import.meta.url), lights: LIGHTS },
  room: { photo: new URL('../scenes/room.jpg', import.meta.url), lights: [] },
};

/** The place every visit opens on. */
export const OPENING = 'hillside';

const readings = new Map(); // place -> its photograph's pixels, a Promise of an ImageData, read on first use and kept

/** The pixels of a place's photograph, read once through the page's reading path (lib/image.js) on first use. */
export function readPhoto(place = 'moss') {
  if (!Object.hasOwn(PLACES, place)) throw new RangeError(`there is no place ${place}`);
  if (!readings.has(place)) {
    const reading = (async () => {
      const response = await fetch(PLACES[place].photo);
      if (!response.ok) throw new Error(`the photograph could not be read (the answer was ${response.status})`);
      return decodePicture(await response.blob());
    })();
    readings.set(place, reading);
    reading.catch(() => { readings.delete(place); }); // a failed read can be tried again
  }
  return readings.get(place);
}

/** The second of frame `i`. */
export const secondsOf = (i) => i / FPS;

/** The index of the frame on show at `seconds`, as a seek takes it: whole frames, held to the clip. */
export const indexAt = (seconds) => Math.min(FRAMES - 1, Math.max(0, Math.floor(seconds * FPS + 1e-9)));

/** `u` of the slide at `t` seconds: there and back, so that the loop has no jump. */
function slideAt(t) {
  return t <= 5 ? t / 5 : (10 - t) / 5;
}

// The scenes `frameAt` makes. `u` is where the slide is at `t` seconds, from 0 to 1, and `across` moves the view to the right
// in place of up. `test-video` is this clip's own slide; `rise` and `across` are the rating page's two pans of 12 seconds
// (WB-17; docs/work-orders/WB-17-the-rating-page.md, "Where this order chose"), with u = t / 12.
export const RATE_SECONDS = 12;
const SCENES = {
  'test-video': { u: slideAt, across: false },
  rise: { u: (t) => t / RATE_SECONDS, across: false },
  across: { u: (t) => t / RATE_SECONDS, across: true },
};

/**
 * The photograph (an ImageData) seen through a scene's view at `t` seconds, `width` by `height`, as RGBA bytes with alpha
 * 255. It is `frame_at` of tools/make_test_clip.py, step for step in the same order, in 64-bit floats rounded half to even.
 * In `across` the centre is `srcW / 2 + (u - 0.5) * SLIDE * viewH0` across and `srcH / 2` down, by the same arithmetic in the
 * same order (`web/tests/make_set.py` makes the same frames in the Python).
 */
export function frameAt(photo, width, height, scene, t) {
  const kind = SCENES[scene];
  if (!kind) throw new RangeError(`there is no scene ${scene}`);
  const srcW = photo.width;
  const srcH = photo.height;
  const src = photo.data;
  const u = kind.u(t);

  // The view, as frame_at works it out.
  const viewH0 = 0.9 * Math.min(srcH, (srcW * height) / width);
  const viewH = viewH0 / (1 + ENLARGE * u);
  const viewW = (viewH * width) / height;
  const centreY = kind.across ? srcH / 2 : srcH / 2 + (0.5 - u) * SLIDE * viewH0;
  const centreX = kind.across ? srcW / 2 + (u - 0.5) * SLIDE * viewH0 : srcW / 2;
  const rowTop = new Int32Array(height);
  const rowF = new Float64Array(height);
  for (let y = 0; y < height; y++) {
    let ys = centreY + ((y + 0.5) / height - 0.5) * viewH - 0.5;
    ys = Math.min(Math.max(ys, 0), srcH - 1);
    const y0 = Math.min(Math.floor(ys), srcH - 2);
    rowTop[y] = y0;
    rowF[y] = ys - y0;
  }
  const colLeft = new Int32Array(width);
  const colF = new Float64Array(width);
  for (let x = 0; x < width; x++) {
    let xs = centreX + ((x + 0.5) / width - 0.5) * viewW - 0.5;
    xs = Math.min(Math.max(xs, 0), srcW - 1);
    const x0 = Math.min(Math.floor(xs), srcW - 2);
    colLeft[x] = x0;
    colF[x] = xs - x0;
  }

  const out = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const fy = rowF[y];
    const gy = 1 - fy;
    const upper = rowTop[y] * srcW;
    const lower = upper + srcW;
    for (let x = 0; x < width; x++) {
      const fx = colF[x];
      const gx = 1 - fx;
      const a = (upper + colLeft[x]) * 4;
      const b = (lower + colLeft[x]) * 4;
      const o = (y * width + x) * 4;
      for (let k = 0; k < 3; k++) {
        const top = src[a + k] * gx + src[a + 4 + k] * fx;
        const bottom = src[b + k] * gx + src[b + 4 + k] * fx;
        out[o + k] = top * gy + bottom * fy; // a Uint8ClampedArray rounds half to even and holds to 0 to 255 by itself (PF-05)
      }
      out[o + 3] = 255;
    }
  }
  return out;
}

/**
 * Frame `i` (0 to 239) of the clip from the photograph's pixels (an ImageData), as RGBA bytes with alpha 255: the
 * photograph through `frameAt` at the clip's own slide, and then the lights.
 */
export function makeFrame(photo, i, lights = LIGHTS) {
  if (!Number.isInteger(i) || i < 0 || i >= FRAMES) throw new RangeError(`the test video has frames 0 to ${FRAMES - 1}, not ${i}`);
  const width = WIDTH;
  const height = HEIGHT;
  const t = i / FPS;
  const out = frameAt(photo, width, height, 'test-video', t);

  // The lights, one after another. Beyond 5 times its radius a light adds nothing, so only the box round it is worked.
  for (const light of lights) {
    const angle = 2 * Math.PI * (light.turns * t / DURATION + light.from);
    const cx = light.x + light.across * Math.cos(angle);
    const cy = light.y + light.down * Math.sin(angle);
    const reach = 5 * light.r;
    const x0 = Math.max(0, Math.floor(cx - reach));
    const x1 = Math.min(width - 1, Math.ceil(cx + reach));
    const y0 = Math.max(0, Math.floor(cy - reach));
    const y1 = Math.min(height - 1, Math.ceil(cy + reach));
    for (let y = y0; y <= y1; y++) {
      const dy = y - cy;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        const q = (dx * dx + dy * dy) / (light.r * light.r);
        if (q >= 25) continue;
        const near = 1 + q;
        const edge = 1 - q / 25;
        const g = Math.min(1, (1.35 / (near * near)) * (edge * edge));
        const o = (y * width + x) * 4;
        for (let k = 0; k < 3; k++) out[o + k] = roundHalfEven(out[o + k] + g * light.colour[k] * (1 - out[o + k] / 255));
      }
    }
  }
  return out;
}

/** Makes frames from one photograph and keeps the last one it made, so that asking for it again does not make it again. */
export class FrameMaker {
  constructor(photo, lights = LIGHTS) {
    this.photo = photo;
    this.lights = lights;
    this.kept = null; // { index, data }
    this.made = 0; // how many frames it has worked out, for the tests
  }

  /** The bytes of frame `i`, kept: a caller must not change them. */
  bytes(i) {
    if (this.kept?.index !== i) {
      this.kept = { index: i, data: makeFrame(this.photo, i, this.lights) };
      this.made += 1;
    }
    return this.kept.data;
  }

  /** A new ImageData of frame `i`, a copy of the kept bytes. */
  image(i) {
    return new ImageData(new Uint8ClampedArray(this.bytes(i)), WIDTH, HEIGHT);
  }
}

const sounds = new Map(); // place and rate -> that place's sound, made on first use and kept

/**
 * The test video, with what the page uses of `Clip` (lib/video.js), in the same meanings: `width`, `height`, `duration`,
 * `time`, `paused`, `frameTime`, `grab()`, `play()`, `pause()`, `seek(seconds)`, `watch(callback)`, `dispose()`, and
 * `events`, where `play`, `pause` and `seeked` are fired as a video fires them. It never ends: after frame 239 comes 0.
 *
 * Its clock. The frame on show is a whole frame, and its index changes in two places only: the animation-frame step inside
 * `watch`, and `seek`. `frameTime`, `time` and `grab()` read that index and never the clock, so that a caller that grabs a
 * frame and then reads `frameTime` gets that frame's own second. Playing, the index is `(start + floor(elapsed * 24)) %
 * 240`, `elapsed` the seconds of `performance.now()` since `play()` or since a seek while playing, and `start` the index
 * then. A frame the page is too slow to draw is skipped, as a video's is.
 */
export class TestClip {
  constructor(photo, place = 'moss') {
    this.place = place;
    this.maker = new FrameMaker(photo, PLACES[place].lights);
    this.events = new EventTarget();
    this.width = WIDTH;
    this.height = HEIGHT;
    this.duration = DURATION;
    this.shown = 0; // the index of the frame on show
    this.playing = false;
    this.start = 0; // the index when the clock was last taken
    this.began = 0; // performance.now() then
    this.seeks = 0; // how many seeks there have been, so that `watch` calls back for a seek to the frame on show
    this.disposed = false;
    this.maker.bytes(0); // the first frame is ready before the clip is handed over
  }

  get time() { return secondsOf(this.shown); }
  get frameTime() { return secondsOf(this.shown); }
  get paused() { return !this.playing; }

  /** The clip's second by its own clock, between frames too, from 0 up to 10: what its sound follows. */
  get seconds() {
    if (!this.playing) return this.time;
    return (secondsOf(this.start) + (performance.now() - this.began) / 1000) % DURATION;
  }

  /**
   * The clip's sound at `rate` samples a second: its place's, two Float32Arrays as long as the clip. It is made once a page and
   * kept, since it is made on the page's main thread: a caller must not change it.
   */
  makeSound(rate) {
    const key = `${this.place} ${rate}`;
    if (!sounds.has(key)) sounds.set(key, sceneSound(this.place, rate, DURATION, 2));
    return sounds.get(key);
  }

  /** The frame on show, as a new ImageData (a copy: changing it changes nothing kept), with every alpha 255. */
  grab() { return this.maker.image(this.shown); }

  /** Starts the clock from the frame on show. */
  async play() {
    if (this.disposed || this.playing) return;
    this.playing = true;
    this.start = this.shown;
    this.began = performance.now();
    this.events.dispatchEvent(new Event('play'));
  }

  /** Stops the clock: the frame on show stays. */
  pause() {
    if (!this.playing) return;
    this.playing = false;
    this.events.dispatchEvent(new Event('pause'));
  }

  /**
   * Moves to the frame at `seconds` (whole frames: `floor(seconds * 24 + 1e-9)`, held to 0 to 239), makes it, and resolves
   * once `seeked` has been fired, after the frame is ready. While playing, the clock is taken again from there. The next
   * call of a `watch` callback is for that frame.
   */
  seek(seconds) {
    if (this.disposed) return Promise.resolve();
    this.shown = indexAt(Number(seconds) || 0);
    this.seeks += 1;
    if (this.playing) {
      this.start = this.shown;
      this.began = performance.now();
    }
    this.maker.bytes(this.shown);
    return new Promise((resolve) => {
      setTimeout(() => {
        if (!this.disposed) this.events.dispatchEvent(new Event('seeked'));
        resolve();
      }, 0);
    });
  }

  /** The index the clock gives now, while playing. */
  clockIndex() {
    const elapsed = (performance.now() - this.began) / 1000;
    return (this.start + Math.floor(elapsed * FPS)) % FRAMES;
  }

  /**
   * Calls `callback()` on an animation frame in which the frame on show has changed, once, for the newest frame, until
   * `stop()`. It is never called twice in a row for one index unless a seek came between. A callback that throws does not
   * end the calls.
   */
  watch(callback) {
    let live = true;
    let called = null; // the index last called for
    let seen = this.seeks;
    const step = () => {
      if (!live || this.disposed) return;
      try {
        if (this.playing) this.shown = this.clockIndex();
        if (this.shown !== called || this.seeks !== seen) {
          called = this.shown;
          seen = this.seeks;
          callback();
        }
      } finally {
        if (live && !this.disposed) requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
    return () => { live = false; };
  }

  /** Stops the clip and lets go of its frame. */
  dispose() {
    if (this.disposed) return;
    this.playing = false;
    this.disposed = true;
    this.maker.kept = null;
  }
}

/** Makes the test video of a place, paused at frame 0, once its photograph has been read. */
export async function openTestClip(place = 'moss') {
  return new TestClip(await readPhoto(place), place);
}

const testMakers = new Map(); // place -> its FrameMaker

/** Frame `i` of a place's clip as a new ImageData, through the code `TestClip` uses (the page's `window.sensorium.testFrame`). */
export async function testFrame(i, place = 'moss') {
  const photo = await readPhoto(place);
  if (!testMakers.has(place)) testMakers.set(place, new FrameMaker(photo, PLACES[place].lights));
  return testMakers.get(place).image(i);
}
