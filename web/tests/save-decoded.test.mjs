// WB-55: a save whose frames are decoded from the file by WebCodecs' `VideoDecoder` (lib/demux.js lists the compressed frames),
// held to the played save (the reader that plays a <video> of the file) of the same file: the same frames, at the same times,
// with the same colours, the same way up. And the way back: a file the reader or the decoder cannot take is saved whole by the
// played reader. Every clip is synthetic, made here by the page's own writer or by ffmpeg, and shows no people.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, tempFolder, ROOT, uv } from './support.mjs';
import { readFolder } from './tracertools.mjs';
import { findFfmpeg, decodeWebm, encodeClip, frameTimes, meanLevels } from './savetools.mjs';
import { run, saveIn, levelsOff, probePackets } from './decodetools.mjs';
import { readContainer } from '../lib/demux.js';

const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));
const FPS = 24;
const msOf = (i) => Math.round((i * 1000) / FPS) / 1000;

let site, browser, folder, ffmpeg, discClip, discVp9;
before(async () => {
  ffmpeg = findFfmpeg();
  folder = tempFolder('save-decoded');
  site = await serve();
  browser = await launch();
  const frames = path.join(folder, 'disc');
  uv(['sensorium', 'synth', 'disc', frames]);
  const disc = readFolder(frames); // 24 frames of 160 by 120: one turn of the disc
  const maker = await openPage(browser, site);
  try {
    discClip = await encodeClip(maker.page, disc, { fps: FPS, repeat: 2 }); // VP8 in WebM, tagged: 2 seconds, 48 frames
  } finally {
    await maker.page.close();
  }
  // The same 48 frames as VP9 in an MP4, untagged.
  discVp9 = fs.readFileSync(clip('disc-vp9.mp4', ['-stream_loop', '1', '-framerate', '24', '-i', path.join(frames, '%04d.png'), '-frames:v', '48', '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuv420p']));
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** Makes `name` in the test's folder with ffmpeg's `args` (the output last) and gives its path. */
function clip(name, args) {
  const file = path.join(folder, name);
  run('ffmpeg', ['-v', 'error', '-y', ...args, file]);
  return file;
}

/** A test pattern of `size` (`W`x`H`) for `seconds`, as H.264 in an MP4 with `extra` flags. */
const pattern = (name, size, seconds, extra = []) => fs.readFileSync(clip(name, ['-f', 'lavfi', '-i', `testsrc2=size=${size}:rate=24`, '-t', String(seconds), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', ...extra]));

/** A test with its own page, closed afterwards, that must end with no console errors. */
function pageTest(name, body, { init = null, timeout = 300000 } = {}) {
  test(name, { timeout }, async () => {
    const opened = await openPage(browser, site, { init });
    try {
      await body(opened.page);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

/** Saves `bytes` played and decoded with `options` (see `saveIn`), and checks that both ended and which reader each used. */
async function bothWays(page, bytes, options) {
  const played = await saveIn(page, bytes, { ...options, reader: 'played' });
  const decoded = await saveIn(page, bytes, { ...options, reader: 'decoded' });
  assert.equal(played.error, null, `the played save: ${played.error}`);
  assert.equal(decoded.error, null, `the decoded save: ${decoded.error}`);
  assert.equal(played.reader, 'played');
  assert.equal(decoded.reader, 'decoded', 'the decoded save says so');
  return { played, decoded };
}

/**
 * Holds the frames `decoded` drew to those `played` drew: as many, at the same times in order, each within `most` levels on
 * average of the played frame at its time, and each nearer its own played frame than the frames either side of it where they
 * differ (`own`, the clip moves between frames).
 */
function sameFrames(decoded, played, { most = 3, own = true, name }) {
  const times = (frames) => frames.map((f) => f.seconds.toFixed(4)).join(' ');
  assert.equal(decoded.frames.length, played.frames.length, `${name}: the decoded save drew ${decoded.frames.length} frames, the played ${played.frames.length}`);
  assert.equal(times(decoded.frames), times(played.frames), `${name}: the frames' times`);
  decoded.frames.forEach((frame, i) => {
    assert.ok(i === 0 || frame.seconds > decoded.frames[i - 1].seconds, `${name}: frame ${i} after the one before it`);
    const off = levelsOff(frame.rgb, played.frames[i].rgb);
    assert.ok(off.mean <= most, `${name}: frame ${i} (${frame.seconds}) is ${off.mean.toFixed(2)} levels off the played frame on average`);
    if (!own) return;
    for (const j of [i - 1, i + 1]) {
      if (j < 0 || j >= played.frames.length) continue;
      const other = levelsOff(frame.rgb, played.frames[j].rgb).mean;
      if (levelsOff(played.frames[i].rgb, played.frames[j].rgb).mean < 1) continue; // the clip does not move between them
      assert.ok(other > off.mean + 1, `${name}: frame ${i} is nearer the played frame ${j} (${other.toFixed(2)}) than its own (${off.mean.toFixed(2)})`);
    }
  });
}

pageTest('check 2: the disc (VP8 in WebM, tagged) and a VP9 MP4 of it, through the example profile at 1, saved decoded and played: the decoded save says so, has all 48 frames, each its own at its own time, within 3 levels of the played save frame by frame', async (page) => {
  for (const [name, bytes, type] of [['disc.webm', discClip, 'video/webm'], ['disc-vp9.mp4', discVp9, 'video/mp4']]) {
    const options = { name, type, width: 160, height: 120, duration: 2, profile: example, intensity: 1, keep: true };
    const { played, decoded } = await bothWays(page, bytes, options);
    assert.equal(decoded.count, 48, `${name}: ${decoded.count} frames`);
    const files = {};
    for (const [way, saved] of [['played', played], ['decoded', decoded]]) {
      const file = path.join(folder, `${name}-${way}.webm`);
      fs.writeFileSync(file, saved.bytes);
      files[way] = decodeWebm(ffmpeg, file, path.join(folder, `${name}-${way}`));
      assert.equal(files[way].count, 48, `${name}, the ${way} file has ${files[way].count} frames`);
      const times = frameTimes(ffmpeg, file);
      times.forEach((t, i) => assert.ok(Math.abs(t - msOf(i)) <= 0.0015, `${name}, the ${way} file's frame ${i} is at ${t}, not ${msOf(i)}`));
    }
    const offs = files.decoded.rgb.map((rgb, i) => meanLevels(rgb, files.played.rgb[i]));
    console.log(`# ${name}: the decoded file against the played, worst frame ${Math.max(...offs).toFixed(3)} levels on average`);
    offs.forEach((off, i) => assert.ok(off <= 3, `${name}: frame ${i} of the decoded file is ${off.toFixed(2)} levels off the played file's`));
    sameFrames(decoded, played, { name });
  }
});

pageTest('check 3: colour. An untagged H.264 clip at 160 by 120 and at 1280 by 720, and one tagged BT.709, saved decoded and played at intensity 0: within 3 levels frame by frame', async (page) => {
  const cases = [
    ['untagged-120.mp4', '160x120', []],
    ['untagged-720.mp4', '1280x720', []],
    ['tagged-709.mp4', '160x120', ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709']],
  ];
  for (const [name, size, tags] of cases) {
    const [width, height] = size.split('x').map(Number);
    const bytes = pattern(name, size, 0.25, tags);
    const { played, decoded } = await bothWays(page, bytes, { name, width, height, duration: 0.25, profile: example, intensity: 0 });
    const worst = Math.max(...decoded.frames.map((f, i) => levelsOff(f.rgb, played.frames[i].rgb).mean));
    console.log(`# ${name}: ${decoded.frames.length} frames, worst ${worst.toFixed(3)} levels on average`);
    sameFrames(decoded, played, { name, own: false });
  }
});

pageTest('check 4: frames in order and the edit. An H.264 MP4 with B-frames and one cut with -ss 0.35 -c copy, saved decoded at intensity 0: in time order, each its own, the first at the time <video> shows first and none before it', async (page) => {
  const long = pattern('bframes.mp4', '160x120', 2, ['-bf', '2']);
  const cut = fs.readFileSync(clip('cut.mp4', ['-ss', '0.35', '-i', path.join(folder, 'bframes.mp4'), '-c', 'copy']));
  const decodes = await page.evaluate(async () => (await VideoDecoder.isConfigSupported({ codec: 'avc1.64000C', codedWidth: 160, codedHeight: 120 })).supported);
  console.log(`# the test browser's VideoDecoder takes H.264 (avc1.64000C): ${decodes}`);
  assert.equal(decodes, true, 'the test browser decodes H.264: without it this check cannot be made');
  for (const [name, bytes, duration] of [['bframes.mp4', long, 2], ['cut.mp4', cut, 1.65]]) {
    const { played, decoded } = await bothWays(page, bytes, { name, width: 160, height: 120, duration, profile: example, intensity: 0 });
    const first = await page.evaluate(async (text) => {
      const video = document.createElement('video');
      video.muted = true;
      const shown = new Promise((resolve) => video.requestVideoFrameCallback((now, meta) => resolve(meta.mediaTime)));
      video.src = URL.createObjectURL(new Blob([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], { type: 'video/mp4' }));
      return shown;
    }, bytes.toString('base64'));
    console.log(`# ${name}: ${decoded.frames.length} frames decoded, the first at ${decoded.frames[0].seconds}; <video> shows ${first} first`);
    assert.ok(Math.abs(decoded.frames[0].seconds - first) < 1e-6, `${name}: the first frame is at ${decoded.frames[0].seconds}, <video> shows ${first} first`);
    sameFrames(decoded, played, { name });
  }
});

pageTest('check 5: upright. A VP9 MP4 coded 160 by 80 with a red block at its coded top-left, turned with -display_rotation 90: the decoded save is 80 by 160 with the block at the bottom-left, as <video> draws it', async (page) => {
  const flat = clip('red-flat.mp4', ['-f', 'lavfi', '-i', 'color=c=gray:size=160x80:rate=24,drawbox=x=0:y=0:w=40:h=20:color=red:t=fill', '-t', '0.25', '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuv420p']);
  const turned = fs.readFileSync(clip('red-turned.mp4', ['-display_rotation', '90', '-i', flat, '-c', 'copy']));
  const { played, decoded } = await bothWays(page, turned, { name: 'red-turned.mp4', width: 80, height: 160, duration: 0.25, profile: example, intensity: 0 });
  const at = (frame, x, y) => [...frame.rgb.subarray((y * frame.width + x) * 3, (y * frame.width + x) * 3 + 3)];
  const red = ([r, g, b]) => r > 200 && g < 60 && b < 60;
  for (const [way, saved] of [['played', played], ['decoded', decoded]]) {
    const frame = saved.frames[0];
    console.log(`# ${way}: ${frame.width} by ${frame.height}, top-left ${at(frame, 4, 4)}, bottom-left ${at(frame, 4, 155)}, top-right ${at(frame, 75, 4)}, bottom-right ${at(frame, 75, 155)}`);
    assert.deepEqual([frame.width, frame.height], [80, 160], `${way}: the frame is 80 by 160`);
    assert.ok(red(at(frame, 4, 155)), `${way}: the block is at the bottom-left`);
    for (const [x, y] of [[4, 4], [75, 4], [75, 155]]) assert.ok(!red(at(frame, x, y)), `${way}: no block at (${x}, ${y})`);
  }
  sameFrames(decoded, played, { name: 'red-turned.mp4', own: false });
});

/** An init script that makes `VideoDecoder.isConfigSupported` refuse every config. */
function refuseConfigs() {
  VideoDecoder.isConfigSupported = async (config) => ({ supported: false, config });
}

/** An init script that makes `VideoDecoder.decode` throw on its first frame. */
function decodeThrows() {
  window.decodeThrew = 0;
  VideoDecoder.prototype.decode = function decode() {
    window.decodeThrew += 1;
    throw new Error('a decode that fails, made by the test');
  };
}

/** Saves the disc (or `bytes`) with the default reader and checks that it was saved whole by the played reader. */
async function playedWhole(page, bytes, name, type) {
  const saved = await saveIn(page, bytes, { name, type, width: 160, height: 120, duration: 2, profile: example, intensity: 0 });
  assert.equal(saved.error, null, `${name}: ${saved.error}`);
  assert.equal(saved.reader, 'played', `${name}: the result says 'played'`);
  assert.equal(saved.count, 48, `${name}: ${saved.count} frames`);
  saved.frames.forEach((f, i) => assert.ok(Math.abs(f.seconds - msOf(i)) < 0.0015, `${name}: frame ${i} at ${f.seconds}`));
  return saved;
}

pageTest('check 7: the way back. A fragmented MP4 and an Ogg file (VP8, a container the reader does not read) are saved whole by the played reader, and the result says so', async (page) => {
  const source = path.join(folder, 'disc-back.webm');
  fs.writeFileSync(source, discClip);
  const frag = fs.readFileSync(clip('disc-frag.mp4', ['-i', source, '-c:v', 'libx264', '-bf', '0', '-pix_fmt', 'yuv420p', '-movflags', 'frag_keyframe+empty_moov']));
  const ogg = fs.readFileSync(clip('disc.ogv', ['-i', source, '-c', 'copy']));
  await playedWhole(page, frag, 'disc-frag.mp4', 'video/mp4');
  await playedWhole(page, ogg, 'disc.ogv', 'video/ogg');
});

pageTest('check 7: the way back. A browser whose isConfigSupported refuses the track saves the disc whole by the played reader', async (page) => {
  await playedWhole(page, discClip, 'disc.webm', 'video/webm');
}, { init: refuseConfigs });

pageTest('check 7: the way back. A decoder that throws on its first frame: the save starts again played and saves the disc whole', async (page) => {
  await playedWhole(page, discClip, 'disc.webm', 'video/webm');
  assert.ok(await page.evaluate(() => window.decodeThrew) >= 1, 'the decoder was given a frame and threw');
}, { init: decodeThrows });

pageTest('check 8: what the test browser\'s VideoDecoder takes, printed; and a file this browser\'s MediaRecorder writes read as ffprobe reads it', async (page) => {
  const strings = ['avc1.42E01E', 'avc1.640028', 'avc3.640028', 'vp8', 'vp09.00.10.08', 'vp9', 'av01.0.04M.08', 'hvc1.1.6.L93.B0', 'hev1.1.6.L93.B0'];
  const takes = await page.evaluate(async (list) => {
    const out = {};
    for (const codec of list) {
      try { out[codec] = (await VideoDecoder.isConfigSupported({ codec, codedWidth: 160, codedHeight: 120 })).supported === true; } catch { out[codec] = false; }
    }
    return out;
  }, strings);
  console.log(`# the test browser's VideoDecoder takes: ${strings.filter((c) => takes[c]).join(', ')}; refuses: ${strings.filter((c) => !takes[c]).join(', ')}`);
  console.log(`# the test browser: ${await browser.version()}`);
  // A canvas recorded for a second.
  const recorded = Buffer.from(await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 120;
    const context = canvas.getContext('2d');
    const stream = canvas.captureStream(24);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' });
    const parts = [];
    recorder.ondataavailable = (event) => parts.push(event.data);
    const stopped = new Promise((resolve) => { recorder.onstop = resolve; });
    recorder.start();
    const began = performance.now();
    await new Promise((resolve) => {
      const draw = (now) => {
        context.fillStyle = `hsl(${(now - began) / 3}, 80%, 50%)`;
        context.fillRect(0, 0, 160, 120);
        context.fillStyle = '#fff';
        context.fillRect(((now - began) / 10) % 140, 50, 20, 20);
        if (now - began < 1000) requestAnimationFrame(draw); else resolve();
      };
      requestAnimationFrame(draw);
    });
    recorder.stop();
    await stopped;
    const bytes = new Uint8Array(await new Blob(parts).arrayBuffer());
    let text = '';
    for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return text;
  }), 'latin1');
  const file = path.join(folder, 'recorded.webm');
  fs.writeFileSync(file, recorded);
  const track = await readContainer(new Blob([recorded]));
  const packets = probePackets(file);
  console.log(`# a MediaRecorder's file: ${track.frames.length} frames, ffprobe ${packets.length} packets, codec ${track.codec}`);
  assert.equal(track.codec, 'vp8');
  assert.ok(track.frames.length >= 5, `${track.frames.length} frames`);
  assert.equal(track.frames.length, packets.length);
  track.frames.forEach((f, i) => {
    assert.ok(Math.abs(f.time - packets[i].time) < 1e-6, `frame ${i}: ${f.time}, ffprobe ${packets[i].time}`);
    assert.equal(f.key, packets[i].key, `frame ${i}: key`);
    assert.equal(f.size, packets[i].size, `frame ${i}: size`);
  });
});
