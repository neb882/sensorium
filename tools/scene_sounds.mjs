// A tool, not a test (AU-25): how much each draft changes the sound of each of the page's own scenes.
//
//   node tools/scene_sounds.mjs [--wav DIR]
//
// Each scene's ten seconds (web/lib/sound/scenes.js) and the quiet room the page had before (web/lib/sound/room.js), at 44,100 a
// second and levelled as the page levels them, go through `renderSound` with each draft of web/profiles/ at 0.5 and 1. It
// prints, as a table, the mean difference in dB between what went in and what came out, by third of an octave from 50 to
// 12,000 Hz and by 0.1 second, over both channels, after both are set to one RMS, over the cells of what went in that are
// within 50 dB of its loudest. It says how much changes, and not whether the change is like anything. With `--wav DIR` it
// also writes what goes in as DIR/SCENE.wav (DIR under out/: no sound file is committed), to draw or to listen to.
//
// A second table (AU-26) says how far apart the drafts are from one another at 1: the same measure between two outputs, the
// first-named draft's as the reference.
//
// A cell is the energy of a Hann window of 4096 samples round its 0.1 second, summed over the third's bins; a third narrower
// than a bin takes the bin nearest its middle. It needs uv, for the four readings the deliriant draft's voices are cut from.
// The renders run on every core, a worker a scene and draft: about half a minute on four.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { parseProfile } from '../web/lib/profile.js';
import { prototypeEntries } from '../web/lib/prototypes.js';
import modules from '../web/effects/index.js';
import { level } from '../web/lib/sound/guard.js';
import { rfft } from '../web/lib/sound/fft.js';
import { renderSound } from '../web/lib/sound/render.js';
import { room } from '../web/lib/sound/room.js';
import { SOUNDS, sceneSound } from '../web/lib/sound/scenes.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const RATE = 44100;
const SECONDS = 10;
const SIZE = 4096;
const SCENES = ['old room', ...Object.keys(SOUNDS)];
const DRAFTS = ['psilocybin', 'lsd', 'dmt', 'ketamine', 'deliriants'];
const INTENSITIES = [0.5, 1];
const APART = [['lsd', 'psilocybin'], ['lsd', 'ketamine'], ['psilocybin', 'ketamine']];
const THIRDS = Array.from({ length: 24 }, (_, k) => 50 * 2 ** (k / 3)).filter((hertz) => hertz <= 12000);

const read = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, 'web', file), 'utf8'));
const input = (scene) => level((scene === 'old room' ? room(RATE, SECONDS, 2) : sceneSound(scene, RATE, SECONDS, 2)).map((x) => Float64Array.from(x)), RATE).samples;

/** The level in dB of each cell: channel, then 0.1 second, then third, over the whole tenths of a second the sound lasts. The whole is first set to an RMS of 1. */
export function cells(sound) {
  let energy = 0;
  for (const x of sound) for (const v of x) energy += v * v;
  const scale = 1 / Math.sqrt(energy / (sound.length * sound[0].length));
  const out = [];
  for (const x of sound) {
    for (let k = 0; k < Math.floor((x.length / RATE) * 10 + 1e-6); k++) {
      const first = Math.round((k + 0.5) * 0.1 * RATE) - SIZE / 2;
      const cut = Float64Array.from({ length: SIZE }, (_, n) => (x[first + n] ?? 0) * scale * (0.5 - 0.5 * Math.cos((2 * Math.PI * (n + 0.5)) / SIZE)));
      const { re, im } = rfft(cut, SIZE);
      for (const hertz of THIRDS) {
        const from = Math.ceil((hertz * 2 ** (-1 / 6) * SIZE) / RATE);
        const to = Math.floor((hertz * 2 ** (1 / 6) * SIZE) / RATE);
        let sum = 0;
        for (let b = from; b <= to; b++) sum += re[b] ** 2 + im[b] ** 2;
        if (to < from) { const b = Math.round((hertz * SIZE) / RATE); sum = re[b] ** 2 + im[b] ** 2; }
        out.push(10 * Math.log10(sum + 1e-12));
      }
    }
  }
  return out;
}

/** The mean difference in dB between two sounds' cells, over the cells of `a` within 50 dB of its loudest. */
export function difference(a, b) {
  const most = a.reduce((x, y) => Math.max(x, y), -Infinity);
  let sum = 0;
  let count = 0;
  a.forEach((v, k) => { if (v >= most - 50) { sum += Math.abs(v - b[k]); count += 1; } });
  return sum / count;
}

function wav(file, sound) {
  const size = sound[0].length;
  const bytes = Buffer.alloc(44 + size * sound.length * 2);
  bytes.write('RIFF', 0); bytes.writeUInt32LE(bytes.length - 8, 4); bytes.write('WAVEfmt ', 8); bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(sound.length, 22); bytes.writeUInt32LE(RATE, 24); bytes.writeUInt32LE(RATE * sound.length * 2, 28);
  bytes.writeUInt16LE(sound.length * 2, 32); bytes.writeUInt16LE(16, 34); bytes.write('data', 36); bytes.writeUInt32LE(bytes.length - 44, 40);
  for (let n = 0; n < size; n++) sound.forEach((x, c) => bytes.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[n])) * 32767), 44 + (n * sound.length + c) * 2));
  fs.writeFileSync(file, bytes);
}

/** The four readings, as the tests take them from the Python. */
function readings() {
  const got = spawnSync('uv', ['run', '--quiet', 'python', 'web/tests/sound_values.py', 'recordings'], { cwd: ROOT, maxBuffer: 2 ** 30 });
  if (got.status !== 0) throw new Error(`the readings could not be read: ${got.stderr}`);
  const end = got.stdout.indexOf(10);
  const head = JSON.parse(got.stdout.subarray(0, end).toString('utf8'));
  const all = new Float64Array(got.stdout.buffer.slice(got.stdout.byteOffset + end + 1, got.stdout.byteOffset + got.stdout.byteLength));
  let at = 0;
  return head.lengths.map((n) => all.slice(at, (at += n)));
}

// Its `cells` and `difference` are read by web/tests/scenetools.mjs, so nothing runs unless this file is what was started.
if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const folder = process.argv[2] === '--wav' ? process.argv[3] : null;
  if (process.argv.length > 2 && !folder) {
    console.error('usage: node tools/scene_sounds.mjs [--wav DIR]');
    process.exit(2);
  }
  if (folder) {
    fs.mkdirSync(folder, { recursive: true });
    for (const scene of SCENES) wav(path.join(folder, `${scene.replace(' ', '-')}.wav`), input(scene));
  }
  const recordings = readings();
  const jobs = DRAFTS.flatMap((draft) => SCENES.map((scene) => ({ draft, scene })));
  const found = new Map();
  const next = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const got = await new Promise((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), { workerData: { tool: 'scene_sounds', ...job, recordings } });
        worker.once('message', resolve);
        worker.once('error', reject);
      });
      found.set(`${job.draft} ${job.scene}`, got);
    }
  };
  await Promise.all(Array.from({ length: Math.min(jobs.length, os.availableParallelism()) }, next));
  console.log(`| Draft | Intensity | ${SCENES.join(' | ')} |`);
  console.log(`|---|---|${SCENES.map(() => '---').join('|')}|`);
  for (const draft of DRAFTS) {
    INTENSITIES.forEach((intensity, k) => console.log(`| ${draft} | ${intensity} | ${SCENES.map((scene) => found.get(`${draft} ${scene}`).changed[k].toFixed(2)).join(' | ')} |`));
  }
  console.log(`\n| At 1, one from the other | ${SCENES.join(' | ')} |`);
  console.log(`|---|${SCENES.map(() => '---').join('|')}|`);
  for (const [one, other] of APART) {
    console.log(`| ${one}, ${other} | ${SCENES.map((scene) => difference(found.get(`${one} ${scene}`).top, found.get(`${other} ${scene}`).top).toFixed(2)).join(' | ')} |`);
  }
} else if (!isMainThread && workerData?.tool === 'scene_sounds') {
  const { draft, scene, recordings } = workerData;
  const effects = read('effects.json');
  const profile = parseProfile(read(`profiles/${draft}-draft.json`), [...effects, ...prototypeEntries(modules, effects)], (name) => modules.some((m) => m.name === name), null, read('sound-effects.json'));
  const sound = input(scene);
  const before = cells(sound);
  const after = INTENSITIES.map((intensity) => cells(renderSound(sound, RATE, profile, intensity, { recordings }).samples));
  parentPort.postMessage({ changed: after.map((made) => difference(before, made)), top: after[INTENSITIES.indexOf(1)] });
}
