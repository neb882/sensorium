// WB-28, step 1: the page's sound modules (web/lib/sound/) held to the Python, with no browser. The test sounds are
// made by sensorium/sound/synth.py and handed to both sides as the same 64-bit numbers (web/tests/sound_values.py).
// Nobody listens to anything here.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Not the guard of the
// whole, which a forward-only hold cannot match. Broken to prove it (WB-30): the hold's gains not applied fail the
// three crossfades, the fallback and the part-of-a-clip test (the 8 s level 1.2 times over the cap), and a hold that
// also lowers what comes before the change fails them. Broken to prove it (AU-06b): the trim taken out, the tone
// caps not taken from the input, the held cap not taken from the input, the caps not handed to effects, and tinnitus
// ignoring its seed each fail it. Broken to prove it: the +24 dB cap lifted, and the gate dropped, each fail it.
// Broken to prove it: the page's blink seed shifted by one (0.12 from the Python).
// Broken to prove it (AU-24): the drone's weights kept when `edge` alone changes, and the cosines stepped by the sines' angle,
// each fail the test that holds the drone to the loop it took the place of.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, WEB, uv, tempFolder } from './support.mjs';
import { parseProfile } from '../lib/profile.js';
import { blockLength, caps, guard, windowLevels, channelLevels, toneLevels, level, levelGain } from '../lib/sound/guard.js';
import { renderSound, changesSound, MODULES } from '../lib/sound/render.js';
import { crossfade, holdAfter, joined, FADE } from '../lib/sound/compose.js';
import { defaultSeed } from '../lib/seed.js';
import { prototypeEntries } from '../lib/prototypes.js';
import pageModules from '../effects/index.js';
import { room, LEVEL as ROOM_LEVEL } from '../lib/sound/room.js';
import * as tinnitus from '../lib/sound/tinnitus.js';
import { clipLevel } from '../lib/sound/auditory-hallucination.js';

const folder = tempFolder('sound');
after(() => fs.rmSync(folder, { recursive: true, force: true }));

const SCRIPT = 'web/tests/sound_values.py';
const EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'effects.json'), 'utf8'));
const SOUND_EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'sound-effects.json'), 'utf8'));

/** Interleaved little-endian float64 bytes to a list of channels. */
function channelsOf(bytes, channels) {
  const all = new Float64Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const size = all.length / channels;
  return Array.from({ length: channels }, (_, c) => Float64Array.from({ length: size }, (_, n) => all[n * channels + c]));
}

/** A list of channels to a file of interleaved float64, for the Python. */
let written = 0;
function fileOf(sound) {
  const size = sound[0].length;
  const all = new Float64Array(size * sound.length);
  sound.forEach((x, c) => { for (let n = 0; n < size; n++) all[n * sound.length + c] = x[n]; });
  const file = path.join(folder, `sound-${written++}.f64`);
  fs.writeFileSync(file, Buffer.from(all.buffer));
  return file;
}

/** A test sound of sensorium/sound/synth.py. */
function synth(name, rate, seconds, channels, amplitude = null) {
  const args = [SCRIPT, 'synth', name, rate, seconds, channels];
  if (amplitude !== null) args.push(amplitude);
  return channelsOf(uv(args, { encoding: 'buffer' }), channels);
}

/** An answer of sound_values.py that holds samples: its line of JSON and its samples. */
function answer(bytes, channels) {
  const end = bytes.indexOf(10);
  return { ...JSON.parse(bytes.subarray(0, end).toString('utf8')), samples: channelsOf(bytes.subarray(end + 1), channels) };
}

function pythonRender(sound, rate, profileFile, intensity, rise = 0) {
  const bytes = uv([SCRIPT, 'render', fileOf(sound), rate, sound.length, profileFile, intensity, rise], { encoding: 'buffer' });
  // The result's channels: two for one where an effect widened it (`orbit`, AU-17; `static`, AU-22).
  const head = JSON.parse(bytes.subarray(0, bytes.indexOf(10)).toString('utf8'));
  return answer(bytes, head.channels ?? sound.length);
}

/** The four readings the voices are cut from, as the Python reads them (`sound_values.py recordings`), read once. */
let readingsRead = null;
function readings() {
  if (readingsRead) return readingsRead;
  const bytes = uv([SCRIPT, 'recordings'], { encoding: 'buffer' });
  const end = bytes.indexOf(10);
  const head = JSON.parse(bytes.subarray(0, end).toString('utf8'));
  const all = new Float64Array(bytes.buffer.slice(bytes.byteOffset + end + 1, bytes.byteOffset + bytes.byteLength));
  let at = 0;
  readingsRead = head.lengths.map((n) => { const part = all.slice(at, at + n); at += n; return part; });
  return readingsRead;
}

function pythonGuard(sound, reference, rate) {
  return answer(uv([SCRIPT, 'guard', fileOf(sound), fileOf(reference), rate, sound.length], { encoding: 'buffer' }), sound.length);
}

function profileOf(file) {
  return parseProfile(JSON.parse(fs.readFileSync(file, 'utf8')), EFFECTS, () => true, null, SOUND_EFFECTS);
}

/** The largest difference between two sounds, sample for sample. */
function largestDifference(a, b) {
  assert.equal(a.length, b.length, 'channels');
  let worst = 0;
  a.forEach((x, c) => {
    assert.equal(x.length, b[c].length, 'samples');
    for (let n = 0; n < x.length; n++) worst = Math.max(worst, Math.abs(x[n] - b[c][n]));
  });
  return worst;
}

/** Every window on the block lines, every channel's window and every sample is at or under the caps, rounding allowed. */
function assertUnderCaps(result, rate, what) {
  const slack = 1 + 1e-12;
  const both = Math.max(...windowLevels(result.samples, rate));
  assert.ok(both <= result.cap * slack, `${what}: a window of ${both} is over the cap ${result.cap}`);
  const single = Math.max(...channelLevels(result.samples, rate).map((levels) => Math.max(...levels)));
  assert.ok(single <= result.channelCap * slack, `${what}: a channel's window of ${single} is over the channel cap ${result.channelCap}`);
  const peak = Math.max(...result.samples.map((x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0)));
  assert.ok(peak <= result.ceiling * slack, `${what}: a sample of ${peak} is over the ceiling ${result.ceiling}`);
}

const scale = (sound, by) => sound.map((x) => x.map((v) => v * by));
const add = (a, b) => a.map((x, c) => x.map((v, n) => v + b[c][n]));

test('web/sound-effects.json is exactly what `uv run sensorium effects --sound --json` prints now', () => {
  const printed = uv(['sensorium', 'effects', '--sound', '--json']);
  assert.equal(fs.readFileSync(path.join(WEB, 'sound-effects.json'), 'utf8'), printed, 'run: uv run sensorium effects --sound --json --output web/sound-effects.json');
});

test('the caps are the Python\'s for every test sound, at three rates and one and two channels', () => {
  for (const rate of [44100, 48000, 300]) {
    for (const channels of [1, 2]) {
      for (const name of ['tone', 'sweep', 'clicks', 'noise', 'silence']) {
        const sound = synth(name, rate, 1.5, channels);
        const mine = caps(sound, rate);
        const theirs = JSON.parse(uv([SCRIPT, 'caps', fileOf(sound), rate, channels]));
        for (const [key, python] of [['cap', 'cap'], ['channelCap', 'channel_cap'], ['ceiling', 'ceiling']]) {
          assert.ok(Math.abs(mine[key] - theirs[python]) <= 1e-12 * theirs[python], `${name} at ${rate}, ${channels} channels: ${key} ${mine[key]} against ${theirs[python]}`);
        }
        // The tone step's caps (AU-06b): infinity at a rate of 2500 or below, which the Python's answer gives as null.
        for (const [key, python] of [['toneCap', 'tone_cap'], ['heldCap', 'held_cap']]) {
          if (theirs[python] === null) assert.equal(mine[key], Infinity, `${name} at ${rate}: ${key}`);
          else assert.ok(Math.abs(mine[key] - theirs[python]) <= 1e-12 * theirs[python], `${name} at ${rate}, ${channels} channels: ${key} ${mine[key]} against ${theirs[python]}`);
        }
      }
    }
  }
});

test('the guard is the Python\'s within 1e-6 on sound that passes each cap, and what it gives is under the caps', () => {
  const rate = 48000;
  const noise = synth('noise', rate, 3, 2);
  const clicks = synth('clicks', rate, 3, 2, 0.9);
  // One channel turned up by 1.3: the level of both together passes its cap by less than the louder channel passes its own.
  const oneSide = [noise[0].map((v) => v * 1.3), noise[1]];
  // A few samples that are no number, or beyond 1e9.
  const broken = scale(noise, 2).map((x) => x.slice());
  broken[0][100] = NaN; broken[1][2000] = Infinity; broken[0][50000] = -2e9;
  // A quiet reference with loud clicks: its ceiling is high and its level low, so steady noise passes the level cap
  // alone and only the level step can hold it.
  const clicky = add(scale(noise, 0.1), clicks);
  const cases = [
    { what: 'noise turned up 3 times', sound: scale(noise, 3), reference: noise, level: true },
    { what: 'steady noise over a quiet reference with loud clicks', sound: scale(noise, 2), reference: clicky, level: true, peakFree: true },
    { what: 'one channel turned up', sound: oneSide, reference: noise, level: true },
    { what: 'clicks over the noise', sound: add(scale(noise, 0.2), clicks), reference: noise, peak: true },
    { what: 'samples that are no number', sound: broken, reference: noise, level: true },
    { what: 'quieter than the reference', sound: scale(noise, 0.5), reference: noise },
  ];
  for (const { what, sound, reference, level, peak, peakFree } of cases) {
    const mine = guard(sound, rate, { reference });
    assertUnderCaps(mine, rate, what);
    const theirs = pythonGuard(sound, reference, rate);
    const worst = largestDifference(mine.samples, theirs.samples);
    assert.ok(worst <= 1e-6, `${what}: the page's guard is ${worst} from the Python's`);
    assert.ok(Math.abs(mine.levelGain - theirs.level_gain) <= 1e-9 && Math.abs(mine.peakGain - theirs.peak_gain) <= 1e-9, `${what}: gains ${mine.levelGain} ${mine.peakGain} against ${theirs.level_gain} ${theirs.peak_gain}`);
    assert.equal(mine.notFinite, theirs.not_finite, `${what}: samples silenced`);
    if (level) assert.ok(mine.levelGain < 1, `${what}: the level step should have acted`);
    if (peak) assert.ok(mine.peakGain < 1, `${what}: the peak step should have acted`);
    if (peakFree) assert.equal(mine.peakGain, 1, `${what}: the level step alone holds it`);
    if (!level && !peak) assert.ok(mine.levelGain === 1 && mine.peakGain === 1 && largestDifference(mine.samples, sound) === 0, `${what}: left as it is`);
  }
  assert.equal(guard(broken, rate, { reference: noise }).notFinite, 3);
  assert.ok(Number.isNaN(broken[0][100]), 'the guard does not write into what it is given');
});

/** A sound of `seconds` at `rate`, two channels, from `f(n, c)`. */
const made = (rate, seconds, f) => [0, 1].map((c) => Float64Array.from({ length: Math.round(seconds * rate) }, (_, n) => f(n, c)));

/** The high band of `result` is at or under the tone step's caps, rounding allowed. */
function assertUnderToneCaps(result, limits, rate, what) {
  const slack = 1 + 1e-12;
  const { short, held } = toneLevels(result.samples, rate);
  assert.ok(short <= limits.toneCap * slack, `${what}: the high band's 0.4 s level ${short} is over the tone cap ${limits.toneCap}`);
  assert.ok(held <= limits.heldCap * slack, `${what}: the high band's 8 s level ${held} is over the held cap ${limits.heldCap}`);
  return { short, held };
}

test('the guard\'s tone step is the Python\'s within 1e-6 where it acts, and holds the high band to the caps of the input (AU-06b)', () => {
  // The reference: a low tone at 110 Hz and quiet noise from the test sounds. Its high band is quiet, and its weighted
  // level puts the tone caps at R minus 12 dB, near -36 dB of full scale. Each case is made in this file and handed to the
  // Python as the same 64-bit numbers.
  for (const rate of [48000, 44100]) {
    const noise = synth('noise', rate, 10, 2, 0.02);
    const low = (n) => 0.4 * Math.sin(2 * Math.PI * 110 * n / rate);
    const short = (sound) => sound.map((x) => x.subarray(0, 2 * rate));
    const reference = made(rate, 10, (n, c) => low(n) + noise[c][n]);
    // A burst of high noise 0.4 s long at 1 s: it raises the 0.4 s tone cap far over the 8 s one.
    const burst = (n, c) => (n >= rate && n < 1.4 * rate ? 4 * noise[1 - c][n] : 0);
    const raised = made(rate, 10, (n, c) => reference[c][n] + burst(n, c));
    const six = (n) => Math.sin(2 * Math.PI * 6000 * n / rate);
    const cases = [
      // A held 6 kHz tone over the noise and the low tone a little quieter than the reference's: under the level caps and the
      // ceiling, so the tone step alone acts.
      { what: '6 kHz tone over low noise', sound: made(rate, 2, (n, c) => 0.75 * low(n) + noise[c][n] + 0.04 * six(n)), reference: short(reference) },
      // 10 seconds: a 6 kHz tone under the 0.4 s tone cap that the burst raised, and over the 8 s held cap.
      { what: 'a 6 kHz tone held over 8 seconds', sound: made(rate, 10, (n, c) => raised[c][n] + 0.05 * six(n)), reference: raised, held: true },
      // The quiet noise alone, and a burst of it 16 times as loud for 240 samples at 1 s: the filter has memory, so the gain
      // line leaves the band a hair over the cap and the constant trim acts (measured: by about 3e-7 at 48000 and 2e-8 at
      // 44100). A break of the trim fails the tone gain and the band's level here.
      { what: 'a burst of high noise', sound: made(rate, 2, (n, c) => (n >= rate && n < rate + 240 ? 16 : 1) * noise[c][n]), reference: short(noise) },
    ];
    for (const { what, sound, reference: against, held } of cases) {
      const limits = caps(against, rate);
      const mine = guard(sound, rate, { reference: against });
      const theirs = pythonGuard(sound, against, rate);
      const worst = largestDifference(mine.samples, theirs.samples);
      assert.ok(worst <= 1e-6, `${what} at ${rate}: the page's guard is ${worst} from the Python's`);
      console.log(`# ${what} at ${rate}: the page's guard at most ${worst.toExponential(2)} from the Python's, tone gain ${mine.toneGain} against ${theirs.tone_gain}`);
      assert.ok(Math.abs(mine.toneGain - theirs.tone_gain) <= 1e-12 * theirs.tone_gain, `${what} at ${rate}: tone gain ${mine.toneGain} against ${theirs.tone_gain}`);
      assert.ok(Math.abs(mine.levelGain - theirs.level_gain) <= 1e-9 && Math.abs(mine.peakGain - theirs.peak_gain) <= 1e-9, `${what} at ${rate}: gains`);
      assert.ok(mine.toneGain < 0.9, `${what} at ${rate}: the tone step acts (${mine.toneGain})`);
      if (what.startsWith('6 kHz')) assert.ok(mine.levelGain === 1 && mine.peakGain === 1, `${what} at ${rate}: the tone step alone acts`);
      assertUnderCaps(mine, rate, what);
      const levels = assertUnderToneCaps(mine, limits, rate, `${what} at ${rate}`);
      if (held) {
        // The held cap is the one that binds: the 0.4 s level stays well under its own cap.
        assert.ok(limits.toneCap > 2 * limits.heldCap, `${what}: the burst raises the tone cap (${limits.toneCap} against ${limits.heldCap})`);
        assert.ok(levels.held >= limits.heldCap * (1 - 1e-6) && levels.short < 0.8 * limits.toneCap, `${what}: held to the held cap`);
      } else {
        const at = levels.short >= limits.toneCap * (1 - 1e-6) || levels.held >= limits.heldCap * (1 - 1e-6);
        assert.ok(at, `${what}: the high band is brought to a tone cap, ${levels.short} against ${limits.toneCap} and ${levels.held} against ${limits.heldCap}`);
      }
    }
  }
});

/**
 * Two tracks that are each under the caps and hold a 6 kHz tone, the old one up to `at` and the new one from `at`, with
 * the reference's own tone short and early so that the held cap is far under the 0.4 s tone cap. `level` is the tone's
 * amplitude as a share of the one that puts a window of 8 seconds (or the whole clip, if shorter) holding `span` seconds of
 * it at the held cap: each track alone is under the cap by that share's square, and the two together over it.
 */
function straddle(rate, seconds, at, span, level) {
  const noise = synth('noise', rate, seconds, 2, 0.002);
  const six = (n) => Math.sin(2 * Math.PI * 6000 * n / rate);
  const reference = made(rate, seconds, (n, c) => noise[c][n] + (n >= 0.1 * rate && n < 0.6 * rate ? 0.5 * six(n) : 0));
  const limits = caps(reference, rate);
  const amplitude = level * limits.heldCap * Math.SQRT2 * Math.sqrt(Math.min(8, seconds) / span);
  const track = (from, to) => made(rate, seconds, (n, c) => noise[c][n] + (n >= from && n < to ? amplitude * six(n) : 0));
  const previous = guard(track(Math.max(0, at - span * rate), at), rate, { limits });
  const next = guard(track(at, at + span * rate), rate, { limits });
  assert.ok(previous.toneGain === 1 && next.toneGain === 1, `each track alone is under the caps (${previous.toneGain}, ${next.toneGain})`);
  return { limits, previous, next };
}

for (const { what, rate, seconds, at, span, level } of [
  { what: 'a tone for 4 s on each side of the change, 8 s together, at 48000', rate: 48000, seconds: 24, at: 10, span: 4, level: 0.85 },
  { what: 'the old track\'s tone held right up to the change at 7.5 s long, just under the cap alone, at 44100', rate: 44100, seconds: 28, at: 10, span: 7.5, level: 0.98 },
  { what: 'a clip under 8 seconds, where the held window is the whole clip', rate: 48000, seconds: 5, at: 2.5, span: 2.5, level: 0.85 },
]) {
  test(`a crossfade holds an 8-second window of the high band that straddles the change to the held cap: ${what}`, () => {
    // Each track holds the tone on its own side of the change at a level under the held cap alone, and the two heard one
    // after the other hold it for 8 s together, over the cap. A stretch shorter than 8 s round the change does not see
    // that window (found by AU-06b); the hold of `compose.js` lowers what comes after the change.
    const { limits, previous, next } = straddle(rate, seconds, at * rate, span, level);
    const atSample = Math.round(at * rate);
    const fade = Math.round(FADE * rate);
    const whole = guard(joined(previous.samples, next.samples, atSample, fade), rate, { limits });
    assert.ok(whole.toneGain < 0.995, `the guard of the whole brings the window down (${whole.toneGain})`);
    const change = crossfade(previous.samples, next.samples, atSample, rate, limits);
    assert.ok(change.heldGain < 0.995, `the hold acts (${change.heldGain})`);
    assertUnderCaps({ samples: change.samples, ...limits }, rate, 'the crossfade over the held tone');
    const levels = assertUnderToneCaps(change, limits, rate, 'the crossfade over the held tone');
    assert.ok(levels.held >= limits.heldCap * (1 - 1e-3), `the window is held at the cap and not far under it (${levels.held} against ${limits.heldCap})`);
    // Nothing before the stretch is changed, and the stretch starts no more than 0.5 s and a block before the change.
    const b = blockLength(rate);
    assert.ok(change.from % b === 0 && atSample - change.from <= Math.ceil(0.5 * rate) + b, `the stretch starts ${(atSample - change.from) / rate} s before the change`);
    for (let c = 0; c < 2; c++) {
      assert.ok(previous.samples[c].subarray(0, change.from).every((v, n) => v === change.samples[c][n]), 'before the stretch it is the old track, sample for sample');
    }
    // The hold lowers the new track for no longer than a window past the end of its tone: after that it is its own.
    const clear = Math.min(change.samples[0].length, Math.round((at + span + 8.25) * rate));
    if (seconds > at + span + 8.25) {
      for (let c = 0; c < 2; c++) assert.ok(next.samples[c].subarray(clear).every((v, n) => v === change.samples[c][clear + n]), 'after the held windows the new track is heard as it is');
    }
    const heard = change.samples.map((x) => x.subarray(atSample + fade, atSample + Math.round(0.5 * rate)));
    assert.ok(Math.max(...heard.map((x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0))) > 0, 'the new track is still heard');
    console.log(`# ${what}: held gain ${change.heldGain.toFixed(4)}, stretch ${(atSample - change.from) / rate} s before the change, the 8 s level ${levels.held.toExponential(4)} against the cap ${limits.heldCap.toExponential(4)}`);
  });
}

test('the hold ends with one constant after the change, under the caps, where it is not worked out again (the fallback of `holdAfter`)', () => {
  const rate = 48000;
  const { limits, previous, next } = straddle(rate, 24, 10 * rate, 4, 0.85);
  const at = 10 * rate;
  const heard = joined(previous.samples, next.samples, at, Math.round(FADE * rate));
  const from = at - Math.round(0.5 * rate);
  const before = heard.map((x) => Float64Array.from(x));
  const gain = holdAfter(heard, from, rate, limits, { passes: 0 });
  assert.ok(gain < 0.995, `the constant acts (${gain})`);
  assertUnderCaps({ samples: heard, ...limits }, rate, 'the constant');
  assertUnderToneCaps({ samples: heard }, limits, rate, 'the constant');
  for (let c = 0; c < 2; c++) {
    assert.ok(before[c].subarray(0, from).every((v, n) => v === heard[c][n]), 'nothing before the change moves');
    // A long way after the ramp in the first block, every sample is the constant times what it was.
    for (let n = from + 2000; n < before[c].length; n += 997) assert.ok(Math.abs(heard[c][n] - gain * before[c][n]) <= 1e-12, `sample ${n} of channel ${c}`);
  }
});

test('the hold measured over the part of a long clip that can hold a window over its cap is the hold of the whole clip', () => {
  const rate = 48000;
  const at = 20 * rate;
  const { limits, previous, next } = straddle(rate, 44, at, 4, 0.85);
  const fade = Math.round(FADE * rate);
  const from = at - Math.round(0.5 * rate);
  const to = at + fade + rate;
  const part = joined(previous.samples, next.samples, at, fade);
  const whole = part.map((x) => Float64Array.from(x));
  const gainPart = holdAfter(part, from, rate, limits, { to });
  const gainWhole = holdAfter(whole, from, rate, limits);
  assert.ok(gainWhole < 0.9, `the hold acts (${gainWhole})`);
  assert.ok(Math.abs(gainPart - gainWhole) <= 1e-9, `the smallest gains agree: ${gainPart} and ${gainWhole}`);
  const worst = largestDifference(part, whole);
  console.log(`# the hold over part of a 44 s clip is at most ${worst.toExponential(2)} from the hold over the whole clip (smallest gain ${gainPart} and ${gainWhole})`);
  assert.ok(worst <= 1e-9, `the two holds differ by ${worst}`);
  assertUnderCaps({ samples: part, ...limits }, rate, 'the hold over part of the clip');
  assertUnderToneCaps({ samples: part }, limits, rate, 'the hold over part of the clip');
});

// A profile with waves on both effects, written at test time: the control points and the waves are held to the Python's.
const WAVES = {
  format: 1,
  name: 'sound-waves',
  class: 'test',
  about: 'A profile for the tests: both sound effects with waves. It stands for no substance and its figures mean nothing.',
  effects: [],
  sound: [
    {
      effect: 'auditory-suppression', standing: 'guessed', source: 'Chosen to exercise the page.',
      params: {
        muffling: { curve: [[0, 0], [1, 0.7]], waves: [{ period: 2, depth: [[0, 0], [1, 0.3]], phase: 0.25 }] },
        quieting: [[0, 0], [1, 0.3]],
        cutoff: { curve: [[0, 2500], [1, 900]], waves: [{ period: 3, depth: [[0, 0], [1, 600]] }] },
      },
    },
    {
      effect: 'auditory-distortion', standing: 'guessed', source: 'Chosen to exercise the page.',
      params: {
        mix: { curve: [[0, 0], [0.3, 0], [1, 0.6]], waves: [{ period: 2.5, depth: [[0, 0], [1, 0.2]] }] },
        feedback: [[0, 0.5], [1, 0.85]],
        delay: { curve: [[0, 3], [1, 9]], waves: [{ period: 4, depth: [[0, 1], [1, 2]], phase: 0.5 }] },
        sweep: [[0, 0.5], [1, 0.9]],
        rate: [[0, 0.2], [1, 1.5]],
      },
    },
  ],
};

test('a profile\'s sound list through the page is the Python\'s render_sound within 1e-6, under the caps', () => {
  const wavesFile = path.join(folder, 'sound-waves.json');
  fs.writeFileSync(wavesFile, JSON.stringify(WAVES));
  const profiles = [
    path.join(ROOT, 'tests/profiles/comb.json'),
    path.join(ROOT, 'tests/profiles/muffled.json'),
    path.join(ROOT, 'tests/profiles/kept.json'),
    path.join(ROOT, 'docs/drafts/ketamine-7.json'),
    wavesFile,
  ];
  // The sweep at 48000 is 96,000 samples: more than one piece of 65,536.
  const sounds = [
    { name: 'sweep', rate: 48000, seconds: 2, channels: 2 },
    { name: 'noise', rate: 44100, seconds: 1.7, channels: 2 },
    { name: 'clicks', rate: 44100, seconds: 1.2, channels: 1 },
  ];
  let compared = 0;
  for (const { name, rate, seconds, channels } of sounds) {
    const sound = synth(name, rate, seconds, channels);
    for (const file of profiles) {
      const profile = profileOf(file);
      for (const [intensity, rise] of [[0, 0], [0.5, 0], [1, 0], [1, 1.3]]) {
        const what = `${name} at ${rate} through ${path.basename(file)} at ${intensity}${rise ? `, rising over ${rise} s` : ''}`;
        const mine = renderSound(sound, rate, profile, intensity, { rise });
        const theirs = pythonRender(sound, rate, file, intensity, rise);
        assert.equal(mine.changed, theirs.changed, `${what}: changed`);
        assert.equal(mine.changed, changesSound(profile, intensity, sound[0].length / rate, { rise }), `${what}: changesSound`);
        if (!mine.changed) {
          assert.equal(mine.samples, sound, `${what}: the very array it was given`);
          assert.equal(intensity, 0, `${what}: only intensity 0 leaves these profiles' sound as it is`);
          continue;
        }
        const worst = largestDifference(mine.samples, theirs.samples);
        assert.ok(worst <= 1e-6, `${what}: the page is ${worst} from the Python`);
        assert.ok(Math.abs(mine.levelGain - theirs.level_gain) <= 1e-9 && Math.abs(mine.peakGain - theirs.peak_gain) <= 1e-9, `${what}: gains`);
        assertUnderCaps(mine, rate, what);
        compared += 1;
      }
    }
  }
  assert.equal(compared, 3 * 5 * 3);
});

// AU-13: the clip's own sound dulls and dips while the picture's blinks close the view. A profile written at test time:
// blinks every 2 seconds, fully closed at intensity 1, and auditory-suppression with only `blinks` and `dip` set.
const BLINK_SOUND = {
  format: 1,
  name: 'sound-blinks',
  class: 'test',
  about: 'A profile for the tests: the sound follows the blinks. It stands for no substance and its figures mean nothing.',
  effects: [
    { effect: 'colour-enhancement', standing: 'guessed', source: 'x', params: {} },
    {
      effect: 'blinks', standing: 'guessed', source: 'x',
      params: { closed: { curve: [[0, 0], [1, 1]], waves: [{ period: 2.5, depth: [[0, 0], [1, 0.2]] }] }, every: [[0, 2.0]], close: [[0, 0.3]], shut: [[0, 0.3]] },
    },
  ],
  sound: [{ effect: 'auditory-suppression', standing: 'guessed', source: 'x', params: { blinks: [[0, 0], [1, 0.9]], dip: [[0, 0], [1, 0.75]], muffling: [[0, 0], [1, 0.2]], cutoff: [[0, 800]] } }],
};

test('the sound that follows the blinks (AU-13) through the page is the Python\'s render_sound within 1e-6 with the Python\'s blinks seed, under the caps', () => {
  // The draft's picture with only its first sound entry, the muffling: its voices cut phrases from the recordings, which
  // this test does not load (sound-recorded.test.mjs holds those to the Python).
  const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/drafts/deliriants-16.json'), 'utf8'));
  assert.equal(draft.sound[0].effect, 'auditory-suppression');
  const files = [path.join(folder, 'sound-blinks.json'), path.join(folder, 'sound-blinks-draft.json')];
  fs.writeFileSync(files[0], JSON.stringify(BLINK_SOUND));
  fs.writeFileSync(files[1], JSON.stringify({ ...draft, name: 'sound-blinks-draft', sound: draft.sound.slice(0, 1) }));
  const noBlinks = path.join(folder, 'sound-no-blinks.json');
  fs.writeFileSync(noBlinks, JSON.stringify({ ...BLINK_SOUND, name: 'sound-no-blinks', effects: BLINK_SOUND.effects.slice(0, 1) }));
  const sounds = [
    { name: 'noise', rate: 44100, seconds: 4.5, channels: 2 },
    { name: 'sweep', rate: 48000, seconds: 3, channels: 1 },
  ];
  let compared = 0;
  for (const { name, rate, seconds, channels } of sounds) {
    const sound = synth(name, rate, seconds, channels);
    for (const file of files) {
      const profile = profileOf(file);
      for (const [intensity, rise] of [[0.6, 0], [1, 0], [1, 2]]) {
        const what = `${name} at ${rate} through ${path.basename(file)} at ${intensity}${rise ? `, rising over ${rise} s` : ''}`;
        const theirs = pythonRender(sound, rate, file, intensity, rise);
        assert.ok(Number.isInteger(theirs.blinks_seed), `${what}: the Python's blinks seed`);
        const mine = renderSound(sound, rate, profile, intensity, { rise, seeds: theirs.seeds, blinksSeed: theirs.blinks_seed });
        const worst = largestDifference(mine.samples, theirs.samples);
        assert.ok(worst <= 1e-6, `${what}: the page is ${worst} from the Python`);
        assertUnderCaps(mine, rate, what);
        // The seed matters: another seed puts the blinks elsewhere (the test profile only, which blinks every 2 seconds).
        if (file === files[0] && !rise) assert.ok(largestDifference(renderSound(sound, rate, profile, intensity, { blinksSeed: theirs.blinks_seed + 1 }).samples, theirs.samples) > 1e-3, `${what}: another seed differs`);
        compared += 1;
      }
    }
    // No blinks effect: the sound follows nothing, and only the steady muffling changes it, as the Python's does.
    const plain = renderSound(sound, rate, profileOf(noBlinks), 1);
    const plainTheirs = pythonRender(sound, rate, noBlinks, 1);
    assert.equal(plainTheirs.blinks_seed, null);
    assert.ok(largestDifference(plain.samples, plainTheirs.samples) <= 1e-6, `${name}: no blinks effect`);
    // Intensity 0: the input, the very array.
    assert.equal(renderSound(sound, rate, profileOf(files[0]), 0).samples, sound);
  }
  assert.equal(compared, 2 * 2 * 3);
});

// The voices alone, loud and with waves, written at test time: both kinds of voice, near and far, many and few.
const VOICES = {
  format: 1,
  name: 'sound-voices',
  class: 'test',
  about: 'A profile for the tests: the voices with waves. It stands for no substance and its figures mean nothing.',
  effects: [],
  sound: [
    {
      effect: 'auditory-hallucination', standing: 'guessed', source: 'Chosen to exercise the page.',
      params: {
        amount: { curve: [[0, 0], [1, 0.9]], waves: [{ period: 2, depth: [[0, 0], [1, 0.1]] }] },
        voices: [[0, 1], [1, 5]],
        whisper: [[0, 0.5], [1, 0.5]],
        talk: { curve: [[0, 0.6], [1, 0.9]], waves: [{ period: 3, depth: [[0, 0.1], [1, 0.1]] }] },
        near: [[0, 0], [1, 1]],
        spread: [[0, 0.3], [1, 1]],
      },
    },
  ],
};

test('the voices through the page are the Python\'s render_sound within 1e-6 with the Python\'s seed and readings, under the caps', () => {
  const voicesFile = path.join(folder, 'sound-voices.json');
  fs.writeFileSync(voicesFile, JSON.stringify(VOICES));
  const profiles = [path.join(ROOT, 'docs/drafts/deliriants-8.json'), voicesFile];
  // Silence takes the quiet level; noise its own level over the 3 seconds before. Long enough for every voice to speak.
  const sounds = [
    { name: 'noise', rate: 48000, seconds: 7, channels: 2 },
    { name: 'silence', rate: 44100, seconds: 6, channels: 1 },
    { name: 'sweep', rate: 44100, seconds: 6, channels: 2 },
  ];
  let compared = 0;
  for (const { name, rate, seconds, channels } of sounds) {
    const sound = synth(name, rate, seconds, channels);
    for (const file of profiles) {
      const profile = profileOf(file);
      for (const [intensity, rise] of [[0.6, 0], [1, 0], [1, 2.5]]) {
        const what = `${name} at ${rate} through ${path.basename(file)} at ${intensity}${rise ? `, rising over ${rise} s` : ''}`;
        const theirs = pythonRender(sound, rate, file, intensity, rise);
        const mine = renderSound(sound, rate, profile, intensity, { rise, seeds: theirs.seeds, recordings: readings() });
        assert.equal(mine.changed, theirs.changed, `${what}: changed`);
        const worst = largestDifference(mine.samples, theirs.samples);
        assert.ok(worst <= 1e-6, `${what}: the page is ${worst} from the Python`);
        assert.ok(Math.abs(mine.levelGain - theirs.level_gain) <= 1e-9 && Math.abs(mine.peakGain - theirs.peak_gain) <= 1e-9, `${what}: gains`);
        assertUnderCaps(mine, rate, what);
        // The voices are there: the sound is not the input, and not what the other effects alone make.
        assert.ok(largestDifference(mine.samples, sound) > 1e-3, `${what}: the voices are heard`);
        compared += 1;
      }
    }
  }
  assert.equal(compared, 3 * 2 * 3);
});

test('the lane\'s sound (the waver, echo and room, and tinnitus) through the page is the Python\'s render_sound within 1e-6, under the caps (AU-06b)', () => {
  const profiles = [
    path.join(ROOT, 'tests/profiles/distortion.json'),
    path.join(ROOT, 'tests/profiles/tinnitus.json'),
    path.join(ROOT, 'tests/profiles/static-bursts.json'),
    path.join(ROOT, 'tests/profiles/static-rush.json'),
    path.join(ROOT, 'docs/drafts/psilocybin-20.json'),
    path.join(ROOT, 'docs/drafts/dmt-21.json'),
  ];
  // The sweep at 48000 is 144,000 samples: more than two pieces of 65,536. Silence gives tinnitus the quiet level, where
  // its hold on the high parts acts.
  const sounds = [
    { name: 'sweep', rate: 48000, seconds: 3, channels: 2 },
    { name: 'noise', rate: 44100, seconds: 2.5, channels: 2 },
    { name: 'clicks', rate: 44100, seconds: 2, channels: 1 },
    { name: 'silence', rate: 48000, seconds: 2.5, channels: 2 },
  ];
  let compared = 0;
  const largest = {};
  for (const { name, rate, seconds, channels } of sounds) {
    const sound = synth(name, rate, seconds, channels);
    for (const file of profiles) {
      const profile = profileOf(file);
      for (const intensity of [0.5, 1]) {
        const what = `${name} at ${rate} through ${path.basename(file)} at ${intensity}`;
        const theirs = pythonRender(sound, rate, file, intensity);
        const mine = renderSound(sound, rate, profile, intensity, { seeds: theirs.seeds });
        assert.equal(mine.changed, theirs.changed, `${what}: changed`);
        if (!mine.changed) {
          assert.equal(mine.samples, sound, `${what}: the very array it was given`);
          continue;
        }
        const worst = largestDifference(mine.samples, theirs.samples);
        largest[path.basename(file)] = Math.max(largest[path.basename(file)] ?? 0, worst);
        if (mine.toneGain < 1) console.log(`# ${what}: the tone step acts, gain ${mine.toneGain}`);
        assert.ok(worst <= 1e-6, `${what}: the page is ${worst} from the Python`);
        assert.ok(Math.abs(mine.levelGain - theirs.level_gain) <= 1e-9 && Math.abs(mine.peakGain - theirs.peak_gain) <= 1e-9 && Math.abs(mine.toneGain - theirs.tone_gain) <= 1e-9, `${what}: gains`);
        assertUnderCaps(mine, rate, what);
        compared += 1;
      }
    }
  }
  assert.ok(compared >= 24, `compared ${compared}`);
  for (const [file, worst] of Object.entries(largest)) console.log(`# ${file}: the page at most ${worst.toExponential(2)} from the Python`);
});

// AU-22: static-bursts' bursts over 30 seconds (half a second each, about every 1.2 seconds since the order's second round),
// many more than the clips above hold, and a mono clip comes out with two channels (its `width` is 0.7).
test('static\'s bursts through the page are the Python\'s render_sound within 1e-6 over 30 seconds, under the caps (AU-22)', () => {
  const file = path.join(ROOT, 'tests/profiles/static-bursts.json');
  const profile = profileOf(file);
  for (const { name, rate, channels } of [{ name: 'noise', rate: 16000, channels: 1 }, { name: 'sweep', rate: 22050, channels: 2 }]) {
    const sound = synth(name, rate, 30, channels, 0.1);
    const what = `${name} (${channels}) at ${rate} through static-bursts.json at 1`;
    const theirs = pythonRender(sound, rate, file, 1);
    const mine = renderSound(sound, rate, profile, 1, { seeds: theirs.seeds });
    assert.equal(mine.samples.length, 2, `${what}: two channels`);
    const worst = largestDifference(mine.samples, theirs.samples);
    assert.ok(worst <= 1e-6, `${what}: the page is ${worst} from the Python`);
    assert.ok(Math.abs(mine.toneGain - theirs.tone_gain) <= 1e-9 && Math.abs(mine.levelGain - theirs.level_gain) <= 1e-9, `${what}: gains`);
    assertUnderCaps(mine, rate, what);
    // A burst is there: the right ear is not the input.
    const right = mine.samples[1];
    const input = sound[channels - 1];
    assert.ok(right.some((v, n) => Math.abs(v - input[n] * mine.levelGain) > 1e-3), `${what}: a burst is heard`);
    console.log(`# ${what}: the page at most ${worst.toExponential(2)} from the Python`);
  }
});

// AU-22 round 2: with a rise the band of static-rush climbs within the clip and static-bursts' level rises, so the edges each
// block reads (its first sample's) are compared with the Python's. Read at a block's last sample instead, the page was
// 1.7e-4 from the Python here (the reviewer's break).
test('static with a rise, its band moving within the clip, through the page is the Python\'s render_sound within 1e-6 (AU-22)', () => {
  const cases = [
    { file: 'static-rush.json', name: 'sweep', rate: 48000, seconds: 12, channels: 2, rise: 10 },
    { file: 'static-bursts.json', name: 'noise', rate: 16000, seconds: 30, channels: 1, rise: 25 },
  ];
  for (const { file, name, rate, seconds, channels, rise } of cases) {
    const full = path.join(ROOT, 'tests/profiles', file);
    const sound = synth(name, rate, seconds, channels, 0.1);
    const what = `${name} (${channels}) at ${rate} through ${file} at 1, rising over ${rise} s`;
    const theirs = pythonRender(sound, rate, full, 1, rise);
    const mine = renderSound(sound, rate, profileOf(full), 1, { rise, seeds: theirs.seeds });
    assert.equal(mine.samples.length, theirs.samples.length, `${what}: channels`);
    const worst = largestDifference(mine.samples, theirs.samples);
    assert.ok(worst <= 1e-6, `${what}: the page is ${worst} from the Python`);
    assert.ok(Math.abs(mine.toneGain - theirs.tone_gain) <= 1e-9 && Math.abs(mine.levelGain - theirs.level_gain) <= 1e-9 && Math.abs(mine.peakGain - theirs.peak_gain) <= 1e-9, `${what}: gains`);
    assertUnderCaps(mine, rate, what);
    console.log(`# ${what}: the page at most ${worst.toExponential(2)} from the Python`);
  }
});

// AU-11: every part of the distortion at work, following the sound fully and building again in half a second, so that the
// envelope's falls and builds show in a short clip.
const FOLLOWING = {
  format: 1,
  name: 'sound-following',
  class: 'test',
  about: 'A profile for the tests: the four parts of auditory distortion following the sound. It stands for no substance and its figures mean nothing.',
  effects: [],
  sound: [
    {
      effect: 'auditory-distortion', standing: 'guessed', source: 'Chosen to exercise the page.',
      params: {
        mix: [[0, 0], [1, 0.8]], feedback: [[0, 0.7], [1, 0.7]],
        waver: [[0, 0], [1, 40]], pace: [[0, 0.7], [1, 0.7]],
        echo: [[0, 0], [1, 0.5]], gap: [[0, 120], [1, 120]],
        room: [[0, 0], [1, 0.4]], decay: [[0, 1.5], [1, 1.5]],
        follow: [[0, 0], [1, 1]], build: [[0, 0.5], [1, 0.5]], jump: [[0, 6], [1, 6]],
      },
    },
  ],
};

test('the distortion that starts over (AU-11) through the page is the Python\'s render_sound within 1e-6, under the caps', () => {
  const followingFile = path.join(folder, 'sound-following.json');
  fs.writeFileSync(followingFile, JSON.stringify(FOLLOWING));
  const profiles = [followingFile, path.join(ROOT, 'docs/drafts/psilocybin-21.json'), path.join(ROOT, 'docs/drafts/dmt-22.json')];
  // Noise that steps 12 dB up and down every half second, so that the envelope falls and builds again and again, and stops
  // for the last half second; and two of the test sounds.
  const stepping = (rate, seconds) => synth('noise', rate, seconds, 2).map((x) => x.map((v, n) => {
    const half = Math.floor(n / (rate / 2));
    if (n >= (seconds - 0.5) * rate) return 0;
    return half % 2 === 0 ? v : v * 10 ** (-12 / 20);
  }));
  const sounds = [
    { what: 'stepping noise', rate: 48000, sound: stepping(48000, 3) },
    { what: 'stepping noise', rate: 44100, sound: stepping(44100, 2.5) },
    { what: 'clicks', rate: 44100, sound: synth('clicks', 44100, 2, 1) },
    { what: 'sweep', rate: 48000, sound: synth('sweep', 48000, 2, 2) },
  ];
  let compared = 0;
  const largest = {};
  for (const { what: soundName, rate, sound } of sounds) {
    for (const file of profiles) {
      const profile = profileOf(file);
      for (const intensity of [0.6, 1]) {
        const what = `${soundName} at ${rate} through ${path.basename(file)} at ${intensity}`;
        const theirs = pythonRender(sound, rate, file, intensity);
        const mine = renderSound(sound, rate, profile, intensity, { seeds: theirs.seeds });
        assert.equal(mine.changed, theirs.changed, `${what}: changed`);
        const worst = largestDifference(mine.samples, theirs.samples);
        largest[path.basename(file)] = Math.max(largest[path.basename(file)] ?? 0, worst);
        assert.ok(worst <= 1e-6, `${what}: the page is ${worst} from the Python`);
        assert.ok(Math.abs(mine.levelGain - theirs.level_gain) <= 1e-9 && Math.abs(mine.peakGain - theirs.peak_gain) <= 1e-9 && Math.abs(mine.toneGain - theirs.tone_gain) <= 1e-9, `${what}: gains`);
        assertUnderCaps(mine, rate, what);
        compared += 1;
      }
    }
  }
  assert.equal(compared, 4 * 3 * 2);
  for (const [file, worst] of Object.entries(largest)) console.log(`# AU-11, ${file}: the page at most ${worst.toExponential(2)} from the Python`);
  // The envelope moves the sound: the same profile without `follow` differs from it.
  const still = structuredClone(FOLLOWING);
  delete still.sound[0].params.follow;
  const { sound, rate } = sounds[0];
  const moved = largestDifference(renderSound(sound, rate, profileOf(followingFile), 1).samples, renderSound(sound, rate, parseProfile(still, EFFECTS, () => true, null, SOUND_EFFECTS), 1).samples);
  assert.ok(moved > 1e-3, `follow changes the sound by ${moved}`);
});

test('tinnitus is the same for the same seed and differs for another, and every sound effect of the list has the page\'s module', () => {
  for (const { name } of SOUND_EFFECTS) assert.ok(MODULES.has(name), `the page has ${name}`);
  const rate = 44100;
  const sound = synth('noise', rate, 3, 2);
  const profile = profileOf(path.join(ROOT, 'tests/profiles/tinnitus.json'));
  const once = renderSound(sound, rate, profile, 1);
  assert.equal(largestDifference(once.samples, renderSound(sound, rate, profile, 1).samples), 0, 'the same samples twice');
  assert.ok(largestDifference(once.samples, renderSound(sound, rate, profile, 1, { seeds: [12345] }).samples) > 1e-4, 'another seed, other clicks');
});

/** The drone as the page made it before AU-24, a sine and a cosine for every harmonic of every sample, over its level. */
function droneByTheOldLoop(values, size, rate) {
  const { SOFT, TOP, TOP_FADE } = tinnitus;
  const weight = (f, edge, k) => {
    const soft = k <= SOFT.length ? SOFT[k - 1] : 0.0;
    const band = Math.min(1.0, Math.max(0.0, (TOP - k * f) / (TOP - TOP_FADE)));
    return ((1.0 - edge) * soft + edge / k) * band;
  };
  const drone = tinnitus.slewed(values.one('drone', 0, size), rate);
  const hum = values.one('hum', 0, size), beat = values.one('beat', 0, size), edge = values.one('edge', 0, size);
  const out = new Float64Array(size);
  let p = 0.0, q = 0.0;
  for (let i = 0; i < size; i++) {
    const upper = hum[i] + beat[i];
    let d = 0.0, energy = 0.0;
    const mostK = Math.floor(TOP / hum[i]) + 1;
    for (let k = 1; k <= mostK; k++) {
      const a1 = weight(hum[i], edge[i], k);
      const a2 = weight(upper, edge[i], k);
      if (a1 === 0 && a2 === 0) continue;
      d += a1 * Math.sin(k * p) + a2 * Math.cos(k * q);
      energy += a1 * a1 + a2 * a2;
    }
    out[i] = drone[i] * d / Math.sqrt(energy / 2.0);
    p += 2.0 * Math.PI * hum[i] / rate;
    q += 2.0 * Math.PI * upper / rate;
  }
  return out;
}

test('the drone, its harmonics stepped one from the next, is the old loop\'s within 1e-9 while `hum`, `beat` and `edge` each change (AU-24)', () => {
  const rate = 48000;
  const size = 6 * rate;
  const still = { drone: 1, whine: 0, crackle: 0, rate: 8, hum: 60, beat: 0.5, edge: 0.6, trill: 5, pitch: 6000, wobble: 0 };
  // Each moves over its whole range in the clip, alone and then all three; `edge` at 0 for a time, where three harmonics sound.
  const moves = { hum: (t) => 40 + 20 * t, beat: (t) => 0.5 * t, edge: (t) => Math.max(0, Math.min(1, (t - 1) / 4)) };
  const source = [Float64Array.from({ length: size }, (_, n) => Math.sin(2 * Math.PI * 300 * n / rate))];
  const silence = [new Float64Array(size)];
  const level = clipLevel(source, rate);
  for (const moving of [[], ['hum'], ['beat'], ['edge'], ['hum', 'beat', 'edge']]) {
    const at = (name, n) => (moving.includes(name) ? moves[name](n / rate) : still[name]);
    const values = { at, one: (name, start, stop) => Float64Array.from({ length: stop - start }, (_, i) => at(name, start + i)) };
    const [got] = tinnitus.apply(silence, values, { rate, seed: 7, source });
    const want = droneByTheOldLoop(values, size, rate);
    let worst = 0, most = 0;
    for (let n = 0; n < size; n++) {
      worst = Math.max(worst, Math.abs(got[n] / (tinnitus.UNDER * level[n]) - want[n]));
      most = Math.max(most, Math.abs(want[n]));
    }
    assert.ok(most > 1, `the drone sounds (${most})`);
    console.log(`# the drone with ${moving.join(', ') || 'nothing'} changing is ${worst.toExponential(1)} from the old loop's`);
    assert.ok(worst <= 1e-9, `${moving.join(', ') || 'nothing'} changing: ${worst} from the old loop`);
  }
});

test('every draft in docs/drafts plays its sound in the page, its voices too, and none names `recorded` (AU-12, AU-18)', () => {
  const folder = path.join(ROOT, 'docs/drafts');
  let voiced = 0;
  for (const file of fs.readdirSync(folder).filter((f) => f.endsWith('.json')).sort()) {
    const data = JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'));
    // A draft may name a page prototype (deliriants-31 names two): the catalogue is the page's, prototypes and all, as
    // lib/api.js makes it.
    const profile = parseProfile(data, [...EFFECTS, ...prototypeEntries(pageModules, EFFECTS)], () => true, null, SOUND_EFFECTS);
    for (const use of profile.sound) assert.ok(MODULES.has(use.effect.name), `${file}: the page has ${use.effect.name}`);
    for (const use of data.sound ?? []) assert.ok(!('recorded' in use.params), `${file}: ${use.effect} names recorded`);
    if (profile.sound.some((use) => use.effect.name === 'auditory-hallucination')) voiced += 1;
  }
  assert.ok(voiced >= 10, `${voiced} drafts have voices`);
});

test('the time of the tone step and of the caps for 60 seconds of stereo at 48000 (measured, not held)', () => {
  const rate = 48000;
  const sound = synth('noise', rate, 60, 2, 0.02);
  const tone = sound.map((x) => x.map((v, n) => v + 0.1 * Math.sin(2 * Math.PI * 6000 * n / rate)));
  let start = performance.now();
  const limits = caps(sound, rate);
  const capsTook = performance.now() - start;
  start = performance.now();
  const quiet = guard(sound, rate, { limits });
  const quietTook = performance.now() - start;
  start = performance.now();
  const loud = guard(tone, rate, { limits });
  const loudTook = performance.now() - start;
  assert.equal(quiet.toneGain, 1);
  assert.ok(loud.toneGain < 1);
  console.log(`# 60 s of stereo at 48000 in node: the caps ${capsTook.toFixed(0)} ms; the guard ${quietTook.toFixed(0)} ms where the tone step finds nothing to do, ${loudTook.toFixed(0)} ms where it acts`);
});

// AU-10 part 2: the knocks and the heartbeat. Each profile is long enough for a run of knocks or steps and for beats to fall
// inside it with the Python's seeds (events at 0.49, 4.49 and 8.49 seconds for knocks.json; at 12.4 seconds at intensity 0.5
// and at 8.27 and 14.98 seconds at 1 for the draft's knocks, a run of knocks and a run of steps; a beat about a second).
const KNOCK_PROFILES = [
  { file: 'tests/profiles/knocks.json', seconds: 10 },
  { file: 'tests/profiles/heartbeat.json', seconds: 10 },
  { file: 'docs/drafts/deliriants-30.json', seconds: 16 },
];

test('the knocks and the heartbeat through the page are the Python\'s render_sound within 1e-6 with the Python\'s seed, under the caps, and are the input at intensity 0', () => {
  const sounds = [
    { name: 'sweep', rate: 44100, channels: 2 },
    { name: 'noise', rate: 48000, channels: 2 },
    { name: 'clicks', rate: 44100, channels: 1 },
  ];
  let compared = 0;
  let worstOverall = 0;
  for (const { file: relative, seconds } of KNOCK_PROFILES) {
    const file = path.join(ROOT, relative);
    const profile = profileOf(file);
    for (const { name, rate, channels } of sounds) {
      const sound = synth(name, rate, seconds, channels);
      for (const intensity of [0, 0.5, 1]) {
        const what = `${name} at ${rate} through ${path.basename(file)} at ${intensity}`;
        const theirs = pythonRender(sound, rate, file, intensity);
        const mine = renderSound(sound, rate, profile, intensity, { seeds: theirs.seeds, recordings: readings() });
        assert.equal(mine.changed, theirs.changed, `${what}: changed`);
        if (intensity === 0) {
          assert.equal(mine.changed, false, `${what}: nothing changes at 0`);
          assert.equal(mine.samples, sound, `${what}: the input itself comes back`);
        } else {
          const worst = largestDifference(mine.samples, theirs.samples);
          worstOverall = Math.max(worstOverall, worst);
          assert.ok(worst <= 1e-6, `${what}: the page is ${worst} from the Python`);
          assert.ok(Math.abs(mine.levelGain - theirs.level_gain) <= 1e-9 && Math.abs(mine.peakGain - theirs.peak_gain) <= 1e-9, `${what}: gains`);
          assertUnderCaps(mine, rate, what);
          assert.ok(largestDifference(mine.samples, sound) > 1e-3, `${what}: something is added`);
        }
        compared += 1;
      }
    }
  }
  assert.equal(compared, 3 * 3 * 3);
  console.log(`# AU-10: the largest difference of the page from the Python, over every comparison: ${worstOverall}`);
});

test('the four drafts of AU-26 through the page, each a hum that glides or a heart, are the Python\'s render_sound within 1e-6 with the Python\'s seeds', () => {
  // The page's own drafts at 1 over four seconds of noise. `settle` is the page's alone, so it is left out.
  const sound = synth('noise', 44100, 4, 2);
  for (const name of ['lsd', 'psilocybin', 'ketamine', 'deliriants']) {
    // Its sound alone: the Python does not know the picture effects that only the page draws.
    const file = path.join(folder, `${name}-draft.json`);
    const { settle, closed, choices, ...draft } = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles', `${name}-draft.json`), 'utf8'));
    fs.writeFileSync(file, JSON.stringify({ ...draft, effects: [] }));
    const theirs = pythonRender(sound, 44100, file, 1);
    const mine = renderSound(sound, 44100, profileOf(file), 1, { seeds: theirs.seeds, recordings: readings() });
    const worst = largestDifference(mine.samples, theirs.samples);
    assert.ok(worst <= 1e-6, `${name}: the page is ${worst} from the Python`);
    assertUnderCaps(mine, 44100, name);
  }
});

test('the draft\'s knocks and its heartbeat are each heard: the page without either entry differs, in the stretch where they fall', () => {
  const file = path.join(ROOT, 'docs/drafts/deliriants-30.json');
  const source = JSON.parse(fs.readFileSync(file, 'utf8'));
  const sound = synth('noise', 48000, 16, 2);
  const seeds = [3025973463, 1098786188, 1113233527, 5295090]; // the Python's, for the four entries (sound_values.py's _seeds)
  const whole = renderSound(sound, 48000, profileOf(file), 1, { seeds }).samples;
  assert.equal(source.sound.length, 4);
  for (const [kept, what, from, to] of [[[0, 1, 3], 'knocks', 8.0, 11.0], [[0, 1, 2], 'heartbeat', 0.0, 4.0]]) {
    const cut = path.join(folder, `sound-without-${what}.json`);
    fs.writeFileSync(cut, JSON.stringify({ ...source, sound: kept.map((i) => source.sound[i]) }));
    const without = renderSound(sound, 48000, profileOf(cut), 1, { seeds: kept.map((i) => seeds[i]) }).samples;
    let worst = 0;
    for (let c = 0; c < 2; c++) for (let n = Math.round(from * 48000); n < Math.round(to * 48000); n++) worst = Math.max(worst, Math.abs(whole[c][n] - without[c][n]));
    assert.ok(worst > 1e-3, `${what}: the largest difference in ${from} to ${to} seconds is only ${worst}`);
  }
});

test('the knocks and the heartbeat are the same for the same seed and differ for another, and the page seeds them as it seeds a picture effect', () => {
  const sound = synth('noise', 44100, 10, 2);
  for (const relative of ['tests/profiles/knocks.json', 'tests/profiles/heartbeat.json']) {
    const profile = profileOf(path.join(ROOT, relative));
    const a = renderSound(sound, 44100, profile, 1, { seeds: [12345] });
    const b = renderSound(sound, 44100, profile, 1, { seeds: [12345] });
    const c = renderSound(sound, 44100, profile, 1, { seeds: [54321] });
    assert.equal(largestDifference(a.samples, b.samples), 0, `${relative}: the same seed`);
    assert.ok(largestDifference(a.samples, c.samples) > 1e-3, `${relative}: another seed`);
    const given = renderSound(sound, 44100, profile, 1, { seeds: [defaultSeed(0, profile.sound[0].effect.name)] });
    assert.equal(largestDifference(given.samples, renderSound(sound, 44100, profile, 1).samples), 0, `${relative}: no seed given`);
  }
});

test('the voices are the same for the same seed and differ for another, and the page seeds them as it seeds a picture effect', () => {
  const rate = 44100;
  const sound = synth('noise', rate, 5, 2);
  const profile = profileOf(path.join(ROOT, 'docs/drafts/deliriants-8.json'));
  const recordings = readings();
  const once = renderSound(sound, rate, profile, 1, { recordings });
  assert.equal(largestDifference(once.samples, renderSound(sound, rate, profile, 1, { recordings }).samples), 0, 'the same samples twice');
  const given = renderSound(sound, rate, profile, 1, { seeds: [0, defaultSeed(1, 'auditory-hallucination')], recordings });
  assert.equal(largestDifference(once.samples, given.samples), 0, 'with no seed given, the seed is defaultSeed(place, name)');
  assert.ok(largestDifference(once.samples, renderSound(sound, rate, profile, 1, { seeds: [0, 12345], recordings }).samples) > 1e-3, 'another seed, other voices');
});

test('the test video\'s quiet room is near -40 dB, has its knocks, is the same every time, and the sound lists change it under its caps', () => {
  for (const rate of [44100, 48000]) {
    const made = room(rate, 10, 2);
    assert.equal(made.length, 2);
    assert.ok(made.every((x) => x.length === 10 * rate), 'as long as the clip');
    let energy = 0;
    for (const x of made) for (const v of x) energy += v * v;
    const level = 20 * Math.log10(Math.sqrt(energy / (2 * 10 * rate)));
    assert.ok(Math.abs(level - -40) <= 0.01, `the room's level is ${level} dB`);
    const peak = Math.max(...made.map((x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0)));
    assert.ok(peak > 4 * ROOM_LEVEL && peak < 0.1, `the knocks stand out of the noise, softly: the largest sample is ${peak}`);
    assert.equal(largestDifference(made, room(rate, 10, 2)), 0, 'the same samples twice');
    const sound = made.map((x) => Float64Array.from(x));
    const limits = caps(sound, rate);
    for (const file of ['docs/drafts/ketamine-8.json', 'docs/drafts/deliriants-10.json', 'docs/drafts/lsd-12.json']) {
      const result = renderSound(sound, rate, profileOf(path.join(ROOT, file)), 1);
      assert.equal(result.changed, true, file);
      assertUnderCaps({ samples: result.samples, ...limits }, rate, `the room through ${file}`);
      assert.ok(largestDifference(result.samples, sound) > 1e-4, `${file} changes the room`);
    }
  }
});

test('a parameter set by hand is held at every sample, and the result is still under the caps', () => {
  const rate = 44100;
  const sound = synth('noise', rate, 1, 2);
  const profile = profileOf(path.join(ROOT, 'tests/profiles/comb.json'));
  const loose = renderSound(sound, rate, profile, 0.5);
  const fixed = renderSound(sound, rate, profile, 0.5, { fixed: [{ mix: 1, feedback: 0.9 }] });
  assert.ok(largestDifference(loose.samples, fixed.samples) > 0.01, 'the hand-set values change the sound');
  assertUnderCaps(fixed, rate, 'mix 1 and feedback 0.9 set by hand');
  // Off by hand: the strength parameter at its default at every time leaves the sound as it is, the same object.
  assert.equal(renderSound(sound, rate, profile, 1, { fixed: [{ mix: 0 }] }).samples, sound);
});

test('the time to make the track for 60 seconds of stereo noise at 48000 through ketamine-7 at 1 (measured, not held)', () => {
  const rate = 48000;
  const sound = synth('noise', rate, 60, 2);
  const profile = profileOf(path.join(ROOT, 'docs/drafts/ketamine-7.json'));
  const start = performance.now();
  const result = renderSound(sound, rate, profile, 1);
  const took = performance.now() - start;
  assert.equal(result.changed, true);
  console.log(`# 60 s of stereo sound at 48000 through ketamine-7 at 1: ${took.toFixed(0)} ms in node`);
});

test('a crossfade from one track to another is the guard of the whole sound heard, and under the caps', () => {
  // Two tracks, each under the caps of the reference, that are loud on either side of the place where one gives way to the
  // other: mixed, a window over that place is about twice the cap's energy, which only the guard of the whole holds.
  const rate = 48000;
  const reference = synth('noise', rate, 4, 2);
  // One loud click puts the ceiling high, so that the peak step leaves the bursts alone and only the level matters.
  const limits = caps(add(reference, synth('clicks', rate, 4, 2, 0.9)), rate);
  const at = 2 * rate;
  // Half the reference, with a burst at 1.4 times it. The quieter part shows how far back and on the guard's gain reaches.
  const burst = (from, to) => reference.map((x) => x.map((v, n) => (n >= from && n < to ? v * 1.4 : v * 0.5)));
  const previous = guard(burst(at - 0.2 * rate, at), rate, { limits }).samples;
  const next = guard(burst(at, at + 0.2 * rate), rate, { limits }).samples;
  const fade = Math.round(FADE * rate);
  const made = crossfade(previous, next, at, rate, limits);
  const whole = guard(joined(previous, next, at, fade), rate, { limits });
  assert.ok(whole.levelGain < 0.9, `the guard of the whole acts (${whole.levelGain})`);
  assertUnderCaps({ samples: made.samples, ...limits }, rate, 'the crossfade');
  assert.ok(largestDifference(made.samples, whole.samples) <= 1e-12, `the stretch round the crossfade gives the numbers of the whole, to rounding: ${largestDifference(made.samples, whole.samples)}`);
  for (let c = 0; c < 2; c++) {
    assert.ok(previous[c].subarray(0, made.from).every((v, n) => v === made.samples[c][n]), 'before the stretch it is the old track');
    assert.ok(next[c].subarray(made.to).every((v, n) => v === made.samples[c][made.to + n]), 'after it the new one');
  }
  // Two ordinary tracks of a profile: the change is under the caps too, and the guard of the whole agrees.
  const profile = profileOf(path.join(ROOT, 'docs/drafts/ketamine-7.json'));
  const one = renderSound(reference, rate, profile, 0.3).samples;
  const two = renderSound(reference, rate, profile, 1).samples;
  for (const place of [0, 1000, rate, 3.99 * rate]) {
    const change = crossfade(one, two, place, rate, limits);
    const plain = guard(joined(one, two, Math.round(place), fade), rate, { limits });
    assert.ok(largestDifference(change.samples, plain.samples) <= 1e-12, `at sample ${place}`);
    assertUnderCaps({ samples: change.samples, ...limits }, rate, `ketamine-7 from 0.3 to 1 at sample ${place}`);
  }
});

test('levelling (AU-16): the page\'s gain is the Python\'s within 1e-9 on the same samples at the same rate, and so are the levelled samples', () => {
  const dB = (x) => 10 ** (x / 20);
  for (const rate of [44100, 48000, 300]) {
    for (const channels of [1, 2]) {
      const noise = synth('noise', rate, 3, channels);
      const sweep = synth('sweep', rate, 3, channels);
      const half = noise.map((x) => x.map((v, n) => (n < x.length / 2 ? v * dB(-23) : 0)));
      const withPeak = (sound, peak) => sound.map((x, c) => { const y = x.slice(); if (c === 0) y[Math.floor(y.length / 3)] = peak; return y; });
      const broken = scale(noise, dB(-30)).map((x) => x.slice());
      broken[0][7] = NaN;
      broken[channels - 1][1000] = Infinity;
      const cases = [
        ['noise near -45 dB with a peak at -30 dB', withPeak(scale(noise, dB(-28)), dB(-30))],
        ['noise near -60 dB with a peak at -40 dB', withPeak(scale(noise, dB(-43)), dB(-40))],
        ['a sweep with its peak at -1 dB', withPeak(scale(sweep, dB(-30)), dB(-1))],
        ['loud noise', noise],
        ['noise silent for half its length', half],
        ['samples that are no number', broken],
        ['a clip shorter than a block', scale(noise, dB(-30)).map((x) => x.slice(0, Math.floor(rate / 10)))],
        ['silence', synth('silence', rate, 1, channels)],
      ];
      for (const [what, sound] of cases) {
        const theirs = answer(uv([SCRIPT, 'level', fileOf(sound), rate, channels], { encoding: 'buffer' }), channels);
        const mine = level(sound, rate);
        const where = `${what} at ${rate}, ${channels} channels`;
        assert.ok(Math.abs(mine.gain - theirs.gain) <= 1e-9 * theirs.gain, `${where}: the gain ${mine.gain} against the Python's ${theirs.gain}`);
        assert.equal(levelGain(sound, rate), mine.gain);
        assert.equal(mine.samples === sound, theirs.same, `${where}: the very sound comes back where the gain is 1, on both sides`);
        let worst = 0;
        mine.samples.forEach((x, c) => x.forEach((v, n) => { if (Number.isFinite(v)) worst = Math.max(worst, Math.abs(v - theirs.samples[c][n])); }));
        assert.ok(worst <= 1e-12, `${where}: the levelled samples are ${worst} from the Python's`);
        if (what.startsWith('noise near -45')) console.log(`# levelling at ${rate}, ${channels} channels: gain ${mine.gain} against the Python's ${theirs.gain} (${Math.abs(mine.gain - theirs.gain).toExponential(1)} apart)`);
      }
    }
  }
});
