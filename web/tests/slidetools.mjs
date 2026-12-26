// A photograph moved under an effect, as a camera that pans, rolls or comes nearer gives it: what the effect draws has to go with it. A
// plain wall, which the other tests of sticking to the scene move, has no grain, and an effect that reads the grain can swing on a
// photograph alone.
import { versionSeed } from '../lib/seed.js';

/** The moves, by frame: where the scene is, as `info.moved` says it. A pan of [2, 1] pixels, a roll of 0.23 degrees, 0.3 percent nearer. */
export const MOVES = {
  slide: { x: 2, y: 1, turn: 0, zoom: 1 },
  roll: { x: 0, y: 0, turn: 0.004, zoom: 1 },
  zoom: { x: 0, y: 0, turn: 0, zoom: 1.003 },
};

/** The seeds the page gives an effect in versions 0 to 5, from its place in the draft's list, and two more. */
export const seedsOf = (place, name) => [...[0, 1, 2, 3, 4, 5].map((version) => versionSeed(version, place, name)), 7, 1];

/**
 * Puts `window.movedPhotograph(gpu, picture, width, height)` into the page: a function from a move to a texture with the picture
 * so moved. It is read from a copy of twice the size by four readings a pixel. [A canvas's own scaled drawing differs by turns from one
 * small step of a zoom to the next, by more than the effect does.] Its `letGo` gives the textures back.
 */
export function installMoves(page) {
  return page.evaluate(() => {
    window.movedPhotograph = async (gpu, picture, width, height) => {
      const image = new Image();
      image.src = `./${picture}`;
      await image.decode();
      const scale = 2 * Math.max((width + 160) / image.width, (height + 120) / image.height);
      const [w, h] = [Math.ceil(image.width * scale), Math.ceil(image.height * scale)];
      const context = new OffscreenCanvas(w, h).getContext('2d');
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, 0, 0, w, h);
      const [flat, big, target] = [gpu.acquire(w, h, 'rgba8'), gpu.acquire(w, h, 'rgba16f'), gpu.acquire(width, height, 'rgba8')];
      gpu.upload(flat, w, h, new Uint8Array(context.getImageData(0, 0, w, h).data.buffer));
      gpu.pass({ program: gpu.program('made-for-a-test/copy', 'uniform sampler2D uImage; out vec4 outColour; void main() { outColour = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0); }'), inputs: { uImage: flat }, target: big });
      const program = gpu.program('made-for-a-test/move', `uniform sampler2D uImage; uniform vec2 uSize; uniform vec2 uMoved; uniform vec2 uInverse; out vec4 outColour;
void main() {
  outColour = vec4(0.0);
  for (int k = 0; k < 4; k++) {
    vec2 d = gl_FragCoord.xy + vec2(k % 2, k / 2) * 0.5 - 0.25 - 0.5 * uSize - uMoved;
    d = 2.0 * vec2(uInverse.x * d.x + uInverse.y * d.y, -uInverse.y * d.x + uInverse.x * d.y);
    outColour += 0.25 * texture(uImage, 0.5 + d / vec2(textureSize(uImage, 0)));
  }
}`);
      const at = ({ x, y, turn, zoom }) => {
        // The picture stands a little off the middle, so that a pan stays on it.
        gpu.pass({ program, inputs: { uImage: big }, uniforms: { uSize: [width, height], uMoved: [x - 24, y - 12], uInverse: [Math.cos(turn) / zoom, Math.sin(turn) / zoom] }, target });
        return target;
      };
      at.letGo = () => { for (const texture of [flat, big, target]) gpu.release(texture); };
      return at;
    };
    // The mean change of each block of 20 by 20 of `now` against `before` at the same place in the scene, by where each says the scene was; blocks that were not all in the frame are left out.
    window.changedBlocks = (now, before, moved, last, width, height) => {
      const out = [];
      const [c, s] = [Math.cos(moved.turn - last.turn), Math.sin(moved.turn - last.turn)].map((v) => (v * last.zoom) / moved.zoom);
      for (let y = 0; y + 20 <= height; y += 20) for (let x = 0; x + 20 <= width; x += 20) {
        let sum = 0, inside = true;
        for (let v = y; v < y + 20 && inside; v++) for (let u = x; u < x + 20; u++) {
          // Where this place of the scene was a frame ago.
          const [dx, dy] = [u + 0.5 - width / 2 - moved.x, v + 0.5 - height / 2 - moved.y];
          const px = width / 2 + last.x + c * dx + s * dy - 0.5, py = height / 2 + last.y - s * dx + c * dy - 0.5;
          const i = Math.floor(px + 1e-6), j = Math.floor(py + 1e-6);
          if (i < 0 || j < 0 || i > width - 2 || j > height - 2) { inside = false; break; }
          const f = Math.max(0, px - i), g = Math.max(0, py - j), a = (v * width + u) * 4, b = (j * width + i) * 4, d = b + 4 * width;
          for (let q = 0; q < 3; q++) sum += Math.abs(now[a + q] - ((before[b + q] * (1 - f) + before[b + 4 + q] * f) * (1 - g) + (before[d + q] * (1 - f) + before[d + 4 + q] * f) * g));
        }
        if (!inside) continue;
        out.push(sum / 1200);
      }
      return out;
    };
    window.moveAt = (step, k) => ({ x: step.x * k, y: step.y * k, turn: step.turn * k, zoom: step.zoom ** k });
  });
}

/**
 * Moves `picture` (a path in web/) by `move` a frame for `frames` frames, with `info.moved` saying so and the time held, and compares each
 * frame of `effect` with the one before at the same place in the scene. Gives { share, most }: the share of the blocks of 20 by 20
 * whose mean change is over 10 levels, and the largest mean change. `installMoves` first.
 */
export function slide(page, { effect, values, picture, move = MOVES.slide, seed = 7, shared = 0, frames = 24, width = 640, height = 360 }) {
  return page.evaluate(async ({ effect, values, picture, move, seed, shared, frames, width, height }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import(`./effects/${effect}.js`)).default;
    // One card for every slide of a page. [A new one makes every shader anew: a quarter of the time of 54 slides.]
    const gpu = (window.slideCard ??= createGpu(document.createElement('canvas')));
    const at = await window.movedPhotograph(gpu, picture, width, height);
    const output = gpu.acquire(width, height, 'rgba8');
    const instance = module.create(gpu, { width, height, seed, shared });
    let before = null, over = 0, all = 0, most = 0;
    for (let k = 0; k <= frames; k++) {
      const [moved, last] = [window.moveAt(move, k), window.moveAt(move, k - 1)];
      instance.apply({ input: at(moved), output, values, info: { seconds: 14, moved: { ...moved, speed: 0 } }, width, height });
      const now = gpu.readback(output).slice();
      if (before) for (const change of window.changedBlocks(now, before, moved, last, width, height)) { all++; if (change > 10) over++; most = Math.max(most, change); }
      before = now;
    }
    instance.dispose();
    at.letGo();
    gpu.release(output);
    gpu.trim();
    return { share: over / all, most };
  }, { effect, values, picture, move, seed, shared, frames, width, height });
}
