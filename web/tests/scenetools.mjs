// Helpers for the tests of what each draft does to the sound of the page's own scenes (AU-26): the scenes as the page levels
// them, a draft read with some of its values changed, and the measures of an echo, a swell, a hum and a beat. Nobody listens.
import fs from 'node:fs';
import path from 'node:path';
import { WEB } from './support.mjs';
import { parseProfile, versioned } from '../lib/profile.js';
import { prototypeEntries } from '../lib/prototypes.js';
import modules from '../effects/index.js';
import { level } from '../lib/sound/guard.js';
import { renderSound } from '../lib/sound/render.js';
import { sceneSound } from '../lib/sound/scenes.js';

export const RATE = 44100;
export const SECONDS = 10;
export const dB = (ratio) => 20 * Math.log10(ratio);

const read = (file) => JSON.parse(fs.readFileSync(path.join(WEB, file), 'utf8'));
const EFFECTS = read('effects.json');
const CATALOGUE = [...EFFECTS, ...prototypeEntries(modules, EFFECTS)];

/** A draft as its file holds it, from `folder` (the page's own unless given). */
export const rawDraft = (name, folder = path.join(WEB, 'profiles')) => JSON.parse(fs.readFileSync(path.join(folder, `${name}-draft.json`), 'utf8'));
export const parsed = (raw) => parseProfile(raw, CATALOGUE, (name) => modules.some((m) => m.name === name), null, read('sound-effects.json'));

/** A draft at a version, as the page has it: the version's own choices and spreads (PF-02), and then parsed. */
export const draftAt = (name, version = 0) => parsed(versioned(rawDraft(name), version, CATALOGUE, (effect) => modules.some((m) => m.name === effect), null, read('sound-effects.json')));

/** `raw` with `held`, a list of `[effect, parameter, value]`, each held at that value at every intensity. No entry is taken out, so no seed moves. */
export function holding(raw, held) {
  const out = structuredClone(raw);
  for (const [effect, param, value] of held) {
    const uses = out.sound.filter((entry) => entry.effect === effect);
    if (!uses.length) throw new Error(`${raw.name} has no ${effect}`);
    for (const use of uses) use.params[param] = [[0, value]];
  }
  return out;
}

const levelled = new Map();
/** A scene's ten seconds, levelled as the page levels them. */
export function scene(place) {
  if (!levelled.has(place)) levelled.set(place, level(sceneSound(place, RATE, SECONDS, 2).map((x) => Float64Array.from(x)), RATE).samples);
  return levelled.get(place);
}

/** Ten seconds of steady white noise at the scenes' level, other noise in each ear. */
export function steadyNoise() {
  let s = 12345;
  const next = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  const goal = rms(scene('hillside')) * Math.sqrt(12);
  return [0, 1].map(() => Float64Array.from({ length: RATE * SECONDS }, () => goal * next()));
}

export const renderAt = (sound, raw, intensity, recordings = null) => renderSound(sound, RATE, parsed(raw), intensity, { recordings }).samples;

/** The level of a sound over all its channels, from second `from` to second `to`. */
export function rms(sound, from = 0, to = sound[0].length / RATE) {
  const first = Math.max(0, Math.round(from * RATE)), last = Math.min(sound[0].length, Math.round(to * RATE));
  let sum = 0;
  for (const x of sound) for (let n = first; n < last; n++) sum += x[n] * x[n];
  return Math.sqrt(sum / ((last - first) * sound.length));
}

export const minus = (a, b) => a.map((x, c) => x.map((v, n) => v - b[c][n]));

/** How much level is lost, in dB, when the two channels are added into one. */
export const lostInMono = (sound) => dB(rms(sound)) - dB(rms([sound[0].map((v, n) => (v + sound[1][n]) / 2)]));

/** A Butterworth low-pass of two poles over `x`, a new array. */
function low(x, corner) {
  const g = Math.tan((Math.PI * corner) / RATE), k = Math.SQRT2, a = 1 / (1 + g * (g + k));
  let p = 0, q = 0;
  return x.map((v) => {
    const high = (v - (k + g) * p - q) * a;
    const band = p + g * high;
    const out = q + g * band;
    p = band + g * high;
    q = out + g * band;
    return out;
  });
}

/** The strength of the hillside's calls' band, 2.0 to 2.6 kHz, every millisecond, over both ears: the band turned down to 0 Hz and smoothed under 300 Hz. */
export function callBand(sound) {
  const step = RATE / 1000;
  const parts = sound.flatMap((x) => [Math.cos, Math.sin].map((f) => low(low(x.map((v, n) => v * f((2 * Math.PI * 2300 * n) / RATE)), 300), 300)));
  return Float64Array.from({ length: SECONDS * 1000 }, (_, k) => Math.sqrt(parts.reduce((sum, part) => sum + part[Math.round(k * step)] ** 2, 0)));
}

/**
 * The strongest moment of the calls' band from `from` to `to` milliseconds after the first call's own peak: `{ under, after }`, how
 * many dB it stands under the call and how many ms after it, or null where it is at an end of the span, so that nothing peaks there.
 */
export function copyAfter(sound, from, to) {
  const band = callBand(sound);
  const top = (a, b) => { let best = a; for (let k = a; k <= b; k++) if (band[k] > band[best]) best = k; return best; };
  const call = top(2000, 2150);
  const copy = top(call + from, call + to);
  return copy === call + from || copy === call + to ? null : { under: dB(band[call] / band[copy]), after: copy - call };
}

/** From the top to the bottom, in dB, of what of the loudness (over 50 ms) swings `pace` times a second. */
export function swellOf(sound, pace) {
  const count = SECONDS * 20;
  const loud = Array.from({ length: count }, (_, k) => dB(rms(sound, k / 20, (k + 1) / 20)));
  // The least squares of a constant, a cosine and a sine: three equations.
  const rows = loud.map((v, k) => { const w = 2 * Math.PI * pace * ((k + 0.5) / 20); return [1, Math.cos(w), Math.sin(w), v]; });
  const m = [0, 1, 2].map((i) => [0, 1, 2, 3].map((j) => rows.reduce((sum, row) => sum + row[i] * row[j], 0)));
  for (let i = 0; i < 3; i++) for (let r = 0; r < 3; r++) if (r !== i) { const by = m[r][i] / m[i][i]; for (let j = i; j < 4; j++) m[r][j] -= by * m[i][j]; }
  return 2 * Math.hypot(m[1][3] / m[1][1], m[2][3] / m[2][2]);
}

/** The loudest tenth of a second of `sound` that starts between two moments. */
export function loudestTenth(sound, from, to) {
  let most = 0;
  for (let t = from; t <= to; t += 0.01) most = Math.max(most, rms(sound, t, t + 0.1));
  return most;
}
