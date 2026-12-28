// AU-21: the page's own sounds for the room, in headphones. In node: each of the five made sounds cut in place gives the
// samples of one call over the whole, made in pieces of any size; the stream's guard holds what is played under the caps of
// what the microphone heard, over four test rooms; intensity 0 plays exact zeros; and the same measures, seed and intensities
// give the same samples. The rooms are made here from numbers and stand for nothing. In a browser, through Chromium's fake
// camera and microphone (as hear-room.test.mjs), the box plays the deliriant draft's sounds through a player with no input,
// the first sound comes within 4 seconds of the tick, and each way out stops it. Nobody listens to anything.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken to prove it:
// the channel-cap term left out of the gain fails the guard tests (a channel over its cap); the look-ahead halved
// fails the loud test (a channel over its cap at 44100, and the high band over its cap); the ramp started from the
// gain before and not the smaller fails the loud come-up (a channel 3e-7 over its cap); the level and tone gains
// with no look-ahead, the tone gain left out, and the peak step with the ceiling clamp both left out each fail the
// guard test; the level cap with no top fails the tops check; `static`'s old `apply` (nothing added to three
// channels) fails the three-channel test; the not-a-number step left out on the room or on the made sound fails its
// test; no fresh start when behind fails the worker test; the player's drop made to do nothing fails the browser
// test (silent only after 0.27 s); the page's own shut message to the player left out fails it (silent after 0.98 s,
// the worker being held); a fresh stream started from the tick's offset, or `set` without the shift, fails the
// course test (0.156 for 1, and 0.028 for 0.908); the gate left out fails the intensity 0 test; a seed drawn at
// random fails the repeatability test; `static`'s band started from silence at each piece fails its cut test; the
// first sample timed by the page's thread fails the busy-thread test (4.948 s), and so does the worker holding the
// sound it releases until the page's thread answers a message (4.679 s after `resumed`, HK-21); the readings sent at
// every change of settings fail the browser test (posted 5 times, not 1).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { ONE_STEP, WEB, uv, serve, openPage, BROWSER_FLAGS, useOwn, tempFolder } from './support.mjs';
import { openAndWait, setSlider, draws, chooseProfile } from './uitools.mjs';
import { throttle } from './guardtools.mjs';
import { parseProfile } from '../lib/profile.js';
import { SampleValues, atPoints, controlTimes } from '../lib/sound/render.js';
import {
  HELD_BLOCKS, QUIET_LEVEL, QUIET_PEAK, TONE_QUIET, bandEnergies, blockLength, caps as guardCaps, channelLevels, heldWindows,
  highBandCoefficients, windowLevels, windows,
} from '../lib/sound/guard.js';
import { reference } from '../lib/sound/modal.js';
import { clipLevel, FILE_RATE } from '../lib/sound/auditory-hallucination.js';
import * as knocks from '../lib/sound/knocks.js';
import * as heartbeat from '../lib/sound/heartbeat.js';
import * as tinnitus from '../lib/sound/tinnitus.js';
import * as noiseBand from '../lib/sound/static.js';
import * as voices from '../lib/sound/auditory-hallucination.js';
import { RoomBlocks } from '../lib/sound/live.js';
import { Stream, StreamGuard, StreamFeeder, TOP_LEVEL, TOP_PEAK, TOP_TONE, SILENCE, BEHIND, makesSound, madeEntries } from '../lib/sound/stream.js';

const EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'effects.json'), 'utf8'));
const SOUND_EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'sound-effects.json'), 'utf8'));
const profileOf = (data) => parseProfile(data, EFFECTS, () => true, null, SOUND_EFFECTS);

/** The four readings as the Python reads them, in the order of `RECORDINGS` (as sound-recorded.test.mjs gets them). */
function pythonReadings() {
  const bytes = uv(['web/tests/sound_values.py', 'recordings'], { encoding: 'buffer' });
  const end = bytes.indexOf(10);
  const head = JSON.parse(bytes.subarray(0, end).toString('utf8'));
  assert.equal(head.rate, FILE_RATE);
  const all = new Float64Array(bytes.buffer.slice(bytes.byteOffset + end + 1, bytes.byteOffset + bytes.byteLength));
  let at = 0;
  return head.lengths.map((n) => { const part = all.slice(at, at + n); at += n; return part; });
}
const readings = pythonReadings();

/** The deliriant draft's `sound` list, the picture's effects left out (the stream reads only the sound). */
function deliriants() {
  const raw = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles/deliriants-draft.json'), 'utf8'));
  raw.effects = [];
  delete raw.closed;
  delete raw.choices;
  return profileOf(raw);
}
const DELIRIANTS = deliriants();

/** A whole number from 0 up to 1 from a seed and an index: the rooms' noise, the same on every run. */
function noise(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** A two-channel test sound: noise and a few tones, louder and softer, the second channel unlike the first. */
function testSound(rate, seconds) {
  const size = Math.round(rate * seconds);
  const draw = noise(7);
  const left = new Float64Array(size), right = new Float64Array(size);
  for (let n = 0; n < size; n++) {
    const t = n / rate;
    const swell = 0.5 + 0.5 * Math.sin(2 * Math.PI * t / 3.7);
    left[n] = 0.05 * swell * (2 * draw() - 1) + 0.1 * Math.sin(2 * Math.PI * 220 * t);
    right[n] = 0.03 * (2 * draw() - 1) + 0.08 * swell * Math.sin(2 * Math.PI * 1500 * t);
  }
  return [left, right];
}

// ---- 1. the in-place cut ----

const curve = (y) => [[0, y], [1, y]];
const up = (y) => [[0, 0], [1, y]]; // a strength, which starts at 0
const CUT = [
  { module: knocks, params: { amount: up(0.9), every: curve(4), steps: curve(0.5), near: curve(0.6) }, room: 'reference' },
  { module: heartbeat, params: { amount: up(0.8), rate: [[0, 50], [1, 90]] }, room: 'reference', within: 1e-9 },
  {
    module: tinnitus,
    params: { drone: up(0.4), hum: curve(90), edge: curve(0.3), beat: curve(1), whine: up(0.5), pitch: curve(3000), wobble: curve(40), trill: curve(6), crackle: up(0.6), rate: curve(40) },
    room: 'tinnitus',
  },
  { module: noiseBand, params: { amount: up(0.8), low: [[0, 400], [1, 2500]], high: [[0, 1500], [1, 6000]], every: curve(3), hold: curve(1.2), grit: curve(0.6), width: curve(0.7) }, room: 'level' },
  { module: voices, params: { amount: up(0.9), voices: curve(6), talk: curve(1), whisper: curve(0.5), near: curve(0.4), spread: curve(0.7), vary: curve(0.4), deep: curve(7) }, room: 'level' },
];

/** Pieces of `size` samples, or of the sizes in turn of a list: 1, odd sizes and 128. */
function pieces(total, sizes) {
  const out = [];
  let at = 0;
  for (let i = 0; at < total; i++) {
    const size = sizes[i % sizes.length];
    out.push([at, Math.min(total, at + size)]);
    at += size;
  }
  return out;
}

for (const { module, params, room, within = 1e-12 } of CUT) {
  test(`${module.name} cut in place: pieces of 128, of 1 and of odd sizes give the samples of one call over the whole within ${within}`, () => {
    const rate = 24000;
    const seconds = 7;
    const sound = testSound(rate, seconds);
    const size = sound[0].length;
    const profile = profileOf({
      format: 1,
      name: 'live-cut',
      class: 'test',
      about: 'A profile for the tests of the sounds cut in place (AU-21). It stands for no substance and its figures mean nothing.',
      effects: [],
      sound: [{ effect: module.name, standing: 'guessed', source: 'Chosen to exercise the page.', params }],
    });
    const use = profile.sound[0];
    const times = controlTimes(size / rate);
    const values = new SampleValues(use, atPoints(use, 1, times), times, rate, size);
    // The room's measures by sample, from the test sound: its largest at `amount` 1, its level, and a held cap for tinnitus.
    const level = clipLevel(sound, rate);
    const refs = reference(sound, rate);
    const cut = (a, b) => (room === 'reference' ? refs.subarray(a, b) : room === 'tinnitus' ? { level: level.subarray(a, b), held: 0.01 } : level.subarray(a, b));
    const seed = 123456789;
    const make = (ranges) => {
      const one = module.maker(values, { rate, seed, channels: 2, recordings: readings });
      const out = [new Float64Array(size), new Float64Array(size)];
      for (const [a, b] of ranges) one.make(a, b, cut(a, b), out.map((x) => x.subarray(a, b)));
      return out;
    };
    const whole = make([[0, size]]);
    const loudest = Math.max(...whole.map((x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
    assert.ok(loudest > 1e-4, `${module.name} makes a sound here (${loudest})`);
    for (const sizes of [[128], [1], [1, 7, 333, 2, 1000, 129, 64]]) {
      const got = make(pieces(size, sizes));
      let worst = 0;
      for (let c = 0; c < 2; c++) for (let n = 0; n < size; n++) worst = Math.max(worst, Math.abs(got[c][n] - whole[c][n]));
      assert.ok(worst <= within, `${module.name} in pieces of ${sizes.join(', ')}: ${worst} from the whole`);
    }
  });
}

// ---- the rooms ----

/** The four test rooms, one channel each at `rate`, `seconds` long. Their levels are guessed. */
function rooms(rate, seconds) {
  const size = Math.round(rate * seconds);
  const make = (fill) => {
    const x = new Float64Array(size);
    fill(x);
    return x;
  };
  const quiet = make((x) => { const d = noise(1); for (let n = 0; n < size; n++) x[n] = 0.001 * (2 * d() - 1); });
  // Speech-like: bursts of a voice of a few harmonics, 0.2 to 1.2 seconds long, with gaps, over a quiet floor.
  const speech = make((x) => {
    const d = noise(2);
    let n = 0;
    while (n < size) {
      const on = Math.round((0.2 + d()) * rate), off = Math.round((0.1 + 0.6 * d()) * rate);
      const pitch = 110 + 90 * d();
      for (let i = 0; i < on && n + i < size; i++) {
        const t = i / rate;
        const shape = Math.sin(Math.PI * i / on);
        let v = 0;
        for (let h = 1; h <= 8; h++) v += Math.sin(2 * Math.PI * pitch * h * t + h) / h;
        x[n + i] = 0.08 * shape * v + 0.01 * (2 * d() - 1);
      }
      for (let i = on; i < on + off && n + i < size; i++) x[n + i] = 0.001 * (2 * d() - 1);
      n += on + off;
    }
  });
  const tone = make((x) => { for (let n = 0; n < size; n++) x[n] = 0.3 * Math.sin(2 * Math.PI * 1000 * n / rate); });
  const grows = make((x) => {
    const d = noise(4);
    for (let n = 0; n < size; n++) {
      const t = n / rate;
      const v = 0.6 * (2 * d() - 1) + Math.sin(2 * Math.PI * 300 * t) * (0.5 + 0.5 * Math.sin(2 * Math.PI * t / 2.3));
      x[n] = (n < size / 2 ? 0.003 : 0.03) * v; // 20 dB louder in the second half
    }
  });
  return { quiet, speech, tone, grows };
}

/**
 * The room's block measures, made by `RoomBlocks` in pieces of 128 samples, as the listener's worklet makes them. `room` is
 * one channel (a Float64Array) or a list of channels.
 */
function measures(room, rate, piece = 128) {
  const channels = Array.isArray(room) ? room : [room];
  const blocks = new RoomBlocks(rate);
  const out = [];
  for (let at = 0; at < channels[0].length; at += piece) {
    const m = blocks.feed(channels.map((x) => x.subarray(at, Math.min(x.length, at + piece))));
    const part = (x, k) => Array.from(x.subarray(k * m.channels, (k + 1) * m.channels));
    for (let k = 0; k < m.count; k++) out.push({ whole: part(m.whole, k), E: part(m.E, k), W: part(m.W, k), peak: part(m.peak, k) });
  }
  return out;
}

const SETTINGS = { intensity: 1, fixed: [], rise: 0, offset: 0, on: true };

/**
 * The stream of `profile` over a room's measures, pushed in groups of the sizes in turn: { samples (two Float64Array), stream }.
 * `at` is one change of the settings `{ block, settings }` or a list of them, each made before the block it names is pushed.
 */
function run(measured, rate, { profile = DELIRIANTS, settings = SETTINGS, groups = [2], version = 0, at = null, record = true } = {}) {
  const stream = new Stream({ rate, profile, version, settings, recordings: readings, record });
  const changes = (Array.isArray(at) ? at : at ? [at] : []).slice().sort((x, y) => x.block - y.block);
  const parts = [[], []];
  let k = 0;
  let c = 0;
  for (let i = 0; k < measured.length; i++) {
    while (c < changes.length && changes[c].block <= k) stream.set(changes[c++].settings);
    let size = groups[i % groups.length];
    if (c < changes.length && k + size > changes[c].block) size = changes[c].block - k;
    const got = stream.push(measured.slice(k, k + size));
    assert.equal(got.from, parts[0].reduce((n, x) => n + x.length, 0), 'what is given follows on from what was given');
    got.samples.forEach((x, ch) => parts[ch].push(x));
    k += size;
  }
  const join = (list) => {
    const all = new Float64Array(list.reduce((n, x) => n + x.length, 0));
    let o = 0;
    for (const x of list) { all.set(x, o); o += x.length; }
    return all;
  };
  return { samples: parts.map(join), stream };
}

const db = (v) => (v > 0 ? 20 * Math.log10(v) : -Infinity);

/**
 * The guard's statement over one stream, at every block j: the played sound's 0.4-second levels over the channels and by
 * channel and its largest sample so far are at or under block j's caps within 1e-9 of a part, and its high band's 0.4-second
 * and 8-second levels within 1e-6, each measured by guard.js's own functions with 8 seconds of silence before; the caps keep
 * between the floors and the tops and only grow; and at a few blocks they are guard.js's `caps` of the room heard to block
 * j + 80, with the silence before, between the floors and the tops. Gives what a listener would hear.
 */
function holdsUnderCaps(name, room, rate, { samples, stream }, { same = true } = {}) {
  const b = blockLength(rate);
  const { caps, gains } = stream.record;
  const blocks = caps.length;
  assert.equal(samples[0].length, blocks * b);
  assert.ok(samples.every((x) => x.every(Number.isFinite)), `${name}: every played sample is a number`);
  const pad = SILENCE * b;
  const padded = samples.map((x) => { const y = new Float64Array(pad + x.length); y.set(x, pad); return y; });
  const both = windowLevels(padded, rate);
  const single = channelLevels(padded, rate);
  const highEnergies = bandEnergies(padded, rate, highBandCoefficients(rate));
  const shortHigh = highEnergies.map(windows);
  const heldHigh = heldWindows(highEnergies, shortHigh, padded[0].length, b);
  let peak = 0;
  for (let j = 0; j < blocks; j++) {
    for (const x of samples) for (let n = j * b; n < (j + 1) * b; n++) peak = Math.max(peak, Math.abs(x[n]));
    const c = caps[j];
    assert.ok(c.cap >= QUIET_LEVEL && c.cap <= TOP_LEVEL && c.channelCap >= QUIET_LEVEL && c.channelCap <= TOP_LEVEL, `${name} block ${j}: level caps ${c.cap}, ${c.channelCap}`);
    assert.ok(c.ceiling >= QUIET_PEAK && c.ceiling <= TOP_PEAK, `${name} block ${j}: ceiling ${c.ceiling}`);
    assert.ok(c.toneCap >= TONE_QUIET && c.toneCap <= TOP_TONE && c.heldCap >= TONE_QUIET && c.heldCap <= TOP_TONE, `${name} block ${j}: tone caps`);
    if (j > 0) assert.ok(c.cap >= caps[j - 1].cap && c.channelCap >= caps[j - 1].channelCap && c.ceiling >= caps[j - 1].ceiling && c.toneCap >= caps[j - 1].toneCap && c.heldCap >= caps[j - 1].heldCap, `${name} block ${j}: the caps only grow`);
    const k = j + SILENCE;
    assert.ok(both[k] <= c.cap * (1 + 1e-9), `${name} block ${j}: a window over the channels of ${both[k]} is over the cap ${c.cap}`);
    single.forEach((levels, ch) => assert.ok(levels[k] <= c.channelCap * (1 + 1e-9), `${name} block ${j}: channel ${ch}'s window of ${levels[k]} is over ${c.channelCap}`));
    assert.ok(peak <= c.ceiling * (1 + 1e-9), `${name} block ${j}: a sample of ${peak} is over the ceiling ${c.ceiling}`);
    for (let ch = 0; ch < 2; ch++) {
      const short = Math.sqrt(shortHigh[ch][k]);
      const held = Math.sqrt(heldHigh[ch][k - (HELD_BLOCKS - 1)]);
      assert.ok(short <= c.toneCap * (1 + 1e-6), `${name} block ${j}: the high band's 0.4 s level ${short} is over ${c.toneCap}`);
      assert.ok(held <= c.heldCap * (1 + 1e-6), `${name} block ${j}: the high band's 8 s level ${held} is over ${c.heldCap}`);
    }
  }
  // The caps are guard.js's own of the room heard to block j + 80 with 8 seconds of silence before, between the floors and the tops.
  const channels = Array.isArray(room) ? room : [room];
  for (const j of same ? [0, 777, Math.floor(blocks / 2), blocks - 1] : []) {
    const heard = channels.map((x) => { const y = new Float64Array(pad + (j + 81) * b); y.set(x.subarray(0, (j + 81) * b), pad); return y; });
    const own = guardCaps(heard, rate);
    const between = (floor, v, top) => Math.min(top, Math.max(floor, v));
    const want = {
      cap: between(QUIET_LEVEL, own.cap, TOP_LEVEL),
      channelCap: between(QUIET_LEVEL, own.channelCap, TOP_LEVEL),
      ceiling: between(QUIET_PEAK, own.ceiling, TOP_PEAK),
      toneCap: between(TONE_QUIET, own.toneCap, TOP_TONE),
      heldCap: between(TONE_QUIET, own.heldCap, TOP_TONE),
    };
    for (const key of Object.keys(want)) {
      assert.ok(Math.abs(caps[j][key] - want[key]) <= 1e-12 * want[key], `${name} block ${j}: ${key} ${caps[j][key]} against guard.js's ${want[key]}`);
    }
  }
  let low = 0, longest = 0;
  for (const g of gains) { low = g < 0.1 ? low + 1 : 0; longest = Math.max(longest, low); }
  const from = SILENCE + 3 * 200;
  let loudest = 0, sum = 0, count = 0;
  for (let k = from; k < both.length; k++) { loudest = Math.max(loudest, both[k]); sum += both[k] ** 2; count += 1; }
  const roomLevel = Math.sqrt(channels.reduce((t, x) => t + x.reduce((s2, v) => s2 + v * v, 0), 0) / (channels.length * channels[0].length));
  return {
    longestLow: longest,
    figures: {
      room: db(roomLevel).toFixed(1),
      mean: db(Math.sqrt(sum / count)).toFixed(1),
      loudest: db(loudest).toFixed(1),
      sample: db(peak).toFixed(1),
      lowestGain: Math.min(...gains).toFixed(3),
      longestLow: longest,
      longestBlockMs: stream.longest.toFixed(1),
    },
  };
}

/** A room of two channels: one ear a 2 kHz tone on for half of each second, the other quiet noise, after 8 seconds of silence. */
function oneEar(rate, seconds) {
  const size = Math.round(rate * seconds);
  const quiet = Math.round(8 * rate);
  const d = noise(5);
  const left = new Float64Array(size), right = new Float64Array(size);
  for (let n = quiet; n < size; n++) {
    const t = n / rate;
    left[n] = t % 1 < 0.5 ? 0.2 * Math.sin(2 * Math.PI * 2000 * t) : 0;
    right[n] = 0.002 * (2 * d() - 1);
  }
  return [left, right];
}

/** A draft's `sound` list, its picture's effects left out. */
function draft(name) {
  const raw = JSON.parse(fs.readFileSync(path.join(WEB, `profiles/${name}.json`), 'utf8'));
  raw.effects = [];
  delete raw.closed;
  delete raw.choices;
  return profileOf(raw);
}

// ---- 2. the guard ----

test('the stream\'s guard, at every block: over four rooms, the deliriant draft at 1 played is at or under the caps of what was heard, the caps keep between the floors and the tops, and a steady tone does not pump', (t) => {
  const rate = 48000;
  const all = rooms(rate, 20);
  const figures = {};
  for (const [name, room] of Object.entries(all)) {
    const got = holdsUnderCaps(name, room, rate, run(measures(room, rate), rate, { groups: [1, 3, 2, 7] }));
    // Over the steady tone the gain played is under 0.1 for no more than 40 blocks in a row.
    if (name === 'tone') assert.ok(got.longestLow <= 40, `over the steady tone the gain was under 0.1 for ${got.longestLow} blocks in a row`);
    figures[name] = got.figures;
  }
  t.diagnostic(`dB of full scale, after the fade-in: ${JSON.stringify(figures)}`);
});

test('the stream\'s guard, at every block: a room of two channels, one ear a tone on half of each second after 8 seconds of silence, at 48000 and at 44100', () => {
  for (const rate of [48000, 44100]) {
    const room = oneEar(rate, 18);
    holdsUnderCaps(`one ear at ${rate}`, room, rate, run(measures(room, rate), rate, { groups: [4, 1, 9] }));
  }
});

test('the stream\'s guard, at every block: an intensity that jumps from 0 to 1, and the sound box toggled every 50 ms', () => {
  const rate = 48000;
  const room = rooms(rate, 16).speech;
  const measured = measures(room, rate);
  const jump = run(measured, rate, { settings: { ...SETTINGS, intensity: 0 }, at: { block: 1000, settings: SETTINGS }, groups: [3] });
  holdsUnderCaps('intensity 0 to 1', room, rate, jump);
  assert.ok(jump.samples[0].some((v) => v !== 0), 'sound after the jump');
  const toggles = [];
  for (let block = 10; block < measured.length; block += 10) toggles.push({ block, settings: { ...SETTINGS, on: (block / 10) % 2 === 0 } });
  holdsUnderCaps('the box toggled', room, rate, run(measured, rate, { at: toggles, groups: [5] }));
});

/**
 * A test profile whose made sound is loud and steady, and low, so that the level cap holds it before the tone cap: static held
 * in a low band, six voices that murmur all the time behind a wall at 500 Hz, and a heartbeat.
 */
const LOUD = profileOf({
  format: 1,
  name: 'live-loud',
  class: 'test',
  about: 'A profile for the tests of the stream\'s guard (AU-21): its made sound is over the caps of a quiet room. It stands for no substance and its figures mean nothing.',
  effects: [],
  sound: [
    { effect: 'static', standing: 'guessed', source: 'Chosen to exercise the page.', params: { amount: up(1), every: curve(0), width: curve(0.7), low: curve(100), high: curve(400) } },
    { effect: 'auditory-hallucination', standing: 'guessed', source: 'Chosen to exercise the page.', params: { amount: up(1), voices: curve(6), talk: curve(1), whisper: curve(0), near: curve(0) } },
    { effect: 'heartbeat', standing: 'guessed', source: 'Chosen to exercise the page.', params: { amount: up(1), rate: curve(90) } },
  ],
});

test('the stream\'s guard, at every block: a loud steady made sound that comes in at once, at 48000 and at 44100, in a quiet room and in two channels', () => {
  for (const rate of [48000, 44100]) {
    for (const [name, room] of [['quiet', rooms(rate, 14).quiet], ['one ear', oneEar(rate, 14)]]) {
      const measured = measures(room, rate);
      const got = run(measured, rate, { profile: LOUD, settings: { ...SETTINGS, intensity: 0 }, at: { block: 1800, settings: SETTINGS }, groups: [6] });
      holdsUnderCaps(`loud in the ${name} room at ${rate}`, room, rate, got);
      assert.ok(Math.min(...got.stream.record.gains) < 0.7, `${name} at ${rate}: the guard took the loud sound down`);
    }
  }
  // And climbing, through the camera's come-up of 12 seconds, in a quiet room with one click at its start, so that the ceiling
  // is high and the level cap holds the sound: the gain falls block by block as the sound grows.
  const rate = 48000;
  const room = rooms(rate, 16).quiet;
  room[2400] = 0.5;
  holdsUnderCaps('loud, coming up', room, rate, run(measures(room, rate), rate, { profile: LOUD, settings: { ...SETTINGS, rise: 12 }, groups: [6] }));
});

test('the stream\'s guard, at every block: each of the five drafts at 1 in a quiet room', () => {
  const rate = 48000;
  const room = rooms(rate, 12).quiet;
  const measured = measures(room, rate);
  const names = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles/index.json'), 'utf8'));
  assert.equal(names.length, 5);
  for (const name of names) {
    holdsUnderCaps(name, room, rate, run(measured, rate, { profile: draft(name), groups: [2] }));
  }
});

// ---- 3. intensity 0 ----

test('at intensity 0 every played sample is 0, and after a drop to 0 mid-stream every sample from that moment is 0', () => {
  const rate = 24000;
  const room = rooms(rate, 12).speech;
  const measured = measures(room, rate);
  const zero = run(measured, rate, { settings: { ...SETTINGS, intensity: 0 } }).samples;
  assert.ok(zero.every((x) => x.length > 0 && x.every((v) => v === 0)), 'at 0 every played sample is 0');
  const drop = 1500;
  const { samples, stream } = run(measured, rate, { at: { block: drop, settings: { ...SETTINGS, intensity: 0 } }, groups: [5] });
  const b = blockLength(rate);
  // What was played when the intensity dropped is what was played up to then: the drop is at the released head.
  const released = stream.record.gains.length;
  assert.ok(released > drop);
  const before = run(measured.slice(0, drop), rate, { groups: [5] }).samples;
  const moment = before[0].length;
  assert.ok(moment > 0 && moment < drop * b);
  let loud = 0;
  for (let n = 0; n < moment; n++) loud = Math.max(loud, Math.abs(samples[0][n]), Math.abs(samples[1][n]));
  assert.ok(loud > 0, 'sound was played before the drop');
  for (const x of samples) for (let n = moment; n < x.length; n++) assert.equal(x[n], 0, `sample ${n} after the drop at ${moment}`);
  // The page's sound box off is the same: nothing is played.
  const off = run(measured.slice(0, 900), rate, { settings: { ...SETTINGS, on: false } }).samples;
  assert.ok(off.every((x) => x.every((v) => v === 0)), 'with the sound box off every played sample is 0');
});

// ---- 4. repeatable ----

test('the same measures, seed and intensities give the same samples, made in pieces of any size, and another version gives others', () => {
  const rate = 24000;
  const room = rooms(rate, 14).grows;
  const measured = measures(room, rate);
  // The measures themselves are the same over any pieces of the room.
  const odd = measures(room, rate, 37);
  assert.equal(odd.length, measured.length);
  for (let k = 0; k < measured.length; k++) for (const key of ['whole', 'E', 'W', 'peak']) assert.equal(odd[k][key][0], measured[k][key][0], `block ${k}'s ${key}`);
  const change = { block: 1700, settings: { ...SETTINGS, intensity: 0.6 } };
  const a = run(measured, rate, { at: change, groups: [1] }).samples;
  const b = run(measured, rate, { at: change, groups: [200, 3, 41] }).samples;
  const c = run(measured, rate, { at: change, groups: [measured.length] }).samples;
  for (const other of [b, c]) {
    assert.equal(other[0].length, a[0].length);
    for (let ch = 0; ch < 2; ch++) for (let n = 0; n < a[ch].length; n++) if (other[ch][n] !== a[ch][n]) assert.fail(`sample ${n} of channel ${ch}: ${other[ch][n]} against ${a[ch][n]}`);
  }
  let loud = 0;
  for (const x of a) for (const v of x) loud = Math.max(loud, Math.abs(v));
  assert.ok(loud > 1e-3, `a sound was made (${loud})`);
  const version = run(measured, rate, { at: change, groups: [64], version: 3 }).samples;
  let apart = 0;
  for (let n = 0; n < a[0].length; n++) apart = Math.max(apart, Math.abs(version[0][n] - a[0][n]));
  assert.ok(apart > 1e-4, 'another version is another sound');
});

// ---- a clip of more than two channels ----

test('a clip of three channels: each made sound adds to every channel what it adds to the one channel of a mono clip, static included', () => {
  const rate = 24000;
  const [mono] = testSound(rate, 6);
  const size = mono.length;
  for (const { module, params } of CUT) {
    const profile = profileOf({
      format: 1,
      name: 'live-three',
      class: 'test',
      about: 'A profile for the tests of a clip of three channels (AU-21). It stands for no substance and its figures mean nothing.',
      effects: [],
      sound: [{ effect: module.name, standing: 'guessed', source: 'Chosen to exercise the page.', params }],
    });
    const use = profile.sound[0];
    const times = controlTimes(size / rate);
    const values = new SampleValues(use, atPoints(use, 1, times), times, rate, size);
    const context = { rate, seed: 987654321, recordings: readings, caps: { heldCap: 0.01 } };
    // The mono clip's first channel: the sound with what the effect adds to one channel (static makes a mono clip two).
    const one = module.apply([mono], values, context)[0];
    const three = module.apply([mono, mono, mono], values, context);
    assert.equal(three.length, 3, `${module.name} keeps three channels`);
    let added = 0;
    for (let n = 0; n < size; n++) added = Math.max(added, Math.abs(one[n] - mono[n]));
    assert.ok(added > 1e-4, `${module.name} adds a sound (${added})`);
    for (const x of three) {
      let worst = 0;
      for (let n = 0; n < size; n++) worst = Math.max(worst, Math.abs(x[n] - one[n]));
      assert.ok(worst <= 1e-12, `${module.name}: a channel of three is ${worst} from the mono clip's`);
    }
  }
});

// ---- what is not a number, and a worker that falls behind ----

test('a room\'s measure and a made sample that are not numbers become silence: the played sound stays a number, under the caps', () => {
  const rate = 48000;
  const room = rooms(rate, 12).speech;
  const measured = measures(room, rate);
  measured[700] = { whole: [NaN], E: [Infinity], W: [NaN], peak: [-Infinity] };
  measured[701] = { whole: [1e300], E: [NaN], W: [0], peak: [NaN] };
  const stream = new Stream({ rate, profile: DELIRIANTS, settings: SETTINGS, recordings: readings, record: true });
  const heart = stream.entries.find(({ use }) => use.effect.name === 'heartbeat').made;
  const make = heart.make;
  heart.make = (a, b, room2, out) => {
    make(a, b, room2, out);
    if (a <= 1500 * 240 && b > 1500 * 240) { out[0][0] = NaN; out[1][3] = Infinity; out[0][7] = -1e12; }
  };
  const parts = [[], []];
  for (let k = 0; k < measured.length; k += 4) stream.push(measured.slice(k, k + 4)).samples.forEach((x, c) => parts[c].push(...x));
  const samples = parts.map((x) => Float64Array.from(x));
  assert.equal(stream.notFinite, 3, 'the three made samples that were not numbers were silenced');
  // The room's measures were changed, so its caps are not guard.js's of the room's samples.
  holdsUnderCaps('not a number', room, rate, { samples, stream }, { same: false });
});

test('a worker that falls more than a second behind the room starts afresh: the player is flushed, old blocks are dropped, and the caps and the fade-in start again', () => {
  const rate = 48000;
  const room = rooms(rate, 12).speech;
  const blocks = new RoomBlocks(rate);
  const messages = [];
  for (let at = 0; at < room.length; at += 128) {
    const m = blocks.feed([room.subarray(at, at + 128)]);
    if (m.count) messages.push(m);
  }
  let clock = 0;
  const posted = [];
  let settings = SETTINGS;
  const started = [];
  const feeder = new StreamFeeder((shift) => { const one = new Stream({ rate, profile: DELIRIANTS, settings: { ...settings, offset: settings.offset + shift }, recordings: readings, record: true }); started.push(one); return one; }, { post: (m) => posted.push(m), now: () => clock, settings, rate });
  const blockMs = 1000 * blockLength(rate) / rate;
  // On time for the first 6 seconds; then the worker stalls for 1.5 seconds and the measures queued meanwhile come late.
  let sent = 0;
  for (const m of messages) {
    const due = sent * blockMs;
    sent += m.count;
    if (due < 6000) clock = due;
    else if (due < 7500) clock = 7500 + (due - 6000) * 0.01; // processed late, in a rush
    else clock = due;
    feeder.feed({ ...m, stamp: due });
  }
  assert.equal(feeder.restarts, 1, 'one fresh start');
  assert.equal(started.length, 2);
  assert.ok(posted.some((m) => m.flush === true), 'the player was flushed');
  const second = started[1];
  // Measures due at d are read at 7500 + (d - 6000) / 100 ms: more than 0.1 s late until d reaches about 7414 ms.
  const fresh = (12000 - (7500 - 60 - 100) / 0.99) / blockMs;
  assert.ok(Math.abs(second.blocks - fresh) <= 2, `the measures that came late were dropped (${second.blocks} made after the fresh start, ${fresh.toFixed(1)} expected)`);
  assert.ok(second.record.caps[0].cap <= started[0].record.caps.at(-1).cap, 'the caps started again from the floors');
  // The fresh stream's first second is heard only: what it played first is silence.
  const afterFlush = posted.slice(posted.findIndex((m) => m.flush) + 1).filter(Array.isArray);
  const firstSecond = afterFlush.flatMap((m) => Array.from(m[0])).slice(0, rate * 0.9);
  assert.ok(firstSecond.length > 0 && firstSecond.every((v) => v === 0), 'the fade-in starts again');
  assert.ok(BEHIND === 1.0);
  // The settings: the player is told when the sound shuts and when it opens.
  settings = { ...SETTINGS, intensity: 0 };
  feeder.set(settings);
  settings = SETTINGS;
  feeder.set(settings);
  assert.deepEqual(posted.filter((m) => !Array.isArray(m) && 'shut' in m), [{ shut: true }, { shut: false }]);
});

test('after a fresh start the course carries on at the camera\'s own time: the same as a stream that never fell behind, before and after a change of settings', () => {
  const rate = 48000;
  const room = rooms(rate, 30).quiet;
  const blocks = new RoomBlocks(rate);
  const messages = [];
  for (let at = 0; at < room.length; at += 128) {
    const m = blocks.feed([room.subarray(at, at + 128)]);
    if (m.count) messages.push(m);
  }
  // A come-up of 12 seconds, the stream ticked 3 seconds after the camera started, and a stall at 20 seconds.
  let settings = { ...SETTINGS, rise: 12, offset: 3 };
  const started = [];
  let clock = 0;
  const feeder = new StreamFeeder((shift) => {
    const one = new Stream({ rate, profile: DELIRIANTS, settings: { ...settings, offset: settings.offset + shift }, recordings: readings });
    started.push(one);
    return one;
  }, { post: () => {}, now: () => clock, settings, rate });
  const blockMs = 1000 * blockLength(rate) / rate;
  let sent = 0;
  for (const m of messages) {
    const due = sent * blockMs;
    sent += m.count;
    clock = due < 20000 ? due : due < 21500 ? 21500 : due;
    feeder.feed({ ...m, stamp: due });
  }
  assert.equal(feeder.restarts, 1);
  const [never, fresh] = [new Stream({ rate, profile: DELIRIANTS, settings, recordings: readings }), started[1]];
  const shift = Math.round(feeder.shift * rate);
  assert.ok(feeder.shift > 21 && feeder.shift < 22, `the fresh stream starts ${feeder.shift} s into the room`);
  const same = (what) => {
    for (const seconds of [0, 0.5, 2, 5, 10]) {
      const n = Math.round(seconds * rate);
      const [got, want] = [fresh.intensityAt(n), never.intensityAt(n + shift)];
      assert.ok(Math.abs(got - want) <= 1e-12, `${what}: ${seconds} s after the fresh start the intensity is ${got}, not ${want}`);
    }
  };
  same('the course');
  assert.equal(fresh.intensityAt(0), 1, 'the camera\'s course is at the top 24 s after the camera started');
  // A change of settings keeps the shift.
  settings = { ...SETTINGS, rise: 30, offset: 3 };
  feeder.set(settings);
  never.set(settings);
  same('after a change');
  assert.ok(fresh.intensityAt(0) < 1, 'and follows the new come-up');
});

test('the five made sounds are found by name, at their places in the whole list', () => {
  assert.deepEqual(madeEntries(DELIRIANTS).map(({ use, place }) => [place, use.effect.name]), [[2, 'knocks'], [4, 'heartbeat'], [5, 'tinnitus'], [6, 'auditory-hallucination'], [8, 'static']]);
  assert.equal(makesSound(DELIRIANTS), true);
  const none = profileOf({ format: 1, name: 'none', class: 'test', about: 'A profile for the tests. It stands for no substance.', effects: [], sound: [{ effect: 'pulse', standing: 'guessed', source: 'Chosen to exercise the page.', params: { pulse: up(0.5) } }] });
  assert.equal(makesSound(none), false);
  assert.ok(StreamGuard);
});

// ---- 5 and 6. in a browser ----

let site, browser, folder;
before(async () => {
  folder = tempFolder('live-sound');
  const picture = path.join(folder, 'pattern.y4m');
  const sound = path.join(folder, 'tone.wav');
  const make = (args) => {
    const done = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { encoding: 'utf8' });
    assert.equal(done.status, 0, done.stderr);
  };
  make(['-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=1', '-frames:v', '1', '-pix_fmt', 'yuv420p', picture]);
  make(['-f', 'lavfi', '-i', "aevalsrc='if(gte(t,2),0.25*sin(2*PI*1000*t),0)':s=48000:d=4", '-ac', '1', '-c:a', 'pcm_s16le', sound]);
  site = await serve();
  const args = [...BROWSER_FLAGS, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${picture}`, `--use-file-for-fake-audio-capture=${sound}`];
  try {
    browser = await chromium.launch({ args });
  } catch (error) {
    if (!process.env.CHROMIUM_EXECUTABLE) throw error;
    browser = await chromium.launch({ args, executablePath: process.env.CHROMIUM_EXECUTABLE });
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

// Every connection and disconnection made in the page, so that the test can follow each path to the speakers.
function spyOnConnections() {
  window.connections = [];
  window.cuts = [];
  const connect = AudioNode.prototype.connect;
  const disconnect = AudioNode.prototype.disconnect;
  AudioNode.prototype.connect = function (target, ...rest) {
    window.connections.push({ from: this, to: target });
    return connect.call(this, target, ...rest);
  };
  AudioNode.prototype.disconnect = function (...rest) {
    window.cuts.push(this);
    return disconnect.call(this, ...rest);
  };
  // While `window.holdSettings` is true, the settings sent to a worker reach it 1.5 seconds late, as a busy worker reads them.
  const post = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function (data, ...rest) {
    if (window.holdSettings && data?.type === 'settings') {
      setTimeout(() => post.call(this, data, ...rest), 1500);
      return undefined;
    }
    return post.call(this, data, ...rest);
  };
}

/**
 * HK-27: every long task and long animation frame of the page from its load, with the time of the tick on `#play-room`, so that a
 * test can say what held the page's thread after the tick. The test's own hold (`holdOnResumed`) is told by `window.hold` and left out.
 */
function watchLongTasks() {
  window.longTasks = [];
  window.tickedAt = null;
  document.addEventListener('click', (event) => { if (event.target?.id === 'play-room' && window.tickedAt === null) window.tickedAt = performance.now(); }, true);
  window.hold = null; // [begin, end] of the test's own hold of the thread, by the page's clock
  const keep = (entry) => {
    const scripts = (entry.scripts ?? []).map((s) => `${s.invokerType} ${s.invoker} ${s.sourceFunctionName || ''}@${(s.sourceURL || '').split('/').pop()}:${s.sourceCharPosition} ${Math.round(s.duration)} ms`);
    window.longTasks.push({ type: entry.entryType, start: entry.startTime, duration: entry.duration, blocking: entry.blockingDuration ?? null, scripts });
  };
  for (const type of ['long-animation-frame', 'longtask']) {
    try { new PerformanceObserver((list) => list.getEntries().forEach(keep)).observe({ type, buffered: true }); } catch { /* not in this browser */ }
  }
}

/**
 * The long tasks and long animation frames from the tick to `until` seconds after it (by the page's clock), in words: of each kind
 * the count, the sum of their lengths, and the longest with when it began after the tick and the scripts it ran.
 */
const longTasksAfterTick = (page, until = Infinity) => page.evaluate((untilMs) => {
  const from = window.tickedAt ?? 0;
  const tasks = window.longTasks.filter((t) => !window.hold || t.start >= window.hold[1] || t.start + t.duration <= window.hold[0]);
  const list = tasks.filter((t) => t.start + t.duration >= from && t.start <= from + untilMs);
  const of = (type) => {
    const mine = list.filter((t) => t.type === type);
    const longest = mine.reduce((a, b) => (b.duration > (a?.duration ?? -1) ? b : a), null);
    return { count: mine.length, sum: Math.round(mine.reduce((n, t) => n + t.duration, 0)), longest: longest && { at: Math.round(longest.start - from), ms: Math.round(longest.duration), scripts: longest.scripts.slice(0, 6) } };
  };
  const top = tasks.reduce((a, b) => (b.duration > (a?.duration ?? -1) ? b : a), null);
  return { tickedAt: window.tickedAt, held: window.hold && window.hold.map((at) => Math.round(at - from)), since: Math.round(performance.now() - from), total: tasks.length, longestSinceLoad: top && { type: top.type, at: Math.round(top.start - from), ms: Math.round(top.duration), scripts: top.scripts.slice(0, 4) }, longtask: of('longtask'), frame: of('long-animation-frame') };
}, Number.isFinite(until) ? until * 1000 : 1e12);

/**
 * Holds the page's thread for 4.5 seconds from the moment it has done its part of the start (`steps.resumed`), once the box is ticked. The
 * watch is in the page before the tick. [Until HK-38 the hold was sent once the test had seen `resumed`, and on a slow machine it could come
 * after the first sound.]
 */
const holdOnResumed = (page) => page.evaluate(() => {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => {
    const begun = performance.now();
    while (performance.now() < begun + 4500) { /* busy */ }
    window.hold = [begun, performance.now()];
  };
  // The hold is the page's next task once it notes `resumed`: a timer that looks for it could itself come late. The page notes the audio
  // clock's time last, and notes no step that is there already, so it is that time which is watched for.
  const look = () => {
    const steps = window.sensorium.cameraState().playing?.steps;
    if (!steps) { setTimeout(look, 5); return; }
    if (steps.resumed != null) { port2.postMessage(null); return; }
    Object.defineProperty(steps.clock, 'resumed', {
      configurable: true,
      get: () => undefined,
      set(value) { Object.defineProperty(steps.clock, 'resumed', { value, writable: true, enumerable: true, configurable: true }); port2.postMessage(null); },
    });
  };
  look();
});

/** The graph now: what reaches the speakers, whether the player has an input, and whether the microphone reaches the speakers but through the gain of 0. */
const graph = (page) => page.evaluate(() => {
  const live = window.connections.filter((c) => !window.cuts.includes(c.from));
  const kind = (node) => (node instanceof AudioWorkletNode ? `worklet ${node.numberOfInputs} in` : node.constructor.name);
  const into = live.filter((c) => c.to instanceof AudioDestinationNode).map((c) => [kind(c.from), c.from instanceof GainNode ? c.from.gain.value : null]);
  const players = live.filter((c) => c.to instanceof AudioDestinationNode && c.from instanceof AudioWorkletNode).map((c) => c.from);
  const fedPlayer = live.some((c) => players.includes(c.to));
  // From the microphone's source, every node it feeds; a path to the speakers that is not through a gain of 0 is a leak.
  const sources = live.filter((c) => c.from instanceof MediaStreamAudioSourceNode).map((c) => c.from);
  const reached = new Set(sources);
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of live) {
      if (!reached.has(c.from) || reached.has(c.to)) continue;
      if (c.from instanceof GainNode && c.from.gain.value === 0) continue; // nothing passes a gain of 0
      reached.add(c.to);
      grew = true;
    }
  }
  const leaks = [...reached].some((node) => node instanceof AudioDestinationNode);
  return { into: into.sort(), fedPlayer, leaks, players: players.length };
});

const cameraState = (page) => page.evaluate(() => window.sensorium.cameraState());

/** Unticks or ticks by a press in the page and gives the seconds until `cameraState().playing.level` is 0 (at most 2). */
const quietAfter = async (page, act) => {
  await page.waitForFunction(() => (window.sensorium.cameraState().playing?.level ?? 0) > 0);
  return quieted(page, act);
};
/**
 * Acts in the page while the player sounds, and gives the seconds of the audio clock from the act to the start of the player's
 * first silent window after it: when the sound stopped, as the player heard it, whatever the page's own thread is doing.
 *
 * The act is made in the same task as a report of the player's (`play-worklet.js`, every 8 quanta, about 21 ms) whose window
 * sounded and ended at most FRESH seconds before the act. Until HK-17 it was made after a wait for `playing.level > 0` and a
 * second round trip: on a busy runner the player could run dry between the two (the worker behind; a block took it 845 ms on
 * CI), its silent window then began before the act, `quietFrom` never changed, and the wait for a silent window after the act
 * could not pass (CI, 2026-12-08: the sound box off; seen here with a pause of 300 ms between the two and a worker made slow,
 * the player at the act at level 0, silent from 0.2 s before it). A report older than FRESH is passed over, not taken: the
 * act waits for a fresh one. The bound of the wait is unchanged: a silent window from at most 0.05 seconds before the act,
 * which a player that sounded until at most FRESH before it can give, and a way out that stops the sound late, or not at
 * all, leaves sounding windows after the act and fails as before.
 */
const FRESH = 0.05; // seconds: the wait's own slack, so that a player sounding at the act can always meet it
async function silentAfter(page, act) {
  const acted = await page.evaluate(`new Promise((resolve) => {
    const players = window.connections.filter((c) => !window.cuts.includes(c.from) && c.to instanceof AudioDestinationNode
      && c.from instanceof AudioWorkletNode && c.from.numberOfInputs === 0);
    const player = players[players.length - 1]?.from;
    if (!player) return resolve({ error: 'no player joined to the speakers' });
    const span = 8 * 128 / player.context.sampleRate; // one report's window, in seconds
    const passed = []; // the reports passed over: [level, seconds from the window's end to the look]
    const hear = ({ data }) => {
      if (!('level' in data)) return;
      const s = window.sensorium.cameraState();
      const late = s.contextTime - (data.from + span);
      if (!(data.level > 0) || late > FRESH_SECONDS) {
        if (passed.length < 400) passed.push([data.level, +late.toFixed(3)]);
        return;
      }
      done();
      const was = { ...s.playing, report: data };
      (${act})();
      resolve({ at: s.contextTime, was, late, passed: passed.length });
    };
    const timer = setTimeout(() => { done(); resolve({ error: 'no fresh report that sounded in ONE_STEP ms', passed }); }, ONE_STEP);
    const done = () => { clearTimeout(timer); player.port.removeEventListener('message', hear); };
    player.port.addEventListener('message', hear);
  })`.replace('FRESH_SECONDS', String(FRESH)).replaceAll('ONE_STEP', String(ONE_STEP)));
  assert.equal(acted.error, undefined, `the act was not made: ${acted.error} (${JSON.stringify(acted.passed)})`);
  const { at, was } = acted;
  try {
    await page.waitForFunction((t) => { const p = window.sensorium.cameraState().playing; return p.quietFrom !== null && p.quietFrom >= t - 0.05; }, at);
  } catch (error) {
    const s = await cameraState(page);
    throw new Error(`no silent window from ${(at - 0.05).toFixed(3)} s on: the act at ${at.toFixed(3)} s of the audio clock, ${acted.late.toFixed(3)} s after the end of a report that sounded (${acted.passed} passed over), the player then ${JSON.stringify(was)}, now ${JSON.stringify(s.playing)} at ${s.contextTime?.toFixed(3)} s (${error.message})`);
  }
  return (await cameraState(page)).playing.quietFrom - at;
}

const quieted = (page, act) => page.evaluate(`new Promise((resolve) => {
  const start = performance.now();
  (${act})();
  const look = () => {
    const playing = window.sensorium.cameraState().playing;
    if (!playing || playing.level === 0) return resolve((performance.now() - start) / 1000);
    if (performance.now() - start > 2000) return resolve(Infinity);
    setTimeout(look, 2);
  };
  look();
})`);

/** The start of the sounds in words (`cameraState().playing`): when the page's thread heard of the first sound, the fresh starts, the longest block and each step's seconds from the tick. */
const startWords = (playing) => `the page heard of it at ${playing?.firstSeen?.toFixed(3)} s; fresh starts after falling behind: ${playing?.restarts}; the longest block made in the worker: ${playing?.longest?.toFixed(1)} ms; the steps in seconds from the tick, by the page's thread and the worker's: ${JSON.stringify(Object.fromEntries(Object.entries(playing?.steps ?? {}).filter(([k]) => k !== 'clock')))}; by the audio clock: ${JSON.stringify(playing?.steps?.clock)}`;

async function startCamera(page) {
  await useOwn(page, '#camera');
  await page.waitForFunction(() => window.sensorium.cameraState().on);
  await page.waitForFunction(() => document.getElementById('picture').dataset.warm === 'done');
}

async function hearRoom(page) {
  await page.locator('#hear-room').check();
  // Heard: the listener's worklet is joined and its blocks come in.
  await page.waitForFunction(() => window.sensorium.cameraState().heard?.samples > 0);
}

/**
 * Ticks the box and waits for the player's first sample that is not 0: the seconds of the audio clock from the tick to it, which
 * is what a listener hears, and from the context's start (`steps.clock.resumed`) to it, read in the same look, with the start
 * in words. [Until HK-18 the page took them by its own thread when the player's message reached it, which on a
 * busy runner waits behind the drawing: CI, 2026-12-08, 5.073 seconds.] The wait is a step's,
 * since the first sound is judged by the audio clock and the page can hear of it seconds later, so that a slow tick fails on the
 * caller's assertion, with the steps of the start in its message, and not on the wait (HK-21: CI run 48090744883 failed on a wait of
 * 10 seconds as long as the bound, and printed no figure; until HK-36 the wait was the bound and 10 seconds).
 */
async function playRoom(page) {
  // The page keeps the last play's figures until a new stream starts, and a start waits on the worker: on a box ticked again
  // the first sound waited for is the new play's, and it is read in the same look (on CI's runner, 2026-12-08, the wait passed
  // on the old figure and the read after it found the new play's null). The new play is told by its own `steps`, a new object
  // each play, and not by its figure: the audio clock moves in steps of 128 samples, so two plays' figures can be equal
  // (HK-21: 1.739, 1.750 and 1.759 s each came twice here, and a tick whose figure was the last one's was waited for until the
  // wait ran out).
  await page.evaluate(() => { window.lastPlaySteps = window.sensorium.cameraState().playing?.steps ?? null; });
  await page.locator('#play-room').check();
  const got = await page.waitForFunction(() => {
    const playing = window.sensorium.cameraState().playing;
    return playing && playing.steps !== window.lastPlaySteps && playing.first != null ? playing : false;
  }, null, { timeout: ONE_STEP });
  const playing = await got.jsonValue();
  return { first: playing.first, fromResumed: playing.first - playing.steps.clock.resumed, words: startWords(playing) };
}

// The most seconds of the audio clock from the page's part of the start (`steps.clock.resumed`, the context running) to the
// first sample that is not 0 (HK-21). The designed wait is 1.66 s: the first second heard only, the release 82 blocks (0.41 s)
// on, and the player's 0.25 s. Measured from `resumed`: 1.67 to 1.70 s here at rest and under load (HK-18's table), 1.68 s on
// CI's loaded runner (run 48102784711, where `resumed` itself came 4.36 s after the tick). The 0.84 s more is room for a slow
// block before the first release (CI's runner took up to 0.85 s for one before HK-21). A first sound that waited for the
// page's thread would come after the hold of 4.5 s in the busy-thread test.
const FIRST_AFTER_RESUMED = 2.5;

/**
 * Holds a tick's first sound to FIRST_AFTER_RESUMED by the audio clock from the context's start (HK-25), as the busy-thread
 * test is held. Before `resumed` the page only fetches and compiles its worklets and makes its worker, and on a loaded runner
 * that is the runner's time: the deploy of bdec320 took 8.83 s to `resumed` at the fourth tick, and the first sample came
 * 2.148 s after it, 10.977 s after the tick, against a bound of 10 from the tick. The figure from the tick stays in the message.
 */
function judgeFirst(got, what) {
  assert.ok(got.fromResumed > 1.0 && got.fromResumed <= FIRST_AFTER_RESUMED, `${what}: the first sample that is not 0 came ${got.fromResumed.toFixed(3)} s after the context's start by the audio clock, ${got.first.toFixed(3)} s after the tick (${got.words})`);
}

test(`in a browser: at each of four ticks the box plays the deliriant draft's sounds through a player with no input, the first within ${FIRST_AFTER_RESUMED} seconds of the context's start by the audio clock, and every way out stops them within 0.1 seconds`, { timeout: 300000 }, async () => {
  const opened = await openAndWait(browser, site, openPage, { init: spyOnConnections });
  const { page } = opened;
  try {
    await throttle(page);
    let before = await draws(page);
    await page.locator('#profile-list').selectOption('deliriants-draft');
    await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) > n, before);
    await setSlider(page, '#intensity', 1);
    before = await draws(page);
    await startCamera(page);
    assert.equal(await page.locator('#play-room').isVisible(), false, 'no box before the room is heard');
    await hearRoom(page);
    assert.equal(await page.locator('#play-room').isVisible(), true, 'the box shows while the room is heard');
    assert.equal(await page.locator('#play-room').isChecked(), false, 'and is unticked at the start');
    assert.equal(await page.locator('#play-room-note').textContent(), 'Only with headphones on. Through speakers the microphone would hear them.');
    // Unticked: AU-20's graph, the one way to the speakers a gain of 0.
    const deaf = await graph(page);
    assert.deepEqual(deaf.into, [['GainNode', 0]], JSON.stringify(deaf));
    assert.equal(deaf.leaks, false);
    assert.equal((await cameraState(page)).playing, null);

    // Ticked: the first sound within FIRST_AFTER_RESUMED of the context's start, from a player with no input; the gain of 0 and
    // the player alone reach the speakers.
    const first = await playRoom(page);
    judgeFirst(first, 'ticked');
    const playing = await graph(page);
    assert.deepEqual(playing.into, [['GainNode', 0], ['worklet 0 in', null]], JSON.stringify(playing));
    assert.equal(playing.fedPlayer, false, 'nothing feeds the player');
    assert.equal(playing.leaks, false, 'no node fed by the microphone reaches the speakers but through the gain of 0');
    await page.waitForFunction(() => window.sensorium.cameraState().playing.level > 0);
    assert.match(await page.locator('#camera-note').textContent(), /It is never played, kept or sent\./);
    // The draft plays a voice: the readings reach this stream's worker, once, before the changes of settings below.
    await page.waitForFunction(() => window.sensorium.cameraState().playing.readingsSent >= 1);

    // The intensity set to 0 while the sound plays, with the worker reading its settings 1.5 seconds late (busy): the page's
    // own message to the player drops what it holds, and it is silent within 0.1 seconds by the audio clock.
    const setIntensity = (v) => `() => { const i = document.getElementById('intensity'); i.value = '${v}'; i.dispatchEvent(new Event('input', { bubbles: true })); }`;
    await page.evaluate(() => { window.holdSettings = true; });
    const zeroed = await silentAfter(page, setIntensity(0));
    assert.ok(zeroed <= 0.1, `at intensity 0 the player fell silent ${zeroed.toFixed(3)} s after (by the audio clock)`);
    await page.waitForTimeout(400);
    assert.equal((await cameraState(page)).playing.level, 0, 'and stays 0 at intensity 0');
    await page.waitForTimeout(1500); // the held settings have reached the worker
    await page.evaluate(() => { window.holdSettings = false; });
    await page.evaluate(`(${setIntensity(1)})()`);
    await page.waitForFunction(() => window.sensorium.cameraState().playing.level > 0);
    // The page's sound box off, the same.
    const boxOff = await silentAfter(page, "() => document.getElementById('sound-on').click()");
    assert.ok(boxOff <= 0.1, `with the sound box off the player fell silent ${boxOff.toFixed(3)} s after (by the audio clock)`);
    await page.waitForTimeout(400);
    assert.equal((await cameraState(page)).playing.level, 0, 'and stays 0 with the sound box off');
    await page.evaluate(() => document.getElementById('sound-on').click());
    await page.waitForFunction(() => window.sensorium.cameraState().playing.level > 0);

    // Four changes of settings later, the readings were posted to the worker once (HK-18: until then, at every change).
    assert.equal((await cameraState(page)).playing.readingsSent, 1, 'the readings were posted to the stream\'s worker once');

    // Unticking the box: the level is 0 within 0.1 seconds, and the player's node is gone.
    const unticked = await quietAfter(page, "() => document.getElementById('play-room').click()");
    assert.ok(unticked <= 0.1, `unticked, the level was 0 after ${unticked} s`);
    assert.deepEqual((await graph(page)).into, [['GainNode', 0]]);
    await page.waitForTimeout(500);
    assert.equal((await cameraState(page)).playing.level, 0, 'and stays 0');

    // Ticked again, then the room's box unticked: the sound stops and the box goes.
    const again = await playRoom(page);
    // Every tick is held from the context's start, as the first is (HK-25). Until HK-25 a later tick was held to 10 seconds
    // from the tick (HK-21): CI's runner took 7.5 seconds for the third, and 10.977 for the fourth in the deploy of bdec320,
    // 8.83 of them before `resumed`.
    judgeFirst(again, 'ticked again');
    const deafened = await quietAfter(page, "() => document.getElementById('hear-room').click()");
    assert.ok(deafened <= 0.1, `the room's box unticked, the level was 0 after ${deafened} s`);
    assert.equal(await page.locator('#play-room').isVisible(), false);
    assert.equal(await page.locator('#play-room').isChecked(), false);

    // Ticked again, then the camera stopped.
    await hearRoom(page);
    const third = await playRoom(page);
    const timings = (await cameraState(page)).playing;
    judgeFirst(third, 'ticked a third time');
    const stopped = await quietAfter(page, "() => document.getElementById('camera').click()");
    assert.ok(stopped <= 0.1, `the camera stopped, the level was 0 after ${stopped} s`);
    await page.waitForFunction(() => !window.sensorium.cameraState().on);
    assert.equal((await graph(page)).into.length, 0, 'nothing reaches the speakers');

    // A change of the audio devices unticks the box.
    await startCamera(page);
    await hearRoom(page);
    const fourth = await playRoom(page);
    judgeFirst(fourth, 'ticked after a fresh start of the camera');
    const changed = await quietAfter(page, "() => navigator.mediaDevices.dispatchEvent(new Event('devicechange'))");
    assert.ok(changed <= 0.1, `a devicechange, the level was 0 after ${changed} s`);
    assert.equal(await page.locator('#play-room').isChecked(), false, 'a devicechange unticks the box');
    assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    console.log(`# silent after intensity 0: ${zeroed.toFixed(3)} s, after the box off: ${boxOff.toFixed(3)} s (audio clock)`);
    console.log(`# the first sound, from the context's start by the audio clock: ${[first, again, third, fourth].map((g) => g.fromResumed.toFixed(3)).join(', ')} s; from the tick: ${[first, again, third, fourth].map((g) => g.first.toFixed(3)).join(', ')} s; the longest block made in the worker: ${timings.longest.toFixed(1)} ms; fresh starts after falling behind: ${timings.restarts}`);
  } finally {
    await page.close();
  }
});

test(`in a browser: the first sound is timed by the audio clock: with the page's own thread busy from the start of the stream for 4.5 seconds, it is still heard within ${FIRST_AFTER_RESUMED} seconds of the context's start`, { timeout: 300000 }, async () => {
  const opened = await openAndWait(browser, site, openPage, { init: `(${spyOnConnections})(); (${watchLongTasks})();` });
  const { page } = opened;
  try {
    await throttle(page);
    const before = await draws(page);
    await page.locator('#profile-list').selectOption('deliriants-draft');
    await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) > n, before);
    await setSlider(page, '#intensity', 1);
    await startCamera(page);
    await hearRoom(page);
    // HK-27: on CI (run 48190643184) this tick's `check` timed out after its click, before the hold. The tick is timed, and the
    // long tasks and long animation frames from it to `resumed` are printed whether or not it came back, so that a failure here
    // says what held the page's thread. Not reproduced here at a throttle of 1 to 30 on the file alone, nor in shard 1 at 1 and 8.
    await holdOnResumed(page);
    const checkStart = Date.now();
    let checkError = null;
    try { await page.locator('#play-room').check(); } catch (error) { checkError = error; }
    const checkEnd = Date.now();
    let checkTook;
    {
      await page.waitForFunction(() => window.hold, null, { timeout: 60000 }).catch(() => {});
      // The `check` may have waited for its answer behind the test's own hold, which is no part of what it took.
      const [held, heldTo] = await page.evaluate(() => (window.hold ?? [0, 0]).map((at) => performance.timeOrigin + at));
      checkTook = (checkEnd - checkStart - Math.max(0, Math.min(checkEnd, heldTo) - Math.max(checkStart, held))) / 1000;
      const p = (await cameraState(page)).playing;
      const resumed = p?.steps?.resumed ?? Infinity;
      const toResumed = await longTasksAfterTick(page, resumed);
      const all = await longTasksAfterTick(page);
      console.log(`# the tick, at a throttle of ${process.env.SENSORIUM_CPU_THROTTLE || 1}: check ${checkError ? 'TIMED OUT' : 'came back'} after ${checkTook.toFixed(2)} s; to resumed: ${JSON.stringify(toResumed)}; all after the tick so far: ${JSON.stringify(all)}; ${startWords(p)}`);
    }
    if (checkError) throw checkError;
    // The page's part of the start is done once the listener has its port and the context runs; from there the sound thread,
    // the listener and the worker make and play the sound without the page's thread. It is then held for 4.5 seconds (`holdOnResumed`).
    await page.waitForFunction(() => window.hold);
    await page.waitForFunction(() => window.sensorium.cameraState().playing.first != null, null, { timeout: ONE_STEP });
    const playing = (await cameraState(page)).playing;
    const words = startWords(playing);
    // The page's thread heard of it only after the hold, which began once `resumed` was seen.
    assert.ok(playing.firstSeen >= playing.steps.resumed + 4.5, `the page's thread heard of the first sound after the hold: ${words}`);
    // Judged from the context's start and not from the tick: on a loaded runner the page's own start, before `resumed`, took
    // 4.36 s (CI run 48102784711), which is not what this test is about (until HK-21 it held 4 s from the tick).
    const fromResumed = playing.first - playing.steps.clock.resumed;
    console.log(`# with the page's thread held: the first sample ${fromResumed.toFixed(3)} s after the context's start (${playing.first.toFixed(3)} s after the tick), the page heard of it at ${playing.firstSeen.toFixed(3)} s`);
    assert.ok(fromResumed > 1.0 && fromResumed <= FIRST_AFTER_RESUMED, `the first sample that is not 0 came ${fromResumed.toFixed(3)} s after the context's start by the audio clock (${playing.first.toFixed(3)} s after the tick; ${words})`);
    assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
  } finally {
    await page.close();
  }
});

test('a profile with none of the five made sounds says so beside the box', { timeout: 120000 }, async () => {
  const opened = await openAndWait(browser, site, openPage);
  const { page } = opened;
  try {
    // Every draft has `tinnitus`: a test profile of `pulse` alone, which changes a clip's own sound and makes none.
    await chooseProfile(page, {
      format: 1,
      name: 'live-none',
      class: 'test',
      about: 'A profile for the tests of the sounds in headphones (AU-21). It stands for no substance and its figures mean nothing.',
      effects: [{ effect: 'colour-enhancement', standing: 'guessed', source: 'Chosen to exercise the page.', params: { vividness: [[0, 0], [1, 0.3]] } }],
      sound: [{ effect: 'pulse', standing: 'guessed', source: 'Chosen to exercise the page.', params: { pulse: [[0, 0], [1, 0.5]] } }],
    }, 'live-none.json');
    await startCamera(page);
    await hearRoom(page);
    assert.equal(await page.locator('#play-room').isVisible(), true);
    assert.equal(await page.locator('#play-room-note').textContent(), 'This profile makes no sound of its own.');
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});
