// AU-17: `auditory-enhancement`, `orbit` and `pulse` in the page (web/lib/sound/auditory-enhancement.js, orbit.js and
// pulse.js), held to the Python with no browser. The test sounds are made by sensorium/sound/synth.py and handed to both
// sides as the same 64-bit numbers (web/tests/sound_values.py). `orbit` makes a mono sound two-channel, so the paths that
// take a track after it are checked here too: the crossfade (compose.js) and the samples a saved video is made from
// (save-video.js, `soundToWrite`). The browser's player is checked in sound-orbit-page.test.mjs. Nobody listens to anything.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, WEB, uv, tempFolder } from './support.mjs';
import { parseProfile } from '../lib/profile.js';
import { caps, guard, windowLevels, channelLevels } from '../lib/sound/guard.js';
import { renderSound, changesSound, MODULES } from '../lib/sound/render.js';
import { crossfade, joined, widened, FADE } from '../lib/sound/compose.js';
import { soundToWrite } from '../lib/save-video.js';
import { pythonTrack, largestDifference } from './soundtools.mjs';

const folder = tempFolder('sound-enhancement-orbit-pulse');
after(() => fs.rmSync(folder, { recursive: true, force: true }));

const SCRIPT = 'web/tests/sound_values.py';
const EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'effects.json'), 'utf8'));
const SOUND_EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'sound-effects.json'), 'utf8'));
const PROFILES = ['enhancement', 'orbit', 'pulse'].map((name) => path.join(ROOT, 'tests/profiles', `${name}.json`));

function channelsOf(bytes, channels) {
  const all = new Float64Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const size = all.length / channels;
  return Array.from({ length: channels }, (_, c) => Float64Array.from({ length: size }, (_, n) => all[n * channels + c]));
}

const synth = (name, rate, seconds, channels) => channelsOf(uv([SCRIPT, 'synth', name, rate, seconds, channels], { encoding: 'buffer' }), channels);
const profileOf = (data) => parseProfile(data, EFFECTS, () => true, null, SOUND_EFFECTS);
const fileProfile = (file) => profileOf(JSON.parse(fs.readFileSync(file, 'utf8')));

function assertUnderCaps(result, rate, what) {
  const slack = 1 + 1e-12;
  const both = Math.max(...windowLevels(result.samples, rate));
  assert.ok(both <= result.cap * slack, `${what}: a window of ${both} is over the cap ${result.cap}`);
  const single = Math.max(...channelLevels(result.samples, rate).map((levels) => Math.max(...levels)));
  assert.ok(single <= result.channelCap * slack, `${what}: a channel's window of ${single} is over the channel cap ${result.channelCap}`);
  const peak = Math.max(...result.samples.map((x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0)));
  assert.ok(peak <= result.ceiling * slack, `${what}: a sample of ${peak} is over the ceiling ${result.ceiling}`);
}

test('the page has the three effects, and sound-effects.json lists them', () => {
  for (const name of ['auditory-enhancement', 'orbit', 'pulse']) {
    assert.ok(MODULES.has(name), name);
    assert.ok(SOUND_EFFECTS.some((e) => e.name === name), name);
  }
});

test('each test profile through the page is the Python\'s render_sound within 1e-6, under the caps, and the input at intensity 0', () => {
  // The sweep at 48000 is 96,000 samples: more than one piece of 65,536. The clicks are mono, which orbit makes two-channel.
  const sounds = [
    { name: 'sweep', rate: 48000, seconds: 2, channels: 2 },
    { name: 'noise', rate: 44100, seconds: 1.7, channels: 2 },
    { name: 'noise', rate: 48000, seconds: 1.3, channels: 1 },
    { name: 'clicks', rate: 44100, seconds: 1.2, channels: 1 },
  ];
  let compared = 0;
  for (const { name, rate, seconds, channels } of sounds) {
    const sound = synth(name, rate, seconds, channels);
    for (const file of PROFILES) {
      const profile = fileProfile(file);
      for (const [intensity, rise] of [[0, 0], [0.5, 0], [1, 0], [1, 1.1]]) {
        const what = `${name} (${channels}) at ${rate} through ${path.basename(file)} at ${intensity}${rise ? `, rising over ${rise} s` : ''}`;
        const mine = renderSound(sound, rate, profile, intensity, { rise });
        const theirs = pythonTrack(folder, sound, rate, file, intensity, 'input', rise);
        assert.equal(mine.changed, theirs.head.changed, `${what}: changed`);
        assert.equal(mine.changed, changesSound(profile, intensity, sound[0].length / rate, { rise }), `${what}: changesSound`);
        if (!mine.changed) {
          assert.equal(mine.samples, sound, `${what}: the very array it was given`);
          assert.equal(intensity, 0, `${what}: only intensity 0 leaves these profiles' sound as it is`);
          continue;
        }
        const expected = path.basename(file) === 'orbit.json' ? 2 : channels;
        assert.equal(mine.samples.length, expected, `${what}: channels`);
        const worst = largestDifference(mine.samples, theirs.channels);
        assert.ok(worst <= 1e-6, `${what}: the page is ${worst} from the Python`);
        assert.ok(Math.abs(mine.levelGain - theirs.head.level_gain) <= 1e-9 && Math.abs(mine.peakGain - theirs.head.peak_gain) <= 1e-9, `${what}: gains`);
        assertUnderCaps(mine, rate, what);
        compared += 1;
      }
    }
  }
  assert.equal(compared, 4 * 3 * 3);
});

test('a crossfade from a mono track to a two-channel one copies the mono to both ears, is the guard of the whole, and is under the caps', () => {
  const rate = 48000;
  const mono = synth('noise', rate, 3, 1);
  const limits = caps(mono, rate);
  const orbit = renderSound(mono, rate, fileProfile(PROFILES[1]), 1).samples;
  assert.equal(orbit.length, 2);
  const at = 1.5 * rate;
  const made = crossfade(mono, orbit, at, rate, limits);
  assert.equal(made.samples.length, 2, 'two channels come out');
  for (let c = 0; c < 2; c++) {
    assert.ok(mono[0].subarray(0, made.from).every((v, n) => v === made.samples[c][n]), 'before the stretch each ear is the mono track');
    assert.ok(orbit[c].subarray(made.to).every((v, n) => v === made.samples[c][made.to + n]), 'after it the new track');
  }
  const whole = guard(joined(widened(mono, 2), orbit, at, Math.round(FADE * rate)), rate, { limits });
  assert.ok(largestDifference(made.samples, whole.samples) <= 1e-12, 'the stretch gives the numbers of the guard of the whole');
  assertUnderCaps({ samples: made.samples, ...limits }, rate, 'mono to orbit');
  // And back: from the two-channel track to the mono input (the tick box off).
  const back = crossfade(orbit, mono, at, rate, limits);
  assert.equal(back.samples.length, 2);
  assertUnderCaps({ samples: back.samples, ...limits }, rate, 'orbit to mono');
  assert.throws(() => widened([mono[0], mono[0], mono[0]], 2), /cannot be made 2/);
});

test('a saved video of a mono clip through orbit is given two planes to write, and one without it', () => {
  const rate = 48000;
  const [plane] = synth('noise', rate, 2, 1).map((x) => Float32Array.from(x));
  const buffer = { numberOfChannels: 1, sampleRate: rate, length: plane.length, getChannelData: () => plane };
  const orbit = fileProfile(PROFILES[1]);
  const changed = soundToWrite(buffer, plane.length, { profile: orbit, intensity: 1, on: true, level: false });
  assert.equal(changed.changed, 'changed');
  assert.equal(changed.planes.length, 2, 'orbit makes the saved sound two-channel');
  assert.ok(changed.planes.every((x) => x instanceof Float32Array && x.length === plane.length));
  const off = soundToWrite(buffer, plane.length, { profile: orbit, intensity: 1, on: false, level: false });
  assert.equal(off.planes.length, 1, 'with the sound box off it stays mono');
  const pulse = soundToWrite(buffer, plane.length, { profile: fileProfile(PROFILES[2]), intensity: 1, on: true, level: false });
  assert.equal(pulse.planes.length, 1, 'pulse keeps one channel');
});

test('the pulse quickening from 1 to 20 a second through the page never steps more than its smooth path allows', () => {
  const rate = 48000;
  const size = 3 * rate;
  const steady = [new Float64Array(size).fill(0.5)];
  const quickening = profileOf({
    format: 1, name: 'quickening', class: 'test', about: 'For a test.', effects: [],
    sound: [{ effect: 'pulse', standing: 'guessed', source: 'For a test.', params: { pulse: [[0, 0], [1, 1]], pace: [[0, 1], [1, 20]] } }],
  });
  // The rise takes the intensity, and so the pace, from 1 to 20 a second over the clip.
  const made = renderSound(steady, rate, quickening, 1, { rise: 3 }).samples[0];
  let worst = 0;
  for (let n = 1; n < size; n++) worst = Math.max(worst, Math.abs(made[n] - made[n - 1]) / 0.5);
  assert.ok(worst <= (Math.PI * 20) / rate * (1 + 1e-6), `a step of ${worst}`);
});
