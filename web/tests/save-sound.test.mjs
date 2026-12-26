// WB-73: the sound of a save is made by a worker of the save's own (lib/sound/save-worker.js), so that the page goes on meanwhile. Proved here:
//   - the worker's samples are those of `soundToWrite` on the page's thread to the bit, and so is the sound of the saved file, for the deliriants'
//     sound, LSD's, `orbit` on one channel, voices, levelling alone and levelling off; a sound of three channels and one with nothing to do to it
//     make no worker;
//   - while the sound is made the page goes on, and says "Making the sound." until the file is offered;
//   - "Stop" ends the save at once there, and no worker of the save's is left, nor after a save that ends well, fails or is given up;
//   - where the browser makes no such worker, or the worker throws, the file is the same;
//   - a levelled sound is written a quarter of a decibel under itself, so that a lossy file stays under the caps.
// The sound is slowed where a test needs time in it: a wait of 2 seconds by the clock is put into `soundToWrite` as it is served, so that it
// is slow wherever it runs. The save's worker is known by its address, since the player's own stays through a save. Each test was seen to
// fail with what it covers broken (docs/reports/WB-73.md). Everything here is synthetic but the voices' readings, and nobody listens.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { serve, launch, openPage, tempFolder, ROOT, WEB } from './support.mjs';
import { openAndWait, chooseProfile } from './uitools.mjs';
import { loadClip } from './videotools.mjs';
import { throttle } from './guardtools.mjs';
import { findFfmpeg, saveAndWait, download } from './savetools.mjs';
import { browserDecode } from './soundtools.mjs';
import { soundToWrite } from '../lib/sound/save-sound.js';
import { level } from '../lib/sound/guard.js';

const picture = [{ effect: 'colour-enhancement', standing: 'guessed', source: 'For a test.', params: { vividness: [[0, 0], [1, 1.6]] } }];
const muffled = { format: 1, name: 'muffled', class: 'test', about: 'A made-up profile for a test.', effects: picture, sound: [{ effect: 'auditory-suppression', standing: 'guessed', source: 'For a test.', params: { muffling: [[0, 0], [1, 0.5]], cutoff: [[0, 800]] } }] };
const plainer = { ...muffled, name: 'plainer', sound: [] };
const MAKING = 'Making the sound.';

let site, browser, folder;
const clips = {}; // of 10 seconds with one, two and three channels, and a short one

before(async () => {
  const ffmpeg = findFfmpeg();
  folder = tempFolder('save-sound');
  site = await serve();
  browser = await launch();
  for (const [name, seconds, layout, voices] of [
    ['mono', 10, 'mono', '0.05*sin(2*PI*(200+40*t)*t)'],
    ['stereo', 10, 'stereo', '0.05*sin(2*PI*(200+40*t)*t)|0.04*sin(2*PI*900*t)*lt(mod(t,1),0.3)'],
    ['three', 10, '3.0', '0.05*sin(2*PI*300*t)|0.05*sin(2*PI*500*t)|0.05*sin(2*PI*700*t)'],
    ['short', 2, 'stereo', '0.05*sin(2*PI*300*t)|0.05*sin(2*PI*500*t)'],
  ]) {
    const file = path.join(folder, `${name}.webm`);
    const done = spawnSync(ffmpeg, ['-v', 'error', '-y', '-f', 'lavfi', '-i', `testsrc=size=64x36:rate=4:d=${seconds}`, '-f', 'lavfi', '-i', `aevalsrc=${voices.replaceAll(',', '\\,')}:s=48000:d=${seconds}:c=${layout}`,
      '-pix_fmt', 'yuv420p', '-c:v', 'libvpx-vp9', '-b:v', '200k', '-c:a', 'libopus', file], { encoding: 'utf8' });
    assert.equal(done.status, 0, done.stderr);
    clips[name] = fs.readFileSync(file);
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

test('levelled sound is written a quarter of a decibel under the levelled sound, so that a lossy file stays under the caps', () => {
  const quiet = Float32Array.from({ length: 48000 * 2 }, (_, i) => 0.02 * Math.sin((2 * Math.PI * 300 * i) / 48000));
  const { samples: [own], gain } = level([Float64Array.from(quiet)], 48000);
  const made = soundToWrite({ numberOfChannels: 1, sampleRate: 48000, getChannelData: () => quiet }, quiet.length, { on: false, level: true });
  assert.ok(gain > 1);
  assert.deepEqual([made.changed, made.gain], ['levelled', gain]);
  assert.ok(made.planes[0].every((v, i) => Math.abs(v - own[i] * 0.971628) < 1e-6));
});

/** Keeps in `window.__made` every worker of the save's: what it answered, and when. Where `window.__refuse` is true none can be made. */
const watchWorkers = () => {
  window.__made = [];
  const Own = window.Worker;
  window.Worker = class extends Own {
    constructor(address, options) {
      const ours = /\/save-worker\.js$/.test(String(address));
      if (ours && window.__refuse) { window.__refused = (window.__refused ?? 0) + 1; throw new DOMException('No more workers.', 'SecurityError'); }
      super(address, options);
      if (!ours) return;
      const kept = { answer: null, failed: false, worker: this };
      window.__made.push(kept);
      this.addEventListener('message', ({ data }) => { kept.answer = data; });
      this.addEventListener('error', () => { kept.failed = true; });
    }
  };
};

/** `soundToWrite` as it is served, with 2 seconds by the clock put into it. */
function slowed() {
  const text = fs.readFileSync(path.join(WEB, 'lib/sound/save-sound.js'), 'utf8');
  const out = text.replace(/(export function soundToWrite\(.*\) \{\n)/, '$1  for (const until = performance.now() + 2000; performance.now() < until;);\n');
  assert.notEqual(out, text, 'the wait is in it');
  return out;
}

/** A test on a page of its own, which must end with nothing in the console. `serves` are bodies served in place of files, by their names. */
function pageTest(name, serves, body) {
  test(name, { timeout: 300000 }, async () => {
    // The page reads its modules at the start, so what is served in their place is set before it is opened.
    const routed = {
      newPage: async (options) => {
        const page = await browser.newPage(options);
        for (const [file, text] of Object.entries(serves)) await page.route(`**/lib/sound/${file}`, (route) => route.fulfill({ contentType: 'text/javascript', body: text() }));
        return page;
      },
    };
    const { page, problems } = await openAndWait(routed, site, openPage, { tune: false, init: watchWorkers });
    try {
      await throttle(page);
      await body(page);
      assert.deepEqual(problems, [], 'nothing in the console');
    } finally {
      await page.close();
    }
  });
}

/** The short clip on show through `muffled`, with the Save panel open. */
async function readyToSave(page) {
  await page.locator('#save-open').click();
  await chooseProfile(page, muffled, 'muffled.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadClip(page, clips.short, 'short.webm');
  await page.locator('#save-format').selectOption('webm');
}

const ours = (page) => page.workers().filter((worker) => worker.url().endsWith('/save-worker.js'));

/**
 * No worker of the save's is left. One that was ended while it is busy goes when its work ends, or after 2 seconds, when Chromium cuts it off (measured,
 * WB-73), so it has 6 seconds. One that nobody ended stays for ever, since it never closes itself and `watchWorkers` holds it.
 */
async function noneLeft(page, after) {
  const from = Date.now();
  while (ours(page).length && Date.now() - from < 6000) await new Promise((resolve) => { setTimeout(resolve, 20); });
  console.log(`# no worker ${Date.now() - from} milliseconds after ${after}`);
  assert.equal(ours(page).length, 0, `a worker of the save's is left 6 seconds after ${after}`);
}

const read = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
/** Each: the clip, the profile of the sound, `level`, what the sound is then, its number of channels, and whether a worker makes it. */
const CASES = [
  ['the deliriants\' sound, levelled', 'stereo', 'web/profiles/deliriants-draft.json', true, 'changed', 2, true],
  ['LSD\'s sound, levelling off', 'stereo', 'web/profiles/lsd-draft.json', false, 'changed', 2, true],
  ['orbit on one channel', 'mono', 'tests/profiles/orbit.json', true, 'changed', 2, true],
  ['voices', 'stereo', 'tests/profiles/misinterpretation.json', true, 'changed', 2, true],
  ['levelling alone', 'mono', null, true, 'levelled', 1, true],
  ['nothing to do', 'stereo', null, false, 'kept', 2, false],
  ['a sound of three channels', 'three', 'tests/profiles/orbit.json', true, 'kept', 2, false],
];

pageTest('the worker\'s samples are those of the page\'s thread to the bit, and so is the saved file\'s sound', {}, async (page) => {
  for (const [name, clip, file, level, kind, channels, works] of CASES) {
    const got = await page.evaluate(async ({ base64, data, picture, level }) => {
      const { createGpu } = await import('./lib/gpu.js');
      const { createRenderer } = await import('./lib/render.js');
      const { parseProfile } = await import('./lib/profile.js');
      const { prototypeEntries } = await import('./lib/prototypes.js');
      const { saveVideo, soundToWrite, recordingsFor } = await import('./lib/save-video.js');
      const modules = (await import('./effects/index.js')).default;
      const effects = await (await fetch('effects.json')).json();
      const catalogue = [...effects, ...prototypeEntries(modules, effects)];
      const soundEffects = await (await fetch('sound-effects.json')).json();
      const parsed = (raw) => parseProfile(raw, catalogue, () => true, raw.name, soundEffects);
      const byName = new Map(modules.map((m) => [m.name, m]));
      const renderer = window.__renderer ??= createRenderer(createGpu(document.createElement('canvas')), (n) => byName.get(n));
      const sound = { profile: data && parsed(data), intensity: 0.8, on: Boolean(data), level, version: 0 };
      const source = { file: new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], 'clip.webm'), width: 64, height: 36, duration: 10 };
      const decode = async (blob) => new OfflineAudioContext(1, 1, 48000).decodeAudioData(await blob.arrayBuffer());
      const planesOf = (buffer) => Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
      const same = (a, b) => a.length === b.length && a.every((x, c) => {
        const [p, q] = [x, b[c]].map((y) => new Uint32Array(y.buffer, y.byteOffset, y.length));
        return p.length === q.length && p.every((v, i) => v === q[i]);
      });
      const save = () => saveVideo({ source, renderer, profile: parsed(picture), intensity: 0, overrides: {}, sound });
      window.__made = [];
      const saved = await save();
      const [made] = window.__made;
      const count = window.__made.length;
      const buffer = await decode(source.file);
      const length = Math.min(buffer.length, Math.round(saved.seconds * 48000));
      const recordings = await recordingsFor(sound);
      const here = soundToWrite(buffer, length, sound, recordings);
      window.__refuse = true;
      const again = await save();
      window.__refuse = false;
      const [heard, other] = [planesOf(await decode(saved.blob)), planesOf(await decode(again.blob))];
      return {
        count, kind: saved.sound, other: again.sound, seconds: length / 48000, given: buffer.numberOfChannels, channels: here.planes.length, readings: recordings?.length ?? 0,
        answered: Boolean(made?.answer), planes: made?.answer ? same(made.answer.planes, here.planes) : null, changed: made?.answer?.changed === here.changed, gain: made?.answer?.gain === here.gain,
        file: same(heard, other), loud: heard.map((x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)),
      };
    }, { base64: clips[clip].toString('base64'), data: file && read(file), picture: plainer, level });
    console.log(`# ${name}: ${JSON.stringify(got)}`);
    assert.deepEqual([got.kind, got.other, got.channels], [kind, kind, channels], name);
    assert.ok(got.seconds > 9.9, `${name}: ${got.seconds} seconds`); // one Chromium decodes the clip 24 samples shorter than another
    assert.equal(got.given, { mono: 1, stereo: 2, three: 3 }[clip], name);
    assert.equal(got.count, works ? 1 : 0, `${name}: how many workers were made`);
    if (works) assert.deepEqual([got.answered, got.planes, got.changed, got.gain], [true, true, true, true], `${name}: the samples came from the worker and are those of the page's thread`);
    assert.ok(got.file, `${name}: the file's sound is the one made on the page's thread`);
    assert.ok(got.loud.every((v) => v > 0.001), `${name}: there is a sound`);
    if (name === 'voices') assert.equal(got.readings, 4);
  }
  await noneLeft(page, 'the last save');
});

pageTest('the page goes on while the sound is made, and says so until the file is offered; no worker is left', { 'save-sound.js': slowed }, async (page) => {
  await readyToSave(page);
  await page.evaluate(() => {
    const box = document.getElementById('save-video-box');
    const line = document.getElementById('save-video-status');
    window.__words = []; // each line of words and when it came
    window.__frames = []; // when each animation frame came, from the press to the end of the save and one after it
    const look = () => { window.__frames.push(performance.now()); if (!window.__frames.ended) requestAnimationFrame(look); window.__frames.ended = box.dataset.state === 'done'; };
    new MutationObserver(() => window.__words.push([line.textContent, performance.now()])).observe(line, { childList: true });
    requestAnimationFrame(look);
  });
  const ended = await saveAndWait(page);
  await page.waitForFunction(() => window.__frames.ended && window.__frames.at(-1) > window.__words.at(-1)[1]);
  const { said, frames, made } = await page.evaluate(() => ({ said: window.__words, frames: window.__frames, made: window.__made.map(({ answer }) => answer?.changed) }));
  // From the last frame's words, and not from "Making the sound.": where the page makes the sound itself, it stands still before it can tell of those.
  const words = said.map(([text]) => text);
  const drawn = said.findLast(([text]) => text.startsWith('Saving: frame'))[1];
  const seen = [drawn, ...frames.filter((at) => at > drawn)];
  const longest = Math.max(...seen.slice(1).map((at, i) => at - seen[i]));
  const took = said.at(-1)[1] - (said.find(([text]) => text === MAKING)?.[1] ?? Infinity);
  console.log(`# the sound took ${took.toFixed(0)} milliseconds; ${seen.length - 1} animation frames came after the last frame of the save, the longest gap ${longest.toFixed(0)}`);
  assert.ok(longest < 500, `the page stood still for ${longest} milliseconds`);
  assert.equal(ended.state, 'done', ended.words);
  assert.match(ended.words, /With the sound the profile gives/);
  assert.match(words.at(-3), /^Saving: frame 8, /);
  assert.deepEqual(words.slice(-2), [MAKING, ended.words], 'the line of frames does not come back');
  assert.ok(took >= 2000, `the sound took ${took} milliseconds`);
  assert.deepEqual(made, ['changed']);
  await noneLeft(page, 'a save that ended well');
});

/** Does `act` in the page a fifth of a second after the save says that it makes the sound, and gives how long until `done` holds. */
const whileMaking = (page, act, done) => page.evaluate(({ making, act, done }) => new Promise((resolve, reject) => {
  const box = document.getElementById('save-video-box');
  const line = document.getElementById('save-video-status');
  const [does, holds] = [act, done].map((text) => (0, eval)(`(${text})`));
  let seen = false;
  new MutationObserver(() => {
    if (seen || line.textContent !== making) return;
    seen = true;
    setTimeout(() => {
      if (window.__made[0]?.answer) { reject(new Error('the sound was made already')); return; }
      const from = performance.now();
      const look = () => {
        if (!holds(box)) return false;
        resolve({ took: performance.now() - from, workers: window.__made.length, answered: Boolean(window.__made[0]?.answer) });
        return true;
      };
      new MutationObserver(look).observe(box, { attributes: true });
      setTimeout(() => reject(new Error(`5 seconds later the save is "${box.dataset.state}"`)), 5000);
      does();
      look();
    }, 200);
  }).observe(line, { childList: true });
  document.getElementById('save-video').click();
}), { making: MAKING, act: String(act), done: String(done) });

pageTest('"Stop" ends a save at once while its sound is made: no file, and no worker is left', { 'save-sound.js': slowed }, async (page) => {
  await readyToSave(page);
  const { took, workers, answered } = await whileMaking(page, () => document.getElementById('save-video-stop').click(), (box) => box.dataset.state === 'stopped');
  console.log(`# stopped in ${took.toFixed(0)} milliseconds`);
  assert.ok(took < 1000, `${took} milliseconds`);
  assert.deepEqual([workers, answered], [1, false]);
  await noneLeft(page, '"Stop"');
  assert.equal(await page.locator('#save-video-status').textContent(), 'Saving was stopped. No file was made.');
  assert.equal(await page.locator('#save-video-link').isVisible(), false);
  assert.equal(await page.locator('#save-video').isDisabled(), false, 'and another save can be begun');
});

pageTest('no worker is left after a save that another profile gives up while its sound is made', { 'save-sound.js': slowed }, async (page) => {
  await readyToSave(page);
  await page.evaluate((text) => { window.__other = text; }, JSON.stringify(plainer));
  const { took, answered } = await whileMaking(page, () => {
    const files = new DataTransfer();
    files.items.add(new File([window.__other], 'plainer.json', { type: 'application/json' }));
    const input = document.getElementById('profile-file');
    input.files = files.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, (box) => box.hidden);
  console.log(`# given up in ${took.toFixed(0)} milliseconds`);
  assert.equal(answered, false, 'it was given up before the sound was made');
  await noneLeft(page, 'the choice of another profile');
});

pageTest('no worker is left after a save that fails once its sound is made', {}, async (page) => {
  await readyToSave(page);
  await page.evaluate(() => { window.AudioEncoder = class { static async isConfigSupported(config) { return { supported: true, config }; } constructor() { throw new Error('no encoder today'); } }; });
  const ended = await saveAndWait(page);
  assert.deepEqual(ended, { state: 'failed', words: 'The video could not be saved: no encoder today.' });
  assert.deepEqual(await page.evaluate(() => window.__made.map(({ answer }) => answer?.changed)), ['changed'], 'its worker had made the sound');
  await noneLeft(page, 'a save that failed');
});

/** Saves through the page, and gives its words and the sound of the file, as the browser decodes it. */
async function savedSound(page, name) {
  const ended = await saveAndWait(page);
  assert.equal(ended.state, 'done', ended.words);
  const planes = await browserDecode(page, await download(page, path.join(folder, `${name}.webm`)));
  assert.ok(planes.length === 2 && planes[0].length > 48000, 'the file has its sound');
  return { words: ended.words, sum: planes.map((x) => createHash('sha256').update(new Uint8Array(x.buffer, x.byteOffset, x.byteLength)).digest('hex')) };
}

pageTest('where the browser makes no worker for the save, or the worker throws, the file is the same and nothing is told', {}, async (page) => {
  await readyToSave(page);
  const own = await savedSound(page, 'own');
  assert.match(own.words, /With the sound the profile gives/);
  assert.equal(await page.evaluate(() => window.__made[0].answer.changed), 'changed', 'the first is the worker\'s');

  await page.evaluate(() => { window.__refuse = true; });
  assert.deepEqual(await savedSound(page, 'refused'), own, 'no worker can be made');
  assert.deepEqual(await page.evaluate(() => { window.__refuse = false; return [window.__refused, window.__made.length]; }), [1, 1]);

  for (const [n, body] of ['self.onmessage = () => { throw new Error(\'out of order\'); };', 'throw new Error(\'out of order\');'].entries()) {
    await page.unroute('**/lib/sound/save-worker.js');
    await page.route('**/lib/sound/save-worker.js', (route) => route.fulfill({ contentType: 'text/javascript', body }));
    assert.deepEqual(await savedSound(page, `threw-${n}`), own, body);
    assert.deepEqual(await page.evaluate(() => window.__made.map(({ answer, failed }) => [Boolean(answer), failed])), [[true, false], ...Array(n + 1).fill([false, true])]);
  }
  await noneLeft(page, 'a save whose worker threw');
});
