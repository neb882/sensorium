// Auditory distortion, its first part: a swept comb. The arithmetic of sensorium/sound/effects/auditory_distortion.py,
// sample for sample in 64-bit numbers; its text says what the effect is built to and why it is no louder by itself.
// For each channel on its own, with every value read at its own sample `n` of a clip at `rate` samples a second:
//
//     d[n] = max(1, delay[n] / 1000 * rate * (1 + sweep[n] * sin(2 * pi * speed[n] * n / rate)))
//     k    = floor(d[n]),  f = d[n] - k
//     back = (1 - f) * c[n - k] + f * c[n - k - 1]                with c[m] = 0 before the clip
//     c[n] = (1 - feedback[n]) * x[n] + feedback[n] * back
//     y[n] = (1 - mix[n]) * x[n] + mix[n] * c[n]
//
// `speed` is the parameter `rate` (sweeps a second). The Python keeps only the combed samples a delay can reach; this
// keeps the whole combed copy of a channel, which reads the same samples.

export const name = 'auditory-distortion';

// Samples worked at once, as the Python's `CHUNK`. It changes no sample.
export const CHUNK = 65536;

/**
 * The changed sound: one new Float64Array for each channel. `sound` is never written into. `values.chunk(start, stop)`
 * gives each parameter's values at those samples. `render.js` does not call this for an entry that is off.
 */
export function apply(sound, values, { rate }) {
  const size = sound[0].length;
  const out = sound.map(() => new Float64Array(size));
  const combed = sound.map(() => new Float64Array(size));
  for (let start = 0; start < size; start += CHUNK) {
    const stop = Math.min(start + CHUNK, size);
    const v = values.chunk(start, stop);
    const d = new Float64Array(stop - start);
    for (let i = 0, n = start; n < stop; i++, n++) {
      d[i] = Math.max(v.delay[i] / 1000.0 * rate * (1.0 + v.sweep[i] * Math.sin(2.0 * Math.PI * v.rate[i] * n / rate)), 1.0);
    }
    sound.forEach((x, ch) => {
      const c = combed[ch];
      const y = out[ch];
      for (let i = 0, n = start; n < stop; i++, n++) {
        const dn = d[i];
        const k = Math.floor(dn);
        const f = dn - k;
        const j = n - k;
        const back = (1.0 - f) * (j >= 0 ? c[j] : 0.0) + f * (j >= 1 ? c[j - 1] : 0.0);
        const g = v.feedback[i];
        c[n] = (1.0 - g) * x[n] + g * back;
        const m = v.mix[i];
        y[n] = (1.0 - m) * x[n] + m * c[n];
      }
    });
  }
  return out;
}
