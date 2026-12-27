// WB-55: a save whose frames are decoded from the file by WebCodecs' `VideoDecoder` (lib/demux.js lists the compressed frames),
// held to the played save (the reader that plays a <video> of the file) of the same file: the same frames, at the same times,
// with the same colours, the same way up. And the way back: a file the reader or the decoder cannot take is saved whole by the
// played reader. Every clip is synthetic, made here by the page's own writer or by ffmpeg, and shows no people.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Each of these was
// broken in the code and failed; the lines are in docs/reports/WB-55.md, round 2.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, tempFolder, ROOT, uv } from './support.mjs';
import { readFolder } from './tracertools.mjs';
import { findFfmpeg, decodeWebm, encodeClip, frameTimes, meanLevels } from './savetools.mjs';
import { run, saveIn, levelsOff, probePackets, hasEncoder } from './decodetools.mjs';
import { readContainer } from '../lib/demux.js';
import { throttle } from './guardtools.mjs';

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

/** ffmpeg's flags that tag a clip BT.709. The pictures are tagged and not the file: ffmpeg 8 leaves a file untagged that is asked for by `-colorspace` and its like. */
const TAG_709 = ['-vf', 'setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709'];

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

/** A test pattern of `size` for `seconds` in `codec` (ffmpeg's encoder) with `extra` flags, written to `name`. */
const patternIn = (name, size, seconds, codec, extra = []) => fs.readFileSync(clip(name, ['-f', 'lavfi', '-i', `testsrc2=size=${size}:rate=24`, '-t', String(seconds), '-c:v', codec, '-pix_fmt', 'yuv420p', ...extra]));

pageTest('check 3: colour. Untagged clips (H.264 at 160 by 120 and 1280 by 720, VP9 at 160 by 120 and 1280 by 720, AV1 where this ffmpeg has an encoder), their colour chosen by looking, and one tagged BT.709, saved decoded and played at intensity 0: within 3 levels frame by frame', async (page) => {
  const av1 = ['libaom-av1', 'libsvtav1'].find(hasEncoder);
  const cases = [
    ['untagged-120.mp4', '160x120', 'libx264', []],
    ['untagged-720.mp4', '1280x720', 'libx264', []],
    ['untagged-vp9-120.webm', '160x120', 'libvpx-vp9', []],
    ['untagged-vp9-720.webm', '1280x720', 'libvpx-vp9', []],
    ...(av1 ? [['untagged-av1-720.mp4', '1280x720', av1, av1 === 'libaom-av1' ? ['-cpu-used', '8'] : []]] : []),
    ['tagged-709.mp4', '160x120', 'libx264', TAG_709],
  ];
  console.log(`# AV1 encoder of this ffmpeg: ${av1 ?? 'none'}`);
  for (const [name, size, codec, extra] of cases) {
    const [width, height] = size.split('x').map(Number);
    const bytes = patternIn(name, size, 0.25, codec, extra);
    const type = name.endsWith('webm') ? 'video/webm' : 'video/mp4';
    const { played, decoded } = await bothWays(page, bytes, { name, type, width, height, duration: 0.25, profile: example, intensity: 0 });
    const worst = Math.max(...decoded.frames.map((f, i) => levelsOff(f.rgb, played.frames[i].rgb).mean));
    const look = decoded.look ? `chose ${decoded.look.chosen}, its two tries ${decoded.look.distances.map((d) => d.toFixed(3)).join(' and ')} levels from <video>` : 'tagged, nothing chosen';
    console.log(`# ${name}: ${decoded.frames.length} frames, worst ${worst.toFixed(3)} levels on average; ${look}`);
    if (!name.startsWith('tagged')) assert.ok(decoded.look, `${name}: an untagged track's colour is chosen by looking`);
    else assert.equal(decoded.look, null, `${name}: the clip came without its tag, so its colour was chosen by looking`);
    sameFrames(decoded, played, { name, own: false });
  }
});

pageTest('check 4: frames in order and the edit. An H.264 MP4 with B-frames, one cut with -ss 0.35 -c copy and one with no edit list, saved decoded at intensity 0: in time order, each its own, the first at the time <video> shows first and none before it', async (page) => {
  const long = pattern('bframes.mp4', '160x120', 2, ['-bf', '2']);
  const cut = fs.readFileSync(clip('cut.mp4', ['-ss', '0.35', '-i', path.join(folder, 'bframes.mp4'), '-c', 'copy']));
  const decodes = await page.evaluate(async () => (await VideoDecoder.isConfigSupported({ codec: 'avc1.64000C', codedWidth: 160, codedHeight: 120 })).supported);
  console.log(`# the test browser's VideoDecoder takes H.264 (avc1.64000C): ${decodes}`);
  assert.equal(decodes, true, 'the test browser decodes H.264: without it this check cannot be made');
  // Round 2: B-frames and no edit list, whose first frame <video> shows at 0.083.
  const plain = pattern('no-edit.mp4', '160x120', 2, ['-bf', '2', '-use_editlist', '0']);
  for (const [name, bytes, duration] of [['bframes.mp4', long, 2], ['cut.mp4', cut, 1.65], ['no-edit.mp4', plain, 2.08]]) {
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

/**
 * An init script for a browser that does not know the rotation and flip of WebCodecs' `VideoDecoderConfig`, as Firefox 155 does not:
 * while `window.noTurns` is true, `isConfigSupported` takes the config and gives it back without them, and a decoder is not told of
 * them. `window.turnsDropped` counts the decoders that were told of one all the same.
 */
function noTurns() {
  const without = ({ rotation, flip, ...rest }) => rest;
  const supported = VideoDecoder.isConfigSupported.bind(VideoDecoder);
  const { configure } = VideoDecoder.prototype;
  window.noTurns = false;
  window.turnsDropped = 0;
  VideoDecoder.isConfigSupported = (config) => supported(window.noTurns ? without(config) : config);
  VideoDecoder.prototype.configure = function told(config) {
    if (window.noTurns && (config.rotation || config.flip)) window.turnsDropped += 1;
    return configure.call(this, window.noTurns ? without(config) : config);
  };
}

pageTest('check 5: upright in a browser that does not know a rotation or a flip. H.264 clips turned by 90, 180 and 270 degrees, and mirrored too where the reader of the file is made to say so, are decoded there all the same, and every picture is within 1 level of the one where the browser turns it', async (page) => {
  for (const mirrored of [false, true]) {
    // Without its colours tagged the first picture is compared with a <video>'s, turned too. The <video> is not mirrored, so the mirrored ones are tagged.
    const tags = mirrored ? TAG_709 : [];
    const flat = clip('turn-flat.mp4', ['-f', 'lavfi', '-i', 'testsrc2=size=160x96:rate=24', '-t', '0.5', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', ...tags]);
    const files = [90, 180, 270].map((angle) => [angle, fs.readFileSync(clip(`turn-${angle}.mp4`, ['-display_rotation', String(angle), '-i', flat, '-c', 'copy']))]);
    if (mirrored) {
      // lib/demux.js refuses a mirrored picture, so no file reaches the decoder with a flip: here it says that of a turned one.
      const reader = fs.readFileSync(path.join(ROOT, 'web/lib/demux.js'), 'utf8');
      const says = reader.replace('return { rotation: turn, flip: false };', 'return { rotation: turn, flip: true };');
      assert.notEqual(says, reader, 'the reader of the file was changed');
      await page.route('**/lib/demux.js', (route) => route.fulfill({ contentType: 'text/javascript', body: says }));
      await page.reload();
    }
    for (const [angle, bytes] of files) {
      const name = `turned by ${angle}${mirrored ? ' and mirrored' : ''}`;
      const [width, height] = angle === 180 ? [160, 96] : [96, 160];
      const saves = [];
      for (const without of [false, true]) {
        await page.evaluate((value) => { window.noTurns = value; }, without);
        saves.push(await saveIn(page, bytes, { name: 'turned.mp4', width, height, duration: 0.5, reader: 'decoded', profile: example, intensity: 0 }));
      }
      const [own, made] = saves;
      assert.equal(own.error, null, `${name}: ${own.error}`);
      assert.equal(made.error, null, `${name}, a browser that does not turn it: ${made.error}`);
      assert.equal(own.frames.length, 12, name);
      assert.equal(await page.evaluate(() => window.turnsDropped), 0, `${name}: the decoder was told of a turn that the browser does not know`);
      const offs = made.frames.map((frame, i) => levelsOff(frame.rgb, own.frames[i].rgb).mean);
      console.log(`# ${name}: the worst picture is ${Math.max(...offs).toFixed(3)} levels from the browser's own turn; the first one from a <video>'s: ${JSON.stringify([own, made].map(({ look }) => look?.distances.map((d) => +d.toFixed(2)) ?? null))}`);
      sameFrames(made, own, { most: 1, name });
    }
  }
}, { init: noTurns });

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

pageTest('WB-77: an MP4 in fragments is decoded. H.264 with B-frames whose times are moved by an edit list (frag_keyframe+delay_moov), by negative offsets (cmaf) or not at all (frag_every_frame), and VP9: saved decoded and played, the same frames at the same times', async (page) => {
  pattern('whole.mp4', '160x120', 1, ['-g', '10', '-bf', '2']);
  for (const [name, from, flags] of [['frag-edit.mp4', 'whole.mp4', 'frag_keyframe+delay_moov'], ['frag-cmaf.mp4', 'whole.mp4', 'cmaf'], ['frag-each.mp4', 'whole.mp4', 'frag_every_frame+empty_moov'], ['frag-vp9.mp4', 'disc-vp9.mp4', 'frag_every_frame+empty_moov']]) {
    const bytes = fs.readFileSync(clip(name, ['-i', path.join(folder, from), '-c', 'copy', '-movflags', flags]));
    const { played, decoded } = await bothWays(page, bytes, { name, type: 'video/mp4', width: 160, height: 120, duration: from === 'whole.mp4' ? 1 : 2, profile: example, intensity: 0 });
    console.log(`# ${name}: ${decoded.frames.length} frames, the first at ${decoded.frames[0].seconds.toFixed(4)}`);
    assert.equal(decoded.frames.length, from === 'whole.mp4' ? 24 : 48, name);
    sameFrames(decoded, played, { name });
  }
});

pageTest('WB-77: frames that stand at one time in the file, in an MP4 and in a WebM, are all kept, each its own picture, and the save is decoded', async (page) => {
  // 24 frames, in pairs a third of a millisecond apart. A WebM holds whole milliseconds, so there most of a pair stand at one time. In the
  // MP4 the step inside each pair is then set to 0 (`stts`: how many frames, and how long each lasts).
  const pairs = ['-f', 'lavfi', '-i', 'testsrc2=size=160x120:rate=24', '-frames:v', '24', '-vf', "settb=1/90000,setpts='floor(N/2)*7500+mod(N,2)*30'", '-fps_mode', 'passthrough', '-enc_time_base', '1:90000', '-pix_fmt', 'yuv420p'];
  const webm = clip('twins.webm', [...pairs, '-c:v', 'libvpx', '-b:v', '2M']);
  const mp4 = clip('twins.mp4', [...pairs, '-c:v', 'libx264', '-bf', '0', '-video_track_timescale', '90000']);
  const bytes = fs.readFileSync(mp4);
  const steps = bytes.indexOf('stts') + 8;
  let set = 0;
  for (let i = 0; i < bytes.readUInt32BE(steps); i++) if (bytes.readUInt32BE(steps + 8 + 8 * i) === 30) { bytes.writeUInt32BE(0, steps + 8 + 8 * i); set += 1; }
  assert.equal(set, 12, 'every pair of the MP4 stands at one time');
  for (const [file, own, type] of [[mp4, bytes, 'video/mp4'], [webm, fs.readFileSync(webm), 'video/webm']]) {
    const name = path.basename(file);
    const listed = (await readContainer(new Blob([own]))).frames.map((f) => f.time);
    const same = listed.filter((time, i) => i > 0 && time === listed[i - 1]).length;
    assert.ok(same >= 6, `${name}: ${same} pairs at one time`);
    const saved = await saveIn(page, own, { name, type, width: 160, height: 120, duration: 1, profile: example, intensity: 0 });
    assert.equal(saved.error, null, `${name}: ${saved.error}`);
    assert.equal(saved.reader, 'decoded', `${name}: the file was read and not played`);
    assert.equal(saved.frames.length, 24, `${name}: ${saved.frames.length} frames`);
    const raw = path.join(folder, `${name}.rgb`);
    run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'rgb24', raw]);
    const pictures = fs.readFileSync(raw);
    const size = 160 * 120 * 3;
    assert.equal(pictures.length, 24 * size);
    const off = (i, j) => levelsOff(saved.frames[i].rgb, pictures.subarray(j * size, (j + 1) * size)).mean;
    saved.frames.forEach(({ seconds }, i) => {
      assert.ok(i === 0 || seconds > saved.frames[i - 1].seconds, `${name}: frame ${i} at ${seconds} is after the one before it`);
      assert.ok(Math.abs(seconds - listed[i]) < 0.00005, `${name}: frame ${i} at ${seconds}, in the file at ${listed[i]}`);
      for (const j of [i - 1, i + 1]) if (j >= 0 && j < 24) assert.ok(off(i, i) < off(i, j), `${name}: frame ${i} is ${off(i, i).toFixed(2)} levels from its own picture and ${off(i, j).toFixed(2)} from frame ${j}'s`);
    });
    console.log(`# ${name}: ${same} pairs at one time, 24 frames kept, the worst ${Math.max(...saved.frames.map((f, i) => off(i, i))).toFixed(2)} levels from its own picture`);
  }
});

pageTest('WB-77: frames at one time where the one shown second stands first in the file (B-frames), four at one time, and a file whose every frame is at one time', async (page) => {
  const h264 = ['-c:v', 'libx264', '-bf', '3'];
  const vp8 = ['-c:v', 'libvpx', '-b:v', '2M'];
  // How many frames, their times in 90,000ths, and how many stand at the time of another. A Matroska file and a WebM hold whole milliseconds.
  const cases = [
    ['b-frames.mkv', 'video/x-matroska', 24, 'floor(N/2)*7500+mod(N,2)*30', h264, 6],
    ['fours.webm', 'video/webm', 24, 'floor(N/4)*15000+mod(N,4)*10', vp8, 14],
    ['all-at-once.webm', 'video/webm', 3, 'N*10', vp8, 2],
  ];
  for (const [name, type, count, times, codec, least] of cases) {
    const file = clip(name, ['-f', 'lavfi', '-i', 'testsrc2=size=160x120:rate=24', '-frames:v', String(count), '-vf', `settb=1/90000,setpts='${times}'`, '-fps_mode', 'passthrough', '-enc_time_base', '1:90000', '-pix_fmt', 'yuv420p', ...codec]);
    const own = fs.readFileSync(file);
    const listed = (await readContainer(new Blob([own]))).frames.map((f) => f.time).sort((a, b) => a - b);
    const same = listed.filter((time, i) => i > 0 && time === listed[i - 1]).length;
    assert.ok(same >= least, `${name}: ${same} frames at the time of the one before`);
    const saved = await saveIn(page, own, { name, type, width: 160, height: 120, duration: 1, profile: example, intensity: 0, keep: true });
    assert.equal(saved.error, null, `${name}: ${saved.error}`);
    assert.equal(saved.reader, 'decoded', `${name}: the file was read and not played`);
    assert.equal(saved.frames.length, count, `${name}: ${saved.frames.length} frames`);
    const raw = path.join(folder, `${name}.rgb`);
    run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'rgb24', raw]);
    const pictures = fs.readFileSync(raw);
    const size = 160 * 120 * 3;
    const off = (i, j) => levelsOff(saved.frames[i].rgb, pictures.subarray(j * size, (j + 1) * size)).mean;
    saved.frames.forEach(({ seconds }, i) => {
      assert.ok(i === 0 || seconds > saved.frames[i - 1].seconds, `${name}: frame ${i} at ${seconds} is after the one before it`);
      for (const j of [i - 1, i + 1]) if (j >= 0 && j < count) assert.ok(off(i, i) < off(i, j), `${name}: frame ${i} is nearer to frame ${j}'s picture than to its own`);
    });
    if (count > 3) continue;
    const film = path.join(folder, `${name}-saved.webm`);
    fs.writeFileSync(film, saved.bytes);
    assert.equal(Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', film])), 1, `${name}: the film lasts as long as the file says`);
  }
});

pageTest('check 7: the way back. An Ogg file (VP8, a container the reader does not read) is saved whole by the played reader, and the result says so', async (page) => {
  const source = path.join(folder, 'disc-back.webm');
  fs.writeFileSync(source, discClip);
  const ogg = fs.readFileSync(clip('disc.ogv', ['-i', source, '-c', 'copy']));
  await playedWhole(page, ogg, 'disc.ogv', 'video/ogg');
});

pageTest('check 7: the way back. A browser whose isConfigSupported refuses the track saves the disc whole by the played reader', async (page) => {
  await playedWhole(page, discClip, 'disc.webm', 'video/webm');
}, { init: refuseConfigs });

pageTest('check 7: the way back. A decoder that throws on its first frame: the save starts again played and saves the disc whole', async (page) => {
  await playedWhole(page, discClip, 'disc.webm', 'video/webm');
  assert.ok(await page.evaluate(() => window.decodeThrew) >= 1, 'the decoder was given a frame and threw');
}, { init: decodeThrows });

/** An init script: the decoder's `error` callback is called at its 10th `decode`, which is not done; later decodes are counted. */
function errorAtTenth() {
  const Original = VideoDecoder;
  window.decodesAfterError = 0;
  window.VideoDecoder = class extends Original {
    constructor(init) {
      super(init);
      this.onError = init.error;
      this.calls = 0;
    }

    decode(chunk) {
      this.calls += 1;
      if (this.calls === 10) { this.onError(new DOMException('a decode error made by the test', 'EncodingError')); return undefined; }
      if (this.calls > 10) window.decodesAfterError += 1;
      return super.decode(chunk);
    }
  };
}

/** An init script: `flush` rejects. */
function flushRejects() {
  VideoDecoder.prototype.flush = function flush() { return Promise.reject(new Error('a flush that fails, made by the test')); };
}

/** An init script: `decode` does nothing. */
function decodeNothing() {
  VideoDecoder.prototype.decode = function decode() {};
}

/** An init script: each chunk's timestamp is 7 microseconds later than it was given, so frames come out at times the file has not. */
function stampsMoved() {
  const Original = EncodedVideoChunk;
  window.chunksMade = 0;
  window.EncodedVideoChunk = class extends Original {
    constructor(init) { super({ ...init, timestamp: init.timestamp + 7 }); window.chunksMade += 1; }
  };
}

/** An init script: the decoder's queue never empties (`decodeQueueSize` stays 99), so the reader waits and is never woken. */
function queueStays() {
  Object.defineProperty(VideoDecoder.prototype, 'decodeQueueSize', { configurable: true, get: () => 99 });
}

/** An init script: `flush` never settles. */
function flushHangs() {
  window.flushCalls = 0;
  VideoDecoder.prototype.flush = function flush() { window.flushCalls += 1; return new Promise(() => {}); };
}

pageTest('check 7, round 2: an error callback at the 10th decode: no frame is fed after it, and the save starts again played and saves the disc whole', async (page) => {
  await playedWhole(page, discClip, 'disc.webm', 'video/webm');
  assert.equal(await page.evaluate(() => window.decodesAfterError), 0, 'no frame was fed to the decoder after its error');
}, { init: errorAtTenth });

pageTest('check 7, round 2: a flush that rejects: the save starts again played and saves the disc whole', async (page) => {
  await playedWhole(page, discClip, 'disc.webm', 'video/webm');
}, { init: flushRejects });

pageTest('check 7, round 2: a decode that does nothing (no frame out): the save starts again played and saves the disc whole', async (page) => {
  await playedWhole(page, discClip, 'disc.webm', 'video/webm');
}, { init: decodeNothing });

pageTest('check 7, round 2: frames out at times the file has not: the decoded pass ends at the first of them, before every frame is fed, and the save starts again played and saves the disc whole', async (page) => {
  await playedWhole(page, discClip, 'disc.webm', 'video/webm');
  const made = await page.evaluate(() => window.chunksMade);
  console.log(`# frames out at times the file has not: ${made} chunks were made before the save started again played`);
  assert.ok(made < 48, `${made} of the 48 frames were fed before the decoded pass ended`);
}, { init: stampsMoved });

for (const [what, init] of [['a decoder whose queue never empties', queueStays], ['a flush that never settles', flushHangs]]) {
  pageTest(`check 7, round 2: ${what}: Stop at 3 seconds ends the save at once, as a played save's Stop does; with no Stop the save goes on played after 10 quiet seconds and saves the disc whole`, async (page) => {
    const stopped = await saveIn(page, discClip, { name: 'disc.webm', type: 'video/webm', width: 160, height: 120, duration: 2, profile: example, intensity: 0, stopAfter: 3000 });
    console.log(`# ${what}: stopped at 3 seconds, the save ended ${stopped.stopped?.toFixed(0)} ms later: ${stopped.error}`);
    assert.equal(stopped.name, 'Stopped', `the save ends stopped: ${stopped.error}`);
    assert.ok(stopped.stopped < 1000, `the save ended ${stopped.stopped} ms after Stop`);
    const saved = await playedWhole(page, discClip, 'disc.webm', 'video/webm');
    console.log(`# ${what}: with no Stop, the save took ${(saved.took / 1000).toFixed(1)} seconds`);
  }, { init });
}

/** An init script: counts the frames a `VideoDecoder` gives out that are not closed (`window.openFrames`) and all it gives. */
function countFrames() {
  const Original = VideoDecoder;
  const open = new Set();
  window.framesOut = 0;
  window.openFrames = () => open.size;
  const close = VideoFrame.prototype.close;
  VideoFrame.prototype.close = function closed() { open.delete(this); return close.call(this); };
  window.VideoDecoder = class extends Original {
    constructor(init) {
      super({ ...init, output: (frame) => { window.framesOut += 1; open.add(frame); init.output(frame); } });
    }
  };
}

pageTest('round 2: every frame a decoder gives out is closed, after a whole decoded save and after one stopped at its 10th frame', async (page) => {
  const options = { name: 'disc.webm', type: 'video/webm', width: 160, height: 120, duration: 2, profile: example, intensity: 0, reader: 'decoded' };
  const whole = await saveIn(page, discClip, options);
  assert.equal(whole.error, null, whole.error);
  const afterWhole = await page.evaluate(() => ({ out: window.framesOut, open: window.openFrames() }));
  const stopped = await saveIn(page, discClip, { ...options, stopAt: 10 });
  assert.equal(stopped.name, 'Stopped', stopped.error);
  const afterStop = await page.evaluate(() => ({ out: window.framesOut, open: window.openFrames() }));
  console.log(`# frames out: ${afterWhole.out} after the whole save, ${afterStop.out - afterWhole.out} in the stopped one; not closed: ${afterWhole.open}, ${afterStop.open}`);
  assert.ok(afterWhole.out >= 48, `${afterWhole.out} frames out`);
  assert.equal(afterWhole.open, 0, 'every frame out of the whole save is closed');
  assert.equal(afterStop.open, 0, 'every frame out of the stopped save is closed');
}, { init: countFrames });

pageTest('check 8: what the test browser\'s VideoDecoder takes, printed; and a file this browser\'s MediaRecorder writes read as ffprobe reads it', async (page) => {
  await throttle(page);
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
  // A canvas recorded until a second has gone and 24 draws have been made (HK-29: a busy runner drew 9 times in a second and
  // the file held 3 frames), with a cap of 20 seconds. Each draw asks the track for a frame (`captureStream(0)` and
  // `requestFrame`): under a throttle of 30 the file kept 21 or 22 frames of 24 draws this way, and 11 or 12 with
  // `captureStream(24)`. Draws are not frames, though: a busy runner kept 4 of 49. So the recorder gives what it has every 50 ms,
  // and the recording goes on until eight such parts hold something, each of them a frame at the least.
  const out = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 120;
    const context = canvas.getContext('2d');
    const stream = canvas.captureStream(0);
    const [videoTrack] = stream.getVideoTracks();
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' });
    const parts = [];
    recorder.ondataavailable = (event) => { if (event.data.size) parts.push(event.data); };
    const stopped = new Promise((resolve) => { recorder.onstop = resolve; });
    recorder.start(50);
    const began = performance.now();
    let draws = 0;
    let capped = false;
    await new Promise((resolve) => {
      const draw = (now) => {
        context.fillStyle = `hsl(${(now - began) / 3}, 80%, 50%)`;
        context.fillRect(0, 0, 160, 120);
        context.fillStyle = '#fff';
        context.fillRect(((now - began) / 10) % 140, 50, 20, 20);
        videoTrack.requestFrame();
        draws += 1;
        capped = now - began >= 20000;
        if ((now - began < 1000 || draws < 24 || parts.length < 8) && !capped) requestAnimationFrame(draw); else resolve();
      };
      requestAnimationFrame(draw);
    });
    recorder.stop();
    await stopped;
    const bytes = new Uint8Array(await new Blob(parts).arrayBuffer());
    let text = '';
    for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return { text, draws, capped };
  });
  const recorded = Buffer.from(out.text, 'latin1');
  const file = path.join(folder, 'recorded.webm');
  fs.writeFileSync(file, recorded);
  const track = await readContainer(new Blob([recorded]));
  const packets = probePackets(file);
  console.log(`# a MediaRecorder's file: ${track.frames.length} frames of ${out.draws} draws, ffprobe ${packets.length} packets, codec ${track.codec}`);
  assert.ok(!out.capped, `the recording reached its cap of 20 seconds at ${out.draws} draws and ${track.frames.length} frames`);
  assert.equal(track.codec, 'vp8');
  assert.ok(track.frames.length >= 5, `${track.frames.length} frames`);
  assert.equal(track.frames.length, packets.length);
  track.frames.forEach((f, i) => {
    assert.ok(Math.abs(f.time - packets[i].time) < 1e-6, `frame ${i}: ${f.time}, ffprobe ${packets[i].time}`);
    assert.equal(f.key, packets[i].key, `frame ${i}: key`);
    assert.equal(f.size, packets[i].size, `frame ${i}: size`);
  });
});

/**
 * An init script (WB-57): `flush` never settles and is counted (`window.flushCalls`), and every `VideoDecoder` made is counted
 * (`window.decodersMade`), as is every one closed (`window.decodersClosed`, through a wrapper of `close`), with the time of the
 * last close (`window.lastClose`, `performance.now()`).
 */
function lookHangs() {
  window.flushCalls = 0;
  window.decodersMade = 0;
  window.decodersClosed = 0;
  window.lastClose = null;
  VideoDecoder.prototype.flush = function flush() { window.flushCalls += 1; return new Promise(() => {}); };
  const Original = VideoDecoder;
  window.VideoDecoder = class extends Original {
    constructor(init) { super(init); window.decodersMade += 1; }

    close() {
      if (this.state !== 'closed') { window.decodersClosed += 1; window.lastClose = performance.now(); }
      return super.close();
    }
  };
}

/**
 * An untagged H.264 clip of one frame, made as check 3's `untagged-120.mp4` is (WB-57): the look feeds its one frame and must
 * call flush for it. [A clip of 6 frames with no B-frames gave its first frame out before the feed ended, with no flush.]
 */
const untaggedOne = () => pattern('untagged-one.mp4', '160x120', 1 / 24, ['-frames:v', '1']);

pageTest('WB-57 check 1: the look at an untagged clip whose decoder\'s flush never settles ends within QUIET plus LOOK_WAIT plus 3 seconds, without a second try, and the save is played whole', async (page) => {
  const bytes = untaggedOne();
  await page.evaluate(() => { window.saveStart = performance.now(); });
  const saved = await saveIn(page, bytes, { name: 'untagged-one.mp4', width: 160, height: 120, duration: 1 / 24, profile: example, intensity: 0, keep: true });
  const counts = await page.evaluate(() => ({ flushes: window.flushCalls, made: window.decodersMade, closed: window.decodersClosed, look: window.lastClose - window.saveStart }));
  console.log(`# a flush that never settles: ${counts.flushes} flush calls, ${counts.made} decoders made, ${counts.closed} closed; the look ended ${(counts.look / 1000).toFixed(2)} seconds after the save began; the save took ${(saved.took / 1000).toFixed(1)} seconds, ${saved.reader}`);
  assert.equal(saved.error, null, saved.error);
  assert.ok(counts.flushes >= 1, 'the look called flush');
  assert.ok(counts.look < 18000, `the look ended ${counts.look} ms after the save began`);
  assert.equal(counts.made, 1, 'one decoder was made: no second try after the hang, and no main decoder');
  assert.equal(counts.closed, counts.made, 'every decoder made was closed');
  assert.equal(saved.reader, 'played', 'the save is played');
  assert.equal(saved.count, 1, `${saved.count} frames`);
  const file = path.join(folder, 'untagged-one-saved.webm');
  fs.writeFileSync(file, saved.bytes);
  assert.equal(decodeWebm(ffmpeg, file, path.join(folder, 'untagged-one-saved')).count, 1, 'the file has the clip\'s one frame');
  frameTimes(ffmpeg, file).forEach((t, i) => assert.ok(Math.abs(t - msOf(i)) <= 0.0015, `the file's frame ${i} is at ${t}, not ${msOf(i)}`));
}, { init: lookHangs, timeout: 60000 });

pageTest('WB-57 check 2: Stop at 3 seconds during the look at an untagged clip whose flush never settles ends the save at once with Stopped, and every decoder made is closed', async (page) => {
  const bytes = untaggedOne();
  const stopped = await saveIn(page, bytes, { name: 'untagged-one.mp4', width: 160, height: 120, duration: 1 / 24, profile: example, intensity: 0, stopAfter: 3000 });
  const counts = await page.evaluate(() => ({ flushes: window.flushCalls, made: window.decodersMade, closed: window.decodersClosed }));
  console.log(`# Stop during the look: the save ended ${stopped.stopped?.toFixed(0)} ms after Stop (${stopped.name}: ${stopped.error}); ${counts.flushes} flush calls, ${counts.made} decoders made, ${counts.closed} closed`);
  assert.equal(stopped.name, 'Stopped', `the save ends stopped: ${stopped.error}`);
  assert.ok(stopped.stopped < 2000, `the save ended ${stopped.stopped} ms after Stop`);
  assert.ok(counts.flushes >= 1, 'Stop came while the look\'s flush hung');
  assert.ok(counts.made >= 1, 'a decoder was made');
  assert.equal(counts.closed, counts.made, 'every decoder made was closed');
}, { init: lookHangs, timeout: 60000 });
