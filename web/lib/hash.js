// The whole-number hash of sensorium/lattice.py (`grain_hash`) as a number in script, for an effect that needs one
// value for a frame and not one for each pixel (nystagmus: the travel of a beat). It is the same function as
// `grainHash` in lib/hash-glsl.js and the Python's: every product wraps round at 32 bits (`Math.imul`), the shifts are
// of the number as unsigned (`>>>`), and the result is an unsigned number from 0 up to 2**32 - 1. All five arguments
// are used, so that a wrong first term shows. The tests hold it to the five hashes pinned in tests/test_visual_noise.py
// and to the shader's own text (web/tests/nystagmus.test.mjs).
const M1 = 0x9E3779B1, M2 = 0x85EBCA77, M3 = 0xC2B2AE3D, M4 = 0x27D4EB2F, M5 = 0x165667B1;
const F1 = 0x7FEB352D, F2 = 0x846CA68B;

/** The 32-bit number for a cell: `grain_hash(cx, cy, n, seed, k)` of sensorium/lattice.py. */
export function grainHash(cx, cy, n, seed, k) {
  let h = (Math.imul(cx, M1) ^ Math.imul(cy, M2) ^ Math.imul(n, M3) ^ Math.imul(seed, M4) ^ Math.imul(k, M5)) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  h = Math.imul(h, F1) >>> 0;
  h = (h ^ (h >>> 15)) >>> 0;
  h = Math.imul(h, F2) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h;
}
