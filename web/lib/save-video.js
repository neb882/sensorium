// Saving a video from the page (WB-27). The save does not record the screen: it goes through the video's frames one by
// one at their own times, draws each through the render with that frame's seconds and the effects' memory carried from
// frame to frame (one Session, as `clip` does), off-screen and without the flash guard's softening, encodes it with
// WebCodecs and writes the file with the page's own writers. Where an MP4 is asked for and the browser can make the whole of it
// (WB-72) that is H.264 and AAC (`H264`, lib/mp4.js), and otherwise a WebM (`VideoEncoder`: AV1 where the browser has it, else VP9,
// else VP8; WB-37, `VIDEO_CODECS`; lib/webm.js) with Opus. The video's sound, or a scene's, goes
// into the file as it is, in time (decoded with `decodeAudioData` and encoded with `AudioEncoder`), where the
// browser can. Where the profile changes the sound and the visitor has not turned that off (WB-28), the sound put in the
// file is the changed sound, made from the decoded sound cut to the picture's length by the same modules that make what is
// heard (lib/sound/render.js and its loudness guard; lib/sound/save-sound.js, in a worker of the save's own, WB-73), and written `LOSSY_MARGIN` down, as the command line writes Opus.
// Where "Level the sound" is ticked (AU-16) the cut sound is levelled first, at its own rate, by the same function
// (lib/sound/guard.js, `level`), and the caps are the levelled sound's; its gain is not held to the playing track's, since
// the span and the rate differ. Levelled sound is written `LOSSY_MARGIN` down too.
// The whole clip is counted for flashing
// by the page's counter (lib/flash.js) as it is drawn, and the result says whether it breaks the command line's rule.
//
// How each frame of a chosen video is reached: a second <video> of the same file, muted, plays; in the
// `requestVideoFrameCallback` that presents a frame it is paused at once, the frame is read and drawn, and only then does
// it play on to the next. The video waits while a frame is drawn, so a slow card skips nothing. A frame the browser skips
// all the same (`getVideoPlaybackQuality().droppedVideoFrames` rises, `presentedFrames` steps by more than 1, or the frame's
// time is later than the last frame given by more than GAP times the smallest step between two frames given so far) is gone
// back for: the paused video is moved to just before the frame it reached, which shows the frame before it, and so on back to
// the last frame given; those frames are then read in order and the video plays on (`VideoFrames.skipped`). [Until
// 2026-12-04 one skipped frame started the whole save again at half the speed, and after three such starts the save gave
// up: a long or heavy video could not be saved at all.] Only where a frame gone back for is not the one the browser then
// shows does the save start again at half the speed, up to RETRIES times. [The check of gaps is for a skip the browser does
// not count: on CI's runner (2026-12-07, HK-13) a frame was skipped with neither count moved, and the save ended "done"
// without it. A clip whose times are uneven is taken for skips by it at times; going back then finds nothing between the two
// frames, so it costs time and gives the same frames.] A move for a frame gone back for can show another frame. [HK-13: on
// a clip with uneven times Chrome showed, after a move, the first frame whose estimated end is past the time asked for, with a
// frame's length estimated at about the mean step, so a frame after a short one was not shown by a move to the middle of its own
// span.] So the first move is made once and waited on for BRIEF, and where it does not show the frame the video is played to it,
// slowly (`goBack`). That play also finds a frame that the steps back passed over. It has LOOK at the most and never ends a save:
// there may be no such frame. [Until 2026-12-25 each move was waited on for SETTLE and made three times, so the save stood still
// for 3 seconds a move: on some clips whose first steps were a few milliseconds long, for 15 seconds or more before the third
// frame.] The steps back and the move to the video's end keep SETTLE.
// A frame given while the video plays is checked against the frame the video has on show when it is read, by the time
// of a `VideoFrame` made from the element, whose picture is the one read (`read`). Where the two are not the same
// frame, the picture is not used: the paused video is moved back to the frame given, as for a skipped frame, read
// there, and plays on from it, so the frame that was on show is given next in its turn. [HK-13, HK-14: a short frame
// can be read after the next one is on show. The callback that presents a frame of 19 ms can run when the next frame is
// already shown, and the save then wrote the next frame's picture at the short frame's time.] The time of a `VideoFrame` is
// taken only once it has been checked in the save, on the first frame read while the video is paused, against the time of
// the callback that presented that frame (`checkClock`); where the two differ, the frames of the whole save are drawn from the
// element and not checked. [HK-15: in Chrome the two are equal to the microsecond.] A frame gone back for is read in
// the same way (`pictureOf`): no picture is kept that a checked clock does not give to the frame asked for, and a save that cannot
// have that frame ends in words.
// In Firefox 155 every such `VideoFrame` has the time 0, a move is told of by the time moved to, and a frame can be told of in play
// before it is on show. There the save takes each frame's time from the play, moves the video to just after it and reads the picture
// at rest, with no steps back (`frozen`). Firefox decodes most files (below), so this is for the few that it cannot.
// A frame that the next one follows by less than the display can show (2 ms in the test) may be left out: the browser did not
// put it on show in play, and no check tells of it (HK-15, a known limit). The frames either side keep their own times. Among
// pictures that stand still for a second, one that stands for up to about 80 ms can be left out too (docs/page/saving.md).
// The test video is made frame by frame, and a chosen photo's video (WB-72, `PhotoFrames`) is the photo again and again.
// Where the browser can, a chosen video's frames are not played but decoded from the file (WB-55, `DecodedFrames`): lib/demux.js
// lists the compressed frames of the file's first video track, and WebCodecs' `VideoDecoder` decodes them in a hidden page as in
// a shown one, so such a save goes on behind other windows. Where the browser does not know a video's turn, the save turns each
// frame. `saveVideo`'s `reader` chooses; a decoder that fails starts the save again with the played reader above.
// A played save waits while the page is hidden (HK-16, `TabWait`): a browser calls neither `requestVideoFrameCallback` nor
// `requestAnimationFrame` for a hidden tab, and slows its timers. Each step of a save that waits on the browser (the wait for the
// first frame, a move, a play to the next frame, a read of a frame not yet drawn, the test video's turn between frames) runs
// while the page is shown: where the page turns hidden, the step is called off at once (the save's video paused, its timers
// cleared), and it is done again from the start, with fresh timers, once the page is shown. No timer counts hidden time.
import { Session, picturesReady, picturesDone } from './render.js';
import { settledValues, closedValues, closedLight, courseDark, courseInfo } from './profile.js';
import { createSettle, createEyes } from './settle.js';
import { heardAt } from './sound/features.js';
import { FlashCounter, LIMIT, AREA, shareOver } from './flash.js';
import { WebmWriter, chunkBytes, opusHead } from './webm.js';
import { Mp4Writer } from './mp4.js';
import { MOST_CHANNELS } from './sound/render.js';
import { soundToWrite, readsSamples } from './sound/save-sound.js';
import { readVoices, usesRecorded } from './sound/voices.js';
import { readContainer, frameBytes } from './demux.js';
import { sceneSound } from './sound/scenes.js';
import { makeFrame, FPS as TEST_FPS, FRAMES as TEST_FRAMES, WIDTH as TEST_WIDTH, HEIGHT as TEST_HEIGHT } from './test-clip.js';

export const SOUND_RATE = 48000; // Opus's own rate: the sound is decoded at it
const KEY_EVERY = 2; // seconds between key frames
const RETRIES = 3; // starts again at half the speed after a frame that could not be gone back for, this many times
const BEFORE = 0.001; // seconds before a frame's time: a move there shows the frame before it
const WITHIN = 0.0005; // seconds: two frame times this close are one frame's, whatever the rounding
const TRIES = 3; // a move that shows no frame asked for is made again, from another frame, this many times in all (`find`)
const SETTLE = 1000; // milliseconds after a move has ended with no frame taken: none is coming (`waits.settle`)
const BRIEF = 100; // the same, where there is another way to the frame (`waits.brief`; guessed)
const MOST_BACK = 600; // the most frames gone back for after one skip
const STALL = 15000; // milliseconds with no frame and no end: the video has stopped giving frames (`waits.stall`)
const LOOK = 1000; // milliseconds: the longest play for a frame that may not be there (`waits.look`; guessed)
/** The waits a save keeps where none are given: only a test gives others (HK-16). */
export const WAITS = { stall: STALL, settle: SETTLE, brief: BRIEF, look: LOOK };
const SLOW = 0.1; // seconds: a stretch played again lasts this long at the least (`look`), and only a longer wait is moved ahead over (`goBack`; guessed)
const SLOWEST = 0.0625; // the lowest `playbackRate` that Chrome takes
const RUN_UP = 0.005; // seconds of the video played before a frame that is played to (`goBack`; guessed)
const GAP = 1.5; // a frame later than the last one given by more than this many times the smallest step given follows a skip (guessed)
const STEADY = 0.002; // seconds: two steps no further apart than this are as long as each other, whatever the rounding (`goBack`; guessed)
const HALF = 0.04; // seconds: where the steps are steady, a wait longer than this is moved ahead over too (`goBack`; guessed)
const JUST = 0.004; // seconds after a frame's time: the first move for it goes there at the latest (`goBack`; guessed)

/**
 * The codecs a save tries, in order, and how each is driven (WB-37): the first that `VideoEncoder.isConfigSupported` takes
 * for the picture's size is used. AV1 and VP9 are held at a fixed quantizer (WebCodecs' `bitrateMode: 'quantizer'`, 0 to 63),
 * since their rate control spent far less than the bit rate asked on a dim, smooth wall and left it in flat 8 by 8 patches.
 * VP8 takes no quantizer in the browsers tried, and is driven by `bitrateFor`'s rate, as before. `codec(big)` is the
 * codec string, at level 4.0 for a picture of at most 2048 by 1152 and at level 5.1 for a larger one (`big`).
 * [Measured in WB-37 on a dim wall through deliriants-draft at 0.05, frame 25 (docs/reports/WB-37.md): VP8 left 0.43 of
 * its blocks flat, VP9 at quantizer 16 with the dither 0.15, AV1 at 12 with the dither 0.02, at 1.5 times VP8's size. AV1
 * at 14 and 16 gave the same file as each other, 0.06 flat; at 10 the same as at 12. Measured again in DR-18, the draft
 * lighter: AV1 at 12 with the dither of 0.9 left 0.052, at 9 to 11 gave the same file, and at 8 left 0.035 at 12 times the
 * bytes. The dither was raised instead (`DITHER`): 0.021 for AV1 at 12, 0.138 for VP9 at 16 (docs/reports/DR-18.md).]
 */
export const VIDEO_CODECS = [
  { name: 'AV1', track: 'V_AV1', option: 'av1', quantizer: 12, codec: (big) => (big ? 'av01.0.13M.08' : 'av01.0.08M.08') },
  { name: 'VP9', track: 'V_VP9', option: 'vp9', quantizer: 16, codec: (big) => (big ? 'vp09.00.51.08' : 'vp09.00.40.08') },
  { name: 'VP8', track: 'V_VP8', option: null, quantizer: null, codec: () => 'vp8' },
];

/**
 * H.264, the picture of an MP4 file (WB-72), as VIDEO_CODECS: High, then Main, then Baseline, at level 4.2 for a picture of at most 8,704
 * blocks of 16 by 16 and at level 5.1 for a larger one. It is held at a bit rate and not at a quantizer: docs/reports/WB-72.md has what
 * that costs on a dim wall.
 */
export const H264 = ['64', '4d', '42'].map((profile) => ({
  name: 'H.264', track: 'avc1', option: null, quantizer: null,
  codec: (big, width, height) => `avc1.${profile}${profile === '42' ? 'e0' : '00'}${Math.ceil(width / 16) * Math.ceil(height / 16) > 8704 ? '33' : '2a'}`,
}));
export const H264_BITS = 0.3; // bits for each pixel of each frame at 30 a second, at least 2 and at most 40 million a second (guessed)

/**
 * The dither added to the luma before it is rounded (`toI420`), in levels from crest to trough: at most 0.575 of a level
 * either way, so that no pixel is rounded more than one level from where it would be. It is the same fixed pattern on every frame (`ditherAt`, a whole-number hash
 * of the place), so a save stays repeatable and a still picture stays still. [It breaks the runs of equal values that a
 * smooth dim surface rounds to, which the encoders otherwise keep as flat blocks (WB-37). A pattern that changed every frame
 * cost more bits and left more flat blocks than a fixed one. 1.15 since DR-18, 0.9 before: the smallest tried that leaves
 * the dim wall at 0.03 flat or less, at 1.07 times the bytes on a moving hillside.]
 */
export const DITHER = 1.15;
export { soundToWrite, LOSSY_MARGIN } from './sound/save-sound.js';

/** The save was stopped by the visitor. */
export class Stopped extends Error {
  constructor() {
    super('Saving was stopped. No file was made.');
    this.name = 'Stopped';
  }
}

/** The browser dropped a frame while the save went through them. */
class Dropped extends Error {
  /** `why`: what was not shown, in words a visitor can pass on. It ends the page's message where the save gives up. */
  constructor(why) {
    super(why);
    this.why = why;
  }
}

/** The H.264 encoder said that it could and then failed, or gave no picture: the save starts again as a WebM (WB-72). */
class PictureFailed extends Error {
  constructor(cause) {
    super(cause?.message ?? String(cause));
    this.name = 'PictureFailed';
  }
}

/**
 * `promise`'s value, or `Stopped` at once where the save is stopped: for a wait on the browser that nothing else ends, such as a long
 * sound being read or an encoder that has stopped answering (WB-72). What the promise does afterwards is let go.
 */
function orStopped(promise, signal) {
  promise.catch(() => {});
  if (!signal) return promise;
  return new Promise((resolve, reject) => {
    const stop = () => reject(new Stopped());
    if (signal.aborted) { stop(); return; }
    signal.addEventListener('abort', stop, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', stop));
  });
}

const at = (seconds) => `${seconds.toFixed(3)} seconds`;

/** Whether this browser has what a save needs: WebCodecs' video encoder and frames made from bytes. */
export function canSave() {
  return typeof VideoEncoder === 'function' && typeof VideoFrame === 'function';
}

/** A bit rate for a picture of this size at this rate: generous, so that a frame comes back close to what was drawn. */
export function bitrateFor(width, height, fps) {
  return Math.round(Math.min(40e6, Math.max(2e6, width * height * fps * 0.5)));
}

/**
 * A smaller file (the Save panel's "Smaller file"): the quantizer of AV1 and VP9 is this much higher, and VP8's bit rate
 * this share of `bitrateFor`'s. Guessed: nobody has compared the files by eye.
 */
export const SMALLER = { quantizer: 18, bitrate: 0.4 };

/** The heights the Save panel offers below a picture's or a video's own. */
export const SAVE_HEIGHTS = [1920, 1440, 1080, 720, 480, 360];

/**
 * The size a picture of `width` by `height` is saved at for a wanted height: its own where `wanted` is 0 or not below its
 * height, and otherwise `wanted` high and as wide as keeps its shape, both rounded to even numbers of at least 2.
 */
export function sizeFor(width, height, wanted = 0) {
  if (!(wanted > 0) || wanted >= height) return { width, height };
  const even = (v) => Math.max(2, 2 * Math.round(v / 2));
  return { width: even((width * wanted) / height), height: even(wanted) };
}

/** The most pixels the Save panel's list opens on (WB-66). Guessed: 1080p and 1440 by 1920 are under it, 4K and a phone's photo over. */
export const OPENS_AT_MOST = 3.2e6;

/**
 * The height the Save panel's list opens on for a picture or video of `width` by `height`: the first of `offered` (0 for its own size,
 * then heights from the tallest) whose picture has at most OPENS_AT_MOST pixels, or the last where none has. [Drawing 12
 * megapixels takes 1.7 to 3.6 GB of graphics memory (docs/reports/WB-66.md), which a phone may not have.]
 */
export function openingHeight(width, height, offered = [0, ...SAVE_HEIGHTS.filter((h) => h < height)]) {
  const fits = offered.find((wanted) => { const at = sizeFor(width, height, wanted); return at.width * at.height <= OPENS_AT_MOST; });
  return fits ?? offered.at(-1) ?? 0;
}

/**
 * The colour space the saved picture is written in: BT.601's matrix at limited range (16 to 235), with sRGB's primaries and
 * curve, since the bytes are sRGB. The page makes the YUV itself (`toI420`) and the file says so (lib/webm.js, Colour).
 * [The encoder's own conversion of RGBA wrote full range, which ffmpeg read as limited: every frame came out 14 levels dark.
 * Limited range with BT.601 is what a player assumes of a video that says nothing, so the file reads the same either way.]
 */
export const COLOUR = { matrix: 'smpte170m', primaries: 'bt709', transfer: 'iec61966-2-1', fullRange: false };

/**
 * RGBA bytes to the planes of I420 (Y, then U and V at half the width and height, rounded up) in BT.601 at limited range.
 * The chroma of each 2 by 2 square is that of the mean of its pixels. `dither` (levels, crest to trough) adds
 * `dither * ditherAt(x, y)` to each luma before it is rounded; 0, the default, adds nothing.
 */
export function toI420(data, width, height, dither = 0) {
  const cw = Math.ceil(width / 2);
  const ch = Math.ceil(height / 2);
  const out = new Uint8Array(width * height + 2 * cw * ch);
  const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
  for (let y = 0, p = 0, q = 0; y < height; y++) {
    for (let x = 0; x < width; x++, p++, q += 4) {
      const d = dither ? dither * ditherAt(x, y) : 0;
      out[p] = clamp(16 + 0.256788 * data[q] + 0.504129 * data[q + 1] + 0.0979059 * data[q + 2] + d);
    }
  }
  const u = width * height;
  const v = u + cw * ch;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let dy = 0; dy < 2; dy++) {
        const yy = 2 * y + dy;
        if (yy >= height) continue;
        for (let dx = 0; dx < 2; dx++) {
          const xx = 2 * x + dx;
          if (xx >= width) continue;
          const q = (yy * width + xx) * 4;
          r += data[q]; g += data[q + 1]; b += data[q + 2]; n += 1;
        }
      }
      r /= n; g /= n; b /= n;
      out[u + y * cw + x] = clamp(128 - 0.148223 * r - 0.290993 * g + 0.439216 * b);
      out[v + y * cw + x] = clamp(128 + 0.439216 * r - 0.367788 * g - 0.0714274 * b);
    }
  }
  return out;
}

/** A number from -0.5 to under 0.5 for the pixel at (x, y): a whole-number hash of the place, the same every time. */
export function ditherAt(x, y) {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296 - 0.5;
}

/**
 * What a video with the original beside it may come to (WB-46): twice its width. AV1 level 5.1, which `videoConfig` asks
 * for above 2048 by 1152, allows 8,912,896 pixels a picture and 8192 across (the AV1 specification's level table, Annex A).
 * The rule only keeps the Save panel from offering a size no encoder takes; the real gate stays `isConfigSupported`.
 */
export const BESIDE_LIMIT = { pixels: 8912896, width: 8192 };

/** Whether a picture of `width` by `height` fits in `limit` when saved twice as wide, with the original beside it. */
export function fitsBeside(width, height, limit = BESIDE_LIMIT) {
  return 2 * width * height <= limit.pixels && 2 * width <= limit.width;
}

let besideLimit = BESIDE_LIMIT;

/** The limit the Save panel holds sizes to; a test replaces it with `setBesideLimit` (and puts BESIDE_LIMIT back after). */
export const getBesideLimit = () => besideLimit;
export function setBesideLimit(limit = BESIDE_LIMIT) { besideLimit = limit; }

/** `changed` with `original` on its left, as RGBA bytes twice as wide (both `width` by `height`). */
export function placeBeside(original, changed, width, height) {
  const wide = new Uint8ClampedArray(width * height * 8);
  const row = width * 4;
  for (let y = 0; y < height; y++) {
    wide.set(original.subarray(y * row, (y + 1) * row), y * row * 2);
    wide.set(changed.subarray(y * row, (y + 1) * row), y * row * 2 + row);
  }
  return wide;
}

/** The encoder's settings for `plan` (one of VIDEO_CODECS) at this size, for a smaller file where `smaller` is true. */
export function videoConfig(plan, width, height, smaller = false) {
  const big = width * height > 2048 * 1152;
  const config = { codec: plan.codec(big, width, height), width, height, framerate: 30, latencyMode: 'quality' };
  if (H264.includes(plan)) {
    // With start codes, since the record Firefox gives in their place is malformed (lib/mp4.js).
    const bits = Math.min(40e6, Math.max(2e6, width * height * 30 * H264_BITS));
    return { ...config, avc: { format: 'annexb' }, bitrateMode: 'variable', bitrate: Math.round(bits * (smaller ? SMALLER.bitrate : 1)) };
  }
  const rate = Math.round(bitrateFor(width, height, 30) * (smaller ? SMALLER.bitrate : 1));
  return plan.quantizer === null ? { ...config, bitrate: rate } : { ...config, bitrateMode: 'quantizer' };
}

/**
 * The first of VIDEO_CODECS (or of those named in `names`, e.g. ['VP9', 'VP8']) that this browser can encode at this size,
 * as { plan, config, quantizer }, or null. `quantizer` is the one its frames are held at (null for VP8), higher for a
 * smaller file where `smaller` is true. `plans` is H264 for an MP4 file.
 */
export async function chooseVideoCodec(width, height, names = null, smaller = false, plans = VIDEO_CODECS) {
  for (const plan of plans) {
    if (names && !names.includes(plan.name)) continue;
    const config = videoConfig(plan, width, height, smaller);
    let supported = false;
    try { supported = (await VideoEncoder.isConfigSupported(config)).supported === true; } catch { supported = false; }
    if (supported) return { plan, config, quantizer: plan.quantizer === null ? null : plan.quantizer + (smaller ? SMALLER.quantizer : 0) };
  }
  return null;
}

/** A step that waits `ms` milliseconds: { promise, cancel }, for `TabWait.whileShown`. */
function pause(ms) {
  let timer;
  const promise = new Promise((resolve) => { timer = setTimeout(resolve, ms); });
  return { promise, cancel: () => clearTimeout(timer) };
}

const HIDDEN = Symbol('hidden');

/**
 * The wait of one save for its page to be shown (HK-16). `whileShown(start)` runs a step while the page is shown: `start()`
 * gives { promise, cancel }; where the page turns hidden before the promise settles, `cancel` is called at once, and the step
 * is started again once the page is shown. `shown()` resolves once the page is shown. While it waits, `onWait(true)` is called
 * once, and `onWait(false)` once the page is shown again. `signal` ends a wait with `Stopped`, and a step under way too, at once.
 * [Until 2026-12-25 the step ran to its own end first, for up to 15 seconds.]
 */
class TabWait {
  constructor(signal = null, onWait = null) {
    this.signal = signal;
    this.onWait = onWait;
    this.waiting = false;
    this.waiters = [];
    this.stopStep = null; // ends the step under way with an error
    this.listener = () => {
      if (document.hidden || !this.waiting) return;
      this.waiting = false;
      this.onWait?.(false);
      for (const waiter of this.waiters.splice(0)) waiter.resolve();
    };
    this.stopper = () => {
      this.stopStep?.(new Stopped());
      for (const waiter of this.waiters.splice(0)) waiter.reject(new Stopped());
    };
    document.addEventListener('visibilitychange', this.listener);
    signal?.addEventListener('abort', this.stopper);
  }

  /** Resolves at once where the page is shown, and otherwise when it is; rejects with `Stopped` where the save is stopped. */
  shown() {
    if (!document.hidden) return Promise.resolve();
    if (this.signal?.aborted) return Promise.reject(new Stopped());
    if (!this.waiting) {
      this.waiting = true;
      this.onWait?.(true);
    }
    return new Promise((resolve, reject) => this.waiters.push({ resolve, reject }));
  }

  /** Calls `then` once where the page turns hidden; returns what takes the call back. */
  onHide(then) {
    const listener = () => { if (document.hidden) then(); };
    document.addEventListener('visibilitychange', listener);
    return () => document.removeEventListener('visibilitychange', listener);
  }

  /** The value of `start()`'s promise, started again from the start after each hidden stretch. */
  async whileShown(start) {
    for (;;) {
      await this.shown();
      if (document.hidden) continue;
      let step = null;
      let hid = false;
      let off;
      const calledOff = new Promise((resolve, reject) => {
        off = this.onHide(() => { hid = true; step?.cancel(); resolve(HIDDEN); });
        this.stopStep = reject;
      });
      try {
        step = start();
        if (hid) step.cancel(); // hidden while the step was being started
        const value = await Promise.race([step.promise, calledOff]);
        if (value !== HIDDEN) return value;
      } finally {
        off();
        this.stopStep = null;
      }
    }
  }

  close() {
    document.removeEventListener('visibilitychange', this.listener);
    this.signal?.removeEventListener('abort', this.stopper);
    this.stopper();
  }
}

/**
 * Where to move the video to be shown each frame of `times` (frame times in order): { seconds, to }, with `to` the middle
 * of the frame's span, half way to the frame after it. For the last of them, which has no known frame after it, the span
 * is taken to be as long as the one before it (from `before`, the frame given last, where it is the only one), and `to`
 * is never past `duration`. [A move to just after a frame's own time showed the frame before it on CI's runner, three
 * times in three (2026-12-04): a frame's time in a file is rounded, and so is the length of the frame before it, so the
 * browser can take the frame before to reach that far. The middle is clear of both roundings.]
 */
export function moveTargets(times, before, duration) {
  return times.map((seconds, i) => {
    if (i + 1 < times.length) return { seconds, to: (seconds + times[i + 1]) / 2 };
    const earlier = i > 0 ? times[i - 1] : before;
    const span = earlier === null || earlier === undefined ? 2 * WITHIN : seconds - earlier;
    const to = seconds + span / 2;
    return { seconds, to: Number.isFinite(duration) ? Math.max(seconds, Math.min(to, duration)) : to };
  });
}

/** The frames of a chosen video file, one at a time, each read while the video is paused on it. */
class VideoFrames {
  constructor(file, width, height, rate, tab, waits = WAITS, moves = []) {
    this.file = file;
    this.moves = moves; // every move of the video, { reason, to }, kept by `saveVideo` across its tries (HK-19)
    this.tab = tab; // the wait for the page to be shown (HK-16)
    this.waits = waits; // { stall, settle, brief, look } in milliseconds
    this.width = width;
    this.height = height;
    this.rate = rate;
    this.url = null;
    this.video = null;
    this.last = null; // the time of the last frame given
    this.step = null; // the smallest time between two frames given one after the other, null before two are given
    this.longest = 0; // the longest such time
    this.span = null; // the time between the last two frames given, null before two are given
    this.leap = -1; // where a still was moved ahead to, and a little more (`goBack`): before a frame sooner than that others may be passed over
    // The frames to go back for, in order, each { seconds, to }: the ones the browser skipped, then the one it showed; `more` where
    // it counts more skipped than were found.
    this.back = [];
    this.told = null; // what the browser said of the frame it told the save of last, taken or passed over
    this.hid = false; // whether the browser counted a frame skipped just before the one that a play told of last
    this.passed = []; // the times of the frames the last `find` passed over, for the words of a save that gives up
    this.clock = null; // whether a `VideoFrame`'s time is the presenting callback's (`checkClock`): null until known
    this.unproven = false; // the two were found the same at time 0 alone, as they are for a clock that never moves
    this.frozen = false; // the clock never moves: every `VideoFrame` of the video has the time 0
    this.moved = false; // whether the browser told of a frame last after a move, and not in play
  }

  async open() {
    this.url = URL.createObjectURL(this.file);
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    this.video = video;
    // The first frame can be presented as the video loads, before it plays, and a frame is called back for only once: the
    // call is asked for before the video has an address, and its frame is the first one `next` gives.
    this.first = null;
    this.firstTaken = false;
    video.requestVideoFrameCallback((now, metadata) => { if (!this.firstTaken) this.first = this.told = metadata; });
    const signal = this.tab.signal;
    await new Promise((resolve, reject) => {
      video.addEventListener('loadeddata', resolve, { once: true });
      video.addEventListener('error', () => reject(new Error('the video could not be read again for saving')), { once: true });
      signal?.addEventListener('abort', () => reject(new Stopped()), { once: true });
      video.src = this.url;
    });
    // Half a second of the page shown: a hidden stretch is not counted (HK-16).
    for (let waited = 0; !this.first && waited < 500; waited += 25) await this.tab.whileShown(() => pause(25));
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.context = this.canvas.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true });
  }

  droppedNow() {
    return this.video.getVideoPlaybackQuality?.().droppedVideoFrames ?? 0;
  }

  /**
   * The frame on show as an ImageData, or the picture of `source` (a `VideoFrame`) where one is given; drawn again on the next
   * animation frame while the browser gives no pixels yet.
   */
  async grab(source = this.video) {
    for (let tries = 0; ; tries++) {
      this.context.clearRect(0, 0, this.width, this.height);
      this.context.drawImage(source, 0, 0, this.width, this.height);
      const image = this.context.getImageData(0, 0, this.width, this.height, { colorSpace: 'srgb' });
      if (image.data[3] !== 0) return image;
      if (tries > 100) throw new Error('a frame of the video could not be read');
      await this.tab.whileShown(() => {
        let id;
        const promise = new Promise((resolve) => { id = requestAnimationFrame(resolve); });
        return { promise, cancel: () => cancelAnimationFrame(id) };
      });
    }
  }

  /**
   * Moves the paused video to `seconds` and resolves with the metadata of the first frame the browser then presents that
   * `wanted(mediaTime)` takes, or with null where the move has ended and no such frame has come within `settle` (or nothing
   * at all within STALL). Frames that `wanted` refuses are passed over: a frame of an earlier move, or of the play before
   * it, can be presented late, and on a slow machine was taken for the frame asked for (CI, 2026-12-04). A move under way
   * where the page turns hidden is called off and made again once it is shown (HK-16). `settle` is SETTLE, or BRIEF where there is
   * another way to the frame.
   */
  async seek(seconds, wanted, reason, settle = this.waits.settle) {
    const meta = await this.tab.whileShown(() => this.seekOnce(seconds, wanted, reason, settle));
    if (meta) this.checkClock(meta.mediaTime); // where the first frame was missed or told late, this is the first one shown at rest
    return meta;
  }

  /**
   * One try of `seek`: { promise, cancel }. The move is noted in `moves` with its `reason` (HK-19): 'end', 'away', 'skip',
   * or 'read-late'.
   */
  seekOnce(seconds, wanted, reason, settle) {
    const video = this.video;
    let cancel;
    const promise = new Promise((resolve) => {
      let done = false;
      let settled = null;
      let timer = null;
      const end = () => {
        done = true;
        clearTimeout(timer);
        clearTimeout(settled);
        video.removeEventListener('seeked', onSeeked);
      };
      const finish = (value) => {
        if (done) return;
        end();
        resolve(value);
      };
      cancel = () => { if (!done) { end(); video.pause(); } };
      const onSeeked = () => { if (!done) settled = setTimeout(() => finish(null), settle); };
      timer = setTimeout(() => finish(null), this.waits.stall);
      const onFrame = (now, metadata) => {
        if (done) return;
        this.told = metadata;
        this.moved = true;
        if (!wanted(metadata.mediaTime)) {
          this.passed.push(metadata.mediaTime);
          video.requestVideoFrameCallback(onFrame);
          return;
        }
        finish(metadata);
      };
      video.requestVideoFrameCallback(onFrame);
      video.addEventListener('seeked', onSeeked);
      this.moves.push({ reason, to: seconds });
      video.currentTime = seconds;
    });
    return { promise, cancel };
  }

  /**
   * `seek`, tried again where it shows nothing: the browser presents no new frame where the frame asked for is the one it
   * already holds (on CI's runner a move back to a frame showed nothing, 2026-12-04), so the video is first moved `away`
   * (a time on another frame) and then back. Resolves with the frame's metadata, or null after `TRIES` tries. `reason` is
   * what the move to `seconds` is noted as; the moves away are noted as 'away' (HK-19).
   */
  async find(seconds, wanted, away, reason) {
    this.passed = [];
    for (let attempt = 0; attempt < TRIES; attempt++) {
      if (attempt) await this.seek(away, () => true, 'away');
      const meta = await this.seek(seconds, wanted, reason);
      if (meta) return meta;
    }
    return null;
  }

  /** What a save that gives up says of the frames it was shown in place of the one it asked for. */
  seen() {
    const times = [...new Set(this.passed.map((time) => time.toFixed(3)))].slice(-6);
    return times.length ? `the browser showed the frames at ${times.join(', ')} seconds in its place` : 'the browser showed no frame in its place';
  }

  /**
   * The times of the frames between the last frame given and the frame at `shown`, in order, with `shown` last: the frames
   * the browser skipped. Found by stepping back from `shown`: a move to just before a frame's time shows the frame before
   * it, and any frame that is not earlier is a late one and is passed over. The steps end at the last frame given, and only
   * there (or at the start of the video where no frame has been given yet). Nothing is assumed of the video's frame rate.
   * Throws `Dropped` where a step shows nothing earlier, or the steps do not end. With a frozen clock no step back is made
   * (`targets`), and the frames between are looked for in play (`goBack`).
   */
  async skipped(shown) {
    return this.targets(this.frozen ? [shown] : await this.walk(shown));
  }

  /**
   * `moveTargets` of the frames at `times`. With a frozen clock each is moved to just after its own time. [Firefox, whose clock is
   * frozen, tells of the time moved to and not of the frame's: that time then says which frame is on show, and each step back would
   * find a frame that is not there.]
   */
  targets(times) {
    return this.frozen ? times.map((seconds) => ({ seconds, to: seconds + WITHIN / 2 })) : moveTargets(times, this.last, this.video.duration);
  }

  /** The frame times `skipped` gives, found by stepping back from `shown`. */
  async walk(shown) {
    const times = [shown];
    for (let edge = shown; ;) {
      if (this.last === null && edge - BEFORE <= 0) break; // the first frame of the video
      const meta = await this.find(Math.max(0, edge - BEFORE), (time) => time < edge, edge + WITHIN, 'skip');
      if (!meta) {
        if (this.last === null) break; // no frame given yet, and nothing earlier is shown: the first frame
        throw new Dropped(`the frame before ${at(edge)} was not shown when the video was moved back to it (${this.seen()})`);
      }
      if (this.last !== null && meta.mediaTime <= this.last) break; // back at the last frame given
      if (times.length > MOST_BACK) throw new Dropped(`more than ${MOST_BACK} frames in a row were skipped before ${at(shown)}`);
      edge = meta.mediaTime;
      times.unshift(edge);
    }
    return times;
  }

  /**
   * Plays on until the browser presents a frame that `wanted(mediaTime)` takes, pauses there, and resolves with its metadata, or
   * null at the end. Where the page turns hidden first, the video is paused at once and played on again once the page is shown
   * (HK-16). `rate` is the speed. With `most`, a play that has given no such frame after so many milliseconds, or cannot be made,
   * gives null; without it, it ends the save.
   */
  play(wanted = () => true, rate = this.rate, most = null) {
    return this.tab.whileShown(() => this.playOnce(wanted, rate, most));
  }

  /** One try of `play`: { promise, cancel }. */
  playOnce(wanted, rate, most) {
    const video = this.video;
    let cancel;
    const promise = new Promise((resolve, reject) => {
      let done = false;
      let timer = null;
      let dropped = this.droppedNow();
      const end = () => {
        done = true;
        clearTimeout(timer);
        video.removeEventListener('ended', onEnded);
        video.pause(); // at once, in the callback that presents the frame: nothing moves on while it is drawn
      };
      const finish = (value, error) => {
        if (done) return;
        end();
        if (error && most === null) reject(error); else resolve(value);
      };
      cancel = () => { if (!done) end(); };
      // With a frozen clock the last frame can be told of only just after the end.
      const onEnded = () => { if (this.frozen) setTimeout(() => finish(null), this.waits.brief); else finish(null); };
      timer = setTimeout(() => finish(null, new Error('the video stopped giving frames while it was being saved')), most ?? this.waits.stall / this.rate);
      const onFrame = (now, metadata) => {
        if (done) return; // a frame presented late, for a play called off while the page was hidden
        const count = this.droppedNow();
        this.hid = count > dropped || (this.told !== null && metadata.presentedFrames - this.told.presentedFrames > 1);
        dropped = count;
        this.told = metadata;
        this.moved = false;
        this.checkClock(metadata.mediaTime, true);
        if (wanted(metadata.mediaTime)) finish(metadata); else video.requestVideoFrameCallback(onFrame);
      };
      video.requestVideoFrameCallback(onFrame);
      video.addEventListener('ended', onEnded);
      if (video.ended) { finish(null); return; }
      video.playbackRate = rate;
      video.play().catch((error) => finish(null, error));
    });
    return { promise, cancel };
  }

  /**
   * The time of a frame later than the last one given: `told`, the one the save was told of, or the one on show, which can be a
   * later one or not told of yet. Null where neither is.
   */
  later(told = null) {
    return [told, this.clock ? this.stamp() : null].find((time) => time !== null && (this.last === null || time > this.last + WITHIN)) ?? null;
  }

  /**
   * Plays the video again from just before `from` until a frame after the last one given is on show, for `most` milliseconds, and
   * resolves with that frame's time, or null where none was shown. It plays slowly, so that a short frame is on show for long
   * enough: at the speed that makes the time from `from` to `seconds` last SLOW, or at Chrome's slowest. The frame on show is
   * looked at too: one shown while the save was still being told of an earlier one is never told of. Where the browser counts a
   * frame skipped in that play too, it is made once more, with four times SLOW (guessed) in place of SLOW. [With the processor
   * slowed down 8 times a frame of 44 ms was lost so.]
   */
  async look(from, seconds, slow = SLOW, most = this.waits.look) {
    await this.seek(Math.max(0, from - BEFORE), () => true, 'away');
    const rate = Math.max(SLOWEST, this.rate * Math.min(1, (seconds - from) / slow));
    const meta = await this.play((time) => this.later(time) !== null, rate, most);
    if (meta && this.hid && slow === SLOW && rate > SLOWEST) return this.look(from, seconds, 4 * SLOW, most);
    return this.later(meta?.mediaTime);
  }

  /** Notes `seconds` as the time of the frame given last, the time since the one before it, and the smallest and the longest such time. */
  give(seconds) {
    const step = this.last === null ? null : seconds - this.last;
    this.span = step;
    if (step > 0 && (this.step === null || step < this.step)) this.step = step;
    if (step > this.longest) this.longest = step;
    this.last = seconds;
  }

  /**
   * The time of the frame the video shows at its end where it is later than the last frame given, or null. That is the frame on
   * show as the play ends, or the one a move to the end shows. The move shows no new frame where the last frame was given, and a
   * loaded machine can show a new one late, after an earlier one: the move is given the whole of SETTLE, which costs each save a
   * second at its end. A frame told of later still is seen on show (HK-12: such a save lost its last frame and said nothing).
   * Where that shows none, the end is played again (`look`): where there is room for a frame before it (`gap`), and in a video
   * whose steps are uneven, since its last one can be of any length. With a frozen clock the move tells nothing of the frame it
   * shows, and the end is played again where there is room for a frame as long as the shortest. That play may take as long as
   * any other, since the last frame can be told of only at the very end. [With LOOK alone the second of two pictures 1.2 seconds apart
   * was lost.]
   */
  async lastFrame() {
    const { duration } = this.video;
    let end = this.later();
    if (end === null && !this.frozen) end = this.later((await this.seek(duration, (time) => this.later(time) !== null, 'end'))?.mediaTime);
    if (this.frozen) return duration - this.last > this.step ? this.look(this.last, duration, SLOW, this.waits.stall / this.rate) : null;
    if (end === null && (this.gap(duration) || this.longest > GAP * this.step)) end = await this.look(this.last, duration);
    return end;
  }

  /**
   * Whether there is room for a frame between the last frame given and the time `seconds` (HK-13): the time between them is longer
   * than GAP of the smallest step given, or no step has been given yet.
   */
  gap(seconds) {
    return this.last !== null && seconds - this.last > GAP * this.step;
  }

  /**
   * The next of the frames to go back for: { image, seconds }. After each way to it the picture is taken where the frame on show
   * is the one asked for (`pictureOf`). The ways, in order:
   * 1. A move to JUST after its time, or to `to`, the middle of its span, where that is sooner. Where it shows the frame, a frame
   *    hidden before it is unlikely: Chrome shows the first frame that ends past the time moved to and takes every frame to be about
   *    as long as the mean step, so the hidden one would be shown first. [In 2,140 such moves on made clips with uneven times 3 hid
   *    a frame all the same.] A still is then moved ahead to `to`, which saves half of the wait for its end, and back where that is
   *    past it. `next` goes back to it where the still turns out to end sooner (`leap`). This is done where half the step is over
   *    SLOW, and in a video whose last two steps are as long as each other where it is over HALF. [Without the second a video of 6
   *    pictures a second for 30 seconds with a first step of 17 ms took 35 seconds to save, 28 of them in plays. It takes 23.]
   * 2. The video is played again slowly from the last frame given (`look`), and a frame that shows between the two is given first.
   *    [After a step of a second a move passes over several frames. A made clip with two such steps was saved with 12 of its 30
   *    frames missing.] This comes first where the browser counts `more` frames skipped than were found. [A frame 1 ms after another
   *    was lost in 8 saves of 17 without that.]
   * 3. The same from RUN_UP before it, at Chrome's slowest, for a frame that was on show for too short a time. With a frozen clock this
   *    is left out: a play from there first tells of the time moved to, which would be taken for a frame between the two.
   * 4. The move to `to`, made as often and as patiently as a slow browser needs (`find`).
   * The moves are noted with `reason` (a frame read late is noted as such, any other as a skip's, HK-19). Throws `Dropped` where
   * the frame is never on show.
   */
  async goBack() {
    const { seconds, to, more, reason = 'skip' } = this.back[0];
    const own = (time) => Math.abs(time - seconds) <= WITHIN;
    const look = async (from) => {
      const time = await this.look(from, seconds);
      if (time !== null && time < seconds - WITHIN) this.back.unshift(this.targets([time, seconds])[0]);
    };
    const quick = (time) => this.seek(time, own, reason, this.waits.brief);
    const near = Math.min(to, seconds + JUST);
    const move = async () => {
      const half = to - seconds;
      const steady = this.span !== null && Math.abs(seconds - this.last - this.span) <= STEADY;
      if (!(await quick(near)) || half <= (steady ? HALF : SLOW)) return;
      if (await quick(to)) this.leap = to + Math.min(SLOW, 0.8 * half); else await quick(near);
    };
    const play = () => look(this.last);
    const ways = [
      ...(more ? [play, move] : [move, play]),
      ...(this.frozen ? [] : [() => look(Math.max(this.last, seconds - RUN_UP))]),
      () => this.find(to, own, Math.max(0, seconds - BEFORE), reason),
    ];
    for (const way of ways) {
      await way();
      const wanted = this.back[0].seconds;
      const image = await this.pictureOf(wanted);
      if (image) {
        this.back.shift();
        return { image, seconds: wanted };
      }
      if (wanted !== seconds) return this.goBack();
    }
    throw new Dropped(`the frame at ${at(seconds)} was not shown when the video was moved back to it (${this.seen()})`);
  }

  /**
   * The next frame, { image, seconds }, or null after the last. Where the browser skipped a frame, the frames it skipped
   * are gone back for one at a time (`skipped`), and the video then plays on from the frame it had reached. Throws `Dropped`
   * where a frame gone back for is not the one the browser then shows.
   */
  async next() {
    if (!this.firstTaken) {
      this.firstTaken = true;
      if (this.first) {
        // Presented as the video loaded: it is on show, and the video has not played.
        this.checkClock(this.first.mediaTime);
        this.give(this.first.mediaTime);
        return { image: await this.grab(), seconds: this.first.mediaTime };
      }
    }
    for (;;) {
      if (this.back.length) {
        const frame = await this.goBack();
        this.give(frame.seconds);
        return frame;
      }
      const dropped = this.droppedNow();
      const meta = await this.play();
      if ((meta?.mediaTime ?? this.video.duration) < this.leap && !(meta?.mediaTime <= this.last)) {
        // The still ended before the place it was moved ahead to, or just after, and frames may have been passed over: the video is
        // played on from the still instead. [The last of 3 pictures at 0, 1 and 1.3 seconds was lost.]
        this.leap = -1;
        await this.seek(this.last + JUST, () => true, 'away');
        continue;
      }
      if (!meta) {
        // The end. A last frame the browser skipped is told by no later frame: the video is moved to its end, and what is shown
        // there, if it is later than the last frame given, is gone back for with the frames before it. The end is looked at again
        // after that, until nothing later is shown there. [It was looked at once. A slow machine showed an earlier frame there
        // than the last, the frames after it were then played over, and the save ended "done" without them.]
        const end = await this.lastFrame();
        if (end === null) return null;
        this.back = await this.skipped(end);
        continue;
      }
      if (this.last !== null && meta.mediaTime <= this.last + (this.frozen ? WITHIN : 0)) continue; // the frame given last, shown again
      // No frame given yet: the first on show was not told of (it came after the wait in `open`, on a slow machine, or not at all),
      // and it is gone back for like a skipped one. A step unlike the smallest one given can be a skip that neither count tells of
      // (HK-13): a longer one, or one so much shorter that the browser takes its frames for longer than they are. [A made clip whose
      // first step was longer than a second lost the two frames after it.]
      const doubt = this.last === null || this.gap(meta.mediaTime) || meta.mediaTime - this.last < this.step / GAP || this.hid;
      // With a frozen clock every frame is gone back for: one told of in play may not be on show yet. [Firefox told of the frame at
      // 0.08 seconds while the one at 0.04 was on show.]
      if (doubt || this.frozen) {
        this.back = await this.skipped(meta.mediaTime);
        // Read after the moves: the count can rise a little after the frame is told of.
        if (this.frozen ? doubt : this.droppedNow() - dropped >= this.back.length) for (const frame of this.back) frame.more = true;
        continue;
      }
      const { image, showing } = await this.read();
      // Read late: the picture is another frame's (HK-14). It is not used; the paused video is moved back to the frame given
      // (`goBack`) and plays on from there.
      if (showing !== null && Math.abs(showing - meta.mediaTime) > WITHIN) {
        const times = showing > meta.mediaTime ? [meta.mediaTime, showing] : [meta.mediaTime];
        this.back = [{ ...moveTargets(times, this.last, this.video.duration)[0], reason: 'read-late' }];
        continue;
      }
      this.give(meta.mediaTime);
      return { image, seconds: meta.mediaTime };
    }
  }

  /**
   * Checks once in the save whether a `VideoFrame` made from the paused video has the time `mediaTime`, the time of the
   * presenting callback that showed the frame on show (HK-15). `clock` is then true where the two are within WITHIN, and false
   * where they differ or no `VideoFrame` can be made; it is not checked again. Nothing is done where it has been checked.
   * Where the two are the same at time 0, that proves little, and the clock is looked at once more as the browser tells of a later
   * frame: where the `VideoFrame`'s time is still 0, the clock is `frozen` and is not trusted. [In Firefox 155 every `VideoFrame` made
   * from a video has the time 0, and so has the first frame.] `playing`: the frame was told of in play, where a later one can be on
   * show, so nothing else is made of the two times.
   */
  checkClock(mediaTime, playing = false) {
    if (this.clock !== null && !(this.unproven && mediaTime > WITHIN)) return;
    const showing = this.stamp();
    const zero = showing !== null && Math.abs(showing) <= WITHIN;
    if (zero && mediaTime > WITHIN) {
      this.clock = false;
      this.frozen = true;
    } else if (this.clock === null && !playing) {
      this.clock = showing !== null && Math.abs(showing - mediaTime) <= WITHIN;
      this.unproven = this.clock && zero;
      return;
    }
    this.unproven = false;
  }

  /** The time of a `VideoFrame` made from the video, in seconds, or null where none can be made. */
  stamp() {
    try {
      const frame = new VideoFrame(this.video);
      const seconds = frame.timestamp / 1e6;
      frame.close();
      return seconds;
    } catch {
      return null;
    }
  }

  /**
   * The frame on show, read with its own time: { image, showing }. The picture and the time are those of one `VideoFrame` made
   * from the element, so that they are the same frame's; `showing` is its timestamp in seconds. Until the clock has been checked and
   * found true in the save (`checkClock`, HK-15), the element is drawn (`grab`) and `showing` is null. Throws `Dropped` where it has
   * been and no `VideoFrame` can be made: which frame is on show is then not known.
   * [HK-14: in Chrome the timestamp equals the presenting callback's `mediaTime` to the microsecond for every frame read during
   * play of the test clip and of a clip with uneven times, and differs where a frame was read after the next one was on show. The
   * element's `currentTime` is neither frame's.]
   */
  async read() {
    if (this.clock !== true) return { image: await this.grab(), showing: null };
    let frame;
    try {
      frame = new VideoFrame(this.video);
    } catch {
      throw new Dropped('the browser gave a frame without its time');
    }
    try {
      return { image: await this.grab(frame), showing: frame.timestamp / 1e6 };
    } finally {
      frame.close();
    }
  }

  /**
   * The picture on show where it is the frame at `seconds`, or null. Which frame it is, the picture's own `VideoFrame` says, and
   * the last frame told of only where that clock was not found true: a frame told of late may no longer be the one on show. With a
   * frozen clock only a move says it.
   */
  async pictureOf(seconds) {
    const { image, showing } = await this.read();
    const time = showing ?? (this.frozen && !this.moved ? null : this.told?.mediaTime) ?? null;
    return time !== null && Math.abs(time - seconds) <= WITHIN ? image : null;
  }

  close() {
    if (!this.video) return;
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
    URL.revokeObjectURL(this.url);
    this.video = null;
  }
}

/** The decoder failed: the save starts again from the start with the played reader (WB-55). */
class DecoderFailed extends Error {
  constructor(cause) {
    super(`the browser's decoder failed: ${cause?.message ?? cause}`);
    this.cause = cause;
  }
}

const AHEAD = 4; // compressed frames a decoded reader keeps queued in the decoder at most (its `decodeQueueSize`)
const QUIET = 10000; // milliseconds with no output and no dequeue from the decoder: it has stopped (`DecodedFrames.guard`)
const HD_LINES = 720; // the fewest coded lines that <video> took an untagged H.264 or VP8 video as BT.709 at (`colourFor`)
const SD = { primaries: 'smpte170m', transfer: 'smpte170m', matrix: 'smpte170m', fullRange: false };
const HD = { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false };
const NEAR = 3; // levels on average: the most a decoded first frame may differ from <video>'s for its colour to be taken
const LOOK_HEIGHT = 180; // the most lines the first frames are compared at (`pickColour`)
const LOOK_WAIT = 5000; // milliseconds the <video> of `pickColour` is given to show its first frame

/**
 * The colours an untagged track is tried with, in order (WB-55): the one <video> was measured to assume first, then the other.
 * [Measured in WB-55 in Chromium 158 against <video>'s frames of untagged clips (docs/reports/WB-55.md): H.264 as BT.601 below
 * 720 coded lines and as BT.709 from 720 on, whatever the width; VP8 the same; VP9 and AV1 as BT.601 at every size tried, up to
 * 1920 by 1080. CI's Chromium 153 drew a VP9 clip about 1.4 levels from that, so the rule only orders the tries, and
 * `pickColour` looks.] A track's own tags are kept over either. All four members are always given: a decoder told the matrix
 * alone drew BT.601 where <video> drew BT.709.
 */
export function colourFor(track) {
  const sd = /^(av01|vp09)/.test(track.codec) || track.codedHeight < HD_LINES;
  return (sd ? [SD, HD] : [HD, SD]).map((assumed) => ({ ...assumed, ...(track.colour ?? {}) }));
}

/** Whether a track says its matrix: a track that does not has its colour chosen by looking (`pickColour`). */
const tagged = (track) => Boolean(track.colour?.matrix);

/** The turn of a track read by lib/demux.js as WebCodecs counts it: { rotation, flip }, the picture turned clockwise and then mirrored. */
function turnOf(track) {
  // The container counts its angle anticlockwise (as ffmpeg's display matrix does) and WebCodecs clockwise.
  return { rotation: (360 - track.rotation) % 360, flip: Boolean(track.flip) };
}

/**
 * The decoder's settings for a track read by lib/demux.js with `colour`: its codec, size and turn (`turnOf`). The turn is left out
 * where `turned` is false: the save then turns each frame itself (`drawTurned`).
 */
export function decoderConfig(track, colour = colourFor(track)[0], turned = true) {
  const config = { codec: track.codec, codedWidth: track.codedWidth, codedHeight: track.codedHeight, colorSpace: colour };
  if (track.description && track.codec.startsWith('avc')) config.description = track.description;
  const { rotation, flip } = turnOf(track);
  if (turned && rotation) config.rotation = rotation;
  if (turned && flip) config.flip = true;
  return config;
}

/**
 * Draws `source` over a canvas of `width` by `height`, turned by `turn` ({ rotation, flip }, as `turnOf` gives it), or as it is
 * where `turn` is null: the browser has turned it, or there is no turn.
 */
function drawTurned(context, source, width, height, turn) {
  if (!turn) {
    context.drawImage(source, 0, 0, width, height);
    return;
  }
  const quarter = turn.rotation / 90;
  const [cos, sin] = [[1, 0], [0, 1], [-1, 0], [0, -1]][quarter]; // whole numbers, so that no edge is blurred
  const side = turn.flip ? -1 : 1;
  const [w, h] = quarter % 2 ? [height, width] : [width, height];
  context.save();
  context.transform(side * cos, sin, -side * sin, cos, width / 2, height / 2);
  context.drawImage(source, -w / 2, -h / 2, w, h);
  context.restore();
}

/** The size the first frames are compared at: the turned picture, at most LOOK_HEIGHT lines, at least 2 by 2. */
function lookSize(track) {
  const turned = track.rotation % 180 !== 0;
  const w = turned ? track.codedHeight : track.codedWidth;
  const h = turned ? track.codedWidth : track.codedHeight;
  const scale = Math.min(1, LOOK_HEIGHT / h);
  return { width: Math.max(2, Math.round(w * scale)), height: Math.max(2, Math.round(h * scale)) };
}

/** `source` drawn at `size` on a canvas of its own, turned by `turn` (`drawTurned`), as RGBA bytes, or null where it gives no picture yet. */
function pixelsOf(source, size, turn = null) {
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true });
  drawTurned(context, source, size.width, size.height, turn);
  const data = context.getImageData(0, 0, size.width, size.height, { colorSpace: 'srgb' }).data;
  return data[3] === 0 ? null : data;
}

/** The mean absolute difference of the RGB of two RGBA pictures, in levels. */
function levelsApart(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i += 4) sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
  return sum / ((a.length / 4) * 3);
}

/**
 * The first frame inside the edit as a <video> of `file` shows it, at `size`, or null where it is not shown within LOOK_WAIT.
 * Called while the page is in front: a save starts from a click.
 */
async function playedFirst(file, time, size, signal) {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  let timer;
  try {
    return await new Promise((resolve) => {
      const done = (value) => { clearTimeout(timer); resolve(value); };
      timer = setTimeout(() => done(null), LOOK_WAIT);
      signal?.addEventListener('abort', () => done(null), { once: true });
      const step = (now, meta) => {
        if (Math.abs(meta.mediaTime - time) > WITHIN) { video.requestVideoFrameCallback(step); return; }
        done(pixelsOf(video, size));
      };
      video.requestVideoFrameCallback(step);
      video.addEventListener('error', () => done(null), { once: true });
      // Where the first frame shown on load is not the one asked for, the video is moved to it once it has loaded.
      video.addEventListener('loadeddata', () => { if (time > WITHIN) video.currentTime = time + WITHIN; }, { once: true });
      video.src = url;
    });
  } finally {
    clearTimeout(timer);
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

/** What `decodedFirst` gives where the decoder's flush did not settle within QUIET (WB-57): it has hung, and is not asked again. */
const HUNG = Symbol('the decoder hung');
/** What Stop settles `decodedFirst`'s waits with. */
const STOP = Symbol('stopped');

/**
 * The first frame inside the edit decoded with `config`, turned by `turn`, at `size`, or null where the decoder gives none or the save
 * is stopped (`signal`), or HUNG where its flush has not settled within QUIET. Frames are fed in decode order from the first until that
 * frame comes out; every frame out is closed. Every wait ends at once on Stop (WB-57).
 */
async function decodedFirst(file, track, config, time, size, signal = null, turn = null) {
  if (signal?.aborted) return null;
  const stamp = Math.round(time * 1e6);
  let picture = null;
  let failed = false;
  const decoder = new VideoDecoder({
    output: (frame) => {
      try { if (!picture && frame.timestamp === stamp) picture = pixelsOf(frame, size, turn); } finally { frame.close(); }
    },
    error: () => { failed = true; },
  });
  // Stop closes the decoder and settles `stopped`, which every wait below is raced with.
  let onAbort;
  const stopped = new Promise((resolve) => {
    onAbort = () => { if (decoder.state !== 'closed') decoder.close(); resolve(STOP); };
  });
  signal?.addEventListener('abort', onAbort, { once: true });
  let timer;
  try {
    decoder.configure(config);
    // A wait for the decoder to take what it was given, of at most QUIET: none comes from a decoder that has stopped.
    const taken = () => new Promise((resolve) => {
      const wait = setTimeout(() => resolve(false), QUIET);
      decoder.addEventListener('dequeue', () => { clearTimeout(wait); resolve(true); }, { once: true });
    });
    for (const own of track.frames) {
      if (picture || failed || signal?.aborted) break;
      const data = await Promise.race([frameBytes(file, own), stopped]);
      if (data === STOP) return null;
      decoder.decode(new EncodedVideoChunk({ type: own.key ? 'key' : 'delta', timestamp: Math.round(own.time * 1e6), data }));
      while (decoder.decodeQueueSize > AHEAD && !failed) {
        const took = await Promise.race([taken(), stopped]);
        if (took !== true) return null;
      }
    }
    if (signal?.aborted) return null;
    if (!picture && !failed) {
      const quiet = new Promise((resolve) => { timer = setTimeout(() => resolve(HUNG), QUIET); });
      const flushed = await Promise.race([decoder.flush(), quiet, stopped]);
      if (flushed === STOP) return null;
      if (flushed === HUNG) return HUNG;
    }
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
    if (decoder.state !== 'closed') decoder.close();
  }
  return picture;
}

/**
 * The colour of an untagged track, chosen by looking (WB-55, round 2): the first frame inside the edit is decoded with each of
 * `colourFor`'s colours and drawn beside the frame a <video> of the file shows at that time, all at `lookSize`. The colour whose
 * frame is nearer is taken, where it is within NEAR levels on average: { colour, distances: [the two, in `colourFor`'s order] },
 * or { colour: null, distances } where neither is near or the <video>'s frame could not be had (the save is then played). `turn` is
 * the turn that the save gives each frame itself, or null (`decodable`).
 */
export async function pickColour(file, track, signal = null, turn = null) {
  const [first, second] = colourFor(track);
  let time = Infinity;
  for (const frame of track.frames) if (!frame.outside && frame.time < time) time = frame.time;
  const size = lookSize(track);
  const played = await playedFirst(file, time, size, signal);
  if (!played) return { colour: null, distances: null };
  const distances = [];
  for (const colour of [first, second]) {
    if (signal?.aborted) return { colour: null, distances: null };
    const decoded = await decodedFirst(file, track, decoderConfig(track, colour, !turn), time, size, signal, turn);
    // A decoder that hung once will not answer the second try: the save is played (WB-57).
    if (decoded === HUNG) return { colour: null, distances: null };
    distances.push(decoded ? levelsApart(decoded, played) : Infinity);
  }
  const best = distances[1] < distances[0] ? 1 : 0;
  return { colour: distances[best] <= NEAR ? [first, second][best] : null, distances };
}

/**
 * The track and decoder settings of `file` where this browser can decode it without playing it (WB-55), or null: where
 * WebCodecs' decoder is missing, the container is not read (lib/demux.js), `isConfigSupported` refuses the track, or an untagged
 * track's colour could not be chosen by looking (`pickColour`). `look` is what the look found ({ distances, chosen }), null for a
 * tagged track. `turn` is null where the browser turns the frames as the file says, or there is no turn. Where its answer does not
 * give back the rotation and flip, it does not know them: it is asked again without them, and `turn` is what each frame is turned by
 * as it is drawn (`drawTurned`). [Firefox 155 does not know them. Until 2026-12-26 every upright video of a phone was played there.]
 */
export async function decodable(file, signal = null) {
  if (typeof VideoDecoder !== 'function' || typeof EncodedVideoChunk !== 'function' || !file) return null;
  let track;
  try {
    track = await readContainer(file, signal);
  } catch {
    return null;
  }
  let config = decoderConfig(track);
  let turn = null;
  try {
    const answer = await VideoDecoder.isConfigSupported(config);
    if (answer.supported !== true) return null;
    if ((answer.config?.rotation ?? 0) !== (config.rotation ?? 0) || Boolean(answer.config?.flip) !== Boolean(config.flip)) {
      turn = turnOf(track);
      config = decoderConfig(track, undefined, false);
      if ((await VideoDecoder.isConfigSupported(config)).supported !== true) return null;
    }
  } catch {
    return null;
  }
  if (tagged(track)) return { track, config, turn, look: null };
  let look;
  try {
    look = await pickColour(file, track, signal, turn);
  } catch {
    return null;
  }
  if (!look.colour) return null;
  return { track, config: decoderConfig(track, look.colour, !turn), turn, look: { distances: look.distances, chosen: look.colour.matrix } };
}

/** A turn for the page that a hidden page does not slow: a `MessageChannel`'s message (WB-55). */
function turn() {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => { channel.port1.close(); resolve(); };
    channel.port2.postMessage(null);
  });
}

const APART = 12; // microseconds: a little over one 90,000th of a second, the unit of the MP4 that is written

/**
 * The file's compressed frames, each with the microsecond the decoder is told and gives back, `stamp`, which no other frame has. Where
 * two stand at one time the later in the file is moved APART after the one before it, `time` and all, and so are any it then runs into.
 * [A recorder gives two pictures that come at once one time, and a WebM holds whole milliseconds. The decoder's answer then named
 * either, one of the two was left out, and the save went back to playing the file: WB-77.]
 * `group` holds the times of the frames that stood at one time, for the decoder's answer to take in its own order: with B-frames the
 * frame shown second can stand first in the file.
 */
function stamped(frames) {
  const own = frames.map((frame) => ({ ...frame, stamp: Math.round(frame.time * 1e6) }));
  let last = -Infinity;
  let at = null; // the time, in the file, of the group under way
  let group = null;
  for (const frame of [...own].sort((a, b) => a.time - b.time)) { // equal times keep the file's order
    if (frame.time !== at) { at = frame.time; group = []; }
    frame.group = group;
    if (frame.stamp < last + APART) {
      frame.stamp = last + APART;
      frame.time = frame.stamp / 1e6;
    }
    last = frame.stamp;
    group.push(frame.time);
  }
  return own;
}

/**
 * The frames of a chosen video file decoded by WebCodecs' `VideoDecoder` from its compressed frames (WB-55), with no <video>:
 * it goes on while the page is hidden or covered. The decoder is fed in decode order, a few frames ahead (AHEAD), each read
 * from the file by a slice; the frames outside the file's edit are decoded and dropped; the rest are given in presentation
 * order at their presentation time, the time <video> gives the same frame. Each is drawn at the save's size, turned as the
 * file says, by the browser or here (`drawTurned`). A failure of the decoder throws `DecoderFailed`: an error, a frame out with a time no frame of the file has, fewer
 * frames out than the edit holds, or QUIET with no output and no dequeue while the reader waits on the decoder. Stop ends
 * any wait at once.
 */
class DecodedFrames {
  constructor(file, plan, width, height, signal = null) {
    this.file = file;
    this.track = plan.track;
    this.config = plan.config;
    this.turn = plan.turn;
    this.width = width;
    this.height = height;
    this.signal = signal;
    this.decoder = null;
    this.fed = 0; // compressed frames handed to the decoder
    this.flushed = false;
    this.ready = []; // decoded frames not yet given, in time order: { frame, seconds }
    this.failure = null;
    this.wake = null; // resolves the wait of `next` on an output, a dequeue or an error
    this.heard = performance.now(); // when the decoder last gave an output or a dequeue
    this.waitFrom = 0; // when the wait of `guard` under way began
    this.quiet = null; // rejects the wait of `guard` under way with `DecoderFailed`, null while none is under way
    this.watch = null; // the one timer of the reader (`watchdog`)
    this.last = -Infinity; // the time of the frame given last
    this.given = 0; // frames given
    this.frames = stamped(this.track.frames);
    this.inside = this.frames.filter((f) => !f.outside).length; // frames the edit holds
    this.byStamp = new Map(this.frames.map((f) => [f.stamp, f]));
  }

  async open() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.context = this.canvas.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true });
    const rouse = () => { this.heard = performance.now(); const wake = this.wake; this.wake = null; wake?.(); };
    this.watchdog();
    try {
      this.decoder = new VideoDecoder({
        output: (frame) => {
          const own = this.byStamp.get(frame.timestamp);
          if (!own) {
            // A time no frame of the file has: the decoder is not giving the frames it was given.
            frame.close();
            this.failure ??= new DecoderFailed(new Error(`a frame came out at ${frame.timestamp} microseconds, a time no frame of the file has`));
            rouse();
            return;
          }
          if (own.outside) { frame.close(); rouse(); return; } // outside the edit: decoded and dropped
          const seconds = own.group.shift() ?? own.time; // of frames at one time, the one out first is shown first
          let at = this.ready.length;
          while (at > 0 && this.ready[at - 1].seconds > seconds) at--;
          this.ready.splice(at, 0, { frame, seconds });
          rouse();
        },
        error: (error) => { this.failure ??= new DecoderFailed(error); rouse(); },
      });
      this.decoder.addEventListener?.('dequeue', rouse);
      this.decoder.configure(this.config);
    } catch (error) {
      this.close();
      throw new DecoderFailed(error);
    }
  }

  /**
   * The reader's one timer, set once and set again each time it fires, at most every QUIET: where a wait of `guard` is under way
   * and the decoder has given no output and no dequeue for QUIET since the later of that wait's start and its last word, the
   * wait ends with `DecoderFailed`. [A timer for each wait set 17 timers while a page was hidden; this sets one in QUIET.]
   */
  watchdog() {
    const check = () => {
      const now = performance.now();
      const since = now - Math.max(this.heard, this.waitFrom);
      if (this.quiet && since >= QUIET) {
        this.quiet(new DecoderFailed(new Error(`the decoder gave nothing for ${QUIET / 1000} seconds`)));
        this.quiet = null;
      }
      this.watch = setTimeout(check, this.quiet ? Math.max(100, QUIET - since) : QUIET);
    };
    this.watch = setTimeout(check, QUIET);
  }

  /**
   * `promise`'s value, or `Stopped` at once where the save is stopped, or `DecoderFailed` where the decoder gives no output and
   * no dequeue for QUIET (`watchdog`). [Round 2 of WB-55: a decoder whose queue never emptied, or whose flush never settled,
   * hung the save, and Stop could not end it.]
   */
  async guard(promise) {
    promise.catch?.(() => {}); // a flush that fails after the save has gone on is not an error of the page's
    let off = null;
    this.waitFrom = performance.now();
    const quiet = new Promise((resolve, reject) => { this.quiet = reject; });
    const stopped = new Promise((resolve, reject) => {
      if (!this.signal) return;
      if (this.signal.aborted) { reject(new Stopped()); return; }
      const stop = () => reject(new Stopped());
      this.signal.addEventListener('abort', stop, { once: true });
      off = () => this.signal.removeEventListener('abort', stop);
    });
    try {
      return await Promise.race([promise, quiet, stopped]);
    } finally {
      this.quiet = null;
      off?.();
    }
  }

  /** Waits for the decoder's next output, dequeue or error. */
  settle() {
    return this.guard(new Promise((resolve) => { this.wake = resolve; }));
  }

  /** Hands the decoder its next compressed frame. */
  async feed() {
    const own = this.frames[this.fed++];
    const data = await frameBytes(this.file, own);
    if (data.length !== own.size) throw new DecoderFailed(new Error('a frame runs past the end of the file'));
    try {
      this.decoder.decode(new EncodedVideoChunk({ type: own.key ? 'key' : 'delta', timestamp: own.stamp, duration: Math.round(own.duration * 1e6), data }));
    } catch (error) {
      throw new DecoderFailed(error);
    }
  }

  /** The next frame, { image, seconds }, or null after the last. */
  async next() {
    // A turn between frames, so that "Stop" and the progress are seen; a message is not slowed in a hidden page.
    await turn();
    for (;;) {
      if (this.signal?.aborted) throw new Stopped();
      if (this.failure) throw this.failure;
      // A frame is given once nothing fed later can come before it: the decoder gives its frames in presentation order, and
      // a frame waits only while compressed frames are still to be fed whose time is earlier.
      if (this.ready.length && (this.flushed || this.ready[0].seconds < this.earliestUnfed())) {
        const { frame, seconds } = this.ready.shift();
        try {
          if (seconds <= this.last) continue;
          this.last = seconds;
          this.given += 1;
          return { image: this.draw(frame), seconds };
        } finally {
          frame.close();
        }
      }
      if (this.fed < this.frames.length) {
        if (this.decoder.decodeQueueSize >= AHEAD) { await this.settle(); continue; }
        await this.feed();
        continue;
      }
      if (this.flushed) {
        // Fewer frames out than the edit holds: the decoder dropped some (round 2: a decode that did nothing gave none).
        if (this.given < this.inside) throw new DecoderFailed(new Error(`the decoder gave ${this.given} of the ${this.inside} frames`));
        return null;
      }
      try {
        await this.guard(this.decoder.flush());
      } catch (error) {
        if (this.signal?.aborted) throw new Stopped();
        if (error instanceof Stopped || error instanceof DecoderFailed) throw error;
        throw this.failure ?? new DecoderFailed(error);
      }
      this.flushed = true;
    }
  }

  /** The earliest presentation time of the frames inside the edit not yet fed, Infinity where none is left. */
  earliestUnfed() {
    if (this.unfedFrom !== this.fed) {
      this.unfedFrom = this.fed;
      let least = Infinity;
      for (let i = this.fed; i < this.frames.length; i++) {
        const f = this.frames[i];
        if (!f.outside && f.time < least) least = f.time;
        if (i - this.fed > 64) break; // a decoder holds no more than a few frames back: the next 64 in decode order say enough
      }
      this.unfedLeast = least;
    }
    return this.unfedLeast;
  }

  /** A decoded frame drawn at the save's size, turned as the file says, as an ImageData. */
  draw(frame) {
    this.context.clearRect(0, 0, this.width, this.height);
    drawTurned(this.context, frame, this.width, this.height, this.turn);
    return this.context.getImageData(0, 0, this.width, this.height, { colorSpace: 'srgb' });
  }

  close() {
    clearTimeout(this.watch);
    this.watch = null;
    for (const { frame } of this.ready.splice(0)) frame.close();
    if (this.decoder && this.decoder.state !== 'closed') this.decoder.close();
    this.decoder = null;
  }
}

/** The frames of the page's test video (lib/test-clip.js), made one by one from its photograph. */
class TestFrames {
  constructor({ photo, lights }, tab) {
    this.photo = photo;
    this.lights = lights; // none given: the moss path's
    this.index = 0;
    this.tab = tab; // the wait for the page to be shown (HK-16)
  }

  async open() {}

  async next() {
    if (this.index >= TEST_FRAMES) return null;
    const i = this.index++;
    // A turn for the page between frames, so that "Stop" and the progress are seen; while the page is hidden, a wait (HK-16).
    await this.tab.whileShown(() => pause(0));
    return { image: new ImageData(makeFrame(this.photo, i, this.lights), TEST_WIDTH, TEST_HEIGHT), seconds: i / TEST_FPS };
  }

  close() {}
}

export const PHOTO_SECONDS = 10; // how long a chosen photo's video is, as long as the page's own scenes (WB-72; guessed)

/** The frames of a chosen photo's video (WB-72): the same picture each time, 24 a second, as the page plays a photo (lib/still-clip.js). */
class PhotoFrames {
  constructor({ image, from = 0 }, duration, tab) {
    this.image = image;
    this.from = from; // the second of the photo's own time that the video starts at: the effects go on from what is on show
    this.count = Math.round(duration * TEST_FPS);
    this.index = 0;
    this.tab = tab;
  }

  async open() {}

  async next() {
    if (this.index >= this.count) return null;
    const i = this.index++;
    await this.tab.whileShown(() => pause(0));
    return { image: this.image, seconds: i / TEST_FPS };
  }

  close() {}
}

// The common frame rates: a rate within 0.2 percent of one of them is taken as it (a file's times are often kept to the
// millisecond, so 24 frames a second come out as steps of 0.041 and 0.042).
const COMMON_RATES = [23.976, 24, 25, 29.97, 30, 48, 50, 59.94, 60];

/** The video's own frame rate, as frames a second: the frames over the time they span, snapped to a common rate. */
export function rateOf(times) {
  // Frames that all stood at one time (`stamped`) span no time of the file's own: the film then lasts as long as the file says.
  if (times.length < 2 || !(times.at(-1) - times[0] > (2 * (times.length - 1) * APART) / 1e6)) return 0;
  const rate = (times.length - 1) / (times.at(-1) - times[0]);
  const near = COMMON_RATES.reduce((best, common) => (Math.abs(rate - common) < Math.abs(rate - best) ? common : best));
  return Math.abs(rate - near) / near < 0.002 ? near : rate;
}

/**
 * What `soundToWrite` gives, made by a worker of the save's own (lib/sound/save-worker.js) so that the page goes on meanwhile (WB-73).
 * "Stop" ends it at once with `Stopped`, and the worker is ended however this ends. Where no worker can be made, or it ends in an error,
 * the sound is made here, on the page's thread: the same samples, with the page standing still while they are made.
 */
async function makeSound(buffer, length, change, recordings, signal) {
  let worker = null;
  try {
    const made = new Promise((resolve, reject) => {
      worker = new Worker(new URL('./sound/save-worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => resolve(data);
      worker.onerror = (event) => { event.preventDefault(); reject(new Error(event.message)); };
      worker.onmessageerror = () => reject(new Error('the worker\'s sound could not be read'));
      // Copies, handed over: the decoded buffer's own memory belongs to it and cannot be.
      const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c).slice(0, length));
      worker.postMessage({ channels, numberOfChannels: buffer.numberOfChannels, sampleRate: buffer.sampleRate, length, change, recordings }, channels.map((x) => x.buffer));
    });
    return await orStopped(made, signal);
  } catch (error) {
    if (error instanceof Stopped) throw error;
  } finally {
    worker?.terminate();
  }
  return soundToWrite(buffer, length, change, recordings);
}

/**
 * The readings that the voices of `change` are cut from, each a Float64Array, for `soundToWrite`. Null where the sound is
 * not changed, where the profile has no voice that can be heard (`usesRecorded`: nothing is read then), and where the
 * readings could not be read: the voices are then left out, and none is made in code (AU-18). `read` is `readVoices`.
 * Whatever puts the page's sound in a file calls this: the save below, and tools/page_clip.mjs, whose files had no voices
 * at all on 2026-12-04 because it handed `soundToWrite` no readings.
 */
export async function recordingsFor(change, read = readVoices) {
  if (!change?.on || !usesRecorded(change.profile, change.fixed ?? [])) return null;
  try {
    return (await read()).map((x) => Float64Array.from(x));
  } catch {
    return null;
  }
}

const FADE_OUT = 0.02; // seconds: a scene's sound is made to go round, and in a file it ends, so its last bit fades to nothing

/**
 * The sound of what is saved, before anything is done to it: that of a chosen video's `file`, or the one the page makes for a scene's
 * `place` (WB-72). It has what is used of an AudioBuffer. Null where there is none that can be read.
 */
async function readSound({ file, place }) {
  if (place) {
    const channels = sceneSound(place, SOUND_RATE, TEST_FRAMES / TEST_FPS, 2);
    const fade = Math.round(FADE_OUT * SOUND_RATE);
    for (const x of channels) for (let k = 0; k < fade; k++) x[x.length - 1 - k] *= k / fade;
    return { sampleRate: SOUND_RATE, length: channels[0].length, numberOfChannels: 2, getChannelData: (c) => channels[c] };
  }
  if (!file) return null;
  try {
    const buffer = await new OfflineAudioContext(1, 1, SOUND_RATE).decodeAudioData(await file.arrayBuffer());
    return buffer.length ? buffer : null;
  } catch {
    return null;
  }
}

/** The encoder's settings for the sound of an MP4 file (AAC-LC) and of a WebM file (Opus). [Chrome on Windows takes AAC at 96, 128, 160 or 192 kbit/s only.] */
export const soundConfig = (codec, channels) => (codec === 'aac'
  ? { codec: 'mp4a.40.2', sampleRate: SOUND_RATE, numberOfChannels: channels, bitrate: channels === 1 ? 128000 : 192000 }
  : { codec: 'opus', sampleRate: SOUND_RATE, numberOfChannels: channels, bitrate: 128000 * channels });

/** Whether this browser can encode sound as `codec`, 'aac' or 'opus', in each of these numbers of channels. */
export async function encodesSound(codec, counts = [1, 2]) {
  if (typeof AudioEncoder !== 'function' || typeof AudioData !== 'function') return false;
  try {
    for (const channels of counts) if ((await AudioEncoder.isConfigSupported(soundConfig(codec, channels))).supported !== true) return false;
    return true;
  } catch {
    return false;
  }
}

const ANSWERS = 5000; // milliseconds an encoder has for a tenth of a second of silence (guessed)

/** Whether the browser makes AAC of a tenth of a second of silence in each of these numbers of channels: some say that they can and then fail (WB-72). */
export async function makesAac(counts, signal = null) {
  if (!(await orStopped(encodesSound('aac', counts), signal))) return false;
  for (const channels of counts) {
    let encoder = null;
    let timer = null;
    try {
      let got = 0;
      const frames = SOUND_RATE / 10;
      const made = new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(new Error('the encoder does not answer')), ANSWERS);
        encoder = new AudioEncoder({ output: () => { got += 1; }, error: reject });
        encoder.configure(soundConfig('aac', channels));
        const silence = new AudioData({ format: 'f32-planar', sampleRate: SOUND_RATE, numberOfFrames: frames, numberOfChannels: channels, timestamp: 0, data: new Float32Array(frames * channels) });
        encoder.encode(silence);
        silence.close();
        encoder.flush().then(resolve, reject);
      });
      await orStopped(made, signal);
      if (!got) return false;
    } catch (error) {
      if (error instanceof Stopped) throw error;
      return false;
    } finally {
      clearTimeout(timer);
      if (encoder && encoder.state !== 'closed') encoder.close();
    }
  }
  return true;
}

/**
 * The first `seconds` of `buffer` (`readSound`) encoded as `codec`: { chunks, head, channels, changed } or, where there is none or the
 * browser cannot, { reason } (`none`, `cannot`, or `lost` where AAC failed and a WebM would keep the sound). `change` is the sound as the
 * page plays it (`soundToWrite`). `onSound` is called once where the sound has to be made, before it is.
 */
async function encodeSound(buffer, codec, seconds, signal, change = null, onSound = null) {
  if (!buffer) return { reason: 'none' };
  if (typeof AudioEncoder !== 'function' || typeof AudioData !== 'function') return { reason: 'cannot' };
  const length = Math.min(buffer.length, Math.round(seconds * SOUND_RATE));
  // The readings that the voices are cut from (AU-12). The page's player hands its own to its worker, so they are read
  // again here (the browser keeps them). Until 2026-12-04 a saved video was given none, and its voices were made in code.
  const recordings = await orStopped(recordingsFor(change), signal);
  const making = readsSamples(buffer, length, change);
  if (making) onSound?.();
  const { planes, changed } = making ? await makeSound(buffer, length, change, recordings, signal) : soundToWrite(buffer, length, change, recordings);
  // The planes to write, not the decoded buffer, say how many channels: `orbit` (AU-17) makes a mono sound two.
  const channels = planes.length;
  const without = async () => ({ reason: codec === 'aac' && await orStopped(encodesSound('opus', [channels]), signal) ? 'lost' : 'cannot' });
  if (!(await orStopped(encodesSound(codec, [channels]), signal))) return without();
  const chunks = [];
  let description = null;
  let failure = null;
  const encoder = new AudioEncoder({
    output: (chunk, metadata) => {
      const given = metadata?.decoderConfig?.description;
      if (given && !description) description = new Uint8Array(ArrayBuffer.isView(given) ? given.buffer.slice(given.byteOffset, given.byteOffset + given.byteLength) : given.slice(0));
      chunks.push({ data: chunkBytes(chunk), timestamp: chunk.timestamp });
    },
    error: (error) => { failure = error; },
  });
  // An encoder that fails part way leaves the file without sound, and the words say so: the picture took minutes to draw.
  try {
    encoder.configure(soundConfig(codec, channels));
    const piece = SOUND_RATE / 10;
    for (let start = 0; start < length; start += piece) {
      if (signal?.aborted) throw new Stopped();
      const n = Math.min(piece, length - start);
      const planar = new Float32Array(n * channels);
      for (let c = 0; c < channels; c++) planar.set(planes[c].subarray(start, start + n), c * n);
      const data = new AudioData({ format: 'f32-planar', sampleRate: SOUND_RATE, numberOfFrames: n, numberOfChannels: channels, timestamp: Math.round((start / SOUND_RATE) * 1e6), data: planar });
      encoder.encode(data);
      data.close();
    }
    await orStopped(encoder.flush(), signal);
  } catch (error) {
    if (error instanceof Stopped) throw error;
    failure ??= error;
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }
  if (failure || !chunks.length) return without();
  const isHead = description && description.length >= 19 && new TextDecoder().decode(description.subarray(0, 8)) === 'OpusHead';
  return { chunks, channels, changed, head: codec === 'opus' ? (isHead ? description : opusHead(channels, SOUND_RATE)) : null };
}

/**
 * One pass through every frame at `rate`: draws, counts and encodes each. Returns what the file needs and the counts.
 * `onFrame(out, seconds, index)`, when given, is handed each drawn frame (`{ width, height, data }`) before it is encoded.
 */
async function drawAll(job) {
  const { renderer, profile, signal } = job;
  // People (FX-93) and what is behind closed eyes (FX-91) are pictures to load: a saved file waits for them, until the visitor stops it.
  await picturesReady(profile, renderer.moduleFor, signal);
  try {
    if (signal?.aborted) throw new Stopped();
    return await drawEach(job);
  } finally { picturesDone(profile, renderer.moduleFor); } // also where the video does not open: what is held is never let go of by itself
}

async function drawEach({ video, frames, renderer, profile, intensity, rise, fall = 0, overrides, signal, onProgress, onFrame, width, height, duration, features = null, beside = false, version = 0, passBefore = 0 }) {
  await frames.open();
  const codedWidth = beside ? width * 2 : width;
  const session = new Session(renderer, width, height, profile.effects.map((use) => use.effect), [], profile.closed ?? null, version);
  session.waited = true;
  // A view that builds at rest (FX-51, the profile's `settle`): made here, since a retry calls this again with a new session.
  // A saved video has no button, so only the profile's blinks open its eyes.
  const calm = profile.settle ? { rest: createSettle(profile.settle, version), eyes: createEyes() } : null;
  const counter = new FlashCounter();
  const input = { worstArea: 0, worstBlock: 0, worstShare: 0 }; // the input's own worst, as the command line counts it
  const chunks = [];
  const times = [];
  let failure = null;
  let wake = null; // ends the wait on a full queue where the encoder fails
  const encoderError = (error) => (H264.includes(video.plan) ? new PictureFailed(error) : error);
  const encoder = new VideoEncoder({
    output: (chunk, metadata) => {
      chunks.push({ data: chunkBytes(chunk), timestamp: chunk.timestamp, key: chunk.type === 'key' });
    },
    error: (error) => { failure ??= encoderError(error); wake?.(); },
  });
  try {
    // The frame rate is not known before the frames have been seen: the encoder is told the nominal 30, which only steers
    // its rate control; each frame carries its own time.
    try { encoder.configure(video.config); } catch (error) { throw encoderError(error); }
    const held = video.plan.option ? { [video.plan.option]: { quantizer: video.quantizer ?? video.plan.quantizer } } : {};
    let lastKey = -Infinity;
    for (let index = 0; ; ) {
      if (signal?.aborted) throw new Stopped();
      if (failure) throw failure;
      const frame = await frames.next();
      if (signal?.aborted) throw new Stopped();
      if (!frame) break;
      const { image, seconds } = frame;
      const second = seconds + (frames.from ?? 0); // the effects' own time: a photo's clip goes on from the second on show (WB-72)
      if (times.length && seconds <= times.at(-1)) continue; // the same frame again: it is in already
      // In a course each frame is at the course's intensity for its own time, the steady parameters at the intensity set: the
      // file is one pass of the video, so its course runs over the video's own length once (WB-38).
      // A parameter that hears the sound follows its features at this frame's time (FX-35), as on the screen.
      // A come-down by way of black (WB-40, the profile's `comedown`) darkens the frame too, and the effects' info says where the
      // top of the course is.
      const span = { rise, fall, length: duration };
      const { intensity: now, dark } = courseDark(intensity, seconds, span, profile.comedown ?? null, profile.comeup ?? null);
      // With a `settle` (FX-51) the effects but `blinks` are read at `now` times its factor, which the frames before this one set.
      const open = calm ? now * calm.rest.factor(second) : now;
      // The profile is handed to `heardAt`, so that an entry that shapes its feature (FX-56) finds its shaped series.
      const heard = heardAt(features, seconds, profile);
      let values = settledValues(profile, now, open, overrides, second, intensity, heard);
      // As a photo that waits for its first Play is on show: no blink that begins before this second shuts the view (`passed` of effects/blinks.js).
      if (passBefore > 0) values = values.map((own, i) => (profile.effects[i].effect.name === 'blinks' ? { ...own, held: passBefore } : own));
      const info = { index, seconds: second, repeat: false, ...courseInfo(span, seconds) };
      // Closed eyes (FX-47): the profile's own spells behind its blinks, with the `closed` list's values beside the main list's.
      const closing = profile.closed ? { closedValues: closedValues(profile, now, second, intensity, heard), light: closedLight(profile, now) } : {};
      // With a `settle` the session keeps the follow of the run (FX-55), whose speed and cuts the settle reads.
      const out = session.frame(image, values, info, { blocks: true, show: false, dark, ...closing, intensity: now, follow: Boolean(calm) });
      if (calm) calm.rest.step({ seconds: second, speed: out.moved.speed, cut: out.moved.cut, opened: calm.eyes.see(out.w) });
      const figures = counter.push(out.blocks, seconds);
      input.worstArea = Math.max(input.worstArea, figures.window.input.worstArea);
      input.worstBlock = Math.max(input.worstBlock, figures.window.input.worstBlock);
      input.worstShare = Math.max(input.worstShare, shareOver(figures.window.input.flashes));
      onFrame?.(out, seconds, index);
      const microseconds = Math.round(seconds * 1e6);
      // With the original beside it (WB-46) the frame is twice as wide: the input's frame on the left, the changed one on the right.
      // The flash count above is of the changed frame alone.
      const bytes = beside ? placeBeside(image.data, out.data, width, height) : out.data;
      const picture = new VideoFrame(toI420(bytes, codedWidth, height, DITHER), { format: 'I420', codedWidth, codedHeight: height, timestamp: microseconds, colorSpace: COLOUR });
      const key = seconds - lastKey >= KEY_EVERY - 1e-6;
      if (key) lastKey = seconds;
      try {
        encoder.encode(picture, { keyFrame: key, ...held });
      } catch (error) {
        await turn(); // the encoder's own error says more than "closed codec", and can come a moment after it
        throw failure ?? encoderError(error);
      } finally {
        picture.close();
      }
      times.push(seconds);
      index += 1;
      onProgress?.({ frames: index, seconds, duration });
      while (encoder.encodeQueueSize > 2 && !failure) await orStopped(new Promise((resolve) => { wake = resolve; encoder.addEventListener('dequeue', resolve, { once: true }); }), signal);
    }
    try {
      await orStopped(encoder.flush(), signal);
    } catch (error) {
      throw error instanceof Stopped ? error : failure ?? encoderError(error);
    }
    if (failure) throw failure;
    // An encoder that ends with no error and no picture (WB-73): an MP4 starts again as a WebM, and a WebM ends here, before any sound is made.
    if (times.length && !chunks.length) throw encoderError(new Error('The browser\'s encoder gave no picture, so no file was made.'));
  } finally {
    if (encoder.state !== 'closed') encoder.close();
    session.dispose();
    frames.close();
  }
  return { chunks, times, worst: counter.worst.output, input };
}

/**
 * Saves a video. `source` is { file, width, height, duration } for a chosen video, { photo, lights, place } for a scene of the page's
 * own (the "test video" below; `place` names its sound, and with none it has no sound), or { image, from } for a chosen photo as a
 * video of PHOTO_SECONDS (WB-72): `image` an ImageData of even sides, `from` the second of the photo's own time the effects go on from.
 * `format` is 'webm' or 'mp4' (WB-72). An MP4 is made only where the browser encodes H.264 at this size and, where there is sound to
 * write, AAC (or no sound at all); otherwise the file is a WebM, and the result's `format` says which was made.
 * Where the H.264 encoder fails all the same the save starts again as a WebM. `passBefore` holds the eyes open through any blink that
 * begins before that second, as a photo that was never played is on show.
 * `profile` is a parsed profile (the page's `current()`), with `intensity`, `rise` (the come-up in seconds, 0 for none), `fall`
 * (the come-down in seconds, counted back from the end of the video, 0 for none; WB-38) and
 * `overrides` as the page draws it.
 * `signal` (an AbortSignal) stops it: the promise then rejects with `Stopped`. `onProgress({ frames, seconds, duration })`
 * is called after each frame. `codecs`, when given, names the codecs to try (of VIDEO_CODECS, in their order). `height`,
 * when given and lower than a chosen video's own, is the height it is saved at (`sizeFor`); `smaller` asks for a smaller
 * file (`SMALLER`); `beside` puts the input's frame on the left of each changed frame (WB-46), so the file, and `width`
 * below, is twice as wide. Resolves
 * with { blob, frames, seconds, fps, width, height, codec, format, sound, flash: { output, input, over }, moves, tries }: `codec` is the name of
 * the one used ('H.264', 'AV1', 'VP9' or 'VP8'); `sound` is 'changed' (the profile's changed sound, WB-28), 'kept', 'none' (the file has no sound the browser
 * could read), 'cannot' (it cannot encode sound) or 'lost' (AAC failed part way, and a WebM would keep the sound); `over` is true when the clip breaks the command line's rule (a quarter
 * of a window over LIMIT flashes in a second with a worst window higher than the input's, or AREA of all the blocks or
 * more over it, a larger share than the input's); `moves` is every move the save made of its video, over all its tries, each
 * { reason, to } (HK-19): `to` the time moved to, `reason` 'end' (to the end, for a last frame skipped), 'away' (to another
 * frame, before a move is made again or the video is played again), 'skip' (back for a frame skipped) or 'read-late' (back for a
 * frame read late, HK-14). It is empty for the test video. `tries` is how many times the frames were gone through: 1, and 1 more
 * for each start again at half the speed after a frame that could not be gone back for.
 * A played save waits while the page is hidden (HK-16): `onWait(waiting)` is called with true once where a wait starts and with
 * false once where it ends. `onSound()` is called once, after the last frame, where the sound has to be levelled or changed, which a
 * worker does (WB-73, `makeSound`): it takes seconds on a long clip. `waits` ({ stall, settle, brief, look }, milliseconds; WAITS for each not given) is set only by a test.
 * `reader` (WB-55) is 'auto' (decoded where `decodable` takes the file, and played otherwise), 'played' or 'decoded' (an error
 * where the file cannot be decoded); the result's `reader` says which made the file: 'decoded', 'played' (also where a decoder
 * failed and the save started again played), 'test' (the test video) or 'photo' (a chosen photo). A decoded save never waits and never calls `onWait`.
 */
export async function saveVideo({ source, renderer, profile, intensity, rise = 0, fall = 0, overrides, signal, onProgress, onWait = null, onSound = null, onFrame, sound: soundChange = null, features = null, codecs = null, height: wanted = 0, smaller = false, beside = false, version = 0, waits = WAITS, reader = 'auto', format = 'webm', passBefore = 0 }) {
  if (!['webm', 'mp4'].includes(format)) throw new Error(`no such kind of file: ${format}`);
  if (!['auto', 'played', 'decoded'].includes(reader)) throw new Error(`no such reader: ${reader}`);
  if (!canSave()) throw new Error('This browser cannot save a video: it has no WebCodecs video encoder.');
  const test = Boolean(source.photo);
  const still = Boolean(source.image); // a chosen photo, as a video of PHOTO_SECONDS (WB-72)
  // A chosen video is saved at its own size, or `wanted` high where that is lower (`sizeFor`): its frames are made smaller by
  // the browser's own scaling as they are read, as the page's "Drawn at" makes them, and the effects are drawn at that size.
  const own = test ? { width: TEST_WIDTH, height: TEST_HEIGHT } : still ? { width: source.image.width, height: source.image.height } : sizeFor(source.width, source.height, wanted);
  const duration = test ? TEST_FRAMES / TEST_FPS : still ? PHOTO_SECONDS : source.duration;
  // The kind of file (WB-72). An MP4 is made only where the whole of it can be: it needs H.264, which takes even sizes only, and, where
  // there is sound to write, AAC. A browser that encodes no sound at all makes one without sound, since its WebM would have none either.
  // Everywhere else the file is a WebM. Opus is not put in an MP4: the players that refuse a WebM are likely to refuse that too.
  // The sound is read before the frames only where that has to be known; a WebM reads it at the end.
  const even = (v) => Math.max(2, v - (v % 2));
  let video = format === 'mp4' ? await orStopped(chooseVideoCodec(even(own.width) * (beside ? 2 : 1), even(own.height), null, smaller, H264), signal) : null;
  let buffer; // undefined until it is read, null for none
  if (video) {
    buffer = await orStopped(readSound(source), signal);
    const counts = buffer && [...new Set([Math.min(MOST_CHANNELS, buffer.numberOfChannels), 2])]; // the profile can make two of one
    if (buffer && !(await makesAac(counts, signal)) && await orStopped(encodesSound('opus'), signal)) video = null;
  }
  let mp4 = Boolean(video);
  let width;
  let height;
  let fileWidth;
  const takeWebm = async () => {
    mp4 = false;
    video = await orStopped(chooseVideoCodec(own.width * (beside ? 2 : 1), own.height, codecs, smaller), signal);
    if (!video) throw new Error(`This browser cannot encode a video of ${own.width * (beside ? 2 : 1)} by ${own.height} as ${format === 'mp4' ? 'H.264, ' : ''}AV1, VP9 or VP8, so it cannot be saved here.`);
  };
  const takeSize = () => {
    ({ width, height } = mp4 ? { width: even(own.width), height: even(own.height) } : own);
    fileWidth = beside ? width * 2 : width;
  };
  if (!mp4) await takeWebm();
  takeSize();

  // Which reader goes through the frames (WB-55): the decoded one where the browser can decode the file without playing it,
  // and otherwise, or where asked, the played one.
  let decoded = null;
  if (!test && !still && reader !== 'played') {
    decoded = await decodable(source.file, signal);
    if (signal?.aborted) throw new Stopped();
    if (!decoded && reader === 'decoded') throw new Error('This browser cannot decode this video without playing it.');
  }
  let used = test ? 'test' : still ? 'photo' : decoded ? 'decoded' : 'played';

  let drawn = null;
  let rate = 1;
  const moves = []; // every move of the save's video, { reason, to }, over all its tries (HK-19)
  let tries = 0; // how many times the frames were gone through: 1, and 1 more for each start again
  let starts = 0; // the starts again at half the speed after `Dropped`
  const tab = new TabWait(signal, onWait);
  try {
    for (;;) {
      tries += 1;
      const frames = test ? new TestFrames(source, tab)
        : still ? new PhotoFrames(source, duration, tab)
        : used === 'decoded' ? new DecodedFrames(source.file, decoded, width, height, signal)
          : new VideoFrames(source.file, width, height, rate, tab, { ...WAITS, ...waits }, moves);
      try {
        drawn = await drawAll({ video, frames, renderer, profile, intensity, rise, fall, overrides, signal, onProgress, onFrame, width, height, duration, features, beside, version, passBefore });
        break;
      } catch (error) {
        if (signal?.aborted) throw new Stopped();
        // The H.264 encoder failed, at its first frame or a late one: the save starts again as a WebM, at the video's own size (WB-72).
        if (error instanceof PictureFailed) { await takeWebm(); takeSize(); continue; }
        // The decoder failed, before or after frames were drawn: the save starts again from the start, played (WB-55).
        if (error instanceof DecoderFailed) { used = 'played'; continue; }
        if (!(error instanceof Dropped)) throw error;
        if (starts >= RETRIES) throw new Error(`The browser kept skipping frames of this video, so it could not be saved whole. What stopped it: ${error.why}.`);
        starts += 1;
        rate /= 2;
      }
    }
  } finally {
    tab.close();
  }
  if (!drawn.times.length) throw new Error('No frame of the video could be read.');

  const fps = test || still ? TEST_FPS : rateOf(drawn.times);
  // The picture lasts to the end of its last frame; a video of one frame lasts as long as the file says.
  const seconds = fps > 0 ? drawn.times.at(-1) + 1 / fps : Math.max(drawn.times.at(-1), duration || 0);
  if (buffer === undefined) buffer = await orStopped(readSound(source), signal);
  const sound = await encodeSound(buffer, mp4 ? 'aac' : 'opus', seconds, signal, soundChange ? { ...soundChange, version } : null, onSound);
  if (signal?.aborted) throw new Stopped();

  const writer = mp4 ? new Mp4Writer({
    video: { width: fileWidth, height, colour: COLOUR },
    audio: sound.chunks ? { sampleRate: SOUND_RATE, channels: sound.channels, bitrate: soundConfig('aac', sound.channels).bitrate } : null,
  }) : new WebmWriter({
    video: { codec: video.plan.track, width: fileWidth, height, fps, colour: COLOUR },
    audio: sound.chunks ? { sampleRate: SOUND_RATE, channels: sound.channels, head: sound.head } : null,
  });
  for (const chunk of drawn.chunks) writer.addVideo(chunk.data, chunk.timestamp, chunk.key);
  for (const chunk of sound.chunks ?? []) writer.addAudio(chunk.data, chunk.timestamp);
  const blob = writer.finish(seconds);

  const output = drawn.worst;
  const over = (output.worstArea > LIMIT && output.worstArea > drawn.input.worstArea) || (output.worstShare >= AREA && output.worstShare > drawn.input.worstShare);
  return {
    blob,
    frames: drawn.times.length,
    seconds,
    fps,
    width: fileWidth,
    height,
    codec: video.plan.name,
    format: mp4 ? 'mp4' : 'webm',
    sound: sound.chunks ? (sound.changed || 'kept') : sound.reason, // 'changed', 'levelled' (AU-16) or 'kept'
    flash: { output: { worstArea: output.worstArea, worstBlock: output.worstBlock, worstShare: output.worstShare }, input: drawn.input, over },
    moves,
    tries,
    reader: used,
    look: used === 'decoded' ? decoded.look : null,
  };
}
