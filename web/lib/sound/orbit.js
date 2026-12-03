// Orbit: the clip's own sound circles the head. The arithmetic of sensorium/sound/effects/orbit.py, in 64-bit numbers;
// its text says what the effect is built to. With every value read at its own sample `n`:
//
//     phase[0] = 0,  phase[n] = phase[n - 1] + turns[n - 1] / rate
//     p = orbit * sin(2 * pi * phase),  gl = sqrt(1 - p),  gr = sqrt(1 + p)
//     dl = max(p, 0) * 0.0006 * rate,  dr = max(-p, 0) * 0.0006 * rate
//     m, s: the one channel and 0, or the mean and half the difference of two
//     y0 = gl * read(m, dl) + s,  y1 = gr * read(m, dr) - s
//
// A mono sound comes out with two channels: `render.js` hands every effect after this one, and the guard, the two.

export const name = 'orbit';

// Samples worked at once, as the Python's `CHUNK`. It changes no sample.
export const CHUNK = 65536;
// The far ear's largest delay, in seconds.
export const EAR_DELAY = 0.0006;

/**
 * The changed sound: two new Float64Array for one or two channels, and the rest kept for more. `sound` is never written
 * into. `render.js` does not call this for an entry that is off.
 */
export function apply(sound, values, { rate }) {
  const size = sound[0].length;
  const channels = sound.length;
  const out = [new Float64Array(size), new Float64Array(size), ...sound.slice(2).map((x) => Float64Array.from(x))];
  const middle = (n) => (n < 0 ? 0.0 : channels === 1 ? sound[0][n] : (sound[0][n] + sound[1][n]) * 0.5);
  const read = (n, d) => {
    const k = Math.floor(d);
    const f = d - k;
    return (1.0 - f) * middle(n - k) + f * middle(n - k - 1);
  };
  const most = EAR_DELAY * rate;
  let phase = 0.0;
  for (let start = 0; start < size; start += CHUNK) {
    const stop = Math.min(start + CHUNK, size);
    const v = values.chunk(start, stop);
    for (let i = 0, n = start; n < stop; i++, n++) {
      const p = v.orbit[i] * Math.sin(2.0 * Math.PI * phase);
      phase += v.turns[i] / rate;
      const s = channels === 1 ? 0.0 : (sound[0][n] - sound[1][n]) * 0.5;
      out[0][n] = Math.sqrt(1.0 - p) * read(n, Math.max(p, 0.0) * most) + s;
      out[1][n] = Math.sqrt(1.0 + p) * read(n, Math.max(-p, 0.0) * most) - s;
    }
  }
  return out;
}
