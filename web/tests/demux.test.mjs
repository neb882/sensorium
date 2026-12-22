// WB-55: the reader of a video file's container (lib/demux.js), held to ffprobe. Each clip is made here by ffmpeg from its own
// test pattern (synthetic, no people), and the frames the reader lists are compared with the packets ffprobe lists for the
// track: their times, key flags, sizes and places in the file, and the durations of the evenly spaced clips. No browser.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken so that `ctts`
// is not applied, the B-frame MP4's first frame is at -0.083 against ffprobe's 0; broken so that a Cluster of
// unknown size does not end at the next Cluster, the file of unknown sizes is refused; broken so that the times are
// moved to 0 with no edit list, `no-edit.mp4, frame 0: time 0, ffprobe 0.083333`; broken so that `ctts` is read
// unsigned, `negative-cts.mp4, frame 0: decode time 0, ffprobe -0.041667`.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { tempFolder } from './support.mjs';
import { run, hasEncoder, probePackets } from './decodetools.mjs';
import { readContainer, Unreadable } from '../lib/demux.js';

let folder;
before(() => { folder = tempFolder('demux'); });
after(() => { if (folder) fs.rmSync(folder, { recursive: true, force: true }); });

const PATTERN = ['-f', 'lavfi', '-i', 'testsrc2=size=160x120:rate=24', '-t', '2', '-pix_fmt', 'yuv420p'];
const UNEVEN = ['-f', 'lavfi', '-i', 'testsrc2=size=160x120:rate=50', '-t', '2', '-vf', "select='eq(mod(n\\,5)\\,0)+eq(mod(n\\,5)\\,2)'", '-fps_mode', 'passthrough', '-pix_fmt', 'yuv420p'];

/** Makes `name` in the test's folder with ffmpeg's `args` (output last) and gives its path. */
function make(name, args) {
  const file = path.join(folder, name);
  run('ffmpeg', ['-v', 'error', '-y', ...args, file]);
  return file;
}

/** The reader's track of `file`. */
const read = (file) => readContainer(new Blob([fs.readFileSync(file)]));

/**
 * Holds the reader's frames of `file` to ffprobe's packets: as many, in the same order, each at its time (and decode time for
 * an MP4), with its key flag, its flag outside the edit (ffprobe's D), its size and its place (ffprobe's `pos`: the frame's
 * first byte in an MP4, and in Matroska the block's first byte, 4 before the frame's for a track numbered under 128), and,
 * where `durations` is true, its duration (in Matroska ffprobe gives whole milliseconds, so within one).
 */
function sameAsProbe(file, track, { durations = true } = {}) {
  const packets = probePackets(file);
  const matroska = track.container === 'matroska';
  assert.equal(track.frames.length, packets.length, `${path.basename(file)}: ${track.frames.length} frames, ffprobe ${packets.length} packets`);
  track.frames.forEach((frame, i) => {
    const p = packets[i];
    const where = `${path.basename(file)}, frame ${i}`;
    assert.ok(Math.abs(frame.time - p.time) < 1e-6, `${where}: time ${frame.time}, ffprobe ${p.time}`);
    if (!matroska) assert.ok(Math.abs(frame.decode - p.decode) < 1e-6, `${where}: decode time ${frame.decode}, ffprobe ${p.decode}`);
    assert.equal(frame.key, p.key, `${where}: key ${frame.key}, ffprobe ${p.key}`);
    assert.equal(frame.outside, p.discard, `${where}: outside the edit ${frame.outside}, ffprobe's D ${p.discard}`);
    assert.equal(frame.size, p.size, `${where}: size`);
    assert.equal(matroska ? frame.offset - 4 : frame.offset, p.pos, `${where}: place in the file`);
    if (durations) assert.ok(Math.abs(frame.duration - p.duration) < (matroska ? 0.001 : 1e-6), `${where}: duration ${frame.duration}, ffprobe ${p.duration}`);
  });
}

/** Holds each frame's duration to the time to the next frame in presentation order (all but the last). */
function timeToNext(track, name) {
  const shown = track.frames.filter((f) => !f.outside).sort((a, b) => a.time - b.time);
  for (let i = 0; i + 1 < shown.length; i++) {
    const step = shown[i + 1].time - shown[i].time;
    assert.ok(Math.abs(shown[i].duration - step) < 1e-6, `${name}, frame at ${shown[i].time}: duration ${shown[i].duration}, time to the next ${step}`);
  }
  const steps = new Set(shown.slice(1).map((f, i) => (f.time - shown[i].time).toFixed(3)));
  assert.deepEqual([...steps].sort(), ['0.040', '0.060'], `${name}: the frames are 0.04 and 0.06 seconds apart in turn`);
}

test('an MP4 and an MOV of H.264 with B-frames (-bf 2, -profile:v high -level 3.1): the frames, decode times and edit as ffprobe has them, the codec string avc1.64001F with its avcC', async () => {
  const mp4 = make('h264.mp4', [...PATTERN, '-c:v', 'libx264', '-bf', '2', '-profile:v', 'high', '-level', '3.1']);
  const mov = make('h264.mov', ['-i', mp4, '-c', 'copy']);
  for (const file of [mp4, mov]) {
    const track = await read(file);
    assert.equal(track.codec, 'avc1.64001F');
    assert.equal(track.description[0], 1, 'the description is the avcC record');
    assert.deepEqual([track.codedWidth, track.codedHeight, track.rotation, track.flip], [160, 120, 0, false]);
    sameAsProbe(file, track);
    // B-frames: the decode order is not the presentation order, and the first frame is presented at 0.
    assert.ok(track.frames.some((f, i) => i > 0 && f.time < track.frames[i - 1].time), 'some frame is presented before the one decoded before it');
    assert.equal(Math.min(...track.frames.map((f) => f.time)), 0);
  }
});

test('an MP4 of VP9 (its vpcC: vp09.00.10.08) and an MP4 of AV1 where this ffmpeg has an AV1 encoder (av01.0.00M.08, from its av1C)', async () => {
  const vp9 = make('vp9.mp4', [...PATTERN, '-c:v', 'libvpx-vp9']);
  const track = await read(vp9);
  assert.equal(track.codec, 'vp09.00.10.08');
  sameAsProbe(vp9, track);
  const encoder = ['libaom-av1', 'libsvtav1'].find(hasEncoder);
  console.log(`# AV1 encoder of this ffmpeg: ${encoder ?? 'none'}`);
  if (!encoder) return;
  const av1 = make('av1.mp4', [...PATTERN, '-c:v', encoder, ...(encoder === 'libaom-av1' ? ['-cpu-used', '8'] : [])]);
  const t = await read(av1);
  assert.equal(t.codec, 'av01.0.00M.08');
  sameAsProbe(av1, t);
});

test('a WebM of VP8 (vp8), a WebM of VP9 with no CodecPrivate (vp09.00.10.08, from its first key frame), an MKV of H.264 with B-frames, and a WebM whose Segment has no size (-live 1)', async () => {
  const cases = [
    ['vp8.webm', ['-c:v', 'libvpx'], 'vp8'],
    ['vp9.webm', ['-c:v', 'libvpx-vp9'], 'vp09.00.10.08'],
    ['h264.mkv', ['-c:v', 'libx264', '-bf', '2', '-profile:v', 'high', '-level', '3.1'], 'avc1.64001F'],
    ['live.webm', ['-c:v', 'libvpx', '-live', '1', '-f', 'webm'], 'vp8'],
  ];
  for (const [name, args, codec] of cases) {
    const file = make(name, [...PATTERN, ...args]);
    const track = await read(file);
    assert.equal(track.codec, codec, name);
    assert.equal(track.container, 'matroska');
    sameAsProbe(file, track);
  }
});

/**
 * The bytes of a WebM file whose Clusters (children of a Segment of unknown size, as ffmpeg's `-live 1` writes it) are each
 * written again with a size of unknown length, as a MediaRecorder that cannot seek back writes them.
 */
function unknownClusters(bytes) {
  const vint = (at) => { let length = 1; while (!(bytes[at] & (0x80 >> (length - 1)))) length++; let value = bytes[at] & (0xff >> length); for (let i = 1; i < length; i++) value = value * 256 + bytes[at + i]; return { value, length }; };
  const segment = bytes.indexOf(Buffer.from([0x18, 0x53, 0x80, 0x67]));
  const start = segment + 4 + vint(segment + 4).length;
  const parts = [bytes.subarray(0, start)];
  let clusters = 0;
  for (let at = start; at < bytes.length;) {
    const idLength = vint(at).length;
    const size = vint(at + idLength);
    const end = at + idLength + size.length + size.value;
    if (bytes.readUInt32BE(at) === 0x1f43b675) {
      parts.push(bytes.subarray(at, at + 4), Buffer.from([0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff]), bytes.subarray(at + 4 + size.length, end));
      clusters += 1;
    } else parts.push(bytes.subarray(at, end));
    at = end;
  }
  return { bytes: Buffer.concat(parts), clusters };
}

test('a WebM whose Segment and Clusters have unknown sizes, with no Cues: every frame as ffprobe reads it', async () => {
  const live = make('live-source.webm', [...PATTERN, '-c:v', 'libvpx', '-live', '1', '-g', '12', '-f', 'webm']);
  const { bytes, clusters } = unknownClusters(fs.readFileSync(live));
  assert.ok(clusters >= 2, `${clusters} Clusters`);
  const file = path.join(folder, 'unknown-clusters.webm');
  fs.writeFileSync(file, bytes);
  const track = await read(file);
  assert.equal(track.frames.length, 48);
  sameAsProbe(file, track);
});

test('round 2: an MP4 of H.264 with B-frames and no edit list (-use_editlist 0) keeps its times, its first frame at 0.083 as ffprobe has it; one with negative composition offsets (-movflags negative_cts_offsets, a signed ctts) as ffprobe has it', async () => {
  const plain = make('no-edit.mp4', [...PATTERN, '-c:v', 'libx264', '-bf', '2', '-use_editlist', '0']);
  const track = await read(plain);
  sameAsProbe(plain, track);
  assert.equal(track.frames.length, 48);
  assert.ok(Math.abs(Math.min(...track.frames.map((f) => f.time)) - 2 / 24) < 1e-6, 'the first frame is at 0.0833, not moved to 0');
  const negative = make('negative-cts.mp4', [...PATTERN, '-c:v', 'libx264', '-bf', '2', '-movflags', 'negative_cts_offsets']);
  const bytes = fs.readFileSync(negative);
  assert.equal(bytes[bytes.indexOf('ctts') + 4], 1, 'the ctts box is of version 1');
  const t = await read(negative);
  sameAsProbe(negative, t);
});

test('an MP4 cut with -ss 0.35 -c copy: its edit list leaves frames before the cut, which are outside it as ffprobe\'s D says, and the first frame inside is at 0', async () => {
  const long = make('long.mp4', [...PATTERN, '-c:v', 'libx264', '-bf', '2']);
  const cut = make('cut.mp4', ['-ss', '0.35', '-i', long, '-c', 'copy']);
  const track = await read(cut);
  sameAsProbe(cut, track);
  const outside = track.frames.filter((f) => f.outside);
  assert.ok(outside.length >= 5, `${outside.length} frames before the cut`);
  assert.equal(Math.min(...track.frames.filter((f) => !f.outside).map((f) => f.time)), 0);
});

test('an MP4 of VP9 turned with -display_rotation 90 before -i and -c copy: rotation 90, coded 160 by 80', async () => {
  const flat = make('flat.mp4', ['-f', 'lavfi', '-i', 'testsrc2=size=160x80:rate=24', '-t', '0.5', '-pix_fmt', 'yuv420p', '-c:v', 'libvpx-vp9']);
  const turned = make('turned.mp4', ['-display_rotation', '90', '-i', flat, '-c', 'copy']);
  const track = await read(turned);
  assert.deepEqual([track.rotation, track.flip, track.codedWidth, track.codedHeight], [90, false, 160, 80]);
  sameAsProbe(turned, track);
  assert.equal((await read(flat)).rotation, 0);
});

test('frames 0.04 and 0.06 seconds apart in turn, in an MP4 of H.264 and in a WebM with no DefaultDuration: each frame lasts until the next', async () => {
  const mp4 = make('uneven.mp4', [...UNEVEN, '-c:v', 'libx264', '-bf', '0']);
  const track = await read(mp4);
  sameAsProbe(mp4, track);
  timeToNext(track, 'uneven.mp4');
  // ffmpeg writes a DefaultDuration of 0.02 (the source's 50 a second) into the WebM: it is made a Void element of the same
  // length here, so that each frame has no duration of its own, as in a file a MediaRecorder writes.
  const webm = make('uneven.webm', [...UNEVEN, '-c:v', 'libvpx-vp9']);
  const bytes = fs.readFileSync(webm);
  const at = bytes.indexOf(Buffer.from([0x23, 0xe3, 0x83]));
  assert.ok(at > 0, 'the WebM has a DefaultDuration');
  const length = 3 + 1 + (bytes[at + 3] & 0x7f);
  bytes[at] = 0xec; // Void
  bytes[at + 1] = 0x80 | (length - 2); // its size: the rest of the element's bytes
  bytes.fill(0, at + 2, at + length);
  fs.writeFileSync(webm, bytes);
  const t = await read(webm);
  sameAsProbe(webm, t, { durations: false });
  timeToNext(t, 'uneven.webm');
});

test('a fragmented MP4 (-movflags frag_keyframe+empty_moov), a file of another container and a file of no container are refused', async () => {
  const frag = make('frag.mp4', [...PATTERN, '-c:v', 'libx264', '-movflags', 'frag_keyframe+empty_moov']);
  await assert.rejects(read(frag), (error) => error instanceof Unreadable && /fragmented/.test(error.message));
  const avi = make('clip.avi', [...PATTERN, '-c:v', 'mpeg4']);
  await assert.rejects(read(avi), Unreadable);
  await assert.rejects(readContainer(new Blob([new Uint8Array(64)])), Unreadable);
});

test('round 2: an MP4 of 130,000 frames (16 by 16, 1000 a second) is read whole; a WebM read with a signal already aborted is refused, as Stop ends a long walk', async () => {
  const many = make('many.mp4', ['-f', 'lavfi', '-i', 'color=c=gray:size=16x16:rate=1000', '-t', '130', '-c:v', 'libx264', '-preset', 'ultrafast', '-bf', '0', '-g', '100000']);
  const track = await read(many);
  assert.equal(track.frames.length, 130000);
  const webm = make('stopped.webm', [...PATTERN, '-c:v', 'libvpx']);
  await assert.rejects(readContainer(new Blob([fs.readFileSync(webm)]), AbortSignal.abort()), (error) => error instanceof Unreadable && /stopped/.test(error.message));
  assert.equal((await readContainer(new Blob([fs.readFileSync(webm)]), new AbortController().signal)).frames.length, 48);
});
