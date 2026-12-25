// AU-29: what the DMT draft's top sounds like, in node, with no browser: the scene drowned under a buzz on 118 Hz, a tear of noise and
// a throb once in 2 seconds, where the made sounds used to stand 14 dB under the scene. At 0.95 with no course and nothing for the
// closed eyes, each of the page's three scenes laid three times end to end, seconds 5 to 30, versions 0 to 2 as the page takes them
// (`versioned`). The made sounds are what is left when the same render with the drone, the whine, the crackle and the noise held at 0
// is taken away.
//   - The made sounds are 1 to 8 dB over the scene's own part, and over 300 Hz, all that a small phone plays, at most 6 dB under it.
//   - 90 to 180 Hz stands 8 dB or more over 2 to 6 kHz on the hillside, and over it at all on the moss path.
//   - The level by tenths of a second swings by 7 dB or more, and over steady noise it throbs by 3 dB or more once in 2 seconds.
//   - The guard takes nothing off the three scenes. Intensity 0 is the very input.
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

if (!isMainThread) {
  parentPort.postMessage(measure(workerData));
} else {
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
          out[i] = await new Promise((resolve, reject) => {
            const worker = new Worker(new URL(import.meta.url), { workerData: jobs[i] });
            worker.once('message', resolve);
            worker.once('error', reject);
          });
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
