// The rating page (WB-17, docs/RATING.md): one blind sitting of a set of comparisons, every clip counted for flashing
// before the first is shown, and one file of the rater's choices saved on their own device. Nothing is sent anywhere and
// nothing is stored: the page reads its own files by relative addresses and writes nothing but the file the rater saves.
//
// Blinding: the page's words, attributes, title and console never name a profile, a draft, an effect, a file, a side
// or an intensity. The substance's own word is the one name it says. An error is shown in generic words: an error of
// the api, which names effects, is never passed on.
import { createCounting, loadSet, countClip, parityOf, sceneFrame, sideProfile, sideIntensity, SittingError } from './lib/sitting.js';

const SET = 'rate/sets/ketamine-1.json';
const SECOND = 1000;

const $ = (id) => document.getElementById(id);
const status = $('status');

const state = {
  counting: null, // { canvas, gpu, api }: the counting's own context, on a canvas that is not in the document
  loaded: null, // { set, sha256, profiles, photo, parity }
  counts: {}, // counts[scene][side]: what countClip gave
  refused: [],
  trials: [], // the trials to show, in order
  records: [],
  index: -1,
  orderSeed: 0,
  sitting: '',
  parity: null,
  shownSize: null,
  play: null, // the play under way: { stop() }
  trial: null, // the record of the trial on show
  firstEnded: 0, // performance.now() at the end of the trial's first play
  holds: new Set(),
  input: null, // the input frame on show, for "Hold to see the original"
};

function fail(text) {
  status.textContent = text;
  status.dataset.state = 'failed';
  $('rate').hidden = true;
}

// ---- the order of the trials ----

/** mulberry32: a stream of numbers from 0 to 1 from a 32-bit seed. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The trials of a sitting from its order seed: for each comparison, in the set's order, and each scene, a coin from the
 * stream says which side is on the left at the first showing, and the second showing swaps them; then the trials are put in
 * order by a Fisher-Yates shuffle from the same stream. Each is `{ comparison, scene, left, right }`.
 */
export function trialsFor(orderSeed, comparisons, scenes) {
  const next = mulberry32(orderSeed);
  const trials = [];
  for (const comparison of comparisons) {
    for (const scene of scenes) {
      const [first, second] = next() < 0.5 ? [comparison.a, comparison.b] : [comparison.b, comparison.a];
      trials.push({ comparison: comparison.id, scene, left: first, right: second });
      trials.push({ comparison: comparison.id, scene, left: second, right: first });
    }
  }
  for (let i = trials.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [trials[i], trials[j]] = [trials[j], trials[i]];
  }
  return trials;
}

function randomHex(bytes) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, '0')).join('');
}

// ---- the count ----

async function countAll() {
  const { set, photo, profiles } = state.loaded;
  const clips = [];
  for (const scene of set.scenes) for (const side of Object.keys(set.sides)) clips.push({ scene, side });
  const total = clips.length * set.frames;
  const bar = $('count-progress');
  bar.max = total; // whole frames, so that the bar's attributes hold no figure of a clip
  bar.value = 0;
  let before = 0;
  for (const [n, { scene, side }] of clips.entries()) {
    $('count-status').textContent = `Clip ${n + 1} of ${clips.length}.`;
    const done = await countClip(state.counting.api, photo, set, scene, side, {
      profiles,
      allowFlicker: true, // the rater has seen the warning and ticked the box; nothing over the limit is shown
      progress: (frames) => { bar.value = before + frames; },
    });
    before += set.frames;
    (state.counts[scene] ??= {})[side] = { output: done.output, input: done.input };
    if (done.refused) state.refused.push({ scene, side, why: done.refused });
  }
  bar.value = total;
  $('count-status').textContent = 'Done.';
}

// ---- a trial ----

const views = () => [$('left-view'), $('right-view')];
const originals = () => [$('left-original'), $('right-original')];

function paint(canvas, image) {
  if (canvas.width !== image.width || canvas.height !== image.height) {
    canvas.width = image.width;
    canvas.height = image.height;
  }
  canvas.getContext('2d', { colorSpace: 'srgb' }).putImageData(image, 0, 0);
}

function paintOriginal() {
  if (!state.holds.size || !state.input) return;
  for (const canvas of originals()) paint(canvas, state.input);
}

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

/**
 * Plays both sides of the trial on show from frame 0: each side by its own `clip()` session, with the flash guard on,
 * on the counting context's api, frame by frame in order, never skipping one and never faster than 24 a second. Resolves
 * with `{ rate, damped }` when the last frame has been drawn, or with null when stopped.
 */
function play(trial) {
  const { set, photo, profiles } = state.loaded;
  const sides = [trial.left, trial.right];
  const clips = sides.map((side) => {
    const seeds = set.seeds?.[side];
    return state.counting.api.clip(sideProfile(set, side, profiles), { seeds: seeds && seeds.length ? seeds : null, allowFlicker: true, guard: true });
  });
  let stopped = false;
  const handle = {
    stop() {
      stopped = true;
    },
  };
  handle.done = (async () => {
    let damped = false;
    let began = null;
    let last = null;
    try {
      for (let i = 0; i < set.frames; i++) {
        // Never faster than the clip's own rate: frame i waits for its time from the first frame.
        while (!stopped && began !== null && performance.now() < began + (i * SECOND) / set.fps) await nextFrame();
        if (stopped) return null;
        const seconds = i / set.fps;
        const input = sceneFrame(photo, set, trial.scene, i);
        const drawn = clips.map((made, k) => made.frame(input, sideIntensity(set, sides[k]), {}, { seconds }));
        drawn.forEach((image, k) => paint(views()[k], image));
        if (drawn.some((image) => image.damp < 1)) {
          damped = true;
          $('guard-note').hidden = false;
        }
        state.input = input;
        paintOriginal();
        if (began === null) began = performance.now();
        last = performance.now();
        if (i === 0 && !state.shownSize) {
          const box = views()[0].getBoundingClientRect();
          state.shownSize = [Math.round(box.width), Math.round(box.height)];
        }
        await nextFrame();
      }
      const elapsed = (last - began) / SECOND + 1 / set.fps;
      return { rate: set.frames / elapsed / set.fps, damped };
    } finally {
      clips.forEach((made) => made.dispose());
    }
  })();
  return handle;
}

function stopPlay() {
  state.play?.stop();
  state.play = null;
}

async function startPlay() {
  stopPlay();
  const record = state.trial;
  const trial = state.trials[state.index];
  record.plays += 1;
  $('play-again').disabled = true;
  $('play-note').textContent = 'Playing.';
  const handle = play(trial);
  state.play = handle;
  let result = null;
  try {
    result = await handle.done;
  } catch {
    // An error of the api names effects, so it is not shown or logged: the trial is marked as not shown whole.
    stopPlay();
    fail('Something went wrong drawing the clips, so this sitting cannot go on. Nothing was sent anywhere.');
    return;
  }
  if (state.play === handle) state.play = null;
  if (!result || state.trial !== record) return;
  record.damped = record.damped || result.damped;
  if (record.rate === null) {
    record.rate = result.rate;
    state.firstEnded = performance.now();
    for (const button of document.querySelectorAll('.answer')) button.disabled = false;
  }
  $('play-again').disabled = false;
  $('play-note').textContent = 'The clips have ended.';
}

function showTrial() {
  const trial = state.trials[state.index];
  const { set } = state.loaded;
  state.trial = {
    comparison: trial.comparison,
    scene: trial.scene,
    left: trial.left,
    right: trial.right,
    answer: null,
    chosen: null,
    close: null,
    ms: null,
    plays: 0,
    rate: null,
    damped: false,
    counted: [state.counts[trial.scene][trial.left].output, state.counts[trial.scene][trial.right].output],
  };
  $('trial-number').textContent = `Pair ${state.index + 1} of ${state.trials.length}.`;
  for (const button of document.querySelectorAll('.answer')) {
    button.disabled = true;
    button.setAttribute('aria-pressed', 'false');
  }
  for (const box of document.querySelectorAll('input[name="close"]')) box.checked = false;
  $('closeness').hidden = true;
  $('next').disabled = true;
  $('guard-note').hidden = true;
  $('play-again').disabled = true;
  for (const canvas of views()) {
    canvas.width = set.size[0];
    canvas.height = set.size[1];
  }
  startPlay();
}

function answer(word) {
  const record = state.trial;
  if (!record || record.rate === null) return;
  record.answer = word;
  record.chosen = word === 'left' ? record.left : word === 'right' ? record.right : null;
  record.ms = Math.round(performance.now() - state.firstEnded);
  for (const button of document.querySelectorAll('.answer')) button.setAttribute('aria-pressed', String(button.id === `answer-${word}`));
  $('closeness').hidden = word === 'none';
  if (word === 'none') {
    record.close = null;
    for (const box of document.querySelectorAll('input[name="close"]')) box.checked = false;
  }
  $('next').disabled = false;
}

function next() {
  const record = state.trial;
  if (!record || record.answer === null) return;
  stopPlay();
  state.records.push(record);
  state.trial = null;
  state.index += 1;
  if (state.index < state.trials.length) {
    showTrial();
    return;
  }
  $('trial').hidden = true;
  $('done').hidden = false;
  $('left-out').hidden = state.refused.length === 0;
  $('save').focus();
}

// ---- hold to see the original ----

function hold(kind) {
  state.holds.add(kind);
  paintOriginal();
  for (const canvas of originals()) canvas.hidden = !state.input;
  $('hold').classList.add('held');
}

function release(kind) {
  state.holds.delete(kind);
  if (state.holds.size) return;
  for (const canvas of originals()) canvas.hidden = true;
  $('hold').classList.remove('held');
}

/** The button is held by a pointer (a mouse or a touch), or by Space or Enter; it lets go on release and on blur. */
function watchHold() {
  const button = $('hold');
  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    try { button.setPointerCapture(event.pointerId); } catch { /* a pointer that is gone */ }
    hold('pointer');
  });
  for (const end of ['pointerup', 'pointercancel']) button.addEventListener(end, () => release('pointer'));
  button.addEventListener('lostpointercapture', () => release('pointer'));
  button.addEventListener('contextmenu', (event) => event.preventDefault());
  button.addEventListener('keydown', (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (!event.repeat) hold('key');
  });
  button.addEventListener('keyup', (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    release('key');
  });
  button.addEventListener('blur', () => release('key'));
  const letGo = () => { release('key'); release('pointer'); };
  window.addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', letGo);
}

// ---- the file ----

/** The saved file's object: exactly the fields of the work order's table, and the rater's own label. */
function sittingFile() {
  const basis = document.querySelector('input[name="basis"]:checked')?.value ?? 'rather-not-say';
  const label = $('label').value.trim();
  return {
    kind: 'sensorium-rating',
    format: 1,
    set: state.loaded.set.name,
    set_sha256: state.loaded.sha256,
    sitting: state.sitting,
    order_seed: state.orderSeed,
    basis,
    label: label || null,
    parity: state.parity,
    shown_size: state.shownSize,
    refused: state.refused,
    trials: state.records.map((r) => ({
      comparison: r.comparison,
      scene: r.scene,
      left: r.left,
      right: r.right,
      answer: r.answer,
      chosen: r.chosen,
      close: r.close,
      ms: r.ms,
      plays: r.plays,
      rate: r.rate,
      damped: r.damped,
      counted: r.counted,
    })),
  };
}

function save() {
  const blob = new Blob([JSON.stringify(sittingFile(), null, 2) + '\n'], { type: 'application/json' });
  const address = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = address;
  link.download = `rating-${state.sitting}.json`;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(address), 60 * SECOND);
  $('saved').hidden = false;
}

// ---- the sitting ----

async function begin() {
  $('begin').disabled = true;
  $('flash-ok').disabled = true;
  $('intro').hidden = true;
  $('counting').hidden = false;
  try {
    await countAll();
    state.parity = await parityOf(state.counting.api, state.loaded);
  } catch {
    fail('The clips could not be counted in this browser, so none is shown. Nothing was sent anywhere.');
    return;
  }
  const { set } = state.loaded;
  const refused = new Set(state.refused.map((r) => `${r.scene} ${r.side}`));
  state.trials = trialsFor(state.orderSeed, set.comparisons, set.scenes)
    .filter((t) => !refused.has(`${t.scene} ${t.left}`) && !refused.has(`${t.scene} ${t.right}`));
  $('counting').hidden = true;
  if (!state.trials.length) {
    $('done').hidden = false;
    $('left-out').hidden = false;
    return;
  }
  $('trial').hidden = false;
  state.index = 0;
  showTrial();
}

async function start() {
  try {
    state.counting = await createCounting();
  } catch {
    fail('This browser cannot draw the clips: the page needs WebGL 2 with drawing into floating-point textures.');
    return;
  }
  const { api } = state.counting;
  window.rating = { register: api.register, api, trialsFor };
  try {
    state.loaded = await loadSet(SET);
  } catch (error) {
    fail(error instanceof SittingError ? `The clips could not be prepared: ${error.message}.` : 'The clips could not be prepared.');
    return;
  }
  const { set } = state.loaded;
  for (const word of document.querySelectorAll('.substance')) word.textContent = set.substance;
  document.title = `sensorium: which is closer to ${set.substance}?`;
  state.orderSeed = crypto.getRandomValues(new Uint32Array(1))[0];
  state.sitting = randomHex(8);
  $('flash-ok').checked = false; // a browser may give a tick box back its state on a reload
  $('basis-none').checked = true;
  $('flash-ok').addEventListener('change', () => { $('begin').disabled = !$('flash-ok').checked; });
  $('begin').addEventListener('click', () => { if ($('flash-ok').checked) begin(); });
  $('play-again').addEventListener('click', () => { if (state.trial && state.trial.rate !== null) startPlay(); });
  for (const word of ['left', 'right', 'none']) $(`answer-${word}`).addEventListener('click', () => answer(word));
  for (const box of document.querySelectorAll('input[name="close"]')) {
    box.addEventListener('change', () => { if (state.trial && box.checked) state.trial.close = Number(box.value); });
  }
  $('next').addEventListener('click', next);
  $('save').addEventListener('click', save);
  watchHold();
  status.textContent = 'Ready.';
  status.dataset.state = 'ready';
  $('rate').hidden = false;
}

start();
