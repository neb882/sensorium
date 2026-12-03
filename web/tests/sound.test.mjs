// WB-28, step 1: the page's sound modules (web/lib/sound/) held to the Python, with no browser. The test sounds are
// made by sensorium/sound/synth.py and handed to both sides as the same 64-bit numbers (web/tests/sound_values.py).
// Nobody listens to anything here.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, WEB, uv, tempFolder } from './support.mjs';
import { parseProfile } from '../lib/profile.js';
import { caps, guard, windowLevels, channelLevels } from '../lib/sound/guard.js';
import { renderSound, changesSound } from '../lib/sound/render.js';
import { crossfade, joined, FADE } from '../lib/sound/compose.js';
import { defaultSeed } from '../lib/seed.js';
import { room, LEVEL as ROOM_LEVEL } from '../lib/sound/room.js';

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
  return answer(uv([SCRIPT, 'render', fileOf(sound), rate, sound.length, profileFile, intensity, rise], { encoding: 'buffer' }), sound.length);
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
  assert.equal(compared, 3 * 4 * 3);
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
        recorded: [[0, 0], [1, 0]], // set, at 0: every phrase made in code, as the page makes them
      },
    },
  ],
};

test('the voices through the page are the Python\'s render_sound within 1e-6 with the Python\'s seed, under the caps', () => {
  const voicesFile = path.join(folder, 'sound-voices.json');
  fs.writeFileSync(voicesFile, JSON.stringify(VOICES));
  const profiles = [path.join(ROOT, 'docs/drafts/dph-datura-8.json'), voicesFile];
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
        const mine = renderSound(sound, rate, profile, intensity, { rise, seeds: theirs.seeds });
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

// AU-10 part 2: the knocks and the heartbeat. Each profile is long enough for a run of knocks or steps and for beats to fall
// inside it with the Python's seeds (events at 0.49, 4.49 and 8.49 seconds for knocks.json; at 12.4 seconds at intensity 0.5
// and at 8.27 and 14.98 seconds at 1 for the draft's knocks, a run of knocks and a run of steps; a beat about a second).
const KNOCK_PROFILES = [
  { file: 'tests/profiles/knocks.json', seconds: 10 },
  { file: 'tests/profiles/heartbeat.json', seconds: 10 },
  { file: 'docs/drafts/dph-datura-30.json', seconds: 16 },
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
        const mine = renderSound(sound, rate, profile, intensity, { seeds: theirs.seeds });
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

test('the draft\'s knocks and its heartbeat are each heard: the page without either entry differs, in the stretch where they fall', () => {
  const file = path.join(ROOT, 'docs/drafts/dph-datura-30.json');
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

test('a profile that sets `recorded` above 0 is refused with words, and one that holds it at 0 is taken (AU-08)', () => {
  const withRecorded = (recorded) => {
    const data = structuredClone(VOICES);
    data.sound[0].params.recorded = recorded;
    return data;
  };
  const refused = [
    [[0, 0], [1, 0.5]],
    [[0, 0], [0.5, 0.2], [1, 0]],
    { curve: [[0, 0], [1, 0]], waves: [{ period: 4, depth: [[0, 0], [1, 0.2]] }] },
  ];
  for (const recorded of refused) {
    assert.throws(
      () => parseProfile(withRecorded(recorded), EFFECTS, () => true, null, SOUND_EFFECTS),
      (error) => error.message.includes("sound[0] (auditory-hallucination).recorded: the page does not play recorded voices yet, so it cannot play this profile's sound"),
      JSON.stringify(recorded),
    );
  }
  for (const recorded of [[[0, 0], [1, 0]], { curve: [[0, 0], [1, 0]], waves: [{ period: 4, depth: [[0, 0], [1, 0]] }] }]) {
    assert.equal(parseProfile(withRecorded(recorded), EFFECTS, () => true, null, SOUND_EFFECTS).sound.length, 1, JSON.stringify(recorded));
  }
});

test('the voices are the same for the same seed and differ for another, and the page seeds them as it seeds a picture effect', () => {
  const rate = 44100;
  const sound = synth('noise', rate, 5, 2);
  const profile = profileOf(path.join(ROOT, 'docs/drafts/dph-datura-8.json'));
  const once = renderSound(sound, rate, profile, 1);
  assert.equal(largestDifference(once.samples, renderSound(sound, rate, profile, 1).samples), 0, 'the same samples twice');
  const given = renderSound(sound, rate, profile, 1, { seeds: [0, defaultSeed(1, 'auditory-hallucination')] });
  assert.equal(largestDifference(once.samples, given.samples), 0, 'with no seed given, the seed is defaultSeed(place, name)');
  assert.ok(largestDifference(once.samples, renderSound(sound, rate, profile, 1, { seeds: [0, 12345] }).samples) > 1e-3, 'another seed, other voices');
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
    for (const file of ['docs/drafts/ketamine-8.json', 'docs/drafts/dph-datura-10.json', 'docs/drafts/lsd-12.json']) {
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
