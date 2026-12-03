// The worker that makes the page's changed sound (WB-28), so that the page does not stop while a track is made. It is
// loaded by a relative address from `player.js` as a module worker. It holds the video's own sound, the track the
// settings give, and the track that is playing, all in 64-bit numbers, and hands the main thread 32-bit copies to play.
//
// Messages in, each with an `id` that its answer carries back:
//   { type: 'load', channels: [Float32Array], rate }         the video's own sound, decoded
//   { type: 'render', profile, intensity, fixed, rise, on, pictureFixed }
//                                                               make the track these settings give (the video's own when `on`
//                                                               is false or the profile leaves the sound as it is); `profile`
//                                                               has its `sound` list and its picture's `effects`, whose `blinks`
//                                                               the sound follows (AU-13), with the picture's hand-set values
//                                                               in `pictureFixed` and the seed the page gives the picture's blinks
//   { type: 'switch', at }                                     the track heard when the one made last comes in at sample `at`,
//                                                               under the guard (compose.js); kept as proposed
//   { type: 'commit' }                                         the proposed track is now the one playing
//   { type: 'voices', samples }                                the four readings the voices' recorded phrases are cut from, decoded
//                                                               (Float32Array each), or null where they could not be read; kept for
//                                                               every render after (AU-12)
//   { type: 'track', which }                                   a 32-bit copy of 'made' (the last track made) or 'input'

import { caps } from './guard.js';
import { renderSound, useRecordings } from './render.js';
import { crossfade } from './compose.js';

let input = null; // the video's own sound
let rate = 0;
let limits = null; // the caps of the video's own sound
let made = null; // the track the last settings gave
let playing = null; // the track heard
let proposed = null;
let serial = 0; // how many tracks have been made: the newest made track's number, so that the page can tell which one it plays

const float32 = (channels) => channels.map((x) => Float32Array.from(x));
const buffers = (channels) => channels.map((x) => x.buffer);

self.onmessage = ({ data }) => {
  const { id, type } = data;
  try {
    if (type === 'load') {
      input = data.channels.map((x) => Float64Array.from(x));
      rate = data.rate;
      limits = caps(input, rate);
      made = input;
      playing = input;
      proposed = null;
      self.postMessage({ id, type, ...limits });
    } else if (type === 'render') {
      const start = performance.now();
      const result = renderSound(input, rate, data.profile, data.intensity, { fixed: data.fixed, rise: data.rise ?? 0, pictureFixed: data.pictureFixed ?? [] });
      made = data.on && result.changed ? result.samples : input;
      serial += 1;
      self.postMessage({ id, type, serial, changed: result.changed, used: made !== input, levelGain: result.levelGain, peakGain: result.peakGain, took: performance.now() - start });
    } else if (type === 'switch') {
      const change = crossfade(playing, made, data.at, rate, limits);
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
    } else if (type === 'track') {
      const samples = float32(data.which === 'input' ? input : made);
      self.postMessage({ id, type, samples, rate }, buffers(samples));
    } else {
      throw new Error(`unknown message ${type}`);
    }
  } catch (error) {
    self.postMessage({ id, type, error: error.message });
  }
};
