// The worker that makes the page's own sounds for the room (AU-21), so that the page does not stop while they are made. It is
// loaded by a relative address from `camera.js` as a module worker. It takes the room's block measures from the listener's
// worklet over one port, makes the sound of each block (`StreamFeeder` and `Stream`, stream.js) and hands what can be played
// to the player's worklet over another, as two Float32Array a message, with `{ shut }` and `{ flush }` when what the player
// holds is to be dropped. It keeps no sample of the room. Messages from the page:
//   { type: 'start', rate, profile, version, settings, room, ring }   a fresh stream: `room` and `ring` are the two ports
//   { type: 'settings', settings }                                    the intensity, the sliders, the come-up and the sound box
//   { type: 'voices', samples }                                       the four readings (Float32Array each), or null
//   { type: 'stop' }                                                  the ports closed and what was made dropped
// To the page it posts `{ ready: true }` once a stream is set up, and `{ longest, restarts }`: the most milliseconds one block took to make, and the fresh starts after the
// made sound fell behind the room, each time one grows.
import { Stream, StreamFeeder } from './stream.js';

let feeder = null;
let room = null;
let ring = null;
let made = null; // what a fresh stream is made with: { rate, profile, version, settings, recordings }
let longest = 0;
let restarts = 0;

function stop() {
  room?.close();
  ring?.close();
  room = null;
  ring = null;
  feeder = null;
  made = null;
}

/** A fresh stream, `shift` seconds of the room after the first: its course at the camera's own time. */
function fresh(shift) {
  const settings = { ...made.settings, offset: (made.settings.offset ?? 0) + shift };
  return new Stream({ rate: made.rate, profile: made.profile, version: made.version, settings, recordings: made.recordings });
}

self.onmessage = ({ data }) => {
  if (data.type === 'start') {
    stop();
    made = { rate: data.rate, profile: data.profile, version: data.version ?? 0, settings: data.settings, recordings: null };
    room = data.room;
    ring = data.ring;
    // The steps of the start, by this worker's clock on the page's time origin, once each.
    const steps = new Set();
    const step = (name) => {
      if (steps.has(name)) return;
      steps.add(name);
      self.postMessage({ step: name, at: performance.timeOrigin + performance.now() });
    };
    step('started');
    const post = (message) => {
      if (Array.isArray(message)) {
        step('released');
        ring?.postMessage(message, message.map((x) => x.buffer));
      } else ring?.postMessage(message);
    };
    feeder = new StreamFeeder(fresh, { post, settings: data.settings, rate: data.rate });
    self.postMessage({ ready: true }); // the page then hands the listener its port
    if (feeder.shut) post({ shut: true });
    room.onmessage = ({ data: measured }) => {
      if (!feeder) return;
      step('fed');
      feeder.feed(measured);
      const stream = feeder.stream;
      if ((stream && stream.longest > longest) || feeder.restarts > restarts) {
        longest = Math.max(longest, stream?.longest ?? 0);
        restarts = feeder.restarts;
        self.postMessage({ longest, restarts });
      }
    };
  } else if (data.type === 'settings') {
    if (made) made.settings = data.settings;
    feeder?.set(data.settings);
  } else if (data.type === 'voices') {
    self.postMessage({ step: 'voices', at: performance.timeOrigin + performance.now() });
    const list = data.samples ? data.samples.map((x) => Float64Array.from(x)) : null;
    if (made) made.recordings = list;
    feeder?.stream?.useRecordings(list);
    self.postMessage({ step: 'voices taken', at: performance.timeOrigin + performance.now() });
  } else if (data.type === 'stop') {
    stop();
  }
};
