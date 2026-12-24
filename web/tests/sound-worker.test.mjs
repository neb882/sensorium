// AU-24: the sound worker (web/lib/sound/worker.js) by itself, in node, with a stand-in for the worker's `self`: a render that is
// out of date is given up between two entries of the sound list. The entries of `MODULES` are wrapped, so that a message can be
// sent at the moment an entry ends and the entries finished can be counted.
//   - A render told to drop after its first entry answers that it was dropped, with at most one more entry finished; the last
//     track made and its number stay as they were, and the next render is whole, even with a late word for the one before.
//   - A new video, a change of levelling or another render in the middle of a render gives it up, and it writes over nothing.
//   - A render worked through in steps gives the samples of `renderSound`.
// Nobody listens to anything here.
//
// Broken to prove it (docs/reports/AU-24.md has each line): the look at the messages between two entries taken out, a drop that
// does not look at which render it names, `load` and `level` without `giveUp`.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { WEB } from './support.mjs';
import { parseProfile } from '../lib/profile.js';
import { MODULES, renderSound } from '../lib/sound/render.js';
import { level } from '../lib/sound/guard.js';
import { room } from '../lib/sound/room.js';

const EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'effects.json'), 'utf8'));
const SOUND_EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'sound-effects.json'), 'utf8'));
const entry = (effect, params) => ({ effect, standing: 'guessed', source: 'test', params });
const LIST = [
  entry('auditory-suppression', { muffling: [[0, 0], [1, 0.8]] }),
  entry('auditory-distortion', { room: [[0, 0], [1, 0.5]] }),
  entry('pulse', { pulse: [[0, 0], [1, 0.5]] }),
  entry('tinnitus', { drone: [[0, 0], [1, 0.5]] }),
];
const profile = parseProfile({ format: 1, name: 'worker-test', class: 'test', about: 'Four sound entries for the worker\'s test.', effects: [], sound: LIST }, EFFECTS, () => true, null, SOUND_EFFECTS);
const RATE = 16000;

// The worker's side of the wire: what it posts, by the `id` it answers.
const answers = new Map();
const waiting = new Map();
globalThis.self = { postMessage: (message) => { answers.set(message.id, message); waiting.get(message.id)?.(message); } };
await import('../lib/sound/worker.js');
let seq = 0;
const tell = (message) => globalThis.self.onmessage({ data: message });
/** Sends a message and gives { id, answer }, `answer` a promise. */
function ask(message) {
  const id = ++seq;
  const answer = new Promise((resolve, reject) => waiting.set(id, (got) => (got.error ? reject(new Error(got.error)) : resolve(got))));
  tell({ ...message, id });
  return { id, answer };
}
const render = (intensity) => ask({ type: 'render', profile, intensity, fixed: [], on: true });
const track = async (which) => (await ask({ type: 'track', which }).answer).samples;

// Every entry worked through, and what is to be done as one ends: a message that arrives then, as one from the page would.
let worked = [];
let ended = () => {};
const whole = new Map(MODULES);
for (const [name, module] of whole) {
  MODULES.set(name, { ...module, name, apply: (...args) => { const out = module.apply(...args); worked.push(name); const count = worked.length; setTimeout(() => ended(count), 0); return out; } });
}
after(() => { for (const [name, module] of whole) MODULES.set(name, module); });
/** Runs `then` once, as entry number `at` counted from now ends. */
function afterEntry(at, then) {
  worked = [];
  ended = (count) => { if (count !== at) return; ended = () => {}; then(); };
}
const rest = () => new Promise((resolve) => setTimeout(resolve, 100));
const f64 = (channels) => channels.map((x) => Float64Array.from(x));
const f32 = (channels) => channels.map((x) => Float32Array.from(x));

const first = room(RATE, 2, 2);
const other = room(RATE, 3, 1);

test('a render told to drop after its first entry is given up, with at most one more entry finished; the track made and its number stay, and the next render is not dropped', async () => {
  await ask({ type: 'load', channels: first.map((x) => x.slice()), rate: RATE }).answer;
  const before = await render(0.5).answer;
  assert.equal(before.dropped, undefined);
  assert.equal(before.used, true);
  const held = await track('made');
  let dropped;
  afterEntry(1, () => tell({ type: 'drop', render: dropped.id }));
  dropped = render(1);
  const answer = await dropped.answer;
  assert.equal(answer.dropped, true, 'it says that it was dropped');
  assert.ok(answer.finished >= 1 && answer.finished <= 2, `${answer.finished} entries finished`);
  await rest();
  assert.ok(worked.length <= 2, `${worked.length} entries were worked through, of ${LIST.length}`);
  assert.equal('serial' in answer, false, 'a dropped render has no number');
  assert.deepEqual(await track('made'), held, 'the track made last is the one before');
  // A word for the render before, that comes while the next is being made, stops nothing.
  afterEntry(1, () => tell({ type: 'drop', render: dropped.id }));
  const next = await render(1).answer;
  assert.equal(next.dropped, undefined, 'the next render is not dropped');
  assert.equal(worked.length, LIST.length, 'every entry was worked through');
  assert.equal(next.serial, before.serial + 1, 'the dropped render took no number');
  assert.deepEqual(await track('made'), f32(renderSound(f64(first), RATE, profile, 1).samples), 'its samples are renderSound\'s');
});

test('a drop after the last entry, before the answer, is heeded, and one after the answer does nothing', async () => {
  const before = await render(0.5).answer;
  let dropped;
  afterEntry(LIST.length, () => tell({ type: 'drop', render: dropped.id }));
  dropped = render(1);
  assert.deepEqual(await dropped.answer, { id: dropped.id, type: 'render', dropped: true, finished: LIST.length });
  const done = render(0.7);
  const { serial } = await done.answer;
  assert.equal(serial, before.serial + 1);
  tell({ type: 'drop', render: done.id });
  assert.equal((await render(0.6).answer).serial, serial + 1);
});

test('a new video in the middle of a render: the render is given up, and the track made is the new video\'s own sound', async () => {
  let loaded;
  afterEntry(1, () => { loaded = ask({ type: 'load', channels: other.map((x) => x.slice()), rate: RATE }); });
  const old = await render(1).answer;
  assert.equal(old.dropped, true);
  await loaded.answer;
  await rest();
  assert.ok(worked.length <= 2, `${worked.length} entries were worked through`);
  assert.deepEqual(await track('made'), other, 'the old render wrote nothing over it');
});

test('a change of levelling in the middle of a render: the render is given up, and the track made is the levelled sound', async () => {
  let levelled;
  afterEntry(1, () => { levelled = ask({ type: 'level', on: true }); });
  const old = await render(1).answer;
  assert.equal(old.dropped, true);
  assert.ok((await levelled.answer).gain > 1);
  await rest();
  assert.deepEqual(await track('made'), f32(level(f64(other), RATE).samples));
  await ask({ type: 'level', on: false }).answer;
});

test('a render asked for in the middle of another takes its place', async () => {
  let second;
  afterEntry(1, () => { second = render(0.5); });
  assert.equal((await render(1).answer).dropped, true);
  assert.equal((await second.answer).dropped, undefined);
  assert.deepEqual(await track('made'), f32(renderSound(f64(other), RATE, profile, 0.5).samples));
});

test('a render that fails says why, and the next is made', async () => {
  await assert.rejects(render(2).answer, /intensity runs from 0 to 1/);
  assert.equal((await render(1).answer).used, true);
});
