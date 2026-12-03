// FX-35: the features of a clip's sound that a picture parameter can follow (web/lib/sound/features.js), held to the
// Python's (sensorium/sound/features.py) within 1e-9, and the values of a profile that hears them, read at many times, held
// to `EffectUse.values` with the Python's features at the same times. No browser: the modules run in Node, and the test
// sounds are made by sensorium/sound/synth.py and handed to both sides as the same 64-bit numbers. Nobody listens.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, WEB, uv, tempFolder } from './support.mjs';
import { parseProfile, profileValues } from '../lib/profile.js';
import { hearing, heardAt, FEATURES } from '../lib/sound/features.js';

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
  assert.deepEqual(heardAt(null, 1.0), { level: 0, onset: 0, low: 0, high: 0 });
  const values = profileValues(profile, 0.8, {}, 1.0, null, heardAt(null, 1.0));
  assert.ok(Math.abs(values[0].vividness - 0.4) < 1e-12);
});
