// A picture the visitor chose, as a clip made of that one picture (WB-66), so that what moves with time in a profile (breathing,
// drifting, a walk) shows over a photo too. The page uses it as it uses `Clip` (lib/video.js) and `TestClip` (lib/test-clip.js).

const FPS = 24; // frames a second, as the test video's

/** A copy of `image` (an ImageData) at `width` by `height`, made smaller by the browser's own scaling at its best quality. */
function shrunk(image, width, height) {
  const whole = document.createElement('canvas');
  whole.width = image.width;
  whole.height = image.height;
  whole.getContext('2d', { colorSpace: 'srgb' }).putImageData(image, 0, 0);
  const small = document.createElement('canvas');
  small.width = width;
  small.height = height;
  const context = small.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true });
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(whole, 0, 0, width, height);
  whole.width = 0; // its memory goes now and not when the browser next collects: a phone's photo is 48 MB
  return context.getImageData(0, 0, width, height, { colorSpace: 'srgb' });
}

/**
 * The clip. `still` tells it from a video: it has no length (`duration` 0), no sound and no end, and its time runs on without a
 * loop, so that no effect meets a seam. Its clock is the test video's: the frame on show is a whole frame, 24 a second, and its
 * index changes only in the animation-frame step inside `watch` and in `seek`. A frame the page is too slow for is skipped.
 */
export class StillClip {
  /** `image` is the photo's raw pixels (`decodePicture`), which the clip takes over; `file` is the file they came from. */
  constructor(image, file = null) {
    for (let i = 3; i < image.data.length; i += 4) image.data[i] = 255; // alpha is ignored, as in a video's frame
    this.photo = image; // the whole photo, which "Save picture" draws from
    this.file = file; // read again when the camera that took its place is stopped
    this.still = true;
    this.duration = 0;
    this.width = image.width;
    this.height = image.height;
    this.saveHeight = 0; // the largest height the Save panel offers, once the device could not draw it larger; 0 for its own
    this.sharpens = true; // false once the device could not draw it larger while it stood paused (`sharpen` of app.js)
    this.events = new EventTarget();
    this.shown = 0; // the index of the frame on show
    this.fresh = true; // it has been neither played nor moved: the page then draws it as one picture alone
    this.playing = false;
    this.start = 0; // the index when the clock was last taken
    this.began = 0; // performance.now() then
    this.counted = 0; // the frames shown before the clock was last taken, which a seek does not change
    this.seeks = 0; // how many seeks there have been, so that `watch` calls back for a seek to the frame on show
    this.disposed = false;
    this.kept = null; // the photo at the size it is drawn at, once a frame has asked for it
    this.limit(0);
  }

  get time() { return this.shown / FPS; }
  get frameTime() { return this.shown / FPS; }
  get paused() { return !this.playing; }

  /** Its size within `longSide` pixels on the longer side, 0 for its own size. */
  sizeWithin(longSide) {
    const scale = longSide > 0 ? Math.min(1, longSide / Math.max(this.width, this.height)) : 1;
    return { width: Math.max(1, Math.round(this.width * scale)), height: Math.max(1, Math.round(this.height * scale)) };
  }

  /** Caps the size it is drawn at, as `Clip.limit` does: `longSide` pixels on the longer side, 0 for its own size. */
  limit(longSide) {
    const { width, height } = this.sizeWithin(longSide);
    if (width === this.drawWidth && height === this.drawHeight) return;
    this.drawWidth = width;
    this.drawHeight = height;
    this.kept = null;
  }

  /** The photo at `width` by `height`: itself at its own size, which a caller must not change, or a smaller copy. */
  at(width, height) {
    return width === this.width && height === this.height ? this.photo : shrunk(this.photo, width, height);
  }

  /**
   * The frame on show, at the size it is drawn at. Every frame is the same picture, so it is made smaller once for each size and
   * the same ImageData is given each time: a caller must not change it.
   */
  grab() {
    this.kept ??= this.at(this.drawWidth, this.drawHeight);
    return this.kept;
  }

  /** Takes the clock again from the frame on show. */
  takeClock() {
    this.start = this.shown;
    this.began = performance.now();
  }

  /** Starts the clock from the frame on show. */
  async play() {
    if (this.disposed || this.playing) return;
    this.playing = true;
    this.fresh = false;
    this.takeClock();
    this.events.dispatchEvent(new Event('play'));
  }

  /** Stops the clock: the frame on show stays. */
  pause() {
    if (!this.playing) return;
    this.counted += this.shown - this.start;
    this.playing = false;
    this.events.dispatchEvent(new Event('pause'));
  }

  /** Moves to the frame at `seconds`, not below 0 and with no top, and resolves once `seeked` has been fired. */
  seek(seconds) {
    if (this.disposed) return Promise.resolve();
    if (this.playing) this.counted += this.shown - this.start;
    this.shown = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds * FPS + 1e-9)) : 0;
    this.seeks += 1;
    this.fresh = false;
    this.takeClock();
    return new Promise((resolve) => {
      setTimeout(() => {
        if (!this.disposed) this.events.dispatchEvent(new Event('seeked'));
        resolve();
      }, 0);
    });
  }

  /**
   * Calls `callback(count)` on an animation frame in which the frame on show has changed, once, for the newest frame, until
   * `stop()`. `count` is how many frames the clock has shown by then, the skipped ones among them, as a video's
   * `presentedFrames`, so that Auto (lib/keepup.js) counts 24 a second. A callback that throws does not end the calls.
   */
  watch(callback) {
    let live = true;
    let called = null; // the index last called for
    let seen = this.seeks;
    const step = () => {
      if (!live || this.disposed) return;
      try {
        if (this.playing) this.shown = this.start + Math.floor(((performance.now() - this.began) / 1000) * FPS);
        if (this.shown !== called || this.seeks !== seen) {
          called = this.shown;
          seen = this.seeks;
          callback(this.counted + (this.playing ? this.shown - this.start : 0));
        }
      } finally {
        if (live && !this.disposed) requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
    return () => { live = false; };
  }

  /** Stops the clip and lets go of the photo. */
  dispose() {
    if (this.disposed) return;
    this.playing = false;
    this.disposed = true;
    this.kept = null;
    this.photo = null;
  }
}
