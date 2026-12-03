// A small WebM writer (WB-27): the page's own, so that saving a video loads no script from another site. It takes the
// chunks that WebCodecs' encoders give (VP8 or VP9 picture, Opus sound) and writes one WebM file in memory: the EBML
// header, then a Segment of a SeekHead, Info, Tracks, Clusters of SimpleBlocks and Cues. It reads numbers and bytes and
// nothing else (no graphics, no page).
//
// Times are in milliseconds in the file (a TimecodeScale of 1,000,000 nanoseconds). A Cluster starts at each key frame of
// the picture and at least every CLUSTER_MS, so that a block's time from its cluster always fits the 16 bits it is given.
// Every block of the file is in time order, picture before sound at the same millisecond.

const CLUSTER_MS = 5000;

// Element IDs, from the Matroska specification (the bytes of each ID as they are written).
const ID = {
  EBML: 0x1a45dfa3, EBMLVersion: 0x4286, EBMLReadVersion: 0x42f7, EBMLMaxIDLength: 0x42f2, EBMLMaxSizeLength: 0x42f3,
  DocType: 0x4282, DocTypeVersion: 0x4287, DocTypeReadVersion: 0x4285,
  Segment: 0x18538067, SeekHead: 0x114d9b74, Seek: 0x4dbb, SeekID: 0x53ab, SeekPosition: 0x53ac,
  Info: 0x1549a966, TimecodeScale: 0x2ad7b1, MuxingApp: 0x4d80, WritingApp: 0x5741, Duration: 0x4489,
  Tracks: 0x1654ae6b, TrackEntry: 0xae, TrackNumber: 0xd7, TrackUID: 0x73c5, TrackType: 0x83, FlagLacing: 0x9c,
  CodecID: 0x86, CodecPrivate: 0x63a2, DefaultDuration: 0x23e383, CodecDelay: 0x56aa, SeekPreRoll: 0x56bb,
  Video: 0xe0, PixelWidth: 0xb0, PixelHeight: 0xba, Colour: 0x55b0, MatrixCoefficients: 0x55b1, Range: 0x55b9,
  TransferCharacteristics: 0x55ba, Primaries: 0x55bb,
  Audio: 0xe1, SamplingFrequency: 0xb5, Channels: 0x9f,
  Cluster: 0x1f43b675, Timecode: 0xe7, SimpleBlock: 0xa3,
  Cues: 0x1c53bb6b, CuePoint: 0xbb, CueTime: 0xb3, CueTrackPositions: 0xb7, CueTrack: 0xf7, CueClusterPosition: 0xf1,
};

// WebCodecs' names for a colour space (VideoColorSpaceInit) as the numbers of Matroska's Colour element (ISO/IEC 23091-4).
const MATRIX = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6, 'bt2020-ncl': 9 };
const TRANSFER = { bt709: 1, smpte170m: 6, linear: 8, 'iec61966-2-1': 13, pq: 16, hlg: 18 };
const PRIMARIES = { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9, smpte432: 12 };

const text = new TextEncoder();

function idBytes(id) {
  const out = [];
  for (let v = id; v > 0; v = Math.floor(v / 256)) out.unshift(v & 0xff);
  return Uint8Array.from(out);
}

/** A size as an EBML variable-length number, in the fewest bytes (never the reserved all-ones value). */
function sizeBytes(size) {
  for (let length = 1; length <= 8; length++) {
    if (size < 2 ** (7 * length) - 1) {
      const out = new Uint8Array(length);
      let v = size;
      for (let i = length - 1; i >= 0; i--) { out[i] = v % 256; v = Math.floor(v / 256); }
      out[0] |= 0x80 >> (length - 1);
      return out;
    }
  }
  throw new RangeError(`a size of ${size} bytes is too large for this writer`);
}

/** An unsigned whole number in `length` bytes, or in the fewest. */
function uintBytes(value, length = 0) {
  const out = [];
  for (let v = value; v > 0; v = Math.floor(v / 256)) out.unshift(v % 256);
  while (out.length < Math.max(length, 1)) out.unshift(0);
  return Uint8Array.from(out);
}

function floatBytes(value) {
  const out = new Uint8Array(8);
  new DataView(out.buffer).setFloat64(0, value);
  return out;
}

/** The length of a list of parts (Uint8Arrays, or lists of them, nested). */
function lengthOf(parts) {
  return Array.isArray(parts) ? parts.reduce((sum, part) => sum + lengthOf(part), 0) : parts.length;
}

/** An element: its ID, its size and its body (a Uint8Array, or a list of parts). */
function element(id, body) {
  return [idBytes(id), sizeBytes(lengthOf(body)), body];
}
const uint = (id, value, length) => element(id, uintBytes(value, length));
const float = (id, value) => element(id, floatBytes(value));
const string = (id, value) => element(id, text.encode(value));

function flatten(parts, out, at = 0) {
  if (!Array.isArray(parts)) { out.set(parts, at); return at + parts.length; }
  for (const part of parts) at = flatten(part, out, at);
  return at;
}

function bytesOf(data) {
  if (data instanceof Uint8Array) return data;
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  return new Uint8Array(data);
}

/** The bytes of an EncodedVideoChunk or EncodedAudioChunk. */
export function chunkBytes(chunk) {
  const out = new Uint8Array(chunk.byteLength);
  chunk.copyTo(out);
  return out;
}

/**
 * The OpusHead of RFC 7845 for a stream of `channels` at `sampleRate`, with `preSkip` samples (at 48 kHz) to drop at the
 * start: for an encoder that gives no description of its own.
 */
export function opusHead(channels, sampleRate, preSkip = 312) {
  const out = new Uint8Array(19);
  out.set(text.encode('OpusHead'));
  const view = new DataView(out.buffer);
  view.setUint8(8, 1);
  view.setUint8(9, channels);
  view.setUint16(10, preSkip, true);
  view.setUint32(12, sampleRate, true);
  view.setInt16(16, 0, true);
  view.setUint8(18, 0);
  return out;
}

/** The pre-skip of an OpusHead, in samples at 48 kHz. */
export const opusPreSkip = (head) => new DataView(head.buffer, head.byteOffset, head.byteLength).getUint16(10, true);

/**
 * Writes one WebM file. `video` is { codec: 'V_VP8' or 'V_VP9', width, height, fps, colour (a VideoColorSpaceInit, or
 * null) }; `audio`, when there is sound, is { sampleRate, channels, head (the OpusHead) }. Add each chunk in the order the
 * encoder gives it; `finish(durationSeconds)` returns the file as a Blob of type video/webm.
 */
export class WebmWriter {
  constructor({ video, audio = null }) {
    this.video = video;
    this.audio = audio;
    this.blocks = []; // { track, ms, key, data }
  }

  /** A picture chunk: its bytes, its time in microseconds and whether it is a key frame. */
  addVideo(data, microseconds, key) {
    this.blocks.push({ track: 1, ms: Math.round(microseconds / 1000), key: Boolean(key), data: bytesOf(data) });
  }

  /** A sound chunk: its bytes and its time in microseconds. Every Opus packet stands alone. */
  addAudio(data, microseconds) {
    if (!this.audio) throw new Error('this file was made without sound');
    this.blocks.push({ track: 2, ms: Math.max(0, Math.round(microseconds / 1000)), key: true, data: bytesOf(data) });
  }

  get videoFrames() {
    return this.blocks.filter((b) => b.track === 1).length;
  }

  tracks() {
    const { video, audio } = this;
    const colour = video.colour
      ? [
        video.colour.matrix in MATRIX ? uint(ID.MatrixCoefficients, MATRIX[video.colour.matrix]) : [],
        typeof video.colour.fullRange === 'boolean' ? uint(ID.Range, video.colour.fullRange ? 2 : 1) : [],
        video.colour.transfer in TRANSFER ? uint(ID.TransferCharacteristics, TRANSFER[video.colour.transfer]) : [],
        video.colour.primaries in PRIMARIES ? uint(ID.Primaries, PRIMARIES[video.colour.primaries]) : [],
      ]
      : [];
    const entries = [element(ID.TrackEntry, [
      uint(ID.TrackNumber, 1),
      uint(ID.TrackUID, 1),
      uint(ID.TrackType, 1),
      uint(ID.FlagLacing, 0),
      string(ID.CodecID, video.codec),
      video.fps ? uint(ID.DefaultDuration, Math.round(1e9 / video.fps)) : [],
      element(ID.Video, [uint(ID.PixelWidth, video.width), uint(ID.PixelHeight, video.height), lengthOf(colour) ? element(ID.Colour, colour) : []]),
    ])];
    if (audio) {
      entries.push(element(ID.TrackEntry, [
        uint(ID.TrackNumber, 2),
        uint(ID.TrackUID, 2),
        uint(ID.TrackType, 2),
        uint(ID.FlagLacing, 0),
        string(ID.CodecID, 'A_OPUS'),
        element(ID.CodecPrivate, audio.head),
        uint(ID.CodecDelay, Math.round((opusPreSkip(audio.head) / 48000) * 1e9)),
        uint(ID.SeekPreRoll, 80000000),
        element(ID.Audio, [float(ID.SamplingFrequency, audio.sampleRate), uint(ID.Channels, audio.channels)]),
      ]));
    }
    return element(ID.Tracks, entries);
  }

  /** The file, `seconds` long, as a Blob. */
  finish(seconds) {
    // In time order, picture before sound at the same millisecond; the sort keeps the order chunks were added in otherwise.
    const blocks = this.blocks.map((b, i) => ({ ...b, i })).sort((a, b) => a.ms - b.ms || a.track - b.track || a.i - b.i);
    const clusters = []; // { ms, blocks }
    for (const block of blocks) {
      const last = clusters.at(-1);
      const fresh = !last || (block.track === 1 && block.key && last.blocks.some((b) => b.track === 1)) || block.ms - last.ms >= CLUSTER_MS || block.ms - last.ms > 32767;
      if (fresh) clusters.push({ ms: block.ms, blocks: [block] }); else last.blocks.push(block);
    }
    const clusterParts = clusters.map((cluster) => element(ID.Cluster, [
      uint(ID.Timecode, cluster.ms),
      cluster.blocks.map((b) => {
        const head = new Uint8Array(4);
        head[0] = 0x80 | b.track; // the track number as a one-byte variable-length number
        new DataView(head.buffer).setInt16(1, b.ms - cluster.ms);
        head[3] = b.key ? 0x80 : 0;
        return element(ID.SimpleBlock, [head, b.data]);
      }),
    ]));

    const info = element(ID.Info, [
      uint(ID.TimecodeScale, 1000000),
      string(ID.MuxingApp, 'sensorium'),
      string(ID.WritingApp, 'sensorium'),
      float(ID.Duration, seconds * 1000),
    ]);
    const tracks = this.tracks();
    // The SeekHead's positions are written in 8 bytes each, so that its length is known before the positions are.
    const seekHead = (positions) => element(ID.SeekHead, positions.map(([id, at]) => element(ID.Seek, [element(ID.SeekID, idBytes(id)), uint(ID.SeekPosition, at, 8)])));
    const headLength = lengthOf(seekHead([[ID.Info, 0], [ID.Tracks, 0], [ID.Cues, 0]]));
    const infoAt = headLength;
    const tracksAt = infoAt + lengthOf(info);
    let at = tracksAt + lengthOf(tracks);
    const cuePoints = [];
    clusters.forEach((cluster, k) => {
      if (cluster.blocks.some((b) => b.track === 1 && b.key)) {
        cuePoints.push(element(ID.CuePoint, [uint(ID.CueTime, cluster.ms), element(ID.CueTrackPositions, [uint(ID.CueTrack, 1), uint(ID.CueClusterPosition, at)])]));
      }
      at += lengthOf(clusterParts[k]);
    });
    const cues = cuePoints.length ? element(ID.Cues, cuePoints) : [];
    const segmentBody = [seekHead([[ID.Info, infoAt], [ID.Tracks, tracksAt], [ID.Cues, at]]), info, tracks, clusterParts, cues];

    const header = element(ID.EBML, [
      uint(ID.EBMLVersion, 1),
      uint(ID.EBMLReadVersion, 1),
      uint(ID.EBMLMaxIDLength, 4),
      uint(ID.EBMLMaxSizeLength, 8),
      string(ID.DocType, 'webm'),
      uint(ID.DocTypeVersion, 4),
      uint(ID.DocTypeReadVersion, 2),
    ]);
    const all = [header, element(ID.Segment, segmentBody)];
    const out = new Uint8Array(lengthOf(all));
    flatten(all, out);
    return new Blob([out], { type: 'video/webm' });
  }
}
