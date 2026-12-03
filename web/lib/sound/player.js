// The page's changed sound, played with Web Audio in step with the video (WB-28).
//
// A chosen video's sound is decoded once (`decodeAudioData`, at the rate of the page's AudioContext). While the profile
// has a `sound` list, the video element is muted and a track is played instead: the video's own sound, or the track the
// settings give, made in a worker (`worker.js`) through the effects and the loudness guard (`render.js`, `guard.js`). With
// no `sound` list the element plays its own sound, as it always did, and nothing here runs.
//
// One track plays at a time, from the place the video is at. When the settings change, the new track is made while the
// old one plays on. It then comes in at a place a little ahead of the video, `LEAD` seconds, with a crossfade of
// `compose.js`, and what is heard there goes through the guard as a whole (`compose.js` says why). A paused video takes
// the new track at the place it is paused at. The track is kept in step with the video's own time: it starts at the
// video's time on play, stops on pause and at the end, starts again at the new place after a move of the position (a
// jump, a loop, the start again after the end), follows the playback rate, and is started again at the video's time
// whenever it has drifted more than `DRIFT` seconds from it. A start and a stop each fade over `EDGE` seconds, one after
// the other and never overlapping, so that a jump adds nothing to what is heard.

import { BEFORE } from './compose.js';
import { MOST_CHANNELS } from './render.js';

// How far ahead of the video's time a new track comes in, in seconds: the guard's stretch before the crossfade, and time to
// make that stretch and hand it over. Guessed.
export const LEAD = BEFORE + 0.25;
// The drift that starts the track again at the video's time, in seconds. Guessed.
export const DRIFT = 0.03;
// The fade at a start or a stop, in seconds.
export const EDGE = 0.005;
// How often the drift is looked at while the video plays, in milliseconds.
const LOOK = 100;

export class SoundPlayer {
  constructor() {
    this.context = null;
    this.worker = null;
    this.seq = 0;
    this.waiting = new Map(); // id: {resolve, reject}
    this.clip = null;
    this.state = 'none'; // 'none': nothing here plays; 'decoding'; 'ready': the sound is decoded; 'unavailable'
    this.why = ''; // why a video's sound is not changed, when it is not
    this.buffer = null; // the AudioBuffer playing, or to play
    this.source = null; // {node, gain, offset, when, rate}: the track as it plays
    this.mode = 'element'; // 'element': the video element plays its own sound; 'web': a track plays here
    this.settings = null; // the last settings given: {profile, intensity, fixed, on}
    this.made = null; // what the worker said of the last track made: {changed, used, took}
    this.busy = null; // a promise while the worker makes a track or a change
    this.again = false; // the settings changed while the worker was busy
    this.timer = null;
    this.listeners = null;
    this.onChange = () => {};
  }

  /** Asks the worker and resolves with its answer. */
  ask(message, transfer = []) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.waiting.set(id, { resolve, reject });
      this.worker.postMessage({ ...message, id }, transfer);
    });
  }

  startWorker() {
    if (this.worker) return;
    this.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }) => {
      const waiting = this.waiting.get(data.id);
      if (!waiting) return;
      this.waiting.delete(data.id);
      if (data.error) waiting.reject(new Error(data.error)); else waiting.resolve(data);
    };
  }

  /**
   * Takes a clip that is now on show. A chosen video's sound is decoded; the test video and a picture have none, and
   * nothing here runs for them. Resolves once the sound is decoded and handed to the worker, or found missing.
   */
  async attach(clip) {
    this.detach();
    this.clip = clip;
    const mine = clip;
    if (!clip?.file || !clip.video) return;
    this.state = 'decoding';
    this.onChange();
    let decoded;
    try {
      this.context ??= new AudioContext();
      decoded = await this.context.decodeAudioData(await clip.file.arrayBuffer());
    } catch {
      decoded = null;
    }
    if (this.clip !== mine) return;
    if (!decoded || !decoded.length) {
      this.state = 'unavailable';
      this.why = 'none';
    } else if (decoded.numberOfChannels > MOST_CHANNELS) {
      this.state = 'unavailable';
      this.why = 'channels';
    } else {
      this.startWorker();
      const channels = Array.from({ length: decoded.numberOfChannels }, (_, c) => decoded.getChannelData(c).slice());
      await this.ask({ type: 'load', channels, rate: decoded.sampleRate }, channels.map((x) => x.buffer));
      if (this.clip !== mine) return;
      this.rate = decoded.sampleRate;
      this.channels = decoded.numberOfChannels;
      this.length = decoded.length;
      this.buffer = decoded; // the video's own sound is what plays first
      this.state = 'ready';
      this.listen(clip);
    }
    this.onChange();
    if (this.settings) await this.set(this.settings);
  }

  /** Lets go of the clip: its listeners, the track playing, and the element's own sound is left as the element has it. */
  detach() {
    this.listeners?.abort();
    this.listeners = null;
    clearInterval(this.timer);
    this.timer = null;
    this.stop();
    if (this.clip?.video) this.clip.video.muted = false;
    this.clip = null;
    this.state = 'none';
    this.why = '';
    this.buffer = null;
    this.mode = 'element';
    this.made = null;
  }

  /** True when the profile has a `sound` list. */
  get changing() {
    return Boolean(this.settings?.profile?.sound?.length);
  }

  /**
   * True when the track here is what is heard: the video's sound has been read and the profile has a `sound` list, or had
   * one earlier for this video. [Once a changed track has been heard, a change back to the video's own sound is a
   * crossfade here under the guard too, and not a jump to the element's own sound.]
   */
  get active() {
    return this.state === 'ready' && (this.changing || this.mode === 'web');
  }

  /**
   * New settings: `profile` (parsed, with its `sound` list), `intensity`, `fixed` (one object of hand-set values for each
   * entry of the `sound` list) and `on` (the tick box). The track is made again in the worker, and comes in when it is
   * ready. Resolves when it has come in, or was passed over for newer settings.
   */
  async set(settings) {
    this.settings = settings;
    if (!this.active) {
      this.toElement();
      this.onChange();
      return;
    }
    if (this.busy) {
      this.again = true;
      return this.busy;
    }
    this.busy = this.remake();
    try { await this.busy; } finally { this.busy = null; }
  }

  async remake() {
    do {
      this.again = false;
      const { profile, intensity, fixed, on } = this.settings;
      const clip = this.clip;
      this.made = await this.ask({ type: 'render', profile: { sound: profile?.sound ?? [] }, intensity, fixed, on: on && this.changing });
      if (this.clip !== clip) return;
      if (this.again) continue;
      await this.bringIn();
      this.onChange();
    } while (this.again && this.active);
  }

  /** The track made last comes in: ahead of the video while it plays, at its place while it is paused. */
  async bringIn() {
    const clip = this.clip;
    for (let attempt = 0; attempt < 5; attempt++) {
      const paused = clip.video.paused;
      const at = Math.round(Math.min(this.length, (clip.video.currentTime + (paused ? 0 : LEAD)) * this.rate));
      const answer = await this.ask({ type: 'switch', at });
      if (this.clip !== clip) return;
      const buffer = this.context.createBuffer(this.channels, this.length, this.rate);
      answer.samples.forEach((x, c) => buffer.copyToChannel(x, c));
      // The new track may take over anywhere before its stretch starts: up to there it is the old one, sample for sample.
      const latest = answer.from / this.rate - EDGE;
      if (!clip.video.paused && this.position() > latest) continue; // too late: ask again further on
      await this.ask({ type: 'commit' });
      if (this.clip !== clip) return;
      this.buffer = buffer;
      if (this.mode === 'web' && this.source) this.restart(true); else this.toWeb();
      return;
    }
  }

  /** The element plays its own sound and nothing plays here. */
  toElement() {
    this.stop();
    this.mode = 'element';
    if (this.clip?.video) this.clip.video.muted = false;
  }

  /** The track here is heard, and the element is muted. */
  toWeb() {
    this.mode = 'web';
    if (this.clip?.video) this.clip.video.muted = true;
    if (!this.clip.video.paused) this.restart(false);
  }

  /** Where the track is, in seconds of the clip: the video's own time when nothing plays. */
  position() {
    const s = this.source;
    if (!s) return this.clip?.video ? this.clip.video.currentTime : 0;
    return s.offset + Math.max(0, this.context.currentTime - s.when) * s.rate;
  }

  /** Stops the track, fading it out over EDGE seconds. Resolves to the context time at which it is silent. */
  stop() {
    const s = this.source;
    this.source = null;
    if (!s || !this.context) return this.context ? this.context.currentTime : 0;
    const now = this.context.currentTime;
    s.gain.gain.cancelScheduledValues(now);
    s.gain.gain.setValueAtTime(s.gain.gain.value, now);
    s.gain.gain.linearRampToValueAtTime(0, now + EDGE);
    try { s.node.stop(now + EDGE); } catch { /* already stopped */ }
    return now + EDGE;
  }

  /**
   * Plays `this.buffer` from the video's time. With `seamless` (a new track that is the old one up to past this place)
   * the old one stops and the new one starts at one instant with no fade; otherwise the old one fades out and then the
   * new one fades in.
   */
  restart(seamless) {
    const video = this.clip.video;
    if (this.mode !== 'web' || video.paused || video.ended) { this.stop(); return; }
    this.context.resume();
    const rate = video.playbackRate;
    let when;
    let offset;
    if (seamless && this.source) {
      when = this.context.currentTime + 0.02;
      offset = this.position() + 0.02 * rate;
      const old = this.source;
      this.source = null;
      try { old.node.stop(when); } catch { /* already stopped */ }
    } else {
      when = this.stop();
      offset = video.currentTime + (when - this.context.currentTime) * rate;
    }
    if (offset >= this.buffer.duration) return;
    const node = this.context.createBufferSource();
    node.buffer = this.buffer;
    node.playbackRate.value = rate;
    const gain = this.context.createGain();
    if (seamless) gain.gain.value = 1;
    else {
      gain.gain.setValueAtTime(0, when);
      gain.gain.linearRampToValueAtTime(1, when + EDGE);
    }
    node.connect(gain).connect(this.context.destination);
    node.start(when, Math.max(0, offset));
    this.source = { node, gain, offset: Math.max(0, offset), when, rate };
  }

  /** Follows the video: play, pause, a move, the end, the rate, and drift. */
  listen(clip) {
    this.listeners = new AbortController();
    const { signal } = this.listeners;
    const video = clip.video;
    const follow = () => { if (this.mode === 'web') this.restart(false); };
    video.addEventListener('playing', follow, { signal });
    video.addEventListener('pause', () => this.stop(), { signal });
    video.addEventListener('ended', () => this.stop(), { signal });
    video.addEventListener('seeked', follow, { signal });
    video.addEventListener('ratechange', follow, { signal });
    this.timer = setInterval(() => {
      if (this.mode !== 'web' || video.paused || !this.source) return;
      if (Math.abs(this.position() - video.currentTime) > DRIFT) this.restart(false);
    }, LOOK);
  }

  /** A 32-bit copy of a track the worker holds: 'made' (the last made) or 'input' (the video's own sound). For the tests. */
  async track(which) {
    if (this.state !== 'ready') return null;
    return this.ask({ type: 'track', which });
  }

  /** Lets the browser start sound: called from the visitor's own press of a button. */
  resume() {
    this.context?.resume();
  }
}
