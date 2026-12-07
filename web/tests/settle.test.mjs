// FX-51: a view that builds at rest and falls back at a blink or a move, and one swell for picture and sound (lib/settle.js).
// These hold the arithmetic in node, with grids made here, and the sound through `renderSound`. Nothing here is shown to a
// person, and no browser is opened. The page's own use of it is held in settle-page.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, WEB } from './support.mjs';
import { createSettle, createEyes, settleWave, swellFactor, motion, moving, LO, HI, SETTLE_RANGES } from '../lib/settle.js';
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
const BLOCKS = 18 * 32;

/** A grid of 18 by 32 blocks of linear luminance from `f(row, column)`. */
const grid = (f) => Float32Array.from({ length: BLOCKS }, (_, i) => f(Math.floor(i / 32), i % 32));
/** A lit scene seen from `x` blocks across: a pan moves `x`. */
const scene = (x) => grid((r, c) => 0.2 + 0.12 * Math.sin((c + x) * 0.7 + r * 0.3) + 0.06 * Math.cos((c + x) * 1.9 - r * 0.8));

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
          const restOf = [1];
          // A pan of a second drops `rest` to 0; resting a second brings it half way back.
          for (let i = 0; i <= 30; i++) settle.step({ seconds: i / FPS, blocks: scene(i) });
          restOf.push(settle.rest);
          for (let i = 31; i <= 60; i++) settle.step({ seconds: i / FPS, blocks: scene(30) });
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

test('10 seconds still, 2 seconds of pan, then still: rest is 1 before the pan, at or under 0.2 after its first second and 0.05 after its second, and 1 again within build + 0.5 seconds', () => {
  const settle = createSettle(DRAFT);
  const rests = [];
  let frame = 0;
  for (; frame < 10 * FPS; frame++) rests.push(settle.step({ seconds: frame / FPS, blocks: scene(0) }));
  assert.ok(rests.every((r) => r === 1), 'rest is 1 all through the still view');
  for (let i = 1; i <= 2 * FPS; i++, frame++) {
    rests.push(settle.step({ seconds: frame / FPS, blocks: scene(i * 0.5) }));
    if (i === 1) assert.ok(rests.at(-1) > 0.9, `the fall is smooth: ${rests.at(-1)} after one frame of pan`);
    // A whole move (q 1) takes rest down at 1.5 a second: 0.25 is left after half a second.
    if (i === FPS / 2) assert.ok(Math.abs(rests.at(-1) - 0.25) < 1e-9, `rest after half a second of pan is ${rests.at(-1)}, not 0.25`);
    if (i === FPS) assert.ok(rests.at(-1) <= 0.2, `rest after a second of pan is ${rests.at(-1)}`);
  }
  assert.ok(rests.at(-1) <= 0.05, `rest after two seconds of pan is ${rests.at(-1)}`);
  const panEnd = (frame - 1) / FPS;
  let back = null;
  for (; frame < 30 * FPS; frame++) {
    const r = settle.step({ seconds: frame / FPS, blocks: scene(FPS) });
    if (r === 1 && back === null) back = frame / FPS - panEnd;
  }
  assert.ok(back !== null && back <= DRAFT.build + 0.5, `rest is 1 again ${back} seconds after the pan`);
  assert.ok(back >= DRAFT.build - 0.5, `and climbs at 1 / build (${back} seconds)`);
});

test('the eyes shut for twenty frames and open over twelve: opened fires once, on the frame where w first falls under 0.5, and rest is 0.4 of what it was there', () => {
  const settle = createSettle(DRAFT);
  const eyes = createEyes();
  const ws = [...Array(10).fill(0), ...Array(20).fill(1), ...Array.from({ length: 12 }, (_, k) => 1 - (k + 1) / 12), ...Array(10).fill(0)];
  const fired = [];
  ws.forEach((w, i) => {
    const opened = eyes.see(w);
    const rest = settle.step({ seconds: i / FPS, blocks: scene(0), opened });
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
  again.step({ seconds: 0, blocks: scene(0), opened: true });
  again.step({ seconds: 1 / FPS, blocks: scene(0), opened: true });
  const left = (0.4 + 1 / (FPS * DRAFT.build)) * 0.4; // the frame between them climbs by a frame's share of build
  assert.ok(Math.abs(again.rest - left) < 1e-12, `two blinks leave 0.4 of 0.4 and a frame's climb (${again.rest}, not ${left})`);
});

test('a dark room\'s change (0.0025 going to 0.005) gives a q at least half that of a bright room\'s (0.25 going to 0.5)', () => {
  // Each block goes from the one level to the other in a straight line over 20 frames at 30 a second.
  const meanQ = (from, to) => {
    let sum = 0;
    for (let i = 1; i <= 20; i++) {
      const before = Float64Array.from({ length: BLOCKS }, () => Math.log(from + ((to - from) * (i - 1)) / 20 + 0.002));
      const after = Float64Array.from({ length: BLOCKS }, () => Math.log(from + ((to - from) * i) / 20 + 0.002));
      sum += moving(motion(before, after, 1 / FPS));
    }
    return sum / 20;
  };
  const dark = meanQ(0.0025, 0.005);
  const bright = meanQ(0.25, 0.5);
  assert.ok(bright > 0 && bright <= 1, `the bright room moves q (${bright})`);
  assert.ok(dark >= bright / 2, `the dark room's q ${dark} is at least half the bright room's ${bright}`);
  // And `step` gives the same: through the settle the dark room's change drops rest.
  const settle = createSettle(DRAFT);
  for (let i = 0; i <= 20; i++) settle.step({ seconds: i / FPS, blocks: grid(() => 0.0025 + (0.0025 * i) / 20) });
  assert.ok(settle.rest < 1, `rest falls in the dark room (${settle.rest})`);
  assert.ok(LO < HI, 'lo is under hi');
});

test('the same steps in the same order give the same rest, a time that does not grow changes nothing, and reset gives 1', () => {
  const run = (settle) => {
    const out = [];
    for (let i = 0; i < 90; i++) {
      const x = i < 30 ? 0 : i < 45 ? (i - 30) * 0.4 : 6;
      out.push(settle.step({ seconds: i / FPS, blocks: scene(x), opened: i === 70 }));
      out.push(settle.factor(i / FPS));
    }
    return out;
  };
  const one = createSettle(DRAFT, 3);
  const first = run(one);
  assert.deepEqual(run(createSettle(DRAFT, 3)), first, 'the same rest and factor');
  const held = one.rest;
  one.step({ seconds: 89 / FPS, blocks: scene(40) }); // the same frame again, with another picture: nothing changes
  one.step({ seconds: 10 / FPS, blocks: scene(40) }); // a time that goes back: nothing changes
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

test('at 60 frames a second m is the change of log(x + 0.002) per frame at 30 a second: the same pan gives the same m as at 30', () => {
  // Every block from 0.01 to 0.02 in one frame at 60 a second: |log(0.022 / 0.012)|, doubled to a change per frame at 30.
  const settle = createSettle(DRAFT);
  settle.step({ seconds: 0, blocks: grid(() => 0.01) });
  settle.step({ seconds: 1 / 60, blocks: grid(() => 0.02) });
  const wanted = Math.log(0.022 / 0.012) * 2;
  assert.ok(Math.abs(settle.m - wanted) < 1e-6, `m is ${settle.m}, not ${wanted}`); // the grid is 32-bit
  // A pan of the same speed in blocks a second gives the same m at 30 and at 60 frames a second.
  const at = (fps) => {
    const run = createSettle(DRAFT);
    const ms = [];
    for (let i = 0; i <= fps; i++) {
      run.step({ seconds: i / fps, blocks: scene((i / fps) * 3) });
      if (i > 0) ms.push(run.m);
    }
    return ms.reduce((a, b) => a + b, 0) / ms.length;
  };
  const thirty = at(30);
  const sixty = at(60);
  assert.ok(Math.abs(sixty - thirty) < 0.05 * thirty, `the same pan: m ${sixty} at 60 frames a second, ${thirty} at 30`);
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
