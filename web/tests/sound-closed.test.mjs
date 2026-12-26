// AU-28: what the closed eyes sound like, in node, with no browser: each of the five drafts over a 30-second course (10 seconds up,
// 10 down) of each of the page's three scenes, levelled as the page levels them, at 44,100 a second, version 0 and the
// draft's opening intensity. A blink's place is worked out here from the picture's own schedule (`Schedule` of effects/blinks.js).
//   - From the moment the closed picture has wholly arrived to the moment the lids start to open, the closed sound differs from
//     the open one by 3 dB or more (`difference` of tools/scene_sounds.mjs) and is within 5.5 dB of its level; more than 0.7
//     seconds from a blink every sample is the open sound's.
//   - The button's sound, from end to end, and every change to it and back, is under the five caps of the input.
//   - The weight is the closed picture's own; intensity 0 is the input; with no `closed.sound` the samples are what they were; a
//     saved video has the closed sound in its blink.
// It prints the figures of the table in docs/reports/AU-28.md. The bounds are guessed: nobody listens to anything here.
//
// Broken to prove it (docs/reports/AU-28.md has each line): the guard taken off the closed sound, the weight left at 0, the
// linger left out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { uv } from './support.mjs';
import { RATE, dB, parsed, rawDraft, rms, scene } from './scenetools.mjs';
import { cells, difference } from '../../tools/scene_sounds.mjs';
import { courseDark, valuesOf } from '../lib/profile.js';
import { versionSeed } from '../lib/seed.js';
import { caps, channelLevels, guard, toneLevels, windowLevels } from '../lib/sound/guard.js';
import { MODULES, blinkSpans, closedSteps, renderSound, renderSteps } from '../lib/sound/render.js';
import { usesRecorded } from '../lib/sound/voices.js';
import { crossfade, joined } from '../lib/sound/compose.js';
import { soundToWrite } from '../lib/save-video.js';
import blinks, { Schedule, firstStart, floorGap, smooth } from '../effects/blinks.js';

const PLACES = ['hillside', 'moss', 'room'];
const OPENS = { psilocybin: 0.5, lsd: 0.5, dmt: 0.95, ketamine: 0.7, deliriants: 0.7 };
const COURSE = { rise: 10, fall: 10 };
const LAPS = 3;

const run = (steps) => {
  const started = performance.now();
  let step = steps.next();
  while (!step.done) step = steps.next();
  return { value: step.value, ms: performance.now() - started };
};
/** Sample for sample. [An assertion that shows two sounds side by side as it fails runs a machine out of memory.] */
const alike = (a, b) => a.length === b.length && a.every((x, c) => x.length === b[c].length && x.every((v, n) => v === b[c][n]));
const plain = (raw) => { const out = structuredClone(raw); delete out.closed.sound; return out; };
const course = (place) => scene(place).map((x) => { const out = new Float64Array(x.length * LAPS); for (let k = 0; k < LAPS; k++) out.set(x, k * x.length); return out; });

/** The picture's blinks in `seconds` of a clip: `{ start, close, shut }`, from the schedule the picture lays. */
function blinksIn(profile, intensity, seconds) {
  const place = profile.effects.findIndex((use) => use.effect.name === 'blinks');
  const values = valuesOf(profile.effects[place], intensity, {}, 0, intensity);
  const { close, shut } = values;
  const schedule = new Schedule(versionSeed(0, place, 'blinks'));
  schedule.event(seconds, values.every, values.uneven, floorGap(close, shut), firstStart(close, shut, values.first));
  return { place, values, blinks: schedule.starts.filter((start) => start < seconds).map((start) => ({ start, close, shut })) };
}

/** How far a sound is over each of the five caps of `input`, at the worst: over 1 is louder than it may be. */
function overCaps(sound, limits) {
  const tone = toneLevels(sound, RATE);
  const most = (lists) => Math.max(...lists.map((list) => list.reduce((a, v) => Math.max(a, v), 0)));
  return {
    level: most([windowLevels(sound, RATE)]) / limits.cap,
    channel: most(channelLevels(sound, RATE)) / limits.channelCap,
    peak: most(sound.map((x) => x.map(Math.abs))) / limits.ceiling,
    tone: tone.short / limits.toneCap,
    held: tone.held / limits.heldCap,
  };
}

/** All that is measured of one draft on one scene. */
function measure({ draft, scene: on, recordings }) {
  const intensity = OPENS[draft];
  const profile = parsed(rawDraft(draft));
  const input = course(on);
  const limits = caps(input, RATE);
  const options = { ...COURSE, recordings };
  const both = run(renderSteps(input, RATE, profile, intensity, options));
  const open = guard(both.value.open, RATE, { limits }); // the open track: the list with the key left out gives it (held below)
  const spare = run(closedSteps(both.value.open, input, RATE, profile, intensity, options));
  const seconds = input[0].length / RATE;
  const { arrive, linger } = profile.closed;
  const found = [];
  const near = [];
  const { place, blinks: laid } = blinksIn(profile, intensity, seconds);
  for (const { start, close, shut } of laid) {
    near.push([start - 0.7, start + close + shut + Math.max(close, linger) + 0.7]);
    // At 0, as the course climbs and comes down, a blink does not shut the view; nor does one hold it to its end where the level falls too low on the way (the deliriants'
    // second, from 24 seconds, is open again at 25: DR-25). What is measured is what is heard while the lids are shut, from one end to the other.
    const shuts = (at) => valuesOf(profile.effects[place], courseDark(intensity, at, { ...COURSE, length: seconds }, profile.comedown, profile.comeup).intensity, {}, start, intensity).closed >= 0.5;
    if (start < 0 || !shuts(start + close + arrive) || !shuts(start + close + shut)) continue;
    const cut = (sound) => sound.map((x) => x.subarray(Math.round((start + close + arrive) * RATE), Math.round(Math.min(seconds, start + close + shut) * RATE)));
    const [a, b] = [cut(open.samples), cut(both.value.samples)];
    found.push({ from: start + close, to: start + close + shut, open: dB(rms(a)), closed: dB(rms(b)), apart: difference(cells(a), cells(b)) });
  }
  let outside = 0;
  both.value.samples.forEach((x, c) => {
    const y = open.samples[c] ?? open.samples[0];
    for (let n = 0; n < x.length; n++) if (x[n] !== y[n] && !near.some(([from, to]) => n >= from * RATE && n <= to * RATE)) outside += 1;
  });
  // The button: the closed sound from end to end, a press at 12 seconds and the releases.
  const shut = spare.value.samples;
  const worst = { blink: overCaps(both.value.samples, limits), button: overCaps(shut, limits) };
  if (on === 'hillside') {
    const change = (one, other, fade) => overCaps(crossfade(one, other, 12 * RATE, RATE, limits, Math.round(fade * RATE)).samples, limits);
    worst['a press'] = change(both.value.samples, shut, 0.6);
    worst['a release over 0.3 s'] = change(shut, both.value.samples, 0.3);
    worst['a release over 1.5 s'] = change(shut, both.value.samples, 1.5);
  }
  const gains = ({ levelGain, peakGain, toneGain }) => [levelGain, peakGain, toneGain];
  return { draft, scene: on, found, outside, worst, gains: { open: gains(open), blink: gains(both.value), button: gains(spare.value) }, ms: { both: both.ms, spare: spare.ms } };
}

if (!isMainThread) {
  parentPort.postMessage(measure(workerData));
} else {
  /** The four readings the deliriant draft's voices are cut from, as the Python reads them. */
  const recordings = (() => {
    const got = uv(['python', 'web/tests/sound_values.py', 'recordings'], { encoding: 'buffer' });
    const end = got.indexOf(10);
    const { lengths } = JSON.parse(got.subarray(0, end).toString('utf8'));
    const all = new Float64Array(got.buffer.slice(got.byteOffset + end + 1, got.byteOffset + got.length));
    let at = 0;
    return lengths.map((n) => all.slice(at, (at += n)));
  })();

  let measured = null;
  /** Every draft on every scene, measured once, a worker thread each and as many at once as there are cores. */
  const all = () => {
    measured ??= (async () => {
      const jobs = Object.keys(OPENS).flatMap((draft) => PLACES.map((on) => ({ draft, scene: on })));
      const out = [];
      const next = async () => {
        for (let job = jobs.shift(); job; job = jobs.shift()) {
          out.push(await new Promise((resolve, reject) => {
            const worker = new Worker(new URL(import.meta.url), { workerData: { ...job, recordings } });
            worker.once('message', resolve);
            worker.once('error', reject);
          }));
        }
      };
      await Promise.all(Array.from({ length: Math.min(4, os.availableParallelism()) }, next));
      return out.sort((a, b) => Object.keys(OPENS).indexOf(a.draft) - Object.keys(OPENS).indexOf(b.draft) || PLACES.indexOf(a.scene) - PLACES.indexOf(b.scene));
    })();
    return measured;
  };

  test('behind the lids each draft is 3 dB or more from its open sound and within 5.5 dB of its level, and nothing changes more than 0.7 seconds from a blink', async () => {
    const gains = (list) => list.map((g) => g.toFixed(2)).join(' ');
    for (const one of await all()) {
      const what = `${one.draft} on ${one.scene}`;
      assert.equal(one.found.length, 1, `${what}: the blinks in the course`);
      for (const { from, to, open, closed, apart } of one.found) {
        console.log(`# | ${one.draft} | ${one.scene} | ${from.toFixed(1)} to ${to.toFixed(1)} | ${open.toFixed(1)} | ${closed.toFixed(1)} | ${apart.toFixed(2)} | ${gains(one.gains.open)} | ${gains(one.gains.blink)} | ${gains(one.gains.button)} | ${one.ms.both.toFixed(0)} | ${one.ms.spare.toFixed(0)} |`);
        assert.ok(apart >= 3, `${what}: ${apart.toFixed(2)} dB from the open sound`);
        assert.ok(Math.abs(closed - open) <= 5.5, `${what}: ${(closed - open).toFixed(2)} dB louder than the open sound`);
      }
      assert.equal(one.outside, 0, `${what}: samples changed away from a blink`);
    }
  });

  test('the sound with its blinks, the button\'s sound, and on the hillside every change to that and back, are under the five caps of the input', async () => {
    for (const one of await all()) {
      for (const [which, levels] of Object.entries(one.worst)) {
        for (const [cap, over] of Object.entries(levels)) assert.ok(over <= 1 + 1e-9, `${one.draft} on ${one.scene}, ${which}: ${over} times the ${cap} cap`);
      }
    }
  });

  test('a change of 0.3, 0.6 or 1.5 seconds between two guarded tracks whose loud parts lie either side of it is under the five caps, which it would be over by itself', () => {
    const seconds = 24;
    const at = 10;
    const draw = (seed) => { let s = seed; return Float64Array.from({ length: seconds * RATE }, () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; }); };
    const noise = [draw(12345), draw(54321)];
    const tone = (n) => Math.sin((2 * Math.PI * 6000 * n) / RATE);
    const sound = (level) => noise.map((x) => x.map((v, n) => level(n / RATE, v, tone(n))));
    // The input is loud for 4 seconds, noise and a high tone, so that its cap over 8 seconds is lower than what 4 may hold.
    const full = (v, h) => 0.5 * v + 0.2 * h;
    const input = sound((t, v, h) => (t < 4 ? full(v, h) : 0.02 * v));
    for (const x of input) x[RATE] = 0.95; // one click, so that a burst is held by its level and not by its peak
    const limits = caps(input, RATE);
    const under = (samples, what) => { for (const [cap, over] of Object.entries(overCaps(samples, limits))) assert.ok(over <= 1 + 1e-9, `${what}: ${over} times the ${cap} cap`); };
    for (const fade of [0.3, 0.6, 1.5]) {
      const size = Math.round(fade * RATE);
      // A burst round the start of the change and one a little after it, inside one window of 0.4 seconds; and the input's own noise and tone for 4 seconds on each side.
      const pairs = {
        burst: [sound((t, v) => (t >= at - 0.03 && t < at + 0.05 ? 2 : 0.02) * v), sound((t, v) => (t >= at + 0.29 && t < at + 0.37 ? 2 : 0.02) * v)],
        tone: [sound((t, v, h) => 0.02 * v + (t >= at - 4 && t < at ? full(v, h) : 0)), sound((t, v, h) => 0.02 * v + (t >= at + fade && t < at + fade + 3.5 ? full(v, h) : 0))],
      };
      const worst = { level: 0, channel: 0, peak: 0, tone: 0, held: 0 };
      for (const [which, pair] of Object.entries(pairs)) {
        const [old, next] = pair.map((one) => guard(one, RATE, { limits }).samples);
        const bare = overCaps(joined(old, next, at * RATE, size), limits);
        for (const cap of Object.keys(worst)) worst[cap] = Math.max(worst[cap], bare[cap]);
        under(crossfade(old, next, at * RATE, RATE, limits, size).samples, `the ${which} over ${fade} s`);
      }
      console.log(`# over ${fade} s, with neither guard nor hold: ${Object.entries(worst).map(([cap, over]) => `${cap} ${over.toFixed(2)}`).join(', ')} of the caps`);
      assert.ok(worst.held > 1.1, `over ${fade} s the two tones alone are ${worst.held} of the held cap`);
      if (fade < 1) for (const cap of ['level', 'channel', 'tone']) assert.ok(worst[cap] > 1.03, `over ${fade} s the two bursts alone are ${worst[cap]} of the ${cap} cap`);
    }
  });

  test('a closed entry is worked half a second before its blink, on the open sound with nothing under 30 Hz, with the input as its source and a seed of its own for each version', () => {
    const rate = 16000;
    const seconds = 6;
    const input = scene('moss').map((x) => x.subarray(0, seconds * rate));
    const use = (effect, params) => ({ effect, standing: 'guessed', source: 'test', params });
    const raw = {
      format: 1, name: 'closed-list-test', class: 'test', about: 'A profile for the tests. It stands for no substance.',
      effects: [use('blinks', { closed: [[0, 0], [1, 1]], every: [[0, 20]], uneven: [[0, 0]], close: [[0, 0.4]], shut: [[0, 1.5]], first: [[0, 2]] })],
      // The open list turns the sound down, so that a source read from it would make the band quieter.
      sound: [use('auditory-suppression', { quieting: [[0, 0], [1, 0.9]] })],
      closed: { arrive: 0.5, linger: 1, effects: [], sound: [use('auditory-distortion', { room: [[0, 0], [1, 1]], decay: [[0, 3]], damping: [[0, 0.4]], keep: [[0, 1]] }), use('static', { amount: [[0, 0], [1, 0.6]], low: [[0, 200]], high: [[0, 900]], every: [[0, 0]], width: [[0, 1]] })] },
    };
    const profile = parsed(raw);
    const limits = caps(input, rate);
    // The open sound with nothing under 30 Hz (AU-29), worked here: two high-pass sections by the cookbook's formulas, each as if its
    // first sample had always been there.
    const W = (2 * Math.PI * 30) / rate;
    const highPass = (x, q) => {
      const alpha = Math.sin(W) / (2 * q);
      const y = new Float64Array(x.length);
      const [inAt, outAt] = [(n) => x[Math.max(0, n)], (n) => (n < 0 ? 0 : y[n])];
      const [gain, one, two] = [(1 + Math.cos(W)) / 2 / (1 + alpha), (-2 * Math.cos(W)) / (1 + alpha), (1 - alpha) / (1 + alpha)];
      for (let n = 0; n < x.length; n++) y[n] = gain * (inAt(n) - 2 * inAt(n - 1) + inAt(n - 2)) - one * outAt(n - 1) - two * outAt(n - 2);
      return y;
    };
    const noLow = (sound) => sound.map((x) => highPass(highPass(x, 0.5412), 1.3066));
    // The entries worked here, from what the order says of them: their curves hold one value, so each is a constant.
    const work = (sound, source, version) => profile.closed.sound.reduce((heard, one, i) => {
      const held = valuesOf(one, 1, {}, 0, 1);
      const values = {
        one: (name, from, to) => new Float64Array(to - from).fill(held[name]),
        at: (name) => held[name],
        chunk: (from, to) => Object.fromEntries(Object.entries(held).map(([name, v]) => [name, new Float64Array(to - from).fill(v)])),
      };
      const { name } = one.effect;
      return MODULES.get(name).apply(heard, values, { rate, channels: heard.length, seed: versionSeed(version, i, `closed ${name}`), caps: limits, source, recordings: null, view: null });
    }, noLow(sound));
    for (const version of [0, 3]) {
      const got = renderSound(input, rate, profile, 1, { version });
      const [first, last] = [(2 - 0.5) * rate, (2 + 0.4 + 1.5 + 1) * rate];
      const cut = (sound) => sound.map((x) => x.subarray(first, last));
      const closed = work(cut(got.open), cut(input), version);
      const want = got.open.map((x) => Float64Array.from(x));
      const [span] = blinkSpans(profile, 1, input[0].length, rate, { version });
      assert.deepEqual([span.first, span.last], [first, last], 'half a second before the blink to the end of its linger');
      closed.forEach((y, c) => y.forEach((v, n) => { const w = span.weight[n]; if (w > 0) want[c][first + n] = (1 - w) * want[c][first + n] + w * v; }));
      assert.ok(alike(got.samples, guard(want, rate, { limits }).samples), `version ${version}: the blink`);
      assert.ok(alike(run(closedSteps(got.open, input, rate, profile, 1, { version })).value.samples, guard(work(got.open, input, version), rate, { limits }).samples), `version ${version}: the button`);
    }
  });

  test('the weight is the closed picture\'s own while the eyes are shut, and as they open the larger of the lids and the linger, times what it was', () => {
    for (const draft of Object.keys(OPENS)) {
      const profile = parsed(rawDraft(draft));
      const { arrive, linger } = profile.closed;
      const seconds = 30;
      const { place, values } = blinksIn(profile, 1, seconds);
      const picture = blinks.create({ program: () => null }, { seed: versionSeed(0, place, 'blinks') });
      const rate = 1000;
      const spans = blinkSpans(profile, 1, seconds * rate, rate, {});
      assert.ok(spans.length >= 1);
      for (let n = 0; n < seconds * rate; n += 7) {
        const { c, e, a, c0, e0 } = picture.view(values, { seconds: n / rate, repeat: false }, linger);
        let want = c * (arrive > 0 ? smooth(e / arrive) : 1);
        // While they open, `c` is the lids' part of the blink's own strength.
        if (c0 !== undefined) want = Math.max(c, c0 * (1 - smooth(a / linger))) * smooth(e0 / arrive);
        const span = spans.find(({ first, last }) => n >= first && n < last);
        assert.ok(Math.abs((span ? span.weight[n - span.first] : 0) - want) < 1e-9, `${draft} at ${n / rate} s: ${span?.weight[n - span.first]}, not ${want}`);
      }
    }
  });

  test('intensity 0 is the input, and without `closed.sound`, or with it all off, the samples are those of the open list', () => {
    const sound = scene('room').map((x) => x.subarray(0, 8 * RATE));
    for (const draft of Object.keys(OPENS)) {
      const profile = parsed(rawDraft(draft));
      assert.ok(renderSound(sound, RATE, profile, 0).samples === sound, `${draft}: the very input`);
      assert.ok(run(closedSteps(sound, sound, RATE, profile, 0)).value === null, `${draft}: the button changes nothing of it`);
    }
    const raw = rawDraft('deliriants');
    const without = renderSound(sound, RATE, parsed(plain(raw)), 0.7, { recordings });
    const off = structuredClone(raw);
    for (const entry of off.closed.sound) for (const name of Object.keys(entry.params)) if (['muffling', 'quieting', 'amount'].includes(name)) entry.params[name] = [[0, 0]];
    assert.ok(alike(renderSound(sound, RATE, parsed(off), 0.7, { recordings }).samples, without.samples), 'with every entry off');
    const withIt = renderSound(sound, RATE, parsed(raw), 0.7, { recordings });
    assert.ok(alike(guard(withIt.open, RATE, { limits: caps(sound, RATE) }).samples, without.samples), 'what the button starts from is the open list\'s, before the guard');
    assert.ok(!alike(withIt.samples, without.samples), 'and the list is heard');
  });

  test('a blink in which every closed entry is still off changes no sample, and does not take the low part off either', () => {
    const seconds = 30;
    const tones = Float64Array.from({ length: seconds * RATE }, (_, n) => 0.1 * Math.sin((2 * Math.PI * 25 * n) / RATE) + 0.1 * Math.sin((2 * Math.PI * 300 * n) / RATE));
    const sound = [tones, Float64Array.from(tones)];
    const raw = { ...rawDraft('ketamine'), sound: [] };
    raw.closed.sound = [{ effect: 'auditory-suppression', standing: 'guessed', source: 'test', params: { quieting: [[0, 0], [0.66, 0], [0.7, 0.3]] } }];
    raw.effects.find((entry) => entry.effect === 'blinks').params.uneven = [[0, 0]]; // two blinks in the 30 seconds, whatever the seed
    const profile = parsed(raw);
    const slow = { rise: 18, fall: 4 };
    // The first blink comes on the way up, under 0.66, and the second at the top.
    const spans = blinkSpans(profile, 0.7, sound[0].length, RATE, slow);
    assert.equal(spans.length, 2);
    const got = renderSound(sound, RATE, profile, 0.7, slow);
    assert.deepEqual([got.levelGain, got.peakGain, got.toneGain], [1, 1, 1], 'the guard takes nothing off, so that only the list can change a sample');
    const changed = ({ first, last }) => { let count = 0; for (let n = first; n < last; n++) if (got.samples[0][n] !== sound[0][n]) count += 1; return count; };
    assert.equal(changed(spans[0]), 0, 'samples changed in the first blink');
    assert.ok(changed(spans[1]) > RATE, 'and the second is heard');
  });

  test('the closed list is heard with no open list', () => {
    const sound = scene('hillside');
    const raw = { ...rawDraft('deliriants'), sound: [] };
    const got = renderSound(sound, RATE, parsed(raw), 0.7, { recordings });
    assert.equal(got.changed, true);
    assert.equal(usesRecorded(parsed(raw)), true, 'and the readings its voices are cut from are read for it');
    assert.equal(usesRecorded(parsed(plain(raw))), false);
    const cut = (channels, from, to) => channels.map((x) => x.subarray(from * RATE, to * RATE));
    assert.ok(alike(cut(got.samples, 0, 5), cut(sound, 0, 5)), 'before the blink it is the input');
    assert.ok(difference(cells(cut(sound, 8, 10)), cells(cut(got.samples, 8, 10))) > 3, 'and in it the closed sound');
  });

  test('a saved video has the closed sound in its blink and nowhere else', () => {
    const seconds = 20;
    const rate = RATE;
    const sound = course('hillside').map((x) => Float32Array.from(x.subarray(0, seconds * rate)));
    const buffer = { sampleRate: rate, numberOfChannels: 2, getChannelData: (c) => sound[c] };
    const write = (raw) => soundToWrite(buffer, seconds * rate, { on: true, level: false, profile: parsed(raw), intensity: 0.7 }, recordings);
    const raw = rawDraft('deliriants');
    const [saved, before] = [write(raw), write(plain(raw))];
    assert.equal(saved.changed, 'changed');
    const same = (from, to) => saved.planes.every((x, c) => { for (let n = from * rate; n < to * rate; n++) if (x[n] !== before.planes[c][n]) return false; return true; });
    assert.ok(same(0, 5) && same(14, seconds), 'away from the blink');
    assert.ok(!same(8, 11), 'in it');
    assert.equal(write({ ...raw, sound: [] }).changed, 'changed', 'and with no open list');
  });
}
