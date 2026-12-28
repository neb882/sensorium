// What a script can do with the page: render a picture through a profile, read a profile's values, list the
// effects and add one. The page's own controls use the same functions, so the tests and the page agree.
import { parseProfile, versionedWith, profileValues, settledValues, closedValues, closedLight, checkSeconds, ProfileError, isOff } from './profile.js';
import { createSettle, createEyes } from './settle.js';
import { createRenderer, Session, picturesReady, picturesDone } from './render.js';
import { GraphicsLost } from './gpu.js';
import { Guard } from './guard.js';
import { testFrame } from './test-clip.js';
import { prototypeEntries } from './prototypes.js';

// The words beside the box a visitor ticks before a profile that can flash is drawn.
export const FLASH_WARNING = 'This can flash. Flashing pictures can trigger seizures in people with photosensitive epilepsy.';

// A seed is a whole number from 0 up to 2**31 - 1, the range the Python draws an effect's seed from.
/** A version (WB-48): a whole number from 0 to 2**31 - 1, 0 being the first version. */
export function checkVersion(version) {
  if (!(Number.isInteger(version) && version >= 0 && version < 2 ** 31)) {
    throw new ProfileError(`version is a whole number from 0 to ${2 ** 31 - 1}, not ${JSON.stringify(version)}`);
  }
}

function checkSeeds(seeds, count) {
  if (seeds === undefined || seeds === null) return;
  if (!Array.isArray(seeds) || seeds.length > count) throw new ProfileError(`seeds is a list with one seed, or nothing, for each of the profile's ${count} effects`);
  seeds.forEach((seed, i) => {
    if (seed !== undefined && seed !== null && !(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 31)) {
      throw new ProfileError(`seeds[${i}]: ${JSON.stringify(seed)} is not a whole number from 0 to ${2 ** 31 - 1}`);
    }
  });
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function asImage(image) {
  if (!image || !Number.isInteger(image.width) || !Number.isInteger(image.height) || image.width < 1 || image.height < 1 || !image.data) {
    throw new ProfileError('the picture must be an ImageData: a width, a height and the RGBA bytes');
  }
  if (image.data.length !== image.width * image.height * 4) throw new ProfileError('the picture\'s bytes do not fit its width and height');
  return image;
}

export function createApi({ effects, modules, gpu, soundEffects = null }) {
  // The page's prototypes (lib/prototypes.js) have no entry in effects.json, so their modules bring their own.
  const catalogue = [...effects, ...prototypeEntries(modules, effects)];
  const moduleMap = new Map(modules.map((m) => [m.name, m]));
  const renderer = createRenderer(gpu, (name) => moduleMap.get(name));
  const listeners = [];
  let last = null;
  let refused = false; // a call has thrown for the graphics that are lost now (WB-68)
  gpu.onBack(() => { refused = false; });

  /**
   * WB-68: the first call to find the graphics lost throws `GraphicsLost`. A later one goes on if they are back, and otherwise
   * makes a new canvas in the old one's place, or throws again where the browser refuses that too.
   */
  function needGraphics() {
    if (!gpu.lost || (refused && gpu.restart())) return;
    refused = true;
    throw new GraphicsLost();
  }

  /** Does `work`, which draws, and notes where the graphics were lost under it, so that the next call makes a new canvas. */
  function drawing(work) {
    try {
      return work();
    } catch (error) {
      if (error instanceof GraphicsLost) refused = gpu.lost;
      throw error;
    }
  }

  // With the sound effects' list (web/sound-effects.json) a profile's `sound` list is checked as the Python checks it (WB-28).
  const parse = (data, fileName = null) => parseProfile(data, catalogue, (name) => moduleMap.has(name), fileName, soundEffects);
  // PF-02: one version of a profile's raw data, with what each choice took and the factor of each spread (`versionedWith` of
  // lib/profile.js), checked as `parse` checks it; and the raw data of that version alone.
  const versionOf = (data, version = 0, fileName = null) => versionedWith(data, version, catalogue, (name) => moduleMap.has(name), fileName, soundEffects);
  const versioned = (data, version = 0, fileName = null) => versionOf(data, version, fileName).profile;

  /** The names of the effects in a parsed profile that can flash, those behind the eyelids (`closed`, FX-47) among them. */
  const flashing = (profile) => [...profile.effects, ...(profile.closed?.effects ?? [])].filter((use) => use.effect.flicker).map((use) => use.effect.name);

  /** Draws a parsed profile at an intensity. Refuses a profile that can flash unless `allowFlicker` is true.
   *  `seconds` is this frame's time (default 0) and `seeds` has a seed, or nothing, for each effect of the profile.
   *  `hold` (none unless given) is the intensity set when `intensity` is a frame's own in a course: the steady parameters
   *  are read there, as `profileValues` reads them. `sinceTop` (the seconds since the course reached its top, under 0
   *  during the come-up) and `topLasts` (the length of the hold at the top, 0 or more) are left out, null or a finite
   *  number; each that is given goes into the frame's `info` under its own name (FX-44).
   *  `eyes` (FX-47, none unless given) is the visitor's closed-eyes button, `{ p, since, seconds, press }` (`press`, FX-91, the number of the press, 0 unless given): the page passes it while
   *  the button is down over a still picture. The profile's `closed` list is drawn with values made as the main list's are. */
  function renderParsed(image, profile, intensity, overrides = {}, { allowFlicker = false, seconds = 0, seeds, hold = null, sinceTop = null, topLasts = null, eyes = null, version = 0, waited = false } = {}) {
    asImage(image);
    checkSeconds(seconds);
    if (hold !== null && !(typeof hold === 'number' && hold >= 0 && hold <= 1)) throw new ProfileError(`hold is the intensity set, from 0 to 1, not ${hold}`);
    if (sinceTop !== null && !(typeof sinceTop === 'number' && Number.isFinite(sinceTop))) throw new ProfileError(`sinceTop is the seconds since the top, a finite number, not ${JSON.stringify(sinceTop)}`);
    if (topLasts !== null && !(typeof topLasts === 'number' && Number.isFinite(topLasts) && topLasts >= 0)) throw new ProfileError(`topLasts is the length of the hold at the top, a finite number of seconds from 0, not ${JSON.stringify(topLasts)}`);
    checkSeeds(seeds, profile.effects.length);
    checkVersion(version);
    const flash = flashing(profile);
    if (flash.length && !allowFlicker) {
      throw new ProfileError(`${flash.join(', ')} can flash, so nothing is drawn until the visitor has seen this warning and agreed. ${FLASH_WARNING}`);
    }
    const limit = gpu.limit();
    if (image.width > limit || image.height > limit) {
      throw new ProfileError(`the picture is larger than this browser's graphics limit of ${limit} pixels on a side`);
    }
    const values = profileValues(profile, intensity, overrides, seconds, hold);
    const steps = profile.effects.map((use, i) => ({ effect: use.effect, values: values[i] }));
    const info = { index: 0, seconds };
    if (sinceTop !== null) info.sinceTop = sinceTop;
    if (topLasts !== null) info.topLasts = topLasts;
    const closed = profile.closed ?? null;
    const frameOptions = { eyes, intensity, waited };
    if (closed) Object.assign(frameOptions, { closedValues: closedValues(profile, intensity, seconds, hold), light: closedLight(profile, intensity) });
    const out = renderer.render(image, steps, info, seeds ?? undefined, closed, frameOptions, version);
    last = new ImageData(out.data, out.width, out.height);
    return last;
  }

  /**
   * Waits for the pictures a parsed profile's effects load, for those whose module says `ready`, so that a render that is not live does
   * not depend on how fast they came: of the main list (FX-93), and with `closed` of what is behind closed eyes (FX-91). A failed load
   * is done too, and `signal` ends the wait.
   */
  const readyFor = (profile, closed, signal = null) => picturesReady(profile, (name) => moduleMap.get(name), signal, closed);

  /** `render(imageData, profile, intensity, overrides, options)`: a promise of an ImageData of the same size. */
  async function render(image, profile, intensity, overrides = {}, options = {}) {
    // A `version` (WB-48) gives the effects other seeds and, since PF-02, takes the profile's choices and spreads: the data is
    // versioned before it is parsed, and the parsed profile is drawn as it is.
    checkVersion(options.version ?? 0);
    needGraphics();
    const parsed = parse(versioned(profile, options.version ?? 0));
    const closed = Boolean(options.eyes); // only closed eyes show the closed list
    const draw = () => drawing(() => renderParsed(image, parsed, intensity, overrides, { ...options, waited: closed }));
    if (!(intensity > 0)) return draw();
    try {
      await readyFor(parsed, closed);
      return draw();
    } finally { picturesDone(parsed, (name) => moduleMap.get(name), closed); }
  }

  /**
   * `clip(profile, options)`: a clip of frames drawn one after another through one session, so that an effect
   * that remembers earlier frames (tracers) does. `options` takes `allowFlicker` and `seeds`, as `render` does, and
   * `blocks` (false unless given): each frame's ImageData then has `blocks: { input, output }`, the block luminance of
   * the frame's input and of what the page returned, two arrays of 18 by 32 numbers (blocks-glsl.js), for the flash
   * counter (flash.js). Nothing drawn differs.
   * `guard` (false unless given) runs the flash guard (guard.js) on the clip's frames, as the page runs it on a video:
   * each frame is drawn with the `d` that the figures up to the frame before it set, and its ImageData carries it as
   * `damp`, beside `blocks`, which `guard: true` turns on. `clip.guard` is the guard (its `d`, `stay`, `acts`, and
   * `retry()` for the visitor's button). It is off by default so that `clip` stays the reference path.
   * `frame(image, intensity, overrides, { seconds, repeat })` returns an ImageData, with `moved` beside it (FX-55: the
   * scene's move since the clip's first frame, its speed and whether the follow saw a cut, `Session.frame`'s `moved`, all 0
   * where the session keeps no follow); the session is made at the
   * first frame's size, and a frame of another size is refused. `seconds` is the frame's time and `repeat` (false
   * unless given) says the frame is a redraw of the one drawn last: the effects get `info = { index, seconds,
   * repeat }`, where `index` counts the new frames from 0. The values are read at the frame's `seconds`, so a
   * parameter with a wave moves from frame to frame. It refuses what `render` refuses, with the same
   * messages (the profile and the flash rule at once, the picture and the time at each frame).
   *
   * `testFrame(i)`, beside it on `window.sensorium`, is a promise of frame `i` (0 to 239) of the page's test video
   * (lib/test-clip.js) as a new ImageData, made by the code the test video plays with. It reads the photograph on its
   * first call. A test feeds `clip(...)` these frames at `i / 24` seconds to draw what the test video draws.
   *
   * `settle` (false unless given) applies the profile's own `settle` (FX-51, lib/settle.js) as the page's video does: each new
   * frame's effects but `blinks` are read at `intensity` times the factor the frames before it set, with the steady parameters
   * at `intensity`, and the session is asked for the follow of the run (FX-55), whose speed and cuts the settle reads. With it false, or a profile with no `settle`, nothing differs.
   * The tests that compare with the Python never pass it.
   *
   * `eyesOpen` (false unless given) says that the eyes stay open for the whole clip (DR-30): the rating page's, whose `blinks` are taken out. The effects
   * then do as the page does between two blinks far apart. The people of `apparitions` come and go within 0.3 seconds, where without it they fade over seconds, and from about
   * ten seconds on whoever would come to stand walks across instead.
   *
   * A frame throws `GraphicsLost` (lib/gpu.js, WB-68) where the graphics are lost, or were given back since the clip began: what
   * its effects remembered is gone, so the caller begins a new clip from the first frame.
   */
  function clip(profile, { allowFlicker = false, seeds, blocks = false, guard = false, version = 0, settle = false, eyesOpen = false } = {}) {
    checkVersion(version);
    const parsed = parse(versioned(profile, version)); // the version's choices and spreads (PF-02)
    checkSeeds(seeds, parsed.effects.length);
    const flash = flashing(parsed);
    if (flash.length && !allowFlicker) {
      throw new ProfileError(`${flash.join(', ')} can flash, so nothing is drawn until the visitor has seen this warning and agreed. ${FLASH_WARNING}`);
    }
    needGraphics();
    const { generation } = gpu;
    let session = null;
    let frames = 0; // the new frames taken in so far, which is the index the next one gets
    let index = 0;
    let disposed = false;
    let holds = 0; // how often `ready` was asked for: what it holds is let go of with the clip
    let waited = false; // `ready` has been waited for
    const guarding = guard ? new Guard() : null;
    const calm = settle && parsed.settle ? { rest: createSettle(parsed.settle, version), eyes: createEyes() } : null;
    const made = {
      guard: guarding,
      /** Waits for the pictures the clip's effects load, eyes open (FX-93) or closed (FX-91), so that its frames do not depend on how fast they come. `signal` (an AbortSignal) ends the wait. */
      ready: async ({ signal = null } = {}) => { holds += 1; await readyFor(parsed, true, signal); waited = !signal?.aborted; },
      frame(image, intensity, overrides = {}, { seconds = 0, repeat = false, heard = null } = {}) {
        if (disposed) throw new ProfileError('this clip has been disposed');
        if (gpu.lost || gpu.generation !== generation) throw new GraphicsLost();
        asImage(image);
        checkSeconds(seconds);
        const limit = gpu.limit();
        if (image.width > limit || image.height > limit) throw new ProfileError(`the picture is larger than this browser's graphics limit of ${limit} pixels on a side`);
        if (session && (image.width !== session.width || image.height !== session.height)) {
          throw new ProfileError(`this clip's frames are ${session.width} by ${session.height}, and this one is ${image.width} by ${image.height}`);
        }
        // `heard`: the sound's features at this frame's time (FX-35, `heardAt`, handed the parsed profile so that an entry
        // that shapes its feature (FX-56) finds its shaped series), or null for no sound.
        const values = calm
          ? settledValues(parsed, intensity, intensity * calm.rest.factor(seconds), overrides, seconds, intensity, heard)
          : profileValues(parsed, intensity, overrides, seconds, null, heard);
        if (!session) {
          gpu.trim();
          session = new Session(renderer, image.width, image.height, parsed.effects.map((use) => use.effect), seeds ?? undefined, parsed.closed ?? null, version);
        }
        session.waited = waited;
        session.eyesOpen = eyesOpen;
        if (!repeat) index = frames++;
        const info = { index, seconds, repeat };
        const damp = guarding ? guarding.begin(seconds, repeat) : 1;
        // Closed eyes (FX-47): the `closed` list's values and the field's grey at this frame, beside the main list's.
        const closing = parsed.closed ? { closedValues: closedValues(parsed, intensity, seconds, null, heard), light: closedLight(parsed, intensity) } : {};
        const out = session.frame(image, values, info, { blocks: blocks || Boolean(guarding), damp, ...closing, intensity, follow: Boolean(calm) });
        if (guarding) guarding.finish(out.blocks, seconds, repeat);
        if (calm && !repeat) calm.rest.step({ seconds, speed: out.moved.speed, cut: out.moved.cut, opened: calm.eyes.see(out.w) });
        const drawn = new ImageData(out.data, out.width, out.height);
        if (blocks || guarding) drawn.blocks = out.blocks;
        if (guarding) drawn.damp = damp;
        // FX-55: the scene's move since the clip's first frame and its speed ({ x, y, speed, cut }, `Session.frame`'s `moved`).
        drawn.moved = out.moved;
        return drawn;
      },
      dispose() {
        disposed = true;
        for (; holds > 0; holds--) picturesDone(parsed, (name) => moduleMap.get(name));
        session?.dispose();
        if (session) gpu.leave?.(); // its last frame holds nobody's sheet any more (FX-93)
        session = null;
      },
    };
    const { frame } = made;
    made.frame = (...given) => drawing(() => frame(...given));
    return made;
  }

  /** The values a profile gives at an intensity and a time (`seconds`, default 0), as `EffectUse.values` does, with the
   *  sound's features `heard` at that time (FX-35; null for none). They need no shader, so this works for every effect in
   *  the list, whether or not the page has a module for it yet. `version` (PF-02, 0 unless given) takes that version's choices
   *  and spreads first. */
  function values(profile, intensity, seconds = 0, heard = null, { version = 0 } = {}) {
    checkVersion(version);
    return profileValues(parseProfile(versionedWith(profile, version, catalogue, () => true).profile, catalogue, () => true), intensity, {}, seconds, null, heard);
  }

  /** Adds an effect at run time: its entry in the shape of web/effects.json, and its module. For tests. */
  function register(entry, module) {
    const problems = [];
    if (!entry || !SLUG.test(entry.name ?? '')) problems.push('the effect\'s name must be lower-case words joined by hyphens');
    else if (catalogue.some((e) => e.name === entry.name)) problems.push(`the page already has an effect named ${entry.name}`);
    if (!Array.isArray(entry?.params) || entry.params.some((p) => !p || typeof p.name !== 'string' || ![p.low, p.high, p.default].every(Number.isFinite))) {
      problems.push('params must be a list of {name, low, high, default, does, strength}');
    }
    if (!module || typeof module.create !== 'function') problems.push('the module must have a create(gpu) function');
    if (problems.length) throw new ProfileError(problems.join('; '));
    const complete = { summary: '', flicker: false, built_to: '', index: null, ...entry, params: entry.params.map((p) => ({ does: '', strength: false, steady: false, ...p })) };
    catalogue.push(complete);
    moduleMap.set(entry.name, module);
    listeners.forEach((listener) => listener(complete));
    return complete;
  }

  return {
    catalogue,
    soundCatalogue: soundEffects ?? [],
    parse,
    versionOf,
    versioned,
    flashing,
    renderParsed,
    gpu,
    hasModule: (name) => moduleMap.has(name),
    onRegister: (listener) => listeners.push(listener),
    lastRender: () => last,
    // The part that is put on window.sensorium.
    public: { render, clip, values, effects: catalogue, register, lastRender: () => last, testFrame },
  };
}

export { isOff };
