// The worker that makes the page's changed sound (WB-28), so that the page does not stop while a track is made. It is
// loaded by a relative address from `player.js` as a module worker. It holds the video's own sound, the track the
// settings give, and the track that is playing, all in 64-bit numbers, and hands the main thread 32-bit copies to play.
//
// Messages in, each with an `id` that its answer carries back:
//   { type: 'load', channels: [Float32Array], rate }         the video's own sound, decoded; answers with its caps and
//                                                               `levelling`, the gain levelling would give it (AU-16)
//   { type: 'level', on }                                      level the video's sound (guard.js, `level`) or not: the sound
//                                                               the effects start from and the caps are made again from it,
//                                                               and the last track made is that sound (AU-16)
//   { type: 'render', profile, intensity, fixed, rise, fall, start, held, loops, on, pictureFixed }
//                                                               make the track these settings give over `loops` loops of the
//                                                               clip (a course, WB-38: the sound the effects start from laid
//                                                               end to end that many times, with the rise and the fall in
//                                                               seconds of the whole; 1 for none; `start` is the second of it
//                                                               the course starts at, which can be under 0, PF-05: `turned`; a blink
//                                                               that begins before `held` seconds of the course is passed by, FX-100)
//                                                               (the sound the effects
//                                                               start from when `on` is false or the profile leaves it as it is);
//                                                               `profile` has its `sound` list and its picture's `effects`, whose
//                                                               `blinks` the sound follows (AU-13), with the picture's hand-set
//                                                               values in `pictureFixed` and the seed the page gives its blinks
//                                                               The list is worked through one entry at a time, and messages are
//                                                               taken in between two entries (AU-24). A render that was given up
//                                                               (`drop`, or a `load`, a `level` or another `render` that came in the
//                                                               middle of it) answers { dropped: true, finished }, `finished` the
//                                                               entries it had worked through; the last track made and its number
//                                                               stay as they were
//   { type: 'drop', render }                                   the settings have changed: give up the render whose `id` is `render`,
//                                                               and only that one, so that a word that comes late never stops the
//                                                               next. It has no `id` and no answer of its own (AU-24)
//                                                               The answer's `spare` is true where the profile has a closed sound
//                                                               that is worth making ahead (AU-28; `KEEP`)
//   { type: 'closed' }                                          make the closed sound of the track made last from end to end, as the
//                                                               button plays it (AU-28), one entry at a time as a render is, and
//                                                               given up as one is. Answers { none: true } where the closed eyes
//                                                               change nothing, and `kept` false where the page has to ask again for
//                                                               another press
//   { type: 'switch', at, whole, eyes, fade }                  the track heard when the one made last comes in at sample `at`,
//                                                               under the guard (compose.js); kept as proposed. With `whole`
//                                                               (after a change of levelling) the track made last is proposed
//                                                               as it is, with no crossfade. With `eyes` it is the closed sound of
//                                                               the track made last that comes in (AU-28), and `fade` is the
//                                                               crossfade's length in samples, `FADE` where it is left out
//                                                               The answer's `over` is the sample from which it is the track
//                                                               made last, sample for sample (AU-28)
//   { type: 'commit' }                                         the proposed track is now the one playing
//   { type: 'whole' }                                          a 32-bit copy of the whole track of the change committed last,
//                                                               which was guarded by itself (AU-28)
//   { type: 'taken' }                                          that whole track is what is heard now, and nothing of the change:
//                                                               the next change is worked from it. No `id` and no answer (AU-28)
//   { type: 'voices', samples }                                the four readings the voices' recorded phrases are cut from, decoded
//                                                               (Float32Array each), or null where they could not be read; kept for
//                                                               every render after (AU-12)
//   { type: 'features' }                                       the features of the sound the effects start from (FX-35,
//                                                               features.js), which the picture's parameters that hear follow:
//                                                               { step, level, onset, low, high }, each a Float64Array
//   { type: 'track', which }                                   a 32-bit copy of 'made' (the last track made), 'closed' (its
//                                                               closed sound), 'input' (the
//                                                               sound the effects start from, levelled where levelling is on)
//                                                               or 'own' (the video's own sound as decoded)

import { caps, guard, level, levelGain } from './guard.js';
import { closedSteps, renderSteps, useRecordings } from './render.js';
import { crossfade } from './compose.js';
import { FEATURES, hearing } from './features.js';

// The seconds of the longest track whose closed sound is made ahead and kept (AU-28), with what the open list gave before the
// guard: two tracks more, in 32-bit numbers. A longer one's is made at the press, the open list worked again. Guessed.
const KEEP = 60;
// What the closed sound is turned down by before it is rounded to 32 bits, so that the rounding puts no window over a cap: 2 parts in ten million.
const ROUNDING = 1 - 2 ** -22;

let own = null; // the video's own sound
let input = null; // the sound the effects start from: the video's own, levelled where levelling is on
let rate = 0;
let limits = null; // the caps of `input`
let made = null; // the track the last settings gave
let playing = null; // the track heard: after a change, the old one up to the change and the new one after it
let arrived = null; // the whole track of the change committed last: what goes round after it (AU-28)
let proposed = null; // the change asked for last: { samples, whole }, `playing` and `arrived` once it is committed
let serial = 0; // how many tracks have been made: the newest made track's number, so that the page can tell which one it plays
let under = null; // the render or the closed sound under way, { id, type, finished }, or null (AU-24)
let opened = null; // what the closed sound of `made` is made from (AU-28): { data, source, open, by, plain }, or null where there is none; `source` and `open` are turned by `by` samples, and `plain` is the source as it is (PF-05)
let shut = null; // the closed sound of `made`, a list of Float32Array (or `made` itself where it is the same), or null until it is made

const float32 = (channels) => channels.map((x) => Float32Array.from(x));

/** The sound laid end to end `loops` times (WB-38): the course's input, as the clip plays it over that many loops. */
function tiled(channels, loops) {
  if (!(loops > 1)) return channels;
  return channels.map((x) => {
    const out = new Float64Array(x.length * loops);
    for (let k = 0; k < loops; k++) out.set(x, k * x.length);
    return out;
  });
}
const buffers = (channels) => channels.map((x) => x.buffer);

/**
 * The sound turned by `by` samples, 0 to its length (PF-05): it begins at that sample and comes round to it. A course that starts at a
 * press in the middle of the video is a course over the sound turned to the press, and what is made of it is turned back.
 */
function turned(channels, by) {
  if (!by) return channels;
  return channels.map((x) => {
    const out = new x.constructor(x.length);
    out.set(x.subarray(by));
    out.set(x.subarray(0, by), x.length - by);
    return out;
  });
}

/** The samples the sound of `size` samples is turned by for a course that starts at `start` seconds of it, never under 0. */
const turnOf = (start, size) => (size ? ((Math.round(start * rate) % size) + size) % size : 0);

/**
 * What was made of the turned sound, turned back and held once more to the caps of the sound as it is. [Turning joins the sound's end to
 * its beginning: where both are loud, the turned sound's own caps are up to 3 dB over the real one's.]
 */
function turnedBack(samples, by, plain) {
  if (!by) return { samples, levelGain: 1, peakGain: 1 };
  return guard(turned(samples, samples[0].length - by), rate, { limits: caps(plain, rate) });
}

/** Gives up the render under way, if there is one: it is answered here, and `make` stops when it next looks (AU-24). */
function giveUp() {
  if (!under) return;
  const { id, type, finished } = under;
  under = null;
  self.postMessage({ id, type, dropped: true, finished });
}

/** Lets the messages that have come in be handled. */
const letIn = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Works through `steps`, with a look at the messages after every entry and once more after the guard: their result, or undefined where `mine` was given up. */
async function through(steps, mine) {
  const before = mine.finished;
  let step;
  do {
    step = steps.next();
    if (!step.done) mine.finished = before + step.value;
    await letIn();
    if (under !== mine) return undefined; // given up, and answered
  } while (!step.done);
  return step.value;
}

const optionsOf = (data) => ({ fixed: data.fixed, rise: data.rise ?? 0, fall: data.fall ?? 0, pictureFixed: data.pictureFixed ?? [], version: data.version ?? 0, settle: data.profile.settle ?? null, held: data.held ?? 0 });

/** Makes the track of a `render` message. */
async function make(data) {
  const { id, type } = data;
  const mine = { id, type, finished: 0 };
  under = mine;
  try {
    const start = performance.now();
    const plain = tiled(input, data.loops ?? 1);
    const by = turnOf(data.start ?? 0, plain[0].length);
    const source = turned(plain, by);
    const result = await through(renderSteps(source, rate, data.profile, data.intensity, optionsOf(data)), mine);
    if (!result) return;
    const used = Boolean(data.on && result.changed);
    const back = used ? turnedBack(result.samples, by, plain) : null;
    under = null;
    made = used ? back.samples : plain;
    serial += 1;
    // What the button's closed sound starts from (AU-28): kept for a track that is not long, and worked again for one that is.
    const keep = source[0].length <= KEEP * rate;
    const has = Boolean(data.on && data.profile.closed?.sound?.length);
    opened = has ? { data, source, by, plain, open: !result.changed || result.open === source ? source : keep ? float32(result.open) : null } : null;
    shut = null;
    self.postMessage({ id, type, serial, changed: result.changed, used, length: made[0].length, spare: has && keep, levelGain: result.levelGain * (back?.levelGain ?? 1), peakGain: result.peakGain * (back?.peakGain ?? 1), took: performance.now() - start });
  } catch (error) {
    if (under === mine) under = null;
    self.postMessage({ id, type, error: error.message });
  }
}

/** Makes the closed sound of the track made last (AU-28), and keeps it as `shut`. */
async function close({ id, type }) {
  const from = opened;
  if (!from) {
    self.postMessage({ id, type, none: true });
    return;
  }
  const kept = from.source[0].length <= KEEP * rate;
  const mine = { id, type, finished: 0 };
  under = mine;
  try {
    const start = performance.now();
    if (!shut) {
      const { data, source } = from;
      const options = optionsOf(data);
      let open = from.open;
      if (!open) {
        const again = await through(renderSteps(source, rate, data.profile, data.intensity, options), mine);
        if (!again) return;
        open = again.open;
      } else if (open !== source) open = open.map((x) => Float64Array.from(x));
      const result = await through(closedSteps(open, source, rate, data.profile, data.intensity, options), mine);
      if (result === undefined) return;
      shut = result ? turnedBack(result.samples, from.by, from.plain).samples.map((x) => Float32Array.from(x, (v) => v * ROUNDING)) : made;
    }
    under = null;
    self.postMessage({ id, type, serial, kept, took: performance.now() - start });
  } catch (error) {
    if (under === mine) under = null;
    self.postMessage({ id, type, error: error.message });
  }
}

self.onmessage = ({ data }) => {
  const { id, type } = data;
  try {
    if (type === 'load') {
      giveUp(); // before anything of the old video is written over, so that its render never writes over the new one's
      own = data.channels.map((x) => Float64Array.from(x));
      input = own;
      rate = data.rate;
      limits = caps(input, rate);
      made = input;
      opened = null;
      shut = null;
      playing = input;
      arrived = input;
      proposed = null;
      self.postMessage({ id, type, ...limits, levelling: levelGain(own, rate) });
    } else if (type === 'level') {
      giveUp();
      const levelled = data.on ? level(own, rate) : { samples: own, gain: 1 };
      input = levelled.samples;
      limits = caps(input, rate);
      made = input;
      opened = null;
      shut = null;
      proposed = null;
      self.postMessage({ id, type, gain: levelled.gain, ...limits });
    } else if (type === 'render') {
      giveUp();
      make(data);
    } else if (type === 'closed') {
      giveUp();
      close(data);
    } else if (type === 'drop') {
      if (under?.id === data.render) giveUp();
    } else if (type === 'switch') {
      // A track of another length (a course turned on or off, WB-38) comes in whole: there is no one place in both to cross at.
      if (data.eyes && !shut) throw new Error('the closed sound has not been made');
      const next = data.eyes ? shut : made;
      const change = data.whole || playing[0].length !== next[0].length ? { samples: next, from: 0, over: 0 } : crossfade(playing, next, data.at, rate, limits, data.fade);
      proposed = { samples: change.samples, whole: next };
      const samples = float32(change.samples);
      self.postMessage({ id, type, from: change.from, over: change.over, at: data.at, samples }, buffers(samples));
    } else if (type === 'commit') {
      if (proposed) {
        playing = proposed.samples;
        arrived = proposed.whole;
        if (arrived === shut && shut[0].length > KEEP * rate) shut = null; // a long one is not kept past its press (AU-28)
      }
      proposed = null;
      self.postMessage({ id, type });
    } else if (type === 'whole') {
      const samples = float32(arrived);
      self.postMessage({ id, type, samples }, buffers(samples));
    } else if (type === 'taken') {
      playing = arrived;
    } else if (type === 'voices') {
      useRecordings(data.samples ? data.samples.map((x) => Float64Array.from(x)) : null);
      self.postMessage({ id, type });
    } else if (type === 'features') {
      const heard = hearing(input, rate);
      self.postMessage({ id, type, ...heard }, FEATURES.map((name) => heard[name]?.buffer).filter(Boolean));
    } else if (type === 'track') {
      const samples = float32(data.which === 'input' ? input : data.which === 'own' ? own : data.which === 'closed' ? shut : made);
      self.postMessage({ id, type, samples, rate }, buffers(samples));
    } else {
      throw new Error(`unknown message ${type}`);
    }
  } catch (error) {
    self.postMessage({ id, type, error: error.message });
  }
};
