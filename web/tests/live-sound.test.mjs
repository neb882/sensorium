// AU-21: the page's own sounds for the room, in headphones. In node: each of the five made sounds cut in place gives the
// samples of one call over the whole, made in pieces of any size; the stream's guard holds what is played under the caps of
// what the microphone heard, over four test rooms; intensity 0 plays exact zeros; and the same measures, seed and intensities
// give the same samples. The rooms are made here from numbers and stand for nothing. In a browser, through Chromium's fake
// camera and microphone (as hear-room.test.mjs), the box plays the deliriant draft's sounds through a player with no input,
// the first sound comes within 4 seconds of the tick, and each way out stops it. Nobody listens to anything.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { WEB, uv, serve, openPage, BROWSER_FLAGS, useOwn, tempFolder } from './support.mjs';
import { openAndWait, setSlider, draws, chooseProfile } from './uitools.mjs';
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
import { Stream, StreamGuard, TOP_LEVEL, TOP_PEAK, TOP_TONE, SILENCE, makesSound, madeEntries } from '../lib/sound/stream.js';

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

/** The room's block measures, made by `RoomBlocks` in pieces of 128 samples, as the listener's worklet makes them. */
function measures(room, rate, piece = 128) {
  const blocks = new RoomBlocks(rate);
  const out = [];
  for (let at = 0; at < room.length; at += piece) {
    const m = blocks.feed([room.subarray(at, Math.min(room.length, at + piece))]);
    for (let k = 0; k < m.count; k++) out.push({ whole: [m.whole[k]], E: [m.E[k]], W: [m.W[k]], peak: [m.peak[k]] });
  }
  return out;
}

const SETTINGS = { intensity: 1, fixed: [], rise: 0, offset: 0, on: true };

/** The stream of `profile` over a room's measures, pushed in groups of the sizes in turn: { samples (two Float64Array), stream }. */
function run(measured, rate, { profile = DELIRIANTS, settings = SETTINGS, groups = [2], version = 0, at = null, record = true } = {}) {
  const stream = new Stream({ rate, profile, version, settings, recordings: readings, record });
  const parts = [[], []];
  let k = 0;
  for (let i = 0; k < measured.length; i++) {
    let size = groups[i % groups.length];
    if (at && k < at.block && k + size > at.block) size = at.block - k;
    if (at && k === at.block) stream.set(at.settings);
    const got = stream.push(measured.slice(k, k + size));
    assert.equal(got.from, parts[0].reduce((n, x) => n + x.length, 0), 'what is given follows on from what was given');
    got.samples.forEach((x, c) => parts[c].push(x));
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

// ---- 2. the guard ----

test('the stream\'s guard: over four rooms, the deliriant draft at 1 played is at or under the caps of what was heard, the caps keep between the floors and the tops, and a steady tone does not pump', (t) => {
  const rate = 48000;
  const seconds = 24;
  const b = blockLength(rate);
  const all = rooms(rate, seconds);
  const figures = {};
  for (const [name, room] of Object.entries(all)) {
    const measured = measures(room, rate);
    const { samples, stream } = run(measured, rate, { groups: [1, 3, 2, 7] });
    const { caps, gains } = stream.record;
    const blocks = caps.length;
    assert.ok(blocks > (seconds - 1) * 200, `${name}: ${blocks} blocks played`);
    assert.equal(samples[0].length, blocks * b);
    // The played sound with 8 seconds of silence before it, measured by guard.js's own functions.
    const pad = SILENCE * b;
    const padded = samples.map((x) => { const y = new Float64Array(pad + x.length); y.set(x, pad); return y; });
    const both = windowLevels(padded, rate);
    const single = channelLevels(padded, rate);
    const highEnergies = bandEnergies(padded, rate, highBandCoefficients(rate));
    const shortHigh = highEnergies.map(windows);
    const heldHigh = heldWindows(highEnergies, shortHigh, padded[0].length, b);
    let peak = 0;
    const peaks = new Float64Array(blocks);
    for (let j = 0; j < blocks; j++) {
      for (const x of samples) for (let n = j * b; n < (j + 1) * b; n++) peak = Math.max(peak, Math.abs(x[n]));
      peaks[j] = peak;
    }
    let checked = 0;
    for (let j = 0; j < blocks; j++) {
      const c = caps[j];
      // Never under the floors nor over the tops.
      assert.ok(c.cap >= QUIET_LEVEL && c.cap <= TOP_LEVEL && c.channelCap >= QUIET_LEVEL && c.channelCap <= TOP_LEVEL, `${name} block ${j}: level caps ${c.cap}, ${c.channelCap}`);
      assert.ok(c.ceiling >= QUIET_PEAK && c.ceiling <= TOP_PEAK, `${name} block ${j}: ceiling ${c.ceiling}`);
      assert.ok(c.toneCap >= TONE_QUIET && c.toneCap <= TOP_TONE && c.heldCap >= TONE_QUIET && c.heldCap <= TOP_TONE, `${name} block ${j}: tone caps`);
      if (j > 0) assert.ok(c.cap >= caps[j - 1].cap && c.ceiling >= caps[j - 1].ceiling && c.heldCap >= caps[j - 1].heldCap, `${name} block ${j}: the caps only grow`);
      if (j % 50 !== 0 && !(j > 0 && gains[j] !== gains[j - 1])) continue;
      checked += 1;
      const k = j + SILENCE;
      assert.ok(both[k] <= c.cap * (1 + 1e-9), `${name} block ${j}: a window over the channels of ${both[k]} is over the cap ${c.cap}`);
      for (const levels of single) assert.ok(levels[k] <= c.channelCap * (1 + 1e-9), `${name} block ${j}: a channel's window of ${levels[k]} is over ${c.channelCap}`);
      assert.ok(peaks[j] <= c.ceiling * (1 + 1e-9), `${name} block ${j}: a sample of ${peaks[j]} is over the ceiling ${c.ceiling}`);
      for (let ch = 0; ch < 2; ch++) {
        const short = Math.sqrt(shortHigh[ch][k]);
        const held = Math.sqrt(heldHigh[ch][k - (HELD_BLOCKS - 1)]);
        assert.ok(short <= c.toneCap * (1 + 1e-6), `${name} block ${j}: the high band's 0.4 s level ${short} is over ${c.toneCap}`);
        assert.ok(held <= c.heldCap * (1 + 1e-6), `${name} block ${j}: the high band's 8 s level ${held} is over ${c.heldCap}`);
      }
    }
    assert.ok(checked >= blocks / 50, `${name}: ${checked} blocks checked`);
    // The caps are guard.js's own of the room heard to block j + 80 with 8 seconds of silence before, between the floors and the tops.
    for (const j of [0, 777, 2400, blocks - 1]) {
      const heard = new Float64Array(pad + (j + 81) * b);
      heard.set(room.subarray(0, (j + 81) * b), pad);
      const own = guardCaps([heard], rate);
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
    // Over the steady tone the gain played is under 0.1 for no more than 40 blocks in a row.
    let low = 0, longest = 0;
    for (const g of gains) { low = g < 0.1 ? low + 1 : 0; longest = Math.max(longest, low); }
    if (name === 'tone') assert.ok(longest <= 40, `over the steady tone the gain was under 0.1 for ${longest} blocks in a row`);
    // What a listener would hear, after the fade-in: the loudest 0.4 s window, the mean level and the loudest sample.
    const from = SILENCE + 3 * 200;
    let loudest = 0, sum = 0, count = 0;
    for (let k = from; k < both.length; k++) { loudest = Math.max(loudest, both[k]); sum += both[k] ** 2; count += 1; }
    figures[name] = {
      room: db(Math.sqrt(room.reduce((s, v) => s + v * v, 0) / room.length)).toFixed(1),
      mean: db(Math.sqrt(sum / count)).toFixed(1),
      loudest: db(loudest).toFixed(1),
      sample: db(peaks[blocks - 1]).toFixed(1),
      lowestGain: Math.min(...gains).toFixed(3),
      longestLow: longest,
      longestBlockMs: stream.longest.toFixed(1),
    };
  }
  t.diagnostic(`dB of full scale, after the fade-in: ${JSON.stringify(figures)}`);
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
}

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
const quietAfter = (page, act) => page.evaluate(`new Promise((resolve) => {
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

async function startCamera(page) {
  await useOwn(page, '#camera');
  await page.waitForFunction(() => window.sensorium.cameraState().on, null, { timeout: 20000 });
  await page.waitForFunction(() => document.getElementById('picture').dataset.warm === 'done', null, { timeout: 30000 });
}

async function hearRoom(page) {
  await page.locator('#hear-room').check();
  // Heard: the listener's worklet is joined and its blocks come in.
  await page.waitForFunction(() => window.sensorium.cameraState().heard?.samples > 0, null, { timeout: 20000 });
}

/** Ticks the box and waits for the player's first sample that is not 0: the seconds from the tick, as the page counts them. */
async function playRoom(page) {
  await page.locator('#play-room').check();
  await page.waitForFunction(() => window.sensorium.cameraState().playing?.first != null, null, { timeout: 10000 });
  return (await cameraState(page)).playing.first;
}

test('in a browser: the box plays the deliriant draft\'s sounds through a player with no input within 4 seconds of the tick, and every way out stops them within 0.1 seconds', { timeout: 300000 }, async () => {
  const opened = await openAndWait(browser, site, openPage, { init: spyOnConnections });
  const { page } = opened;
  try {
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

    // Ticked: the first sound within 4 seconds, from a player with no input; the gain of 0 and the player alone reach the speakers.
    const first = await playRoom(page);
    assert.ok(first > 1.0 && first <= 4.0, `the first sample that is not 0 came ${first.toFixed(3)} s after the tick`);
    const playing = await graph(page);
    assert.deepEqual(playing.into, [['GainNode', 0], ['worklet 0 in', null]], JSON.stringify(playing));
    assert.equal(playing.fedPlayer, false, 'nothing feeds the player');
    assert.equal(playing.leaks, false, 'no node fed by the microphone reaches the speakers but through the gain of 0');
    await page.waitForFunction(() => window.sensorium.cameraState().playing.level > 0, null, { timeout: 10000 });
    assert.match(await page.locator('#camera-note').textContent(), /It is never played, kept or sent\./);

    // Unticking the box: the level is 0 within 0.1 seconds, and the player's node is gone.
    const unticked = await quietAfter(page, "() => document.getElementById('play-room').click()");
    assert.ok(unticked <= 0.1, `unticked, the level was 0 after ${unticked} s`);
    assert.deepEqual((await graph(page)).into, [['GainNode', 0]]);
    await page.waitForTimeout(500);
    assert.equal((await cameraState(page)).playing.level, 0, 'and stays 0');

    // Ticked again, then the room's box unticked: the sound stops and the box goes.
    const again = await playRoom(page);
    assert.ok(again <= 4.0, `ticked again, the first sound came after ${again} s`);
    const deafened = await quietAfter(page, "() => document.getElementById('hear-room').click()");
    assert.ok(deafened <= 0.1, `the room's box unticked, the level was 0 after ${deafened} s`);
    assert.equal(await page.locator('#play-room').isVisible(), false);
    assert.equal(await page.locator('#play-room').isChecked(), false);

    // Ticked again, then the camera stopped.
    await hearRoom(page);
    const third = await playRoom(page);
    assert.ok(third <= 4.0, `the first sound came after ${third} s`);
    const timings = (await cameraState(page)).playing;
    const stopped = await quietAfter(page, "() => document.getElementById('camera').click()");
    assert.ok(stopped <= 0.1, `the camera stopped, the level was 0 after ${stopped} s`);
    await page.waitForFunction(() => !window.sensorium.cameraState().on, null, { timeout: 10000 });
    assert.equal((await graph(page)).into.length, 0, 'nothing reaches the speakers');

    // A change of the audio devices unticks the box.
    await startCamera(page);
    await hearRoom(page);
    await playRoom(page);
    const changed = await quietAfter(page, "() => navigator.mediaDevices.dispatchEvent(new Event('devicechange'))");
    assert.ok(changed <= 0.1, `a devicechange, the level was 0 after ${changed} s`);
    assert.equal(await page.locator('#play-room').isChecked(), false, 'a devicechange unticks the box');
    assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    console.log(`# from the tick to the first sound: ${first.toFixed(3)}, ${again.toFixed(3)} and ${third.toFixed(3)} s; the longest block made in the worker: ${timings.longest.toFixed(1)} ms`);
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
