// AU-26: what tells each draft's sound from the others', measured in node, with no browser, over the page's own scenes levelled
// as the page levels them, at 44,100 a second and version 0: LSD's and psilocybin's echoes of the hillside's first call, 178 and
// 300 ms after it; the swell of LSD's and ketamine's sound over steady noise; the hums of LSD and psilocybin, where a phone's
// speaker plays them; the deliriant heart and knocks over the muffled room; how far the drafts are from the input and from
// one another; what is lost on one speaker; and that each is under the caps and at most 3 dB quieter than before the order. The
// measures are in scenetools.mjs. "Beside the reference" is one maker's clip measured by a model: every bound here is
// guessed, and nobody listens to anything.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { uv } from './support.mjs';
import { caps, channelLevels, windowLevels } from '../lib/sound/guard.js';
import { rfft } from '../lib/sound/fft.js';
import { cells, difference } from '../../tools/scene_sounds.mjs';
import { RATE, SECONDS, copyAfter, dB, holding, lostInMono, loudestTenth, minus, rawDraft as draft, renderAt, rms, scene, steadyNoise, swellOf } from './scenetools.mjs';

/** A draft without its sound for the closed eyes (AU-28): this file is about the open sound, and a blink falls in its ten seconds. */
const rawDraft = (name) => { const raw = draft(name); delete raw.closed.sound; return raw; };

const PLACES = ['hillside', 'moss', 'room'];
// The level of each draft at 1 on each scene before AU-26, in dB of full scale, measured at commit d0ca59d.
const BEFORE = {
  psilocybin: [-25.01, -24.94, -24.62], lsd: [-24.43, -23.16, -23.86], dmt: [-28.58, -30.51, -29.08], ketamine: [-26.97, -30.80, -26.62], deliriants: [-24.72, -26.32, -25.05],
};

/** The four readings the deliriant draft's voices are cut from, as the Python reads them. */
const recordings = (() => {
  const got = uv(['python', 'web/tests/sound_values.py', 'recordings'], { encoding: 'buffer' });
  const end = got.indexOf(10);
  const { lengths } = JSON.parse(got.subarray(0, end).toString('utf8'));
  const all = new Float64Array(got.buffer.slice(got.byteOffset + end + 1, got.byteOffset + got.length));
  let at = 0;
  return lengths.map((n) => all.slice(at, (at += n)));
})();

const made = new Map();
/** A draft at 1 on a scene, made once. */
function top(name, place) {
  const key = `${name} ${place}`;
  if (!made.has(key)) made.set(key, renderAt(scene(place), rawDraft(name), 1, recordings));
  return made.get(key);
}

test('each draft at 1 is under the caps of each scene, loses at most 3 dB more on one speaker than the scene does, and is at most 3 dB quieter than before', () => {
  for (const name of Object.keys(BEFORE)) {
    PLACES.forEach((place, k) => {
      const what = `${name} on ${place}`;
      const sound = scene(place);
      const got = top(name, place);
      const limits = caps(sound, RATE);
      assert.ok(Math.max(...windowLevels(got, RATE)) <= limits.cap * (1 + 1e-9), `${what}: the loudest 0.4 seconds`);
      for (const one of channelLevels(got, RATE)) assert.ok(Math.max(...one) <= limits.channelCap * (1 + 1e-9), `${what}: one ear`);
      assert.ok(got.every((x) => x.every((v) => Math.abs(v) <= limits.ceiling)), `${what}: the largest sample`);
      const lost = lostInMono(got) - lostInMono(sound);
      assert.ok(lost <= 3, `${what}: ${lost.toFixed(2)} dB more is lost when the two channels are added`);
      const quieter = BEFORE[name][k] - dB(rms(got));
      assert.ok(quieter <= 3, `${what}: ${quieter.toFixed(2)} dB quieter than before`);
    });
  }
});

test('the drafts are told from the scene and from one another', () => {
  const of = new Map(['lsd', 'psilocybin', 'ketamine'].map((name) => [name, cells(top(name, 'hillside'))]));
  const input = cells(scene('hillside'));
  const least = (what, got, bound) => assert.ok(got >= bound, `${what}: ${got.toFixed(2)} dB, under ${bound}`);
  least('LSD changes the hillside', difference(input, of.get('lsd')), 2.2);
  least('psilocybin changes the hillside', difference(input, of.get('psilocybin')), 2.0);
  least('LSD and psilocybin', difference(of.get('lsd'), of.get('psilocybin')), 2.9);
  least('LSD and ketamine', difference(of.get('lsd'), of.get('ketamine')), 5.5);
  least('psilocybin and ketamine', difference(of.get('psilocybin'), of.get('ketamine')), 5.2);
});

test('the first call is echoed, 178 ms after it on LSD and 300 ms after it on psilocybin', () => {
  for (const [name, gap] of [['lsd', 178], ['psilocybin', 300]]) {
    // Within 40 ms of the gap, and then the strongest of all from 130 to 450 ms after the call: the two drafts' are not at one time.
    for (const [from, to] of [[gap - 40, gap + 40], [130, 450]]) {
      const copy = copyAfter(top(name, 'hillside'), from, to);
      assert.ok(copy, `${name}: nothing peaks ${from} to ${to} ms after the call`);
      assert.ok(copy.under >= 6 && copy.under <= 14, `${name}: the copy is ${copy.under.toFixed(1)} dB under the call`);
      assert.ok(Math.abs(copy.after - gap) <= 15, `${name}: the copy is ${copy.after} ms after the call`);
    }
    const own = copyAfter(scene('hillside'), gap - 40, gap + 40);
    assert.ok(own === null || own.under > 17, `the scene itself has a copy ${gap} ms after its call`);
  }
});

test('over steady noise the sound of LSD and ketamine swells by 3 dB or more, once in 2.4 and in 2.6 seconds', () => {
  const noise = steadyNoise();
  for (const [name, period] of [['lsd', 2.4], ['ketamine', 2.6]]) {
    const swell = swellOf(renderAt(noise, rawDraft(name), 1), 1 / period);
    assert.ok(swell >= 3, `${name}: ${swell.toFixed(2)} dB from top to bottom`);
    const flat = swellOf(renderAt(noise, holding(rawDraft(name), [['pulse', 'pulse', 0]]), 1), 1 / period);
    assert.ok(flat < 2, `${name}: ${flat.toFixed(2)} dB with no pulse`);
  }
});

test('the hums of LSD and psilocybin stand 15 to 22 dB under the sound, over 200 Hz, and are not there at 0.25', () => {
  const sound = scene('hillside');
  const size = 2 ** 18;
  for (const name of ['lsd', 'psilocybin']) {
    const without = holding(rawDraft(name), [['tinnitus', 'drone', 0]]);
    const hum = minus(top(name, 'hillside'), renderAt(sound, without, 1));
    const under = dB(rms(top(name, 'hillside')) / rms(hum));
    assert.ok(under >= 15 && under <= 22, `${name}: the hum is ${under.toFixed(1)} dB under the sound`);
    const first = Math.round((SECONDS * RATE - size) / 2);
    const { re, im } = rfft(hum[0].slice(first, first + size).map((v, n) => v * (1 - Math.cos((2 * Math.PI * n) / size))), size);
    let all = 0, high = 0;
    for (let k = 1; k < size / 2; k++) { const p = re[k] ** 2 + im[k] ** 2; all += p; if (k * RATE > 200 * size) high += p; }
    assert.ok(high > 0.8 * all, `${name}: ${(100 * high / all).toFixed(0)} percent of the hum is above 200 Hz`);
    const low = [rawDraft(name), without].map((raw) => renderAt(sound, raw, 0.25));
    assert.ok(minus(...low).every((x) => x.every((v) => v === 0)), `${name}: a hum at 0.25`);
  }
});

test('in the bedroom every beat and every run of knocks stands over the muffled room at 1, and is louder there than at 0.5', () => {
  const sound = scene('room');
  const raw = rawDraft('deliriants');
  const loudest = {};
  for (const intensity of [0.5, 1]) {
    const whole = intensity === 1 ? top('deliriants', 'room') : renderAt(sound, raw, intensity, recordings);
    const bed = renderAt(sound, holding(raw, [['knocks', 'amount', 0], ['heartbeat', 'amount', 0], ['auditory-hallucination', 'amount', 0], ['static', 'amount', 0], ['tinnitus', 'crackle', 0]]), intensity, recordings);
    for (const name of ['heartbeat', 'knocks']) {
      const alone = minus(whole, renderAt(sound, holding(raw, [[name, 'amount', 0]]), intensity, recordings));
      loudest[`${name} ${intensity}`] = loudestTenth(alone, 0, SECONDS - 0.1);
      if (intensity !== 1) continue;
      // A beat comes every 0.71 seconds, so each second holds one whole; the two runs of knocks start at about 2.5 and 9 seconds.
      const spans = name === 'heartbeat' ? Array.from({ length: 9 }, (_, k) => [k + 0.1, k + 0.9]) : [[2.3, 4], [8.8, 9.9]];
      for (const [from, to] of spans) {
        const over = dB(loudestTenth(alone, from, to) / rms(bed, Math.max(0, from - 0.3), Math.min(SECONDS, to + 0.3)));
        assert.ok(over > 0, `${name} from ${from} s: ${over.toFixed(1)} dB over the room`);
      }
    }
  }
  for (const name of ['heartbeat', 'knocks']) assert.ok(loudest[`${name} 1`] > loudest[`${name} 0.5`], `${name}: no louder at 1 than at 0.5`);
});
