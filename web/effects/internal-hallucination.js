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
// - Somebody (`personOf` here), seen whole on the floor of the place, standing, turning the head away or walking through, or in the
//   living room seated: two times in three an ordinary man or woman in the light of the place (lib/people.js, FX-93), and otherwise
//   one of the dark people of apparitions.js with their shader. A person may be carried over a change: they stay where they
//   stand while the place round them changes. Until the picture of an ordinary one has come, a dark one stands in for them.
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
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { grainHash } from '../lib/hash.js';
import { PERSON, personUniforms, strideOf, shapeTexels, SHAPE_W, SHAPE_H, LEG, TURNED } from './apparitions.js';
import { WHO, SEATED, TALL, SHEETS, createPeople, sheetName, has, want, ready as readyPeople } from '../lib/people.js';

export const prototype = true;

const K = 91; // the hash's own number for this effect
const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
const smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const hashOf = (seed, spell, n, f) => grainHash(spell, n, f, seed, K) / 2 ** 32;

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
 * photograph's. `seat` is where one can sit so that the face is not seen from the front: [u of the hips, v of the feet, the height from the floor to the crown, the way they face]. `walk` is a way across, [v, size, from u, to u]. `part` is what may be far too large, [u, v, how far
 * round it the place gives way, in heights]. `twice` is a thing that may be there twice: its middle, its half width and height,
 * the middle of the second one and how softly its rim is mixed in; a place with nothing that can be copied cleanly has none.
 * No place is ever folded back on itself: the owner has ruled a mirrored scene out. `page` is where a page hangs: a corner and its two sides.
 */
export const PLACES = [
  { name: 'living-room', floor: [[0.2, 0.3, 0.76, 0.84, 0.56, 0.7]], seat: [0.765, 0.975, 0.56, -1], part: [0.47, 0.34, 0.42], page: [[0.6, 0.2], [0.13, -0.012], [0, 0.24]] },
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

/** When change `n` (from 1) of a spell begins, in seconds since the eyes were shut: 0 for the first stretch. */
export function changeAt(seed, spell, n) {
  let at = 0;
  for (let k = 1; k <= n; k++) at += k === 1 ? 2 + hashOf(seed, spell, 1, 1) : 6 + 3 * hashOf(seed, spell, k, 1);
  return at;
}

/** The stretch that has begun last at `shutFor` seconds. */
export function stretchAt(seed, spell, shutFor) {
  let n = 0;
  let next = changeAt(seed, spell, 1);
  while (next <= shutFor) {
    n += 1;
    next += 6 + 3 * hashOf(seed, spell, n + 1, 1);
  }
  return n;
}

const COUNT = PLACES.length;

/** The places one after another: every COUNT of them hold each place once, and no two that follow each other are the same. */
function inRow(seed, k) {
  const block = (b) => {
    const row = Array.from({ length: COUNT }, (_, i) => i);
    for (let i = COUNT - 1; i > 0; i--) {
      const j = Math.floor(hashOf(seed, b, i, 2) * (i + 1));
      [row[i], row[j]] = [row[j], row[i]];
    }
    return row;
  };
  const b = Math.floor(k / COUNT);
  const row = block(b);
  if (b > 0) {
    // Nor the same as the one before the last: that is where the spell before starts. A swap within the first four leaves the last two.
    const last = block(b - 1).slice(COUNT - 2);
    const j = [0, 1, 2, 3].find((i) => !last.includes(row[i]));
    [row[0], row[j]] = [row[j], row[0]];
  }
  return row[k - b * COUNT];
}

/** Whether a spell starts in the viewer's own scene: spell 0 and the first press do, and one in five of the others, never two in a row. */
function startsAtHome(seed, spell) {
  if (spell % PRESSED === 0) return true;
  if ((spell - 1) % PRESSED === 0) return false;
  return hashOf(seed, spell, 0, 3) < 0.2 && !startsAtHome(seed, spell - 1);
}

/** The place of stretch `n` of a spell: a number in PLACES, or -1 for the viewer's own scene. */
export function placeOf(seed, spell, n) {
  if (n === 0 && startsAtHome(seed, spell)) return -1;
  if (n <= 1) return inRow(seed, 2 * spell + n);
  // With the button held: any place but the two before it and the next spell's first.
  const not = new Set([placeOf(seed, spell, n - 1), placeOf(seed, spell, n - 2), placeOf(seed, spell + 1, 0)]);
  const left = PLACES.map((_, i) => i).filter((i) => !not.has(i));
  return left[Math.floor(hashOf(seed, spell, n, 4) * left.length)];
}

const placeAt = (i) => (i < 0 ? OWN : PLACES[i]);

/** How fast an ordinary person walks, in their heights a second, and how solid they are (guessed, FX-93). */
const PACE = 0.62;
const BODY = 0.995;

/** What is not right in stretch `n`. In the viewer's own scene there is always one thing. */
export function wrongOf(seed, spell, n) {
  const i = placeOf(seed, spell, n);
  const u = hashOf(seed, spell, n, 5);
  // Something is there twice only where a thing is known that can be.
  const can = WRONGS.slice(1).filter((wrong) => wrong !== 'twice' || placeAt(i).twice);
  if (i < 0) return can[Math.floor(can.length * u)];
  return u < 0.25 ? 'none' : can[Math.floor((can.length * (u - 0.25)) / 0.75)];
}

/** Whether whoever comes with stretch `n` is an ordinary person: two times in three (the order's share). */
const ordinaryAt = (seed, spell, n) => hashOf(seed, spell, n, 50) < 2 / 3;

/** Whether nobody comes with stretch `n`: one time in five, and never in the viewer's own scene. */
const emptyAt = (seed, spell, n) => placeOf(seed, spell, n) >= 0 && hashOf(seed, spell, n, 10) > 0.8;

/**
 * Whether the dark person of stretch `n` has a hat: one in ten, and none after another of the dark ones who could have had one, so that no
 * two in a row do. The row is the stretches of a spell, and before them the first four of the spell before.
 */
function hatAt(seed, spell, n) {
  const could = (s, k) => hashOf(seed, s, k, 12) < 0.1127; // p (1 - p) is a tenth
  if (!could(spell, n)) return false;
  for (let [s, k] = [spell, n - 1]; ; k--) {
    if (k < 0) {
      if (s % PRESSED === 0) return true;
      [s, k] = [s - 1, 3];
    }
    if (!ordinaryAt(seed, s, k) && !emptyAt(seed, s, k)) return !could(s, k);
  }
}

/** Which of the six comes with stretch `n`, if an ordinary person does: another than with the two stretches before it, and one who can sit where they sit. */
function whoAt(seed, spell, n) {
  let before = [];
  for (let k = 0; k <= n; k++) {
    const left = WHO.map((_, i) => i).filter((i) => !before.includes(i));
    const seated = sitsAt(seed, spell, k) ? left.filter((i) => SEATED.includes(i)) : [];
    const among = seated.length ? seated : left;
    before = [...before.slice(-1), among[Math.floor(hashOf(seed, spell, k, 51) * among.length)]];
  }
  return before.at(-1);
}
const sitsAt = (seed, spell, n) => Boolean(placeAt(placeOf(seed, spell, n)).seat) && hashOf(seed, spell, n, 52) < 0.5;

/** Who comes with stretch `n`, before anybody is carried over: null for nobody. `from` is the stretch they came with. */
export function personOf(seed, spell, n) {
  const u = (f) => hashOf(seed, spell, n, f);
  const i = placeOf(seed, spell, n);
  const place = placeAt(i);
  if (emptyAt(seed, spell, n)) return null;
  const doing = u(11);
  const ordinary = ordinaryAt(seed, spell, n);
  const who = whoAt(seed, spell, n);
  const sits = ordinary && sitsAt(seed, spell, n) && SEATED.includes(who);
  const act = sits ? 'sits' : place.walk && doing < 0.35 ? 'walks' : doing < 0.7 ? 'looks away' : 'stands';
  return {
    from: n, act,
    ordinary, who,
    // The dark ones: the hat is rare, the collar, the dress and the jacket come alike.
    build: hatAt(seed, spell, n) ? 0 : 1 + Math.min(Math.floor(3 * u(53)), 2),
    facing: u(13) < 0.5 ? -1 : 1,
    turned: act === 'looks away' || u(14) < 0.6,
    floor: Math.floor(u(15) * place.floor.length), across: u(16), deep: u(17),
    along: 0.25 * u(18), breath: [3.6 + 2 * u(19), 7 + 4 * u(20), 6.2831853 * u(21)], phase: u(22), when: 0.6 + 1.6 * u(23),
    solid: 0.92, carries: act !== 'sits' && u(25) < 0.55,
  };
}

// ---- the view ----

/** The part of a source seen in a frame of `width` by `height`: its middle and size in parts of the source. A photograph covers the
 *  frame and is cropped round the person where the frame is upright. */
function windowOf(i, person, width, height) {
  if (i < 0) return { u: 0.5, v: 0.5, wide: 1, high: 1 };
  const scale = Math.max(width / WIDTH, height / HEIGHT);
  const wide = width / (WIDTH * scale);
  const high = height / (HEIGHT * scale);
  let u = 0.5;
  if (person && wide < 0.9) {
    if (person.act === 'sits') u = PLACES[i].seat[0];
    else if (person.act !== 'walks') {
      const [a, b] = PLACES[i].floor[person.floor];
      u = a + (b - a) * person.across;
    }
  }
  return { u: clamp(u, wide / 2, 1 - wide / 2), v: 0.5, wide, high };
}

/** The view at `t` seconds of a stretch: its closeness and its middle, in parts of the window: closer, and to one side. */
export function viewOf(seed, spell, n, t) {
  const side = hashOf(seed, spell, n, 30) < 0.5 ? -1 : 1;
  const zoom = 1.07 + 0.09 * (0.5 - 0.5 * Math.cos((Math.PI * t) / 13));
  const room = 0.5 - 0.5 / zoom;
  const start = 6.2831853 * hashOf(seed, spell, n, 31);
  return { zoom, x: 0.9 * room * side * Math.sin((2 * Math.PI * t) / 34 + 0.25 * start), y: 0.6 * room * Math.sin((2 * Math.PI * t) / 41 + start) };
}

/** A source's (u, v) in the frame's pixels. */
function toFrame(u, v, win, view, mirrored, width, height) {
  let x = (u - win.u) / win.wide + 0.5;
  const y = (v - win.v) / win.high + 0.5;
  if (mirrored) x = 1 - x;
  return [((x - 0.5 - view.x) * view.zoom + 0.5) * width, ((y - 0.5 - view.y) * view.zoom + 0.5) * height];
}

// ---- the photographs ----

const photographs = PLACES.map(() => ({ bytes: null, done: false }));
let loading = null;

async function load(place, kept) {
  try {
    const answer = await fetch(new URL(`../scenes/dream/${place.name}.jpg`, import.meta.url));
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
function readyPlaces() {
  loading ??= Promise.all(PLACES.map((place, i) => load(place, photographs[i]))).then(() => undefined);
  return loading;
}

/** Fetches the photographs and the pictures of ordinary people, and resolves when each has come or failed. */
export const ready = () => Promise.all([readyPlaces(), readyPeople()]).then(() => undefined);

/** For the tests: the last frame drawn, { spell, stretch, place, person, wrong, page, change }. */
export const seen = { spell: null, stretch: null, place: null, person: null, wrong: null, page: false, change: 1 };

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
  float w = smoothstep(0.0, 1.0, (uGone - 0.7 * clamp((when - 0.08) / 0.8, 0.0, 1.0)) / 0.3);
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

const TABLES = new WeakMap(); // a gpu -> { places: Map, shapes: Map }: what does not change from render to render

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
    const stage = gpu.program('internal-hallucination/stage', STAGE);
    const turn = gpu.program('internal-hallucination/turn', TURN);
    const lay = gpu.program('internal-hallucination/lay', LAY);
    const drawPerson = gpu.program('apparitions/person', PERSON);
    if (!TABLES.has(gpu)) TABLES.set(gpu, { places: new Map(), shapes: new Map() });
    const { places, shapes } = TABLES.get(gpu);
    const crowd = createPeople(gpu);
    const late = new Set(); // stretches whose photograph had not come when they would have begun
    const sheets = new Map(); // a spell and the stretch somebody came with -> their picture's name, or null for one that had not come
    let warm = false;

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

    /** The stretch drawn for stretch `n`: the last one up to it whose place can be drawn. */
    const drawable = (spell, n) => {
      for (let k = n; k > 0; k--) {
        const i = placeOf(seed, spell, k);
        const key = `${spell} ${k}`;
        if (!photographs[i].bytes) late.add(key);
        if (!late.has(key)) return k;
      }
      return 0;
    };

    /** The place drawn in stretch `n`: a first stretch whose photograph has not come is in the viewer's own scene. */
    const drawnPlace = (spell, n) => {
      const i = placeOf(seed, spell, n);
      if (i < 0) return i;
      if (!photographs[i].bytes) late.add(`${spell} ${n}`);
      return late.has(`${spell} ${n}`) ? -1 : i;
    };

    /** A stretch as it is drawn: its place, window, wrong thing and the time its view has wandered. */
    const stretchOf = (spell, n, shutFor, width, height) => {
      const i = drawnPlace(spell, n);
      const own = personOf(seed, spell, n);
      const t = shutFor - changeAt(seed, spell, n);
      const win = windowOf(i, own, width, height);
      return { n, i, own, win, t, wrong: i < 0 && placeOf(seed, spell, n) >= 0 ? 'mirrored' : wrongOf(seed, spell, n) };
    };

    /** The picture somebody is drawn from, or null for one of the dark people. It is settled when they are first drawn. */
    const sheetOf = (spell, person) => {
      if (!person.ordinary) return null;
      const key = `${spell} ${person.from}`;
      const name = sheetName(person.who, person.act === 'walks' ? 'walk' : person.act === 'sits' ? 'sit' : 'stand');
      if (!sheets.has(key)) sheets.set(key, has(name) ? name : null);
      return sheets.get(key);
    };

    /** Asks for the pictures of the ordinary people of this stretch and the next two, and of the next spell's first two. */
    const wantPeople = (spell, shutFor) => {
      const n = stretchAt(seed, spell, shutFor);
      const people = [[spell, n], [spell, n + 1], [spell + 1, 0], [spell + 1, 1], [spell, n + 2]].map(([k, m]) => personOf(seed, k, m)).filter((p) => p?.ordinary);
      want(people.map((p) => sheetName(p.who, p.act === 'walks' ? 'walk' : p.act === 'sits' ? 'sit' : 'stand')));
    };

    /** Somebody in stretch `s` at `t` seconds of it: where the feet are and the height, in pixels, and the stride; null once gone. */
    const stands = (spell, s, person, t, width, height) => {
      const place = placeAt(s.i);
      const mirrored = s.wrong === 'mirrored';
      const view = viewOf(seed, spell, s.n, t);
      const tall = (height / s.win.high) * view.zoom;
      const sheet = sheetOf(spell, person);
      const like = sheet ? TALL[person.who] : 1;
      if (person.act === 'sits' && place.seat && sheet) {
        const [u, v, size, facing] = place.seat;
        const [x, y] = toFrame(u, v, s.win, view, mirrored, width, height);
        return { x, y, size: size * like * tall, facing: mirrored ? -facing : facing, crossing: null, sheet, loop: t / SHEETS[sheet].seconds + person.phase };
      }
      if (person.act === 'walks' && place.walk) {
        const [v, high, from, to] = place.walk;
        const size = high * like;
        const right = person.facing > 0;
        const pace = sheet ? PACE : 0.5; // heights a second
        const wide = s.i < 0 ? width / height : WIDTH / HEIGHT;
        // Already on the way when the eyes shut, a little inside the window.
        const edge = right ? s.win.u - s.win.wide * (0.5 - person.along) : s.win.u + s.win.wide * (0.5 - person.along);
        const u = edge + ((right ? 1 : -1) * pace * size * t) / wide;
        if (u < from || u > to) return null;
        const [x, y] = toFrame(u, v, s.win, view, mirrored, width, height);
        if (sheet) {
          // A whole stride of the picture for each stride of the way, so that the feet keep to the floor.
          const { stride, feet, head } = SHEETS[sheet];
          return { x, y, size: size * tall, facing: mirrored ? -person.facing : person.facing, crossing: null, sheet, loop: (pace * t * (feet - head)) / stride + person.phase };
        }
        const steps = pace / 0.29;
        const half = Math.min(Math.asin(Math.min(pace / (steps * 2 * LEG), 1)), 0.45);
        const phase = Math.PI * steps * t + 6.2831853 * person.phase;
        return { x, y, size: size * tall, facing: mirrored ? -person.facing : person.facing, crossing: { front: 0, phase, ease: 1, stride: strideOf(phase, half) } };
      }
      const [a, b, top, low, small, large] = place.floor[person.floor] ?? place.floor[0];
      const [x, y] = toFrame(a + (b - a) * person.across, top + (low - top) * person.deep, s.win, view, mirrored, width, height);
      return { x, y, size: (small + (large - small) * person.deep) * like * tall, facing: mirrored ? -person.facing : person.facing, crossing: null, sheet, loop: sheet ? t / SHEETS[sheet].seconds + person.phase : 0 };
    };

    /** Whether somebody whose feet are at (x, y) of the frame can go on standing there once stretch `s` has come. */
    const takes = (spell, s, at, width, height) => {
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
    };

    /** Who is in stretch `s`: { person, home }, home the stretch they came with, or null for nobody. */
    const whoIn = (spell, s, shutFor, width, height) => {
      if (s.n > 0) {
        const before = drawable(spell, s.n - 1);
        const last = stretchOf(spell, before, shutFor, width, height);
        const who = whoIn(spell, last, shutFor, width, height);
        if (who && !['walks', 'sits'].includes(who.person.act) && who.person.carries) {
          // Judged at the middle of the change, a moment the whole stretch shares.
          const then = changeAt(seed, spell, s.n) + CHANGE / 2;
          const at = stands(spell, who.home, who.person, then - changeAt(seed, spell, who.home.n), width, height);
          if (at && takes(spell, s, at, width, height)) return { ...who, carried: true };
        }
        // Nobody is seen twice at once: whoever comes as another like them goes is a dark one.
        if (who?.person.ordinary && s.own?.ordinary && who.person.who === s.own.who) return { person: { ...s.own, ordinary: false, act: s.own.act === 'sits' ? 'stands' : s.own.act }, home: s, carried: false };
      }
      return s.own ? { person: s.own, home: s, carried: false } : null;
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
        lean: 0.005 * Math.sin((2 * Math.PI * t) / shift + 2 * phase), rise: 0.003 * Math.sin((2 * Math.PI * t) / breath + phase), time: t,
      }, Math.max(0.0012 * height, 0.7), height);

    };

    return {
      apply({ input, output, values, info, width, height }) {
        const amount = values.amount;
        const temps = [];
        const take = (w, h, format) => { const t = gpu.acquire(w, h, format); temps.push(t); return t; };
        const spell = info?.spell ?? 0;
        const shutFor = Math.max(info?.shutFor ?? info?.seconds ?? 0, 0);
        const scene = info?.scene ?? input;
        if (info?.scene) {
          readyPlaces();
          wantPeople(spell, shutFor);
        }
        if (info?.repeat !== undefined && !warm) {
          warm = true;
          crowd.warmUp(input, output);
        }

        const n = stretchAt(seed, spell, shutFor);
        const at = drawable(spell, n);
        const now = stretchOf(spell, at, shutFor, width, height);
        // While a change runs, the stretch before it is still there.
        const gone = at === n && n > 0 ? clamp((shutFor - changeAt(seed, spell, n)) / CHANGE, 0, 1) : 1;
        const last = gone < 1 ? stretchOf(spell, drawable(spell, n - 1), shutFor, width, height) : null;
        const who = whoIn(spell, now, shutFor, width, height);
        const whoLast = last ? whoIn(spell, last, shutFor, width, height) : null;

        let home = null;
        const sourceOf = (i) => (i >= 0 ? photograph(i) : (home ??= readied(scene, width, height, take)));

        /** Somebody drawn on `ground`. */
        const withPerson = (ground, found) => {
          if (!found?.spot) return ground;
          const { person, spot, t } = found;
          const target = take(width, height, 'rgba16f');
          if (spot.sheet) {
            const lit = crowd.lightOf(ground);
            const [, shift, phase] = person.breath;
            crowd.draw({
              image: ground, ground, target, lit, name: spot.sheet, x: spot.x, y: spot.y - 0.8 * spot.size, size: spot.size, loop: spot.loop, facing: spot.facing,
              move: person.act === 'stands' || person.act === 'looks away' ? [0.004 * Math.sin((2 * Math.PI * t) / shift + phase), 0] : [0, 0], share: BODY,
            });
            lit.release();
            return target;
          }
          const walks = spot.crossing !== null;
          const shape = shapeTexture(person.build, walks ? 'side' : person.turned ? 'turned' : 'front');
          gpu.pass({ program: drawPerson, inputs: { uImage: ground, uGround: ground, uShape: shape, uSide: shape }, uniforms: uniformsOf(person, spot, t, height), target });
          return target;
        };
        const spotOf = (found) => {
          if (!found) return null;
          const t = shutFor - changeAt(seed, spell, found.home.n);
          return { person: found.person, t, spot: stands(spell, found.home, found.person, t, width, height) };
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
          return floorOnly ? target : withPerson(target, found);
        };

        const found = spotOf(who);
        const same = Boolean(last && who && whoLast && who.person === whoLast.person) || Boolean(last && who?.carried);
        let dream = drawStretch(now, found, same);
        if (last) {
          const before = drawStretch(last, same ? found : spotOf(whoLast), same);
          const target = take(width, height, 'rgba16f');
          gpu.pass({ program: turn, inputs: { uImage: before, uNext: dream }, uniforms: { uSize: [width, height], uGone: gone, uSeed: grainHash(spell, n, 47, seed, K) & 0x7fffffff }, target });
          dream = same ? withPerson(target, found) : target;
        }
        gpu.pass({ program: lay, inputs: { uImage: input, uDream: dream }, uniforms: { uAmount: amount }, target: output });
        temps.forEach((t) => gpu.release(t));
        Object.assign(seen, {
          spell, stretch: now.n, place: placeAt(now.i).name, wrong: now.wrong, page: now.paged, change: gone,
          person: found?.spot ? { build: found.person.build, sheet: found.spot.sheet ?? null, act: found.person.act, from: found.person.from, carried: who.carried, x: found.spot.x, y: found.spot.y, size: found.spot.size, loop: found.spot.loop ?? null, who: found.spot.sheet ? found.person.who : null } : null,
          // While a change runs, who is still there of the place before it, where that is another person.
          leaving: last && !same && whoLast ? { from: whoLast.person.from, who: sheetOf(spell, whoLast.person) ? whoLast.person.who : null } : null,
        });
      },
      dispose() {},
    };
  },
};
