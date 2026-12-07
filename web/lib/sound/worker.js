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
//   { type: 'render', profile, intensity, fixed, rise, fall, loops, on, pictureFixed }
//                                                               make the track these settings give over `loops` loops of the
//                                                               clip (a course, WB-38: the sound the effects start from laid
//                                                               end to end that many times, with the rise and the fall in
//                                                               seconds of the whole; 1 for none) (the sound the effects
//                                                               start from when `on` is false or the profile leaves it as it is);
//                                                               `profile` has its `sound` list and its picture's `effects`, whose
//                                                               `blinks` the sound follows (AU-13), with the picture's hand-set
//                                                               values in `pictureFixed` and the seed the page gives its blinks
//   { type: 'switch', at, whole }                              the track heard when the one made last comes in at sample `at`,
//                                                               under the guard (compose.js); kept as proposed. With `whole`
//                                                               (after a change of levelling) the track made last is proposed
//                                                               as it is, with no crossfade
//   { type: 'commit' }                                         the proposed track is now the one playing
//   { type: 'voices', samples }                                the four readings the voices' recorded phrases are cut from, decoded
//                                                               (Float32Array each), or null where they could not be read; kept for
//                                                               every render after (AU-12)
//   { type: 'features' }                                       the features of the sound the effects start from (FX-35,
//                                                               features.js), which the picture's parameters that hear follow:
//                                                               { step, level, onset, low, high }, each a Float64Array
//   { type: 'track', which }                                   a 32-bit copy of 'made' (the last track made), 'input' (the
//                                                               sound the effects start from, levelled where levelling is on)
//                                                               or 'own' (the video's own sound as decoded)

import { caps, level, levelGain } from './guard.js';
import { renderSound, useRecordings } from './render.js';
import { crossfade } from './compose.js';
import { hearing } from './features.js';

let own = null; // the video's own sound
let input = null; // the sound the effects start from: the video's own, levelled where levelling is on
let rate = 0;
let limits = null; // the caps of `input`
let made = null; // the track the last settings gave
let playing = null; // the track heard
let proposed = null;
let serial = 0; // how many tracks have been made: the newest made track's number, so that the page can tell which one it plays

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

self.onmessage = ({ data }) => {
  const { id, type } = data;
  try {
    if (type === 'load') {
      own = data.channels.map((x) => Float64Array.from(x));
      input = own;
      rate = data.rate;
      limits = caps(input, rate);
      made = input;
      playing = input;
      proposed = null;
      self.postMessage({ id, type, ...limits, levelling: levelGain(own, rate) });
    } else if (type === 'level') {
      const levelled = data.on ? level(own, rate) : { samples: own, gain: 1 };
      input = levelled.samples;
      limits = caps(input, rate);
      made = input;
      proposed = null;
      self.postMessage({ id, type, gain: levelled.gain, ...limits });
    } else if (type === 'render') {
      const start = performance.now();
      const source = tiled(input, data.loops ?? 1);
      const result = renderSound(source, rate, data.profile, data.intensity, { fixed: data.fixed, rise: data.rise ?? 0, fall: data.fall ?? 0, pictureFixed: data.pictureFixed ?? [], version: data.version ?? 0, settle: data.profile.settle ?? null });
      made = data.on && result.changed ? result.samples : source;
      serial += 1;
      self.postMessage({ id, type, serial, changed: result.changed, used: made !== source, length: made[0].length, levelGain: result.levelGain, peakGain: result.peakGain, took: performance.now() - start });
    } else if (type === 'switch') {
      // A track of another length (a course turned on or off, WB-38) comes in whole: there is no one place in both to cross at.
      const change = data.whole || playing[0].length !== made[0].length ? { samples: made, from: 0 } : crossfade(playing, made, data.at, rate, limits);
      proposed = change.samples;
      const samples = float32(proposed);
      self.postMessage({ id, type, from: change.from, at: data.at, samples }, buffers(samples));
    } else if (type === 'commit') {
      if (proposed) playing = proposed;
      proposed = null;
      self.postMessage({ id, type });
    } else if (type === 'voices') {
      useRecordings(data.samples ? data.samples.map((x) => Float64Array.from(x)) : null);
      self.postMessage({ id, type });
    } else if (type === 'features') {
      const heard = hearing(input, rate);
      self.postMessage({ id, type, ...heard }, ['level', 'onset', 'low', 'high'].map((name) => heard[name]?.buffer).filter(Boolean));
    } else if (type === 'track') {
      const samples = float32(data.which === 'input' ? input : data.which === 'own' ? own : made);
      self.postMessage({ id, type, samples, rate }, buffers(samples));
    } else {
      throw new Error(`unknown message ${type}`);
    }
  } catch (error) {
    self.postMessage({ id, type, error: error.message });
  }
};
