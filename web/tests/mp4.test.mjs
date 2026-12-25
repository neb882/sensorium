// WB-72: the page's own MP4 writer (lib/mp4.js), in node, held to ffmpeg. ffmpeg makes H.264 and AAC from its own test pattern and
// tones (synthetic, no people); the same compressed pictures and packets then go through the writer, and what ffmpeg reads back is
// compared with what it reads from its own file of them. Proved here: every frame is the same picture at the same time, with and
// without B frames, and neither ffprobe nor ffmpeg has a word to say; a file cut off at a third gives its first frames, since the
// index stands first; tones start where they should, and sound that ends early says so; a video whose first frame stands 7 ms in
// keeps every frame, the first from 0 and the others at their own times; the page's own reader (lib/demux.js) reads the file with its
// colour; parameter sets and delimiters are taken out of the frames; the same calls give the same bytes; and what cannot be written
// is refused in words. docs/reports/WB-72.md lists what was broken to prove it. No browser.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { tempFolder } from './support.mjs';
import { run } from './decodetools.mjs';
import { Mp4Writer, AAC_DELAY, AAC_FRAME, aacConfig, nalUnits } from '../lib/mp4.js';
import { readContainer } from '../lib/demux.js';

const RATE = 48000;
const COLOUR = { matrix: 'smpte170m', primaries: 'bt709', transfer: 'iec61966-2-1', fullRange: false }; // `COLOUR` of lib/save-video.js, which needs a browser
const FFMPEG_DELAY = 1024; // the samples ffmpeg's AAC encoder puts before the sound

let folder;
before(() => { folder = tempFolder('mp4'); });
after(() => { if (folder) fs.rmSync(folder, { recursive: true, force: true }); });

/** What ffmpeg writes to its output, as bytes (`run` gives text). */
function raw(args) {
  const done = spawnSync('ffmpeg', ['-v', 'error', '-nostdin', ...args], { maxBuffer: 1 << 28 });
  if (done.status !== 0) throw new Error(`ffmpeg ${args.join(' ')} failed: ${done.stderr}`);
  return done.stdout;
}

/** Six tones of 0.2 seconds, each a whole number of cycles and none faded, that start at 0.5, 1.5 and so on to 5.5 seconds. */
const TONES = "aevalsrc='0.5*sin(2*PI*1000*t)*between(mod(t,1),0.5,0.7)':s=48000:c=mono:d=6";

/** ffmpeg's own file: `seconds` of its test pattern with AAC tones beside it. `x264` are the encoder's settings. */
function own(name, { rate, seconds, x264 }) {
  const file = path.join(folder, `${name}-own.mp4`);
  run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=size=160x120:rate=${rate}`, '-f', 'lavfi', '-i', TONES, '-t', String(seconds),
    '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-g', String(rate * 2), ...x264, '-c:a', 'aac', '-b:a', '128k', file]);
  return file;
}

/** The compressed frames of a track of ffmpeg's file, as ffprobe places them: { data, time (seconds), key, end (the byte after it) }, in the order they are stored. */
function packetsOf(file, track) {
  const bytes = fs.readFileSync(file);
  const { packets } = JSON.parse(run('ffprobe', ['-v', 'error', '-select_streams', track, '-show_entries', 'packet=pts_time,size,pos,flags', '-of', 'json', file]));
  return packets.map((p) => ({ data: bytes.subarray(Number(p.pos), Number(p.pos) + Number(p.size)), time: Number(p.pts_time), key: p.flags.includes('K'), end: Number(p.pos) + Number(p.size) }));
}

const CODE = Buffer.from([0, 0, 0, 1]);

/** The pictures of ffmpeg's file as an encoder asked for start codes gives them: the parameter sets before each key frame, and a delimiter. */
function pictures(file) {
  const stream = raw(['-i', file, '-map', '0:v', '-c', 'copy', '-bsf:v', 'h264_mp4toannexb', '-f', 'h264', '-']);
  const sets = nalUnits(stream).filter((unit) => [7, 8].includes(unit[0] & 31)).slice(0, 2);
  assert.deepEqual(sets.map((unit) => unit[0] & 31), [7, 8]);
  return packetsOf(file, 'v').map(({ data, time, key }) => {
    const parts = [CODE, Buffer.from([9, 0xf0])];
    if (key) for (const set of sets) parts.push(CODE, set);
    for (let at = 0; at < data.length;) {
      const size = data.readUInt32BE(at);
      parts.push(CODE, data.subarray(at + 4, at + 4 + size));
      at += 4 + size;
    }
    return { data: new Uint8Array(Buffer.concat(parts)), time, key };
  });
}

/** Writes pictures and packets through the page's writer, and gives the file's path. `delay` null leaves the writer its own guess. */
async function write(name, frames, packets, seconds, delay = FFMPEG_DELAY) {
  const writer = new Mp4Writer({ video: { width: 160, height: 120, colour: COLOUR }, audio: packets && { sampleRate: RATE, channels: 1, bitrate: 128000, ...(delay === null ? {} : { delay }) } });
  for (const { data, time, key } of frames) writer.addVideo(data, Math.round(time * 1e6), key);
  for (const { data } of packets ?? []) writer.addAudio(data);
  const blob = writer.finish(seconds);
  assert.equal(blob.type, 'video/mp4');
  const file = path.join(folder, `${name}.mp4`);
  fs.writeFileSync(file, Buffer.from(await blob.arrayBuffer()));
  return file;
}

/**
 * Every frame ffmpeg decodes: its time in seconds and a sum of its pixels, read from its output, where nothing else is written. One thread:
 * [with more, the decoder of a file cut off dropped whole pictures before the cut in some runs on a loaded machine (round 2 of WB-72).]
 */
function decoded(file) {
  const said = spawnSync('ffmpeg', ['-v', 'quiet', '-nostdin', '-threads', '1', '-i', file, '-map', '0:v', '-fps_mode', 'passthrough', '-enc_time_base', '-1', '-f', 'framemd5', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 }).stdout;
  const [, over, under] = said.match(/^#tb 0: (\d+)\/(\d+)$/m);
  return said.split('\n').filter((line) => /^0,/.test(line)).map((line) => {
    const [, , pts, , , sum] = line.split(',').map((part) => part.trim());
    return { time: (Number(pts) * Number(over)) / Number(under), sum };
  });
}

/** The box at `path` (names from the outermost in, a number for which of that name among its brothers), as { start, end } of what it holds. */
function find(bytes, ...path) {
  let [start, end] = [0, bytes.length];
  for (const step of path) {
    const [name, which = 0] = [].concat(step);
    let left = which;
    let at = start;
    for (;; at += bytes.readUInt32BE(at)) {
      assert.ok(at < end, `no box ${name}`);
      if (bytes.toString('latin1', at + 4, at + 8) === name && left-- === 0) break;
    }
    [start, end] = [at + 8, at + bytes.readUInt32BE(at)];
  }
  return { start, end };
}
const STBL = ['mdia', 'minf', 'stbl'];

/** What ffprobe and ffmpeg warn of in a file, read whole: nothing, for a file that is right. */
function warnings(file) {
  const probe = spawnSync('ffprobe', ['-v', 'warning', '-show_streams', '-show_format', '-show_packets', file], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const read = spawnSync('ffmpeg', ['-v', 'warning', '-nostdin', '-i', file, '-fps_mode', 'passthrough', '-f', 'null', '-'], { encoding: 'utf8' });
  return `${probe.stderr}${read.stderr}`;
}

/** The sound as ffmpeg decodes it, 32-bit floats of one channel. */
function soundOf(file) {
  const bytes = raw(['-i', file, '-map', '0:a', '-ac', '1', '-f', 'f32le', '-']);
  return new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
}

/** The boxes of a file in order, as [name, size]. */
function boxes(bytes) {
  const out = [];
  for (let at = 0; at < bytes.length; at += bytes.readUInt32BE(at)) out.push([bytes.toString('latin1', at + 4, at + 8), bytes.readUInt32BE(at)]);
  return out;
}

for (const { name, words, rate, x264 } of [
  { name: 'plain', words: 'with no B frames', rate: 24, x264: ['-bf', '0'] },
  { name: 'reordered', words: 'with B frames, stored in another order than they are shown in', rate: 30, x264: ['-bf', '3'] },
]) {
  test(`H.264 ${words}, and AAC beside it: every frame is the same picture at the same time as in ffmpeg's own file, nothing is warned of, and a third of the file gives its first frames`, async () => {
    const theirs = own(name, { rate, seconds: 6, x264 });
    const frames = pictures(theirs);
    const order = frames.map((f) => f.time);
    assert.equal(order.some((t, i) => i && t < order[i - 1]), name === 'reordered', 'the stream is the kind this test is of');
    const mine = await write(name, frames, packetsOf(theirs, 'a'), 6);
    const [a, b] = [decoded(theirs), decoded(mine)];
    assert.equal(a.length, 6 * rate);
    assert.equal(b.length, a.length, `${b.length} of ${a.length} frames`);
    a.forEach((frame, i) => {
      assert.equal(b[i].sum, frame.sum, `frame ${i} is another picture`);
      assert.ok(Math.abs(b[i].time - frame.time) < 1e-4, `frame ${i} is at ${b[i].time} and not at ${frame.time}`);
    });
    assert.equal(warnings(mine), '');

    const bytes = fs.readFileSync(mine);
    assert.deepEqual(boxes(bytes).map(([box]) => box), ['ftyp', 'moov', 'mdat'], 'the index stands before the frames');
    const cut = path.join(folder, `${name}-third.mp4`);
    const third = Math.floor(bytes.length / 3);
    fs.writeFileSync(cut, bytes.subarray(0, third));
    const first = decoded(cut);
    console.log(`# ${name}: ${b.length} of ${a.length} frames, and ${first.length} of the first third of its bytes`);
    assert.ok(first.length >= a.length / 5, `${first.length} frames of a third of the file`);
    // Every picture whose bytes are all there is right. The one the cut goes through is a picture in part, and with B frames so are those
    // made from it, which are shown before it: they are stored after it, so none of them is whole.
    const whole = packetsOf(mine, 'v').filter(({ end }) => end <= third);
    assert.ok(whole.length >= a.length / 5);
    for (const { time } of whole) {
      const [there, right] = [first, a].map((list) => list.find((frame) => Math.abs(frame.time - time) < 1e-3));
      assert.equal(there?.sum, right.sum, `the frame at ${time} of the file cut off`);
    }
  });
}

test('tones that start at 0.5, 1.5 and on to 5.5 seconds start there within a millisecond, and with no delay given the edit leaves out 2,048 samples', async () => {
  const theirs = own('tones', { rate: 24, seconds: 6, x264: ['-bf', '0'] });
  const frames = pictures(theirs);
  const packets = packetsOf(theirs, 'a');
  const starts = (file) => {
    const x = soundOf(file);
    return Array.from({ length: 6 }, (_, n) => {
      const from = Math.round((n + 0.3) * RATE);
      return (from + x.subarray(from).findIndex((v) => Math.abs(v) > 0.1)) / RATE;
    });
  };
  const got = starts(await write('tones', frames, packets, 6));
  console.log(`# the tones start at ${got.map((t) => t.toFixed(4)).join(', ')}`);
  got.forEach((t, n) => assert.ok(Math.abs(t - (n + 0.5)) <= 0.001, `tone ${n} starts at ${t}`));
  assert.equal(AAC_DELAY, 2048);
  const guessed = starts(await write('tones-guessed', frames, packets, 6, null));
  guessed.forEach((t, n) => assert.ok(Math.abs(t - (n + 0.5 - (AAC_DELAY - FFMPEG_DELAY) / RATE)) <= 0.001, `with the guessed delay tone ${n} starts at ${t}`));
});

test('sound that ends before the picture does: the file says how long it is, and nothing is warned of', async () => {
  const theirs = own('short', { rate: 24, seconds: 6, x264: ['-bf', '0'] });
  const packets = packetsOf(theirs, 'a').slice(0, 95);
  const file = await write('short-sound', pictures(theirs), packets, 6);
  const { streams } = JSON.parse(run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,duration', '-of', 'json', file]));
  assert.equal(Number(streams.find((s) => s.codec_type === 'video').duration), 6);
  assert.ok(Math.abs(soundOf(file).length / RATE - (95 * AAC_FRAME - FFMPEG_DELAY) / RATE) < 0.001, 'the sound is as long as its packets');
  // The edit of the sound's track is no longer than the sound: the second `elst` of the index.
  const bytes = fs.readFileSync(file);
  const at = bytes.indexOf('elst', bytes.indexOf('elst') + 4);
  assert.equal(bytes.readUInt32BE(at + 12), Math.round(((95 * AAC_FRAME - FFMPEG_DELAY) * 90000) / RATE));
  assert.equal(warnings(file), '');
});

test('a video of 48 frames whose first stands 7 milliseconds in keeps all 48: the first from 0, the others at their own times', async () => {
  const frames = pictures(own('late', { rate: 24, seconds: 2, x264: ['-bf', '0'] })).map((f) => ({ ...f, time: f.time + 0.007 }));
  const file = await write('late', frames, null, 2.007);
  const got = decoded(file);
  assert.equal(got.length, 48);
  assert.equal(got[0].time, 0);
  got.slice(1).forEach((frame, i) => assert.ok(Math.abs(frame.time - frames[i + 1].time) < 1e-4, `frame ${i + 1} is at ${frame.time}`));
  assert.equal(warnings(file), '');
});

test('the page\'s own reader reads the file back: its frames and times, H.264, its size, and BT.601 at limited range', async () => {
  const theirs = own('read', { rate: 24, seconds: 2, x264: ['-bf', '2'] });
  const frames = pictures(theirs);
  const track = await readContainer(new Blob([fs.readFileSync(await write('read', frames, packetsOf(theirs, 'a'), 2))]));
  assert.match(track.codec, /^avc1\.64/);
  assert.deepEqual([track.width ?? track.codedWidth, track.height ?? track.codedHeight], [160, 120]);
  assert.deepEqual(track.frames.map((f) => f.key), frames.map((f) => f.key));
  track.frames.forEach((f, i) => {
    assert.equal(f.outside, false);
    assert.ok(Math.abs(f.time - frames[i].time) < 1e-4, `frame ${i} at ${f.time} and not ${frames[i].time}`);
  });
  assert.equal(track.colour.matrix, 'smpte170m');
  assert.equal(track.colour.fullRange, false);
});

test('parameter sets and delimiters are taken out of the frames, a set that differs stays with all beside it and after it, start codes of three and four bytes are read, and the same calls give the same bytes', async () => {
  const sps = [0x67, 0x64, 0x00, 0x2a, 0xac];
  const pps = [0x68, 0xee, 0x3c];
  const other = [0x68, 0xee, 0x3d];
  const picture = [0x65, 0x88, 0, 0, 3, 0, 0x80];
  const stream = Uint8Array.from([0, 0, 0, 1, 9, 0xf0, 0, 0, 0, 1, ...sps, 0, 0, 1, ...pps, 0, 0, 1, ...picture]);
  assert.deepEqual(nalUnits(stream).map((u) => [...u]), [[9, 0xf0], sps, pps, picture]);
  const make = () => {
    const writer = new Mp4Writer({ video: { width: 160, height: 120, colour: COLOUR } });
    writer.addVideo(stream, 0, true);
    writer.addVideo(Uint8Array.from([0, 0, 1, ...sps, 0, 0, 1, ...other, 0, 0, 1, ...picture]), 41667, true);
    return writer.finish(2 / 24);
  };
  const bytes = Buffer.from(await make().arrayBuffer());
  const body = bytes.subarray(bytes.indexOf('mdat') + 4);
  const sized = (unit) => [0, 0, 0, unit.length, ...unit];
  assert.deepEqual([...body], [...sized(picture), ...sized(sps), ...sized(other), ...sized(picture)]);
  assert.equal(bytes.indexOf(Buffer.from([...sps, 1, 0, pps.length, ...pps])) > 0, true, 'the sets stand in `avcC`');
  assert.deepEqual(Buffer.from(await make().arrayBuffer()), bytes);
  assert.deepEqual([...aacConfig(48000, 2)], [0x11, 0x90]);
  assert.deepEqual([...aacConfig(48000, 1)], [0x11, 0x88]);
});

test('the bytes of the index: the sound at full volume, `mdat` as long as it says, the two tracks in turns of half a second, each edit no longer than the movie', async () => {
  const theirs = own('index', { rate: 24, seconds: 6, x264: ['-bf', '0'] });
  const file = await write('index', pictures(theirs), packetsOf(theirs, 'a'), 5); // the sound goes on past the end of the movie
  const bytes = fs.readFileSync(file);
  const volume = (which) => bytes.readUInt16BE(find(bytes, 'moov', ['trak', which], 'tkhd').start + 36);
  assert.deepEqual([volume(0), volume(1)], [0, 0x100], 'the picture has no volume and the sound a whole one');
  const all = boxes(bytes);
  assert.equal(all.reduce((sum, [, size]) => sum + size, 0), bytes.length, 'the boxes fill the file');
  const places = (which) => {
    const { start } = find(bytes, 'moov', ['trak', which], ...STBL, 'stco');
    return Array.from({ length: bytes.readUInt32BE(start + 4) }, (_, i) => bytes.readUInt32BE(start + 8 + 4 * i));
  };
  const [picture, sound] = [places(0), places(1)];
  assert.ok(picture.length >= 9 && sound.length >= 9, `${picture.length} and ${sound.length} runs`);
  const { start: from } = find(bytes, 'mdat');
  assert.equal(Math.min(...picture, ...sound), from, 'the frames begin where `mdat` does');
  const order = [...picture.map((at) => ({ at, track: 0 })), ...sound.map((at) => ({ at, track: 1 }))].sort((a, b) => a.at - b.at).map(({ track }) => track);
  order.slice(2).forEach((track, i) => assert.ok(!(track === order[i] && track === order[i + 1]), `three runs of one track together: ${order.join('')}`));
  const movie = bytes.readUInt32BE(find(bytes, 'moov', 'mvhd').start + 16);
  assert.equal(movie, 5 * 90000);
  for (const which of [0, 1]) assert.ok(bytes.readUInt32BE(find(bytes, 'moov', ['trak', which], 'edts', 'elst').start + 8) <= movie, `the edit of track ${which} ends with the movie`);
});

test('`avcC` holds every parameter set of the first key frame, each once, and the four bytes a High profile adds; a Baseline one has none', async () => {
  const record = async (...sets) => {
    const writer = new Mp4Writer({ video: { width: 160, height: 120, colour: COLOUR } });
    writer.addVideo(Uint8Array.from([...sets, [0x65, 0x88, 0x80]].flatMap((unit) => [0, 0, 1, ...unit])), 0, true);
    const bytes = Buffer.from(await writer.finish(1 / 24).arrayBuffer());
    const at = bytes.indexOf('avcC');
    const body = bytes.subarray(bytes.indexOf('mdat') + 4);
    assert.deepEqual([...body], [0, 0, 0, 3, 0x65, 0x88, 0x80], 'and none of them stays in the frame');
    return [...bytes.subarray(at + 4, at - 4 + bytes.readUInt32BE(at - 4))];
  };
  const [sps, second, pps, other] = [[0x67, 0x64, 0x00, 0x2a, 0xac], [0x67, 0x64, 0x00, 0x2a, 0xad], [0x68, 0xee, 0x3c], [0x68, 0xee, 0x3d]];
  assert.deepEqual(await record(sps, second, pps, other, sps, pps), [1, 0x64, 0, 0x2a, 0xff, 0xe2, 0, 5, ...sps, 0, 5, ...second, 2, 0, 3, ...pps, 0, 3, ...other, 0xfd, 0xf8, 0xf8, 0]);
  const base = [0x67, 0x42, 0xe0, 0x2a, 0xac];
  assert.deepEqual(await record(base, pps), [1, 0x42, 0xe0, 0x2a, 0xff, 0xe1, 0, 5, ...base, 1, 0, 3, ...pps]);
});

test('a stream whose parameter sets go from A to B and back to A keeps B and the second A in its frames, so every frame decodes as it should', async () => {
  const make = (name, size) => pictures(own(`${name}-aba`, { rate: 24, seconds: 1, x264: ['-bf', '0', '-crf', '20', ...size] }));
  const [a, b] = [make('a', ['-coder', '1']), make('b', ['-coder', '0'])]; // another way of packing the numbers, told by the sets alone
  const frames = [...a, ...b, ...a].map((frame, i) => ({ ...frame, time: i / 24 }));
  const kinds = (frame) => nalUnits(frame.data).map((unit) => Buffer.from(unit).toString('hex')).filter((unit) => ['7', '8'].includes(unit[1]));
  assert.notDeepEqual(kinds(a[0]), kinds(b[0]), 'the sets differ');
  const got = decoded(await write('aba', frames, null, 3));
  const alone = [a, b, a].map((list, i) => write(`aba-${i}`, list, null, 1).then(decoded));
  assert.deepEqual(got.map(({ sum }) => sum), (await Promise.all(alone)).flat().map(({ sum }) => sum));
});

test('what cannot be written is refused in words: a first picture with no parameter sets, no picture at all, and a file over 4 GB', () => {
  const video = { width: 160, height: 120, colour: COLOUR };
  assert.throws(() => new Mp4Writer({ video }).addVideo(Uint8Array.from([0, 0, 1, 0x65, 0x88]), 0, true), /no parameter sets/);
  assert.throws(() => new Mp4Writer({ video }).finish(1), /no picture/);
  const writer = new Mp4Writer({ video });
  writer.addVideo(Uint8Array.from([0, 0, 1, 0x67, 0x64, 0, 0x2a, 0, 0, 1, 0x68, 0xee, 0, 0, 1, 0x65, 0x88]), 0, true);
  writer.pictures[0].size = 2 ** 32; // a picture that large cannot be held here
  assert.throws(() => writer.finish(1), /over 4 GB.*smaller size/);
});
