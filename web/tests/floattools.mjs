// Runs one effect module on a picture of 32-bit floats and returns its output as floats, before anything is
// rounded to 8 bits or to 16-bit floats. A step of an effect that exists only to keep the last rounding of a
// conversion from showing (a hold between input pixels, a pixel the flow does not reach keeping its own number)
// cannot be seen in an 8-bit picture, where the rounding hides it; here it is bit for bit.
import path from 'node:path';
import { uv, readPng } from './support.mjs';

/**
 * `floats` is the picture's RGBA as numbers from 0 to 1 (a Float32Array of width * height * 4, the first row
 * being the top). `values` are the effect's parameters. Returns a Float32Array of the same shape.
 */
export async function runEffectOnFloats(page, effectName, width, height, floats, values, { seed = 1, seconds = 0 } = {}) {
  return page.evaluate(async (args) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { default: modules } = await import('./effects/index.js');
    const gpu = createGpu(document.createElement('canvas'));
    const module = modules.find((m) => m.name === args.effectName);
    const effect = module.create(gpu, { width: args.width, height: args.height, seed: args.seed });
    const input = gpu.acquire(args.width, args.height, 'rgba32f');
    const output = gpu.acquire(args.width, args.height, 'rgba32f');
    const { gl } = gpu;
    gl.bindTexture(gl.TEXTURE_2D, input.handle);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, args.width, args.height, gl.RGBA, gl.FLOAT, new Float32Array(args.floats));
    effect.apply({ input, output, values: args.values, info: { index: 0, seconds: args.seconds, repeat: false }, width: args.width, height: args.height });
    const out = gpu.readFloats(output);
    effect.dispose();
    return Array.from(out);
  }, { effectName, width, height, floats: Array.from(floats), values, seed, seconds }).then((out) => new Float32Array(out));
}

/** A picture of pseudo-random floats, kept to 32-bit floats, from `lowest` up to `highest` in each channel, alpha 1. */
export function randomFloats(width, height, seed = 1, lowest = 0, highest = 1) {
  const out = new Float32Array(width * height * 4);
  let h = seed >>> 0;
  for (let i = 0; i < out.length; i++) {
    if (i % 4 === 3) { out[i] = 1; continue; }
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    out[i] = Math.fround(lowest + (highest - lowest) * (h / 4294967296));
  }
  return out;
}

/** A picture of one colour in floats. */
export function flatFloats(width, height, colour) {
  const out = new Float32Array(width * height * 4);
  for (let i = 0; i < width * height; i++) out.set([...colour.map(Math.fround), 1], i * 4);
  return out;
}

/** A picture file enlarged to width by height (bicubic, by Pillow), read as raw RGB: a smooth picture at a large size. */
export function enlargedPicture(folder, sourceFile, width, height, name) {
  const file = path.join(folder, `${name}.png`);
  uv(['python', '-c', `from PIL import Image; Image.open(${JSON.stringify(sourceFile)}).convert("RGB").resize((${width}, ${height}), Image.BICUBIC).save(${JSON.stringify(file)})`]);
  return { file, ...readPng(file) };
}
