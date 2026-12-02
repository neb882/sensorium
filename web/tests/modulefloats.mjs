// Runs one effect module, named by the path the page can import it from, on a picture of 32-bit floats and returns
// the output as floats. As `runEffectOnFloats` (floattools.mjs) does, but takes the module's own path, so that the
// module as it was (web/tests/stepped-copies-before.mjs) can be run beside the module as it is. Each call makes a
// canvas, a context and a graphics layer of its own: `gpu.program` caches a program by its key, and both modules
// use the key 'stepped-copies', so two modules must not share a context.

/** The path, from the page's root, of the module as it is, and of the module as it was before WB-14. */
export const MODULE_NOW = './effects/stepped-copies.js';
export const MODULE_BEFORE = './tests/stepped-copies-before.mjs';

/**
 * `floats` is the picture's RGBA as numbers from 0 to 1 (a Float32Array of width * height * 4). `values` are the
 * effect's parameters. Returns a Float32Array of the same shape.
 */
export async function runModuleOnFloats(page, modulePath, width, height, floats, values) {
  const out = await page.evaluate(async (args) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { default: module } = await import(args.modulePath);
    const gpu = createGpu(document.createElement('canvas'));
    const effect = module.create(gpu, { width: args.width, height: args.height, seed: 1 });
    const input = gpu.acquire(args.width, args.height, 'rgba32f');
    const output = gpu.acquire(args.width, args.height, 'rgba32f');
    const { gl } = gpu;
    gl.bindTexture(gl.TEXTURE_2D, input.handle);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, args.width, args.height, gl.RGBA, gl.FLOAT, new Float32Array(args.floats));
    effect.apply({ input, output, values: args.values, info: { index: 0, seconds: 0, repeat: false }, width: args.width, height: args.height });
    const result = gpu.readFloats(output);
    effect.dispose();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return Array.from(result);
  }, { modulePath, width, height, floats: Array.from(floats), values });
  return new Float32Array(out);
}
