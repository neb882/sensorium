// HK-21: the voices' phrases made a slice a block in the stream of the page's sounds for headphones (web/lib/sound/stream.js,
// auditory-hallucination.js's `maker`). In node, with the four readings as the Python reads them: the deliriant draft's
// stream at 1, version 0, over 40 seconds of a made quiet room, is the same sample for sample whether `ahead` paces the
// phrases or `make` makes each phrase whole when it is wanted; and from the stream's second 1 on no block does more than
// a bound of the voices' work, counted in whisper frames (`FRAME_WORK`). The room is made here from numbers and stands for
// nothing. Nobody listens to anything.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken to prove it: a
// slice of the turn to the rate that starts one sample late, and a whisper's slice that starts one frame late, each
// fail the sample-for-sample test (1,196,673 and 960,336 samples apart, the first at 1.000 s, where the fade-in
// starts); `ahead` making a phrase whole again fails the bound (510.19 whisper frames in one block).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { WEB, uv } from './support.mjs';
import { parseProfile } from '../lib/profile.js';
import { FILE_RATE, FRAME_WORK, phraseJob, recordedSound, recordingFor, schedule, traits } from '../lib/sound/auditory-hallucination.js';
import { RoomBlocks } from '../lib/sound/live.js';
import { Stream } from '../lib/sound/stream.js';
import { versionSeed } from '../lib/seed.js';

const EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'effects.json'), 'utf8'));
const SOUND_EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'sound-effects.json'), 'utf8'));

/** The four readings as the Python reads them, in the order of `RECORDINGS` (as live-sound.test.mjs gets them). */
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

/** The deliriant draft's `sound` list, the picture's effects left out (the stream reads only the sound). */
function deliriants() {
  const raw = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles/deliriants-draft.json'), 'utf8'));
  raw.effects = [];
  delete raw.closed;
  delete raw.choices;
  return parseProfile(raw, EFFECTS, () => true, null, SOUND_EFFECTS);
}
const DELIRIANTS = deliriants();

const RATE = 48000;
const SECONDS = 40;
// The most work of the voices in one block from second 1 on, in whisper frames. A whisper frame took about 0.32 ms on the
// machine of HK-21 at rest, so this is about 6 ms of work; the phrases made whole in one block took 40 to 180 ms (HK-21).
const MOST_WORK = 20;

/** The block measures of a quiet room of one channel, noise at 0.001, made by `RoomBlocks` in pieces of 128 samples. */
function quietRoom() {
  const size = RATE * SECONDS;
  const room = new Float64Array(size);
  let s = 1;
  for (let n = 0; n < size; n++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    room[n] = 0.001 * (2 * s / 2 ** 32 - 1);
  }
  const blocks = new RoomBlocks(RATE);
  const out = [];
  for (let at = 0; at < size; at += 128) {
    const m = blocks.feed([room.subarray(at, at + 128)]);
    const part = (x, k) => Array.from(x.subarray(k * m.channels, (k + 1) * m.channels));
    for (let k = 0; k < m.count; k++) out.push({ whole: part(m.whole, k), E: part(m.E, k), W: part(m.W, k), peak: part(m.peak, k) });
  }
  return out;
}

/** The stream over the room, a block at a time: { samples, stream, voices }. `paced` false takes `ahead` away. */
function play(measures, paced) {
  const stream = new Stream({ rate: RATE, profile: DELIRIANTS, version: 0, settings: { intensity: 1, fixed: [], rise: 0, offset: 0, on: true }, recordings: readings, record: true });
  const voices = stream.entries.find((e) => e.use.effect.name === 'auditory-hallucination').made;
  if (!paced) voices.ahead = null;
  const parts = [[], []];
  for (const m of measures) stream.push([m]).samples.forEach((x, c) => parts[c].push(x));
  const samples = parts.map((list) => {
    const all = new Float64Array(list.reduce((n, x) => n + x.length, 0));
    let o = 0;
    for (const x of list) { all.set(x, o); o += x.length; }
    return all;
  });
  return { samples, stream, voices };
}

test(`the deliriant draft's voices made a slice a block are the voices made whole, sample for sample, over ${SECONDS} s, and no block from second 1 on does more than ${MOST_WORK} whisper frames of their work`, { timeout: 600000 }, () => {
  const measures = quietRoom();
  const paced = play(measures, true);
  const whole = play(measures, false);
  for (const run of [paced, whole]) {
    assert.ok(run.voices.heard.whispers >= 1 && run.voices.heard.murmurs >= 1, `at least one whisper and one murmur were made (${JSON.stringify(run.voices.heard)})`);
  }
  let differ = 0, first = -1, loudest = 0;
  for (let c = 0; c < 2; c++) {
    assert.equal(paced.samples[c].length, whole.samples[c].length);
    for (let n = 0; n < paced.samples[c].length; n++) {
      loudest = Math.max(loudest, Math.abs(paced.samples[c][n]));
      if (paced.samples[c][n] !== whole.samples[c][n]) { differ += 1; if (first < 0 || n < first) first = n; }
    }
  }
  assert.ok(loudest > 1e-4, `the stream plays something (${loudest})`);
  assert.equal(differ, 0, `the paced voices differ from the voices made whole at ${differ} samples, the first at ${(first / RATE).toFixed(3)} s`);
  assert.deepEqual(paced.voices.heard, whole.voices.heard, 'the same phrases were made');
  assert.equal(paced.voices.work, whole.voices.work, 'the same work was done');

  // The most work of one block from second 1 on: before it a phrase may start with no time to spread its making.
  const work = paced.stream.record.work;
  const from = Math.round(RATE / paced.stream.b);
  let most = 0, at = from;
  for (let k = from; k < work.length; k++) if (work[k] > most) { most = work[k]; at = k; }
  const took = paced.stream.record.took;
  const slowest = Math.max(...took.slice(from));
  console.log(`# the voices' most work in one block from second 1 on: ${most.toFixed(2)} whisper frames (block ${at}, ${(at * paced.stream.b / RATE).toFixed(2)} s; it took ${took[at].toFixed(1)} ms here); made whole, ${Math.max(...whole.stream.record.work.slice(from)).toFixed(2)}; the longest block from second 1 on: ${slowest.toFixed(1)} ms paced, ${Math.max(...whole.stream.record.took.slice(from)).toFixed(1)} ms made whole; ${JSON.stringify(paced.voices.heard)}`);
  assert.ok(most > 0 && most <= MOST_WORK, `the voices did ${most.toFixed(2)} whisper frames of work in one block (${(at * paced.stream.b / RATE).toFixed(2)} s)`);
});

test('a phrase\'s making counts the work its `total` says, and in slices gives the samples of one call', () => {
  const seed = versionSeed(0, 3, 'auditory-hallucination');
  const voices = traits(seed);
  const read = (key) => ({ voices: 6, talk: 1, whisper: 0.5, near: 0.4, spread: 0.7, vary: 0.4, deep: 7 })[key];
  const phrases = schedule(seed, 12, read);
  assert.ok(phrases.some((p) => p.whisper) && phrases.some((p) => !p.whisper), 'whispers and murmurs');
  for (const phrase of phrases.slice(0, 6)) {
    const recording = readings[recordingFor(phrase.voice, voices)];
    const job = phraseJob(phrase, voices, seed, RATE, recording);
    let calls = 0;
    while (job.result === undefined) { job.work(FRAME_WORK / 4 + calls); calls += 1; }
    assert.equal(job.spent, job.total, 'all the work counted');
    assert.ok(calls > 3, `made in ${calls} slices`);
    assert.deepEqual(job.result, recordedSound(phrase, voices, seed, RATE, recording), 'the samples of one call');
  }
});
