// FX-35 and FX-56: the features of a clip's sound that a picture parameter can follow (web/lib/sound/features.js), held to the
// Python's (sensorium/sound/features.py) within 1e-9, and the values of a profile that hears them, read at many times, held
// to `EffectUse.values` with the Python's features at the same times. No browser: the modules run in Node, and the test
// sounds are made by sensorium/sound/synth.py and handed to both sides as the same 64-bit numbers. Nobody listens.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, WEB, uv, tempFolder } from './support.mjs';
import { parseProfile, profileValues, valuesOf } from '../lib/profile.js';
import { hearing, heardAt, shaped, keyOf, FEATURES } from '../lib/sound/features.js';

const folder = tempFolder('hears');
after(() => fs.rmSync(folder, { recursive: true, force: true }));

const SCRIPT = 'web/tests/sound_values.py';
const EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'effects.json'), 'utf8'));
const PROFILE = path.join(ROOT, 'tests/profiles/hears.json');
const TOLERANCE = 1e-9;

function channelsOf(bytes, channels) {
  const all = new Float64Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const size = all.length / channels;
  return Array.from({ length: channels }, (_, c) => Float64Array.from({ length: size }, (_, n) => all[n * channels + c]));
}

let written = 0;
function fileOf(sound) {
  const size = sound[0].length;
  const all = new Float64Array(size * sound.length);
  sound.forEach((x, c) => { for (let n = 0; n < size; n++) all[n * sound.length + c] = x[n]; });
  const file = path.join(folder, `sound-${written++}.f64`);
  fs.writeFileSync(file, Buffer.from(all.buffer));
  return file;
}

function synth(name, rate, seconds, channels, amplitude = null) {
  const args = [SCRIPT, 'synth', name, rate, seconds, channels];
  if (amplitude !== null) args.push(amplitude);
  return channelsOf(uv(args, { encoding: 'buffer' }), channels);
}

/** Two sounds added sample by sample. */
const plus = (a, b) => a.map((x, c) => x.map((v, n) => v + b[c][n]));

/** The test sounds: quiet noise with clicks every 0.7 s and a sweep that comes in at 1.5 s, at 48000 and at 44100, two
 *  channels and one; a sweep alone at 8000, where there is no high band; and silence. */
function sounds() {
  const out = [];
  for (const [rate, channels] of [[48000, 2], [44100, 1]]) {
    const clicks = channelsOf(uv([SCRIPT, 'synth', 'clicks', rate, 4, channels], { encoding: 'buffer' }), channels);
    const noise = synth('noise', rate, 4, channels, 0.01);
    const sweep = synth('sweep', rate, 2, channels, 0.2);
    const late = noise.map((x, c) => x.map((_, n) => (n >= 1.5 * rate && n - 1.5 * rate < sweep[c].length ? sweep[c][n - 1.5 * rate] : 0)));
    out.push({ what: `clicks, noise and a sweep at ${rate}, ${channels} channels`, rate, sound: plus(plus(clicks, noise), late) });
  }
  out.push({ what: 'a sweep at 8000', rate: 8000, sound: synth('sweep', 8000, 2, 1, 0.3) });
  out.push({ what: 'silence', rate: 48000, sound: synth('silence', 48000, 1, 2) });
  return out;
}

function python(sound, rate, times = null) {
  const args = [SCRIPT, 'hears', fileOf(sound), rate, sound.length];
  if (times) args.push(PROFILE, 0.8, times.join(','));
  return JSON.parse(uv(args));
}

const TIMES = Array.from({ length: 80 }, (_, k) => k * 0.0517);

test('the page works out the features of a sound as the Python does, within 1e-9', () => {
  for (const { what, rate, sound } of sounds()) {
    const page = hearing(sound, rate);
    const py = python(sound, rate);
    assert.ok(Math.abs(page.step - py.step) < 1e-15, `${what}: step`);
    for (const name of FEATURES) {
      assert.equal(page[name].length, py[name].length, `${what}: ${name} samples`);
      let worst = 0;
      for (let k = 0; k < page[name].length; k++) worst = Math.max(worst, Math.abs(page[name][k] - py[name][k]));
      assert.ok(worst <= TOLERANCE, `${what}: ${name} differs by ${worst}`);
    }
  }
});

test('a profile that hears gives the Python values at every time: the page reads the features at the frame\'s own time', () => {
  const profile = parseProfile(JSON.parse(fs.readFileSync(PROFILE, 'utf8')), EFFECTS);
  for (const { what, rate, sound } of sounds().slice(0, 2)) {
    const features = hearing(sound, rate);
    const py = python(sound, rate, TIMES);
    let moved = 0;
    TIMES.forEach((t, i) => {
      const page = profileValues(profile, 0.8, {}, t, null, heardAt(features, t));
      page.forEach((values, place) => {
        for (const [name, value] of Object.entries(values)) {
          assert.ok(Math.abs(value - py.values[i][place][name]) <= TOLERANCE, `${what}, ${t} s, effect ${place}, ${name}: page ${value}, Python ${py.values[i][place][name]}`);
        }
      });
      if (page[0].vividness > 0.4 + 1e-6) moved += 1;
    });
    // The sound moves the values: the test is not passing on features that are all 0.
    assert.ok(moved > 5, `${what}: vividness rose over its curve at ${moved} times`);
  }
});

test('with no sound every feature is 0, and the values are the curve\'s', () => {
  const profile = parseProfile(JSON.parse(fs.readFileSync(PROFILE, 'utf8')), EFFECTS);
  assert.deepEqual(heardAt(null, 1.0), Object.fromEntries(FEATURES.map((name) => [name, 0])));
  const values = profileValues(profile, 0.8, {}, 1.0, null, heardAt(null, 1.0));
  assert.ok(Math.abs(values[0].vividness - 0.4) < 1e-12);
});

// ---- FX-56: a middle band, a slow level, and how a value follows the sound (a floor, a fall and a lag) ----

const STEP_44100 = (2 * 220) / 44100; // 0.009977 s

/** A sine of `hertz` at amplitude 0.25 for `seconds`, one channel, as `tone` of sensorium/sound/synth.py makes it. */
const tone = (rate, seconds, hertz) => Float64Array.from({ length: Math.round(rate * seconds) }, (_, n) => 0.25 * Math.sin((2 * Math.PI * hertz * n) / rate));
const joined = (...parts) => { const out = new Float64Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };

/** Stretches of 100 Hz, 1 kHz and 6 kHz at equal level, 2 seconds each; and 14 seconds with a tone from 2 to 6 seconds. */
function bandSounds() {
  const out = [];
  for (const rate of [48000, 44100]) {
    out.push({ what: `100 Hz, 1 kHz and 6 kHz at ${rate}`, rate, sound: [joined(tone(rate, 2, 100), tone(rate, 2, 1000), tone(rate, 2, 6000))] });
    out.push({ what: `a tone from 2 to 6 seconds of 14 at ${rate}`, rate, sound: [joined(new Float64Array(2 * rate), tone(rate, 4, 440), new Float64Array(8 * rate))] });
  }
  return out;
}

test('the middle band and the slow level are the Python\'s within 1e-9, on bands of 100 Hz, 1 kHz and 6 kHz and on a long tone', () => {
  for (const { what, rate, sound } of bandSounds()) {
    const page = hearing(sound, rate);
    const py = python(sound, rate);
    for (const name of FEATURES) {
      assert.equal(page[name].length, py[name].length, `${what}: ${name} samples`);
      let worst = 0;
      for (let k = 0; k < page[name].length; k++) worst = Math.max(worst, Math.abs(page[name][k] - py[name][k]));
      assert.ok(worst <= TOLERANCE, `${what}: ${name} differs by ${worst}`);
    }
    if (what.startsWith('100 Hz')) {
      for (let t = 2.3; t < 3.7; t += 0.05) assert.ok(heardAt(page, t).middle >= 0.9, `${what}: middle at ${t} s is ${heardAt(page, t).middle}`);
      for (let t = 0.3; t < 1.7; t += 0.05) assert.ok(heardAt(page, t).middle < 0.1, `${what}: middle at ${t} s is ${heardAt(page, t).middle}`);
    } else {
      // At every sample `slow` is the mean of `level` over the samples that end at it, rounded 10 seconds of them.
      const span = Math.round(10 / page.step);
      for (let k = 0; k < page.level.length; k++) {
        let sum = 0;
        for (let j = Math.max(0, k - span + 1); j <= k; j++) sum += page.level[j];
        assert.ok(Math.abs(page.slow[k] - sum / Math.min(k + 1, span)) <= 1e-12, `${what}: slow at sample ${k}`);
      }
      const peak = Math.max(...page.slow);
      assert.ok(heardAt(page, 3).slow < heardAt(page, 5).slow && heardAt(page, 5).slow < heardAt(page, 5.95).slow, `${what}: slow rises while the tone plays`);
      assert.ok(heardAt(page, 10).slow < peak - 0.1, `${what}: slow is under its peak by 10 seconds`);
    }
  }
});

/** `shaped` of the Python on the same series. */
function pythonShaped(series, floor, fall, lag, step) {
  const file = path.join(folder, `series-${written++}.f64`);
  fs.writeFileSync(file, Buffer.from(Float64Array.from(series).buffer));
  return JSON.parse(uv([SCRIPT, 'shaped', file, floor, fall, lag, step]));
}

const peak = (length, at) => Float64Array.from({ length }, (_, k) => (k === at ? 1 : 0));
const swell = (length) => Float64Array.from({ length }, (_, k) => Math.abs(Math.sin(k / 5)) * (0.2 + (0.8 * k) / (length - 1)));
/** The series late by `lag`, by hand: the straight line at index k - lag / step, held at sample 0 below it. */
const late = (series, lag, step) => series.map((_, k) => { const x = k - lag / step; if (x <= 0) return series[0]; const i = Math.floor(x); return series[i] + (series[i + 1] - series[i]) * (x - i); });
const falling = (series, fall, step) => { const out = Float64Array.from(series); for (let k = 1; k < out.length; k++) out[k] = Math.max(out[k], out[k - 1] * Math.exp(-step / fall)); return out; };
const worstOf = (a, b) => a.reduce((w, v, k) => Math.max(w, Math.abs(v - b[k])), 0);

test('shaped: a lag moves a peak later, a fall lets it fall by exp(-t / fall), a floor takes what is under it to nothing, in that order, as the Python does', () => {
  // A lag of 0.3 s moves a single peak 30 samples later at 0.01 s a step; at 0.009977 it is the straight line the rule names.
  const moved = shaped(peak(200, 50), 0, 0, 0.3, 0.01);
  assert.ok(Math.abs(moved[80] - 1) <= 1e-9 && moved.every((v, k) => k === 80 || Math.abs(v) <= 1e-9), 'the peak is at 80');
  assert.ok(worstOf(shaped(swell(200), 0, 0, 0.3, STEP_44100), late(swell(200), 0.3, STEP_44100)) <= 1e-9, 'the lag at 44100');
  // A fall of 1 second: 100 samples after a single peak of 1, exp(-1).
  assert.ok(Math.abs(shaped(peak(200, 10), 0, 1.0, 0, 0.01)[110] - Math.exp(-1)) <= 1e-9, 'the fall');
  // A floor of 0.5: a series that never passes 0.5 gives 0 throughout, and a sample of 1 gives 1.
  assert.ok(shaped(Float64Array.from({ length: 100 }, (_, k) => k / 198), 0.5, 0, 0, 0.01).every((v) => v === 0), 'under the floor');
  assert.deepEqual(Array.from(shaped([0.2, 1, 0.75], 0.5, 0, 0, 0.01)), [0, 1, 0.5]);
  // All three: the floor, then the fall, then the lag, against the same series shaped by hand.
  for (const step of [0.01, STEP_44100]) {
    const series = swell(300);
    const byHand = late(falling(series.map((x) => Math.max((x - 0.3) / 0.7, 0)), 0.4, step), 0.25, step);
    assert.ok(worstOf(shaped(series, 0.3, 0.4, 0.25, step), byHand) <= 1e-9, `the order floor, fall, lag at ${step}`);
  }
  // The page against the Python, within 1e-9, at both steps.
  for (const step of [0.01, STEP_44100]) {
    for (const [floor, fall, lag] of [[0, 0, 0.3], [0, 1, 0], [0.5, 0, 0], [0.3, 0.4, 0.25], [0.2, 3, 0.5], [0, 0, 0]]) {
      for (const series of [peak(200, 50), swell(300)]) {
        const worst = worstOf(shaped(series, floor, fall, lag, step), pythonShaped(series, floor, fall, lag, step));
        assert.ok(worst <= TOLERANCE, `floor ${floor}, fall ${fall}, lag ${lag} at ${step}: the page and the Python differ by ${worst}`);
      }
    }
  }
});

/** A profile written to a folder of its own, under its own name as the Python loader asks. */
function profileFile(data) {
  const file = path.join(fs.mkdtempSync(path.join(folder, 'profile-')), `${data.name}.json`);
  fs.writeFileSync(file, JSON.stringify(data));
  return file;
}

/** The test profile with the `onset` entry of vividness shaped by `keys`, as data. */
function shapingData(keys) {
  const data = JSON.parse(fs.readFileSync(PROFILE, 'utf8'));
  Object.assign(data.effects[0].params.vividness.hears[0], keys);
  return data;
}

test('a profile whose entries shape their features gives the Python values at every time', () => {
  const data = shapingData({ lag: 0.3, fall: 1.0, floor: 0.1 });
  Object.assign(data.effects[1].params.amount.hears[0], { fall: 0.6 });
  const file = profileFile(data);
  const profile = parseProfile(data, EFFECTS);
  const { rate, sound } = sounds()[1];
  const features = hearing(sound, rate);
  const args = [SCRIPT, 'hears', fileOf(sound), rate, sound.length, file, 0.8, TIMES.join(',')];
  const py = JSON.parse(uv(args));
  let differs = 0;
  TIMES.forEach((t, i) => {
    const heard = heardAt(features, t, profile);
    assert.ok(keyOf('onset', 0.1, 1, 0.3) in heard && 'level|0|0.6|0' in heard, `${t} s: the shaped series are given under their keys`);
    const page = profileValues(profile, 0.8, {}, t, null, heard);
    page.forEach((values, place) => {
      for (const [name, value] of Object.entries(values)) {
        assert.ok(Math.abs(value - py.values[i][place][name]) <= TOLERANCE, `${t} s, effect ${place}, ${name}: page ${value}, Python ${py.values[i][place][name]}`);
      }
    });
    if (Math.abs(heard[keyOf('onset', 0.1, 1, 0.3)] - heard.onset) > 0.05) differs += 1;
  });
  assert.ok(differs > 5, `the shaped onset differs from the onset at ${differs} times`);
});

test('a profile whose entries do not shape gives the same values, to the last bit, with and without the profile handed to heardAt', () => {
  const profile = parseProfile(JSON.parse(fs.readFileSync(PROFILE, 'utf8')), EFFECTS);
  const { rate, sound } = sounds()[0];
  const features = hearing(sound, rate);
  for (const t of TIMES) {
    assert.deepEqual(heardAt(features, t, profile), heardAt(features, t));
    assert.deepEqual(profileValues(profile, 0.8, {}, t, null, heardAt(features, t, profile)), profileValues(profile, 0.8, {}, t, null, heardAt(features, t)));
  }
});

test('with no sound every shaped series is 0 too, for the closed list as well; a shaped entry not handed its series is an error', () => {
  const data = shapingData({ lag: 0.3, fall: 1.0, floor: 0.2 });
  data.closed = { effects: [structuredClone(data.effects[0])] };
  data.closed.effects[0].params.vividness.hears[1].lag = 0.2;
  const profile = parseProfile(data, EFFECTS);
  const silent = hearing([new Float64Array(48000), new Float64Array(48000)], 48000);
  for (const features of [null, silent, hearing([new Float64Array(0)], 48000)]) {
    assert.deepEqual(heardAt(features, 0.7, profile), { ...Object.fromEntries(FEATURES.map((name) => [name, 0])), 'onset|0.2|1|0.3': 0, 'level|0|0|0.2': 0 });
  }
  const features = hearing(sounds()[0].sound, 48000);
  assert.throws(() => valuesOf(profile.effects[0], 0.8, {}, 1.0, null, heardAt(features, 1.0)), /heardAt was not handed the profile/);
});

const SHAPING_REFUSALS = [
  [{ lag: 0.6 }, 'vividness.hears[0].lag: must be a number of seconds from 0 to 0.5'],
  [{ fall: -1 }, 'vividness.hears[0].fall: must be a number of seconds from 0 to 3'],
  [{ floor: 1 }, 'vividness.hears[0].floor: must be a number from 0 to 0.9'],
  [{ lag: '0.3' }, 'vividness.hears[0].lag: must be a number of seconds from 0 to 0.5'],
  [{ floor: true }, 'vividness.hears[0].floor: must be a number from 0 to 0.9'],
  [{ attack: 0.1 }, "vividness.hears[0]: unknown key 'attack'"],
];

test('a shaping key out of its range, not a number or unknown is refused in the same words by the page and by sensorium check', () => {
  for (const [keys, words] of SHAPING_REFUSALS) {
    const data = shapingData(keys);
    assert.throws(() => parseProfile(data, EFFECTS), (error) => error.message.includes(words), `the page: ${JSON.stringify(keys)}`);
    const file = profileFile(data);
    assert.throws(() => uv(['sensorium', 'check', file]), (error) => /status 2/.test(error.message) && error.message.includes(words), `sensorium check: ${JSON.stringify(keys)}`);
  }
  // Each end of each range is allowed by both.
  for (const keys of [{ floor: 0, fall: 0, lag: 0 }, { floor: 0.9, fall: 3, lag: 0.5 }]) {
    const data = shapingData(keys);
    parseProfile(data, EFFECTS);
    const file = profileFile(data);
    uv(['sensorium', 'check', file]);
  }
});
