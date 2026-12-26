// A sitting of the rating page (WB-17, docs/RATING.md): the set of clips it shows, the frames of its two scenes, and the
// count of every clip's flashing before any clip is shown.
//
// The counting draws on a graphics context of its own, on a canvas that is never put into the document, with an api of
// its own on it (`createCounting`), so that counting draws nothing a rater sees. A clip is a `clip()` session for one
// side and scene, with the side's seeds, fed the scene's frame `i` at `i / 24` seconds, every frame in order, each once.
//
// A set (`web/rate/sets/*.json`, made by `web/tests/make_set.py`) names its profiles by file and by the sha256 of each
// file's bytes when it was made: any later change to a file, its words included, refuses the set until the helper is run
// again. The photograph is named the same way. Nothing here sends anything anywhere: every request is for a file of the
// page's own folder, by a relative address.
//
// The words of every error here are generic: they never name a profile, an effect, a file or a side, since the page that
// shows them must not (docs/work-orders/WB-17-the-rating-page.md, "Blinding").
import { createGpu, GraphicsLost } from './gpu.js';
import { createApi } from './api.js';
import { FlashCounter } from './flash.js';
import { decodePicture } from './image.js';
import { frameAt, PLACES, readPhoto } from './test-clip.js';
import modules from '../effects/index.js';

export const YIELD_EVERY = 12; // frames counted between two yields to the page, for the bar
export const AGREE = 0.5; // the most the page's figure may differ from the Python's: one swing

/** An error whose words are fit to show a rater: they name nothing of what the clips are. */
export class SittingError extends Error {}

/** A file that did not come: a request that failed, or was cut. To ask again may help. */
export class NotLoaded extends SittingError {}

/** The sha256 of some bytes, as 64 lower-case hex characters. */
export async function sha256Hex(bytes) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Gives the page a turn without a timer or an animation frame: a message to itself, which a hidden tab does not hold
 * back as it holds back timers.
 */
export function yieldToPage() {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => { channel.port1.close(); resolve(); };
    channel.port2.postMessage(null);
  });
}

/**
 * The graphics context and the api the counting draws with: a canvas made here and never put into the document, and an
 * api of its own (`createApi`) on it. Returns `{ canvas, gpu, api }`, where `api` is the part `window.sensorium` has.
 */
export async function createCounting(fetcher = fetch) {
  const canvas = document.createElement('canvas'); // never put into the document
  const gpu = createGpu(canvas);
  const response = await fetcher('effects.json');
  if (!response.ok) throw new SittingError('the list of effects could not be read');
  const effects = await response.json();
  const made = createApi({ effects, modules, gpu });
  return { canvas, gpu, api: made.public };
}

const GRAPHICS_WAIT = 3000; // milliseconds a lost context is waited for before a new one is asked for
const GRAPHICS_TRIES = 10; // how often one clip is begun again before the page gives up

/**
 * WB-68: does `work` (one clip played or counted from its first frame) and, where the graphics were lost under it, does it again
 * from the start once they are back. A read from a lost context gives zeros with no error, and the browser may tell of the
 * loss only a turn later, so what `work` gave is kept only if the context is still the one it began on. `onWait` is called at each
 * loss. A browser that refuses a new context is asked again at the next try. Any other error, and the last try's, is thrown.
 */
export async function onWholeGraphics(gpu, work, onWait = () => {}) {
  for (let tries = 1; ; tries++) {
    const { generation } = gpu;
    try {
      const result = await work();
      await yieldToPage();
      if (gpu.lost || gpu.generation !== generation) throw new GraphicsLost();
      return result;
    } catch (error) {
      if (!(error instanceof GraphicsLost) || tries >= GRAPHICS_TRIES) throw error;
      onWait();
      if (gpu.lost) {
        let takeOff;
        let timer;
        await new Promise((resolve) => {
          takeOff = gpu.onBack(resolve);
          timer = setTimeout(resolve, GRAPHICS_WAIT);
        });
        takeOff();
        clearTimeout(timer);
      }
      gpu.restart(); // does nothing where they are back; where it is refused, the next try waits and asks again
    }
  }
}

async function bytesOf(fetcher, address) {
  try {
    const response = await fetcher(address);
    if (response.ok) return await response.arrayBuffer();
  } catch { /* the request failed, or was cut on its way */ }
  throw new NotLoaded('a file of the set could not be read');
}

/**
 * Reads a set and every file it names (each profile from the set's own copies, `sets/NAME/PROFILE.json` for `sets/NAME.json`, WB-35), and checks each file's bytes against the set's sha256 of them. Returns `{ set,
 * sha256, profiles, photo, parity, places }`: the set as parsed, the sha256 of its own bytes, each profile's data by its name,
 * the photograph and the parity frame as ImageData (the parity frame is a file of `rate/`), and the
 * photographs of a set's own scenes by name (format 2; none for a set of pairs). Refuses, with generic words,
 * a set that a file no longer matches.
 */
export async function loadSet(address, fetcher = fetch) {
  const bytes = await bytesOf(fetcher, address);
  const sha256 = await sha256Hex(bytes);
  let set;
  try {
    set = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new SittingError('the set of clips could not be read');
  }
  if (![1, 2].includes(set?.format)) throw new SittingError('the set of clips is of a kind this page does not read');
  const profiles = {};
  // The set's own frozen copies of the profiles, in the folder beside the set that has the set's name (WB-35), or, for a set of
  // the drafts together (format 2, WB-74), in the one folder that such sets share.
  const folder = set.copies ? address.replace(/[^/]*$/, encodeURIComponent(set.copies)) : address.replace(/\.json$/, '');
  for (const [name, hash] of Object.entries(set.profiles)) {
    const profileBytes = await bytesOf(fetcher, `${folder}/${encodeURIComponent(name)}.json`);
    if ((await sha256Hex(profileBytes)) !== hash) throw new SittingError('the set of clips no longer matches the files it was made from, so it must be made again');
    profiles[name] = JSON.parse(new TextDecoder().decode(profileBytes));
  }
  const photoBytes = await bytesOf(fetcher, set.photo.file);
  if ((await sha256Hex(photoBytes)) !== set.photo.sha256) throw new SittingError('the set of clips no longer matches the photograph it was made from, so it must be made again');
  const photo = await decodePicture(new Blob([photoBytes], { type: 'image/png' }));
  const parity = await decodePicture(new Blob([await bytesOf(fetcher, `rate/${set.parity.file}`)], { type: 'image/png' }));
  // The page's own opening scenes that a set of format 2 is seen in (WB-74): each photograph's bytes against the set's sha256.
  const places = {};
  for (const [name, hash] of Object.entries(set.places ?? {})) {
    if (!Object.hasOwn(PLACES, name)) throw new SittingError('the set of clips names a scene this page does not have');
    if ((await sha256Hex(await bytesOf(fetcher, PLACES[name].photo))) !== hash) throw new SittingError('the set of clips no longer matches the photograph it was made from, so it must be made again');
    try { places[name] = await readPhoto(name); } catch { throw new NotLoaded('a photograph could not be read'); }
  }
  return { set, sha256, profiles, photo, parity, places };
}

/** Frame `i` of one of the page's own scenes, as its clip slides it (`TestClip`), at the set's size (WB-74). */
export function placeFrame(photo, set, i) {
  const [width, height] = set.size;
  return new ImageData(frameAt(photo, width, height, 'test-video', i / set.fps), width, height);
}

/** The profile a side draws, as data: the named profile with the effects in `without` taken out, or none for the unaltered clip. */
export function sideProfile(set, side, profiles, without = []) {
  const entry = set.sides[side];
  if (!entry) throw new SittingError('the set has no such clip');
  if (entry.profile === null) return { format: 1, name: 'unaltered', class: 'test', about: 'No effects: the clip as it is.', effects: [] };
  const data = profiles[entry.profile];
  if (!data) throw new SittingError('a profile the set names was not read');
  const out = [...(entry.without ?? []), ...without];
  return out.length ? takeOut(data, out) : data;
}

/**
 * A profile with the effects named in `out` taken out of its `effects` list, and with them each entry of a choice's option
 * that sets one of them (PF-02): such an entry would name an effect the profile no longer has, and the profile would not load.
 * An option left with nothing to set loses its `set`. The first version, which the rating page draws, takes no option's set,
 * so it is unchanged. `make_set.py`'s `profile_data` does the same.
 */
export function takeOut(data, out) {
  const taken = { ...data, effects: data.effects.filter((use) => !out.includes(use.effect)) };
  if (!Array.isArray(data.choices)) return taken;
  const gone = (entry) => entry && (entry.list ?? 'effects') === 'effects' && out.includes(entry.effect);
  taken.choices = data.choices.map((choice) => (!choice || !Array.isArray(choice.options) ? choice : {
    ...choice,
    options: choice.options.map((option) => {
      if (!option || !Array.isArray(option.set) || !option.set.some(gone)) return option;
      const { set, ...rest } = option;
      const kept = set.filter((entry) => !gone(entry));
      return kept.length ? { ...rest, set: kept } : rest;
    }),
  }));
  return taken;
}

/**
 * A profile whose eyes never close, without its `closed` list and what a choice sets there: a clip with no `blinks` shows none of it,
 * and the pictures it names would be fetched for nothing (WB-74). The open eyes' picture is the same.
 */
export function openEyed(data) {
  const { closed, ...open } = data;
  if (!Array.isArray(open.choices)) return open;
  return { ...open, choices: open.choices.map((choice) => ({ ...choice, options: choice.options.map(({ set, ...rest }) => {
    const kept = set?.filter((entry) => entry.list !== 'closed');
    return kept?.length ? { ...rest, set: kept } : rest;
  }) })) };
}

/**
 * The side's seeds for the profile `sideProfile` gives with the same `without`: the set holds one entry for each effect of the
 * profile's whole file (WB-44), and the entries of the effects taken out are taken out too. Returns null when the set holds
 * none for the side. A list that is not of the whole profile's length is refused.
 */
export function sideSeeds(set, side, profiles, without = []) {
  const entry = set.sides[side];
  if (!entry) throw new SittingError('the set has no such clip');
  const seeds = set.seeds?.[side];
  if (!seeds || !seeds.length) return null;
  const data = entry.profile === null ? { effects: [] } : profiles[entry.profile];
  if (!data) throw new SittingError('a profile the set names was not read');
  if (seeds.length !== data.effects.length) throw new SittingError('the set holds seeds that do not fit its profile, so it must be made again');
  const out = [...(entry.without ?? []), ...without];
  const kept = seeds.filter((_, i) => !out.includes(data.effects[i].effect));
  return kept.length ? kept : null;
}

/** The intensity a side is drawn at: its own, or the set's. */
export const sideIntensity = (set, side) => set.sides[side].intensity ?? set.intensity;

/** Frame `i` of a scene of the set, as an ImageData of the set's size. */
export function sceneFrame(photo, set, scene, i) {
  const [width, height] = set.size;
  return new ImageData(frameAt(photo, width, height, scene, i / set.fps), width, height);
}

/**
 * Counts one clip of the set: the side's frames of the scene, rendered in order with `blocks: true` on `api` (the
 * counting api) and fed to a `FlashCounter`, frame `i` at `i / fps` seconds, as they will be shown. Returns
 *   { output, input, python, refused, record, recorded, differs, frames, ms, kept }
 * where `output` is the output's worst block (flashes a second), `input` the input's (the largest `window.input.worstBlock`
 * over the frames), `python` the set's Python figure for the clip, and `refused` null or `'disagrees'` (the output's
 * figure differs from the Python's by more than one swing, 0.5). A clip is never refused for flashing: flashing is warned
 * of and not capped (WB-42). A side the Python does not draw (the set holds a `page` figure for it, no `python` one) is never
 * refused: `record` is `'page'`, `recorded` the set's output figure and `differs` true when the count is not within one swing
 * of it. A clip with neither figure is refused. `record` is `'python'` for a Python figure and null for neither (WB-44).
 * Options: `frames` (the set's unless given), `profiles` (each profile's data by name, as `loadSet` gives them),
 * `allowFlicker`, `keep` (frame numbers whose ImageData to return in `kept`, for the tests) and `progress(done, of)`, called
 * every YIELD_EVERY frames, when the page is also given a turn.
 */
export async function countClip(api, photo, set, scene, side, { frames = set.frames, profiles = {}, allowFlicker = false, keep = [], progress = null } = {}) {
  const began = performance.now();
  const profile = sideProfile(set, side, profiles);
  const intensity = sideIntensity(set, side);
  const seeds = sideSeeds(set, side, profiles);
  const made = api.clip(profile, { seeds, blocks: true, allowFlicker });
  const counter = new FlashCounter();
  let input = 0;
  const kept = {};
  try {
    await made.ready(); // FX-91: what is behind closed eyes has come before the first frame
    for (let i = 0; i < frames; i++) {
      const seconds = i / set.fps;
      const drawn = made.frame(sceneFrame(photo, set, scene, i), intensity, {}, { seconds });
      const figures = counter.push(drawn.blocks, seconds);
      if (figures.window.input.worstBlock > input) input = figures.window.input.worstBlock;
      if (keep.includes(i)) kept[i] = drawn;
      if ((i + 1) % YIELD_EVERY === 0 || i === frames - 1) {
        progress?.(i + 1, frames);
        await yieldToPage();
      }
    }
  } finally {
    made.dispose();
  }
  const output = counter.worst.output.worstBlock;
  const python = set.python?.[scene]?.[side] ?? null;
  const page = set.page?.[scene]?.[side] ?? null;
  const within = (figures) => Math.abs(output - figures.output) <= AGREE;
  let refused = null;
  let record = null;
  let recorded = null;
  let differs = false;
  if (python) {
    record = 'python';
    recorded = python.output;
    if (!within(python)) refused = 'disagrees';
  } else if (page) {
    // A side only the page draws has no Python render to be held to: it is shown whatever its count, and a count far from the
    // record is told in the saved file (WB-44).
    record = 'page';
    recorded = page.output;
    differs = !within(page);
  } else {
    refused = 'disagrees';
  }
  return { scene, side, output, input, python, refused, record, recorded, differs, frames, ms: performance.now() - began, kept };
}

/**
 * The parity frame: the page's render of the set's parity scene at its second through its side, against the Python's
 * (`parity.png`). Returns `{ max, mean }`, the largest and the mean difference in levels over the red, green and blue
 * of every pixel.
 */
export async function parityOf(api, loaded) {
  const { set, profiles, photo, parity } = loaded;
  const { scene, side, seconds } = set.parity;
  const i = Math.round(seconds * set.fps);
  const image = sceneFrame(photo, { ...set, size: set.parity.size ?? set.size }, scene, i); // a set of format 2 gives this frame a size of its own (WB-74)
  const without = set.parity.without ?? []; // effects left out of this frame only (WB-44): the profile's prototypes for a side only the page draws
  const drawn = await api.render(image, sideProfile(set, side, profiles, without), sideIntensity(set, side), {}, { seconds: i / set.fps, seeds: sideSeeds(set, side, profiles, without), allowFlicker: true });
  if (drawn.width !== parity.width || drawn.height !== parity.height) throw new SittingError('the parity frame is not of the set\'s size');
  let max = 0;
  let total = 0;
  for (let p = 0; p < drawn.data.length; p += 4) {
    for (let k = 0; k < 3; k++) {
      const d = Math.abs(drawn.data[p + k] - parity.data[p + k]);
      total += d;
      if (d > max) max = d;
    }
  }
  return { max, mean: total / ((drawn.data.length / 4) * 3) };
}
