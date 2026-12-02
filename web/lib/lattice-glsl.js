// The lattice of sensorium/lattice.py as shader source: a height for each whole-number point, from the hash, and
// the slope of the smooth surface that runs through those heights. Drifting makes its eddies from the slope. The
// text needs HASH_GLSL (lib/hash-glsl.js) before it. The test builds its own shader from this same text
// (web/tests/drifting.test.mjs).
//
// A lattice coordinate that is negative hashes as its 32-bit wrap, as `_wrapped` does in the Python: `grainHash`
// takes an `int` and the hash turns it into an unsigned number, which is that wrap.

export const LATTICE_GLSL = `
// height in lattice.py: the hash as a number from -0.5 up to 0.5.
float latticeHeight(int ix, int iy, int n, int seed, int k) {
  return float(grainHash(ix, iy, n, seed, k)) / 4294967296.0 - 0.5;
}

// slope in lattice.py: the slopes along u and along v of the smooth surface through the heights, in height per
// lattice step. a, b, c and d are the heights at (iu, iv), (iu + 1, iv), (iu, iv + 1) and (iu + 1, iv + 1).
vec2 latticeSlope(vec2 point, int n, int seed, int k) {
  vec2 whole = floor(point);
  ivec2 i0 = ivec2(whole);
  ivec2 i1 = i0 + 1;
  vec2 f = point - whole;
  float a = latticeHeight(i0.x, i0.y, n, seed, k);
  float b = latticeHeight(i1.x, i0.y, n, seed, k);
  float c = latticeHeight(i0.x, i1.y, n, seed, k);
  float d = latticeHeight(i1.x, i1.y, n, seed, k);
  float wu = f.x * f.x * f.x * (f.x * (f.x * 6.0 - 15.0) + 10.0);
  float wv = f.y * f.y * f.y * (f.y * (f.y * 6.0 - 15.0) + 10.0);
  float du = 30.0 * f.x * f.x * (f.x * (f.x - 2.0) + 1.0) * ((b - a) * (1.0 - wv) + (d - c) * wv);
  float dv = 30.0 * f.y * f.y * (f.y * (f.y - 2.0) + 1.0) * ((c - a) * (1.0 - wu) + (d - b) * wu);
  return vec2(du, dv);
}
`;
