// A video the visitor chose, as the page plays it: one <video> element on an object address made for the file,
// read one frame at a time through the browser's own decoding and colour handling. Nothing is uploaded: the
// address names bytes that are already on the device. The sound is the video's own and plays as it is. It loops (WB-53).

export const CANNOT_PLAY = 'This browser could not play this video. Try an MP4 with H.264, or a WebM.';

export class CannotPlay extends Error {
  constructor() {
    super(CANNOT_PLAY);
    this.name = 'CannotPlay';
  }
}

/**
 * Whether a frame of the time `at`, told of after a jump, is from before it: `from` is the time of the last frame told of as the jump began, and
 * `target` the time moved to. It is one while it is nearer to `from`. It is none within a tenth of a second of the target, so that a slow drag is
 * drawn as it goes, and none unless it is later than `from`: a late frame from before the jump is newer than the last one told of, and a video goes
 * back only by a move, or by its loop after a move to its end. So a drag over a frame that stands for seconds has that frame refused at its first
 * step at most. A frame refused wrongly is drawn 300 ms after the move has finished.
 */
export function fromBefore(at, { from, target }) {
  return at > from && Math.abs(at - target) > 0.1 && Math.abs(at - from) < Math.abs(at - target);
}

const WAIT = 20000; // a file that neither loads nor fails in this long is taken as one that cannot be played

/** Resolves on the first of `good` events, rejects on `error`, and rejects after `ms`. */
function wait(target, good, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => done(() => reject(new Error('timeout'))), ms);
    const done = (finish) => {
      clearTimeout(timer);
      target.removeEventListener(good, onGood);
      target.removeEventListener('error', onError);
      finish();
    };
    const onGood = () => done(resolve);
    const onError = () => done(() => reject(new Error('error')));
    target.addEventListener(good, onGood);
    target.addEventListener('error', onError);
  });
}

/**
 * Waits until the video can be drawn, which is not the moment 'seeked' fires: on a video that is already at the
 * time it is moved to, a draw just after 'seeked' can still give transparent pixels, which the page would show as
 * black. Gives up quietly after `ms` and lets the caller draw what is there.
 */
async function frameReady(video, ms = 3000) {
  const probe = document.createElement('canvas');
  probe.width = 1;
  probe.height = 1;
  const context = probe.getContext('2d', { willReadFrequently: true });
  const until = performance.now() + ms;
  while (performance.now() < until) {
    context.clearRect(0, 0, 1, 1);
    context.drawImage(video, 0, 0, 1, 1);
    if (context.getImageData(0, 0, 1, 1).data[3] !== 0) return;
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
}

/** Moves to `seconds` and waits for the frame there. Gives up quietly after `ms`: the frame may simply not come. */
async function seek(video, seconds, ms = 3000) {
  const arrived = wait(video, 'seeked', ms);
  video.currentTime = seconds;
  try { await arrived; } catch { /* a slow decoder: the caller draws what is there */ }
}

export class Clip {
  constructor(video, url, file = null) {
    this.video = video;
    this.file = file; // the chosen file itself, which saving a video reads again (lib/save-video.js)
    this.events = video; // where `play`, `pause`, `seeked` and `ended` are fired: for a video, the element itself
    this.url = url;
    this.width = video.videoWidth; // the video's own size, which saving a video draws at
    this.height = video.videoHeight;
    // The video is read through one 2D canvas, in the sRGB space, as a picture is, at the size it is drawn at (`limit`).
    this.reader = document.createElement('canvas');
    this.context = this.reader.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true });
    this.limit(0);
    this.disposed = false;
    this.presented = null; // the mediaTime of the newest frame the browser has presented, once it has said
  }

  get duration() { return Number.isFinite(this.video.duration) ? this.video.duration : 0; }
  get time() { return this.video.currentTime; }
  get paused() { return this.video.paused; }

  /**
   * Caps the size the frames are drawn at (WB-29): `longSide` pixels on the longer side, the other in proportion, rounded;
   * 0, or a cap the video is within, draws it at its own size. The browser's own scaling makes the smaller frame.
   */
  limit(longSide) {
    const scale = longSide > 0 ? Math.min(1, longSide / Math.max(this.width, this.height)) : 1;
    this.drawWidth = Math.max(1, Math.round(this.width * scale));
    this.drawHeight = Math.max(1, Math.round(this.height * scale));
    this.reader.width = this.drawWidth;
    this.reader.height = this.drawHeight;
  }

  /** The frame on show now, at the size it is drawn at, as an ImageData, with every alpha 255. */
  grab() {
    this.context.drawImage(this.video, 0, 0, this.drawWidth, this.drawHeight);
    return this.context.getImageData(0, 0, this.drawWidth, this.drawHeight, { colorSpace: 'srgb' });
  }

  /** Starts the video, from its start if it had ended. Resolves once it is playing or the browser refused to. */
  async play() {
    try { await this.video.play(); } catch { /* refused by the browser: it stays paused */ }
  }

  pause() { this.video.pause(); }

  /** Moves to `seconds` and resolves when the frame there is ready. */
  seek(seconds) { return seek(this.video, Math.min(Math.max(seconds, 0), this.duration || seconds)); }

  /**
   * The time of the frame on show: the `mediaTime` of the newest frame the browser presented, or, before it has
   * presented one or where the browser cannot say, the video's own time. The video's own time can lie behind or
   * ahead of the frame on show, so a frame is never labelled with it once the browser has said better. A video paused at
   * its end (it loops, WB-53, so it is never `ended`: a visitor paused it and dragged it there) is labelled with its length,
   * as the end of the course is, and not with the last frame presented, which is up to a frame short.
   */
  get frameTime() {
    const video = this.video;
    if (video.paused && this.duration > 0 && video.currentTime >= this.duration) return this.duration;
    return this.presented ?? video.currentTime;
  }

  /**
   * Calls `callback()` for each new frame the browser shows, whether the video plays or has been moved, until
   * `stop()`. Before each call `frameTime` is that frame's own time. Where the browser has
   * `requestVideoFrameCallback` it is called for each frame the video presents; elsewhere it is called on each
   * animation frame in which the video's time has moved. If a callback takes longer than a frame, the frames
   * that came in the meantime are not called for: the next call is for the newest one, so no queue builds up.
   * A callback that throws does not end the calls: the next frame is asked for all the same. The callback is passed the
   * count of frames the video has presented (`presentedFrames`), or null where the browser cannot say (WB-51).
   */
  watch(callback) {
    let live = true;
    const video = this.video;
    if ('requestVideoFrameCallback' in video) {
      const step = (now, meta) => {
        if (!live) return;
        this.presented = meta.mediaTime;
        try {
          callback(meta.presentedFrames ?? null);
        } finally {
          if (live) video.requestVideoFrameCallback(step);
        }
      };
      video.requestVideoFrameCallback(step);
    } else {
      let seen = video.currentTime;
      const step = () => {
        if (!live) return;
        try {
          if (video.currentTime !== seen) {
            seen = video.currentTime;
            this.presented = seen;
            callback(null);
          }
        } finally {
          if (live) requestAnimationFrame(step);
        }
      };
      requestAnimationFrame(step);
    }
    return () => { live = false; };
  }

  /** Stops the video and gives its object address back. */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
    URL.revokeObjectURL(this.url);
  }
}

/** Makes a clip of a chosen file with its first frame ready, or throws CannotPlay and leaves no address behind. */
export async function openVideo(blob) {
  const url = URL.createObjectURL(blob);
  const video = document.createElement('video');
  video.preload = 'auto';
  video.playsInline = true;
  try {
    const loaded = wait(video, 'loadeddata', WAIT);
    video.src = url;
    await loaded;
    if (!video.videoWidth || !video.videoHeight) throw new Error('no picture');
    // A recorded WebM often reports an endless duration until its end has been visited.
    if (!Number.isFinite(video.duration)) await seek(video, 1e9, 2000);
    await seek(video, 0); // before the first seek, drawing the video gives empty pixels
    await frameReady(video);
    // It plays round, as the test video does, until the visitor pauses it (WB-53). Set after the seeks above: with it on, the
    // seek to the end would wrap to the start.
    video.loop = true;
  } catch {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
    throw new CannotPlay();
  }
  return new Clip(video, url, blob);
}

/** A time as m:ss. */
export function clock(seconds) {
  const whole = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
