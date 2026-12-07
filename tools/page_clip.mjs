// A tool, not a test: draws a clip through a profile in the page, with the page's own "Save video" path, and writes it as
// an MP4 with AAC sound. Every clip of a profile that names a prototype (an effect only the page draws, such as `geometry`)
// has to be made this way, since `sensorium render` refuses such a profile (`page only: NAME`).
//
//   node tools/page_clip.mjs --profile web/profiles/dmt-draft.json --video out/in.mp4 --intensity 1 --rise 10 --fall 10 \
//     --seconds 30 --out out/dmt-1.mp4
//
// What it does, in order:
//   1. Cuts the first `--seconds` of the video (all of it without the option) with ffmpeg into OUT.input.webm (VP9 at
//      `--input-crf`, default 10, and Opus; the video's own size unless `--height` asks for a smaller one), since the test
//      browser cannot play H.264 or AAC. That file is the input the clip is measured against, and it is kept.
//   2. Opens the page (web/, served on a free local port) in the pre-installed Chromium, as the browser tests do
//      (web/tests/support.mjs), loads the profile as the page parses it (its prototypes included), works out what the
//      picture hears (lib/sound/features.js, from the levelled sound, as the page does with "Level the sound" ticked) and
//      calls `saveVideo` (lib/save-video.js) with the intensity, the come-up and the come-down in seconds and the sound list on
//      and levelled:
//      the same function the page's "Save video" button calls, so the frames, the counts and the sound are the page's.
//   3. Takes each frame as `saveVideo` draws it, before the page's own encoder (its `onFrame`), lossless, and the sound as
//      the page writes it into a saved video before its encoder (`soundToWrite`, under the loudness guard and 0.25 dB
//      under its caps), and encodes each once with ffmpeg into OUT: H.264 at CRF 12 and AAC at 256 kb/s, at the video's
//      size and frame rate. [The page's own WebM (VP8 at its bit rate) puts flat, hard-edged patches on smooth dim surfaces
//      (docs/reports/DR-05.md, "Where the blotches came from"), and a second encode on top of it kept them.]
//      `--keep-webm` keeps the page's WebM beside OUT as OUT.page.webm, `--frames DIR` writes the lossless frames as PNG.
//   4. Prints the count of `uv run sensorium flash OUT` and the figures of `uv run sensorium loudness OUT --against
//      OUT.input.webm`, with and without `--level` (the page levels the sound first, so the levelled input's caps are the
//      ones that bind), and the page's own flash count. Nothing is held back if either is over: it is the reader's to warn.
//
// Options: --profile FILE (a profile, JSON, whose `name` is its file name), --video FILE (any file ffmpeg reads, with or
// without sound), --out FILE.mp4, --intensity N (0 to 1, default 1), --rise SECONDS (the come-up, default 0), --fall SECONDS (the come-down over the
// clip's last seconds, default 0; WB-38), --seconds N
// (cut to the first N seconds), --start N (start the cut N seconds in, default 0), --height H (scale the input to H pixels
// high first, even width; for a quicker draw), --input-crf N (the cut's VP9 quality, default 10; 0 is lossless),
// --no-sound-change (the video's own sound, levelled, and not the profile's sound list), --keep-webm, --frames DIR,
// --max-mb N (TL-05: the file written is under N million bytes, sound included. The draw's ffmpeg then writes only PNG frames, into
// --frames DIR or a folder beside OUT that is removed at the end; the sound is encoded first (AAC), and the picture from the
// frames in two x264 passes at the rate the length, the sound's size and a reserve of about 2 percent allow, repeated at a
// lower rate if the file is over. Without it nothing changes.)
//
// It needs: Node with `npm ci` done (Playwright, at the version on record), the pre-installed Chromium or Playwright's own,
// ffmpeg on PATH with libx264, libvpx-vp9, libopus and the AAC encoder, and uv with `uv sync --locked` done (for the two
// counts). The browser draws WebGL in software here (SwiftShader): 2 to 4 seconds a frame of the DMT draft at 1280 by 720
// on a shared machine (2026-12-04), so a 30-second clip takes 20 to 30 minutes; `--height 540` is quicker.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { launch, ROOT } from '../web/tests/support.mjs';

function usage(message) {
  if (message) console.error(`page_clip: ${message}`);
  console.error('usage: node tools/page_clip.mjs --profile FILE --video FILE --out FILE.mp4 [--intensity 1] [--rise SECONDS] [--fall SECONDS] [--version N] [--seconds N] [--start N] [--height H] [--input-crf N] [--no-sound-change] [--keep-webm] [--frames DIR] [--max-mb N]');
  process.exit(2);
}

function parseArgs(argv) {
  const options = { intensity: 1, rise: 0, fall: 0, seconds: null, start: 0, height: null, inputCrf: 10, soundChange: true, keepWebm: false, frames: null, 'max-mb': null, version: 0 };
  const numbers = new Set(['intensity', 'rise', 'fall', 'version', 'seconds', 'start', 'height', 'input-crf', 'max-mb']);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--no-sound-change') { options.soundChange = false; continue; }
    if (arg === '--keep-webm') { options.keepWebm = true; continue; }
    if (!arg.startsWith('--')) usage(`unexpected ${arg}`);
    const name = arg.slice(2);
    const value = argv[++i];
    if (value === undefined) usage(`${arg} needs a value`);
    if (['profile', 'video', 'out', 'frames'].includes(name)) options[name] = value;
    else if (numbers.has(name)) {
      const n = Number(value);
      if (!Number.isFinite(n)) usage(`${arg} must be a number`);
      options[name === 'input-crf' ? 'inputCrf' : name] = n;
    } else usage(`unknown option ${arg}`);
  }
  for (const name of ['profile', 'video', 'out']) if (!options[name]) usage(`--${name} is needed`);
  if (!(options.intensity >= 0 && options.intensity <= 1)) usage('--intensity must be from 0 to 1');
  if (!(Number.isInteger(options.version) && options.version >= 0 && options.version <= 2147483647)) usage('--version must be a whole number from 0 to 2147483647');
  if (!(options.rise >= 0)) usage('--rise must be 0 or more');
  if (!(options.fall >= 0)) usage('--fall must be 0 or more');
  if (options['max-mb'] !== null && !(options['max-mb'] > 0)) usage('--max-mb must be more than 0');
  if (options.seconds !== null && !(options.seconds > 0)) usage('--seconds must be more than 0');
  if (!(Number.isInteger(options.inputCrf) && options.inputCrf >= 0 && options.inputCrf <= 63)) usage('--input-crf must be a whole number from 0 to 63');
  if (options.height !== null && !(Number.isInteger(options.height) && options.height >= 16)) usage('--height must be a whole number of pixels, 16 or more');
  return options;
}

function run(command, args, what) {
  const done = spawnSync(command, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (done.error) throw new Error(`${what}: ${done.error.message}`);
  return done;
}

const COLOUR_CHAIN = 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p';
const COLOUR_FLAGS = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];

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
  return { width: video.width, height: video.height, fps: num / (den || 1), rate: video.r_frame_rate, sound: info.streams.some((s) => s.codec_type === 'audio'), duration: Number(info.format.duration) };
}

const options = parseArgs(process.argv.slice(2));
const out = path.resolve(options.out);
const base = out.replace(/\.[^./]+$/, '');
const inputCut = `${base}.input.webm`;
const pageWebm = `${base}.page.webm`;
const pictureOnly = `${base}.picture.mp4`;
const soundWav = `${base}.sound.wav`;
const soundM4a = `${base}.sound.m4a`;
const passLog = `${base}.pass`;
const framesDir = options.frames ?? `${base}.frames`;

/** A WAV file of 32-bit float samples, one plane a channel. */
function wav(planes, rate) {
  const channels = planes.length;
  const frames = planes[0].length;
  const data = Buffer.alloc(frames * channels * 4);
  for (let i = 0; i < frames; i++) for (let c = 0; c < channels; c++) data.writeFloatLE(planes[c][i], (i * channels + c) * 4);
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVE', 8);
  head.write('fmt ', 12); head.writeUInt32LE(16, 16); head.writeUInt16LE(3, 20); head.writeUInt16LE(channels, 22);
  head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * channels * 4, 28); head.writeUInt16LE(channels * 4, 32); head.writeUInt16LE(32, 34);
  head.write('data', 36); head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}
fs.mkdirSync(path.dirname(out), { recursive: true });
const profileData = JSON.parse(fs.readFileSync(path.resolve(options.profile), 'utf8'));

// 1. The input, cut and made playable in the test browser.
const cut = [];
if (options.start > 0) cut.push('-ss', String(options.start));
cut.push('-i', path.resolve(options.video));
if (options.seconds !== null) cut.push('-t', String(options.seconds));
if (options.height) cut.push('-vf', `scale=-2:${options.height}:flags=lanczos`);
cut.push('-c:v', 'libvpx-vp9', ...(options.inputCrf === 0 ? ['-lossless', '1'] : ['-crf', String(options.inputCrf), '-b:v', '0']), '-row-mt', '1', '-deadline', 'good', '-cpu-used', '4', '-pix_fmt', 'yuv420p', '-c:a', 'libopus', '-b:a', '192k', '-ar', '48000', inputCut);
console.log(`cutting the input into ${path.relative(ROOT, inputCut)}`);
ffmpeg(cut, 'cutting the input');
const input = probe(inputCut);
console.log(`input: ${input.width} by ${input.height}, ${input.fps.toFixed(3)} frames a second, ${input.duration.toFixed(2)} seconds, ${input.sound ? 'with' : 'without'} sound`);

// 2. The page draws it.
// The page and the cut input are served from one local origin: web/ as the browser tests serve it, and the cut at
// /__page_clip__/input.webm, streamed from the file. [A large file handed to the page through Playwright's route closed the
// page (a 110 MB cut, 2026-12-04), and a second port was refused by the browser.]
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.md': 'text/markdown; charset=utf-8' };
const WEB = path.join(ROOT, 'web');
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/__page_clip__/input.webm') {
    res.writeHead(200, { 'content-type': 'video/webm', 'content-length': fs.statSync(inputCut).size, 'cache-control': 'no-store' });
    fs.createReadStream(inputCut).pipe(res);
    return;
  }
  let file = path.join(WEB, decodeURIComponent(url.pathname));
  if (!file.startsWith(WEB)) { res.writeHead(403).end(); return; }
  if (url.pathname.endsWith('/')) file = path.join(file, 'index.html');
  fs.readFile(file, (error, body) => {
    if (error) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  });
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const site = { url: `http://127.0.0.1:${server.address().port}/`, close: () => new Promise((done) => { server.closeAllConnections(); server.close(done); }) };
const clipUrl = '__page_clip__/input.webm';
const browser = await launch();
let result;
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(60000);
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto(site.url);
  // Each frame as saveVideo draws it, before the page's encoder, as base64 of RGB bytes, into one ffmpeg: H.264, and PNG
  // files with --frames. A save that the browser made start again (a dropped frame) sends frame 0 again: the ffmpeg is
  // then started afresh.
  let encoder = null;
  let received = 0;
  const startEncoder = async () => {
    if (encoder) {
      encoder.stdin.destroy();
      await encoder.done.catch(() => {});
    }
    // With --max-mb the draw's ffmpeg writes only the PNG frames, and the picture is encoded later in two passes to a size.
    const args = ['-hide_banner', '-nostdin', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${input.width}x${input.height}`, '-framerate', input.rate, '-i', '-'];
    if (!options['max-mb']) {
      args.push(
        // Converted with BT.709's matrix at limited range, and the file says so, as sensorium/io.py writes video.
        '-map', '0:v', '-vf', COLOUR_CHAIN, '-c:v', 'libx264', '-crf', '12', '-preset', 'medium', ...COLOUR_FLAGS, pictureOnly);
    }
    if (options['max-mb'] || options.frames) {
      fs.rmSync(framesDir, { recursive: true, force: true });
      fs.mkdirSync(framesDir, { recursive: true });
      args.push('-map', '0:v', path.join(framesDir, '%05d.png'));
    }
    const child = spawn('ffmpeg', args, { cwd: ROOT, stdio: ['pipe', 'ignore', 'pipe'] });
    let errors = '';
    child.stderr.on('data', (chunk) => { errors += chunk; });
    child.done = new Promise((resolve, reject) => child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg could not encode the frames: ${errors}`)))));
    encoder = child;
    received = 0;
  };
  // The frames are taken one after another, in the order they were drawn, whatever order their calls land in.
  let queue = Promise.resolve();
  const takeFrame = async (index, text) => {
    if (index === 0 || !encoder) await startEncoder();
    if (index !== received) throw new Error(`frame ${index} came after frame ${received - 1}`);
    received += 1;
    if (!encoder.stdin.write(Buffer.from(text, 'base64'))) await new Promise((resolve) => encoder.stdin.once('drain', resolve));
  };
  await page.exposeFunction('pageClipFrame', (index, text) => {
    queue = queue.then(() => takeFrame(index, text));
    return queue;
  });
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
  result = await page.evaluate(async ({ clipUrl, profileData, fileName, intensity, rise, fall, soundChange, width, height, duration, version }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer } = await import('./lib/render.js');
    const { parseProfile, versioned } = await import('./lib/profile.js');
    const { prototypeEntries } = await import('./lib/prototypes.js');
    const { saveVideo, soundToWrite, recordingsFor, SOUND_RATE } = await import('./lib/save-video.js');
    const { usesRecorded } = await import('./lib/sound/voices.js');
    const { hearing } = await import('./lib/sound/features.js');
    const { level } = await import('./lib/sound/guard.js');
    const modules = (await import('./effects/index.js')).default;
    const effects = await (await fetch('effects.json')).json();
    const soundEffects = await (await fetch('sound-effects.json')).json();
    const catalogue = [...effects, ...prototypeEntries(modules, effects)];
    const moduleMap = new Map(modules.map((m) => [m.name, m]));
    // The version's choices and spreads (PF-02) are taken from the data first, as the page's own `render` and `clip` do.
    const inPage = (name) => moduleMap.has(name);
    const profile = parseProfile(versioned(profileData, version, catalogue, inPage, fileName, soundEffects), catalogue, inPage, fileName, soundEffects);
    const canvas = document.createElement('canvas');
    const renderer = createRenderer(createGpu(canvas), (name) => moduleMap.get(name));
    const bytes = await (await fetch(clipUrl)).arrayBuffer();
    const file = new File([bytes], 'input.webm', { type: 'video/webm' });
    // What the picture hears (FX-35): the features of the levelled sound, as the page works them out with the box ticked.
    let features = null;
    let buffer = null;
    try {
      buffer = await new OfflineAudioContext(1, 1, SOUND_RATE).decodeAudioData(bytes.slice(0));
      const own = Array.from({ length: buffer.numberOfChannels }, (_, c) => Float64Array.from(buffer.getChannelData(c)));
      const levelled = level(own, buffer.sampleRate);
      features = hearing(levelled.samples ?? own, buffer.sampleRate);
    } catch {
      features = null; // no sound
      buffer = null;
    }
    const sent = [];
    const sound = { profile, intensity, fixed: (profile.sound ?? []).map(() => ({})), rise, fall, on: soundChange, level: true, pictureFixed: profile.effects.map(() => ({})), version };
    const saved = await saveVideo({
      source: { file, width, height, duration },
      renderer,
      profile,
      intensity,
      rise,
      fall,
      version,
      overrides: {},
      sound,
      features,
      onProgress: ({ frames, seconds, duration: total }) => window.pageClipProgress(frames, seconds, total),
      onFrame: (out, seconds, index) => {
        const rgb = new Uint8Array(width * height * 3);
        for (let p = 0, q = 0; q < rgb.length; p += 4, q += 3) {
          rgb[q] = out.data[p]; rgb[q + 1] = out.data[p + 1]; rgb[q + 2] = out.data[p + 2];
        }
        let text = '';
        for (let i = 0; i < rgb.length; i += 8192) text += String.fromCharCode(...rgb.subarray(i, i + 8192));
        sent.push(window.pageClipFrame(index, btoa(text)));
      },
    });
    await Promise.all(sent);
    window.pageClipBlob = saved.blob;
    // The sound the page puts in a saved video, before its encoder: levelled, changed by the profile, under the loudness
    // guard and 0.25 dB under its caps (lib/save-video.js, `soundToWrite`), cut to the picture's length.
    // The readings the voices are cut from, read as the save reads them (`recordingsFor`). Until 2026-12-04 this tool
    // handed `soundToWrite` none, and since no voice is made in code (AU-18) its files had no voices at all: the owner
    // was sent one. A profile whose voices can be heard and whose readings cannot be read stops the tool.
    let planes = null;
    let voices = 'none in the profile';
    if (buffer) {
      const length = Math.min(buffer.length, Math.round(saved.seconds * SOUND_RATE));
      const recordings = await recordingsFor(sound);
      if (sound.on && usesRecorded(profile, sound.fixed)) {
        if (!recordings) throw new Error('the profile has voices and the readings they are cut from (sounds/voices/) could not be read, so the clip would have none');
        voices = `cut from ${recordings.length} readings`;
      }
      planes = soundToWrite(buffer, length, sound, recordings).planes.map((plane) => {
        const raw = new Uint8Array(Float32Array.from(plane).buffer);
        let text = '';
        for (let i = 0; i < raw.length; i += 8192) text += String.fromCharCode(...raw.subarray(i, i + 8192));
        return btoa(text);
      });
    }
    return { frames: saved.frames, seconds: saved.seconds, fps: saved.fps, sound: saved.sound, flash: saved.flash, size: saved.blob.size, planes, voices, rate: buffer?.sampleRate ?? null };
  }, { clipUrl, profileData, fileName: path.basename(options.profile, '.json'), intensity: options.intensity, rise: options.rise, fall: options.fall, soundChange: options.soundChange, version: options.version, width: input.width, height: input.height, duration: input.duration });
  console.log(`drawn: ${result.frames} frames, ${result.seconds.toFixed(2)} seconds at ${result.fps} frames a second, sound ${result.sound}, in ${((Date.now() - started) / 60000).toFixed(1)} minutes`);
  console.log(`voices: ${result.voices}`);
console.log(`version: ${options.version}${options.version ? '' : ' (the first)'}`);
  if (!encoder || received !== result.frames) throw new Error(`the page drew ${result.frames} frames and ${received} came out of it`);
  encoder.stdin.end();
  await encoder.done;
  if (!options.keepWebm) result.size = 0;
  // The page's own file, kept with --keep-webm, comes out of the page in pieces of base64.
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
  if (options.keepWebm) fs.writeFileSync(pageWebm, Buffer.concat(pieces));
  if (problems.length) console.log(`page errors: ${problems.join('; ')}`);
} finally {
  await browser.close();
  await site.close();
}

// 3. The MP4. Without --max-mb: the lossless frames encoded once (above), and the page's sound encoded once as AAC.
// With it: the sound as AAC first, then the picture from the PNG frames in two x264 passes at the rate the size allows.
if (options['max-mb']) {
  const limit = options['max-mb'] * 1e6;
  let soundBytes = 0;
  if (result.planes) {
    const planes = result.planes.map((text) => new Float32Array(new Uint8Array(Buffer.from(text, 'base64')).buffer));
    fs.writeFileSync(soundWav, wav(planes, result.rate));
    ffmpeg(['-i', soundWav, '-c:a', 'aac', '-b:a', '256k', soundM4a], 'encoding the sound');
    fs.rmSync(soundWav, { force: true });
    soundBytes = fs.statSync(soundM4a).size;
  }
  const frameInput = ['-framerate', input.rate, '-i', path.join(framesDir, '%05d.png')];
  const video = ['-vf', COLOUR_CHAIN, '-c:v', 'libx264', '-preset', 'medium', ...COLOUR_FLAGS];
  const seconds = result.frames / input.fps;
  let budget = limit * 0.98 - soundBytes; // about 2 percent kept for the container
  if (!(budget > 0)) throw new Error(`the sound alone (${soundBytes} bytes) leaves no room under ${limit} bytes`);
  const mux = result.planes ? ['-i', pictureOnly, '-i', soundM4a, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'copy'] : ['-i', pictureOnly, '-map', '0:v:0', '-c:v', 'copy'];
  for (let attempt = 1; ; attempt++) {
    const kbps = Math.max(1, Math.floor((budget * 8) / seconds / 1000));
    console.log(`encoding the picture in two passes at ${kbps} kb/s (attempt ${attempt}; sound ${soundBytes} bytes, ${seconds.toFixed(2)} seconds)`);
    if (attempt === 1) ffmpeg([...frameInput, ...video, '-b:v', `${kbps}k`, '-pass', '1', '-passlogfile', passLog, '-an', '-f', 'null', '/dev/null'], 'the first pass');
    ffmpeg([...frameInput, ...video, '-b:v', `${kbps}k`, '-pass', '2', '-passlogfile', passLog, '-an', pictureOnly], 'the second pass');
    ffmpeg([...mux, '-movflags', '+faststart', out], 'writing the MP4');
    const size = fs.statSync(out).size;
    console.log(`file: ${size} bytes (limit ${limit})`);
    if (size < limit) break;
    if (attempt >= 6) throw new Error(`the file is still ${size} bytes after ${attempt} attempts, over ${limit}`);
    budget = budget * (limit / size) * 0.97;
  }
  for (const f of fs.readdirSync(path.dirname(out))) if (f.startsWith(path.basename(passLog))) fs.rmSync(path.join(path.dirname(out), f), { force: true });
  fs.rmSync(soundM4a, { force: true });
  if (!options.frames) fs.rmSync(framesDir, { recursive: true, force: true });
} else if (result.planes) {
  const planes = result.planes.map((text) => new Float32Array(new Uint8Array(Buffer.from(text, 'base64')).buffer));
  fs.writeFileSync(soundWav, wav(planes, result.rate));
  ffmpeg(['-i', pictureOnly, '-i', soundWav, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out], 'writing the MP4');
  fs.rmSync(soundWav, { force: true });
} else {
  ffmpeg(['-i', pictureOnly, '-map', '0:v:0', '-c:v', 'copy', '-movflags', '+faststart', out], 'writing the MP4');
}
fs.rmSync(pictureOnly, { force: true });
console.log(`wrote ${path.relative(ROOT, out)}${options.keepWebm ? ` and the page's own ${path.relative(ROOT, pageWebm)}` : ''}${options.frames ? `, and its frames in ${options.frames}` : ''}`);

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
