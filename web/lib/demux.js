// A reader of a video file's container (WB-55): the first video track of an MP4 or MOV (ISO BMFF) or of a WebM or Matroska
// file, as `VideoDecoder` (WebCodecs) takes it. It gives the codec string, the description, the coded size, the rotation and
// flip, the colour tags, and the compressed frames in decode order, each with its decode and presentation time, its duration,
// its key flag, whether it lies outside the edit (presented by no player), and its place in the file. The frames' bytes are
// not read here: the save reads each by a slice of the file (`frameBytes`), so a large phone video is never read whole.
// An MP4 in fragments (WB-77), as a browser records the camera, is read too: its frames stand in the `moof` boxes after `moov`.
// Anything it cannot make sense of is refused with `Unreadable`, and the save then plays the file as before.
// It is our own code, with no library.

/** A file this reader does not read: `message` says why, in words a visitor can pass on. */
export class Unreadable extends Error {
  constructor(why) {
    super(why);
    this.name = 'Unreadable';
  }
}

const refuse = (why) => { throw new Unreadable(why); };

/** The bytes of `file` from `start`, `length` of them (fewer at the end), as a Uint8Array. */
async function bytesOf(file, start, length) {
  return new Uint8Array(await file.slice(start, Math.min(file.size, start + length)).arrayBuffer());
}

/** The compressed bytes of one frame of `track.frames`, read from `file` by a slice. */
export function frameBytes(file, frame) {
  return bytesOf(file, frame.offset, frame.size);
}

const fourcc = (bytes, at) => String.fromCharCode(bytes[at], bytes[at + 1], bytes[at + 2], bytes[at + 3]);
const hex2 = (value) => value.toString(16).toUpperCase().padStart(2, '0');
const two = (value) => String(value).padStart(2, '0');

// The colour tags as ISO/IEC 23091-2 numbers them (as MP4's `colr` and Matroska's `Colour` do), in WebCodecs' words. A tag of
// 2 (unspecified) or absent is left out; a tag with no WebCodecs word is refused, since the decoder could not be told it.
const PRIMARIES = { 1: 'bt709', 5: 'bt470bg', 6: 'smpte170m', 9: 'bt2020', 12: 'smpte432' };
const TRANSFER = { 1: 'bt709', 6: 'smpte170m', 8: 'linear', 13: 'iec61966-2-1', 16: 'pq', 18: 'hlg' };
const MATRIX = { 0: 'rgb', 1: 'bt709', 5: 'bt470bg', 6: 'smpte170m', 9: 'bt2020-ncl' };

/**
 * The colour tags { primaries, transfer, matrix, fullRange } from their numbers, each left out where it is unspecified, or
 * null where none is given. `range` is true for full range, false for limited, null for unspecified.
 */
function colourFrom(primaries, transfer, matrix, range) {
  const out = {};
  const name = (table, value, what) => {
    if (value === null || value === undefined || value === 2) return null;
    return table[value] ?? refuse(`its colour ${what} (${value}) is not one the browser's decoder can be told of`);
  };
  const p = name(PRIMARIES, primaries, 'primaries');
  const t = name(TRANSFER, transfer, 'transfer');
  const m = name(MATRIX, matrix, 'matrix');
  if (p) out.primaries = p;
  if (t) out.transfer = t;
  if (m) out.matrix = m;
  if (range !== null && range !== undefined) out.fullRange = range;
  return Object.keys(out).length ? out : null;
}

/** A reader of bits, most significant first, for a VP9 frame header and AV1's configuration. */
function bitReader(bytes) {
  let at = 0;
  return (n) => {
    let value = 0;
    for (let i = 0; i < n; i++, at++) {
      if (at >> 3 >= bytes.length) refuse('a frame header ends too soon');
      value = (value << 1) | ((bytes[at >> 3] >> (7 - (at & 7))) & 1);
    }
    return value;
  };
}

/**
 * The VP9 codec string from a key frame's uncompressed header (its profile and bit depth), at level 1.0 (`vp09.PP.10.BB`),
 * with the colour the header says where it says one ({ codec, colour }). The level only tells the decoder the most it need
 * hold, and every decoder tried takes 1.0 for a larger picture (guessed from this Chromium's answers, WB-55's reader).
 */
export function vp9FromKeyFrame(bytes) {
  const read = bitReader(bytes);
  if (read(2) !== 2) refuse('its first VP9 frame has no frame marker');
  const profile = read(1) | (read(1) << 1);
  if (profile === 3) read(1);
  if (read(1)) refuse('its first VP9 frame shows an earlier frame');
  if (read(1) !== 0) refuse('its first VP9 frame is not a key frame');
  read(1); // show_frame
  read(1); // error_resilient_mode
  if (read(8) !== 0x49 || read(8) !== 0x83 || read(8) !== 0x42) refuse('its first VP9 key frame has no sync code');
  const depth = profile >= 2 ? (read(1) ? 12 : 10) : 8;
  const space = read(3);
  // VP9's colour spaces: 1 BT.601, 2 BT.709, 3 SMPTE 170M, 4 SMPTE 240M, 5 BT.2020, 7 sRGB (RGB); 0 unknown.
  const matrix = { 1: 5, 2: 1, 3: 6, 5: 9, 7: 0 }[space] ?? (space === 0 ? null : refuse(`its VP9 colour space (${space}) is not one the browser's decoder can be told of`));
  const range = space === 7 ? true : read(1) === 1;
  const colour = space === 0 ? null : colourFrom(null, null, matrix, range);
  return { codec: `vp09.${two(profile)}.10.${two(depth)}`, colour };
}

/** The AV1 codec string from an AV1CodecConfigurationRecord (`av1C`, or Matroska's CodecPrivate for V_AV1). */
export function av1Codec(record) {
  if (record.length < 4 || (record[0] & 0x80) === 0) refuse('its AV1 configuration is not one this reader knows');
  const read = bitReader(record.subarray(1, 3));
  const profile = read(3);
  const level = read(5);
  const tier = read(1);
  const high = read(1);
  const twelve = read(1);
  const depth = high ? (profile === 2 && twelve ? 12 : 10) : 8;
  return `av01.${profile}.${two(level)}${tier ? 'H' : 'M'}.${two(depth)}`;
}

/** The H.264 codec string from an AVCDecoderConfigurationRecord (`avcC`): its bytes 1 to 3, after `prefix` (avc1 or avc3). */
export function avcCodec(prefix, record) {
  if (record.length < 7 || record[0] !== 1) refuse('its H.264 configuration is not one this reader knows');
  return `${prefix}.${hex2(record[1])}${hex2(record[2])}${hex2(record[3])}`;
}

/**
 * Reads the container of `file` (a File or Blob) and gives its first video track (see the top of this file). `signal` (an
 * AbortSignal), when given, ends a long walk through a Matroska file with `Unreadable` once it is aborted.
 */
export async function readContainer(file, signal = null) {
  const head = await bytesOf(file, 0, 12);
  if (head.length >= 4 && head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return readMatroska(file, signal);
  if (head.length >= 8 && ['ftyp', 'moov', 'mdat', 'free', 'wide', 'skip'].includes(fourcc(head, 4))) return readIso(file, signal);
  return refuse('its container is neither MP4, MOV, WebM nor Matroska');
}

// ---- MP4 and MOV ----

/** The boxes in `bytes` from `start` to `end`: [{ type, start (of the payload), end }]. */
function boxes(bytes, start = 0, end = bytes.length) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = [];
  for (let at = start; at + 8 <= end;) {
    let size = view.getUint32(at);
    const type = fourcc(bytes, at + 4);
    let header = 8;
    if (size === 1) {
      if (at + 16 > end) refuse('a box ends too soon');
      size = Number(view.getBigUint64(at + 8));
      header = 16;
    } else if (size === 0) size = end - at;
    if (size < header || at + size > end) refuse(`the box ${type} does not fit in its parent`);
    out.push({ type, start: at + header, end: at + size });
    at += size;
  }
  return out;
}

const child = (bytes, box, type) => boxes(bytes, box.start, box.end).find((b) => b.type === type) ?? null;
const path = (bytes, box, ...types) => types.reduce((b, type) => (b ? child(bytes, b, type) : null), box);

const INDEX_MOST = 256 * 1024 * 1024; // bytes: the most that `moov`, or all the `moof` together, may take
const FRAMES_MOST = 2 ** 21; // the most frames of one size, or in fragments, that a video may have: 9 hours at 60 a second (guessed). [A few bytes can say that there are four thousand million.]

async function readIso(file, signal) {
  // The top-level boxes, by their headers alone: `moov` and each `moof` (the index of one fragment) are read whole, `mdat` is skipped.
  const read = windowed(file); // by windows, since a file can have a fragment for each frame
  let moov = null;
  const moofs = []; // { at, bytes }, in the file's order
  let held = 0;
  for (let at = 0; at + 8 <= file.size;) {
    if (signal?.aborted) refuse('the save was stopped');
    const header = await read(at, 16);
    const view = new DataView(header.buffer, header.byteOffset, header.length);
    let size = view.getUint32(0);
    const type = fourcc(header, 4);
    if (size === 1) size = Number(view.getBigUint64(8));
    else if (size === 0) size = file.size - at;
    if (size < 8) refuse(`the box ${type} has no size`);
    if (type === 'moov' && moofs.length) refuse('a fragment stands before its moov box');
    if (type === 'moov') moov = { at, size };
    if (type === 'moof') {
      held += size;
      if (at + size > file.size) refuse('a fragment runs past the end of the file');
      if (held > INDEX_MOST) refuse('the index of its fragments is too large');
      moofs.push({ at, bytes: Uint8Array.from(await read(at, size)) });
    }
    at += size;
  }
  if (!moov) refuse('it has no moov box');
  if (moov.size > INDEX_MOST) refuse('its moov box is too large');
  const bytes = await bytesOf(file, moov.at, moov.size);
  if (bytes.length !== moov.size) refuse('its moov box runs past the end of the file');
  const root = boxes(bytes)[0];
  const view = new DataView(bytes.buffer);
  const mvhd = child(bytes, root, 'mvhd') ?? refuse('it has no mvhd box');
  const movieScale = view.getUint32(mvhd.start + (bytes[mvhd.start] === 1 ? 20 : 12));
  const trak = boxes(bytes, root.start, root.end).filter((b) => b.type === 'trak').find((t) => {
    const hdlr = path(bytes, t, 'mdia', 'hdlr');
    return hdlr && fourcc(bytes, hdlr.start + 8) === 'vide';
  }) ?? refuse('it has no video track');
  if (!moofs.length) return finishTrack(file, isoTrack(bytes, view, trak, movieScale));
  // What a fragment does not say of its samples, by the number of their track: { entry, duration, size, flags }.
  const mvex = child(bytes, root, 'mvex') ?? refuse('it has fragments and no mvex box');
  const defaults = new Map(boxes(bytes, mvex.start, mvex.end).filter((b) => b.type === 'trex').map((b) => {
    const [id, entry, duration, size, flags] = [4, 8, 12, 16, 20].map((at) => view.getUint32(b.start + at));
    return [id, { entry, duration, size, flags }];
  }));
  return finishTrack(file, isoTrack(bytes, view, trak, movieScale, { moofs, defaults, end: file.size }));
}

/** The rotation (degrees anticlockwise, as ffmpeg's display matrix counts it) and flip of a `tkhd`'s matrix. */
function isoTurn(view, tkhd, version) {
  const at = tkhd.start + (version === 1 ? 52 : 40);
  const fixed = (i) => view.getInt32(at + 4 * i) / 65536;
  const [a, b, c, d] = [fixed(0), fixed(1), fixed(3), fixed(4)];
  const det = a * d - b * c;
  if (Math.abs(Math.abs(det) - 1) > 1e-3) refuse('its picture is scaled by its track matrix');
  if (det < 0) refuse('its picture is mirrored by its track matrix');
  const angle = Math.round((-Math.atan2(b, a) * 180) / Math.PI);
  const turn = ((angle % 360) + 360) % 360;
  if (turn % 90 !== 0) refuse(`its picture is turned by ${turn} degrees`);
  return { rotation: turn, flip: false };
}

/** Reads the numbers of a `box` one after another, from after its version and flags; `where(flag, other)` gives `other` where the box's flags have no `flag`. */
function isoNumbers(view, box) {
  const flags = view.getUint32(box.start) & 0xffffff;
  let at = box.start + 4;
  const next = () => {
    if (at + 4 > box.end) refuse(`the box ${box.type} ends too soon`);
    at += 4;
    return view.getUint32(at - 4);
  };
  return { flags, next, where: (flag, other) => (flags & flag ? next() : other) };
}

/**
 * Adds the frames that a file's fragments hold of the track `id` to `table`, the lists that `isoTrack` has filled from the sample table in
 * `moov`, so that both kinds of file go one way from there. `moofs` are the fragments' indexes, `defaults` the tracks' own, `end` the file's
 * length. (ISO/IEC 14496-12, 8.8.)
 */
function isoFragments({ moofs, defaults, end }, id, { sizes, decode, durations, offsets, keys, places }) {
  let clock = decode.length ? decode.at(-1) + durations.at(-1) : 0; // when the next frame is decoded, if its fragment does not say
  for (const { at, bytes } of moofs) {
    const view = new DataView(bytes.buffer);
    const [moof] = boxes(bytes);
    let after = at; // where the samples of the track before this one end: at first, the fragment's start
    for (const traf of boxes(bytes, moof.start, moof.end).filter((b) => b.type === 'traf')) {
      const parts = boxes(bytes, traf.start, traf.end);
      const head = isoNumbers(view, parts.find((b) => b.type === 'tfhd') ?? refuse('a fragment does not say its track'));
      const track = head.next();
      const wanted = track === id;
      const own = defaults.get(track) ?? refuse('a fragment is of a track the file does not name');
      const base = head.flags & 0x1 ? head.next() * 2 ** 32 + head.next() : head.flags & 0x20000 ? at : after;
      const entry = head.where(0x2, own.entry);
      const duration = head.where(0x8, own.duration);
      const size = head.where(0x10, own.size);
      const flags = head.where(0x20, own.flags);
      if (wanted) {
        if (entry !== 1) refuse('its video track has more than one sample description');
        if (head.flags & 0x10000) refuse('a fragment stands for a time with no frames');
        const tfdt = parts.find((b) => b.type === 'tfdt');
        if (tfdt) clock = bytes[tfdt.start] === 1 ? Number(view.getBigUint64(tfdt.start + 4)) : view.getUint32(tfdt.start + 4);
        if (decode.length && clock < decode.at(-1)) refuse('its fragments go back in time');
      }
      let place = base;
      for (const trun of parts.filter((b) => b.type === 'trun')) {
        const run = isoNumbers(view, trun);
        const n = run.next();
        if (run.flags & 0x1) place = base + (run.next() | 0);
        const first = run.where(0x4, flags);
        if (wanted && sizes.length + n > FRAMES_MOST) refuse('its fragments hold too many frames');
        const alike = !wanted && !(run.flags & 0xf00); // a run of another track that says nothing of each sample is passed over in one step
        for (let i = 0; i < (alike ? Math.min(n, 1) : n); i++) {
          const lasts = run.where(0x100, duration);
          const long = alike ? n * size : run.where(0x200, size);
          const kind = run.where(0x400, i ? flags : first);
          const late = run.where(0x800, 0);
          if (!long) refuse('a frame of a fragment has no bytes');
          if (place < 0) refuse('a frame of a fragment stands before the start of the file');
          if (place + long > end) refuse('a frame of a fragment runs past the end of the file');
          if (wanted) {
            sizes.push(long);
            decode.push(clock);
            durations.push(lasts);
            offsets.push(late | 0); // signed in either version of the box, as ffmpeg's reader has it
            keys.push(!(kind & 0x1010000)); // neither "not a sync sample" nor "depends on others", as in that reader
            places.push(place);
            clock += lasts;
          }
          place += long;
        }
        after = place;
      }
    }
  }
}

function isoTrack(bytes, view, trak, movieScale, fragments = null) {
  const tkhd = child(bytes, trak, 'tkhd') ?? refuse('its video track has no tkhd box');
  const { rotation, flip } = isoTurn(view, tkhd, bytes[tkhd.start]);
  const mdhd = path(bytes, trak, 'mdia', 'mdhd') ?? refuse('its video track has no mdhd box');
  const scale = view.getUint32(mdhd.start + (bytes[mdhd.start] === 1 ? 20 : 12));
  if (!scale) refuse('its video track has no timescale');
  const stbl = path(bytes, trak, 'mdia', 'minf', 'stbl') ?? refuse('its video track has no sample table');
  const table = (type) => child(bytes, stbl, type);

  // The sample entry: the codec, the coded size and the configuration.
  const stsd = table('stsd') ?? refuse('its video track has no stsd box');
  if (view.getUint32(stsd.start + 4) !== 1) refuse('its video track has more than one sample description');
  const entry = boxes(bytes, stsd.start + 8, stsd.end)[0] ?? refuse('its video track has no sample entry');
  const codedWidth = view.getUint16(entry.start + 24);
  const codedHeight = view.getUint16(entry.start + 26);
  const inner = (type) => boxes(bytes, entry.start + 78, entry.end).find((b) => b.type === type) ?? null;
  const payload = (box) => bytes.slice(box.start, box.end);
  let codec;
  let description = null;
  let colour = null;
  let vp9 = false;
  if (entry.type === 'avc1' || entry.type === 'avc3') {
    const avcC = inner('avcC') ?? refuse('its H.264 track has no avcC box');
    description = payload(avcC);
    codec = avcCodec(entry.type, description);
  } else if (entry.type === 'vp09') {
    const vpcC = inner('vpcC');
    if (vpcC) {
      const at = vpcC.start + 4; // after the version and flags
      const depth = bytes[at + 2] >> 4;
      codec = `vp09.${two(bytes[at])}.${two(bytes[at + 1])}.${two(depth)}`;
      colour = colourFrom(bytes[at + 3], bytes[at + 4], bytes[at + 5], (bytes[at + 2] & 1) === 1);
      description = payload(vpcC);
    } else vp9 = true;
  } else if (entry.type === 'av01') {
    const av1C = inner('av1C') ?? refuse('its AV1 track has no av1C box');
    description = payload(av1C);
    codec = av1Codec(description);
  } else if (entry.type === 'vp08') {
    codec = 'vp8';
  } else refuse(`its video is ${entry.type}, which this reader does not read`);
  const colr = inner('colr');
  if (colr && fourcc(bytes, colr.start) === 'nclx') {
    colour = colourFrom(view.getUint16(colr.start + 4), view.getUint16(colr.start + 6), view.getUint16(colr.start + 8), (bytes[colr.start + 10] & 0x80) !== 0);
  }

  // The sample table.
  const count = (box) => view.getUint32(box.start + 4);
  const stsz = table('stsz') ?? refuse('its video track has no stsz box');
  const fixedSize = view.getUint32(stsz.start + 4);
  const n = view.getUint32(stsz.start + 8);
  if (fixedSize && n > FRAMES_MOST) refuse('it says it has too many frames'); // with a size for each, the box itself is as long as they are many
  const sizes = Array.from({ length: n }, (_, i) => (fixedSize || view.getUint32(stsz.start + 12 + 4 * i)));
  const decode = new Array(n);
  const durations = new Array(n);
  {
    const stts = table('stts') ?? refuse('its video track has no stts box');
    let i = 0;
    let t = 0;
    for (let e = 0; e < count(stts); e++) {
      const runs = view.getUint32(stts.start + 8 + 8 * e);
      const delta = view.getUint32(stts.start + 12 + 8 * e);
      for (let k = 0; k < runs && i < n; k++, i++) { decode[i] = t; durations[i] = delta; t += delta; }
    }
    if (i < n) refuse('its stts box does not cover every frame');
  }
  const offsets = new Array(n).fill(0);
  {
    const ctts = table('ctts');
    if (ctts) {
      const signed = bytes[ctts.start] === 1;
      let i = 0;
      for (let e = 0; e < count(ctts); e++) {
        const runs = view.getUint32(ctts.start + 8 + 8 * e);
        const off = signed ? view.getInt32(ctts.start + 12 + 8 * e) : view.getUint32(ctts.start + 12 + 8 * e);
        for (let k = 0; k < runs && i < n; k++, i++) offsets[i] = off;
      }
      if (i < n) refuse('its ctts box does not cover every frame');
    }
  }
  const keys = new Array(n).fill(true);
  {
    const stss = table('stss');
    if (stss) {
      keys.fill(false);
      for (let e = 0; e < count(stss); e++) {
        const index = view.getUint32(stss.start + 8 + 4 * e) - 1;
        if (index >= 0 && index < n) keys[index] = true;
      }
    }
  }
  const places = new Array(n);
  {
    const stco = table('stco');
    const co64 = table('co64');
    const chunks = stco ? Array.from({ length: count(stco) }, (_, i) => view.getUint32(stco.start + 8 + 4 * i))
      : co64 ? Array.from({ length: count(co64) }, (_, i) => Number(view.getBigUint64(co64.start + 8 + 8 * i)))
        : refuse('its video track has no chunk offsets');
    const stsc = table('stsc') ?? refuse('its video track has no stsc box');
    const runs = Array.from({ length: count(stsc) }, (_, e) => ({ first: view.getUint32(stsc.start + 8 + 12 * e) - 1, per: view.getUint32(stsc.start + 12 + 12 * e) }));
    let i = 0;
    for (let c = 0, r = 0; c < chunks.length && i < n; c++) {
      while (r + 1 < runs.length && runs[r + 1].first <= c) r++;
      let at = chunks[c];
      for (let k = 0; k < (runs[r]?.per ?? 0) && i < n; k++, i++) { places[i] = at; at += sizes[i]; }
    }
    if (i < n) refuse('its chunks do not hold every frame');
  }

  if (fragments) isoFragments(fragments, view.getUint32(tkhd.start + (bytes[tkhd.start] === 1 ? 20 : 12)), { sizes, decode, durations, offsets, keys, places });
  if (!sizes.length) refuse('its video track has no frames');

  // The edit list: one entry at rate 1 is applied; any other is refused.
  let start = 0;
  let length = Infinity;
  const elst = path(bytes, trak, 'edts', 'elst');
  if (elst) {
    const version = bytes[elst.start];
    if (count(elst) !== 1) refuse('its edit list has more than one entry');
    const at = elst.start + 8;
    const segment = version === 1 ? Number(view.getBigUint64(at)) : view.getUint32(at);
    const media = version === 1 ? Number(view.getBigInt64(at + 8)) : view.getInt32(at + 4);
    const rate = view.getInt16(at + (version === 1 ? 16 : 8));
    const fraction = view.getInt16(at + (version === 1 ? 18 : 10));
    if (media === -1) refuse('its edit list starts with an empty edit');
    if (rate !== 1 || fraction !== 0) refuse('its edit list plays at another rate');
    start = media;
    if (segment > 0 && movieScale > 0) length = segment / movieScale;
  }
  // A frame is outside the edit where its time, counted from the edit's start, is before 0 or not before the edit's length,
  // also where it starts before the edit and ends inside it. Where the file has an edit list, the times are then moved, as
  // ffmpeg's reader moves them (its `mov_fix_index`), so that the first frame inside is at 0 where it is later: Chromium plays a
  // file through ffmpeg's reader. A file with none keeps its times (WB-55, round 2: a B-frame MP4 written with no edit list
  // starts at 0.083 in <video> and in ffprobe).
  // With negative composition offsets (a signed `ctts`), a frame's decode time is moved back by the most negative offset, as
  // ffmpeg's reader moves it, so that no frame is presented before it is decoded; its presentation time is not moved.
  // The frames of fragments that reader takes otherwise. It moves their presentation times on, by the same offset, and not their decode
  // times back. It moves no first frame to 0, and it passes over the edit's length. The times here are those it gives, and a file is
  // refused where it and the standard would leave out other frames, or where frames of both kinds are moved, each in its own way.
  let shift = 0;
  for (const off of offsets) if (off < shift) shift = off;
  if (fragments && n && (elst || shift)) refuse('it moves the times of frames both in its moov box and in fragments');
  if (fragments) start += shift;
  const frames = [];
  for (let i = 0; i < sizes.length; i++) {
    const time = (decode[i] + offsets[i] - start) / scale;
    if (fragments && time >= length) refuse('its edit list leaves out frames of its fragments');
    frames.push({
      decode: (decode[i] + shift - start) / scale,
      time,
      duration: durations[i] / scale,
      key: keys[i],
      outside: time < 0 || time >= length,
      offset: places[i],
      size: sizes[i],
    });
  }
  let first = Infinity; // a loop, not Math.min(...): a long video has more frames than a call takes arguments
  for (const frame of frames) if (!frame.outside && frame.time < first) first = frame.time;
  if (!Number.isFinite(first)) refuse('no frame of its video track lies inside its edit');
  if (elst && !fragments && first > 0) for (const frame of frames) { frame.time -= first; frame.decode -= first; }
  if (vp9) {
    const first = frames.find((f) => f.key) ?? refuse('its VP9 track has no key frame');
    return { container: 'mp4', codedWidth, codedHeight, rotation, flip, description: null, frames, vp9First: first, colour, codec: null };
  }
  return { container: 'mp4', codec, description, codedWidth, codedHeight, rotation, flip, colour, frames };
}

// ---- WebM and Matroska ----

const UNKNOWN = -1;
// The element IDs read, with their length markers kept, as Matroska's specification writes them.
const ID = {
  EBML: 0x1a45dfa3, DocType: 0x4282, Segment: 0x18538067, Info: 0x1549a966, TimecodeScale: 0x2ad7b1, Duration: 0x4489,
  Tracks: 0x1654ae6b, TrackEntry: 0xae, TrackNumber: 0xd7, TrackType: 0x83, CodecID: 0x86, CodecPrivate: 0x63a2,
  DefaultDuration: 0x23e383, Video: 0xe0, PixelWidth: 0xb0, PixelHeight: 0xba, Colour: 0x55b0, MatrixCoefficients: 0x55b1,
  Range: 0x55b9, TransferCharacteristics: 0x55ba, Primaries: 0x55bb, Projection: 0x7670, ContentEncodings: 0x6d80,
  Cluster: 0x1f43b675, Timecode: 0xe7, SimpleBlock: 0xa3, BlockGroup: 0xa0, Block: 0xa1, BlockDuration: 0x9b,
  ReferenceBlock: 0xfb,
};
// Elements that sit at the Segment's level: one of them ends a Cluster of unknown size.
const SEGMENT_LEVEL = new Set([0x114d9b74, ID.Info, ID.Tracks, ID.Cluster, 0x1c53bb6b, 0x1941a469, 0x1043a770, 0x1254c367, 0xec]);

/** A reader of a file by windows of it, for elements read one after another. */
function windowed(file, span = 1 << 18) {
  let from = 0;
  let bytes = new Uint8Array(0);
  return async (at, length) => {
    if (at < from || at + length > from + bytes.length) {
      from = at;
      bytes = await bytesOf(file, at, Math.max(span, length));
    }
    return bytes.subarray(at - from, at - from + length);
  };
}

/** An EBML number at `at` of `bytes`: { value, length }, the length marker kept (an ID) or taken off (a size). */
function vint(bytes, at, keep) {
  const first = bytes[at];
  if (first === undefined) return null;
  let length = 1;
  while (length <= 8 && !(first & (0x80 >> (length - 1)))) length++;
  if (length > 8 || at + length > bytes.length) return null;
  let value = keep ? first : first & (0xff >> length);
  let ones = value === (0xff >> length);
  for (let i = 1; i < length; i++) {
    value = value * 256 + bytes[at + i];
    if (bytes[at + i] !== 0xff) ones = false;
  }
  return { value: !keep && ones ? UNKNOWN : value, length };
}

const uint = (bytes) => bytes.reduce((v, b) => v * 256 + b, 0);
const float = (bytes) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return bytes.length === 4 ? view.getFloat32(0) : bytes.length === 8 ? view.getFloat64(0) : 0;
};

async function readMatroska(file, signal) {
  const read = windowed(file);
  /** The element header at `at`: { id, size (UNKNOWN for unknown), start (of its data), end }. */
  const header = async (at) => {
    const bytes = await read(at, Math.min(12, file.size - at));
    const id = vint(bytes, 0, true);
    const size = id && vint(bytes, id.length, false);
    if (!id || !size) refuse('an element header runs past the end of the file');
    const start = at + id.length + size.length;
    return { id: id.value, size: size.value, start, end: size.value === UNKNOWN ? UNKNOWN : start + size.value };
  };
  const data = async (element) => {
    if (element.size === UNKNOWN || element.size > 16 * 1024 * 1024) refuse('an element is too large to read');
    return Uint8Array.from(await read(element.start, element.size));
  };
  /** The children of a sized element, read whole. */
  const children = async (element) => {
    const out = [];
    for (let at = element.start; at < element.end;) {
      const c = await header(at);
      if (c.size === UNKNOWN) refuse('an element inside the track list has no size');
      out.push(c);
      at = c.end;
    }
    return out;
  };

  const ebml = await header(0);
  if (ebml.id !== ID.EBML || ebml.size === UNKNOWN) refuse('it has no EBML header');
  const docType = (await children(ebml)).find((c) => c.id === ID.DocType);
  const type = docType ? new TextDecoder().decode(await data(docType)) : 'matroska';
  if (type !== 'webm' && type !== 'matroska') refuse(`its document type is ${type}`);
  const segment = await header(ebml.end);
  if (segment.id !== ID.Segment) refuse('it has no Segment');
  const segmentEnd = segment.size === UNKNOWN ? file.size : Math.min(file.size, segment.end);

  let scale = 1e6; // nanoseconds a tick
  let duration = null;
  let track = null;
  const frames = [];
  for (let at = segment.start; at < segmentEnd;) {
    if (signal?.aborted) refuse('the save was stopped');
    const element = await header(at);
    if (element.id === ID.Info) {
      for (const c of await children(element)) {
        if (c.id === ID.TimecodeScale) scale = uint(await data(c));
        if (c.id === ID.Duration) duration = float(await data(c));
      }
    } else if (element.id === ID.Tracks) {
      for (const entry of (await children(element)).filter((c) => c.id === ID.TrackEntry)) {
        const found = await matroskaTrack(entry, children, data);
        if (found && !track) track = found;
      }
    } else if (element.id === ID.Cluster) {
      if (!track) refuse('a Cluster comes before the track list');
      at = await matroskaCluster(element, header, read, data, track, scale, frames, segmentEnd, signal);
      continue;
    }
    if (element.size === UNKNOWN) refuse('an element of unknown size that is not a Cluster');
    at = element.end;
  }
  if (!track) refuse('it has no video track');
  if (!frames.length) refuse('its video track has no frames');
  // A frame's duration is its BlockDuration, else the track's DefaultDuration, else the time to the next frame (in
  // presentation order); the last frame with none lasts to the file's Duration, or as long as the one before it.
  const order = frames.map((f, i) => i).sort((a, b) => frames[a].time - frames[b].time);
  order.forEach((index, k) => {
    const frame = frames[index];
    if (frame.duration !== null) return;
    if (track.defaultDuration) { frame.duration = track.defaultDuration; return; }
    const after = order[k + 1];
    if (after !== undefined) frame.duration = frames[after].time - frame.time;
    else if (duration !== null && (duration * scale) / 1e9 > frame.time) frame.duration = (duration * scale) / 1e9 - frame.time;
    else frame.duration = k > 0 ? frame.time - frames[order[k - 1]].time : 0;
  });
  let { codec, colour } = track;
  if (!codec) {
    // VP9 with no CodecPrivate: the codec string from the first key frame's header.
    const first = frames.find((f) => f.key) ?? refuse('its VP9 track has no key frame');
    const vp9 = vp9FromKeyFrame(await frameBytes(file, first));
    codec = vp9.codec;
    colour = colour ?? vp9.colour;
  }
  return { container: 'matroska', codec, description: track.description, codedWidth: track.codedWidth, codedHeight: track.codedHeight, rotation: 0, flip: false, colour, frames };
}

/** The first video TrackEntry's settings, or null for a track of another kind. */
async function matroskaTrack(entry, children, data) {
  const track = { number: null, type: null, id: null, private: null, defaultDuration: null, codedWidth: 0, codedHeight: 0, colour: null };
  for (const c of await children(entry)) {
    if (c.id === ID.TrackNumber) track.number = uint(await data(c));
    else if (c.id === ID.TrackType) track.type = uint(await data(c));
    else if (c.id === ID.CodecID) track.id = new TextDecoder().decode(await data(c)).replace(/\0+$/, '');
    else if (c.id === ID.CodecPrivate) track.private = await data(c);
    else if (c.id === ID.DefaultDuration) track.defaultDuration = uint(await data(c)) / 1e9;
    else if (c.id === ID.ContentEncodings) track.encoded = true;
    else if (c.id === ID.Video) {
      for (const v of await children(c)) {
        if (v.id === ID.PixelWidth) track.codedWidth = uint(await data(v));
        else if (v.id === ID.PixelHeight) track.codedHeight = uint(await data(v));
        else if (v.id === ID.Projection) track.projection = true;
        else if (v.id === ID.Colour) {
          const tags = {};
          for (const k of await children(v)) {
            if ([ID.MatrixCoefficients, ID.Range, ID.TransferCharacteristics, ID.Primaries].includes(k.id)) tags[k.id] = uint(await data(k));
          }
          const range = tags[ID.Range] === 2 ? true : tags[ID.Range] === 1 ? false : null;
          track.colour = colourFrom(tags[ID.Primaries], tags[ID.TransferCharacteristics], tags[ID.MatrixCoefficients], range);
        }
      }
    }
  }
  if (track.type !== 1) return null;
  if (track.encoded) refuse('its video track is compressed or encrypted by the container');
  if (track.projection) refuse('its video track has a projection');
  let codec = null;
  let description = null;
  if (track.id === 'V_VP8') codec = 'vp8';
  else if (track.id === 'V_VP9') {
    // A CodecPrivate of VP9 holds features (profile 1, level 2, bit depth 3); where it is absent the key frame says.
    if (track.private?.length) {
      const features = {};
      for (let at = 0; at + 2 < track.private.length; at += 2 + track.private[at + 1]) features[track.private[at]] = track.private[at + 2];
      if (features[1] !== undefined && features[2] && features[3]) codec = `vp09.${two(features[1])}.${two(features[2])}.${two(features[3])}`;
    }
  } else if (track.id === 'V_AV1') {
    if (!track.private) refuse('its AV1 track has no configuration');
    description = track.private;
    codec = av1Codec(description);
  } else if (track.id === 'V_MPEG4/ISO/AVC') {
    if (!track.private) refuse('its H.264 track has no configuration');
    description = track.private;
    codec = avcCodec('avc1', description);
  } else refuse(`its video is ${track.id}, which this reader does not read`);
  return { ...track, codec, description };
}

/**
 * Reads the blocks of one Cluster into `frames` and gives where the next element starts. A Cluster of unknown size (as a
 * `MediaRecorder` writes it) ends at the next element of the Segment's level or at the file's end.
 */
async function matroskaCluster(cluster, header, read, data, track, scale, frames, segmentEnd, signal) {
  const end = cluster.size === UNKNOWN ? segmentEnd : Math.min(cluster.end, segmentEnd);
  let base = 0;
  let at = cluster.start;
  const block = async (element, simple, blockDuration, reference) => {
    const head = await read(element.start, Math.min(element.size, 16));
    const number = vint(head, 0, false);
    if (!number) refuse('a block has no track number');
    if (number.value !== track.number) return;
    const relative = (head[number.length] << 24 >> 16) | head[number.length + 1];
    const flags = head[number.length + 2];
    if (flags & 0x06) refuse('its frames are laced');
    const offset = element.start + number.length + 3;
    const time = ((base + relative) * scale) / 1e9;
    frames.push({
      decode: time,
      time,
      duration: blockDuration === null ? null : (blockDuration * scale) / 1e9,
      key: simple ? (flags & 0x80) !== 0 : !reference,
      outside: false,
      offset,
      size: element.end - offset,
    });
  };
  while (at < end) {
    if (signal?.aborted) refuse('the save was stopped');
    const element = await header(at);
    if (cluster.size === UNKNOWN && SEGMENT_LEVEL.has(element.id)) return at;
    if (element.size === UNKNOWN) refuse('an element inside a Cluster has no size');
    if (element.id === ID.Timecode) base = uint(await data(element));
    else if (element.id === ID.SimpleBlock) await block(element, true, null, false);
    else if (element.id === ID.BlockGroup) {
      let inner = null;
      let blockDuration = null;
      let reference = false;
      for (let c = element.start; c < element.end;) {
        const e = await header(c);
        if (e.size === UNKNOWN) refuse('an element inside a BlockGroup has no size');
        if (e.id === ID.Block) inner = e;
        else if (e.id === ID.BlockDuration) blockDuration = uint(await data(e));
        else if (e.id === ID.ReferenceBlock) reference = true;
        c = e.end;
      }
      if (inner) await block(inner, false, blockDuration, reference);
    }
    at = element.end;
  }
  return end;
}

/** Gives the codec string of an MP4's VP9 track that has no `vpcC`, from its first key frame, read from the file. */
async function finishTrack(file, track) {
  if (track.codec) return track;
  const vp9 = vp9FromKeyFrame(await frameBytes(file, track.vp9First));
  const { vp9First, ...rest } = track;
  return { ...rest, codec: vp9.codec, colour: track.colour ?? vp9.colour };
}
