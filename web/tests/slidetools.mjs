// A photograph slid under an effect, as a camera that pans gives it: what the effect draws has to go with it. A plain wall, which the
// other tests of sticking to the scene move, has no grain, and an effect that reads the grain can swing on a photograph alone.

/**
 * Slides `picture` (a path in web/) by [2, 1] pixels a frame for `frames` frames, whole pixels, so that it is never resampled, with
 * `info.moved` saying so and the time held, and compares each frame of `effect` with the one before at the same place in the
 * scene. Gives { share, most }: the share of the blocks of 20 by 20 whose mean change is over 10 levels, and the largest mean change.
 */
export function slide(page, { effect, values, picture, seed = 7, frames = 24, width = 640, height = 360 }) {
  return page.evaluate(async ({ effect, values, picture, seed, frames, width, height }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import(`./effects/${effect}.js`)).default;
    const image = new Image();
    image.src = `./${picture}`;
    await image.decode();
    const context = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
    context.imageSmoothingQuality = 'high';
    const scale = Math.max((width + 100) / image.width, (height + 60) / image.height);
    const gpu = createGpu(document.createElement('canvas'));
    const [source, output] = [gpu.acquire(width, height, 'rgba8'), gpu.acquire(width, height, 'rgba8')];
    const instance = module.create(gpu, { width, height, seed });
    let before = null, over = 0, all = 0, most = 0;
    for (let k = 0; k <= frames; k++) {
      context.drawImage(image, 2 * k - 80, k - 40, image.width * scale, image.height * scale);
      gpu.upload(source, width, height, new Uint8Array(context.getImageData(0, 0, width, height).data.buffer));
      instance.apply({ input: source, output, values, info: { seconds: 14, moved: { x: 2 * k, y: k, turn: 0, zoom: 1, speed: 0 } }, width, height });
      const now = gpu.readback(output).slice();
      for (let y = 1; before && y + 20 <= height; y += 20) for (let x = 2; x + 20 <= width; x += 20) {
        let sum = 0;
        for (let v = y; v < y + 20; v++) for (let u = x; u < x + 20; u++) {
          const [a, b] = [(v * width + u) * 4, ((v - 1) * width + u - 2) * 4];
          for (let c = 0; c < 3; c++) sum += Math.abs(now[a + c] - before[b + c]);
        }
        all++;
        if (sum / 1200 > 10) over++;
        most = Math.max(most, sum / 1200);
      }
      before = now;
    }
    instance.dispose();
    return { share: over / all, most };
  }, { effect, values, picture, seed, frames, width, height });
}
