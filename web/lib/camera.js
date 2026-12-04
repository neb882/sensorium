// The camera as the input (WB-33): the live picture of the device's camera, drawn as a video is drawn. Only the picture is
// asked for, never the microphone: the page's changed sound would come out of the speakers and back into it. What the camera
// sees goes into a <video> element on this device, is read one frame at a time as a chosen video is, and is never sent
// anywhere: the page has no address to send it to (its Content-Security-Policy allows only its own files).
import { Clip } from './video.js';

export const CAMERA_WAIT = 20000; // a camera that gives no frame in this long is taken as missing

/** The line the page shows when the camera cannot be used, by the reason the browser gave. Nothing else on the page changes. */
export function cameraWords(error) {
  const name = error?.name ?? '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'The camera was not allowed, so the picture is as it was.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'NoCamera') return 'No camera was found, so the picture is as it was.';
  if (name === 'NotReadableError' || name === 'AbortError') return 'The camera could not be started (another program may be using it), so the picture is as it was.';
  return 'The camera could not be started, so the picture is as it was.';
}

/**
 * A camera, with what the page uses of `Clip` (lib/video.js). It is always playing and has no length: `duration` is 0,
 * `play()`, `pause()` and `seek()` do nothing. `frameTime` is the seconds since the camera started, read when the browser
 * presents each frame, so that the time only rises and the come-up is timed from the start. `live` is true.
 */
export class CameraClip extends Clip {
  constructor(video, stream) {
    super(video, null, null);
    this.stream = stream;
    this.live = true;
    this.started = performance.now();
    this.last = null; // the ImageData grab() gave last, which the tests compare the canvas with
    this.onEnded = null; // called when the camera stops by itself (unplugged, or taken by the system)
    for (const track of stream.getVideoTracks()) track.addEventListener('ended', () => this.onEnded?.());
  }

  get duration() { return 0; }
  get time() { return this.frameTime; }
  get paused() { return false; }
  get frameTime() { return this.presented ?? 0; }

  grab() {
    this.last = super.grab();
    return this.last;
  }

  async play() {}
  pause() {}
  seek() { return Promise.resolve(); }

  /** Calls `callback()` for each new frame the camera presents, with `frameTime` that frame's seconds since the start. */
  watch(callback) {
    let live = true;
    const video = this.video;
    const stamp = (now) => {
      // A clock that never goes back: a frame presented at the same moment as the one before is not a new frame.
      const seconds = Math.max(0, (now - this.started) / 1000);
      if (this.presented === null || seconds > this.presented) this.presented = seconds;
    };
    if ('requestVideoFrameCallback' in video) {
      const step = (now) => {
        if (!live) return;
        stamp(now);
        try {
          callback();
        } finally {
          if (live) video.requestVideoFrameCallback(step);
        }
      };
      video.requestVideoFrameCallback(step);
    } else {
      let seen = video.currentTime;
      const step = (now) => {
        if (!live) return;
        try {
          if (video.currentTime !== seen) {
            seen = video.currentTime;
            stamp(now);
            callback();
          }
        } finally {
          if (live) requestAnimationFrame(step);
        }
      };
      requestAnimationFrame(step);
    }
    return () => { live = false; };
  }

  /** Stops the camera: every track of the stream is ended, and the browser's sign that the camera is in use goes. */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.onEnded = null;
    for (const track of this.stream.getTracks()) track.stop();
    this.video.pause();
    this.video.srcObject = null;
  }
}

/** Asks for the camera, the picture only, and gives a CameraClip once its first frame can be read. Throws what the browser threw. */
export async function openCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    const error = new Error('no camera');
    error.name = 'NoCamera';
    throw error;
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 } } });
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  try {
    video.srcObject = stream;
    await video.play();
    const until = performance.now() + CAMERA_WAIT;
    while (!video.videoWidth || !video.videoHeight || video.readyState < 2) {
      if (performance.now() > until) {
        const error = new Error('no frame');
        error.name = 'NotReadableError';
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 30));
    }
  } catch (error) {
    for (const track of stream.getTracks()) track.stop();
    video.srcObject = null;
    throw error;
  }
  return new CameraClip(video, stream);
}
