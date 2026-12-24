// The apparitions module as it was before FX-90, byte for byte but for the address of one import and this line: people.test.mjs holds the module with `people` at 0 to its pixels.
// Apparitions (FX-40), a page prototype (HK-02): things that come and go in a dim room. Dark standing figures, small
// dark figures walking away, pale spiders and small dark insects, each drawn by this module's own code. Effect Index
// entry: external hallucination (docs/EFFECTS.md links it); this is a plain name for the things of the deliriant
// references, which the entry's levels describe in other words. Every figure here is a second model's by eye (the table
// of docs/exchange/002-deliriant-rooms.reply.md, docs/REFERENCES.md) or guessed; nobody has rated it.
//
// When (in script, in 64-bit numbers, from the hash of lib/hash.js and the effect's seed):
// - STREAMS lists ten streams: three of figures, one of walkers, two of spiders, four of insects. Each stream is a row of
//   events one after another: event n's fade in, hold, fade out and the gap after it come from the hash of (stream, n).
//   The first stream of figures starts its next event while the one before fades out, so that a figure is nearly
//   always there.
// - The events of all the streams are laid in order of their start, from 30 seconds before 0, and an event is let on
//   only while fewer than `capOf(busy)` are on; one that finds them full waits until the first of them ends. So no more
//   than the cap are ever on screen. Every stream takes part whatever is on (FX-54; until then only the kinds whose
//   strength was above 0 did, and the schedule was laid again when one turned on, so that things popped in mid-life): a
//   kind at 0 is not shown, and its things hold places under the cap, so that a kind on alone at `busy` under 1 shows
//   fewer things than it did. The list is kept, and what is drawn depends only on the frame's seconds, so a clip can be
//   sought.
// - A kind's strength makes its things fainter and fewer: each event has its own number p, and is drawn at a share
//   clamp((strength - 0.6 p) / 0.4, 0, 1) of its solidity. At 1 every event is drawn whole.
// - A still picture (a render whose info has no `repeat`) is drawn at STILL_AT seconds of the schedule.
//
// Where: on the first frame a thing is drawn, the module reads the scene's coarse light (the input in linear light,
// box-averaged and blurred by a Gaussian of a twentieth of the height, so that it reaches about a tenth), takes 16
// candidate places from the hash in the kind's part of the frame (figures and walkers with their feet in the lower 0.4,
// spiders near the sides, insects anywhere), keeps those whose light is under the frame's quantile 0.5 - 0.4 * `dark`,
// leaves out those so near black (under a fifth of that light) that a dark thing would not show while any other is
// left, prefers those clear of the things already on screen, and takes one of the three darkest by the hash. A thing with no
// such place is not drawn. It keeps its place for its life; a walker walks from it, a spider creeps from it, an insect
// darts across it.
//
// Where the camera moves (FX-45): the session's one follow (lib/follow.js, kept by lib/render.js's Session since WB-52),
// read from every new frame before any effect and handed to this one as `info.moved` on every frame, on or off
// (`observe`), says how far the scene has moved on the screen. Each place keeps the follow's answer of the frame it
// was found in, and the thing is drawn at its place plus how far the scene has moved since, so that it stays on the wall
// it was put on. Since FX-72 the follow's answer has a turn and a zoom about the frame's middle as well: a thing's pose is
// worked out from its place as found (`poseOf`) and carried by `carry` (lib/follow.js) from the follow's answer then to
// the one now (`carriedPose`), its middle carried, its size times the zoom since and its turn the turn since, so that a
// figure turns about its middle and a walker's, spider's or insect's path turns and scales with the room. Where the turn
// since is exactly 0 and the zoom exactly 1 the place is moved by the shift alone, as before FX-72. The follow is good
// to about 2 degrees of turn a frame, so a thing can still slip against the wall on a faster turn or a walk forward
// that the follow takes for a zoom. A thing whose middle as drawn in this frame (`middleOf`: an insect's along its dart, a walker's
// as it walks) is further outside the frame than its own size is not drawn, does
// not count toward the most drawn at once and is not in the way of a new place; its place is kept, so it comes back if
// the camera does.
//
// How it is laid on: in linear light. A dark thing multiplies the light under it by one less its share, so the room's
// grain still shows through it. A spider is mixed toward a pale grey a little brighter than the room's coarse light
// where it sits, which carries half of the grain under it: where its place was found, or, for a spider that scuttles,
// where its middle is drawn in this frame (FX-54). Every edge is softened by the thing's own soft edge plus
// `blur` (a part of the height), so that a thing can be as soft as the room it is in. A dark thing (a figure, a walker or
// an insect) has a faint pale rim just outside its body, from its edge out to twice its soft edge, added light (so that
// it shows on black) times its share: RIM_LIGHT where the coarse light at its place is 0, none from RIM_UNTIL up, so that
// on lit ground it is as before (DR-11, guessed). RIM_LIGHT was 0.02 until 2026-12-07, when the main session halved it:
// on a dim apartment walk the rim read as a glowing outline round each figure, like a cut-out. Since later that night it
// is never more than RIM_GROUND times the light of the ground under it, so that, as at the edge of a real dark shape, the
// ground is lit and black is not: on black the rim adds nothing, and a figure that walks onto black is lost in it (on the
// apartment walk a walker crossing a black door frame wore a pale outline, guessed).
//
// Flashing: nothing but an insect (under 0.04 of the height) comes or goes in under 0.4 seconds.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { grainHash } from '../lib/hash.js';
import { movedOf, carry, carried } from '../lib/follow.js';
import { blurPass, kernelOf } from '../effects/visual-acuity-suppression.js';

export const prototype = true;

/** The hash's stream number for this effect's numbers. */
const K = 41;

/** The kinds, in the order of the parameters. */
export const KINDS = ['figures', 'walkers', 'spiders', 'insects'];

/** The streams of events, each of one kind. */
export const STREAMS = [
  'figures', 'figures', 'figures',
  'walkers',
  'spiders', 'spiders',
  'insects', 'insects', 'insects', 'insects',
];

/** The most things drawn at once, one pass each (the cap at `busy` 1 is 5). */
export const SLOTS = 8;

/** A dark thing's rim (DR-11, guessed): the linear light it adds at full, and the coarse light at its place from which
 *  it adds none. */
export const RIM_LIGHT = 0.01;
export const RIM_UNTIL = 0.05;
/** The most a dark thing's rim adds, as a part of the light of the ground under it (guessed, 2026-12-07): on black,
 *  nothing. */
export const RIM_GROUND = 1.2;

/** The seconds of the schedule a still picture shows. */
export const STILL_AT = 5;

/** The schedule is laid from this many seconds before 0, so that a clip opens with things already there. */
const LEAD = 30;

/** The longest life of any event, in seconds: a spider's, 2 + 14 + 2 (a figure's is 1 + 4.5 + 1 since FX-54; a walker's
 *  0.6 + 4 + 0.8). */
const LONGEST = 18;

/** The most things on screen at once for `busy` (0 to 1): 1 to 5. */
export function capOf(busy) {
  return 1 + Math.round(4 * Math.min(Math.max(busy, 0), 1));
}

const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const smooth = (x) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** A number from 0 up to 1 for field `f` of event `n` of stream `s`. */
const hashOf = (seed, s, n, f) => grainHash(s, n, f, seed, K) / 2 ** 32;

/** The times of event `n` of stream `s` and the gap after it (seconds), and its own numbers. */
export function eventOf(seed, s, n) {
  const kind = STREAMS[s];
  const u = (f) => hashOf(seed, s, n, f);
  let fin;
  let hold;
  let fout;
  let gap;
  if (kind === 'figures') {
    fin = 0.5 + 0.5 * u(0);
    // Held 1 to 4.5 seconds (FX-54; was 1 to 10): the second model read 1.2 to 5.5 in five works, median 2.5 (replies 049
    // and 050), guessed for the page.
    hold = 1 + 3.5 * u(1);
    fout = 0.5 + 0.5 * u(2);
    // The first stream starts its next figure while this one fades out.
    gap = s === 0 ? -fout * (0.3 + 0.6 * u(3)) : 0.5 + 5.5 * u(3);
  } else if (kind === 'walkers') {
    fin = 0.6;
    // Held 2.2 to 4 seconds (FX-54; was 3 to 6), from the second model's readings (replies 049 and 050), guessed for the page.
    hold = 2.2 + 1.8 * u(1);
    fout = 0.8;
    gap = 3 + 9 * u(3);
  } else if (kind === 'spiders') {
    fin = 1 + u(0);
    hold = 4 + 10 * u(1);
    fout = 1 + u(2);
    // 6 to 18 seconds apart (FX-54; was 12 to 35): reply 050 saw one scuttling spider in 90 seconds. From the second
    // model's readings (replies 049 and 050), guessed for the page.
    gap = 6 + 12 * u(3);
  } else {
    // An insect: in and out over 0.05 seconds, seen 0.5 to 1.7 seconds (FX-54; was under half a second). From the second
    // model's readings (replies 049 and 050: 0.5 to 2.5 seconds in the works, median 1.1), guessed for the page.
    fin = 0.05;
    hold = 0.4 + 1.2 * u(1);
    fout = 0.05;
    gap = 0.4 + 3.1 * u(3);
  }
  return { seed, s, n, kind, fin, hold, fout, gap, p: u(4), look: [u(5), u(6), u(7), u(8), u(9), u(10)], pick: u(11) };
}

/**
 * The schedule of one render: the events let on, laid in order of their start and kept as they are worked out. Every
 * stream takes part whatever is on (FX-54), so that a kind that turns on, or off, changes no other kind's things; `cap`
 * is the most on screen at once, and a change of it lays the schedule again from the first.
 */
export class Schedule {
  constructor(seed) {
    this.seed = seed;
    this.key = null;
  }

  reset(cap) {
    this.key = cap;
    this.cap = cap;
    this.events = []; // let on, in order of start
    this.alive = []; // the ends of those let on that may still be on, at the walk's time
    // Each stream opens at its own time in the LEAD before 0.
    this.pending = STREAMS.map((kind, s) => ({ n: 0, start: -LEAD + 10 * hashOf(this.seed, s, 0, 20) }));
  }

  /** Lays the schedule until every stream's next start is after `seconds`. */
  extend(seconds) {
    for (;;) {
      let s = -1;
      for (let i = 0; i < this.pending.length; i++) {
        const q = this.pending[i];
        if (q && (s < 0 || q.start < this.pending[s].start)) s = i;
      }
      if (s < 0 || this.pending[s].start > seconds) return;
      const q = this.pending[s];
      this.alive = this.alive.filter((end) => end > q.start);
      if (this.alive.length >= this.cap) {
        // Full: this event waits until the first of those on ends.
        q.start = Math.min(...this.alive);
        continue;
      }
      const e = eventOf(this.seed, s, q.n);
      e.start = q.start;
      e.end = q.start + e.fin + e.hold + e.fout;
      this.events.push(e);
      this.alive.push(e.end);
      q.n += 1;
      q.start = e.end + e.gap;
    }
  }

  /** The events on at `seconds` (start at or before it, end after it). */
  at(seconds, cap) {
    if (cap !== this.key) this.reset(cap);
    this.extend(seconds);
    const list = this.events;
    // The last event that starts at or before the time, by halves; then back over those that may still be on.
    let low = -1;
    let high = list.length;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (list[middle].start <= seconds) low = middle;
      else high = middle;
    }
    const found = [];
    for (let i = low; i >= 0 && list[i].start > seconds - LONGEST - 1; i--) {
      if (list[i].end > seconds) found.push(list[i]);
    }
    return found.reverse();
  }
}

/** How much of an event shows at `seconds`, 0 to 1, before its kind's strength and solidity. */
export function envelope(e, seconds) {
  const since = seconds - e.start;
  if (since <= 0 || seconds >= e.end) return 0;
  if (since < e.fin) return smooth(since / e.fin);
  if (since <= e.fin + e.hold) return 1;
  return smooth((e.end - seconds) / e.fout);
}

/** The share of an event's solidity that its kind's strength draws. */
export const weightOf = (strength, p) => clamp01((strength - 0.6 * p) / 0.4);

/** How solid a thing is at full show: the ranges of the order's table. */
export function solidOf(e) {
  const r = e.look[0];
  if (e.kind === 'figures') return 0.5 + 0.3 * r;
  if (e.kind === 'walkers') return 0.7 + 0.15 * r;
  if (e.kind === 'spiders') return 0.25 + 0.2 * r;
  return 0.8;
}

/** Its size, a part of the frame's height: a figure's or walker's height, a spider's span, an insect's length. */
export function sizeOf(e) {
  const r = e.look[1];
  if (e.kind === 'figures') return (0.26 + 0.29 * r) * (e.far ?? 1);
  if (e.kind === 'walkers') return 0.14 + 0.06 * r;
  if (e.kind === 'spiders') return 0.12 + 0.06 * r;
  return 0.015 + 0.02 * r;
}

/** The kinds that take part, from the values. */
const onOf = (values) => new Set(KINDS.filter((k) => values[k] > 0));

/**
 * The things on screen at `seconds` by the schedule alone (before a place is found for them): each event with how
 * much of it shows (`share`, its envelope times its kind's weight times its solidity). For the tests, and the draw.
 */
export function onScreen(schedule, seconds, values) {
  const cap = capOf(values.busy);
  const on = onOf(values);
  if (on.size === 0) return [];
  // The things of a kind that is off hold their places under the cap, and are not shown (FX-54).
  return schedule
    .at(seconds, cap)
    .filter((e) => on.has(e.kind))
    .map((e) => ({ e, share: envelope(e, seconds) * weightOf(values[e.kind], e.p) * solidOf(e) }))
    .filter((t) => t.share > 0);
}

/** The light of the coarse picture `grid` ({ w, h, step, lum }) at a pixel (x across, y down from the top). */
export function lightAt(grid, x, y) {
  const gx = Math.min(Math.max(x / grid.step - 0.5, 0), grid.w - 1);
  const gy = Math.min(Math.max(y / grid.step - 0.5, 0), grid.h - 1);
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const x1 = Math.min(x0 + 1, grid.w - 1);
  const y1 = Math.min(y0 + 1, grid.h - 1);
  const fx = gx - x0;
  const fy = gy - y0;
  const at = (i, j) => grid.lum[j * grid.w + i];
  return (at(x0, y0) * (1 - fx) + at(x1, y0) * fx) * (1 - fy) + (at(x0, y1) * (1 - fx) + at(x1, y1) * fx) * fy;
}

/** The light below which a place must be: the frame's quantile 0.5 - 0.4 * dark of the coarse light. */
export function limitOf(grid, dark) {
  const sorted = Float64Array.from(grid.lum).sort();
  const q = 0.5 - 0.4 * clamp01(dark);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
}

const CANDIDATES = 16;

/** A place under this share of the limit is too near black for a dark thing to show on. */
export const SHOWS = 0.2;

/**
 * A place for event `e` in a frame of `width` by `height`, by the coarse light `grid`: { x, y } its centre in pixels
 * (y down from the top), and `light` there, or null where no candidate is dark enough. `others` are the centres and
 * sizes (pixels) of the things on screen.
 */
export function placeOf(e, grid, width, height, dark, others, seed) {
  const limit = limitOf(grid, dark);
  const size = sizeOf(e) * height;
  const found = [];
  for (let c = 0; c < CANDIDATES; c++) {
    const a = hashOf(seed, e.s, e.n, 40 + 2 * c);
    const b = hashOf(seed, e.s, e.n, 41 + 2 * c);
    let x;
    let y;
    if (e.kind === 'figures' || e.kind === 'walkers') {
      // The feet in the lower 0.4 of the frame, the head inside it; the centre is half a height above the feet.
      const half = 0.17 * size;
      x = half + a * (width - 2 * half);
      const feet = Math.max(0.6 * height, size + 0.02 * height) + b * (0.98 * height - Math.max(0.6 * height, size + 0.02 * height));
      y = feet - size / 2;
    } else if (e.kind === 'spiders') {
      // Near the sides: the outer fifth and a bit of each side.
      const side = a < 0.5 ? a * 2 : (a - 0.5) * 2;
      const across = 0.03 + 0.2 * side;
      x = (a < 0.5 ? across : 1 - across) * width;
      y = (0.1 + 0.8 * b) * height;
    } else {
      x = (0.05 + 0.9 * a) * width;
      y = (0.08 + 0.87 * b) * height;
    }
    const light = lightAt(grid, x, y);
    if (!(light < limit)) continue;
    const clear = others.every((o) => Math.hypot(o.x - x, o.y - y) > 0.5 * (o.size + size));
    found.push({ x, y, light, clear });
  }
  if (found.length === 0) return null;
  // A dark thing on a place near black would not show: such a place (under SHOWS of the limit, light for a pale spider
  // aside) is taken only when there is no other.
  let pool = e.kind === 'spiders' ? found : found.filter((f) => f.light >= SHOWS * limit);
  if (pool.length === 0) pool = found;
  if (pool.some((f) => f.clear)) pool = pool.filter((f) => f.clear);
  pool.sort((p, q) => p.light - q.light);
  const take = pool[Math.min(pool.length - 1, Math.floor(e.pick * Math.min(3, pool.length)))];
  return { x: take.x, y: take.y, light: take.light, limit };
}

/** The candidates `standAgainst` weighs. */
const LOOKOUTS = 64;

/** How much lighter than its feet what is behind a figure must be for it to stand there (`standAgainst`). */
export const BEHIND = 1.3;

/**
 * A place for a standing figure where it shows (FX-79): its feet on darker ground and its upper half before something
 * lighter, a wall, a window, a gap in the trees or a skyline. The higher its feet are in the frame, the farther off it
 * stands and the smaller it is. Returns `{ x, y, light, limit, far }`, `far` its size as a part of what it would be, or null
 * where nothing is lighter behind (`BEHIND`): it then takes a place of `placeOf`. One of the four best is taken by the hash.
 */
export function standAgainst(e, grid, width, height, others, seed) {
  const found = [];
  let mean = 0;
  for (const v of grid.lum) mean += v / grid.lum.length;
  for (let c = 0; c < LOOKOUTS; c++) {
    const feet = (0.3 + 0.68 * hashOf(seed, e.s, e.n, 201 + 2 * c)) * height;
    const far = Math.min(Math.max((feet / height - 0.12) / 0.75, 0.3), 1);
    const size = (0.26 + 0.29 * e.look[1]) * far * height;
    const half = 0.17 * size;
    const x = half + hashOf(seed, e.s, e.n, 200 + 2 * c) * (width - 2 * half);
    if (feet - size < 0.03 * height) continue;
    const under = lightAt(grid, x, feet);
    let behind = 0;
    for (const up of [0.45, 0.65, 0.85]) for (const side of [-0.16, 0.16]) behind += lightAt(grid, x + side * size, feet - up * size) / 6;
    // Lighter behind than below, and light enough to show a dark thing at all.
    if (behind < BEHIND * under || behind < 0.7 * mean) continue;
    const y = feet - size / 2;
    if (!others.every((o) => Math.hypot(o.x - x, o.y - y) > 0.5 * (o.size + size))) continue;
    found.push({ x, y, light: under, limit: behind, far, shows: behind / (under + 0.1 * mean) });
  }
  if (found.length === 0) return null;
  found.sort((p, q) => q.shows - p.shows);
  const take = found[Math.min(found.length - 1, Math.floor(4 * e.pick))];
  return { x: take.x, y: take.y, light: take.light, limit: take.limit, far: take.far };
}

/** For the tests: where things are drawn on the last frame drawn, { key, kind, x, y, light, limit, pose, kept } each (`key`
 *  the thing's own name in `places`, `pose` how it moves by `postureOf`, `kept` what it kept when its place was found). */
export const seen = { placed: [] };

// The input in linear light, averaged over boxes of uStep by uStep pixels (the part of a box outside the frame is left out).
const TO_LINEAR_SMALL = `
uniform sampler2D uImage;
uniform int uStep;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 size = textureSize(uImage, 0);
  ivec2 corner = ivec2(gl_FragCoord.xy) * uStep;
  vec3 sum = vec3(0.0);
  float count = 0.0;
  for (int y = 0; y < uStep; y++) {
    for (int x = 0; x < uStep; x++) {
      ivec2 at = corner + ivec2(x, y);
      if (at.x < size.x && at.y < size.y) {
        sum += srgbToLinear(texelFetch(uImage, at, 0).rgb);
        count += 1.0;
      }
    }
  }
  outColour = vec4(sum / max(count, 1.0), 1.0);
}`;

/**
 * The coarse light of a picture, for an effect that must find a place by the scene's light (FX-52 reads it too): a
 * function `(input, width, height) => { w, h, step, lum }` with rows from the top, drawn by `gpu` and read back once a
 * call. The picture is taken in linear light, box-averaged over about a thirty-sixth of the height and blurred by a
 * Gaussian of a twentieth of the height.
 */
export function coarseLightOf(gpu) {
  const toSmall = gpu.program('apparitions/to-small', TO_LINEAR_SMALL);
  const blur = gpu.program('apparitions/blur', blurPass(false));
  return function coarseLight(input, width, height) {
    const step = Math.max(1, Math.round(height / 36));
    const sw = Math.ceil(width / step);
    const sh = Math.ceil(height / step);
    const small = gpu.acquire(sw, sh, 'rgba32f');
    const wide = gpu.acquire(sw, sh, 'rgba32f');
    const light = gpu.acquire(sw, sh, 'rgba32f');
    gpu.pass({ program: toSmall, inputs: { uImage: input }, uniforms: { uStep: step }, target: small });
    const k = kernelOf((0.05 * height) / step);
    const shared = { uSigma: k.sigma, uRadius: k.radius, uNorm: k.norm };
    gpu.pass({ program: blur, inputs: { uImage: small }, uniforms: { ...shared, uStep: [1, 0] }, target: wide });
    gpu.pass({ program: blur, inputs: { uImage: wide }, uniforms: { ...shared, uStep: [0, 1] }, target: light });
    const floats = gpu.readFloats(light);
    gpu.release(small);
    gpu.release(wide);
    gpu.release(light);
    const lum = new Float64Array(sw * sh);
    // The texture's row 0 is the top of the picture (lib/gpu.js uploads the first row of the picture there).
    for (let row = 0; row < sh; row++) {
      for (let x = 0; x < sw; x++) {
        const i = 4 * (row * sw + x);
        const j = row * sw + x;
        lum[j] = 0.2126 * floats[i] + 0.7152 * floats[i + 1] + 0.0722 * floats[i + 2];
      }
    }
    return { w: sw, h: sh, step, lum };
  };
}

const FRAGMENT = `
uniform sampler2D uImage;
uniform vec3 uAnchor;        // a figure's or walker's feet, a spider's or insect's middle (pixels, rows from the top), and its size (pixels)
uniform float uShare;        // how much of it shows
uniform int uKind;           // 0 figure, 1 walker, 2 spider, 3 insect, 4 a figure walking across the room (FX-53)
uniform float uAngle;        // the turn of a spider or insect (radians)
uniform float uPhase;        // a walker's stride
uniform float uSway;         // a figure's lean, in parts of its height at its head
uniform vec2 uLook;          // two shape numbers, 0 to 1
uniform float uLum;          // the coarse light's luminance where it was placed
uniform float uTime;         // seconds since it began
uniform vec3 uPale;          // a spider's pale grey, in linear light
uniform float uSoft;         // the extra softness, pixels
uniform float uFacing;       // a figure walking across: 1 facing right, -1 left (FX-53)
uniform vec2 uHead;          // a stirring figure's head offset, in parts of its height (FX-53)
uniform vec2 uArms;          // a stirring figure's right and left arm swung out, radians (FX-53)
uniform float uLean;         // a stirring figure's extra lean, already in uSway; here only to widen what is near (FX-53)
uniform vec2 uLegs;          // a scuttling spider's legs: their phase (radians) and swing (degrees); swing 0 for today's (FX-53)
uniform vec3 uStride1;       // a figure walking across: its first leg's thigh angle, knee bend and the arm on its side, radians, forward + (FX-53, the arm FX-54)
uniform vec3 uStride2;       // and its second leg's
uniform float uTurn;         // a figure's, walker's or strider's turn about its anchor, radians, clockwise on the screen (FX-72)
out vec4 outColour;
${COLOUR_GLSL}
${HASH_GLSL}

// Signed distances (negative inside).
float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
// A capsule from a (radius ra) to b (radius rb), tapered.
float sdTaper(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float sdEllipse(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return (length(q) - 1.0) * min(r.x, r.y);
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

// Smooth value noise from the hash, about one bump a unit.
float noise(vec2 p, int k) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  ivec2 c = ivec2(i);
  float a = float(grainHash(c.x, c.y, 0, 0, k)) / 4294967296.0;
  float b = float(grainHash(c.x + 1, c.y, 0, 0, k)) / 4294967296.0;
  float d = float(grainHash(c.x, c.y + 1, 0, 0, k)) / 4294967296.0;
  float e = float(grainHash(c.x + 1, c.y + 1, 0, 0, k)) / 4294967296.0;
  return mix(mix(a, b, f.x), mix(d, e, f.x), f.y);
}

// A standing figure, q in parts of its height from its feet (x across, y up). Head, neck, rounded shoulders, arms close
// to the body, a body that narrows to nothing at the floor. Returns the distance.
float figure(vec2 q, vec2 look) {
  float wide = 0.9 + 0.25 * look.x;        // shoulders
  float robe = look.y;                      // 0 a narrow body, 1 a wider robe-like fall
  float d = sdEllipse(q, vec2(0.0, 0.885), vec2(0.058, 0.07));
  d = smin(d, sdTaper(q, vec2(0.0, 0.80), vec2(0.0, 0.85), 0.034, 0.03), 0.02);
  d = smin(d, sdEllipse(q, vec2(0.0, 0.715), vec2(0.135 * wide, 0.075)), 0.04);
  d = smin(d, sdTaper(q, vec2(0.0, 0.68), vec2(0.0, 0.47), 0.105 * wide, 0.085 + 0.02 * robe), 0.04);
  d = smin(d, sdTaper(q, vec2(0.0, 0.48), vec2(0.0, 0.02), 0.085 + 0.02 * robe, 0.02 + 0.05 * robe), 0.04);
  // Arms that hang a little apart from the body.
  d = smin(d, sdTaper(q, vec2(0.118 * wide, 0.70), vec2(0.13 * wide, 0.43), 0.032, 0.024), 0.025);
  d = smin(d, sdTaper(q, vec2(-0.118 * wide, 0.70), vec2(-0.13 * wide, 0.43), 0.032, 0.024), 0.025);
  return d;
}

// A standing figure that stirs (FX-53): as figure(), with the head moved by head (the neck's top follows it) and each
// arm swung out about its shoulder by arms (right, left; radians).
float figureMoving(vec2 q, vec2 look, vec2 head, vec2 arms) {
  float wide = 0.9 + 0.25 * look.x;
  float robe = look.y;
  float d = sdEllipse(q, vec2(0.0, 0.885) + head, vec2(0.058, 0.07));
  d = smin(d, sdTaper(q, vec2(0.0, 0.80), vec2(0.0, 0.85) + head, 0.034, 0.03), 0.02);
  d = smin(d, sdEllipse(q, vec2(0.0, 0.715), vec2(0.135 * wide, 0.075)), 0.04);
  d = smin(d, sdTaper(q, vec2(0.0, 0.68), vec2(0.0, 0.47), 0.105 * wide, 0.085 + 0.02 * robe), 0.04);
  d = smin(d, sdTaper(q, vec2(0.0, 0.48), vec2(0.0, 0.02), 0.085 + 0.02 * robe, 0.02 + 0.05 * robe), 0.04);
  vec2 sr = vec2(0.118 * wide, 0.70);
  vec2 sl = vec2(-0.118 * wide, 0.70);
  vec2 hr = vec2(0.13 * wide, 0.43) - sr;
  vec2 hl = vec2(-0.13 * wide, 0.43) - sl;
  float cr = cos(arms.x), sr2 = sin(arms.x), cl = cos(-arms.y), sl2 = sin(-arms.y);
  hr = vec2(hr.x * cr - hr.y * sr2, hr.x * sr2 + hr.y * cr);
  hl = vec2(hl.x * cl - hl.y * sl2, hl.x * sl2 + hl.y * cl);
  d = smin(d, sdTaper(q, sr, sr + hr, 0.032, 0.024), 0.025);
  d = smin(d, sdTaper(q, sl, sl + hl, 0.032, 0.024), 0.025);
  return d;
}

// A figure walking across the room (FX-53), seen from the side and facing +x, q as for a figure. step is the phase of
// its stride: one leg cycle a turn of 2 pi, two steps. Legs from the hip at 0.47, each a thigh and a shin, at the angles
// the script works out (strideOf: a planted foot keeps still, the knee of the leg coming forward bent as its foot lifts);
// arms swinging against the legs at the angles strideOf gives (1.1 times the leg's angle since FX-54, so that they show
// out of the body; 0.6 before); a body narrower than a standing figure's, leaning forward 3 degrees; a bob of 0.01, twice
// a stride.
float strider(vec2 q, float step, vec2 look, vec3 leg1, vec3 leg2) {
  q.y -= 0.01 * abs(sin(step));             // up as the legs pass each other (a quarter of the cycle on from apart)
  vec2 hip = vec2(0.0, 0.47);
  vec2 up = vec2(sin(radians(3.0)), cos(radians(3.0)));
  vec2 shoulder = hip + 0.245 * up;
  float d = sdEllipse(q, shoulder + 0.165 * up + vec2(0.012, 0.0), vec2(0.056, 0.068));
  d = smin(d, sdTaper(q, shoulder, shoulder + 0.11 * up + vec2(0.008, 0.0), 0.03, 0.027), 0.02);
  d = smin(d, sdEllipse(q, shoulder - vec2(0.0, 0.01), vec2(0.07 + 0.01 * look.x, 0.065)), 0.04);
  d = smin(d, sdTaper(q, shoulder - vec2(0.0, 0.02), hip, 0.068, 0.062 + 0.008 * look.y), 0.04);
  for (int i = 0; i < 2; i++) {
    float swing = i == 0 ? leg1.x : leg2.x; // forward is +
    float knee = i == 0 ? leg1.y : leg2.y;  // bent as the foot lifts
    vec2 k = hip + 0.235 * vec2(sin(swing), -cos(swing));
    vec2 f = k + 0.235 * vec2(sin(swing - knee), -cos(swing - knee));
    d = smin(d, sdTaper(q, hip, k, 0.05, 0.036), 0.02);
    d = smin(d, sdTaper(q, k, f, 0.036, 0.026), 0.015);
    d = min(d, sdTaper(q, f, f + vec2(0.05, -0.005), 0.022, 0.016));
    // The arm on this side swings against its leg.
    float arm = i == 0 ? leg1.z : leg2.z;
    float bend = radians(12.0) * clamp(0.5 + 2.0 * arm, 0.0, 1.0); // the elbow bends more as the arm comes forward
    vec2 a = shoulder - vec2(0.0, 0.02);
    vec2 elbow = a + 0.14 * vec2(sin(arm), -cos(arm));
    vec2 hand = elbow + 0.13 * vec2(sin(arm + bend), -cos(arm + bend));
    d = smin(d, sdTaper(q, a, elbow, 0.03, 0.025), 0.02);
    d = smin(d, sdTaper(q, elbow, hand, 0.025, 0.02), 0.015);
  }
  return d;
}

// A small figure walking away, seen from behind, q as for a figure. step is the phase of its stride.
float walker(vec2 q, float step) {
  float s = sin(step);
  q.y -= 0.012 * abs(cos(step));            // the bob: up at each step
  float d = sdEllipse(q, vec2(0.0, 0.89), vec2(0.06, 0.07));
  d = smin(d, sdEllipse(q, vec2(0.0, 0.72), vec2(0.125, 0.07)), 0.04);
  d = smin(d, sdTaper(q, vec2(0.0, 0.70), vec2(0.0, 0.47), 0.1, 0.075), 0.04);
  // Legs: the lifted foot comes up and a little in.
  float lift1 = 0.07 * max(s, 0.0);
  float lift2 = 0.07 * max(-s, 0.0);
  d = smin(d, sdTaper(q, vec2(0.04, 0.49), vec2(0.05 - 0.01 * lift1 / 0.07, 0.03 + lift1), 0.04, 0.028), 0.02);
  d = smin(d, sdTaper(q, vec2(-0.04, 0.49), vec2(-0.05 + 0.01 * lift2 / 0.07, 0.03 + lift2), 0.04, 0.028), 0.02);
  // Arms that swing a little against the legs.
  d = smin(d, sdTaper(q, vec2(0.115, 0.71), vec2(0.13, 0.46 + 0.03 * max(-s, 0.0)), 0.03, 0.022), 0.02);
  d = smin(d, sdTaper(q, vec2(-0.115, 0.71), vec2(-0.13, 0.46 + 0.03 * max(s, 0.0)), 0.03, 0.022), 0.02);
  return d;
}

// A spider seen from above, q in parts of its span from its middle, its head toward +y. Returns the body's distance in
// x and the legs' in y.
vec2 spider(vec2 q, vec2 look, float t) {
  float body = sdEllipse(q, vec2(0.0, -0.13), vec2(0.105 + 0.03 * look.x, 0.145 + 0.03 * look.x));
  body = smin(body, sdEllipse(q, vec2(0.0, 0.07), vec2(0.07, 0.08)), 0.015);
  float legs = 1e3;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    // From the front pair, pointing forward, to the back pair, pointing back.
    float angle;
    if (uLegs.y > 0.0) angle = radians(58.0 - 36.0 * fi + uLegs.y * sin(uLegs.x + 1.7 * fi + 6.0 * look.y));
    else angle = radians(58.0 - 36.0 * fi + 4.0 * sin(0.7 * t + 1.7 * fi + 6.0 * look.y));
    float bend = (fi < 1.5 ? 0.55 : -0.55);
    for (int side = 0; side < 2; side++) {
      float m = side == 0 ? 1.0 : -1.0;
      vec2 hip = vec2(m * 0.045, 0.11 - 0.035 * fi);
      vec2 knee = hip + 0.2 * vec2(m * cos(angle), sin(angle));
      vec2 foot = knee + (0.22 + 0.03 * fi) * vec2(m * cos(angle + bend), sin(angle + bend));
      legs = min(legs, sdSegment(q, hip, knee));
      legs = min(legs, sdSegment(q, knee, foot));
    }
  }
  return vec2(body, legs);
}

// An insect, q in parts of its length from its middle, its head toward +x. A speck of a body and six short legs.
vec2 insect(vec2 q) {
  float body = sdEllipse(q, vec2(-0.05, 0.0), vec2(0.3, 0.14));
  body = min(body, length(q - vec2(0.3, 0.0)) - 0.1);
  float legs = 1e3;
  for (int i = 0; i < 3; i++) {
    float x = -0.15 + 0.15 * float(i);
    legs = min(legs, sdSegment(q, vec2(x, 0.0), vec2(x + 0.1 * float(i - 1), 0.36)));
    legs = min(legs, sdSegment(q, vec2(x, 0.0), vec2(x + 0.1 * float(i - 1), -0.36)));
  }
  return vec2(body, legs);
}

// How much of a shape covers a pixel, from its distance d (pixels) and its soft edge e (pixels).
float cover(float d, float e) {
  return 1.0 - smoothstep(-e, e, d);
}

void main() {
  vec3 texel = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb;
  // From the anchor, with y counting up the picture (the texture's rows count down it).
  vec2 rel = vec2(gl_FragCoord.x - uAnchor.x, uAnchor.y - gl_FragCoord.y);
  // A figure, walker or strider turned with the room (FX-72): rel, whose y counts up, is turned into the figure's own
  // frame, so that the cull box below and the shape are both the figure's own and hold it as it is turned. A turn
  // clockwise on the screen (y down) is the same turn the other way in rel's frame (y up). Spiders and insects take
  // theirs in uAngle.
  if (uTurn != 0.0 && (uKind <= 1 || uKind == 4)) {
    float ct = cos(uTurn), st = sin(uTurn);
    rel = vec2(ct * rel.x - st * rel.y, st * rel.x + ct * rel.y);
  }
  float size = uAnchor.z;
  float reach = 3.0 * uSoft + 4.0;
  // Leave out what is far from the thing. A figure that stirs, or walks across with its legs apart, reaches wider.
  bool stirring = uKind == 0 && (uLean != 0.0 || uHead != vec2(0.0) || uArms != vec2(0.0));
  bool far;
  if (uKind == 4 || stirring) far = abs(rel.x) > 0.55 * size + reach || rel.y < -0.1 * size - reach || rel.y > 1.1 * size + reach;
  else far = uKind <= 1
    ? (abs(rel.x) > 0.4 * size + reach || rel.y < -0.1 * size - reach || rel.y > 1.1 * size + reach)
    : length(rel) > 0.7 * size + reach;
  if (far) {
    outColour = vec4(texel, 1.0);
    return;
  }
  float share = 0.0;
  float body = 1e3; // the distance from the body's edge, in pixels, and the thing's soft edge, for the rim (DR-11)
  float soft = 1.0;
  float taper = 1.0; // a standing thing's rim fades toward the floor as its body does
  if (uKind == 0) {
    vec2 q = rel / size;
    q.x -= uSway * q.y;                       // the sway leans the top
    // A smoky, uneven edge and body that move slowly.
    float n1 = noise(q * vec2(9.0, 7.0) + vec2(0.0, 0.12 * uTime) + 30.0 * uLook, 3);
    float n2 = noise(q * vec2(22.0, 18.0) - vec2(0.05 * uTime, 0.0) + 50.0 * uLook, 4);
    float d;
    if (stirring) d = figureMoving(q, uLook, uHead, uArms) + 0.018 * (n1 - 0.5) + 0.008 * (n2 - 0.5);
    else d = figure(q, uLook) + 0.018 * (n1 - 0.5) + 0.008 * (n2 - 0.5);
    float e = 0.1 * 0.27 * size + uSoft;
    share = cover(d * size, e);
    body = d * size;
    soft = e;
    taper = smoothstep(0.0, 0.42, q.y);
    share *= smoothstep(0.0, 0.42, q.y);      // tapers to nothing at the floor
    share *= 0.82 + 0.18 * n1;
  } else if (uKind == 1) {
    vec2 q = rel / size;
    float d = walker(q, uPhase);
    float e = 0.08 * 0.25 * size + uSoft;
    share = cover(d * size, max(e, 0.6)) * smoothstep(-0.02, 0.12, q.y);
    body = d * size;
    soft = max(e, 0.6);
    taper = smoothstep(-0.02, 0.12, q.y);
  } else if (uKind == 4) {
    // A figure walking across (FX-53): the standing figure's smoky edge and rim, mirrored for its facing, its feet fading
    // into the floor over the lowest 0.15 of its height.
    vec2 q = rel / size;
    q.x *= uFacing;
    float n1 = noise(q * vec2(9.0, 7.0) + vec2(0.0, 0.12 * uTime) + 30.0 * uLook, 3);
    float n2 = noise(q * vec2(22.0, 18.0) - vec2(0.05 * uTime, 0.0) + 50.0 * uLook, 4);
    float d = strider(q, uPhase, uLook, uStride1, uStride2) + 0.018 * (n1 - 0.5) + 0.008 * (n2 - 0.5);
    // The soft edge's own part is 0.65 of a standing figure's below the hip (FX-54), so that the legs of a small figure
    // stay apart, rising to the whole over 0.40 to 0.54 of its height so that there is no step at the hip. Guessed.
    float e = 0.1 * 0.27 * size * mix(0.65, 1.0, smoothstep(0.40, 0.54, q.y)) + uSoft;
    share = cover(d * size, e);
    body = d * size;
    soft = e;
    taper = smoothstep(0.0, 0.15, q.y);
    share *= taper;
    share *= 0.82 + 0.18 * n1;
  } else {
    float ca = cos(uAngle), sa = sin(uAngle);
    vec2 q = mat2(ca, -sa, sa, ca) * rel / size;
    if (uKind == 2) {
      vec2 d = spider(q, uLook, uTime);
      float e = 0.012 * size + uSoft;
      float legHalf = max(0.009 * size, 0.6);
      share = max(cover(d.x * size, max(e, 0.6)), 0.85 * cover(d.y * size - legHalf, max(0.5 * e, 0.5)));
    } else {
      vec2 d = insect(q);
      float e = 0.06 * size + uSoft;
      float legHalf = max(0.025 * size, 0.35);
      share = max(cover(d.x * size, max(e, 0.5)), 0.7 * cover(d.y * size - legHalf, max(0.5 * e, 0.4)));
      body = d.x * size;
      soft = max(e, 0.5);
    }
  }
  share *= uShare;
  // A faint pale rim just outside a dark thing's body (DR-11), so that it shows on dark ground: light added, from the
  // body's edge out to twice its soft edge, times the thing's share, at full (RIM_LIGHT) where the coarse light at its
  // place is 0 and at nothing from RIM_UNTIL up, and never more than RIM_GROUND times the ground's light (below). Not for
  // a spider, which is pale.
  float rimLight = 0.0;
  if (uKind != 2 && uLum < ${RIM_UNTIL.toFixed(4)}) {
    float band = smoothstep(0.0, 0.5 * soft, body) * (1.0 - smoothstep(soft, 2.0 * soft, body));
    rimLight = ${RIM_LIGHT.toFixed(4)} * (1.0 - uLum / ${RIM_UNTIL.toFixed(4)}) * band * taper * uShare;
  }
  if (share <= 0.0 && rimLight <= 0.0) {
    outColour = vec4(texel, 1.0);
    return;
  }
  vec3 lin = srgbToLinear(texel);
  if (uKind == 2) {
    // Pale: mixed toward a grey a little brighter than the room there, carrying half the grain under it.
    float here = dot(lin, LUMINANCE);
    float grain = clamp(mix(1.0, here / max(uLum, 1e-4), 0.5), 0.3, 3.0);
    lin = mix(lin, uPale * grain, share);
  } else {
    // The rim is never more than RIM_GROUND times the ground's own light, so that it adds nothing on black.
    rimLight = min(rimLight, ${RIM_GROUND.toFixed(4)} * dot(lin, LUMINANCE));
    lin = lin * (1.0 - share) + rimLight;
  }
  outColour = vec4(clamp(linearToSrgb(lin), 0.0, 1.0), 1.0);
}`;

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0);
}`;

// Things that move (FX-53). Round 2's figures are from the second model's measurements of five works (reply 049,
// docs/exchange/049-how-the-things-in-deliriant-rooms-move.reply.md, on the exchange branch), guessed for the page; the
// rest is guessed.

/** What a thing keeps from the frame its place is found when it is left out: nothing moves as it did before FX-53. */
const STILL = { stir: 0, cross: 0, scuttle: 0, found: null, foundAt: 0 };

/** A stirring figure's movements: their shares (lean 0.3, arm 0.1, then glide 0.6) and how long one takes to go back. No
 *  head turn since FX-54: reply 050 read it as a round pebble sliding off the neck, and the works have none. The shares
 *  are from the second model's readings (replies 049 and 050), guessed for the page. The shader's head code stays, and
 *  nothing chooses it. */
const MOVES = [['lean', 0.3], ['arm', 0.4], ['glide', 1]];
const BACK = 0.6;

/** Where a sway is measured: a lean of `a` at the head (0.885 of the height) is a sway of `a / HEAD_AT`. */
const HEAD_AT = 0.885;

/**
 * A standing figure's beats (FX-53), in order, from the end of its fade-in until its fade-out begins: each `{ start, end,
 * moving, kind, side, amount, rise }` in seconds of the schedule. A beat lasts 1.5 to 3 seconds (FX-54). It holds a
 * movement (`moving`) when its gate is under `stir` and the movement ends before the fade-out begins: a glide when it has
 * come in, the others at the beat's end. `kind` is lean, arm or glide (head, which nothing chooses since FX-54, is kept); `side` -1 (left) or 1 (right); `amount` a lean's
 * sway (0.06 to 0.12 of the height at the head), a head's offset or a glide's slide (0.10 to 0.30) in parts of the
 * figure's height, an arm's swing in radians; `rise` its in-time (a lean's 0.4 to 1.0 seconds, a glide's 1.0 to 2.5, the
 * others' 0.3 to 0.9), cut to the beat's length less 0.3 seconds.
 */
export function movesOf(e, stir) {
  const u = (f) => hashOf(e.seed, e.s, e.n, f);
  const until = e.end - e.fout;
  const beats = [];
  let start = e.start + e.fin;
  for (let k = 0; start < until; k++) {
    const f = 72 + 8 * k;
    // 1.5 to 3 seconds (FX-54; was 2 to 4), from the second model's readings (replies 049 and 050), guessed for the page.
    const end = start + 1.5 + 1.5 * u(f);
    const gate = u(f + 1);
    const kind = MOVES.find(([, upTo]) => u(f + 2) < upTo)[0];
    const r = u(f + 3);
    const rise = Math.min(kind === 'lean' ? 0.4 + 0.6 * r : kind === 'glide' ? 1 + 1.5 * r : 0.3 + 0.6 * r, end - start - 0.3);
    const side = u(f + 4) < 0.5 ? -1 : 1;
    const a = u(f + 5);
    const amount = kind === 'lean' ? (0.06 + 0.06 * a) / HEAD_AT
      : kind === 'head' ? 0.02 + 0.015 * a
        : kind === 'arm' ? ((30 + 45 * a) * Math.PI) / 180
          : 0.1 + 0.2 * a;
    const fits = (kind === 'glide' ? start + rise : end) <= until;
    beats.push({ start, end, moving: fits && gate < stir, kind, side, amount, rise });
    start = end;
  }
  return beats;
}

/** Whether a figure walks across the room, and a spider scuttles, by what it kept (FX-53), and whether an insect stops
 *  once on its way, by the same `scuttle` (FX-54). */
const walks = (e, kept) => e.kind === 'figures' && hashOf(e.seed, e.s, e.n, 12) < kept.cross;
const scuttles = (e, kept) => e.kind === 'spiders' && hashOf(e.seed, e.s, e.n, 16) < kept.scuttle;
const stops = (e, kept) => e.kind === 'insects' && hashOf(e.seed, e.s, e.n, 16) < kept.scuttle;

/** How a thing moves, by what it kept: 'stands' or 'walks' for a figure, 'scuttles' for a spider that does and for an
 *  insect that stops once (FX-54), and 'still' for the rest (a spider that does not scuttle, a walker, an insect that does
 *  not stop). For `seen.placed`. */
export function postureOf(e, kept = STILL) {
  if (e.kind === 'figures') return walks(e, kept) ? 'walks' : 'stands';
  return scuttles(e, kept) || stops(e, kept) ? 'scuttles' : 'still';
}

/** A walking figure's leg, hip to sole, in parts of its height (its thigh and shin, 0.235 each). */
export const LEG = 0.47;

/**
 * A figure walking across (FX-53): which way it faces (1 right, -1 left), its speed (pixels a second, 0.40 to 0.60 of
 * its height a second), its steps a second (1.5 to 1.9) and its legs' half-angle (radians): the angle at which a planted
 * foot keeps still while the body moves, asin(speed / (steps * 2 * LEG)) in heights, held to 12 to 28 degrees. It faces
 * the side with more room from its place as found, or the other way when field 13 is under 0.25.
 */
export function walkOf(e, kept, width, height) {
  const u = (f) => hashOf(e.seed, e.s, e.n, f);
  const toRight = width - kept.found.x >= kept.found.x;
  const facing = (toRight ? 1 : -1) * (u(13) < 0.25 ? -1 : 1);
  const heights = 0.4 + 0.2 * u(14);
  const steps = 1.5 + 0.4 * u(15);
  const degrees = Math.PI / 180;
  const half = Math.min(Math.max(Math.asin(Math.min(heights / (steps * 2 * LEG), 1)), 12 * degrees), 28 * degrees);
  return { facing, speed: heights * sizeOf(e) * height, steps, half };
}

/** A walking figure's arm swings against the leg on its side, at this share of the leg's angle (FX-54; 0.6 before, when
 *  reply 050 saw the arms vanish into the body). Guessed for the page. */
export const ARM = 1.1;

/**
 * A walking figure's legs at the phase of its stride (one leg cycle a turn of 2 pi, two steps) and their half-angle:
 * [thigh, knee, arm] for each leg, radians, forward + (the arm, on the leg's side, at -ARM times the thigh, since FX-54). A leg stands for half the cycle, straight, the sine of its angle going
 * evenly from +sin(half) to -sin(half), so that its foot keeps still while the hip moves on at an even speed; it swings
 * forward for the other half with its knee bent up to 55 degrees as its foot lifts. The second leg is half a cycle on.
 */
export function strideOf(phase, half) {
  const legs = [];
  for (const shift of [0, Math.PI]) {
    let p = (phase + shift) % (2 * Math.PI);
    if (p < 0) p += 2 * Math.PI;
    const top = Math.sin(half);
    if (p < Math.PI) {
      const thigh = Math.asin(top * (1 - (2 * p) / Math.PI));
      legs.push(thigh, 0, -ARM * thigh);
    } else {
      const f = (p - Math.PI) / Math.PI;
      const thigh = Math.asin(top * (2 * smooth(f) - 1));
      legs.push(thigh, ((55 * Math.PI) / 180) * Math.sin(Math.PI * f), -ARM * thigh);
    }
  }
  return legs;
}

/** Where a walking figure's foot is, across, in parts of its height from the hip, facing +x, for one leg's [thigh, knee]. */
export function footOf(thigh, knee) {
  return (LEG / 2) * (Math.sin(thigh) + Math.sin(thigh - knee));
}

/** The legs' rate of a spider, radians a second, as before FX-53; a scuttling spider's run is 12 times it at full speed. */
const LEG_RATE = 0.7;

/** How long a scuttling spider's run takes to come to speed and to stop (seconds). */
export const EASE = 0.08;

/** How long a scuttling spider takes to turn to a run's heading, along a smooth step, from the run's start (FX-54: reply 050
 *  saw it turn up to 135 degrees in one frame). Guessed for the page. */
export const TURN = 0.25;

/** The steps a turning run's path is summed in, a second. */
const STEPS = 240;

/** The integral of `smooth` from 0 to `a` (0 to 1). */
const smoothSum = (a) => {
  const t = clamp01(a);
  return t * t * t - (t * t * t * t) / 2;
};

/** A run of `run` seconds at `tau` seconds in, coming to speed and stopping over `ease` seconds: its ease (0 to 1, the
 *  share of its speed), and how far it has gone in seconds at full speed (`run - ease` at its end). */
function runAt(tau, run, ease = EASE) {
  if (tau < ease) return { ease: smooth(tau / ease), gone: ease * smoothSum(tau / ease) };
  if (tau <= run - ease) return { ease: 1, gone: ease / 2 + (tau - ease) };
  return { ease: smooth((run - tau) / ease), gone: run - ease - ease * smoothSum((run - tau) / ease) };
}

/** An angle taken to -pi to pi: the shorter way round. */
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/**
 * A run's path at full speed 1 (FX-54), from a heading `from` turned by `turn` (radians) over TURN along a smooth step:
 * `points[i]` where it is at i / STEPS seconds through the turn, summed step by step in the heading at each step's middle,
 * and `end` where it is at the run's end, in a straight line after the turn. A run at `speed` is at its start plus `speed`
 * times these.
 */
function pathOf(from, turn, run) {
  const points = [{ x: 0, y: 0 }];
  const count = Math.round(TURN * STEPS);
  let x = 0;
  let y = 0;
  for (let i = 0; i < count; i++) {
    const g = runAt((i + 1) / STEPS, run).gone - runAt(i / STEPS, run).gone;
    const h = from + turn * smooth((i + 0.5) / count);
    x += Math.cos(h) * g;
    y += Math.sin(h) * g;
    points.push({ x, y });
  }
  const rest = runAt(run, run).gone - runAt(TURN, run).gone;
  return { points, end: { x: x + Math.cos(from + turn) * rest, y: y + Math.sin(from + turn) * rest } };
}

/** Where a run is at `tau` seconds in, at full speed 1, on the path `path` of its cycle `q`. */
function pathAt(q, tau) {
  const count = Math.round(TURN * STEPS);
  if (tau < TURN) {
    const i = Math.min(Math.max(Math.floor(tau * STEPS), 0), count - 1);
    const g = runAt(tau, q.run).gone - runAt(i / STEPS, q.run).gone;
    const h = q.from + q.turn * smooth((i + 0.5) / count);
    return { x: q.path.points[i].x + Math.cos(h) * g, y: q.path.points[i].y + Math.sin(h) * g };
  }
  const g = runAt(tau, q.run).gone - runAt(TURN, q.run).gone;
  const h = q.from + q.turn;
  return { x: q.path.points[count].x + Math.cos(h) * g, y: q.path.points[count].y + Math.sin(h) * g };
}

/** The largest share (0 to 1) of `speed` at which every point of `path` from (x, y) stays inside the frame (by a
 *  millionth of a pixel, so that the sums' rounding does not carry an end over the edge). */
function insideShare(path, x, y, speed, width, height) {
  const lo = 1e-6;
  const right = width - lo;
  const bottom = height - lo;
  let share = 1;
  for (const p of [...path.points.slice(1), path.end]) {
    const dx = speed * p.x;
    const dy = speed * p.y;
    if (x + dx > right) share = Math.min(share, (right - x) / dx);
    if (x + dx < lo) share = Math.min(share, (lo - x) / dx);
    if (y + dy > bottom) share = Math.min(share, (bottom - y) / dy);
    if (y + dy < lo) share = Math.min(share, (lo - y) / dy);
  }
  return Math.max(share, 0);
}

/** The cycles of a scuttling spider worked out so far, for each place and frame it was asked of: a cycle's numbers are
 *  the same however it is reached, so they are kept (a run's path is summed in 60 steps). */
const CYCLES = new WeakMap();

/** Cycle `k` of a scuttling spider, from the cycle before it (or its place as found): `{ t, still, run, x, y, from,
 *  turn, speed, path, phase }`, `t` when its still spell begins (seconds from the thing's start), (x, y) where it is
 *  then, `from` its heading then, `phase` its legs' then. */
function cycleOf(e, before, found, width, height, k) {
  const u = (f) => hashOf(e.seed, e.s, e.n, f);
  const f = 72 + 4 * k;
  const still = 0.2 + 1.0 * u(f);
  const run = 0.3 + 0.6 * u(f + 1);
  let speed = (0.15 + 0.45 * u(f + 2)) * height;
  const q = before
    ? { t: before.t + before.still + before.run, x: before.x + before.speed * before.path.end.x, y: before.y + before.speed * before.path.end.y, from: before.from + before.turn, phase: before.phase + LEG_RATE * (before.still + before.run + 11 * (before.run - EASE)) }
    : { t: 0, x: found.x, y: found.y, from: 2 * Math.PI * e.look[3], phase: 0 };
  let turn = (2 * u(f + 3) - 1) * ((135 * Math.PI) / 180);
  let path = pathOf(q.from, turn, run);
  if (insideShare(path, q.x, q.y, speed, width, height) < 1) {
    // Its middle would leave the frame on the way: it heads for the frame's middle instead, at its speed held to reach the
    // middle at the furthest, and held further where the turn would still carry its middle out of the frame.
    turn = wrap(Math.atan2(height / 2 - q.y, width / 2 - q.x) - q.from);
    speed = Math.min(speed, Math.hypot(width / 2 - q.x, height / 2 - q.y) / (run - EASE));
    path = pathOf(q.from, turn, run);
    speed *= insideShare(path, q.x, q.y, speed, width, height);
  }
  return { ...q, still, run, turn, speed, path };
}

/**
 * A scuttling spider at `since` seconds from its start (FX-53): { x, y } its middle as if the camera had not moved, from
 * `found`, its heading (radians, as today's), and its legs' phase and swing (degrees). Still spells of 0.2 to 1.2 seconds
 * and runs of 0.3 to 0.9 seconds, cycle by cycle, at 0.15 to 0.6 of the height a second, the heading turned up to 135
 * degrees either way at each run, or toward the frame's middle where the run's middle would leave the frame on the way
 * (and then reaching the middle at the furthest). Since FX-54 the heading turns to the run's over TURN along a smooth
 * step, the shorter way round, from the run's start, and the run follows the turning heading. A run comes to speed and
 * stops over EASE, and the legs' swing (4 degrees still, 20 running) and rate (12 times today's running) go with it. In a
 * run `speed` is its full speed and `ease` the share of it now.
 */
export function scuttleOf(e, found, since, width, height) {
  let byPlace = CYCLES.get(e);
  if (!byPlace) CYCLES.set(e, (byPlace = new Map()));
  const key = `${found.x} ${found.y} ${width} ${height}`;
  let cycles = byPlace.get(key);
  if (!cycles) byPlace.set(key, (cycles = []));
  for (let k = 0; ; k++) {
    if (k === cycles.length) cycles.push(cycleOf(e, cycles[k - 1], found, width, height, k));
    const q = cycles[k];
    const begins = q.t + q.still;
    if (since < begins) return { x: q.x, y: q.y, heading: q.from, phase: q.phase + LEG_RATE * (since - q.t), swing: 4, running: false, ease: 0, speed: 0 };
    if (since < begins + q.run) {
      const tau = since - begins;
      const { ease, gone } = runAt(tau, q.run);
      const at = pathAt(q, tau);
      return {
        x: q.x + q.speed * at.x,
        y: q.y + q.speed * at.y,
        heading: q.from + q.turn * smooth(tau / TURN),
        phase: q.phase + LEG_RATE * (q.still + tau + 11 * gone),
        swing: 4 + 16 * ease,
        running: true,
        ease,
        speed: q.speed,
      };
    }
  }
}

/**
 * How much of a thing shows at `seconds`, as `envelope`, by what it kept (FX-53): a scuttling spider leaves sooner, its
 * fade-out beginning at the earlier of its own and 3 to 6 seconds (field 17) after its place was found (`kept.foundAt`).
 * Everything else, and the schedule, are as before.
 */
export function shownOf(e, kept, seconds) {
  if (!scuttles(e, kept)) return envelope(e, seconds);
  const leave = Math.min(e.end - e.fout, kept.foundAt + 3 + 3 * hashOf(e.seed, e.s, e.n, 17));
  return envelope({ ...e, hold: Math.max(leave - e.start - e.fin, 0), end: Math.max(leave, e.start + e.fin) + e.fout }, seconds);
}

/**
 * Where a thing is drawn at `seconds`, from its place: { ax, ay } its anchor in pixels (y down), its size in pixels,
 * angle, phase and sway, as the shader takes them. FX-53 adds `width` (the frame's) and `kept` ({ stir, cross, scuttle,
 * found }: what the thing kept on the frame its place was found, `found` that place before any follow), and to the pose
 * `facing` (1 or -1 for a figure walking across, else 0), a stirring figure's `lean` (already in `sway`), `head` and
 * `arms`, and a spider's `legs` ([phase, swing in degrees], swing 0 for today's legs). With `kept` left out the pose is
 * today's.
 */
export function poseOf(e, place, seconds, height, width = 0, kept = STILL) {
  const size0 = sizeOf(e) * height;
  const since = seconds - e.start;
  const life = e.end - e.start;
  const [l0, l1, l2, l3, l4, l5] = e.look;
  const still = { facing: 0, lean: 0, head: [0, 0], arms: [0, 0], legs: [0, 0], stride: [0, 0, 0, 0, 0, 0] };
  if (e.kind === 'figures' && walks(e, kept)) {
    // Walks along the floor the whole of its life, its feet at the middle of its hold where its place is.
    const { facing, speed, steps, half } = walkOf(e, kept, width, height);
    const middle = e.fin + e.hold / 2;
    const phase = Math.PI * steps * since + 2 * Math.PI * l3;
    return {
      ...still,
      ax: place.x + facing * speed * (since - middle),
      ay: place.y + size0 / 2,
      size: size0,
      angle: 0,
      phase,
      sway: 0,
      look: [l4, l5],
      facing,
      stride: strideOf(phase, half),
    };
  }
  if (e.kind === 'figures') {
    // Almost still: a sway of 0.005 of the height at the head, once in 4 to 7 seconds.
    const sway = (0.005 * height * Math.sin((2 * Math.PI * seconds) / (4 + 3 * l2) + 2 * Math.PI * l3)) / size0;
    if (!(kept.stir > 0)) return { ...still, ax: place.x, ay: place.y + size0 / 2, size: size0, angle: 0, phase: 0, sway, look: [l4, l5] };
    // Stirs (FX-53): each beat's movement comes in over its rise, holds, and goes back over BACK to end with the beat;
    // a glide stays where it ends.
    let lean = 0;
    let glide = 0;
    const head = [0, 0];
    const arms = [0, 0];
    for (const b of movesOf(e, kept.stir)) {
      if (b.start >= seconds) break;
      if (!b.moving) continue;
      const come = smooth((seconds - b.start) / b.rise);
      if (b.kind === 'glide') {
        glide += b.side * b.amount * come;
        continue;
      }
      if (seconds >= b.end) continue;
      const m = Math.min(come, smooth((b.end - seconds) / BACK));
      if (b.kind === 'lean') lean += b.side * b.amount * m;
      else if (b.kind === 'head') {
        head[0] += b.side * b.amount * m;
        head[1] -= 0.008 * m;
      } else arms[b.side > 0 ? 0 : 1] += b.amount * m;
    }
    return {
      ...still,
      ax: glide ? place.x + glide * size0 : place.x,
      ay: place.y + size0 / 2,
      size: size0,
      angle: 0,
      phase: 0,
      sway: lean ? sway + lean : sway,
      look: [l4, l5],
      lean,
      head,
      arms,
    };
  }
  if (e.kind === 'walkers') {
    // Walks away, diagonally (FX-54): over its life its feet move at an even pace 0.20 to 0.32 of the height along a line
    // 35 to 55 degrees above the horizontal, toward the side of the frame nearer its place as found (the right on a tie;
    // from `place` where nothing was kept), and it shrinks by 0.2 to 0.25 of its size. A stride of 0.9 a second (1.8
    // steps). From the second model's readings (replies 049 and 050: the walkers had moved 6 to 8 times slower than a
    // work's and read as marching in place), guessed for the page.
    const f = clamp01(since / life);
    const from = kept.found ?? place;
    const side = from.x >= width - from.x ? 1 : -1;
    const reach = (0.2 + 0.12 * l2) * height * f;
    const up = ((35 + 20 * l4) * Math.PI) / 180;
    const size = size0 * (1 - (0.2 + 0.05 * l5) * f);
    const feet = place.y + size0 / 2 - Math.sin(up) * reach;
    const x = place.x + side * Math.cos(up) * reach;
    return { ...still, ax: x, ay: feet, size, angle: 0, phase: 2 * Math.PI * 0.9 * since + 2 * Math.PI * l3, sway: 0, look: [l4, l5] };
  }
  if (e.kind === 'spiders' && scuttles(e, kept)) {
    // Scuttles (FX-53): worked out from its place as found, then moved as its place has moved since.
    const at = scuttleOf(e, kept.found, since, width, height);
    return {
      ...still,
      ax: place.x + (at.x - kept.found.x),
      ay: place.y + (at.y - kept.found.y),
      size: size0,
      angle: at.heading + Math.PI / 2,
      phase: 0,
      sway: 0,
      look: [l4, l5],
      legs: [at.phase, at.swing],
    };
  }
  if (e.kind === 'spiders') {
    // Still, or creeping under 0.02 of the height a second, facing its way.
    const speed = l2 < 0.5 ? 0 : (0.004 + 0.014 * (l2 - 0.5) * 2) * height;
    const heading = 2 * Math.PI * l3;
    const x = place.x + Math.cos(heading) * speed * since;
    const y = place.y + Math.sin(heading) * speed * since;
    return { ...still, ax: x, ay: y, size: size0, angle: heading + Math.PI / 2, phase: 0, sway: 0, look: [l4, l5] };
  }
  // An insect darts across its place along a short bent path.
  const length = (0.08 + 0.17 * l2) * height;
  const heading = 2 * Math.PI * l3;
  const bend = (l4 - 0.5) * 0.8 * length;
  const dx = Math.cos(heading);
  const dy = Math.sin(heading);
  const p0 = [place.x - (dx * length) / 2, place.y - (dy * length) / 2];
  const p2 = [place.x + (dx * length) / 2, place.y + (dy * length) / 2];
  const c = [place.x - dy * bend, place.y + dx * bend];
  const t = stops(e, kept) ? stopAt(e, p0, c, p2, since, life) : smooth(since / life);
  const at = (k) => (1 - t) * (1 - t) * p0[k] + 2 * (1 - t) * t * c[k] + t * t * p2[k];
  const tangent = (k) => 2 * (1 - t) * (c[k] - p0[k]) + 2 * t * (p2[k] - c[k]);
  return { ...still, ax: at(0), ay: at(1), size: size0, angle: Math.atan2(tangent(1), tangent(0)), phase: 0, sway: 0, look: [l4, l5] };
}

/** The pieces an insect's bent path is measured in, to find a share of its length. */
const PIECES = 64;

/**
 * Where an insect that stops once (FX-54) is on its path at `since` seconds of its `life`: the path's own number t (0 to
 * 1) of the curve from p0 by c to p2. It stops at 0.35 to 0.65 of the path's length (field 18), for 0.1 to 0.3 seconds
 * (field 19) and no more than 0.35 of its hold; its two runs share the rest of its life in proportion to their lengths,
 * each coming to speed and stopping over EASE or a quarter of the run's time, the shorter. From the second model's
 * readings (replies 049 and 050: about 30 percent of the small things in the works stop and go), guessed for the page.
 */
function stopAt(e, p0, c, p2, since, life) {
  const u = (f) => hashOf(e.seed, e.s, e.n, f);
  const point = (t) => [0, 1].map((k) => (1 - t) * (1 - t) * p0[k] + 2 * (1 - t) * t * c[k] + t * t * p2[k]);
  const lengths = [0];
  let last = point(0);
  for (let i = 1; i <= PIECES; i++) {
    const p = point(i / PIECES);
    lengths.push(lengths[i - 1] + Math.hypot(p[0] - last[0], p[1] - last[1]));
    last = p;
  }
  const where = 0.35 + 0.3 * u(18);
  const pause = Math.min(0.1 + 0.2 * u(19), 0.35 * e.hold);
  const first = (life - pause) * where;
  const second = life - pause - first;
  const share = (tau, run) => {
    const ease = Math.min(EASE, run / 4);
    return runAt(Math.min(Math.max(tau, 0), run), run, ease).gone / (run - ease);
  };
  const along = since < first ? where * share(since, first)
    : since < first + pause ? where
      : where + (1 - where) * share(since - first - pause, second);
  // The path's own number at that share of its length, between the pieces' ends.
  const want = along * lengths[PIECES];
  let i = 1;
  while (i < PIECES && lengths[i] < want) i++;
  const piece = lengths[i] - lengths[i - 1];
  return (i - 1 + (piece > 0 ? clamp01((want - lengths[i - 1]) / piece) : 0)) / PIECES;
}

const KIND_NUMBER = { figures: 0, walkers: 1, spiders: 2, insects: 3 };

/** The middle a thing is drawn at in this frame, in pixels (y down): a figure's or walker's half a height above its
 *  feet, a spider's or insect's own middle, where `poseOf` puts it. */
export function middleOf(e, place, seconds, height, width = 0, kept = STILL) {
  const pose = poseOf(e, place, seconds, height, width, kept);
  return e.kind === 'figures' || e.kind === 'walkers' ? { x: pose.ax, y: pose.ay - pose.size / 2 } : { x: pose.ax, y: pose.ay };
}

/**
 * FX-72: a thing's pose as drawn when the follow's answer is `now` and was `at` when its place `found` was found: `poseOf`
 * from the place as found, carried by `carry` (lib/follow.js). Its middle (a figure's or walker's half a height above its
 * feet, a spider's or insect's own) is carried, its size is times the zoom since, a figure's, walker's or strider's `turn`
 * is the turn since, about its middle (the feet are the middle plus the turned half-height), and a spider's or insect's
 * angle has the turn since added. Where the turn since is exactly 0 and the zoom exactly 1, the place is moved by the shift
 * alone and the pose is today's (`turn` 0), so that a still picture gives the same bytes. Returns { place, pose, middle,
 * turn, scale }.
 */
export function carriedPose(e, found, at, now, seconds, height, width = 0, kept = STILL) {
  const since = carried(at, now);
  if (since.turn === 0 && since.zoom === 1) {
    const place = { ...found, x: found.x + now.x - at.x, y: found.y + now.y - at.y };
    const pose = { ...poseOf(e, place, seconds, height, width, kept), turn: 0 };
    return { place, pose, middle: middleOf(e, place, seconds, height, width, kept), turn: 0, scale: 1 };
  }
  const place = { ...found, ...carry(at, now, found, width, height) };
  const first = poseOf(e, found, seconds, height, width, kept);
  const size = first.size * since.zoom;
  if (e.kind === 'figures' || e.kind === 'walkers') {
    const middle = carry(at, now, { x: first.ax, y: first.ay - first.size / 2 }, width, height);
    const pose = { ...first, ax: middle.x - Math.sin(since.turn) * (size / 2), ay: middle.y + Math.cos(since.turn) * (size / 2), size, turn: since.turn };
    return { place, pose, middle, turn: since.turn, scale: since.zoom };
  }
  const middle = carry(at, now, { x: first.ax, y: first.ay }, width, height);
  const pose = { ...first, ax: middle.x, ay: middle.y, size, angle: first.angle + since.turn, turn: 0 };
  return { place, pose, middle, turn: since.turn, scale: since.zoom };
}

export default {
  name: 'apparitions',
  // WB-52: it takes the session's one follow (lib/render.js), as `info.moved`.
  follows: true,
  prototype,
  index: null, // the Effect Index entry's address, or null for a plain name (WB-45)
  title: 'Apparitions',
  summary:
    'Things that come and go in the dark parts of the frame: standing shadow figures, small dark figures walking away up and to one side, pale spiders and small dark insects that dart. Each stays where it was put in the room when the camera moves, as far as one shift of the whole picture follows it. A standing figure may move its body now and then, mostly a glide aside, a lean or an arm (`stir`), a share of them walk across the room seen from the side instead, swinging their arms, their planted feet still on the floor (`cross`), and a share of the spiders keep still and then run a short way fast, turning as they set off, and leave sooner, while the same share of the insects stop once on their way (`scuttle`). The figures of their movement and of how long things stay are from the second model\'s readings of five works and of this effect beside them (replies 049 and 050), guessed for the page. Drawn by the page\'s own code; the sizes are a second model\'s by eye, the rest guessed.',
  flicker: false,
  built_to:
    'the things that come and go in reference videos 2 and 4 (docs/REFERENCES.md, "What a second model saw and heard in the two deliriant rooms")',
  params: [
    { name: 'figures', low: 0, high: 1, default: 0, does: 'Standing dark figures, 0.26 to 0.55 of the height, that fade in, stand almost still and fade out.', strength: true },
    { name: 'walkers', low: 0, high: 1, default: 0, does: 'Small dark figures, 0.14 to 0.20 of the height, walking away, up and toward the nearer side.', strength: true },
    { name: 'spiders', low: 0, high: 1, default: 0, does: 'Pale spiders, 0.12 to 0.18 across, still or creeping, near the sides.', strength: true },
    { name: 'insects', low: 0, high: 1, default: 0, does: 'Small dark insects that dart along a short path and are gone within 0.5 to 1.7 seconds.', strength: true },
    { name: 'busy', low: 0, high: 1, default: 1, does: 'How many things may be on screen at once: 1 at 0, 5 at 1.', steady: true },
    { name: 'blur', low: 0, high: 0.03, default: 0.004, does: 'How much softer the things\' edges are, a part of the height, to match a soft room.' },
    { name: 'dark', low: 0, high: 1, default: 0.5, does: 'How dark a place must be: at 0 darker than half the frame, at 1 darker than nine tenths of it.', steady: true },
    { name: 'stir', low: 0, high: 1, default: 0, does: 'How often a standing figure moves its body: shifts its weight, lifts an arm or slides aside (0 never, 1 at every beat of 1.5 to 3 seconds).' },
    { name: 'cross', low: 0, high: 1, default: 0, does: 'The share of standing figures that walk across the room instead, seen from the side.' },
    { name: 'scuttle', low: 0, high: 1, default: 0, does: 'The share of spiders that keep still and then run a short way fast, again and again, and of insects that stop once on their way.' },
    { name: 'against', low: 0, high: 1, default: 0, does: 'The share of standing figures that stand where they show, before a wall, a window, a gap in the trees or a skyline, smaller the farther off, and not in the darkest place.' },
  ],
  create(gpu, { seed = 0 } = {}) {
    const coarseLight = coarseLightOf(gpu);
    const draw = gpu.program('apparitions/draw', FRAGMENT);
    const copy = gpu.program('apparitions/copy', COPY);
    const schedule = new Schedule(seed);
    const places = new Map(); // `${s} ${n}` -> { end, place, at }, the place null where none was dark enough, `at` the follow's answer then
    let moved = { x: 0, y: 0, turn: 0, zoom: 1 }; // the scene's move of the last frame, the session's follow's (`info.moved`)

    return {
      /** The scene's move of the last frame (`info.moved`, its x and y), for the tests. */
      get moved() {
        return { x: moved.x, y: moved.y };
      },
      /** For a frame where the effect is off: the scene's move is still kept. */
      observe({ input, info, width, height }) {
        moved = movedOf(info);
      },
      apply({ input, output, values, info, width, height }) {
        moved = movedOf(info);
        const seconds = info?.repeat === undefined ? STILL_AT : info.seconds;
        const things = onScreen(schedule, seconds, values);
        // Forget the places of things gone.
        for (const [key, kept] of places) if (kept.end < seconds - 1 || kept.end - LONGEST - 1 > seconds) places.delete(key);
        let grid = null;
        const drawn = [];
        seen.placed = [];
        for (const t of things) {
          const key = `${t.e.s} ${t.e.n}`;
          if (!places.has(key)) {
            grid ??= coarseLight(input, width, height);
            const others = drawn.map((d) => ({ x: d.place.x, y: d.place.y, size: sizeOf(d.e) * height }));
            // A figure that stands still may stand where it shows (FX-79).
            const looksOut = t.e.kind === 'figures' && hashOf(seed, t.e.s, t.e.n, 199) < (values.against ?? 0) && !walks(t.e, { cross: values.cross ?? 0 });
            t.e.far = 1;
            const found = (looksOut ? standAgainst(t.e, grid, width, height, others, seed) : null) ?? placeOf(t.e, grid, width, height, values.dark, others, seed);
            // What it keeps for its life (FX-53): how it moves, by the values of this frame, and its place as found.
            const keeps = { stir: values.stir ?? 0, cross: values.cross ?? 0, scuttle: values.scuttle ?? 0, found: found && { x: found.x, y: found.y }, foundAt: seconds };
            places.set(key, { end: t.e.end, place: found, at: moved, kept: keeps });
          }
          const { place: kept, at, kept: keeps } = places.get(key);
          if (!kept) continue;
          t.e.far = kept.far ?? 1;
          // Where it is drawn now: its pose from its place as found, carried as the scene has moved, turned and zoomed
          // since (FX-72).
          const { place, pose, middle, turn, scale } = carriedPose(t.e, kept, at, moved, seconds, height, width, keeps);
          // Measured from the middle it is drawn at in this frame: an insect darts well away from its place.
          const outside = Math.hypot(Math.max(-middle.x, middle.x - width, 0), Math.max(-middle.y, middle.y - height, 0));
          if (outside > sizeOf(t.e) * height * scale) continue;
          // A scuttling spider leaves sooner (FX-53); every other thing shows as the schedule says.
          const share = scuttles(t.e, keeps) ? shownOf(t.e, keeps, seconds) * weightOf(values[t.e.kind], t.e.p) * solidOf(t.e) : t.share;
          if (!(share > 0)) continue;
          drawn.push({ e: t.e, share, place, keeps, pose });
          seen.placed.push({ key, kind: t.e.kind, x: place.x, y: place.y, light: place.light, limit: place.limit, pose: postureOf(t.e, keeps), kept: keeps, middle, turn, scale });
          if (drawn.length >= SLOTS) break;
        }
        if (drawn.length === 0) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        // Spiders first, so that a dark thing in front of one darkens it. One pass a thing, the last into `output`.
        drawn.sort((p, q) => (p.e.kind === 'spiders' ? 0 : 1) - (q.e.kind === 'spiders' ? 0 : 1));
        const temps = [];
        let from = input;
        drawn.forEach((d, i) => {
          const last = i === drawn.length - 1;
          const target = last ? output : gpu.acquire(width, height, 'rgba16f');
          if (!last) temps.push(target);
          const { pose } = d;
          // A scuttling spider runs onto ground of another light: its pale is from the coarse light where its middle is
          // drawn in this frame, read once a frame (FX-54; reply 050 saw a spider vanish on lit ground). Every other thing's
          // is from where its place was found.
          let lum = d.place.light;
          if (scuttles(d.e, d.keeps)) {
            grid ??= coarseLight(input, width, height);
            lum = lightAt(grid, pose.ax, pose.ay);
          }
          // A spider's pale grey: a little brighter than the room where it sits, and never quite black.
          const pale = Math.max(2.2 * lum, lum + 0.02);
          gpu.pass({
            program: draw,
            inputs: { uImage: from },
            uniforms: {
              // Row 0 is the picture's top, as in the script; the shader turns its distances to count up from the anchor.
              uAnchor: [pose.ax, pose.ay, pose.size],
              uShare: d.share,
              uKind: pose.facing ? 4 : KIND_NUMBER[d.e.kind],
              uAngle: -pose.angle,
              uPhase: pose.phase,
              uSway: pose.sway,
              uLook: pose.look,
              uLum: lum,
              uTime: seconds - d.e.start,
              uPale: [0.95 * pale, 0.93 * pale, 0.86 * pale],
              uSoft: values.blur * height,
              uFacing: pose.facing,
              uHead: pose.head,
              uArms: pose.arms,
              uLean: pose.lean,
              uLegs: pose.legs,
              uStride1: pose.stride.slice(0, 3),
              uStride2: pose.stride.slice(3, 6),
              uTurn: pose.turn,
            },
            target,
          });
          from = target;
        });
        temps.forEach((t) => gpu.release(t));
      },
      dispose() {},
    };
  },
};
