// Helpers for the tests and measurements of render-first play (WB-29): a clip made in the test browser at an exact frame
// rate and any size, frame by frame on a 2D canvas, encoded as VP8 by WebCodecs and written with the page's own WebM writer
// (lib/webm.js), and the waits and reads of the page's render pass. No clip is committed.

/**
 * A WebM clip of `width` by `height`, `seconds` long at `fps` frames a second: a square moves across a ground and the ground's
 * shade steps with each frame, so that every frame differs from its neighbours. `page` must be on the site, so that it can
 * load lib/webm.js. Returns the file's bytes.
 */
export async function encodedClip(page, { width = 160, height = 90, seconds = 3, fps = 24 } = {}) {
  const base64 = await page.evaluate(async ({ width, height, seconds, fps }) => {
    const { WebmWriter, chunkBytes } = await import('./lib/webm.js');
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d');
    const chunks = [];
    let failure = null;
    const encoder = new VideoEncoder({
      output: (chunk) => { chunks.push([chunkBytes(chunk), chunk.timestamp, chunk.type === 'key']); },
      error: (error) => { failure = error; },
    });
    encoder.configure({ codec: 'vp8', width, height, bitrate: Math.min(20e6, width * height * fps * 0.3), framerate: fps });
    const frames = Math.round(seconds * fps);
    const side = Math.round(height / 3);
    for (let i = 0; i < frames; i++) {
      const shade = 90 + ((i * 7) % 60);
      context.fillStyle = `rgb(${shade}, ${shade - 20}, ${shade - 50})`;
      context.fillRect(0, 0, width, height);
      context.fillStyle = '#3a78c8';
      context.fillRect(0, 0, width, Math.round(height * 0.4));
      context.fillStyle = '#d8a030';
      context.fillRect(Math.round((i / frames) * (width - side)), Math.round(height * 0.5), side, side);
      const frame = new VideoFrame(canvas, { timestamp: Math.round((i / fps) * 1e6) });
      encoder.encode(frame, { keyFrame: i % (2 * fps) === 0 });
      frame.close();
      while (encoder.encodeQueueSize > 4) await new Promise((resolve) => encoder.addEventListener('dequeue', resolve, { once: true }));
    }
    await encoder.flush();
    encoder.close();
    if (failure) throw failure;
    const writer = new WebmWriter({ video: { codec: 'V_VP8', width, height, fps }, audio: null });
    for (const [data, time, key] of chunks) writer.addVideo(data, time, key);
    const bytes = new Uint8Array(await writer.finish(frames / fps).arrayBuffer());
    let out = '';
    for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(out);
  }, { width, height, seconds, fps });
  return Buffer.from(base64, 'base64');
}

/** The number of render passes the page has run since it loaded (`data-passes` on `#stage`, the test hook). */
export const passes = (page) => page.evaluate(() => Number(document.getElementById('stage').dataset.passes || 0));

/** What the page shows in the picture's place: 'rendered' (the rendered video) or 'live' (the canvas). */
export const view = (page) => page.evaluate(() => document.getElementById('stage').dataset.view || 'live');

/**
 * Presses Play and waits until the render pass has ended: the rendered video plays, or the page has said why it does not.
 * Returns { view, playing, state, words } (`state` is the render bar's `data-state`).
 */
export async function playAndWait(page, timeout = 180000) {
  await page.locator('#play').click();
  await page.waitForFunction(() => {
    const stage = document.getElementById('stage');
    const bar = document.getElementById('render-bar');
    return (stage.dataset.view === 'rendered' && !document.getElementById('rendered').paused) || (bar.dataset.state && bar.dataset.state !== 'rendering');
  }, null, { timeout });
  return page.evaluate(() => ({
    view: document.getElementById('stage').dataset.view,
    playing: !document.getElementById('rendered').paused,
    state: document.getElementById('render-bar').dataset.state,
    words: document.getElementById('render-words').textContent,
  }));
}

/**
 * The frames the rendered <video> presents over `ms` milliseconds of the page's clock, counted with
 * `requestVideoFrameCallback`: { frames, seconds, rate }.
 */
export function presentedRate(page, ms = 2000) {
  return page.evaluate((ms) => new Promise((resolve) => {
    const video = document.getElementById('rendered');
    let first = null;
    let last = null;
    const step = (now, meta) => {
      if (first === null) first = { now, presented: meta.presentedFrames };
      last = { now, presented: meta.presentedFrames };
      if (now - first.now < ms) video.requestVideoFrameCallback(step);
      else resolve({ frames: last.presented - first.presented, seconds: (last.now - first.now) / 1000, rate: (last.presented - first.presented) / ((last.now - first.now) / 1000) });
    };
    video.requestVideoFrameCallback(step);
  }), ms);
}
