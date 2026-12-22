// AU-12: the recorded voices in the page, held to the Python with no browser. The page's `renderSound` is given the four
// readings as the Python reads them (web/tests/sound_values.py, `recordings`), and its track is held to the Python's
// `render_sound` of the same input within the tolerance the other sound tests use (1e-6), for a whisper-heavy and a
// murmur-heavy setting, under the caps. The same readings as a browser decodes them are held to the Python's in
// sound-recorded-page.test.mjs. Since AU-18 (2026-12-04) every phrase is cut from the readings: no voice is made in code, and
// a profile that names `recorded`, the parameter that chose between the two, is refused. Nobody listens to anything here.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken to prove it:
// the grain's place moved by one sample, the grain's length drawn the other way up, `deep` held at 5, `vary` ignored
// and the whisper's frame hop one sample longer each fail the held-to-the-Python test; `usesRecorded` always true
// fails the tests of when the readings are asked for. AU-18: the guard's work thrown away in `render.js`, the off
// check taken out, and the voices' seed moved at random each fail it.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, WEB, uv, tempFolder } from './support.mjs';
import { parseProfile, soundParamInPage, ProfileError } from '../lib/profile.js';
import { windowLevels, channelLevels } from '../lib/sound/guard.js';
import { soundToWrite, recordingsFor } from '../lib/save-video.js';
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
      // The phrases are heard: with no readings, every phrase is left out and the track is another sound.
      const none = renderSound(sound, rate, profile, 1, { seeds: theirs.head.seeds, recordings: null });
      assert.ok(largestDifference(mine.samples, none.samples) > 1e-3, `${what}: the readings are used`);
      compared += 1;
    }
  }
  assert.equal(compared, 2 * 3);
});

test('the draft deliriants-14 (recorded voices, vary 0.4, deep 7) through the page is the Python\'s render_sound within 1e-6, under the caps, and the input at intensity 0', () => {
  const file = path.join(ROOT, 'docs/drafts/deliriants-14.json');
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
    assertUnderCaps(mine, rate, `deliriants-14 at ${intensity}`);
  }
});

test('after a muffling the voices are set against the input: the same voices over a room taken 14 dB down and one taken less far down (AU-19, the owner\'s word of 2026-12-04)', () => {
  // `auditory-suppression` turns the room down, then the voices at a small amount, so that the guard turns nothing down.
  // Until AU-19 the voices took their level from the sound as it reached them, and were quieter over the quieter room.
  const rate = 48000;
  const sound = synth('noise', rate, 8, 2);
  const voices = voicesProfile('voices', { amount: [[0, 0], [1, 0.05]] }).sound[0];
  const ducking = (quieting) => ({ effect: 'auditory-suppression', standing: 'guessed', source: 'Chosen to exercise the page.', params: { quieting: [[0, 0], [1, quieting]] } });
  const of = (list) => profileOf({ ...voicesProfile('ducked-then-voices', {}), sound: list });
  const level = (channels) => Math.sqrt(channels.reduce((a, x) => a + x.reduce((b, v) => b + v * v, 0), 0) / (channels.length * channels[0].length));
  const down = (channels) => 20 * Math.log10(level(sound) / level(channels));
  const over = (a, b) => a.map((x, c) => x.map((v, n) => v - b[c][n]));
  const heard = [0.8, 0.4].map((quieting) => {
    const ducked = renderSound(sound, rate, of([ducking(quieting)]), 1, { seeds: [3], recordings: readings });
    const both = renderSound(sound, rate, of([ducking(quieting), voices]), 1, { seeds: [3, 7], recordings: readings });
    for (const result of [ducked, both]) assert.deepEqual([result.levelGain, result.peakGain], [1, 1], 'the guard turns nothing down');
    return { room: down(ducked.samples), voices: over(both.samples, ducked.samples) };
  });
  assert.ok(Math.abs(heard[0].room - 14) <= 0.5 && heard[0].room - heard[1].room > 6, `the rooms are ${heard[0].room} and ${heard[1].room} dB down`);
  // Six voices that talk all the time at `amount` 0.05: about 26 dB under the input, not under the muffled room.
  assert.ok(Math.abs(down(heard[0].voices) - 26) <= 3, `the voices are ${down(heard[0].voices)} dB under the input`);
  const worst = largestDifference(heard[0].voices, heard[1].voices);
  assert.ok(worst <= 1e-12, `the voices over the two rooms are ${worst} apart`);
});

test('with no readings every phrase is left out, none is made in code in its place (the owner\'s word of 2026-12-04), and nothing is refused', () => {
  const rate = 44100;
  const sound = synth('noise', rate, 6, 2);
  const set = { seeds: [4321] };
  // With no readings no voice is heard, and the track is the one with the voices at nothing: the clip's own sound.
  const none = renderSound(sound, rate, profileOf(voicesProfile('fallback', {})), 1, { ...set, recordings: null });
  const silent = renderSound(sound, rate, profileOf(voicesProfile('fallback', { amount: [[0, 0], [1, 0]] })), 1, { ...set, recordings: readings });
  assert.equal(silent.changed, false, 'the voices at an amount of 0 change nothing');
  assert.ok(largestDifference(none.samples, sound) < 1e-9, `the clip's own sound (${largestDifference(none.samples, sound)} from it)`);
  const had = renderSound(sound, rate, profileOf(voicesProfile('fallback', {})), 1, { ...set, recordings: readings });
  assert.ok(largestDifference(none.samples, had.samples) > 1e-3, 'and not what the readings make');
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

test('whatever writes the page\'s sound to a file is handed the readings by `recordingsFor`: read only for a profile whose voices can be heard, none when they cannot be read, and tools/page_clip.mjs asks it (its clips had no voices on 2026-12-04)', async () => {
  let asked = 0;
  const read = async () => { asked += 1; return readings.map((x) => Float32Array.from(x)); };
  const voiced = { profile: profileOf(voicesProfile('saved', {})), intensity: 1, on: true };
  const got = await recordingsFor(voiced, read);
  assert.equal(asked, 1);
  assert.equal(got.length, readings.length);
  assert.ok(got.every((x, i) => x instanceof Float64Array && x.length === readings[i].length && x[1000] === Math.fround(readings[i][1000])));
  // The sound not changed, or a profile with no voice to hear: nothing is read.
  assert.equal(await recordingsFor({ ...voiced, on: false }, read), null);
  assert.equal(await recordingsFor({ ...voiced, profile: profileOf(voicesProfile('silent', { amount: [[0, 0], [1, 0]] })) }, read), null);
  assert.equal(await recordingsFor(null, read), null);
  assert.equal(asked, 1);
  // Readings that cannot be read: none, and nothing is thrown (the voices are left out).
  assert.equal(await recordingsFor(voiced, async () => { throw new Error('offline'); }), null);
  // The clip tool takes its file's sound from `soundToWrite` itself, so it has to hand it the readings too.
  const tool = fs.readFileSync(path.join(ROOT, 'tools/page_clip.mjs'), 'utf8');
  assert.match(tool, /const recordings = await recordingsFor\(sound\);/);
  assert.match(tool, /soundToWrite\(buffer, length, sound, recordings\)/);
  assert.doesNotMatch(tool, /soundToWrite\(buffer, length, sound\)/);
});

test('a profile that names `recorded` is refused as any unknown parameter is, for the voices and the misheard phrases (AU-18); vary and deep have sliders', () => {
  for (const effect of ['auditory-hallucination', 'auditory-misinterpretation']) {
    for (const recorded of [[[0, 1], [1, 1]], [[0, 0], [1, 0]], { curve: [[0, 0], [1, 0]], waves: [{ period: 4, depth: [[0, 0], [1, 0.2]] }] }]) {
      for (const name of ['recorded', 'unheard-of']) {
        const data = voicesProfile('refused', {});
        data.sound[0] = { effect, standing: 'guessed', source: 'x', params: { amount: [[0, 0], [1, 1]], [name]: recorded } };
        assert.throws(() => profileOf(data), (error) => error instanceof ProfileError && error.message.includes(`no parameter named '${name}'`), `${effect}, ${name}: ${JSON.stringify(recorded)}`);
      }
    }
    assert.ok(!SOUND_EFFECTS.find((e) => e.name === effect).params.some((p) => p.name === 'recorded'), `${effect} has no recorded`);
  }
  for (const name of ['vary', 'deep']) assert.ok(soundParamInPage('auditory-hallucination', name), `a slider for ${name}`);
  const entry = SOUND_EFFECTS.find((e) => e.name === 'auditory-hallucination');
  const byName = Object.fromEntries(entry.params.map((p) => [p.name, p]));
  assert.deepEqual([byName.vary.low, byName.vary.high, byName.vary.default], [0, 1, 0]);
  assert.deepEqual([byName.deep.low, byName.deep.high, byName.deep.default], [0, 12, 5]);
});

test('the page reads the readings only for a profile whose voices have an amount above 0 at some intensity, or a slider that does (AU-18; it read `recorded` before)', () => {
  const off = profileOf(voicesProfile('off', { amount: [[0, 0], [1, 0]] }));
  const unset = profileOf((() => { const d = voicesProfile('unset', {}); delete d.sound[0].params.amount; return d; })());
  const curve = profileOf(voicesProfile('curve', { amount: [[0, 0], [0.5, 0], [1, 0.2]] }));
  const wave = profileOf(voicesProfile('wave', { amount: { curve: [[0, 0], [1, 0]], waves: [{ period: 4, depth: [[0, 0], [1, 0.2]] }] } }));
  assert.equal(usesRecorded(off, [{}]), false);
  assert.equal(usesRecorded(unset, [{}]), false);
  assert.equal(usesRecorded(curve, [{}]), true);
  assert.equal(usesRecorded(wave, [{}]), true);
  assert.equal(usesRecorded(off, [{ amount: 0.4 }]), true, 'a slider set above 0');
  assert.equal(usesRecorded(curve, [{ amount: 0 }]), false, 'a slider held at 0');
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
