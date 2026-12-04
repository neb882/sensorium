// A tool, not a test: draws a clip through a profile in the page, with the page's own "Save video" path, and writes it as
// an MP4 with AAC sound. Every clip of a profile that names a prototype (an effect only the page draws, such as `geometry`)
// has to be made this way, since `sensorium render` refuses such a profile (`page only: NAME`).
//
//   node tools/page_clip.mjs --profile web/profiles/dmt-draft.json --video out/in.mp4 --intensity 1 --rise 25 \
//     --seconds 30 --out out/dmt-1.mp4
//
// What it does, in order:
//   1. Cuts the first `--seconds` of the video (all of it without the option) with ffmpeg into OUT.input.webm (VP9 and
//      Opus at a high quality, the video's own size unless `--height` asks for a smaller one), since the test browser
//      cannot play H.264 or AAC. That file is the input the clip is measured against, and it is kept.
//   2. Opens the page (web/, served on a free local port) in the pre-installed Chromium, as the browser tests do
//      (web/tests/support.mjs), loads the profile as the page parses it (its prototypes included), works out what the
//      picture hears (lib/sound/features.js, from the levelled sound, as the page does with "Level the sound" ticked) and
//      calls `saveVideo` (lib/save-video.js) with the intensity, the come-up in seconds and the sound list on and levelled:
//      the same function the page's "Save video" button calls, so the frames, the sound and its loudness guard are the
//      page's. The page writes a WebM file (VP8 and Opus).
//   3. Turns that file into OUT (H.264 at CRF 16 and AAC at 192 kb/s) with ffmpeg, at the same size and frame rate.
//   4. Prints the count of `uv run sensorium flash OUT` and the figures of `uv run sensorium loudness OUT --against
//      OUT.input.webm`, with and without `--level` (the page levels the sound first, so the levelled input's caps are the
//      ones that bind), and the page's own flash count. Nothing is held back if either is over: it is the reader's to warn.
//
// Options: --profile FILE (a profile, JSON), --video FILE (any file ffmpeg reads, with or without sound), --out FILE.mp4,
// --intensity N (0 to 1, default 1), --rise SECONDS (the come-up, default 0), --seconds N (cut to the first N seconds),
// --start N (start the cut N seconds in, default 0), --height H (scale the input to H pixels high first, even width; for a
// quicker draw), --no-sound-change (the video's own sound, levelled, and not the profile's sound list), --keep-webm (keep the
// page's WebM file beside OUT).
//
// It needs: Node with `npm ci` done (Playwright, at the version on record), the pre-installed Chromium or Playwright's own,
// ffmpeg on PATH with libx264, libvpx-vp9, libopus and the AAC encoder, and uv with `uv sync --locked` done (for the two
// counts). The browser draws WebGL in software here (SwiftShader), so a 30-second clip at 1280 by 720 takes a long time:
// tens of minutes on a shared machine. `--height 540` or `360` is quicker.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { serve, launch, ROOT } from '../web/tests/support.mjs';

function usage(message) {
  if (message) console.error(`page_clip: ${message}`);
  console.error('usage: node tools/page_clip.mjs --profile FILE --video FILE --out FILE.mp4 [--intensity 1] [--rise SECONDS] [--seconds N] [--start N] [--height H] [--no-sound-change] [--keep-webm]');
  process.exit(2);
}

function parseArgs(argv) {
  const options = { intensity: 1, rise: 0, seconds: null, start: 0, height: null, soundChange: true, keepWebm: false };
  const numbers = new Set(['intensity', 'rise', 'seconds', 'start', 'height']);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--no-sound-change') { options.soundChange = false; continue; }
    if (arg === '--keep-webm') { options.keepWebm = true; continue; }
    if (!arg.startsWith('--')) usage(`unexpected ${arg}`);
    const name = arg.slice(2);
    const value = argv[++i];
    if (value === undefined) usage(`${arg} needs a value`);
    if (['profile', 'video', 'out'].includes(name)) options[name] = value;
    else if (numbers.has(name)) {
      const n = Number(value);
      if (!Number.isFinite(n)) usage(`${arg} must be a number`);
      options[name] = n;
    } else usage(`unknown option ${arg}`);
  }
  for (const name of ['profile', 'video', 'out']) if (!options[name]) usage(`--${name} is needed`);
  if (!(options.intensity >= 0 && options.intensity <= 1)) usage('--intensity must be from 0 to 1');
  if (!(options.rise >= 0)) usage('--rise must be 0 or more');
  if (options.seconds !== null && !(options.seconds > 0)) usage('--seconds must be more than 0');
  if (options.height !== null && !(Number.isInteger(options.height) && options.height >= 16)) usage('--height must be a whole number of pixels, 16 or more');
  return options;
}

function run(command, args, what) {
  const done = spawnSync(command, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (done.error) throw new Error(`${what}: ${done.error.message}`);
  return done;
}

function ffmpeg(args, what) {
  const done = run('ffmpeg', ['-hide_banner', '-nostdin', '-loglevel', 'error', '-y', ...args], what);
  if (done.status !== 0) throw new Error(`${what} failed: ${done.stderr}`);
}

/** Width, height, frame rate and whether there is sound, as ffprobe reads the file. */
function probe(file) {
  const done = run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate:format=duration', '-of', 'json', file], 'ffprobe');
  if (done.status !== 0) throw new Error(`ffprobe could not read ${file}: ${done.stderr}`);
  const info = JSON.parse(done.stdout);
  const video = info.streams.find((s) => s.codec_type === 'video');
  if (!video) throw new Error(`${file} has no picture`);
  const [num, den] = video.r_frame_rate.split('/').map(Number);
  return { width: video.width, height: video.height, fps: num / (den || 1), sound: info.streams.some((s) => s.codec_type === 'audio'), duration: Number(info.format.duration) };
}

const options = parseArgs(process.argv.slice(2));
const out = path.resolve(options.out);
const base = out.replace(/\.[^./]+$/, '');
const inputCut = `${base}.input.webm`;
const pageWebm = `${base}.page.webm`;
fs.mkdirSync(path.dirname(out), { recursive: true });
const profileData = JSON.parse(fs.readFileSync(path.resolve(options.profile), 'utf8'));

// 1. The input, cut and made playable in the test browser.
const cut = [];
if (options.start > 0) cut.push('-ss', String(options.start));
cut.push('-i', path.resolve(options.video));
if (options.seconds !== null) cut.push('-t', String(options.seconds));
if (options.height) cut.push('-vf', `scale=-2:${options.height}:flags=lanczos`);
cut.push('-c:v', 'libvpx-vp9', '-crf', '18', '-b:v', '0', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '4', '-pix_fmt', 'yuv420p', '-c:a', 'libopus', '-b:a', '192k', '-ar', '48000', inputCut);
console.log(`cutting the input into ${path.relative(ROOT, inputCut)}`);
ffmpeg(cut, 'cutting the input');
const input = probe(inputCut);
console.log(`input: ${input.width} by ${input.height}, ${input.fps.toFixed(3)} frames a second, ${input.duration.toFixed(2)} seconds, ${input.sound ? 'with' : 'without'} sound`);

// 2. The page draws it.
const site = await serve();
const browser = await launch();
let result;
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(60000);
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  const clipBytes = fs.readFileSync(inputCut);
  await page.route('**/__page_clip__/input.webm', (route) => route.fulfill({ status: 200, contentType: 'video/webm', body: clipBytes }));
  await page.goto(site.url);
  let lastShown = 0;
  await page.exposeFunction('pageClipProgress', (frames, seconds, duration) => {
    const now = Date.now();
    if (now - lastShown > 10000) {
      lastShown = now;
      console.log(`  frame ${frames}, ${seconds.toFixed(1)} of ${duration.toFixed(1)} seconds`);
    }
  });
  console.log('drawing in the page');
  const started = Date.now();
  result = await page.evaluate(async ({ profileData, fileName, intensity, rise, soundChange, width, height, duration }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer } = await import('./lib/render.js');
    const { parseProfile } = await import('./lib/profile.js');
    const { prototypeEntries } = await import('./lib/prototypes.js');
    const { saveVideo, SOUND_RATE } = await import('./lib/save-video.js');
    const { hearing } = await import('./lib/sound/features.js');
    const { level } = await import('./lib/sound/guard.js');
    const modules = (await import('./effects/index.js')).default;
    const effects = await (await fetch('effects.json')).json();
    const soundEffects = await (await fetch('sound-effects.json')).json();
    const catalogue = [...effects, ...prototypeEntries(modules, effects)];
    const moduleMap = new Map(modules.map((m) => [m.name, m]));
    const profile = parseProfile(profileData, catalogue, (name) => moduleMap.has(name), fileName, soundEffects);
    const canvas = document.createElement('canvas');
    const renderer = createRenderer(createGpu(canvas), (name) => moduleMap.get(name));
    const bytes = await (await fetch('__page_clip__/input.webm')).arrayBuffer();
    const file = new File([bytes], 'input.webm', { type: 'video/webm' });
    // What the picture hears (FX-35): the features of the levelled sound, as the page works them out with the box ticked.
    let features = null;
    try {
      const buffer = await new OfflineAudioContext(1, 1, SOUND_RATE).decodeAudioData(bytes.slice(0));
      const own = Array.from({ length: buffer.numberOfChannels }, (_, c) => Float64Array.from(buffer.getChannelData(c)));
      const levelled = level(own, buffer.sampleRate);
      features = hearing(levelled.samples ?? own, buffer.sampleRate);
    } catch {
      features = null; // no sound
    }
    const sound = { profile, intensity, fixed: (profile.sound ?? []).map(() => ({})), rise, on: soundChange, level: true, pictureFixed: profile.effects.map(() => ({})) };
    const saved = await saveVideo({
      source: { file, width, height, duration },
      renderer,
      profile,
      intensity,
      rise,
      overrides: {},
      sound,
      features,
      onProgress: ({ frames, seconds, duration: total }) => window.pageClipProgress(frames, seconds, total),
    });
    window.pageClipBlob = saved.blob;
    return { frames: saved.frames, seconds: saved.seconds, fps: saved.fps, sound: saved.sound, flash: saved.flash, size: saved.blob.size };
  }, { profileData, fileName: path.basename(options.profile, '.json'), intensity: options.intensity, rise: options.rise, soundChange: options.soundChange, width: input.width, height: input.height, duration: input.duration });
  console.log(`drawn: ${result.frames} frames, ${result.seconds.toFixed(2)} seconds at ${result.fps} frames a second, sound ${result.sound}, in ${((Date.now() - started) / 60000).toFixed(1)} minutes`);
  // The file comes out of the page in pieces of base64.
  const pieces = [];
  const step = 4 * 1024 * 1024;
  for (let at = 0; at < result.size; at += step) {
    const text = await page.evaluate(async ({ at, step }) => {
      const bytes = new Uint8Array(await window.pageClipBlob.slice(at, at + step).arrayBuffer());
      let s = '';
      for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return btoa(s);
    }, { at, step });
    pieces.push(Buffer.from(text, 'base64'));
  }
  fs.writeFileSync(pageWebm, Buffer.concat(pieces));
  if (problems.length) console.log(`page errors: ${problems.join('; ')}`);
} finally {
  await browser.close();
  await site.close();
}

// 3. The MP4 with AAC sound.
ffmpeg(['-i', pageWebm, '-map', '0:v:0', '-map', '0:a:0?', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '192k', out], 'writing the MP4');
if (!options.keepWebm) fs.rmSync(pageWebm, { force: true });
console.log(`wrote ${path.relative(ROOT, out)}`);

// 4. The counts.
const f = result.flash;
console.log(`page's flash count: worst window ${f.output.worstArea.toFixed(2)} flashes a second (input ${f.input.worstArea.toFixed(2)}), worst share ${f.output.worstShare.toFixed(3)} (input ${f.input.worstShare.toFixed(3)}), over the rule: ${f.over ? 'yes' : 'no'}`);
const flash = run('uv', ['run', 'sensorium', 'flash', out], 'sensorium flash');
console.log(`$ uv run sensorium flash ${path.relative(ROOT, out)}   (status ${flash.status})`);
process.stdout.write(flash.stdout + flash.stderr.split('\n').filter((line) => !/UV_NATIVE_TLS/.test(line)).join('\n'));
// The page levels the sound first ("Level the sound", on by default, AU-16), so the caps that bind are the levelled
// input's (`--level`); the input's own caps are printed too.
for (const extra of [[], ['--level']]) {
  const loud = run('uv', ['run', 'sensorium', 'loudness', out, '--against', inputCut, ...extra], 'sensorium loudness');
  console.log(`$ uv run sensorium loudness ${path.relative(ROOT, out)} --against ${path.relative(ROOT, inputCut)}${extra.length ? ' --level' : ''}   (status ${loud.status})`);
  process.stdout.write(loud.stdout + loud.stderr.split('\n').filter((line) => !/UV_NATIVE_TLS/.test(line)).join('\n'));
}
