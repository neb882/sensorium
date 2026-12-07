// The room heard (AU-20): an AudioWorklet module, run by the browser's sound thread, that takes the microphone's sound and posts
// each 5 ms block's energies in the four bands the features use (`BlockEnergies`, live.js) to the page. It writes nothing to
// its output, so it adds no sound to anything. The page joins it to the speakers only through a gain of 0, which keeps it
// pulled in a browser that might not pull it otherwise. No sample of the sound leaves this module; only block energies do.
import { BlockEnergies } from './live.js';

class Listen extends AudioWorkletProcessor {
  constructor() {
    super();
    this.energies = new BlockEnergies(sampleRate); // the context's own rate
  }

  process(inputs, outputs) {
    const input = inputs[0] ?? [];
    // A render quantum with no input channels is silence, as long as the output's quantum.
    const length = outputs[0]?.[0]?.length ?? 128;
    const blocks = this.energies.feed(input, length);
    if (blocks.whole.length) this.port.postMessage(blocks, Object.values(blocks).map((a) => a.buffer));
    return true;
  }
}

registerProcessor('sensorium-listen', Listen);
