// WB-55: the reader of a video file's container (lib/demux.js), held to ffprobe. Each clip is made here by ffmpeg from its own
// test pattern (synthetic, no people), and the frames the reader lists are compared with the packets ffprobe lists for the
// track: their times, key flags, sizes and places in the file, and the durations of the evenly spaced clips. No browser.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken so that `ctts`
// is not applied, the B-frame MP4's first frame is at -0.083 against ffprobe's 0; broken so that a Cluster of
// unknown size does not end at the next Cluster, the file of unknown sizes is refused; broken so that the times are
// moved to 0 with no edit list, `no-edit.mp4, frame 0: time 0, ffprobe 0.083333`; broken so that `ctts` is read
// unsigned, `negative-cts.mp4, frame 0: decode time 0, ffprobe -0.041667`.
//
// WB-77, an MP4 in fragments: the same comparison for the ways ffmpeg writes one, and with the clip that is not in fragments; files
// written here for what ffmpeg does not write; what is refused; and how much of a file is read. What was broken to prove each:
// docs/reports/WB-77.md.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { tempFolder } from './support.mjs';
import { run, hasEncoder, probePackets } from './decodetools.mjs';
import { readContainer, frameBytes, Unreadable } from '../lib/demux.js';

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
  // As Chromium's recorder writes the camera (WB-77): the picture's shape stands beside the pictures.
  const beside = await read(make('h264-avc3.mp4', ['-i', mp4, '-c', 'copy', '-tag:v', 'avc3']));
  assert.equal(beside.codec, 'avc3.64001F');
  assert.equal(beside.frames.length, (await read(mp4)).frames.length);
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

test('a file of another container and a file of no container are refused', async () => {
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

// ---- an MP4 in fragments (WB-77) ----

/** A clip of 48 frames of H.264 with B-frames, a key frame each 10, whose first track is sound: { file, track, bytes (of each frame) }, made once. */
let clip;
async function wholeClip() {
  if (clip) return clip;
  const file = make('whole.mp4', ['-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000', ...PATTERN, '-map', '0:a', '-map', '1:v', '-c:v', 'libx264', '-g', '10', '-bf', '2', '-c:a', 'aac']);
  const track = await read(file);
  clip = { file, track, bytes: await framesOf(file, track) };
  return clip;
}

/** The bytes of every frame of `track`, read from `file` as the save reads them. */
const framesOf = (file, track) => { const blob = new Blob([fs.readFileSync(file)]); return Promise.all(track.frames.map(async (f) => Buffer.from(await frameBytes(blob, f)))); };

/** The same clip in fragments, by ffmpeg's `-movflags` and any `more` flags. */
const inFragments = async (name, flags, ...more) => make(name, ['-i', (await wholeClip()).file, '-map', '0', '-c', 'copy', '-movflags', flags, ...more]);

/** Holds the frames of `file` to ffprobe's packets (unless `probe` is false), and to the clip that is not in fragments: the same bytes, key flags and steps from frame to frame. */
async function sameAsWhole(file, { bytes = null, probe = true } = {}) {
  const whole = await wholeClip();
  const track = await read(file);
  const name = path.basename(file);
  if (probe) sameAsProbe(file, track);
  assert.deepEqual([track.codec, track.codedWidth, track.codedHeight, track.rotation, track.colour], [whole.track.codec, 160, 120, 0, whole.track.colour], name);
  assert.deepEqual(track.description, whole.track.description, `${name}: the avcC`);
  assert.deepEqual(track.frames.map((f) => f.key), whole.track.frames.map((f) => f.key), `${name}: the key frames`);
  (await framesOf(file, track)).forEach((own, i) => assert.ok(own.equals((bytes ?? whole.bytes)[i]), `${name}: the bytes of frame ${i}`));
  const from = track.frames[0].time - whole.track.frames[0].time;
  track.frames.forEach((f, i) => assert.ok(Math.abs(f.time - from - whole.track.frames[i].time) < 1e-6, `${name}: frame ${i} at ${f.time}, ${from} after the whole file's`));
  return track;
}

test('WB-77: an MP4 in fragments, as ffmpeg writes it in nine ways, with a sound track before the picture: every frame as ffprobe has it, with the bytes, key frames and steps of the same clip not in fragments', async () => {
  // What each way adds: where the frames lie (from a place in the file, from the fragment, or after the sound's), a fragment for each track or each frame,
  // frames in `moov` too, an edit list with no length, an index between the fragments, and composition offsets below 0.
  const ways = ['frag_keyframe+empty_moov', 'frag_keyframe+empty_moov+default_base_moof', 'frag_keyframe+empty_moov+omit_tfhd_offset', 'frag_keyframe+empty_moov+separate_moof',
    'frag_every_frame+empty_moov', 'frag_keyframe', 'frag_keyframe+delay_moov', 'frag_keyframe+dash', 'cmaf'];
  const seen = {};
  for (const [i, flags] of ways.entries()) {
    const file = await inFragments(`way-${i}.mp4`, flags);
    const track = await sameAsWhole(file);
    const bytes = fs.readFileSync(file);
    const count = (name) => bytes.toString('latin1').split(name).length - 1;
    seen[flags] = { moofs: count('moof'), first: Number(Math.min(...track.frames.map((f) => f.time)).toFixed(4)), elst: count('elst') };
  }
  console.log(`# ${JSON.stringify(seen)}`);
  assert.ok(seen['frag_every_frame+empty_moov'].moofs >= 48 && seen['frag_keyframe'].moofs >= 3, 'the files are in fragments');
  assert.ok(seen['frag_keyframe+delay_moov'].elst > 0, 'one has an edit list');
});

const u32 = (...values) => Buffer.from(values.flatMap((v) => [v >>> 24, v >>> 16, v >>> 8, v]));
const box = (name, ...body) => { const inside = Buffer.concat(body); return Buffer.concat([u32(8 + inside.length), Buffer.from(name), inside]); };
const full = (name, version, flags, ...body) => box(name, u32(version * 2 ** 24 + flags), ...body);
/** The place of the `nth` box `name` in `bytes`: that of its payload. */
const placeOf = (bytes, name, nth = 0) => { let at = -1; for (let i = 0; i <= nth; i++) at = bytes.indexOf(name, at + 1); assert.ok(at > 0, `${name} ${nth}`); return at + 4; };

const KEY = 0x2000000;
const OTHER = 0x1010000; // of a frame that is no key frame: it depends on others (0x1000000), and nothing can start at it (0x10000)

/**
 * The clip in fragments written here, for what ffmpeg does not write: { file, bytes }. A fragment has 7 frames, or, where only a run's first frame can be said to be a
 * key frame, the 10 from one key frame to the next. `base` is where the frames lie from: 'moof', 'place' or
 * 'after' the sound's; `runs` how many runs a fragment has, the second right after the first with no place of its own, or, with `gap`, at one;
 * `clock` the version of the fragment's own time, or null for none; `length`, `size` and `kind` where a frame's duration, size and flags
 * are said: 'trun', 'tfhd', 'trex' or, for the kind, 'first' for the first frame's flags apart. With 'trex' for the size every frame is made as long as the longest.
 * `pause` is a time between each fragment and the next, in the track's units, or how far they overlap where it is below 0. With `apart` each run
 * stands in a `traf` of its own.
 */
async function written(name, { base, runs = 1, gap = 0, clock = 1, pause = 0, apart = false, length = 'trun', size = 'trun', kind = 'trun' }) {
  const whole = await wholeClip();
  const scale = 12288;
  const longest = Math.max(...whole.bytes.map((b) => b.length));
  const frames = whole.track.frames.map((f, i) => ({
    ticks: Math.round(f.duration * scale), late: Math.round((f.time - f.decode) * scale), flags: f.key ? KEY : [OTHER, 0x1000000, 0x10000][i % 3],
    data: size === 'trex' ? Buffer.concat([whole.bytes[i], Buffer.alloc(longest - whole.bytes[i].length)]) : whole.bytes[i],
  }));
  const start = fs.readFileSync(await inFragments('start.mp4', 'frag_keyframe+empty_moov'));
  const head = Buffer.from(start.subarray(0, placeOf(start, 'moof') - 8));
  // `trex` of the picture, track 2: its description, a frame's duration, size and flags.
  u32(1, length === 'trex' ? 512 : 0, size === 'trex' ? longest : 0, kind === 'trex' ? OTHER : 0).copy(head, placeOf(head, 'trex', 1) + 8);
  const sound = Buffer.alloc(150, 7);
  const parts = [head];
  let at = head.length;
  let time = 0;
  const each = kind === 'trun' ? 7 : 10;
  for (let from = 0; from < frames.length; from += each) {
    const own = frames.slice(from, from + each);
    const cut = runs === 2 ? 4 : own.length;
    const groups = [own.slice(0, cut), own.slice(cut)].filter((g) => g.length);
    const fragment = (long) => {
      let place = long + 8 + sound.length; // of the first run, from the fragment's start
      const truns = groups.map((group, g) => {
        const says = (g === 0 && base !== 'after') || gap > 0;
        const flags = (says ? 1 : 0) | (['first', 'trex'].includes(kind) && group[0].flags === KEY ? 4 : 0) | (length === 'trun' ? 0x100 : 0) | (size === 'trun' ? 0x200 : 0) | (kind === 'trun' ? 0x400 : 0) | 0x800;
        const run = full('trun', g, flags, u32(group.length), says ? u32(base === 'after' ? place - long - 8 - sound.length : place) : u32(), flags & 4 ? u32(KEY) : u32(),
          ...group.map((f) => Buffer.concat([length === 'trun' ? u32(f.ticks) : u32(), size === 'trun' ? u32(f.data.length) : u32(), kind === 'trun' ? u32(f.flags) : u32(), u32(f.late)])));
        place += group.reduce((sum, f) => sum + f.data.length, gap);
        return run;
      });
      const flags = { place: 1, moof: 0x20000, after: 0 }[base] | (length === 'tfhd' ? 8 : 0) | (kind === 'first' ? 0x20 : 0);
      return box('moof', full('mfhd', 0, 0, u32(1 + from / each)),
        box('traf', full('tfhd', 0, 0x10, u32(1, 75)), full('tfdt', 0, 0, u32(from * 2000)), full('trun', 0, 1, u32(2, long + 8))),
        ...(apart ? truns.map((run, g) => [groups.slice(0, g).flat(), run]) : [[[], ...truns]]).map(([earlier, ...own_]) => box('traf',
          full('tfhd', 0, flags, u32(2), base === 'place' ? u32(0, at) : u32(), length === 'tfhd' ? u32(512) : u32(), kind === 'first' ? u32(OTHER) : u32()),
          clock === null ? u32() : full('tfdt', clock, 0, ...(clock ? [u32(0)] : []), u32(earlier.reduce((sum, f) => sum + f.ticks, time))), ...own_)));
    };
    const moof = fragment(fragment(0).length);
    const data = box('mdat', sound, ...groups.flatMap((g) => [...g.map((f) => f.data), Buffer.alloc(gap, 9)]));
    parts.push(moof, data);
    at += moof.length + data.length;
    time += own.reduce((sum, f) => sum + f.ticks, pause);
  }
  const file = path.join(folder, name);
  fs.writeFileSync(file, Buffer.concat(parts));
  return { file, bytes: frames.map((f) => f.data) };
}

test('WB-77: fragments written here for what ffmpeg does not write, each held to the whole clip and to ffprobe: two runs of frames, the second with a place of its own or none, no time of their own, and durations, sizes and flags said in each of the places the standard has', async () => {
  const ways = {
    'the durations and flags in the runs, two runs, the second with no place': { base: 'moof', runs: 2 },
    'after the sound, two runs with no place, the time in 32 bits': { base: 'after', runs: 2, clock: 0, length: 'tfhd', kind: 'first' },
    'after the sound, two runs apart': { base: 'after', runs: 2, gap: 24, clock: null },
    'from a place in the file, no time of its own, two runs apart': { base: 'place', runs: 2, gap: 24, clock: null, length: 'tfhd', kind: 'first' },
    'all from the track\'s own defaults': { base: 'moof', length: 'trex', size: 'trex', kind: 'trex' },
  };
  for (const [i, way] of Object.values(ways).entries()) {
    const { file, bytes } = await written(`own-${i}.mp4`, way);
    // ffmpeg's reader takes a second run that names no place from where the first began, and Chromium cannot play such a file. The standard has
    // it right after the first, and the frames' bytes say so.
    await sameAsWhole(file, { bytes, probe: way.runs !== 2 || Boolean(way.gap) });
  }
  // Frames in `moov`, and then fragments with no time of their own: they go on from the end of those.
  const mixed = fs.readFileSync(await inFragments('mixed.mp4', 'frag_keyframe'));
  for (let i = mixed.indexOf('tfdt'); i > 0; i = mixed.indexOf('tfdt', i)) mixed.write('free', i, 'latin1');
  fs.writeFileSync(path.join(folder, 'mixed.mp4'), mixed);
  await sameAsWhole(path.join(folder, 'mixed.mp4'));
  // A fragment says when it starts, also where that is not the end of the one before.
  const { file } = await written('pause.mp4', { base: 'moof', pause: 6144 });
  const track = await read(file);
  sameAsProbe(file, track);
  assert.ok(Math.abs(track.frames[7].decode - track.frames[6].decode - 13 / 24) < 1e-6, 'half a second and a frame between the first two fragments');
});

test('WB-77: an edit list that starts later leaves out the frames before it, as in a file not in fragments; one in fragments has no first frame moved to 0', async () => {
  const bytes = fs.readFileSync(await inFragments('edit.mp4', 'frag_keyframe+delay_moov'));
  const edit = placeOf(bytes, 'elst', bytes.indexOf('elst') < bytes.indexOf('soun') ? 1 : 0) + 8; // the picture's: { its length, where it starts }
  const with_ = (length, from) => { const out = Buffer.from(bytes); u32(length, from).copy(out, edit); return out; };
  assert.deepEqual([...bytes.subarray(edit, edit + 8)], [...u32(0, 1024)], 'ffmpeg gives it no length');
  for (const [from, first, outside] of [[0, 1024 / 12288, 0], [2048, 0, 2], [6144, 0, 10]]) {
    const file = path.join(folder, `edit-${from}.mp4`);
    fs.writeFileSync(file, with_(0, from));
    const { frames } = await read(file);
    const packets = probePackets(file);
    frames.forEach((f, i) => assert.ok(Math.abs(f.time - packets[i].time) < 1e-6, `from ${from}, frame ${i} at ${f.time}, ffprobe ${packets[i].time}`));
    assert.equal(frames.filter((f) => f.outside).length, outside);
    assert.ok(Math.abs(Math.min(...frames.filter((f) => !f.outside).map((f) => f.time)) - first) < 1e-6);
  }
  // A length: ffmpeg's reader, and so Chromium, passes over it. The file is refused where that would show frames the edit leaves out.
  const second = bytes.readUInt32BE(placeOf(bytes, 'mvhd') + 12); // the length of an edit is counted in the movie's units: ffmpeg 9 has others than 6
  await assert.rejects(readContainer(new Blob([with_(second, 1024)])), (error) => error instanceof Unreadable && /leaves out/.test(error.message));
  assert.equal((await readContainer(new Blob([with_(3 * second, 1024)]))).frames.length, 48);
  await assert.rejects(readContainer(new Blob([with_(0, -1)])), (error) => error instanceof Unreadable && /empty edit/.test(error.message));
});

test('WB-77: a file in fragments that cannot be read surely is refused', async () => {
  const plain = fs.readFileSync(await inFragments('plain.mp4', 'cmaf'));
  const mixed = async (name, ...more) => fs.readFileSync(await inFragments(name, ...more));
  const last = (bytes, name) => bytes.lastIndexOf(name) - 4;
  /** `bytes` with `change(copy, place)` made at the payload of the `nth` box `name`. */
  const changed = (name, nth, change) => { const out = Buffer.from(plain); change(out, placeOf(out, name, nth)); return out; };
  const put = (offset, ...values) => (out, at) => { u32(...values).copy(out, at + offset); };
  // In this file a fragment holds first the sound's track and then the picture's: the second `tfhd`, `tfdt` and `trun` are the picture's.
  const cases = {
    'cut within the last frames': [plain.subarray(0, last(plain, 'mdat') + 200), /past the end/],
    'cut within the last index': [plain.subarray(0, last(plain, 'moof') + 60), /past the end/],
    'a fragment earlier than the one before': [changed('tfdt', 3, put(4, 0, 0)), /back in time/],
    'more frames than a run lists': [changed('trun', 1, put(4, 1000)), /ends too soon/],
    'another description': [changed('tfhd', 1, put(8, 2)), /more than one sample description/],
    'a time with no frames': [changed('tfhd', 1, (out, at) => { out[at + 1] |= 1; }), /no frames/],
    'a frame of no bytes': [changed('trun', 1, put(16, 0)), /no bytes/],
    'no defaults of the picture\'s track': [changed('trex', 1, put(4, 9)), /does not name/],
    'no defaults': [changed('mvex', 0, (out, at) => { out.write('free', at - 4, 'latin1'); }), /no mvex/],
    'no frames of the picture': [changed('hdlr', 1, (out, at) => { const fragments = out.indexOf('moof'); for (let i = out.indexOf('tfhd', fragments), k = 0; i > 0; i = out.indexOf('tfhd', i + 4), k++) if (k % 2) u32(1).copy(out, i + 8); }), /has no frames/],
    'two files one after another': [Buffer.concat([plain, plain]), /before its moov/],
    'frames in moov and an edit list': [await mixed('mixed-edit.mp4', 'frag_keyframe', '-use_editlist', '1'), /both in its moov/],
    'frames in moov and offsets below 0': [await mixed('mixed-below.mp4', 'frag_keyframe+negative_cts_offsets'), /both in its moov/],
  };
  for (const [name, [bytes, why]] of Object.entries(cases)) {
    await assert.rejects(readContainer(new Blob([bytes])), (error) => { assert.ok(error instanceof Unreadable && why.test(error.message), `${name}: ${error.name}, ${error.message}`); return true; }, name);
  }
  assert.equal((await readContainer(new Blob([plain]))).frames.length, 48, 'and unchanged it is read');
});

test('WB-77: of a file in fragments the indexes are read and not the frames, by windows where the fragments are small; Stop ends the walk', async () => {
  const reads = [];
  /** A file that notes how much is read of it. */
  const noted = (bytes) => { const blob = new Blob([bytes]); reads.length = 0; return { size: blob.size, slice: (from, to) => { reads.push(to - from); return blob.slice(from, to); } }; };
  const large = fs.readFileSync(make('large.mp4', ['-f', 'lavfi', '-i', 'testsrc2=size=640x480:rate=24', '-t', '2', '-vf', 'noise=alls=60:allf=t', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '4', '-g', '24', '-movflags', 'frag_keyframe+empty_moov']));
  assert.equal((await readContainer(noted(large))).frames.length, 48);
  const sum = reads.reduce((a, b) => a + b, 0);
  console.log(`# ${sum} of ${large.length} bytes read, in ${reads.length} reads`);
  assert.ok(sum < large.length / 4, `${sum} of ${large.length} bytes read`);
  const many = fs.readFileSync(await inFragments('many-fragments.mp4', 'frag_every_frame+empty_moov'));
  assert.equal((await readContainer(noted(many))).frames.length, 48);
  assert.ok(reads.length < 12, `${reads.length} reads of a file of 48 small fragments`);
  await assert.rejects(readContainer(new Blob([many]), AbortSignal.abort()), (error) => error instanceof Unreadable && /stopped/.test(error.message));
});

test('WB-77: what other writers may do: a second video track, the frames before their index, a place told twice, two parts of one track in a fragment, fragments that overlap, sound whose size only the track says, and the long form of the track\'s header, which Chromium\'s recorder writes', async () => {
  const whole = await wholeClip();
  // Two video tracks: the first is taken, with nothing of the second.
  for (const [i, flags] of ['frag_keyframe+empty_moov+omit_tfhd_offset', 'cmaf'].entries()) {
    await sameAsWhole(make(`two-${i}.mp4`, ['-i', whole.file, '-f', 'lavfi', '-i', 'testsrc2=size=96x64:rate=24:duration=2', '-map', '0', '-map', '1:v', '-c', 'copy', '-c:v:1', 'libx264', '-pix_fmt:v:1', 'yuv420p', '-movflags', flags]));
  }
  const saved = async (name, bytes) => { const file = path.join(folder, name); fs.writeFileSync(file, bytes); await sameAsWhole(file); };
  const moof = fs.readFileSync((await written('of-moof.mp4', { base: 'moof' })).file);
  // Each fragment's frames before its `moof`: a run's offset is below 0.
  const parts = [];
  for (let at = 0; at < moof.length; at += moof.readUInt32BE(at)) parts.push(Buffer.from(moof.subarray(at, at + moof.readUInt32BE(at))));
  const first = parts.findIndex((part) => part.includes('moof'));
  const turned = parts.slice(0, first);
  for (let i = first; i < parts.length; i += 2) {
    const [index, data] = [parts[i], parts[i + 1]];
    for (let at = index.indexOf('trun'); at > 0; at = index.indexOf('trun', at + 4)) if (index[at + 7] & 1) index.writeInt32BE(index.readInt32BE(at + 12) - index.length - data.length, at + 12);
    turned.push(data, index);
  }
  await saved('turned.mp4', Buffer.concat(turned));
  // The place in the file goes before the fragment's start, where both are said: here it is 100 bytes earlier.
  const place = fs.readFileSync((await written('of-place.mp4', { base: 'place' })).file);
  const both = Buffer.from(place);
  const heads = (bytes) => { const out = []; for (let at = bytes.indexOf('tfhd'); at > 0; at = bytes.indexOf('tfhd', at + 4)) out.push(at + 4); return out; };
  for (const at of heads(both)) {
    if (both.readUInt32BE(at + 4) !== 2) continue;
    both[at + 1] |= 2;
    both.writeUInt32BE(both.readUInt32BE(at + 12) - 100, at + 12);
    const run = both.indexOf('trun', at) + 4;
    both.writeInt32BE(both.readInt32BE(run + 8) + 100, run + 8);
  }
  await saved('both.mp4', both);
  // The upper half of such a place counts: 4 GiB on, the frame is not in the file.
  const far = Buffer.from(place);
  far.writeUInt32BE(1, heads(far)[1] + 8);
  await assert.rejects(readContainer(new Blob([far])), (error) => error instanceof Unreadable && /past the end/.test(error.message));
  await sameAsWhole((await written('apart.mp4', { base: 'moof', runs: 2, gap: 24, apart: true })).file);
  // Fragments that start half a frame before the one before has ended.
  const { file: overlap } = await written('overlap.mp4', { base: 'moof', pause: -256 });
  sameAsProbe(overlap, await read(overlap));
  // The sound's size from its track's defaults: the picture's frames stand after the sound's.
  const after = fs.readFileSync((await written('of-after.mp4', { base: 'after', runs: 2, gap: 24 })).file);
  after.writeUInt32BE(75, placeOf(after, 'trex', 0) + 16);
  for (const at of heads(after)) if (after.readUInt32BE(at + 4) === 1) { after[at + 3] = 2; after.writeUInt32BE(1, at + 8); } // a sample description in place of the size
  await saved('sound-size.mp4', after);
  // The picture's `tkhd` in version 1, with its times in 64 bits.
  const at = placeOf(moof, 'tkhd', 1);
  const old = moof.subarray(at, at - 8 + moof.readUInt32BE(at - 8));
  const long = full('tkhd', 1, old.readUInt32BE(0) & 0xffffff, Buffer.alloc(16), old.subarray(12, 20), Buffer.alloc(8), old.subarray(24));
  const grown = Buffer.concat([moof.subarray(0, at - 8), long, moof.subarray(at + old.length)]);
  for (const parent of [placeOf(moof, 'moov') - 8, placeOf(moof, 'trak', 1) - 8]) grown.writeUInt32BE(grown.readUInt32BE(parent) + long.length - old.length - 8, parent);
  await saved('long-header.mp4', grown);
});

test('WB-77: a hostile file in fragments is refused at once and with little memory: a frame before the file\'s start, four thousand million frames in one run or in `moov`, runs told again and again over the same bytes, and indexes of over 256 MiB', async () => {
  const plain = fs.readFileSync(await inFragments('hostile.mp4', 'cmaf'));
  const refusedFor = (bytes, why) => assert.rejects(readContainer(bytes instanceof Buffer ? new Blob([bytes]) : bytes), (error) => { assert.ok(error instanceof Unreadable && why.test(error.message), `${error.name}: ${error.message}`); return true; });
  const before = Buffer.from(plain);
  before.writeInt32BE(-plain.length, placeOf(before, 'trun', 1) + 8);
  await refusedFor(before, /before the start/);
  const head = plain.subarray(0, placeOf(plain, 'moof') - 8);
  /** One fragment of the track `id` with `runs` runs of `n` frames of one byte each, all over the same bytes. */
  const alike = (id, n, runs) => Buffer.concat([head, box('moof', box('traf', full('tfhd', 0, 0x20018, u32(id, 1, 1)), ...Array.from({ length: runs }, () => full('trun', 0, 1, u32(n, 0))))), box('mdat', Buffer.alloc(1e6))]);
  await refusedFor(alike(2, 0xffffffff, 1), /too many frames/);
  await refusedFor(alike(2, 9e5, 200), /too many frames/);
  const listed = Buffer.from(plain);
  u32(1, 0xffffffff).copy(listed, placeOf(listed, 'stsz', 1) + 4);
  await refusedFor(listed, /too many frames/);
  const from = performance.now();
  await refusedFor(alike(1, 9e5, 3000), /has no frames/); // the sound's: 19 seconds when each was counted
  assert.ok(performance.now() - from < 5000, `${performance.now() - from} ms`);
  // A `moof` that says it is 300 MiB, in a file that says it is larger: refused before it is read.
  const start = Buffer.concat([head, u32(300 * 2 ** 20), Buffer.from('moof'), Buffer.alloc(8)]);
  await refusedFor({ size: 2 ** 29, slice: (a, b) => { assert.ok(b - a < 1e6, `${b - a} bytes read`); return new Blob([start.subarray(a, b)]); } }, /index of its fragments is too large/);
});
