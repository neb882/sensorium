// The worker that makes the page's own sounds for the room (AU-21), so that the page does not stop while they are made. It is
// loaded by a relative address from `camera.js` as a module worker. It takes the room's block measures from the listener's
// worklet over one port, makes the sound of each block (`Stream`, stream.js) and hands what can be played to the player's
// worklet over another, as two Float32Array a message. It keeps no sample of the room. Messages from the page:
//   { type: 'start', rate, profile, version, settings, room, ring }   a fresh stream: `room` and `ring` are the two ports
//   { type: 'settings', settings }                                    the intensity, the sliders, the come-up and the sound box
//   { type: 'voices', samples }                                       the four readings (Float32Array each), or null
//   { type: 'stop' }                                                  the ports closed and what was made dropped
// To the page it posts `{ longest }`, the most milliseconds one block took to make, each time that grows.
import { Stream } from './stream.js';

let stream = null;
let room = null;
let ring = null;
let longest = 0;

function stop() {
  room?.close();
  ring?.close();
  room = null;
  ring = null;
  stream = null;
}

/** The listener's measures (`RoomBlocks.feed`), block by block, to the stream; what can be played, to the player. */
function feed({ count, channels, whole, E, W, peak }) {
  if (!stream) return;
  const measures = [];
  for (let k = 0; k < count; k++) {
    const part = (x) => Array.from(x.subarray(k * channels, (k + 1) * channels));
    measures.push({ whole: part(whole), E: part(E), W: part(W), peak: part(peak) });
  }
  const { samples } = stream.push(measures);
  if (samples[0].length) {
    const chunk = samples.map((x) => Float32Array.from(x));
    ring.postMessage(chunk, chunk.map((x) => x.buffer));
  }
  if (stream.longest > longest) {
    longest = stream.longest;
    self.postMessage({ longest });
  }
}

self.onmessage = ({ data }) => {
  if (data.type === 'start') {
    stop();
    stream = new Stream({ rate: data.rate, profile: data.profile, version: data.version ?? 0, settings: data.settings });
    room = data.room;
    ring = data.ring;
    room.onmessage = ({ data: measured }) => feed(measured);
  } else if (data.type === 'settings') {
    stream?.set(data.settings);
  } else if (data.type === 'voices') {
    stream?.useRecordings(data.samples ? data.samples.map((x) => Float64Array.from(x)) : null);
  } else if (data.type === 'stop') {
    stop();
  }
};
