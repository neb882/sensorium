// A seed for an effect that the caller did not give one. The Python renderer draws an effect's seed from a
// generator that is set by the render's seed, the effect's place in the profile and its name (sensorium/render.py).
// The page does not have that generator, so it makes a whole number below 2**31 from the same two things, the
// place and the name, and the number is the same on every run. It is not the number the Python draws:
// to get the Python's pixels, a seed is given (`seeds` in the last argument of `window.sensorium.render`).

const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

/** The CRC-32 of a string's UTF-8 bytes, as an unsigned number (the same as Python's `zlib.crc32`). */
export function crc32(text) {
  let c = 0xFFFFFFFF;
  for (const byte of new TextEncoder().encode(text)) c = CRC_TABLE[(c ^ byte) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

/** A whole number from 0 up to 2**31 - 1, worked out from the effect's place in the profile and its name. */
export function defaultSeed(position, name) {
  let h = (crc32(name) ^ Math.imul(position + 1, 0x9E3779B1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7FEB352D) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846CA68B) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h & 0x7FFFFFFF;
}

/**
 * The seed of an effect in one version of a render. Version 0 is the first version and gives `defaultSeed` exactly.
 * Any other version mixes its number into the same two things, so that two versions give unrelated seeds to one
 * effect and one version gives unrelated seeds to two effects. A whole number from 0 up to 2**31 - 1.
 */
export function versionSeed(version, position, name) {
  const base = defaultSeed(position, name);
  if (!version) return base;
  let h = (base ^ Math.imul(version >>> 0, 0x85EBCA6B)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297A2D39) >>> 0;
  h = (h ^ (h >>> 15)) >>> 0;
  return h & 0x7FFFFFFF;
}
