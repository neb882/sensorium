// AU-29: the closed eyes over a song, in node, with no browser. A song's bass drum has a little under 30 Hz, which nobody hears.
// The rooms and combs of the closed sound lifted it until the loudness guard turned the whole song down. Two songs made here,
// levelled as the page levels them, 30 seconds with 10 up and 10 down, at 44,100 a second, version 0:
//   - Each of the five drafts at the intensity it opens on: wherever the closed sound's weight (`blinkSpans`) is at least 0.95 of its
//     top for more than a second, the sound over 100 Hz is 0 to 6 dB over the same seconds of the open sound, and the guard takes no
//     more than 3.5 dB off the track.
//   - The DMT draft's button (`closedSteps`), seconds 10.6 to 15: the same 0 to 6 dB.
//   - At DMT's top the scene drowns, and a song with it, but not wholly: at 0.95 with no course and no closed eyes, `band` laid over
//     itself beat by beat, in 24 parts, still moves its level by 2 dB or more. At 0.7, 0.75 and 0.8, on the way in, both songs keep at
//     least as much of their beat as at 0.95, and the guard's three gains together take at most 1 dB off them.
// It prints the figures of docs/reports/AU-29.md. The bounds are guessed: nobody listens to anything here.
//
// Broken to prove it: the cut (`lowCut` of lib/sound/render.js) taken out fails both; the report has each line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { uv } from './support.mjs';
import { RATE, dB, parsed, rawDraft, rms } from './scenetools.mjs';
import { caps, guard, level } from '../lib/sound/guard.js';
import { blinkSpans, closedSteps, renderSteps } from '../lib/sound/render.js';

const OPENS = { psilocybin: 0.5, lsd: 0.5, dmt: 0.95, ketamine: 0.7, deliriants: 0.7 };
const COURSE = { rise: 10, fall: 10 };
const SONGS = ['band', 'beat'];

/** Thirty seconds of a song at 100 beats a minute, made here: `band` has chords, a bass, a tune and drums, `beat` a bass and drums. */
function song(kind, seconds = 30, rate = 44100) {
  const beat = 0.6, size = seconds * rate, L = new Float64Array(size), R = new Float64Array(size), TAU = 2 * Math.PI;
  const level = { band: { chord: 0.1, bass: 0.2, tune: 0.16 }, beat: { chord: 0, bass: 0.25, tune: 0 } }[kind];
  const pitch = (note) => 440 * 2 ** ((note - 69) / 12);
  let s = 987654321;
  const noise = () => (s = (s * 16807) % 2147483647) / 1073741823.5 - 1;
  const partials = (f, t, n, fall) => { let v = 0; for (let h = 1; h <= n; h++) v += Math.sin(TAU * f * h * t) / h ** fall; return v; };
  const add = (at, lasts, wave, l, r) => {
    const from = Math.round(at * rate), n = Math.min(Math.round(lasts * rate), size - from);
    for (let i = 0; i < n; i++) { const v = wave(i / rate); L[from + i] += v * l; R[from + i] += v * r; }
  };
  const chords = [[57, 60, 64, 69], [53, 57, 60, 65], [48, 55, 60, 64], [55, 59, 62, 67]]; // A minor, F, C, G
  const tune = [[76, 0, 1], [74, 1, 0.5], [72, 1.5, 0.5], [74, 2, 1], [76, 3, 1], [77, 4, 1.5], [76, 5.5, 0.5], [72, 6, 2], [79, 8, 1], [76, 9, 1], [72, 10, 1], [76, 11, 1], [74, 12, 1.5], [71, 13.5, 0.5], [67, 14, 2]];
  for (let bar = 0; bar * 4 * beat < seconds; bar++) {
    const start = bar * 4 * beat, chord = chords[bar % 4];
    if (level.chord) chord.forEach((note, k) => add(start, 4 * beat, (t) => {
      let v = 0;
      for (let h = 1; h <= 8; h++) v += Math.sin(TAU * pitch(note) * h * t * (1 + 0.0007 * (h % 2))) / h ** 1.6;
      return v * Math.min(1, t / 0.02) * Math.min(1, (4 * beat - t) / 0.03) * (0.6 + 0.4 * Math.exp(-t * 1.5));
    }, level.chord * (1 - (k - 1.5) / 4 * 0.7), level.chord * (1 + (k - 1.5) / 4 * 0.7)));
    const low = pitch(chord[0] - (chord[0] > 54 ? 24 : 12));
    for (let k = 0; k < 8; k++) add(start + k * beat / 2, beat / 2, (t) => partials(low, t, 6, 1.3) * Math.min(1, t / 0.005) * Math.exp(-t * 4) * Math.min(1, (beat / 2 - t) / 0.01), level.bass, level.bass);
    for (let k = 0; k < 4; k++) {
      const at = start + k * beat;
      if (k % 2 === 0) add(at, 0.25, (t) => 0.8 * Math.sin(TAU * (50 * t + 110 * (1 - Math.exp(-t * 35)) / 35)) * Math.exp(-t * 14) * Math.min(1, t / 0.001), 1, 1);
      else add(at, 0.2, (t) => (0.38 * noise() * Math.exp(-t * 22) + 0.25 * Math.sin(TAU * 190 * t) * Math.exp(-t * 28)) * Math.min(1, t / 0.001), 1, 1);
      for (const half of [0, 0.5]) { let before = 0; add(at + half * beat, 0.06, (t) => { const x = noise(), y = x - before; before = x; return 0.11 * y * Math.exp(-t * 70); }, 0.7, 1.1); }
    }
  }
  if (level.tune) for (let round = 0; round * 16 * beat < seconds; round++) for (const [note, at, lasts] of tune) {
    const long = lasts * beat * 0.95;
    add((round * 16 + at) * beat, long, (t) => partials(pitch(note), t, 6, 1.4) * Math.min(1, t / 0.008) * Math.exp(-t * 1.8) * Math.min(1, (long - t) / 0.02), level.tune, level.tune * 0.8);
  }
  let peak = 0;
  for (const x of [L, R]) for (const v of x) peak = Math.max(peak, Math.abs(v));
  return [L, R].map((x) => x.map((v) => v * 10 ** (-1 / 20) / peak)); // its loudest sample at -1 dB, as a finished song's
}

const run = (steps) => { for (;;) { const step = steps.next(); if (step.done) return step.value; } };

/** `sound` over 100 Hz: a Butterworth high-pass of four poles, from silence. */
function over100(sound) {
  const w = (2 * Math.PI * 100) / RATE;
  return sound.map((x) => [0.5412, 1.3066].reduce((heard, q) => {
    const alpha = Math.sin(w) / (2 * q), a0 = 1 + alpha, b = (1 + Math.cos(w)) / 2;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    return heard.map((v) => {
      const y = (b * (v - 2 * x1 + x2) + 2 * Math.cos(w) * y1 - (1 - alpha) * y2) / a0;
      [x2, x1, y2, y1] = [x1, v, y1, y];
      return y;
    });
  }, x));
}

/** The stretches, in seconds, where the closed sound's weight is at least 0.95 of its top for more than a second. */
function shutFor(profile, intensity, size) {
  const spans = blinkSpans(profile, intensity, size, RATE, COURSE);
  const top = spans.reduce((most, { weight }) => weight.reduce((a, w) => Math.max(a, w), most), 0);
  const out = [];
  for (const { first, weight } of spans) {
    let from = null;
    for (let i = 0; i <= weight.length; i++) {
      if (i < weight.length && weight[i] >= 0.95 * top) from ??= i;
      else if (from !== null) {
        if (i - from > RATE) out.push([(first + from) / RATE, (first + i) / RATE]);
        from = null;
      }
    }
  }
  return out;
}

/** How far the level moves within a beat, in dB: seconds 6 to 30 of `sound` laid over one another beat by beat, each beat in 24 parts. */
function moves(sound) {
  const parts = new Float64Array(24);
  for (const x of sound) for (let n = 6 * RATE; n < 30 * RATE; n++) parts[Math.floor(((n / RATE / 0.6) % 1) * 24)] += x[n] * x[n];
  return 10 * Math.log10(Math.max(...parts) / Math.min(...parts));
}

/** What is left of the beat of a song in DMT at one intensity and in the song itself, and what the guard takes off it. */
function beatLeft({ kind, intensity }) {
  const input = level(song(kind), RATE).samples;
  const raw = rawDraft('dmt');
  delete raw.closed.sound;
  const got = run(renderSteps(input, RATE, parsed(raw), intensity));
  return { kind, intensity, itself: moves(input), left: moves(got.samples), gain: dB(got.levelGain * got.peakGain * got.toneGain) };
}

/** All that is measured of one draft on one song. */
function measure({ draft, kind, recordings, intensity: at }) {
  if (draft === 'the beat') return beatLeft({ kind, intensity: at });
  const intensity = OPENS[draft];
  const profile = parsed(rawDraft(draft));
  const input = level(song(kind), RATE).samples;
  const options = { ...COURSE, recordings };
  const limits = caps(input, RATE);
  const both = run(renderSteps(input, RATE, profile, intensity, options));
  // The track with `closed.sound` left out is the open list's under the guard (held by sound-closed.test.mjs).
  const open = over100(guard(both.open, RATE, { limits }).samples);
  const heard = over100(both.samples);
  const louder = (sound, from, to) => dB(rms(sound, from, to) / rms(open, from, to));
  const found = shutFor(profile, intensity, input[0].length).map(([from, to]) => ({ from, to, over: louder(heard, from, to) }));
  const out = { draft, kind, found, gain: dB(both.levelGain) };
  if (draft === 'dmt') {
    const button = run(closedSteps(both.open, input, RATE, profile, intensity, options));
    out.button = { over: louder(over100(button.samples), 10.6, 15), gain: dB(button.levelGain) };
  }
  return out;
}

if (!isMainThread) {
  parentPort.postMessage(measure(workerData));
} else {
  /** The four readings the deliriant draft's voices are cut from, as the Python reads them. */
  const readings = () => {
    const got = uv(['python', 'web/tests/sound_values.py', 'recordings'], { encoding: 'buffer' });
    const end = got.indexOf(10);
    const { lengths } = JSON.parse(got.subarray(0, end).toString('utf8'));
    const all = new Float64Array(got.buffer.slice(got.byteOffset + end + 1, got.byteOffset + got.length));
    let at = 0;
    return lengths.map((n) => all.slice(at, (at += n)));
  };

  const measuring = (job) => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: job });
    worker.once('message', resolve);
    worker.once('error', reject);
  });

  /** What is measured of each of `jobs`, a worker thread each and as many at once as there are cores; the results in the jobs' order. */
  const together = async (jobs) => {
    const out = new Array(jobs.length);
    let at = 0;
    const next = async () => { while (at < jobs.length) { const i = at++; out[i] = await measuring(jobs[i]); } };
    await Promise.all(Array.from({ length: Math.min(4, os.availableParallelism()) }, next));
    return out;
  };

  let measured = null;
  /** Every draft on both songs, measured once, a worker thread each and as many at once as there are cores. */
  const all = () => {
    measured ??= (async () => {
      const recordings = readings();
      const jobs = Object.keys(OPENS).flatMap((draft) => SONGS.map((kind) => ({ draft, kind })));
      return together(jobs.map((job) => ({ ...job, recordings })));
    })();
    return measured;
  };

  test('behind closed eyes a song is 0 to 6 dB over its open sound over 100 Hz, and the guard takes at most 3.5 dB off it', async () => {
    const wrong = [];
    let stretches = 0;
    for (const { draft, kind, found, gain } of await all()) {
      assert.ok(found.length, `${draft} on ${kind}: the eyes shut`);
      stretches += found.length;
      for (const { from, to, over } of found) {
        console.log(`# | ${draft} | ${kind} | ${from.toFixed(1)} to ${to.toFixed(1)} | ${over.toFixed(1)} | ${gain.toFixed(1)} |`);
        if (!(over >= 0 && over <= 6)) wrong.push(`${draft} on ${kind}, ${from.toFixed(1)} s: ${over.toFixed(1)} dB over the open sound`);
      }
      if (!(gain >= -3.5)) wrong.push(`${draft} on ${kind}: the guard takes ${(-gain).toFixed(1)} dB off it`);
    }
    assert.deepEqual(wrong, []);
    assert.equal(stretches, 12, "one stretch each, and two of ketamine's");
  });

  test("the button's sound for DMT on a song is 0 to 6 dB over the open sound over 100 Hz", async () => {
    const wrong = [];
    for (const { draft, kind, button } of await all()) {
      if (draft !== 'dmt') continue;
      console.log(`# | the button, dmt | ${kind} | 10.6 to 15 | ${button.over.toFixed(1)} | ${button.gain.toFixed(1)} |`);
      if (!(button.over >= 0 && button.over <= 6)) wrong.push(`${kind}: ${button.over.toFixed(1)} dB over the open sound`);
    }
    assert.deepEqual(wrong, []);
  });

  test("in DMT a song's beat is still heard: 2 dB or more of `band` at the top, and as much of both songs on the way in as there", async () => {
    const got = await together(SONGS.flatMap((kind) => [0.7, 0.75, 0.8, 0.95].map((intensity) => ({ draft: 'the beat', kind, intensity }))));
    const wrong = [];
    for (const { kind, intensity, itself, left, gain } of got) {
      console.log(`# | ${kind} | ${intensity} | within a beat ${itself.toFixed(1)} dB by itself | ${left.toFixed(1)} in DMT | the guard ${gain.toFixed(1)} |`);
      const top = got.find((one) => one.kind === kind && one.intensity === 0.95).left;
      if (intensity === 0.95) {
        if (kind === 'band' && !(left >= 2)) wrong.push(`${kind} at 0.95: it moves by ${left.toFixed(1)} dB`);
        continue;
      }
      if (!(left >= top)) wrong.push(`${kind} at ${intensity}: it moves by ${left.toFixed(1)} dB, and by ${top.toFixed(1)} at the top`);
      if (!(gain >= -1)) wrong.push(`${kind} at ${intensity}: the guard takes ${(-gain).toFixed(1)} dB off it`);
    }
    assert.deepEqual(wrong, []);
  });
}
