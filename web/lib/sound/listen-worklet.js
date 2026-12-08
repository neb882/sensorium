// The room heard (AU-20): an AudioWorklet module, run by the browser's sound thread, that takes the microphone's sound and posts
// each 5 ms block's energies in the four bands the features use (`BlockEnergies`, live.js) to the page. It writes nothing to
// its output, so it adds no sound to anything. The page joins it to the speakers only through a gain of 0, which keeps it
// pulled in a browser that might not pull it otherwise. No sample of the sound leaves this module; only block measures do.
//
// While the page's own sounds play in headphones (AU-21), the page hands it a port to the stream's worker (`{ room: port }`,
// and `{ room: null }` to stop): it then also posts each block's room measures there (`RoomBlocks`, live.js: by channel, the
// whole energy, the energies of the guard's high band and its weight, and the largest sample), from a fresh start each time.
import { BlockEnergies, RoomBlocks } from './live.js';

class Listen extends AudioWorkletProcessor {
  constructor() {
    super();
    this.energies = new BlockEnergies(sampleRate); // the context's own rate
    this.room = null; // the port to the stream's worker, and the room's measures, while the page's sounds play
    this.measures = null;
    this.port.onmessage = ({ data }) => {
      if (!('room' in data)) return;
      this.room?.close();
      this.room = data.room;
      this.measures = data.room ? new RoomBlocks(sampleRate) : null;
    };
  }

  process(inputs, outputs) {
    const input = inputs[0] ?? [];
    // A render quantum with no input channels is silence, as long as the output's quantum.
    const length = outputs[0]?.[0]?.length ?? 128;
    const blocks = this.energies.feed(input, length);
    if (blocks.whole.length) this.port.postMessage(blocks, Object.values(blocks).map((a) => a.buffer));
    if (this.room) {
      const measured = this.measures.feed(input, length);
      measured.stamp = Date.now(); // the worker's clock too: how far behind the room the made sound is
      if (measured.count) this.room.postMessage(measured, [measured.whole.buffer, measured.E.buffer, measured.W.buffer, measured.peak.buffer]);
    }
    return true;
  }
}

registerProcessor('sensorium-listen', Listen);
