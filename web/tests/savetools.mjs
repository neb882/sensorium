// Helpers for the tests of saving a video from the page (WB-27): a clip of known frames made into a WebM file in the test
// browser (with the page's own writer, lib/webm.js, and the browser's encoders), and a decoder that is not the browser's:
// ffmpeg, the one on PATH or else the one Playwright installs beside its browser (it reads WebM and decodes VP8, but the
// page writes AV1 where the browser has it, WB-37, so the tests need an ffmpeg that decodes AV1: the one on PATH). No clip
// is committed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { readFolder } from './tracertools.mjs';

/** The ffmpeg the tests decode with: `ffmpeg` on PATH, or Playwright's own build. Fails, and does not skip, without one. */
export function findFfmpeg() {
  const onPath = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  if (!onPath.error && onPath.status === 0) return 'ffmpeg';
  const roots = [process.env.PLAYWRIGHT_BROWSERS_PATH, path.join(os.homedir(), '.cache', 'ms-playwright')].filter(Boolean);
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    for (const entry of fs.readdirSync(root).filter((name) => name.startsWith('ffmpeg')).sort().reverse()) {
      for (const name of ['ffmpeg-linux', 'ffmpeg-mac', 'ffmpeg-win64.exe']) {
        const file = path.join(root, entry, name);
        if (fs.existsSync(file)) return file;
      }
    }
  }
  throw new Error('no ffmpeg: neither one on PATH nor the one Playwright installs with its browser (npx playwright install chromium)');
}

/**
 * Decodes the picture of a WebM or an MP4 file with ffmpeg, every frame as it is in the file (no frame added or dropped), into PNG
 * files in `folder`, and reads them. Returns { count, width, height, rgb: [frames], fps, audio }: `fps` is the frame rate
 * ffmpeg reports for the stream, and `audio` its line for a sound stream, or null.
 */
export function decodeWebm(ffmpeg, file, folder) {
  fs.rmSync(folder, { recursive: true, force: true });
  fs.mkdirSync(folder, { recursive: true });
  const done = spawnSync(ffmpeg, ['-hide_banner', '-nostdin', '-i', file, '-map', '0:v:0', '-an', '-fps_mode', 'passthrough', '-pix_fmt', 'rgb24', path.join(folder, '%04d.png')], { encoding: 'utf8' });
  if (done.status !== 0) throw new Error(`ffmpeg could not decode ${file}: ${done.stderr}`);
  const video = done.stderr.split('\n').find((line) => /Stream #0:\d.*Video:/.test(line)) ?? '';
  const audio = done.stderr.split('\n').find((line) => /Stream #0:\d.*Audio:/.test(line)) ?? null;
  const fps = Number(video.match(/([\d.]+) fps/)?.[1] ?? NaN);
  return { ...readFolder(folder), fps, video, audio };
}

/** The times in seconds of a video file's picture frames, in order, as ffmpeg reads them (its `showinfo` of each decoded frame). */
export function frameTimes(ffmpeg, file) {
  const done = spawnSync(ffmpeg, ['-hide_banner', '-nostdin', '-i', file, '-map', '0:v:0', '-an', '-fps_mode', 'passthrough', '-vf', 'showinfo', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (done.status !== 0) throw new Error(`ffmpeg could not read the frame times of ${file}: ${done.stderr}`);
  return [...done.stderr.matchAll(/Parsed_showinfo.*pts_time:\s*(-?[\d.]+)/g)].map((m) => Number(m[1]));
}

/**
 * The words that say which frames of the clip `own` (their times) the save `kept` (its times) lacks: a save's frames have been
 * through a profile, so they are told by their times, each of the clip's with no frame of the save within `within` seconds of it.
 * Empty where the save lacks none.
 */
export function missingFrames(own, kept, within = 0.012) {
  const lacking = own.filter((time) => !kept.some((other) => Math.abs(other - time) <= within));
  return lacking.length ? ` (the clip's frames at ${lacking.map((t) => t.toFixed(3)).join(', ')} seconds have none in the save; the clip's times: ${own.map((t) => t.toFixed(3)).join(' ')}; the save's: ${kept.map((t) => t.toFixed(3)).join(' ')})` : '';
}

/**
 * A WebM file of `clip`'s frames ({ count, width, height, rgb }), played `repeat` times over, at `fps`, encoded as VP8 in the
 * page (`page` must be on the site, so that it can load lib/webm.js), with `tone` (Hz), when given, as Opus sound of the
 * clip's length. `times`, when given, are the frames' own times in seconds, one for each frame played: the file then gives
 * no one length for every frame (no DefaultDuration), so each lasts until the next. `length`, when given, is the file's length in
 * seconds, which `times` can make another than the frames at `fps` have. Returns the file's bytes.
 */
export async function encodeClip(page, clip, { fps = 24, repeat = 1, tone = null, times = null, length = null } = {}) {
  const rgba = Buffer.alloc(clip.count * clip.width * clip.height * 4);
  clip.rgb.forEach((rgb, n) => {
    const base = n * clip.width * clip.height * 4;
    for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) {
      rgba[base + j] = rgb[i]; rgba[base + j + 1] = rgb[i + 1]; rgba[base + j + 2] = rgb[i + 2]; rgba[base + j + 3] = 255;
    }
  });
  const base64 = await page.evaluate(async ({ text, count, width, height, fps, repeat, tone, times, length: whole }) => {
    const { WebmWriter, chunkBytes, opusHead } = await import('./lib/webm.js');
    const { toI420, COLOUR } = await import('./lib/save-video.js');
    const all = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
    const size = width * height * 4;
    const frames = count * repeat;
    const video = [];
    const encoder = new VideoEncoder({
      output: (chunk) => { video.push([chunkBytes(chunk), chunk.timestamp, chunk.type === 'key']); },
      error: (error) => { throw error; },
    });
    encoder.configure({ codec: 'vp8', width, height, bitrate: 8e6, framerate: fps });
    for (let i = 0; i < frames; i++) {
      const n = i % count;
      const frame = new VideoFrame(toI420(all.subarray(n * size, (n + 1) * size), width, height), { format: 'I420', codedWidth: width, codedHeight: height, timestamp: Math.round((times ? times[i] : i / fps) * 1e6), colorSpace: COLOUR });
      encoder.encode(frame, { keyFrame: i % fps === 0 });
      frame.close();
    }
    await encoder.flush();
    encoder.close();
    const seconds = whole ?? frames / fps;
    let audio = null;
    const sound = [];
    if (tone) {
      let head = null;
      const audioEncoder = new AudioEncoder({
        output: (chunk, meta) => { if (meta?.decoderConfig?.description && !head) head = new Uint8Array(meta.decoderConfig.description); sound.push([chunkBytes(chunk), chunk.timestamp]); },
        error: (error) => { throw error; },
      });
      audioEncoder.configure({ codec: 'opus', sampleRate: 48000, numberOfChannels: 1, bitrate: 96000 });
      const length = Math.round(seconds * 48000);
      const samples = Float32Array.from({ length }, (_, k) => 0.25 * Math.sin((2 * Math.PI * tone * k) / 48000));
      for (let start = 0; start < length; start += 4800) {
        const n = Math.min(4800, length - start);
        const data = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 1, timestamp: Math.round((start / 48000) * 1e6), data: samples.slice(start, start + n) });
        audioEncoder.encode(data);
        data.close();
      }
      await audioEncoder.flush();
      audioEncoder.close();
      audio = { sampleRate: 48000, channels: 1, head: head && new TextDecoder().decode(head.subarray(0, 8)) === 'OpusHead' ? head : opusHead(1, 48000) };
    }
    // With its own times a frame lasts until the next: the track gives no one length for every frame.
    const writer = new WebmWriter({ video: { codec: 'V_VP8', width, height, fps: times ? null : fps, colour: COLOUR }, audio });
    for (const [data, time, key] of video) writer.addVideo(data, time, key);
    for (const [data, time] of sound) writer.addAudio(data, time);
    const bytes = new Uint8Array(await writer.finish(seconds).arrayBuffer());
    let out = '';
    for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(out);
  }, { text: rgba.toString('base64'), count: clip.count, width: clip.width, height: clip.height, fps, repeat, tone, times, length });
  return Buffer.from(base64, 'base64');
}

/**
 * A dim, smooth wall drawn in code (WB-37): 1280 by 720, `frames` frames of the same picture at 30 a second, written
 * lossless (VP9) by ffmpeg into `file`, which the test browser plays. Its light is a sum of broad waves and a slope, from
 * about 20 to 75 levels, a little warmer than grey, with a fixed grain of 1.5 levels from crest to trough, as a camera's
 * picture of a wall at dusk has: none of its 8 by 8 blocks is flat to within 0.6 of a level (`flatShare`, about 0.01 of
 * them as the page draws it through deliriants-draft at 0.05).
 */
export function dimWall(ffmpeg, file, { frames = 30 } = {}) {
  const W = 1280;
  const H = 720;
  const rgb = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1);
      h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
      h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
      const grain = ((h ^ (h >>> 16)) >>> 0) / 4294967296 - 0.5;
      const v = 42 + 14 * Math.sin(x / 90 + y / 140) + 8 * Math.cos(y / 70 - x / 200) + (10 * x) / W + 1.5 * grain;
      const i = (y * W + x) * 3;
      rgb[i] = Math.round(v * 1.08);
      rgb[i + 1] = Math.round(v);
      rgb[i + 2] = Math.round(v * 0.86);
    }
  }
  const one = `${file}.rgb`;
  fs.writeFileSync(one, rgb);
  const done = spawnSync(ffmpeg, ['-hide_banner', '-nostdin', '-y', '-stream_loop', String(frames - 1), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-framerate', '30', '-i', one,
    '-frames:v', String(frames), '-vf', 'scale=out_color_matrix=bt601:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p',
    '-c:v', 'libvpx-vp9', '-lossless', '1', '-color_range', 'tv', '-colorspace', 'smpte170m', file], { encoding: 'utf8' });
  fs.rmSync(one, { force: true });
  if (done.status !== 0) throw new Error(`ffmpeg could not write the wall: ${done.stderr}`);
  return fs.readFileSync(file);
}

/** The region of the wall that is measured: 880 by 520 from (200, 96), on the 8 by 8 grid. */
export const WALL_REGION = { x: 200, y: 96, width: 880, height: 520 };

/**
 * The share of the 8 by 8 blocks of `region` whose luminance (0.299 R + 0.587 G + 0.114 B, of the frame as ffmpeg decodes
 * it to RGB) spans 0.6 of a level or less, in frame `frame` of the video `file` (DR-05's measure, docs/reports/DR-05.md).
 */
export function flatShare(ffmpeg, file, { frame = 25, region = WALL_REGION } = {}) {
  const done = spawnSync(ffmpeg, ['-hide_banner', '-nostdin', '-v', 'error', '-i', file, '-vf', `select=eq(n\\,${frame})`, '-fps_mode', 'passthrough', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 27 });
  if (done.status !== 0) throw new Error(`ffmpeg could not read frame ${frame} of ${file}: ${done.stderr}`);
  const probe = spawnSync(ffmpeg, ['-hide_banner', '-nostdin', '-i', file], { encoding: 'utf8' });
  const size = probe.stderr.match(/Video:.*?(\d{2,5})x(\d{2,5})/);
  const width = Number(size[1]);
  const rgb = done.stdout;
  if (rgb.length !== width * Number(size[2]) * 3) throw new Error(`frame ${frame} of ${file} is not there (${rgb.length} bytes)`);
  let flat = 0;
  let all = 0;
  for (let by = region.y; by + 8 <= region.y + region.height; by += 8) {
    for (let bx = region.x; bx + 8 <= region.x + region.width; bx += 8) {
      let lo = Infinity;
      let hi = -Infinity;
      for (let y = by; y < by + 8; y++) {
        for (let x = bx; x < bx + 8; x++) {
          const i = (y * width + x) * 3;
          const l = 0.299 * rgb[i] + 0.587 * rgb[i + 1] + 0.114 * rgb[i + 2];
          if (l < lo) lo = l;
          if (l > hi) hi = l;
        }
      }
      all += 1;
      if (hi - lo <= 0.6) flat += 1;
    }
  }
  return flat / all;
}

/** The codec of a file's picture as ffmpeg names it (e.g. 'av1', 'vp9', 'vp8'), and its colour words. */
export function videoCodec(ffmpeg, file) {
  const probe = spawnSync(ffmpeg, ['-hide_banner', '-nostdin', '-i', file], { encoding: 'utf8' });
  const line = probe.stderr.split('\n').find((l) => /Stream #0:\d.*Video:/.test(l)) ?? '';
  return { codec: line.match(/Video: (\w+)/)?.[1] ?? null, line };
}

/**
 * Presses "Save video" and waits until the save has ended. Returns the save box's state and words. `format` is what the list "Video" is set
 * to first: 'webm' unless told, since most clips of the tests have no sound and would turn into MP4s, which the page chooses at first
 * (WB-72). `null` leaves the list as the page has it.
 */
export async function saveAndWait(page, timeout = 120000, format = 'webm') {
  if (format) await page.locator('#save-format').selectOption(format);
  await page.locator('#save-video').click();
  await page.waitForFunction(() => {
    const box = document.getElementById('save-video-box');
    return !box.hidden && box.dataset.state && box.dataset.state !== 'saving';
  }, null, { timeout });
  return page.evaluate(() => ({ state: document.getElementById('save-video-box').dataset.state, words: document.getElementById('save-video-status').textContent }));
}

/** Clicks the download link and writes the file to `file`. */
export async function download(page, file) {
  const [got] = await Promise.all([page.waitForEvent('download'), page.locator('#save-video-link').click()]);
  await got.saveAs(file);
  return fs.readFileSync(file);
}

/** The mean of the absolute differences of two RGB frames, in levels. */
export function meanLevels(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
  return sum / a.length;
}

/** The length of the sound of a file as the browser decodes it (decodeAudioData), in seconds, or null with no sound. */
export function soundSeconds(page, bytes) {
  return page.evaluate(async (text) => {
    const data = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
    try {
      const buffer = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(data.buffer);
      return buffer.duration;
    } catch {
      return null;
    }
  }, bytes.toString('base64'));
}

/**
 * One half of a decoded RGB frame `width` wide (WB-46, the original beside the changed picture): 'left' or 'right', without its
 * `trim` columns nearest the seam (two by default: a 2 by 2 square of chroma at the seam mixes the two pictures' columns).
 */
export function cropHalf(rgb, width, height, side, trim = 2) {
  const half = width / 2;
  const from = side === 'left' ? 0 : half + trim;
  const to = side === 'left' ? half - trim : width;
  const out = new Uint8Array((to - from) * height * 3);
  for (let y = 0; y < height; y++) out.set(rgb.subarray((y * width + from) * 3, (y * width + to) * 3), y * (to - from) * 3);
  return out;
}

// ---- what the test browser lacks (WB-72): an AAC encoder and a share sheet ----

/** The packets ffmpeg's AAC encoder makes of `samples` (32-bit floats, the channels in turns, 48,000 a second), without their ADTS heads. */
function aacPackets(ffmpeg, samples, channels, bitrate) {
  const done = spawnSync(ffmpeg, ['-v', 'error', '-f', 'f32le', '-ar', '48000', '-ac', String(channels), '-i', '-', '-c:a', 'aac', '-b:a', String(bitrate), '-f', 'adts', '-'], { input: samples, maxBuffer: 1 << 28 });
  if (done.status !== 0) throw new Error(`ffmpeg could not encode the sound as AAC: ${done.stderr}`);
  const out = [];
  for (let at = 0; at < done.stdout.length;) {
    const size = ((done.stdout[at + 3] & 3) << 11) | (done.stdout[at + 4] << 3) | (done.stdout[at + 5] >> 5);
    out.push(done.stdout.subarray(at + (done.stdout[at + 1] & 1 ? 7 : 9), at + size));
    at += size;
  }
  return out;
}

/**
 * Gives an open page an `AudioEncoder` that takes AAC (`mp4a.40.2`), which the test browser does not: its packets are ffmpeg's, of the
 * very samples it was given. They are not a browser's own. Any other sound goes to the browser's encoder. `description` is what it says
 * the sound is with its first packet: 'two', the two bytes WebCodecs asks for, or 'esds', a whole `esds` as Safari 26 gives. `fails` has it
 * say that it can and then fail: 'always'; 'late', on more than a tenth of a second of sound; 'two', on two channels; or give 'nothing', or
 * 'never' answer (`window.__waits` is then true).
 */
export async function standInAac(page, { description = 'two', fails = null } = {}) {
  const ffmpeg = findFfmpeg();
  await page.exposeFunction('__aacPackets', (text, channels, bitrate) => aacPackets(ffmpeg, Buffer.from(text, 'base64'), channels, bitrate).map((data) => data.toString('base64')));
  await page.evaluate(({ kind, fails }) => {
    const Own = window.AudioEncoder;
    const own = Own.isConfigSupported.bind(Own);
    const isAac = (config) => config.codec === 'mp4a.40.2';
    const text = (bytes) => { let out = ''; for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(out); };
    window.AudioEncoder = class {
      constructor(calls) { this.calls = calls; this.state = 'unconfigured'; this.parts = []; }
      static async isConfigSupported(config) { return isAac(config) ? { supported: true, config } : own(config); }
      configure(config) {
        if (isAac(config)) { this.config = config; this.state = 'configured'; return; }
        const real = new Own(this.calls);
        real.configure(config);
        for (const name of ['encode', 'flush', 'close']) this[name] = real[name].bind(real);
        Object.defineProperty(this, 'state', { get: () => real.state });
      }
      encode(data) {
        const { numberOfFrames: n, numberOfChannels: channels } = data;
        const mixed = new Float32Array(n * channels);
        const plane = new Float32Array(n);
        for (let c = 0; c < channels; c++) {
          data.copyTo(plane, { planeIndex: c, format: 'f32-planar' });
          for (let i = 0; i < n; i++) mixed[i * channels + c] = plane[i];
        }
        this.parts.push(mixed);
      }
      async flush() {
        const { numberOfChannels: channels, bitrate, sampleRate } = this.config;
        const bytes = new Uint8Array(await new Blob(this.parts.splice(0)).arrayBuffer());
        if (fails === 'never') { window.__waits = true; return new Promise(() => {}); }
        if (fails === 'nothing') return undefined;
        if (fails === 'always' || (fails === 'two' && channels === 2) || (fails === 'late' && bytes.length > 4800 * 4 * channels)) {
          const error = new DOMException('Encoding error.', 'EncodingError');
          this.state = 'closed';
          this.calls.error(error);
          throw error;
        }
        const config = [0x11, channels << 3 | 0x80]; // AAC-LC at 48,000 a second
        const esds = [0, 0, 0, 0, 3, 25, 0, 0, 0, 4, 17, 0x40, 0x15, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 2, ...config, 6, 1, 2];
        (await window.__aacPackets(text(bytes), channels, bitrate)).forEach((packet, i) => {
          const data = Uint8Array.from(atob(packet), (c) => c.charCodeAt(0));
          const chunk = new EncodedAudioChunk({ type: 'key', timestamp: Math.round((i * 1024 * 1e6) / sampleRate), data });
          this.calls.output(chunk, i ? undefined : { decoderConfig: { codec: 'mp4a.40.2', sampleRate, numberOfChannels: channels, description: Uint8Array.from(kind === 'esds' ? esds : config) } });
        });
        return undefined;
      }
      close() { this.state = 'closed'; }
    };
  }, { kind: description, fails });
}

/**
 * Gives an open page a share sheet, which the test browser does not have. `window.__shares` gets what each call handed over: the names of
 * the fields, the files as { name, type, size, base64 }, and whether a press was live. `answer` is what then happens: 'sent', 'closed'
 * (the visitor closes the sheet) or 'refused'. `can` is what `navigator.canShare` says of a file.
 */
export function standInShare(page, { answer = 'sent', can = true } = {}) {
  return page.evaluate(({ answer, can }) => {
    window.__shares ??= [];
    window.__shareAnswer = answer;
    const define = (name, value) => Object.defineProperty(navigator, name, { value, configurable: true });
    define('canShare', () => can);
    define('share', async (data) => {
      const live = navigator.userActivation.isActive;
      const files = await Promise.all((data.files ?? []).map(async (file) => {
        const bytes = new Uint8Array(await file.arrayBuffer());
        let text = '';
        for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
        return { name: file.name, type: file.type, size: bytes.length, base64: btoa(text) };
      }));
      window.__shares.push({ fields: Object.keys(data), files, live });
      if (window.__shareAnswer === 'closed') throw new DOMException('Share canceled', 'AbortError');
      if (window.__shareAnswer === 'refused') throw new DOMException('Permission denied', 'NotAllowedError');
    });
  }, { answer, can });
}
