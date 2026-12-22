// AU-20: the room heard live (web/lib/sound/live.js), in Node, with no browser. `BlockEnergies` fed a sound in pieces gives the
// blocks that guard.js gives over the whole sound; `LiveHearing` gives at every sample what a plain loop written here from the
// order's rules gives, reads only the past, and scales by the last 30 seconds; `Shaper` fed a series sample by sample is
// `shaped` over it, and one made part-way and fed the kept history is one fed from the start. Nobody listens to anything.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken to prove it:
// the window centred, as the clip's is, fails the rules and causality tests; the percentiles over all the history
// fails the rules, 30-second and bounded-history tests; the shaper's fall after its lag fails the shaper test;
// `highBandCoefficients` for `high` fails the block test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, WEB } from './support.mjs';
import { bandEnergies, blockEnergies, blockLength, chainEnergies, meanOverChannels } from '../lib/sound/guard.js';
import { FEATURES, HIGH_CORNER, MIDDLE_CORNER, highCoefficients, lowCoefficients, shaped, hearsKey } from '../lib/sound/features.js';
import { BlockEnergies, LiveHearing, Shaper, BANDS } from '../lib/sound/live.js';
import { parseProfile } from '../lib/profile.js';

const EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'effects.json'), 'utf8'));
const HEARS = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/hears.json'), 'utf8'));

/** A number from 0 to 1 that depends on `n` alone (a hash), so that the test sounds are the same every run. */
function noise(n) {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Two channels of 1.5 seconds: tones of 100 Hz, 1 kHz and 6 kHz that come and go, and noise, at `rate`. */
function testSound(rate) {
  const size = Math.round(1.5 * rate);
  return [0, 1].map((c) => Float64Array.from({ length: size }, (_, n) => {
    const t = n / rate;
    const gate = (from, to) => (t >= from && t < to ? 1 : 0);
    return 0.3 * Math.sin(2 * Math.PI * 100 * t) * gate(0.1, 0.9)
      + 0.2 * Math.sin(2 * Math.PI * 1000 * t + c) * gate(0.4, 1.2)
      + 0.1 * Math.sin(2 * Math.PI * 6000 * t) * gate(0.7, 1.4)
      + 0.05 * (noise(n * 2 + c) - 0.5);
  }));
}

/** The blocks of guard.js over the whole sound, in the four bands, mixed over the channels. */
function wholeBlocks(sound, rate) {
  return {
    whole: meanOverChannels(blockEnergies(sound, rate)),
    low: meanOverChannels(bandEnergies(sound, rate, lowCoefficients(rate))),
    high: meanOverChannels(bandEnergies(sound, rate, highCoefficients(rate))),
    middle: meanOverChannels(chainEnergies(sound, rate, highCoefficients(rate, MIDDLE_CORNER), lowCoefficients(rate, HIGH_CORNER))),
  };
}

/** `BlockEnergies` fed the sound in pieces of `piece` samples, its blocks joined. */
function fedBlocks(sound, rate, piece) {
  const energies = new BlockEnergies(rate);
  const got = Object.fromEntries(BANDS.map((band) => [band, []]));
  for (let at = 0; at < sound[0].length; at += piece) {
    const blocks = energies.feed(sound.map((x) => x.subarray(at, Math.min(at + piece, x.length))));
    for (const band of BANDS) got[band].push(...blocks[band]);
  }
  return got;
}

test('check 1: BlockEnergies fed in pieces of 128 and of 1000 gives the blocks of bandEnergies over the whole sound, in each band', () => {
  for (const rate of [48000, 44100]) {
    const sound = testSound(rate);
    const want = wholeBlocks(sound, rate);
    const blocks = Math.floor(sound[0].length / blockLength(rate)); // the whole blocks; guard.js fills the last with zeros
    for (const piece of [128, 1000]) {
      const got = fedBlocks(sound, rate, piece);
      for (const band of BANDS) {
        assert.equal(got[band].length, blocks, `${band} at ${rate}, pieces of ${piece}`);
        let worst = 0;
        for (let k = 0; k < blocks; k++) worst = Math.max(worst, Math.abs(got[band][k] - want[band][k]));
        assert.ok(worst <= 1e-12, `${band} at ${rate} in pieces of ${piece} differs by ${worst}`);
        assert.ok(Math.max(...got[band]) > 1e-4, `${band} at ${rate} hears something`);
      }
    }
    // A piece with no channels is silence: the filters run on, and the blocks are those of zeros fed in its place.
    const a = new BlockEnergies(rate);
    const b = new BlockEnergies(rate);
    const first = sound.map((x) => x.subarray(0, 1000));
    a.feed(first);
    b.feed(first);
    const silent = a.feed([], 2000);
    const zeros = b.feed([new Float64Array(2000), new Float64Array(2000)]);
    for (const band of BANDS) assert.deepEqual(Array.from(silent[band]), Array.from(zeros[band]), `silence in ${band}`);
  }
});

test('check 1: at a rate of 5000 or under, high and middle are 0', () => {
  const rate = 4000;
  const sound = [Float64Array.from({ length: 4000 }, (_, n) => Math.sin(n * 0.3))];
  const got = fedBlocks(sound, rate, 128);
  assert.ok(got.whole.some((e) => e > 0) && got.high.every((e) => e === 0) && got.middle.every((e) => e === 0));
});

// ---- check 2: the live features by the order's rules ----

const pct = (values, q) => {
  const ordered = [...values].sort((x, y) => x - y);
  const at = ((ordered.length - 1) * q) / 100;
  const lo = Math.floor(at);
  const hi = Math.min(lo + 1, ordered.length - 1);
  return ordered[lo] + (ordered[hi] - ordered[lo]) * (at - lo);
};
const clamp = (x) => Math.min(Math.max(x, 0), 1);

/** The order's change 3, as plain loops over the whole of the block energies `E`. */
function byRules(E, rate) {
  const step = (2 * blockLength(rate)) / rate;
  const S = Math.round(1 / step);
  const W = Math.round(30 / step);
  const span10 = Math.round(10 / step);
  const K = Math.floor(E.whole.length / 2);
  const win = {};
  for (const band of BANDS) {
    win[band] = [];
    for (let k = 0; k < K; k++) {
      let sum = 0;
      for (let i = 2 * k - 8; i <= 2 * k + 1; i++) sum += i >= 0 ? E[band][i] : 0;
      win[band].push(sum / 10);
    }
  }
  const out = Object.fromEntries(FEATURES.map((name) => [name, []]));
  const scaled = Object.fromEntries(BANDS.map((band) => [band, []]));
  let scales = null;
  let last = 0;
  for (let k = 0; k < K; k++) {
    if ((k + 1) % S === 0) {
      const from = Math.max(0, k - W + 1);
      scales = {};
      for (const band of BANDS) {
        const db = win[band].slice(from, k + 1).map((w) => 10 * Math.log10(w + 1e-10));
        const bottom = pct(db, 10);
        scales[band] = { bottom, span: Math.max(pct(db, 99) - bottom, 3) };
      }
      scales.floor = Math.max(pct(win.whole.slice(from, k + 1), 10), 1e-10);
    }
    for (const band of BANDS) {
      scaled[band].push(scales ? clamp((10 * Math.log10(win[band][k] + 1e-10) - scales[band].bottom) / scales[band].span) : 0);
      const these = scaled[band].slice(Math.max(0, k - 9), k + 1);
      out[band === 'whole' ? 'level' : band].push(these.reduce((a, b) => a + b, 0) / these.length);
    }
    if (scales) {
      let sum = 0;
      for (let j = 5; j < 55; j++) sum += k - j >= 0 ? win.whole[k - j] : 0;
      const mean = sum / 50;
      const rise = clamp(10 * Math.log10((win.whole[k] + scales.floor) / (mean + scales.floor)) / 6);
      last = Math.max(rise, last - step / 0.3);
      out.onset.push(last);
    } else out.onset.push(0);
    const levels = out.level.slice(Math.max(0, k - span10 + 1), k + 1);
    out.slow.push(levels.reduce((a, b) => a + b, 0) / levels.length);
  }
  return out;
}

/** `LiveHearing` fed `E` in pieces of `piece` blocks, every feature's sample as it comes. */
function live(E, rate, piece = 7) {
  const hearing = new LiveHearing(rate);
  const out = Object.fromEntries(FEATURES.map((name) => [name, []]));
  for (let at = 0; at < E.whole.length; at += piece) {
    const before = hearing.count;
    hearing.push(Object.fromEntries(BANDS.map((band) => [band, E[band].subarray(at, at + piece)])));
    // Read each sample as it was given: the kept series' tail.
    for (const name of FEATURES) {
      const kept = hearing.series(name);
      for (let k = before; k < hearing.count; k++) out[name].push(kept[kept.length - (hearing.count - k)]);
    }
  }
  return { out, hearing };
}

/** Block energies written in the test: 40 seconds at 48000 (8000 blocks) of stretches of different loudness in each band. */
function writtenEnergies(blocks = 8000) {
  const E = {};
  BANDS.forEach((band, b) => {
    E[band] = Float64Array.from({ length: blocks }, (_, i) => {
      const stretch = Math.floor(i / (137 + 41 * b));
      const base = 10 ** (-6 + 5 * noise(stretch * 7 + b));
      return base * (0.5 + noise(i * 4 + b + 100000));
    });
  });
  return E;
}

test('check 2: each live feature at every sample is the order\'s rules by plain loops, within 1e-9', () => {
  const rate = 48000; // step 0.01, S 100, W 3000
  const E = writtenEnergies();
  const want = byRules(E, rate);
  const { out } = live(E, rate);
  for (const name of FEATURES) {
    assert.equal(out[name].length, 4000, name);
    let worst = 0;
    for (let k = 0; k < 4000; k++) worst = Math.max(worst, Math.abs(out[name][k] - want[name][k]));
    assert.ok(worst <= 1e-9, `${name} differs by ${worst}`);
    assert.ok(out[name].slice(0, 99).every((v) => v === 0), `${name} is 0 in the first second`);
    assert.ok(Math.max(...out[name]) > 0.5, `${name} moves`);
  }
});

test('check 2: causality: energies changed after sample k change no feature at or before k', () => {
  const rate = 48000;
  const E = writtenEnergies(4000);
  const { out: before } = live(E, rate);
  for (const k of [150, 1234]) {
    const F = Object.fromEntries(BANDS.map((band) => [band, Float64Array.from(E[band], (e, i) => (i > 2 * k + 1 ? e * 100 + 1e-3 : e))]));
    const { out: after } = live(F, rate);
    for (const name of FEATURES) {
      for (let j = 0; j <= k; j++) assert.equal(after[name][j], before[name][j], `${name} at ${j}, with the energies after ${k} changed`);
    }
    // The change is heard from the next sample on: the sample k + 1 reads the first changed block.
    assert.ok(FEATURES.some((name) => after[name][k + 1] !== before[name][k + 1]), `the features move at ${k + 1}`);
  }
});

test('check 2: the last 30 seconds: a bump of 6 dB at 41 s over a quiet base after 10 loud seconds reads a level of 0.9 or more', () => {
  const rate = 48000;
  const blocks = 45 * 200;
  const E = {};
  for (const band of BANDS) {
    E[band] = Float64Array.from({ length: blocks }, (_, i) => {
      const t = i / 200; // the block's start, in seconds
      if (t < 10) return 1e-2;
      return t >= 41 && t < 42 ? 1e-6 * 10 ** 0.6 : 1e-6;
    });
  }
  const { out } = live(E, rate);
  const at = out.level[4150]; // 41.5 seconds
  assert.ok(at >= 0.9, `the bump's level at 41.5 s is ${at}`);
  assert.ok(out.level[3900] < 0.1, `the base at 39 s is ${out.level[3900]}`);
});

// ---- check 3: live shaping ----

/** A series written in the test, with peaks, steps and a stretch under 0.5. */
const writtenSeries = (count) => Float64Array.from({ length: count }, (_, k) => {
  const peak = k % 137 === 20 ? 1 : 0;
  return Math.max(peak, 0.6 * noise(k + 555) * (k % 400 < 200 ? 1 : 0.3));
});

test('check 3: the incremental shaper fed a series is shaped() over it within 1e-12: lag 0.3, fall 1.0 and floor 0.5 together and each alone', () => {
  const series = writtenSeries(1500);
  for (const step of [0.01, 440 / 44100]) {
    for (const [floor, fall, lag] of [[0.5, 1.0, 0.3], [0.5, 0, 0], [0, 1.0, 0], [0, 0, 0.3], [0, 0, 0]]) {
      const want = shaped(series, floor, fall, lag, step);
      const shaper = new Shaper(floor, fall, lag, step);
      let worst = 0;
      series.forEach((x, k) => { worst = Math.max(worst, Math.abs(shaper.push(x) - want[k])); });
      assert.ok(worst <= 1e-12, `floor ${floor}, fall ${fall}, lag ${lag} at a step of ${step} differ by ${worst}`);
    }
  }
});

test('check 3: a shaper made part-way and fed the kept history first equals one fed from the start, under the key heardAt uses', () => {
  const raw = structuredClone(HEARS);
  Object.assign(raw.effects[0].params.vividness.hears[0], { lag: 0.3, fall: 1.0, floor: 0.2 });
  const profile = parseProfile(raw, EFFECTS);
  const one = profile.effects[0].hears.vividness[0];
  const key = hearsKey(one);
  assert.equal(key, 'onset|0.2|1|0.3');
  const rate = 48000;
  const E = writtenEnergies(4000);
  const early = new LiveHearing(rate);
  const late = new LiveHearing(rate);
  early.heard(profile);
  let compared = 0;
  for (let at = 0; at < E.whole.length; at += 10) {
    const piece = Object.fromEntries(BANDS.map((band) => [band, E[band].subarray(at, at + 10)]));
    early.push(piece);
    late.push(piece);
    const a = early.heard(profile);
    if (at >= 1500) {
      const b = late.heard(profile);
      assert.equal(b[key], a[key], `at block ${at}`);
      for (const name of FEATURES) assert.equal(b[name], a[name]);
      compared += 1;
    }
  }
  assert.ok(compared > 200);
  // The early one is shaped() over the whole live series of onset.
  const want = shaped(early.series('onset'), 0.2, 1.0, 0.3, early.step);
  assert.ok(Math.abs(early.heard(profile)[key] - want[want.length - 1]) <= 1e-12);
  assert.ok(Math.max(...want) > 0.3, 'the shaped onset moves');
});

test('check 2: the history kept is bounded: W + S samples of each feature, however long it runs', () => {
  const hearing = new LiveHearing(44100);
  const E = writtenEnergies(2 * (hearing.W + hearing.S) + 500);
  hearing.push(E);
  assert.equal(hearing.series('level').length, hearing.W + hearing.S);
  assert.equal(hearing.S, 100);
  assert.equal(hearing.W, 3007);
});
