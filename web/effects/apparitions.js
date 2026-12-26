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
// Where: on the first frame a thing is drawn, the module reads the scene's coarse light (since FX-95
// of the frame as it came in before the effects, `source`, where the renderer gives it; in linear light,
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
// People (FX-90): `people` puts clothed people in the place of the standing and crossing figures, near and cut off by the
// lower edge of the frame. They have a schedule (`People`), a placing (`standOf`) and a shader of their own, described
// where each is; nothing else on screen comes or goes at another time for them.
// They are drawn from pictures of three-dimensional figures set in the light of the room by lib/people.js (FX-93): the share `ordinary`
// of them everyday men and women, the others the same in deep shade, with no face. None turns to the viewer. Until the picture of one
// has come they are not there; a dark figure drawn by this module is on only where it has failed for good (`lateShare`). Where the profile's blinks shut the
// view fully, one who stands comes and goes behind them (`stayOf`).
//
// An ordinary thing (FX-99): `things` puts a chair that nobody put there to one side of the view, near and cut off by the lower edge as the
// people are, in the light of the room (lib/things.js). It is there or not, and comes and goes in the middle of a full shut of the
// lids and at no other time: `chairOf` says in which stretches between two shuts, and `Stretches` keeps what was so at a stretch's first frame.
// In an upright frame it takes a third of the width at most and stands farther off, to one side, its feet and the shade under it in view (DR-25).
//
// Flashing: nothing but an insect (under 0.04 of the height) comes or goes in under 0.4 seconds.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { grainHash } from '../lib/hash.js';
import { movedOf, carry, carried } from '../lib/follow.js';
import { WHO, TALL, EYES, TOLD, told, lightRound, underLine, SHEETS, createPeople, sheetName, has, want, lateShare, EXPOSURE, ready as readySheets, letGo as letGoSheets } from '../lib/people.js';
import { CHAIRS, THINGS, createThings } from '../lib/things.js';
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

/** Whether a thing of `size` pixels at (x, y) is clear of `o`: of a circle about another thing, or of a person's box
 *  (`half` its half width, `top` its top; it goes out of the frame below). */
const clearOf = (o, x, y, size) => (o.half === undefined
  ? Math.hypot(o.x - x, o.y - y) > 0.5 * (o.size + size)
  : Math.abs(o.x - x) > o.half + 0.5 * size || y + 0.5 * size < o.top);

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
    const clear = others.every((o) => clearOf(o, x, y, size));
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
    if (!others.every((o) => clearOf(o, x, y, size))) continue;
    found.push({ x, y, light: under, limit: behind, far, shows: behind / (under + 0.1 * mean) });
  }
  if (found.length === 0) return null;
  found.sort((p, q) => q.shows - p.shows);
  const take = found[Math.min(found.length - 1, Math.floor(4 * e.pick))];
  return { x: take.x, y: take.y, light: take.light, limit: take.limit, far: take.far };
}

/** For the tests: where things are drawn on the last frame drawn, { key, kind, x, y, light, limit, pose, kept } each (`key`
 *  the thing's own name in `places`, `pose` how it moves by `postureOf`, `kept` what it kept when its place was found), and the people (FX-90) apart. */
export const seen = { placed: [], people: [], chair: null };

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
  d = smin(d, sdTaper(q, vec2(0.0, 0.77), vec2(0.0, 0.86), 0.036, 0.03), 0.02); // the neck, so that the head sits on the body (FX-93)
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

// People who are not there (FX-90). Their height on show, solidity and haze are described by a second model, by eye
// (docs/REFERENCES.md, "What a second model saw in video 5"); their outlines, times, places and movement are guessed.

/** The right half of an outline and its mirror image. */
const both = (right) => [...right, ...right.map(([x, y, c]) => [-x, y, c]).reverse()];

/** Two legs in trousers and shoes under a hem, each `half` as wide each way, `apart` from the middle. */
const LEGS = (hem, half, apart, foot = 0.085) => [1, -1].map((m) => ({ points: [[m * (apart - half), hem + 0.06, 1], [m * (apart + half), hem + 0.06, 1], [m * (apart + 0.85 * half), 0.05], [m * (apart + foot * 0.55), 0.012], [m * (apart + foot * 0.4), 0, 1], [m * (apart - half * 0.8), 0, 1], [m * (apart - half * 0.8), 0.04]] }));

/**
 * The three builds of the drawn figures (FX-90, guessed; the hood and the hat went with FX-93), in parts of their height: x across from the middle, y up from the feet, 1 the top of the head. `parts` are closed outlines laid over one another, a point with a third number a sharp corner, `head` for what turns
 * with the head; `folds` are lines that are just told from the rest, `w` wide and `k` strong. `side` is the same seen from the
 * side, facing right, without arms and legs: `legs` whether they show under the hem, `arms` how freely the arms swing.
 */
const BUILDS = [
  { name: 'coat with its collar up',
    side: { legs: true, arms: 1, parts: [
      { points: [[0.02, 0.87], [0.048, 0.888, 1], [0.062, 0.85], [0.086, 0.785], [0.094, 0.7], [0.086, 0.6], [0.09, 0.5], [0.106, 0.365, 1], [0, 0.355], [-0.104, 0.37, 1], [-0.088, 0.5], [-0.084, 0.6], [-0.1, 0.7], [-0.102, 0.775], [-0.08, 0.835], [-0.058, 0.87], [-0.054, 0.908, 1], [-0.03, 0.88]] },
      { points: [[-0.03, 0.82], [0.03, 0.83], [0.044, 0.862], [0.06, 0.87], [0.067, 0.89], [0.065, 0.915], [0.07, 0.94], [0.063, 0.97], [0.042, 0.993], [0.01, 1.003], [-0.024, 0.995], [-0.046, 0.97], [-0.05, 0.935], [-0.042, 0.9], [-0.034, 0.87]] },
    ], folds: [
      { points: [[0.048, 0.885], [0.03, 0.85], [0.05, 0.79], [0.09, 0.68]], w: 0.006, k: 0.9 }, { points: [[-0.03, 0.5], [-0.045, 0.36]], w: 0.012, k: 0.6 }, { points: [[0.045, 0.5], [0.06, 0.36]], w: 0.012, k: 0.6 },
    ] },
    parts: [
      { points: [[0.02, 0.86], [0.04, 0.89], [0.062, 0.906, 1], [0.068, 0.87], [0.08, 0.846], [0.118, 0.824], [0.15, 0.795], [0.163, 0.745], [0.17, 0.66], [0.176, 0.57], [0.174, 0.49], [0.17, 0.455, 1], [0.162, 0.425], [0.15, 0.405], [0.144, 0.395], [0.156, 0.275, 1], [0.08, 0.262], [0.012, 0.268, 1], [0.004, 0.32], [-0.004, 0.265, 1], [-0.08, 0.258], [-0.158, 0.278, 1], [-0.146, 0.4], [-0.158, 0.47], [-0.184, 0.53], [-0.194, 0.595], [-0.183, 0.68], [-0.165, 0.75], [-0.15, 0.795], [-0.118, 0.824], [-0.08, 0.846], [-0.068, 0.87], [-0.062, 0.906, 1], [-0.04, 0.89], [-0.02, 0.86]] },
      ...LEGS(0.26, 0.047, 0.066),
      { head: true, points: [[0.03, 0.85], [0.036, 0.88], [0.044, 0.91], [0.0465, 0.925], [0.052, 0.932], [0.052, 0.95], [0.047, 0.953], [0.048, 0.975], [0.034, 0.996], [0.008, 1.004], [-0.022, 1.0], [-0.044, 0.984], [-0.049, 0.96], [-0.047, 0.952], [-0.052, 0.95], [-0.052, 0.932], [-0.0465, 0.925], [-0.044, 0.91], [-0.036, 0.88], [-0.03, 0.85]] },
    ],
    folds: [
      { points: [[0.052, 0.9], [0.05, 0.86], [0.06, 0.79], [0.012, 0.65]], w: 0.006, k: 1 }, { points: [[-0.052, 0.9], [-0.05, 0.86], [-0.06, 0.79], [0.002, 0.65]], w: 0.006, k: 1 },
      { points: [[0.008, 0.65], [0.01, 0.45], [0.008, 0.26]], w: 0.004, k: 1 },
      { points: [[0.128, 0.76], [0.13, 0.6], [0.13, 0.42]], w: 0.006, k: 0.9 }, { points: [[-0.128, 0.76], [-0.136, 0.6], [-0.12, 0.49]], w: 0.006, k: 0.9 },
      { points: [[-0.16, 0.495], [-0.105, 0.465]], w: 0.005, k: 0.8 },
      { points: [[0.07, 0.5], [0.09, 0.27]], w: 0.012, k: 0.6 }, { points: [[-0.06, 0.45], [-0.08, 0.27]], w: 0.012, k: 0.6 },
    ] },
  { name: 'dress and long hair',
    side: { legs: false, arms: 0.7, parts: [
      { points: [[0.02, 0.86], [0.04, 0.838], [0.058, 0.795], [0.076, 0.75], [0.068, 0.69], [0.054, 0.625], [0.066, 0.54], [0.09, 0.4], [0.15, 0.03, 1], [0, 0.008], [-0.165, 0.03, 1], [-0.105, 0.35], [-0.086, 0.5], [-0.056, 0.62], [-0.066, 0.7], [-0.07, 0.77], [-0.05, 0.83], [-0.02, 0.86]] },
      { points: [[0.0, 0.82], [0.028, 0.83], [0.038, 0.86], [0.054, 0.868], [0.061, 0.888], [0.059, 0.915], [0.062, 0.94], [0.056, 0.972], [0.034, 0.996], [0.0, 1.003], [-0.034, 0.99], [-0.055, 0.955], [-0.06, 0.9], [-0.066, 0.84], [-0.086, 0.77], [-0.084, 0.7], [-0.066, 0.66, 1], [-0.045, 0.7], [-0.02, 0.76]] },
    ], folds: [
      { points: [[0.03, 0.98], [0.004, 0.92], [-0.012, 0.84], [-0.035, 0.7]], w: 0.006, k: 0.9 }, { points: [[-0.05, 0.63], [0.05, 0.63]], w: 0.005, k: 0.8 },
      { points: [[0.02, 0.6], [0.06, 0.02]], w: 0.012, k: 0.7 }, { points: [[-0.02, 0.6], [-0.05, 0.02]], w: 0.012, k: 0.7 },
    ] },
parts: [
      { points: [[0.022, 0.87], [0.026, 0.852], [0.05, 0.836], [0.092, 0.822], [0.12, 0.8], [0.131, 0.76], [0.131, 0.69], [0.124, 0.63], [0.112, 0.575], [0.108, 0.54], [0.12, 0.49], [0.136, 0.42], [0.162, 0.25], [0.2, 0.03, 1], [0.1, 0.004], [0, 0.01], [-0.1, 0.002], [-0.205, 0.03, 1], [-0.166, 0.25], [-0.138, 0.42], [-0.122, 0.49], [-0.109, 0.54], [-0.114, 0.575], [-0.126, 0.63], [-0.133, 0.69], [-0.132, 0.76], [-0.12, 0.8], [-0.09, 0.824], [-0.05, 0.838], [-0.028, 0.86]] },
      { head: true, points: [[0.03, 0.8], [0.05, 0.742, 1], [0.076, 0.768], [0.072, 0.8], [0.09, 0.832], [0.076, 0.862], [0.06, 0.886], [0.066, 0.92], [0.06, 0.962], [0.04, 0.992], [0.008, 1.004], [-0.024, 1.0], [-0.052, 0.976], [-0.067, 0.935], [-0.063, 0.895], [-0.078, 0.866], [-0.096, 0.832], [-0.082, 0.795], [-0.098, 0.755], [-0.085, 0.715], [-0.075, 0.66, 1], [-0.045, 0.7], [-0.02, 0.76], [0.005, 0.8]] },
    ],
    folds: [
      { head: true, points: [[0.006, 0.99], [-0.022, 0.95], [-0.03, 0.88], [-0.05, 0.8], [-0.052, 0.7]], w: 0.005, k: 0.9 }, { head: true, points: [[0.012, 0.99], [0.036, 0.95], [0.04, 0.89], [0.06, 0.83], [0.055, 0.76]], w: 0.005, k: 0.9 },
      { points: [[-0.05, 0.84], [0, 0.8], [0.05, 0.84]], w: 0.004, k: 0.7 },
      { points: [[0.096, 0.77], [0.09, 0.66], [0.066, 0.56]], w: 0.006, k: 1 }, { points: [[-0.1, 0.77], [-0.092, 0.66], [-0.066, 0.56]], w: 0.006, k: 1 },
      { points: [[-0.1, 0.552], [0, 0.54], [0.1, 0.552]], w: 0.005, k: 0.8 },
      { points: [[0.03, 0.6], [0.05, 0.3], [0.09, 0.01]], w: 0.012, k: 0.7 }, { points: [[-0.02, 0.6], [-0.03, 0.3], [-0.04, 0.01]], w: 0.012, k: 0.7 }, { points: [[-0.06, 0.55], [-0.1, 0.28], [-0.14, 0.01]], w: 0.012, k: 0.6 },
    ] },
  { name: 'broad man in a jacket',
    side: { legs: true, arms: 1, parts: [
      { points: [[0.02, 0.89], [0.055, 0.872], [0.085, 0.82], [0.106, 0.75], [0.112, 0.66], [0.114, 0.57], [0.108, 0.49], [0.102, 0.45, 1], [0, 0.442], [-0.1, 0.45, 1], [-0.1, 0.55], [-0.106, 0.66], [-0.122, 0.74], [-0.114, 0.81], [-0.08, 0.865], [-0.04, 0.892]] },
      { points: [[-0.04, 0.83], [0.04, 0.84], [0.052, 0.878], [0.068, 0.886], [0.073, 0.904], [0.07, 0.925], [0.074, 0.948], [0.066, 0.975], [0.044, 0.996], [0.01, 1.003], [-0.026, 0.996], [-0.049, 0.97], [-0.054, 0.935], [-0.052, 0.895], [-0.056, 0.87]] },
    ], folds: [
      { points: [[0.05, 0.875], [0.055, 0.82], [0.108, 0.68]], w: 0.006, k: 1 }, { points: [[-0.1, 0.452], [0, 0.446], [0.1, 0.452]], w: 0.005, k: 0.8 },
    ] },
    parts: [
      { points: [[0.03, 0.9], [0.052, 0.884], [0.09, 0.868], [0.14, 0.85], [0.174, 0.815], [0.188, 0.75], [0.197, 0.66], [0.204, 0.57], [0.198, 0.49], [0.19, 0.455, 1], [0.184, 0.425], [0.168, 0.402], [0.145, 0.405], [0.14, 0.44, 1], [0.08, 0.432], [0, 0.44], [-0.08, 0.432], [-0.14, 0.442, 1], [-0.145, 0.405], [-0.168, 0.4], [-0.186, 0.425], [-0.194, 0.455, 1], [-0.203, 0.49], [-0.21, 0.57], [-0.2, 0.66], [-0.19, 0.75], [-0.174, 0.815], [-0.14, 0.85], [-0.09, 0.868], [-0.052, 0.884], [-0.03, 0.9]] },
      { points: [[0.15, 0.47, 1], [0.158, 0.4], [0.14, 0.25], [0.125, 0.05], [0.14, 0.015], [0.12, 0, 1], [0.05, 0, 1], [0.045, 0.05], [0.035, 0.25], [0.004, 0.39, 1], [-0.004, 0.39, 1], [-0.035, 0.25], [-0.045, 0.05], [-0.05, 0, 1], [-0.12, 0, 1], [-0.14, 0.015], [-0.125, 0.05], [-0.14, 0.25], [-0.158, 0.4], [-0.15, 0.47, 1]] },
      { head: true, points: both([[0.03, 0.82], [0.05, 0.885], [0.047, 0.9], [0.051, 0.922], [0.055, 0.93], [0.055, 0.95], [0.05, 0.955], [0.048, 0.978], [0.032, 0.998], [0.008, 1.003]]) },
    ],
    folds: [
      { points: [[0.045, 0.88], [0.052, 0.81], [0.01, 0.65]], w: 0.006, k: 1 }, { points: [[-0.045, 0.88], [-0.052, 0.81], [0.002, 0.65]], w: 0.006, k: 1 },
      { points: [[0.006, 0.65], [0.008, 0.44]], w: 0.004, k: 1 },
      { points: [[0.145, 0.77], [0.146, 0.6], [0.15, 0.42]], w: 0.006, k: 1 }, { points: [[-0.145, 0.77], [-0.146, 0.6], [-0.15, 0.42]], w: 0.006, k: 1 },
      { points: [[0.15, 0.438], [0, 0.436], [-0.15, 0.438]], w: 0.005, k: 0.8 },
      { points: [[0.1, 0.38], [0.09, 0.05]], w: 0.01, k: 0.5 }, { points: [[-0.1, 0.38], [-0.09, 0.05]], w: 0.01, k: 0.5 },
    ] },
];

/** The breadth of each build's shoulders, in parts of its height. */
export const SHOULDERS = [0.32, 0.24, 0.37];

/** A closed outline with its corners cut twice, but for those marked with a third number. */
function rounded(points) {
  let p = points;
  for (let k = 0; k < 2; k++) {
    const next = [];
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length];
      next.push(a[2] ? a : [0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]]);
      if (!b[2]) next.push([0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]);
    });
    p = next;
  }
  return p;
}

/** A point of a build as seen: the shoulder on its right lower than the other, and with `turned` a quarter turned to its right. */
function asSeen([x, y, corner], head, turned) {
  const across = !turned ? x : head ? x * (x > 0 ? 1.02 : 0.97) + TURNED : x * (x > 0 ? 0.8 : 0.92) + 0.006;
  return [across, head ? y : y - 0.1 * x * smooth((y - 0.45) / 0.35), corner];
}

/** How far to its side a quarter-turned person's head sits, in parts of its height. */
export const TURNED = 0.013;

/** How many of an outline's edges are passed over together where their box is further off than an edge already found. */
const RUN = 8;

/** A closed outline made ready for `polygonDistance`: its corners laid end to end, x then y, its box and the boxes of its runs of edges. */
function readied(points) {
  const p = Float64Array.from(points.flatMap(([x, y]) => [x, y]));
  const edges = p.length / 2;
  const boxed = (from, to) => {
    const box = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = from; i < to; i++) {
      for (const k of [i, (i + edges - 1) % edges]) {
        box[0] = Math.min(box[0], p[2 * k]);
        box[1] = Math.max(box[1], p[2 * k]);
        box[2] = Math.min(box[2], p[2 * k + 1]);
        box[3] = Math.max(box[3], p[2 * k + 1]);
      }
    }
    return box;
  };
  const runs = [];
  for (let from = 0; from < edges; from += RUN) runs.push({ from, to: Math.min(from + RUN, edges), box: boxed(from, Math.min(from + RUN, edges)) });
  // `y` is the row its crossings (a corner's x and how far right of it the edge is) are worked out for, `last` the run that was nearest.
  return { p, edges, box: boxed(0, edges), runs, y: NaN, crossings: [], last: 0 };
}

/** The signed distance (negative inside) from an outline made ready; 1 where it is over `near`. */
function polygonDistance(o, x, y, near) {
  const { p, edges, box, runs } = o;
  if (x < box[0] - near || x > box[1] + near || y < box[2] - near || y > box[3] + near) return 1;
  if (y !== o.y) {
    o.y = y;
    o.crossings.length = 0;
    for (let i = 0, j = edges - 1; i < edges; j = i++) {
      const ay = p[2 * i + 1];
      const by = p[2 * j + 1];
      if (ay > y !== by > y) o.crossings.push(p[2 * i], ((p[2 * j] - p[2 * i]) * (y - ay)) / (by - ay));
    }
  }
  let inside = false;
  for (let k = 0; k < o.crossings.length; k += 2) if (x - o.crossings[k] < o.crossings[k + 1]) inside = !inside;
  let d = inside ? Infinity : near * near;
  let nearest = -1;
  // The run that was nearest last time first, so that most of the others are passed over by their boxes.
  for (let n = 0; n < runs.length; n++) {
    const at = (o.last + n) % runs.length;
    const { from, to, box: b } = runs[at];
    const off = Math.max(b[0] - x, x - b[1], 0) ** 2 + Math.max(b[2] - y, y - b[3], 0) ** 2;
    if (off > d) continue;
    for (let i = from; i < to; i++) {
      const j = i ? i - 1 : edges - 1;
      const ax = p[2 * i];
      const ay = p[2 * i + 1];
      const ex = p[2 * j] - ax;
      const ey = p[2 * j + 1] - ay;
      const wx = x - ax;
      const wy = y - ay;
      let h = (wx * ex + wy * ey) / (ex * ex + ey * ey || 1);
      h = h < 0 ? 0 : h > 1 ? 1 : h;
      const ux = wx - ex * h;
      const uy = wy - ey * h;
      const here = ux * ux + uy * uy;
      if (here < d) {
        d = here;
        nearest = at;
      }
    }
  }
  if (nearest < 0) return 1;
  o.last = nearest;
  return inside ? -Math.sqrt(d) : Math.sqrt(d);
}

/** The distance from an open line, and how far along it (0 to 1) the nearest point is. */
function lineDistance(p, x, y) {
  let d = Infinity;
  let along = 0;
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1];
    const ex = p[i][0] - ax;
    const ey = p[i][1] - ay;
    const h = clamp01(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey));
    const here = Math.hypot(x - ax - ex * h, y - ay - ey * h);
    if (here < d) {
      d = here;
      along = (i - 1 + h) / (p.length - 1);
    }
  }
  return [d, along];
}

/** The views of a build: 'front', 'turned' a quarter, and 'side' for one that walks, without its arms and legs, which the shader draws. */
export const VIEWS = ['front', 'turned', 'side'];

/**
 * A build's shape: `distance(x, y)` from its outline and `fold(x, y)` how much a fold, a lapel or a seam shows there (0 to
 * about 1), in parts of its height, x across from its middle and y up from its feet.
 */
export function shapeOf(build, view) {
  const turned = view === 'turned';
  const side = view === 'side';
  const { parts, folds } = side ? BUILDS[build].side : BUILDS[build];
  const outlines = parts.map((q) => readied(rounded(q.points.map((p) => (side ? p : asSeen(p, q.head, turned))))));
  const lines = folds.map((f) => {
    const points = f.points.map((p) => (side ? p : asSeen(p, f.head, turned)));
    const xs = points.map((q) => q[0]);
    const ys = points.map((q) => q[1]);
    return { ...f, points, box: [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] };
  });
  return {
    distance(x, y) {
      let d = 1;
      for (const o of outlines) {
        const b = polygonDistance(o, x, y, Math.max(d, 0) + 0.006);
        const h = clamp01(0.5 + (0.5 * (b - d)) / 0.006);
        d = b * (1 - h) + d * h - 0.006 * h * (1 - h);
      }
      return d;
    },
    fold(x, y) {
      let most = 0;
      for (const f of lines) {
        const far = 8 * f.w; // nothing of it is left there
        if (x < f.box[0] - far || x > f.box[1] + far || y < f.box[2] - far || y > f.box[3] + far) continue;
        const [d, along] = lineDistance(f.points, x, y);
        most = Math.max(most, f.k * Math.exp(-((d / (1.5 * f.w)) ** 2)) * smooth(along / 0.2) * smooth((1 - along) / 0.3));
      }
      return most;
    },
  };
}

/** The grid a shape is kept on: its size, the height of a cell in parts of the person's, and the distance its bytes reach. */
export const SHAPE_W = 128;
export const SHAPE_H = 272;
const CELL = 1 / 256;
const FAR = 0.25;

const TEXELS = new Map(); // a build and its view -> { bytes, row, shape }: the rows under `row` are worked out

/** For the tests: how many rows of shapes have been worked out in all. */
export const shapeRows = { made: 0 };

/** Works out up to `rows` more rows of a shape; true once it is whole. */
function shapeAhead(build, view, rows) {
  const key = `${build} ${view}`;
  let kept = TEXELS.get(key);
  if (!kept) TEXELS.set(key, (kept = { bytes: new Uint8Array(4 * SHAPE_W * SHAPE_H), row: 0, shape: shapeOf(build, view) }));
  for (const to = Math.min(kept.row + rows, SHAPE_H); kept.row < to; kept.row++) {
    const y = (SHAPE_H - 8 - kept.row - 0.5) * CELL;
    for (let i = 0; i < SHAPE_W; i++) {
      const x = (i + 0.5 - SHAPE_W / 2) * CELL;
      const d = kept.shape.distance(x, y);
      const word = Math.round(65535 * clamp01(0.5 + d / (2 * FAR)));
      const at = 4 * (kept.row * SHAPE_W + i);
      kept.bytes[at] = word >> 8;
      kept.bytes[at + 1] = word & 255;
      kept.bytes[at + 2] = d < 0 ? Math.round(200 * kept.shape.fold(x, y)) : 0;
      kept.bytes[at + 3] = 255;
    }
    shapeRows.made += 1;
  }
  if (kept.row === SHAPE_H) kept.shape = null;
  return kept.row === SHAPE_H;
}

/** A shape as texels, row 0 at its top: the distance in the first two bytes, the fold in the third. Kept once worked out. */
export function shapeTexels(build, view) {
  shapeAhead(build, view, SHAPE_H);
  return TEXELS.get(`${build} ${view}`).bytes;
}

/** The rows of shapes worked out ahead in one frame of a clip: a shape in 17 frames, and the second person is a second off at the least. */
export const ROWS_A_FRAME = 16;

/** Whoever comes next in each stream. They are not yet counted among those shown alone: the first to come once the last of them has gone will be. */
function comingOf(people) {
  const alone = people.next.filter((e) => e.start >= people.free).sort((p, q) => p.start - q.start)[0];
  return people.next.map((e) => (e === alone ? { ...e, shown: people.alone } : e));
}

/** The picture a person is drawn from. */
const sheetFor = (e, cross, narrow) => sheetName(e.who, walksAcross(e, cross, narrow) ? 'walk' : 'stand');

/** Asks for the pictures of the people on and, in a clip, of those who come next, the soonest first (FX-93). */
function wantSheets(gpu, people, seconds, cross, narrow, clip, walks) {
  const all = [...people.at(seconds, undefined, clip ? NEAR : 0), ...(clip ? comingOf(people) : [])];
  want([...new Set(all.sort((p, q) => p.start - q.start).map((e) => sheetName(e.who, walks(e) || walksAcross(e, cross, narrow) ? 'walk' : 'stand')))], performance.now(), gpu);
}

/**
 * Works out the shapes of the people on and of those who come next (FX-90), the soonest first, a few rows a frame, so that no
 * frame waits for a whole one. `opening` is an instance's first frame: whoever comes within a second is made ready there.
 * What is drawn does not depend on it: a shape that is not ready when it is drawn is finished then.
 */
function readyShapes(people, seconds, cross, narrow, opening) {
  const wanted = [];
  // The schedule may have been laid some seconds ahead, so that whoever comes next is in it already.
  people.at(seconds);
  for (const e of [...people.events.filter((o) => o.end > seconds), ...comingOf(people)]) {
    if (has(sheetFor(e, cross, narrow))) continue; // drawn from their picture and not from a shape
    if (walksAcross(e, cross, narrow)) {
      wanted.push([e.start, e.build, 'side']);
      if (e.stops) wanted.push([e.start + SETS_OFF, e.build, 'front']);
    } else wanted.push([e.start, e.build, e.turned ? 'turned' : 'front']);
  }
  wanted.sort((p, q) => p[0] - q[0]);
  let rows = ROWS_A_FRAME;
  for (const [when, build, view] of wanted) {
    if (opening && when < seconds + 1) {
      shapeTexels(build, view);
      continue;
    }
    const before = shapeRows.made;
    shapeAhead(build, view, rows);
    rows -= shapeRows.made - before;
    if (rows <= 0) return;
  }
}

/** The streams of people, numbered after those of STREAMS, and so the most on at once. */
export const PEOPLE_STREAMS = 2;

/**
 * The times of person `n` of stream `s` (0 or 1) and the gap after it (seconds), and its own numbers, all from the hash. The holds and gaps are fitted to
 * blinks 15 seconds apart (DR-25, guessed; held 4 to 9 with gaps of 1 to 5 before, for 20 seconds): the first stream's next person comes soon after the
 * one before, so that somebody is there when the lids open again, and the second stream waits 3.5 seconds longer, so that no more are there at once.
 */
export function personOf(seed, s, n) {
  const u = (f) => hashOf(seed, STREAMS.length + s, n, f);
  return {
    seed, s, n,
    fin: 2 + 2 * u(401), hold: 5 + 2.5 * u(402), fout: 1.5 + 1.5 * u(403), gap: 1 + u(404) + (s === 1 ? 3.5 : 0), p: u(405),
    build: 5 * u(406) < 2 ? Math.floor(3 * u(431)) : Math.min(Math.floor(5 * u(406)), 4) - 2, // FX-93: who had a hat or a hood has one of the others
    common: u(432),
    who: u(433),
    turned: u(407) < 0.45,
    side: u(408) < 0.5 ? -1 : 1,
    tall: u(410),
    solid: 0.89 + 0.06 * u(411),
    middle: u(412),
    left: u(413) < 0.5,
    in: 0.2 + 0.1 * u(414),
    breath: [3.5 + 2 * u(415), 7 + 4 * u(416), 2 * Math.PI * u(417)],
    looks: u(418) < 0.6,
    looksAt: u(419),
    looksFor: 1 + 0.8 * u(420),
    smoke: [u(422), u(423)],
    cross: u(425),
    lasts: u(427) < 0.45 ? 7 + u(426) : 5 + 3 * u(426), // one that stops has longer, so that it need not hurry
    stops: u(427) < 0.45,
    stopAt: 0.3 + 0.4 * u(428),
    stopFor: 1.3 + 0.7 * u(429),
  };
}

/**
 * The people's schedule (FX-90): two streams, every time from the hash alone, so that it is never laid again. The first
 * stream's first person has wholly arrived and still stands at STILL_AT, so that a still picture shows one; the second
 * stream's first starts between 1 and 6 seconds. `alone` marks those that start while no other so marked is on: in a
 * frame narrower than it is tall only they are shown, and `shown` counts them from 0. The share of them who are ordinary (FX-93)
 * decides who each is, so another share lays the schedule again; its times stay.
 */
export class People {
  constructor(seed, ordinary = 0) {
    this.seed = seed;
    this.reset(ordinary);
  }

  /** Lays the schedule from the first person, with the share `ordinary` of them ordinary. */
  reset(ordinary) {
    this.ordinary = ordinary;
    this.events = [];
    this.next = [];
    this.lately = [[], []]; // the last people of each stream: who they are
    for (const s of [0, 1]) {
      const e = this.person(s, 0);
      const u = hashOf(this.seed, STREAMS.length + s, 0, 424);
      e.start = s === 0 ? STILL_AT - e.fin - (0.1 + 0.5 * u) * e.hold : 1 + 5 * u;
      this.next.push(e);
    }
    this.free = -Infinity;
    this.alone = 0;
  }

  /**
   * Person `n` of stream `s`, whom nobody has seen yet: ordinary or in the shade, and which of the six: none of those of the other
   * stream who can be on with them, nor the one before them.
   */
  person(s, n) {
    const e = personOf(this.seed, s, n);
    e.ordinary = e.common < this.ordinary;
    const not = new Set([...this.lately[1 - s].slice(-2), ...this.lately[s].slice(-1)]);
    const left = WHO.map((_, i) => i).filter((i) => !not.has(i));
    e.who = left[Math.floor(e.who * left.length)];
    this.lately[s] = [...this.lately[s].slice(-1), e.who];
    return e;
  }

  /** The people on at `seconds`, in order of their start; with `about`, those on within so many seconds of it too. */
  at(seconds, ordinary = this.ordinary, about = 0) {
    if (ordinary !== this.ordinary) this.reset(ordinary);
    seconds += about;
    for (;;) {
      const s = this.next[1].start < this.next[0].start ? 1 : 0;
      const e = this.next[s];
      if (e.start > seconds) break;
      e.end = e.start + e.fin + e.hold + e.fout;
      e.alone = e.start >= this.free;
      e.shown = e.alone ? this.alone++ : null;
      if (e.alone) this.free = e.end;
      this.events.push(e);
      const then = this.person(s, e.n + 1);
      then.start = e.end + e.gap;
      this.next[s] = then;
    }
    return this.events.filter((e) => e.start <= seconds && e.end > seconds - 2 * about);
  }
}

/** How far a person has come out of the haze at `seconds`, 0 to 1, evenly in time; it goes back the same way. */
export function arrivedOf(e, seconds) {
  return Math.min(clamp01((seconds - e.start) / e.fin), clamp01((e.end - seconds) / e.fout));
}

/** The share of its solidity a person shows when it has come so far: a faint dark first, the rest as its outline sharpens. */
export const hazeShare = (come) => 0.35 * smooth(come / 0.45) + 0.65 * smooth((come - 0.3) / 0.7);

/** How soft its outline is then, in parts of its height, beyond `blur`. */
export const hazeSoft = (come) => 0.1 * (1 - smooth((come - 0.15) / 0.75)) ** 1.5;

/** Its light behind counts as light from this many times the frame's mean. */
export const LIT = 1.3;

/**
 * The picture's eye line (FX-93), in parts of its height from the top: a camera held at eye height has everybody's eyes on about one line, near or
 * far, and only their feet go lower the nearer they are. Each version has its own, 0.3 to 0.42 (guessed).
 */
export const eyeLineOf = (seed) => 0.3 + 0.12 * hashOf(seed, STREAMS.length, 0, 440);

/** How much lower the crown of one who walks is than of one who stands, over a stride: the mean of the six in their sheets. */
const DIP = 0.014;

/** How much longer a person's legs may be drawn in an upright frame, so that they go out of it: in a frame that stands still. */
const LONGEST_LEGS = 1.1;

/** A person's size and where its top is, in pixels, by the eye line (its own seed's, or `line` where it is given), carried `shift` pixels down with the scene, and `slim`, how much narrower it is drawn: its shoulders are at most
 *  0.4 of the frame's width, made narrower by up to 0.15 first and then smaller, but for an upright frame, where they may be wider. */
export function buildOf(e, width, height, shift = 0) {
  const line = e.line ?? eyeLineOf(e.seed);
  // The furthest has the feet just out of the frame.
  const least = Math.max(0.82, (1.09 - line) / EYES / 0.95);
  const size = (least + (1.5 - least) * e.tall) * (TALL[e.who] ?? 1) * height;
  // Held within the frame however far the scene has been carried up or down.
  const at = Math.min(Math.max(line * height + shift, 0.22 * height), 0.5 * height);
  const topOf = (tall) => at + Math.min(Math.max(underLine(e.who, tall), -0.01 * height), 0.01 * height) - (1 - EYES) * tall;
  const most = (0.4 * width) / SHOULDERS[e.build];
  if (size <= most) return { top: topOf(size), size, slim: 1 };
  // In an upright frame, never so small that the legs are drawn over LONGEST_LEGS longer to reach the frame's lower edge: there the shoulders are wider.
  const enough = (1.03 * height - at) / (EYES - 0.5 + 0.5 * (e.legs ?? LONGEST_LEGS));
  const held = Math.max(most, Math.min(size, 0.9 * height, most / 0.85), enough);
  return { top: topOf(held), size: held, slim: Math.max(most / held, 0.85) };
}

/**
 * Where a person stands (FX-90), from its own hash, the coarse light and `other`, the person already there
 * ({ x, half }, its middle and half its breadth in pixels, or null): the middle of the upright window of 0.2 by 0.4 of the frame's height, from the top of its head
 * down, with the highest mean light, where that is LIT times the frame's mean or more, and in another third of the frame
 * than the other person and clear of its shoulders, so that two do not run into one, and where the head is told from what is behind it (`told`, FX-93). Else at a side, 0.2 to 0.3 of the width in, away from the other. Middles nearer a side than 0.2
 * of the width are left out, since the deliriant draft's dark edge is black there, and the middle tenth of the width
 * is left out unless its number is under a third.
 */
export function standOf(e, grid, width, height, other = null, shift = 0) {
  const { top, size, slim } = buildOf(e, width, height, shift);
  const half = 0.5 * SHOULDERS[e.build] * size * slim;
  let mean = 0;
  for (const v of grid.lum) mean += v / grid.lum.length;
  const third = (x) => Math.min(Math.floor((3 * x) / width), 2);
  const tellAt = (x) => {
    const head = top + 0.06 * size;
    return Math.abs(told(Number.isInteger(e.who) ? e.who : 0, e.ordinary, lightRound((i, j) => lightAt(grid, x + i * height, head + j * height)), lightAt(grid, x, head)));
  };
  let best = null;
  let clearest = null; // of the places that are free, the one where the head is told best
  for (let c = 0; c <= 60; c++) {
    const across = 0.2 + (0.6 * c) / 60;
    const x = across * width;
    if (e.middle >= 1 / 3 && Math.abs(across - 0.5) < 0.05) continue;
    if (other !== null && (third(x) === third(other.x) || Math.abs(x - other.x) < half + other.half)) continue;
    const tell = tellAt(x);
    if (!(clearest && clearest.tell >= tell)) clearest = { x, light: 0, tell };
    let light = 0;
    for (let j = 0; j < 9; j++) for (let i = 0; i < 5; i++) light += lightAt(grid, x + ((i - 2) / 5) * 0.2 * height, top + ((j + 0.5) / 9) * 0.4 * height) / 45;
    if (tell >= TOLD && light >= LIT * mean && !(best && best.light >= light)) best = { x, light };
  }
  if (!best) {
    const left = other === null ? e.left : other.x > width / 2;
    const x = (left ? e.in : 1 - e.in) * width;
    best = tellAt(x) >= TOLD || clearest === null ? { x, light: 0 } : clearest;
  }
  // Its place is the middle of its shoulders, and the light there is what its rim goes by.
  const y = top + (1 - PIVOT) * size;
  return { x: best.x, y, half, light: lightAt(grid, best.x, y), lit: best.light > 0 };
}

/** A place found on one picture's coarse light with the light another has there: that of the picture the thing is drawn on. */
const litBy = (place, light, places) => (place && light() !== places() ? { ...place, light: lightAt(light(), place.x, place.y) } : place);

/** The height on a person, in parts of its own, that is carried with the scene: its shoulders. */
const PIVOT = 0.8;

/**
 * Whether a person walks across (FX-90): the share `cross` of them do, and the first of the second stream, which comes
 * between 1 and 6 seconds, wherever `cross` is above 0. The first of the first stream, whom a still picture shows, never does.
 * In a frame narrower than it is tall the first of the second stream is mostly not shown, so there the second person shown
 * walks as well, about 8 to 20 seconds in.
 */
export const walksAcross = (e, cross, narrow = false) => cross > 0 && !(e.s === 0 && e.n === 0)
  && ((e.s === 1 && e.n === 0) || (narrow && e.shown === 1) || e.cross < cross);

/** How long a walker takes to show and to go, outside the frame, and to come to a stop or set off (seconds). */
const SHOWS_IN = 0.4;
const SETS_OFF = 0.4;
/** How long the side's shape and the front's take to cross over where a walker stops (seconds). */
const TURNS_IN = 0.5;

/**
 * A walker at `t` seconds from its start (FX-90), in a frame `width` wide, `size` pixels tall itself: its middle `x` from
 * just outside one edge to just outside the other, over `lasts` seconds in all, its stop with it, and never longer than its
 * event; `share` of it showing (0 to 1, whole wherever it is in the frame), `front` how far it has turned to the viewer (0
 * to 1) and its legs and arms by `strideOf`, slowing as it stops. Null once it is gone.
 */
export function crossingOf(e, t, width, size) {
  const lasts = Math.min(e.lasts, e.fin + e.hold + e.fout - 0.1);
  if (t < 0 || t >= lasts) return null;
  const pause = e.stops ? e.stopFor : 0;
  const walking = lasts - pause;
  const edge = 0.22 * size;
  // Its speed, so that it is wholly outside for SHOWS_IN at each end.
  const paid = walking - SETS_OFF * (e.stops ? 2 : 1);
  const speed = (width + 2 * edge) / (paid - 2 * SHOWS_IN);
  const from = -edge - SHOWS_IN * speed;
  const first = e.stops ? SETS_OFF + e.stopAt * paid : walking;
  const second = walking - first;
  let run;
  if (t < first) run = runAt(t, first, SETS_OFF);
  else if (t < first + pause) run = { ease: 0, gone: first - SETS_OFF };
  else {
    const then = runAt(t - first - pause, second, SETS_OFF);
    run = { ease: then.ease, gone: first - SETS_OFF + then.gone };
  }
  const x = from + speed * run.gone;
  const heights = speed / size;
  const steps = Math.min(Math.max(heights / 0.29, 0.9), 1.9);
  const half = Math.min(Math.asin(Math.min(heights / (steps * 2 * LEG), 1)), 0.45);
  const into = t - first;
  const front = e.stops ? Math.min(smooth(into / TURNS_IN), smooth((pause - into) / TURNS_IN)) : 0;
  const phase = Math.PI * steps * run.gone + 2 * Math.PI * e.smoke[0];
  return {
    x: e.side > 0 ? x : width - x,
    share: Math.min(smooth(t / SHOWS_IN), smooth((lasts - t) / SHOWS_IN)),
    front, phase, ease: run.ease,
    heights, gone: run.gone, stopped: first - SETS_OFF, // for the stride of their picture (`strideThrough`)
    stride: strideOf(phase, half * run.ease),
  };
}

/** How far from the moment a person would come or go the lids may be shut for it to be then (seconds, guessed, FX-93), and how long
 *  one takes who comes or goes before open eyes: at most a third of a second. */
export const NEAR = 5;
export const QUICK = 0.3;

/**
 * When a person who stands comes and goes (FX-93): { from, to, soon, late }, the seconds at which half of them is there, and how long each
 * takes: 0 where the lids are shut at the time. The two moments are the middles of their fades by the schedule. `shuts` (the blinks'
 * `shutsOf`) says when the lids are fully shut: the middle of the stretch nearest to a moment, if within NEAR of it, takes its place,
 * so that one look they are there and the next they are not. Two moments that follow each other are moved to two that do.
 * Null without `shuts`: they come and go by the haze, as they did. `walks` where neither moment has one: they walk across instead, but
 * for the first of all, whom a still picture shows.
 */
export function stayOf(e, shuts) {
  const [comes, goes] = [e.start + e.fin / 2, e.end - e.fout / 2];
  const near = shuts?.(comes - 2 * NEAR, goes + 2 * NEAR);
  if (!near) return null;
  const nearest = (t) => near.map(([a, b]) => (a + b) / 2).filter((m) => Math.abs(m - t) <= NEAR).sort((p, q) => Math.abs(p - t) - Math.abs(q - t))[0];
  const [m, n] = [nearest(comes), nearest(goes)];
  // The same stretch cannot hold both: they were there for less than it lasts.
  const from = m ?? comes;
  const to = n !== undefined && n > from ? n : goes;
  return { from, to, soon: m === undefined ? QUICK : 0, late: to === n ? 0 : QUICK, walks: m === undefined && n === undefined && !(e.s === 0 && e.n === 0) };
}

/** How far on the way a person who stands so is at `seconds`, 0 to 1, evenly in time, and how much of them is there. */
export function wayAt({ from, to, soon, late }, seconds) {
  const on = soon > 0 ? clamp01((seconds - from) / soon + 0.5) : seconds >= from ? 1 : 0;
  const off = late > 0 ? clamp01((to - seconds) / late + 0.5) : seconds < to ? 1 : 0;
  return Math.min(on, off);
}
export const thereAt = (stay, seconds) => smooth(wayAt(stay, seconds));

/**
 * How far through their picture's stride a walker is (FX-93), a whole stride being 1: by the way they have gone, so that their feet
 * keep to the ground, but no slower than a stride in SLOWEST seconds, whose feet are out of the frame. One that stops does so with the
 * legs passing and the arms down.
 */
function strideThrough(e, crossing, { stride, feet, head, still, frames }) {
  const rate = Math.max((crossing.heights * (feet - head)) / stride, 1 / SLOWEST);
  return rate * crossing.gone + (e.stops ? still / frames - rate * crossing.stopped : e.smoke[0]);
}
const SLOWEST = 1.7;

/** How solid a person is by their weight (`weightOf` of `people`): wholly, wherever it is above 0 (FX-105, the owner's word that these look like
 *  reality; half see-through where they began until then). So `people` says how many are there, and never how solid they are. */
export const bodyOf = (weight) => (weight > 0 ? 1 : 0);

/**
 * How far each person is there from frame to frame (FX-105), so that nobody comes or goes in one before open eyes, as long as the effect is on: from what
 * they were at the frame before toward what they are to be at this one, a whole way in QUICK, or at once where the lids are fully shut. What they are to
 * be is by `people` (`bodyOf` of their weight) and by the time they stand (`wayAt`), whose own coming and going is no faster and so is
 * left as it is. It remembers the frame before, drawn or watched (`see`), and who was there. A frame that does not go on from that one (the first,
 * one after a jump in time, a lone still) and a paused one drawn again have everybody at the end of their way, so that at a level held
 * still a frame reached directly is the frame reached in order.
 */
export class Levels {
  constructor() {
    this.last = null; // the seconds of the frame before
    this.there = new Map(); // a person's key -> how far they were there at that frame, for whoever was at all
    this.were = this.there;
  }

  /** Takes in a new frame, before `of` is asked about it. */
  begin(info, seconds, strength) {
    const gone = this.last !== null && info?.repeat === false ? seconds - this.last : -1;
    this.before = this.last;
    const shut = info?.shuts?.(seconds, seconds)?.length > 0; // by the same times as `stayOf`
    this.step = gone >= 0 && gone <= GOES_ON && !shut ? gone / QUICK : null;
    this.last = seconds;
    this.strength = strength;
    this.were = this.step === null ? new Map() : this.there;
    this.there = new Map();
  }

  /** Whether anybody can be there at this frame. */
  get some() {
    return this.strength > 0 || this.were.size > 0;
  }

  /** Whether somebody was there at the frame before, and so may still be going. */
  was(key) {
    return this.were.has(key);
  }

  /** How far person `e` is there, 0 to 1, who by their time is `way` of the way (0 once it is over), and came to their place at `start`. One who `drifts`, out of the haze or
   *  over the frame's edge, comes by that alone. */
  of(e, key, way, start, drifts) {
    const to = way * bodyOf(weightOf(this.strength, e.p));
    let now = to;
    if (this.step !== null) {
      const from = this.were.get(key) ?? (drifts && start >= this.before ? to : 0);
      if (Math.abs(to - from) > this.step + 1e-9) now = from < to ? from + this.step : from - this.step;
    }
    if (now > 0) this.there.set(key, now);
    return smooth(now);
  }

  /** A frame the effect is off for (`people` and `things` both 0, in the draft at 0.4 and below): nobody is there, and whoever was goes at once. */
  see(info, seconds) {
    if (info?.repeat === undefined) return;
    this.last = seconds;
    this.there = new Map();
  }
}

/** A standing person goes back into the haze once the scene's zoom has made them this many times the size they came with, or
 *  once the top of their head has been carried over the frame's upper edge, and is gone GOES_IN seconds later (guessed). */
export const GROWN = 1.5;
export const GOES_IN = 1;

/**
 * The people drawn at `seconds` (FX-90), each `{ e, key, x, y, top, size, turn, slim, share, come, view, ... }` as the shader and the tests
 * take them. A person's place is found on the first frame it is asked for and kept in `stands`, after that of the
 * person who was there when it came, so that on a still picture a frame reached directly is the frame reached in order.
 * `stands` also keeps `leaves`, the time of the first frame drawn on which they had grown by GROWN or their head was over the upper
 * edge: from then they go, whatever the camera does next. Like the place, it depends on the frames drawn before, as the follow
 * does: a saved video and a played one agree to within a frame, and a frame reached directly after a zoom does not know of it.
 * Who comes or goes as `people` moves is in `levels` (FX-105), so somebody may still be going where it is 0.
 */
function peopleNow({ people, stands, levels, seed, seconds, values, moved, width, height, light, places, shuts = null, gpu, still = false }) {
  if (!levels.some) return [];
  const narrow = width < height;
  // With `shuts` a person may be there up to NEAR before or after their time by the schedule.
  const stays = new Map();
  const stay = (e) => { if (!stays.has(e)) stays.set(e, stayOf(e, shuts)); return stays.get(e); };
  // Whether somebody walks across and how long they stay go by values that move with the level: once they are on, what was so then holds (FX-105).
  const keptOf = (e) => stands.get(`${e.s} ${e.n}`);
  const across = (e) => walksAcross(e, values.cross ?? 0, narrow) || Boolean(stay(e)?.walks);
  const stayingOf = (e) => (keptOf(e) ? keptOf(e).stay : across(e) ? null : stay(e));
  const spanOf = (e) => {
    const staying = stayingOf(e);
    return staying ? [staying.from - staying.soon / 2, staying.to + staying.late / 2] : [e.start, e.end];
  };
  for (const [key, kept] of stands) if (kept.end < seconds - 60 || kept.start > seconds) stands.delete(key);
  const on = people.at(seconds, values.ordinary ?? 0, shuts || levels.were.size ? NEAR : 0).filter((e) => (!narrow || e.alone) && ((spanOf(e)[0] <= seconds && spanOf(e)[1] > seconds) || levels.was(`${e.s} ${e.n}`)));
  const placeFor = (e) => {
    const key = `${e.s} ${e.n}`;
    const [start, end] = spanOf(e);
    if (!stands.has(key) && across(e)) {
      // A walker has no place across, and keeps the level it walks at and the light along it.
      const { size, top } = buildOf(e, width, height, moved.y);
      const y = top + (1 - PIVOT) * size;
      let along = 0;
      for (let i = 0; i < 9; i++) along += lightAt(light(), ((i + 0.5) / 9) * width, y) / 9;
      stands.set(key, { start, end, place: { x: width / 2, y, light: along, lit: false }, at: moved, stir: 0, walks: true, stay: null });
    }
    if (!stands.has(key)) {
      // The last of them and not the first: one who is about to go and one who comes with `e` can both be there, and `e` stands beside the second.
      // Nor, where the slider has moved the shuts and so whose turn it is, in the place of one who already stands (DR-25).
      const already = (o) => o !== e && keptOf(o) && !keptOf(o).walks && keptOf(o).start <= seconds && keptOf(o).end > seconds;
      const before = narrow ? null : people.events.findLast((o) => o !== e && spanOf(o)[0] <= start && spanOf(o)[1] > start && (spanOf(o)[0] < start || o.s < e.s)) ?? people.events.findLast(already);
      const there = before ? placeFor(before) : null;
      const other = there && !there.walks ? { x: carry(there.at, moved, there.place, width, height).x, half: there.place.half } : null;
      stands.set(key, { start, end, place: litBy(standOf(e, places(), width, height, other, moved.y), light, places), at: moved, stir: values.stir ?? 0, walks: false, stay: stay(e) });
    }
    return stands.get(key);
  };
  const found = [];
  for (const e of on) {
    const staying = stayingOf(e);
    const [start, end] = spanOf(e);
    const body = levels.of(e, `${e.s} ${e.n}`, staying ? wayAt(staying, seconds) : seconds < end ? 1 : 0, start, !staying);
    if (!(body > 0)) continue;
    const kept = placeFor(e);
    const crossing = kept.walks ? crossingOf(e, seconds - e.start, width, buildOf(e, width, height).size) : null;
    if (kept.walks && !(crossing?.share > 0)) continue;
    // A walker goes from edge to edge of the frame and is only carried up and down with the scene, its head in the frame.
    const { turn, zoom } = kept.walks ? { turn: 0, zoom: 1 } : carried(kept.at, moved);
    const at = carry(kept.at, moved, kept.place, width, height);
    const built = buildOf(e, width, height);
    const size = built.size * zoom;
    if (kept.walks) {
      at.x = crossing.x;
      // Its crown is as much lower than one who stands as a step takes it. Its eyes stay 0.21 to 0.51 of the way down however far the scene is carried while it walks.
      at.y = Math.min(Math.max(at.y - DIP * size, 0.21 * height + (EYES - PIVOT) * size), 0.51 * height + (EYES - PIVOT) * size);
    }
    const top = at.y - (1 - PIVOT) * size;
    if (!kept.walks && kept.leaves === undefined && (zoom > GROWN || top < 0)) kept.leaves = seconds;
    const going = kept.leaves === undefined ? 1 : clamp01(1 - (seconds - kept.leaves) / (staying ? QUICK : GOES_IN));
    if (going === 0) continue;
    // One who comes behind the lids, or quickly, does so whole and not out of a haze.
    const there = staying ? going : 1;
    const come = kept.walks || staying ? 1 : Math.min(arrivedOf(e, seconds), going);
    if (at.x < -0.3 * size || at.x > width + 0.3 * size || top > height) continue;
    // Its lower end is never above the frame's lower edge: what is under its waist is drawn longer where the scene has
    // been carried up. `below` is how far under its shoulders the frame ends along it, with the edge's own slant.
    const below = (1.02 * height - at.y + 0.25 * size * Math.abs(Math.sin(turn))) / Math.max(Math.cos(turn), 0.3) / size;
    const t = seconds - e.start;
    const [breath, shift, phase] = e.breath;
    // It turns its head once, over a second or more, while it stands whole.
    const turnAt = e.fin + 0.5 + e.looksAt * Math.max(e.hold - e.looksFor - 1, 0);
    const looked = kept.walks ? 1 : e.looks ? smooth((t - turnAt) / e.looksFor) : 0;
    const away = e.turned || kept.walks ? 0 : e.looks ? 1 : 0;
    // Nobody is there before their picture is, and the drawn figure is on only where it will not come (`lateShare`).
    const name = sheetName(e.who, kept.walks ? 'walk' : 'stand');
    const here = lateShare(gpu, name, (kept.late ??= {}), seconds, still);
    const sheet = has(name) ? name : null;
    found.push({
      e, key: `${e.s} ${e.n}`, x: at.x, y: at.y, top, size, near: built.size / (TALL[e.who] ?? 1), turn, slim: built.slim, come, lum: kept.place.light, lit: kept.place.lit,
      share: (crossing ? crossing.share : hazeShare(come)) * there * here * (sheet ? body : body * e.solid),
      absent: here === 0,
      sheet,
      loop: !sheet ? 0 : crossing ? strideThrough(e, crossing, SHEETS[sheet]) : t / SHEETS[sheet].seconds + e.smoke[1],
      walks: kept.walks,
      crossing,
      soft: hazeSoft(come) * size,
      view: e.turned && !kept.walks ? 'turned' : 'front',
      facing: e.side,
      longer: Math.max(1, (below - (PIVOT - 0.5)) / 0.5),
      head: e.turned && !kept.walks ? -TURNED * looked : TURNED * away * (1 - looked),
      rise: 0.004 * kept.stir * Math.sin((2 * Math.PI * t) / breath + phase),
      lean: 0.006 * kept.stir * Math.sin((2 * Math.PI * t) / shift + 2 * phase),
      time: t,
    });
  }
  return found;
}

// ---- an ordinary thing (FX-99) ----

/** The share of the stretches between two full shuts that have a chair, at `things` 1 (guessed), one that stays for a second stretch counted. */
export const SHARE = 0.35;
/** How shut the view must be for a thing to come or go. */
export const SHUT = 0.999;
/** The seconds between two frames up to which the one goes on from the other. */
const GOES_ON = 2;
/** The hash's stream for the chair, after those of the people. */
const CHAIR = STREAMS.length + PEOPLE_STREAMS;
/** Where its feet are, in parts of the frame's height from the top, how tall it is and a man is, in metres, and the least far down its feet are held as the scene moves. */
const FEET = 1.1;
const CHAIR_TALL = 1.1; // high-backed: at 0.9, beside the room's own armchair, it read as a child's (guessed)
const MAN_TALL = 1.75;
const LEAST_FEET = 1.06;
/** How far in from a side it may stand, in parts of the width: its own place is tried first, and another where somebody covers it less. */
const PLACES_IN = [0.12, 0.18, 0.24, 0.3, 0.35];

/**
 * Where the chair stands across, in pixels, and as it reaches `reach` ([to the left, to the right], pixels) from there: of its own place on both sides and of PLACES_IN,
 * each held so that the whole of it is in the frame, the one that `people` cover least of over its stay. They are all who stand while it is there, [{ x, half, on }], `on`
 * the parts of its stay between which they do ([0, 1] all of it), so that somebody of its last seconds counts little. Of those as clear, the side farther from them, and then nearest its own place.
 * With `aside`, for an upright frame (DR-25), it is held to one side of the frame's middle fifth as well.
 */
export function chairAcross(chair, people, reach, width, aside = false) {
  // In a frame too narrow for it, its middle and not its feet are in the middle.
  const inFrame = (x) => (reach[0] + reach[1] > width ? (width + reach[0] - reach[1]) / 2 : Math.min(Math.max(x, reach[0]), width - reach[1]));
  const held = (x) => (!aside ? inFrame(x) : x < width / 2 ? Math.max(Math.min(x, 0.4 * width - reach[1]), reach[0]) : Math.min(Math.max(x, 0.6 * width + reach[0]), width - reach[1]));
  const onOf = ({ on = [0, 1] }) => on;
  // Between two of these moments the same people stand there.
  const moments = [...new Set([0, 1, ...people.flatMap(onOf)])].filter((t) => t >= 0 && t <= 1).sort((a, b) => a - b);
  const covered = (x) => {
    let sum = 0;
    const end = x + reach[1];
    for (let k = 1; k < moments.length; k++) {
      let at = x - reach[0];
      const there = people.filter((p) => onOf(p)[0] < moments[k] && onOf(p)[1] > moments[k - 1]);
      for (const [a, b] of there.map((p) => [p.x - p.half, p.x + p.half]).sort((p, q) => p[0] - q[0])) {
        sum += (moments[k] - moments[k - 1]) * Math.max(Math.min(b, end) - Math.max(a, at), 0);
        at = Math.max(at, b);
      }
    }
    return Math.round((20 * sum) / (reach[0] + reach[1])); // in twentieths of it
  };
  const clearOfAll = (x) => Math.min(...people.map((p) => Math.abs(p.x - x)));
  const [left, right] = [chair.in, 1 - chair.in].map((i) => held(i * width));
  const side = people.length && clearOfAll(left) !== clearOfAll(right) ? clearOfAll(left) > clearOfAll(right) : chair.left;
  const all = [chair.in, ...PLACES_IN].flatMap((i) => [true, false].map((isLeft) => {
    const x = held((isLeft ? i : 1 - i) * width);
    return { x, rank: [covered(x), isLeft === side ? 0 : 1, Math.abs(i - chair.in)] };
  }));
  return all.reduce((a, b) => ((b.rank[0] - a.rank[0] || b.rank[1] - a.rank[1] || b.rank[2] - a.rank[2]) < 0 ? b : a)).x;
}

/** Whether a chair comes with stretch `n`, so that with those that stay the share of the stretches is SHARE times `things`: q and half of q again, 1 - (1 - q)(1 - q / 2). */
const chairComes = (seed, n, things) => hashOf(seed, CHAIR, n, 450) < 1.5 - Math.sqrt(2.25 - 2 * SHARE * things);
/** Whether one that came with stretch `n` stays for the next. */
const chairStays = (seed, n) => hashOf(seed, CHAIR, n, 451) < 0.5;

/** The chair of stretch `n`, the one after the `n`th full shut (from 1), or null: `home` the stretch it came with, or 0 for one that is there from the first shut as if it had stayed; its picture, the way it faces, which side it would take and how far in it is; and whether it stays for the next. */
export function chairOf(seed, n, things) {
  if (!(n >= 1 && things > 0)) return null;
  const home = chairComes(seed, n, things) ? n : chairComes(seed, n - 1, things) && chairStays(seed, n - 1) ? n - 1 : null;
  if (home === null) return null;
  const u = (f) => hashOf(seed, CHAIR, home, f);
  return { home, name: CHAIRS[u(452) < 0.5 ? 0 : 1], facing: u(453) < 0.5 ? -1 : 1, left: u(454) < 0.5, in: 0.2 + 0.1 * u(455), stays: home === n && chairStays(seed, n) && !chairComes(seed, n + 1, things) };
}

/** The most of an upright frame's width a chair takes (DR-25, guessed). */
const WIDEST = 1 / 3;

/**
 * A chair's height and the row of its feet, in pixels, before the scene moves it: by the people's camera, a man standing there is (FEET - line) / (0.975 EYES) of the frame's height tall.
 * In a frame narrower than it is high, `name` takes WIDEST of the width at most (DR-25): it is smaller, and so farther off, and its feet are higher by the same camera.
 */
export function chairSize(line, width, height, name) {
  const size = ((FEET - line) / (0.975 * EYES)) * (CHAIR_TALL / MAN_TALL) * height;
  const [left, right] = THINGS[name].sides;
  const most = (WIDEST * width) / (left + right);
  if (width >= height || size <= most) return { y: FEET * height, size };
  return { y: line * height + 0.975 * EYES * (MAN_TALL / CHAIR_TALL) * most, size: most };
}

const middleOfShut = ([a, b]) => (a + b) / 2;

/**
 * Which chair is there at a frame. Stretches are numbered by the shuts themselves, a new one from the middle of each. What `things` was at a stretch's first frame, drawn
 * or only watched, holds for all of it, but for 0, which ends it. A chair whose picture had not come by the time the lids opened is
 * not there for all of the stretch. Where the blinks' own times move while the slider does or a come-up runs, what is there is held until a full shut
 * is seen: the number would else change before open eyes.
 */
export class Stretches {
  constructor(seed) {
    this.seed = seed;
    this.kept = new Map(); // a stretch's number and beginning -> { things, missed, settled }
    this.last = null;
    this.held = null;
  }

  /** The chair at `seconds`, with `from`, when it came, or null. */
  at(info, seconds, things) {
    const all = info?.shuts?.(-Infinity, seconds);
    if (!all) { this.last = this.held = null; return null; }
    const begun = all.map(middleOfShut).filter((m) => m <= seconds);
    const n = begun.length;
    const from = begun.at(-1) ?? null;
    const shut = info.shut >= SHUT;
    const { last } = this;
    if (!last || seconds < last.seconds || seconds - last.seconds > GOES_ON) this.held = null;
    else if (shut && last.shut) this.held = null;
    else if (!(n === last.n ? from === last.from : n === last.n + 1 && (begun.at(-2) ?? null) === last.from && from > last.seconds)) this.held ??= { chair: last.chair };
    const key = `${n} ${from}`;
    if (!this.kept.has(key)) {
      if (this.kept.size > 64) this.kept.delete(this.kept.keys().next().value);
      this.kept.set(key, { things, missed: false, settled: false });
    }
    const kept = this.kept.get(key);
    if (things === 0) { kept.things = 0; if (this.held) this.held.chair = null; }
    let chair = chairOf(this.seed, n, kept.things);
    if (chair) {
      if (!has(chair.name) && (kept.settled || !shut)) kept.missed = true;
      if (has(chair.name) || kept.missed) kept.settled = true;
      chair = kept.missed || !has(chair.name) ? null : { ...chair, from: begun[Math.max(chair.home, 1) - 1] };
    }
    if (this.held) chair = this.held.chair;
    this.last = { seconds, n, from, shut, chair };
    return chair;
  }
}

/** What the shader is told of a person drawn. */
export const personUniforms = (d, soft, height) => ({
  uWalk: d.walks ? 1 : 0,
  uFront: d.crossing?.front ?? 0,
  uBob: d.walks ? 0.01 * Math.abs(Math.sin(d.crossing.phase)) * d.crossing.ease : 0,
  uLegs: d.walks && BUILDS[d.e.build].side.legs ? 1 : 0,
  uArms: 0.65 * BUILDS[d.e.build].side.arms,
  uStride1: d.crossing?.stride.slice(0, 3) ?? [0, 0, 0],
  uStride2: d.crossing?.stride.slice(3, 6) ?? [0, 0, 0],
  uAnchor: [d.x, d.y, d.size],
  uTurn: d.turn,
  uShare: d.share,
  uSoft: soft + d.soft,
  uHaze: 1 - d.come,
  uLum: d.lum,
  uFacing: d.facing,
  uSlim: d.slim,
  uLonger: d.longer,
  uHead: d.head,
  uMove: [d.lean, d.rise],
  uFrame: height,
  uTime: d.time,
  uSmoke: d.e.smoke,
});

/** A person (FX-90): its outline read from its texture, laid on as a dark thing, with folds that are just told from the rest. */
export const PERSON = `
uniform sampler2D uImage;
uniform sampler2D uGround;   // the picture before any person was laid on it, so that one who passes before another hides them
uniform sampler2D uShape;    // shapeTexels: the distance from the outline and the folds
uniform sampler2D uSide;     // the same from the side, for one that walks
uniform float uWalk;         // 1 for one that walks across, seen from the side
uniform float uFront;        // how far a walker has turned to the viewer
uniform float uBob;          // its rise as its legs pass
uniform float uLegs;         // 1 where its legs show under its coat
uniform float uArms;         // how freely its arms swing
uniform vec3 uStride1;       // its near leg's thigh and knee and the arm on that side (radians, strideOf)
uniform vec3 uStride2;       // and the far ones
uniform vec3 uAnchor;        // the middle of its shoulders (pixels, rows from the top) and its height (pixels)
uniform float uTurn;         // its turn about its shoulders, radians, clockwise on the screen
uniform float uShare;        // the share of the light it takes
uniform float uSoft;         // how soft its outline is, pixels
uniform float uHaze;         // 1 as it begins to come, 0 once it is whole
uniform float uLum;          // the coarse light where it was placed
uniform float uFacing;       // 1, or -1 for its mirror image
uniform float uSlim;         // its width, 1 but in a narrow frame
uniform float uLonger;       // how much longer it is under its waist, so that it goes out of the frame
uniform float uHead;         // its head's move to its side
uniform vec2 uMove;          // its lean at the head, and the rise of its chest as it breathes
uniform float uFrame;        // the frame's height, pixels
uniform float uTime;         // seconds since it began
uniform vec2 uSmoke;         // where its haze is read
out vec4 outColour;
${COLOUR_GLSL}
${HASH_GLSL}

float noise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  ivec2 c = ivec2(i);
  vec4 v = vec4(grainHash(c.x, c.y, 0, 0, 5), grainHash(c.x + 1, c.y, 0, 0, 5), grainHash(c.x, c.y + 1, 0, 0, 5), grainHash(c.x + 1, c.y + 1, 0, 0, 5)) / 4294967296.0;
  return mix(mix(v.x, v.y, f.x), mix(v.z, v.w, f.x), f.y);
}

// The distance (in parts of its height) and the fold at q, between the four texels round it. Outside the grid the
// distance grows by how far outside it is.
vec2 shape(sampler2D table, vec2 q) {
  vec2 size = vec2(${SHAPE_W}.0, ${SHAPE_H}.0);
  vec2 at = vec2(q.x / ${CELL} + 0.5 * size.x, size.y - 8.0 - q.y / ${CELL}) - 0.5;
  vec2 held = clamp(at, vec2(0.0), size - 1.0);
  vec2 low = min(floor(held), size - 2.0);
  vec2 f = held - low;
  ivec2 i = ivec2(low);
  vec2 v[4];
  for (int k = 0; k < 4; k++) {
    vec4 t = texelFetch(table, i + ivec2(k & 1, k >> 1), 0) * 255.0;
    v[k] = vec2(((t.r * 256.0 + t.g) / 65535.0 - 0.5) * ${2 * FAR}, t.b / 200.0);
  }
  vec2 got = mix(mix(v[0], v[1], f.x), mix(v[2], v[3], f.x), f.y);
  got.x += length(at - held) * ${CELL};
  return got;
}

// A capsule from a (radius ra) to b (radius rb), tapered, and a union with its corner filled.
float limb(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float joined(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

// One that walks, facing +x: its coat from the table, swung by its legs under the waist, its legs under the hem and its
// arms in their sleeves against it.
vec2 walking(vec2 q) {
  q.y -= uBob;
  float ahead = sin(max(uStride1.x, uStride2.x)), behind = sin(min(uStride1.x, uStride2.x));
  float under = max(0.5 - q.y, 0.0);
  vec2 cloth = q;
  cloth.x -= 0.6 * under * mix(behind, ahead, smoothstep(-0.08, 0.08, q.x));
  vec2 got = shape(uSide, cloth);
  for (int i = 0; i < 2; i++) {
    vec3 leg = i == 0 ? uStride1 : uStride2;
    if (uLegs > 0.5) {
      vec2 hip = vec2(0.0, 0.47);
      vec2 knee = hip + 0.235 * vec2(sin(leg.x), -cos(leg.x));
      vec2 foot = knee + 0.215 * vec2(sin(leg.x - leg.y), -cos(leg.x - leg.y));
      float d = joined(limb(q, hip, knee, 0.062, 0.047), limb(q, knee, foot, 0.047, 0.036), 0.01);
      d = joined(d, limb(q, foot, foot + vec2(0.06, -0.008), 0.024, 0.016), 0.01);
      if (d < got.x) got.y = 0.0;
      got.x = joined(got.x, d, 0.008);
    }
    float swing = uArms * leg.z;
    float bend = radians(14.0) * clamp(0.5 + 2.0 * swing, 0.0, 1.0);
    vec2 top = vec2(-0.004, 0.775);
    vec2 elbow = top + 0.16 * vec2(sin(swing), -cos(swing));
    vec2 hand = elbow + 0.15 * vec2(sin(swing + bend), -cos(swing + bend));
    float d = joined(limb(q, top, elbow, 0.046, 0.037), limb(q, elbow, hand, 0.037, 0.025), 0.01);
    got.x = joined(got.x, d, 0.035);
    // The near sleeve is just told from the coat it hangs before.
    if (i == 0) got.y = max(got.y * smoothstep(-0.004, 0.004, d), 0.9 * exp(-d * d / 6e-5) * smoothstep(0.79, 0.74, q.y));
  }
  return got;
}

void main() {
  vec3 texel = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb;
  vec2 rel = vec2(gl_FragCoord.x - uAnchor.x, uAnchor.y - gl_FragCoord.y);
  float ct = cos(uTurn), st = sin(uTurn);
  rel = vec2(ct * rel.x - st * rel.y, st * rel.x + ct * rel.y);
  float size = uAnchor.z;
  vec2 q = rel / size + vec2(0.0, ${PIVOT});
  float reach = 2.5 * uSoft / size + 0.02;
  if (abs(q.x) > 0.3 + reach || q.y > 1.03 + reach) {
    outColour = vec4(texel, 1.0);
    return;
  }
  q.x *= uFacing / uSlim;
  if (q.y < 0.5) q.y = 0.5 - (0.5 - q.y) / uLonger;
  q.x -= uMove.x * smoothstep(0.1, 0.95, q.y);
  q.y -= uMove.y * smoothstep(0.5, 0.75, q.y);
  float headward = smoothstep(0.835, 0.895, q.y);
  q.x -= uHead * headward;
  vec2 got = uFront > 0.0 || uWalk < 0.5 ? shape(uShape, q) : vec2(0.0);
  if (uWalk > 0.5) got = mix(walking(q), got, uFront);
  float d = got.x * size;
  float soft = max(uSoft, 0.6);
  // Out of haze: smoke, uneven and slowly moving, that is gone when it is whole.
  float smoke = noise(q * vec2(7.0, 5.0) + 40.0 * uSmoke + vec2(0.0, 0.15 * uTime));
  float haze = smoothstep(0.0, 0.7, uHaze);
  d += haze * 0.06 * size * (smoke - 0.5);
  float share = (1.0 - smoothstep(-soft, soft, d)) * uShare;
  share *= 1.0 - 0.35 * haze * smoke;
  // The folds let a little more light through: a few levels.
  share *= 1.0 - 0.045 * got.y * (1.0 - haze);
  vec3 lin = srgbToLinear(texel);
  // The rim of the other dark things (DR-11).
  float rim = 0.0;
  if (uLum < ${RIM_UNTIL.toFixed(4)}) {
    float band = smoothstep(0.0, 0.5 * soft, d) * (1.0 - smoothstep(soft, 2.0 * soft, d));
    rim = min(${RIM_LIGHT.toFixed(4)} * (1.0 - uLum / ${RIM_UNTIL.toFixed(4)}) * band * uShare, ${RIM_GROUND.toFixed(4)} * dot(lin, LUMINANCE));
  }
  // What little light comes through is the light round there and not the picture's own detail, so that it is a body
  // and no detail is seen through it. A bright skyline behind it still shows as a slow change across it.
  float whole = smoothstep(0.45, 0.85, share);
  if (whole > 0.0) {
    vec3 about = vec3(0.0);
    ivec2 last = textureSize(uImage, 0) - 1;
    float from = 6.2831853 * float(grainHash(int(gl_FragCoord.x), int(gl_FragCoord.y), 1, 0, 6)) / 4294967296.0;
    for (int k = 0; k < 18; k++) {
      // Eighteen places on a spiral, turned at each pixel by the hash so that they leave no stripes.
      float way = from + 2.3999632 * float(k);
      vec2 at = gl_FragCoord.xy + 0.09 * uFrame * sqrt((float(k) + 0.5) / 18.0) * vec2(cos(way), sin(way));
      about += srgbToLinear(texelFetch(uGround, clamp(ivec2(at), ivec2(0), last), 0).rgb) / 18.0;
    }
    lin = mix(lin, about, whole);
  }
  lin = lin * (1.0 - share) + rim;
  outColour = vec4(clamp(linearToSrgb(lin), 0.0, 1.0), 1.0);
}`;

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

/** Fetches the pictures of people that `use` (an effect of a parsed profile) can draw, and resolves when each has come or failed (FX-93). */
export function ready(use) {
  return hasPeople(use) || hasThings(use) ? readySheets(hasPeople(use) ? ['walk', 'stand'] : [], hasThings(use) ? CHAIRS : []) : Promise.resolve();
}
const hasThings = (use) => !use || Boolean(use.curves.things?.some(([, v]) => v > 0));
const hasPeople = (use) => !use || Boolean(use.curves.people?.some(([, v]) => v > 0));
/** The end of a render that waited for `ready(use)`: the pictures may be let go of. */
export function letGo(use) {
  if (hasPeople(use) || hasThings(use)) letGoSheets();
}

export default {
  name: 'apparitions',
  ready,
  letGo,
  // WB-52: it takes the session's one follow (lib/render.js), as `info.moved`.
  follows: true,
  prototype,
  index: null, // the Effect Index entry's address, or null for a plain name (WB-45)
  title: 'Apparitions',
  summary:
    'Things that come and go in the dark parts of the frame: standing shadow figures, small dark figures walking away up and to one side, pale spiders and small dark insects that dart. Each stays where it was put in the room when the camera moves, as far as one shift of the whole picture follows it. A standing figure may move its body now and then, mostly a glide aside, a lean or an arm (`stir`), a share of them walk across the room seen from the side instead, swinging their arms, their planted feet still on the floor (`cross`), and a share of the spiders keep still and then run a short way fast, turning as they set off, and leave sooner, while the same share of the insects stop once on their way (`scuttle`). The figures of their movement and of how long things stay are from the second model\'s readings of five works and of this effect beside them (replies 049 and 050), guessed for the page. People in clothes, near and cut off by the lower edge of the frame, take the place of the standing figures as `people` rises: men and women drawn from three-dimensional figures (web/scenes/SOURCES.md), by the share `ordinary` in the light of the room and otherwise in deep shade, without a face. Where the profile\'s blinks shut the view, those who stand come and go behind them, and so does a chair that nobody put there (`things`), drawn from a three-dimensional model in the public domain (CC0). The rest is drawn by the page\'s own code; the sizes are a second model\'s by eye, the rest guessed.',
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
    { name: 'cross', low: 0, high: 1, default: 0, does: 'The share of standing figures, and of people, that walk across the room instead, seen from the side.' },
    { name: 'scuttle', low: 0, high: 1, default: 0, does: 'The share of spiders that keep still and then run a short way fast, again and again, and of insects that stop once on their way.' },
    { name: 'people', low: 0, high: 1, default: 0, does: 'People in clothes who are not there, near and cut off by the lower edge of the frame, in the place of the standing and crossing figures: at 1 only people stand.', strength: true },
    { name: 'ordinary', low: 0, high: 1, default: 0, does: 'The share of those people who are ordinary men and women in the light of the room. The others are in deep shade, without a face. All are seen from the side or from behind.', steady: true },
    { name: 'against', low: 0, high: 1, default: 0, does: 'The share of standing figures that stand where they show, before a wall, a window, a gap in the trees or a skyline, smaller the farther off, and not in the darkest place.' },
    { name: 'things', low: 0, high: 1, default: 0, does: 'How often a chair that nobody put there stands to one side, near and cut off by the lower edge of the frame: at 1 after about a third of the blinks. It comes and goes only while the lids are shut.', strength: true },
  ],
  create(gpu, { seed = 0 } = {}) {
    const coarseLight = coarseLightOf(gpu);
    const draw = gpu.program('apparitions/draw', FRAGMENT);
    const drawPerson = gpu.program('apparitions/person', PERSON);
    const copy = gpu.program('apparitions/copy', COPY);
    const schedule = new Schedule(seed);
    const people = new People(seed);
    const crowd = createPeople(gpu);
    const furniture = createThings(gpu, { exposure: EXPOSURE, texturesOf: crowd.texturesOf });
    const stretches = new Stretches(seed);
    const foreseen = new People(seed); // the people of a whole stretch, some still to come, so that `people` is not laid ahead
    const seats = new Map(); // when a chair came -> { x, y, at }: its place and the follow's answer then
    const stands = new Map(); // a person's `n` and stream -> { end, place, at, kept }, as `places` (FX-90)
    const levels = new Levels();
    const shapes = new Map(); // a build and its view -> its texture (`shapeTexels`)
    const places = new Map(); // `${s} ${n}` -> { end, place, at }, the place null where none was dark enough, `at` the follow's answer then
    let moved = { x: 0, y: 0, turn: 0, zoom: 1 }; // the scene's move of the last frame, the session's follow's (`info.moved`)

    let opened = false;
    /** The people's shapes made ready for a new frame of a clip, `people` on or still to come in. */
    const ahead = (seconds, values, narrow) => {
      readyShapes(people, seconds, values.cross ?? 0, narrow, !opened && values.people > 0);
      opened = true;
    };

    /** Where on the screen those who stand during `from` to `to` are, or will be found to be, half their breadth and the parts of that time between which they stand, by the places they have or the light now. */
    const standing = (from, to, { values, shuts, width, height, places }) => {
      if (!(values.people > 0)) return [];
      const narrow = width < height;
      foreseen.at(to + NEAR, values.ordinary ?? 0);
      const times = new Map();
      const timeOf = (e) => {
        if (!times.has(e)) {
          const kept = stands.get(`${e.s} ${e.n}`);
          const stay = kept ? kept.stay : stayOf(e, shuts);
          const across = kept ? kept.walks : walksAcross(e, values.cross ?? 0, narrow) || Boolean(stay?.walks);
          times.set(e, { across, span: stay && !across ? [stay.from - stay.soon / 2, stay.to + stay.late / 2] : [e.start, e.end] });
        }
        return times.get(e);
      };
      const placeFor = (e) => {
        const kept = stands.get(`${e.s} ${e.n}`);
        if (kept) return kept.walks ? null : { x: carry(kept.at, moved, kept.place, width, height).x, half: kept.place.half };
        if (timeOf(e).across) return null;
        const [start] = timeOf(e).span;
        const before = narrow ? null : foreseen.events.findLast((o) => o !== e && timeOf(o).span[0] <= start && timeOf(o).span[1] > start && (timeOf(o).span[0] < start || o.s < e.s));
        return standOf(e, places(), width, height, before ? placeFor(before) : null, moved.y);
      };
      return foreseen.events.filter((e) => e.end > from - 2 * NEAR && (!narrow || e.alone) && weightOf(values.people, e.p) > 0 && !timeOf(e).across && timeOf(e).span[0] < to && timeOf(e).span[1] > from)
        .map((e) => ({ e, place: placeFor(e) })).filter(({ place }) => place).map(({ e, place: { x, half } }) => ({
          x, half: 1.15 * half, // the arms beside the shoulders
          on: timeOf(e).span.map((t) => clamp01((t - from) / (to - from))),
        }));
    };

    /** The chair as it is drawn at a frame, or null. Its place is found at the first frame it is drawn on, away from whoever stands while it is there. */
    const chairNow = ({ values, info, seconds, width, height, places }) => {
      const chair = stretches.at(info, seconds, values.things ?? 0);
      if (!chair) return null;
      for (const [from, kept] of seats) if (from > seconds || kept.until < seconds - 60) seats.delete(from);
      if (!seats.has(chair.from)) {
        const next = info.shuts(seconds, seconds + 120).map(middleOfShut).filter((m) => m > seconds);
        const until = next[chair.stays ? 1 : 0] ?? seconds + 60;
        const people = standing(chair.from, until, { values, shuts: info.shuts, width, height, places });
        const seat = chairSize(eyeLineOf(seed), width, height, chair.name);
        const [near, far] = chair.facing > 0 ? THINGS[chair.name].sides : [...THINGS[chair.name].sides].reverse();
        const x = chairAcross(chair, people, [near * seat.size, far * seat.size], width, width < height);
        seats.set(chair.from, { until, x, at: moved, ...seat });
      }
      const seat = seats.get(chair.from);
      const { turn, zoom } = carried(seat.at, moved);
      const { x, y } = carry(seat.at, moved, seat, width, height);
      // In an upright frame it stands farther off, with its feet in view.
      return { ...chair, x, y: width < height ? y : Math.max(y, LEAST_FEET * height), size: seat.size * zoom, turn };
    };

    let warm = false;
    /**
     * The people's shader drawn once on a few pixels nobody sees, on a clip's first frame with `people` on, for each kind of
     * picture it reads and draws into for one person and for two: a browser makes a shader ready again for each such kind,
     * and that held up the first frame with two people on it.
     */
    const warmUp = (input, output) => {
      warm = true;
      crowd.warmUp(input, output);
      const between = gpu.acquire(2, 2, 'rgba16f');
      const end = gpu.acquire(2, 2, output.format);
      const blank = gpu.acquire(2, 2, 'rgba8');
      gpu.upload(blank, 2, 2, new Uint8Array(16));
      const uniforms = { uAnchor: [1, 1, 2], uFacing: 1, uSlim: 1, uLonger: 1, uShare: 1, uSoft: 1 };
      for (const [from, target] of [[input, end], [input, between], [between, end]]) {
        gpu.pass({ program: drawPerson, inputs: { uImage: from, uGround: input, uShape: blank, uSide: blank }, uniforms, target });
      }
      for (const t of [between, end, blank]) gpu.release(t);
    };
    let furnished = false;
    /** The same for the chair's. */
    const warmThings = (input, output) => {
      furnished = true;
      const lit = crowd.lightOf(input);
      furniture.warmUp(input, output, lit);
      lit.release();
    };

    /** The outline of a build in a view, made on its first use and kept. */
    const shapeTexture = (build, view) => {
      const key = `${build} ${view}`;
      let texture = shapes.get(key);
      if (!texture) {
        texture = gpu.acquire(SHAPE_W, SHAPE_H, 'rgba8');
        gpu.upload(texture, SHAPE_W, SHAPE_H, shapeTexels(build, view));
        shapes.set(key, texture);
      }
      return texture;
    };

    return {
      /** The scene's move of the last frame (`info.moved`, its x and y), for the tests. */
      get moved() {
        return { x: moved.x, y: moved.y };
      },
      /** For a frame where the effect is off: the scene's move is still kept. */
      observe({ input, info, values, width, height }) {
        moved = movedOf(info);
        if (info?.repeat === false) ahead(info.seconds, values ?? {}, width < height);
        if (info?.repeat !== undefined) stretches.at(info, info.seconds, values?.things ?? 0);
        levels.see(info, info?.seconds);
      },
      apply({ input, source, output, values, info, width, height }) {
        moved = movedOf(info);
        const seconds = info?.repeat === undefined ? STILL_AT : info.seconds;
        if (info?.repeat === false) ahead(seconds, values, width < height);
        if (info?.repeat === false && !warm && values.people > 0) warmUp(input, output);
        if (info?.repeat === false && !furnished && values.things > 0) warmThings(input, output);
        if (values.things > 0 && info?.repeat !== undefined && !info.preparing) want(CHAIRS, performance.now(), gpu);
        people.at(seconds, values.ordinary ?? 0);
        if (values.people > 0 && !info?.preparing) wantSheets(gpu, people, seconds, values.cross ?? 0, width < height, info?.repeat !== undefined, (e) => stands.get(`${e.s} ${e.n}`)?.walks ?? stayOf(e, info?.shuts)?.walks);
        const things = onScreen(schedule, seconds, values);
        // Forget the places of things gone.
        for (const [key, kept] of places) if (kept.end < seconds - 1 || kept.end - LONGEST - 1 > seconds) places.delete(key);
        let grid = null;
        const light = () => (grid ??= coarseLight(input, width, height));
        // FX-95: places are found on `source`, the frame as it came in before the effects, as `projections` finds its own, so
        // that where a figure or a person stands does not depend on an insect drawn before it; the light there is `input`'s.
        let came = null;
        const cameIn = () => (came ??= source && source !== input ? coarseLight(source, width, height) : light());
        const drawn = [];
        const laid = []; // the things drawn, and the figures whose place a person takes: these keep their places too, so that for people nothing else comes or goes at another time; other things do keep clear of a person
        seen.placed = [];
        levels.begin(info, seconds, values.people ?? 0);
        const all = peopleNow({ people, stands, levels, seed, seconds, values, moved, width, height, light, places: cameIn, shuts: info?.shuts?.(seconds, seconds) ? info.shuts : null, gpu, still: info?.repeat === true });
        // The nearest is drawn last, so that whoever is farther off passes behind. Nearness goes by the size they came with, so that two never change places.
        const near = all.filter((d) => !d.absent).sort((a, b) => a.near - b.near);
        seen.people = near;
        // Whoever is still to come keeps their place, so that nothing else stands in it by then.
        const boxes = all.map((d) => ({ x: d.x, half: d.size / 8, top: d.top }));
        for (const t of things) {
          const key = `${t.e.s} ${t.e.n}`;
          if (!places.has(key)) {
            const others = [...laid.map((d) => ({ x: d.place.x, y: d.place.y, size: sizeOf(d.e) * height })), ...boxes];
            // A figure that stands still may stand where it shows (FX-79).
            const looksOut = t.e.kind === 'figures' && hashOf(seed, t.e.s, t.e.n, 199) < (values.against ?? 0) && !walks(t.e, { cross: values.cross ?? 0 });
            t.e.far = 1;
            const found = litBy((looksOut ? standAgainst(t.e, cameIn(), width, height, others, seed) : null) ?? placeOf(t.e, cameIn(), width, height, values.dark, others, seed), light, cameIn);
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
          laid.push({ e: t.e, place });
          // A person stands in a figure's place (FX-90): at `people` 0 the factor is exactly 1.
          const stays = t.e.kind === 'figures' ? 1 - weightOf(values.people ?? 0, hashOf(seed, t.e.s, t.e.n, 400)) : 1;
          if (stays === 0) continue;
          drawn.push({ e: t.e, share: share * stays, place, keeps, pose });
          seen.placed.push({ key, kind: t.e.kind, x: place.x, y: place.y, light: place.light, limit: place.limit, pose: postureOf(t.e, keeps), kept: keeps, middle, turn, scale, share: share * stays });
          if (laid.length >= SLOTS) break;
        }
        const chair = info?.repeat === undefined ? null : chairNow({ values, info, seconds, width, height, places: cameIn });
        seen.chair = chair;
        const passes = drawn.length + (chair ? 1 : 0) + near.length;
        if (passes === 0) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        // Spiders first, so that a dark thing in front of one darkens it. One pass a thing, the last into `output`.
        drawn.sort((p, q) => (p.e.kind === 'spiders' ? 0 : 1) - (q.e.kind === 'spiders' ? 0 : 1));
        const temps = [];
        let from = input;
        drawn.forEach((d, i) => {
          const last = i === passes - 1;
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
        // People last, so that nothing lies over them (FX-90).
        const ground = from;
        const lit = chair || near.some((d) => d.sheet) ? crowd.lightOf(ground, source ?? input) : null;
        if (chair) { // behind the people, who are nearer, and over what is on the wall behind it
          const target = near.length ? gpu.acquire(width, height, 'rgba16f') : output;
          if (near.length) temps.push(target);
          furniture.draw({ image: from, ground, target, lit, name: chair.name, x: chair.x, y: chair.y, size: chair.size, facing: chair.facing, turn: chair.turn, shadow: width < height });
          from = target;
        }
        near.forEach((d, i) => {
          const last = i === near.length - 1;
          const target = last ? output : gpu.acquire(width, height, 'rgba16f');
          if (!last) temps.push(target);
          if (d.sheet) {
            crowd.draw({
              image: from, ground, target, lit, name: d.sheet, x: d.x, y: d.y, size: d.size, loop: d.loop, facing: d.facing, shade: !d.e.ordinary, turn: d.turn, slim: d.slim, longer: d.longer,
              move: [d.lean, d.rise], share: d.share, haze: 1 - d.come, soft: 0.12 * d.soft, smoke: d.e.smoke, time: d.time,
            });
          } else gpu.pass({ program: drawPerson, inputs: { uImage: from, uGround: ground, uShape: shapeTexture(d.e.build, d.walks && !d.e.stops ? 'side' : d.view), uSide: shapeTexture(d.e.build, d.walks ? 'side' : d.view) }, uniforms: personUniforms(d, values.blur * height, height), target });
          from = target;
        });
        lit?.release();
        temps.forEach((t) => gpu.release(t));
      },
      /** The picture's eye line, for whoever stands behind closed eyes (FX-93). */
      eyeLine: eyeLineOf(seed),
      dispose() {
        for (const texture of shapes.values()) gpu.release(texture);
        shapes.clear();
      },
    };
  },
};
