// AU-23: a sound parameter's `places`, a factor for each place `geometry` shows at the top and a part over each change
// (`placesAt`, `placeFactor` and `wheelFactor` of web/lib/sound/render.js; the loader's `checkPlaces`, web/lib/profile.js).
// In node, no browser. The test works out the places itself with `placeAt` of web/effects/geometry.js and the geometry's
// seed from `versionSeed`, and holds the sound's factors to them; it holds the four other drafts, and the DMT draft with its
// `places` taken out and what AU-23 and AU-29 changed put back, to the samples the page gave before AU-23 (digests taken from the
// commit before it); and it checks the refusals, the camera's factor and the Matched copy. Against that old draft the new one's level
// is held on the page's three scenes in four versions (AU-29), a worker thread each; it prints those figures.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken to prove it:
// the factor left at 1 everywhere fails the factor tests ("version 0 at 0 s: the drone is 0.15, not 0.45"); the
// factor applied where `places` is 0 (a place drawn at `places` 1 and `q` 1 whatever the geometry's `places`) fails
// the to-the-bit test at 0.75; the version left out of the geometry's default seed fails the factor test at version
// 3 and the seed test; the dissolve's from and to swapped fails the factor and dissolve tests.

import { test as nodeTest } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { WEB } from './support.mjs';
import { RATE, dB, rms, scene } from './scenetools.mjs';
import { parseProfile, PLACE_NAMES, valuesOf, versioned } from '../lib/profile.js';
import { prototypeEntries } from '../lib/prototypes.js';
import modules from '../effects/index.js';
import { WHOS, CHANGES, placeAt } from '../effects/geometry.js';
import { versionSeed } from '../lib/seed.js';
import { atPoints, controlTimes, placesAt, renderSound } from '../lib/sound/render.js';
import { Stream } from '../lib/sound/stream.js';
import { room } from '../lib/sound/room.js';
import { matchedProfile } from '../lib/settings.js';

// The worker threads below run this file for its functions alone.
const test = isMainThread ? nodeTest : () => {};

const EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'effects.json'), 'utf8'));
const SOUND_EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'sound-effects.json'), 'utf8'));
const CATALOGUE = [...EFFECTS, ...prototypeEntries(modules, EFFECTS)];
const inPage = (name) => modules.some((m) => m.name === name);
const parse = (data) => parseProfile(data, CATALOGUE, inPage, null, SOUND_EFFECTS);
const draft = (name) => JSON.parse(fs.readFileSync(path.join(WEB, 'profiles', `${name}.json`), 'utf8'));
/** A draft without its sound for the closed eyes (AU-28), which came after the digests below: they are of the open sound. */
const open = (name) => { const data = draft(name); delete data.closed.sound; return data; };
const digest = (samples) => {
  const hash = crypto.createHash('sha256');
  for (const channel of samples) hash.update(Buffer.from(channel.buffer, channel.byteOffset, channel.byteLength));
  return hash.digest('hex');
};

// The factors of the test profile's drone: each place and change its own, so that a wrong one shows.
const FACTORS = { wheel: 0.5, being: 1.5, hall: 0.25, 'being-over-hall': 2, chamber: 3, flare: 4, black: 0, dissolve: 2.5 };
const DRONE = 0.15; // the drone's curve at 1: times the largest factor, 6, it stays under 1, the top of its range

/** A profile made for the test: one geometry whose places come every 2 seconds, with chambers, and one tinnitus. */
function placesProfile(places = 1) {
  return {
    format: 1,
    name: 'places-test',
    class: 'test',
    about: 'AU-23: one geometry with places and one tinnitus whose drone follows them.',
    effects: [{ effect: 'geometry', standing: 'guessed', source: 'test', params: { places: [[0, places]], visits: [[0, 2]], rooms: [[0, 0.35]], wheel: [[0, 0], [1, 1]] } }],
    sound: [{ effect: 'tinnitus', standing: 'guessed', source: 'test', params: { drone: { curve: [[0, 0], [1, DRONE]], places: FACTORS } } }],
  };
}

/** The factor the order sets out, from `placeAt` called by the test, written here apart from render.js. */
function expectedFactor(at, q) {
  const f = (place) => FACTORS[WHOS[place.who].replace(/ /g, '-')] ?? 1;
  let p = f(at.place);
  let w = at.cover;
  let c = at.kind ? FACTORS[at.kind] : 1;
  if (at.kind === 'dissolve' && at.mix > 0 && at.mix < 1) { // FX-111: a flare and a fall to black have a mix too, and keep their cover here
    const [from, to] = at.mix < 0.5 ? [at.place, at.other] : [at.other, at.place];
    p = f(from) * (1 - at.mix) + f(to) * at.mix;
    w = 4 * at.mix * (1 - at.mix);
    c = FACTORS.dissolve;
  }
  return 1 + (Math.max(0, p + (c - 1) * w) - 1) * q;
}

test('the names of `places` are geometry\'s places, spaces made -, then its changes', () => {
  assert.deepEqual(PLACE_NAMES, [...WHOS.map((who) => who.replace(/ /g, '-')), ...CHANGES]);
});

test('a parameter\'s factor follows the places the test works out itself, at version 0 and version 3', () => {
  const seconds = 40;
  const times = controlTimes(seconds);
  const kinds = new Set();
  const shown = new Set();
  for (const version of [0, 3]) {
    const profile = parse(placesProfile());
    const seed = versionSeed(version, 0, 'geometry');
    // The sound's own schedule, with the seed left to its default: the page Session's.
    const points = atPoints(profile.sound[0], 1, times, 0, {}, 0, seconds, null, null, null, version, placesAt(profile.effects, 1, times, { length: seconds, version }));
    let stays = 0;
    let covers = 0;
    let mixes = 0;
    for (let k = 0; k < times.length; k++) {
      const at = placeAt({ places: 1, visits: 2, rooms: 0.35 }, { seconds: times[k] }, seed);
      const want = DRONE * expectedFactor(at, 1);
      const got = points.drone[k];
      assert.ok(Math.abs(got - want) <= 1e-12, `version ${version} at ${times[k]} s: the drone is ${got}, not ${want} (${WHOS[at.place.who]}, ${at.kind ?? 'no change'}, cover ${at.cover}, mix ${at.mix ?? '-'})`);
      shown.add(WHOS[at.place.who]);
      if (at.kind === 'dissolve' && at.mix > 0 && at.mix < 1) {
        mixes += 1;
        kinds.add('dissolve');
      } else if (at.cover > 0) {
        covers += 1;
        kinds.add(at.kind);
        // Whole cover: the change's part is all there, over the place's factor.
        if (at.cover === 1) assert.ok(Math.abs(got - DRONE * Math.max(0, FACTORS[WHOS[at.place.who].replace(/ /g, '-')] + FACTORS[at.kind] - 1)) <= 1e-12);
      } else {
        stays += 1;
        // Inside a stay the factor is the place's own.
        assert.ok(Math.abs(got - DRONE * FACTORS[WHOS[at.place.who].replace(/ /g, '-')]) <= 1e-12, `version ${version} at ${times[k]} s, inside a stay`);
      }
    }
    assert.ok(stays > 100 && covers > 20, `version ${version}: ${stays} points in stays, ${covers} under a cover`);
    if (version === 3) assert.ok(mixes > 20, `version 3 dissolves (${mixes} points)`);
  }
  assert.deepEqual([...kinds].sort(), ['black', 'dissolve', 'flare'], 'all three kinds of change are crossed');
  assert.deepEqual([...shown].sort(), [...WHOS].sort(), 'all five places are shown');
});

test('over a flare and a fall to black the factor is what the cover alone gives, though the picture mixes the two places (FX-111)', () => {
  const seconds = 40;
  const times = controlTimes(seconds);
  const mixed = { flare: 0, black: 0 };
  for (const version of [0, 3]) {
    const profile = parse(placesProfile());
    const seed = versionSeed(version, 0, 'geometry');
    const points = atPoints(profile.sound[0], 1, times, 0, {}, 0, seconds, null, null, null, version, placesAt(profile.effects, 1, times, { length: seconds, version }));
    for (let k = 0; k < times.length; k++) {
      const at = placeAt({ places: 1, visits: 2, rooms: 0.35 }, { seconds: times[k] }, seed);
      if (!(at.kind in mixed) || !(at.mix > 0 && at.mix < 1)) continue;
      mixed[at.kind] += 1;
      const want = Math.max(0, FACTORS[WHOS[at.place.who].replace(/ /g, '-')] + (FACTORS[at.kind] - 1) * at.cover);
      assert.ok(Math.abs(points.drone[k] / DRONE - want) <= 1e-9, `version ${version} at ${times[k]} s, a ${at.kind}, cover ${at.cover}, mix ${at.mix}: ${points.drone[k] / DRONE}, not ${want}`);
    }
  }
  assert.ok(mixed.flare > 5 && mixed.black > 5, `points inside the mix: ${JSON.stringify(mixed)}`);
});

test('a dissolve runs from the place before to the place after', () => {
  const seconds = 40;
  const times = controlTimes(seconds);
  for (const version of [0, 3]) {
    const profile = parse(placesProfile());
    const seed = versionSeed(version, 0, 'geometry');
    const points = atPoints(profile.sound[0], 1, times, 0, {}, 0, seconds, null, null, null, version, placesAt(profile.effects, 1, times, { length: seconds, version }));
    let crossed = 0;
    for (let k = 1; k < times.length - 1; k++) {
      const at = placeAt({ places: 1, visits: 2, rooms: 0.35 }, { seconds: times[k] }, seed);
      if (!(at.kind === 'dissolve' && at.mix > 0 && at.mix < 1)) continue;
      // Early in the dissolve the factor is near the place before's (the place shown until the middle).
      if (at.mix < 0.02) {
        const from = FACTORS[WHOS[at.place.who].replace(/ /g, '-')];
        assert.ok(Math.abs(points.drone[k] / DRONE - from) < 0.2, `version ${version} at ${times[k]}: ${points.drone[k] / DRONE} far from the place before's ${from}`);
        crossed += 1;
      }
      if (at.mix > 0.98) {
        const to = FACTORS[WHOS[at.place.who].replace(/ /g, '-')];
        assert.ok(Math.abs(points.drone[k] / DRONE - to) < 0.2, `version ${version} at ${times[k]}: ${points.drone[k] / DRONE} far from the place after's ${to}`);
        crossed += 1;
      }
    }
    if (version === 3) assert.ok(crossed >= 2, 'the ends of a dissolve are seen');
  }
});

test('while the geometry\'s own places is under 1 the factor is eased in by it', () => {
  const seconds = 20;
  const times = controlTimes(seconds);
  const profile = parse(placesProfile(0.5));
  const seed = versionSeed(0, 0, 'geometry');
  const points = atPoints(profile.sound[0], 1, times, 0, {}, 0, seconds, null, null, null, 0, placesAt(profile.effects, 1, times, { length: seconds }));
  for (let k = 0; k < times.length; k++) {
    const at = placeAt({ places: 0.5, visits: 2, rooms: 0.35 }, { seconds: times[k] }, seed);
    assert.ok(Math.abs(points.drone[k] - DRONE * expectedFactor(at, 0.5)) <= 1e-12, `at ${times[k]} s`);
  }
  // With the geometry's places at 0 there is no place, and every factor is 1.
  const none = parse(placesProfile(0));
  assert.ok(placesAt(none.effects, 1, times, { length: seconds }).every((point) => point === null));
});

test('renderSound follows the geometry\'s seed: its default is the page Session\'s, and another seed gives other places', () => {
  const rate = 8000;
  const input = room(rate, 12, 2).map((x) => Float64Array.from(x));
  const profile = parse(placesProfile());
  const own = renderSound(input, rate, profile, 1, { version: 3 });
  assert.equal(digest(own.samples), digest(renderSound(input, rate, profile, 1, { version: 3, geometrySeed: versionSeed(3, 0, 'geometry') }).samples));
  assert.notEqual(digest(own.samples), digest(renderSound(input, rate, profile, 1, { version: 3, geometrySeed: versionSeed(0, 0, 'geometry') }).samples));
  const plain = parse({ ...placesProfile(), sound: [{ effect: 'tinnitus', standing: 'guessed', source: 'test', params: { drone: [[0, 0], [1, DRONE]] } }] });
  assert.notEqual(digest(own.samples), digest(renderSound(input, rate, plain, 1, { version: 3 }).samples), 'the places change the sound');
});

/** The DMT draft's `sound` as it was before AU-29: the two entries it added taken out, and every value it changed put back. */
function dmtBeforeSongs() {
  const data = open('dmt-draft');
  assert.deepEqual(data.sound.splice(8).map((entry) => entry.effect), ['pulse', 'pulse'], 'the entries that AU-29 added, last in the list');
  const [suppression, tinnitus, room, noise] = [3, 5, 6, 7].map((place) => data.sound[place].params);
  suppression.quieting = [[0, 0], [0.25, 0], [0.45, 0.22], [0.7, 0.36], [1, 0.42]];
  tinnitus.drone.curve = [[0, 0], [0.35, 0], [0.52, 0.48], [0.68, 0.95], [1, 1.0]];
  tinnitus.edge = [[0, 0.58], [0.65, 0.7], [1, 0.75]];
  tinnitus.beat = [[0, 1.4]];
  for (const name of ['mix', 'feedback', 'delay', 'sweep', 'rate']) delete room[name];
  noise.amount = { curve: [[0, 0], [0.5, 0], [0.62, 0.3], [0.76, 0.5], [0.8, 0.15], [0.84, 0.12], [1, 0.12]], places: { ...noise.amount.places, flare: 4, dissolve: 3 } };
  noise.low = [[0, 300], [0.5, 300], [0.78, 1500], [1, 1500]];
  noise.high = [[0, 600], [0.5, 600], [0.78, 3000], [1, 3000]];
  return data;
}

/** `data` with every `places` taken out of its sound. */
function withoutPlaces(data) {
  for (const entry of data.sound) {
    for (const [name, value] of Object.entries(entry.params)) {
      if (value && typeof value === 'object' && !Array.isArray(value) && 'places' in value) {
        const { places, ...rest } = value;
        void places;
        entry.params[name] = Object.keys(rest).length === 1 ? rest.curve : rest;
      }
    }
  }
  return data;
}

/** The DMT draft as it was before AU-23: every `places` taken out and its two old curves put back. */
function dmtBefore() {
  const data = withoutPlaces(dmtBeforeSongs());
  const tinnitus = data.sound.find((entry) => entry.effect === 'tinnitus');
  tinnitus.params.crackle = [[0, 0], [0.44, 0], [0.6, 0.28], [0.78, 0.08], [1, 0.0]];
  const noise = data.sound.find((entry) => entry.effect === 'static');
  noise.params.amount = [[0, 0], [0.5, 0], [0.62, 0.3], [0.76, 0.5], [0.8, 0.15], [0.84, 0], [1, 0]];
  return data;
}

// The page's sound render over the test video's room (48000, two channels, 10 s) at the commit before AU-23 (f0fcfd9), as
// SHA-256 of the channels' 64-bit samples. The DMT draft's are of its file then, which `dmtBefore` writes again. Psilocybin's
// are of its pulse's pace then, 0.3: DR-13 slowed it to the picture's breathing, and nothing else of its sound.
// AU-24 (2026-12-24) wrote them again: only the recurrence of tinnitus's drone (the four drafts that have a drone) and the `keep`
// of the deliriant draft's first room moved them. With the old loop and the old draft put back, and the rest of AU-24 in,
// every one of the old digests still held (docs/reports/AU-24.md).
// AU-26 (2026-12-24) wrote those of the four drafts again, whose sound lists it set anew, and the deliriant draft's heart and
// knocks besides; the DMT draft's still hold (docs/reports/AU-26.md).
// DR-18 (2026-12-24) wrote the deliriant draft's two again: its static and its crackle are 0 and its first room is at most 0.2
// (was 0.6), so that it sounds as a house and not a vault. The other drafts' still hold.
const BEFORE = {
  'psilocybin-draft 0.5': '52d48e8346986b6101ef97a85c354f9615608cd4f0e614bb079f4392164c1da0',
  'psilocybin-draft 1': '27b464cc5af123243fdfa9b9bfbf519b615522b46bd65eb60512376487758a04',
  'lsd-draft 0.5': '486be69309be8817242f73a3e96950a288bc68d2fdfcc69527e1a96fbcf7489e',
  'lsd-draft 1': 'efddc5fa3a3a2c163fb0319dcdd8f0ef1fe0e770eb9ce4f92d81acc1daf92572',
  'dmt-draft 0.5': '12c616370033ff8f25057d1da363a6e3b886aa299a565ada8c7d81e18a1d717d',
  'dmt-draft 1': '1ac058895345f4def1b1e90fafd60efeba26d888a60db8bef78d6aad045874a3',
  'deliriants-draft 0.5': '267a29af5832221ec8b9dddad211abb4e97ce069faa9819e40e1def418a74f86',
  'deliriants-draft 1': '8ee63b208b4f81c5862034b35cde7182f16e17a614191ce171adb5ab30bc9625',
  'ketamine-draft 0.5': '7edf0d10050ce75ef4ce9b6528e7b2b570c7391f8a0b5fe7a95b459c3a15d06c',
  'ketamine-draft 1': 'd828d52fec78cd5114e6dc3b0dd9e257e100cb775f6f46f728ad03e40eafe28d',
};

test('nothing moves without places: the other drafts and the DMT draft as it was give the samples they gave before', () => {
  const rate = 48000;
  const input = room(rate, 10, 2).map((x) => Float64Array.from(x));
  for (const name of ['psilocybin-draft', 'lsd-draft', 'dmt-draft', 'deliriants-draft', 'ketamine-draft']) {
    const data = name === 'dmt-draft' ? dmtBefore() : open(name);
    if (name === 'psilocybin-draft') data.sound.find((entry) => entry.effect === 'pulse').params.pace = [[0, 0.3]];
    for (const intensity of [0.5, 1]) {
      assert.equal(digest(renderSound(input, rate, parse(data), intensity).samples), BEFORE[`${name} ${intensity}`], `${name} at ${intensity}`);
    }
  }
});

test('the DMT draft gives the samples of a copy of itself without `places` to the bit at 0.5 and 0.75, below the top, and others at 1', () => {
  const rate = 48000;
  const input = room(rate, 10, 2).map((x) => Float64Array.from(x));
  const now = parse(open('dmt-draft'));
  const none = parse(withoutPlaces(open('dmt-draft')));
  const both = (intensity) => [now, none].map((profile) => digest(renderSound(input, rate, profile, intensity).samples));
  for (const intensity of [0.5, 0.75]) {
    const [one, other] = both(intensity);
    assert.equal(one, other, `at ${intensity}`);
  }
  const [one, other] = both(1);
  assert.notEqual(one, other, 'at the top the places are heard');
});

test('at the top of the DMT draft the noise is heard under a flare and a dissolve, and is 0.7 at most (AU-29)', () => {
  const seconds = 120;
  const times = controlTimes(seconds);
  const profile = parse(open('dmt-draft'));
  const noise = profile.sound.find((use) => use.effect.name === 'static');
  let most = 0;
  for (const version of [0, 1, 2, 3]) {
    for (const intensity of [0.82, 0.85, 0.95, 1]) {
      const { amount } = atPoints(noise, intensity, times, 0, {}, 0, seconds, null, null, null, version, placesAt(profile.effects, intensity, times, { length: seconds, version }));
      most = amount.reduce((a, v) => Math.max(a, v), most);
    }
  }
  assert.ok(most > 0.4 && most <= 0.7, `the noise reaches ${most.toFixed(3)}`);
});

// AU-29: the new draft against the old one, on one scene laid once.
const LEVELS_AT = [0.4, 0.5, 0.62, 0.75, 0.85, 1];
if (!isMainThread) {
  const { on, version } = workerData;
  const input = scene(on);
  const [now, before] = [open('dmt-draft'), dmtBefore()].map((data) => parse(versioned(data, version, CATALOGUE, inPage, null, SOUND_EFFECTS)));
  const heard = (profile, intensity) => renderSound(input, RATE, profile, intensity, { version }).samples;
  const quarter = heard(before, 0.25);
  const same = heard(now, 0.25).every((x, c) => x.every((v, n) => v === quarter[c][n]));
  parentPort.postMessage({ on, version, same, louder: LEVELS_AT.map((intensity) => dB(rms(heard(now, intensity)) / rms(heard(before, intensity)))) });
}

test('against the DMT draft as it was, the new one is the same at 0.25, never 1.5 dB quieter above it, and 2 dB louder from 0.75 up as written', async () => {
  const jobs = [0, 1, 2, 3].flatMap((version) => ['hillside', 'moss', 'room'].map((on) => ({ on, version })));
  const out = new Array(jobs.length);
  let at = 0;
  const next = async () => {
    while (at < jobs.length) {
      const i = at++;
      out[i] = await new Promise((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), { workerData: jobs[i] });
        worker.once('message', resolve);
        worker.once('error', reject);
      });
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, os.availableParallelism()) }, next));
  const wrong = [];
  for (const { on, version, same, louder } of out) {
    console.log(`# | ${on} | ${version} | ${louder.map((v) => v.toFixed(1)).join(' | ')} |`);
    if (!same) wrong.push(`${on}, version ${version}: other samples at 0.25`);
    louder.forEach((v, i) => {
      const least = version === 0 && LEVELS_AT[i] >= 0.75 ? 2 : -1.5;
      if (!(v >= least)) wrong.push(`${on}, version ${version} at ${LEVELS_AT[i]}: ${v.toFixed(1)} dB against the old draft`);
    });
  }
  assert.deepEqual(wrong, []);
});

test('the DMT draft at intensity 0 gives the input, and the same seed, course and version give the same samples twice', () => {
  const rate = 16000;
  const input = room(rate, 24, 2).map((x) => Float64Array.from(x));
  const profile = parse(draft('dmt-draft'));
  const off = renderSound(input, rate, profile, 0, { rise: 10 });
  assert.equal(off.samples, input, 'the very input');
  assert.equal(off.changed, false);
  const once = renderSound(input, rate, profile, 1, { rise: 10, version: 2 });
  const again = renderSound(input, rate, profile, 1, { rise: 10, version: 2 });
  assert.equal(digest(once.samples), digest(again.samples));
});

test('places that do not hold their shape are refused by the page\'s loader with the Python\'s words', () => {
  const refused = (data, says) => assert.throws(() => parse(data), (error) => error.message.includes(says), says);
  const withDrone = (places) => ({ ...placesProfile(), sound: [{ effect: 'tinnitus', standing: 'guessed', source: 'test', params: { drone: { curve: [[0, 0], [1, 0.5]], places } } }] });
  refused(withDrone({ tunnel: 2 }), 'places: "tunnel" is not a place or a change; the names are wheel, being, hall, being-over-hall, chamber, flare, black, dissolve');
  refused(withDrone({ flare: 5 }), 'places: the factor for "flare" is a number from 0 to 4, not 5');
  refused(withDrone({ flare: -0.5 }), 'places: the factor for "flare" is a number from 0 to 4, not -0.5');
  refused(withDrone({ flare: true }), 'places: the factor for "flare" is a number from 0 to 4, not true');
  const picture = placesProfile();
  picture.effects[0].params.wheel = { curve: [[0, 0], [1, 1]], places: { hall: 1 } };
  refused(picture, 'places is for a parameter of a sound entry');
  // An empty `places` is allowed and does nothing.
  assert.deepEqual(parse(withDrone({})).sound[0].places, {});
});

test('the camera takes the wheel\'s factor at all times, eased in by the geometry\'s places', () => {
  const profile = parse(draft('dmt-draft'));
  const at = (intensity) => {
    const stream = new Stream({ rate: 48000, profile, version: 0, settings: { intensity, fixed: [], rise: 0, offset: 0, on: true } });
    const place = (name) => profile.sound.findIndex((use) => use.effect.name === name);
    return {
      crackle: stream.pointOf(profile.sound[place('tinnitus')], place('tinnitus'), 300).crackle,
      noise: stream.pointOf(profile.sound[place('static')], place('static'), 300).amount,
      drone: stream.pointOf(profile.sound[place('tinnitus')], place('tinnitus'), 300).drone,
    };
  };
  // At the top the floors (crackle 0.06, static 0.45) are silent: the wheel's factor is 0 for both.
  assert.deepEqual(at(1), { crackle: 0, noise: 0, drone: 1 });
  // Half way into the places (0.82: the geometry's places is 0.5) half the floor is heard.
  const half = at(0.82);
  const tinnitus = profile.sound.find((use) => use.effect.name === 'tinnitus');
  const noise = profile.sound.find((use) => use.effect.name === 'static');
  assert.ok(Math.abs(half.crackle - 0.5 * valuesOf(tinnitus, 0.82).crackle) < 1e-12);
  assert.ok(Math.abs(half.noise - 0.5 * valuesOf(noise, 0.82).amount) < 1e-12);
  // A profile with no geometry: the factor is 1.
  const none = parse({ ...placesProfile(), effects: [] });
  const stream = new Stream({ rate: 48000, profile: none, version: 0, settings: { intensity: 1, fixed: [], rise: 0, offset: 0, on: true } });
  assert.equal(stream.pointOf(none.sound[0], 0, 300).drone, DRONE);
});

test('the Matched copy keeps a moved sound parameter\'s places', () => {
  const raw = draft('dmt-draft');
  const parsed = parse(raw);
  const place = raw.sound.findIndex((entry) => entry.effect === 'tinnitus');
  const copy = matchedProfile(raw, parsed, { intensity: 1, soundOverrides: { [place]: { drone: 0.6 } }, date: '2026-12-08' });
  assert.deepEqual(copy.sound[place].params.drone.places, raw.sound[place].params.drone.places);
  assert.ok(Array.isArray(copy.sound[place].params.drone.curve));
  parse(copy);
});
