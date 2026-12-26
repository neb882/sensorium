// FX-51: a view that builds at rest and falls back at a blink or a move, and one swell for picture and sound (lib/settle.js).
// These hold the arithmetic in node, with the scene's moves made here and turned into speeds by the follow's arithmetic
// (lib/follow.js's `createMotion`, FX-55), and the sound through `renderSound`. Nothing here is shown to a
// person, and no browser is opened. The page's own use of it is held in settle-page.test.mjs.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken to prove it:
// the fall of `rest` removed fails the pan test, a fall of 2 a second in place of 1.5 fails it too, the eyes' flag
// never cleared fails the blink test, and a blink that sets `rest` to 0 fails it too; a phase shift of 1.3 s or a
// fixed version 0 in `atPoints` fails the sound test; FX-55: the speed taken over frames at 30 a second in place of
// seconds fails the 60-frame test, and a cut that leaves `rest` as it was fails the cut test; `versionSeed(0, ...)`
// in settle.js and p1 and p2 swapped fail the wave test and the sound test; the factor inverted to `1 - swell *
// wave` fails the wave test; `blinks` read at the settled intensity fails the blinks test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, WEB } from './support.mjs';
import { createSettle, createEyes, settleWave, swellFactor, SETTLE_RANGES } from '../lib/settle.js';
import { createMotion, moving, LO, HI } from '../lib/follow.js';
import { parseProfile } from '../lib/profile.js';
import { prototypeEntries } from '../lib/prototypes.js';
import pageModules from '../effects/index.js';
import { renderSound, atPoints, controlTimes } from '../lib/sound/render.js';
import { courseHeard, settledValues, profileValues } from '../lib/profile.js';
import { grainHash } from '../lib/hash.js';
import { versionSeed } from '../lib/seed.js';
import { caps, windowLevels, channelLevels } from '../lib/sound/guard.js';
import { room } from '../lib/sound/room.js';

const EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'effects.json'), 'utf8'));
const SOUND_EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'sound-effects.json'), 'utf8'));
const DRAFT = { build: 3.5, floor: 0.8, swell: 0.12, period: 5 };
const FPS = 30;
const HEIGHT = 540;

/**
 * A feed of the follow's arithmetic for one run (FX-55): `at(i, x, fps)` takes frame `i`'s total move of the scene, `x`
 * pixels across (a camera that pans right moves it left), at `fps` frames a second and HEIGHT pixels high, and gives the
 * settle's step for it, { seconds, speed, cut }.
 */
const feed = () => {
  const motion = createMotion();
  return (i, x, fps = FPS) => {
    const seconds = i / fps;
    const moved = motion.see({ x, y: 0 }, { index: i, seconds }, HEIGHT);
    return { seconds, speed: moved.speed, cut: moved.cut };
  };
};
// A pan of one height a second at 30 frames a second: a whole move.
const WHOLE = HEIGHT / FPS;

test('the factor is 1 at every time with floor 1 and swell 0, and lies in [floor * (1 - swell), 1] always', () => {
  const still = createSettle({ build: 7, floor: 1, swell: 0, period: 5 });
  for (let t = 0; t < 120; t += 0.37) assert.equal(still.factor(t), 1, `factor at ${t}`);
  // Every range's ends and middle, with rest at 1, half and 0, over two minutes of the swell and two versions.
  const ends = (key) => { const [low, high] = SETTLE_RANGES[key]; return [low, (low + high) / 2, high]; };
  for (const floor of ends('floor')) {
    for (const swell of ends('swell')) {
      for (const period of ends('period')) {
        const settings = { build: 2, floor, swell, period };
        for (const version of [0, 7]) {
          const settle = createSettle(settings, version);
          const at = feed();
          const restOf = [1];
          // A pan of a second drops `rest` to 0; resting a second and a half brings it half way back, the speed over half a
          // second lagging the stop by half a second.
          for (let i = 0; i <= 30; i++) settle.step(at(i, -WHOLE * i));
          restOf.push(settle.rest);
          for (let i = 31; i <= 75; i++) settle.step(at(i, -WHOLE * 30));
          restOf.push(settle.rest);
          assert.ok(restOf[1] === 0 && restOf[2] > 0.4 && restOf[2] < 0.6, `rest went to 0 and half way back (${restOf})`);
          for (let t = 0; t < 120; t += 0.13) {
            const k = settle.factor(t);
            assert.ok(k >= floor * (1 - swell) - 1e-12 && k <= 1 + 1e-12, `factor ${k} at ${t} with ${JSON.stringify(settings)}`);
          }
        }
      }
    }
  }
  // The swell itself runs from 0 to 1 and stays nearer 1 than 0.
  const waves = Array.from({ length: 6000 }, (_, i) => settleWave(i / 10, 5));
  assert.ok(Math.min(...waves) >= 0 && Math.max(...waves) <= 1, 'wave in 0 to 1');
  assert.ok(waves.reduce((a, b) => a + b, 0) / waves.length > 0.6, 'wave is nearer 1 than 0 on average');
  assert.equal(swellFactor(null, 3), 1, 'no settle, no swell');
});

test('10 seconds still, 2 seconds of pan, then still: rest is 1 before the pan, at or under 0.2 after its first second and 0.05 after its second, and 1 again within build + 1 seconds', () => {
  const settle = createSettle(DRAFT);
  const at = feed();
  const rests = [];
  let frame = 0;
  for (; frame < 10 * FPS; frame++) rests.push(settle.step(at(frame, 0)));
  assert.ok(rests.every((r) => r === 1), 'rest is 1 all through the still view');
  let whole = 0;
  for (let i = 1; i <= 2 * FPS; i++, frame++) {
    const before = settle.rest;
    rests.push(settle.step(at(frame, -WHOLE * i)));
    if (i === 1) assert.ok(rests.at(-1) > 0.9, `the fall is smooth: ${rests.at(-1)} after one frame of pan`);
    // A whole move (q 1) takes rest down at 1.5 a second: 0.05 a frame at 30 frames a second.
    if (settle.q === 1 && before > 1.5 / FPS) {
      whole += 1;
      assert.ok(Math.abs(before - rests.at(-1) - 1.5 / FPS) < 1e-9, `a whole move's frame takes rest from ${before} to ${rests.at(-1)}, not down by 0.05`);
    }
    if (i === FPS) assert.ok(rests.at(-1) <= 0.2, `rest after a second of pan is ${rests.at(-1)}`);
  }
  assert.ok(whole >= 10, `the pan is a whole move on ${whole} frames`);
  assert.ok(rests.at(-1) <= 0.05, `rest after two seconds of pan is ${rests.at(-1)}`);
  const panEnd = (frame - 1) / FPS;
  let back = null;
  for (; frame < 30 * FPS; frame++) {
    const r = settle.step(at(frame, -WHOLE * 2 * FPS));
    if (r === 1 && back === null) back = frame / FPS - panEnd;
  }
  // The speed over half a second lags the stop by about half a second.
  assert.ok(back !== null && back <= DRAFT.build + 1, `rest is 1 again ${back} seconds after the pan`);
  assert.ok(back >= DRAFT.build - 0.5, `and climbs at 1 / build (${back} seconds)`);
});

test('the eyes shut for twenty frames and open over twelve: opened fires once, on the frame where w first falls under 0.5, and rest is 0.4 of what it was there', () => {
  const settle = createSettle(DRAFT);
  const eyes = createEyes();
  const ws = [...Array(10).fill(0), ...Array(20).fill(1), ...Array.from({ length: 12 }, (_, k) => 1 - (k + 1) / 12), ...Array(10).fill(0)];
  const fired = [];
  ws.forEach((w, i) => {
    const opened = eyes.see(w);
    const rest = settle.step({ seconds: i / FPS, speed: 0, opened });
    if (opened) fired.push({ i, w, rest });
  });
  assert.equal(fired.length, 1, `opened fired ${fired.length} times`);
  const first = ws.findIndex((w, i) => i > 10 && w < 0.5);
  assert.equal(fired[0].i, first, 'on the first frame under 0.5');
  assert.ok(Math.abs(fired[0].rest - 0.4) < 1e-12, `rest is 0.4 of the whole there (${fired[0].rest})`);
  const climbed = 0.4 + (ws.length - 1 - first) / (FPS * DRAFT.build); // a frame's share of build each still frame after
  assert.ok(Math.abs(settle.rest - climbed) < 1e-9, `and climbs from there at 1 / build (${settle.rest}, not ${climbed})`);
  // A second blink straight after takes 0.4 of what is left.
  const again = createSettle(DRAFT);
  again.step({ seconds: 0, opened: true });
  again.step({ seconds: 1 / FPS, opened: true });
  const left = (0.4 + 1 / (FPS * DRAFT.build)) * 0.4; // the frame between them climbs by a frame's share of build
  assert.ok(Math.abs(again.rest - left) < 1e-12, `two blinks leave 0.4 of 0.4 and a frame's climb (${again.rest}, not ${left})`);
});

test('q is moving(speed) of the follow: 0 at or under 0.02 heights a second, 1 at or over 0.25, a straight line between', () => {
  assert.equal(LO, 0.02);
  assert.equal(HI, 0.25);
  for (const [speed, q] of [[0, 0], [0.02, 0], [0.135, 0.5], [0.25, 1], [3, 1]]) {
    const settle = createSettle(DRAFT);
    settle.step({ seconds: 0 });
    settle.step({ seconds: 1 / FPS, speed });
    assert.ok(Math.abs(settle.q - q) < 1e-12, `q at a speed of ${speed} is ${settle.q}, not ${q}`);
    assert.equal(settle.q, moving(speed));
  }
});

test('a cut leaves rest at 0.4 of itself, as a blink does, and a cut with the eyes opening leaves 0.4 of 0.4', () => {
  const settle = createSettle(DRAFT);
  settle.step({ seconds: 0 });
  for (let i = 1; i <= 10; i++) settle.step({ seconds: i / FPS, speed: 1 });
  const before = settle.rest;
  settle.step({ seconds: 11 / FPS, speed: 0, cut: true });
  const climbed = Math.min(1, before + 1 / (FPS * DRAFT.build));
  assert.ok(Math.abs(settle.rest - 0.4 * climbed) < 1e-12, `a cut leaves ${settle.rest}, not ${0.4 * climbed}`);
  const both = createSettle(DRAFT);
  both.step({ seconds: 0, cut: true, opened: true });
  assert.ok(Math.abs(both.rest - 0.16) < 1e-12, `a cut and an opening leave ${both.rest}`);
});

test('the same steps in the same order give the same rest, a time that does not grow changes nothing, and reset gives 1', () => {
  const run = (settle) => {
    const out = [];
    const at = feed();
    for (let i = 0; i < 90; i++) {
      const x = i < 30 ? 0 : i < 45 ? (i - 30) * -12 : -180;
      out.push(settle.step({ ...at(i, x), opened: i === 70 }));
      out.push(settle.factor(i / FPS));
    }
    return out;
  };
  const one = createSettle(DRAFT, 3);
  const first = run(one);
  assert.deepEqual(run(createSettle(DRAFT, 3)), first, 'the same rest and factor');
  const held = one.rest;
  one.step({ seconds: 89 / FPS, speed: 5, cut: true }); // the same frame again, with another move: nothing changes
  one.step({ seconds: 10 / FPS, speed: 5, cut: true }); // a time that goes back: nothing changes
  assert.equal(one.rest, held, 'a time that does not grow changes nothing');
  one.reset();
  assert.equal(one.rest, 1, 'reset gives 1');
  assert.deepEqual(run(one), first, 'and the run after a reset is the first again');
});

/** Every window, every channel's window and every sample is at or under the caps, rounding allowed (sound.test.mjs). */
function assertUnderCaps(samples, limits, rate, what) {
  const slack = 1 + 1e-12;
  const both = Math.max(...windowLevels(samples, rate));
  assert.ok(both <= limits.cap * slack, `${what}: a window of ${both} is over the cap ${limits.cap}`);
  const single = Math.max(...channelLevels(samples, rate).map((levels) => Math.max(...levels)));
  assert.ok(single <= limits.channelCap * slack, `${what}: a channel's window of ${single} is over the channel cap ${limits.channelCap}`);
  const peak = Math.max(...samples.map((x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0)));
  assert.ok(peak <= limits.ceiling * slack, `${what}: a sample of ${peak} is over the ceiling ${limits.ceiling}`);
}

test('the LSD draft\'s sound at 0.6 over 12 seconds: with swell 0.12 it differs from swell 0, and both are within the input\'s caps', () => {
  const rate = 44100;
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/lsd-draft.json'), 'utf8'));
  assert.equal(data.settle.swell, 0.12, 'the draft\'s swell');
  const catalogue = [...EFFECTS, ...prototypeEntries(pageModules, EFFECTS)];
  const profile = parseProfile(data, catalogue, () => true, null, SOUND_EFFECTS);
  const flat = parseProfile({ ...data, settle: { ...data.settle, swell: 0 } }, catalogue, () => true, null, SOUND_EFFECTS);
  const sound = room(rate, 12, 2).map((x) => Float64Array.from(x));
  const limits = caps(sound, rate);
  const swelling = renderSound(sound, rate, profile, 0.6);
  const steady = renderSound(sound, rate, flat, 0.6);
  assert.ok(swelling.changed && steady.changed, 'the draft changes the sound');
  let worst = 0;
  swelling.samples.forEach((x, c) => { for (let n = 0; n < x.length; n++) worst = Math.max(worst, Math.abs(x[n] - steady.samples[c][n])); });
  assert.ok(worst > 1e-4, `the swell changes the sound (the largest difference is ${worst})`);
  assertUnderCaps(swelling.samples, limits, rate, 'swell 0.12');
  assertUnderCaps(steady.samples, limits, rate, 'swell 0');
  // Without the key it is the sound of swell 0, to the last bit.
  const none = { ...data };
  delete none.settle;
  const bare = renderSound(sound, rate, parseProfile(none, catalogue, () => true, null, SOUND_EFFECTS), 0.6);
  assert.ok(bare.samples.every((x, c) => x.every((v, n) => v === steady.samples[c][n])), 'swell 0 is the sound with no settle');
});

// Round 3 (FX-51): checks that a wrong phase, version, shape, frame rate or reading of the blinks would fail.

/** The order's `wave`, written out here from its words, not from lib/settle.js. */
function orderWave(t, period, version) {
  const seed = versionSeed(version, 0, 'settle');
  const p1 = grainHash(1, 0, 0, seed, 0) / 2 ** 32;
  const p2 = grainHash(2, 0, 0, seed, 0) / 2 ** 32;
  const a = 0.5 + 0.5 * Math.sin(2 * Math.PI * (t / period + p1));
  const b = 0.5 + 0.5 * Math.sin(2 * Math.PI * (t / (1.618 * period) + p2));
  const w0 = 0.6 * a + 0.4 * b;
  return 1 - (1 - w0) ** 2;
}

test('the swell is the order\'s: its wave is the formula with the version\'s phases, and the factor is 1 - swell * (1 - wave), 1 at the crest and near 1 more often than in the trough', () => {
  for (const version of [0, 5, 2147483647]) {
    for (let t = 0; t < 90; t += 0.29) {
      assert.ok(Math.abs(settleWave(t, 5, version) - orderWave(t, 5, version)) < 1e-12, `wave at ${t}, version ${version}`);
      assert.ok(Math.abs(swellFactor(DRAFT, t, version) - (1 - DRAFT.swell * (1 - orderWave(t, 5, version)))) < 1e-12, `factor at ${t}, version ${version}`);
    }
  }
  // Over ten of the long period, finely: the crest reaches 1, and the factor is in the upper half of its range more often.
  const samples = Array.from({ length: 80900 }, (_, i) => swellFactor(DRAFT, i / 100, 5));
  assert.ok(Math.max(...samples) > 1 - 1e-3 * DRAFT.swell, `the crest is 1 (${Math.max(...samples)})`);
  const middle = 1 - DRAFT.swell / 2;
  const high = samples.filter((k) => k > middle).length;
  const low = samples.filter((k) => k < middle).length;
  assert.ok(high > 1.5 * low, `near 1 more often than in the trough (${high} samples above the middle, ${low} below)`);
});

test('the sound\'s factor at each time is courseHeard times swellFactor of that time and version, and two versions differ', () => {
  // A parameter whose curve is the intensity itself, so that its value at each control point is the intensity read there.
  const data = { format: 1, name: 'heard', class: 'test', about: 'For a test.', effects: [], sound: [{ effect: 'auditory-suppression', standing: 'guessed', source: 'For a test.', params: { quieting: [[0, 0], [1, 1]] } }] };
  const profile = parseProfile(data, EFFECTS, () => true, null, SOUND_EFFECTS);
  const use = profile.sound[0];
  const length = 12;
  const times = controlTimes(length);
  const read = (version) => atPoints(use, 0.7, times, 4, {}, 3, length, null, null, DRAFT, version).quieting;
  const zero = read(0);
  const five = read(5);
  for (const k of [37, 190, 420, 777, 1013, 1199]) {
    const t = times[k];
    for (const [version, got] of [[0, zero], [5, five]]) {
      const wanted = courseHeard(0.7, t, { rise: 4, fall: 3, length }, null, null) * swellFactor(DRAFT, t, version);
      assert.ok(Math.abs(got[k] - wanted) < 1e-12, `at ${t} s, version ${version}: ${got[k]}, not ${wanted}`);
    }
  }
  let apart = 0;
  for (let k = 0; k < times.length; k++) apart = Math.max(apart, Math.abs(zero[k] - five[k]));
  assert.ok(apart > 0.01, `versions 0 and 5 swell differently (${apart} apart at most)`);
});

test('at 60 frames a second the same pan gives the same speed as at 30, in frame heights a second, and the same rest', () => {
  // Still for half a second, then a pan of 0.15 heights a second, for two seconds in all.
  const PAN = 0.15;
  const run = (fps) => {
    const at = feed();
    const settle = createSettle(DRAFT);
    const speeds = new Map();
    for (let i = 0; i <= 2 * fps; i++) {
      const seconds = i / fps;
      const step = at(i, seconds < 0.5 ? 0 : -PAN * HEIGHT * (seconds - 0.5), fps);
      settle.step(step);
      speeds.set(Math.round(seconds * 100), step.speed);
    }
    return { speeds, rest: settle.rest };
  };
  const thirty = run(30);
  const sixty = run(60);
  // 0.3 seconds into the pan the half second holds 0.3 seconds of it: 0.09 heights a second. From half a second in, the pan's own.
  for (const [t, wanted] of [[0.8, PAN * 0.6], [1.0, PAN], [1.5, PAN], [2.0, PAN]]) {
    for (const [fps, got] of [[30, thirty], [60, sixty]]) {
      const speed = got.speeds.get(Math.round(t * 100));
      assert.ok(Math.abs(speed - wanted) < 1e-9, `at ${fps} frames a second the speed at ${t} s is ${speed}, not ${wanted}`);
    }
  }
  assert.ok(Math.abs(thirty.rest - sixty.rest) < 0.01, `the same pan leaves rest ${thirty.rest} at 30 frames a second and ${sixty.rest} at 60`);
  assert.ok(thirty.rest < 0.9, `and the pan knocked the view back (${thirty.rest})`);
});

test('blinks are read at the frame\'s own intensity and every other effect at the settled one', () => {
  const use = (effect, params) => ({ effect, standing: 'guessed', source: 'For a test.', params });
  const data = { format: 1, name: 'read', class: 'test', about: 'For a test.', effects: [
    use('colour-enhancement', { vividness: [[0, 0], [1, 2]] }),
    use('blinks', { closed: [[0, 0], [1, 1]], every: [[0, 4]], close: [[0, 0.3]], shut: [[0, 2]] }),
  ] };
  const profile = parseProfile(data, EFFECTS, () => true);
  const got = settledValues(profile, 0.8, 0.4);
  assert.deepEqual(got[1], profileValues(profile, 0.8)[1], 'blinks at now');
  assert.equal(got[1].closed, 0.8);
  assert.deepEqual(got[0], profileValues(profile, 0.4)[0], 'colour-enhancement at open');
  assert.equal(got[0].vividness, 0.8);
  assert.deepEqual(settledValues(profile, 0.8, 0.8), profileValues(profile, 0.8), 'open at now is profileValues itself');
});

test('a parameter that says `atNow` is read at the frame\'s own intensity, and the rest of its effect at the settled one, with blinks in the profile and without (DR-23)', () => {
  const use = (effect, params) => ({ effect, standing: 'guessed', source: 'For a test.', params });
  const relief = use('surface-relief', { amount: [[0, 0], [1, 1]], lead: [[0, 0], [1, 1]] });
  const blinks = use('blinks', { closed: [[0, 0], [1, 1]], every: [[0, 4]], close: [[0, 0.3]], shut: [[0, 2]] });
  const catalogue = [...EFFECTS, ...prototypeEntries(pageModules, EFFECTS)];
  for (const effects of [[relief], [relief, blinks]]) {
    const profile = parseProfile({ format: 1, name: 'read', class: 'test', about: 'For a test.', effects }, catalogue, () => true);
    const [got] = settledValues(profile, 0.8, 0.4);
    assert.deepEqual([got.lead, got.amount], [0.8, 0.4], `${effects.length} effects: lead at now, amount at open`);
    assert.deepEqual(got, { ...profileValues(profile, 0.4)[0], lead: 0.8 }, 'and nothing else is read at now');
  }
  for (const name of ['surface-relief', 'surface-geometry']) assert.deepEqual(pageModules.find((m) => m.name === name).params.filter((p) => p.atNow).map((p) => p.name), ['lead'], name);
});
