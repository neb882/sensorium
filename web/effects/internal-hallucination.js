// Internal hallucination (FX-91), a page prototype (HK-02): a waking dream behind closed eyes. The whole frame is one lit
// place that could be real, with somebody in it who is not there, one thing in it that is not right, and after a few
// seconds the viewer is somewhere else. Effect Index entry: internal hallucination (docs/EFFECTS.md links it), which this
// describes in our own words. It is built to the owner's word of 2026-12-24 and to the descriptions docs/work-orders/FX-91
// links; every figure here is guessed, and nobody has rated it.
//
// What is drawn, from the frame's info alone (`spell`, the number of this closing of the eyes, `shutFor`, the seconds since
// they were shut, and `scene`, the frame that came in), so that the same frame gives the same pixels in any order:
// - A spell is a row of stretches, each in one place (`stretchOf`). Stretch 1 begins 2 to 3 seconds after the eyes shut, and
//   another every 6 to 9 seconds after it (`changeAt`); a change takes CHANGE seconds.
// - The place of a stretch (`placeOf`) is one of PLACES, photographs in web/scenes/dream/ (web/scenes/SOURCES.md), or the
//   viewer's own scene: the first stretch of spell 0 and of the button's first press, and now and then of a later spell.
//   No stretch has the place of the one before it.
// - Somebody (`personOf` here): one of FX-90's five builds with its shader (apparitions.js), seen whole on the floor of the
//   place, standing, turning the head away or walking through. A person may be carried over a change: they stay where they
//   stand while the place round them changes.
// - One thing not right (`wrongOf`): the place the other way round, a thing in it there twice, one part far too large, or the
//   light from the other side. At times a page hangs in the place, with writing that is no writing and is new every spell.
// - The view (`viewOf`) wanders closer and to one side, slowly.
// - The light: each source is brought to a mean of about LIGHT by one factor on its own numbers, so that its colours and its
//   detail keep their share of the light, with a warmer white, as of a lamp in the evening. Nothing is blurred or greyed.
// - A change starts at the sides and goes part by part, first where the two places are alike in brightness.
//
// The photographs are fetched at the first frame that has a `scene` and kept in the module. A stretch whose photograph is not
// there when it would begin stays in the place before it, for all of that stretch, so that nothing is cut in; `ready()`
// waits for them, for a render that is not live. One that fails leaves the viewer's own scene and says nothing.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { grainHash } from '../lib/hash.js';
import { PERSON, personUniforms, strideOf, shapeTexels, SHAPE_W, SHAPE_H, LEG, TURNED } from './apparitions.js';

export const prototype = true;

const K = 91; // the hash's own number for this effect
const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
const smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
/** For the tests: how many numbers have been drawn from the hash, which is what the choosing costs. */
export const work = { hashes: 0 };
const hashOf = (seed, spell, n, f) => {
  work.hashes += 1;
  return grainHash(spell, n, f, seed, K) / 2 ** 32;
};

/** The seconds a change of place takes. */
export const CHANGE = 2;
/** The spells of the visitor's button are numbered from here (lib/render.js, PRESSED), so that none is a blink's. */
const PRESSED = 1000000;
/** The mean light a source is brought to, in levels of 255. */
export const LIGHT = 74;

const WIDTH = 896;
const HEIGHT = 504;

/**
 * The places. `floor` is where somebody can stand, boxes [from u, to u, from v, to v, size at the first v, at the last]: u and
 * v are parts of the photograph's width and height, the feet are at v, and the size is the person's height in parts of the
 * photograph's. `walk` is a way across, [v, size, from u, to u]. `part` is what may be far too large, [u, v, how far
 * round it the place gives way, in heights]. `twice` is a thing that may be there twice: its middle, its half width and height,
 * the middle of the second one and how softly its rim is mixed in; a place with nothing that can be copied cleanly has none.
 * No place is ever folded back on itself: the owner has ruled a mirrored scene out. `page` is where a page hangs: a corner and its two sides.
 */
export const PLACES = [
  { name: 'living-room', floor: [[0.2, 0.3, 0.76, 0.84, 0.56, 0.7]], part: [0.47, 0.34, 0.42], page: [[0.6, 0.2], [0.13, -0.012], [0, 0.24]] },
  { name: 'corridor', floor: [[0.38, 0.4, 0.7, 0.76, 0.36, 0.44], [0.38, 0.46, 0.9, 0.97, 0.66, 0.78]], part: [0.4, 0.62, 0.34], page: [[0.68, 0.28], [0.12, -0.03], [0, 0.3]] },
  { name: 'stairs', floor: [[0.2, 0.3, 0.72, 0.8, 0.5, 0.58], [0.64, 0.7, 0.93, 0.97, 0.6, 0.64]], part: [0.61, 0.57, 0.36], page: [[0.68, 0.2], [0.1, 0.01], [0, 0.22]] },
  { name: 'kitchen', floor: [[0.72, 0.82, 0.93, 0.98, 0.76, 0.82]], part: [0.6, 0.7, 0.5], page: [[0.27, 0.14], [0.1, 0.004], [0, 0.24]] },
  { name: 'waiting-room', floor: [[0.12, 0.2, 0.95, 0.99, 0.74, 0.8], [0.83, 0.89, 0.95, 0.99, 0.74, 0.8]], walk: [1.0, 0.82, -0.15, 1.15], part: [0.61, 0.72, 0.42], twice: [[0.533, 0.08], [0.1005, 0.221], [0.305, 0.08], 0.003], page: [[0.16, 0.12], [0.13, 0], [0, 0.3]] },
  { name: 'street', floor: [[0.1, 0.2, 0.76, 0.8, 0.19, 0.24], [0.35, 0.6, 0.84, 0.92, 0.28, 0.37]], walk: [0.88, 0.33, -0.1, 1.1], part: [0.225, 0.4, 0.36] },
  { name: 'shop', floor: [[0.1, 0.36, 0.94, 0.98, 0.76, 0.8]], walk: [0.97, 0.8, -0.15, 1.15], part: [0.62, 0.62, 0.5], twice: [[0.491, 0.6], [0.0585, 0.118], [0.24, 0.8], 0.004], page: [[0.41, 0.1], [0.11, 0], [0, 0.22]] },
  { name: 'car-park', floor: [[0.3, 0.7, 0.62, 0.68, 0.2, 0.27], [0.24, 0.72, 0.8, 0.9, 0.42, 0.54]], walk: [0.78, 0.4, -0.12, 1.12], part: [0.88, 0.45, 0.4], twice: [[0.87, 0.3], [0.036, 0.4], [0.655, 0.3], 0.003], page: [[0.055, 0.3], [0.075, 0], [0, 0.18]] },
];

/** The viewer's own scene as a place, whose floor nobody has marked: somebody stands to one side, seen whole. */
export const OWN = {
  name: 'own', floor: [[0.2, 0.36, 0.84, 0.94, 0.5, 0.68], [0.64, 0.8, 0.84, 0.94, 0.5, 0.68]], walk: [0.92, 0.62, -0.15, 1.15],
  part: null,
};

/** What is not right: nothing, the other way round, a thing there twice, a part too large, the light from the other side. */
export const WRONGS = ['none', 'mirrored', 'twice', 'large', 'light'];

// ---- when and where ----

/**
 * When change `n` (from 1) of a spell begins, in seconds since the eyes were shut: 0 for the first stretch. Every 7.5 seconds after
 * the first, each up to 0.75 to either side by its own hash, so that a time is had without the ones before it: the button may
 * be held for hours.
 */
export function changeAt(seed, spell, n) {
  if (n < 1) return 0;
  return 2.5 + 7.5 * (n - 1) + (hashOf(seed, spell, n, 1) - 0.5) * (n === 1 ? 1 : 1.5);
}

/** The stretch that has begun last at `shutFor` seconds. */
export function stretchAt(seed, spell, shutFor) {
  let n = Math.max(Math.floor((shutFor - 2.5) / 7.5), 0);
  while (changeAt(seed, spell, n + 1) <= shutFor) n += 1;
  return n;
}

/**
 * Number `k` of a row of `places` without an end, shuffled anew for each length of the list: each length holds each place once,
 * and no place is the same as either of the two before it. `drawn(b, i)` is the hash's number for place `i` of length `b`, and
 * `before` the two places the row follows, or none. Only two lengths are shuffled, however far on `k` is.
 */
function inRow(places, k, drawn, before = []) {
  const count = places.length;
  const shuffled = (b) => {
    const row = [...places];
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(drawn(b, i) * (i + 1));
      [row[i], row[j]] = [row[j], row[i]];
    }
    return row;
  };
  const b = Math.floor(k / count);
  const row = shuffled(b);
  // The swaps are within the first five, so that the last two of a length are had without the lengths before it.
  const last = b > 0 ? shuffled(b - 1).slice(count - 2) : before;
  const first = [0, 1, 2, 3].find((i) => !last.includes(row[i]));
  [row[0], row[first]] = [row[first], row[0]];
  if (row[1] === last.at(-1)) [row[1], row[2]] = [row[2], row[1]];
  return row[k - b * count];
}

const ALL = PLACES.map((_, i) => i);

/** Whether a spell starts in the viewer's own scene: spell 0 and the first press do, and one in five of the others, never two in a row. */
function startsAtHome(seed, spell) {
  if (spell % PRESSED === 0) return true;
  if ((spell - 1) % PRESSED === 0) return false;
  return hashOf(seed, spell, 0, 3) < 0.2 && !startsAtHome(seed, spell - 1);
}

const placed = new Map(); // the places last worked out, by seed, spell and stretch: one frame asks for each several times

/** The place of stretch `n` of a spell: a number in PLACES, or -1 for the viewer's own scene. */
export function placeOf(seed, spell, n) {
  const key = `${seed} ${spell} ${n}`;
  if (!placed.has(key)) {
    if (placed.size > 100) placed.clear();
    placed.set(key, chosenPlace(seed, spell, n));
  }
  return placed.get(key);
}

function chosenPlace(seed, spell, n) {
  if (n === 0 && startsAtHome(seed, spell)) return -1;
  if (n <= 1) return inRow(ALL, 2 * spell + n, (b, i) => hashOf(seed, b, i, 2));
  // With the button held, a row of the spell's own: every place but the one the next spell starts in.
  const next = placeOf(seed, spell + 1, 0);
  return inRow(ALL.filter((i) => i !== next), n - 2, (b, i) => hashOf(seed, spell, 16 * b + i, 4), [placeOf(seed, spell, 0), placeOf(seed, spell, 1)]);
}

const placeAt = (i) => (i < 0 ? OWN : PLACES[i]);

/** What is not right in stretch `n`. In the viewer's own scene there is always one thing. */
export function wrongOf(seed, spell, n) {
  const i = placeOf(seed, spell, n);
  const u = hashOf(seed, spell, n, 5);
  // Something is there twice only where a thing is known that can be.
  const can = WRONGS.slice(1).filter((wrong) => wrong !== 'twice' || placeAt(i).twice);
  if (i < 0) return can[Math.floor(can.length * u)];
  return u < 0.25 ? 'none' : can[Math.floor((can.length * (u - 0.25)) / 0.75)];
}

/** The colours of their clothes, in linear light under a full light: dark blue, brown, grey, wine, green (guessed). */
const DYES = [[0.03, 0.042, 0.07], [0.075, 0.048, 0.03], [0.055, 0.053, 0.05], [0.08, 0.026, 0.028], [0.035, 0.05, 0.033]];

/** The hem of each build's coat or jacket over its trousers, in parts of its height, read off its outline; none under a dress. */
const HEMS = [0.13, 0.07, 0.26, -1, 0.43];

/** Who comes with stretch `n`, before anybody is carried over: null for nobody. `from` is the stretch they came with. */
export function personOf(seed, spell, n) {
  const u = (f) => hashOf(seed, spell, n, f);
  const i = placeOf(seed, spell, n);
  const place = placeAt(i);
  if (i >= 0 && u(10) > 0.8) return null;
  const doing = u(11);
  const act = place.walk && doing < 0.35 ? 'walks' : doing < 0.7 ? 'looks away' : 'stands';
  return {
    from: n, act,
    // Mostly in an ordinary coat or a jacket: the hat and the long dress are rarer, and the hood, which reads as a story's, is left out.
    build: u(12) < 0.1 ? 0 : u(12) < 0.5 ? 2 : u(12) < 0.65 ? 3 : 4,
    dye: Math.min(Math.floor(DYES.length * u(26)), DYES.length - 1),
    facing: u(13) < 0.5 ? -1 : 1,
    turned: act === 'looks away' || u(14) < 0.6,
    floor: Math.floor(u(15) * place.floor.length), across: u(16), deep: u(17),
    along: 0.25 * u(18), breath: [3.6 + 2 * u(19), 7 + 4 * u(20), 6.2831853 * u(21)], phase: u(22), when: 0.6 + 1.6 * u(23),
    solid: 0.9, carries: u(25) < 0.55,
  };
}

// ---- the view ----

/** How far down the frame the head of somebody is held in a frame too low for the whole photograph: clear of the view's wandering. */
const HEAD = 0.16;

/** The part of a source seen in a frame of `width` by `height`: its middle and size in parts of the source. A photograph covers the
 *  frame. It is cropped round the person where the frame is upright, and with their head in it where the frame is low. */
export function windowOf(i, person, width, height) {
  if (i < 0) return { u: 0.5, v: 0.5, wide: 1, high: 1 };
  const scale = Math.max(width / WIDTH, height / HEIGHT);
  const wide = width / (WIDTH * scale);
  const high = height / (HEIGHT * scale);
  let u = 0.5;
  if (person && wide < 0.9) {
    if (person.act !== 'walks') {
      const [a, b] = PLACES[i].floor[person.floor];
      u = a + (b - a) * person.across;
    }
  }
  let v = 0.5;
  if (person && high < 0.9) {
    const [a, b, small, large] = person.act === 'walks' ? [PLACES[i].walk[0], PLACES[i].walk[0], PLACES[i].walk[1], PLACES[i].walk[1]] : PLACES[i].floor[person.floor].slice(2);
    const top = a + (b - a) * person.deep - (small + (large - small) * person.deep);
    v = Math.min(0.5, top + (0.5 - HEAD) * high); // no lower than the middle, and up as far as the head asks
  }
  return { u: clamp(u, wide / 2, 1 - wide / 2), v: clamp(v, high / 2, 1 - high / 2), wide, high };
}

/** The view at `t` seconds of a stretch: its closeness and its middle, in parts of the window: closer, and to one side. */
export function viewOf(seed, spell, n, t) {
  const side = hashOf(seed, spell, n, 30) < 0.5 ? -1 : 1;
  const zoom = 1.07 + 0.09 * (0.5 - 0.5 * Math.cos((Math.PI * t) / 16));
  const room = 0.5 - 0.5 / zoom;
  const start = 6.2831853 * hashOf(seed, spell, n, 31);
  return { zoom, x: 0.9 * room * side * Math.sin((2 * Math.PI * t) / 42 + 0.25 * start), y: 0.6 * room * Math.sin((2 * Math.PI * t) / 50 + start) };
}

/** A source's (u, v) in the frame's pixels. */
export function toFrame(u, v, win, view, mirrored, width, height) {
  let x = (u - win.u) / win.wide + 0.5;
  const y = (v - win.v) / win.high + 0.5;
  if (mirrored) x = 1 - x;
  return [((x - 0.5 - view.x) * view.zoom + 0.5) * width, ((y - 0.5 - view.y) * view.zoom + 0.5) * height];
}

// ---- who is where ----

/** Somebody in stretch `s` at `t` seconds of it: where the feet are and the height, in pixels, and the stride; null once gone. */
export function standsAt(seed, spell, s, person, t, width, height) {
  const place = placeAt(s.i);
  const mirrored = s.wrong === 'mirrored';
  const view = viewOf(seed, spell, s.n, t);
  const tall = (height / s.win.high) * view.zoom;
  if (person.act === 'walks' && place.walk) {
    const [v, size, from, to] = place.walk;
    const right = person.facing > 0;
    const pace = Math.min(0.5, 0.23 / size); // heights a second: somebody near, who fills the frame, strolls
    const wide = s.i < 0 ? width / height : WIDTH / HEIGHT;
    // Already on the way when the eyes shut, a little inside the window.
    const edge = right ? s.win.u - s.win.wide * (0.5 - person.along) : s.win.u + s.win.wide * (0.5 - person.along);
    const u = edge + ((right ? 1 : -1) * pace * size * t) / wide;
    if (u < from || u > to) return null;
    const [x, y] = toFrame(u, v, s.win, view, mirrored, width, height);
    const steps = pace / 0.29;
    const half = Math.min(Math.asin(Math.min(pace / (steps * 2 * LEG), 1)), 0.45);
    const phase = Math.PI * steps * t + 6.2831853 * person.phase;
    return { x, y, size: size * tall, facing: mirrored ? -person.facing : person.facing, crossing: { front: 0, phase, ease: 1, stride: strideOf(phase, half) } };
  }
  const [a, b, top, low, small, large] = place.floor[person.floor] ?? place.floor[0];
  const [x, y] = toFrame(a + (b - a) * person.across, top + (low - top) * person.deep, s.win, view, mirrored, width, height);
  return { x, y, size: (small + (large - small) * person.deep) * tall, facing: mirrored ? -person.facing : person.facing, crossing: null };
}

/** Whether somebody whose feet are at (x, y) of the frame can go on standing there once stretch `s` has come. */
function takes(seed, spell, s, at, width, height) {
  const view = viewOf(seed, spell, s.n, 1);
  const mirrored = s.wrong === 'mirrored';
  return placeAt(s.i).floor.some(([a, b, top, low, small, large]) => {
    const [x0, y0] = toFrame(a, top, s.win, view, mirrored, width, height);
    const [x1, y1] = toFrame(b, low, s.win, view, mirrored, width, height);
    const tall = (height / s.win.high) * view.zoom;
    const slack = 0.05 * height;
    return at.x > Math.min(x0, x1) - slack && at.x < Math.max(x0, x1) + slack && at.y > y0 - slack && at.y < y1 + slack
      && at.size > 0.75 * small * tall && at.size < 1.35 * large * tall;
  });
}

/**
 * What is drawn at `shutFor` seconds of a spell in a frame of `width` by `height`: `now`, the stretch on show ({ n, i, own, win,
 * t, wrong }: its number, its place or -1, who came with it, its window, how long it has lasted and what is not right); `last`, the
 * one before while the change runs, or null; `gone`, how far the change has gone; and `who` and `whoLast`, who is in each
 * ({ person, home, carried }, home the stretch they came with) or null. `has(n, i)` says whether the photograph of stretch `n`,
 * place `i`, can be drawn: a stretch that has none stays in the one before it, and a first stretch in the viewer's own scene.
 * It costs the same at any second.
 */
export function planOf(seed, spell, shutFor, width, height, has = () => true) {
  const drawable = (n) => {
    // Each place comes round within two lengths of its row, so past those only the first two stretches are left to look at.
    for (let k = n; k > 0; k = k > 1 && k <= n - 2 * ALL.length ? 1 : k - 1) if (has(k, placeOf(seed, spell, k))) return k;
    return 0;
  };
  const stretchOf = (n) => {
    const chosen = placeOf(seed, spell, n);
    const i = chosen >= 0 && has(n, chosen) ? chosen : -1;
    const own = personOf(seed, spell, n);
    return { n, i, own, win: windowOf(i, own, width, height), t: shutFor - changeAt(seed, spell, n), wrong: i < 0 && chosen >= 0 ? 'mirrored' : wrongOf(seed, spell, n) };
  };
  // Somebody is carried over only into a stretch of an odd number, so that who is there does not hang on all who came before.
  const whoIn = (s) => {
    if (s.n % 2 === 1) {
      const from = stretchOf(drawable(s.n - 1));
      if (from.own && from.own.act !== 'walks' && from.own.carries) {
        // Judged at the middle of the change, a moment the whole stretch shares.
        const then = changeAt(seed, spell, s.n) + CHANGE / 2;
        const at = standsAt(seed, spell, from, from.own, then - changeAt(seed, spell, from.n), width, height);
        if (at && takes(seed, spell, s, at, width, height)) return { person: from.own, home: from, carried: true };
      }
    }
    return s.own ? { person: s.own, home: s, carried: false } : null;
  };
  const n = stretchAt(seed, spell, shutFor);
  const at = drawable(n);
  const now = stretchOf(at);
  const gone = at === n && n > 0 ? clamp((shutFor - changeAt(seed, spell, n)) / CHANGE, 0, 1) : 1;
  const last = gone < 1 ? stretchOf(drawable(n - 1)) : null;
  return { n, now, last, gone, who: whoIn(now), whoLast: last ? whoIn(last) : null };
}

// ---- the photographs ----

/** The milliseconds a photograph has to come in. */
const WAIT = 20000;

const photographs = PLACES.map(() => ({ bytes: null, done: false }));
let loading = null;

async function load(place, kept) {
  try {
    // One that does not come within WAIT has failed: a save waits for them.
    const answer = await fetch(new URL(`../scenes/dream/${place.name}.jpg`, import.meta.url), { signal: AbortSignal.timeout(WAIT) });
    if (!answer.ok) return;
    const bitmap = await createImageBitmap(await answer.blob(), { colorSpaceConversion: 'none' });
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(bitmap, 0, 0, WIDTH, HEIGHT);
    bitmap.close();
    kept.bytes = context.getImageData(0, 0, WIDTH, HEIGHT).data;
  } catch { /* the viewer's own scene goes on in its place */ } finally {
    kept.done = true;
  }
}

/** Fetches the photographs, once, and resolves when each has come or failed. */
export function ready() {
  loading ??= Promise.all(PLACES.map((place, i) => load(place, photographs[i]))).then(() => undefined);
  return loading;
}

/** For the tests: the last frame drawn, { spell, shutFor, stretch, place, person, wrong, page, change }. */
export const seen = { spell: null, shutFor: null, stretch: null, place: null, person: null, wrong: null, page: false, change: 1 };

// ---- the shaders ----

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() { outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0); }`;

// The source small: each texel the mean of 8 by 8 places in its part of the source.
const LOW_W = 64;
const LOW_H = 36;
const LOW = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  vec2 size = vec2(textureSize(uImage, 0));
  vec3 sum = vec3(0.0);
  for (int j = 0; j < 8; j++) for (int i = 0; i < 8; i++) {
    vec2 at = (floor(gl_FragCoord.xy) + (vec2(i, j) + 0.5) / 8.0) / vec2(${LOW_W}.0, ${LOW_H}.0);
    sum += texelFetch(uImage, ivec2(at * size), 0).rgb;
  }
  outColour = vec4(sum / 64.0, 1.0);
}`;

const MEAN = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  vec3 sum = vec3(0.0);
  for (int j = 0; j < ${LOW_H}; j++) for (int i = 0; i < ${LOW_W}; i++) sum += texelFetch(uImage, ivec2(i, j), 0).rgb;
  outColour = vec4(sum / ${LOW_W * LOW_H}.0, 1.0);
}`;

// The coarse light: the small source spread wide, so that it holds where the light is and no shape of a thing.
const WIDE = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy), last = ivec2(${LOW_W - 1}, ${LOW_H - 1});
  vec4 sum = vec4(0.0);
  for (int j = -14; j <= 14; j++) for (int i = -20; i <= 20; i++) {
    float w = exp(-(float(i * i) / 162.0 + float(j * j) / 82.0));
    sum += w * vec4(texelFetch(uImage, clamp(here + ivec2(i, j), ivec2(0), last), 0).rgb, 1.0);
  }
  outColour = vec4(sum.rgb / sum.a, 1.0);
}`;

// What is seen of somebody's clothes: the people's shader takes most of the light of a ground it is handed, so the ground here
// is their cloth in the light where they stand. It is rounded by the distance from their outline, so that they are a body and not
// a cut-out, lighter on the side the light comes from and darker toward the floor, with a few soft folds.
// Somebody carried over a change is lit by both places, the one that goes and the one that comes, by how far it has gone.
const CLOTH = `
uniform sampler2D uWide;      // the coarse light of the place
uniform sampler2D uWideWas;   // and of the place before it, while a change runs
uniform vec2 uAtWas;
uniform bool uFlipWas;
uniform float uGone;          // 1 for the place alone
uniform sampler2D uShape;     // shapeTexels of their build
uniform vec2 uAt;             // their middle in the source, parts of it
uniform vec3 uSpot;           // their feet and height, pixels
uniform float uFacing;
uniform vec3 uDye;            // the cloth, linear
uniform float uLeft;          // what the shader leaves of the light
uniform bool uFlip;           // the light falls from the other side than in the source
uniform int uFolds;
uniform float uHem;           // the height of their coat's or jacket's hem: under it, dark trousers and shoes
out vec4 outColour;
${COLOUR_GLSL}
${HASH_GLSL}
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  ivec2 c = ivec2(i);
  vec4 v = vec4(grainHash(c.x, c.y, 0, uFolds, 93), grainHash(c.x + 1, c.y, 0, uFolds, 93), grainHash(c.x, c.y + 1, 0, uFolds, 93), grainHash(c.x + 1, c.y + 1, 0, uFolds, 93)) / 4294967296.0;
  return mix(mix(v.x, v.y, f.x), mix(v.z, v.w, f.x), f.y);
}
vec3 lightRound(sampler2D wide, vec2 at, bool flips) {
  vec2 aside = vec2(flips ? -0.22 : 0.22, 0.0);
  return vec3(dot(srgbToLinear(texture(wide, at).rgb), LUMINANCE), dot(srgbToLinear(texture(wide, at - aside).rgb), LUMINANCE), dot(srgbToLinear(texture(wide, at + aside).rgb), LUMINANCE));
}
// The distance from the outline at q, x across and y up from the feet, in parts of their height: below 0 inside.
float far(vec2 q) {
  vec2 at = clamp(vec2(q.x * 256.0 + ${SHAPE_W / 2}.0, ${SHAPE_H - 8}.0 - q.y * 256.0) - 0.5, vec2(0.0), vec2(${SHAPE_W - 1}.0, ${SHAPE_H - 1}.0));
  vec2 low = min(floor(at), vec2(${SHAPE_W - 2}.0, ${SHAPE_H - 2}.0)), f = at - low;
  float v[4];
  for (int k = 0; k < 4; k++) {
    vec4 t = texelFetch(uShape, ivec2(low) + ivec2(k & 1, k >> 1), 0) * 255.0;
    v[k] = ((t.r * 256.0 + t.g) / 65535.0 - 0.5) * 0.5;
  }
  return mix(mix(v[0], v[1], f.x), mix(v[2], v[3], f.x), f.y);
}
void main() {
  vec2 q = vec2(gl_FragCoord.x - uSpot.x, uSpot.y - gl_FragCoord.y) / uSpot.z;
  if (abs(q.x) > 0.35 || q.y < -0.1 || q.y > 1.1) { outColour = vec4(0.0, 0.0, 0.0, 1.0); return; }
  // The light where they stand, to their left and to their right.
  vec3 round = lightRound(uWide, uAt, uFlip);
  if (uGone < 1.0) round = mix(lightRound(uWideWas, uAtWas, uFlipWas), round, uGone);
  float here = round.x, left = round.y, right = round.z;
  q.x *= uFacing;
  const float e = 0.012;
  float d = far(q);
  vec2 g = vec2(far(q + vec2(e, 0.0)) - far(q - vec2(e, 0.0)), far(q + vec2(0.0, e)) - far(q - vec2(0.0, e))) / (2.0 * e);
  g.x *= uFacing;
  g.y *= smoothstep(0.76, 0.84, q.y); // a hem has no lit underside
  float deep = smoothstep(0.0, 0.1, -d);
  vec3 n = normalize(vec3(0.75 * g * (1.0 - deep), 0.55 + 0.6 * deep));
  float fold = noise(vec2(q.x * 26.0 + 3.0 * noise(q * vec2(5.0, 4.0)), q.y * 5.0)) - 0.5;
  n.x += 0.4 * fold * smoothstep(0.82, 0.7, q.y);
  // From the brighter side, and from before them where the two are alike: it goes over smoothly as they walk or the light moves.
  float lean = 6.0 * (right - left) / (right + left + 0.02);
  vec3 light = normalize(vec3(0.75 * lean / sqrt(1.0 + lean * lean), 0.45, 0.45));
  float lit = 0.18 + 1.35 * max(dot(normalize(n), light), 0.0);
  lit *= mix(0.5, 1.05, smoothstep(0.0, 0.7, q.y));
  vec3 dye = mix(vec3(0.028, 0.027, 0.03), uDye, smoothstep(uHem - 0.006, uHem + 0.006, q.y));
  dye *= mix(0.35, 1.0, smoothstep(0.022, 0.034, q.y + (uHem > 0.0 ? 0.0 : 1.0)));
  vec3 cloth = dye * lit * clamp(here * 1.9, 0.12, 0.36);
  cloth = mix(cloth, vec3(0.011, 0.008, 0.006) * lit, smoothstep(0.85, 0.88, q.y)); // the head, dark as hair
  outColour = vec4(clamp(linearToSrgb(cloth / uLeft), 0.0, 1.0), 1.0);
}`;

const STAGE = `
uniform sampler2D uSharp;     // the source, read between texels
uniform sampler2D uLow;       // the source small
uniform sampler2D uMean;      // its mean, one texel
uniform sampler2D uWide;      // its coarse light
uniform vec2 uSize;           // the frame, pixels
uniform vec2 uSource;         // the source, pixels
uniform vec2 uMiddle;         // the window's middle and size, parts of the source
uniform vec2 uSpan;
uniform vec3 uView;           // the view's middle, off the window's, and its closeness
uniform bool uMirrored;
uniform bool uDouble;         // one thing is there twice
uniform vec2 uThing;          // its middle, its half width and height, and the middle of the second one, parts of the source
uniform vec2 uReach;
uniform vec2 uTwice;
uniform float uFeather;       // how far in from its rim it is mixed into where it is, parts of the source's height
uniform float uLarge;         // how many times larger the part is, 1 for none
uniform vec3 uPart;           // the part's middle, and how far it reaches (parts of the source's height)
uniform float uOther;         // how much of the light comes from the other side
uniform bool uPaged;          // a page: its corner and its sides
uniform vec2 uCorner;
uniform vec2 uAcross;
uniform vec2 uDown;
uniform int uWriting;         // the writing's own number
uniform vec3 uFeet;           // somebody's feet and height, pixels; height 0 for nobody
uniform float uFootDark;     // how dark the floor is under them
out vec4 outColour;
${HASH_GLSL}
const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);

// Read between texels by a curve through four each way (Catmull-Rom), in nine filtered reads, so that a closer view stays clear.
vec3 crisp(vec2 uv) {
  vec2 at = uv * uSource;
  vec2 mid = floor(at - 0.5) + 0.5;
  vec2 f = at - mid;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  vec2 w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2;
  vec2 p0 = (mid - 1.0) / uSource, p3 = (mid + 2.0) / uSource, p12 = (mid + w2 / w12) / uSource;
  vec3 c = texture(uSharp, p12).rgb * w12.x * w12.y;
  c += texture(uSharp, vec2(p0.x, p12.y)).rgb * w0.x * w12.y + texture(uSharp, vec2(p3.x, p12.y)).rgb * w3.x * w12.y;
  c += texture(uSharp, vec2(p12.x, p0.y)).rgb * w12.x * w0.y + texture(uSharp, vec2(p12.x, p3.y)).rgb * w12.x * w3.y;
  c += texture(uSharp, p0).rgb * w0.x * w0.y + texture(uSharp, vec2(p3.x, p0.y)).rgb * w3.x * w0.y;
  c += texture(uSharp, vec2(p0.x, p3.y)).rgb * w0.x * w3.y + texture(uSharp, p3).rgb * w3.x * w3.y;
  // What a closer view takes from the finest detail is given back.
  vec2 o = 1.1 / uSource;
  vec3 round = 0.25 * (texture(uSharp, uv + vec2(o.x, 0.0)).rgb + texture(uSharp, uv - vec2(o.x, 0.0)).rgb + texture(uSharp, uv + vec2(0.0, o.y)).rgb + texture(uSharp, uv - vec2(0.0, o.y)).rgb);
  return max(c + 0.45 * clamp(c - round, -0.12, 0.12), 0.0);
}
vec3 low(vec2 uv) { return texture(uLow, uv).rgb; }
float wide(vec2 uv) { return dot(texture(uWide, uv).rgb, LUM); }

// Marks in rows that look like writing and are none: up to three strokes in each cell, by the hash.
float stroke(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0));
}
float writing(vec2 q, float soft) {
  float rows = 13.0, across = 21.0;
  vec2 g = vec2((q.x - 0.1) / 0.8 * across, (q.y - 0.08) / 0.84 * rows);
  if (g.x < 0.0 || g.y < 0.0 || g.x >= across || g.y >= rows) return 0.0;
  bool head = g.y < 2.0;
  if (head) g = vec2(g.x * 0.5, g.y * 0.5);
  ivec2 cell = ivec2(floor(g));
  int row = head ? 40 : cell.y;
  float ends = float(grainHash(row, 0, 1, uWriting, 91)) / 4294967296.0;
  if (float(cell.x) > (head ? 7.0 : across * (0.72 + 0.28 * ends))) return 0.0;
  uint h = grainHash(cell.x, row, 2, uWriting, 91);
  if ((h & 7u) == 0u) return 0.0; // a gap between words
  vec2 p = fract(g);
  p = vec2((p.x - 0.12) / 0.76, (p.y - 0.2) / 0.6);
  float d = 9.0;
  for (int k = 0; k < 3; k++) {
    uint m = h >> (4 + 6 * k);
    vec2 a = vec2(float(m & 1u), 0.5 * float((m >> 1) % 3u));
    vec2 b = vec2(float((m >> 3) & 1u), 0.5 * float((m >> 4) % 3u));
    d = min(d, stroke(p, a, b));
  }
  return 1.0 - smoothstep(0.04, 0.05 + soft, d);
}

vec3 place(vec2 uv) {
  float tall = uSource.x / uSource.y;
  if (uLarge > 1.0) {
    // The part and what is near it are drawn larger, less and less out to where the rest of the place is as it was.
    vec2 off = (uv - uPart.xy) * vec2(tall, 1.0);
    float r = length(off) / uPart.z;
    if (r < 1.0) {
      // The place read at r * mix(1 / uLarge, 1, r^2 (3 - 2r)): always growing with r, so that nothing folds.
      uv = uPart.xy + (uv - uPart.xy) * mix(1.0 / uLarge, 1.0, r * r * (3.0 - 2.0 * r));
    }
  }
  vec3 c = crisp(uv);
  if (uDouble) {
    // The thing again beside itself, the same way round and the same size, and its shadow where it is.
    vec2 rim = (uReach - abs(uv - uTwice)) * vec2(tall, 1.0);
    float in2 = min(rim.x, rim.y);
    c *= 1.0 - 0.4 * smoothstep(-0.03, 0.0, in2);
    if (in2 > 0.0) c = mix(c, crisp(uv - uTwice + uThing), smoothstep(0.0, uFeather, in2));
  }
  if (uPaged) {
    vec2 d = uv - uCorner;
    float det = uAcross.x * uDown.y - uAcross.y * uDown.x;
    vec2 q = vec2(d.x * uDown.y - d.y * uDown.x, uAcross.x * d.y - uAcross.y * d.x) / det;
    vec2 px = vec2(1.0) / (vec2(length(uAcross * uSource), length(uDown * uSource)));
    vec2 in2 = smoothstep(-px, px, q) * (1.0 - smoothstep(1.0 - px, 1.0 + px, q));
    float inside = in2.x * in2.y;
    vec2 s = smoothstep(vec2(-0.05), vec2(0.05), q - 0.03) * (1.0 - smoothstep(vec2(0.97), vec2(1.07), q - 0.03));
    c *= 1.0 - 0.35 * s.x * s.y * (1.0 - inside); // its shadow on the wall
    if (inside > 0.0) {
      vec3 light = 0.5 * low(uv) + 0.5 * texture(uLow, uCorner + 0.5 * (uAcross + uDown)).rgb;
      float l = dot(light, LUM);
      vec3 paper = min(mix(vec3(l), light, 0.4) * 1.2 + 0.06, vec3(0.9)) * vec3(1.0, 0.98, 0.91);
      float cell = 21.0 / 0.8 / length(uAcross * uSource);
      paper *= 1.0 - 0.66 * writing(q, clamp(1.3 * cell, 0.06, 0.4));
      paper *= 0.97 + 0.03 * smoothstep(0.0, 0.02, abs(q.y - 0.5));
      c = mix(c, paper, inside);
    }
  }
  return c;
}

void main() {
  vec2 w = (gl_FragCoord.xy / uSize - 0.5) / uView.z + uView.xy + 0.5;
  if (uMirrored) w.x = 1.0 - w.x;
  vec2 uv = uMiddle + (w - 0.5) * uSpan;
  vec3 c = place(uv);
  if (uOther > 0.0) {
    float ratio = clamp((wide(vec2(1.0 - uv.x, uv.y)) + 0.03) / (wide(uv) + 0.03), 0.4, 2.3);
    c *= mix(1.0, ratio, uOther);
  }
  float mean = dot(texelFetch(uMean, ivec2(0), 0).rgb, LUM);
  float l = dot(c, LUM);
  c = max(l + 1.3 * (c - l), 0.0);
  c *= clamp(${(LIGHT / 255).toFixed(5)} / max(mean, 0.02), 0.25, 2.0) * pow((l + 0.03) / (mean + 0.03), 0.14);
  c *= vec3(1.06, 1.0, 0.9);
  // The brightest are held under white, so that a window stays a window.
  c = mix(c, 0.72 + 0.24 * (1.0 - exp(-(c - 0.72) / 0.24)), step(0.72, c));
  if (uFeet.z > 0.0) {
    vec2 f = (gl_FragCoord.xy - uFeet.xy) / uFeet.z;
    c *= 1.0 - uFootDark * exp(-dot(f * vec2(7.0, 30.0), f * vec2(7.0, 30.0)));
  }
  outColour = vec4(c, 1.0);
}`;

// The change of place. Each part of the frame has its own moment: the sides before the middle, parts alike in brightness first.
const TURN = `
uniform sampler2D uImage;
uniform sampler2D uNext;
uniform vec2 uSize;
uniform float uGone;          // 0 to 1
uniform int uSeed;
out vec4 outColour;
${HASH_GLSL}
float noise(vec2 p, int k) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  ivec2 c = ivec2(i);
  vec4 v = vec4(grainHash(c.x, c.y, k, uSeed, 92), grainHash(c.x + 1, c.y, k, uSeed, 92), grainHash(c.x, c.y + 1, k, uSeed, 92), grainHash(c.x + 1, c.y + 1, k, uSeed, 92)) / 4294967296.0;
  return mix(mix(v.x, v.y, f.x), mix(v.z, v.w, f.x), f.y);
}
void main() {
  vec2 p = gl_FragCoord.xy / uSize;
  vec3 now = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb;
  vec3 next = texelFetch(uNext, ivec2(gl_FragCoord.xy), 0).rgb;
  float a = 0.0, b = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 at = p + vec2(i, j) * vec2(0.018, 0.032);
    a += dot(texture(uImage, at).rgb, vec3(0.3333)) / 9.0;
    b += dot(texture(uNext, at).rgb, vec3(0.3333)) / 9.0;
  }
  float away = clamp(length((p - 0.5) * vec2(1.7, 1.3)), 0.0, 1.0);
  float big = noise(p * vec2(6.0, 4.0), 1) * 0.7 + noise(p * vec2(17.0, 10.0), 2) * 0.3;
  float when = 0.42 * (1.0 - away) + 0.33 * big + 0.25 * clamp(3.0 * abs(a - b), 0.0, 1.0);
  // The moments are spread over the whole change, so that as much of the frame turns in one frame as in another, and each part
  // takes 0.55 of it.
  float x = clamp((uGone - 0.45 * smoothstep(0.1, 0.72, when)) / 0.55, 0.0, 1.0);
  float w = mix(x, x * x * (3.0 - 2.0 * x), 0.15);
  outColour = vec4(mix(now, next, w), 1.0);
}`;

const LAY = `
uniform sampler2D uImage;     // the input
uniform sampler2D uDream;
uniform float uAmount;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  outColour = vec4(mix(texelFetch(uImage, here, 0).rgb, clamp(texelFetch(uDream, here, 0).rgb, 0.0, 1.0), uAmount), 1.0);
}`;

// A gpu -> what is kept from render to render, since a still picture makes a session for every draw: `places` and `shapes`, the
// photographs and the outlines as textures, and `looks`, for each seed the spell it drew last and which of its stretches
// began without their photograph (`late`). Those stay without it for the rest of that look, so that nothing is cut in.
const TABLES = new WeakMap();

export default {
  name: 'internal-hallucination',
  prototype,
  ready,
  index: 'https://effectindex.com/effects/internal-hallucination',
  title: 'Internal hallucination',
  summary:
    'A waking dream over the whole frame: the viewer\'s own scene in the light of an evening, or an ordinary place that is somewhere else, with somebody in it who is not there and one thing that is not right. After a few seconds the place has become another. Drawn by the page\'s own code from the frame and from photographs that are in the public domain; every figure is guessed.',
  flicker: false,
  built_to:
    'the owner\'s word of 2026-12-24, that it feels like dreaming while awake, vivid and like real life, and the descriptions of closed-eye scenes the order FX-91 links',
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How much of the frame is the dream: 0 leaves the input, 1 draws the dream alone.', strength: true },
  ],
  create(gpu, { seed = 0 } = {}) {
    const copy = gpu.program('internal-hallucination/copy', COPY);
    const lower = gpu.program('internal-hallucination/low', LOW);
    const average = gpu.program('internal-hallucination/mean', MEAN);
    const spread = gpu.program('internal-hallucination/wide', WIDE);
    const dress = gpu.program('internal-hallucination/cloth', CLOTH);
    const stage = gpu.program('internal-hallucination/stage', STAGE);
    const turn = gpu.program('internal-hallucination/turn', TURN);
    const lay = gpu.program('internal-hallucination/lay', LAY);
    const drawPerson = gpu.program('apparitions/person', PERSON);
    if (!TABLES.has(gpu)) TABLES.set(gpu, { places: new Map(), shapes: new Map(), looks: new Map() });
    const { places, shapes, looks } = TABLES.get(gpu);

    /** A source made ready to be read: sharp, small and its mean. */
    const readied = (texture, width, height, make) => {
      const sharp = make(width, height, 'rgba16f');
      const low = make(LOW_W, LOW_H, 'rgba16f');
      const mean = make(1, 1, 'rgba16f');
      const wide = make(LOW_W, LOW_H, 'rgba16f');
      gpu.pass({ program: copy, inputs: { uImage: texture }, target: sharp });
      gpu.pass({ program: lower, inputs: { uImage: texture }, target: low });
      gpu.pass({ program: average, inputs: { uImage: low }, target: mean });
      gpu.pass({ program: spread, inputs: { uImage: low }, target: wide });
      return { sharp, low, mean, wide, width, height };
    };

    const photograph = (i) => {
      if (!places.has(i)) {
        const bytes = gpu.acquire(WIDTH, HEIGHT, 'rgba8');
        gpu.upload(bytes, WIDTH, HEIGHT, photographs[i].bytes);
        places.set(i, readied(bytes, WIDTH, HEIGHT, gpu.create));
        gpu.release(bytes);
      }
      return places.get(i);
    };

    const shapeTexture = (build, view) => {
      const key = `${build} ${view}`;
      if (!shapes.has(key)) {
        const texture = gpu.create(SHAPE_W, SHAPE_H, 'rgba8');
        gpu.upload(texture, SHAPE_W, SHAPE_H, shapeTexels(build, view));
        shapes.set(key, texture);
      }
      return shapes.get(key);
    };

    /** Whether the photograph of a stretch can be drawn in this look: it had come when the stretch was first drawn. */
    const hasBy = (spell, shutFor) => {
      let look = looks.get(seed);
      if (!look || look.spell !== spell || shutFor < look.shutFor) looks.set(seed, (look = { spell, late: new Set() })); // another look
      look.shutFor = shutFor;
      return (n, i) => {
        if (i >= 0 && !photographs[i].bytes) look.late.add(n);
        return i < 0 || !look.late.has(n);
      };
    };

    /** What the person's shader is told, `spot` from `stands`. */
    const uniformsOf = (person, spot, t, height) => {
      const [breath, shift, phase] = person.breath;
      const walks = spot.crossing !== null;
      const looked = person.act === 'looks away' ? smooth((t - person.when) / 1.4) : 1;
      const view = person.turned && !walks ? 'turned' : 'front';
      return personUniforms({
        e: { build: person.build, smoke: [person.phase, person.across] }, walks, crossing: spot.crossing,
        x: spot.x, y: spot.y - 0.8 * spot.size, size: spot.size, turn: 0, share: person.solid, soft: 0, come: 1, lum: 1,
        facing: spot.facing, slim: 1, longer: 1, view,
        head: view === 'turned' ? -TURNED * looked : 0,
        lean: 0.005 * Math.sin((2 * Math.PI * t) / shift + 2 * phase), rise: 0.003 * Math.sin((2 * Math.PI * t) / breath + phase), eyes: 0, time: t,
      }, Math.max(0.0012 * height, 0.7), 0); // of a frame 0 high, so that the cloth is read where it is and not spread
    };

    return {
      apply({ input, output, values, info, width, height }) {
        const amount = values.amount;
        const temps = [];
        const take = (w, h, format) => { const t = gpu.acquire(w, h, format); temps.push(t); return t; };
        const spell = info?.spell ?? 0;
        const shutFor = Math.max(info?.shutFor ?? info?.seconds ?? 0, 0);
        const scene = info?.scene ?? input;
        if (info?.scene) ready();

        const { n, now, last, gone, who, whoLast } = planOf(seed, spell, shutFor, width, height, info?.waited ? (n, i) => i < 0 || Boolean(photographs[i].bytes) : hasBy(spell, shutFor));

        let home = null;
        const sourceOf = (i) => (i >= 0 ? photograph(i) : (home ??= readied(scene, width, height, take)));

        /** Somebody drawn on `ground`, in the light of stretch `s`, and of `was` as well while the one becomes the other. */
        const withPerson = (ground, found, s, was = null) => {
          if (!found?.spot) return ground;
          const { person, spot, t } = found;
          const walks = spot.crossing !== null;
          const target = take(width, height, 'rgba16f');
          const shape = shapeTexture(person.build, walks ? 'side' : person.turned ? 'turned' : 'front');
          const cloth = take(width, height, 'rgba16f');
          const across = clamp(spot.x / width, 0, 1);
          const flips = (q) => (q.wrong === 'mirrored') !== (q.wrong === 'light');
          const atIn = (q) => [clamp(q.win.u + ((flips(q) ? 1 - across : across) - 0.5) * q.win.wide, 0, 1), clamp((spot.y - 0.5 * spot.size) / height, 0, 1)];
          const other = was ?? s;
          gpu.pass({
            program: dress,
            inputs: { uWide: sourceOf(s.i).wide, uWideWas: sourceOf(other.i).wide, uShape: shape },
            uniforms: {
              uAt: atIn(s), uFlip: flips(s), uAtWas: atIn(other), uFlipWas: flips(other), uGone: was ? gone : 1,
              uSpot: [spot.x, spot.y, spot.size], uFacing: spot.facing, uDye: DYES[person.dye], uLeft: 1 - person.solid, uFolds: 1 + Math.floor(1e6 * person.phase), uHem: HEMS[person.build],
            },
            target: cloth,
          });
          gpu.pass({ program: drawPerson, inputs: { uImage: ground, uGround: cloth, uShape: shape, uSide: shape }, uniforms: uniformsOf(person, spot, t, height), target });
          return target;
        };
        const spotOf = (found) => {
          if (!found) return null;
          const t = shutFor - changeAt(seed, spell, found.home.n);
          return { person: found.person, t, spot: standsAt(seed, spell, found.home, found.person, t, width, height) };
        };

        /** One stretch drawn, with `found` in it where they are given. */
        const drawStretch = (s, found, floorOnly) => {
          const source = sourceOf(s.i);
          const place = placeAt(s.i);
          const view = viewOf(seed, spell, s.n, s.t);
          const u = (f) => hashOf(seed, spell, s.n, f);
          // Nobody has marked a part of the viewer's own scene: one to the side of the middle.
          const side = u(40) < 0.5 ? -1 : 1;
          const part = place.part ?? [0.5 + side * (0.1 + 0.1 * u(41)), 0.45 + 0.2 * u(42), 0.42];
          const paged = Boolean(place.page) && u(45) < 0.55 && s.wrong !== 'twice';
          const spot = found?.spot;
          const target = take(width, height, 'rgba16f');
          gpu.pass({
            program: stage,
            inputs: { uSharp: source.sharp, uLow: source.low, uMean: source.mean, uWide: source.wide },
            uniforms: {
              uSize: [width, height], uSource: [source.width, source.height],
              uMiddle: [s.win.u, s.win.v], uSpan: [s.win.wide, s.win.high], uView: [view.x, view.y, view.zoom],
              uMirrored: s.wrong === 'mirrored',
              uDouble: s.wrong === 'twice', uThing: place.twice?.[0] ?? [0, 0], uReach: place.twice?.[1] ?? [1, 1], uTwice: place.twice?.[2] ?? [0, 0], uFeather: place.twice?.[3] ?? 0.01,
              uLarge: s.wrong === 'large' ? 1.8 : 1, uPart: part,
              uOther: s.wrong === 'light' ? 1 : 0,
              uPaged: paged, uCorner: place.page?.[0] ?? [0, 0], uAcross: place.page?.[1] ?? [1, 0], uDown: place.page?.[2] ?? [0, 1],
              uWriting: grainHash(spell, s.n, 46, seed, K) & 0x7fffffff,
              uFeet: spot ? [spot.x, spot.y - 0.005 * spot.size, spot.size] : [0, 0, 0], uFootDark: 0.55,
            },
            target,
          });
          s.paged = paged;
          return floorOnly ? target : withPerson(target, found, s);
        };

        const found = spotOf(who);
        const same = Boolean(last && who?.carried);
        let dream = drawStretch(now, found, same);
        if (last) {
          const before = drawStretch(last, same ? found : spotOf(whoLast), same);
          const target = take(width, height, 'rgba16f');
          gpu.pass({ program: turn, inputs: { uImage: before, uNext: dream }, uniforms: { uSize: [width, height], uGone: gone, uSeed: grainHash(spell, n, 47, seed, K) & 0x7fffffff }, target });
          dream = same ? withPerson(target, found, now, last) : target;
        }
        gpu.pass({ program: lay, inputs: { uImage: input, uDream: dream }, uniforms: { uAmount: amount }, target: output });
        temps.forEach((t) => gpu.release(t));
        Object.assign(seen, {
          spell, shutFor, stretch: now.n, place: placeAt(now.i).name, wrong: now.wrong, page: now.paged, change: gone,
          person: found?.spot ? { build: found.person.build, act: found.person.act, from: found.person.from, carried: who.carried, x: found.spot.x, y: found.spot.y, size: found.spot.size } : null,
        });
      },
      dispose() {},
    };
  },
};
