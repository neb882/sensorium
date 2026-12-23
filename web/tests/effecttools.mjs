// Helpers for the tests of the effects that were ported in WB-03: profiles written at test time, the seed the
// Python effect drew, clips of identical frames rendered at a frame rate, and the bound.
import fs from 'node:fs';
import path from 'node:path';
import { uv, readPng, ROOT } from './support.mjs';
import assert from 'node:assert/strict';
import { compare } from './pagetools.mjs';
import { parseProfile, profileValues, ProfileError } from '../lib/profile.js';
import { prototypeEntries } from '../lib/prototypes.js';
import modules from '../effects/index.js';

export const MAX_LEVELS = 2;
export const MEAN_LEVELS = 0.5;

/** A profile of one effect, with a curve for each parameter named. `params` maps a name to a list of [intensity, value]. */
export function profileOf(effect, params, name = 'made-for-a-test') {
  return {
    format: 1,
    name,
    class: 'test',
    about: 'A profile written by a test. It stands for no substance and its figures mean nothing.',
    effects: [{ effect, standing: 'guessed', source: 'Chosen by a test to move one parameter.', params }],
  };
}

/**
 * That a prototype's parameter, one it multiplies by the clock, is one value for a whole clip: the loader refuses a wave on
 * it, and as a course falls (a frame's own intensity under the intensity set) `curve` is still read at the intensity set.
 * Read at the frame's own, a change late in a clip is a change times all the seconds gone by.
 */
export function heldThroughAFall(effect, param, curve) {
  const built = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/effects.json'), 'utf8'));
  const parse = (value) => parseProfile(profileOf(effect, { [param]: value }), [...built, ...prototypeEntries(modules, built)], () => true);
  const wave = { curve, waves: [{ period: 4, depth: [[0, 0], [1, 0.05]] }] };
  assert.throws(() => parse(wave), (error) => error instanceof ProfileError && error.message.includes(`${param} is steady`));
  const profile = parse(curve);
  for (const now of [0.75, 0.5, 0.25]) assert.equal(profileValues(profile, now, {}, 50, 1)[0][param], curve.at(-1)[1], `${param} at ${now} of a fall from 1`);
}

/** Lower-case words joined by hyphens, which is what a profile's name and its file's name must be. */
export const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Writes a profile object to a file in the folder, for the Python renderer to read. The profile is named after the file. */
export function writeProfile(folder, profile, label = profile.name) {
  const name = slug(label);
  const file = path.join(folder, `${name}.json`);
  fs.writeFileSync(file, JSON.stringify({ ...profile, name }));
  return file;
}

/** The test profiles in tests/profiles/ that hold each effect alone, by the effect's name. */
export const TEST_PROFILES = {
  'colour-suppression': 'suppression',
  'visual-haze': 'haze',
  'dark-edge': 'edge',
  'brightness-alteration': 'brightness',
  'double-vision': 'double',
  'chromatic-aberration': 'fringes',
  'visual-noise': 'noise',
};

export function testProfile(effect) {
  const file = path.join(ROOT, 'tests/profiles', `${TEST_PROFILES[effect]}.json`);
  return { file, data: JSON.parse(fs.readFileSync(file, 'utf8')) };
}

/** The seeds the Python effects of a profile file drew, from the renderer's own seed (0 unless given). */
export function pythonSeeds(profileFile, renderSeed = 0) {
  return JSON.parse(uv(['web/tests/noise_seed.py', profileFile, String(renderSeed)]));
}

/**
 * The Python's frames of a clip of `count` copies of one picture, at `fps` frames a second, through the profile
 * at intensity 1 (frame n is at n / fps seconds). Returns the frames, each as raw RGB.
 */
export function referenceClip(pictureFile, profileFile, fps, folder, label, count = 3, intensity = 1) {
  const input = path.join(folder, `${label}-in`);
  const output = path.join(folder, `${label}-out`);
  fs.mkdirSync(input, { recursive: true });
  for (let i = 0; i < count; i++) fs.copyFileSync(pictureFile, path.join(input, `${String(i).padStart(4, '0')}.png`));
  uv(['sensorium', 'render', input, '-p', profileFile, '-i', String(intensity), '--fps', String(fps), '-o', output]);
  return Array.from({ length: count }, (_, i) => readPng(path.join(output, `${String(i).padStart(4, '0')}.png`)));
}

/** Largest and mean difference of the page's picture from the reference's, said in a line, and held to the bound. */
export function holdsBound(assert, label, got, wanted) {
  const { max, mean, at } = compare(got, wanted);
  console.log(`difference ${label}: largest ${max} levels (at x ${at.x}, y ${at.y}, channel ${at.channel}), mean ${mean.toFixed(4)}`);
  assert.ok(max <= MAX_LEVELS, `${label}: the largest difference is ${max} levels, at x ${at.x}, y ${at.y}, channel ${at.channel}`);
  assert.ok(mean < MEAN_LEVELS, `${label}: the mean difference is ${mean}`);
  return { max, mean };
}

/** A picture of pseudo-random pixels, as the blur tests make them, written as a PNG by the Python tools. */
export function noisyPicture(folder, name, width, height) {
  let h = width * 7919 + height;
  const pixels = [];
  for (let i = 0; i < width * height; i++) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    pixels.push(`${(h >>> 8) & 255},${(h >>> 16) & 255},${(h >>> 24) & 255}`);
  }
  const file = path.join(folder, `${name}.png`);
  uv(['web/tests/tiny_png.py', file, String(width), ...pixels]);
  return { file, ...readPng(file) };
}
