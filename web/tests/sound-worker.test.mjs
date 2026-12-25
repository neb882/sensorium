// AU-24: the sound worker (web/lib/sound/worker.js) by itself, in node, with a stand-in for the worker's `self`: a render that is
// out of date is given up between two entries of the sound list. The entries of `MODULES` are wrapped, so that a message can be
// sent at the moment an entry ends and the entries finished can be counted.
//   - A render told to drop after its first entry answers that it was dropped, with at most one more entry finished; the last
//     track made and its number stay as they were, and the next render is whole, even with a late word for the one before.
//   - A new video, a change of levelling or another render in the middle of a render gives it up, and it writes over nothing.
//   - A render worked through in steps gives the samples of `renderSound`.
// Since AU-28 also the page's player (web/lib/sound/player.js) over that worker, in node, with stand-ins for Web Audio's nodes, whose
// starts and stops are kept and mixed here as a browser would play them, and a clock that only the test moves:
//   - After a change every later round is the whole new track, sample for sample, through a second change before the first has
//     taken over, a pause and a play, a move back, compare, another playback rate, a change near the end and the fallback.
//   - The whole track takes over with no step, by the sound's clock, and only after the hold of the 8-second windows.
//   - The button that shuts the eyes brings in the closed sound with a crossfade of 0.6 seconds and the open track again over the
//     linger, under the caps; the last press wins; a change while it is held brings in that change's closed sound; compare, the
//     unticked box and a profile with no `closed.sound` change nothing; the open list is not run again for a press, except for a
//     track of over 60 seconds; and what is made in the spare time is put off or dropped for a change.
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
const DATA = { format: 1, name: 'worker-test', class: 'test', about: 'Four sound entries for the worker\'s test.', effects: [], sound: LIST };
const profile = parseProfile(DATA, EFFECTS, () => true, null, SOUND_EFFECTS);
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

// ---- AU-28: the page's player over the worker, with a clock that the test moves ----

const { SoundPlayer } = await import('../lib/sound/player.js');
const { caps, channelLevels, toneLevels, windowLevels } = await import('../lib/sound/guard.js');
const settled = () => new Promise((resolve) => setImmediate(resolve));

/** The player on a clip of `sound` that loops, over the worker above, with `nodes`, every buffer node it started. */
async function playerOn(sound, { rate = RATE, delay = null } = {}) {
  const nodes = [];
  const timers = [];
  let now = 0;
  const real = { setTimeout: globalThis.setTimeout, setInterval: globalThis.setInterval, clearInterval: globalThis.clearInterval, clearTimeout: globalThis.clearTimeout, Worker: globalThis.Worker, performance: Object.getOwnPropertyDescriptor(globalThis, 'performance') };
  const context = {
    sampleRate: rate,
    destination: {},
    get currentTime() { return Math.floor((now * rate) / 128 + 1e-6) * 128 / rate; }, // a browser's clock moves 128 samples at a time
    resume() {},
    createBuffer: (channels, length) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { length, numberOfChannels: channels, sampleRate: rate, duration: length / rate, getChannelData: (c) => data[c], copyToChannel: (x, c) => data[c].set(x) };
    },
    createGain: () => {
      const param = { value: 1, up: null, down: null, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime(value, when) { if (value) param.up = when; else param.down = when; } };
      return { gain: param, off: false, connect: (to) => to, disconnect() { this.off = true; } };
    },
    createBufferSource: () => {
      const node = { buffer: null, loop: false, playbackRate: { value: 1 }, stopped: Infinity, connect(to) { node.gain = to; return to; }, start(when, offset) { Object.assign(node, { when, offset }); nodes.push(node); }, stop(when = 0) { node.stopped = when; } };
      return node;
    },
  };
  // The worker's timers of 0 stay the machine's; the player's waits go by the test's clock.
  globalThis.setTimeout = (run, ms = 0) => {
    if (!(ms > 0)) return real.setTimeout(run, 0);
    const timer = { at: now + ms / 1000, run };
    timers.push(timer);
    return timer;
  };
  globalThis.clearTimeout = (timer) => { if (timer?.run) globalThis.clearInterval(timer); else real.clearTimeout(timer); };
  globalThis.setInterval = (run, ms) => { const timer = { at: now + ms / 1000, run, every: ms / 1000 }; timers.push(timer); return timer; };
  globalThis.clearInterval = (timer) => { const k = timers.indexOf(timer); if (k >= 0) timers.splice(k, 1); };
  Object.defineProperty(globalThis, 'performance', { configurable: true, value: { now: () => now * 1000 } });
  const told = [];
  const held = new Set(); // answers on their way
  globalThis.Worker = class {
    postMessage(message) {
      told.push(message);
      const mine = message.id === undefined ? undefined : `page ${message.id}`;
      if (mine) waiting.set(mine, (got) => {
        const give = () => { held.delete(mine); this.onmessage({ data: { ...got, id: message.id } }); };
        const late = delay?.(message) ?? 0;
        held.add(mine);
        if (late > 0) timers.push({ at: now + late, run: give }); else give();
      });
      tell({ ...message, ...(mine ? { id: mine } : {}), ...(message.type === 'drop' ? { render: `page ${message.render}` } : {}) });
    }
  };
  const events = new EventTarget();
  const clip = { seconds: 0, paused: true, events, makeSound: () => sound.map((x) => Float32Array.from(x)) };
  const player = new SoundPlayer();
  player.context = context;
  const length = sound[0].length / rate;
  /** Waits until the worker has answered all that it can before the clock moves. */
  const rest = async () => {
    for (let quiet = 0; quiet < 3;) {
      await settled();
      quiet = player.waiting.size - held.size > 0 ? 0 : quiet + 1;
    }
  };
  const out = {
    player, clip, nodes, told, rest, context,
    get now() { return now; },
    rateOf: 1,
    play() { clip.paused = false; events.dispatchEvent(new Event('play')); },
    pause() { clip.paused = true; events.dispatchEvent(new Event('pause')); },
    seek(to) { clip.seconds = to; events.dispatchEvent(new Event('seeked')); },
    /** Moves the clock, and the clip with it while it plays, in steps of 0.05 seconds. */
    async go(seconds) {
      for (const end = now + seconds; now < end - 1e-9;) {
        const step = Math.min(0.05, end - now);
        now += step;
        if (!clip.paused) clip.seconds = (clip.seconds + step * out.rateOf) % length;
        for (const timer of timers.filter((t) => t.at <= now + 1e-9)) {
          const k = timers.indexOf(timer);
          if (k < 0) continue;
          if (timer.every) timer.at += timer.every; else timers.splice(k, 1);
          timer.run();
        }
        await rest();
      }
    },
    /** A page that stands still for `seconds`: the clock goes on, and then an answer held back is seen before the look at the drift. */
    async stall(seconds) {
      now += seconds;
      if (!clip.paused) clip.seconds = (clip.seconds + seconds * out.rateOf) % length;
      for (const timer of timers.filter((t) => !t.every && t.at <= now)) { timers.splice(timers.indexOf(timer), 1); timer.run(); }
      await rest();
    },
    /** New settings, and the clock moved on for `seconds`. */
    async change(settings, seconds = 0) {
      const done = player.set(settings);
      await rest();
      await out.go(seconds);
      return done;
    },
    /** What is heard from `from` to `to` seconds of the clock, as the nodes play it: the mix, one Float64Array a channel. */
    heard(from, to) {
      const first = Math.round(from * rate), last = Math.round(to * rate);
      const mix = sound.map(() => new Float64Array(last - first));
      for (const node of nodes) {
        if (node.gain.off || node.stopped <= node.when) continue;
        const starts = Math.round(node.when * rate), stops = Math.min(last, Math.ceil(node.stopped * rate - 1e-3));
        const { up, down } = node.gain.gain;
        for (let n = Math.max(first, starts); n < stops; n++) {
          const place = node.offset * rate + (n - starts) * node.playbackRate.value;
          if (!node.loop && place >= node.buffer.length) break;
          let level = up === null ? 1 : Math.min(1, (n / rate - node.when) / (up - node.when));
          if (down !== null) level = Math.min(level, Math.max(0, (down - n / rate) / 0.005));
          mix.forEach((x, c) => { x[n - first] += level * node.buffer.getChannelData(c)[Math.round(place) % node.buffer.length]; });
        }
      }
      return mix;
    },
    close() {
      player.detach();
      Object.assign(globalThis, { setTimeout: real.setTimeout, setInterval: real.setInterval, clearInterval: real.clearInterval, clearTimeout: real.clearTimeout, Worker: real.Worker });
      Object.defineProperty(globalThis, 'performance', real.performance);
    },
  };
  const attached = player.attach(clip);
  await rest();
  await attached;
  return out;
}

const settings = (intensity, more = {}) => ({ profile, intensity, fixed: [], on: true, level: false, ...more });
const LONG = 12; // seconds of the clip: long enough for a change and its hold inside one round
const bed = room(RATE, LONG, 2);
const wanted = (intensity, sound = bed) => f32(renderSound(f64(sound), RATE, profile, intensity).samples);
const mostApart = (a, b) => Math.max(...a.map((x, c) => x.reduce((most, v, n) => Math.max(most, Math.abs(v - b[c][n])), 0)));

/** The next whole round from now is `track`, sample for sample, whichever nodes play it. */
async function nextRoundIs(run, track, what) {
  const left = LONG - run.player.position();
  const from = run.context.currentTime + left;
  await run.go(left + LONG + 0.2);
  // The first and the last 0.05 seconds are left out where a drift may be put right at the join of the clip's own loop.
  const heard = run.heard(from, from + LONG);
  assert.equal(mostApart(heard, track), 0, what);
}

/** A player on `bed` that plays from `at` with the track of `intensity` in place, a round of which has gone by. */
async function playing(intensity, at, options) {
  const run = await playerOn(bed, options);
  await run.change(settings(intensity));
  run.clip.seconds = at;
  run.play();
  await run.go(0.2);
  return run;
}

test('AU-28: after two changes the round that follows is the second one\'s whole track, and at 0 it is the input', async () => {
  const run = await playing(0.5, 2);
  try {
    await run.change(settings(1), 1.5);
    assert.equal(run.player.heard.serial, run.player.made.serial, 'the first came in');
    await run.change(settings(0.8), 3);
    await nextRoundIs(run, wanted(0.8), 'the round after is the track of 0.8');
    await run.change(settings(0), 3);
    await nextRoundIs(run, f32(bed), 'and with the slider at 0, the input');
  } finally { run.close(); }
});

test('AU-28: a second change before the first has taken over, compare held through a change, a pause and a play, and a move back: only the new track is heard after', async () => {
  const run = await playing(0.5, 2);
  try {
    // The second comes 0.3 seconds after the first is asked for, so that it lands in the first one's stretch.
    await run.change(settings(1), 0.3);
    await run.change(settings(0.7), 2.5);
    await nextRoundIs(run, wanted(0.7), 'two changes in one stretch');
    // Compare is held as the change is made, and let go later.
    run.player.compare(true);
    await run.change(settings(0.9), 1);
    const from = run.context.currentTime;
    const place = Math.round(run.player.position() * RATE);
    await run.go(0.5);
    assert.equal(mostApart(run.heard(from, from + 0.4), f32(bed).map((x) => x.subarray(place, place + 0.4 * RATE))), 0, 'the input is heard while it is held');
    assert.equal(run.player.buffer, run.player.start);
    run.player.compare(false);
    await run.go(0.2);
    await nextRoundIs(run, wanted(0.9), 'let go, the track made meanwhile');
    // A pause just after the change has come in, and a play.
    await run.change(settings(0.6), 1);
    run.pause();
    await run.go(0.5);
    run.play();
    await run.go(0.2);
    await nextRoundIs(run, wanted(0.6), 'a pause and a play');
    // A move back to before the change: what is heard from there is the new track, at once.
    await run.go(3);
    await run.change(settings(1), 1);
    run.seek(1);
    await run.go(0.05);
    const since = run.context.currentTime;
    const at = Math.round(run.player.position() * RATE);
    await run.go(1.5);
    assert.equal(mostApart(run.heard(since, since + 1.4), wanted(1).map((x) => x.subarray(at, at + 1.4 * RATE))), 0, 'from the place moved to');
    await nextRoundIs(run, wanted(1), 'and the round after');
  } finally { run.close(); }
});

test('AU-28: a change 1 second before the end waits for the round, and one on a paused clip comes in where it is; neither leaves the old sound', async () => {
  const run = await playing(0.5, LONG - 1);
  try {
    await run.change(settings(1), 3);
    assert.equal(run.player.heard.serial, run.player.made.serial);
    assert.ok(run.player.heard.at < 2, `it came in after the loop, at ${run.player.heard.at}`);
    await nextRoundIs(run, wanted(1), 'near the end');
    run.pause();
    await run.go(0.2);
    await run.change(settings(0.6), 0.5);
    run.play();
    await run.go(2);
    await nextRoundIs(run, wanted(0.6), 'paused');
  } finally { run.close(); }
});

test('AU-28: the change is played once, what is heard over it is under the caps, and the whole track takes over at the sample where the two are one', async () => {
  const run = await playing(0.5, 2);
  try {
    const before = run.nodes.length;
    await run.change(settings(1), 4);
    const [change, whole] = run.nodes.slice(before);
    assert.equal(run.nodes.length, before + 2, 'one node for the change and one for the whole track');
    assert.equal(change.stopped, whole.when, 'the one stops as the other starts');
    const place = Math.round(whole.offset * RATE);
    assert.equal(Math.round((change.offset + whole.when - change.when) * RATE), place, 'at the same place of the clip');
    const { at } = run.player.heard;
    assert.ok(whole.offset - at >= 1 && whole.offset - at < 1.1, `it takes over ${whole.offset - at} seconds after the change`);
    for (let c = 0; c < 2; c++) {
      const [a, b] = [change, whole].map((node) => node.buffer.getChannelData(c).subarray(place, place + RATE / 10));
      assert.deepEqual(a, b, 'the two are the same for 0.1 seconds from there');
    }
    assert.ok(mostApart([change.buffer.getChannelData(0).subarray(0, at * RATE)], [whole.buffer.getChannelData(0).subarray(0, at * RATE)]) > 1e-4, 'and not before the change');
    const limits = caps(f64(bed), RATE);
    const heard = run.heard(run.now - 5, run.now - 0.1);
    const slack = 1 + 1e-6; // the 32-bit rounding
    assert.ok(Math.max(...windowLevels(heard, RATE)) <= limits.cap * slack, 'the loudest 0.4 seconds');
    for (const one of channelLevels(heard, RATE)) assert.ok(Math.max(...one) <= limits.channelCap * slack, 'one ear');
    assert.ok(heard.every((x) => x.every((v) => Math.abs(v) <= limits.ceiling * slack)), 'the largest sample');
  } finally { run.close(); }
});

test('AU-28: where the hold of the 8-second windows lowers the new track, the whole one takes over only after it, or as the clip goes round', async () => {
  const seconds = 24;
  const rate = 16000;
  // The input holds a high tone twice as loud for its first 4 seconds only, so that 8 seconds of either track are under the held
  // cap, and the end of the one and the start of the other are not.
  const tone = (from, to, level) => [0, 1].map(() => Float64Array.from({ length: seconds * rate }, (_, n) => (n >= from * rate && n < to * rate ? level * Math.sin((2 * Math.PI * 3000 * n) / rate) : 0)));
  const { crossfade } = await import('../lib/sound/compose.js');
  const input = tone(0, 4, 0.2);
  const limits = caps(input, rate);
  for (const [at, ends] of [[6, false], [19, true]]) {
    const change = crossfade(tone(at - 4, at, 0.19), tone(at, at + 4, 0.19), at * rate, rate, limits);
    assert.ok(change.heldGain < 0.95, `the hold acts (${change.heldGain})`);
    const next = tone(at, at + 4, 0.19);
    assert.ok(change.over > change.to, 'the change is not the new track where its stretch ends');
    assert.ok(change.over <= Math.min(seconds, at + 9.5) * rate, `it is over at ${change.over / rate}`);
    assert.ok(change.samples.every((x, c) => x.subarray(change.over).every((v, k) => v === next[c][change.over + k])), 'from there on it is the new track');
    assert.ok(change.samples.some((x, c) => x[change.over - 1] !== next[c][change.over - 1]), 'and not one sample earlier');
    if (ends) assert.ok(change.over > (at + 3.9) * rate);
  }
  // The same in the player: an entry that stands in for `pulse` gives the one tone at 0.5 and the other at 1.
  const kept = MODULES.get('pulse');
  MODULES.set('pulse', { ...kept, apply: (sound, values) => (values.at('pulse', 0) > 0.3 ? tone(6, 10, 0.19) : tone(2, 6, 0.19)) });
  const only = { ...profile, sound: profile.sound.filter((use) => use.effect.name === 'pulse') };
  const run = await playerOn(input, { rate });
  try {
    await run.change(settings(0.5, { profile: only }));
    run.clip.seconds = 1;
    run.play();
    await run.go(4);
    // The page's lead is 0.75 seconds, so this comes in near 6 seconds, where the old tone ends and the new one starts.
    const before = run.nodes.length;
    await run.change(settings(1, { profile: only }), 14);
    const [change, whole] = run.nodes.slice(before);
    const at = run.player.heard.at;
    assert.ok(at > 5.5 && at < 6.2, `it came in at ${at}`);
    assert.ok(whole.offset > at + 3.5, `the whole track took over at ${whole.offset}, before the hold was over`);
    const place = Math.round(whole.offset * rate);
    assert.ok(change.buffer.getChannelData(0).subarray(place).every((v, k) => v === whole.buffer.getChannelData(0)[place + k]), 'with no step');
  } finally {
    run.close();
    MODULES.set('pulse', kept);
  }
});

test('AU-28: a change after the round has gone by is worked from the whole track, and one in the same round from the change', async () => {
  const run = await playing(0.5, 2);
  try {
    const taken = () => run.told.filter((m) => m.type === 'taken').length;
    const before = taken();
    await run.change(settings(1), 4);
    assert.equal(taken(), before, 'in its round nothing is said');
    await run.go(LONG);
    assert.equal(taken(), before + 1, 'once it has gone round the worker is told');
    // The next change's old part is the whole track of 1 from its first sample, and not what stood there before the first change.
    await run.change(settings(0.6), 1.2);
    let { at } = run.player.heard;
    let change = run.nodes.at(-2).buffer;
    const upTo = Math.round((at - 0.6) * RATE);
    assert.equal(mostApart([change.getChannelData(0).subarray(0, upTo)], [wanted(1)[0].subarray(0, upTo)]), 0);
    // One more in the same round: its old part is the change before it, as it was heard.
    const first = at;
    await run.change(settings(1), 1.5);
    ({ at } = run.player.heard);
    assert.ok(at > first && at < first + 3, `the second came in at ${at}, the first at ${first}`);
    const heardBefore = change;
    change = run.nodes.at(-2).buffer;
    const upToNext = Math.round((at - 0.6) * RATE);
    assert.equal(mostApart([change.getChannelData(0).subarray(0, upToNext)], [heardBefore.getChannelData(0).subarray(0, upToNext)]), 0, 'the change before it');
  } finally { run.close(); }
});

test('AU-28: at another playback rate the whole track takes over at its own time, and the fallback of a slow device plays only the new track', async () => {
  let slow = false;
  const run = await playing(0.5, 1, { delay: (message) => (slow && message.type === 'switch' ? 3.5 : 0) });
  try {
    await run.change(settings(1), 0.8);
    const { rate } = run.player.timeline;
    assert.equal(rate, 1);
    Object.defineProperty(run.player.timeline, 'rate', { configurable: true, get: () => run.rateOf });
    run.rateOf = 2;
    run.clip.events.dispatchEvent(new Event('seeked'));
    await run.go(3);
    const [change, whole] = run.nodes.slice(-2);
    assert.ok(Math.abs((whole.when - change.when) * 2 + change.offset - whole.offset) < 1e-6, 'the place goes on across the join at twice the speed');
    assert.equal(change.stopped, whole.when);
    assert.notEqual(change.buffer, whole.buffer);
    run.rateOf = 1;
    run.clip.events.dispatchEvent(new Event('seeked'));
    await run.go(1);
    slow = true;
    const { fallbacks } = run.player;
    await run.change(settings(0.7), 14);
    assert.equal(run.player.fallbacks, fallbacks + 1);
    assert.equal(run.player.heard.serial, run.player.made.serial);
    slow = false;
    await nextRoundIs(run, wanted(0.7), 'after the fallback');
  } finally { run.close(); }
});

// ---- AU-28: the button that shuts the eyes ----

const BEHIND = { arrive: 0.5, linger: 1.5, effects: [], sound: [entry('auditory-suppression', { muffling: [[0, 0], [0.3, 0.8]], cutoff: [[0, 700]] }), entry('auditory-distortion', { room: [[0, 0], [0.3, 0.8]] })] };
const eyed = parseProfile({ ...DATA, closed: BEHIND }, EFFECTS, () => true, null, SOUND_EFFECTS);
const { closedSteps, renderSteps } = await import('../lib/sound/render.js');
const through = (steps) => { for (;;) { const step = steps.next(); if (step.done) return step.value; } };
/** The closed sound at an intensity, from end to end, as the modules make it. */
const closedOf = (intensity, sound = bed) => through(closedSteps(through(renderSteps(f64(sound), RATE, eyed, intensity)).open, f64(sound), RATE, eyed, intensity)).samples;
const renders = (run) => run.told.filter((m) => m.type === 'render').length;
/** The next round is `track` within what 32-bit numbers and their margin leave (`KEEP`'s tracks in worker.js). */
async function nextRoundNear(run, track, what) {
  const left = LONG - run.player.position();
  const from = run.context.currentTime + left;
  await run.go(left + LONG + 0.2);
  const apart = mostApart(run.heard(from, from + LONG), track);
  assert.ok(apart < 1e-6, `${what}: ${apart} apart`);
}
function underCaps(heard, what, sound = bed) {
  const limits = caps(f64(sound), RATE);
  const slack = 1 + 1e-6;
  assert.ok(Math.max(...windowLevels(heard, RATE)) <= limits.cap * slack, `${what}: the loudest 0.4 seconds`);
  for (const one of channelLevels(heard, RATE)) assert.ok(Math.max(...one) <= limits.channelCap * slack, `${what}: one ear`);
  assert.ok(heard.every((x) => x.every((v) => Math.abs(v) <= limits.ceiling * slack)), `${what}: the largest sample`);
}

test('AU-28: pressed, the closed sound comes in over 0.6 seconds and no open list is run; let go, the open track is back over the linger, sample for sample', async () => {
  const run = await playing(0.5, 1);
  try {
    await run.change(settings(1, { profile: eyed }), 3);
    const before = renders(run);
    const from = run.now;
    const pressed = run.player.shut(true);
    await run.go(3);
    await pressed;
    assert.equal(run.player.heard.eyes, true);
    assert.equal(run.told.filter((m) => m.type === 'switch').at(-1).fade, 0.6 * RATE);
    await nextRoundNear(run, closedOf(1), 'the closed sound');
    const released = run.player.shut(false);
    await run.go(4);
    await released;
    assert.equal(run.player.heard.eyes, false);
    assert.equal(run.told.filter((m) => m.type === 'switch').at(-1).fade, 1.5 * RATE);
    underCaps(run.heard(from, run.now - 0.1), 'the press and the release');
    await nextRoundIs(run, wanted(1), 'the open track');
    assert.equal(renders(run), before, 'the open list was not run again');
  } finally { run.close(); }
});

test('AU-28: the last press wins, a change while the button is held brings in its closed sound alone, and compare holds it back', async () => {
  const run = await playing(0.5, 1);
  try {
    await run.change(settings(1, { profile: eyed }), 3);
    run.player.shut(true);
    run.player.shut(false);
    run.player.shut(true);
    await run.go(2);
    assert.equal(run.player.heard.eyes, true, 'pressed, let go and pressed at once');
    run.player.shut(false);
    run.player.shut(true);
    run.player.shut(false);
    await run.go(4);
    assert.equal(run.player.heard.eyes, false);
    run.player.shut(true);
    await run.go(3);
    const switches = run.told.filter((m) => m.type === 'switch').length;
    await run.change(settings(0.6, { profile: eyed }), 3);
    assert.ok(run.told.filter((m) => m.type === 'switch').slice(switches).every((m) => m.eyes), 'the open track of the change never comes in');
    await nextRoundNear(run, closedOf(0.6), 'the closed sound of the change');
    // Let go while compare is held: the original goes on, and the open track is heard at its release.
    run.player.compare(true);
    const nodes = run.nodes.length;
    run.player.shut(false);
    await run.go(2);
    assert.equal(run.nodes.length, nodes, 'nothing started');
    assert.equal(run.player.buffer, run.player.start);
    run.player.compare(false);
    await run.go(1);
    await nextRoundIs(run, wanted(0.6), 'after compare');
  } finally { run.close(); }
});

test('AU-28: the button changes nothing with the box unticked, for a profile with no closed sound, and at intensity 0, where the closed sound is the input', async () => {
  const run = await playing(0.5, 1);
  try {
    for (const [what, given] of [['no closed sound', settings(1)], ['unticked', settings(1, { profile: eyed, on: false })]]) {
      await run.change(given, 3);
      const told = run.told.length;
      const nodes = run.nodes.length;
      await run.player.shut(true);
      await run.go(1);
      await run.player.shut(false);
      await run.go(1);
      assert.equal(run.told.slice(told).filter((m) => m.type !== 'taken').length, 0, `${what}: the worker is asked for nothing`);
      assert.equal(run.nodes.length, nodes, what);
    }
    await run.change(settings(0, { profile: eyed }), 3);
    run.player.shut(true);
    await run.go(3);
    assert.equal(run.player.heard.eyes, true);
    await nextRoundIs(run, f32(bed), 'the input, sample for sample');
  } finally { run.close(); }
});

test('AU-28: the closed sound made in the spare time is dropped for a change, and a short round takes a shorter crossfade', async () => {
  await ask({ type: 'load', channels: bed.map((x) => x.slice()), rate: RATE }).answer;
  const made = await ask({ type: 'render', profile: eyed, intensity: 1, fixed: [], on: true }).answer;
  assert.equal(made.spare, true);
  let next;
  afterEntry(1, () => { next = ask({ type: 'render', profile: eyed, intensity: 0.5, fixed: [], on: true }); });
  const closed = await ask({ type: 'closed' }).answer;
  assert.deepEqual([closed.type, closed.dropped, closed.finished], ['closed', true, 1]);
  assert.equal((await next.answer).serial, made.serial + 1);
  const short = room(RATE, 2.2, 2); // less than LEAD, 0.6 seconds and `AFTER`
  const run = await playerOn(short);
  try {
    await run.change(settings(1, { profile: eyed }));
    run.play();
    await run.go(4);
    run.player.shut(true);
    await run.go(6);
    assert.equal(run.player.heard.eyes, true);
    assert.equal(run.player.fallbacks, 0);
    const { fade } = run.told.filter((m) => m.type === 'switch').at(-1);
    assert.ok(fade >= 0.05 * RATE && fade < 0.6 * RATE, `a crossfade of ${fade / RATE} seconds`);
    run.player.shut(false);
    await run.go(6);
    assert.equal(run.player.heard.eyes, false);
    assert.equal(run.player.fallbacks, 0);
  } finally { run.close(); }
});

test('AU-28: the closed sound of a track of over 60 seconds is made at each press, from the open list again, and is the same sound', async () => {
  const rate = 4000;
  const long = room(rate, 61, 1);
  await ask({ type: 'load', channels: long.map((x) => x.slice()), rate }).answer;
  const made = await ask({ type: 'render', profile: eyed, intensity: 1, fixed: [], on: true }).answer;
  assert.equal(made.spare, false, 'nothing is made ahead');
  worked = [];
  const closed = await ask({ type: 'closed' }).answer;
  assert.equal(closed.kept, false);
  assert.equal(worked.length, eyed.sound.length + eyed.closed.sound.length, 'both lists are run');
  const got = await track('closed');
  const mine = through(closedSteps(through(renderSteps(f64(long), rate, eyed, 1)).open, f64(long), rate, eyed, 1)).samples;
  assert.ok(mostApart(got, mine) < 1e-6);
  await ask({ type: 'switch', at: 0, whole: true, eyes: true }).answer;
  await ask({ type: 'commit' }).answer;
  await assert.rejects(ask({ type: 'switch', at: 0, whole: true, eyes: true }).answer, /has not been made/, 'it is not kept past its press');
});

/** Runs `body` with two modules put in the place of the closed sound's and the open one's, so that each gives the track named. */
async function standingIn(open, closed, body) {
  const kept = ['pulse', 'auditory-suppression'].map((name) => [name, MODULES.get(name)]);
  const mean = (sound, track) => (sound[0].length === track[0].length ? track : sound);
  MODULES.set('pulse', { ...kept[0][1], apply: (sound) => mean(sound, open) });
  MODULES.set('auditory-suppression', { ...kept[1][1], apply: (sound) => mean(sound, closed) });
  try {
    await body(parseProfile({ ...DATA, sound: [entry('pulse', { pulse: [[0, 0], [1, 0.5]] })], closed: { linger: 1.5, effects: [], sound: [entry('auditory-suppression', { muffling: [[0, 0], [1, 0.8]] })] } }, EFFECTS, () => true, null, SOUND_EFFECTS));
  } finally { for (const [name, module] of kept) MODULES.set(name, module); }
}

test('AU-28: a press between two loud tracks whose loud parts meet at the change is under the caps, which it would be over by itself', async () => {
  // Loud noise and a high tone: 4 seconds of the clip, the same of the open track up to the press, and of the closed one from it.
  const noise = (() => { let s = 12345; return Float64Array.from({ length: LONG * RATE }, () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; }); })();
  const loud = (from, to) => [0, 1].map((c) => Float64Array.from({ length: LONG * RATE }, (_, n) => (n >= from * RATE && n < to * RATE ? 0.5 * noise[(n + 7919 * c) % noise.length] + 0.2 * Math.sin((2 * Math.PI * 3000 * n) / RATE) : 0.02 * noise[n])));
  const clip = loud(0, 4);
  await standingIn(loud(1, 5.05), loud(5.3, 9.3), async (standIn) => {
    const run = await playerOn(clip);
    try {
      await run.change(settings(1, { profile: standIn }));
      run.clip.seconds = 0.9;
      run.play();
      await run.go(3.35);
      const from = run.now - 3.2;
      run.player.shut(true);
      await run.go(6.5);
      const { at, eyes } = run.player.heard;
      assert.ok(eyes && at > 4.9 && at < 5.1, `the press came in at ${at}`);
      const heard = run.heard(from, run.now - 0.1);
      underCaps(heard, 'the press', clip);
      const { toneCap, heldCap } = caps(f64(clip), RATE);
      const { short, held } = toneLevels(heard, RATE);
      assert.ok(short <= toneCap * (1 + 1e-6) && held <= heldCap * (1 + 1e-6), `the high band: ${short / toneCap} and ${held / heldCap} of its caps`);
    } finally { run.close(); }
  });
});

test('AU-28: let go near the end of a round, the open track comes in over what is left of it; only with less than 0.3 seconds left does it wait for the next', async () => {
  for (const [at, waits] of [[9.2, false], [9.8, false], [10.1, true]]) {
    const run = await playing(0.5, 1);
    try {
      await run.change(settings(1, { profile: eyed }), 3);
      run.player.shut(true);
      await run.go(3);
      assert.equal(run.player.heard.eyes, true);
      await run.go(at - run.player.position());
      const pressed = run.player.position();
      const before = run.told.filter((m) => m.type === 'switch').length;
      run.player.shut(false);
      await run.go(3.2);
      const { heard } = run.player;
      assert.equal(heard.eyes, false, `let go at ${at}`);
      const { fade } = run.told.filter((m) => m.type === 'switch')[before];
      if (waits) assert.ok(heard.at < 2 && fade === 1.5 * RATE, `let go at ${pressed}: it came in at ${heard.at}, over ${fade / RATE} seconds`);
      else {
        assert.ok(heard.at - pressed < 0.8, `let go at ${pressed}, it came in at ${heard.at}`);
        assert.ok(fade >= 0.3 * RATE - 1 && fade < 1.5 * RATE && heard.at + fade / RATE + 1 <= LONG + 1e-3, `a crossfade of ${fade / RATE} seconds at ${heard.at}`);
      }
      await nextRoundIs(run, wanted(1), 'the open track');
    } finally { run.close(); }
  }
});

test('AU-28: the closed sound is made ahead once 2 seconds have gone by with nothing asked for, and a change puts it off', async () => {
  const run = await playing(0.5, 1);
  const closed = () => run.told.filter((m) => m.type === 'closed').length;
  try {
    await run.change(settings(1, { profile: eyed }), 1.5);
    assert.equal(closed(), 0, 'not yet');
    await run.change(settings(0.8, { profile: eyed }), 1.5);
    assert.equal(closed(), 0, 'put off by the change');
    await run.go(1.5);
    assert.equal(closed(), 1, 'made ahead');
    run.player.shut(true);
    await run.go(2);
    assert.equal(run.player.heard.eyes, true);
    assert.equal(closed(), 1, 'and not again for the press');
  } finally { run.close(); }
});

test('AU-28: where the whole track comes only after the round has gone by, on a page that stood still, it is played at the next look', async () => {
  let late = false;
  const run = await playing(0.5, 8, { delay: (message) => (late && message.type === 'whole' ? 2 : 0) });
  try {
    late = true;
    const done = run.player.set(settings(1));
    await run.rest();
    await run.go(1.2);
    assert.equal(run.player.heard.serial, run.player.made.serial);
    assert.equal(run.player.joint.whole, null, 'the whole track is not here yet');
    await run.stall(LONG - run.player.position() + 0.3);
    late = false;
    await done;
    await run.go(0.2);
    const since = run.context.currentTime;
    const at = Math.round(run.player.position() * RATE);
    await run.go(1.5);
    assert.equal(mostApart(run.heard(since, since + 1.4), wanted(1).map((x) => x.subarray(at, at + 1.4 * RATE))), 0, 'the new track, from the start of the round');
  } finally { run.close(); }
});
