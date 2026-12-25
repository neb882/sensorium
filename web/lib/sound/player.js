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
// the new track at the place it is paused at.
//
// What comes in so is the old track up to the change and the new one after it, and it is played once (AU-28). [Until then it
// went round, and the old sound was heard again up to the place of the change on every round.] Where the stretch of the
// change is over, or the hold of `compose.js` with it, the whole new track takes over: the two are the same samples from there
// on, so nothing is heard. It is a second node, started at that sample by the sound's own clock (`arrange`), or as the track
// goes round where the hold lasts so long. A move of the position leaves the change behind as well: the whole new track is
// played from the new place. While a round lasts, what was heard before a place in it is the change, and the next change is
// worked from that; once the track goes round or the position moves, the worker is told (`taken`) and works from the whole.
//
// The track is kept in step with the video's own time: it starts at the
// video's time on play, stops on pause and at the end of an element that does not loop, starts again at the new place
// after a move of the position (a jump, a loop, the start again after the end), follows the playback rate, and is started
// again at the video's time whenever it has drifted more than `DRIFT` seconds from it. A start and a stop each fade over
// `EDGE` seconds, one after the other and never overlapping, so that a jump adds nothing to what is heard.
//
// The closed eyes (AU-28). While the visitor's button holds the eyes shut (`shut`), the track heard is the closed sound of the
// settings (`closed.sound` of the profile, from end to end), and letting go brings the open track back, both by the same
// change with a longer crossfade. The worker makes the closed track in its spare time, once `QUIET` seconds have gone by
// with nothing asked for: an entry of it cannot be broken off, and the next press would wait for one.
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
// How far ahead of the sound's clock a track is set to start where the one playing goes on into it, in seconds.
const SOON = 0.02;
// How far from where it stopped a track may start again and still be going on, and not at another place (AU-28), in seconds. Guessed.
const STAYS = 0.25;
// AU-28: the crossfade as the button shuts the eyes, and as it opens them for a profile with no `closed.linger`, in seconds. Guessed.
export const SHUT_FADE = 0.6;
export const OPEN_FADE = 0.3;
// The shortest a longer crossfade is made where the round has little left, and what a short round keeps beside one, in seconds, so that a wait for the round that ends late does not miss it. Guessed.
const LEAST_FADE = 0.3;
const ROOM = 0.5;
// How long nothing has been asked for before the closed sound is made ahead, in seconds. Guessed.
export const QUIET = 2;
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
    this.source = null; // {node, gain, buffer, offset, when, rate}: the track as it plays
    this.next = null; // the same, for the whole track set to take over from `source` at `when` (AU-28)
    // The change that came in last, while its round lasts (AU-28): {whole, over, began}. `whole` is the new track by itself (null
    // until the worker has handed it over), `over` the sample from which the change is the same as it, and `began` the {offset,
    // when, rate} the track last started with in this round, null while it is stopped.
    this.joint = null;
    this.left = 0; // where the track was when it last stopped, in seconds
    this.moves = 0; // how many times the track has started at another place than it had come to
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
    this.eyes = false; // the visitor's button holds the eyes shut (AU-28)
    this.asked = 0; // how many times settings were given, and `madeFor`, which of those the track made last is of
    this.madeFor = null;
    this.on = null; // the track that came in last: {serial, eyes}, `eyes` true for its closed sound (AU-28)
    this.closing = null; // the closed sound asked for: {serial, answer}, `answer` a promise, or null (AU-28)
    this.spare = null; // the timer that waits for a quiet `QUIET` seconds to make the closed sound ahead (AU-28)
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
    clearTimeout(this.spare);
    this.whole = false;
    this.unlisten();
    this.stop();
    this.joint = null;
    this.left = 0;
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
    this.madeFor = null;
    this.on = null;
    this.closing = null;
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

  /** True when the profile has a `sound` list, or a sound for the closed eyes (AU-28). */
  get changing() {
    const profile = this.settings?.profile;
    return Boolean(profile?.sound?.length || profile?.closed?.sound?.length);
  }

  /** True when the closed sound is what is to be heard (AU-28): the button is held, the box is ticked and the profile has one. */
  get closedWanted() {
    return Boolean(this.eyes && this.settings?.on && this.settings.profile?.closed?.sound?.length);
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
   * none), `start` (the second of the track the course starts at; PF-05), `held` (the blinks that begin before this second of the course are passed by; FX-100), `loops` (how many loops of the clip the course runs over, 1 for none; WB-38) and `on` (the tick box). The track is made again in the worker, and comes in when it is
   * ready. Resolves when it has come in, or was passed over for newer settings. A track being made for older settings is
   * dropped (AU-24).
   */
  async set(settings) {
    this.settings = settings;
    this.asked += 1;
    clearTimeout(this.spare);
    if (this.busy) this.again = true;
    this.dropRender(); // a track under way, or a closed one made in the worker's spare time
    if (!this.active) {
      this.toElement();
      this.on = null;
      this.onChange();
      return;
    }
    return this.work();
  }

  /** Runs `remake`, or gives the one that runs, which looks again. */
  async work() {
    clearTimeout(this.spare);
    if (this.busy) return this.busy;
    this.busy = this.remake();
    try { await this.busy; } finally { this.busy = null; }
  }

  /**
   * The visitor's button shuts the eyes (`on`) or opens them (AU-28): the closed sound of the settings comes in, or the open one
   * again. The last press wins. Nothing changes with "Change the sound" unticked or for a profile with no `closed.sound`, and
   * while compare is held the original is heard: the track then waits for the release. Resolves as `set` does.
   */
  async shut(on) {
    if (on === this.eyes) return;
    this.eyes = on;
    if (this.busy) {
      this.again = true;
      return this.busy;
    }
    if (!this.active || !this.on || this.closedWanted === this.on.eyes) return;
    return this.work();
  }

  /** Asks for the closed sound of the track made last (AU-28), once for each: the answer, a promise. */
  makeClosed() {
    const { serial } = this.made;
    if (this.closing?.serial === serial) return this.closing.answer;
    const asked = this.ask({ type: 'closed' });
    const id = this.rendering = this.seq;
    const mine = this.closing = { serial, answer: null };
    mine.answer = asked.finally(() => { if (this.rendering === id) this.rendering = null; }).then((got) => {
      if ((got.dropped || !got.kept) && this.closing === mine) this.closing = null; // to be asked for again
      return got;
    }, (error) => {
      if (this.closing === mine) this.closing = null;
      throw error;
    });
    return mine.answer;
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
   * a new video that came in the middle has asked for its track by `again` (AU-24). The track is made only where the settings
   * are not those of the one made last: a press of the eyes' button (AU-28) brings in the closed sound or the open one of it.
   */
  async remake() {
    const clip = this.clip;
    do {
      this.again = false;
      if (this.madeFor !== this.asked && !(await this.remakeTrack())) continue;
      if (!(await this.bringWanted())) continue;
      this.onChange();
    } while (this.again && this.active);
    if (this.clip === clip && this.active && this.madeFor === this.asked) this.readVoices().catch(() => {});
    // In the worker's spare time: whatever is asked for next puts it off, or drops it.
    if (this.clip === clip && this.active && this.madeFor === this.asked && this.made?.spare) {
      clearTimeout(this.spare);
      this.spare = setTimeout(() => { if (this.clip === clip && !this.busy) this.makeClosed().catch(() => {}); }, QUIET * 1000);
    }
  }

  /** What `remake` does about the track of the settings now: true once it is made, false where it is to look again. */
  async remakeTrack() {
    const { asked } = this;
    const { profile, intensity, fixed, on, rise = 0, fall = 0, start = 0, held = 0, loops = 1, pictureFixed = [], version = 0 } = this.settings;
    const clip = this.clip;
    // A change of the levelling box makes the track again from the start: the sound the effects start from, its caps, and
    // the track, which then comes in whole, with no crossfade across the change (AU-16).
    const level = this.levelOn;
    if (level !== this.levelled) {
      await this.ask({ type: 'level', on: level });
      if (this.clip !== clip) return false;
      this.levelled = level;
      this.whole = true; // until a track has come in, however many are dropped before one does
      await this.hear(clip); // the features of the levelled sound, or of the clip's own again (FX-35)
      if (this.clip !== clip) return false;
      // What compare plays (WB-31): the sound the effects start from, which is the levelled sound while the box is ticked and
      // levelling raises it, and the clip's own otherwise.
      const start = level && this.levelling > 1 ? await this.ask({ type: 'track', which: 'input' }) : null;
      if (this.clip !== clip) return false;
      this.start = this.own;
      if (start) {
        this.start = this.context.createBuffer(this.channels, this.length, this.rate);
        start.samples.forEach((x, c) => this.start.copyToChannel(x, c));
      }
    }
    const closed = profile?.closed?.sound?.length ? { sound: profile.closed.sound, arrive: profile.closed.arrive, linger: profile.closed.linger } : null;
    const answer = this.ask({ type: 'render', profile: { sound: profile?.sound ?? [], effects: profile?.effects ?? [], closed, comedown: profile?.comedown ?? null, comeup: profile?.comeup ?? null, settle: profile?.settle ?? null }, intensity, fixed, rise, fall, start, held, loops, pictureFixed, version, on: on && this.changing });
    const mine = this.rendering = this.seq;
    let made;
    try { made = await answer; } finally { if (this.rendering === mine) this.rendering = null; }
    if (this.clip !== clip || made.dropped) return false;
    this.made = made;
    if (this.asked !== asked) return false;
    this.madeFor = asked;
    return true;
  }

  /** What `remake` does about what is heard: the track made last comes in, or its closed sound (AU-28). False where it is to look again. */
  async bringWanted() {
    const { clip, asked } = this;
    const eyes = this.closedWanted;
    if (eyes) {
      const got = await this.makeClosed();
      if (this.clip !== clip || this.asked !== asked || got.dropped || eyes !== this.closedWanted) return false;
    }
    const { serial } = this.made;
    if (!this.whole && this.on?.serial === serial && this.on.eyes === eyes) return true;
    const fade = this.on?.serial !== serial ? FADE : eyes ? SHUT_FADE : this.settings.profile?.closed?.linger || OPEN_FADE;
    // A track of another length (a course turned on or off, WB-38) comes in whole, as after a change of levelling.
    await this.bringIn(this.whole || this.made.length !== this.trackLength, { eyes, fade });
    if (this.clip !== clip) return false;
    this.whole = false;
    this.on = { serial, eyes };
    return true;
  }

  /**
   * True when the settings now can play a voice: the sound is to be changed, by a profile with the voices' or the misheard phrases'
   * `amount` above 0 at some intensity, or with a slider set above 0.
   */
  get voicesWanted() {
    return Boolean(this.settings?.on && this.changing && usesRecorded(this.settings.profile, this.settings.fixed));
  }

  /**
   * Reads the four LibriVox readings that every phrase of the voices is cut from (`voices.js`) and hands them to the
   * worker, once a page and only when a voice can be played. It is called once a track is in place (PF-05): the 2.75 MB
   * are waited for by no sound, and the pictures the page draws have the line first. Until they are there the voices are left out of the
   * track, which is then made again, if they are still wanted. If they cannot be read the worker is told so, the words are kept for
   * `voicesNote`, and the voices stay left out: none is made in code (AU-18). Nothing is refused.
   */
  async readVoices() {
    if (this.voices !== 'unread' || !this.voicesWanted) return;
    this.voices = 'reading';
    try {
      const samples = await readVoices();
      await this.ask({ type: 'voices', samples }, samples.map((x) => x.buffer));
      this.voices = 'ready';
      if (this.voicesWanted) this.set(this.settings).catch(() => {}); // at once, so that nobody sees the sound as done in between
    } catch (error) {
      this.voicesWhy = error.message;
      await this.ask({ type: 'voices', samples: null }).catch(() => {});
      this.voices = 'failed'; // last: until then the sound is not done
    }
    this.onChange();
  }

  /** What the sound's line adds when the readings could not be read: the voices are left out. */
  get voicesNote() {
    return this.voices === 'failed' ? ` The recorded readings that the voices are cut from could not be read (${this.voicesWhy}), so the voices are left out.` : '';
  }

  /** An AudioBuffer of a worker's 32-bit samples. A track can have two channels where the video's sound has one (`orbit`, AU-17). */
  bufferOf(samples) {
    const buffer = this.context.createBuffer(samples.length, samples[0].length, this.rate);
    samples.forEach((x, c) => buffer.copyToChannel(x, c));
    return buffer;
  }

  /**
   * The track made last comes in: ahead of the video while it plays, at its place while it is paused. With `whole` (after a
   * change of levelling, AU-16) it comes in as it is, at once, with no crossfade: the old track fades out over `EDGE` and
   * the new one fades in from the video's time, as after a move of the position. [The old track and the new were made from
   * sound at two levels and held to two sets of caps, so no stretch of the two mixed is put under one guard.] While compare
   * is held nothing of the old track is heard, so the new one is kept whole for the release (AU-28).
   *
   * With `eyes` what comes in is the closed sound of the track made last (AU-28). `fade` is the crossfade's length in seconds. A
   * longer one than `FADE` is shortened to what is left of the round, so that a release near the end is heard at once, and only
   * where less than `LEAST_FADE` is left does it wait for the next round. A round with no room for that takes what it has room
   * for, and never less than `FADE`.
   */
  async bringIn(whole = false, { eyes = false, fade = FADE } = {}) {
    const clip = this.clip;
    if (whole || this.comparing) {
      const answer = await this.ask({ type: 'switch', at: 0, whole: true, eyes });
      if (this.clip !== clip) return;
      const buffer = this.bufferOf(answer.samples);
      await this.ask({ type: 'commit' });
      if (this.clip !== clip) return;
      this.trackLength = buffer.length;
      this.heard = { serial: this.made.serial, at: this.timeline.time, eyes };
      this.playWhole(buffer);
      return;
    }
    let last = null; // the last answer in hand: what a fallback commits
    for (let attempt = 0; attempt < 8; attempt++) {
      const timeline = this.timeline;
      const paused = timeline.paused;
      const end = this.trackLength / this.rate;
      const { lead, capped } = this.lead(timeline, end);
      const seconds = this.timeOn() + (paused ? 0 : lead);
      const least = Math.min(fade, Math.max(FADE, Math.min(LEAST_FADE, end - lead - AFTER - ROOM)));
      const mixed = timeline.loop ? Math.max(least, Math.min(fade, end - seconds - AFTER)) : fade;
      // A clip that loops: a change too near the end, where the stretch the guard needs would pass it, waits for the loop
      // (for a course over several loops, WB-38, the end of the course).
      if (timeline.loop && !paused && seconds + mixed + AFTER > end + 1e-6) {
        await wait((end - this.timeOn()) / timeline.rate + 0.05);
        if (this.clip !== clip) return;
        continue;
      }
      const at = Math.round(Math.min(this.trackLength, seconds * this.rate));
      // What was heard before this change is the change before it, or the whole track once that has gone round (AU-28).
      this.catchUp();
      this.leaveIfMoved();
      const { joint, moves } = this;
      const asked = performance.now();
      const answer = await this.ask({ type: 'switch', at, eyes, fade: Math.round(mixed * this.rate) });
      if (this.clip !== clip) return;
      const buffer = this.bufferOf(answer.samples);
      // How long the switch took, from the ask to the buffer (WB-56): learned only from a try that asked ahead while playing.
      if (!paused) this.took = (performance.now() - asked) / 1000;
      last = { at };
      this.catchUp();
      // The position moved, or the track went round, while the worker worked: this change is of what is no longer heard.
      const stale = () => {
        const ahead = at / this.rate - this.position();
        return this.joint !== joint || this.moves !== moves || ahead > STAYS + (paused ? 0 : lead) || (this.timeline.paused && ahead < -STAYS);
      };
      if (stale()) continue;
      // The new track may take over anywhere before its stretch starts: up to there it is the old one, sample for sample.
      const latest = answer.from / this.rate - EDGE;
      if (!this.timeline.paused && this.position() > latest) {
        if (capped) break; // too late at the longest lead: asking again at the same lead is no use, so fall back
        continue; // too late: ask again further on
      }
      // The whole track is asked for in the same breath, and not waited for: the worker makes nothing between the two.
      const committed = this.ask({ type: 'commit' });
      const rest = this.ask({ type: 'whole' }).then(({ samples }) => (this.clip === clip ? this.bufferOf(samples) : null));
      rest.catch(() => {});
      await committed;
      if (this.clip !== clip) return;
      this.catchUp();
      this.heard = { serial: this.made.serial, at: at / this.rate, eyes };
      let mine = null;
      if (!this.comparing && !stale()) {
        mine = this.joint = { whole: null, over: answer.over, began: null };
        this.buffer = buffer;
        if (this.mode === 'web' && this.source) this.restart(true);
        else {
          this.left = this.timeOn();
          this.toWeb();
        }
      }
      const track = await rest;
      if (!track || this.clip !== clip) return;
      if (mine && this.joint === mine) {
        mine.whole = track;
        this.arrange();
      } else {
        // Compare was pressed, the position moved or the track went round before the whole track was here.
        this.worker.postMessage({ type: 'taken' });
        this.playWhole(track);
      }
      return;
    }
    await this.fallBack(clip, last, eyes);
  }

  /**
   * A whole track comes in with no crossfade, from the video's time; while compare is held it waits for the release, and the
   * sound the effects start from is heard, started again only where that is another one now (a change of the levelling box).
   */
  playWhole(buffer) {
    this.joint = null;
    if (this.comparing) {
      this.kept = buffer;
      if (this.mode === 'web' && this.buffer === this.start) return;
      this.buffer = this.start;
    } else {
      this.buffer = buffer;
    }
    if (this.mode === 'web') this.restart(false); else this.toWeb();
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
   * No switch came in time (WB-56): too late at the longest lead, or 8 tries gone. The whole new track starts where the video
   * then is, as after a move of the position: the old track fades out over `EDGE` and then the new one fades in, never
   * overlapping. [Each track was guarded whole, and no window mixes the two; a window across the join holds the end of one and
   * the start of the other, as at a seek or a `whole` switch.] Nothing of the change asked for is played (AU-28): the last
   * answer is committed only to name its track, which spares a slow device one more switch.
   */
  async fallBack(clip, last, eyes = false) {
    if (last) await this.ask({ type: 'commit' });
    else {
      await this.ask({ type: 'switch', at: 0, whole: true, eyes });
      await this.ask({ type: 'commit' });
    }
    const { samples } = await this.ask({ type: 'whole' });
    if (this.clip !== clip) return;
    this.worker.postMessage({ type: 'taken' });
    const buffer = this.bufferOf(samples);
    this.fallbacks += 1;
    this.trackLength = buffer.length;
    this.heard = { serial: this.made.serial, at: last ? last.at / this.rate : this.timeline.time, eyes };
    this.playWhole(buffer);
  }

  /**
   * Compare with the original (WB-31): while `on`, the sound the effects start from is heard, as it is with the profile's sound off:
   * the levelled sound while "Level the sound" is ticked and levelling raises it, the clip's own sound otherwise.
   * Nothing is made again: the track that was heard is kept, and let go of is heard again as it was (a track that came in
   * meanwhile is the one heard then). Where the element plays its own sound already, nothing changes.
   */
  compare(on) {
    if (on === this.comparing) return;
    // Pressed while a change plays: what is given back is the whole track (AU-28). Paused, nothing is heard in between.
    if (on && this.mode === 'web' && this.source) this.leaveJoint();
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
    this.catchUp();
    const s = this.source;
    if (!s) return this.timeOn();
    const at = s.offset + Math.max(0, this.context.currentTime - s.when) * s.rate;
    return this.timeline?.loop ? at % this.buffer.duration : at;
  }

  /** What the sound's clock has passed since it was last looked at (AU-28): the whole track took over, or the track went round. */
  catchUp() {
    if (!this.context) return;
    const now = this.context.currentTime;
    if (this.next && now >= this.next.when) {
      this.source = this.next;
      this.next = null;
      this.buffer = this.source.buffer;
    }
    const began = this.joint?.began;
    if (began && began.offset + (now - began.when) * began.rate >= this.buffer.duration) this.leaveJoint();
  }

  /**
   * The change that came in last is left behind (AU-28): what is played from now on is the whole track, and the worker is told.
   * Where the whole track has not been handed over yet, `bringIn` plays it as it comes.
   */
  leaveJoint() {
    const joint = this.joint;
    if (!joint) return;
    this.joint = null;
    this.worker.postMessage({ type: 'taken' });
    if (!joint.whole) return;
    if (this.comparing) this.kept = joint.whole; else this.buffer = joint.whole;
  }

  /** Leaves the change behind where the track is about to start at another place than it stopped at (AU-28). */
  leaveIfMoved() {
    if (this.source || Math.abs(this.timeOn() - this.left) <= STAYS) return;
    this.left = this.timeOn();
    this.moves += 1;
    this.leaveJoint();
  }

  /**
   * Sets the whole track to take over from the change that plays, at the first sample from which the two are the same or, where
   * that is past, as soon as can be (AU-28). It is started by the sound's own clock, on one of its samples, and the other
   * stops there. [A timer is late on a busy page.]
   */
  arrange() {
    this.catchUp();
    const s = this.source;
    const joint = this.joint;
    if (!s || this.next || !joint?.whole || s.buffer === joint.whole) return;
    const size = joint.whole.length;
    const when = this.tick(Math.max(s.when + (joint.over / this.rate - s.offset) / s.rate, this.context.currentTime + SOON));
    let offset = this.place(s.offset + (when - s.when) * s.rate, s.rate);
    if (offset >= size / this.rate) {
      if (!this.timeline.loop) return; // the clip ends before then
      offset -= size / this.rate;
    }
    this.next = this.play(joint.whole, when, offset, s.rate);
    s.node.stop(when);
  }

  /** The first moment of the sound's clock from `when` on that falls on one of its samples. */
  tick(when) {
    const rate = this.context.sampleRate;
    return Math.ceil(when * rate - 1e-3) / rate;
  }

  /** A place on the track in seconds, put on a sample while it plays at its own speed, so that two nodes give the same numbers. */
  place(offset, rate) {
    return Math.max(0, rate === 1 ? Math.round(offset * this.rate) / this.rate : offset);
  }

  /** Starts a node of `buffer` at the clock's `when` from `offset`, at full level, or up from nothing over `EDGE` with `fade`. */
  play(buffer, when, offset, rate, fade = false) {
    const node = this.context.createBufferSource();
    node.buffer = buffer;
    node.loop = this.timeline.loop;
    node.playbackRate.value = rate;
    const gain = this.context.createGain();
    if (fade) {
      gain.gain.setValueAtTime(0, when);
      gain.gain.linearRampToValueAtTime(1, when + EDGE);
    } else gain.gain.value = 1;
    node.connect(gain).connect(this.context.destination);
    node.start(when, offset);
    return { node, gain, buffer, offset, when, rate };
  }

  /** Takes back the whole track that was set to take over and has not. */
  callOff() {
    if (!this.next) return;
    this.next.node.stop(0);
    this.next.gain.disconnect();
    this.next = null;
  }

  /** Stops the track, fading it out over EDGE seconds. Resolves to the context time at which it is silent. */
  stop() {
    if (this.source) this.left = this.position();
    if (this.joint) this.joint.began = null;
    this.callOff();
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
   * new one fades in. A change that came in goes on where the track goes on (a pause and a play, another playback rate, a
   * drift put right), and the whole track is played where it starts at another place (`leaveIfMoved`, AU-28).
   */
  restart(seamless) {
    const timeline = this.timeline;
    if (this.mode !== 'web' || !timeline || timeline.paused) { this.stop(); return; }
    this.context.resume();
    const rate = timeline.rate;
    let when;
    let offset;
    this.catchUp();
    if (seamless && this.source) {
      when = this.tick(this.context.currentTime + SOON);
      const old = this.source;
      offset = old.offset + (when - old.when) * old.rate;
      // The whole track of the change before may be set to take over within these 20 milliseconds.
      if (this.next && this.next.when < when) this.next.node.stop(when);
      else {
        this.callOff();
        try { old.node.stop(when); } catch { /* already stopped */ }
      }
      this.next = null;
      this.source = null;
    } else {
      const now = this.context.currentTime;
      when = this.tick(this.stop());
      this.leaveIfMoved();
      if (this.comparing) this.leaveJoint(); // what is about to be heard is the original
      offset = this.timeOn() + (when - now) * rate;
    }
    offset = this.place(offset, rate);
    if (timeline.loop) offset %= this.buffer.duration;
    else if (offset >= this.buffer.duration) return;
    const joint = this.joint;
    if (joint?.whole && offset * this.rate >= joint.over) this.buffer = joint.whole;
    this.source = this.play(this.buffer, when, offset, rate, !seamless);
    if (joint) {
      joint.began = { offset, when, rate };
      this.arrange();
    }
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
      // Also where the track that plays is not the one it should be: the whole track came too late to take over in its round.
      if (Math.abs(this.apart()) > DRIFT || this.source.buffer !== this.buffer) this.restart(false);
    }, LOOK);
  }

  unlisten() {
    this.listeners?.abort();
    this.listeners = null;
    clearInterval(this.timer);
    this.timer = null;
  }

  /** A 32-bit copy of a track the worker holds: 'made' (the last made) 'closed' (its closed sound, AU-28) or 'input' (the video's own sound). For the tests. */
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
