// AU-29: what the DMT draft's top sounds like, in node, with no browser: the scene drowned under a buzz on 118 Hz, a tear of noise and
// a throb once in 2 seconds, where the made sounds used to stand 14 dB under the scene. At 0.95 with no course and nothing for the
// closed eyes, each of the page's three scenes laid three times end to end, seconds 5 to 30, versions 0 to 2 as the page takes them
// (`versioned`). The made sounds are what is left when the same render with the drone, the whine, the crackle and the noise held at 0
// is taken away.
//   - The made sounds are 1 to 8 dB over the scene's own part, and over 300 Hz, all that a small phone plays, at most 6 dB under it.
//   - 90 to 180 Hz stands 8 dB or more over 2 to 6 kHz on the hillside, and over it at all on the moss path.
//   - The level by tenths of a second swings by 7 dB or more, and over steady noise it throbs by 3 dB or more once in 2 seconds.
//   - The guard takes nothing off the three scenes. Intensity 0 is the very input.
//   - On the way in, over steady noise: the made sounds pulse 6 times a second at 0.44 and 18 at 0.6, and no more at 0.76; and at 0.78,
//     where its band is highest, the noise lies under 2 kHz.
//   - The scenes' level climbs along the slider: from 0.55 to 0.95 it is never 0.5 dB under what it was at a lower step.
// The level against the draft as it was is in sound-places.test.mjs, and what is left of a song's beat in sound-songs.test.mjs. It
// prints the figures of docs/reports/AU-29.md. The bounds are guessed: nobody listens to anything here.
//
// Broken to prove it (docs/reports/AU-29.md has each line): the drone's old curve, edge and comb, the last pulse at 0, the old quieting.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { WEB } from './support.mjs';
import { RATE, dB, minus, parsed, rawDraft, renderAt, rms, scene, steadyNoise, swellOf } from './scenetools.mjs';
import { versioned } from '../lib/profile.js';
import { prototypeEntries } from '../lib/prototypes.js';
import modules from '../effects/index.js';
import { rfft } from '../lib/sound/fft.js';
import { renderSound } from '../lib/sound/render.js';

const LAPS = 3;
const [FROM, TO] = [5, 30];
const PLACES = ['hillside', 'moss', 'room'];

/** The draft in one version, as the page takes it, without its sound for the closed eyes. */
function draftIn(version) {
  const read = (file) => JSON.parse(fs.readFileSync(path.join(WEB, file), 'utf8'));
  const effects = read('effects.json');
  const raw = versioned(rawDraft('dmt'), version, [...effects, ...prototypeEntries(modules, effects)], (name) => modules.some((m) => m.name === name), null, read('sound-effects.json'));
  delete raw.closed.sound;
  return raw;
}

/** The mean square of `sound` in each of `bands`, `[low, high]` in Hz, from second `FROM` to `TO`: windows of 8192 samples, half over one another. */
function bandPowers(sound, bands) {
  const size = 8192;
  const hann = Float64Array.from({ length: size }, (_, n) => 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / size));
  const sums = bands.map(() => 0);
  for (const x of sound) {
    for (let at = FROM * RATE; at + size <= TO * RATE; at += size / 2) {
      const { re, im } = rfft(x.subarray(at, at + size).map((v, n) => v * hann[n]), size);
      bands.forEach(([low, high], b) => {
        for (let k = Math.ceil((low * size) / RATE); k <= Math.min(size / 2, (high * size) / RATE); k++) sums[b] += re[k] ** 2 + im[k] ** 2;
      });
    }
  }
  return sums;
}
const over = (a, b) => 10 * Math.log10(a / b);

/** The level by tenths of a second: how far its 90th part in a hundred is over its 10th, in dB. */
function swing(sound) {
  const levels = Array.from({ length: (TO - FROM) * 10 }, (_, k) => dB(rms(sound, FROM + k / 10, FROM + (k + 1) / 10))).sort((a, b) => a - b);
  return levels[Math.round(0.9 * (levels.length - 1))] - levels[Math.round(0.1 * (levels.length - 1))];
}

/** All that is measured of one version on one scene. */
function measure({ on, version }) {
  const input = scene(on).map((x) => { const out = new Float64Array(x.length * LAPS); for (let k = 0; k < LAPS; k++) out.set(x, k * x.length); return out; });
  const profile = parsed(draftIn(version));
  const whole = renderSound(input, RATE, profile, 0.95, { version });
  const silent = { tinnitus: { drone: 0, whine: 0, crackle: 0 }, static: { amount: 0 } };
  const rest = renderSound(input, RATE, profile, 0.95, { version, fixed: profile.sound.map((use) => silent[use.effect.name] ?? {}) }).samples;
  const made = minus(whole.samples, rest);
  const above = [[300, RATE / 2]];
  const [low, high] = bandPowers(whole.samples, [[90, 180], [2000, 6000]]);
  return {
    on, version,
    made: dB(rms(made, FROM, TO) / rms(rest, FROM, TO)),
    phone: over(bandPowers(made, above)[0], bandPowers(rest, above)[0]),
    bands: over(low, high),
    swing: swing(whole.samples),
    level: dB(rms(whole.samples, FROM, TO) / rms(input, FROM, TO)),
    gains: [whole.levelGain, whole.peakGain, whole.toneGain].map(dB),
  };
}

/** The scenes' levels in dB along the slider, laid once, with no course. */
const STEPS = [0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95];
const climb = (on) => ({ on, levels: STEPS.map((intensity) => dB(rms(renderAt(scene(on), draftIn(0), intensity)))) });

/** What `held` adds to steady noise at `intensity`, before the guard: the open list's sound (`open`) less the same with the parameters of `held` at 0. */
function added(intensity, held) {
  const noise = steadyNoise();
  const profile = parsed(rawDraft('dmt')); // with its closed sound, for which the renderer gives `open`
  const [whole, rest] = [[], profile.sound.map((use) => held[use.effect.name] ?? {})].map((fixed) => renderSound(noise, RATE, profile, intensity, { fixed }).open);
  return minus(whole, rest);
}

/** How far the level of `sound` moves `pace` times a second, in dB: laid over itself beat by beat, each beat in 8 parts, from second 1 on. */
function swingAt(sound, pace) {
  const parts = new Float64Array(8);
  const whole = Math.floor((sound[0].length / RATE - 1) * pace) / pace;
  for (const x of sound) for (let n = RATE; n < (1 + whole) * RATE; n++) parts[Math.floor((((n / RATE) * pace) % 1) * 8)] += x[n] * x[n];
  return 10 * Math.log10(Math.max(...parts) / Math.min(...parts));
}

if (!isMainThread) {
  parentPort.postMessage(workerData.climb ? climb(workerData.on) : measure(workerData));
} else {
  const measuring = (job) => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: job });
    worker.once('message', resolve);
    worker.once('error', reject);
  });

  let measured = null;
  /** Every version on every scene, measured once, a worker thread each and as many at once as there are cores. */
  const all = () => {
    measured ??= (async () => {
      const jobs = PLACES.flatMap((on) => [0, 1, 2].map((version) => ({ on, version })));
      const out = new Array(jobs.length);
      let at = 0;
      const next = async () => {
        while (at < jobs.length) {
          const i = at++;
          out[i] = await measuring(jobs[i]);
        }
      };
      await Promise.all(Array.from({ length: Math.min(4, os.availableParallelism()) }, next));
      for (const one of out) console.log(`# | ${one.on} | ${one.version} | ${[one.made, one.phone, one.bands, one.swing, one.level, ...one.gains].map((v) => v.toFixed(1)).join(' | ')} |`);
      return out;
    })();
    return measured;
  };
  /** Fails with every figure that `holds` refuses, not the first alone. */
  const each = async (what, value, holds) => {
    const wrong = (await all()).filter((one) => !holds(one)).map((one) => `${one.on}, version ${one.version}: ${what} ${[value(one)].flat().map((v) => v.toFixed(1)).join(', ')} dB`);
    assert.deepEqual(wrong, []);
  };

  test("at the top the made sounds are 1 to 8 dB over the scene's own part, and over 300 Hz at most 6 dB under it", async () => {
    await each('the made sounds against the scene', (one) => one.made, (one) => one.made >= 1 && one.made <= 8);
    await each('over 300 Hz', (one) => one.phone, (one) => one.version !== 0 || one.phone >= -6);
  });

  test('90 to 180 Hz stands 8 dB or more over 2 to 6 kHz on the hillside, and over it on the moss path', async () => {
    await each('90 to 180 Hz against 2 to 6 kHz', (one) => one.bands, (one) => one.on === 'room' || one.bands >= (one.on === 'hillside' ? 8 : 0));
  });

  test('the level by tenths of a second swings by 7 dB or more', async () => {
    await each('the level swings by', (one) => one.swing, (one) => one.swing >= 7);
  });

  test('the guard takes nothing off the three scenes at the top', async () => {
    await each("the guard's gains", (one) => one.gains, (one) => one.version !== 0 || one.gains.every((gain) => gain > -0.05));
  });

  test('on the way in the made sounds pulse 6 times a second at 0.44 and 18 at 0.6, and no more at 0.76', () => {
    const made = { tinnitus: { drone: 0, whine: 0, crackle: 0 }, static: { amount: 0 } };
    // The other pace of each is no whole part of its own, which would be seen in it.
    const swings = [[0.44, 6], [0.44, 18], [0.6, 18], [0.6, 10], [0.76, 28]].map(([intensity, pace]) => {
      const swing = swingAt(added(intensity, made), pace);
      console.log(`# the made sounds at ${intensity} move by ${swing.toFixed(1)} dB, ${pace} times a second`);
      return swing;
    });
    const [early, earlyFast, late, lateSlow, gone] = swings;
    assert.ok(early >= 2, `at 0.44, 6 times a second: ${early.toFixed(1)} dB`);
    assert.ok(late >= 4, `at 0.6, 18 times a second: ${late.toFixed(1)} dB`);
    assert.ok(early >= 2 * earlyFast && late >= 2 * lateSlow, `each at its own pace: ${swings.map((v) => v.toFixed(1)).join(', ')} dB`);
    assert.ok(gone < 1, `at 0.76, 28 times a second: ${gone.toFixed(1)} dB`);
  });

  test('at its highest the noise lies under 2 kHz', () => {
    const noise = added(0.78, { static: { amount: 0 } });
    const size = 4096;
    const sums = [0, 0];
    for (const x of noise) {
      for (let at = RATE; at + size <= x.length; at += size) {
        const { re, im } = rfft(x.subarray(at, at + size).map((v, n) => v * (0.5 - 0.5 * Math.cos((2 * Math.PI * n) / size))), size);
        for (let k = 1; k < re.length; k++) sums[(k * RATE) / size < 2000 ? 0 : 1] += re[k] ** 2 + im[k] ** 2;
      }
    }
    const under = over(sums[0], sums[1]);
    console.log(`# at 0.78 the noise under 2 kHz is ${under.toFixed(1)} dB over what it has above`);
    assert.ok(under >= 8, `${under.toFixed(1)} dB`);
  });

  test("the scenes' level climbs from 0.55 to 0.95 with no fall of 0.5 dB or more", async () => {
    const wrong = [];
    for (const { on, levels } of await Promise.all(PLACES.map((on) => measuring({ on, climb: true })))) {
      console.log(`# | ${on} | ${levels.map((v) => v.toFixed(1)).join(' | ')} |`);
      levels.forEach((v, i) => { const most = Math.max(...levels.slice(0, i + 1)); if (most - v >= 0.5) wrong.push(`${on} at ${STEPS[i]}: ${(most - v).toFixed(1)} dB under a lower step`); });
    }
    assert.deepEqual(wrong, []);
  });

  test('over steady noise the top throbs by 3 dB or more once in 2 seconds, and intensity 0 is the very input', () => {
    const noise = steadyNoise();
    const raw = draftIn(0);
    for (const intensity of [0.95, 1]) {
      const swell = swellOf(renderAt(noise, raw, intensity), 0.5);
      console.log(`# the throb over steady noise at ${intensity}: ${swell.toFixed(1)} dB`);
      assert.ok(swell >= 3, `at ${intensity} it throbs by ${swell.toFixed(1)} dB`);
    }
    assert.ok(renderAt(noise, raw, 0) === noise);
  });
}
