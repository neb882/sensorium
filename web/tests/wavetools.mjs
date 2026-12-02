// Helpers for the tests of waves (WB-06): profiles written at test time, the Python's values at some times, and
// the Python loader's refusal of a profile file, read as the text it gives.
import fs from 'node:fs';
import path from 'node:path';
import { uv } from './support.mjs';

export const clone = (value) => JSON.parse(JSON.stringify(value));

/** One entry of a profile's `effects`. */
export const use = (effect, params) => ({ effect, standing: 'guessed', source: 'For a test.', params });

/** A profile written by a test: the name is the file's name without `.json`, as `sensorium check` requires. */
export const profileOf = (name, ...effects) => ({
  format: 1,
  name,
  class: 'test',
  about: 'A profile written by a test. It stands for no substance and its figures mean nothing.',
  effects,
});

/** Writes a profile into `folder` as `<its name>.json` and returns the path. */
export function writeProfile(folder, profile) {
  const file = path.join(folder, `${profile.name}.json`);
  fs.writeFileSync(file, JSON.stringify(profile));
  return file;
}

/**
 * `EffectUse.values` of the Python for a profile file: {"<intensity>@<seconds>": [one object for each effect]},
 * with each key spelt as it was given (web/tests/values.py, `--seconds`).
 */
export function pythonValues(file, intensities, seconds) {
  return JSON.parse(uv(['web/tests/values.py', file, '--seconds', seconds.map(String).join(','), ...intensities.map(String)]));
}

/** The Python loader's refusal of a profile file: the problems it lists, as one text, or null when it accepts the file. */
export function pythonRefusal(file) {
  try {
    uv(['sensorium', 'check', file]);
    return null;
  } catch (error) {
    // The message is the command's own words and then its stderr, which may or may not have a line before the error's.
    const prefix = `error: ${file}: `;
    const at = String(error.message).indexOf(prefix);
    if (at < 0) throw new Error(`the Python's refusal is not in the shape expected: ${error.message}`);
    return String(error.message).slice(at + prefix.length).split('\n')[0];
  }
}

/**
 * The two loaders word their problems alike except in four ways, and only these are made alike before the texts are
 * compared: a number is written in its shortest form (the Python's `2.0` reads as `2`); a string is in either quote
 * (the Python's `'x'`, the page's `"x"`); and `True`, `False` and `None` read as `true`, `false` and `null`. Lists
 * and objects given as values are not compared, and the cases do not put one in a message.
 */
export function alike(text) {
  return text
    .replace(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi, (number) => String(Number(number)))
    .replace(/"/g, "'")
    .replace(/\bTrue\b/g, 'true')
    .replace(/\bFalse\b/g, 'false')
    .replace(/\bNone\b/g, 'null');
}

/** The largest absolute difference between two objects of values with the same keys in the same order. */
export function largestDifference(got, wanted, what) {
  let largest = 0;
  if (got.length !== wanted.length) throw new Error(`${what}: ${got.length} effects, the reference has ${wanted.length}`);
  got.forEach((effect, place) => {
    const keys = Object.keys(effect);
    const reference = Object.keys(wanted[place]);
    if (keys.join() !== reference.join()) throw new Error(`${what}: the parameters ${keys}, the reference's ${reference}`);
    for (const [param, value] of Object.entries(effect)) largest = Math.max(largest, Math.abs(value - wanted[place][param]));
  });
  return largest;
}
