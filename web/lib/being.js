// FX-102: somebody at the top of `geometry`'s `space`: a being of the same matter as the place round it, the same left and right,
// larger than the frame, with eyes that open, look aside and then find the viewer.
//
// It is one distance field beside the place's own (lib/fractal-space.js), so it stands in the same light, haze and drawing.
// Its body is up to seven domes and their mirror images, joined softly. Round each dome run nested rings of beads and petals
// about an eye, and each bead holds rings and beads of its own. Its eyes are rows of beads about a pupil that goes in.
// Behind it feelers go out past the frame. A face is a table of domes, so one face becomes another by moving them.
//
// It is built to the being of the second Symmetric Vision replication as docs/REFERENCES.md tells it, and to no picture of it.
// Every figure is guessed, and nobody has rated it.

import { grainHash } from './hash.js';

/** The random draws of a being: which stays have one takes the first, its figure the second. By this one the first version, which
 *  a visitor meets first, has somebody in its second stay. */
export const BEING_STREAM = 4438;
/** How many domes a face has at most. The shader has as many uniforms. */
export const DOMES = 7;

const TAU = 2 * Math.PI;
const ease = (x) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};
const between = (a, b, x) => a.map((v, i) => v + (b[i] - v) * x);

/**
 * The faces. Each dome is where it stands (x, y, z towards the depth, its radius) and its eye (the eye's share of the radius, how
 * far open it is, its slant, how far the dome stands out). A dome at x 0 is in the middle, any other is one of a pair.
 */
export const FACES = {
  mask: [
    [[0.38, 0.12, -0.12, 0.46], [0.48, 0.36, -0.34, 0.6]],
    [[0, 0.66, 0.02, 0.36], [0.4, 0.5, 1.5708, 0.5]],
    [[0, -0.52, -0.05, 0.4], [0.42, 0.06, 0, 0.65]],
    [[0.66, -0.38, 0.12, 0.34], [0.32, 0.45, 0.5, 0.5]],
    [[0.78, 0.6, 0.2, 0.36], [0.4, 0.5, -0.6, 0.5]],
    [[0.34, 1.08, 0.25, 0.3], [0.35, 0.5, -1.2, 0.5]],
    [[0, 0.05, 0.2, 0.8], [0, 0, 0, 0.5]],
  ],
  pair: [
    [[0.56, 0.1, -0.12, 0.62], [0.52, 0.34, -0.36, 0.55]],
    [[0, 0.5, -0.05, 0.26], [0.4, 0.4, 1.5708, 0.6]],
    [[0, -0.28, -0.16, 0.24], [0.3, 0.03, 1.5708, 0.7]],
    [[0, -0.68, -0.02, 0.34], [0.5, 0.05, 0, 0.6]],
    [[1.05, 0.72, 0.2, 0.4], [0.4, 0.5, -0.6, 0.5]],
    [[0.5, 0.92, 0.2, 0.36], [0.35, 0.3, -1, 0.5]],
    [[0.95, -0.62, 0.2, 0.42], [0.35, 0.4, 0.6, 0.5]],
  ],
  one: [
    [[0, 0.05, -0.12, 0.8], [0.55, 0.42, 0, 0.55]],
    [[0, 0.95, 0.1, 0.34], [0.4, 0.5, 1.5708, 0.5]],
    [[0, -0.86, 0.1, 0.36], [0.4, 0.4, 1.5708, 0.6]],
    [[0.86, 0.1, 0.15, 0.36], [0.4, 0.5, 0, 0.5]],
    [[0.66, 0.72, 0.18, 0.34], [0.4, 0.5, -0.75, 0.5]],
    [[0.66, -0.62, 0.18, 0.34], [0.4, 0.5, 0.75, 0.5]],
    [[0.36, 0.95, 0.3, 0.2], [0, 0.5, 0, 0.5]],
  ],
  long: [
    [[0.3, 0.42, -0.1, 0.32], [0.52, 0.34, -0.6, 0.6]],
    [[0, 0.86, 0.02, 0.34], [0.4, 0.5, 1.5708, 0.5]],
    [[0, 0.02, -0.2, 0.26], [0.3, 0.05, 1.5708, 0.8]],
    [[0, -0.42, -0.16, 0.3], [0.45, 0.12, 0, 0.7]],
    [[0, -0.86, -0.05, 0.32], [0.4, 0.2, 0, 0.6]],
    [[0.62, 0.02, 0.1, 0.42], [0.3, 0.3, 0.9, 0.5]],
    [[0.62, -0.68, 0.15, 0.4], [0.35, 0.45, 0.6, 0.5]],
  ],
  many: [
    [[0.3, 0.02, -0.1, 0.36], [0.52, 0.36, -0.25, 0.6]],
    [[0, 0.52, -0.04, 0.34], [0.5, 0.5, 1.5708, 0.6]],
    [[0, -0.5, -0.04, 0.34], [0.5, 0.4, 1.5708, 0.6]],
    [[0.84, 0.3, 0.08, 0.38], [0.48, 0.5, -0.5, 0.55]],
    [[0.84, -0.36, 0.08, 0.38], [0.48, 0.5, 0.5, 0.55]],
    [[0.46, 0.86, 0.12, 0.36], [0.46, 0.5, -1.1, 0.55]],
    [[0.46, -0.88, 0.12, 0.36], [0.46, 0.5, 1.1, 0.55]],
  ],
};
const KINDS = Object.keys(FACES);
/** How long a face lasts before it has become the next, in seconds. The change takes its last 45 in a hundred. */
export const FACE_LASTS = 2.1;

/** The shortest stay anybody comes to, in seconds: in a shorter one they would be gone before they had looked at the viewer. */
export const LEAST_STAY = 2;

/**
 * The times of a stay that is on show for `length` seconds: how long the flight takes to come level and to leave it (`levels`), how
 * long the being takes to come (`comes`, after that) and to go (`goes`, as the flight leaves the level again).
 */
const timesOf = (length) => ({ levels: Math.min(1, 0.18 * length), comes: Math.min(1.7, 0.32 * length), goes: Math.min(1.5, 0.24 * length) });

/**
 * How far a place with somebody in it is flown straight and level, and is turned to be the same left and right, 0 to 1. It is 0 where
 * the stay is not on show and where `places` is 0, eases in and out inside the stay, and is whole from `places` 0.5 on, so that
 * neither the time nor the slider ever cuts from one flight to the other. A stay shorter than LEAST_STAY has none of it.
 */
export function levelOf({ into, length, places = 1 }) {
  if (length < LEAST_STAY) return 0;
  const { levels } = timesOf(length);
  return ease(into / levels) * ease((length - into) / levels) * ease(2 * places);
}

/** How far a being is out of the place, 0 (not there) to 1, `into` seconds into a stay that is on show for `length`. It comes only
 *  once the flight is level, and only over the upper half of `places`. */
export function presenceOf({ into, length, places = 1 }) {
  if (length < LEAST_STAY) return 0;
  const { levels, comes, goes } = timesOf(length);
  return ease(2 * places - 1) * Math.min(1, Math.max(0, Math.min((into - levels) / comes, (length - 0.05 - into) / goes)));
}

/** How large the eye of dome `i` may be, in the being's units, for no neighbour to stand before a part of it: a share of the way from
 *  its middle to the nearest of them. */
function roomFor(domes, i) {
  const [x, y, z, r] = domes[`uDome${i}`];
  const front = z - domes[`uLid${i}`][3] * r;
  let least = Infinity;
  for (let j = 0; j < DOMES; j++) {
    const [ox, oy, oz, or] = domes[`uDome${j}`];
    if (!(or > 0)) continue;
    for (const side of [1, -1]) {
      if (j === i && side > 0) continue;
      const radii = [1.06 * or, 0.9 * or, domes[`uLid${j}`][3] * or];
      const by = [x - side * ox, y - oy, front - oz];
      const a = Math.hypot(...by.map((v, k) => v / radii[k])), b = Math.hypot(...by.map((v, k) => v / radii[k] ** 2));
      // Its own other half is a neighbour by as much as the two have parted.
      least = Math.min(least, (a * (a - 1)) / Math.max(b, 1e-4) + (j === i ? 2 * (1 - ease(x / 0.25)) : 0));
    }
  }
  return 0.6 * Math.max(0, least);
}

/**
 * The being's uniforms `into` seconds into its stay. Before it comes and after it has gone every dome's radius is 0.
 * `aspect` is the frame's width over its height: in an upright frame the being is smaller and narrower, so that its eyes are in it.
 * A pure function of what it is given, so a frame is the same reached at once or after others.
 */
export function beingOf({ seed, number, into, length, places = 1, aspect = 16 / 9 }) {
  const p = presenceOf({ into, length, places });
  const u = (k, n = 0) => grainHash(number, k, n, seed, BEING_STREAM + 1) / 4294967296;
  const { levels, comes, goes } = timesOf(length);
  const since = into - levels;
  const going = (length - 0.05 - into) / goes < since / comes;
  // One face after another: each is held, then its domes move to where the next one has them.
  const turn = Math.max(0, since - 0.5 * comes) / FACE_LASTS;
  const n = Math.floor(turn);
  const first = Math.floor(u(1) * KINDS.length);
  const by = 1 + Math.floor(u(2) * (KINDS.length - 1));
  const faceAt = (i) => FACES[KINDS[(first + i * by) % KINDS.length]];
  const [now, next] = [faceAt(n), faceAt(n + 1)];
  const change = ease((turn - n - 0.55) / 0.45);
  const sway = (rate, k) => Math.sin(TAU * (((rate * into) % 1) + u(20 + k)));
  // The eyes open once it is there, look aside, find the viewer, and blink. Going, they shut first.
  const awake = ease((p - 0.3) / 0.35);
  const found = ease((since - 0.82 * comes) / 0.35) * (going ? ease((p - 0.2) / 0.5) : 1);
  const aside = [0.75 * (u(3) < 0.5 ? -1 : 1), 0.25 * (u(4) - 0.5)];
  const blinkAt = (i) => levels + comes + 0.95 + 2.3 * i + 0.9 * u(5, i);
  let blink = 0;
  for (let i = 0; blinkAt(i) < into + 0.2; i++) blink = Math.max(blink, 1 - Math.min(1, Math.abs(into - blinkAt(i)) / 0.16));
  // Its figure: how wide and how tall, how its eyes slant and how far they open, and which of its smaller domes it has not.
  const own = { wide: (0.88 + 0.3 * u(50)) * Math.min(1, 0.6 + 0.4 * aspect), tall: 0.86 + 0.3 * u(51), slant: 0.6 * u(52) - 0.25, open: 0.75 + 0.6 * u(53), without: 3 + Math.floor(5 * u(54)) };
  const domes = {};
  for (let i = 0; i < DOMES; i++) {
    const at = between(now[i][0], next[i][0], change);
    const lid = between(now[i][1], next[i][1], change);
    // How far it is one of a pair: a slant or a sway to the side comes in as a dome leaves the middle, and goes as it comes back.
    const pair = ease(at[0] / 0.25);
    // Each dome comes in its own turn, out of the depth behind, and swells.
    const s = i === own.without ? 0 : ease(1.5 * p - 0.5 * (i === 0 ? 0 : 0.25 + 0.75 * u(10 + i)));
    domes[`uDome${i}`] = [
      own.wide * at[0] * (0.55 + 0.45 * s) + pair * 0.03 * sway(0.23, i),
      own.tall * at[1] * (0.55 + 0.45 * s) + 0.035 * sway(0.19, 7 + i),
      at[2] + 0.5 * (1 - s),
      // The smaller ones draw in while they change places, so that they pass one another and not through.
      at[3] * s * (1 + 0.06 * sway(0.31, 14 + i)) * (i === 0 ? 1 : 1 - 0.35 * 4 * change * (1 - change)),
    ];
    // A smaller eye that goes far to its next place shuts on the way, since it passes behind its neighbours.
    const far = Math.min(1, Math.hypot(...[0, 1, 2].map((k) => next[i][0][k] - now[i][0][k])) / 0.3);
    const onTheWay = i === 0 ? 0 : far * ease(7 * change * (1 - change));
    const shut = i === 0 ? blink : Math.max(0, 1 - Math.min(1, Math.abs(into - blinkAt(2) + 0.6 * u(30 + i)) / 0.2));
    domes[`uLid${i}`] = [lid[0], Math.max(0.02, lid[1] * own.open * awake * (1 - shut) * (1 - onTheWay) * (1 + 0.12 * sway(0.4, 21 + i))), lid[2] + pair * ((i === 0 ? own.slant : 0) + 0.08 * sway(0.17, 28 + i)), lid[3]];
  }
  // An eye beside a neighbour is as small as it must be to be seen whole, and shuts where that leaves it next to nothing.
  for (let i = 1; i < DOMES; i++) {
    const lid = domes[`uLid${i}`], wanted = lid[0] * domes[`uDome${i}`][3];
    if (!(wanted > 0)) continue;
    const share = Math.min(1, roomFor(domes, i) / wanted);
    lid[0] *= Math.max(0.25, share);
    lid[1] = Math.max(0.02, lid[1] * ease((share - 0.25) / 0.25));
  }
  return {
    ...domes,
    // It comes nearer as it comes out. The last figure is its size.
    uBeingAt: [0, -0.05 + 0.05 * sway(0.11, 41), 1.7 + 1.1 * (1 - ease(p)) + 0.08 * sway(0.13, 40), 1.55 * Math.min(1, 0.25 + 0.75 * aspect)],
    uGaze: [aside[0] * (1 - found) + 0.03 * sway(0.35, 42), aside[1] * (1 - found) + 0.03 * sway(0.27, 43), 0.16 + 0.07 * found + 0.03 * sway(0.29, 44)],
    uWell: -0.5 * into,
    // The feelers are out by the time it opens its eyes.
    uArms: [0.6 + (1.3 + 1.2 * u(58)) * ease((p - 0.05) / 0.5), 6 + Math.floor(6 * u(6)), TAU * 0.21 * into + TAU * u(7), 0.6 + 0.6 * u(8)],
    uBeads: [0.055 + 0.06 * u(9), 0.34 + 0.2 * u(55), 0.06 + 0.14 * u(56), 0.8 + 1.4 * u(57)],
    uRoom: [ease(1.4 * p), 1.5],
  };
}

/** The being as a distance field: `beingAt` in its own measure, and what `paintedBy` paints it by. */
export const BEING_FIELD = `
uniform float uWell;       // how many rings have gone in at the pupil, below 0
uniform vec3 uGaze;        // the way its eyes look beside the viewer (tangent), and the pupil's size
uniform vec4 uArms;        // the feelers: how far they reach, how many a half has, where the wave is, how far they bend
uniform vec4 uBeads;       // the innermost ring's width, the rings' depth as a share of it, how fast they widen, the beads' length
uniform vec4 uDome0, uDome1, uDome2, uDome3, uDome4, uDome5, uDome6; // x, y, z, radius
uniform vec4 uLid0, uLid1, uLid2, uLid3, uLid4, uLid5, uLid6;        // the eye's share of the radius, how far open, its slant, the dome's height
bool isEye;                // whether the nearest point is an eye's
vec3 eyeAt, eyeSees;       // the point on the eye, in its own radii, and the way to the viewer from its middle
vec4 mark;                 // what the skin is painted by: how near a groove (0 there), a bead's end, the ring's number, the square of how far from a bead's middle
vec4 fine;                 // the same of the small rings inside a bead
float fineSeen;            // how far those are wide enough to be seen, 0 where they are finer than a pixel
// That share for small rings wide across, at a point of the being: they melt before they could glitter.
float seenAt(vec3 q, float wide) { return 1.0 - smoothstep(0.22, 0.55, 1.6 * length(q + uBeingAt.xyz / uBeingAt.w) / (uSize.y * max(wide, 1e-5))); }

float ell(vec3 p, vec3 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.0) / max(b, 1e-4); }
float joined(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }

float domeAll, domeNear, domeNext; vec3 domeP; vec4 domeLid; vec4 domeAt; vec2 domeTilt;
void dome(vec3 s, vec4 at, vec4 lid) {
  if (at.w <= 0.0) return;
  vec3 p = s - at.xyz;
  float c = cos(lid.z), n = sin(lid.z);
  p.xy = mat2(c, n, -n, c) * p.xy;
  float d = ell(p, at.w * vec3(1.06, 0.9, lid.w));
  if (d < domeNear) { domeNext = domeNear; domeNear = d; domeP = p; domeLid = lid; domeAt = at; domeTilt = vec2(c, n); }
  else domeNext = min(domeNext, d);
  domeAll = joined(domeAll, d, 0.24);
}

float headAt(vec3 q, vec3 s) {
  if (length(q) > 2.4) return length(q) - 2.2;
  domeAll = 9.0; domeNear = 9.0; domeNext = 9.0;
  dome(s, uDome0, uLid0);
  dome(s, uDome1, uLid1);
  dome(s, uDome2, uLid2);
  dome(s, uDome3, uLid3);
  dome(s, uDome4, uLid4);
  dome(s, uDome5, uLid5);
  dome(s, uDome6, uLid6);
  float d = domeAll, R = domeAt.w;
  if (d > 0.15) return d - 0.08;
  // The eye's opening: two arcs that meet in corners.
  float e = domeLid.x * R, high = max(e * domeLid.y, 0.03 * e);
  // A dome with no eye has no opening: its rings are about its middle.
  float round = length(domeP.xy) - e, slit = 1.0, off = round;
  if (e > 0.0) {
    float arc = (e * e + high * high) / (2.0 * high);
    slit = length(vec2(domeP.x, abs(domeP.y) + arc - high)) - arc;
    off = mix(slit, round, smoothstep(0.0, 1.8 * e, max(round, 0.0) + 0.3 * max(slit, 0.0)));
  }
  // The rings about it, wider outward, in rows of three: a thin smooth cord, beads, and beads or petals.
  float wide = uBeads.x * R, grow = uBeads.z;
  float at = log(1.0 + max(off, 0.0) * grow / wide) / grow, k0 = floor(at / 2.3), in0 = at - 2.3 * k0;
  float kind = in0 < 0.3 ? 0.0 : in0 < 1.3 ? 1.0 : 2.0;
  float from0 = kind == 0.0 ? 0.0 : kind == 1.0 ? 0.3 : 1.3, long0 = kind == 0.0 ? 0.3 : 1.0;
  vec2 row = vec2((in0 - from0) / long0, 3.0 * k0 + kind);
  float mid = 2.3 * k0 + from0 + 0.5 * long0;
  float width = wide * long0 * exp(grow * mid);
  float middle = e + wide * (exp(grow * mid) - 1.0) / grow;
  float v = 2.0 * row.x - 1.0;
  bool petal = kind == 2.0 && mod(k0, 2.0) == 0.0;
  float turn = atan(domeP.y, domeP.x) / (2.0 * PI) + 0.5, rr = v * v, g = 0.0;
  fine = vec4(1.0, 1.0, 0.0, 0.5);
  if (kind > 0.0) {
    float beads = max(6.0, 2.0 * floor(PI * middle / (width * uBeads.w * (petal ? 0.62 : 1.0))));
    g = (fract(turn * beads) - 0.5) * 2.0;
    // A petal narrows outward.
    float w = petal ? 1.05 - 0.45 * row.x : 1.0;
    rr = v * v + g * g / (w * w);
    // Each bead holds rings of its own, and beads in them.
    float r = sqrt(rr) * 3.0, k = floor(r), f = abs(2.0 * fract(r) - 1.0), t = atan(g, v) / (2.0 * PI) + 0.5;
    float h = k > 0.5 ? abs(2.0 * fract(t * 8.0 * k) - 1.0) : 0.0;
    fine = vec4(1.0 - f, 1.0 - h, k, k > 0.5 ? f * f + h * h : rr * 9.0);
  }
  fineSeen = seenAt(q, width / 6.0);
  float up = sqrt(max(1.0 - rr, 0.0)), seam = smoothstep(0.0, 0.07, domeNext - domeNear);
  mark = vec4(min(1.0 - abs(v), seam), 1.0 - abs(g), row.y, rr);
  float skin = d - uBeads.y * width * (up * seam - 0.6) - 0.12 * fineSeen * uBeads.y * width * sqrt(max(1.0 - fine.w, 0.0)) * up;
  // Into the opening.
  skin = -joined(-skin, slit + 0.05 * wide, 0.02);
  if (e > 0.0) {
    // The eye sits behind its opening as the viewer sees it, so that it looks out through the middle.
    float side = q.x < 0.0 ? -1.0 : 1.0;
    vec3 sees = -uBeingAt.xyz / uBeingAt.w - vec3(side * domeAt.x, domeAt.y, domeAt.z - domeLid.w * R);
    sees.x *= side;
    vec3 back = normalize(sees), set = normalize(mix(vec3(0.0, 0.0, -1.0), back, 0.45));
    vec3 m = s - domeAt.xyz - vec3(0.0, 0.0, -domeLid.w * R) + 1.14 * e * set;
    float ball = max(length(m) - 1.3 * e, slit - 0.02 * wide);
    if (ball < skin + 0.1 * e) {
      // Its own rows of beads, smaller towards the pupil: the same matter as the skin, laid about what it looks with.
      vec3 dir = normalize(m), look = normalize(back + vec3(side * uGaze.x, uGaze.y, 0.0));
      float a = acos(clamp(dot(dir, look), -1.0, 1.0));
      // While one great eye splits in two the rings about the two pupils run into one another, with no seam between them.
      float apart = domeAt.x / e, k2 = 0.7 * apart * (1.0 - smoothstep(0.5, 1.3, apart)) * (1.0 - smoothstep(0.5, 1.0, a));
      if (k2 > 0.0) {
        vec3 dir2 = normalize(m + vec3(2.0 * (domeAt.x - 1.14 * e * set.x), 0.0, 0.0)), look2 = normalize(back * vec3(-1.0, 1.0, 1.0) + vec3(side * uGaze.x, uGaze.y, 0.0));
        a = max(joined(a, acos(clamp(dot(dir2, look2), -1.0, 1.0)), k2), 0.0);
      }
      vec3 across = normalize(cross(look, vec3(0.0, 1.0, 0.0))), upward = cross(across, look);
      float about = atan(dot(dir, upward), dot(dir, across)) / (2.0 * PI);
      float at = log(max(a, 1e-3) / uGaze.z) / 0.19, k = floor(at), f = 2.0 * fract(at) - 1.0;
      float h = 2.0 * (fract(about * 30.0 + 0.5 * k) - 0.5), r2 = f * f + h * h;
      float bead = sqrt(max(1.0 - 0.9 * r2, 0.0)) * smoothstep(0.0, 1.0, at);
      ball -= 0.075 * a * 1.3 * e * (bead - 0.5) * step(0.0, at) * step(slit, 0.0);
      if (ball < skin) {
        isEye = true;
        eyeAt = vec3(a, about, at); eyeSees = dir; eyeSees.x *= side;
        float r = sqrt(r2) * 2.0, small = abs(2.0 * fract(r) - 1.0), t = atan(h, f) / (2.0 * PI) + 0.5, sm = r > 1.0 ? abs(2.0 * fract(t * 9.0) - 1.0) : 0.0;
        mark = vec4(1.0 - abs(f), 1.0 - abs(h), k + 1.0, r2);
        fine = vec4(1.0 - small, 1.0 - sm, floor(r), small * small + sm * sm);
        fineSeen = seenAt(q, 0.19 * a * 1.3 * e / 4.0);
        return ball;
      }
    }
  }
  return skin;
}
// Its feelers: arms that go out from behind it on every side, curl as a wave runs down them, and carry rows of beads.
float armsAt(vec3 s) {
  float r = length(s.xy), reach = uArms.x;
  if (reach < 0.7) return 9.0;
  float th = atan(s.y, s.x), out0 = smoothstep(0.7, 1.7, r);
  float bent = uArms.w * out0 * sin(2.1 * r - uArms.z) + 0.10 * out0 * sin(4.7 * r - 2.0 * uArms.z + 1.0);
  // The half has a whole number of arms, so that the two halves meet.
  float span = PI / uArms.y, c = (th + 0.5 * PI) / span + bent, n = floor(c), g = (c - n - 0.5) * span * r;
  float tip = clamp((reach - r) / (reach - 0.7), 0.0, 1.0), w = min(0.18, 0.32 * span * r) * mix(0.05, 1.0, tip) * smoothstep(0.0, 0.06, tip);
  float z = s.z - 0.34 + 0.6 * smoothstep(0.9, 2.6, r) - 0.16 * sin(1.7 * r - uArms.z + 1.7 * n) * out0;
  float d = length(vec2(g, z)) - w;
  if (r > reach) d = max(d, r - reach);
  if (d < 0.12 && w > 0.0) {
    float about = atan(g, -z) / (2.0 * PI), at = r * 12.0 - 2.0 * uArms.z / PI, k = floor(at), v = 2.0 * fract(at) - 1.0;
    float h = 2.0 * (fract(about * 8.0 + 0.5 * k) - 0.5), rr = min(v * v + h * h, 1.4), q0 = sqrt(rr) * 3.0, f = abs(2.0 * fract(q0) - 1.0), t = atan(h, v) / (2.0 * PI) + 0.5, kk = floor(q0);
    float hh = kk > 0.5 ? abs(2.0 * fract(t * 8.0 * kk) - 1.0) : 0.0;
    mark = vec4(1.0 - abs(v), 1.0 - abs(h), k, rr); fine = vec4(1.0 - f, 1.0 - hh, kk, f * f + hh * hh);
    fineSeen = seenAt(s, w / 6.0);
    d -= 0.35 * w * (sqrt(max(1.0 - rr, 0.0)) - 0.4);
  }
  return d * 0.7;
}

float beingAt(vec3 q) {
  isEye = false;
  float all = length(q);
  if (all > 3.4) return all - 3.2;
  vec3 s = vec3(abs(q.x), q.yz);
  float arms = armsAt(s); vec4 armMark = mark, armFine = fine; float armSeen = fineSeen;
  float head = headAt(q, s);
  if (arms < head) { isEye = false; mark = armMark; fine = armFine; fineSeen = armSeen; return arms; }
  return head;
}
`;

/** Its eyes' light, over the look's own drawing of their beads. */
export const BEING_EYE = `
// The eye over its own matter: a well for a pupil, a collar of light about it, the upper lid's shade, one wet light.
vec3 irisAt(vec3 c, vec3 e, vec3 dir, vec3 n, vec3 along, vec3 above) {
  float a = e.x, pupil = uGaze.z;
  vec3 light = richer(mix(uEdgeLight, paint(uHueAt + 0.42), 0.25), 1.3), deep = uAccent.y > 0.0 ? uSecond : paint(uHueAt + 0.6);
  float far = (a - pupil) / pupil;
  c = mix(c, light * (0.35 + dot(c, vec3(0.2126, 0.7152, 0.0722))), 0.75 * exp(-1.1 * max(far, 0.0)));
  c = mix(c, deep * (0.2 + 0.9 * dot(c, vec3(0.2126, 0.7152, 0.0722))), 0.6 * smoothstep(0.8, 2.6, far));
  c *= 0.5 + 1.0 * exp(-0.55 * max(far, 0.0));
  // The pupil goes in, ring within ring, and is dark at the bottom.
  float well = log(max(a, 1e-3) / pupil) / 0.34;
  float ring = 0.5 + 0.5 * cos(2.0 * PI * (well - uWell)), spot = 0.5 + 0.5 * cos(2.0 * PI * (30.0 * e.y + 0.5 * floor(well - uWell + 0.5)));
  ring *= ring;
  vec3 inside = light * 0.5 * ring * ring * (0.35 + 0.65 * spot * spot) * smoothstep(0.25, 1.0, a / pupil) * (1.0 - smoothstep(0.9, 1.0, a / pupil));
  c = mix(inside, c, smoothstep(pupil * 0.97, pupil * 1.03, a));
  c *= 1.0 - 0.6 * smoothstep(0.05, 0.6, dir.y);
  vec3 off = reflect(along, normalize(mix(dir, n, 0.25)));
  c += light * pow(max(dot(off, normalize(vec3(0.3, 0.6, -0.75))), 0.0), 220.0) * 1.3;
  return c;
}
`;
