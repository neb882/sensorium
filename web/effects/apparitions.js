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
//   than the cap are ever on screen. Only the kinds whose strength is above 0 take part. The list is kept, and what is
//   drawn depends only on the frame's seconds, so a clip can be sought.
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
// Where the camera moves (FX-45): the module's own follow (lib/follow.js), fed this effect's input on every frame, on or
// off (`observe`), says how far the scene has moved on the screen. Each place keeps the follow's answer of the frame it
// was found in, and the thing is drawn at its place plus how far the scene has moved since, so that it stays on the wall
// it was put on. One shift of the whole picture cannot follow a camera that walks forward or turns, so a thing can slip
// against the wall then. A thing whose middle as drawn in this frame (`middleOf`: an insect's along its dart, a walker's
// as it walks) is further outside the frame than its own size is not drawn, does
// not count toward the most drawn at once and is not in the way of a new place; its place is kept, so it comes back if
// the camera does.
//
// How it is laid on: in linear light. A dark thing multiplies the light under it by one less its share, so the room's
// grain still shows through it. A spider is mixed toward a pale grey a little brighter than the room's coarse light
// where it sits, which carries half of the grain under it. Every edge is softened by the thing's own soft edge plus
// `blur` (a part of the height), so that a thing can be as soft as the room it is in. A dark thing (a figure, a walker or
// an insect) has a faint pale rim just outside its body, from its edge out to twice its soft edge, added light (so that
// it shows on black) times its share: RIM_LIGHT where the coarse light at its place is 0, none from RIM_UNTIL up, so that
// on lit ground it is as before (DR-11, guessed).
//
// Flashing: nothing but an insect (under 0.04 of the height) comes or goes in under 0.4 seconds.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { grainHash } from '../lib/hash.js';
import { createFollow } from '../lib/follow.js';
import { blurPass, kernelOf } from './visual-acuity-suppression.js';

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
export const RIM_LIGHT = 0.02;
export const RIM_UNTIL = 0.05;

/** The seconds of the schedule a still picture shows. */
export const STILL_AT = 5;

/** The schedule is laid from this many seconds before 0, so that a clip opens with things already there. */
const LEAD = 30;

/** The longest life of any event, in seconds (a figure: 1 + 10 + 1; a spider: 2 + 14 + 2). */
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
    hold = 1 + 9 * u(1);
    fout = 0.5 + 0.5 * u(2);
    // The first stream starts its next figure while this one fades out.
    gap = s === 0 ? -fout * (0.3 + 0.6 * u(3)) : 0.5 + 5.5 * u(3);
  } else if (kind === 'walkers') {
    fin = 0.6;
    hold = 3 + 3 * u(1);
    fout = 0.8;
    gap = 3 + 9 * u(3);
  } else if (kind === 'spiders') {
    fin = 1 + u(0);
    hold = 4 + 10 * u(1);
    fout = 1 + u(2);
    gap = 12 + 23 * u(3);
  } else {
    // An insect: in and out in under half a second, its fades of 0.05 seconds.
    fin = 0.05;
    hold = 0.08 + 0.27 * u(1);
    fout = 0.05;
    gap = 0.4 + 3.1 * u(3);
  }
  return { s, n, kind, fin, hold, fout, gap, p: u(4), look: [u(5), u(6), u(7), u(8), u(9), u(10)], pick: u(11) };
}

/**
 * The schedule of one render: the events let on, laid in order of their start and kept as they are worked out. `on`
 * is the set of kinds that take part, `cap` the most on screen at once. A change of either lays it again from the first.
 */
export class Schedule {
  constructor(seed) {
    this.seed = seed;
    this.key = null;
  }

  reset(cap, on) {
    this.key = `${cap} ${[...on].join(',')}`;
    this.cap = cap;
    this.events = []; // let on, in order of start
    this.alive = []; // the ends of those let on that may still be on, at the walk's time
    this.pending = STREAMS.map((kind, s) => {
      if (!on.has(kind)) return null;
      // Each stream opens at its own time in the LEAD before 0.
      return { n: 0, start: -LEAD + 10 * hashOf(this.seed, s, 0, 20) };
    });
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
  at(seconds, cap, on) {
    const key = `${cap} ${[...on].join(',')}`;
    if (key !== this.key) this.reset(cap, on);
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
  if (e.kind === 'figures') return 0.26 + 0.29 * r;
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
  return schedule
    .at(seconds, cap, on)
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

/** For the tests: where things are drawn on the last frame drawn, { key, kind, x, y, light, limit } each (`key` the thing's
 *  own name in `places`). */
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
uniform int uKind;           // 0 figure, 1 walker, 2 spider, 3 insect
uniform float uAngle;        // the turn of a spider or insect (radians)
uniform float uPhase;        // a walker's stride
uniform float uSway;         // a figure's lean, in parts of its height at its head
uniform vec2 uLook;          // two shape numbers, 0 to 1
uniform float uLum;          // the coarse light's luminance where it was placed
uniform float uTime;         // seconds since it began
uniform vec3 uPale;          // a spider's pale grey, in linear light
uniform float uSoft;         // the extra softness, pixels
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
    float angle = radians(58.0 - 36.0 * fi + 4.0 * sin(0.7 * t + 1.7 * fi + 6.0 * look.y));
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
  float size = uAnchor.z;
  float reach = 3.0 * uSoft + 4.0;
  // Leave out what is far from the thing.
  bool far = uKind <= 1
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
    float d = figure(q, uLook) + 0.018 * (n1 - 0.5) + 0.008 * (n2 - 0.5);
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
  // place is 0 and at nothing from RIM_UNTIL up. Not for a spider, which is pale.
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

/** Where a thing is drawn at `seconds`, from its place: { ax, ay } its anchor in pixels (y down), its size in pixels,
 *  angle, phase and sway, as the shader takes them. */
export function poseOf(e, place, seconds, height) {
  const size0 = sizeOf(e) * height;
  const since = seconds - e.start;
  const life = e.end - e.start;
  const [l0, l1, l2, l3, l4, l5] = e.look;
  if (e.kind === 'figures') {
    // Almost still: a sway of 0.005 of the height at the head, once in 4 to 7 seconds.
    const sway = (0.005 * height * Math.sin((2 * Math.PI * seconds) / (4 + 3 * l2) + 2 * Math.PI * l3)) / size0;
    return { ax: place.x, ay: place.y + size0 / 2, size: size0, angle: 0, phase: 0, sway, look: [l4, l5] };
  }
  if (e.kind === 'walkers') {
    // Walks away: shrinks by a third and rises a little over its life, with a stride of 0.9 a second.
    const f = clamp01(since / life);
    const size = size0 * (1 - f / 3);
    const feet = place.y + size0 / 2 - 0.05 * height * f;
    const x = place.x + (l2 - 0.5) * 0.06 * height * f;
    return { ax: x, ay: feet, size, angle: 0, phase: 2 * Math.PI * 0.9 * since + 2 * Math.PI * l3, sway: 0, look: [l4, l5] };
  }
  if (e.kind === 'spiders') {
    // Still, or creeping under 0.02 of the height a second, facing its way.
    const speed = l2 < 0.5 ? 0 : (0.004 + 0.014 * (l2 - 0.5) * 2) * height;
    const heading = 2 * Math.PI * l3;
    const x = place.x + Math.cos(heading) * speed * since;
    const y = place.y + Math.sin(heading) * speed * since;
    return { ax: x, ay: y, size: size0, angle: heading + Math.PI / 2, phase: 0, sway: 0, look: [l4, l5] };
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
  const t = smooth(since / life);
  const at = (k) => (1 - t) * (1 - t) * p0[k] + 2 * (1 - t) * t * c[k] + t * t * p2[k];
  const tangent = (k) => 2 * (1 - t) * (c[k] - p0[k]) + 2 * t * (p2[k] - c[k]);
  return { ax: at(0), ay: at(1), size: size0, angle: Math.atan2(tangent(1), tangent(0)), phase: 0, sway: 0, look: [l4, l5] };
}

const KIND_NUMBER = { figures: 0, walkers: 1, spiders: 2, insects: 3 };

/** The middle a thing is drawn at in this frame, in pixels (y down): a figure's or walker's half a height above its
 *  feet, a spider's or insect's own middle, where `poseOf` puts it. */
export function middleOf(e, place, seconds, height) {
  const pose = poseOf(e, place, seconds, height);
  return e.kind === 'figures' || e.kind === 'walkers' ? { x: pose.ax, y: pose.ay - pose.size / 2 } : { x: pose.ax, y: pose.ay };
}

export default {
  name: 'apparitions',
  prototype,
  index: null, // the Effect Index entry's address, or null for a plain name (WB-45)
  title: 'Apparitions',
  summary:
    'Things that come and go in the dark parts of the frame: standing shadow figures, small dark figures walking away, pale spiders and small dark insects that dart. Each stays where it was put in the room when the camera moves, as far as one shift of the whole picture follows it. Drawn by the page\'s own code; the sizes and times are a second model\'s by eye, the rest guessed.',
  flicker: false,
  built_to:
    'the things that come and go in reference videos 2 and 4 (docs/REFERENCES.md, "What a second model saw and heard in the two deliriant rooms")',
  params: [
    { name: 'figures', low: 0, high: 1, default: 0, does: 'Standing dark figures, 0.26 to 0.55 of the height, that fade in, stand almost still and fade out.', strength: true },
    { name: 'walkers', low: 0, high: 1, default: 0, does: 'Small dark figures, 0.14 to 0.20 of the height, walking away.', strength: true },
    { name: 'spiders', low: 0, high: 1, default: 0, does: 'Pale spiders, 0.12 to 0.18 across, still or creeping, near the sides.', strength: true },
    { name: 'insects', low: 0, high: 1, default: 0, does: 'Small dark insects that dart along a short path and are gone in under half a second.', strength: true },
    { name: 'busy', low: 0, high: 1, default: 1, does: 'How many things may be on screen at once: 1 at 0, 5 at 1.', steady: true },
    { name: 'blur', low: 0, high: 0.03, default: 0.004, does: 'How much softer the things\' edges are, a part of the height, to match a soft room.' },
    { name: 'dark', low: 0, high: 1, default: 0.5, does: 'How dark a place must be: at 0 darker than half the frame, at 1 darker than nine tenths of it.', steady: true },
  ],
  create(gpu, { seed = 0 } = {}) {
    const coarseLight = coarseLightOf(gpu);
    const draw = gpu.program('apparitions/draw', FRAGMENT);
    const copy = gpu.program('apparitions/copy', COPY);
    const schedule = new Schedule(seed);
    const places = new Map(); // `${s} ${n}` -> { end, place, at }, the place null where none was dark enough, `at` the follow's answer then
    const follow = createFollow(gpu);
    let moved = { x: 0, y: 0 }; // the follow's answer of the last frame

    return {
      /** The follow's answer of the last frame, for the tests. */
      get moved() {
        return { ...moved };
      },
      /** For a frame where the effect is off: the follow still sees it. */
      observe({ input, info, width, height }) {
        moved = follow.at(input, width, height, info);
      },
      apply({ input, output, values, info, width, height }) {
        moved = follow.at(input, width, height, info);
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
            places.set(key, { end: t.e.end, place: placeOf(t.e, grid, width, height, values.dark, others, seed), at: moved });
          }
          const { place: kept, at } = places.get(key);
          if (!kept) continue;
          // Where it is drawn now: its place, moved as the scene has moved since it was found.
          const place = { ...kept, x: kept.x + moved.x - at.x, y: kept.y + moved.y - at.y };
          // Measured from the middle it is drawn at in this frame: an insect darts well away from its place.
          const middle = middleOf(t.e, place, seconds, height);
          const outside = Math.hypot(Math.max(-middle.x, middle.x - width, 0), Math.max(-middle.y, middle.y - height, 0));
          if (outside > sizeOf(t.e) * height) continue;
          drawn.push({ e: t.e, share: t.share, place });
          seen.placed.push({ key, kind: t.e.kind, x: place.x, y: place.y, light: place.light, limit: place.limit });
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
          const pose = poseOf(d.e, d.place, seconds, height);
          const lum = d.place.light;
          // A spider's pale grey: a little brighter than the room where it sits, and never quite black.
          const pale = Math.max(2.2 * lum, lum + 0.02);
          gpu.pass({
            program: draw,
            inputs: { uImage: from },
            uniforms: {
              // Row 0 is the picture's top, as in the script; the shader turns its distances to count up from the anchor.
              uAnchor: [pose.ax, pose.ay, pose.size],
              uShare: d.share,
              uKind: KIND_NUMBER[d.e.kind],
              uAngle: -pose.angle,
              uPhase: pose.phase,
              uSway: pose.sway,
              uLook: pose.look,
              uLum: lum,
              uTime: seconds - d.e.start,
              uPale: [0.95 * pale, 0.93 * pale, 0.86 * pale],
              uSoft: values.blur * height,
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
