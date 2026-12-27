// Insects (FX-95), a page prototype (HK-02): a house spider, a ground beetle and a cockroach that are not there, drawn as solid
// bodies in the picture's own light. Few and of natural size, on calm surfaces, still for seconds and then quick. A plain name:
// the Effect Index's entry on external hallucination tells of such things in general. What people tell of them is counted in
// docs/research/things-that-are-not-there.md. The bodies, the legs, the gait, the light, the shadow, the sheen, the softness and
// the smear are those of the trial of 2026-12-24 (docs/research/deliriant/insects-try/), tuned there by looking. Every figure
// here is guessed; nobody has rated it.
//
// The drawing. The script works out where the insect is, its body's parts and its legs, in the insect's own frame (x to its
// right, y ahead, z off the surface; the spider's leg span or the beetle's body length is 1), and packs them into one small
// float texture, a row for each moment the shutter is open. The shader sends a ray for each of its samples round a pixel, finds
// the body (round cones, squashed) and the limbs (tapered capsules) exactly, shades what it hits by the picture's own light, and
// darkens the picture where the insect stands between it and that light. It draws only in the square round the insect, and
// leaves every pixel there that the insect cannot touch or shade.
//
// The light. A small copy of the picture is read back on each frame that shows an insect (`lightOf`): which side of the place is
// brighter, the colour and strength of the brightest parts, the black, and how rich the colours are. The grain is taken from
// the calm place itself. The softness and the smear come from how sharp the picture is (`softOf`). The width of the light and the
// share of it that has a direction are the trial's figures for the room, for every picture. What the trial gives in pixels is for a picture 720 pixels on its shorter
// side, and goes with that side.
//
// When (`Schedule`, from the hash of lib/hash.js and the clock alone). Three streams of stays, one after another. The first is on
// at any `amount` and never overlaps itself; the other two only above 0.5. Each stay has its own threshold: it is there while
// `amount` is above it, and fainter within RAMP of it. A stay lasts 6 to 20 seconds. Its kind is drawn so that no kind comes
// three times in a row at any of LEVELS, its size by its kind (SIZES) and not that of another on screen.
//
// Where (`groundOf`, `placeFor`), read in the half second before a stay, a step a frame, on a copy no
// larger than LOOK, or at once on a frame sought. The picture is cut into cells of 12/720 of its shorter side.
// A cell is calm where the spread of what is finer than 3/720, in a patch of 48/720 round it, is under CALM of 255 (less in a
// dim or a soft picture, whose edges are fainter), and that of what is finer than 10/720 is under PLAIN. It is left out where it is taken for a sky, as `surface-relief` tells one or by its colour (`skiesOf`), and where
// it is too dark beside the picture's own brightest parts to show anything. The insect stands only where its whole width is on
// such ground, clear of the others, and each run is tried against the same map. No such place: nothing is drawn. How the
// surface leans is guessed from where it is: near upright high in the frame, near flat low in it.
//
// Coming and going (`lookOf`). A small soft dark mark comes, stays a moment, and over a second has a body and then legs, from the
// hip out. It goes as a mark again, which fades, or in a run that fades over its last third of a second, or behind a blink: where
// the view was shut (`info.shut`) in the last seconds of its stay, it is not there when the eyes open. A blink while it is
// still coming finds it whole. The blinks are the one thing kept from the frames before, beside the places.
//
// Where the clip cuts to another picture (`info.moved.cuts`), every stay under way is over.
//
// Where the camera moves, the thing keeps its place, turns and grows with the scene (`carry`, lib/follow.js, from `info.moved`).
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { grainHash } from '../lib/hash.js';
import { movedOf, carry, carried } from '../lib/follow.js';
import { BLUR_PAIRS, FIELD, TEXTURED } from '../lib/textured.js';
import { STILL_AT } from './apparitions.js';
import { blurPass, kernelOf } from './visual-acuity-suppression.js';

export const prototype = true;

/** The hash's stream number for this effect's numbers. */
const K = 95;
const ROW = 160;                    // texels in a row of the shape texture
const MOMENTS = 8;                  // moments of the open shutter
const SHUTTER = 1 / 60;             // seconds it is open

// ---------------------------------------------------------------- small mathematics
const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const step = (a, b, x) => smooth((x - a) / (b - a));
/** A number from 0 up to 1 from a seed and up to four numbers, the first of which may have a fraction. */
const rnd = (seed, a, b = 0, c = 0, d = 0) => grainHash(Math.floor(a * 1024) | 0, b, c, seed, K + 64 * d) / 2 ** 32;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => add(a, b, -1);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ---------------------------------------------------------------- the animals
// feet: where each foot stands when the insect is at rest; hip: where the leg leaves the body; slack: the leg's length over
// the straight distance; parts: the shares of its three segments; bow: which way the knees lean, seen from above.
export const ANIMALS = {
  spider: {
    height: 0.052,
    hips: [[0.030, 0.050], [0.038, 0.026], [0.038, -0.002], [0.030, -0.026]],
    feet: [[0.215, 0.455], [0.395, 0.235], [0.360, -0.115], [0.265, -0.475]],
    slack: [1.16, 1.17, 1.20, 1.15], parts: [0.33, 0.35, 0.32], lift: [30, 32, 38, 30],
    bow: [[0.75, -0.15], [0.35, -0.45], [0.1, 0.25], [0.7, 0.35]],
    radii: [0.0140, 0.0108, 0.0098, 0.0066, 0.0056, 0.0034],
    // alternating tetrapod: legs 1 and 3 of one side step with 2 and 4 of the other, each a little after the next one back
    phase: (leg, side) => ((leg + side) % 2) * 0.5 + (3 - leg) * 0.045,
    stride: 0.145, travel: 0.52, duty: 0.52, rise: 0.045, speed: [2.6, 4.4], run: [0.32, 0.75], turn: [25, 120], jitter: 0.045,
    material: 3, shadow: 1,
  },
  beetle: {
    height: 0.115,
    hips: [[0.075, 0.165], [0.105, -0.035], [0.085, -0.165]],
    feet: [[0.330, 0.395], [0.445, -0.085], [0.385, -0.575]],
    slack: [1.20, 1.16, 1.14], parts: [0.36, 0.36, 0.28], lift: [16, 16, 14],
    bow: [[0.7, -0.3], [0.15, 0.5], [0.5, 0.6]],
    radii: [0.030, 0.021, 0.015, 0.013, 0.009, 0.006],
    // tripod: front and back of one side with the middle of the other
    phase: (leg, side) => ((leg + side) % 2) * 0.5 + (2 - leg) * 0.03,
    stride: 0.125, travel: 0.60, duty: 0.55, rise: 0.05, speed: [3.5, 5.5], run: [0.3, 0.8], turn: [15, 80], jitter: 0.03,
    material: 6, shadow: 1,
  },
  roach: {
    height: 0.085,
    hips: [[0.075, 0.215], [0.100, 0.075], [0.090, -0.060]],
    feet: [[0.290, 0.500], [0.440, -0.020], [0.400, -0.600]],
    slack: [1.18, 1.14, 1.12], parts: [0.33, 0.38, 0.29], lift: [14, 13, 11],
    bow: [[0.7, -0.3], [0.1, 0.5], [0.45, 0.6]],
    radii: [0.027, 0.019, 0.0145, 0.011, 0.0075, 0.0055],
    phase: (leg, side) => ((leg + side) % 2) * 0.5 + (2 - leg) * 0.03,
    stride: 0.105, travel: 0.62, duty: 0.52, rise: 0.045, speed: [5, 7.5], run: [0.3, 0.7], turn: [20, 100], jitter: 0.03,
    material: 9, shadow: 1,
  },
};

// The bodies: round cones from a (radius ra) to b (radius rb), squashed by sx and sz, cut off outside yMin to yMax.
// [ax, ay, az, ra, bx, by, bz, rb, sx, sz, material, yaw, yMin, yMax]; z is over the body's height.
const BODIES = {
  spider: (yaw) => [
    [0, -0.134, 0.016, 0.0630, 0, -0.070, 0.007, 0.0430, 0.98, 0.86, 2, yaw, -9, 9],   // abdomen
    [0, -0.004, 0.000, 0.0465, 0, 0.040, 0.003, 0.0335, 1, 0.62, 1, 0, -9, 9],         // carapace
    [0, 0.040, 0.003, 0.0300, 0, 0.060, 0.005, 0.0275, 1, 0.78, 1, 0, -9, 9],          // head
  ],
  beetle: () => [
    [0, -0.350, -0.006, 0.1200, 0, -0.200, 0.006, 0.1720, 1, 0.58, 4, 0, -9, 9],            // elytra, behind
    [0, -0.200, 0.006, 0.1720, 0, -0.045, 0.002, 0.1620, 1, 0.58, 4, 0, -9, 0.074],    // elytra, ahead
    [0, 0.150, 0, 0.1150, 0, 0.200, 0, 0.1290, 1, 0.56, 5, 0, 0.076, 0.292],           // pronotum
    [0, 0.300, -0.008, 0.0820, 0, 0.375, -0.014, 0.0600, 1, 0.66, 5, 0, -9, 9],        // head
  ],
  roach: () => [
    [0, -0.345, -0.006, 0.1270, 0, -0.150, 0.004, 0.1660, 1, 0.42, 7, 0, -9, 9],       // wings, behind
    [0, -0.150, 0.004, 0.1660, 0, 0.140, 0.010, 0.1570, 1, 0.42, 7, 0, -9, 9],         // wings, ahead
    [0, 0.262, 0.004, 0.1420, 0, 0.300, 0.004, 0.1300, 1.16, 0.36, 8, 0, 0.12, 0.425], // pronotum
    [0, 0.400, -0.012, 0.0600, 0, 0.420, -0.022, 0.0500, 1.2, 0.8, 7, 0, -9, 9],       // head
  ],
};

// ---------------------------------------------------------------- behaviour: still, a quick run with a turn, still
/** A run that never comes: an insect whose last run is over, or that never runs, stands before it. */
const never = (n, at) => ({ n, t0: 1e6, t1: 1e6 + 0.5, from: at, to: at, path: [at, at], turn: 0, speed: 1 });

/** Run `n` from `at`: of eight turns that `allows` lets through, the one that ends nearest home, or furthest from it for
 *  `away`; null where none is let through. `allows` is given the run's path. */
function bestRun(name, seed, n, at, home, lasts, speed, { allows = null, away = false, turn: only = null } = {}) {
  const k = ANIMALS[name];
  let best = null;
  for (let c = 0; c < 8; c++) {
    const turn = only ?? (rnd(seed, n, c, 4) < 0.5 ? -1 : 1) * mix(...k.turn, rnd(seed, n, c, 5)) * Math.PI / 180;
    const run = track(name, at, lasts, speed, turn);
    const far = Math.hypot(run.to.x - home.x, run.to.y - home.y);
    if ((!best || (away ? far > best.far : far < best.far)) && (!allows || allows(run.path))) best = { ...run, far };
    if (only != null) break;
  }
  return best;
}

/** The runs of an insect up to `until` seconds, with nothing in its way: each `{ n, t0, t1, from, to, path, turn, speed }`,
 *  `from` and `to` being { x, y, a }. For the trial's lists; a stay's own are `courseOf`'s. */
export function runsOf(name, seed, start, until, options = {}) {
  const k = ANIMALS[name];
  const runs = [];
  let at = { ...start };
  let t = options.first ?? mix(1.5, 4, rnd(seed, 1));
  for (let n = 0; t < until + 2 && n < 200; n++) {
    const lasts = options.lasts ?? mix(...k.run, rnd(seed, n, 2));
    const speed = options.speed ?? mix(...k.speed, rnd(seed, n, 3));
    const best = bestRun(name, seed, n, at, options.home ?? start, lasts, speed, { turn: options.turn });
    runs.push({ n, t0: t, t1: t + lasts, from: at, to: best.to, path: best.path, turn: best.turn, speed });
    at = best.to;
    t += lasts + (options.still ?? mix(2.5, 7, rnd(seed, n, 6)));
  }
  runs.push(never(runs.length, at));
  return runs;
}

/** The seconds of one stride in run `r`: short enough that the body goes no further over a planted foot than the leg reaches. */
export function strideOf(name, r) {
  const k = ANIMALS[name], lasts = r.t1 - r.t0;
  const pace = r.speed + 0.45 * 1.5 * Math.abs(r.turn) / (lasts * EARLY[name]);   // a foot half a size out swings in a turn too
  return clamp(k.travel / pace, 0.055, k.stride);
}
const EARLY = { spider: 0.7, beetle: 0.9, roach: 0.8 };
/** The fastest an insect turns, as its mean over a run (radians a second). */
const TURNS = 3.6;

/** A run as 48 points in time: the heading turns early (a spider pivots as it sets off), the pace rises in 0.07 s and falls in 0.1. */
function track(name, from, lasts, speed, turn) {
  const path = [{ ...from }];
  turn = clamp(turn, -TURNS * lasts, TURNS * lasts);
  let { x, y } = from;
  const N = 48;
  const early = EARLY[name];
  for (let i = 0; i < N; i++) {
    const t = ((i + 0.5) / N) * lasts;
    const v = speed * Math.min(smooth(t / 0.07), smooth((lasts - t) / 0.11));
    const a = from.a + turn * smooth(t / (lasts * early));
    x += (-Math.sin(a) * v * lasts) / N;
    y += (Math.cos(a) * v * lasts) / N;
    path.push({ x, y, a: from.a + turn * smooth(((i + 1) / N) / early) });
  }
  return { path, to: path[N], turn };
}

/** The body's place and heading in run `r` at time `t` (held at its ends). */
function along(r, t) {
  const f = clamp((t - r.t0) / (r.t1 - r.t0), 0, 1) * (r.path.length - 1);
  const i = Math.min(Math.floor(f), r.path.length - 2);
  const p = r.path[i], q = r.path[i + 1], u = f - i;
  return { x: mix(p.x, q.x, u), y: mix(p.y, q.y, u), a: mix(p.a, q.a, u) };
}

/** Where foot (leg, side) rests on the surface under a body at `p`; `n` numbers the stand, each a little different. */
function restFoot(k, leg, side, p, seed, n) {
  const s = side ? -1 : 1;
  const f = k.feet[leg];
  const x = s * f[0] + (rnd(seed, n, leg, side, 11) - 0.5) * 2 * k.jitter;
  const y = f[1] + (rnd(seed, n, leg, side, 12) - 0.5) * 2 * k.jitter;
  const c = Math.cos(p.a), d = Math.sin(p.a);
  return [p.x + c * x - d * y, p.y + d * x + c * y, 0];
}

/** Where a foot is at time t. It stands still in the world but for its steps, which it takes in turn with the others. */
function footAt(name, runs, index, leg, side, t, seed) {
  const k = ANIMALS[name];
  const r = runs[index];
  if (!r || t < r.t0) return { p: restFoot(k, leg, side, r ? r.from : runs[index - 1].to, seed, index), up: 0 };
  const T = strideOf(name, r);
  const swing = (1 - k.duty) * T;
  const phase = (k.phase(leg, side) + 0.3 * rnd(seed, r.n, 13)) % 1;
  // steps at t0 + (phase - 1 + m) T; the first that starts inside the run is step 0
  const first = r.t0 + (phase % 1) * T;
  const steps = Math.max(1, Math.ceil((r.t1 - 0.02 - first) / T));
  const target = (m) => {
    if (m < 0) return restFoot(k, leg, side, r.from, seed, index);
    if (m >= steps - 1) return restFoot(k, leg, side, r.to, seed, index + 1);
    const mid = first + m * T + swing + (k.duty * T) * 0.5;   // the middle of the stand that follows
    return restFoot(k, leg, side, along(r, mid), seed, index + 0.37 * (m + 1));
  };
  const m = Math.floor((t - first) / T);
  if (m < 0) return { p: target(-1), up: 0 };
  if (m >= steps) return { p: target(steps - 1), up: 0 };
  const u = (t - first - m * T) / swing;
  if (u >= 1) return { p: target(m), up: 0 };
  const a = target(m - 1), b = target(m), e = smooth(u);
  return { p: [mix(a[0], b[0], e), mix(a[1], b[1], e), k.rise * Math.sin(Math.PI * u)], up: 1 };
}

// ---------------------------------------------------------------- the pose
/** A leg from hip to foot in three segments whose knees bow up and to one side: [hip, knee, ankle, foot]. */
function bend(k, leg, side, hip, foot) {
  const s = side ? -1 : 1;
  const rest = [s * k.feet[leg][0] - hip[0], k.feet[leg][1] - hip[1], -hip[2]];
  const L = len(rest) * k.slack[leg];
  const [a, b, c] = k.parts.map((p) => p * L);
  const inward = unit([hip[0] - foot[0], hip[1] - foot[1], 0]);
  const bow = unit([s * k.bow[leg][0], k.bow[leg][1], 0]);
  const lift = k.lift[leg] * Math.PI / 180;
  const most = (a + b) * 0.995;
  let ankle, reach, D;
  // a leg at full reach straightens before anything else: the most lift of its last segment, 0 to 1, at which the rest reaches
  for (let low = 0, high = 1, f = 1, n = 0; n < 9; n++) {
    ankle = add(foot, unit(add([inward[0] * Math.cos(lift * f), inward[1] * Math.cos(lift * f), Math.sin(lift * f)], bow, 0.14 * f)), c);
    reach = sub(ankle, hip);
    D = len(reach);
    if (D <= most) { if (n === 0 || n === 8) break; low = f; } else high = f;
    f = n === 7 ? low : (low + high) / 2;
  }
  if (D > most) { ankle = add(hip, reach, most / D); D = most; }
  D = Math.max(D, Math.abs(a - b) + 1e-3);
  const along = unit(reach);
  const pole = unit([bow[0] * 0.55, bow[1] * 0.55, 1]);
  const out = unit(sub(pole, along.map((v) => v * dot(pole, along))));
  const x = (a * a - b * b + D * D) / (2 * D);
  const h = Math.sqrt(Math.max(a * a - x * x, 0));
  return [hip, add(add(hip, along, x), out, h), ankle, foot];
}

/** Everything that is drawn at time t: { place, bodies, limbs } in the insect's frame. */
export function poseAt(name, runs, t, seed) {
  const k = ANIMALS[name];
  let index = runs.findIndex((r) => t < r.t1 + 0.35);
  if (index < 0) index = runs.length - 1;
  const r = runs[index];
  const p = along(r, t);
  const running = smooth((t - r.t0) / 0.06) * smooth((r.t1 - t) / 0.08);
  const beat = (2 * Math.PI * (t - r.t0)) / strideOf(name, r);
  // seconds stood still, and which stand this is: a run's own end begins the next one
  const after = t >= r.t1, stand = after ? index + 1 : index;
  const since = t - (after ? r.t1 : index > 0 ? runs[index - 1].t1 : 0);
  // a number that belongs to a stand and goes over to the next one's through the run between them
  const held = (key) => mix(rnd(seed, index, key), rnd(seed, index + 1, key), smooth((t - r.t0) / (r.t1 - r.t0)));
  const a = p.a + running * 0.035 * Math.sin(beat);
  const body = { x: p.x + running * 0.006 * Math.cos(beat), y: p.y, a };
  const height = k.height * (1 + running * 0.12 + 0.03 * Math.sin(2 * beat) * running);
  const c = Math.cos(body.a), d = Math.sin(body.a);
  const own = (w) => { const x = w[0] - body.x, y = w[1] - body.y; return [c * x + d * y, -d * x + c * y, w[2]]; };

  const limbs = [];
  let group = 0;
  const chain = (points, radii, material, from = 0) => {
    const n = points.length - 1;
    for (let i = 0; i < n; i++) limbs.push([points[i], radii[i], points[i + 1], radii[i + 1], material, mix(from, 1, i / n), mix(from, 1, (i + 1) / n), group]);
    group += 1;
  };

  // the spider lifts a front leg now and then: about once in three seconds, for 0.7 to 1.3 s
  let lifted = null;
  if (name === 'spider' && running === 0) {
    const n = Math.floor(since / 3.1);
    if (n >= 0 && rnd(seed, stand, n, 21) < 0.75) {
      const from = n * 3.1 + 0.9 + rnd(seed, stand, n, 22) * 0.7, lasts = 0.7 + 0.6 * rnd(seed, stand, n, 23);
      const u = (since - from) / lasts;
      if (u > 0 && u < 1) lifted = { leg: rnd(seed, stand, n, 24) < 0.7 ? 0 : 1, side: rnd(seed, stand, n, 25) < 0.5 ? 0 : 1, up: smooth(u / 0.3) * smooth((1 - u) / 0.25) * smooth((r.t0 - t) / 0.12 + (after ? 9 : 0)), u };
    }
  }
  const turned = clamp((along(r, t + 0.05).a - along(r, t - 0.05).a) * 0.35, -0.2, 0.2);
  const yaw = name === 'spider' ? (held(31) - 0.5) * 0.2 - turned : 0;

  const legs = k.feet.length;
  for (let leg = 0; leg < legs; leg++) {
    for (let side = 0; side < 2; side++) {
      let foot = own(footAt(name, runs, index, leg, side, t, seed).p);
      if (lifted && lifted.leg === leg && lifted.side === side) {
        const s = side ? -1 : 1;
        foot = [foot[0] - s * lifted.up * 0.01, foot[1] - lifted.up * (0.11 + 0.035 * Math.sin(lifted.u * 13)), 0.17 * lifted.up];
      }
      foot[2] += k.radii[5];
      const hip = [(side ? -1 : 1) * k.hips[leg][0], k.hips[leg][1], height * 0.86];
      const [h, kn, an, fo] = bend(k, leg, side, hip, foot);
      const R = k.radii;
      limbs.push([h, R[0], kn, R[1], k.material, 0, 0.33, group], [kn, R[2], an, R[3], k.material, 0.33, 0.68, group], [an, R[4], fo, R[5], k.material, 0.68, 1, group]);
      group += 1;
    }
  }
  if (name === 'spider') {
    for (const s of [1, -1]) {
      const w = 0.006 * Math.sin(t * 2.3 + s) * smooth(Math.sin(t * 0.9 + s) * 3);
      chain([[s * 0.017, 0.072, height * 0.9], [s * 0.036, 0.112, height * 1.05], [s * (0.028 + w), 0.142 + w, 0.010]], [0.0068, 0.0062, 0.0064], 3, 0.2);   // palps
      chain([[s * 0.012, 0.076, height * 0.95], [s * 0.011, 0.092, height * 0.45]], [0.0125, 0.0085], 1);                                              // jaws
      chain([[s * 0.008, -0.190, height * 1.05], [s * 0.014, -0.216, height * 0.85]], [0.0062, 0.0036], 3, 0.4);                                       // spinnerets
    }
  } else {
    const roach = name === 'roach';
    for (const s of [1, -1]) {
      // the feelers sweep slowly, each in its own time, and are held ahead in a run
      const w = (1 - running) * (0.22 * Math.sin(t * 1.7 + s * 1.9) + 0.12 * Math.sin(t * 4.1 + s)) + held(41 + s) * 0.25 - 0.1;
      const n = roach ? 6 : 5, long = roach ? 0.98 : 0.46;
      let q = roach ? [s * 0.045, 0.45, height * 0.95] : [s * 0.055, 0.385, height * 0.95];
      let dir = (roach ? 0.30 : 0.55) + w;
      const pts = [q];
      for (let i = 0; i < n; i++) {
        q = [q[0] + (s * Math.sin(dir) * long) / n, q[1] + (Math.cos(dir) * long) / n, Math.max(0.012, height * (0.95 + 0.7 * Math.sin((i + 1) / n * 2.4)) * (roach ? 1.2 : 1))];
        dir += (roach ? 0.13 : 0.10) + 0.05 * Math.sin(t * 2.2 + i * 0.9 + s);
        pts.push(q);
      }
      const r0 = roach ? 0.0062 : 0.0095, r1 = roach ? 0.0022 : 0.0065;
      chain(pts, pts.map((_, i) => mix(r0, r1, i / n)), k.material + 1000, 0);
      if (!roach) {
        chain([[s * 0.030, 0.415, height * 0.85], [s * 0.026, 0.475, height * 0.8], [s * 0.006, 0.500, height * 0.8]], [0.018, 0.012, 0.005], 5);        // jaws
        chain([[s * 0.072, 0.330, height * 1.03], [s * 0.073, 0.334, height * 1.03]], [0.021, 0.021], 5);                                             // eyes
      } else {
        chain([[s * 0.030, -0.455, height * 0.8], [s * 0.060, -0.540, height * 0.8]], [0.012, 0.006], k.material);                                     // cerci
      }
    }
  }
  const bodies = BODIES[name](yaw).map((b) => { const o = [...b]; o[2] += height; o[6] += height; return o; });
  return { place: body, bodies, limbs, running };
}

/** How far a pose reaches from its middle. */
const reachOf = (pose) => Math.max(...pose.limbs.map((l) => Math.hypot(l[2][0], l[2][1]))) + 0.06;

/** The poses of an open shutter as texels, a row each. */
export function pack(poses, origin) {
  const out = new Float32Array(ROW * MOMENTS * 4);
  poses.forEach((pose, row) => {
    let i = row * ROW * 4;
    const put = (...v) => { for (const x of v) out[i++] = x; };
    put(pose.place.x - origin.x, pose.place.y - origin.y, Math.cos(pose.place.a), Math.sin(pose.place.a));
    put(pose.bodies.length, pose.limbs.length, reachOf(pose), 0);
    for (const b of pose.bodies) put(b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7], b[8], b[9], b[10], 0, b[11], b[12], b[13], 0);
    for (const l of pose.limbs) put(...l[0], l[1], ...l[2], l[3], l[4], l[5], l[6], l[7]);
    if (i > (row + 1) * ROW * 4) throw new Error('a row of the shape texture is too short');
  });
  return out;
}

// ---------------------------------------------------------------- when
/** The streams' thresholds never let more on at once than `amount` allows: one up to HALF, three above it. */
export const HALF = 0.5;
/** An insect is fainter while `amount` is less than this above its threshold. */
const RAMP = 0.06;
/** The seconds a mark takes to come, and those from its body's first showing to the whole insect. */
const MARK = 0.6;
const FORMS = 1.1;
/** The seconds a mark takes to fade, and the last part of a run over which the runner does. */
const FADES = 0.8;
const RUNS_OUT = 1 / 3;
/** How long before the end of a stay a blink ends it, in seconds. */
export const BLINKS_OFF = 3.5;
/** How shut the view must be for that, as `object-alteration` has it. */
const SHUT = 0.999;
/** The share of a stay it may spend running. */
const RUNNING = 0.17;
/** How large each kind is, in `size`, and the smallest it is made where the picture has no room for it: a spider smaller than
 *  `size` reads as a fly. */
export const SIZES = { spider: [1.2, 1.8, 1], beetle: [0.8, 1.1, 0.6], roach: [0.8, 1.1, 0.6] };
const STREAMS = [
  { first: [0.3, 0.7], gap: [1.2, 3.4] },
  { first: [2, 14], gap: [6, 18] },
  { first: [6, 24], gap: [12, 30] },
];
/** The amounts at which the stays that show are held to no kind three times in a row, the first ones first. */
export const LEVELS = [1, 0.5, 0.3, 0.75, 0.4, 0.6, 0.9, 0.2];

/** The stays, in order of their start, laid as far as they are asked for. The same seed lays the same ones. */
export class Schedule {
  constructor(seed) {
    this.seed = seed;
    this.events = [];
    this.next = STREAMS.map((s, i) => ({ n: 0, start: mix(...s.first, rnd(seed, 0, i, 40)) }));
  }

  /** Lays every stay that starts at or before `seconds`. */
  until(seconds) {
    for (;;) {
      let s = 0;
      for (let i = 1; i < this.next.length; i++) if (this.next[i].start < this.next[s].start) s = i;
      const { n, start } = this.next[s];
      if (start > seconds) return this.events;
      const e = this.lay(s, n, start);
      this.events.push(e);
      this.next[s] = { n: n + 1, start: e.end + mix(...STREAMS[s].gap, rnd(this.seed, n, s, 41)) };
    }
  }

  lay(s, n, start) {
    const u = (key, more = 0) => rnd(this.seed, n, s, key, more);
    // Of five stays of the first stream three have a threshold under a half, in an order drawn for the five.
    let least;
    if (s === 0) {
      const five = Math.floor(n / 5);
      const rank = (i) => rnd(this.seed, five, i, 42);
      const mine = rank(n % 5);
      let before = 0;
      for (let i = 0; i < 5; i++) if (rank(i) < mine) before += 1;
      least = before < 3 ? mix(0, HALF - RAMP, (before + u(43)) / 3) : mix(HALF, 0.9, u(43));
    } else least = mix(HALF, 0.9, u(43));
    const life = mix(6, 20, u(44));
    const kind = this.kindOf(least, u(45));
    let size = 1;
    for (let tries = 0; tries < 6; tries++) {
      size = mix(SIZES[kind][0], SIZES[kind][1], u(47, tries));
      const others = this.events.filter((o) => o.end > start - 2);
      if (others.every((o) => Math.max(o.size / size, size / o.size) > 1.1)) break;
    }
    const seed = grainHash(s, n, 48, this.seed, K) >>> 1;
    return { s, n, seed, start, end: start + life, life, least, kind, size, hold: mix(0.2, 0.9, u(49)), leaves: u(50) < 0.55 ? 'mark' : 'run' };
  }

  /** Half spiders and a quarter each of the others over a long run, and none three times in a row. */
  kindOf(least, u) {
    const barred = new Set();
    for (const level of LEVELS) {
      if (level <= least) continue;
      const two = [];
      for (let i = this.events.length - 1; i >= 0 && two.length < 2; i--) if (this.events[i].least < level) two.push(this.events[i].kind);
      if (two.length === 2 && two[0] === two[1] && barred.size < 2) barred.add(two[0]);
    }
    // The bar takes more spiders than others, so more are drawn than are wanted.
    const shares = { spider: 0.64, beetle: 0.18, roach: 0.18 };
    const left = Object.keys(shares).filter((k) => !barred.has(k));
    let at = u * left.reduce((sum, k) => sum + shares[k], 0);
    for (const k of left) { at -= shares[k]; if (at < 0) return k; }
    return left.at(-1);
  }

  /** The stays at `seconds`. */
  at(seconds) {
    return this.until(seconds).filter((e) => e.start <= seconds && seconds < e.end);
  }
}

/** How solid a stay is at an `amount`, 0 to 1. */
export const shareOf = (e, amount) => (amount > e.least ? smooth((amount - e.least) / RAMP) : 0);

/** How a stay looks `t` seconds into it: { form, mark, share }: how much of an insect it is, how dark its mark is, and what
 *  part of it shows. `whole` is a blink's: it is all there at once. */
export function lookOf(e, course, t, whole = false) {
  const comes = MARK + e.hold;
  let form = whole ? 1 : smooth((t - comes) / FORMS);
  let mark = smooth(t / MARK);
  let share = 1;
  if (course.leaves === 'run') share = 1 - smooth((t - (e.life - RUNS_OUT)) / RUNS_OUT);
  else {
    form = Math.min(form, 1 - smooth((t - (e.life - FADES - FORMS)) / FORMS));
    mark = Math.min(mark, 1 - smooth((t - (e.life - FADES)) / FADES));
  }
  return { form, mark: mark * (1 - step(0.1, 0.7, form)), share };
}

/**
 * What an insect does in its stay: { runs, leaves }, in seconds from its start, standing at first with the heading `a`. No run
 * is longer than `allows` lets it be, all of them together no more than RUNNING of the stay. It leaves in a run only where one
 * is let through.
 */
export function courseOf(e, a, allows) {
  const k = ANIMALS[e.kind];
  const runs = [];
  let at = { x: 0, y: 0, a };
  let left = RUNNING * e.life;
  const u = (n, key) => rnd(e.seed, n, key);
  const attempt = (n, t, away) => {
    const lasts = mix(...k.run, u(n, 2)), speed = mix(...k.speed, u(n, 3));
    for (const part of [1, 0.7, 0.5, 0.35]) {
      const best = bestRun(e.kind, e.seed, n, at, { x: 0, y: 0 }, Math.max(lasts * part, 0.2), speed, { allows, away });
      const took = Math.max(lasts * part, 0.2);
      if (best) return { n, t0: t, t1: t + took, from: at, to: best.to, path: best.path, turn: best.turn, speed };
    }
    return null;
  };
  const last = e.leaves === 'run' ? k.run[1] : 0;
  left -= last;
  let t = MARK + e.hold + FORMS + mix(0.6, 2.4, u(0, 1));
  const stops = e.leaves === 'run' ? e.life - last - 1.5 : e.life - FADES - FORMS - 0.8;
  let n = 0;
  for (; n < 20; n++) {
    const run = t < stops ? attempt(n, t, false) : null;
    if (run && run.t1 < stops && run.t1 - run.t0 <= left) {
      runs.push(run);
      at = run.to;
      left -= run.t1 - run.t0;
      t = run.t1;
    }
    t += mix(2.5, 6, u(n, 6));
    if (t >= stops) break;
  }
  let leaves = 'mark';
  if (e.leaves === 'run') {
    const run = attempt(n + 1, 0, true);
    if (run) {
      const lasts = run.t1;
      runs.push({ ...run, t0: e.life - lasts, t1: e.life });
      at = run.to;
      leaves = 'run';
    }
  }
  runs.push(never(n + 2, at));
  return { runs, leaves };
}

// ---------------------------------------------------------------- where
/** The most the spread of the fine detail may be on a calm surface, of 255, in a picture whose brightest parts are as light as
 *  a white wall. In the room at 640 by 360 a wall has 0.5 and in the hillside nothing below the skyline is under 2.3. */
export const CALM = 2;
/** The same for what is finer than 10/720: clutter that is out of focus has little finer than 3 and much finer than this. */
export const PLAIN = 2;
/** The least light a surface may send back, of what the brightest parts do: below it a dark thing does not show. */
export const SHOWS = 0.035;
/** A cell is a sky from this sureness up. */
const SKY = 0.25;
/** The rows of the small copy the sky is told on, as `surface-relief` has them for a small ridge. */
const FIELD_ROWS = 240;
/** The most the copy looked at has on its shorter side. */
const LOOK = 360;
/** How long before a stay its place is looked for, in seconds: a clip has a frame for each step of the look in that time. */
const AHEAD = 0.6;
/** The steps of a look but the last, which takes the place. */
const STEPS = 5;

const CELLS = `
uniform sampler2D uImage;
uniform sampler2D uBlurred;
uniform sampler2D uWide;
uniform float uCell;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 size = textureSize(uImage, 0);
  vec2 here = floor(gl_FragCoord.xy);
  ivec2 first = ivec2(here * uCell), last = min(max(first + 1, ivec2((here + 1.0) * uCell)), size);
  float fine = 0.0, broad = 0.0, light = 0.0, count = 0.0;
  for (int y = first.y; y < last.y; y++) for (int x = first.x; x < last.x; x++) {
    vec3 c = texelFetch(uImage, ivec2(x, y), 0).rgb;
    float d = 255.0 * dot(c - texelFetch(uBlurred, ivec2(x, y), 0).rgb, LUMINANCE);
    fine += d * d;
    float b = 255.0 * dot(c - texture(uWide, (vec2(x, y) + 0.5) / vec2(size)).rgb, LUMINANCE);
    broad += b * b;
    light += dot(srgbToLinear(clamp(c, 0.0, 1.0)), LUMINANCE);
    count += 1.0;
  }
  outColour = vec4(fine / max(count, 1.0), light / max(count, 1.0), broad / max(count, 1.0), 1.0);
}`;

// The picture averaged down by boxes, as it is written.
const SMALLER = `
uniform sampler2D uImage;
uniform vec2 uOne;            // a pixel of the copy, as a part of it
out vec4 outColour;
void main() {
  ivec2 size = textureSize(uImage, 0);
  vec2 over = vec2(size) * uOne;
  ivec2 first = ivec2(floor(gl_FragCoord.xy) * over + 1e-3), last = min(max(first + 1, ivec2(floor(gl_FragCoord.xy + 0.5) * over + 1e-3)), size);
  vec3 sum = vec3(0.0);
  float count = 0.0;
  for (int y = first.y; y < last.y; y++) for (int x = first.x; x < last.x; x++) { sum += texelFetch(uImage, ivec2(x, y), 0).rgb; count += 1.0; }
  outColour = vec4(sum / max(count, 1.0), 1.0);
}`;

// The finest detail of the frame as it came in (r) and of the picture the insect is drawn on (g), squared, at 36 points a box.
const SOFTER = `
uniform sampler2D uImage;
uniform sampler2D uDrawn;
uniform int uStep;
out vec4 outColour;
${COLOUR_GLSL}
float fine(sampler2D image, ivec2 p, ivec2 last) {
  #define AT(x, y) texelFetch(image, clamp(p + uStep * ivec2(x, y), ivec2(0), last), 0).rgb
  float d = dot(4.0 * AT(0, 0) - AT(1, 0) - AT(-1, 0) - AT(0, 1) - AT(0, -1), LUMINANCE);
  return d * d;
}
void main() {
  ivec2 last = textureSize(uImage, 0) - 1;
  vec2 box = vec2(last + 1) / vec2(32.0, 18.0), first = floor(gl_FragCoord.xy) * box, sum = vec2(0.0);
  for (int i = 0; i < 36; i++) {
    ivec2 p = min(ivec2(first + box * (vec2(i % 6, i / 6) + 0.5) / 6.0), last);
    sum += vec2(fine(uImage, p, last), fine(uDrawn, p, last));
  }
  outColour = vec4(sum, 0.0, 1.0);
}`;

const HALVE = `
uniform sampler2D uImage;
out vec4 outColour;
void main() { outColour = texture(uImage, 2.0 * gl_FragCoord.xy / vec2(textureSize(uImage, 0))); }`;

// What the sky is told by, at the middle of each cell: the lightness, how textured the place is, and how cool its light.
const SKY_CELLS = `
uniform sampler2D uNear;
uniform sampler2D uTextured;
uniform vec2 uCells;
out vec4 outColour;
void main() {
  vec2 at = gl_FragCoord.xy / uCells;
  vec4 near = texture(uNear, at);
  outColour = vec4(near.a, texture(uTextured, at).r, (near.b - near.r) / (near.r + near.g + near.b + 1e-6), (near.g - 0.5 * (near.r + near.b)) / (near.r + near.g + near.b + 1e-6));
}`;

/**
 * How surely each cell is sky, 0 to 1, from its lightness, texture and coolness (`cw` by `ch`, rows from the top): the rule
 * `surface-relief` had until DR-26 (GROUND and STAND_GLSL in web/tests/surface-relief-before.mjs say what each figure is for), worked
 * out here in script. That effect now guesses at a room by other signs (lib/frame.js), so the two can differ on a pale wall.
 */
export function skyOf(look, cw, ch) {
  const read = (x, y) => 4 * (clamp(Math.floor(y * ch), 0, ch - 1) * cw + clamp(Math.floor(x * cw), 0, cw - 1));
  let ground = 0, rough = 0;
  for (let y = 0; y < 24; y++) for (let x = 0; x < 48; x++) { const i = read((x + 0.5) / 48, 0.5 + (y + 0.5) / 48); ground += look[i]; rough += look[i + 1]; }
  ground = Math.max(ground / 1152, 1e-3); rough /= 1152;
  let plain = 0, light = 0, cool = 0;
  for (let y = 0; y < 3; y++) for (let x = 0; x < 48; x++) {
    const i = read((x + 0.5) / 48, 0.02 + 0.03 * y), w = (1 - look[i + 1]) * step(0.75, 0.9, look[i] / ground);
    plain += w; light += w * look[i]; cool += w * look[i + 2];
  }
  const top = Math.max(light / Math.max(plain, 1e-3), 1e-3);
  cool /= Math.max(plain, 1e-3);
  let unlike = 0;
  for (let y = 0; y < 12; y++) for (let x = 0; x < 24; x++) {
    const i = read((x + 0.5) / 24, 0.5 + (y + 0.5) / 24);
    unlike += Math.max(look[i + 1], step(0.08, 0.2, Math.abs(look[i] - top) / top));
  }
  const pale = step(0.15, 0.35, plain / 144) * step(0.15, 0.35, unlike / 288) * Math.max(step(-0.045, -0.01, cool), step(0.6, 0.8, rough));
  let low = 0, all = 0, spread = 0;
  for (let y = 0; y < 24; y++) {
    let w1 = 0, c1 = 0, c2 = 0;
    for (let x = 0; x < 48; x++) {
      const i = read((x + 0.5) / 48, (y + 0.5) / 32), w = (1 - look[i + 1]) * step(1.3, 1.6, look[i] / ground), c = look[i + 2];
      w1 += w; c1 += w * c; c2 += w * c * c;
    }
    if (y >= 16) low += w1 / 384;
    all += w1; spread += c2 - (c1 * c1) / Math.max(w1, 1e-3);
  }
  spread = Math.sqrt(Math.max(0, spread) / Math.max(all, 1e-3));
  const wall = (1 - step(0.6, 0.8, rough)) * step(0.12, 0.28, low) * (1 - step(0.6, 0.8, plain / 144)) * step(0.04, 0.07, spread);
  const out = new Float32Array(cw * ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const near = look[4 * (y * cw + x)];
    let sky = step(1.3, 1.6, near / ground);
    if (pale > 0) {
      let like = 0;
      for (let k = 0; k < 12; k++) { const i = 4 * (Math.floor(y * (1 - k / 12)) * cw + x); like += (1 - look[i + 1]) * step(0.7, 0.82, look[i] / top); }
      sky = Math.max(sky, pale * step(0.7, 0.82, near / top) * step(0.45, 0.7, like / 12));
    }
    // Over a lower half with nothing rough in it, light at the top is a lamp's on a wall as well as a sky's: `skiesOf` tells those.
    out[y * cw + x] = sky * (1 - wall) * step(0.1, 0.3, rough);
  }
  return out;
}

/**
 * The ground an insect may stand on: a generator (input, width, height) that returns { cell, cw, ch, spread, lum, sky, bright, far, .. }, rows
 * from the top. `far` is each cell's distance in pixels to the nearest one that will not do, or to the edge of the frame.
 */
function groundOf(gpu) {
  const programs = {
    smaller: gpu.program('insects/smaller', SMALLER),
    softer: gpu.program('insects/softer', SOFTER),
    soft: gpu.program('insects/soft', blurPass(false)),
    half: gpu.program('insects/half', HALVE),
    cells: gpu.program('insects/cells', CELLS),
    field: gpu.program('textured/field', FIELD),
    blur: gpu.program('textured/blur-pairs', BLUR_PAIRS),
    textured: gpu.program('textured', TEXTURED),
    sky: gpu.program('insects/sky-cells', SKY_CELLS),
  };
  /** The look in steps, each a frame's worth: `yield`s between them, and returns the ground. */
  return function* ground(source, width, height, input = source) {
    // On a copy of its own, for a video goes on under it, and no larger than it need be: what is measured goes with the frame.
    const over = Math.max(1, Math.min(width, height) / LOOK), w = Math.round(width / over), h = Math.round(height / over);
    const short = Math.min(w, h), cell = Math.max(2, (12 * short) / 720);
    const cw = Math.ceil(w / cell - 1e-6), ch = Math.ceil(h / cell - 1e-6);
    const held = new Set();
    const take = (a, b, format = 'rgba16f') => { const t = gpu.acquire(a, b, format); held.add(t); return t; };
    const give = (...all) => { for (const t of all) { held.delete(t); gpu.release(t); } };
    try {
      const copy = take(w, h), across = take(w, h), blurred = take(w, h);
      const k = kernelOf((3 * short) / 720), kernel = { uSigma: k.sigma, uRadius: k.radius, uNorm: k.norm };
      gpu.pass({ program: programs.smaller, inputs: { uImage: source }, uniforms: { uOne: [1 / w, 1 / h] }, target: copy });
      let kept = 1;
      if (input !== source) {
        const pair = take(32, 18, 'rgba32f');
        gpu.pass({ program: programs.softer, inputs: { uImage: source, uDrawn: input }, uniforms: { uStep: Math.max(1, Math.round(over)) }, target: pair });
        const both = gpu.readFloats(pair);
        let before = 0, after = 0;
        for (let i = 0; i < both.length; i += 4) { before += both[i]; after += both[i + 1]; }
        kept = before > 0 ? clamp(Math.sqrt(after / before), 0.05, 1) : 1;
        give(pair);
      }
      gpu.pass({ program: programs.soft, inputs: { uImage: copy }, uniforms: { ...kernel, uStep: [1, 0] }, target: across });
      yield;
      gpu.pass({ program: programs.soft, inputs: { uImage: across }, uniforms: { ...kernel, uStep: [0, 1] }, target: blurred });
      give(across);
      yield;
      // The wider blur, of the blurred picture at half its size.
      const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), wide = take(hw, hh), other = take(hw, hh);
      const rest = (Math.sqrt(10 ** 2 - 3 ** 2) * short) / 720 / 2;
      gpu.pass({ program: programs.half, inputs: { uImage: blurred }, target: wide });
      gpu.pass({ program: programs.blur, inputs: { uImage: wide }, uniforms: { uStep: [1, 0], uSigma: rest }, target: other });
      gpu.pass({ program: programs.blur, inputs: { uImage: other }, uniforms: { uStep: [0, 1], uSigma: rest }, target: wide });
      const cells = take(cw, ch, 'rgba32f');
      gpu.pass({ program: programs.cells, inputs: { uImage: copy, uBlurred: blurred, uWide: wide }, uniforms: { uCell: cell }, target: cells });
      const read = gpu.readFloats(cells);
      give(blurred, wide, other);
      yield;
      const scale = Math.max(1, h / FIELD_ROWS), fw = Math.ceil(w / scale), fh = Math.ceil(h / scale), high = h / scale;
      const field = take(fw, fh), spare = take(fw, fh), near = take(fw, fh), textured = take(Math.ceil(fw / 2), Math.ceil(fh / 2));
      gpu.pass({ program: programs.field, inputs: { uImage: copy, uMean: copy }, uniforms: { uAdapt: 0, uScale: scale }, target: field });
      gpu.pass({ program: programs.blur, inputs: { uImage: field }, uniforms: { uStep: [1, 0], uSigma: 0.0045 * high }, target: spare });
      gpu.pass({ program: programs.blur, inputs: { uImage: spare }, uniforms: { uStep: [0, 1], uSigma: 0.0045 * high }, target: near });
      yield;
      gpu.pass({ program: programs.textured, inputs: { uField: field, uNear: near }, uniforms: { uStep: 0.0065 * high }, target: textured });
      gpu.pass({ program: programs.sky, inputs: { uNear: near, uTextured: textured }, uniforms: { uCells: [cw, ch] }, target: cells });
      const look = gpu.readFloats(cells);
      yield;
      return groundFrom({ read, look, cell: (cell * width) / w, cw, ch, kept });
    } finally {
      for (const t of held) gpu.release(t);
    }
  };
}

/** How much paler a sky's colour is at the horizon than at the top of the frame, at least, in the measure of `coolness`; how much
 *  lighter; how cool and how mottled a clouded one is. Between what skies and walls gave (docs/reports/FX-95.md). */
const PALES = 0.02, LIGHTENS = 0.05, CLOUDED = 0.12, MOTTLED = 0.008;

/**
 * The calm regions that reach the top of the frame and are skies by their colour alone (1 a cell): what `surface-relief`'s rule does
 * not know, a frame that is all sky, a sky no lighter than the ground under it, a night. A sky pales toward the horizon: its colour
 * goes from blue to grey as its light grows. A lamp or a window changes a wall's light and hardly its colour, and paint is even. A
 * clouded sky that does not pale is told by a cool, slightly green grey with clouds in it. A sky of one even grey cannot be told from
 * a wall, and is taken for one.
 */
export function skiesOf(calm, look, cw, ch) {
  const tag = new Uint8Array(cw * ch), out = new Uint8Array(cw * ch);
  const fit = (cells, channel, mean, xx, yy, xy, sx, sy) => {
    let xv = 0, yv = 0;
    for (const i of cells) { const v = look[4 * i + channel] - mean; xv += ((i % cw) - sx) * v; yv += (Math.floor(i / cw) - sy) * v; }
    const d = xx * yy - xy * xy + 1e-9;
    return { across: (xv * yy - yv * xy) / d, down: (yv * xx - xv * xy) / d };
  };
  for (let x0 = 0; x0 < cw; x0++) {
    if (!calm[x0] || tag[x0]) continue;
    const cells = [x0];
    tag[x0] = 1;
    for (let q = 0; q < cells.length; q++) {
      const i = cells[q], x = i % cw, y = Math.floor(i / cw);
      for (const [u, v] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        const j = v * cw + u;
        if (u < 0 || v < 0 || u >= cw || v >= ch || tag[j] || !calm[j] || Math.abs(look[4 * j] - look[4 * i]) > 0.05) continue;
        tag[j] = 1;
        cells.push(j);
      }
    }
    const n = cells.length;
    if (n < 0.02 * cw * ch) continue;
    let sx = 0, sy = 0, light = 0, cool = 0, green = 0;
    for (const i of cells) { sx += (i % cw) / n; sy += Math.floor(i / cw) / n; light += look[4 * i] / n; cool += look[4 * i + 2] / n; green += look[4 * i + 3] / n; }
    let xx = 0, yy = 0, xy = 0;
    for (const i of cells) { const x = (i % cw) - sx, y = Math.floor(i / cw) - sy; xx += x * x; yy += y * y; xy += x * y; }
    const l = fit(cells, 0, light, xx, yy, xy, sx, sy), c = fit(cells, 2, cool, xx, yy, xy, sx, sy);
    let off = 0;
    for (const i of cells) off += (look[4 * i] - light - l.across * ((i % cw) - sx) - l.down * (Math.floor(i / cw) - sy)) ** 2 / n;
    const pales = cool > 0 && c.down * ch < -PALES && (l.down * ch) / light > LIGHTENS;
    const clouded = cool > CLOUDED && green > 0 && green < 0.04 && Math.sqrt(off) / light > MOTTLED;
    if (pales || clouded) for (const i of cells) out[i] = 1;
    // Clouds part a sky into pieces, not all of which reach the top: what is calm and of its colour and light is of it.
    if (clouded) for (let i = 0; i < cw * ch; i++) if (calm[i] && Math.abs(look[4 * i + 2] - cool) < 0.08 && Math.abs(look[4 * i + 3] - green) < 0.03 && Math.abs(look[4 * i] - light) < 0.2 * light) out[i] = 1;
  }
  return out;
}

/** `groundOf`'s answer from what it read: pure. */
export function groundFrom({ read, look, cell, cw, ch, kept = 1 }) {
  const n = cw * ch;
  const lum = Float32Array.from({ length: n }, (_, i) => read[4 * i + 1]);
  // The root of the mean of the squares over four cells by four: the outer ones of five by five count for a half.
  const patches = (channel) => {
    const out = new Float32Array(n);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      let sum = 0;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
        const w = (Math.abs(i) === 2 ? 0.5 : 1) * (Math.abs(j) === 2 ? 0.5 : 1);
        sum += w * read[4 * (clamp(y + j, 0, ch - 1) * cw + clamp(x + i, 0, cw - 1)) + channel];
      }
      out[y * cw + x] = Math.sqrt(sum / 16);
    }
    return out;
  };
  const spread = patches(0), broad = patches(2);
  // How sharp the picture is: a soft one has less that is fine for as much that is not, and is held to less.
  let fines = 0, broads = 0;
  for (let i = 0; i < n; i++) { fines += spread[i]; broads += broad[i]; }
  const sharp = broads > 0 ? clamp(fines / broads / 0.72, 0.35, 1) : 1;
  const sorted = Float32Array.from(lum).sort();
  let bright = 0;
  const some = Math.max(1, Math.round(0.08 * n));
  for (let i = n - some; i < n; i++) bright += sorted[i] / some;
  // On the screen a room lit by a tenth has edges about a third as strong.
  const dim = clamp((bright / 0.55) ** (1 / 2.4), 0.3, 1), limit = CALM * dim * sharp, most = PLAIN * dim;
  const sky = skyOf(look, cw, ch);
  const calm = Uint8Array.from({ length: n }, (_, i) => (spread[i] < limit && broad[i] < most ? 1 : 0));
  skiesOf(calm, look, cw, ch).forEach((is, i) => { if (is) sky[i] = 1; });
  const far = new Float32Array(n);
  for (let i = 0; i < n; i++) far[i] = calm[i] && sky[i] < SKY && lum[i] > Math.max(SHOWS * bright, 1e-4) ? 1e9 : 0;
  // The distance to the nearest cell that will not do, in two sweeps, the frame's edge being one.
  const get = (x, y) => (x < 0 || y < 0 || x >= cw || y >= ch ? 0 : far[y * cw + x]);
  const D = Math.SQRT2;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) far[y * cw + x] = Math.min(far[y * cw + x], get(x - 1, y) + 1, get(x, y - 1) + 1, get(x - 1, y - 1) + D, get(x + 1, y - 1) + D);
  for (let y = ch - 1; y >= 0; y--) for (let x = cw - 1; x >= 0; x--) far[y * cw + x] = Math.min(far[y * cw + x], get(x + 1, y) + 1, get(x, y + 1) + 1, get(x + 1, y + 1) + D, get(x - 1, y + 1) + D);
  for (let i = 0; i < n; i++) far[i] *= cell;
  return { cell, cw, ch, spread, broad, sharp, lum, sky, bright, far };
}

/** How soft an insect is drawn, and how far its colour smears, from how sharp the picture is: the room as it is gives the trial's
 *  1 and 2.4 pixels of 720, the hillside its 0.6 and 1.6, and the draft's softened room 1.2, the most: past it a thin leg fades and its
 *  shadow reads as a second one. */
export function softOf(sharp) {
  const soft = clamp((0.68 / sharp) ** 2, 0.6, 1.2);
  return { soft, smear: 2.4 * Math.max(soft, 0.67) };
}

/** How many places and headings are looked at for one with room to run. */
const TRIES = 24;

/** How far out an insect stands from its middle, and how far ahead its feelers go, in its own sizes. */
export const REACHES = { spider: [0.6, 0], beetle: [0.7, 0.85], roach: [0.72, 1.35] };

/** How the surface leans at a place of the frame (guessed): a wall that faces a little inward high in it, a floor low in it. */
export function leanOf(x, y, width, height) {
  const side = clamp((2 * x) / width - 1, -1, 1), floor = step(0.45, 0.85, y / height);
  const right = -Math.sin((8 * Math.PI) / 180) * side * (1 - floor), up = Math.sin(((3 + 51 * floor) * Math.PI) / 180);
  const off = Math.sqrt(1 - right * right - up * up);
  return { slant: (Math.acos(off) * 180) / Math.PI, toward: (Math.atan2(up, right) * 180) / Math.PI };
}

/** The place and the course of a stay on a ground: { x, y, size (pixels), slant, toward, grain, course }, or null where there is
 *  none. `others` are { x, y, size, runs, s }, the places it keeps clear of; `whole` is `size` in pixels. */
export function placeFor(e, ground, width, height, whole, others = []) {
  const { cell, cw, ch, far, lum, bright, spread } = ground;
  const short = Math.min(width, height);
  const farAt = (x, y) => {
    const i = Math.floor(x / cell), j = Math.floor(y / cell);
    return i < 0 || j < 0 || i >= cw || j >= ch ? 0 : far[j * cw + i];
  };
  const [stands, feels] = REACHES[e.kind];
  // One too large for any calm place of the picture is made smaller, down to the least of its kind.
  const least = SIZES[e.kind][2] * whole;
  for (let size = e.size * whole; size > 0; size = size > least ? Math.max(0.85 * size, least) : 0) {
    // A cell is calm where its patch, 24/720 out from it, holds no edge.
    const need = Math.max(stands * size - (24 * short) / 720, 2 * cell);
    const found = [], room = 0.9 * stands * size;
    const inside = (x, y) => x > room && y > room && x < width - room && y < height - room;
    for (let i = 0; i < cw * ch; i++) {
      if (far[i] < need || !inside(((i % cw) + 0.5) * cell, (Math.floor(i / cw) + 0.5) * cell)) continue;
      // Drawn at random, a lighter place sooner than one so dark that it hardly shows.
      const w = 0.1 + 0.9 * step(0.03, 0.3, lum[i] / bright);
      found.push([Math.log(Math.max(rnd(e.seed, i, 60), 1e-9)) / w, i]);
    }
    found.sort((a, b) => b[0] - a[0]);
    // The first place with room to run, of the first few that will do; without one, the first that will do.
    let first = null, seenOf = 0;
    for (const [, i] of found.slice(0, 40)) {
      const x = ((i % cw) + rnd(e.seed, i, 61)) * cell, y = (Math.floor(i / cw) + rnd(e.seed, i, 62)) * cell;
      const lean = leanOf(x, y, width, height), s = surface(lean.slant, lean.toward);
      const screen = (p, ahead = 0) => {
        const u = p.x - Math.sin(p.a) * ahead, v = p.y + Math.cos(p.a) * ahead;
        return { x: x + (u * s.e1[0] + v * s.e2[0]) * size, y: y - (u * s.e1[1] + v * s.e2[1]) * size };
      };
      const clear = (q) => others.every((o) => o.path.every((p) => Math.hypot(p.x - q.x, p.y - q.y) > 1.1 * (size + o.size)));
      const stand = (p) => {
        const q = screen(p);
        if (farAt(q.x, q.y) < need || !inside(q.x, q.y) || !clear(q)) return false;
        const tip = feels && screen(p, feels);
        return !tip || farAt(tip.x, tip.y) > 0;
      };
      for (let turn = 0; turn < 6; turn++) {
        const a = 2 * Math.PI * rnd(e.seed, i, 63, turn);
        if (!stand({ x: 0, y: 0, a })) continue;
        const course = courseOf(e, a, (path) => path.every(stand));
        const path = course.runs.flatMap((r) => r.path.filter((_, k) => k % 4 === 0).concat(r.to)).map((p) => screen(p));
        const place = { x, y, size, ...lean, ...softOf(ground.sharp * Math.sqrt(ground.kept ?? 1)), grain: clamp((0.65 * spread[i] * (ground.kept ?? 1)) / 255, 0.001, 0.006), course, path };
        if (course.runs.length > 1 && course.leaves === e.leaves) return place;
        if (!first || course.runs.length > first.course.runs.length) first = place;
        seenOf += 1;
        if (seenOf === TRIES) return first;
      }
    }
    if (first) return first;
  }
  return null;
}

// ---------------------------------------------------------------- the picture's light
/** The most the picture's black may be, in linear light: a picture with nothing dark in it, a wall and no more, has no black to
 *  go by, and an insect on it is as dark as on any other. */
const BLACK = 0.02;

const SMALL = `
uniform sampler2D uImage;
uniform vec2 uSmall;
out vec4 outColour;
${COLOUR_GLSL}
// The mean light of up to 16 pixels of a box, and the light of its middle one alone, by which the black is told.
void main() {
  vec2 box = vec2(textureSize(uImage, 0)) / uSmall, first = floor(gl_FragCoord.xy) * box;
  ivec2 last = textureSize(uImage, 0) - 1;
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 16; i++) sum += srgbToLinear(clamp(texelFetch(uImage, min(ivec2(first + box * (vec2(i % 4, i / 4) + 0.5) / 4.0), last), 0).rgb, 0.0, 1.0));
  outColour = vec4(sum / 16.0, dot(srgbToLinear(clamp(texelFetch(uImage, min(ivec2(first + 0.5 * box), last), 0).rgb, 0.0, 1.0)), LUMINANCE));
}`;

/** The picture's light: a function (input, width, height) => { cw, ch, grid, lums, bright, rich, black }: blocks of linear light,
 *  18 on the shorter side, the colour of the brightest, how rich the colours are, and the black. */
function lightOf(gpu) {
  const program = gpu.program('insects/small', SMALL);
  return function light(input, width, height) {
    const block = Math.min(width, height) / 18;
    const cw = clamp(Math.round(width / block), 2, 64), ch = clamp(Math.round(height / block), 2, 64);
    const small = gpu.acquire(2 * cw, 2 * ch, 'rgba32f');
    gpu.pass({ program, inputs: { uImage: input }, uniforms: { uSmall: [2 * cw, 2 * ch] }, target: small });
    const read = gpu.readFloats(small);
    gpu.release(small);
    const grid = new Float32Array(cw * ch * 4), all = new Float32Array(4 * cw * ch);
    for (let y = 0; y < 2 * ch; y++) for (let x = 0; x < 2 * cw; x++) {
      const i = 4 * (y * 2 * cw + x), g = 4 * ((y >> 1) * cw + (x >> 1));
      for (let c = 0; c < 3; c++) grid[g + c] += read[i + c] / 4;
      grid[g + 3] = 1;
      all[i >> 2] = read[i + 3];
    }
    all.sort();
    const lums = Array.from({ length: cw * ch }, (_, g) => 0.2126 * grid[g * 4] + 0.7152 * grid[g * 4 + 1] + 0.0722 * grid[g * 4 + 2]);
    const order = lums.map((l, g) => [l, g]).sort((a, b) => b[0] - a[0]).slice(0, Math.max(1, Math.round(cw * ch * 0.08)));
    const bright = [0, 1, 2].map((c) => order.reduce((sum, [, g]) => sum + grid[g * 4 + c], 0) / order.length);
    let rich = 0;
    for (let g = 0; g < cw * ch; g++) { const c = [grid[g * 4], grid[g * 4 + 1], grid[g * 4 + 2]], most = Math.max(...c); rich += (most - Math.min(...c)) / Math.max(most, 1e-4) / (cw * ch); }
    return { cw, ch, grid, lums, bright, rich, black: Math.min(all[Math.floor(all.length * 0.005)], BLACK) };
  };
}
const at = (light, x, y, W, H) => {
  const { cw, ch, lums: L } = light;
  const fx = clamp((x / W) * cw - 0.5, 0, cw - 1.001), fy = clamp((y / H) * ch - 0.5, 0, ch - 1.001);
  const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
  return mix(mix(L[j * cw + i], L[j * cw + i + 1], u), mix(L[(j + 1) * cw + i], L[(j + 1) * cw + i + 1], u), v);
};
/** Which way the light comes from on the screen (x to the right, y up), from the coarse picture round a place: the sum over a ring. */
export function sideOf(light, x, y, W, H, radius) {
  let gx = 0, gy = 0, sum = 0;
  for (let ring = 1; ring <= 2; ring++) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 2 * Math.PI, l = at(light, x + Math.cos(a) * radius * ring, y - Math.sin(a) * radius * ring, W, H) ** 0.5;
      gx += Math.cos(a) * l; gy += Math.sin(a) * l; sum += l;
    }
  }
  return { x: gx / sum, y: gy / sum };
}

// ---------------------------------------------------------------- the shader
const SHADER = `
uniform sampler2D uPhoto;     // the photograph, 8 bits, the first row at the top
uniform sampler2D uShape;     // the poses, a row for each moment of the open shutter
uniform sampler2D uCoarse;    // the photograph as 32 by 18 blocks of linear light
uniform vec2 uSize;           // the picture in pixels
uniform vec2 uAt;             // the insect's place in pixels
uniform float uScale;         // the insect's size (1 in its own frame) in pixels
uniform vec3 uE1, uE2, uN;    // the surface: across, up along it, and off it, in the camera's frame (right, up, toward the viewer)
uniform vec3 uKey;            // where the light comes from, in the camera's frame
uniform vec3 uLight;          // what a white surface sends back here, in linear light
uniform float uKeyShare;      // how much of the light has a direction
uniform float uSpread;        // half the light's width, as a tangent: 0.3 a window, 0.9 a grey sky
uniform float uSmear;         // the sigma of its colour, in pixels
uniform float uSoft;          // the photograph's softness: the sigma of a point, in pixels
uniform float uGrain;         // the photograph's grain, of 1
uniform float uBlack;         // the photograph's black, in linear light
uniform float uVeil;          // the share of the light round a place that the lens lays over it
uniform float uThin;          // how much of a limb's shadow is laid on: less where the limb is thin on the screen
uniform float uSofter;        // how much softer than the trial's an edge is here, in the insect's sizes: its shadow is as much
uniform float uSeed;           // a small number of the event and the frame
uniform float uGrainWide;      // how wide the grain is, in pixels
uniform float uShare;         // how solid all of it is
uniform float uForm;          // 0 a mark with no legs, 1 the whole insect
uniform float uMark;          // how dark the mark is
uniform vec3 uBlot;           // the mark: its half width and half length, and its middle along the body
uniform float uShadow;
uniform float uMoves;         // 1 while anything of the insect moves within the shutter
uniform float uRich;          // how much richer than life the camera makes colours
uniform float uRoom;          // how light the rest of the room or the sky is, as the insect's shell mirrors it, of uLight
out vec4 frag;

const int STILL = 24, RUNNING = 48;   // samples for light, as sharp as the photograph: more while something moves
const int SMEARED = 12;               // and for colour, which a video keeps at half the size
const int SHADES = 6;
const int MOMENTS = ${MOMENTS};

vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 toScreen(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1130, 0.1069)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec2 p, float k) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(vec3(i, k)), hash(vec3(i + vec2(1, 0), k)), f.x), mix(hash(vec3(i + vec2(0, 1), k)), hash(vec3(i + vec2(1, 1), k)), f.x), f.y);
}
// A texel of the insect's shape at a moment of the open shutter, 0 to MOMENTS - 1, between the two rows on each side of it.
vec4 cell(float when, int i) {
  int row = int(when);
  vec4 a = texelFetch(uShape, ivec2(i, row), 0);
  float f = when - float(row);
  return f > 0.0 ? mix(a, texelFetch(uShape, ivec2(i, row + 1), 0), f) : a;
}

// A ray and a round cone (after Inigo Quilez's exact form): the distance, or -1, and the way the surface faces.
float roundCone(vec3 ro, vec3 rd, vec3 a, float ra, vec3 b, float rb, out vec3 n) {
  vec3 ba = b - a, oa = ro - a, ob = ro - b;
  float rr = ra - rb, m0 = dot(ba, ba), m1 = dot(ba, oa), m2 = dot(ba, rd), m3 = dot(rd, oa), m5 = dot(oa, oa), m6 = dot(ob, rd), m7 = dot(ob, ob);
  float d2 = m0 - rr * rr, k2 = d2 - m2 * m2, k1 = d2 * m3 - m1 * m2 + m2 * rr * ra, k0 = d2 * m5 - m1 * m1 + m1 * rr * ra * 2.0 - m0 * ra * ra;
  float h = k1 * k1 - k0 * k2;
  n = vec3(0, 0, 1);
  if (h < 0.0) return -1.0;
  float t = (-sqrt(h) - k1) / k2, y = m1 - ra * rr + t * m2;
  if (y > 0.0 && y < d2) { n = normalize(d2 * (oa + t * rd) - ba * y); return t; }
  float h1 = m3 * m3 - m5 + ra * ra, h2 = m6 * m6 - m7 + rb * rb, best = 1e9;
  if (h1 > 0.0) { best = -m3 - sqrt(h1); n = (oa + best * rd) / ra; }
  if (h2 > 0.0) { t = -m6 - sqrt(h2); if (t < best) { best = t; n = (ob + t * rd) / rb; } }
  return best > 1e8 ? -1.0 : best;
}
// How near a ray passes to a line from a to b: the distance between them, the distance along the ray, the part of the line.
vec3 passes(vec3 ro, vec3 rd, vec3 a, vec3 b) {
  vec3 ba = b - a, oa = ro - a;
  float bb = dot(ba, ba), bd = dot(ba, rd), bo = dot(ba, oa), od = dot(oa, rd);
  float h = clamp((bo - bd * od) / max(bb - bd * bd, 1e-9), 0.0, 1.0);
  float t = max(h * bd - od, 0.0);
  h = clamp((bo + bd * t) / max(bb, 1e-9), 0.0, 1.0);
  return vec3(length(oa + t * rd - h * ba), t, h);
}
// The part of a wide light that a strip of half-width r hides, seen past at a distance d, where the light is w wide.
float hides(float d, float r, float w) { return smoothstep(-1.0, 1.0, (d + r) / w) - smoothstep(-1.0, 1.0, (d - r) / w); }

// How much of the light from l, spread wide, reaches p: past the body, and past the limbs too if asked.
float reaches(float row, vec3 p, vec3 l, float spread, int nb, int nl, bool limbs, uvec2 which) {
  float open = 1.0;
  float body = 0.0;
  for (int i = 0; i < nb; i++) {
    vec4 a = cell(row, 2 + 4 * i), b = cell(row, 3 + 4 * i), c = cell(row, 4 + 4 * i);
    vec3 inv = vec3(1.0 / c.x, 1.0, 1.0 / c.y), rd = l * inv;
    float k = length(rd);
    vec3 q = passes(p * inv, rd / k, a.xyz * inv, b.xyz * inv);
    if (q.y <= 0.0) continue;
    body = max(body, hides(q.x, mix(a.w, b.w, q.z), max(q.y * spread, 0.006) + uSofter));
  }
  open *= 1.0 - body;
  if (!limbs) return open;
  float was = -1.0, most = 0.0;
  for (int i = 0; i < nl; i++) {
    if (((i < 32 ? which.x >> uint(i) : which.y >> uint(i - 32)) & 1u) == 0u) continue;
    int at = 2 + 4 * nb + 3 * i;
    vec4 a = cell(row, at), b = cell(row, at + 1), c = cell(row, at + 2);
    if (c.w != was) { open *= 1.0 - uThin * most; most = 0.0; was = c.w; }
    vec3 q = passes(p, l, a.xyz, b.xyz);
    most = max(most, hides(q.x, mix(a.w, b.w, q.z), max(q.y * spread, 0.011) + uSofter));
  }
  return open * (1.0 - uThin * most);
}

struct Skin { vec3 colour; float shine; float gloss; float glint; vec3 n; };

// The colour of each part, in linear light: what share of white it sends back. All by eye from what such animals look like.
Skin skin(float material, vec3 p, vec3 n, float s, vec2 across) {
  Skin k; k.n = n; k.shine = 0.012; k.gloss = 0.0; k.glint = 8.0; k.colour = vec3(0.1);
  if (material < 1.5) {                                   // the spider's carapace: brown, two darker bands, a dark edge
    float u = abs(p.x) / 0.046, v = (p.y + 0.05) / 0.14;
    float rough = noise(p.xy * 330.0, 1.0);
    vec3 c = mix(vec3(0.135, 0.074, 0.034), vec3(0.090, 0.047, 0.021), rough);
    float band = smoothstep(0.17, 0.32, u + 0.12 * (rough - 0.5)) * (1.0 - smoothstep(0.55, 0.74, u + 0.1 * (rough - 0.5)));
    c = mix(c, vec3(0.052, 0.030, 0.017), 0.8 * band * (1.0 - smoothstep(0.62, 0.95, v)));
    c = mix(c, vec3(0.045, 0.026, 0.015), smoothstep(0.86, 1.0, u));
    c = mix(c, vec3(0.085, 0.045, 0.022), smoothstep(0.62, 0.9, v));
    float eyes = smoothstep(0.0055, 0.003, length(vec2(abs(p.x) - 0.011, p.y - 0.0815))) + smoothstep(0.005, 0.003, length(vec2(abs(p.x) - 0.004, p.y - 0.083)));
    k.colour = mix(c, vec3(0.006), clamp(eyes, 0.0, 1.0)); k.shine = 0.016; k.gloss = 18.0;
  } else if (material < 2.5) {                            // its abdomen: sooty, with a pale streak ahead and pale chevrons behind it
    float u = abs(p.x) / 0.062, v = (p.y + 0.197) / 0.17;
    float m = noise(p.xy * vec2(170.0, 120.0), 2.0), f = noise(p.xy * vec2(520.0, 210.0), 3.0);
    vec3 dark = vec3(0.031, 0.018, 0.012), mid = vec3(0.071, 0.040, 0.023), pale = vec3(0.235, 0.152, 0.092);
    vec3 c = mix(dark, mid, smoothstep(0.25, 0.75, 0.6 * m + 0.4 * f));
    float w = fract(v * 5.6 + u * 1.15 + 0.10 * (m - 0.5));
    float chevron = smoothstep(0.10, 0.34, w) * (1.0 - smoothstep(0.44, 0.70, w)) * (1.0 - smoothstep(0.42, 0.82, u)) * (1.0 - smoothstep(0.60, 0.74, v));
    c = mix(c, pale, 0.72 * chevron);
    c = mix(c, pale * 0.8, 0.6 * smoothstep(0.24, 0.10, u) * smoothstep(0.52, 0.66, v));
    c = mix(c, pale * 0.75, 0.45 * smoothstep(0.62, 0.8, m) * smoothstep(0.5, 0.8, u));
    k.colour = c * (0.72 + 0.56 * f); k.shine = 0.006; k.gloss = 7.0;
    k.n = normalize(n + vec3((f - 0.5) * 0.7, (m - 0.5) * 0.3, 0.0));
  } else if (material < 3.5) {                            // its legs: brown, faintly ringed, darker at the ends
    float ring = 0.5 + 0.5 * cos(6.2832 * (s * 7.0 + 0.15));
    float f = noise(vec2(s * 260.0, across.x * 3.0), 4.0);
    vec3 c = mix(vec3(0.158, 0.074, 0.035), vec3(0.070, 0.031, 0.015), 0.55 * smoothstep(0.35, 0.95, ring) + 0.15 * smoothstep(0.55, 1.0, s));
    c *= 1.0 - 0.45 * smoothstep(0.05, 0.0, abs(s - 0.33)) - 0.35 * smoothstep(0.045, 0.0, abs(s - 0.68));
    k.colour = c * (0.72 + 0.56 * f); k.shine = 0.006; k.gloss = 9.0;
  } else if (material < 4.5) {                            // the beetle's wing cases: black, with a seam and eight grooves a side
    float u = p.x / 0.186, a = abs(u);
    float w = cos(a * 6.2832 * 7.5), fine = smoothstep(45.0, 95.0, uScale), groove = fine * smoothstep(0.35, 1.0, w) * smoothstep(1.0, 0.86, a);
    k.n = normalize(n + vec3(sign(u) * sin(a * 6.2832 * 7.5) * 0.09 * fine, 0.0, 0.0));
    k.colour = mix(vec3(0.0110, 0.0085, 0.0072), vec3(0.004), 0.6 * groove);
    float seam = smoothstep(0.045, 0.012, a); k.colour *= 1.0 - 0.7 * seam; k.shine = 0.038 * (1.0 - 0.5 * groove) * (1.0 - 0.8 * seam); k.gloss = 34.0;
  } else if (material < 5.5) {                            // its pronotum and head: black, smoother, with a middle line
    float line = smoothstep(0.010, 0.003, abs(p.x)) * step(0.08, p.y) * step(p.y, 0.28);
    k.colour = vec3(0.0105, 0.0080, 0.0068) * (1.0 - 0.5 * line); k.shine = 0.047 * (1.0 - 0.5 * line); k.gloss = 48.0;
    k.n = normalize(n + 0.10 * vec3(noise(p.xy * 70.0, 5.0) - 0.5, noise(p.xy * 70.0, 6.0) - 0.5, 0.0));
  } else if (material < 6.5) {                            // its legs
    k.colour = mix(vec3(0.017, 0.012, 0.009), vec3(0.036, 0.020, 0.012), s); k.shine = 0.042; k.gloss = 26.0;
  } else if (material < 7.5) {                            // the cockroach's wings: red-brown, veined, thin at the edge
    float u = p.x / 0.17, a = abs(u);
    float vein = noise(vec2(p.x * 190.0 + p.y * 40.0 * sign(p.x), p.y * 16.0), 7.0);
    k.colour = mix(vec3(0.095, 0.030, 0.0115), vec3(0.150, 0.056, 0.021), smoothstep(0.55, 1.0, a) + 0.45 * (vein - 0.5));
    float seam = smoothstep(0.03, 0.008, abs(u - 0.10 * smoothstep(0.1, -0.45, p.y))); k.colour *= (0.80 + 0.4 * vein) * (1.0 - 0.6 * seam);
    k.colour *= mix(1.0, 0.72, smoothstep(-0.1, 0.2, p.y)) * mix(0.8, 1.15, noise(p.xy * vec2(26.0, 9.0), 10.0)); k.shine = 0.045; k.gloss = 22.0; k.glint = 3.2 + 2.5 * vein;
    k.n = normalize(n + vec3((vein - 0.5) * 0.30 + 0.25 * seam, (noise(p.xy * 22.0, 11.0) - 0.5) * 0.18, 0.0));
  } else if (material < 8.5) {                            // its pronotum: pale at the edge, two dark blots
    float r = length(vec2(p.x / 0.158, (p.y - 0.281) / 0.148));
    float blot = 1.0 - smoothstep(0.50, 0.80, r + 0.12 * (noise(p.xy * 34.0, 8.0) - 0.5) + 0.10 * smoothstep(0.03, 0.0, abs(p.x)));
    k.colour = mix(vec3(0.185, 0.088, 0.034), vec3(0.050, 0.016, 0.008), blot); k.shine = 0.045; k.gloss = 34.0; k.glint = 2.4;
  } else if (material < 9.5) {                            // its legs
    k.colour = mix(vec3(0.120, 0.042, 0.016), vec3(0.082, 0.028, 0.012), s) * (0.8 + 0.4 * noise(vec2(s * 130.0, 1.0), 9.0)); k.shine = 0.04; k.gloss = 22.0;
  } else {                                                // feelers
    k.colour = material > 1007.5 ? vec3(0.070, 0.026, 0.012) : vec3(0.030, 0.018, 0.011); k.shine = 0.02; k.gloss = 10.0;
  }
  return k;
}

void main() {
  vec2 px = gl_FragCoord.xy;
  vec3 photo = texelFetch(uPhoto, ivec2(px), 0).rgb;
  vec2 rel = vec2(px.x - uAt.x, uAt.y - px.y);
  float reach = (cell(0.0, 1).z + 0.12) * uScale + 3.0 * uSmear;
  if (dot(rel, rel) > reach * reach) discard;

  float det = uE1.x * uE2.y - uE1.y * uE2.x;
  vec3 view = vec3(uE1.z, uE2.z, uN.z);                   // toward the viewer, in the surface's frame
  vec3 key = vec3(dot(uKey, uE1), dot(uKey, uE2), dot(uKey, uN));
  vec3 around = texture(uCoarse, px / uSize).rgb;
  int nb = int(cell(0.0, 1).x), nl = int(cell(0.0, 1).y);
  float keyOn = max(key.z, 0.15);

  // The limbs that can touch this pixel, a bit each: the samples try only those. The first and the last moment are looked at,
  // and what a limb does between them is allowed for by how far its ends go.
  uvec2 close = uvec2(0u), shades = uvec2(0u);
  bool body = false, dark = false;                        // whether a body can touch this pixel, or shade it
  float blot = 0.0;
  {
    float last = uMoves > 0.5 ? float(MOMENTS - 1) : 0.0;
    vec4 p0 = cell(0.0, 0), p1 = cell(last, 0);
    vec2 g = vec2(rel.x * uE2.y - rel.y * uE2.x, rel.y * uE1.x - rel.x * uE1.y) / (det * uScale);
    mat2 o0 = mat2(p0.z, -p0.w, p0.w, p0.z), o1 = mat2(p1.z, -p1.w, p1.w, p1.z);
    vec3 e0 = vec3(o0 * view.xy, view.z), e1 = vec3(o1 * view.xy, view.z), g0 = vec3(o0 * (g - p0.xy), 0.0), g1 = vec3(o1 * (g - p1.xy), 0.0);
    float went = length(p1.xy - p0.xy) + length(p1.zw - p0.zw) * 0.6, room = 3.0 * uSmear / uScale;
    vec3 k0 = vec3(o0 * key.xy, key.z), k1 = vec3(o1 * key.xy, key.z);
    float slack = uSoft / uScale;
    {
      vec2 m = (g0.xy - vec2(0.0, uBlot.z)) / uBlot.xy;
      blot = uMark * exp(-0.5 * dot(m, m));
    }
    // a mark alone has no body to look for
    for (int j = 0; j < nb && uForm > 0.0; j++) {
      vec4 a = cell(0.0, 2 + 4 * j), b = cell(0.0, 3 + 4 * j), c = cell(0.0, 4 + 4 * j);
      vec3 mid = 0.5 * (a.xyz + b.xyz);
      float all = 0.5 * length(b.xyz - a.xyz) + max(a.w, b.w) * max(1.0, max(c.x, c.y)), sweep = went + 0.05;
      vec3 v0 = passes(g0 + e0, -e0, mid, mid + 1e-4), v1 = passes(g1 + e1, -e1, mid, mid + 1e-4);
      if (min(v0.x, v1.x) < all * 1.25 + room + sweep) body = true;
      // the shadow's reach as reaches has it, in the frame where the body is not squashed
      vec3 inv = vec3(1.0 / c.x, 1.0, 1.0 / c.y), up = vec3(0, 0, inv.z);
      float wide = max(a.w, b.w) + (slack * 2.0 + sweep) * max(inv.x, 1.0) + uSofter;
      vec3 d0 = passes(g0 * inv, up / inv.z, a.xyz * inv, b.xyz * inv), d1 = passes(g1 * inv, up / inv.z, a.xyz * inv, b.xyz * inv);
      vec3 s0 = passes(g0 * inv, normalize(k0 * inv), a.xyz * inv, b.xyz * inv), s1 = passes(g1 * inv, normalize(k1 * inv), a.xyz * inv, b.xyz * inv);
      if (min(d0.x - 1.15 * d0.y, d1.x - 1.15 * d1.y) < wide + 0.006 || min(s0.x - uSpread * s0.y, s1.x - uSpread * s1.y) < wide + 0.006) dark = true;
    }
    for (int j = 0; j < nl && uForm > 0.0; j++) {
      int at = 2 + 4 * nb + 3 * j;
      vec4 a = cell(0.0, at), b = cell(0.0, at + 1), a1 = cell(last, at), b1 = cell(last, at + 1);
      float d = min(passes(g0 + e0, -e0, a.xyz, b.xyz).x, passes(g1 + e1, -e1, a1.xyz, b1.xyz).x);
      float sweep = went + max(length(a1.xyz - a.xyz), length(b1.xyz - b.xyz));
      if (d < room + sweep + 2.6 * max(max(a.w, b.w), 1.0 / uScale)) { if (j < 32) close.x |= 1u << uint(j); else close.y |= 1u << uint(j - 32); }
      // and those whose shadow can: past the light's width a limb hides nothing (hides)
      vec3 d0 = passes(g0, vec3(0, 0, 1), a.xyz, b.xyz), d1 = passes(g1, vec3(0, 0, 1), a1.xyz, b1.xyz);
      vec3 s0 = passes(g0, k0, a.xyz, b.xyz), s1 = passes(g1, k1, a1.xyz, b1.xyz);
      float thick = max(a.w, b.w) + slack * 2.0 + sweep;
      if (min(d0.x, d1.x) < thick + max((max(d0.y, d1.y) + sweep) * 1.15, 0.011) || min(s0.x, s1.x) < thick + max((max(s0.y, s1.y) + sweep) * uSpread, 0.011)) { if (j < 32) shades.x |= 1u << uint(j); else shades.y |= 1u << uint(j - 32); }
    }
  }
  bool touched = body || (close.x | close.y) != 0u;
  if (!touched && !dark && (shades.x | shades.y) == 0u && blot < 0.002) discard;
  float solidBody = smoothstep(0.0, 0.45, uForm), front = (uForm - 0.25) * 1.8;   // the body, then the legs from the hip out
  // the least half width of a limb: more while something moves, whose fewer hits would show
  float thinnest = (uMoves > 0.5 ? 0.8 : 0.55) / uScale;
  int SHARP = uMoves > 0.5 ? RUNNING : STILL, SAMPLES = SHARP + SMEARED;
  vec3 sum = vec3(0), wide = vec3(0);
  float cover = 0.0, spreadCover = 0.0, dim = 0.0, dims = 0.0;
  for (int i = 0; i < SAMPLES; i++) {
    if (!touched && (i >= SHADES || uForm <= 0.0)) break;
    bool sharp = i < SHARP;
    float r = sharp ? uSoft * sqrt(-2.0 * log(1.0 - (float(i) + 0.5) / float(SHARP))) : uSmear * sqrt(-2.0 * log(1.0 - (float(i - SHARP) + 0.5) / float(SAMPLES - SHARP)));
    float turn = float(i) * 2.39996;
    vec2 q = (rel + r * vec2(cos(turn), sin(turn))) / uScale;
    // Each sample has its own moment, the same for every pixel, in no step with its place round the pixel. The moments of a swing
    // lie closer together than a limb is wide, so it smears evenly: with moments thrown for each pixel it came out in dots.
    float row = uMoves < 0.5 ? 0.0 : fract((float(i) + 0.5) * 0.7548777) * float(MOMENTS - 1);
    vec4 place = cell(row, 0);
    // the point of the surface behind this sample, then into the insect's own frame
    vec2 g = vec2(q.x * uE2.y - q.y * uE2.x, q.y * uE1.x - q.x * uE1.y) / det - place.xy;
    mat2 own = mat2(place.z, -place.w, place.w, place.z);
    vec3 ground = vec3(own * g, 0.0);
    vec3 toEye = vec3(own * view.xy, view.z), toKey = vec3(own * key.xy, key.z);
    float start = 0.5 / max(toEye.z, 0.2);
    vec3 ro = ground + toEye * start, rd = -toEye;

    float best = start, material = 0.0, s = 0.0, hair = 0.0, solid = 1.0;
    vec3 n = vec3(0, 0, 1), at = ground;
    vec2 across = vec2(0);
    bool hit = false, limb = false;
    if (body) for (int j = 0; j < nb; j++) {
      vec4 a = cell(row, 2 + 4 * j), b = cell(row, 3 + 4 * j), c = cell(row, 4 + 4 * j), e = cell(row, 5 + 4 * j);
      // each part may turn a little about the waist (y = -0.045)
      float cy = cos(e.x), sy = sin(e.x);
      mat2 yaw = mat2(cy, -sy, sy, cy);
      vec3 o = ro, d = rd; o.xy = yaw * (o.xy - vec2(0, -0.045)) + vec2(0, -0.045); d.xy = yaw * d.xy;
      vec3 inv = vec3(1.0 / c.x, 1.0, 1.0 / c.y), ds = d * inv;
      float k = length(ds); vec3 m;
      float t = roundCone(o * inv, ds / k, a.xyz * inv, a.w, b.xyz * inv, b.w, m) / k;
      if (t > 0.0 && t < best) {
        vec3 p = o + t * d;
        if (p.y < e.z && p.y > e.y) {
          best = t; hit = true; limb = false; solid = 1.0; material = c.z; at = p;
          n = normalize(m * inv); n.xy = n.xy * yaw; s = 0.0;
        }
      }
      if (c.z == 2.0) {                                   // short hairs that stand off the abdomen's edge
        vec3 w = passes(o * inv, ds / k, a.xyz * inv, b.xyz * inv);
        float over = w.x / mix(a.w, b.w, w.z) - 1.0;
        vec3 p = o + d * w.y / k;
        if (over > 0.0 && over < 0.22) hair = max(hair, 0.75 * (1.0 - over / 0.22) * smoothstep(0.35, 0.8, noise(vec2(atan(p.x, p.y + 0.11) * 26.0, over * 3.0), 12.0)));
      }
    }
    for (int j = 0; j < nl; j++) {
      if (((j < 32 ? close.x >> uint(j) : close.y >> uint(j - 32)) & 1u) == 0u) continue;
      int c0 = 2 + 4 * nb + 3 * j;
      vec4 a = cell(row, c0), b = cell(row, c0 + 1);
      vec3 w = passes(ro, rd, a.xyz, b.xyz);
      // a limb thinner than the samples can hold is drawn as thin as they can, and as much fainter
      float real = mix(a.w, b.w, w.z), rad = max(real, thinnest), part = real / rad;
      if (w.x > rad * 2.6 || (part < 1.0 && hit && !limb)) continue;
      vec4 c = cell(row, c0 + 2);
      if (w.x < rad) {
        float back = sqrt(max(rad * rad - w.x * w.x, 0.0)), t = w.y - back;
        if (t < best) {
          best = t; hit = true; limb = true; solid = part; material = c.x; at = ro + t * rd; s = mix(c.y, c.z, w.z);
          vec3 axis = mix(a.xyz, b.xyz, w.z); n = normalize(at - axis);
          across = vec2(w.x / rad, 0.0);
        }
      } else if (c.x == 3.0) {                            // the hairs of the spider's legs
        float over = (w.x / rad - 1.0) / 1.6, along = mix(c.y, c.z, w.z);
        hair = max(hair, 0.55 * part * (1.0 - over) * (1.0 - over) * smoothstep(0.45, 0.85, hash(vec3(floor(along * 170.0 + over * 4.0), float(j), 7.0))));
      }
    }

    // the light on the surface where nothing stands before it: a wide light from overhead and one from the key's side
    if (i < SHADES) {
      float dome = reaches(row, ground, vec3(0, 0, 1), 1.15, nb, nl, true, shades);
      float side = reaches(row, ground, toKey, uSpread, nb, nl, true, shades);
      dim += mix(dome, side, uKeyShare); dims += 1.0;
    }
    if (uForm < 1.0) {
      solid *= limb ? 1.0 - smoothstep(front - 0.35, front, s) : solidBody;
      hair *= solidBody * solidBody;
    }
    if (hit) {
      Skin k = skin(material, at, n, s, across);
      float over = limb ? reaches(row, at, vec3(0, 0, 1), 1.0, nb, nl, false, shades) : 1.0;
      float side = limb ? reaches(row, at, toKey, uSpread, nb, nl, false, shades) : 1.0;
      float up = 0.5 + 0.5 * k.n.z;
      float near = mix(0.72, 1.0, smoothstep(0.0, 0.09, at.z));                       // close to the surface less of the sky is seen
      float wrap = clamp((dot(k.n, toKey) + 0.25) / 1.25, 0.0, 1.0);
      vec3 lit = uLight * ((1.0 - uKeyShare) * up * near * over + uKeyShare * wrap / ((keyOn + 0.25) / 1.25) * side);
      lit += around * (1.0 - up) * 0.9;                                               // from the surface itself
      vec3 deep = max(mix(vec3(dot(k.colour, vec3(0.2126, 0.7152, 0.0722))), k.colour, uRich), vec3(0.001));
      vec3 c = deep * lit;
      // the shine: the room or the sky, mirrored
      vec3 mirror = reflect(rd, k.n);
      float edge = pow(1.0 - clamp(dot(k.n, toEye), 0.0, 1.0), 5.0);
      float f = k.shine + (1.0 - k.shine) * edge * (k.gloss > 20.0 ? 0.45 : 0.08);
      float sky = smoothstep(-0.25, 0.75, mirror.z);
      vec3 world = mirror.x * uE1 + mirror.y * uE2 + mirror.z * uN;                    // not turned back by the heading: near enough
      vec3 seen = mix(around * 0.7, uLight * uRoom, sky);
      if (material > 6.5 && material < 9.5) f *= 0.9;                                  // a cockroach is waxy, not lacquered
      float lobe = k.gloss > 20.0 && !limb ? smoothstep(1.0 - 2.6 / k.gloss, 1.0 - 0.5 / k.gloss, dot(mirror, toKey)) * k.glint * mix(1.0, 0.12, smoothstep(0.25, 0.6, uSpread)) + pow(max(dot(mirror, toKey), 0.0), k.gloss * 0.4) * 0.9 : pow(max(dot(mirror, toKey), 0.0), max(k.gloss * 0.35, 1.0)) * min(k.gloss * 0.16, 2.2);
      c += f * near * (over * seen + side * uLight * lobe * uKeyShare * 2.0);
      if (sharp) { sum += c * solid; cover += solid; } else { wide += c * solid; spreadCover += solid; }
    } else if (hair > 0.0) {
      vec3 c = vec3(0.098, 0.050, 0.028) * uLight * 0.7;
      if (sharp) { sum += c * hair; cover += hair; } else { wide += c * hair; spreadCover += hair; }
    }
  }
  sum /= float(SHARP); cover /= float(SHARP); wide /= float(SAMPLES - SHARP); spreadCover /= float(SAMPLES - SHARP);
  float shade = mix(1.0, dim / max(dims, 1.0), uShadow * uForm) * (1.0 - blot);
  // A shadow goes no lower than the picture's own black. Where that was lighter than the place itself, the bound below holds.
  vec3 under = toLinear(photo) * shade;
  under = mix(under, max(under, vec3(uBlack)), 0.8 * step(shade, 0.999));
  vec3 floorOf = around * uVeil + uBlack * 0.5;
  vec3 c = toScreen(under * (1.0 - cover) + sum * (1.0 - uVeil) + cover * floorOf);
  // the light of the sharp picture with the colour of the smeared one
  vec3 colour = mix(sum, wide, 0.75);
  float part = mix(cover, spreadCover, 0.75);
  vec3 soft = toScreen(under * (1.0 - part) + colour * (1.0 - uVeil) + part * floorOf);
  const vec3 LUMA = vec3(0.299, 0.587, 0.114);
  if (part > 0.0) {
    float y = dot(c, LUMA), z = max(dot(soft, LUMA), 1e-3);
    vec3 tint = soft - z;                                   // a colour difference, made smaller where the light is lower
    c = y + tint * min(1.0, pow(y / z, 0.8));
  }
  // The smeared colour reaches past the insect. Out there a saturated surface would lose its hue, and one of its channels grow
  // lighter: nothing is lighter than it was but by what the insect itself covers.
  vec3 own = cover > 0.0 ? toScreen(sum / cover * (1.0 - uVeil) + floorOf) : photo;
  c = min(c, photo + max(own - photo, 0.0) * min(4.0 * cover, 1.0));
  // the photograph's own grain, as wide as its softness makes it, where its own is covered
  float g = noise(px / uGrainWide, uSeed + 20.0) + noise(px / uGrainWide + 7.3, uSeed + 21.0) - 1.0;
  c += cover * uGrain * 2.6 * g;
  frag = vec4(mix(photo, c, uShare), 1.0);
}`;

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() { outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0); }`;

/** The three directions of a surface that leans `slant` degrees from facing the viewer, toward `toward` degrees (90 is up: a
 *  floor), seen by a camera that has since turned the scene by `turn` radians, clockwise on the screen. */
export function surface(slant, toward = 90, turn = 0) {
  const s = slant * Math.PI / 180, t = toward * Math.PI / 180;
  const n = [Math.sin(s) * Math.cos(t), Math.sin(s) * Math.sin(t), Math.cos(s)];
  const e1 = unit(cross([0, 1, 0], n));
  const all = { e1, e2: cross(n, e1), n };
  if (turn === 0) return all;
  const c = Math.cos(turn), d = Math.sin(turn);
  for (const key of ['e1', 'e2', 'n']) { const [x, y, z] = all[key]; all[key] = [c * x + d * y, -d * x + c * y, z]; }
  return all;
}

/** How much of its limbs' shadow an insect `pixels` large (of 720) has: a limb under 0.9 of a pixel in its half width, in the mean,
 *  is drawn the fainter for it, and its shadow must be fainter still, or the shadow is read as a leg. The trial's large ones have all. */
export function thinOf(kind, pixels) {
  const r = ANIMALS[kind].radii;
  return Math.min(1, (r.reduce((a, b) => a + b) / r.length) * pixels / 0.9) ** 1.5;
}

/** The mark an insect comes from, in its own sizes: half its width, half its length, its middle along the body. */
const BLOTS = { spider: [0.055, 0.08, -0.06], beetle: [0.085, 0.14, -0.05], roach: [0.08, 0.16, -0.02] };

/**
 * Draws one insect at time `t` over `source` into `target`, which must hold the same picture: only the pixels it touches or
 * shades are written. `o` is the trial's: { kind, x, y, size (pixels), slant, toward, heading, seed, options } and what it set by
 * hand (keyShare, spread, soft, smear, grain, veil, room, rich, level); or, for a stay, `runs` and a look { form, mark, share }.
 */
function drawOne(gpu, program, light, source, target, o, t) {
  const { gl } = gpu;
  const W = source.width, H = source.height, short = Math.min(W, H), px = short / 720;
  const runs = o.runs ?? runsOf(o.kind, o.seed, { x: 0, y: 0, a: (o.heading ?? 0) * Math.PI / 180 }, t + 1, o.options ?? {});
  const poses = Array.from({ length: MOMENTS }, (_, i) => poseAt(o.kind, runs, t + ((i + 0.5) / MOMENTS - 0.5) * SHUTTER, o.seed));
  const p = poses[MOMENTS >> 1].place;
  const texels = pack(poses, p);
  let moves = 0;
  for (let i = 0; i < ROW * 4; i++) moves = Math.max(moves, Math.abs(texels[i] - texels[i + ROW * 4 * (MOMENTS - 1)]));
  const s = surface(o.slant, o.toward, o.turn ?? 0);
  const x = o.x + (p.x * s.e1[0] + p.y * s.e2[0]) * o.size, y = o.y - (p.x * s.e1[1] + p.y * s.e2[1]) * o.size;
  const { form = 1, mark = 0, share = 1 } = o;
  // A thing that is still half a mark is softer than the picture round it.
  const soft = Math.max(o.soft ?? 1, 0.6) * Math.max(px, 0.4) + (1 - form) * 0.02 * o.size, smear = Math.max((o.smear ?? 2.4) * px, soft);
  const around = Math.ceil((texels[6] + 0.12) * o.size + 3 * smear + 1);
  const box = [clamp(Math.floor(x - around), 0, W), clamp(Math.floor(y - around), 0, H), clamp(Math.ceil(x + around), 0, W), clamp(Math.ceil(y + around), 0, H)];
  if (box[2] <= box[0] || box[3] <= box[1]) return { x, y, drawn: false };

  const shape = gpu.acquire(ROW, MOMENTS, 'rgba32f');
  gl.bindTexture(gl.TEXTURE_2D, shape.handle);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ROW, MOMENTS, gl.RGBA, gl.FLOAT, texels);
  const coarse = gpu.acquire(light.cw, light.ch, 'rgba16f');
  gl.bindTexture(gl.TEXTURE_2D, coarse.handle);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, light.cw, light.ch, gl.RGBA, gl.FLOAT, light.grid);

  // the light: from above and toward the viewer, drawn to the brighter side of the picture round the insect
  const side = sideOf(light, x, y, W, H, 0.12 * short);
  let l = unit([side.x * 3.2, 0.42 + side.y * 2.2, 0.62]);
  const off = dot(l, s.n);
  if (off < 0.35) l = unit(add(l, s.n, 0.35 - off + 0.1));
  const mean = Math.max(light.bright.reduce((a, b) => a + b) / 3, 1e-6);
  const level = 1.12 * clamp((at(light, x, y, W, H) / (0.35 * mean)) ** 0.25, 0.6, 1.12) * (o.level ?? 1);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(box[0], box[1], box[2] - box[0], box[3] - box[1]);
  try {
    gpu.pass({
      program,
      inputs: { uPhoto: source, uShape: shape, uCoarse: coarse },
      uniforms: {
        uSize: [W, H], uAt: [x, y], uScale: o.size, uE1: s.e1, uE2: s.e2, uN: s.n, uKey: l, uLight: light.bright.map((c) => mix(mean, c, 0.7) * level),
        uKeyShare: o.keyShare ?? 0.5, uSpread: o.spread ?? 0.2, uSoft: soft, uSmear: smear, uGrain: o.grain ?? 0.0025, uThin: thinOf(o.kind, o.size / px), uSofter: (1.2 * Math.max(soft - Math.max(px, 0.4), 0)) / o.size, uGrainWide: Math.max(1.5 * px, 1), uBlack: light.black,
        // A small number: a seed is too large for the shader's floats, and the grain would stand still.
        uVeil: o.veil ?? 0.02, uSeed: grainHash(Math.floor(t * 30 + 1e-6), 0, 70, o.seed, K) % 997, uShadow: o.shadow ?? 1, uMoves: moves * o.size > 0.25 ? 1 : 0, uRoom: o.room ?? 0.42,
        uRich: o.rich ?? clamp(0.55 + 1.1 * light.rich, 0.6, 1.35), uForm: form, uMark: 0.6 * mark, uShare: share, uBlot: BLOTS[o.kind],
      },
      target,
    });
  } finally {
    gl.disable(gl.SCISSOR_TEST);
    gpu.release(shape);
    gpu.release(coarse);
  }
  return { x, y, drawn: true, around, running: poses[MOMENTS >> 1].running };
}

const programsOf = (gpu) => ({ insect: gpu.program('insects/draw', SHADER), copy: gpu.program('insects/copy', COPY) });

/** Draws a list of insects, the trial's or a frame's own, over `input` into `output` at time `t` (each one's `at` where it has
 *  one). Returns what `drawOne` says of each. */
export function draw(gpu, input, output, list, t = 0, light = lightOf(gpu)(input, input.width, input.height)) {
  const { insect, copy } = programsOf(gpu);
  gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
  const done = [];
  for (const o of list) {
    // One that may lie over another is drawn over a copy of the picture so far.
    const over = done.some((d) => d.drawn && Math.hypot(d.x - o.x, d.y - o.y) < d.around + 3 * o.size);
    const under = over ? gpu.acquire(output.width, output.height, output.format) : input;
    if (over) gpu.pass({ program: copy, inputs: { uImage: output }, target: under });
    done.push(drawOne(gpu, insect, light, under, output, o, o.at ?? t));
    if (over) gpu.release(under);
  }
  return done;
}

/** Where each foot of a stay is on the screen at a time, for the tests: [{ x, y, up }], `up` true in a step. */
export function feetOf(o, t) {
  const pose = poseAt(o.kind, o.runs, t, o.seed), s = surface(o.slant, o.toward, o.turn ?? 0);
  const { x, y, a } = pose.place, c = Math.cos(a), d = Math.sin(a);
  const legs = 2 * ANIMALS[o.kind].feet.length, lift = ANIMALS[o.kind].radii[5];
  return Array.from({ length: legs }, (_, i) => {
    const f = pose.limbs[3 * i + 2][2];
    const u = x + c * f[0] - d * f[1], v = y + d * f[0] + c * f[1];
    return { x: o.x + (u * s.e1[0] + v * s.e2[0]) * o.size, y: o.y - (u * s.e1[1] + v * s.e2[1]) * o.size, up: f[2] > lift + 1e-9 };
  });
}

/** For the tests and the sheets: the insects of the last frame drawn, in pixels, and the ground if it was read for it. */
export const seen = { drawn: [], ground: null };

export default {
  name: 'insects',
  // WB-52: it takes the session's one follow (lib/render.js), as `info.moved`.
  follows: true,
  prototype,
  index: null, // the Effect Index entry's address, or null for a plain name (WB-45)
  title: 'Insects',
  summary:
    'A spider, a beetle or a cockroach that is not there, solid and in the picture\'s own light, on a wall or a floor. A small dark mark turns out to have legs; it sits for seconds, runs a short way, sits again, and is a mark again, or gone. At most one at a time in the lower half of `amount`, up to three at 1. It stands only on calm surfaces that show it, never on a sky, and keeps its place when the camera moves. Drawn by the page\'s own code; every figure is guessed.',
  flicker: false,
  built_to: 'what people tell of spiders and insects that are not there, as counted in docs/research/things-that-are-not-there.md',
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How many insects there are and how solid: at most one at a time up to 0.5, about half the time there, and up to three at 1. 0 draws nothing.', strength: true },
    { name: 'size', low: 0.02, high: 0.2, default: 0.09, does: 'The size the kinds are measured by, a part of the frame\'s shorter side. A spider is 1.2 to 1.8 times it across, and a beetle or a cockroach 0.8 to 1.1 times it long; where there is no room for that, a smaller one, a spider never under it.', steady: true },
  ],
  create(gpu, { seed = 0 } = {}) {
    const programs = programsOf(gpu);
    const light = lightOf(gpu);
    const ground = groundOf(gpu);
    const schedule = new Schedule(seed);
    const places = new Map(); // a stay's stream and number -> { e, place, at }, the place null where there is none, `at` the follow's answer then
    let shuts = []; // the times of the frames seen with the view shut by a blink
    let ends = []; // the times of the frames on which the clip was seen to cut to another picture
    let cuts = null; // how many cuts the run had had at the last frame
    let looking = null; // the look for a place under way: { steps, at, due, taken }, `at` the follow's answer of the frame it is of
    let warm = false;
    const drop = () => {
      looking?.steps.return();
      looking = null;
    };

    /** The insects' shader run once on a few pixels nobody sees, on a clip's first frame, for the kinds of picture it reads and
     *  draws into: a browser makes a shader ready again for each, and that would hold up the first insect. */
    const warmUp = (input) => {
      warm = true;
      const list = [{ kind: 'spider', x: 4, y: 4, size: 4, slant: 0, seed: 1, runs: [never(0, { x: 0, y: 0, a: 0 })] }];
      const blank = { cw: 2, ch: 2, grid: new Float32Array(16), lums: [0, 0, 0, 0], bright: [1, 1, 1], rich: 0, black: 0 };
      const to = gpu.acquire(8, 8, 'rgba32f');
      for (const format of new Set([input.format, 'rgba32f'])) {
        const from = gpu.create(8, 8, format);
        draw(gpu, from, to, list, 0, blank);
        gpu.release(from);
      }
      gpu.release(to);
    };

    const see = (info) => {
      if (info?.repeat === false && !(info.shut < SHUT) && info.shut !== undefined && shuts.at(-1) !== info.seconds) shuts = [...shuts.slice(-63), info.seconds];
      // A place found in one shot is no place in the next: each is let go, and every stay under way is over.
      const now = info?.moved?.cuts ?? 0;
      if (cuts !== null && now > cuts) {
        ends = [...ends.slice(-63), info.seconds];
        places.clear();
        drop();
      }
      cuts = now;
    };

    return {
      /** For a frame where the effect is off: a blink is still seen, and the shader made ready. */
      observe({ input, info }) {
        see(info);
        if (!warm && info?.repeat === false) warmUp(input);
      },
      apply({ input, source, output, values, info, width, height }) {
        see(info);
        // Places are found on the frame as it came in, so that neither the slider nor the second it is found at moves them.
        const from = source ?? input;
        if (!warm && info?.repeat === false) warmUp(input);
        const seconds = info?.repeat === undefined ? STILL_AT : info.seconds;
        const moved = movedOf(info);
        seen.drawn = [];
        seen.ground = null;
        for (const [key, kept] of places) if (kept.e.end < seconds - 1 || kept.e.start > seconds + 1) places.delete(key);
        let map = null;
        /** The ground: that of the look under way, brought to its end, or of this frame. */
        const groundNow = () => {
          if (!map) {
            looking ??= { steps: ground(from, width, height, input), at: moved, due: seconds };
            let step;
            do step = looking.steps.next(); while (!step.done);
            seen.ground = step.value;
            map = { ground: step.value, at: looking.at };
            looking = null;
          }
          return map;
        };
        /** A stay's place, found on this frame if it has none. Those there before it come first: it keeps clear of them. */
        const placeOf = (e) => {
          const key = `${e.s} ${e.n}`;
          if (!places.has(key)) {
            const others = schedule.at(e.start).filter((o) => o !== e && (o.start < e.start || (o.start === e.start && o.s < e.s))).map(placeOf);
            const { ground: found, at } = groundNow();
            const clear = others.filter((kept) => kept.place).map((kept) => ({ size: kept.place.size * carried(kept.at, at).zoom, path: kept.place.path.map((p) => carry(kept.at, at, p, width, height)) }));
            places.set(key, { e, place: placeFor(e, found, width, height, (values.size ?? 0.09) * Math.min(width, height), clear), at });
          }
          return places.get(key);
        };
        // A look whose stay has come and gone, or from which the clip was taken elsewhere, is of no use.
        if (looking && !(looking.due > seconds - 0.1 && looking.due <= seconds + AHEAD)) drop();
        // On a clip's new frames the next stay's place is looked for before it begins, a step a frame.
        if (info?.repeat === false) {
          const wants = schedule.until(seconds + AHEAD).filter((e) => e.start > seconds && values.amount > e.least && !places.has(`${e.s} ${e.n}`));
          if (wants.length) {
            looking ??= { steps: ground(from, width, height, input), at: moved, due: wants[0].start };
            looking.taken = (looking.taken ?? 0) + 1;
            if (looking.taken <= STEPS) looking.steps.next();
            else for (const e of wants) placeOf(e);
          }
        }
        const list = [];
        for (const e of schedule.at(seconds)) {
          const solid = shareOf(e, values.amount);
          if (!(solid > 0)) continue;
          const t = seconds - e.start;
          const between = (from, to) => shuts.some((s) => s >= from && s <= to && s <= seconds);
          if (between(e.end - BLINKS_OFF, e.end) || ends.some((s) => s > e.start && s <= seconds)) continue;
          const { place, at: then } = placeOf(e);
          if (!place) continue;
          const { form, mark, share } = lookOf(e, place.course, t, between(e.start, e.start + MARK + e.hold + FORMS));
          if (!(share > 0) || !(form > 0 || mark > 0)) continue;
          const since = carried(then, moved);
          const o = { kind: e.kind, seed: e.seed, slant: place.slant, toward: place.toward, grain: place.grain, soft: place.soft, smear: place.smear, runs: place.course.runs, at: t, form, mark, share: share * solid, ...carry(then, moved, place, width, height), size: place.size * since.zoom, turn: since.turn };
          list.push(o);
          seen.drawn.push({ ...o, s: e.s, n: e.n, solid, start: e.start, end: e.end, leaves: place.course.leaves, path: place.path });
        }
        if (!list.length) {
          gpu.pass({ program: programs.copy, inputs: { uImage: input }, target: output });
          return;
        }
        draw(gpu, input, output, list, 0, light(input, width, height)).forEach((d, i) => Object.assign(seen.drawn[i], { atX: d.x, atY: d.y, running: d.running ?? 0, onScreen: d.drawn }));
      },
      dispose() {
        drop();
      },
    };
  },
};
