// The save's own worker (WB-73): it makes the sound of one saved video, so that the page goes on and "Stop" is heard meanwhile. It is
// loaded by a relative address from `lib/save-video.js` as a module worker, once a save, and is not the player's worker (`worker.js`),
// which holds the track the visitor hears.
//
// One message in: { channels: [Float32Array], numberOfChannels, sampleRate, length, change, recordings }, the decoded planes and
// the arguments of `soundToWrite`; `numberOfChannels` is the decoded sound's own. One answer: what `soundToWrite` returns. An error is left
// to reach the save, which then makes the sound itself. The save ends the worker: it never closes itself.
import { soundToWrite } from './save-sound.js';

self.onmessage = ({ data: { channels, numberOfChannels, sampleRate, length, change, recordings } }) => {
  const made = soundToWrite({ numberOfChannels, sampleRate, getChannelData: (c) => channels[c] }, length, change, recordings);
  self.postMessage(made, made.planes.map((x) => x.buffer));
};
self.onmessageerror = () => { throw new Error('the sound could not be handed to the worker'); };
