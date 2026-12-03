// Saving a video from the page (WB-27). The save does not record the screen: it goes through the video's frames one by
// one at their own times, draws each through the render with that frame's seconds and the effects' memory carried from
// frame to frame (one Session, as `clip` does), off-screen and without the flash guard's softening, encodes it with
// WebCodecs (`VideoEncoder`, VP8) and writes a WebM file with the page's own writer (lib/webm.js). The video's sound goes
// into the file as it is, in time (decoded with `decodeAudioData` and encoded as Opus with `AudioEncoder`), where the
// browser can. Where the profile changes the sound and the visitor has not turned that off (WB-28), the sound put in the
// file is the changed sound, made from the decoded sound cut to the picture's length by the same modules that make what is
// heard (lib/sound/render.js and its loudness guard), and written `LOSSY_MARGIN` down, as the command line writes Opus.
// Where "Level the sound" is ticked (AU-16) the cut sound is levelled first, at its own rate, by the same function
// (lib/sound/guard.js, `level`), and the caps are the levelled sound's; its gain is not held to the playing track's, since
// the span and the rate differ. Levelled sound is written `LOSSY_MARGIN` down too.
// The whole clip is counted for flashing
// by the page's counter (lib/flash.js) as it is drawn, and the result says whether it breaks the command line's rule.
//
// How each frame of a chosen video is reached: a second <video> of the same file, muted, plays; in the
// `requestVideoFrameCallback` that presents a frame it is paused at once, the frame is read and drawn, and only then does
// it play on to the next. The video waits while a frame is drawn, so a slow card skips nothing. A frame the browser drops
// all the same (`getVideoPlaybackQuality().droppedVideoFrames` rises, or `presentedFrames` steps by more than 1) starts the
// save again from the first frame at half the speed, up to RETRIES times. The test video is made frame by frame.
import { Session } from './render.js';
import { profileValues, comeUp } from './profile.js';
import { FlashCounter, LIMIT, AREA, shareOver } from './flash.js';
import { WebmWriter, chunkBytes, opusHead } from './webm.js';
import { renderSound, MOST_CHANNELS } from './sound/render.js';
import { level } from './sound/guard.js';
import { makeFrame, FPS as TEST_FPS, FRAMES as TEST_FRAMES, WIDTH as TEST_WIDTH, HEIGHT as TEST_HEIGHT } from './test-clip.js';

export const SOUND_RATE = 48000; // Opus's own rate: the sound is decoded at it
const KEY_EVERY = 2; // seconds between key frames
const RETRIES = 3; // starts again at half the speed after a dropped frame, this many times
const STALL = 15000; // milliseconds with no frame and no end: the video has stopped giving frames
const VIDEO_CODEC = 'vp8';
// Changed sound is written this much under the guard's caps in a lossy file: 0.25 dB, the command line's `LOSSY_MARGIN`
// (sensorium/io.py), measured once there to bring every Opus and AAC file it tried back under the caps.
export const LOSSY_MARGIN = 10 ** (-0.25 / 20);

/** The save was stopped by the visitor. */
export class Stopped extends Error {
  constructor() {
    super('Saving was stopped. No file was made.');
    this.name = 'Stopped';
  }
}

/** The browser dropped a frame while the save went through them. */
class Dropped extends Error {}

/** Whether this browser has what a save needs: WebCodecs' video encoder and frames made from bytes. */
export function canSave() {
  return typeof VideoEncoder === 'function' && typeof VideoFrame === 'function';
}

/** A bit rate for a picture of this size at this rate: generous, so that a frame comes back close to what was drawn. */
export function bitrateFor(width, height, fps) {
  return Math.round(Math.min(40e6, Math.max(2e6, width * height * fps * 0.5)));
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
 * The chroma of each 2 by 2 square is that of the mean of its pixels.
 */
export function toI420(data, width, height) {
  const cw = Math.ceil(width / 2);
  const ch = Math.ceil(height / 2);
  const out = new Uint8Array(width * height + 2 * cw * ch);
  const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
  for (let p = 0, q = 0; p < width * height; p++, q += 4) {
    out[p] = clamp(16 + 0.256788 * data[q] + 0.504129 * data[q + 1] + 0.0979059 * data[q + 2]);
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

const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));

/** The frames of a chosen video file, one at a time, each read while the video is paused on it. */
class VideoFrames {
  constructor(file, width, height, rate) {
    this.file = file;
    this.width = width;
    this.height = height;
    this.rate = rate;
    this.url = null;
    this.video = null;
    this.presented = null;
    this.dropped = 0;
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
    video.requestVideoFrameCallback((now, metadata) => { if (!this.firstTaken) this.first = metadata; });
    await new Promise((resolve, reject) => {
      video.addEventListener('loadeddata', resolve, { once: true });
      video.addEventListener('error', () => reject(new Error('the video could not be read again for saving')), { once: true });
      video.src = this.url;
    });
    for (let waited = 0; !this.first && waited < 500; waited += 25) await new Promise((resolve) => setTimeout(resolve, 25));
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.context = this.canvas.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true });
    this.dropped = this.droppedNow();
  }

  droppedNow() {
    return this.video.getVideoPlaybackQuality?.().droppedVideoFrames ?? 0;
  }

  /** The frame on show as an ImageData; drawn again on the next animation frame while the browser gives no pixels yet. */
  async grab() {
    for (let tries = 0; ; tries++) {
      this.context.clearRect(0, 0, this.width, this.height);
      this.context.drawImage(this.video, 0, 0, this.width, this.height);
      const image = this.context.getImageData(0, 0, this.width, this.height, { colorSpace: 'srgb' });
      if (image.data[3] !== 0) return image;
      if (tries > 100) throw new Error('a frame of the video could not be read');
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  }

  /** The next frame, { image, seconds }, or null after the last. Throws `Dropped` if the browser skipped one. */
  async next() {
    const video = this.video;
    if (!this.firstTaken) {
      this.firstTaken = true;
      if (this.first) {
        // Presented as the video loaded: it is on show, and the video has not played.
        this.presented = this.first.presentedFrames;
        return { image: await this.grab(), seconds: this.first.mediaTime };
      }
    }
    const meta = await new Promise((resolve, reject) => {
      let done = false;
      const finish = (value, error) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        video.removeEventListener('ended', onEnded);
        if (error) reject(error); else resolve(value);
      };
      const onEnded = () => finish(null);
      const timer = setTimeout(() => finish(null, new Error('the video stopped giving frames while it was being saved')), STALL / this.rate);
      video.requestVideoFrameCallback((now, metadata) => {
        video.pause(); // at once, in the callback that presents the frame: nothing moves on while it is drawn
        finish(metadata);
      });
      video.addEventListener('ended', onEnded);
      if (video.ended) { finish(null); return; }
      video.playbackRate = this.rate;
      video.play().catch((error) => finish(null, error));
    });
    if (!meta) return null;
    const dropped = this.droppedNow();
    if (dropped > this.dropped || (this.presented !== null && meta.presentedFrames - this.presented > 1)) throw new Dropped();
    this.presented = meta.presentedFrames;
    return { image: await this.grab(), seconds: meta.mediaTime };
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

/** The frames of the page's test video (lib/test-clip.js), made one by one from its photograph. */
class TestFrames {
  constructor(photo) {
    this.photo = photo;
    this.index = 0;
  }

  async open() {}

  async next() {
    if (this.index >= TEST_FRAMES) return null;
    const i = this.index++;
    await nextTask(); // a turn for the page between frames, so that "Stop" and the progress are seen
    return { image: new ImageData(makeFrame(this.photo, i), TEST_WIDTH, TEST_HEIGHT), seconds: i / TEST_FPS };
  }

  close() {}
}

// The common frame rates: a rate within 0.2 percent of one of them is taken as it (a file's times are often kept to the
// millisecond, so 24 frames a second come out as steps of 0.041 and 0.042).
const COMMON_RATES = [23.976, 24, 25, 29.97, 30, 48, 50, 59.94, 60];

/** The video's own frame rate, as frames a second: the frames over the time they span, snapped to a common rate. */
export function rateOf(times) {
  if (times.length < 2 || !(times.at(-1) > times[0])) return 0;
  const rate = (times.length - 1) / (times.at(-1) - times[0]);
  const near = COMMON_RATES.reduce((best, common) => (Math.abs(rate - common) < Math.abs(rate - best) ? common : best));
  return Math.abs(rate - near) / near < 0.002 ? near : rate;
}

/**
 * The samples to put in the file: the decoded sound's first `length` samples of at most two channels, as 32-bit planes,
 * levelled where `change.level` is true (AU-16; on unless it says false), and changed as `change` says ({ profile,
 * intensity, fixed, rise, on, level }, the sound as the page plays it) where the profile changes the sound and `on` is true.
 * Returns { planes, changed, gain }: `changed` is 'changed' (by the profile), 'levelled' (levelling alone raised it) or
 * false, and `gain` the levelling's gain, 1 for none.
 */
export function soundToWrite(buffer, length, change) {
  const channels = Math.min(MOST_CHANNELS, buffer.numberOfChannels);
  const cut = Array.from({ length: channels }, (_, c) => buffer.getChannelData(c).subarray(0, length));
  if (buffer.numberOfChannels > MOST_CHANNELS || !length) return { planes: cut, changed: false, gain: 1 };
  const levelled = (change?.level ?? true) ? level(cut.map((x) => Float64Array.from(x)), buffer.sampleRate) : { samples: null, gain: 1 };
  const down = (samples) => samples.map((x) => Float32Array.from(x, (v) => v * LOSSY_MARGIN));
  const plain = levelled.gain > 1 ? { planes: down(levelled.samples), changed: 'levelled', gain: levelled.gain } : { planes: cut, changed: false, gain: 1 };
  if (!change?.on || !change.profile?.sound?.length) return plain;
  const start = levelled.samples ?? cut.map((x) => Float64Array.from(x));
  const result = renderSound(start, buffer.sampleRate, change.profile, change.intensity, { fixed: change.fixed ?? [], rise: change.rise ?? 0, pictureFixed: change.pictureFixed ?? [] });
  if (!result.changed) return plain;
  return { planes: down(result.samples), changed: 'changed', gain: levelled.gain };
}

/**
 * The sound of `file`, the first `seconds` of it, encoded as Opus: { chunks, head, channels, changed } or, where there is
 * none or the browser cannot, { reason } (`none`: no sound could be read from the file; `cannot`: the browser cannot encode
 * it). `change` is the sound as the page plays it (`soundToWrite`).
 */
async function encodeSound(file, seconds, signal, change = null) {
  let buffer;
  try {
    const context = new OfflineAudioContext(1, 1, SOUND_RATE);
    buffer = await context.decodeAudioData(await file.arrayBuffer());
  } catch {
    return { reason: 'none' };
  }
  if (signal?.aborted) throw new Stopped();
  if (typeof AudioEncoder !== 'function' || typeof AudioData !== 'function') return { reason: 'cannot' };
  const length = Math.min(buffer.length, Math.round(seconds * SOUND_RATE));
  const { planes, changed } = soundToWrite(buffer, length, change);
  // The planes to write, not the decoded buffer, say how many channels: `orbit` (AU-17) makes a mono sound two.
  const channels = planes.length;
  const config = { codec: 'opus', sampleRate: SOUND_RATE, numberOfChannels: channels, bitrate: 128000 * channels };
  try {
    if (!(await AudioEncoder.isConfigSupported(config)).supported) return { reason: 'cannot' };
  } catch {
    return { reason: 'cannot' };
  }
  const chunks = [];
  let description = null;
  let failure = null;
  const encoder = new AudioEncoder({
    output: (chunk, metadata) => {
      if (metadata?.decoderConfig?.description && !description) description = new Uint8Array(metadata.decoderConfig.description.slice?.(0) ?? metadata.decoderConfig.description);
      chunks.push({ data: chunkBytes(chunk), timestamp: chunk.timestamp });
    },
    error: (error) => { failure = error; },
  });
  encoder.configure(config);
  const piece = SOUND_RATE / 10;
  for (let start = 0; start < length; start += piece) {
    if (signal?.aborted) { encoder.close(); throw new Stopped(); }
    const n = Math.min(piece, length - start);
    const planar = new Float32Array(n * channels);
    for (let c = 0; c < channels; c++) planar.set(planes[c].subarray(start, start + n), c * n);
    const data = new AudioData({ format: 'f32-planar', sampleRate: SOUND_RATE, numberOfFrames: n, numberOfChannels: channels, timestamp: Math.round((start / SOUND_RATE) * 1e6), data: planar });
    encoder.encode(data);
    data.close();
  }
  await encoder.flush();
  encoder.close();
  if (failure) return { reason: 'cannot' };
  const isHead = description && description.length >= 19 && new TextDecoder().decode(description.subarray(0, 8)) === 'OpusHead';
  return { chunks, channels, changed, head: isHead ? description : opusHead(channels, SOUND_RATE) };
}

/**
 * One pass through every frame at `rate`: draws, counts and encodes each. Returns what the file needs and the counts.
 * `onFrame(out, seconds, index)`, when given, is handed each drawn frame (`{ width, height, data }`) before it is encoded.
 */
async function drawAll({ frames, renderer, profile, intensity, rise, overrides, signal, onProgress, onFrame, width, height, duration }) {
  await frames.open();
  const session = new Session(renderer, width, height, profile.effects.map((use) => use.effect));
  const counter = new FlashCounter();
  const input = { worstArea: 0, worstBlock: 0, worstShare: 0, fineArea: 0 }; // the input's own worst, as the command line counts it
  const chunks = [];
  const times = [];
  let failure = null;
  const encoder = new VideoEncoder({
    output: (chunk, metadata) => {
      chunks.push({ data: chunkBytes(chunk), timestamp: chunk.timestamp, key: chunk.type === 'key' });
    },
    error: (error) => { failure = error; },
  });
  try {
    // The frame rate is not known before the frames have been seen: the encoder is told the nominal 30, which only steers
    // its rate control; each frame carries its own time.
    encoder.configure({ codec: VIDEO_CODEC, width, height, bitrate: bitrateFor(width, height, 30), framerate: 30, latencyMode: 'quality' });
    let lastKey = -Infinity;
    for (let index = 0; ; ) {
      if (signal?.aborted) throw new Stopped();
      if (failure) throw failure;
      const frame = await frames.next();
      if (signal?.aborted) throw new Stopped();
      if (!frame) break;
      const { image, seconds } = frame;
      if (times.length && seconds <= times.at(-1)) continue; // the same frame again: it is in already
      // In a come-up each frame is at the climb's intensity for its own time, the steady parameters at the intensity set.
      const values = profileValues(profile, comeUp(intensity, seconds, rise), overrides, seconds, intensity);
      const out = session.frame(image, values, { index, seconds, repeat: false }, { blocks: true, show: false });
      const figures = counter.push(out.blocks, seconds);
      input.worstArea = Math.max(input.worstArea, figures.window.input.worstArea);
      input.worstBlock = Math.max(input.worstBlock, figures.window.input.worstBlock);
      input.worstShare = Math.max(input.worstShare, shareOver(figures.window.input.flashes));
      input.fineArea = Math.max(input.fineArea, figures.window.input.fine?.area ?? 0); // the fine count (FL-06)
      onFrame?.(out, seconds, index);
      const microseconds = Math.round(seconds * 1e6);
      const picture = new VideoFrame(toI420(out.data, width, height), { format: 'I420', codedWidth: width, codedHeight: height, timestamp: microseconds, colorSpace: COLOUR });
      const key = seconds - lastKey >= KEY_EVERY - 1e-6;
      if (key) lastKey = seconds;
      encoder.encode(picture, { keyFrame: key });
      picture.close();
      times.push(seconds);
      index += 1;
      onProgress?.({ frames: index, seconds, duration });
      while (encoder.encodeQueueSize > 2) await new Promise((resolve) => encoder.addEventListener('dequeue', resolve, { once: true }));
    }
    await encoder.flush();
    if (failure) throw failure;
  } finally {
    if (encoder.state !== 'closed') encoder.close();
    session.dispose();
    frames.close();
  }
  return { chunks, times, worst: counter.worst.output, input };
}

/**
 * Saves a video. `source` is { file, width, height, duration } for a chosen video or { photo } for the test video.
 * `profile` is a parsed profile (the page's `current()`), with `intensity`, `rise` (the come-up in seconds, 0 for none) and
 * `overrides` as the page draws it.
 * `signal` (an AbortSignal) stops it: the promise then rejects with `Stopped`. `onProgress({ frames, seconds, duration })`
 * is called after each frame. Resolves with { blob, frames, seconds, fps, width, height, sound, flash: { output, input,
 * over } }: `sound` is 'changed' (the profile's changed sound, WB-28), 'kept', 'none' (the file has no sound the browser
 * could read) or 'cannot' (it cannot encode Opus); `over` is true when the clip breaks the command line's rule (a quarter
 * of a window over LIMIT flashes in a second with a worst window higher than the input's, or AREA of all the blocks or
 * more over it, a larger share than the input's, or a quarter of a fine window over LIMIT with more flashes than the input's
 * worst fine window: the fine count, FL-06).
 */
export async function saveVideo({ source, renderer, profile, intensity, rise = 0, overrides, signal, onProgress, onFrame, sound: soundChange = null }) {
  if (!canSave()) throw new Error('This browser cannot save a video: it has no WebCodecs video encoder.');
  const test = Boolean(source.photo);
  const width = test ? TEST_WIDTH : source.width;
  const height = test ? TEST_HEIGHT : source.height;
  const duration = test ? TEST_FRAMES / TEST_FPS : source.duration;
  const probe = { codec: VIDEO_CODEC, width, height, bitrate: bitrateFor(width, height, 30), framerate: 30 };
  let supported = false;
  try { supported = (await VideoEncoder.isConfigSupported(probe)).supported; } catch { supported = false; }
  if (!supported) throw new Error(`This browser cannot encode a video of ${width} by ${height} as VP8, so it cannot be saved here.`);

  let drawn = null;
  let rate = 1;
  for (let attempt = 0; ; attempt++) {
    const frames = test ? new TestFrames(source.photo) : new VideoFrames(source.file, width, height, rate);
    try {
      drawn = await drawAll({ frames, renderer, profile, intensity, rise, overrides, signal, onProgress, onFrame, width, height, duration });
      break;
    } catch (error) {
      if (!(error instanceof Dropped)) throw error;
      if (attempt >= RETRIES) throw new Error('The browser kept skipping frames of this video, so it could not be saved whole.');
      rate /= 2;
    }
  }
  if (!drawn.times.length) throw new Error('No frame of the video could be read.');

  const fps = test ? TEST_FPS : rateOf(drawn.times);
  // The picture lasts to the end of its last frame; a video of one frame lasts as long as the file says.
  const seconds = fps > 0 ? drawn.times.at(-1) + 1 / fps : Math.max(drawn.times.at(-1), duration || 0);
  const sound = test ? { reason: 'none' } : await encodeSound(source.file, seconds, signal, soundChange);
  if (signal?.aborted) throw new Stopped();

  const writer = new WebmWriter({
    video: { codec: 'V_VP8', width, height, fps, colour: COLOUR },
    audio: sound.chunks ? { sampleRate: SOUND_RATE, channels: sound.channels, head: sound.head } : null,
  });
  for (const chunk of drawn.chunks) writer.addVideo(chunk.data, chunk.timestamp, chunk.key);
  for (const chunk of sound.chunks ?? []) writer.addAudio(chunk.data, chunk.timestamp);
  const blob = writer.finish(seconds);

  const output = drawn.worst;
  const over = (output.worstArea > LIMIT && output.worstArea > drawn.input.worstArea) || (output.worstShare >= AREA && output.worstShare > drawn.input.worstShare)
    || (output.fineArea > LIMIT && output.fineArea > drawn.input.fineArea); // the fine count (FL-06), as the command line refuses on it
  return {
    blob,
    frames: drawn.times.length,
    seconds,
    fps,
    width,
    height,
    sound: sound.chunks ? (sound.changed || 'kept') : sound.reason, // 'changed', 'levelled' (AU-16) or 'kept'
    flash: { output: { worstArea: output.worstArea, worstBlock: output.worstBlock, worstShare: output.worstShare, fineArea: output.fineArea }, input: drawn.input, over },
  };
}
