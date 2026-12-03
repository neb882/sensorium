// A fast Fourier transform of a power-of-2 size in plain JavaScript, no library (AU-12). The recorded voices need it for
// the linear prediction and the whisper (`auditory-hallucination.js`), which the Python works with NumPy's FFT. Real inputs
// go in as arrays of real and imaginary parts; the results agree with NumPy's to about 1e-15 of the largest number.

const plans = new Map();

/** The bit-reversal order and the twiddle factors of one size, made once. */
function plan(size) {
  let got = plans.get(size);
  if (got) return got;
  if (!(Number.isInteger(size) && size >= 2 && (size & (size - 1)) === 0)) throw new Error(`the FFT size must be a power of 2, not ${size}`);
  const bits = Math.log2(size);
  const reverse = new Uint32Array(size);
  for (let i = 0; i < size; i++) {
    let r = 0;
    for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b);
    reverse[i] = r;
  }
  const cos = new Float64Array(size / 2);
  const sin = new Float64Array(size / 2);
  for (let k = 0; k < size / 2; k++) {
    cos[k] = Math.cos((2 * Math.PI * k) / size);
    sin[k] = Math.sin((2 * Math.PI * k) / size);
  }
  got = { reverse, cos, sin };
  plans.set(size, got);
  return got;
}

/**
 * The discrete Fourier transform of `re` and `im` (equal lengths, a power of 2), in place: `X[k] = sum x[n] exp(-2 pi i k n /
 * size)`. With `inverse` the sign is reversed and nothing is divided by the size.
 */
export function fft(re, im, inverse = false) {
  const size = re.length;
  const { reverse, cos, sin } = plan(size);
  for (let i = 0; i < size; i++) {
    const j = reverse[i];
    if (j > i) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  const sign = inverse ? 1 : -1;
  for (let half = 1; half < size; half *= 2) {
    const step = size / (2 * half);
    for (let start = 0; start < size; start += 2 * half) {
      for (let k = 0; k < half; k++) {
        const wr = cos[k * step];
        const wi = sign * sin[k * step];
        const a = start + k, b = a + half;
        const tr = wr * re[b] - wi * im[b];
        const ti = wr * im[b] + wi * re[b];
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
      }
    }
  }
}

/** `numpy.fft.rfft(x, size)`: the first `size / 2 + 1` bins of the transform of `x` (zero-padded to `size`). Returns { re, im }. */
export function rfft(x, size) {
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  re.set(x.length > size ? x.subarray(0, size) : x);
  fft(re, im);
  return { re: re.subarray(0, size / 2 + 1), im: im.subarray(0, size / 2 + 1) };
}

/** `numpy.fft.irfft(X, size)`: the real signal whose first `size / 2 + 1` bins are `re` and `im` (the imaginary parts of the first and last bin are ignored, as NumPy ignores them). */
export function irfft(re, im, size) {
  const fr = new Float64Array(size);
  const fi = new Float64Array(size);
  const last = size / 2;
  for (let k = 0; k <= last; k++) {
    fr[k] = re[k];
    fi[k] = k === 0 || k === last ? 0 : im[k];
    if (k > 0 && k < last) { fr[size - k] = re[k]; fi[size - k] = -im[k]; }
  }
  fft(fr, fi, true);
  for (let n = 0; n < size; n++) fr[n] /= size;
  return fr;
}
