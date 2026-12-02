// The whole-number hash of sensorium/lattice.py (`grain_hash`) as shader source, and visual noise's grain value
// made from it. Every product wraps round at 32 bits, as the Python's does. Visual noise (effects/visual-noise.js)
// and the lattice (lib/lattice-glsl.js, which drifting draws its eddies from) both take it from here. The tests
// build their own shaders from this same text (web/tests/noise.test.mjs, web/tests/drifting.test.mjs).
export const HASH_GLSL = `
const uint M1 = 0x9E3779B1u, M2 = 0x85EBCA77u, M3 = 0xC2B2AE3Du, M4 = 0x27D4EB2Fu, M5 = 0x165667B1u;
const uint F1 = 0x7FEB352Du, F2 = 0x846CA68Bu;

uint grainHash(int cx, int cy, int n, int seed, int k) {
  uint h = uint(cx) * M1 ^ uint(cy) * M2 ^ uint(n) * M3 ^ uint(seed) * M4 ^ uint(k) * M5;
  h ^= h >> 16u;
  h *= F1;
  h ^= h >> 15u;
  h *= F2;
  h ^= h >> 16u;
  return h;
}

// One grain value for a cell: four hashes, each as a share of 2**32, summed, with a mean of 0 and a spread of 1.
float grainValue(ivec2 cell, int n, int seed, int k) {
  float total = 0.0;
  for (int j = 0; j < 4; j++) total += float(grainHash(cell.x, cell.y, n, seed, k + j)) / 4294967296.0;
  return (total - 2.0) * sqrt(3.0);
}
`;

