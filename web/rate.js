// The rating page (WB-17, docs/RATING.md): one blind sitting of a set of comparisons, every clip counted for flashing
// before the first is shown, and one file of the rater's choices saved on their own device. Nothing is sent anywhere and
// nothing is stored: the page reads its own files by relative addresses and writes nothing but the file the rater saves.
//
// Since WB-74 the sets it lists ask otherwise (format 2): five clips one at a time, of which the rater picks one, and then that
// one at three strengths. Those clips play by the clock and are counted while they play. The pairs' code stays: a pair with one
// effect in and out is still the way an effect is rated.
//
// Blinding: the page's words, attributes, title and console never name a profile, a draft, an effect, a file, a side
// or an intensity. The substance's own word is the one name it says. An error is shown in generic words: an error of
// the api, which names effects, is never passed on.
import { createCounting, loadSet, countClip, parityOf, sceneFrame, placeFrame, sideProfile, openEyed, sideSeeds, sideIntensity, onWholeGraphics, sha256Hex, SittingError, NotLoaded } from './lib/sitting.js';
import { lacked } from './lib/people.js';
import { FlashCounter } from './lib/flash.js';
import { GraphicsLost } from './lib/gpu.js';

const SETS = 'rate/sets/index.json'; // the sets the page offers, in order, by name
const NAME = /^[a-z0-9][a-z0-9-]*$/;
const AGAIN = 2; // guessed: how often each clip of a set of format 2 is played before a choice (WB-74)
const SLOW = 0.5; // guessed: under this share of its frames a clip is too slow for its question to be counted (tools/count_ratings.py)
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
  next: null, // the stream of numbers of a set of format 2 (WB-74), from its order seed
  turn: null, // the press of a letter under way in a set of format 2: another press, or a stop, puts another or null here
  openedAt: -Infinity, // performance.now() as the screen on show was opened by a press (`openScreen`)
  savedSoFar: false, // "Save so far" was pressed: another file of this sitting is about
  savedText: null, // what the file held when it was saved last
  code: null, // the sha256 of the scripts and lists the page drew with, for the file
};

function fail(text) {
  status.textContent = text;
  status.dataset.state = 'failed';
  $('rate').hidden = true;
}

const STILL = 500; // milliseconds in which a screen that a press opened takes no other press

/** Shows a screen, or a part of one, that a press opened. Every one is opened here, so that a second tap meant for the last does nothing. */
function openScreen(id) {
  $(id).hidden = false;
  state.openedAt = performance.now();
}

/** Takes away a press of a button within STILL of the opening. A tap made while the page was busy is as old as the tap, and not as its turn. */
function holdStill(event) {
  if (!event.target.closest?.('button')) return;
  if (Math.min(event.timeStamp, performance.now()) - state.openedAt >= STILL) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}

/** Pictures that a clip shows did not come (lib/people.js): the main page draws something plainer in their place, and here that would be another clip. */
class PicturesMissing extends Error {}

const NO_PICTURES = 'You stopped here, since some pictures did not come. Your answers so far can be saved below.';
const NO_GRAPHICS = 'This device took the graphics back and gives no others, so the sitting ends here. Your answers so far can be saved below.';
const WENT_WRONG = 'Something went wrong drawing the clips, so the sitting ends here. Your answers so far can be saved below.';

const somethingToSave = () => state.parts.some((one) => one.status === 'rated' || one.status === 'withdrawn');

/**
 * The clips can no longer be drawn: the graphics are gone and the browser gives no others (WB-68), anything else went wrong,
 * or the rater stopped since pictures did not come (WB-74).
 * The sitting ends here, and says why. The answers so far can be saved, those of the substance under way among them. One with no answer
 * yet, and each after it, is `not-reached` in the file (`sittingFile`). False where there is nothing to save.
 */
function endEarly(error) {
  const { part, trial } = state;
  if (trial && trial.answer !== null) state.records.push(trial);
  state.trial = null;
  state.turn = null;
  if (state.records.length) {
    Object.assign(part, { orderSeed: state.orderSeed, parity: state.parity, refused: state.refused, differs: state.differs, records: state.records, comment: null, status: 'rated' });
  }
  if (!somethingToSave()) return false;
  for (const id of ['counting', 'trial', 'preparing']) $(id).hidden = true;
  closeQuestion();
  $('ended-early').textContent = error instanceof GraphicsLost ? NO_GRAPHICS : error instanceof PicturesMissing ? NO_PICTURES : WENT_WRONG;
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
    if (endEarly(error)) return;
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

// ---- a set of the drafts together (format 2, WB-74): one clip at a time, and which is closest ----

const LETTERS = 'ABCDE';

function shuffled(list, next) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * The first question of a set of format 2 from its stream: the scene by lot, the set's sides in an order by lot, and each in a
 * version by lot, from 0 to 2147483647 as a visit to the page draws its own.
 */
export function firstQuestion(next, set) {
  const names = Object.keys(set.places);
  const place = names[Math.floor(next() * names.length)];
  const clips = shuffled(Object.keys(set.sides), next).map((side) => ({ side, version: Math.floor(next() * 2 ** 31), intensity: sideIntensity(set, side) }));
  return { question: 'which', place, clips };
}

/** The second: the clip chosen, in the same scene and version, at the set's levels in an order by lot. It names nothing the rater did not choose. */
export function secondQuestion(next, set, { place }, { side, version }) {
  return { question: 'strength', place, clips: shuffled(set.levels, next).map((intensity) => ({ side, version, intensity })) };
}

const WORDS = {
  which: { ask: (what) => `Which of the five is closest to what you remember or know of ${what}?`, none: 'None', noneWhole: 'None of them is close', width: '1.3fr' },
  strength: { ask: (what) => `The clip you chose, at three strengths. Which is closest to what you remember or know of ${what}?`, none: 'Cannot tell', noneWhole: 'I cannot tell which is closest', width: '1.6fr' },
};

/** One clip of a question, as a session: the side with its eyes open for good, in its version, softened where the rater chose that. */
function clipOf({ side, version }) {
  const { set, profiles } = state.loaded;
  return state.counting.api.clip(openEyed(sideProfile(set, side, profiles)), { version, settle: true, eyesOpen: true, allowFlicker: true, blocks: true, guard: state.flashing === 'reduced' });
}

/**
 * Before a substance's first question: each of its clips in turn waits for its pictures, draws one frame that nobody sees, and is let go
 * of. The files are then in the browser's own store and the shaders made, so that no letter is slower than another for its first time,
 * which would tell the clips apart. Nothing is held: the sheets of one draft's people take 164 MiB unpacked.
 */
async function warmUp({ place, clips }) {
  const { set, places } = state.loaded;
  for (const [n, clip] of clips.entries()) {
    $('preparing').textContent = `Getting the clips ready: ${n + 1} of ${clips.length}.`;
    await onWholeGraphics(state.counting.gpu, async () => {
      const made = clipOf(clip);
      try {
        await made.ready();
        if (lacked().length) throw new PicturesMissing();
        made.frame(placeFrame(places[place], set, 0), clip.intensity, {}, { seconds: 0 });
      } finally {
        made.dispose();
      }
    });
    await nextFrame(); // the line above is drawn
  }
}

/**
 * Plays one clip by the clock: a frame the device is too slow to draw is passed over, as the page's own video passes it. Resolves
 * with `{ rate, damped, counted }` when the clip's time is up, or with null when stopped. `onFirst` is called at its first frame.
 */
function playOne(record, clip, onFirst) {
  const { set, places } = state.loaded;
  const made = clipOf(clip);
  const counter = new FlashCounter();
  let stopped = false;
  const waiting = new AbortController();
  const handle = { stop() { stopped = true; waiting.abort(); } };
  handle.done = (async () => {
    let drawn = 0;
    let damped = false;
    let last = -1;
    let began = null;
    try {
      await made.ready({ signal: waiting.signal }); // the pictures the clip shows have come before its first frame
      if (!stopped && lacked().length) throw new PicturesMissing(); // the clip is disposed of below, and only then can its pictures be asked for again
      // The new letter over a blank picture is on the screen before the first drawing, which can hold the page up for a second.
      for (let n = 0; n < 2 && !stopped; n++) await nextFrame();
      while (!stopped) {
        const i = began === null ? 0 : Math.floor(((performance.now() - began) / SECOND) * set.fps + 1e-9);
        if (i >= set.frames) break;
        if (i !== last) {
          const image = made.frame(placeFrame(places[record.place], set, i), clip.intensity, {}, { seconds: i / set.fps });
          paint($('pick-view'), image);
          counter.push(image.blocks, i / set.fps);
          damped ||= image.damp < 1;
          if (!state.shownSize) {
            const box = $('pick-view').getBoundingClientRect();
            state.shownSize = [Math.round(box.width), Math.round(box.height)];
          }
          if (began === null) {
            began = performance.now();
            onFirst();
          }
          last = i;
          drawn += 1;
        }
        await nextFrame();
      }
      return stopped ? null : { rate: drawn / set.frames, damped, counted: counter.worst.output.worstBlock };
    } finally {
      made.dispose();
    }
  })();
  return handle;
}

const pickButtons = () => [...$('pick-clips').children];
const answerButtons = () => [...$('pick-answers').children];
const answersOpen = () => state.trial.clips.every((clip) => clip.plays > 0);

/** What to do now, in one line under the clip. */
function sayNext(ended = null) {
  const { clips, answer: given } = state.trial;
  const left = clips.findIndex((clip) => !clip.plays);
  const said = ended === null ? '' : `Clip ${LETTERS[ended]} has ended. `;
  if (left >= 0) $('pick-note').textContent = `${said}Now play ${LETTERS[left]}.`;
  else $('pick-note').textContent = given === null ? 'Now choose in the lower row.' : 'Press Next, or change your choice.';
}

const STOPPED = 'The clip stopped. Press its letter in the upper row again.';

/** Stops the clip that plays, or waits to: it has not ended, and does not count as seen. */
function stopPick(words) {
  stopPlay();
  state.turn = null;
  $('pick-note').textContent = words;
}

async function playPick(n) {
  stopPlay();
  const record = state.trial;
  const clip = record.clips[n];
  const turn = {};
  state.turn = turn;
  if (!$('pick-stop').hidden) { // it goes and the rows move up: a second tap on the letter would land on an answer
    $('pick-stop').hidden = true;
    state.openedAt = performance.now();
  }
  const view = $('pick-view');
  view.getContext('2d', { colorSpace: 'srgb' }).clearRect(0, 0, view.width, view.height); // no clip's last frame under another's letter
  $('pick-letter').textContent = `Clip ${LETTERS[n]}`;
  pickButtons().forEach((button, k) => button.setAttribute('aria-pressed', String(k === n)));
  if (document.hidden) { // the clock would run on with nothing drawn, and the clip would count as seen
    stopPick(STOPPED);
    return;
  }
  const mine = () => state.turn === turn;
  const playing = () => { $('pick-note').textContent = answersOpen() ? 'Playing.' : `Playing. You choose once you have seen all ${record.clips.length}.`; };
  let result = null;
  try {
    // The clip is played again from its first frame where the graphics were lost under it (WB-68): until then it has not ended.
    result = await onWholeGraphics(state.counting.gpu, () => {
      if (!mine()) return null; // another clip was pressed, or this one stopped, while the page waited
      $('pick-note').textContent = 'Getting the clip ready.';
      state.play = playOne(record, clip, playing);
      return state.play.done;
    }, () => { if (mine()) $('pick-note').textContent = 'This device took the graphics back. The clip starts again once they return.'; });
  } catch (error) {
    // An error of the api names effects, so it is not shown or logged.
    if (!mine()) return;
    if (error instanceof PicturesMissing) { // it has not begun: a press asks for them again
      stopPick('The pictures of this clip did not come. Press its letter again.');
      openScreen('pick-stop'); // it comes by itself and moves the rows, so a finger on its way to a letter must not end the sitting
      return;
    }
    stopPlay();
    if (endEarly(error)) return;
    fail('Something went wrong drawing the clips, so this sitting cannot go on. Nothing was sent anywhere.');
    return;
  }
  if (!result || !mine()) return;
  state.play = null;
  state.turn = null;
  const before = answersOpen();
  clip.plays += 1;
  clip.rate = clip.rate === null ? result.rate : Math.min(clip.rate, result.rate);
  clip.damped ||= result.damped;
  clip.counted = Math.max(clip.counted ?? 0, result.counted);
  pickButtons()[n].classList.add('played');
  if (!before && answersOpen()) {
    state.firstEnded = performance.now();
    for (const button of answerButtons()) button.disabled = false;
  }
  sayNext(n);
}

/** The rater gives up on a clip whose pictures do not come: to Save with the answers given, or, with none, back to the first screen. */
function stopForPictures() {
  if (endEarly(new PicturesMissing())) return;
  closeQuestion();
  Object.assign(state, { started: false, part: null, records: [], shownSize: null });
  for (const box of document.querySelectorAll('input[name="flashing"]')) box.disabled = false;
  $('home').hidden = false;
  openScreen('intro');
  updateBegin();
  window.scrollTo(0, 0);
}

/** An answer, by a letter or 'none'. It plays nothing and stops nothing, and stays filled whatever plays after it. */
function pickAnswer(given) {
  if (!state.trial || !answersOpen()) return;
  state.trial.answer = given;
  state.trial.ms = Math.round(performance.now() - state.firstEnded);
  for (const button of answerButtons()) button.setAttribute('aria-pressed', String(button.dataset.answer === given));
  $('pick-next').disabled = false;
  if (!state.turn) sayNext();
}

function letterButton(text, words, press) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.setAttribute('aria-label', words);
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', press);
  return button;
}

function showQuestion({ question, place, clips }) {
  const { set } = state.loaded;
  const words = WORDS[question];
  state.trial = { question, place, clips: clips.map((clip) => ({ ...clip, plays: 0, rate: null, damped: false, counted: null })), answer: null, ms: null };
  $('pick-number').textContent = `Question ${state.records.length + 1} of 2.`;
  $('pick-question').textContent = words.ask(set.substance);
  $('pick').style.setProperty('--clips', clips.length);
  $('pick').style.setProperty('--last', words.width);
  $('pick-clips').replaceChildren(...clips.map((_, n) => letterButton(LETTERS[n], `Play clip ${LETTERS[n]}`, () => playPick(n))));
  $('pick-answers').replaceChildren(...clips.map((_, n) => [LETTERS[n], LETTERS[n], `Clip ${LETTERS[n]} is the closest`]).concat([['none', words.none, words.noneWhole]])
    .map(([given, text, whole]) => {
      const button = letterButton(text, whole, () => pickAnswer(given));
      button.dataset.answer = given;
      button.disabled = true;
      return button;
    }));
  $('pick-next').disabled = true;
  [$('pick-view').width, $('pick-view').height] = set.size;
  $('notice').hidden = true; // one line under the answers says it while a question is open, so that the clip stands higher
  document.body.classList.add('asking');
  $('pick-withdraw').hidden = question !== 'which'; // at the second "Cannot tell" is the answer for it, and one tap would drop the first answer
  openScreen('pick');
  window.scrollTo(0, 0);
  playPick(0);
}

function closeQuestion() {
  $('pick').hidden = true;
  $('notice').hidden = false;
  document.body.classList.remove('asking');
}

/** The rater finds that they do not know the substance: it ends here, and the file says `withdrawn` and holds none of its answers. */
function withdraw() {
  if (!state.trial) return;
  stopPlay();
  state.turn = null;
  state.trial = null;
  state.records = [];
  state.part.status = 'withdrawn';
  closeQuestion();
  advance();
}

function pickNext() {
  const record = state.trial;
  if (!record || record.answer === null) return;
  stopPlay();
  state.turn = null;
  state.records.push(record);
  state.trial = null;
  if (record.question === 'which' && record.answer !== 'none') {
    showQuestion(secondQuestion(state.next, state.loaded.set, record, record.clips[LETTERS.indexOf(record.answer)]));
    return;
  }
  closeQuestion();
  showComment();
}

/** The sha256 of every script and list the page has read by now, in the order of their names: which code drew a file's clips. */
async function codeSha() {
  const here = new URL('.', location.href).href;
  const names = [...new Set(performance.getEntriesByType('resource').map((entry) => entry.name.split('?')[0]))]
    .filter((name) => name.startsWith(here) && /\.(js|json)$/.test(name) && !name.includes('/rate/sets/')).map((name) => name.slice(here.length)).sort();
  const lines = await Promise.all(names.map(async (name) => `${name} ${await sha256Hex(await (await fetch(name, { cache: 'force-cache' })).arrayBuffer())}`));
  return { files: names.length, sha256: await sha256Hex(new TextEncoder().encode(lines.join('\n'))) };
}

// ---- after a substance, between two, the end ----

function showComment() {
  $('trial').hidden = true;
  $('comment-title').textContent = `Your comments on ${state.loaded.set.substance}`;
  $('comment-text').value = '';
  const [first] = state.records;
  $('too-slow').hidden = !(first?.question === 'which' && first.clips.some((clip) => clip.rate < SLOW));
  openScreen('comment');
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
  openScreen('between');
  $('between-start').focus();
}

function betweenStart() {
  $('between').hidden = true;
  $('saving').hidden = true;
  startPart(pending()[0]);
}

function betweenSkip() {
  pending()[0].status = 'skipped';
  $('saving').hidden = true;
  $('between').hidden = true;
  advance();
}

function betweenStop() {
  for (const part of pending()) part.status = 'not-reached';
  $('between').hidden = true;
  finish();
}

function finish() {
  openScreen('done');
  $('holds-all').hidden = !state.savedSoFar;
  $('saving').hidden = true;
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
  // A clip played by the clock would run on unseen while the page is hidden, and count as watched: it stops instead (WB-74).
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.turn) stopPick(STOPPED);
  });
}

// ---- the file ----

/** The saved file's object (format 3): the sitting's own fields and one entry for each set that passed its check. */
function sittingFile() {
  const label = $('label').value.trim();
  return {
    kind: 'sensorium-rating',
    format: 3,
    sitting: state.sitting,
    label: label || null,
    flashing: state.flashing,
    seen_page: document.querySelector('input[name="seen-page"]:checked')?.value ?? null,
    code: state.code,
    shown_size: state.shownSize,
    sets: state.parts.map((part) => {
      const entry = { set: part.loaded.set.name, set_sha256: part.loaded.sha256 };
      if (part.status === 'skipped' || part.status === 'withdrawn') return { ...entry, basis: part.status };
      if (part.status !== 'rated') return { ...entry, basis: 'not-reached' };
      if (part.loaded.set.format === 2) return { ...entry, basis: part.basis, order_seed: part.orderSeed, parity: part.parity, picks: part.records, comment: part.comment };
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

const fileText = () => `${JSON.stringify(sittingFile(), null, 2)}\n`;
const fileName = () => `rating-${state.sitting}.json`;

/**
 * Hands the file to the browser, at the end or between two substances. The page is not told whether the browser kept it: some refuse a
 * download without a word. So it says where to look, and offers the device's own share sheet, or else the text to copy.
 */
function save() {
  const text = fileText();
  const file = new File([text], fileName(), { type: 'application/json' });
  const address = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = address;
  link.download = file.name;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(address), 60 * SECOND);
  state.savedText = text;
  state.savedSoFar ||= $('done').hidden;
  const again = `"${$($('done').hidden ? 'between-save' : 'save').textContent}"`;
  $('saved').textContent = `Your browser was asked to save ${file.name}. Look for it before you close this page. If it is not there, press ${again} again.`;
  $('share').hidden = !canShare(file);
  $('copy').hidden = canShare(file);
  $('copy-text').value = text;
  $('saving').hidden = false;
  $('home').hidden = $('done').hidden; // back once the sitting is over and saved
}

function canShare(file) {
  try { return typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }) === true; } catch { return false; }
}

async function share() {
  try {
    await navigator.share({ files: [new File([state.savedText], fileName(), { type: 'application/json' })] });
  } catch (error) {
    if (error?.name !== 'AbortError') $('copy').hidden = false; // closed by the rater, or refused: the text can still be copied
  }
}

async function copyText() {
  $('copy-text').select();
  let done = false;
  try {
    await navigator.clipboard.writeText($('copy-text').value);
    done = true;
  } catch { /* the text is selected, and the rater can copy it by hand */ }
  $('copy-go').textContent = done ? 'Copied' : 'Selected: copy it by hand';
}

/** Whether the page holds answers that no saved file has, or a question of which clips were watched. */
function unsaved() {
  if ((state.trial && (state.trial.answer !== null || state.trial.clips?.some((clip) => clip.plays > 0))) || (state.records.length && state.part.status === 'pending')) return true;
  return state.parts.some((part) => part.status === 'rated') && fileText() !== state.savedText;
}

function askBeforeLeaving(event) {
  if (!unsaved()) return;
  event.preventDefault();
  event.returnValue = ''; // for the browsers that ask only so
}

// ---- the sitting ----

/** Says that pictures did not come, and waits for the rater: true for "Try again", false for "Stop here", which is there where there is something to save. */
async function tryAgain() {
  $('preparing').hidden = true;
  $('missing-stop').hidden = !somethingToSave();
  openScreen('missing');
  const again = await new Promise((resolve) => {
    $('missing-again').onclick = () => resolve(true);
    $('missing-stop').onclick = () => resolve(false);
  });
  $('missing').hidden = true;
  return again;
}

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
  if (set.format === 2) {
    state.next = mulberry32(state.orderSeed);
    const question = firstQuestion(state.next, set);
    try {
      for (let ready = false; !ready;) {
        $('preparing').textContent = 'Getting the clips ready.';
        $('preparing').hidden = false;
        try {
          state.parity ??= await onWholeGraphics(state.counting.gpu, () => parityOf(state.counting.api, state.loaded));
          await warmUp(question);
          ready = true;
        } catch (error) {
          if (!(error instanceof PicturesMissing) || !(await tryAgain())) throw error;
        }
      }
    } catch (error) {
      if (endEarly(error)) return;
      $('preparing').hidden = true;
      fail('The clips could not be drawn in this browser, so none is shown. Nothing was sent anywhere. Try another browser, or a computer.');
      return;
    }
    $('preparing').hidden = true;
    showQuestion(question);
    return;
  }
  $('count-progress').value = 0;
  $('count-status').textContent = '';
  $('counting').hidden = false;
  try {
    await countAll();
    state.parity = await onWholeGraphics(state.counting.gpu, () => parityOf(state.counting.api, state.loaded));
  } catch (error) {
    if (endEarly(error)) return;
    fail('The clips could not be counted in this browser, so none is shown. Nothing was sent anywhere. Try another browser, or a computer.');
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
  openScreen('trial');
  state.index = 0;
  showTrial();
}

function begin() {
  $('begin').disabled = true;
  state.flashing = document.querySelector('input[name="flashing"]:checked').value;
  for (const box of document.querySelectorAll('input[name="flashing"]')) box.disabled = true;
  for (const part of state.parts) {
    part.basis = document.querySelector(`input[name="basis-${part.index}"]:checked`)?.value ?? 'skipped';
    part.status = part.basis === 'skipped' ? 'skipped' : 'pending';
  }
  codeSha().then((code) => { state.code = code; }, () => {}); // null where it could not be read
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
    : rated ? '' : 'Every substance is skipped, so there is nothing to rate. Choose another answer for at least one you know to begin.';
}

const CHOICES = [
  ['memory', 'My own memory'],
  ['read-or-watched', 'What I have read or watched'],
  ['rather-not-say', 'Ask me, but I would rather not say from where'],
  ['skipped', 'Skip: I do not know this one'],
];

/** The minutes a substance takes, about: its trials times each clip's seconds, times GUESS for choosing, in whole minutes (at least one). */
export function minutesOf(set) {
  if (set.format === 2) {
    const clips = Object.keys(set.sides).length + set.levels.length;
    return { questions: 2, minutes: Math.max(1, Math.round((clips * (set.frames / set.fps) * AGAIN) / 60)) };
  }
  const trials = set.comparisons.length * set.scenes.length * 2;
  return { trials, minutes: Math.max(1, Math.round((trials * (set.frames / set.fps) * GUESS) / 60)) };
}

function showRows() {
  const holder = $('substances');
  for (const part of state.parts) {
    const { trials, questions, minutes } = minutesOf(part.loaded.set);
    const box = document.createElement('fieldset');
    box.className = 'substance-row';
    const legend = document.createElement('legend');
    legend.textContent = part.loaded.set.substance;
    box.append(legend);
    const note = document.createElement('p');
    note.className = 'small';
    note.textContent = `${questions ? `${questions} questions` : `${trials} pairs`}, about ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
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
      input.checked = value === 'skipped';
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
    const asked = async () => {
      if (typeof name !== 'string' || !NAME.test(name)) throw new SittingError('a set is named wrongly');
      return loadSet(address);
    };
    try {
      // One lost request of the many must not take a substance away: a set of which a file did not come is asked for once more.
      const loaded = await asked().catch((error) => { if (error instanceof NotLoaded) return asked(); throw error; });
      state.parts.push({ name, loaded, index: state.parts.length, status: 'pending' });
    } catch (error) {
      let substance = null;
      try {
        const read = await (await fetch(address)).json();
        if (typeof read?.substance === 'string' && read.substance) substance = read.substance;
      } catch { /* the set could not be read that far */ }
      const which = `The clips for ${substance ?? `part ${n + 1} of ${list.length}`}`;
      lines.push(error instanceof NotLoaded ? `${which} could not be loaded. Reload the page to try again.` : `${which} could not be prepared and are left out.`);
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
    fail('This browser cannot draw the clips: the page needs WebGL 2 with drawing into floating-point textures. Try another browser, or a computer.');
    return;
  }
  const { api } = state.counting;
  window.rating = { register: api.register, api, trialsFor };
  try {
    await loadSets();
  } catch (error) {
    fail(error instanceof SittingError ? `The clips could not be prepared: ${error.message}. Reload the page to try again.` : 'The clips could not be prepared. Reload the page to try again.');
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
  $('pick-withdraw').addEventListener('click', withdraw);
  $('pick-stop').addEventListener('click', stopForPictures);
  document.addEventListener('click', holdStill, true); // before any button hears of it
  $('pick-next').addEventListener('click', pickNext);
  for (const id of ['save', 'between-save']) $(id).addEventListener('click', save);
  $('share').addEventListener('click', share);
  $('copy-go').addEventListener('click', copyText);
  window.addEventListener('beforeunload', askBeforeLeaving);
  watchHold();
  updateBegin();
  status.textContent = 'Ready.';
  status.dataset.state = 'ready';
  $('rate').hidden = false;
}

start();
