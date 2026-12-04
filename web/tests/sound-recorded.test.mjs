// AU-12: the recorded voices in the page, held to the Python with no browser. The page's `renderSound` is given the four
// readings as the Python reads them (web/tests/sound_values.py, `recordings`), and its track is held to the Python's
// `render_sound` of the same input within the tolerance the other sound tests use (1e-6), for a whisper-heavy and a
// murmur-heavy setting, under the caps. The same readings as a browser decodes them are held to the Python's in
// sound-recorded-page.test.mjs. Nobody listens to anything here.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, WEB, uv, tempFolder } from './support.mjs';
import { parseProfile, soundParamInPage } from '../lib/profile.js';
import { windowLevels, channelLevels } from '../lib/sound/guard.js';
import { soundToWrite } from '../lib/save-video.js';
import { renderSound, useRecordings } from '../lib/sound/render.js';
import { RECORDINGS, FILE_RATE } from '../lib/sound/auditory-hallucination.js';
import { usesRecorded, wholeSteps } from '../lib/sound/voices.js';
import { pythonTrack, largestDifference } from './soundtools.mjs';

const folder = tempFolder('sound-recorded');
after(() => fs.rmSync(folder, { recursive: true, force: true }));

const EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'effects.json'), 'utf8'));
const SOUND_EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'sound-effects.json'), 'utf8'));

function channelsOf(bytes, channels) {
  const all = new Float64Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const size = all.length / channels;
  return Array.from({ length: channels }, (_, c) => Float64Array.from({ length: size }, (_, n) => all[n * channels + c]));
}

const synth = (name, rate, seconds, channels) => channelsOf(uv(['web/tests/sound_values.py', 'synth', name, rate, seconds, channels], { encoding: 'buffer' }), channels);

/** The four readings as the Python reads them, in the order of `RECORDINGS`. */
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

function profileOf(data) {
  return parseProfile(data, EFFECTS, () => true, null, SOUND_EFFECTS);
}

/** A profile of the voices alone with `params`, over the all-on defaults of these tests: six voices that talk all the time. */
function voicesProfile(name, params) {
  return {
    format: 1,
    name,
    class: 'test',
    about: 'A profile for the tests: the recorded voices. It stands for no substance and its figures mean nothing.',
    effects: [],
    sound: [
      {
        effect: 'auditory-hallucination',
        standing: 'guessed',
        source: 'Chosen to exercise the page.',
        params: {
          amount: [[0, 0], [1, 0.9]],
          voices: [[0, 6], [1, 6]],
          talk: [[0, 1], [1, 1]],
          near: [[0, 0.3], [1, 0.3]],
          spread: [[0, 0.7], [1, 0.7]],
          recorded: [[0, 1], [1, 1]],
          vary: [[0, 0.4], [1, 0.4]],
          deep: [[0, 7], [1, 7]],
          ...params,
        },
      },
    ],
  };
}

function assertUnderCaps(result, rate, what) {
  const slack = 1 + 1e-12;
  const both = Math.max(...windowLevels(result.samples, rate));
  assert.ok(both <= result.cap * slack, `${what}: a window of ${both} is over the cap ${result.cap}`);
  const single = Math.max(...channelLevels(result.samples, rate).map((levels) => Math.max(...levels)));
  assert.ok(single <= result.channelCap * slack, `${what}: a channel's window of ${single} is over the channel cap ${result.channelCap}`);
  const peak = Math.max(...result.samples.map((x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0)));
  assert.ok(peak <= result.ceiling * slack, `${what}: a sample of ${peak} is over the ceiling ${result.ceiling}`);
}

const SETTINGS = [
  { name: 'whisper-heavy', params: { whisper: [[0, 1], [1, 1]] } },
  { name: 'murmur-heavy', params: { whisper: [[0, 0], [1, 0]] } },
  { name: 'mixed', params: { whisper: [[0, 0.5], [1, 0.5]] } },
];

test('the recorded voices through the page are the Python\'s render_sound within 1e-6 with the Python\'s seed, whispers and murmurs, under the caps (AU-12)', () => {
  // Noise over two channels at 48000 and a quiet-room silence over one channel at 44100: the page's rates differ from the readings' 24000.
  const sounds = [
    { name: 'noise', rate: 48000, seconds: 7, channels: 2 },
    { name: 'silence', rate: 44100, seconds: 6, channels: 1 },
  ];
  let compared = 0;
  for (const { name, rate, seconds, channels } of sounds) {
    const sound = synth(name, rate, seconds, channels);
    for (const { name: kind, params } of SETTINGS) {
      const file = path.join(folder, `${kind}.json`);
      fs.writeFileSync(file, JSON.stringify(voicesProfile(kind, params)));
      const profile = profileOf(voicesProfile(kind, params));
      const what = `${name} at ${rate} through the ${kind} setting`;
      const theirs = pythonTrack(folder, sound, rate, file, 1);
      const mine = renderSound(sound, rate, profile, 1, { seeds: theirs.head.seeds, recordings: readings });
      const worst = largestDifference(mine.samples, theirs.channels);
      assert.ok(worst <= 1e-6, `${what}: the page is ${worst} from the Python`);
      assert.ok(Math.abs(mine.levelGain - theirs.head.level_gain) <= 1e-9 && Math.abs(mine.peakGain - theirs.head.peak_gain) <= 1e-9, `${what}: gains`);
      assertUnderCaps(mine, rate, what);
      // The recorded phrases are heard: the same profile with every phrase made in code is another sound.
      const coded = renderSound(sound, rate, profileOf(voicesProfile(kind, { ...params, recorded: [[0, 0], [1, 0]] })), 1, { seeds: theirs.head.seeds, recordings: readings });
      assert.ok(largestDifference(mine.samples, coded.samples) > 1e-3, `${what}: the readings are used`);
      compared += 1;
    }
  }
  assert.equal(compared, 2 * 3);
});

test('the draft dph-datura-14 (recorded voices, vary 0.4, deep 7) through the page is the Python\'s render_sound within 1e-6, under the caps, and the input at intensity 0', () => {
  const file = path.join(ROOT, 'docs/drafts/dph-datura-14.json');
  const profile = profileOf(JSON.parse(fs.readFileSync(file, 'utf8')));
  const rate = 44100;
  const sound = synth('noise', rate, 12, 2);
  for (const [intensity, rise] of [[0, 0], [0.8, 0], [1, 0]]) {
    const theirs = pythonTrack(folder, sound, rate, file, intensity);
    const mine = renderSound(sound, rate, profile, intensity, { rise, seeds: theirs.head.seeds, recordings: readings });
    if (intensity === 0) {
      assert.equal(mine.changed, false);
      assert.equal(mine.samples, sound, 'intensity 0 is the very input');
      continue;
    }
    const worst = largestDifference(mine.samples, theirs.channels);
    assert.ok(worst <= 1e-6, `at ${intensity}: the page is ${worst} from the Python`);
    assertUnderCaps(mine, rate, `dph-datura-14 at ${intensity}`);
  }
});

test('with no readings a phrase that would be recorded is left out, never made in code in its place (the owner\'s word of 2026-12-04), and nothing is refused', () => {
  const rate = 44100;
  const sound = synth('noise', rate, 6, 2);
  const set = { seeds: [4321] };
  // Every phrase recorded: with no readings no voice is heard, and the track is the one with the voices at nothing.
  const none = renderSound(sound, rate, profileOf(voicesProfile('fallback', {})), 1, { ...set, recordings: null });
  const silent = renderSound(sound, rate, profileOf(voicesProfile('fallback', { amount: [[0, 0], [1, 0]] })), 1, { ...set, recordings: readings });
  assert.equal(largestDifference(none.samples, silent.samples), 0, 'the same samples as the voices at an amount of 0');
  const zero = renderSound(sound, rate, profileOf(voicesProfile('fallback', { recorded: [[0, 0], [1, 0]] })), 1, { ...set, recordings: readings });
  assert.ok(largestDifference(none.samples, zero.samples) > 1e-3, 'and not the voices made in code');
  const had = renderSound(sound, rate, profileOf(voicesProfile('fallback', {})), 1, { ...set, recordings: readings });
  assert.ok(largestDifference(none.samples, had.samples) > 1e-3, 'and not what the readings make');
  // Half the phrases recorded: with no readings those are left out, and the ones made in code by the profile's own choice stay.
  const half = { recorded: [[0, 0.5], [1, 0.5]] };
  const mixed = renderSound(sound, rate, profileOf(voicesProfile('fallback', half)), 1, { ...set, recordings: null });
  assert.ok(largestDifference(mixed.samples, silent.samples) > 1e-3, 'the phrases the profile makes in code are heard');
  assert.ok(largestDifference(mixed.samples, zero.samples) > 1e-3, 'and the ones that would be recorded are not made in code');
  // What the worker holds is used by default (`useRecordings`), and let go of again.
  useRecordings(readings);
  try {
    assert.equal(largestDifference(renderSound(sound, rate, profileOf(voicesProfile('fallback', {})), 1, set).samples, had.samples), 0, 'the worker\'s readings are the default');
  } finally {
    useRecordings(null);
  }
});

test('the sound a saved video is given holds the recorded voices when the save hands it the readings, and no voice when it has none (until 2026-12-04 the save handed none, and the voices were made in code)', () => {
  const rate = 48000;
  const planes = synth('noise', rate, 6, 2).map((x) => Float32Array.from(x));
  const buffer = { numberOfChannels: 2, sampleRate: rate, length: planes[0].length, getChannelData: (c) => planes[c] };
  const change = { profile: profileOf(voicesProfile('saved', {})), intensity: 1, on: true, level: false };
  const withReadings = soundToWrite(buffer, planes[0].length, change, readings);
  assert.equal(withReadings.changed, 'changed');
  const page = renderSound(planes.map((x) => Float64Array.from(x)), rate, change.profile, 1, { recordings: readings });
  const scale = withReadings.planes[0].reduce((a, v) => Math.max(a, Math.abs(v)), 0) / page.samples[0].reduce((a, v) => Math.max(a, Math.abs(v)), 0);
  assert.ok(scale > 0.9 && scale <= 1, `the saved sound is the page's, a little down (${scale})`);
  const scaled = page.samples.map((x) => Float32Array.from(x, (v) => v * scale));
  assert.ok(largestDifference(withReadings.planes, scaled) < 1e-5, 'the samples are the page\'s track with its recorded voices');
  const without = soundToWrite(buffer, planes[0].length, change, null);
  const own = planes.map((x) => Float32Array.from(x, (v) => v * (without.changed === 'changed' ? scale : 1)));
  assert.ok(largestDifference(without.planes, own) < 1e-5, 'with no readings no voice is in it: the clip\'s own sound');
  assert.ok(largestDifference(withReadings.planes, without.planes) > 1e-3, 'and with them the voices are');
});

test('`recorded` is no longer refused, and has a slider like any sound parameter; vary and deep are there too', () => {
  const withRecorded = (recorded) => voicesProfile('accepted', { recorded });
  for (const recorded of [[[0, 0], [1, 0.5]], { curve: [[0, 0], [1, 0]], waves: [{ period: 4, depth: [[0, 0], [1, 0.2]] }] }]) {
    assert.equal(profileOf(withRecorded(recorded)).sound.length, 1, JSON.stringify(recorded));
  }
  for (const name of ['recorded', 'vary', 'deep']) assert.ok(soundParamInPage('auditory-hallucination', name), `a slider for ${name}`);
  const entry = SOUND_EFFECTS.find((e) => e.name === 'auditory-hallucination');
  const byName = Object.fromEntries(entry.params.map((p) => [p.name, p]));
  assert.deepEqual([byName.vary.low, byName.vary.high, byName.vary.default], [0, 1, 0]);
  assert.deepEqual([byName.deep.low, byName.deep.high, byName.deep.default], [0, 12, 5]);
});

test('the page reads the readings only for a profile that sets `recorded` above 0 at some intensity, or a slider that does', () => {
  const off = profileOf(voicesProfile('off', { recorded: [[0, 0], [1, 0]] }));
  const unset = profileOf((() => { const d = voicesProfile('unset', {}); delete d.sound[0].params.recorded; return d; })());
  const curve = profileOf(voicesProfile('curve', { recorded: [[0, 0], [0.5, 0], [1, 0.2]] }));
  const wave = profileOf(voicesProfile('wave', { recorded: { curve: [[0, 0], [1, 0]], waves: [{ period: 4, depth: [[0, 0], [1, 0.2]] }] } }));
  assert.equal(usesRecorded(off, [{}]), false);
  assert.equal(usesRecorded(unset, [{}]), false);
  assert.equal(usesRecorded(curve, [{}]), true);
  assert.equal(usesRecorded(wave, [{}]), true);
  assert.equal(usesRecorded(off, [{ recorded: 0.4 }]), true, 'a slider set above 0');
  assert.equal(usesRecorded(curve, [{ recorded: 0 }]), false, 'a slider held at 0');
  assert.equal(usesRecorded(profileOf({ ...voicesProfile('none', {}), sound: [] }), []), false);
  assert.equal(RECORDINGS.length, 4);
});

test('`wholeSteps` gives back the whole numbers over 32768 of a 16-bit reading, from either division a decoder makes', () => {
  // Every kind of sample, up to the largest: the near-full-scale ones are the ones a division by 32767 puts on a neighbour.
  const whole = Int16Array.from({ length: 4000 }, (_, i) => (i === 0 ? 32767 : i === 1 ? -32768 : i === 2 ? 32766 : i === 3 ? 0 : ((i * 7919) % 65536) - 32768));
  const exact = Float32Array.from(whole, (k) => k / 32768);
  const symmetric = Float32Array.from(whole, (k) => k / 32768);
  const asymmetric = Float32Array.from(whole, (k) => (k < 0 ? k / 32768 : k / 32767));
  assert.deepEqual(wholeSteps(symmetric), exact, 'divided by 32768');
  assert.deepEqual(wholeSteps(asymmetric), exact, 'divided as Chrome divides');
  assert.notDeepEqual(asymmetric, exact, 'and the two do differ before');
});
