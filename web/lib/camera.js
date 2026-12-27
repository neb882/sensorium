// The camera as the input (WB-33): the live picture of the device's camera, drawn as a video is drawn. The camera asks for
// the picture only. What the camera sees goes into a <video> element on this device, is read one frame at a time as a chosen
// video is, and is never sent anywhere: the page has no address to send it to (its Content-Security-Policy allows only its
// own files).
//
// Ten seconds of it can be recorded (WB-76, `Recording`), by a press of the visitor's: the camera's own picture and no sound, into
// one file that the page holds and opens as a video the visitor chose.
//
// The microphone (AU-20) is a second, separate request, made only when the visitor ticks "Let the picture hear the room":
// `Microphone`. Its sound is heard on this device to move the picture (`sound/live.js`) and is never played, kept or sent.
// Nothing of the microphone reaches the speakers: its only path to them runs through a gain of 0.
//
// The page's own sounds for the room (AU-21) play in headphones while "Play the page's sounds in headphones" is ticked:
// `Microphone.play`. They are made by a worker of their own (`sound/stream-worker.js`) from the room's block measures, which
// the listener's worklet sends it, and played by a second worklet node with no input (`sound/play-worklet.js`). No sample of
// the microphone is played, kept or sent: the player is fed only what the worker made.
import { Clip } from './video.js';
import { LiveHearing } from './sound/live.js';
import { shutBy } from './sound/stream.js';
import { sayHearing, doneHearing } from './sound/audio-session.js';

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
    this.listen(stream);
  }

  /** The stream's picture tracks tell `onEnded` when they end by themselves, while the stream is still this clip's (WB-54). */
  listen(stream) {
    for (const track of stream.getVideoTracks()) track.addEventListener('ended', () => { if (this.stream === stream) this.onEnded?.(); });
  }

  /** The picture's track now, or null between the two cameras of a flip. */
  get track() { return this.stream?.getVideoTracks()[0] ?? null; }

  /**
   * The first half of a flip (WB-54): the camera's tracks are ended, and their `ended` no longer reaches `onEnded` (a phone may
   * end the old track by itself on a flip). The clip, its clock and the frame last read stay: until `take` gives it another
   * stream, `grab()` gives the frame last read, so the picture keeps its last frame. Returns what asks for this camera again.
   */
  letGo() {
    const track = this.track;
    const settings = track?.getSettings?.() ?? {};
    const facing = facingOf(track);
    const back = settings.deviceId ? { deviceId: { exact: settings.deviceId } } : facing ? { facingMode: { exact: facing } } : {};
    const old = this.stream;
    this.stream = null;
    for (const each of old?.getTracks() ?? []) each.stop();
    return back;
  }

  /**
   * The second half of a flip: the same clip takes `stream` in place of the old one, in the same <video>, with the same clock,
   * and reads its size again. Resolves once its first frame can be read; throws, with the stream's tracks ended, if none comes
   * or the clip was let go of meanwhile.
   */
  async take(stream) {
    this.stream = stream;
    this.listen(stream);
    const video = this.video;
    try {
      if (this.disposed) throw abort();
      video.srcObject = stream;
      await video.play();
      await firstFrame(video, () => this.disposed || this.stream !== stream);
    } catch (error) {
      if (this.stream === stream) this.stream = null;
      for (const track of stream.getTracks()) track.stop();
      throw error;
    }
    this.width = video.videoWidth;
    this.height = video.videoHeight;
    remember(this.track);
  }

  get duration() { return 0; }
  get time() { return this.frameTime; }
  get paused() { return false; }
  get frameTime() { return this.presented ?? 0; }

  grab() {
    if (!this.stream && this.last) return this.last; // between the two cameras of a flip: the frame last read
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
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    this.video.pause();
    this.video.srcObject = null;
  }
}

// ---- which camera (WB-54) ----

/** The size every camera is asked for, as a wish. */
const SIZE = { width: { ideal: 1280 }, height: { ideal: 720 } };

/**
 * The camera last used in this visit, `{ facing }` where its track said which way it faces, else `{ deviceId }`, or null before
 * the first. It is held in this variable alone: nothing about the camera is kept across visits.
 */
let lastCamera = null;

/** Which way a camera's track faces, 'user' (towards the visitor) or 'environment' (away), or null where it does not say. */
export function facingOf(track) {
  const facing = track?.getSettings?.().facingMode;
  return facing === 'user' || facing === 'environment' ? facing : null;
}

function remember(track) {
  const facing = facingOf(track);
  const deviceId = track?.getSettings?.().deviceId;
  if (facing) lastCamera = { facing };
  else if (deviceId) lastCamera = { deviceId };
}

/** What a start of the camera wishes for: the camera last used in this visit, or, at the first, the one that faces the room. */
export function startWish() {
  if (lastCamera?.facing) return { facingMode: { ideal: lastCamera.facing } };
  if (lastCamera?.deviceId) return { deviceId: { ideal: lastCamera.deviceId } };
  return { facingMode: { ideal: 'environment' } };
}

/** The device's cameras, from the browser's list of its devices; a browser tells little of them before a camera is allowed. */
export async function videoInputs() {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.filter((device) => device.kind === 'videoinput');
}

/**
 * What asks for the other camera than `track`'s: the other way, where the track says which way it faces; else the next of
 * `inputs` (`videoInputs`) after it, round to the first after the last. Throws NotFoundError where there is no other.
 */
export function otherWish(track, inputs) {
  const facing = facingOf(track);
  if (facing) return { facingMode: { exact: facing === 'user' ? 'environment' : 'user' } };
  const id = track?.getSettings?.().deviceId ?? null;
  const ids = inputs.map((device) => device.deviceId).filter(Boolean);
  const next = ids[(ids.indexOf(id) + 1) % ids.length];
  if (!next || next === id) {
    const error = new Error('no other camera');
    error.name = 'NotFoundError';
    throw error;
  }
  return { deviceId: { exact: next } };
}

/** Asks for a camera, the picture only, at the size wished for and with `wish` (`startWish`, `otherWish`). Throws what the browser threw. */
export async function askCamera(wish) {
  if (!navigator.mediaDevices?.getUserMedia) {
    const error = new Error('no camera');
    error.name = 'NoCamera';
    throw error;
  }
  return navigator.mediaDevices.getUserMedia({ audio: false, video: { ...SIZE, ...wish } });
}

function abort() {
  const error = new Error('let go of');
  error.name = 'AbortError';
  return error;
}

/** Waits until `video` has a frame that can be read; throws NotReadableError after CAMERA_WAIT, AbortError once `gone()`. */
async function firstFrame(video, gone = () => false) {
  const until = performance.now() + CAMERA_WAIT;
  while (!video.videoWidth || !video.videoHeight || video.readyState < 2) {
    if (gone()) throw abort();
    if (performance.now() > until) {
      const error = new Error('no frame');
      error.name = 'NotReadableError';
      throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
  if (gone()) throw abort();
}

/**
 * Asks for the camera, the picture only, and gives a CameraClip once its first frame can be read. Throws what the browser threw.
 * The first start of a visit wishes for the camera that faces away from the visitor, and a later one for the camera last used
 * (`startWish`): a wish, so a device with one camera gives the one it has.
 */
export async function openCamera() {
  const stream = await askCamera(startWish());
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  try {
    video.srcObject = stream;
    await video.play();
    await firstFrame(video);
  } catch (error) {
    for (const track of stream.getTracks()) track.stop();
    video.srcObject = null;
    throw error;
  }
  remember(stream.getVideoTracks()[0]);
  return new CameraClip(video, stream);
}

// ---- ten seconds of the camera (WB-76) ----

export const RECORD_SECONDS = 10;
export const RECORD_LEAST = 1; // seconds: a shorter recording is not kept. Guessed
const RECORD_BITS = 8e6; // bits a second. Guessed
const RECORD_WAIT = 20000; // milliseconds: a recorder told to stop that gives no file in this long has failed

/**
 * The kinds of file a recording is made as, the first the browser takes. H.264 comes first: Safari records WebM only from 18.4, and a
 * plain `video/mp4` gives VP9 in Chromium. Of its two kinds `avc3` keeps the picture's shape beside the pictures, and `avc1` once for the
 * file. [As a phone is turned, a picture or two of the new shape can be in the recording before the page has ended it. Such a file as
 * `avc1` breaks where they begin, and the whole recording was lost: WB-77.]
 */
const RECORD_KINDS = ['video/mp4;codecs=avc3.42E01E', 'video/mp4;codecs=avc1.42E01E', 'video/webm;codecs=vp9', 'video/mp4', 'video/webm'];

/** The kind this browser records as, or null where it records none of them. */
export function recordKind() {
  if (typeof MediaRecorder !== 'function' || typeof MediaRecorder.isTypeSupported !== 'function') return null;
  return RECORD_KINDS.find((kind) => MediaRecorder.isTypeSupported(kind)) ?? null;
}

/**
 * A recording of `track`, the camera's picture, alone. It begins as it is made, or throws what the browser threw. Its seconds count from
 * the recorder's own `start`. `onFull` is called once RECORD_SECONDS have passed, and `onOver` where the recorder stops unasked: with
 * true where it failed, and false otherwise, as where its track ended. No timeslice is given: with one, a WebM has no length.
 */
export class Recording {
  constructor(track, kind, { onFull, onOver }) {
    this.began = null; // performance.now() at the recorder's `start`
    this.asked = false; // it was told to stop, or dropped
    this.dropped = false;
    this.chunks = [];
    this.timer = null;
    this.recorder = new MediaRecorder(new MediaStream([track]), { mimeType: kind, videoBitsPerSecond: RECORD_BITS });
    const { recorder } = this;
    recorder.onstart = () => {
      if (this.asked) return;
      this.began = performance.now();
      this.timer = setTimeout(onFull, RECORD_SECONDS * 1000);
    };
    recorder.ondataavailable = ({ data }) => { if (!this.dropped && data.size) this.chunks.push(data); };
    this.made = new Promise((resolve) => {
      let done = false;
      const over = (failed) => {
        if (done) return; // a recorder that failed stops after it
        done = true;
        clearTimeout(this.timer);
        const type = (recorder.mimeType || kind).split(';')[0];
        const file = failed || !this.chunks.length ? null : new File(this.chunks, `recording.${type === 'video/mp4' ? 'mp4' : 'webm'}`, { type });
        this.chunks = [];
        resolve(file);
        if (!this.asked) onOver(failed);
      };
      recorder.onerror = () => over(true);
      recorder.onstop = () => over(false);
    });
    recorder.start();
  }

  /** The seconds recorded so far, 0 before the recorder has started. */
  get seconds() { return this.began === null ? 0 : (performance.now() - this.began) / 1000; }

  /** Stops it. Resolves with its file, or null where none could be made. */
  async stop() {
    this.end();
    let timer;
    let waited = 0; // counted a second at a time and only while the page is shown: a page put to sleep wakes with one turn, not with its time up
    const late = new Promise((resolve) => { timer = setInterval(() => { if (!document.hidden && (waited += 1000) >= RECORD_WAIT) resolve(null); }, 1000); });
    const file = await Promise.race([this.made, late]);
    clearInterval(timer);
    return this.dropped ? null : file;
  }

  /** Stops it and lets go of what it holds: no file is made. */
  drop() {
    this.dropped = true;
    this.chunks = [];
    this.end();
  }

  end() {
    this.asked = true;
    clearTimeout(this.timer);
    if (this.recorder.state !== 'inactive') this.recorder.stop();
  }
}

// ---- the microphone (AU-20) ----

export const MICROPHONE_HEARD = 'The microphone\'s sound is heard on this device to move the picture. It is never played, kept or sent.';
export const MICROPHONE_STOPPED = 'The microphone stopped, so the picture no longer hears the room.';
export const HEADPHONES = 'Only with headphones on. Through speakers the microphone would hear them.';
export const NO_SOUND_OF_ITS_OWN = 'This profile makes no sound of its own.';

/** The line the camera's note adds when the microphone cannot be used, by the reason the browser gave, as `cameraWords`. */
export function microphoneWords(error) {
  const name = error?.name ?? '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'The microphone was not allowed, so the picture does not hear the room.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'NoMicrophone') return 'No microphone was found, so the picture does not hear the room.';
  if (name === 'NotReadableError' || name === 'AbortError') return 'The microphone could not be started (another program may be using it), so the picture does not hear the room.';
  return 'The microphone could not be started, so the picture does not hear the room.';
}

/**
 * The room heard through the microphone, with nothing played. Made in the press of the box, so that its `AudioContext` is made
 * before any wait; `start()` then asks for the microphone alone, with the browser's echo cancelling, noise suppression and
 * gain control off, so that the room's level reaches the features as it is. The graph is the microphone's source, then the
 * worklet of `sound/listen-worklet.js`, then a gain of 0, then the speakers: the worklet writes no sound, and the gain of 0
 * keeps it pulled. Each block's energies come back to `hearing` (`LiveHearing`). `stop()` disconnects the nodes, closes the
 * context and ends the track; `onEnded` is called when the track ends by itself (unplugged, or its permission taken back).
 */
export class Microphone {
  constructor() {
    sayHearing(this); // an iPhone is told that the page records too, before anything is opened (AU-24)
    try {
      this.context = new AudioContext();
    } catch (error) {
      doneHearing(this);
      throw error;
    }
    this.hearing = new LiveHearing(this.context.sampleRate);
    this.stream = null;
    this.track = null;
    this.nodes = [];
    this.stopped = false;
    this.onEnded = null;
    this.started = null; // `start()`'s promise
    this.listen = null; // the listener's worklet node
    this.player = null; // AU-21: the player's node, its worker and its ports while the page's sounds play
    this.worker = null;
    this.playing = null; // { level, first, firstSeen, longest, quietFrom, restarts, steps }: the player's latest output level, the seconds of the audio clock from the tick to its first sample that is not 0 and the seconds the page's own thread took to hear of it, the most milliseconds a block took to make, the context's seconds when its output last fell silent, the fresh starts after falling behind, and each step of the start (`play`)
  }

  /** Asks for the microphone and starts hearing it. Resolves true once it is heard, false if stopped first; throws what the browser threw. */
  start() {
    this.started = this.begin();
    return this.started;
  }

  async begin() {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        const error = new Error('no microphone');
        error.name = 'NoMicrophone';
        throw error;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        video: false,
      });
      this.stream = stream;
      this.track = stream.getAudioTracks()[0] ?? null;
      if (this.stopped) { this.stop(); return false; }
      if (!this.track) {
        const error = new Error('no microphone track');
        error.name = 'NotFoundError';
        throw error;
      }
      this.track.addEventListener('ended', () => {
        if (this.stopped) return;
        this.stop();
        this.onEnded?.();
      });
      await this.context.audioWorklet.addModule(new URL('./sound/listen-worklet.js', import.meta.url));
      if (this.stopped) return false;
      const source = this.context.createMediaStreamSource(stream);
      const listen = new AudioWorkletNode(this.context, 'sensorium-listen', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
      const silent = new GainNode(this.context, { gain: 0 }); // 0, and never changed: nothing is played
      listen.port.onmessage = ({ data }) => { if (!this.stopped) this.hearing.push(data); };
      source.connect(listen);
      listen.connect(silent);
      silent.connect(this.context.destination);
      this.nodes = [source, listen, silent];
      this.listen = listen;
      if (this.context.state === 'suspended') await this.context.resume();
      return !this.stopped;
    } catch (error) {
      this.stop();
      throw error;
    }
  }

  /**
   * Plays the page's own sounds for the room in headphones (AU-21): a fresh stream, its caps at the floors. `profile` is the
   * profile on show (its `sound` list and `comeup`/`comedown`), `version` its version and `settings` `{ intensity, fixed,
   * rise, offset, on }` (`stream.js`). The player's node, which has no input, is the one node joined to the speakers besides
   * the gain of 0; it plays only what the worker made. Resolves true once it plays, false if stopped first.
   */
  async play(profile, version, settings) {
    const ticked = performance.now();
    const clockAtTick = this.context.currentTime; // a suspended context's clock stands still until it runs
    // Each step of the start, in seconds from the tick: by the page's own thread when it heard of it, and by the audio clock
    // where the step is the sound thread's (`steps.clock`). The worker's steps are by its own clock, on the same time origin.
    const steps = { clock: {} };
    const mark = (name, at = performance.now()) => {
      if (name in steps) return;
      steps[name] = Number(((at - ticked) / 1000).toFixed(3));
      if (this.context.state !== 'closed') steps.clock[name] = Number((this.context.currentTime - clockAtTick).toFixed(3));
    };
    this.quiet();
    const mine = {};
    this.playingToken = mine;
    const heard = await this.started;
    if (!heard || this.stopped || this.playingToken !== mine) return false;
    mark('heard');
    await this.context.audioWorklet.addModule(new URL('./sound/play-worklet.js', import.meta.url));
    mark('module');
    if (this.stopped || this.playingToken !== mine) return false;
    this.playing = { level: 0, first: null, firstSeen: null, longest: 0, quietFrom: null, restarts: 0, steps };
    const toWorker = new MessageChannel(); // the listener's measures, to the worker
    const toPlayer = new MessageChannel(); // what the worker made, to the player
    const worker = new Worker(new URL('./sound/stream-worker.js', import.meta.url), { type: 'module' });
    let ready;
    const loaded = new Promise((resolve) => { ready = resolve; });
    worker.onmessage = ({ data }) => {
      if (data.step) { mark(`worker ${data.step}`, data.at - performance.timeOrigin); return; }
      if (data.ready) { mark('ready'); ready(); return; }
      if (this.worker !== worker || !this.playing) return;
      this.playing.longest = data.longest;
      this.playing.restarts = data.restarts;
    };
    const player = new AudioWorkletNode(this.context, 'sensorium-play', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
    player.port.onmessage = ({ data }) => {
      if (this.player !== player || !this.playing) return;
      if ('level' in data) {
        this.playing.level = data.level;
        // The context's seconds at the start of the first silent window since the last sound, or null while it sounds.
        if (data.level > 0) this.playing.quietFrom = null;
        else if (this.playing.quietFrom === null) this.playing.quietFrom = data.from;
      }
      if ('took' in data) steps.clock['player took'] ??= Number((data.took - clockAtTick).toFixed(3));
      if ('first' in data && this.playing.first === null) {
        // By the audio clock: what a listener hears. The page's own thread may hear of it much later (`firstSeen`).
        this.playing.first = data.first - clockAtTick;
        steps.clock['first sample'] = Number(this.playing.first.toFixed(3));
        this.playing.firstSeen = (performance.now() - ticked) / 1000;
        mark('first sample seen');
      }
    };
    player.port.postMessage({ ring: toPlayer.port2 }, [toPlayer.port2]);
    worker.postMessage({ type: 'start', rate: this.context.sampleRate, profile: streamProfile(profile), version, settings, room: toWorker.port2, ring: toPlayer.port1 }, [toWorker.port2, toPlayer.port1]);
    this.shut = shutBy(settings);
    if (this.shut) player.port.postMessage({ shut: true });
    player.connect(this.context.destination);
    this.player = player;
    this.worker = worker;
    // The listener is handed its port once the worker has loaded, so that no measure waits on the worker's loading and
    // counts as the made sound falling behind.
    mark('worker made');
    await loaded;
    if (this.stopped || this.playingToken !== mine) {
      toWorker.port1.close();
      return false;
    }
    this.listen.port.postMessage({ room: toWorker.port1 }, [toWorker.port1]);
    mark('listener told');
    if (this.context.state === 'suspended') await this.context.resume();
    mark('resumed');
    return true;
  }

  /**
   * The settings of the sounds playing now (`play`'s `settings`), from the sound made next. Where the intensity set reaches 0
   * or the sound box goes off, the player is told at once, from here, to drop what it holds (with a fade of a few
   * milliseconds); the worker, which may be busy making a block, tells it too.
   */
  setPlaying(settings) {
    if (this.player) {
      const shut = shutBy(settings);
      if (shut !== this.shut) {
        this.shut = shut;
        this.player.port.postMessage({ shut });
      }
    }
    this.worker?.postMessage({ type: 'settings', settings });
  }

  /** The four readings the voices are cut from, for the sounds playing now (Float32Array each), or null. True if a worker took them. */
  voices(samples) {
    if (!this.worker) return false;
    if (this.playing) this.playing.readingsSent = (this.playing.readingsSent ?? 0) + 1;
    this.worker.postMessage({ type: 'voices', samples });
    return true;
  }

  /** The page's own sounds stop at once: the player's node is ended and disconnected, and the worker and what it made dropped. */
  quiet() {
    this.playingToken = null;
    if (this.player) {
      this.player.port.postMessage({ stop: true });
      this.player.disconnect();
      this.player.port.onmessage = null;
      this.player = null;
    }
    if (this.listen && !this.stopped) this.listen.port.postMessage({ room: null });
    if (this.worker) {
      this.worker.postMessage({ type: 'stop' });
      this.worker.terminate();
      this.worker = null;
    }
    if (this.playing) this.playing.level = 0;
  }

  /** Stops hearing: the nodes are disconnected, the context closed and the track ended. Nothing heard is kept past `hearing`. */
  stop() {
    this.quiet();
    this.stopped = true;
    for (const node of this.nodes) {
      node.disconnect();
      if (node.port) node.port.onmessage = null;
    }
    this.nodes = [];
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    if (this.context.state !== 'closed') this.context.close().catch(() => {});
    doneHearing(this);
  }
}

/** What the stream's worker needs of a profile, as a clone: its `sound` list, its picture's `effects` (AU-23) and how it comes up and down. */
function streamProfile(profile) {
  // AU-23: the picture's effects go too, so that a sound parameter's `places` reads the geometry's own `places` (stream.js).
  return { sound: profile?.sound ?? [], effects: profile?.effects ?? [], comedown: profile?.comedown ?? null, comeup: profile?.comeup ?? null };
}
