// AU-14: `auditory-misinterpretation` in the page (web/lib/sound/auditory-misinterpretation.js), held to the Python with no
// browser. The carriers are made in code: a steady noise from sensorium/sound/synth.py as the wind, and the test video's
// quiet room (web/lib/sound/room.js), handed to the Python as the same 64-bit numbers. The page's `renderSound` is given the
// four readings as the Python reads them (web/tests/sound_values.py, `recordings`), and its track is held to the Python's
// `render_sound` within the tolerance the other sound tests use (1e-6), under the caps. Every phrase's speech is cut from the
// readings: since AU-18 (2026-12-04) none is made in code. Nobody listens to anything here.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): The page has a module
// for it, asks for the readings for a profile whose `amount` is above 0 somewhere or a slider that sets it above 0
// (and not for one held at 0), gives the same samples for the same seed and others for another, and with no seed
// uses `defaultSeed(place, name)`. Broken to prove it: every band-pass 2 percent wider in the page fails both
// held-to-the-Python tests (0.0016 and 0.00015 from the Python). AU-18: the guard's work thrown away in `render.js`,
// the off check taken out, and the seed moved at random each fail it.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, WEB, uv, tempFolder } from './support.mjs';
import { parseProfile } from '../lib/profile.js';
import { windowLevels, channelLevels } from '../lib/sound/guard.js';
import { renderSound, MODULES } from '../lib/sound/render.js';
import { FILE_RATE } from '../lib/sound/auditory-hallucination.js';
import { schedule } from '../lib/sound/auditory-misinterpretation.js';
import { usesRecorded } from '../lib/sound/voices.js';
import { room } from '../lib/sound/room.js';
import { pythonTrack, largestDifference } from './soundtools.mjs';
import { defaultSeed } from '../lib/seed.js';

const folder = tempFolder('sound-misinterpretation');
after(() => fs.rmSync(folder, { recursive: true, force: true }));

const EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'effects.json'), 'utf8'));
const SOUND_EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'sound-effects.json'), 'utf8'));
const TEST_PROFILE = path.join(ROOT, 'tests/profiles/misinterpretation.json');
const DRAFT = path.join(ROOT, 'docs/drafts/deliriants-17.json');

function channelsOf(bytes, channels) {
  const all = new Float64Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const size = all.length / channels;
  return Array.from({ length: channels }, (_, c) => Float64Array.from({ length: size }, (_, n) => all[n * channels + c]));
}

/** The steady noise of sensorium/sound/synth.py, at 0.05: the wind. */
const wind = (rate, seconds, channels) => channelsOf(uv(['web/tests/sound_values.py', 'synth', 'noise', rate, seconds, channels, 0.05], { encoding: 'buffer' }), channels);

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

/** The largest difference between two sounds over the samples from `from` to `to` seconds. */
function differenceIn(a, b, rate, from, to) {
  let worst = 0;
  a.forEach((x, c) => { for (let n = Math.round(from * rate); n < Math.min(x.length, Math.round(to * rate)); n++) worst = Math.max(worst, Math.abs(x[n] - b[c][n])); });
  return worst;
}

test('the page has the effect, and reads the readings for a profile whose misheard phrases have an amount above 0 (AU-18)', () => {
  assert.ok(MODULES.has('auditory-misinterpretation'));
  assert.ok(SOUND_EFFECTS.some((e) => e.name === 'auditory-misinterpretation'));
  assert.equal(usesRecorded(fileProfile(TEST_PROFILE), [{}]), true, 'the test profile\'s speech is cut from the readings');
  const quiet = JSON.parse(fs.readFileSync(TEST_PROFILE, 'utf8'));
  quiet.sound[0].params.amount = [[0, 0], [1, 0]];
  assert.equal(usesRecorded(profileOf(quiet), [{}]), false, 'held at an amount of 0, no phrase is heard');
  assert.equal(usesRecorded(profileOf(quiet), [{ amount: 0.5 }]), true, 'a slider set above 0');
});

test('the misheard phrases through the page are the Python\'s render_sound within 1e-6 with the Python\'s seed, over the wind and the room, under the caps, and the input at intensity 0', () => {
  const carriers = [
    { what: 'the wind', rate: 48000, sound: wind(48000, 10, 2) },
    { what: 'the room', rate: 44100, sound: room(44100, 10, 2).map((x) => Float64Array.from(x)) },
  ];
  const settings = [{ what: 'from the readings', file: TEST_PROFILE, profile: fileProfile(TEST_PROFILE) }];
  let compared = 0;
  let worstOverall = 0;
  for (const { what: carrier, rate, sound } of carriers) {
    for (const { what: kind, file, profile } of settings) {
      for (const intensity of [0, 0.5, 1]) {
        const what = `${carrier} at ${rate}, ${kind}, at ${intensity}`;
        const theirs = pythonTrack(folder, sound, rate, file, intensity);
        const mine = renderSound(sound, rate, profile, intensity, { seeds: theirs.head.seeds, recordings: readings });
        assert.equal(mine.changed, theirs.head.changed, `${what}: changed`);
        if (intensity === 0) {
          assert.equal(mine.changed, false, `${what}: nothing changes at 0`);
          assert.equal(mine.samples, sound, `${what}: the input itself comes back`);
          continue;
        }
        const worst = largestDifference(mine.samples, theirs.channels);
        worstOverall = Math.max(worstOverall, worst);
        assert.ok(worst <= 1e-6, `${what}: the page is ${worst} from the Python`);
        assert.ok(Math.abs(mine.levelGain - theirs.head.level_gain) <= 1e-9 && Math.abs(mine.peakGain - theirs.head.peak_gain) <= 1e-9, `${what}: gains`);
        assertUnderCaps(mine, rate, what);
        assert.ok(largestDifference(mine.samples, sound) > 1e-4, `${what}: the sound is changed`);
        compared += 1;
      }
    }
  }
  assert.equal(compared, 2 * 1 * 2);
  console.log(`# AU-14: the largest difference of the page from the Python, over every comparison: ${worstOverall}`);
});

test('the draft deliriants-17 through the page is the Python\'s render_sound within 1e-6, under the caps, its misheard phrases are heard, and it is the input at intensity 0', () => {
  const rate = 44100;
  const sound = wind(rate, 12, 2);
  const profile = fileProfile(DRAFT);
  for (const intensity of [0, 1]) {
    const theirs = pythonTrack(folder, sound, rate, DRAFT, intensity);
    const mine = renderSound(sound, rate, profile, intensity, { seeds: theirs.head.seeds, recordings: readings });
    if (intensity === 0) {
      assert.equal(mine.changed, false);
      assert.equal(mine.samples, sound, 'intensity 0 is the very input');
      continue;
    }
    const worst = largestDifference(mine.samples, theirs.channels);
    assert.ok(worst <= 1e-6, `at ${intensity}: the page is ${worst} from the Python`);
    assertUnderCaps(mine, rate, `deliriants-17 at ${intensity}`);
    // Without the misheard phrases (the same seeds for the rest), the sound differs where the first phrase falls.
    const source = JSON.parse(fs.readFileSync(DRAFT, 'utf8'));
    const kept = source.sound.map((_, i) => i).filter((i) => source.sound[i].effect !== 'auditory-misinterpretation');
    const without = renderSound(sound, rate, profileOf({ ...source, sound: kept.map((i) => source.sound[i]) }), intensity, { seeds: kept.map((i) => theirs.head.seeds[i]), recordings: readings });
    const place = source.sound.findIndex((e) => e.effect === 'auditory-misinterpretation');
    const values = { at: (key) => ({ every: 6, length: 2, bands: 16 })[key] };
    const [first] = schedule(theirs.head.seeds[place], 12, (key, t) => values.at(key, t));
    assert.ok(first, 'a phrase falls in 12 seconds');
    const from = first.phrase.start, to = first.phrase.start + 1.0;
    assert.ok(differenceIn(mine.samples, without.samples, rate, from, to) > 1e-3, `the phrase at ${from.toFixed(2)} s is heard`);
  }
});

test('with no readings every misheard phrase is left out, none is made in code in its place (the owner\'s word of 2026-12-04, AU-18): the clip\'s sound is its own', () => {
  const rate = 44100;
  const sound = wind(rate, 8, 2);
  const set = { seeds: [12345] };
  const none = renderSound(sound, rate, fileProfile(TEST_PROFILE), 1, { ...set, recordings: null });
  const had = renderSound(sound, rate, fileProfile(TEST_PROFILE), 1, { ...set, recordings: readings });
  assert.ok(largestDifference(had.samples, sound) > 1e-3, 'the phrases from the readings are heard');
  assert.ok(largestDifference(none.samples, sound) < 1e-9, `with no readings the track is the clip's own sound (${largestDifference(none.samples, sound)} from it)`);
});

test('the misheard phrases are the same for the same seed and differ for another, and the page seeds them as it seeds a picture effect', () => {
  const rate = 44100;
  const sound = wind(rate, 8, 2);
  const profile = fileProfile(TEST_PROFILE);
  const a = renderSound(sound, rate, profile, 1, { seeds: [12345], recordings: readings });
  const b = renderSound(sound, rate, profile, 1, { seeds: [12345], recordings: readings });
  const c = renderSound(sound, rate, profile, 1, { seeds: [54321], recordings: readings });
  assert.equal(largestDifference(a.samples, b.samples), 0, 'the same seed');
  assert.ok(largestDifference(a.samples, c.samples) > 1e-4, 'another seed');
  const given = renderSound(sound, rate, profile, 1, { seeds: [defaultSeed(0, 'auditory-misinterpretation')], recordings: readings });
  assert.equal(largestDifference(given.samples, renderSound(sound, rate, profile, 1, { recordings: readings }).samples), 0, 'no seed given');
});
