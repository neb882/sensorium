// The page's changed sound, played with Web Audio in step with the video (WB-28).
//
// A chosen video's sound is decoded once (`decodeAudioData`, at the rate of the page's AudioContext). While the profile
// has a `sound` list, the video element is muted and a track is played instead: the video's own sound, or the track the
// settings give, made in a worker (`worker.js`) through the effects and the loudness guard (`render.js`, `guard.js`). With
// no `sound` list the element plays its own sound, as it always did, and nothing here runs.
//
// Levelling (AU-16). With the page's "Level the sound" box ticked (`settings.level`, on unless it says false), the worker
// levels the decoded sound (`guard.js`, `level`) before it works out the caps, and every track is made from the levelled
// sound: at every intensity, with or without a `sound` list, the levelled sound plays here and the element is muted. Where
// levelling would leave the sound as it is (a gain of 1), the element plays its own sound as before. A change of the box
// makes the track again from the start and brings it in whole (`bringIn`).
//
// One track plays at a time, from the place the video is at. When the settings change, the new track is made while the
// old one plays on. It then comes in at a place a little ahead of the video, `LEAD` seconds, with a crossfade of
// `compose.js`, and what is heard there goes through the guard as a whole (`compose.js` says why). On a device whose
// switches are slow the lead grows with the time the last one took, and where no switch comes in time the track comes in
// where the video is, as after a move of the position (`bringIn`, `fallBack`; WB-56). A paused video takes
// the new track at the place it is paused at. The track is kept in step with the video's own time: it starts at the
// video's time on play, stops on pause and at the end of an element that does not loop, starts again at the new place
// after a move of the position (a jump, a loop, the start again after the end), follows the playback rate, and is started
// again at the video's time whenever it has drifted more than `DRIFT` seconds from it. A start and a stop each fade over
// `EDGE` seconds, one after the other and never overlapping, so that a jump adds nothing to what is heard.
//
// What the track follows is a timeline: any <video> element (`videoTimeline`), the page's own or another that plays in its
// place (`follow`), or the test video (`clipTimeline`), whose sound is its place's, made in code, and which loops. A chosen
// video's element loops too (WB-53), and its timeline loops with it: the track goes round as the test video's does.

import { AFTER, BEFORE, FADE } from './compose.js';
import { MOST_CHANNELS } from './render.js';
import { readVoices, usesRecorded } from './voices.js';
import { FEATURES } from './features.js';
import { sayPlaying } from './audio-session.js';

// How far ahead of the video's time a new track comes in, in seconds: the guard's stretch before the crossfade, and time to
// make that stretch and hand it over. Guessed.
export const LEAD = BEFORE + 0.25;
// The time a switch may take, from the ask to the buffer, before an answer at `LEAD` comes too late (WB-56): `LEAD` less the
// guard's stretch of about 0.5 seconds and `EDGE`. A switch measured slower than this asks further ahead next time. Guessed.
export const SLACK = 0.24;
// The longest lead a switch asks at, in seconds (WB-56). Guessed.
export const MOST_LEAD = 3;
// The drift that starts the track again at the video's time, in seconds. Guessed.
export const DRIFT = 0.03;
// The fade at a start or a stop, in seconds.
export const EDGE = 0.005;
// How often the drift is looked at while the video plays, in milliseconds.
const LOOK = 100;

/** A <video> element as the player follows it: its time, whether it plays, its rate, and its own sound to mute. */
export function videoTimeline(video) {
  return {
    element: video,
    own: true, // it has a sound of its own, which plays while nothing plays here
    get loop() { return video.loop; }, // a chosen video loops (WB-53); another element followed may not
    get time() { return video.currentTime; },
    get paused() { return video.paused || video.ended; },
    get rate() { return video.playbackRate; },
    mute(on) { video.muted = on; },
    listen(signal, go, halt) {
      for (const name of ['playing', 'seeked', 'ratechange']) video.addEventListener(name, go, { signal });
      for (const name of ['pause', 'ended']) video.addEventListener(name, halt, { signal });
    },
  };
}

/**
 * The test video (lib/test-clip.js) as the player follows it. It has no sound of its own to mute: its sound is made in code
 * and plays here, changed or not. It loops, and plays at its own pace.
 */
export function clipTimeline(clip) {
  return {
    element: null,
    own: false,
    loop: true,
    get time() { return clip.seconds; },
    get paused() { return clip.paused; },
    rate: 1,
    mute() {},
    listen(signal, go, halt) {
      for (const name of ['play', 'seeked']) clip.events.addEventListener(name, go, { signal });
      clip.events.addEventListener('pause', halt, { signal });
    },
  };
}

const wait = (seconds) => new Promise((resolve) => setTimeout(resolve, Math.max(0, seconds * 1000)));

export class SoundPlayer {
  constructor() {
    this.context = null;
    this.worker = null;
    this.seq = 0;
    this.waiting = new Map(); // id: {resolve, reject}
    this.clip = null;
    this.timeline = null; // what the track follows (`videoTimeline`, `clipTimeline`)
    this.state = 'none'; // 'none': nothing here plays; 'decoding'; 'ready': the sound is decoded; 'unavailable'
    this.why = ''; // why a video's sound is not changed, when it is not
    this.buffer = null; // the AudioBuffer playing, or to play
    this.own = null; // the clip's own sound as an AudioBuffer, which never changes while the clip is attached
    this.start = null; // the sound the effects start from as an AudioBuffer: the clip's own, or that levelled while the box is ticked (AU-16)
    this.comparing = false; // the visitor holds "compare" (WB-31): `start` is heard, whatever the settings make
    this.kept = null; // a track that came in while comparing, to be heard when the visitor lets go
    this.source = null; // {node, gain, offset, when, rate}: the track as it plays
    this.mode = 'element'; // 'element': the video element plays its own sound; 'web': a track plays here
    this.settings = null; // the last settings given: {profile, intensity, fixed, rise, fall, loops, on, level, pictureFixed}
    this.trackLength = 0; // the samples of the track playing: the clip's, or a course's over several loops of it (WB-38)
    // The loop of the course that a time of the clip is in (WB-38), from 0: set by the page, which counts the loops as the
    // picture plays. A track of a course over several loops is played at that loop's place.
    this.lapAt = () => 0;
    this.levelling = 1; // the gain levelling gives the video's sound (guard.js, `level`; AU-16), 1 for none
    this.levelled = false; // whether the worker's sound is levelled now
    this.made = null; // what the worker said of the last track made: {serial, changed, used, took}
    this.features = null; // the features of the sound the effects start from (FX-35, features.js), for the picture to follow; null until worked out
    this.heard = null; // the last track that came in (committed): {serial, at}, `at` in seconds of the clip. For the tests
    this.took = null; // how long the last switch asked ahead while playing took, in seconds, from the ask to the buffer (WB-56)
    this.fallbacks = 0; // how many tracks came in by the fallback (`fallBack`, WB-56), since the page opened. For the tests
    this.voices = 'unread'; // the readings the voices are cut from (voices.js): 'unread', 'reading', 'ready' or 'failed', once a page
    this.voicesWhy = ''; // why they could not be read
    this.busy = null; // a promise while the worker makes a track or a change
    this.again = false; // the settings changed while the worker was busy
    this.rendering = null; // the `id` of the render the worker is asked for and has not answered, or null (AU-24)
    this.whole = false; // the levelling has changed and no track has come in since: the next comes in whole (AU-16, AU-24)
    this.timer = null;
    this.listeners = null;
    this.onChange = () => {};
  }

  /** What the page runs when the sound's state changes; it also puts `voicesNote` at the end of the sound's line. */
  get onChange() {
    return () => { this.changed(); this.noteVoices(); };
  }

  set onChange(callback) {
    this.changed = callback;
  }

  /**
   * Adds `voicesNote` to the line under the tick box (`#sound-note`, written by the page) where the readings could not be
   * read. The page writes that line afresh each time it shows it, and this runs after every such change.
   */
  noteVoices() {
    const note = this.voicesNote;
    const line = typeof document === 'undefined' ? null : document.getElementById('sound-note');
    if (note && line && !line.textContent.includes(note)) line.textContent += note;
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
   * Takes a clip that is now on show. A chosen video's sound is decoded; the sound of the test video's place is made
   * (`clip.makeSound`); a picture has none, and nothing here runs for it. Resolves once the sound is handed to the worker,
   * or found missing.
   */
  async attach(clip) {
    this.detach();
    this.clip = clip;
    const mine = clip;
    let timeline;
    let read;
    if (clip?.file && clip.video) {
      timeline = videoTimeline(clip.video);
      read = async () => {
        const decoded = await this.context.decodeAudioData(await clip.file.arrayBuffer());
        return { rate: decoded.sampleRate, channels: Array.from({ length: decoded.numberOfChannels }, (_, c) => decoded.getChannelData(c)) };
      };
    } else if (clip?.makeSound) {
      timeline = clipTimeline(clip);
      read = async () => ({ rate: this.context.sampleRate, channels: clip.makeSound(this.context.sampleRate) });
    } else {
      return;
    }
    this.timeline = timeline;
    this.state = 'decoding';
    this.onChange();
    let sound;
    try {
      this.context ??= new AudioContext();
      sound = await read();
    } catch {
      sound = null;
    }
    if (this.clip !== mine) return;
    if (!sound || !sound.channels.length || !sound.channels[0].length) {
      this.state = 'unavailable';
      this.why = 'none';
    } else if (sound.channels.length > MOST_CHANNELS) {
      this.state = 'unavailable';
      this.why = 'channels';
    } else {
      const { rate } = sound;
      const length = sound.channels[0].length;
      // What plays first is the clip's own sound.
      const buffer = this.context.createBuffer(sound.channels.length, length, rate);
      sound.channels.forEach((x, c) => buffer.copyToChannel(x, c));
      this.startWorker();
      const channels = sound.channels.map((x) => x.slice());
      const loaded = await this.ask({ type: 'load', channels, rate }, channels.map((x) => x.buffer));
      if (this.clip !== mine) return;
      this.levelling = loaded.levelling;
      this.levelled = false;
      this.rate = rate;
      this.channels = channels.length;
      this.length = length;
      this.trackLength = length;
      this.buffer = buffer;
      this.own = buffer;
      this.start = buffer;
      this.state = 'ready';
      this.listen();
      // The features the picture hears (FX-35) are asked for and not waited on: a wait here, with the state already 'ready',
      // let a change of settings run before this attach had finished (CI run 47232248276).
      this.hear(mine).then(() => { if (this.clip === mine) this.onChange(); });
    }
    this.onChange();
    if (this.settings) await this.set(this.settings);
  }

  /** Lets go of the clip: its listeners, the track playing, and the element's own sound is heard again. */
  detach() {
    this.dropRender(); // nobody will hear it
    this.whole = false;
    this.unlisten();
    this.stop();
    this.timeline?.mute(false);
    this.timeline = null;
    this.clip = null;
    this.state = 'none';
    this.why = '';
    this.buffer = null;
    this.own = null;
    this.start = null;
    this.comparing = false;
    this.kept = null;
    this.mode = 'element';
    this.made = null;
    this.heard = null;
    this.took = null;
    this.features = null;
    this.levelling = 1;
    this.levelled = false;
    this.trackLength = 0;
  }

  /**
   * The time on the track `buffer` that the timeline's time is, in seconds. On a track of a course over several loops of the
   * clip (WB-38) it is the clip's time plus the loops before the one it is in (`lapAt`); on a track of the clip, the clip's time.
   */
  timeOn(buffer = this.buffer) {
    const t = this.timeline ? this.timeline.time : 0;
    if (!buffer || !this.length || buffer.length <= this.length) return t;
    return this.lapAt(t) * (this.length / this.rate) + t;
  }

  /**
   * Asks the worker for the features of the sound the effects start from (FX-35) and keeps them, unless the clip changed
   * meanwhile. A failure leaves them null, which the picture takes as silence.
   */
  async hear(clip) {
    let got = null;
    try {
      got = await this.ask({ type: 'features' });
    } catch {
      got = null;
    }
    if (this.clip !== clip) return;
    this.features = got && { step: got.step, ...Object.fromEntries(FEATURES.map((name) => [name, got[name]])) };
  }

  /** True when the "Level the sound" box is ticked (AU-16): on unless the settings say otherwise. */
  get levelOn() {
    return this.settings?.level ?? true;
  }

  /** True when the profile has a `sound` list. */
  get changing() {
    return Boolean(this.settings?.profile?.sound?.length);
  }

  /**
   * True when the track here is what is heard: the video's sound has been read and the profile has a `sound` list, or had
   * one earlier for this video. [Once a changed track has been heard, a change back to the video's own sound is a
   * crossfade here under the guard too, and not a jump to the element's own sound.] Levelling (AU-16) makes it true as well:
   * with the box ticked and a sound that levelling raises, the levelled sound plays here, at every intensity. [Where
   * levelling would leave the sound as it is, the element's own sound is the levelled sound.]
   */
  get active() {
    return this.state === 'ready' && (this.changing || this.mode === 'web' || !this.timeline.own || (this.levelOn && this.levelling > 1));
  }

  /**
   * Follows another <video> element with the sound already read: a copy of the clip that plays in the page's own one's
   * place, or the page's own one again. The element followed before is unmuted and let go of; the new one is muted while
   * a track plays here, and the track starts again at its time.
   */
  follow(video) {
    if (!this.timeline || this.timeline.element === video) return;
    this.unlisten();
    this.timeline.mute(false);
    this.timeline = videoTimeline(video);
    if (this.state !== 'ready') return;
    this.listen();
    if (this.mode === 'web') {
      this.timeline.mute(true);
      this.restart(false);
    }
  }

  /**
   * New settings: `profile` (parsed, with its `sound` list), `intensity`, `fixed` (one object of hand-set values for each
   * entry of the `sound` list), `rise` (seconds of the come-up, 0 for none; WB-30), `fall` (seconds of the come-down, 0 for
   * none), `loops` (how many loops of the clip the course runs over, 1 for none; WB-38) and `on` (the tick box). The track is made again in the worker, and comes in when it is
   * ready. Resolves when it has come in, or was passed over for newer settings. A track being made for older settings is
   * dropped (AU-24).
   */
  async set(settings) {
    this.settings = settings;
    if (this.busy) {
      this.again = true;
      this.dropRender();
    }
    if (!this.active) {
      this.toElement();
      this.onChange();
      return;
    }
    if (this.busy) return this.busy;
    this.busy = this.remake();
    try { await this.busy; } finally { this.busy = null; }
  }

  /** Tells the worker that the track it is making is out of date (AU-24). It names the render, so a late word stops no other. */
  dropRender() {
    if (this.rendering === null) return;
    this.worker.postMessage({ type: 'drop', render: this.rendering });
    this.rendering = null;
  }

  /**
   * Makes the track of the settings now and brings it in, again for as long as they change meanwhile. Whatever it waited for,
   * it looks afterwards whether the video or the settings are still those it began with, and begins again where they are not:
   * a new video that came in the middle has asked for its track by `again` (AU-24).
   */
  async remake() {
    do {
      this.again = false;
      const { profile, intensity, fixed, on, rise = 0, fall = 0, loops = 1, pictureFixed = [], version = 0 } = this.settings;
      const clip = this.clip;
      // A change of the levelling box makes the track again from the start: the sound the effects start from, its caps, and
      // the track, which then comes in whole, with no crossfade across the change (AU-16).
      const level = this.levelOn;
      if (level !== this.levelled) {
        await this.ask({ type: 'level', on: level });
        if (this.clip !== clip) continue;
        this.levelled = level;
        this.whole = true; // until a track has come in, however many are dropped before one does
        await this.hear(clip); // the features of the levelled sound, or of the clip's own again (FX-35)
        if (this.clip !== clip) continue;
        // What compare plays (WB-31): the sound the effects start from, which is the levelled sound while the box is ticked and
        // levelling raises it, and the clip's own otherwise.
        const start = level && this.levelling > 1 ? await this.ask({ type: 'track', which: 'input' }) : null;
        if (this.clip !== clip) continue;
        this.start = this.own;
        if (start) {
          this.start = this.context.createBuffer(this.channels, this.length, this.rate);
          start.samples.forEach((x, c) => this.start.copyToChannel(x, c));
        }
      }
      await this.readVoices(profile, fixed, on && this.changing);
      if (this.clip !== clip || this.again) continue;
      const answer = this.ask({ type: 'render', profile: { sound: profile?.sound ?? [], effects: profile?.effects ?? [], comedown: profile?.comedown ?? null, comeup: profile?.comeup ?? null, settle: profile?.settle ?? null }, intensity, fixed, rise, fall, loops, pictureFixed, version, on: on && this.changing });
      const mine = this.rendering = this.seq;
      let made;
      try { made = await answer; } finally { if (this.rendering === mine) this.rendering = null; }
      if (this.clip !== clip || made.dropped) continue;
      this.made = made;
      if (this.again) continue;
      // A track of another length (a course turned on or off, WB-38) comes in whole, as after a change of levelling.
      await this.bringIn(this.whole || this.made.length !== this.trackLength);
      if (this.clip !== clip) continue;
      this.whole = false;
      this.onChange();
    } while (this.again && this.active);
  }

  /**
   * Reads the four LibriVox readings that every phrase of the voices is cut from (`voices.js`) and hands them to the
   * worker, once a page and only when the sound is to be changed by a profile that can play a voice (the voices' or the
   * misheard phrases' `amount` above 0 at some intensity, or a slider set above 0). If they cannot be read the worker is told
   * so, the words are kept for `voicesNote`, and the voices are left out: none is made in code (AU-18). Nothing is refused.
   */
  async readVoices(profile, fixed, wanted) {
    if (!wanted || this.voices !== 'unread' || !usesRecorded(profile, fixed)) return;
    this.voices = 'reading';
    try {
      const samples = await readVoices();
      await this.ask({ type: 'voices', samples }, samples.map((x) => x.buffer));
      this.voices = 'ready';
    } catch (error) {
      this.voices = 'failed';
      this.voicesWhy = error.message;
      await this.ask({ type: 'voices', samples: null });
    }
    this.onChange();
  }

  /** What the sound's line adds when the readings could not be read: the voices are left out. */
  get voicesNote() {
    return this.voices === 'failed' ? ` The recorded readings that the voices are cut from could not be read (${this.voicesWhy}), so the voices are left out.` : '';
  }

  /**
   * The track made last comes in: ahead of the video while it plays, at its place while it is paused. With `whole` (after a
   * change of levelling, AU-16) it comes in as it is, at once, with no crossfade: the old track fades out over `EDGE` and
   * the new one fades in from the video's time, as after a move of the position. [The old track and the new were made from
   * sound at two levels and held to two sets of caps, so no stretch of the two mixed is put under one guard.]
   */
  async bringIn(whole = false) {
    const clip = this.clip;
    if (whole) {
      const answer = await this.ask({ type: 'switch', at: 0, whole: true });
      if (this.clip !== clip) return;
      // A track can have two channels where the video's sound has one (`orbit`, AU-17).
      const buffer = this.context.createBuffer(answer.samples.length, answer.samples[0].length, this.rate);
      answer.samples.forEach((x, c) => buffer.copyToChannel(x, c));
      await this.ask({ type: 'commit' });
      if (this.clip !== clip) return;
      this.trackLength = buffer.length;
      this.heard = { serial: this.made.serial, at: this.timeline.time };
      if (this.comparing) {
        // Held while the box was ticked or unticked: the sound the effects now start from is heard, and the track waits for the release.
        this.kept = buffer;
        this.buffer = this.start;
      } else {
        this.buffer = buffer;
      }
      if (this.mode === 'web') this.restart(false); else this.toWeb();
      return;
    }
    let last = null; // the last answer in hand, with its buffer: what a fallback commits
    for (let attempt = 0; attempt < 8; attempt++) {
      const timeline = this.timeline;
      const paused = timeline.paused;
      const end = this.trackLength / this.rate;
      const { lead, capped } = this.lead(timeline, end);
      const seconds = this.timeOn() + (paused ? 0 : lead);
      // A clip that loops: a change too near the end, where the stretch the guard needs would pass it, waits for the loop
      // (for a course over several loops, WB-38, the end of the course).
      if (timeline.loop && !paused && seconds + FADE + AFTER > end) {
        await wait((end - this.timeOn()) / timeline.rate + 0.05);
        if (this.clip !== clip) return;
        continue;
      }
      const at = Math.round(Math.min(this.trackLength, seconds * this.rate));
      const asked = performance.now();
      const answer = await this.ask({ type: 'switch', at });
      if (this.clip !== clip) return;
      // A track can have two channels where the video's sound has one (`orbit`, AU-17).
      const buffer = this.context.createBuffer(answer.samples.length, answer.samples[0].length, this.rate);
      answer.samples.forEach((x, c) => buffer.copyToChannel(x, c));
      // How long the switch took, from the ask to the buffer (WB-56): learned only from a try that asked ahead while playing.
      if (!paused) this.took = (performance.now() - asked) / 1000;
      last = { buffer, at };
      // The new track may take over anywhere before its stretch starts: up to there it is the old one, sample for sample.
      const latest = answer.from / this.rate - EDGE;
      if (!this.timeline.paused && this.position() > latest) {
        if (capped) break; // too late at the longest lead: asking again at the same lead is no use, so fall back
        continue; // too late: ask again further on
      }
      await this.ask({ type: 'commit' });
      if (this.clip !== clip) return;
      this.heard = { serial: this.made.serial, at: at / this.rate };
      if (this.comparing) {
        // Held: the track is kept for the release, and the clip's own sound goes on. Nothing is heard of it until then.
        this.kept = buffer;
        if (this.mode !== 'web') { this.buffer = this.start; this.toWeb(); }
        return;
      }
      this.buffer = buffer;
      if (this.mode === 'web' && this.source) this.restart(true); else this.toWeb();
      return;
    }
    await this.fallBack(clip, last);
  }

  /**
   * The lead a switch asks at while the video plays (WB-56): `LEAD`, and more where the last switch measured took longer than
   * the slack `LEAD` leaves (`SLACK`): `1.5 * took - SLACK` more. At most `MOST_LEAD` seconds, and on a clip that loops at
   * most `end - FADE - AFTER - 0.1`, so that some place of the clip can take it; never less than `LEAD`, so that a device
   * whose switches are quick asks exactly as before. `capped` is true when the lead is at its cap.
   */
  lead(timeline, end) {
    const extra = this.took !== null && this.took > SLACK ? 1.5 * this.took - SLACK : 0;
    let most = MOST_LEAD;
    if (timeline.loop) most = Math.min(most, end - FADE - AFTER - 0.1);
    most = Math.max(LEAD, most);
    const lead = Math.min(LEAD + extra, most);
    return { lead, capped: lead >= most };
  }

  /**
   * No switch came in time (WB-56): too late at the longest lead, or 8 tries gone. The last answer is committed (asked for
   * whole where there is none) and starts where the video then is, as after a move of the position: the old track fades out
   * over `EDGE` and then the new one fades in, never overlapping. [Each track was guarded whole, and no window mixes the
   * two; a window across the join holds the end of one and the start of the other, as at a seek or a `whole` switch.]
   */
  async fallBack(clip, last) {
    let buffer = last?.buffer;
    let at = last ? last.at : null;
    if (!buffer) {
      const answer = await this.ask({ type: 'switch', at: 0, whole: true });
      if (this.clip !== clip) return;
      buffer = this.context.createBuffer(answer.samples.length, answer.samples[0].length, this.rate);
      answer.samples.forEach((x, c) => buffer.copyToChannel(x, c));
    }
    await this.ask({ type: 'commit' });
    if (this.clip !== clip) return;
    this.fallbacks += 1;
    this.trackLength = buffer.length;
    this.heard = { serial: this.made.serial, at: at === null ? this.timeline.time : at / this.rate };
    if (this.comparing) {
      this.kept = buffer;
      if (this.mode !== 'web') { this.buffer = this.start; this.toWeb(); }
      return;
    }
    this.buffer = buffer;
    if (this.mode === 'web') this.restart(false); else this.toWeb();
  }

  /**
   * Compare with the original (WB-31): while `on`, the sound the effects start from is heard, as it is with the profile's sound off:
   * the levelled sound while "Level the sound" is ticked and levelling raises it, the clip's own sound otherwise.
   * Nothing is made again: the track that was heard is kept, and let go of is heard again as it was (a track that came in
   * meanwhile is the one heard then). Where the element plays its own sound already, nothing changes.
   */
  compare(on) {
    if (on === this.comparing) return;
    this.comparing = on;
    if (!on) {
      const back = this.kept;
      this.kept = null;
      if (this.mode === 'web' && back) { this.buffer = back; this.restart(false); }
      return;
    }
    if (this.mode !== 'web' || this.state !== 'ready') return;
    this.kept = this.buffer;
    this.buffer = this.start;
    this.restart(false);
  }

  /** The element plays its own sound and nothing plays here. */
  toElement() {
    this.stop();
    this.kept = null; // the element's own sound is what is heard, so there is nothing to give back
    this.mode = 'element';
    this.timeline?.mute(false);
  }

  /** The track here is heard, and the element is muted. */
  toWeb() {
    this.mode = 'web';
    this.timeline.mute(true);
    if (!this.timeline.paused) this.restart(false);
  }

  /** Where the track is, in seconds of the clip: the timeline's own time when nothing plays. */
  position() {
    const s = this.source;
    if (!s) return this.timeOn();
    const at = s.offset + Math.max(0, this.context.currentTime - s.when) * s.rate;
    return this.timeline?.loop ? at % this.buffer.duration : at;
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
    const timeline = this.timeline;
    if (this.mode !== 'web' || !timeline || timeline.paused) { this.stop(); return; }
    this.context.resume();
    const rate = timeline.rate;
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
      offset = this.timeOn() + (when - this.context.currentTime) * rate;
    }
    if (timeline.loop) offset %= this.buffer.duration;
    else if (offset >= this.buffer.duration) return;
    const node = this.context.createBufferSource();
    node.buffer = this.buffer;
    node.loop = timeline.loop;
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

  /** How far the track playing is from the timeline's time, in seconds. */
  apart() {
    let apart = this.position() - this.timeOn();
    // A clip that loops: 9.99 seconds and 0.01 are 0.02 apart.
    if (this.timeline.loop) apart = ((apart + 1.5 * this.buffer.duration) % this.buffer.duration) - this.buffer.duration / 2;
    return apart;
  }

  /**
   * Follows the timeline: play, pause, a move, the end, the rate, and drift. A move or a start that finds the track already
   * playing at the timeline's rate and in step with it starts nothing: a chosen video's own loop (WB-53) is a seek to its
   * start, which fires `seeked` and `playing`, and the track, which loops too, is already there.
   */
  listen() {
    this.listeners = new AbortController();
    const timeline = this.timeline;
    const inStep = () => this.source && !timeline.paused && this.source.rate === timeline.rate && Math.abs(this.apart()) <= DRIFT;
    timeline.listen(this.listeners.signal, () => { if (this.mode === 'web' && !inStep()) this.restart(false); }, () => this.stop());
    this.timer = setInterval(() => {
      if (this.mode !== 'web' || timeline.paused || !this.source) return;
      if (Math.abs(this.apart()) > DRIFT) this.restart(false);
    }, LOOK);
  }

  unlisten() {
    this.listeners?.abort();
    this.listeners = null;
    clearInterval(this.timer);
    this.timer = null;
  }

  /** A 32-bit copy of a track the worker holds: 'made' (the last made) or 'input' (the video's own sound). For the tests. */
  async track(which) {
    if (this.state !== 'ready') return null;
    return this.ask({ type: 'track', which });
  }

  /** Lets the browser start sound: called from the visitor's own press of a button. An iPhone on silent is told that it plays (AU-24). */
  resume() {
    sayPlaying();
    this.context?.resume();
  }
}
