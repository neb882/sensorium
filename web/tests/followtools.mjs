// The moving windows of the follow's tests (FX-45): docs/images/forest.png, 640 by 360, made 1920 by 1080 in the page's
// canvas, and windows of 960 by 540 cut out of it there. A window that moves by (a, b) a frame moves the scene by (-a, -b).
// FX-72 adds a window that turns and zooms (`turnedAt`): the window at (480, 270), the middle of the larger picture, with
// the scene turned, zoomed and shifted about the window's middle, drawn from the larger picture so that no corner is empty
// for a turn of up to 30 degrees, a zoom of 1 or more and a shift of up to 200 pixels.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './support.mjs';

export const FOREST = path.join(ROOT, 'docs', 'images', 'forest.png');

/** Puts `window.forestWindows.windowAt(x, y, { block, noise, seed })` in the page: the ImageData of the window at (x, y),
 *  with a block of the forest at `block` ([x, y]) over its left third, and a seeded noise of up to `noise` levels. And
 *  `window.forestWindows.turnedAt({ turn, zoom, x, y })` (FX-72): the window at (480, 270) with a point of its scene at p
 *  drawn at c + zoom * R(turn) * (p - c) + (x, y), c the window's middle (480, 270), the turn in radians clockwise on the
 *  screen. `file` is the picture (640 by 360) made 1920 by 1080; the forest where it is left out. */
export function installForest(page, file = FOREST) {
  const b64 = fs.readFileSync(file).toString('base64');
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
    const turned = document.createElement('canvas');
    turned.width = W;
    turned.height = H;
    const drawn = turned.getContext('2d', { willReadFrequently: true });
    drawn.imageSmoothingEnabled = true;
    drawn.imageSmoothingQuality = 'high';
    const turnedAt = ({ turn = 0, zoom = 1, x = 0, y = 0 } = {}) => {
      const a = zoom * Math.cos(turn);
      const b = zoom * Math.sin(turn);
      // A point B of the larger picture is at B - o in the window's own scene, o its corner, and is drawn at
      // c + [a -b; b a] (B - o - c) + (x, y).
      const ox = 480 + W / 2;
      const oy = 270 + H / 2;
      drawn.setTransform(1, 0, 0, 1, 0, 0);
      drawn.clearRect(0, 0, W, H);
      drawn.setTransform(a, b, -b, a, W / 2 + x - (a * ox - b * oy), H / 2 + y - (b * ox + a * oy));
      drawn.drawImage(canvas, 0, 0);
      drawn.setTransform(1, 0, 0, 1, 0, 0);
      return drawn.getImageData(0, 0, W, H);
    };
    window.forestWindows = { windowAt, turnedAt, W, H };
  }, b64);
}
