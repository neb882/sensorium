// The page's own sounds for the room, played in headphones (AU-21): an AudioWorklet module with no input, run by the browser's
// sound thread, that plays two channels from a ring filled by the stream's worker over a port (`{ ring: port }`). It makes no
// sound itself and hears nothing: it has no input. An empty ring is silence. It starts once the ring holds `PREBUFFER`
// seconds, and again after the ring runs dry, so that a block that takes the worker long to make (a phrase of the voices)
// does not cut the sound. It posts its output's level (the largest sample over the last `REPORT` quanta) and, once, the
// context's time of its first sample that is not 0. `{ stop: true }` ends it: what it holds is dropped.

// The sound held before playing, in seconds (guessed: the longest block made in node took 150 ms).
const PREBUFFER = 0.25;
// The most the ring holds, in seconds: past it the oldest is dropped.
const MOST = 2.0;
// The level is posted every this many quanta.
const REPORT = 8;

class Play extends AudioWorkletProcessor {
  constructor() {
    super();
    this.size = Math.ceil(MOST * sampleRate);
    this.ring = [new Float32Array(this.size), new Float32Array(this.size)];
    this.read = 0;
    this.held = 0;
    this.playing = false;
    this.alive = true;
    this.quanta = 0;
    this.top = 0;
    this.heard = false;
    this.source = null;
    this.port.onmessage = ({ data }) => {
      if (data.stop) {
        this.alive = false;
        this.held = 0;
        this.source?.close();
        this.source = null;
        return;
      }
      if (data.ring) {
        this.source = data.ring;
        this.source.onmessage = ({ data: chunk }) => this.take(chunk);
      }
    };
  }

  /** Adds a chunk of two channels to the ring; past `MOST` seconds the oldest samples are dropped. */
  take([left, right]) {
    const n = left.length;
    for (let i = 0; i < n; i++) {
      const at = (this.read + this.held) % this.size;
      this.ring[0][at] = left[i];
      this.ring[1][at] = right[i];
      if (this.held === this.size) this.read = (this.read + 1) % this.size;
      else this.held += 1;
    }
  }

  process(inputs, outputs) {
    if (!this.alive) return false;
    const out = outputs[0];
    const n = out[0].length;
    if (!this.playing && this.held >= PREBUFFER * sampleRate) this.playing = true;
    let top = 0;
    if (this.playing) {
      const count = Math.min(n, this.held);
      for (let i = 0; i < count; i++) {
        const l = this.ring[0][this.read], r = this.ring[1][this.read];
        out[0][i] = l;
        if (out[1]) out[1][i] = r;
        top = Math.max(top, Math.abs(l), Math.abs(r));
        this.read = (this.read + 1) % this.size;
      }
      this.held -= count;
      if (this.held === 0) this.playing = false; // dry: wait for the prebuffer again
    }
    if (top > 0 && !this.heard) {
      this.heard = true;
      this.port.postMessage({ first: currentTime });
    }
    this.top = Math.max(this.top, top);
    this.quanta += 1;
    if (this.quanta % REPORT === 0) {
      this.port.postMessage({ level: this.top });
      this.top = 0;
    }
    return true;
  }
}

registerProcessor('sensorium-play', Play);
