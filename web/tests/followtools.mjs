// The moving windows of the follow's tests (FX-45): docs/images/forest.png, 640 by 360, made 1920 by 1080 in the page's
// canvas, and windows of 960 by 540 cut out of it there. A window that moves by (a, b) a frame moves the scene by (-a, -b).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './support.mjs';

export const FOREST = path.join(ROOT, 'docs', 'images', 'forest.png');

/** Puts `window.forestWindows.windowAt(x, y, { block, noise, seed })` in the page: the ImageData of the window at (x, y),
 *  with a block of the forest at `block` ([x, y]) over its left third, and a seeded noise of up to `noise` levels. */
export function installForest(page) {
  const b64 = fs.readFileSync(FOREST).toString('base64');
  return page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    canvas.width = 1920;
    canvas.height = 1080;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, 1920, 1080);
    const W = 960;
    const H = 540;
    const windowAt = (x, y, { block = null, noise = 0, seed = 1 } = {}) => {
      const image = context.getImageData(x, y, W, H);
      if (block) {
        const over = context.getImageData(block[0], block[1], W / 3, H);
        for (let row = 0; row < H; row++) image.data.set(over.data.subarray(row * (W / 3) * 4, (row + 1) * (W / 3) * 4), row * W * 4);
      }
      if (noise) {
        let s = seed >>> 0;
        for (let i = 0; i < image.data.length; i += 4) {
          s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
          const n = Math.round(((s / 2 ** 32) * 2 - 1) * noise);
          image.data[i] += n;
          image.data[i + 1] += n;
          image.data[i + 2] += n;
        }
      }
      return image;
    };
    window.forestWindows = { windowAt, W, H };
  }, b64);
}
