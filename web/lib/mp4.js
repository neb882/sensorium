// The page's own MP4 writer (WB-72): H.264 picture and AAC sound, the two that phones, chats and older players show. It takes
// what WebmWriter (lib/webm.js) takes, in the same calls, and `finish` gives the file as a Blob of type video/mp4.
//
// The file is not fragmented. The whole save is held in memory before it is offered, so every size and place is known, and the
// index (`moov`) is written before the frames (`mdat`): a player starts before it has read the whole file, and a program that
// knows no fragments reads it too. Written after ISO/IEC 14496-12 (the boxes), 14496-15 (`avcC`) and 14496-1 (`esds`).
//
// What the browsers get wrong is not used. The H.264 is asked for with start codes (WebCodecs' `avc: { format: 'annexb' }`), and
// `avcC` is made here from the parameter sets of the first key frame [Firefox writes a malformed one: bugzilla.mozilla.org
// 2031056]. The two bytes that say what the AAC is are made here from its rate and channels [Safari 26 and 27.0 give a whole
// `esds` in their place: bugs.webkit.org 302253].

const SCALE = 90000; // units a second of the movie and the picture: a frame's time is within 6 millionths of a second
const CHUNK = 0.5; // seconds of a track laid together before the other track's turn
const MOST_BYTES = 2 ** 32; // places in the file are written in 32 bits
export const AAC_FRAME = 1024; // samples in an AAC packet
/**
 * The samples an AAC encoder puts before the sound, which the edit list has a player leave out. WebCodecs does not say how many, and
 * encoders differ from 1,024 to 2,112. This is guessed: the sound may stand up to 21 milliseconds early or 1 late.
 */
export const AAC_DELAY = 2048;

const RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
const MATRIX = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6, 'bt2020-ncl': 9 };
const TRANSFER = { bt709: 1, smpte170m: 6, linear: 8, 'iec61966-2-1': 13, pq: 16, hlg: 18 };
const PRIMARIES = { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9, smpte432: 12 };

const u8 = (...v) => Uint8Array.from(v);
const u16 = (v) => u8(v >>> 8, v);
const u32 = (v) => u8(v >>> 24, v >>> 16, v >>> 8, v);
const text = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const zeros = (n) => new Uint8Array(n);
const lengthOf = (parts) => (parts instanceof Uint8Array ? parts.length : parts.reduce((sum, p) => sum + lengthOf(p), 0));
/** A box: its length, its four letters and what is in it, a Uint8Array or a list of them, nested as they come. */
const box = (name, ...body) => [u32(8 + lengthOf(body)), text(name), body];
/** A box with a version and flags. */
const full = (name, version, flags, ...body) => box(name, u8(version, flags >>> 16, flags >>> 8, flags), body);

/** A table of 32-bit numbers. */
function numbers(values) {
  const out = new Uint8Array(values.length * 4);
  const view = new DataView(out.buffer);
  values.forEach((v, i) => view.setUint32(i * 4, v));
  return out;
}

/** The units of an H.264 picture written with start codes (00 00 01, or 00 00 00 01), without the codes. */
export function nalUnits(data) {
  const starts = [];
  for (let i = 0; i + 2 < data.length; i++) {
    if (data[i] === 0 && data[i + 1] === 0 && data[i + 2] === 1) { starts.push(i); i += 2; }
  }
  return starts.map((start, k) => {
    let end = k + 1 < starts.length ? starts[k + 1] : data.length;
    while (end > start + 3 && data[end - 1] === 0) end -= 1; // the zeros before the next start code are not the unit's: a unit ends in a 1 bit
    return data.subarray(start + 3, end);
  }).filter((unit) => unit.length);
}

const SPS = 7; // the kinds of unit told apart here: the two parameter sets
const PPS = 8;
const DELIMITER = 9; // and the mark that begins a picture
const kind = (unit) => unit[0] & 0x1f;
const equal = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

/** The `avcC` of a track from its first key frame's parameter sets, two lists of units. The page's pictures are 4:2:0 at 8 bits. */
export function avcRecord(sps, pps) {
  const [first] = sps;
  const sized = (unit) => [u16(unit.length), unit];
  const high = ![66, 77, 88].includes(first[1]);
  return box('avcC', u8(1, first[1], first[2], first[3], 0xff, 0xe0 | sps.length), sps.map(sized), u8(pps.length), pps.map(sized), high ? u8(0xfd, 0xf8, 0xf8, 0) : []);
}

/** What an AAC-LC track is, in two bytes (AudioSpecificConfig): the kind, the rate's place in the list, and the channels. */
export function aacConfig(rate, channels) {
  const index = RATES.indexOf(rate);
  if (index < 0) throw new Error(`AAC has no rate of ${rate}`);
  return u16((2 << 11) | (index << 7) | (channels << 3));
}

/** The runs of equal values in a list, as pairs [how many, the value]. */
function runs(values) {
  const out = [];
  for (const v of values) { if (out.length && out.at(-1)[1] === v) out.at(-1)[0] += 1; else out.push([1, v]); }
  return out;
}

const IDENTITY = numbers([0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000]);

export class Mp4Writer {
  /**
   * `video` is { width, height, colour }, with `colour` as `COLOUR` of lib/save-video.js. `audio`, when there is sound, is
   * { sampleRate, channels, bitrate, delay }: `delay` is the samples the encoder put before the sound, AAC_DELAY where not given.
   */
  constructor({ video, audio = null }) {
    this.video = video;
    this.audio = audio;
    this.pictures = []; // { data (parts), size, time, key }
    this.packets = []; // the same, of the sound
    this.sps = []; // the parameter sets of the first key frame, each once
    this.pps = [];
    this.differs = false; // whether a set that is not among them has been written
  }

  /** A picture chunk with start codes: its bytes, its time in microseconds and whether it is a key frame. In the encoder's order. */
  addVideo(data, microseconds, key) {
    const units = nalUnits(data);
    const known = (u) => [...this.sps, ...this.pps].some((set) => equal(u, set));
    if (!this.pictures.length) {
      for (const u of units) {
        const sets = { [SPS]: this.sps, [PPS]: this.pps }[kind(u)];
        if (sets && !known(u)) sets.push(u.slice());
      }
      if (!this.sps.length || !this.pps.length) throw new Error('the first H.264 picture has no parameter sets');
    }
    // The parameter sets stand in `avcC`. A copy of them in a picture is left out, until a set that differs has come: from that picture on
    // every set stays, since a stream that goes back to its first sets has to say so.
    this.differs ||= units.some((u) => [SPS, PPS].includes(kind(u)) && !known(u));
    const kept = units.filter((u) => kind(u) !== DELIMITER && (this.differs || !known(u)));
    const parts = kept.map((u) => [u32(u.length), u]);
    this.pictures.push({ data: parts, size: lengthOf(parts), time: Math.round((microseconds * SCALE) / 1e6), key: Boolean(key) });
  }

  /** A sound packet: its bytes. Each lasts AAC_FRAME samples, one after another. */
  addAudio(data) {
    if (!this.audio) throw new Error('this file was made without sound');
    this.packets.push({ data, size: data.length, time: this.packets.length * AAC_FRAME, key: true });
  }

  get videoFrames() { return this.pictures.length; }

  /**
   * A track's box. `samples` are in the order they are read, `steps` how long each is read for, `late` how long after its reading each
   * is shown, and `chunks` the runs of them that lie together. The edit shows `shown` of the movie's units from `from` of the track's.
   */
  track({ id, samples, chunks, scale, length, from, shown, steps, late, sound }) {
    const { video, audio } = this;
    const { colour } = video;
    const entry = sound
      ? box('mp4a', zeros(6), u16(1), zeros(8), u16(audio.channels), u16(16), zeros(4), u32(audio.sampleRate * 65536), this.descriptor())
      : box('avc1', zeros(6), u16(1), zeros(16), u16(video.width), u16(video.height), u32(0x480000), u32(0x480000), zeros(4), u16(1), zeros(32), u16(24), u16(0xffff), avcRecord(this.sps, this.pps),
        colour ? box('colr', text('nclx'), u16(PRIMARIES[colour.primaries] ?? 2), u16(TRANSFER[colour.transfer] ?? 2), u16(MATRIX[colour.matrix] ?? 2), u8(colour.fullRange ? 0x80 : 0)) : []);
    const times = runs(steps);
    const lates = late.some((v) => v) ? runs(late) : [];
    const perChunk = [];
    chunks.forEach((c, i) => { if (!i || c.count !== chunks[i - 1].count) perChunk.push(i + 1, c.count, 1); });
    const keys = samples.flatMap((s, i) => (s.key ? [i + 1] : []));
    return box('trak',
      full('tkhd', 0, 3, zeros(8), u32(id), zeros(4), u32(shown), zeros(8), u16(0), u16(0), u16(sound ? 0x100 : 0), u16(0), IDENTITY, u32(sound ? 0 : video.width * 65536), u32(sound ? 0 : video.height * 65536)),
      box('edts', full('elst', 0, 0, u32(1), u32(shown), u32(from), u16(1), u16(0))),
      box('mdia',
        full('mdhd', 0, 0, zeros(8), u32(scale), u32(length), u16(0x55c4), u16(0)),
        full('hdlr', 0, 0, zeros(4), text(sound ? 'soun' : 'vide'), zeros(12), text(sound ? 'sound\0' : 'picture\0')),
        box('minf',
          sound ? full('smhd', 0, 0, zeros(4)) : full('vmhd', 0, 1, zeros(8)),
          box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
          box('stbl',
            full('stsd', 0, 0, u32(1), entry),
            full('stts', 0, 0, u32(times.length), numbers(times.flat())),
            lates.length ? full('ctts', 0, 0, u32(lates.length), numbers(lates.flat())) : [],
            sound || keys.length === samples.length ? [] : full('stss', 0, 0, u32(keys.length), numbers(keys)),
            full('stsc', 0, 0, u32(perChunk.length / 3), numbers(perChunk)),
            full('stsz', 0, 0, u32(0), u32(samples.length), numbers(samples.map((s) => s.size))),
            full('stco', 0, 0, u32(chunks.length), numbers(chunks.map((c) => c.at)))))));
  }

  /** The `esds` of the sound: three descriptors one in another, the innermost `aacConfig`. */
  descriptor() {
    const part = (tag, ...body) => [u8(tag, lengthOf(body)), body];
    const rate = this.audio.bitrate ?? 0;
    return full('esds', 0, 0, part(3, u16(2), u8(0), part(4, u8(0x40, 0x15), zeros(3), u32(rate), u32(rate), part(5, aacConfig(this.audio.sampleRate, this.audio.channels))), part(6, u8(2))));
  }

  /** The picture's track: each picture at its own time, whatever order the encoder gave them in. */
  pictureTrack(movie) {
    // The first picture is on show from 0, whatever its own time: a chosen video's first frame often stands a few milliseconds in, and
    // a gap at the start needs an empty edit, which this page's own reader (lib/demux.js) refuses, and so may a player.
    const first = this.pictures.reduce((least, p) => Math.min(least, p.time), Infinity);
    const times = this.pictures.map((p) => (p.time === first ? 0 : p.time));
    // Pictures stored in another order than they are shown in are read at the sorted times and shown `late` after them. `shift` keeps
    // every `late` at 0 or above, and the edit takes it off again. [No browser tried makes such pictures. A phone's encoder might.]
    const shown = [...times].sort((a, b) => a - b);
    const shift = times.reduce((most, t, i) => Math.max(most, shown[i] - t), 0);
    const steps = shown.map((t, i) => Math.max(1, (i + 1 < shown.length ? shown[i + 1] : movie) - t));
    return {
      id: 1, sound: false, scale: SCALE, samples: this.pictures, from: shift, shown: movie, steps,
      late: times.map((t, i) => t - shown[i] + shift),
      length: steps.reduce((sum, v) => sum + v, 0),
      at: (i) => shown[i] / SCALE,
    };
  }

  /** The sound's track: its packets one after another, without the samples before the sound. */
  soundTrack(movie) {
    const { sampleRate, delay = AAC_DELAY } = this.audio;
    const length = this.packets.length * AAC_FRAME;
    return {
      id: 2, sound: true, scale: sampleRate, samples: this.packets, from: delay, length,
      shown: Math.min(movie, Math.max(0, Math.round(((length - delay) * SCALE) / sampleRate))), // sound can end before the picture does
      steps: new Array(this.packets.length).fill(AAC_FRAME),
      late: [],
      at: (i) => (i * AAC_FRAME) / sampleRate,
    };
  }

  /** The file, `seconds` long, as a Blob. The parts are given to it as they are, and the whole is never copied once more. */
  finish(seconds) {
    if (!this.pictures.length) throw new Error('this file has no picture');
    const movie = Math.round(seconds * SCALE);
    const tracks = [this.pictureTrack(movie)];
    if (this.packets.length) tracks.push(this.soundTrack(movie));
    // Each track is cut into chunks of CHUNK seconds, and the chunks of the two are laid by time.
    for (const track of tracks) {
      track.chunks = [];
      track.samples.forEach((sample, i) => {
        const at = track.at(i);
        const last = track.chunks.at(-1);
        if (last && at - last.from < CHUNK) last.count += 1;
        else track.chunks.push({ track, from: at, first: i, count: 1, at: 0 });
      });
    }
    const chunks = tracks.flatMap((track) => track.chunks).sort((a, b) => a.from - b.from || a.track.id - b.track.id);
    const head = box('ftyp', text('isom'), u32(0x200), text('isomiso2avc1mp41'));
    const index = () => box('moov',
      full('mvhd', 0, 0, zeros(8), u32(SCALE), u32(movie), u32(0x10000), u16(0x100), zeros(10), IDENTITY, zeros(24), u32(tracks.length + 1)),
      tracks.map((track) => this.track(track)));
    // The index is as long whatever the places in it are, so it is made once to be measured and once with them.
    const from = lengthOf(head) + lengthOf(index()) + 8;
    let at = from;
    const body = [];
    for (const chunk of chunks) {
      chunk.at = at;
      for (const sample of chunk.track.samples.slice(chunk.first, chunk.first + chunk.count)) { body.push(sample.data); at += sample.size; }
    }
    if (at >= MOST_BYTES) throw new Error('it is over 4 GB, more than an MP4 file made here can hold. Save it at a smaller size, or as a WebM');
    return new Blob([head, index(), u32(at - from + 8), text('mdat'), body].flat(Infinity), { type: 'video/mp4' });
  }
}
