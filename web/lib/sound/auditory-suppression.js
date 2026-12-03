// Auditory suppression: sounds get quieter and duller. The arithmetic of
// sensorium/sound/effects/auditory_suppression.py, sample for sample in 64-bit numbers; its text says what the effect
// is built to and what it leaves out. For each channel on its own, with every value read at its own sample `n`:
//
//     a[n]  = 1 - exp(-2 * pi * cutoff[n] / rate)
//     s1[n] = s1[n-1] + a[n] * (x[n]  - s1[n-1])        with s1[-1] = 0
//     s2[n] = s2[n-1] + a[n] * (s1[n] - s2[n-1])        with s2[-1] = 0
//     m[n]  = muffling[n] + (1 - muffling[n]) * blinks[n] * v[n]
//     g[n]  = (1 - quieting[n]) * (1 - dip[n] * v[n])
//     y[n]  = g[n] * ((1 - m[n]) * x[n] + m[n] * s2[n])
//
// `v[n]` is how closed the picture's blinks hold the view (`view` from render.js, `viewClosed`, AU-13), 0 throughout where
// the profile has no `blinks` effect.

export const name = 'auditory-suppression';

// Samples worked at once, as the Python's `CHUNK`. It changes no sample.
export const CHUNK = 65536;

/**
 * The changed sound: one new Float64Array for each channel. `sound` is never written into. `values.chunk(start, stop)`
 * gives each parameter's values at those samples. `render.js` does not call this for an entry that is off.
 */
export function apply(sound, values, { rate, view = null }) {
  const size = sound[0].length;
  const out = sound.map(() => new Float64Array(size));
  const states = sound.map(() => [0.0, 0.0]);
  for (let start = 0; start < size; start += CHUNK) {
    const stop = Math.min(start + CHUNK, size);
    const v = values.chunk(start, stop);
    sound.forEach((x, c) => {
      const y = out[c];
      let [s1, s2] = states[c];
      for (let i = 0, n = start; n < stop; i++, n++) {
        const a = 1.0 - Math.exp(-2.0 * Math.PI * v.cutoff[i] / rate);
        s1 += a * (x[n] - s1);
        s2 += a * (s1 - s2);
        let m = v.muffling[i];
        let g = 1.0 - v.quieting[i];
        if (view) {
          m = m + (1.0 - m) * v.blinks[i] * view[n];
          g = g * (1.0 - v.dip[i] * view[n]);
        }
        y[n] = g * ((1.0 - m) * x[n] + m * s2);
      }
      states[c] = [s1, s2];
    });
  }
  return out;
}
