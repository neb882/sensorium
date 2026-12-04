// Helpers for the tests of the page's sound (WB-28): a clip with sound made in the test browser, the tracks the page made
// read through its test hook, and the Python's render of the same samples. No clip is committed, and nobody listens.
import { uv } from './support.mjs';
import fs from 'node:fs';
import path from 'node:path';

const SCRIPT = 'web/tests/sound_values.py';

/**
 * A WebM file of `seconds` of a slowly brightening grey picture (`width` by `height`, `fps` frames a second, VP8) with
 * `channels` channels of Opus sound at 48000: a sweep from 200 to 4000 Hz at 0.3 on the first channel, and on the second
 * a quieter noise from a fixed sequence. Made in the page (`page` must be on the site), with the page's own writer.
 */
export async function soundClip(page, { seconds = 3, fps = 10, width = 64, height = 36, channels = 2, gain = 1 } = {}) {
  const base64 = await page.evaluate(async ({ seconds, fps, width, height, channels, gain }) => {
    const { WebmWriter, chunkBytes, opusHead } = await import('./lib/webm.js');
    const { toI420, COLOUR } = await import('./lib/save-video.js');
    const frames = Math.round(seconds * fps);
    const video = [];
    const encoder = new VideoEncoder({ output: (chunk) => video.push([chunkBytes(chunk), chunk.timestamp, chunk.type === 'key']), error: (e) => { throw e; } });
    encoder.configure({ codec: 'vp8', width, height, bitrate: 1e6, framerate: fps });
    const rgba = new Uint8Array(width * height * 4);
    for (let i = 0; i < frames; i++) {
      rgba.fill(60 + Math.round((120 * i) / frames));
      const frame = new VideoFrame(toI420(rgba, width, height), { format: 'I420', codedWidth: width, codedHeight: height, timestamp: Math.round((i / fps) * 1e6), colorSpace: COLOUR });
      encoder.encode(frame, { keyFrame: i % fps === 0 });
      frame.close();
    }
    await encoder.flush();
    encoder.close();
    const rate = 48000;
    const length = Math.round(seconds * rate);
    const k = Math.log(4000 / 200);
    let s = 12345;
    const planes = [
      Float32Array.from({ length }, (_, n) => gain * 0.3 * Math.sin(2 * Math.PI * 200 * seconds / k * (Math.exp((n / rate / seconds) * k) - 1))),
      Float32Array.from({ length }, () => { s = (s * 16807) % 2147483647; return gain * 0.4 * (s / 2147483647 - 0.5); }),
    ].slice(0, channels);
    const sound = [];
    let head = null;
    const audioEncoder = new AudioEncoder({
      output: (chunk, meta) => { if (meta?.decoderConfig?.description && !head) head = new Uint8Array(meta.decoderConfig.description); sound.push([chunkBytes(chunk), chunk.timestamp]); },
      error: (e) => { throw e; },
    });
    audioEncoder.configure({ codec: 'opus', sampleRate: rate, numberOfChannels: channels, bitrate: 96000 * channels });
    for (let start = 0; start < length; start += 4800) {
      const n = Math.min(4800, length - start);
      const planar = new Float32Array(n * channels);
      planes.forEach((x, c) => planar.set(x.subarray(start, start + n), c * n));
      const data = new AudioData({ format: 'f32-planar', sampleRate: rate, numberOfFrames: n, numberOfChannels: channels, timestamp: Math.round((start / rate) * 1e6), data: planar });
      audioEncoder.encode(data);
      data.close();
    }
    await audioEncoder.flush();
    audioEncoder.close();
    const audio = { sampleRate: rate, channels, head: head && new TextDecoder().decode(head.subarray(0, 8)) === 'OpusHead' ? head : opusHead(channels, rate) };
    const writer = new WebmWriter({ video: { codec: 'V_VP8', width, height, fps, colour: COLOUR }, audio });
    for (const [data, time, key] of video) writer.addVideo(data, time, key);
    for (const [data, time] of sound) writer.addAudio(data, time);
    const bytes = new Uint8Array(await writer.finish(seconds).arrayBuffer());
    let out = '';
    for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(out);
  }, { seconds, fps, width, height, channels, gain });
  return Buffer.from(base64, 'base64');
}

/** Where the page's sound stands (`window.sensorium.soundState()`). */
export const soundState = (page) => page.evaluate(() => window.sensorium.soundState());

/** How many times the page has asked for its sound: read it before an action, and hand it to `soundSettled` after. */
export const soundMark = (page) => page.evaluate(() => window.sensorium.soundState().asked);

/**
 * Waits for the sound asked for after `mark` (a `soundMark` read before the action): the page has asked again, the
 * newest ask has come in, the sound is read and no track is being made. [Waiting for "not busy" alone could read the
 * state before the page had asked at all: a profile file is read before it is used. CI run 47025809288.]
 */
export async function soundSettled(page, mark, timeout = 60000) {
  if (!Number.isInteger(mark)) throw new Error('soundSettled needs the soundMark read before the action');
  await page.waitForFunction((before) => {
    const s = window.sensorium.soundState();
    return s.asked > before && s.done >= s.asked && s.state !== 'decoding' && !s.busy;
  }, mark, { timeout, polling: 50 });
  return soundState(page);
}

/** A track the page's worker holds ('made' or 'input'), as { rate, channels: [Float32Array] }. */
export async function pageTrack(page, which) {
  const got = await page.evaluate((w) => window.sensorium.soundTrack(w), which);
  if (!got) return null;
  return { rate: got.rate, channels: got.channels.map((text) => { const b = Buffer.from(text, 'base64'); return new Float32Array(b.buffer, b.byteOffset, b.length / 4).slice(); }) };
}

/** Channels to a file of interleaved float64, for sound_values.py. */
export function soundFile(folder, channels, name) {
  const size = channels[0].length;
  const all = new Float64Array(size * channels.length);
  channels.forEach((x, c) => { for (let n = 0; n < size; n++) all[n * channels.length + c] = x[n]; });
  const file = path.join(folder, `${name}.f64`);
  fs.writeFileSync(file, Buffer.from(all.buffer));
  return file;
}

/**
 * The Python's `render_sound` of `channels` at `rate` through the profile file at `intensity`, with a come-up of `rise` seconds
 * and a come-down of `fall` (0 for none), over `loops` loops of the sound laid end to end (a course, WB-38; 1 for one pass):
 * { head, channels }.
 */
export function pythonTrack(folder, channels, rate, profileFile, intensity, name = 'input', rise = 0, fall = 0, loops = 1) {
  const bytes = uv([SCRIPT, 'render', soundFile(folder, channels, name), rate, channels.length, profileFile, intensity, rise, fall, loops], { encoding: 'buffer' });
  const end = bytes.indexOf(10);
  const head = JSON.parse(bytes.subarray(0, end).toString('utf8'));
  const body = bytes.subarray(end + 1);
  const all = new Float64Array(body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength));
  // The result can have two channels where the input had one (`orbit`, AU-17): the answer says how many.
  const count = head.channels ?? channels.length;
  const size = all.length / count;
  return { head, channels: Array.from({ length: count }, (_, c) => Float64Array.from({ length: size }, (_, n) => all[n * count + c])) };
}

/** The largest difference between two lists of channels, sample for sample. */
export function largestDifference(a, b) {
  if (a.length !== b.length) throw new Error(`${a.length} channels against ${b.length}`);
  let worst = 0;
  a.forEach((x, c) => {
    if (x.length !== b[c].length) throw new Error(`${x.length} samples against ${b[c].length}`);
    for (let n = 0; n < x.length; n++) worst = Math.max(worst, Math.abs(x[n] - b[c][n]));
  });
  return worst;
}

/** The sound of a file as the browser decodes it at 48000 (`decodeAudioData`): a list of Float32Array channels, or null. */
export async function browserDecode(page, bytes) {
  const got = await page.evaluate(async (text) => {
    const data = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
    let buffer;
    try { buffer = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(data.buffer); } catch { return null; }
    const out = [];
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const x = buffer.getChannelData(c);
      const b = new Uint8Array(x.buffer, x.byteOffset, x.byteLength);
      let s = '';
      for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
      out.push(btoa(s));
    }
    return out;
  }, bytes.toString('base64'));
  return got && got.map((text) => { const b = Buffer.from(text, 'base64'); return new Float32Array(b.buffer, b.byteOffset, b.length / 4).slice(); });
}
