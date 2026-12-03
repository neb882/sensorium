// Pulse: the clip's own sound throbs. The arithmetic of sensorium/sound/effects/pulse.py, in 64-bit numbers; its text
// says what the effect is built to. For each channel, with every value read at its own sample `n`:
//
//     phase[0] = 0,  phase[n] = phase[n - 1] + pace[n - 1] / rate
//     c = 0.5 - 0.5 * cos(2 * pi * phase),  g = 1 - pulse * c
//     a = 1 - exp(-2 * pi * 8000 * (300 / 8000) ** c / rate),  l[n] = l[n - 1] + a * (x[n] - l[n - 1])
//     y = g * ((1 - wah) * x + wah * l)
//
// Where `wah` is 0 at every sample the low-pass is not run, and `y = g * x`.

export const name = 'pulse';

// Samples worked at once, as the Python's `CHUNK`. It changes no sample.
export const CHUNK = 65536;
export const WAH_OPEN = 8000.0;
export const WAH_SHUT = 300.0;

/**
 * The changed sound: one new Float64Array for each channel. `sound` is never written into. `render.js` does not call
 * this for an entry that is off.
 */
export function apply(sound, values, { rate }) {
  const size = sound[0].length;
  const out = sound.map(() => new Float64Array(size));
  const lows = sound.map(() => 0.0);
  let swept = false;
  for (let start = 0; start < size && !swept; start += CHUNK) swept = values.one('wah', start, Math.min(start + CHUNK, size)).some((w) => w !== 0.0);
  let phase = 0.0;
  for (let start = 0; start < size; start += CHUNK) {
    const stop = Math.min(start + CHUNK, size);
    const v = values.chunk(start, stop);
    for (let i = 0, n = start; n < stop; i++, n++) {
      const c = 0.5 - 0.5 * Math.cos(2.0 * Math.PI * phase);
      phase += v.pace[i] / rate;
      const g = 1.0 - v.pulse[i] * c;
      if (!swept) {
        sound.forEach((x, ch) => { out[ch][n] = g * x[n]; });
        continue;
      }
      const a = 1.0 - Math.exp((-2.0 * Math.PI * (WAH_OPEN * (WAH_SHUT / WAH_OPEN) ** c)) / rate);
      const w = v.wah[i];
      sound.forEach((x, ch) => {
        lows[ch] += a * (x[n] - lows[ch]);
        out[ch][n] = g * ((1.0 - w) * x[n] + w * lows[ch]);
      });
    }
  }
  return out;
}
