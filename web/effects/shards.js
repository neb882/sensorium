// Shards (FX-88), a page prototype (HK-02): hard, cut splinters that stream outward from a dark oval. A plain name: the
// Effect Index has no entry for it. It is built to a second model's description of an eyes-closed clip its maker calls DMT
// (docs/exchange/041-what-is-behind-closed-eyes.reply.md, part C; docs/REFERENCES.md, "Behind closed eyes"): sharp shards
// that stream outward from a dark oval, with coloured fringes, at 0.25 to 0.45 heights a second. Those are one model's words
// for one maker's picture, a proposal and not evidence. Every figure here is guessed.
//
// The stream. A shard is a kite with straight edges: a long point toward the oval, two shoulders, a short point outward. Its
// four facets meet at a crown and each is as light as it faces the light, so one side is lit and the other nearly black, with
// a thin bright line along the lit edges. The shards sit in LAYERS sheets, one before the other, each a grid of rows (in the
// logarithm of the distance from the oval) and columns (in the angle). A sheet that moves along that logarithm moves every
// shard straight outward and grows it in proportion to its distance, so it speeds up as it comes. The nearer sheet has
// larger shards and moves faster. The sheets are drawn from the front to the back, and in a sheet the outer shard before the
// inner, each throwing a narrow shadow on what is behind it.
//
// `fill` decides how many of a sheet's shards are there and how wide each is: each has its own moment, from the hash, at which
// it begins to grow, so nothing appears at once. Near 1 the kites are as wide as their columns and overlap like cut scales,
// their shoulders are cut off, small patterns stand on their facets, and the oval has shrunk to a small bright opening.
//
// The seed picks one of four arrangements, and the colours, the number of columns, the oval and the light. The travel is worked
// out in script as whole rows and the part of one, so a frame depends on the clock alone and an hour does not wear it out.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { grainHash } from '../lib/hash.js';

export const prototype = true;

/** The hash's stream number for this effect's numbers. */
const K = 88;
/** The stream the arrangement is drawn from: one in which versions 0 to 3 of the DMT draft draw all four. */
const K_KIND = 488;
/** The arrangements: a round stream, a fan from beyond one side, a twisted stream, and one of an even number of mirrored arms. */
export const ARRANGEMENTS = ['round', 'fan', 'twist', 'arms'];
/** The sheets, the nearest first: how many times the columns of the first, a row's height, its speed against the first's, and how light it is. */
const LAYERS = [
  { columns: 1, row: 0.5, speed: 1, light: 1 },
  { columns: 2, row: 0.34, speed: 0.8, light: 0.72 },
  { columns: 4, row: 0.24, speed: 0.62, light: 0.5 },
];
/** The distance from the middle of the oval, in frame heights (or widths, where the frame is taller than wide), at which `pace` is the first sheet's speed. */
export const EDGE = 0.5;
/** The seconds of the clock a still picture shows. */
const STILL_AT = 2;

const TAU = 2 * Math.PI;
/** The colours, four a set, in linear light. The first two are the commonest. */
const PALETTES = [
  [[1, 0.02, 0.36], [0, 0.55, 0.95], [1, 0.42, 0], [0.32, 0.03, 1]],
  [[0, 0.8, 0.42], [0.62, 0, 0.95], [0.95, 0.75, 0.02], [0, 0.22, 1]],
  [[1, 0.17, 0], [1, 0.66, 0.04], [0, 0.5, 0.6], [0.85, 0, 0.18]],
  [[0.05, 0.16, 1], [0, 0.85, 0.85], [0.9, 0.05, 0.75], [0.75, 0.9, 1]],
  [[0.6, 1, 0.02], [1, 0.03, 0.55], [0, 0.6, 0.3], [1, 0.3, 0.02]],
  [[0.45, 0.02, 1], [1, 0.3, 0.5], [0.02, 0.3, 1], [1, 0.7, 0.2]],
];

const shareOf = (seed, n) => grainHash(n, 0, 0, seed, K) / 2 ** 32;

/** Which arrangement a seed draws, as a number of ARRANGEMENTS. */
export function arrangementOf(seed) {
  return Math.floor((ARRANGEMENTS.length * grainHash(0, 0, 0, seed, K_KIND)) / 2 ** 32);
}

/** What a seed chooses: lengths are in parts of the frame's shorter side, angles in radians. */
export function lookOf(seed) {
  const u = (n) => shareOf(seed, n);
  const kind = arrangementOf(seed);
  const hand = u(1) < 0.5 ? -1 : 1;
  const look = {
    kind,
    hand,
    middle: [0.05 * (u(2) - 0.5), 0.05 * (u(3) - 0.5)],
    columns: 11 + Math.floor(6 * u(4)),
    arms: 0, // columns between two mirrors, 0 for none
    twist: 0, // how far a path turns, in radians for each e-fold of distance
    lean: 0.24, // how far a shard may lean from its path, radians
    oval: 0.085 + 0.03 * u(5),
    wide: 1.2 + 0.35 * u(6),
    tilt: Math.PI * u(7),
    palette: PALETTES[Math.floor(PALETTES.length * u(8))],
    light: TAU * u(9),
    turn: TAU * u(10),
  };
  if (kind === 1) {
    // From beyond one side, so that it is a fan: long shards across the whole frame.
    look.middle = [hand * (0.62 + 0.1 * u(2)), (u(3) < 0.5 ? -1 : 1) * (0.12 + 0.2 * u(11))];
    look.columns = 18 + Math.floor(6 * u(4));
    look.oval = 0.12;
    look.lean = 0.12;
  } else if (kind === 2) {
    look.twist = hand * (0.75 + 0.5 * u(11));
    look.lean = 0.1;
  } else if (kind === 3) {
    // 6, 8 or 10 arms; a mirror runs down the middle of each and between each two.
    look.arms = 2;
    look.columns = 2 * (6 + 2 * Math.floor(3 * u(11)));
    look.middle = [0, 0];
    look.tilt = 0;
    look.wide = 1;
  }
  return look;
}

/** Where a sheet is at `seconds`: the whole rows it has moved and the part of one (64-bit, in script). */
export function travelOf(layer, seconds, pace) {
  const rows = ((pace / EDGE) * layer.speed * seconds) / layer.row;
  const whole = Math.floor(rows);
  return { whole, part: rows - whole };
}

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() { outColour = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0); }`;

/** The shader. A pixel looks for shards `reach` rows and columns to either side of its own; 1 is enough, and the test draws with 3 to show it. */
const fragmentOf = (reach) => `
uniform sampler2D uImage;
uniform vec2 uMiddle;      // the oval's middle, pixels
uniform float uUnit;       // the frame's shorter side, pixels
uniform float uAmount, uFill;
uniform int uSeed, uColumns, uArms;
uniform float uTwist, uLean, uOval, uWide, uTilt, uTurn;
uniform vec2 uLight;       // the way to the light
uniform vec3 uColour0, uColour1, uColour2, uColour3;
uniform vec3 uRowHigh, uLit, uPart; // for each sheet: a row's height, its light, the part of a row it has moved
uniform int uWhole0, uWhole1, uWhole2;
out vec4 outColour;
${COLOUR_GLSL}
${HASH_GLSL}
const float TAU = 6.283185307;
float share(ivec3 id, int n) { return float(grainHash(id.x, id.y, n, uSeed + id.z, ${K})) / 4294967296.0; }

vec3 colourOf(float u) { return u < 0.4 ? uColour0 : u < 0.68 ? uColour1 : u < 0.86 ? uColour2 : uColour3; }

// The way out over the edge from a to b, for a point inside on the left of it.
vec2 outward(vec2 a, vec2 b) { vec2 e = normalize(b - a); return vec2(e.y, -e.x); }

float segment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}

// The shards of one sheet before this pixel, the outer row first. light and open_ are what has been gathered and what is
// still seen through, a channel each, since an edge lies a little further out in one colour than in another.
void sheet(int layer, vec2 q, float r, vec2 toOut, inout vec3 light, inout vec3 open_) {
  float high = uRowHigh[layer], pixel = 1.0 / uUnit;
  int whole = layer == 0 ? uWhole0 : layer == 1 ? uWhole1 : uWhole2;
  int columns = uColumns << layer;
  float wide = TAU / float(columns);
  float logr = log(r);
  float v = logr / high - uPart[layer];
  float turned = atan(q.y, q.x) - uTurn - uTwist * logr;
  int row0 = int(floor(v));
  float sunk = 1.0; // the shadow of the shards before
  float shadow = 0.06 * wide; // and how far one reaches
  for (int dr = ${reach}; dr >= -${reach}; dr--) {
    int row = row0 + dr, own = row - whole;
    // The rows are staggered like scales.
    float half_ = (own & 1) == 0 ? 0.5 : 0.0;
    float c = turned / wide - half_;
    float near = floor(c + 0.5);
    // The shards of the row beside this pixel, and which lies before which: by the hash, so that the order of two is the same
    // wherever they are seen. Where a mirror runs between a shard and its image, each lies before on its own side.
    float ats[${2 * reach + 1}], hands[${2 * reach + 1}], whens[${2 * reach + 1}], keys[${2 * reach + 1}];
    ivec3 ids[${2 * reach + 1}];
    for (int s = 0; s < ${2 * reach + 1}; s++) {
      float at = near + float(s - ${reach}) + half_;
      // Its number round the oval, twice over so that it is whole; folded at the mirrors where there are arms.
      int twice = int(floor(2.0 * at + 0.5));
      twice = ((twice % (2 * columns)) + 2 * columns) % (2 * columns);
      float hand = 1.0;
      if (uArms > 0) {
        int sector = 2 * (uArms << layer);
        twice %= sector;
        if (2 * twice > sector) { twice = sector - twice; hand = -1.0; }
        else if (twice == 0 || 2 * twice == sector) hand = 0.0;
      }
      ids[s] = ivec3(twice, own, 101 * layer);
      ats[s] = at; hands[s] = hand;
      whens[s] = share(ids[s], 0);
      keys[s] = whens[s] + 1e-4 * abs(at - half_ - c);
    }
    for (int n_ = 0; n_ < ${2 * reach + 1}; n_++) {
      int s = 0;
      for (int k = 1; k < ${2 * reach + 1}; k++) if (keys[k] < keys[s]) s = k;
      keys[s] = 9.0;
      ivec3 id = ids[s];
      float at = ats[s], hand = hands[s], when = whens[s];
      // Is it there yet, and how far has it grown?
      float grown = smoothstep(0.0, 1.0, clamp((uFill * 1.05 + 0.3 - when) / 0.3, 0.0, 1.0));
      if (grown < 0.01) continue;
      float a1 = share(id, 1), a2 = share(id, 2), a3 = share(id, 3), a4 = share(id, 4), a5 = share(id, 5);
      float loose = 1.0 - 0.75 * uFill;
      float logc = (float(row) + 0.5 + uPart[layer] + 0.36 * loose * (a1 - 0.5)) * high;
      float angle = (at + hand * 0.5 * loose * (a2 - 0.5)) * wide + uTwist * logc + uTurn;
      float rc = exp(logc);
      // Its own measure: x outward along its path, y to one side, 1 its distance from the middle.
      float lean = angle + atan(uTwist) + hand * uLean * loose * (a3 - 0.5) * 2.0;
      vec2 ax = vec2(cos(lean), sin(lean)), ay = vec2(-ax.y, ax.x);
      if (hand < 0.0) ay = -ay;
      vec2 d = q / rc - vec2(cos(angle), sin(angle));
      vec2 p = vec2(dot(d, ax), dot(d, ay));
      float px = pixel / rc;
      float size = grown * mix(0.5 + 0.5 * a4, 1.0, smoothstep(0.5, 1.0, uFill));
      float in_ = (1.0 - exp(-1.22 * high)) * size, out_ = (exp(1.22 * high) - 1.0) * size * 0.86;
      if (p.x < -in_ - 0.1 || p.x > out_ + 0.1) continue;
      // Thin at first, as wide as its column and a little more when the view is full.
      float broad = wide * size * mix(0.1 + 0.13 * a5 * a5, 0.74, smoothstep(0.1, 1.0, uFill));
      float even = hand == 0.0 ? 0.0 : a1 - 0.5;
      float w1 = broad * (1.0 + 0.5 * even * loose), w2 = broad * (1.0 - 0.5 * even * loose);
      vec2 A = vec2(-in_, 0.0), B = vec2(out_, 0.0);
      float shoulder = mix(-0.1, 0.45, a2) * out_;
      vec2 S1 = vec2(shoulder, w1), S2 = vec2(shoulder, -w2);
      vec2 crown = vec2(shoulder - 0.12 * in_, 1.1 * even * broad);
      vec2 n1 = -outward(A, S1), n2 = -outward(S1, B), n3 = outward(A, S2), n4 = outward(S2, B);
      vec4 e = vec4(dot(p - A, n1), dot(p - B, n2), dot(p - A, n3), dot(p - B, n4));
      float edge = max(max(e.x, e.y), max(e.z, e.w));
      // Near the full view its shoulders are cut off.
      float cut = abs(p.y) - mix(1.0, 0.8, smoothstep(0.4, 0.9, uFill)) * (p.y > 0.0 ? w1 : w2);
      bool side = cut > edge;
      edge = max(edge, cut);
      if (edge > shadow + 2.0 * px) continue;
      // The facet: which side of the ridge, which side of the line from the crown to the shoulder.
      float ridge = p.x < crown.x ? crown.y * (p.x - A.x) / (crown.x - A.x) : crown.y * (B.x - p.x) / (B.x - crown.x);
      bool upper = p.y > ridge;
      vec2 S = upper ? S1 : S2;
      vec2 across = S - crown;
      bool outer = (p.x - crown.x) * across.y - (p.y - crown.y) * across.x > 0.0 == (across.y > 0.0);
      vec2 n = upper ? (outer ? n2 : n1) : (outer ? n4 : n3);
      vec2 en = side ? vec2(0.0, sign(p.y)) : edge == e.x ? n1 : edge == e.y ? n2 : edge == e.z ? n3 : n4;
      vec2 facing = ax * n.x + ay * n.y, edging = ax * en.x + ay * en.y;
      // The colours part along the way out: red a little further, blue a little nearer.
      vec3 shift = vec3(-1.0, 0.0, 1.0) * dot(edging, toOut) * (0.0035 * r / rc + 0.5 * px);
      vec3 cover = 1.0 - smoothstep(-0.5 * px, 0.5 * px, edge + shift);
      float lit = dot(facing, uLight);
      float tone = 0.02 + 0.95 * pow(max(0.5 + 0.5 * lit, 0.0), 3.0);
      // Each facet runs from light to dark along itself, as a polished face does.
      tone *= 0.55 + 0.75 * clamp(outer ? (p.x - crown.x) / (B.x - crown.x) : (p.x - A.x) / (crown.x - A.x), 0.0, 1.0);
      vec3 own_ = colourOf(share(id, 6));
      vec3 second = colourOf(share(id, 7));
      vec3 c_ = mix(own_, second, outer ? 0.75 : 0.0);
      // The small patterns: lines that follow the edge, teeth along it, or bars across.
      float pattern = smoothstep(0.35, 0.75, uFill);
      if (pattern > 0.0) {
        float kind = share(id, 8), step_ = broad * mix(0.17, 0.26, a4);
        float along = p.x, in2 = -edge;
        float t = kind < 0.45 ? in2 : along + 0.8 * abs(p.y);
        float f = abs(mod(t, step_) - 0.5 * step_) - 0.25 * step_;
        if (kind >= 0.45 && kind < 0.75) {
          // A row of teeth along the edge, and one line inside them.
          float tooth = in2 - 0.5 * step_ - 1.3 * abs(mod(along, 1.4 * step_) - 0.7 * step_);
          f = in2 < 1.7 * step_ ? tooth : abs(in2 - 2.2 * step_) - 0.16 * step_;
        }
        float on = 1.0 - smoothstep(-0.5 * px, 0.5 * px, f / (kind < 0.45 ? 1.0 : 1.35));
        float clear_ = smoothstep(2.5, 5.0, step_ / px);
        float within = 1.0 - smoothstep(-0.5 * px, 0.5 * px, 0.5 * step_ - in2);
        float much = pattern * clear_ * within * on;
        // In another colour of the four, dark on a lit facet and light on a dark one.
        c_ = mix(c_, colourOf(fract(share(id, 6) + 0.5)), much);
        tone = mix(tone, tone > 0.2 ? 0.16 * tone : tone + 0.3, much);
      }
      // The lit edge: a thin line of nearly white light along the side toward the light, and the ridge.
      float line = max(0.05 * broad, 1.1 * px);
      float glint = (1.0 - smoothstep(line - 0.5 * px, line + 0.5 * px, -edge)) * smoothstep(0.1, 0.45, dot(edging, uLight));
      // The creases between the facets, on a shard large enough to show them.
      float crease = min(min(segment(p, A, crown), segment(p, crown, B)), segment(p, crown, S));
      tone = mix(tone, 0.4, 0.75 * (1.0 - smoothstep(0.4 * px, 1.4 * px, crease)) * smoothstep(8.0, 20.0, broad / px));
      vec3 face = c_ * tone + glint * mix(own_, vec3(1.0), 0.55) * 1.1;
      light += open_ * cover * face * uLit[layer] * sunk;
      open_ *= 1.0 - cover;
      // What lies just behind its edge is in its shadow.
      sunk *= mix(0.25, 1.0, smoothstep(0.0, shadow, edge));
      if (max(open_.x, max(open_.y, open_.z)) < 0.004) return;
    }
  }
}

void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec4 first = texelFetch(uImage, here, 0);
  // The oval is a circle here: the whole stream is squeezed with it, which keeps its edges straight.
  vec2 q = (vec2(here) + 0.5 - uMiddle) / uUnit;
  float ct = cos(uTilt), st = sin(uTilt), squeeze = sqrt(uWide);
  q = mat2(ct, -st, st, ct) * q;
  q *= vec2(1.0 / squeeze, squeeze);
  q = mat2(ct, st, -st, ct) * q;
  float r = max(length(q), 1e-4);
  float oval = uOval * mix(1.0, 0.32, uFill);
  vec3 light = vec3(0.0), open_ = vec3(1.0);
  if (r > 0.8 * oval) for (int layer = 0; layer < 3; layer++) {
    sheet(layer, q, r, q / r, light, open_);
    if (max(open_.x, max(open_.y, open_.z)) < 0.004) break;
  }
  // They come out of the dark of the oval; when the view is full the oval is an opening, and bright.
  float px = 1.0 / uUnit;
  light *= smoothstep(oval, mix(2.6, 1.8, uFill) * oval, r);
  float bright = smoothstep(0.7, 1.0, uFill);
  float mouth = 1.0 - smoothstep(oval - px, oval + px, r);
  light = mix(light, mix(vec3(1.0), uColour1, smoothstep(0.72 * oval - px, 0.72 * oval + px, r)) * bright, mouth);
  // Its light falls on the shards round it.
  light *= 1.0 + 1.6 * bright * exp(-max(r / oval - 1.0, 0.0) / 2.5);
  // The dark between them is the picture given, sunk most of the way to black.
  vec3 given = srgbToLinear(first.rgb);
  vec3 drawn = linearToSrgb(clamp(light + given * 0.12 * open_ * (1.0 - mouth), 0.0, 1.0));
  outColour = vec4(mix(first.rgb, drawn, uAmount), first.a);
}`;

export default {
  name: 'shards',
  prototype,
  title: 'Shards',
  summary: 'Hard-edged, faceted splinters stream outward from a dark oval, growing as they come, and widen into cut petals and plates until they fill the view.',
  flicker: false,
  built_to: 'a second model\'s description of an eyes-closed clip its maker calls DMT, sharp shards that stream outward from a dark oval with coloured fringes (docs/REFERENCES.md, "Behind closed eyes")',
  index: null,
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How far the shards and the dark between them take the place of the picture; at 1 only a trace of it is left between them.', strength: true },
    { name: 'fill', low: 0, high: 1, default: 0.5, does: 'From a few thin splinters round a dark oval, at 0, to wide cut plates that fill the view round a small bright opening, at 1.' },
    { name: 'pace', low: 0, high: 1.5, default: 0.35, does: 'How fast the nearest shards stream outward, in frame heights a second, half a height from the oval; they are slower nearer to it and faster further out.', steady: true },
  ],
  create(gpu, { seed = 0, reach = 1 } = {}) {
    const draw = gpu.program(`shards/draw ${reach}`, fragmentOf(reach));
    const copy = gpu.program('shards/copy', COPY);
    const look = lookOf(seed);
    return {
      apply({ input, output, values, info, width, height }) {
        if (!(values.amount > 0)) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        const seconds = info?.repeat === undefined && info?.seconds === undefined ? STILL_AT : info.seconds;
        const unit = Math.min(width, height);
        const at = LAYERS.map((layer) => travelOf(layer, seconds, values.pace));
        // A fan opens from near the frame's own side, whatever its shape.
        const middle = look.kind === 1
          ? [width / 2 + look.middle[0] * width * 0.8, height / 2 + look.middle[1] * height]
          : [width / 2 + look.middle[0] * unit, height / 2 + look.middle[1] * unit];
        gpu.pass({
          program: draw,
          inputs: { uImage: input },
          uniforms: {
            uMiddle: middle, uUnit: unit, uAmount: values.amount, uFill: values.fill,
            uSeed: seed, uColumns: look.columns, uArms: look.arms, uTwist: look.twist, uLean: look.lean, uOval: look.oval,
            uWide: look.wide, uTilt: look.tilt, uTurn: look.turn, uLight: [Math.cos(look.light), Math.sin(look.light)],
            uColour0: look.palette[0], uColour1: look.palette[1], uColour2: look.palette[2], uColour3: look.palette[3],
            uRowHigh: LAYERS.map((l) => l.row), uLit: LAYERS.map((l) => l.light), uPart: at.map((a) => a.part),
            uWhole0: at[0].whole, uWhole1: at[1].whole, uWhole2: at[2].whole,
          },
          target: output,
        });
      },
      dispose() {},
    };
  },
};
