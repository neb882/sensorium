// Helpers for the tests of saving a video from the page (WB-27): a clip of known frames made into a WebM file in the test
// browser (with the page's own writer, lib/webm.js, and the browser's encoders), and a decoder that is not the browser's:
// ffmpeg, the one on PATH or else the one Playwright installs beside its browser (it reads WebM and decodes VP8, which is
// what the page writes). No clip is committed.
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
 * Decodes the picture of a WebM file with ffmpeg, every frame as it is in the file (no frame added or dropped), into PNG
 * files in `folder`, and reads them. Returns { count, width, height, rgb: [frames], fps, audio }: `fps` is the frame rate
 * ffmpeg reports for the stream, and `audio` its line for a sound stream, or null.
 */
export function decodeWebm(ffmpeg, file, folder) {
  fs.rmSync(folder, { recursive: true, force: true });
  fs.mkdirSync(folder, { recursive: true });
  const done = spawnSync(ffmpeg, ['-hide_banner', '-nostdin', '-i', file, '-map', '0:v:0', '-an', '-vsync', '0', '-pix_fmt', 'rgb24', path.join(folder, '%04d.png')], { encoding: 'utf8' });
  if (done.status !== 0) throw new Error(`ffmpeg could not decode ${file}: ${done.stderr}`);
  const video = done.stderr.split('\n').find((line) => /Stream #0:\d.*Video:/.test(line)) ?? '';
  const audio = done.stderr.split('\n').find((line) => /Stream #0:\d.*Audio:/.test(line)) ?? null;
  const fps = Number(video.match(/([\d.]+) fps/)?.[1] ?? NaN);
  return { ...readFolder(folder), fps, video, audio };
}

/**
 * A WebM file of `clip`'s frames ({ count, width, height, rgb }), played `repeat` times over, at `fps`, encoded as VP8 in the
 * page (`page` must be on the site, so that it can load lib/webm.js), with `tone` (Hz), when given, as Opus sound of the
 * clip's length. Returns the file's bytes.
 */
export async function encodeClip(page, clip, { fps = 24, repeat = 1, tone = null } = {}) {
  const rgba = Buffer.alloc(clip.count * clip.width * clip.height * 4);
  clip.rgb.forEach((rgb, n) => {
    const base = n * clip.width * clip.height * 4;
    for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) {
      rgba[base + j] = rgb[i]; rgba[base + j + 1] = rgb[i + 1]; rgba[base + j + 2] = rgb[i + 2]; rgba[base + j + 3] = 255;
    }
  });
  const base64 = await page.evaluate(async ({ text, count, width, height, fps, repeat, tone }) => {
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
      const frame = new VideoFrame(toI420(all.subarray(n * size, (n + 1) * size), width, height), { format: 'I420', codedWidth: width, codedHeight: height, timestamp: Math.round((i / fps) * 1e6), colorSpace: COLOUR });
      encoder.encode(frame, { keyFrame: i % fps === 0 });
      frame.close();
    }
    await encoder.flush();
    encoder.close();
    const seconds = frames / fps;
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
    const writer = new WebmWriter({ video: { codec: 'V_VP8', width, height, fps, colour: COLOUR }, audio });
    for (const [data, time, key] of video) writer.addVideo(data, time, key);
    for (const [data, time] of sound) writer.addAudio(data, time);
    const bytes = new Uint8Array(await writer.finish(seconds).arrayBuffer());
    let out = '';
    for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(out);
  }, { text: rgba.toString('base64'), count: clip.count, width: clip.width, height: clip.height, fps, repeat, tone });
  return Buffer.from(base64, 'base64');
}

/** Presses "Save video" and waits until the save has ended. Returns the save box's state and words. */
export async function saveAndWait(page, timeout = 120000) {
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
