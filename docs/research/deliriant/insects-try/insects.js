// A trial: a house spider, a ground beetle and a cockroach drawn on a photograph.
//
// The script works out where the insect is, its body's parts and its legs, in the insect's own frame (x to its right, y ahead,
// z off the surface; the spider's leg span or the beetle's body length is 1), and packs them into one small float texture, a
// row for each moment the shutter is open. The shader sends a ray for each of SAMPLES points round a pixel, finds the body
// (round cones, squashed) and the limbs (tapered capsules) exactly, shades what it hits by the photograph's own light, and
// darkens the photograph where the insect stands between it and that light. Nothing here keeps state: a time gives a picture.

export const KINDS = { spider: 0, beetle: 1, roach: 2 };
const ROW = 160;                    // texels in a row of the shape texture
export const MOMENTS = 8;           // moments of the open shutter

// ---------------------------------------------------------------- small mathematics
const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const rnd = (...n) => { let h = 2166136261; for (const v of n) { h ^= Math.floor(v * 1024) | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); h ^= h >>> 15; } return (h >>> 0) / 4294967296; };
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
/** The runs of an insect up to `until` seconds: each `{ t0, t1, from, to, path }`, `from` and `to` being { x, y, a }. */
export function runsOf(name, seed, start, until, options = {}) {
  const k = ANIMALS[name];
  const runs = [];
  let at = { ...start };
  let t = options.first ?? mix(1.5, 4, rnd(seed, 1));
  for (let n = 0; t < until + 2 && n < 200; n++) {
    const lasts = options.lasts ?? mix(...k.run, rnd(seed, n, 2));
    const speed = options.speed ?? mix(...k.speed, rnd(seed, n, 3));
    let best = null;
    // of eight turns, the one that ends nearest home
    for (let c = 0; c < 8; c++) {
      const turn = options.turn ?? (rnd(seed, n, c, 4) < 0.5 ? -1 : 1) * mix(...k.turn, rnd(seed, n, c, 5)) * Math.PI / 180;
      const run = track(name, at, lasts, speed, turn);
      const far = Math.hypot(run.to.x - (options.home?.x ?? start.x), run.to.y - (options.home?.y ?? start.y));
      if (!best || far < best.far) best = { ...run, far };
      if (options.turn != null) break;
    }
    runs.push({ n, t0: t, t1: t + lasts, from: at, to: best.to, path: best.path, turn: best.turn, speed });
    at = best.to;
    t += lasts + (options.still ?? mix(2.5, 7, rnd(seed, n, 6)));
  }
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

// ---------------------------------------------------------------- the photograph's light
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const COARSE = [32, 18];
/** The photograph as 32 by 18 blocks of linear light, and its levels. */
export function lightOf(bytes, width, height) {
  const table = Float32Array.from({ length: 256 }, (_, i) => lin(i / 255));
  const [cw, ch] = COARSE;
  const grid = new Float32Array(cw * ch * 4);
  const count = new Float32Array(cw * ch);
  const all = [];
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const i = (y * width + x) * 4, g = Math.floor((y * ch) / height) * cw + Math.floor((x * cw) / width);
      const r = table[bytes[i]], gg = table[bytes[i + 1]], b = table[bytes[i + 2]];
      grid[g * 4] += r; grid[g * 4 + 1] += gg; grid[g * 4 + 2] += b; count[g] += 1;
      if (((x + y) & 6) === 0) all.push(0.2126 * r + 0.7152 * gg + 0.0722 * b);
    }
  }
  for (let g = 0; g < cw * ch; g++) { for (let c = 0; c < 3; c++) grid[g * 4 + c] /= count[g]; grid[g * 4 + 3] = 1; }
  all.sort((a, b) => a - b);
  const lums = Array.from({ length: cw * ch }, (_, g) => 0.2126 * grid[g * 4] + 0.7152 * grid[g * 4 + 1] + 0.0722 * grid[g * 4 + 2]);
  const order = lums.map((l, g) => [l, g]).sort((a, b) => b[0] - a[0]).slice(0, Math.round(cw * ch * 0.08));
  const bright = [0, 1, 2].map((c) => order.reduce((s, [, g]) => s + grid[g * 4 + c], 0) / order.length);
  let rich = 0;
  for (let g = 0; g < cw * ch; g++) { const c = [grid[g * 4], grid[g * 4 + 1], grid[g * 4 + 2]], top = Math.max(...c); rich += (top - Math.min(...c)) / Math.max(top, 1e-4) / (cw * ch); }
  return { grid, lums, bright, rich, black: all[Math.floor(all.length * 0.005)] };
}
const at = (light, x, y, W, H) => {
  const [cw, ch] = COARSE;
  const fx = clamp((x / W) * cw - 0.5, 0, cw - 1.001), fy = clamp((y / H) * ch - 0.5, 0, ch - 1.001);
  const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, L = light.lums;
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
export const SHADER = /* glsl */ `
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
uniform float uSeed;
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
float reaches(float row, vec3 p, vec3 l, float spread, int nb, int nl, bool limbs) {
  float open = 1.0;
  float body = 0.0;
  for (int i = 0; i < nb; i++) {
    vec4 a = cell(row, 2 + 4 * i), b = cell(row, 3 + 4 * i), c = cell(row, 4 + 4 * i);
    vec3 inv = vec3(1.0 / c.x, 1.0, 1.0 / c.y), rd = l * inv;
    float k = length(rd);
    vec3 q = passes(p * inv, rd / k, a.xyz * inv, b.xyz * inv);
    if (q.y <= 0.0) continue;
    body = max(body, hides(q.x, mix(a.w, b.w, q.z), max(q.y * spread, 0.006)));
  }
  open *= 1.0 - body;
  if (!limbs) return open;
  float was = -1.0, most = 0.0;
  for (int i = 0; i < nl; i++) {
    int at = 2 + 4 * nb + 3 * i;
    vec4 a = cell(row, at), b = cell(row, at + 1), c = cell(row, at + 2);
    if (c.w != was) { open *= 1.0 - most; most = 0.0; was = c.w; }
    vec3 q = passes(p, l, a.xyz, b.xyz);
    most = max(most, hides(q.x, mix(a.w, b.w, q.z), max(q.y * spread, 0.011)));
  }
  return open * (1.0 - most);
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
  if (dot(rel, rel) > reach * reach) { frag = vec4(photo, 1.0); return; }

  float det = uE1.x * uE2.y - uE1.y * uE2.x;
  vec3 view = vec3(uE1.z, uE2.z, uN.z);                   // toward the viewer, in the surface's frame
  vec3 key = vec3(dot(uKey, uE1), dot(uKey, uE2), dot(uKey, uN));
  vec3 around = texture(uCoarse, px / uSize).rgb;
  int nb = int(cell(0.0, 1).x), nl = int(cell(0.0, 1).y);
  float keyOn = max(key.z, 0.15);

  // The limbs that can touch this pixel, a bit each: the samples try only those. The first and the last moment are looked at,
  // and what a limb does between them is allowed for by how far its ends go.
  uvec2 close = uvec2(0u);
  {
    float last = uMoves > 0.5 ? float(MOMENTS - 1) : 0.0;
    vec4 p0 = cell(0.0, 0), p1 = cell(last, 0);
    vec2 g = vec2(rel.x * uE2.y - rel.y * uE2.x, rel.y * uE1.x - rel.x * uE1.y) / (det * uScale);
    mat2 o0 = mat2(p0.z, -p0.w, p0.w, p0.z), o1 = mat2(p1.z, -p1.w, p1.w, p1.z);
    vec3 e0 = vec3(o0 * view.xy, view.z), e1 = vec3(o1 * view.xy, view.z), g0 = vec3(o0 * (g - p0.xy), 0.0), g1 = vec3(o1 * (g - p1.xy), 0.0);
    float went = length(p1.xy - p0.xy) + length(p1.zw - p0.zw) * 0.6, room = 3.0 * uSmear / uScale;
    for (int j = 0; j < nl; j++) {
      int at = 2 + 4 * nb + 3 * j;
      vec4 a = cell(0.0, at), b = cell(0.0, at + 1), a1 = cell(last, at), b1 = cell(last, at + 1);
      float d = min(passes(g0 + e0, -e0, a.xyz, b.xyz).x, passes(g1 + e1, -e1, a1.xyz, b1.xyz).x);
      float sweep = went + max(length(a1.xyz - a.xyz), length(b1.xyz - b.xyz));
      if (d < room + sweep + 2.6 * max(max(a.w, b.w), 0.55 / uScale)) { if (j < 32) close.x |= 1u << uint(j); else close.y |= 1u << uint(j - 32); }
    }
  }
  int SHARP = uMoves > 0.5 ? RUNNING : STILL, SAMPLES = SHARP + SMEARED;
  vec3 sum = vec3(0), wide = vec3(0);
  float cover = 0.0, spreadCover = 0.0, dim = 0.0, dims = 0.0;
  for (int i = 0; i < SAMPLES; i++) {
    bool sharp = i < SHARP;
    float r = sharp ? uSoft * sqrt(-2.0 * log(1.0 - (float(i) + 0.5) / float(SHARP))) : uSmear * sqrt(-2.0 * log(1.0 - (float(i - SHARP) + 0.5) / float(SAMPLES - SHARP)));
    float turn = float(i) * 2.39996;
    vec2 q = (rel + r * vec2(cos(turn), sin(turn))) / uScale;
    // each sample at its own moment, and each pixel's moments a little apart, so that a swinging leg smears and shows no copies
    float row = uMoves < 0.5 ? 0.0 : fract((float((i * 7) % SHARP) + float(SHARP) * hash(vec3(px, uSeed))) / float(SHARP)) * float(MOMENTS - 1);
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
    for (int j = 0; j < nb; j++) {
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
      float real = mix(a.w, b.w, w.z), rad = max(real, 0.55 / uScale), part = real / rad;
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
      float dome = reaches(row, ground, vec3(0, 0, 1), 1.15, nb, nl, true);
      float side = reaches(row, ground, toKey, uSpread, nb, nl, true);
      dim += mix(dome, side, uKeyShare); dims += 1.0;
    }
    if (hit) {
      Skin k = skin(material, at, n, s, across);
      float over = limb ? reaches(row, at, vec3(0, 0, 1), 1.0, nb, nl, false) : 1.0;
      float side = limb ? reaches(row, at, toKey, uSpread, nb, nl, false) : 1.0;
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
  float shade = mix(1.0, dim / max(dims, 1.0), uShadow);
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
  // the photograph's own grain, as wide as its softness makes it, where its own is covered
  float g = noise(px / 1.5, uSeed + 20.0) + noise(px / 1.5 + 7.3, uSeed + 21.0) - 1.0;
  c += cover * uGrain * 2.6 * g;
  frag = vec4(c, 1.0);
}`;

/** The three directions of a surface that leans `slant` degrees from facing the viewer, toward `toward` degrees (90 is up: a floor). */
export function surface(slant, toward = 90) {
  const s = slant * Math.PI / 180, t = toward * Math.PI / 180;
  const n = [Math.sin(s) * Math.cos(t), Math.sin(s) * Math.sin(t), Math.cos(s)];
  const e1 = unit(cross([0, 1, 0], n));
  return { e1, e2: cross(n, e1), n };
}

/** Draws one insect at time `t` over `source` into `target`. `o`: { kind, x, y, size (pixels), slant, toward, heading, seed, run }. */
export function draw(gpu, light, source, target, o, t) {
  const { gl } = gpu;
  const W = source.width, H = source.height;
  const runs = o.runs ?? runsOf(o.kind, o.seed, { x: 0, y: 0, a: (o.heading ?? 0) * Math.PI / 180 }, t + 1, o.options ?? {});
  const shutter = o.shutter ?? 1 / 60;
  const poses = Array.from({ length: MOMENTS }, (_, i) => poseAt(o.kind, runs, t + ((i + 0.5) / MOMENTS - 0.5) * shutter, o.seed));
  const texels = pack(poses, poses[MOMENTS >> 1].place);
  let moves = 0;
  for (let i = 0; i < ROW * 4; i++) moves = Math.max(moves, Math.abs(texels[i] - texels[i + ROW * 4 * (MOMENTS - 1)]));
  const s = surface(o.slant, o.toward);
  const p = poses[MOMENTS >> 1].place;
  const x = o.x + (p.x * s.e1[0] + p.y * s.e2[0]) * o.size, y = o.y - (p.x * s.e1[1] + p.y * s.e2[1]) * o.size;

  const shape = gpu.acquire(ROW, MOMENTS, 'rgba32f');
  gl.bindTexture(gl.TEXTURE_2D, shape.handle);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ROW, MOMENTS, gl.RGBA, gl.FLOAT, texels);
  const coarse = gpu.acquire(...COARSE, 'rgba16f');
  gl.bindTexture(gl.TEXTURE_2D, coarse.handle);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ...COARSE, gl.RGBA, gl.FLOAT, light.grid);

  // the light: from above and toward the viewer, drawn to the brighter side of the picture round the insect
  const side = sideOf(light, x, y, W, H, 0.12 * H);
  let l = unit([side.x * 3.2, 0.42 + side.y * 2.2, 0.62]);
  const off = dot(l, s.n);
  if (off < 0.35) l = unit(add(l, s.n, 0.35 - off + 0.1));
  const mean = light.bright.reduce((a, b) => a + b) / 3;
  const here = at(light, x, y, W, H);
  const level = 1.12 * clamp((here / (0.35 * mean)) ** 0.25, 0.6, 1.12) * (o.level ?? 1);
  const colour = light.bright.map((c) => mix(mean, c, 0.7) * level);
  gpu.pass({
    program: gpu.program('insects-trial', SHADER),
    inputs: { uPhoto: source, uShape: shape, uCoarse: coarse },
    uniforms: {
      uSize: [W, H], uAt: [x, y], uScale: o.size, uE1: s.e1, uE2: s.e2, uN: s.n, uKey: l, uLight: colour,
      uKeyShare: o.keyShare ?? 0.5, uSpread: o.spread ?? 0.2, uSoft: o.soft ?? 1.0, uSmear: o.smear ?? 2.4, uGrain: o.grain ?? 0.0025, uBlack: light.black,
      uVeil: o.veil ?? 0.02, uSeed: o.seed + Math.floor(t * 30), uShadow: o.shadow ?? 1, uMoves: moves * o.size > 0.25 ? 1 : 0, uRoom: o.room ?? 0.42, uRich: o.rich ?? clamp(0.55 + 1.1 * light.rich, 0.6, 1.35),
    },
    target,
  });
  gpu.release(shape); gpu.release(coarse);
  return { rich: light.rich, x, y, key: l, light: colour, side, running: poses[MOMENTS >> 1].running };
}
