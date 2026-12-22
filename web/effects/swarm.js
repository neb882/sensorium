// FX-79: a swarm of small dark insects that pours out of a dark place and runs over the surfaces of the scene. A page prototype.
//
// Insects are the theme the sources name first for the deliriant class, seen and often felt crawling (docs/SUBSTANCES.md),
// and three of the reference works show insects, spiders or swarming dark specks that come "crawling out of a wall in
// under a second" (docs/REFERENCES.md). `apparitions` draws them one at a time. Here there are hundreds.
//
// - There are three nests (GROUPS). Each pours again and again, `every` seconds apart by its own measure, and each time from a new
//   place: a dark spot beside something lighter, never a sky. So some are nearly always out, and now and then a mass of them comes.
// - Half of a pour runs in a file along one winding trail. The rest stray, each with its own heading, stopping and starting.
//   A path that meets a sky (much lighter than the lower half of the frame, as in `surface-relief`) turns away from it.
// - An insect is a body in two or three parts, six legs that step in threes, and two feelers. It is as light as the place it is on,
//   has a shadow under it and a small sheen on its back, so that it shows on dark ground too.
// - Each keeps to the surface it was put on as the camera moves (`info.moved`, lib/follow.js), like the things of `apparitions`.
//
// The paths are worked out in script from the hash (lib/hash.js) when a pour begins and depend on the clock alone, so a clip
// can be sought. The shader finds the insects near a pixel from a grid of cells: each cell says where its part of one long list
// begins and how many insects it names, so that a cell is never full and no insect is cut along its edge. Every figure is
// guessed; nobody has rated it.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { grainHash } from '../lib/hash.js';
import { movedOf, carry, carried } from '../lib/follow.js';
import { coarseLightOf, lightAt } from './apparitions.js';

export const prototype = true;

/** The hash's stream number for this effect's numbers. */
const K = 79;
/** The nests: how long each takes from one pour to the next, as a part of `every`, and how far into that it is at 0 seconds. */
export const GROUPS = [{ share: 0.8, into: 0.55 }, { share: 1, into: 0.12 }, { share: 1.3, into: 0.8 }];
/** The most insects in one pour. */
export const POUR = 170;
/** The seconds of the clock a still picture shows. */
export const STILL_AT = 5;
/** The largest insect, in parts of `size`, and how far one reaches from its middle, in parts of its own length. */
const LARGEST = 1.6;
const REACHES = 0.85;
/** A cell's side, in parts of the longest insect: smaller cells name fewer insects each and take more of the list. */
const CELL = 0.3;
/** The texels in a row of the list, two insects each, and its rows. An insect reaches 49 cells at most, and 1020 can be out. */
const ROW = 512;
const ROWS = 64;
/** The seconds between two points of a stray's path, and the parts of the height between two of a trail's. */
const TICK = 0.1;
const PACE = 0.01;
const TRAIL = 320;
/** A place this many times lighter than the lower half of the frame is a sky (surface-relief measured skies at 2.6, walls at 1.2 or less). */
const SKY = 1.6;

const hashOf = (seed, a, b, c) => grainHash(a, b, c, seed, K) / 2 ** 32;
const clamp = (x, lo, hi) => Math.min(Math.max(x, lo), hi);
const smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

/** The pours that may still be out at `seconds`: `{ g, n, start }`, for each nest its newest and the one before. */
export function poursAt(seconds, every) {
  const out = [];
  GROUPS.forEach(({ share, into }, g) => {
    const period = every * share;
    const n = Math.floor(seconds / period + into);
    for (const k of [n - 1, n]) out.push({ g, n: k, start: (k - into) * period, period });
  });
  return out;
}

/** The mean light of the lower half of a coarse grid, where the ground is. */
function groundOf(grid) {
  let sum = 0;
  let count = 0;
  for (let i = Math.floor(grid.h / 2) * grid.w; i < grid.lum.length; i++) { sum += grid.lum[i]; count += 1; }
  return Math.max(sum / Math.max(count, 1), 1e-4);
}

/** Where a pour comes from (pixels): of 160 places, one of the three darkest against what is round them, by a measure with a quarter of chance in it. */
export function nestOf(grid, width, height, seed, g, n) {
  const ground = groundOf(grid);
  const found = [];
  for (let c = 0; c < 160; c++) {
    const x = (0.06 + 0.88 * hashOf(seed, g, n, 1000 + 3 * c)) * width;
    const y = (0.12 + 0.8 * hashOf(seed, g, n, 1001 + 3 * c)) * height;
    const here = lightAt(grid, x, y);
    let round = 0;
    for (let a = 0; a < 8; a++) round += lightAt(grid, clamp(x + 0.16 * height * Math.cos((a * Math.PI) / 4), 0, width - 1), clamp(y + 0.16 * height * Math.sin((a * Math.PI) / 4), 0, height - 1)) / 8;
    // Dark, beside something that is not, and not in a sky.
    const against = here / (round + 0.2 * ground) - 0.25 * Math.min(round / ground, 1.2) + (here > SKY * ground ? 10 : 0) + 0.25 * hashOf(seed, g, n, 1002 + 3 * c);
    found.push({ x, y, against });
  }
  found.sort((p, q) => p.against - q.against);
  const good = found.slice(0, 3).filter((f) => f.against < found[0].against + 0.3);
  return good[Math.floor(good.length * hashOf(seed, g, n, 99))];
}

/** Whether a point (parts of the height from the nest) is out of bounds: beyond the frame or in a sky. */
function shut(grid, nest, width, height, x, y, ground) {
  const px = nest.x + x * height;
  const py = nest.y + y * height;
  if (px < 0.01 * height || px > width - 0.01 * height || py < 0.01 * height || py > height * 0.99) return true;
  return lightAt(grid, px, py) > SKY * ground;
}

/** One step along a heading, turned away from what is shut. */
function onward(state, step, grid, nest, width, height, ground, hand) {
  for (let tries = 0; tries < 6; tries++) {
    const ahead = step + 0.03;
    if (!shut(grid, nest, width, height, state.x + ahead * Math.cos(state.a), state.y + ahead * Math.sin(state.a), ground)) break;
    state.a += hand * 0.6;
  }
  state.x += step * Math.cos(state.a);
  state.y += step * Math.sin(state.a);
}

/** A pour's trail: TRAIL points, PACE of the height apart, from the nest, `[x, y]` in parts of the height from it. */
function trailOf(grid, nest, width, height, seed, g, n, ground) {
  const u = (f) => hashOf(seed, g, n, 200 + f);
  // It sets out toward the middle of the frame, give or take a third of a turn.
  const state = { x: 0, y: 0, a: Math.atan2(0.55 * height - nest.y, 0.5 * width - nest.x) + 2 * (u(0) - 0.5) };
  const out = new Float32Array(2 * TRAIL);
  const hand = u(1) < 0.5 ? -1 : 1;
  for (let i = 0; i < TRAIL; i++) {
    out[2 * i] = state.x;
    out[2 * i + 1] = state.y;
    state.a += 0.09 * Math.sin(i * 0.11 + 6.3 * u(2)) + 0.07 * Math.sin(i * 0.043 + 6.3 * u(3)) + 0.05 * Math.sin(i * 0.31 + 6.3 * u(4));
    onward(state, PACE, grid, nest, width, height, ground, hand);
  }
  return out;
}

/** One insect of a pour: when it sets out and how long it stays (seconds), its size, and its path. */
function insectOf(pour, i, grid, nest, width, height, seed, speed, ground) {
  const { g, n, period } = pour;
  const u = (f) => hashOf(seed, 1000 + POUR * g + i, n, f);
  const life = period * (0.5 + 0.6 * u(1));
  const own = {
    // Most set out at once, the rest over a third of the pour.
    delay: 0.4 * period * u(0) ** 2.5,
    life,
    p: (i + 0.5) / POUR,
    size: 0.6 + (LARGEST - 0.6) * u(2) ** 2,
    look: u(3),
    tone: u(4),
    file: u(5) < 0.5,
    side: 0.022 * (u(6) + u(7) - 1),
    waver: 6.3 * u(8),
  };
  const fast = speed * (0.65 + 0.8 * u(9));
  const ticks = Math.ceil(life / TICK) + 2;
  // How far it has walked at each tick: it stops and starts, a stray more than one in the file.
  const walked = new Float32Array(ticks);
  let far = 0;
  let pace = 1;
  for (let t = 1; t < ticks; t++) {
    const go = hashOf(seed, 1000 + POUR * g + i, n, 20 + Math.floor((t * TICK) / 0.5)) < (own.file ? 0.93 : 0.7) ? 1 : 0;
    pace += (go - pace) * 0.5;
    far += fast * TICK * pace;
    walked[t] = far;
  }
  own.walked = walked;
  if (!own.file) {
    const state = { x: 0, y: 0, a: 6.2832 * u(10) };
    const hand = u(11) < 0.5 ? -1 : 1;
    const points = new Float32Array(2 * ticks);
    for (let t = 1; t < ticks; t++) {
      state.a += 0.28 * Math.sin(t * 0.37 + 6.3 * u(12)) + 0.2 * Math.sin(t * 0.13 + 6.3 * u(13));
      onward(state, walked[t] - walked[t - 1], grid, nest, width, height, ground, hand);
      points[2 * t] = state.x;
      points[2 * t + 1] = state.y;
    }
    own.points = points;
  }
  return own;
}

/** A point of a list of `[x, y]` at a place between two, and the way the list goes there. */
function along(points, at) {
  const last = points.length / 2 - 1;
  const i = clamp(Math.floor(at), 0, last - 1);
  const f = clamp(at - i, 0, 1);
  const [ax, ay, bx, by] = [points[2 * i], points[2 * i + 1], points[2 * i + 2], points[2 * i + 3]];
  // The heading over a few points, so that it turns and does not jerk.
  const j = clamp(i - 2, 0, last);
  const k = clamp(i + 3, 0, last);
  return { x: ax + (bx - ax) * f, y: ay + (by - ay) * f, dx: points[2 * k] - points[2 * j], dy: points[2 * k + 1] - points[2 * j + 1] };
}

/** Where one insect is `t` seconds after it set out: parts of the height from its nest, its heading and how far it has walked. */
export function stand(own, trail, t) {
  const tick = clamp(t / TICK, 0, own.walked.length - 1.001);
  const i = Math.floor(tick);
  const far = own.walked[i] + (own.walked[i + 1] - own.walked[i]) * (tick - i);
  if (!own.file) {
    const p = along(own.points, tick);
    return { x: p.x, y: p.y, angle: own.points.length && (p.dx || p.dy) ? Math.atan2(p.dy, p.dx) : own.waver, far };
  }
  const p = along(trail, far / PACE);
  const angle = Math.atan2(p.dy, p.dx);
  // Beside the line, wavering, and joining it over its first steps.
  const beside = (own.side + 0.004 * Math.sin(far * 60 + own.waver)) * smooth(far / 0.05);
  return { x: p.x - beside * Math.sin(angle), y: p.y + beside * Math.cos(angle), angle: angle + 0.25 * Math.cos(far * 60 + own.waver), far };
}

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() { outColour = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0); }`;

const FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uCells;    // for each cell, where its insects begin in the list and how many they are, two numbers of two bytes each
uniform sampler2D uList;     // the numbers of the insects, cell after cell, two in a texel
uniform sampler2D uInsects;  // three texels an insect: its place; its heading, size and step; its look, share and light
uniform int uCell;           // a cell's side, pixels
uniform float uPlace;        // pixels in one step of a stored place
uniform float uMost;         // the largest insect's length, pixels
uniform float uSoft, uShine, uDark;
out vec4 outColour;
${COLOUR_GLSL}
float two(vec2 b) { return floor(b.x * 255.0 + 0.5) * 256.0 + floor(b.y * 255.0 + 0.5); }
float segment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}
float oval(vec2 p, float x, vec2 r) { vec2 q = (p - vec2(x, 0.0)) / r; return (length(q) - 1.0) * min(r.x, r.y); }
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec4 mine = texelFetch(uCells, here / uCell, 0);
  int from = int(two(mine.rg)), end = from + int(two(mine.ba));
  vec4 first = texelFetch(uImage, here, 0);
  vec3 c = srgbToLinear(first.rgb);
  bool any = false;
  for (int s = from; s < end; s++) {
    vec4 pair = texelFetch(uList, ivec2(s / 2 % ${ROW}, s / ${2 * ROW}), 0);
    int i = int(two(s % 2 == 0 ? pair.rg : pair.ba));
    vec4 place = texelFetch(uInsects, ivec2(i, 0), 0), pose = texelFetch(uInsects, ivec2(i, 1), 0), kind = texelFetch(uInsects, ivec2(i, 2), 0);
    vec2 middle = vec2(two(place.rg), two(place.ba)) * uPlace - 64.0;
    float size = pose.b * uMost, angle = two(pose.rg) / 65536.0 * 6.2831853, gait = pose.a * 6.2831853;
    vec2 d = vec2(here) + 0.5 - middle;
    if (size < 0.5 || dot(d, d) > size * size * ${(REACHES * REACHES).toFixed(4)}) continue;
    any = true;
    float sn = sin(angle), cs = cos(angle);
    // Its own measure: x forward, y to one side, its length 1. px is a pixel of that.
    vec2 q = vec2(cs * d.x + sn * d.y, -sn * d.x + cs * d.y) / size;
    float px = 1.0 / size, side = q.y < 0.0 ? 1.0 : 0.0, soft = px * (0.7 + uSoft);
    vec2 m = vec2(q.x, abs(q.y));
    bool beetle = kind.r > 0.62;
    float head = oval(m, beetle ? 0.36 : 0.36, beetle ? vec2(0.1, 0.13) : vec2(0.12, 0.11));
    float body = beetle ? oval(m, -0.05, vec2(0.36, 0.22)) : min(oval(m, 0.11, vec2(0.15, 0.075)), oval(m, -0.25, vec2(0.22, 0.15)));
    float all = min(head, body);
    // Six legs, stepping in threes, bent at the knee; and two feelers.
    float limb = 1.0;
    for (int k = 0; k < 3; k++) {
      float f = float(k), swing = sin(gait + 3.14159 * (f + side));
      vec2 hip = vec2(0.2 - 0.12 * f, 0.05);
      vec2 foot = vec2(k == 0 ? 0.42 : k == 1 ? 0.06 : -0.36, k == 1 ? 0.45 : 0.38) + vec2(0.1 * swing, 0.02 * abs(swing));
      vec2 knee = mix(hip, foot, 0.5) + vec2(0.03 * (1.0 - f), 0.07);
      limb = min(limb, min(segment(m, hip, knee), segment(m, knee, foot)));
    }
    limb = min(limb, segment(m, vec2(0.45, 0.04), vec2(0.64, 0.16 + 0.03 * sin(gait * 0.5))));
    float thick = max(0.02, 0.3 * px);
    float legs = (1.0 - smoothstep(thick - 0.5 * soft, thick + soft, limb)) * clamp(0.02 / thick * 1.5, 0.35, 1.0);
    float cover = max(1.0 - smoothstep(-0.5 * soft, soft, all), 0.9 * legs) * kind.g;
    // The shadow it throws below itself on the surface.
    vec2 below = q - vec2(sn, cs) * 0.09;
    float shade = 1.0 - smoothstep(-0.05, 0.16, oval(below, -0.05, vec2(0.38, 0.17)));
    c *= 1.0 - 0.45 * shade * kind.g * (1.0 - cover);
    // Its back: nearly black, as light as where it is, with a small sheen toward the top of the picture. On dark ground the
    // sheen is lighter than the ground, as a wet back's is, or nothing there would show them.
    float light = kind.b * kind.b, tone = kind.a;
    vec2 up = vec2(sn, cs) * -0.07;
    float sheen = exp(-dot((q - vec2(-0.22, 0.0) - up) * vec2(7.0, 13.0), (q - vec2(-0.22, 0.0) - up) * vec2(7.0, 13.0))) + 0.5 * exp(-dot((q - vec2(0.14, 0.0) - up * 0.6) * 15.0, (q - vec2(0.14, 0.0) - up * 0.6) * 15.0));
    vec3 back = light * (mix(vec3(0.05, 0.036, 0.026), vec3(0.13, 0.06, 0.03), tone * tone) + uShine * sheen * mix(5.0, 1.0, kind.b) * vec3(0.9, 0.92, 1.0));
    if (beetle) back *= 1.0 - 0.5 * (1.0 - smoothstep(0.0, 0.02 + px, abs(q.y))) * step(q.x, 0.2);
    c = mix(c, mix(c, back, uDark), cover);
  }
  outColour = any ? vec4(linearToSrgb(c), first.a) : first;
}`;

/** For the tests: the insects drawn on the last frame, `{ g, n, i, x, y, size, angle, share }` each, and the nests. */
export const seen = { drawn: [], nests: [] };

export default {
  name: 'swarm',
  prototype,
  title: 'Swarm',
  summary: 'Small dark insects by the hundred pour out of a dark place in the scene, run over its surfaces in a file and in strays, and are gone, again and again from somewhere else.',
  flicker: false,
  built_to: 'the insects the sources name first for the class (docs/SUBSTANCES.md) and the insects, spiders or swarming dark specks in three of the five sources of the reference table (docs/REFERENCES.md)',
  index: null,
  follows: true,
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How many insects there are, from none to about four hundred at the thick of it.', strength: true },
    { name: 'size', low: 0.008, high: 0.06, default: 0.02, does: 'An insect\'s length, a part of the height; the largest are 1.6 times that.' },
    { name: 'speed', low: 0.01, high: 0.4, default: 0.09, does: 'How fast they run, in heights a second.', steady: true },
    { name: 'every', low: 6, high: 40, default: 14, does: 'The seconds from one pour of a nest to its next.', steady: true },
    { name: 'shine', low: 0, high: 1, default: 0.35, does: 'The sheen on their backs, which shows them on dark ground.' },
    { name: 'dark', low: 0, high: 1, default: 0.95, does: 'How solid they are.' },
  ],
  create(gpu, { seed = 0 } = {}) {
    const coarseLight = coarseLightOf(gpu);
    const draw = gpu.program('swarm/draw', FRAGMENT);
    const copy = gpu.program('swarm/copy', COPY);
    const kept = new Map(); // `${g} ${n}` -> { key, nest, at, trail, insects, grid }: a pour, from the frame it is first drawn in
    let moved = { x: 0, y: 0, turn: 0, zoom: 1 };
    let table = null; // the insects, three rows of texels
    let cells = null; // the grid: where each cell's insects are in the list
    let list = null; // the numbers of the insects, cell after cell
    const most = GROUPS.length * 2 * POUR;
    const words = new Uint8Array(most * 3 * 4);

    return {
      /** For a frame where the effect is off: the scene's move is still kept. */
      observe({ info }) {
        moved = movedOf(info);
      },
      apply({ input, output, values, info, width, height }) {
        moved = movedOf(info);
        const seconds = info?.repeat === undefined ? STILL_AT : info.seconds;
        const pours = poursAt(seconds, values.every);
        const names = new Set(pours.map((p) => `${p.g} ${p.n}`));
        for (const name of kept.keys()) if (!names.has(name)) kept.delete(name);
        const setting = `${values.every} ${values.speed} ${width} ${height}`;
        let grid = null;
        const largest = LARGEST * values.size * height;
        const drawn = [];
        seen.nests = [];
        for (const pour of pours) {
          const name = `${pour.g} ${pour.n}`;
          let mine = kept.get(name);
          if (!mine || mine.setting !== setting) {
            grid ??= coarseLight(input, width, height);
            const ground = groundOf(grid);
            const nest = nestOf(grid, width, height, seed, pour.g, pour.n);
            mine = { setting, nest, at: moved, grid, trail: trailOf(grid, nest, width, height, seed, pour.g, pour.n, ground), insects: [] };
            for (let i = 0; i < POUR; i++) mine.insects.push(insectOf(pour, i, grid, nest, width, height, seed, values.speed, ground));
            kept.set(name, mine);
          }
          seen.nests.push({ g: pour.g, n: pour.n, x: mine.nest.x, y: mine.nest.y });
          const since = carried(mine.at, moved);
          mine.insects.forEach((own, i) => {
            const t = seconds - pour.start - own.delay;
            if (t <= 0 || t >= own.life) return;
            // Fewer at less strength, and each comes and goes over a moment.
            const share = smooth((values.amount - 0.85 * own.p) / 0.15) * smooth(t / 0.25) * smooth((own.life - t) / 0.5);
            if (!(share > 0.01)) return;
            const s = stand(own, mine.trail, t);
            const there = { x: mine.nest.x + s.x * height, y: mine.nest.y + s.y * height };
            const now = carry(mine.at, moved, there, width, height);
            const size = own.size * values.size * height * since.zoom;
            if (now.x < -size || now.y < -size || now.x > width + size || now.y > height + size) return;
            drawn.push({ g: pour.g, n: pour.n, i, x: now.x, y: now.y, size, angle: s.angle + since.turn, share, step: (s.far / (own.size * values.size)) * 4.2, look: own.look, tone: own.tone, light: lightAt(mine.grid, clamp(there.x, 0, width - 1), clamp(there.y, 0, height - 1)) });
          });
        }
        seen.drawn = drawn;
        if (drawn.length === 0) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        // The table: places in steps of a part of a pixel, from 64 pixels outside the frame.
        const place = (Math.max(width, height) + 128) / 65535;
        const longest = Math.max(largest * since2(drawn, largest), 1);
        const put = (at, value) => { const v = clamp(Math.round(value), 0, 65535); words[at] = v >> 8; words[at + 1] = v & 255; };
        drawn.forEach((d, i) => {
          const a = 4 * i;
          const b = 4 * (most + i);
          const e = 4 * (2 * most + i);
          put(a, (clamp(d.x, -64, width + 64) + 64) / place);
          put(a + 2, (clamp(d.y, -64, height + 64) + 64) / place);
          put(b, ((((d.angle / 6.2831853) % 1) + 1) % 1) * 65535);
          words[b + 2] = clamp(Math.round((255 * d.size) / longest), 0, 255);
          words[b + 3] = Math.floor(256 * ((((d.step / 6.2831853) % 1) + 1) % 1));
          words[e] = Math.floor(255 * d.look);
          words[e + 1] = Math.round(255 * d.share);
          words[e + 2] = Math.round(255 * Math.sqrt(clamp(d.light, 0, 1)));
          words[e + 3] = Math.round(255 * d.tone);
        });
        table ??= gpu.create(most, 3, 'rgba8');
        gpu.upload(table, most, 3, words);
        // The cells: each insect is listed in every cell it can reach. They are counted first, so that each cell's part of the
        // list is as long as it needs.
        const side = Math.max(8, Math.ceil(longest * CELL));
        const across = Math.ceil(width / side);
        const down = Math.ceil(height / side);
        const count = new Uint16Array(across * down);
        for (const d of drawn) reached(d, side, across, down, (c) => { count[c] += 1; });
        const begins = new Uint8Array(across * down * 4);
        const next = new Uint16Array(across * down);
        let long = 0;
        count.forEach((n, c) => {
          next[c] = long;
          begins.set([long >> 8, long & 255, n >> 8, n & 255], 4 * c);
          long += n;
        });
        const rows = Math.max(1, Math.ceil(long / (2 * ROW)));
        const listed = new Uint8Array(rows * ROW * 4);
        drawn.forEach((d, i) => reached(d, side, across, down, (c) => {
          const at = 2 * next[c];
          listed[at] = i >> 8;
          listed[at + 1] = i & 255;
          next[c] += 1;
        }));
        if (cells && (cells.width !== across || cells.height !== down)) { gpu.release(cells); cells = null; }
        cells ??= gpu.acquire(across, down, 'rgba8');
        gpu.upload(cells, across, down, begins);
        list ??= gpu.create(ROW, ROWS, 'rgba8');
        gpu.upload(list, ROW, rows, listed);
        gpu.pass({
          program: draw,
          inputs: { uImage: input, uCells: cells, uList: list, uInsects: table },
          uniforms: { uCell: side, uPlace: place, uMost: longest, uSoft: 0, uShine: values.shine, uDark: values.dark },
          target: output,
        });
      },
      dispose() {
        if (table) gpu.release(table);
        if (cells) gpu.release(cells);
        if (list) gpu.release(list);
      },
    };
  },
};

/** How much longer than `largest` the longest insect is drawn, where the view has zoomed in on it. */
function since2(drawn, largest) {
  return Math.max(1, ...drawn.map((d) => d.size / largest));
}

/** Calls `each` with the number of every cell of the grid that an insect can reach. */
function reached({ x, y, size }, side, across, down, each) {
  const r = REACHES * size + 1;
  for (let row = Math.max(0, Math.floor((y - r) / side)); row <= Math.min(down - 1, Math.floor((y + r) / side)); row++) {
    const dy = y - clamp(y, row * side, (row + 1) * side);
    for (let column = Math.max(0, Math.floor((x - r) / side)); column <= Math.min(across - 1, Math.floor((x + r) / side)); column++) {
      const dx = x - clamp(x, column * side, (column + 1) * side);
      if (dx * dx + dy * dy <= r * r) each(row * across + column);
    }
  }
}
