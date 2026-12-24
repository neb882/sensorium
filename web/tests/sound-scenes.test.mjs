// AU-25: the sound of each of the page's own scenes (web/lib/sound/scenes.js), in node with no browser. Proved here, at 44,100
// and 48,000 a second: the three scenes differ; each is the same samples twice, at -40 dB, with no sample over 0.25, and once
// levelled its loudest 0.4 seconds is at most 3 dB over the old quiet room's; the hillside's three calls are where the list
// says, start softly, have the pitches listed, stand over the wind as the order asks and are not alike; the two ears hear
// different noise; intensity 0 through each of the five drafts gives the scene itself; the clip gives its own place's sound
// and makes it once. The loop: `closeLoop` by itself on a steady tone and a steady noise, the slow movements the same at 0 and
// at 10 seconds, no single sound near the join, and no step or gap across it in any scene. How long a scene takes to make is
// printed, and not held. Nobody listens to anything here.
//
// Broken to prove it: `closeLoop` without its crossfade fails the tone, the noise and the scenes' join; a movement whose
// values do not come round fails the movements' test; an attack of 5 ms fails the calls' test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { WEB } from './support.mjs';
import { parseProfile } from '../lib/profile.js';
import { prototypeEntries } from '../lib/prototypes.js';
import modules from '../effects/index.js';
import { TestClip } from '../lib/test-clip.js';
import { level, windowLevels } from '../lib/sound/guard.js';
import { rfft } from '../lib/sound/fft.js';
import { renderSound } from '../lib/sound/render.js';
import { room, LEVEL } from '../lib/sound/room.js';
import { FADE, SOUNDS, bandsOf, closeLoop, sceneSound } from '../lib/sound/scenes.js';

const PLACES = ['hillside', 'moss', 'room'];
const RATES = [44100, 48000];
const SECONDS = 10;
const dB = (ratio) => 20 * Math.log10(ratio);
const made = new Map(RATES.flatMap((rate) => PLACES.map((place) => [`${place} ${rate}`, sceneSound(place, rate, SECONDS, 2)])));
const scene = (place, rate) => made.get(`${place} ${rate}`);
const f64 = (sound) => sound.map((x) => Float64Array.from(x));
const largest = (sound) => sound.reduce((most, x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), most), 0);
const same = (a, b) => a.length === b.length && a.every((x, c) => x.length === b[c].length && x.every((v, n) => v === b[c][n]));

/** The mean square of a sound from second `from` to second `to`, over its channels. */
function power(sound, rate, from, to) {
  const first = Math.round(from * rate);
  const last = Math.round(to * rate);
  let sum = 0;
  for (const x of sound) for (let n = first; n < last; n++) sum += x[n] * x[n];
  return sum / ((last - first) * sound.length);
}

/** The mean square between two pitches from second `from` to second `to`, through a Hann window. */
function bandPower(sound, rate, from, to, low, high) {
  const first = Math.round(from * rate);
  const length = Math.round((to - from) * rate);
  const size = 2 ** Math.ceil(Math.log2(length));
  let sum = 0;
  for (const x of sound) {
    const cut = Float64Array.from({ length }, (_, n) => x[first + n] * (1 - Math.cos((2 * Math.PI * (n + 0.5)) / length)));
    const { re, im } = rfft(cut, size);
    for (let k = Math.ceil((low * size) / rate); k * rate < high * size; k++) sum += re[k] ** 2 + im[k] ** 2;
  }
  return sum / (length * size * sound.length); // the same constant for every span and band
}

/**
 * The strength and the pitch of a call, a value a sample, from 0.05 seconds before `at`: the louder channel turned down by `hertz` and
 * smoothed over 3 ms (strength) and 9 ms (pitch).
 */
function follow(sound, rate, at, seconds, hertz) {
  const first = Math.round((at - 0.05) * rate);
  const length = Math.round((seconds + 0.1) * rate);
  const energy = sound.map((x) => bandPower([x], rate, at, at + seconds, 2000, 2600));
  const x = sound[energy[0] >= energy[1] ? 0 : 1];
  const smooth = (values, span) => {
    const half = Math.round((span * rate) / 2);
    return values.map((_, n) => {
      let sum = 0;
      for (let k = n - half; k <= n + half; k++) sum += values[k] ?? 0;
      return sum / (2 * half + 1);
    });
  };
  const turn = (n) => (2 * Math.PI * hertz * n) / rate;
  const re = Float64Array.from({ length }, (_, n) => x[first + n] * Math.cos(turn(n)));
  const im = Float64Array.from({ length }, (_, n) => -x[first + n] * Math.sin(turn(n)));
  const a = smooth(re, 0.003), b = smooth(im, 0.003);
  const strength = a.map((v, n) => Math.hypot(v, b[n]));
  const c = smooth(re, 0.009), d = smooth(im, 0.009);
  const gap = Math.round(0.004 * rate);
  const pitch = c.map((_, n) => {
    if (n < gap || n + gap >= length) return hertz;
    const cross = d[n + gap] * c[n - gap] - c[n + gap] * d[n - gap];
    const along = c[n + gap] * c[n - gap] + d[n + gap] * d[n - gap];
    return hertz + (Math.atan2(cross, along) * rate) / (4 * Math.PI * gap);
  });
  return { strength, pitch, sample: (t) => Math.round((t - at + 0.05) * rate), second: (n) => at - 0.05 + n / rate };
}

test('the three scenes differ, are the same twice, and keep the level, the largest sample and the loudest moment', () => {
  for (const rate of RATES) {
    const heard = (sound) => { const all = level(f64(sound), rate); return { gain: all.gain, loudest: dB(Math.max(...windowLevels(all.samples, rate))) }; };
    const old = heard(room(rate, SECONDS, 2));
    const spectra = [];
    for (const place of PLACES) {
      const sound = scene(place, rate);
      assert.ok(sound.length === 2 && sound.every((x) => x instanceof Float32Array && x.length === SECONDS * rate), `${place} is as long as the clip`);
      assert.ok(sound.every((x) => x.every(Number.isFinite)), `${place} is made of numbers`);
      assert.ok(same(sound, sceneSound(place, rate, SECONDS, 2)), `${place} is the same samples twice`);
      const own = dB(Math.sqrt(power(sound, rate, 0, SECONDS)) / LEVEL);
      assert.ok(Math.abs(own) <= 0.01, `${place} is ${own} dB from the room's level`);
      assert.ok(largest(sound) <= 0.25, `the largest sample of ${place} is ${largest(sound)}`);
      const { gain, loudest } = heard(sound);
      console.log(`# ${place} at ${rate}: largest sample ${largest(sound).toFixed(3)}, levelled by ${gain.toFixed(2)}, loudest 0.4 s ${loudest.toFixed(2)} dB (the old room ${old.loudest.toFixed(2)})`);
      assert.ok(loudest <= old.loudest + 3, `the loudest 0.4 seconds of ${place} is ${loudest} dB, the old room's ${old.loudest}`);
      let cross = 0;
      for (let n = 0; n < sound[0].length; n++) cross += sound[0][n] * sound[1][n];
      cross /= Math.sqrt(power([sound[0]], rate, 0, SECONDS) * power([sound[1]], rate, 0, SECONDS)) * sound[0].length;
      assert.ok(Math.abs(cross) < 0.5, `the two ears of ${place} are ${cross} alike`);
      spectra.push([125, 250, 500, 1000, 2000, 4000, 8000].map((f) => 10 * Math.log10(bandPower(sound, rate, 0, SECONDS, f / Math.SQRT2, f * Math.SQRT2) / power(sound, rate, 0, SECONDS))));
    }
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) {
      const apart = spectra[a].reduce((sum, v, k) => sum + Math.abs(v - spectra[b][k]), 0) / spectra[a].length;
      assert.ok(apart > 2, `${PLACES[a]} and ${PLACES[b]} are ${apart} dB apart by octave`);
    }
  }
  assert.throws(() => sceneSound('beach', 44100), RangeError);
});

test('the hillside\'s three calls: where they fall, how they start, their pitch, and how far they stand over the wind', () => {
  const calls = SOUNDS.hillside;
  assert.deepEqual(calls.map((one) => one.at), [2.0, 5.1, 8.3]);
  for (const key of ['seconds', 'side', 'over', 'first', 'highest', 'fall', 'waver', 'attack', 'far']) {
    assert.equal(new Set(calls.map((one) => one[key])).size, 3, `no two calls have the same ${key}`);
  }
  assert.ok(calls[2].far > calls[1].far && calls[2].far > calls[0].far && calls[2].second < Math.min(calls[0].second, calls[1].second), 'the last is farther and duller');
  for (const rate of RATES) {
    const sound = scene('hillside', rate);
    for (const one of calls) {
      const what = `the call at ${one.at} s, at ${rate}`;
      assert.ok(one.seconds >= 0.15 && one.seconds <= 0.25, `${what} lasts ${one.seconds} s`);
      const end = one.at + one.seconds;
      // The wind beside it: as long a stretch just before, and one after what comes back from the slopes.
      const beside = (f) => (f(one.at - 0.05 - one.seconds, one.at - 0.05) + f(end + 0.35, end + 0.35 + one.seconds)) / 2;
      const over = 10 * Math.log10(bandPower(sound, rate, one.at, end, 2000, 2600) / beside((a, b) => bandPower(sound, rate, a, b, 2000, 2600)));
      const wind = beside((a, b) => power(sound, rate, a, b));
      const whole = 10 * Math.log10((power(sound, rate, one.at, end) - wind) / wind);
      assert.ok(over >= 20, `${what} is ${over} dB over the wind between 2.0 and 2.6 kHz`);
      assert.ok(whole >= 3 && whole <= 8, `${what} is ${whole} dB over the whole wind`);
      const heard = follow(sound, rate, one.at, one.seconds, (one.first + one.highest) / 2);
      // Its strength once it has come in, before it dies away: the rise is timed against that.
      const steady = heard.strength.slice(heard.sample(one.at + one.attack), heard.sample(end - one.release));
      const top = steady.reduce((sum, v) => sum + v, 0) / steady.length;
      const from = heard.second(heard.strength.findIndex((v) => v >= 0.1 * top));
      const to = heard.second(heard.strength.findIndex((v) => v >= 0.9 * top));
      assert.ok(Math.abs(from - one.at) <= 0.015, `${what} starts at ${from}`);
      assert.ok(to - from >= 0.015, `${what} takes ${to - from} s from a tenth of its strength to nine tenths`);
      const starts = heard.pitch[heard.sample(one.at + 0.01)];
      const body = heard.pitch.slice(heard.sample(one.at + 0.01), heard.sample(end - 0.04));
      const highest = Math.max(...body);
      const last = body.at(-1);
      console.log(`# ${what}: ${over.toFixed(1)} dB over the wind in its band, ${whole.toFixed(1)} over the whole, ${((to - from) * 1000).toFixed(0)} ms to rise, ${starts.toFixed(0)} Hz at first, ${highest.toFixed(0)} at most, ${last.toFixed(0)} near its end`);
      assert.ok(Math.abs(starts - one.first) <= 40, `${what} starts at ${starts} Hz, listed as ${one.first}`);
      assert.ok(Math.abs(highest - one.highest) <= 30, `${what} reaches ${highest} Hz, listed as ${one.highest}`);
      assert.ok(highest > 2200 && highest < 2400 && highest - starts > 90, `${what} rises to near 2,300 Hz`);
      assert.ok(last < highest - 20, `${what} falls a little`);
    }
  }
});

test('intensity 0 through each of the five drafts gives the scene itself', () => {
  const read = (file) => JSON.parse(fs.readFileSync(path.join(WEB, file), 'utf8'));
  const effects = read('effects.json');
  const catalogue = [...effects, ...prototypeEntries(modules, effects)];
  for (const name of ['psilocybin', 'lsd', 'dmt', 'ketamine', 'deliriants']) {
    const profile = parseProfile(read(`profiles/${name}-draft.json`), catalogue, (effect) => modules.some((m) => m.name === effect), null, read('sound-effects.json'));
    for (const place of PLACES) {
      const sound = f64(scene(place, 44100));
      assert.ok(same(renderSound(sound, 44100, profile, 0).samples, sound), `${name} at 0 on ${place}`);
    }
  }
});

test('the clip gives the sound of its own place, and makes it once', () => {
  const photo = { width: 64, height: 36, data: new Uint8ClampedArray(64 * 36 * 4) };
  for (const place of PLACES) {
    const first = new TestClip(photo, place).makeSound(44100);
    assert.ok(same(first, scene(place, 44100)), place);
    assert.equal(new TestClip(photo, place).makeSound(44100), first, `${place} is kept`);
    assert.ok(same(new TestClip(photo, place).makeSound(48000), scene(place, 48000)), `${place} at another rate is another sound`);
  }
});

/** The largest step from one sample to the next inside `x`, and the step from its last sample to its first. */
function steps(x) {
  let inside = 0;
  for (let n = 1; n < x.length; n++) inside = Math.max(inside, Math.abs(x[n] - x[n - 1]));
  return { inside, join: Math.abs(x[0] - x.at(-1)) };
}

test('closeLoop: a steady tone and a steady noise meet their own beginning with no step and no change of level', () => {
  const rate = 44100;
  const size = 2 * rate;
  const over = Math.round(FADE * rate);
  // 440.25 Hz is half way round after 2 seconds, so that a plain cut would jump by twice the tone's size.
  const tone = Float64Array.from({ length: size + over }, (_, n) => Math.cos((2 * Math.PI * 440.25 * n) / rate));
  const round = closeLoop(tone, size);
  assert.equal(round.length, size);
  const found = steps(round);
  assert.ok(found.join <= 1.5 * (2 * Math.PI * 440.25) / rate, `the tone jumps by ${found.join} at the join`);
  assert.equal(round.at(-1), tone[size - 1]);
  assert.ok(round.slice(over).every((v, n) => v === tone[over + n]), 'past the crossfade it is as it was');
  // A noise with no hiss, so that a cut in it shows as a step.
  let s = 12345;
  let y = 0;
  let z = 0;
  const noise = Float64Array.from({ length: size + over + 4000 }, () => {
    s = (s * 16807) % 2147483647;
    y += 0.03 * (s / 1073741823.5 - 1 - y);
    z += 0.03 * (y - z);
    return z;
  }).slice(4000);
  // The cut a plain loop would make here is far over any step inside; the seed is fixed, so it always is.
  const plain = steps(noise.slice(0, size));
  assert.ok(plain.join > 2 * plain.inside, `cut plainly, the noise would jump by ${plain.join}, against ${plain.inside}`);
  const closed = closeLoop(noise, size);
  const joined = steps(closed);
  assert.ok(joined.join <= joined.inside, `the noise jumps by ${joined.join} at the join, and by ${joined.inside} at most inside`);
  const during = 10 * Math.log10(power([closed], rate, 0, FADE) / power([closed], rate, FADE, 2));
  assert.ok(Math.abs(during) <= 1, `the crossfade is ${during} dB from the rest`);
});

test('every slow movement comes round in 10 seconds, and no single sound is near the join', () => {
  for (const place of PLACES) {
    for (const ear of [0, 1]) {
      bandsOf(place, SECONDS, ear).forEach((band, k) => {
        for (const part of ['level', 'centre']) {
          if (!band[part]) continue;
          const what = `the ${part} of band ${k} of ${place}, ear ${ear}`;
          const start = band[part](0);
          assert.ok(Math.abs(band[part](SECONDS) - start) <= 1e-9 * Math.abs(start), `${what} is ${start} at 0 and ${band[part](SECONDS)} at 10 seconds`);
          assert.ok(Math.abs(band[part](SECONDS - 0.001) - start) <= 0.02 * Math.abs(start), `${what} comes to it with no step`);
        }
        const levels = Array.from({ length: 1000 }, (_, n) => band.level(n / 100));
        assert.ok(Math.max(...levels) > 1.1 * Math.min(...levels) && Math.min(...levels) > 0, `band ${k} of ${place} moves and never stops`);
      });
    }
    for (const one of SOUNDS[place]) {
      assert.ok(one.at >= 0.1 && one.at + one.seconds <= SECONDS - 0.1, `the ${one.what} at ${one.at} s of ${place} is clear of the join`);
    }
  }
});

test('no scene has a step or a gap where it meets its own beginning', () => {
  for (const rate of RATES) {
    for (const place of PLACES) {
      const sound = scene(place, rate);
      for (const [c, x] of sound.entries()) {
        const { inside, join } = steps(x);
        assert.ok(join <= inside, `${place}, channel ${c}: a step of ${join} at the join, ${inside} at most inside`);
      }
      const before = power(sound, rate, SECONDS - 0.2, SECONDS);
      const after = power(sound, rate, 0, 0.2);
      const apart = 10 * Math.log10(after / before);
      assert.ok(Math.abs(apart) <= 3, `${place} at ${rate}: the first 0.2 seconds are ${apart} dB over the last`);
      const usual = 10 * Math.log10((before + after) / 2 / power(sound, rate, 0, SECONDS));
      assert.ok(usual > -5 && usual < 3, `${place} at ${rate}: the join is ${usual} dB from the scene's level`);
    }
  }
});

test('how long a scene takes to make, against the old room (measured, not held)', () => {
  const quickest = (make) => Math.min(...Array.from({ length: 3 }, () => { const start = performance.now(); make(); return performance.now() - start; }));
  const old = quickest(() => room(48000, SECONDS, 2));
  for (const place of PLACES) {
    const time = quickest(() => sceneSound(place, 48000, SECONDS, 2));
    console.log(`# ${place}: ${time.toFixed(0)} ms, ${(time / old).toFixed(2)} times the room's ${old.toFixed(0)}`);
  }
});
