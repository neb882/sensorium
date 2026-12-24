// The rating page (WB-17, docs/RATING.md): one blind sitting of a set of comparisons, every clip counted for flashing
// before the first is shown, and one file of the rater's choices saved on their own device. Nothing is sent anywhere and
// nothing is stored: the page reads its own files by relative addresses and writes nothing but the file the rater saves.
//
// Blinding: the page's words, attributes, title and console never name a profile, a draft, an effect, a file, a side
// or an intensity. The substance's own word is the one name it says. An error is shown in generic words: an error of
// the api, which names effects, is never passed on.
import { createCounting, loadSet, countClip, parityOf, sceneFrame, sideProfile, sideSeeds, sideIntensity, onWholeGraphics, SittingError } from './lib/sitting.js';
import { GraphicsLost } from './lib/gpu.js';

const SETS = 'rate/sets/index.json'; // the sets the page offers, in order, by name
const NAME = /^[a-z0-9][a-z0-9-]*$/;
const GUESS = 1.5; // guessed (docs/RATING.md): the time of choosing, as a multiple of the clips' own seconds
const SECOND = 1000;
const GRAPHICS_WAIT_WORDS = 'This device took the graphics back. The page is waiting for them, and then this starts again from the first frame.';

const $ = (id) => document.getElementById(id);
const status = $('status');

const state = {
  counting: null, // { canvas, gpu, api }: the counting's own context, on a canvas that is not in the document
  parts: [], // one for each set that passed its check, in the list's order: { name, loaded, choice, basis, status, ... }
  part: null, // the part being asked about
  started: false, // a part has been started
  loaded: null, // the current part's { set, sha256, profiles, photo, parity }
  counts: {}, // counts[scene][side]: what countClip gave
  refused: [],
  differs: [],
  flashing: null, // 'as-made' or 'reduced', chosen on the first screen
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

/**
 * The graphics are gone and the browser gives no others (WB-68): the sitting ends here. The answers so far can be saved, those of
 * the substance under way among them. One with no answer yet, and each after it, is `not-reached` in the file (`sittingFile`). False
 * where there is no answer to save.
 */
function endWithoutGraphics() {
  const { part, trial } = state;
  if (trial && trial.answer !== null) state.records.push(trial);
  state.trial = null;
  if (state.records.length) {
    Object.assign(part, { orderSeed: state.orderSeed, parity: state.parity, refused: state.refused, differs: state.differs, records: state.records, comment: null, status: 'rated' });
  }
  if (!state.parts.some((one) => one.status === 'rated')) return false;
  $('counting').hidden = true;
  $('trial').hidden = true;
  $('ended-early').hidden = false;
  finish();
  return true;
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
    const words = $('count-status').textContent;
    // A clip under which the graphics were lost is counted again from its first frame (WB-68).
    const done = await onWholeGraphics(state.counting.gpu, () => countClip(state.counting.api, photo, set, scene, side, {
      profiles,
      allowFlicker: true, // the rater has seen the warning and chosen; no clip is left out for flashing, the count is saved with each trial
      progress: (frames) => { bar.value = before + frames; $('count-status').textContent = words; },
    }), () => { $('count-status').textContent = GRAPHICS_WAIT_WORDS; });
    before += set.frames;
    (state.counts[scene] ??= {})[side] = { output: done.output, input: done.input };
    if (done.refused) state.refused.push({ scene, side, why: done.refused });
    if (done.differs) state.differs.push({ scene, side, counted: done.output, record: done.recorded });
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
 * Plays both sides of the trial on show from frame 0: each side by its own `clip()` session, with the flash guard on when the rater chose "Reduce flashing" and off when they chose the clips as made,
 * on the counting context's api, frame by frame in order, never skipping one and never faster than 24 a second. Resolves
 * with `{ rate, damped }` when the last frame has been drawn, or with null when stopped.
 */
function play(trial) {
  const { set, photo, profiles } = state.loaded;
  const sides = [trial.left, trial.right];
  const clips = sides.map((side) => {
    return state.counting.api.clip(sideProfile(set, side, profiles), { seeds: sideSeeds(set, side, profiles), allowFlicker: true, guard: state.flashing === 'reduced' });
  });
  let stopped = false;
  const waiting = new AbortController();
  const handle = {
    stop() {
      stopped = true;
      waiting.abort();
    },
  };
  handle.done = (async () => {
    let damped = false;
    let began = null;
    let last = null;
    try {
      await Promise.all(clips.map((made) => made.ready({ signal: waiting.signal }))); // what is behind closed eyes has come before the first frame (FX-91)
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
  let handle = null;
  let result = null;
  try {
    // Both clips are played again from their first frame where the graphics were lost under them (WB-68).
    result = await onWholeGraphics(state.counting.gpu, () => {
      if (state.trial !== record) return null; // the rater went on while the page waited
      $('play-note').textContent = 'Playing.';
      handle = play(trial);
      state.play = handle;
      return handle.done;
    }, () => { if (state.trial === record) $('play-note').textContent = GRAPHICS_WAIT_WORDS; });
  } catch (error) {
    // An error of the api names effects, so it is not shown or logged: the trial is marked as not shown whole.
    if (state.trial !== record) return; // the rater went on meanwhile, and that trial has its own play
    stopPlay();
    if (error instanceof GraphicsLost && endWithoutGraphics()) return;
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
  showComment();
}

// ---- after a substance, between two, the end ----

function showComment() {
  $('trial').hidden = true;
  $('comment-title').textContent = `Your comments on ${state.loaded.set.substance}`;
  $('comment-text').value = '';
  $('comment').hidden = false;
  $('comment-text').focus();
}

function commentGoOn() {
  const part = state.part;
  part.orderSeed = state.orderSeed;
  part.parity = state.parity;
  part.refused = state.refused;
  part.differs = state.differs;
  part.records = state.records;
  part.comment = $('comment-text').value.trim() || null;
  part.status = 'rated';
  $('comment').hidden = true;
  advance();
}

const pending = () => state.parts.filter((part) => part.status === 'pending');

/** Goes on to the next substance that is not skipped: the first is started at once, a later one is offered. */
function advance() {
  const part = pending()[0];
  if (!part) {
    finish();
    return;
  }
  if (!state.started) {
    startPart(part);
    return;
  }
  $('between-title').textContent = `Next: ${part.loaded.set.substance}`;
  $('between').hidden = false;
  $('between-start').focus();
}

function betweenStart() {
  $('between').hidden = true;
  startPart(pending()[0]);
}

function betweenSkip() {
  pending()[0].status = 'skipped';
  $('between').hidden = true;
  advance();
}

function betweenStop() {
  for (const part of pending()) part.status = 'not-reached';
  $('between').hidden = true;
  finish();
}

function finish() {
  $('done').hidden = false;
  $('home').hidden = false;
  $('left-out').hidden = !state.parts.some((part) => part.status === 'rated' && part.refused.length > 0);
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

/** The saved file's object (format 2): the sitting's own fields and one entry for each set that passed its check. */
function sittingFile() {
  const label = $('label').value.trim();
  return {
    kind: 'sensorium-rating',
    format: 2,
    sitting: state.sitting,
    label: label || null,
    flashing: state.flashing,
    shown_size: state.shownSize,
    sets: state.parts.map((part) => {
      const entry = { set: part.loaded.set.name, set_sha256: part.loaded.sha256 };
      if (part.status === 'skipped') return { ...entry, basis: 'skipped' };
      if (part.status !== 'rated') return { ...entry, basis: 'not-reached' };
      return {
        ...entry,
        basis: part.basis,
        order_seed: part.orderSeed,
        parity: part.parity,
        refused: part.refused,
        differs: part.differs,
        trials: part.records.map((r) => ({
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
        comment: part.comment,
      };
    }),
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

/** Starts a substance: its count, its parity frame, its own order, and then its first trial. */
async function startPart(part) {
  state.started = true;
  state.part = part;
  state.loaded = part.loaded;
  state.counts = {};
  state.refused = [];
  state.differs = [];
  state.records = [];
  state.trials = [];
  state.index = -1;
  state.parity = null;
  state.orderSeed = crypto.getRandomValues(new Uint32Array(1))[0];
  const { set } = part.loaded;
  for (const word of document.querySelectorAll('.substance')) word.textContent = set.substance;
  $('count-progress').value = 0;
  $('count-status').textContent = '';
  $('counting').hidden = false;
  try {
    await countAll();
    state.parity = await onWholeGraphics(state.counting.gpu, () => parityOf(state.counting.api, state.loaded));
  } catch (error) {
    if (error instanceof GraphicsLost && endWithoutGraphics()) return;
    fail('The clips could not be counted in this browser, so none is shown. Nothing was sent anywhere.');
    return;
  }
  const refused = new Set(state.refused.map((r) => `${r.scene} ${r.side}`));
  state.trials = trialsFor(state.orderSeed, set.comparisons, set.scenes)
    .filter((t) => !refused.has(`${t.scene} ${t.left}`) && !refused.has(`${t.scene} ${t.right}`));
  $('counting').hidden = true;
  if (!state.trials.length) {
    showComment();
    return;
  }
  $('trial').hidden = false;
  state.index = 0;
  showTrial();
}

function begin() {
  $('begin').disabled = true;
  state.flashing = document.querySelector('input[name="flashing"]:checked').value;
  for (const box of document.querySelectorAll('input[name="flashing"]')) box.disabled = true;
  for (const part of state.parts) {
    part.basis = document.querySelector(`input[name="basis-${part.index}"]:checked`)?.value ?? 'rather-not-say';
    part.status = part.basis === 'skipped' ? 'skipped' : 'pending';
  }
  $('intro').hidden = true;
  $('home').hidden = true; // a sitting is under way, and nothing is stored: a stray tap would lose it
  advance();
}

/** The sitting's first screen is ready to begin when one of the two flashing choices is made and some substance is not skipped. */
function updateBegin() {
  const rated = state.parts.some((part) => document.querySelector(`input[name="basis-${part.index}"]:checked`)?.value !== 'skipped');
  const chosen = Boolean(document.querySelector('input[name="flashing"]:checked'));
  $('begin').disabled = !chosen || !rated;
  $('begin-why').textContent = !chosen ? 'Choose how the clips are shown, as made or with flashing reduced, to begin.'
    : rated ? '' : 'Every substance is skipped, so there is nothing to rate. Choose another way for at least one to begin.';
}

const CHOICES = [
  ['memory', 'My own memory'],
  ['read-or-watched', 'What I have read or watched'],
  ['rather-not-say', 'Rather not say'],
  ['skipped', 'Skip: I do not know this one'],
];

/** The minutes a substance takes, about: its trials times each clip's seconds, times GUESS for choosing, in whole minutes (at least one). */
export function minutesOf(set) {
  const trials = set.comparisons.length * set.scenes.length * 2;
  return { trials, minutes: Math.max(1, Math.round((trials * (set.frames / set.fps) * GUESS) / 60)) };
}

function showRows() {
  const holder = $('substances');
  for (const part of state.parts) {
    const { trials, minutes } = minutesOf(part.loaded.set);
    const box = document.createElement('fieldset');
    box.className = 'substance-row';
    const legend = document.createElement('legend');
    legend.textContent = part.loaded.set.substance;
    box.append(legend);
    const note = document.createElement('p');
    note.className = 'small';
    note.textContent = `${trials} pairs, about ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
    box.append(note);
    for (const [value, words] of CHOICES) {
      const id = `basis-${part.index}-${value}`;
      const label = document.createElement('label');
      label.className = 'choice';
      label.htmlFor = id;
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = `basis-${part.index}`;
      input.id = id;
      input.value = value;
      input.checked = value === 'rather-not-say';
      input.autocomplete = 'off';
      input.addEventListener('change', updateBegin);
      label.append(input, ` ${words}`);
      box.append(label);
    }
    holder.append(box);
  }
}

/** The sets of the list, each read and checked as one set was: the ones that fail are left out, with a line that names no file. */
async function loadSets() {
  let list;
  try {
    const response = await fetch(SETS);
    if (!response.ok) throw new Error('missing');
    list = await response.json();
  } catch {
    list = null;
  }
  if (!Array.isArray(list) || !list.length) throw new SittingError('the list of sets could not be read');
  const lines = [];
  for (const [n, name] of list.entries()) {
    const address = `rate/sets/${name}.json`;
    try {
      if (typeof name !== 'string' || !NAME.test(name)) throw new SittingError('a set is named wrongly');
      const loaded = await loadSet(address);
      state.parts.push({ name, loaded, index: state.parts.length, status: 'pending' });
    } catch {
      let substance = null;
      try {
        const read = await (await fetch(address)).json();
        if (typeof read?.substance === 'string' && read.substance) substance = read.substance;
      } catch { /* the set could not be read that far */ }
      lines.push(`The clips for ${substance ?? `part ${n + 1} of ${list.length}`} could not be prepared and are left out.`);
    }
  }
  if (!state.parts.length) throw new SittingError('no set could be prepared');
  if (lines.length) {
    $('left-out-sets').textContent = lines.join(' ');
    $('left-out-sets').hidden = false;
  }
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
    await loadSets();
  } catch (error) {
    fail(error instanceof SittingError ? `The clips could not be prepared: ${error.message}.` : 'The clips could not be prepared.');
    return;
  }
  showRows();
  state.sitting = randomHex(8);
  // Neither choice is made at first (a browser may give a radio button back its state on a reload), except where the device asks for reduced motion.
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('flash-as-made').checked = false;
  $('flash-reduced').checked = reduced;
  for (const box of document.querySelectorAll('input[name="flashing"]')) box.addEventListener('change', updateBegin);
  $('begin').addEventListener('click', () => { if (!$('begin').disabled) begin(); });
  $('comment-go').addEventListener('click', commentGoOn);
  $('between-start').addEventListener('click', betweenStart);
  $('between-skip').addEventListener('click', betweenSkip);
  $('between-stop').addEventListener('click', betweenStop);
  $('play-again').addEventListener('click', () => { if (state.trial && state.trial.rate !== null) startPlay(); });
  for (const word of ['left', 'right', 'none']) $(`answer-${word}`).addEventListener('click', () => answer(word));
  for (const box of document.querySelectorAll('input[name="close"]')) {
    box.addEventListener('change', () => { if (state.trial && box.checked) state.trial.close = Number(box.value); });
  }
  $('next').addEventListener('click', next);
  $('save').addEventListener('click', save);
  watchHold();
  updateBegin();
  status.textContent = 'Ready.';
  status.dataset.state = 'ready';
  $('rate').hidden = false;
}

start();
