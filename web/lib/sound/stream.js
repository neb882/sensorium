// The page's own sounds for the room, made live for headphones (AU-21): the made sounds of a profile's `sound` list
// (`knocks`, `heartbeat`, `tinnitus`, `static` and the voices of `auditory-hallucination`), each cut in place (its `maker`),
// at levels that follow the room as the microphone hears it, and held to a loudness guard of their own (`StreamGuard`). No
// sample of the microphone is kept, played or sent: only its block measures (`RoomBlocks`, live.js) come here. Nothing here
// uses a Web Audio node, so that node runs it in the tests (web/tests/live-sound.test.mjs) and a worker runs it in the page
// (`stream-worker.js`).
//
// The stream's sample 0 is the start of the first block of the room heard after the box is ticked. Every figure below is
// guessed unless it says otherwise.

import { courseHeard, valuesOf } from '../profile.js';
import { versionSeed } from '../seed.js';
import { StreamValues, wheelFactor, withPlaces } from './render.js';
import {
  BEYOND, FULL, HELD_BLOCKS, HOLD_BLOCKS, QUIET_LEVEL, QUIET_PEAK, TONE_QUIET, TONE_UNDER, WINDOW_BLOCKS,
  blockLength, highBandCoefficients, toneStepRuns,
} from './guard.js';
import { BEFORE as LEVEL_BEFORE, FRAME_WORK } from './auditory-hallucination.js';
import { SHARE, peakReach, pyRound } from './modal.js';
import * as knocks from './knocks.js';
import * as heartbeat from './heartbeat.js';
import * as tinnitus from './tinnitus.js';
import * as noiseBand from './static.js';
import * as voices from './auditory-hallucination.js';

/** The effects of a `sound` list that make a sound of their own, the ones the stream plays, by name. */
export const MADE = new Map([knocks, heartbeat, tinnitus, noiseBand, voices].map((module) => [module.name, module]));

// The guard's tops: whatever the room, the stream's caps are never over a level of -20 dB of full scale, a sample of -6 dB
// and a high band of -32 dB (guessed).
export const TOP_LEVEL = 10 ** (-20 / 20);
export const TOP_PEAK = 10 ** (-6 / 20);
export const TOP_TONE = 10 ** (-32 / 20);
// The tone gain holds each 0.4-second window of the high band of what is played this far under the held cap: 0.1 dB
// (guessed).
export const TONE_MARGIN = 10 ** (-0.1 / 20);
// The look-ahead of the level and the tone gains, in blocks: the guard's own window (0.4 seconds).
export const LOOK = WINDOW_BLOCKS;
// A block is played once this many blocks after it are made: the look-ahead, and two more for the caps a gain reads
// (the caps of block j are known once the room is heard to block j + 80).
export const DELAY = LOOK + 2;
// After a tick the first second is heard only, then the made sound fades in over 2 seconds (guessed).
export const HEARD_FIRST = 1.0;
export const FADE_IN = 2.0;
// A phrase of the voices is made up to this far ahead of the room's measures, in seconds (guessed).
export const AHEAD = 1.0;
// The room's silence counted before the stream's start, in blocks (8 seconds): the held windows have it.
export const SILENCE = HELD_BLOCKS;
// When the made sound falls this far behind the room, in seconds, the stream starts afresh (guessed): a slow device's delay
// does not grow without limit.
export const BEHIND = 1.0;
// After falling behind, the room's blocks older than this, in seconds, are dropped unheard until a fresh one comes (guessed).
export const CAUGHT_UP = 0.1;

/** A number the guard can hold: what is not finite, or beyond `BEYOND` either way, becomes 0, as guard.js's first step. */
export const finite = (v) => (Number.isFinite(v) && Math.abs(v) <= BEYOND ? v : 0.0);

/** Whether the made sound is shut at the intensity set and the sound box: nothing made is then heard. */
export const shutBy = (settings) => settings.on === false || !(settings.intensity > 0);

/** The entries of a profile's `sound` list that the stream plays: `{ use, place }`, `place` its index in the whole list. */
export function madeEntries(profile) {
  return (profile?.sound ?? []).map((use, place) => ({ use, place })).filter(({ use }) => MADE.has(use.effect.name));
}

/** True when a profile's `sound` list has one of the five made sounds. */
export const makesSound = (profile) => madeEntries(profile).length > 0;

/**
 * The intensity of the stream at camera time `seconds`: the camera's course (`{ rise, fall: 0, length: 0 }`, its come-up)
 * read as a clip's sound reads it (`courseHeard`), with the profile's `comeup` and `comedown`. `settle`'s swell is not taken.
 */
export function streamIntensity(profile, settings, seconds) {
  return courseHeard(settings.intensity, seconds, { rise: settings.rise ?? 0, fall: 0, length: 0 }, profile.comedown ?? null, profile.comeup ?? null);
}

/** A fixed number of the latest values of a series, read by their index from its start; 0 before the start. */
class Series {
  constructor(size, width = 1) {
    this.size = size;
    this.width = width;
    this.data = new Float64Array(size * width);
    this.count = 0;
  }

  push(values) {
    const at = (this.count % this.size) * this.width;
    for (let c = 0; c < this.width; c++) this.data[at + c] = typeof values === 'number' ? values : values[c];
    this.count += 1;
  }

  at(k, c = 0) {
    if (k < 0) return 0.0;
    if (k >= this.count || k < this.count - this.size) throw new Error(`block ${k} is not kept (${this.count} made)`);
    return this.data[(k % this.size) * this.width + c];
  }
}

/**
 * The loudness guard on a stream (AU-21). `room(measure)` takes the room's blocks in order (`{ whole, E, W, peak }`, by
 * channel) and `made(block)` the made sound's blocks in order; `gain(i)` is block `i`'s gain, the smallest of the level,
 * peak and tone gains, once the made blocks to `i + LOOK - 1` and the room's to `i + DELAY` are in.
 *
 * The caps of block j are guard.js's own (`caps`) of the room's blocks 0 to j + 80 with `SILENCE` blocks of silence before
 * block 0, raised to the floors (`QUIET_LEVEL`, `QUIET_PEAK`, `TONE_QUIET`) and lowered to the tops. They only grow. A gain
 * of block i reads, for a window ending at block k, the caps of block min(i + 2, k): never caps of a block after k, so that
 * what is played up to any block is at or under that block's caps.
 */
export class StreamGuard {
  constructor(rate, channels = 2) {
    this.rate = rate;
    this.b = blockLength(rate);
    this.tone = toneStepRuns(rate);
    this.channels = channels;
    const keep = SILENCE + 2 * LOOK + 64;
    // The room: each block's energy over the channels and by channel, the high band and the weight by channel.
    this.roomMean = new Series(keep);
    this.roomWhole = new Series(keep, channels);
    this.roomE = new Series(keep, channels);
    this.roomW = new Series(keep, channels);
    this.roomShortE = new Series(keep, channels); // each channel's 0.4-second window of E
    this.roomShortW = new Series(keep, channels);
    this.most = { both: 0.0, single: 0.0, peak: 0.0, shortE: 0.0, heldE: 0.0, heldW: 0.0 }; // the largest so far
    this.caps = new Series(keep, 5); // cap, channelCap, ceiling, toneCap, heldCap of block j, from j = 0
    this.roomCount = 0;
    // The made sound: each block's windows (over the channels, the loudest channel, the loudest channel's high band) and peak.
    this.madeEnergy = new Series(keep, channels);
    this.madeE = new Series(keep, channels);
    this.madeBoth = new Series(keep);
    this.madeSingle = new Series(keep);
    this.madeShortE = new Series(keep);
    this.madePeak = new Series(keep);
    this.gains = new Map();
  }

  /** The mean of a channel's window of `WINDOW_BLOCKS` blocks ending at `k`, added oldest first as `windows` adds. */
  static window(series, k, c) {
    let total = 0.0;
    for (let j = k - (WINDOW_BLOCKS - 1); j <= k; j++) total += series.at(j, c);
    return total / WINDOW_BLOCKS;
  }

  /** The mean of the 20 windows of 0.4 seconds that make the 8 seconds ending at `k`, newest first as `heldWindows` adds. */
  static held(shorts, k, c) {
    let total = 0.0;
    for (let part = 0; part < HELD_BLOCKS / WINDOW_BLOCKS; part++) total += shorts.at(k - part * WINDOW_BLOCKS, c);
    return total / (HELD_BLOCKS / WINDOW_BLOCKS);
  }

  /** Takes the room's next block. */
  room({ whole, E, W, peak }) {
    const r = this.roomCount;
    const n = this.channels;
    let mean = 0.0;
    for (let c = 0; c < n; c++) mean += whole[c];
    this.roomMean.push(mean / n);
    this.roomWhole.push(whole);
    this.roomE.push(E);
    this.roomW.push(W);
    const shortE = [], shortW = [];
    let single = -Infinity, loudE = -Infinity, heldE = -Infinity, heldW = -Infinity, top = 0.0;
    for (let c = 0; c < n; c++) {
      single = Math.max(single, StreamGuard.window(this.roomWhole, r, c));
      shortE.push(StreamGuard.window(this.roomE, r, c));
      shortW.push(StreamGuard.window(this.roomW, r, c));
      loudE = Math.max(loudE, shortE[c]);
      top = Math.max(top, peak[c]);
    }
    this.roomShortE.push(shortE);
    this.roomShortW.push(shortW);
    for (let c = 0; c < n; c++) {
      heldE = Math.max(heldE, StreamGuard.held(this.roomShortE, r, c));
      heldW = Math.max(heldW, StreamGuard.held(this.roomShortW, r, c));
    }
    const most = this.most;
    most.both = Math.max(most.both, Math.sqrt(StreamGuard.window(this.roomMean, r, 0)));
    most.single = Math.max(most.single, Math.sqrt(single));
    most.peak = Math.max(most.peak, top);
    most.shortE = Math.max(most.shortE, Math.sqrt(loudE));
    most.heldE = Math.max(most.heldE, Math.sqrt(heldE));
    most.heldW = Math.max(most.heldW, Math.sqrt(heldW));
    this.roomCount += 1;
    if (r >= WINDOW_BLOCKS) this.caps.push(this.capsNow());
  }

  /** The caps from the room heard so far, raised to the floors and lowered to the tops: [cap, channelCap, ceiling, toneCap, heldCap]. */
  capsNow() {
    const m = this.most;
    const between = (floor, value, top) => Math.min(top, Math.max(floor, value));
    let toneCap = TOP_TONE, heldCap = TOP_TONE;
    if (this.tone) {
      const floor = Math.max(m.heldW * TONE_UNDER, TONE_QUIET);
      toneCap = between(TONE_QUIET, Math.max(m.shortE, floor), TOP_TONE);
      heldCap = between(TONE_QUIET, Math.max(m.heldE, floor), TOP_TONE);
    }
    return [
      between(QUIET_LEVEL, m.both, TOP_LEVEL),
      between(QUIET_LEVEL, m.single, TOP_LEVEL),
      between(QUIET_PEAK, Math.min(FULL, m.peak), TOP_PEAK),
      toneCap,
      heldCap,
    ];
  }

  /** The caps of block `j` ({ cap, channelCap, ceiling, toneCap, heldCap }), once the room is heard to block j + 80. */
  capsOf(j) {
    const [cap, channelCap, ceiling, toneCap, heldCap] = [0, 1, 2, 3, 4].map((i) => this.caps.at(j, i));
    return { cap, channelCap, ceiling, toneCap, heldCap };
  }

  /** The held cap as heard so far: from the room to the latest block (tinnitus holds its high parts to half of it). */
  heldSoFar() {
    return this.capsNow()[4];
  }

  /** Takes the made sound's next block: one Float64Array of `b` samples for each channel. */
  made(block) {
    const k = this.madeEnergy.count;
    const energy = [], high = [];
    let top = 0.0;
    if (!this.filters) this.filters = block.map(() => [0.0, 0.0, 0.0, 0.0]);
    const [b0, b1, b2, a1, a2] = highBandCoefficients(this.rate);
    block.forEach((x, c) => {
      let sum = 0.0, sumE = 0.0;
      const s = this.filters[c];
      for (let i = 0; i < x.length; i++) {
        const v = x[i];
        sum += v * v;
        if (Math.abs(v) > top) top = Math.abs(v);
        if (this.tone) {
          const y = b0 * v + b1 * s[0] + b2 * s[1] - a1 * s[2] - a2 * s[3];
          s[1] = s[0]; s[0] = v; s[3] = s[2]; s[2] = y;
          sumE += y * y;
        }
      }
      energy.push(sum / this.b);
      high.push(sumE / this.b);
    });
    this.madeEnergy.push(energy);
    this.madeE.push(high);
    let mean = 0.0, single = -Infinity, loudE = -Infinity;
    for (let c = 0; c < this.channels; c++) {
      let total = 0.0, totalE = 0.0;
      for (let j = k - (WINDOW_BLOCKS - 1); j <= k; j++) {
        total += this.madeEnergy.at(j, c);
        totalE += this.madeE.at(j, c);
      }
      single = Math.max(single, total / WINDOW_BLOCKS);
      loudE = Math.max(loudE, totalE / WINDOW_BLOCKS);
    }
    // The window over the channels: of each block's mean over the channels, as `meanOverChannels` then `windows`.
    for (let j = k - (WINDOW_BLOCKS - 1); j <= k; j++) {
      let m = 0.0;
      for (let c = 0; c < this.channels; c++) m += this.madeEnergy.at(j, c);
      mean += m / this.channels;
    }
    this.madeBoth.push(Math.sqrt(mean / WINDOW_BLOCKS));
    this.madeSingle.push(Math.sqrt(single));
    this.madeShortE.push(Math.sqrt(loudE));
    this.madePeak.push(top);
  }

  /** True once block `i`'s gain can be worked out. */
  ready(i) {
    return this.madeEnergy.count >= i + LOOK && this.roomCount > i + DELAY;
  }

  /** Block `i`'s gain, the smallest of the level, peak and tone gains, at most 1. */
  gain(i) {
    if (this.gains.has(i)) return this.gains.get(i);
    let g = 1.0;
    // The level and the tone, with the look-ahead: every window that holds block i.
    for (let k = i; k < i + LOOK; k++) {
      const caps = this.capsOf(Math.min(i + 2, k));
      const both = this.madeBoth.at(k), single = this.madeSingle.at(k);
      if (both > caps.cap) g = Math.min(g, caps.cap / Math.max(both, 1e-300));
      if (single > caps.channelCap) g = Math.min(g, caps.channelCap / Math.max(single, 1e-300));
      if (this.tone) {
        const most = Math.min(caps.toneCap, caps.heldCap * TONE_MARGIN);
        const high = this.madeShortE.at(k);
        if (high > most) g = Math.min(g, most / Math.max(high, 1e-300));
      }
    }
    // The peak, held for `HOLD_BLOCKS` blocks after the block that holds it, as the guard's peak step.
    for (let k = Math.max(0, i - HOLD_BLOCKS); k <= i; k++) {
      const ceiling = this.capsOf(k).ceiling;
      const peak = this.madePeak.at(k);
      if (peak > ceiling) g = Math.min(g, ceiling / Math.max(peak, 1e-300));
    }
    this.gains.set(i, g);
    this.gains.delete(i - 4);
    return g;
  }
}

/**
 * The made sounds of a profile over a stream, under `StreamGuard`. `settings` is `{ intensity, fixed, rise, offset, on }`:
 * the intensity set, the sound sliders set by hand (one object for each entry of the whole `sound` list), the camera's
 * come-up in seconds, the camera's seconds at the stream's sample 0, and the page's sound box. `version` gives each effect
 * its seed, `versionSeed(version, place, name)` with `place` its index in the whole `sound` list, as a clip's.
 *
 * `push(measures)` takes the room's next blocks (`{ whole, E, W, peak }`, each by channel; a mono room is taken as two
 * channels alike), makes the sound of each block as it comes, and gives what can now be played, from `released` on: two
 * Float64Array. `set(settings)` changes the settings: the values from the sound made next, the gate from the sound played
 * next. Each played sample is the made sound times the gain, held under the block's ceiling, times the fade-in and times 0
 * where the intensity at its moment is 0 or the sound box is off. Nothing of the room is kept but the guard's windows.
 */
export class Stream {
  constructor({ rate, profile, version = 0, settings, recordings = null, record = false }) {
    this.rate = rate;
    this.b = blockLength(rate);
    this.profile = profile;
    this.settings = settings;
    this.guard = new StreamGuard(rate, 2);
    this.record = record ? { caps: [], gains: [], took: [], work: [] } : null; // work: the voices' work each block, in whisper frames
    this.levelReach = Math.max(1, pyRound(LEVEL_BEFORE / (this.b / rate)));
    this.peakReach = peakReach(rate);
    this.energies = new Series(Math.max(this.levelReach, this.peakReach) + 4);
    this.totals = new Series(this.levelReach + 4); // running sums of the energies over the channels, as `clipLevel` adds them
    this.total = 0.0;
    this.peaks = new Series(this.peakReach + 4);
    this.blocks = 0; // the room's blocks taken, which is the made sound's
    this.released = 0; // the blocks played
    this.pending = []; // the made blocks not yet played, oldest first
    this.longest = 0; // the most milliseconds one block took to make
    this.notFinite = 0; // the made samples that were not numbers, made silence
    this.entries = madeEntries(profile).map(({ use, place }) => {
      const values = new StreamValues((k) => this.pointOf(use, place, k), rate);
      const module = MADE.get(use.effect.name);
      const seed = versionSeed(version, place, use.effect.name);
      return { use, place, values, made: module.maker(values, { rate, seed, channels: 2, recordings }) };
    });
  }

  /** An entry's values at control point `k` (k / 100 seconds into the stream), with the settings now. */
  pointOf(use, place, k) {
    const s = this.settings;
    const seconds = k / 100.0 + (s.offset ?? 0);
    const now = streamIntensity(this.profile, s, seconds);
    const got = valuesOf(use, now, s.fixed?.[place] ?? {}, seconds, s.intensity);
    // AU-23: the camera has no place schedule, so a parameter with `places` takes its `wheel` factor, eased in by the
    // profile's geometry's own `places` (`wheelFactor`).
    return withPlaces(use, got, (places) => wheelFactor(places, this.profile.effects, now, seconds));
  }

  /** The intensity at stream sample `n`, with the settings now. */
  intensityAt(n) {
    return streamIntensity(this.profile, this.settings, n / this.rate + (this.settings.offset ?? 0));
  }

  set(settings) {
    this.settings = settings;
    const from = this.blocks * this.b;
    for (const entry of this.entries) entry.values.redo(from);
  }

  useRecordings(list) {
    for (const entry of this.entries) entry.made.use?.(list);
  }

  /** The room's level (`clipLevel`) and largest at `amount` 1 (`reference`) for the block just taken, as the clip's are. */
  roomNow(energy, peak) {
    const k = this.blocks;
    this.energies.push(energy);
    this.total += energy;
    this.totals.push(this.total);
    this.peaks.push(peak);
    const begin = Math.max(0, k + 1 - this.levelReach);
    const before = begin === 0 ? 0.0 : this.totals.at(begin - 1);
    const level = Math.sqrt(Math.max(this.total - before, 0.0) / (k + 1 - begin));
    let top = 0.0;
    for (let j = Math.max(0, k + 1 - this.peakReach); j <= k; j++) top = Math.max(top, this.peaks.at(j));
    return { level, reference: SHARE * Math.max(top, QUIET_PEAK) };
  }

  /** Takes the room's next blocks and gives what can now be played: { from, samples: [Float64Array, Float64Array] }. */
  push(measures) {
    const from = this.released * this.b;
    for (const measure of measures) this.take(measure);
    const out = [];
    while (this.guard.ready(this.released + 1)) out.push(this.release());
    const samples = [0, 1].map((c) => {
      const all = new Float64Array(out.length * this.b);
      out.forEach((block, i) => all.set(block[c], i * this.b));
      return all;
    });
    return { from, samples };
  }

  /** Makes the next block of the made sound from one block of the room. */
  take(measure) {
    const started = performance.now();
    // A room's measure that is not a number counts as silence, and a mono room as two channels alike.
    const two = (values) => {
      const clean = Array.from(values, finite);
      return clean.length === 1 ? [clean[0], clean[0]] : clean;
    };
    const whole = two(measure.whole), E = two(measure.E), W = two(measure.W), peak = two(measure.peak);
    this.guard.room({ whole, E, W, peak });
    const { level, reference } = this.roomNow((whole[0] + whole[1]) / 2, Math.max(peak[0], peak[1]));
    const a = this.blocks * this.b, b = a + this.b;
    const levels = new Float64Array(this.b).fill(level);
    const references = new Float64Array(this.b).fill(reference);
    const held = this.guard.heldSoFar();
    const out = [new Float64Array(this.b), new Float64Array(this.b)];
    const workBefore = this.voicesWork();
    for (const { use, values, made } of this.entries) {
      const name = use.effect.name;
      if (name === knocks.name || name === heartbeat.name) made.make(a, b, references, out);
      else if (name === tinnitus.name) made.make(a, b, { level: levels, held }, out);
      else made.make(a, b, levels, out);
      // The voices' phrases are taken ahead and made a slice a block, each whole just before it is heard (HK-21).
      if (made.ahead) made.ahead(b + Math.round(AHEAD * this.rate), { at: b, block: this.b });
      values.forget(a);
    }
    // What is not a number becomes silence before the guard measures it, as guard.js's first step.
    for (const x of out) {
      for (let i = 0; i < x.length; i++) {
        const v = finite(x[i]);
        if (v !== x[i]) this.notFinite += 1;
        x[i] = v;
      }
    }
    this.guard.made(out);
    this.pending.push(out);
    this.blocks += 1;
    const took = performance.now() - started;
    this.longest = Math.max(this.longest, took);
    if (this.record) {
      this.record.took.push(took);
      this.record.work.push((this.voicesWork() - workBefore) / FRAME_WORK);
    }
  }

  /** The work the voices have done so far, in the units of `phraseJob` (auditory-hallucination.js). */
  voicesWork() {
    let total = 0;
    for (const { made } of this.entries) total += made.work ?? 0;
    return total;
  }

  /** Plays the oldest made block: the gain ramped as `applyGains` ramps it, the ceiling, the fade-in and the gate. */
  release() {
    const i = this.released;
    const block = this.pending.shift();
    const before = i === 0 ? 1.0 : this.guard.gain(i - 1);
    const here = this.guard.gain(i);
    const after = this.guard.gain(i + 1);
    const start = Math.min(before, here), end = Math.min(here, after);
    const ceiling = this.guard.capsOf(i).ceiling;
    if (this.record) {
      this.record.caps.push(this.guard.capsOf(i));
      this.record.gains.push(here);
    }
    const s = this.settings;
    const out = [new Float64Array(this.b), new Float64Array(this.b)];
    for (let j = 0; j < this.b; j++) {
      const n = i * this.b + j;
      const gain = (end - start) * (j / this.b) + start;
      const fade = Math.min(Math.max((n / this.rate - HEARD_FIRST) / FADE_IN, 0.0), 1.0);
      const open = s.on !== false && this.intensityAt(n) > 0;
      for (let c = 0; c < 2; c++) {
        const held = Math.min(Math.max(block[c][j] * gain, -ceiling), ceiling);
        out[c][j] = open ? held * fade : 0.0; // exact zeros where shut
      }
    }
    this.released += 1;
    return out;
  }
}

/**
 * What the stream's worker does with the listener's measures (AU-21), apart from the worker so that node can test it.
 * `start(shift)` makes a fresh `Stream` with the settings now, its `offset` raised by `shift`, the seconds of the room heard
 * before its sample 0, so that its course carries on at the camera's own time (`rate` is the room's); `post(message)` sends to the player: `[left, right]` (two
 * Float32Array) to play, `{ shut }` when the intensity set reaches 0 or the sound box goes off (the player then drops what it
 * holds, with a short fade) or comes back, and `{ flush: true }` when the stream starts afresh. `now()` is the clock the
 * listener stamps its measures with, in milliseconds.
 *
 * When a measure comes more than `BEHIND` seconds after the listener sent it, the made sound has fallen behind the room: the
 * stream is dropped, the player flushed, and the measures that follow are dropped until one comes within `CAUGHT_UP`
 * seconds, which starts a fresh stream (its caps at the floors, the fade-in again), as a profile change does.
 */
export class StreamFeeder {
  constructor(start, { post, now = () => Date.now(), settings = null, rate = 48000 }) {
    this.start = start;
    this.post = post;
    this.now = now;
    this.block = blockLength(rate) / rate; // a block's seconds
    this.seen = 0; // the room's blocks come so far, those dropped included
    this.shift = 0; // the seconds of the room before the stream's sample 0, which its course is shifted by
    this.stream = start(0);
    this.restarts = 0;
    this.shut = settings ? shutBy(settings) : false;
  }

  /** The settings changed: the stream takes them, its course at the camera's own time, and the player is told when the sound shuts or opens. */
  set(settings) {
    this.stream?.set({ ...settings, offset: (settings.offset ?? 0) + this.shift });
    const shut = shutBy(settings);
    if (shut !== this.shut) {
      this.shut = shut;
      this.post({ shut });
    }
  }

  /** One message of the listener's (`RoomBlocks.feed`'s output, with `stamp`, the listener's clock when it was sent). */
  feed({ count, channels, whole, E, W, peak, stamp = null }) {
    const lag = stamp === null ? 0 : (this.now() - stamp) / 1000;
    const before = this.seen;
    this.seen += count;
    if (this.stream && lag > BEHIND) {
      this.stream = null;
      this.restarts += 1;
      this.post({ flush: true });
    }
    if (!this.stream) {
      if (lag > CAUGHT_UP) return;
      // A fresh stream's sample 0 is this message's first block: its course carries on at the camera's own time.
      this.shift = before * this.block;
      this.stream = this.start(this.shift);
    }
    const measures = [];
    for (let k = 0; k < count; k++) {
      const part = (x) => Array.from(x.subarray(k * channels, (k + 1) * channels));
      measures.push({ whole: part(whole), E: part(E), W: part(W), peak: part(peak) });
    }
    const { samples } = this.stream.push(measures);
    if (samples[0].length) this.post(samples.map((x) => Float32Array.from(x)));
  }
}
