// Auditory enhancement: the clip's own sound made clearer, warmer and wider. The arithmetic of
// sensorium/sound/effects/auditory_enhancement.py, in 64-bit numbers; its text says what the effect is built to and what
// it leaves out. For each channel, with every value read at its own sample `n`:
//
//     P = BAND(x), L = SHELF(x)                         steady filters, silence before the start
//     z[n] = x[n] + (10 ** (6 * amount * bright / 20) - 1) * P[n] + (10 ** (4 * amount * warm / 20) - 1) * L[n]
//
// and for two channels the side `(z0 - z1) / 2` made `10 ** (6 * amount * wide / 20)` times larger, the middle kept.
// The Python runs each filter on a whole piece at once; this runs it one sample at a time, the same recurrence to
// rounding.

export const name = 'auditory-enhancement';

// Samples worked at once, as the Python's `CHUNK`. It changes no sample.
export const CHUNK = 65536;

export const PRESENCE_CENTRE = 4000.0;
export const PRESENCE_LOW = 2000.0;
export const PRESENCE_HIGH = 8000.0;
export const PRESENCE_DB = 6.0;
export const WARMTH_CORNER = 250.0;
export const WARMTH_DB = 4.0;
export const WIDTH_DB = 6.0;

/** `presence_coefficients`: [b0, b1, b2, a1, a2] of the presence band, or null where 8 kHz is not under half the rate. */
export function presenceCoefficients(rate) {
  if (rate <= 2 * PRESENCE_HIGH) return null;
  const w0 = (2.0 * Math.PI * PRESENCE_CENTRE) / rate;
  const q = PRESENCE_CENTRE / (PRESENCE_HIGH - PRESENCE_LOW);
  const alpha = Math.sin(w0) / (2.0 * q);
  const a0 = 1.0 + alpha;
  return [alpha / a0, 0.0, -alpha / a0, (-2.0 * Math.cos(w0)) / a0, (1.0 - alpha) / a0];
}

/** `warmth_coefficients`: [b0, b1, b2, a1, a2] of the shelf's low-pass, or null where 250 Hz is not under half the rate. */
export function warmthCoefficients(rate) {
  if (rate <= 2 * WARMTH_CORNER) return null;
  const k = Math.tan((Math.PI * WARMTH_CORNER) / rate);
  return [k / (1.0 + k), k / (1.0 + k), 0.0, (k - 1.0) / (1.0 + k), 0.0];
}

/** One channel's filter with its state: `step(x)` is the next output. */
function filter([b0, b1, b2, a1, a2]) {
  let x1 = 0.0, x2 = 0.0, y1 = 0.0, y2 = 0.0;
  return (x) => {
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}

/**
 * The changed sound: one new Float64Array for each channel. `sound` is never written into. `render.js` does not call
 * this for an entry that is off.
 */
export function apply(sound, values, { rate }) {
  const size = sound[0].length;
  const channels = sound.length;
  const presence = presenceCoefficients(rate);
  const warmth = warmthCoefficients(rate);
  const bands = presence ? sound.map(() => filter(presence)) : null;
  const shelves = warmth ? sound.map(() => filter(warmth)) : null;
  const out = sound.map(() => new Float64Array(size));
  for (let start = 0; start < size; start += CHUNK) {
    const stop = Math.min(start + CHUNK, size);
    const v = values.chunk(start, stop);
    for (let i = 0, n = start; n < stop; i++, n++) {
      const amount = v.amount[i];
      const gp = bands ? 10.0 ** ((PRESENCE_DB * amount * v.bright[i]) / 20.0) - 1.0 : 0.0;
      const gw = shelves ? 10.0 ** ((WARMTH_DB * amount * v.warm[i]) / 20.0) - 1.0 : 0.0;
      for (let c = 0; c < channels; c++) {
        const x = sound[c][n];
        let z = x;
        if (bands) z += gp * bands[c](x);
        if (shelves) z += gw * shelves[c](x);
        out[c][n] = z;
      }
      if (channels === 2) {
        const gs = 10.0 ** ((WIDTH_DB * amount * v.wide[i]) / 20.0);
        const m = (out[0][n] + out[1][n]) * 0.5;
        const s = (out[0][n] - out[1][n]) * 0.5 * gs;
        out[0][n] = m + s;
        out[1][n] = m - s;
      }
    }
  }
  return out;
}
