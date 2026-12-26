// FX-77: the places at the top of `geometry` as spaces in three dimensions, flown through (its `space`). A surface folded
// into itself eight times over is marched by its distance estimate, so every part of it holds smaller parts; it is lit
// from the far end and from above, banded, edged with light and coloured by the run's world. It is drawn here at no more
// than SPACE_ROWS rows and read back smoothly by geometry's own shader, which keeps the disc that opens on it, the change
// of place and the cover. Every figure is guessed: the DMT references show rooms, wheels and beings made of nested,
// jewelled, never-still pattern, and no source gives a shape.
// FX-113: neither the scene on a wall nor the light on it is finer than the pixel it falls on. The scene is read by its soft copy or as its mean, by how much
// of it a pixel covers (sharp only on a wall so near that a pixel covers under a hundredth of it, which hardly comes about), and the light on folds finer than
// a pixel is their mean. Before that the finest walls were a grain of coloured dots. The outlines and the bands can still be finer than a pixel.
import { BEING_EYE, BEING_FIELD, BEING_STREAM, beingOf, levelOf } from './being.js';
import { grainHash } from './hash.js';

/** The most rows the space is drawn at: the march is the dearest thing on the page. */
export const SPACE_ROWS = 450;

/** The rows of the copy of the scene that is painted on the surfaces. */
export const SCENE_ROWS = 180;

/** The hash's streams for a stay's space: which of its family's shapes, and where in its slow changes it starts. FX-86: the next
 *  three are the family, the palette and the drawing. */
export const SPACE_STREAM = 4420;

/** FX-86: how a family's folded surface lies: as floors and ceilings, as upright walls at the sides, or as faces turned
 *  to the view. */
export const SKINS = ['floors', 'sides', 'faces'];

/**
 * FX-86: the families of places, each a kind of place a person can name apart, looked at one by one over their slow change
 * before they were listed. A stay's family is dealt from the seed and the stay's number (`familyOf`), whatever its who is.
 * In a shape, `mirror` 1 folds the view left over right, 2 also top over bottom, and 0 folds it round the way ahead as many
 * times as the stay has `folds`, halved. `shift` is where in the folded surface the way ahead lies and `size` how far each
 * fold swells: together they are the shape. FX-87: they are such that no surface crosses the way. `weave` is, where a straight
 * way would be crossed, how the shape swings beside it with the surface's own repeat: sideways once and twice in one, up
 * once and twice. `straight` marks a family that is a pair of eyes, whose way does not bend, so that left and right stay alike. `ball` is a white light in the middle of the view, which one family has.
 */
export const FAMILIES = [
  { name: 'hall', skin: 'floors', shapes: [
    { mirror: 1, shift: [0.58, -0.61], size: 1.3 },
    { mirror: 1, shift: [0.76, 0.7], size: 1.3 },
  ] },
  { name: 'eyes', skin: 'floors', straight: true, shapes: [
    { mirror: 2, shift: [-0.88, -0.91], size: 1.63 },
    { mirror: 2, shift: [-0.72, -0.99], size: 1.55 },
  ] },
  { name: 'cavern', skin: 'floors', shapes: [
    { mirror: 1, shift: [-0.571, -0.399], size: 1.465, weave: [-0.082, -0.037, -0.099, -0.031] },
    { mirror: 1, shift: [-0.527, -0.338], size: 1.362, weave: [-0.113, -0.031, -0.121, -0.034] },
  ] },
  { name: 'star', skin: 'floors', shapes: [
    { mirror: 0, shift: [0.525, -0.41], size: 1 },
    { mirror: 0, shift: [-0.275, -0.645], size: 0.95 },
    { mirror: 0, shift: [0.478, -0.349], size: 1.341, weave: [0.085, 0.02, -0.086, -0.028] },
  ] },
  { name: 'flower', skin: 'faces', shapes: [
    { mirror: 0, shift: [-0.83, -0.37], size: 1.23 },
    { mirror: 0, shift: [-0.68, 0.29], size: 1.15 },
    { mirror: 0, shift: [0.825, 0.275], size: 1.35 },
  ] },
  { name: 'rose', skin: 'floors', ball: true, shapes: [
    { mirror: 0, shift: [0.515, 0.885], size: 1.47 },
    { mirror: 0, shift: [-0.92, -0.85], size: 1.65 },
  ] },
  { name: 'portal', skin: 'floors', shapes: [
    { mirror: 1, shift: [-0.87, 0.93], size: 1.61 },
    { mirror: 1, shift: [-0.63, 0.99], size: 1.64 },
  ] },
  { name: 'passage', skin: 'sides', shapes: [
    { mirror: 1, shift: [0.53, -0.56], size: 1.1 },
    { mirror: 2, shift: [0.68, 0.51], size: 1.32 },
  ] },
  { name: 'plain', skin: 'floors', shapes: [
    { mirror: 2, shift: [0.575, -0.425], size: 1.09 },
    { mirror: 2, shift: [0.55, -0.445], size: 1.15 },
  ] },
];

/** A world's colours (geometry's WORLDS by name): a cosine wave in each of red, green and blue, `mid + swing * cos(turns)`,
 *  whose phases stand `apart` from one another, `reach` how much of the wave the surfaces run through, and `edge` the
 *  light of the fine edges between the parts. */
export const SPACE_COLOURS = {
  rainbow: { mid: [0.5, 0.5, 0.5], swing: [0.5, 0.5, 0.5], apart: [0, 0.33, 0.67], reach: 1, edge: [1, 0.72, 0.28] },
  neon: { mid: [0.55, 0.35, 0.6], swing: [0.55, 0.45, 0.5], apart: [0, 0.5, 0.25], reach: 1.2, edge: [0.35, 0.95, 1] },
  ember: { mid: [0.72, 0.3, 0.12], swing: [0.4, 0.34, 0.16], apart: [0, 0.08, 0.45], reach: 0.9, edge: [1, 0.62, 0.16] },
  cold: { mid: [0.28, 0.42, 0.72], swing: [0.34, 0.42, 0.34], apart: [0.3, 0.62, 0], reach: 0.9, edge: [0.7, 0.86, 1] },
  gold: { mid: [0.62, 0.42, 0.18], swing: [0.44, 0.4, 0.3], apart: [0, 0.06, 0.55], reach: 0.8, edge: [1, 0.78, 0.34] },
};

/**
 * FX-86: the palettes a change of look deals from, by world: each is a colour wave as in SPACE_COLOURS and the light of its
 * edges. They stand apart in their mean colour, so that every change is seen; the gold world's are golds, reds and black.
 * FX-98: `second` and `third` are the accents: whole forms and the depths take them. The second stands a quarter of the wheel or
 * more from the palette's mean colour, and both are clean where they are dark, as an orange or a yellow is not.
 */
export const LOOK_PALETTES = {
  rainbow: [
    { mid: [0.95, 0.3, 0.45], swing: [0.35, 0.35, 0.45], apart: [0, 0.4, 0.75], edge: [1, 0.95, 0.3], second: [0, 0.26, 1], third: [0, 0.95, 0.5] },
    { mid: [0.1, 0.72, 0.72], swing: [0.25, 0.4, 0.4], apart: [0.1, 0.45, 0.8], edge: [1, 0.4, 0.75], second: [0.6, 0.02, 1], third: [0.03, 1, 0.24] },
    { mid: [0.95, 0.68, 0.1], swing: [0.3, 0.42, 0.25], apart: [0.1, 0.3, 0.7], edge: [0.3, 0.9, 1], second: [0.34, 0.04, 1], third: [1, 0.04, 0.42] },
    { mid: [0.42, 0.2, 0.95], swing: [0.45, 0.3, 0.3], apart: [0, 0.35, 0.6], edge: [0.5, 1, 0.4], second: [0, 0.75, 0.46], third: [1, 0.03, 0.26] },
    { mid: [0.18, 0.85, 0.2], swing: [0.4, 0.35, 0.3], apart: [0.3, 0, 0.6], edge: [1, 0.45, 0.2], second: [0.3, 0.04, 1], third: [1, 0.05, 0.32] },
  ],
  neon: [
    { mid: [1.0, 0.14, 0.7], swing: [0.3, 0.46, 0.45], apart: [0, 0.5, 0.3], edge: [0.3, 1, 1], second: [0, 0.35, 1], third: [0.05, 1, 0.2] },
    { mid: [0.08, 0.95, 0.5], swing: [0.3, 0.3, 0.5], apart: [0.5, 0, 0.3], edge: [1, 0.3, 0.9], second: [0.4, 0.03, 1], third: [0, 0.8, 1] },
    { mid: [0.15, 0.3, 1.0], swing: [0.4, 0.45, 0.25], apart: [0, 0.5, 0.2], edge: [1, 1, 0.25], second: [0.9, 0.02, 0.5], third: [0, 1, 0.45] },
    { mid: [0.8, 0.66, 0.08], swing: [0.5, 0.64, 0.3], apart: [0.08, 0, 0.6], edge: [1, 0.6, 0.85], second: [0, 0.62, 0.95], third: [0.42, 0.03, 1] },
    { mid: [0.55, 0.16, 0.9], swing: [0.5, 0.42, 0.4], apart: [0, 0.4, 0.2], edge: [0.5, 1, 0.2], second: [0, 0.8, 0.36], third: [1, 0.04, 0.42] },
  ],
  ember: [
    { mid: [0.8, 0.18, 0.05], swing: [0.6, 0.36, 0.1], apart: [0, 0.08, 0.5], edge: [1, 0.75, 0.2], second: [0, 0.32, 1], third: [0.3, 0.03, 1] },
    { mid: [1.0, 0.7, 0.12], swing: [0.25, 0.35, 0.18], apart: [0, 0.08, 0.4], edge: [1, 0.25, 0.06], second: [0.4, 0.03, 1], third: [0, 0.7, 0.75] },
    { mid: [0.5, 0.14, 0.12], swing: [0.5, 0.3, 0.14], apart: [0, 0.1, 0.5], edge: [1, 0.5, 0.1], second: [0, 0.46, 0.95], third: [0, 0.7, 0.55] },
    { mid: [1.0, 0.42, 0.06], swing: [0.25, 0.3, 0.12], apart: [0, 0.1, 0.5], edge: [1, 0.92, 0.6], second: [0.32, 0.03, 1], third: [0, 0.55, 0.9] },
  ],
  cold: [
    { mid: [0.06, 0.6, 0.95], swing: [0.18, 0.4, 0.25], apart: [0.3, 0.5, 0], edge: [0.9, 0.95, 1], second: [0.8, 0.02, 0.75], third: [0, 0.95, 0.35] },
    { mid: [0.42, 0.26, 0.85], swing: [0.4, 0.5, 0.45], apart: [0.2, 0.6, 0], edge: [0.4, 0.9, 1], second: [0, 0.7, 0.4], third: [1, 0.06, 0.4] },
    { mid: [0.72, 0.85, 1.0], swing: [0.3, 0.25, 0.2], apart: [0.2, 0.5, 0], edge: [0.35, 0.3, 1], second: [0.85, 0.02, 0.6], third: [0, 0.8, 0.45] },
    { mid: [0.06, 0.24, 0.75], swing: [0.16, 0.42, 0.45], apart: [0.4, 0.6, 0], edge: [0.6, 0.55, 1], second: [0.9, 0.02, 0.5], third: [0, 0.9, 0.4] },
  ],
  gold: [
    { mid: [0.8, 0.52, 0.1], swing: [0.55, 0.5, 0.1], apart: [0, 0.05, 0.08], edge: [1, 0.88, 0.42], second: [0.26, 0.03, 0.9], third: [0, 0.62, 0.5] },
    { mid: [0.72, 0.16, 0.04], swing: [0.6, 0.32, 0.04], apart: [0, 0.06, 0.1], edge: [1, 0.72, 0.2], second: [0, 0.36, 0.9], third: [0, 0.62, 0.5] },
    { mid: [0.42, 0.27, 0.06], swing: [0.42, 0.27, 0.06], apart: [0, 0.02, 0.04], edge: [1, 0.8, 0.35], second: [0.3, 0.03, 0.9], third: [0.75, 0.01, 0.07] },
    { mid: [1.0, 0.4, 0.06], swing: [0.25, 0.25, 0.06], apart: [0, 0.06, 0.1], edge: [1, 0.85, 0.45], second: [0, 0.22, 0.9], third: [0, 0.6, 0.5] },
  ],
};

/** FX-86: the ways a space's surface is drawn, dealt with the palettes: filled as it was made, outlined in light over a deep
 *  ground, in two colours (FX-98: the light on the forms in one and their depths in another), and as flat panes with dark lines
 *  between them. */
export const DRAWINGS = ['filled', 'outlined', 'two colours', 'panes'];

/** FX-86: the looks come in between these two values of `restyle`: the draft's at 0.85 and at 1. */
export const LOOKS_FROM = 1.7;
export const LOOKS_WHOLE = 2.5;
// FX-103: the gold world, which is one yellow by itself, has its look's colours whole by where the other drawings begin.
export const GOLD_FROM = 1;

/** The `shine` at which a space is as it was made, which is the DMT draft's with no sound. Under it nothing dims; over it
 *  the space's light grows by SPACE_LIFT for each 1 of `shine`, so that what `shine` hears is seen. 1.5 gives the draft's
 *  top about the pulse its drawn wheel and being had: 15 to 28 levels between silence and full level. */
export const SPACE_SHINE = 1.1;
export const SPACE_LIFT = 1.5;

const TAU = 2 * Math.PI;
const wave = (rate, seconds, from) => Math.sin(TAU * (((rate * seconds) % 1) + from));

/**
 * FX-87: how the way winds. The way ahead is bent sideways and up by two sines each, `reach` high and `every` so many units long,
 * and the shape itself is moved (`shift`) and swelled by others. The folded surface repeats every 2 units: none of these does
 * in any few of those, so that no gate comes round the same.
 */
export const WINDS = {
  across: { reach: [1.15, 0.42], every: [13.71, 8.13] },
  up: { reach: [0.5, 0.2], every: [10.87, 6.47] },
  shape: { reach: [0.05, 0.05, 0.07], every: [4.73, 5.61, 3.37] },
  twist: 5.19,
};

/** FX-87: the flight's mean pace in units a second, and the two waves it swells and eases by: their share of it and their seconds. */
export const PACE = { mean: 1.5, share: [0.45, 0.2], every: [7.3, 4.1] };

/**
 * FX-87: where the view is on its way at `seconds` and how the way lies there, in 64-bit numbers, from the seed, the stay's
 * family and the time alone. `along` is how far it has come and `pace` how fast it goes; `offset(d)` and `slope(d)` are where
 * the way stands `d` units ahead, from where it is now, and how it leans there; `seen(d, tip)` is where that point is in the
 * picture, in half heights from the middle, for a view tipped by `tip`; `bank` is how far the view tips into the bend.
 * FX-102: `level` (0 to 1) takes the bends out, and `before(d, tip)` is where the point is along the view's own axes.
 */
export function flightOf({ seed = 0, family = 0, seconds = 0, morph = 1, level = 0 }) {
  const index = typeof family === 'number' ? family : 0;
  const { straight = false } = typeof family === 'number' ? FAMILIES[family] : family;
  const u = (k) => grainHash(index, k, 0, seed, SPACE_STREAM + 4) / 4294967296;
  const t = morph * seconds;
  let along = 40 * u(0) + PACE.mean * t;
  let pace = PACE.mean;
  PACE.share.forEach((share, i) => {
    const every = PACE.every[i];
    const from = u(1 + i);
    along += (PACE.mean * share * every * (Math.sin(TAU * (((t / every) % 1) + from)) - Math.sin(TAU * from))) / TAU;
    pace += PACE.mean * share * Math.cos(TAU * (((t / every) % 1) + from));
  });
  const turnsAt = (every, k) => (along / every + u(k)) % 1;
  const across = WINDS.across.every.map((every, i) => turnsAt(every, 3 + i));
  const up = WINDS.up.every.map((every, i) => turnsAt(every, 5 + i));
  const bend = straight ? 0 : 1 - level;
  const sum = ({ reach, every }, from, of) => bend * reach.reduce((total, r, i) => total + of(r, TAU / every[i], TAU * from[i]), 0);
  const both = (of) => [sum(WINDS.across, across, of), sum(WINDS.up, up, of)];
  const curve = sum(WINDS.across, across, (r, w, p) => -r * w * w * Math.sin(p));
  const offset = (d) => both((r, w, p) => r * (Math.sin(p + w * d) - Math.sin(p)));
  const slope = (d) => both((r, w, p) => r * w * Math.cos(p + w * d));
  const before = (d, tip) => {
    const [[x, y], [a, b]] = [offset(d), slope(0)];
    // To the view's side, up it and ahead of it, as the shader has them.
    const flat = Math.hypot(a, 1);
    const long = Math.hypot(a, b, 1);
    const side = (x - a * d) / flat;
    const above = (y * flat * flat - b * (a * x + d)) / (flat * long);
    const [c, s] = [Math.cos(tip), Math.sin(tip)];
    return [side * c - above * s, side * s + above * c, (a * x + b * y + d) / long];
  };
  return {
    along,
    pace,
    bend,
    across,
    up,
    shape: WINDS.shape.every.map((every, i) => turnsAt(every, 7 + i)),
    twist: turnsAt(WINDS.twist, 10),
    offset,
    slope,
    before,
    seen: (d, tip) => {
      const [side, above, ahead] = before(d, tip);
      const at = [side, above].map((v) => (1.25 * v) / Math.max(ahead, 0.05 * d));
      // The picture is bent outward at its edges, which this undoes.
      let r = Math.hypot(...at);
      const wide = r;
      for (let i = 0; i < 6; i++) r = wide / (1 + 0.12 * Math.min(r * r, 4));
      return at.map((v) => (wide > 0 ? (v * r) / wide : 0));
    },
    bank: BANK * Math.tanh((1.6 * curve * (0.5 + (0.5 * pace) / PACE.mean)) / BANK),
  };
}

/** FX-87: the furthest the view tips into a bend, in radians. */
export const BANK = 0.75;

/** FX-87: how far ahead the light at the far end stands. */
const LIGHT_AT = 5.5;

/**
 * FX-86: draw `n` of an endless deal of `count` cards (3 or more): each run of `count` draws holds every card once, and no
 * card comes twice in a row. Pure, and worked out from the run `n` is in and the one before it, so that it costs the same at any `n`.
 */
export function dealt(seed, stream, n, count) {
  const shuffled = (run) => {
    const cards = Array.from({ length: count }, (_, i) => i);
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor((grainHash(run, i, 0, seed, stream) / 4294967296) * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
  };
  const run = Math.floor(n / count);
  const cards = shuffled(run);
  // The first two change places where the run would open on the card the last one closed on. The last card never moves.
  if (cards[0] === shuffled(run - 1)[count - 1]) [cards[0], cards[1]] = [cards[1], cards[0]];
  return cards[n - run * count];
}

/** FX-87: the card of a family that was taken out, a net of thin wires. In its place each run of stays shows one family twice, never beside
 *  itself, so that every other stay is the family it was. */
const SPARE = 8;

/** FX-86: the family of the space of stay `number` (geometry's `spaceStayOf`), an index of FAMILIES. */
export function familyOf(seed, number) {
  const cards = FAMILIES.length + 1;
  const at = (n) => dealt(seed, SPACE_STREAM + 1, n, cards);
  const card = at(number);
  if (card < SPARE) return card;
  if (card > SPARE) return card - 1;
  // No two spares are neighbours, so both of these are families.
  const beside = [number - 1, number + 1].map((n) => at(n) - (at(n) > SPARE ? 1 : 0));
  let family = dealt(seed, SPACE_STREAM + 5, Math.floor(number / cards), FAMILIES.length);
  while (beside.includes(family)) family = (family + 1) % FAMILIES.length;
  return family;
}

/** FX-86: the look after the `count`th change: a palette (an index of the world's LOOK_PALETTES) and a drawing (of DRAWINGS). */
export function spaceLookOf(seed, count, world) {
  const palettes = LOOK_PALETTES[world] ?? LOOK_PALETTES.rainbow;
  return { palette: dealt(seed, SPACE_STREAM + 2, count, palettes.length), drawing: dealt(seed, SPACE_STREAM + 3, count, DRAWINGS.length) };
}

const hueOf = (colour) => {
  const [low, high] = [Math.min(...colour), Math.max(...colour)];
  const [r, g, b] = colour;
  return 60 * (high === r ? ((g - b) / (high - low) + 6) % 6 : high === g ? (b - r) / (high - low) + 2 : (r - g) / (high - low) + 4);
};

/**
 * FX-98: the two colours of the drawing of that name, for a palette: `light`, the clean hue of its mean colour, and its depths, which
 * are the palette's second and in the deepest of them that turned 40 degrees further from the light.
 */
export function twoOf({ mid, second }) {
  const grey = 0.9 * Math.min(...mid);
  const light = mid.map((v) => (v - grey) / (Math.max(...mid) - grey));
  const away = (hueOf(second) - hueOf(light) + 540) % 360 > 180 ? 40 : 320;
  const [low, high] = [Math.min(...second), Math.max(...second)];
  const to = ((hueOf(second) + away) % 360) / 60;
  return { light, deepest: [5, 3, 1].map((n) => { const k = (n + to) % 6; return high - (high - low) * Math.max(0, Math.min(1, k, 4 - k)); }) };
}

const ease = (x) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };
const between = (a, b, x) => a.map((v, i) => v + (b[i] - v) * x);

/**
 * FX-102: whether stay `number` has a being, `share` (0 to 1) of them. A draw of its own, so that no place moves.
 */
export function hasBeing(seed, number, share) {
  return share > 0 && grainHash(number, 0, 0, seed, BEING_STREAM) / 4294967296 < share;
}

/**
 * The uniforms of one place's space at `seconds`, worked out in 64-bit numbers. `folds` is the stay's own, `morph` how
 * fast it changes, `shine` how bright it is. FX-86: `restyle` is how many times a second the look changes, and `look` the
 * count of the changes so far and how far the last has gone (geometry's `looksAt`); `family` and `shape` stand over the
 * seed's own. FX-102: `beings` is the share of the stays with somebody in them, `visit` where in its time on show the stay is
 * (geometry's `visitOf`) and `aspect` the frame's width over its height. Pure: the same place, stay, seed, time, look and shine give the same space.
 */
export function spaceOf({ number = 0, folds = 12, world = 'rainbow', seed = 0, seconds = 0, morph = 1, shine = SPACE_SHINE, restyle = 0, look = { count: 0, mix: 1 }, family = familyOf(seed, number), shape = null, beings = 0, visit = null, aspect = 16 / 9 }) {
  const u = (k) => grainHash(number, k, 0, seed, SPACE_STREAM) / 4294967296;
  const { shapes, straight = false, skin = 'floors', ball = false } = typeof family === 'number' ? FAMILIES[family] : family;
  const kind = shapes[shape ?? Math.min(shapes.length - 1, Math.floor(u(0) * shapes.length))];
  const t = morph * seconds;
  // A place with somebody in it is flown through straight and level, so that it is the same left and right: by this share.
  const level = visit && hasBeing(seed, number, beings) ? levelOf(visit) : 0;
  const flight = flightOf({ seed, family, seconds, morph, level });
  // How much the shape changes along the way: less where the way has to weave, since it is narrower there, and more where it is
  // straight, since nothing else then keeps the gates from being alike.
  const roam = kind.weave ? 0.6 : straight ? 2 : 1;
  const around = Math.max(3, Math.round(folds / 2));
  let roll = kind.mirror === 0 ? TAU * ((0.02 * t + u(6)) % 1) : 0.07 * wave(0.041, t, u(6));
  let turned = 0;
  if (level > 0 && kind.mirror === 0) {
    // The view comes upright by the shorter way. The place is turned against that, to the nearest of the turns at which it is the same
    // left and right (a quarter, and any whole number of its parts from there), so that what is seen hardly turns. Both are chosen
    // from where the roll is in the middle of the stay, once for the whole of it: a level that is never whole must not change them.
    const rolled = (at) => TAU * (0.02 * at + u(6));
    const middle = rolled(t + morph * (visit.length / 2 - visit.into));
    const upright = TAU * Math.round(middle / TAU);
    const part = TAU / around;
    roll = (rolled(t) + (upright - rolled(t)) * level) % TAU;
    turned = level * (TAU / 4 - part * Math.round((TAU / 4 + middle - upright) / part));
  } else roll *= 1 - level;
  const own = SPACE_COLOURS[world] ?? SPACE_COLOURS.rainbow;
  let colours = own;
  let drawn = DRAWINGS.map((_, i) => (i === 0 ? 1 : 0));
  let accents = [[0, 0, 0], [0, 0, 0]];
  let two = [[0, 0, 0], [0, 0, 0]];
  const far = ease((restyle - LOOKS_FROM) / (LOOKS_WHOLE - LOOKS_FROM));
  const tint = world === 'gold' ? ease((restyle - GOLD_FROM) / (LOOKS_FROM - GOLD_FROM)) : far;
  if (tint > 0) {
    const palettes = LOOK_PALETTES[world] ?? LOOK_PALETTES.rainbow;
    const [before, after] = [look.count - 1, look.count].map((count) => spaceLookOf(seed, count, world));
    const mixed = (k) => between(own[k], between(palettes[before.palette][k], palettes[after.palette][k], look.mix), tint);
    accents = ['second', 'third'].map((k) => between(palettes[before.palette][k], palettes[after.palette][k], look.mix));
    const [was, is] = [before, after].map(({ palette }) => twoOf(palettes[palette]));
    two = ['light', 'deepest'].map((k) => between(was[k], is[k], look.mix));
    colours = { reach: own.reach, mid: mixed('mid'), swing: mixed('swing'), apart: mixed('apart'), edge: mixed('edge') };
    const one = (i) => DRAWINGS.map((_, j) => (i === j ? 1 : 0));
    drawn = between(drawn, between(one(before.drawing), one(after.drawing), look.mix), far);
  }
  const somebody = level > 0 ? beingOf({ seed, number, ...visit, aspect }) : null;
  if (somebody) {
    // It stands on the way, wherever that lies as the flight leaves the level.
    const [side, above] = flight.before(somebody.uBeingAt[2], roll + flight.bank);
    somebody.uBeingAt = [somebody.uBeingAt[0] + side, somebody.uBeingAt[1] + above, ...somebody.uBeingAt.slice(2)];
  }
  return {
    uMirror: kind.mirror,
    uAround: around,
    uShift: [kind.shift[0] + 0.03 * roam * wave(0.031, t, u(1)), kind.shift[1] + 0.03 * roam * wave(0.023, t, u(2))],
    uSwell: kind.size + 0.03 * roam * wave(0.071, t, u(3)),
    uRoam: roam,
    uWeaveX: kind.weave?.slice(0, 2) ?? [0, 0],
    uWeaveY: kind.weave?.slice(2) ?? [0, 0],
    uTwist: (kind.mirror === 0 ? 0.3 : 0.12) * wave(0.037, t, u(4)),
    // The surface repeats every 2 along the way, so the way ahead may wrap there with nothing to see.
    uAhead: flight.along % 2,
    // FX-87: how the way leans where the view is, and where in each of its waves that is, as turns.
    uBend: flight.bend,
    uLean: flight.slope(0),
    uAcross: flight.across,
    uUp: flight.up,
    uShape: flight.shape,
    uTwistAt: flight.twist,
    uBank: flight.bank,
    uEnd: flight.offset(LIGHT_AT),
    uFar: flight.seen(LIGHT_AT, roll + flight.bank),
    uStride: STRIDE,
    uSteps: STEPS,
    uRoll: roll,
    uSway: [(1 - level) * 0.03 * wave(0.067, t, u(7)), 0.03 * wave(0.049, t, u(8))],
    uPulse: TAU * ((0.27 * t) % 1),
    // The shader runs a hue through `reach` of the colour wave, so the wave is whole again after 1 / reach, not after 1.
    // A look keeps its world's reach for that reason.
    uHueAt: (u(9) + 0.05 * t) % (1 / colours.reach),
    uMid: colours.mid,
    uSwing: colours.swing,
    uApart: colours.apart,
    uReachOf: colours.reach,
    uEdgeLight: colours.edge,
    uAccent: [world === 'gold' ? 0 : far, tint],
    uGems: [1.1 + 0.24 * u(10), 3 + Math.floor(6 * u(11)), Math.floor(4 * u(12)), 1 + Math.floor(3 * u(13))],
    uWheel: world === 'gold' ? 0 : 1,
    uSecond: accents[0],
    uThird: accents[1],
    uLead: two[0],
    uDeepest: two[1],
    uDrawn: drawn.slice(1),
    uBall: ball ? 1 : 0,
    uSkin: SKINS.indexOf(skin),
    uLit: 1 + SPACE_LIFT * Math.max(0, shine - SPACE_SHINE),
    ...(somebody ? { uTurned: turned, ...somebody } : {}),
  };
}

/** FX-87: the share of the distance to the nearest surface that a step of the march goes, and the most steps a ray takes. The
 *  estimate is a quarter of the way or so, which is why a step may be longer than it: steps of 1.2 cut a wall at 0.01 more pixels
 *  in a hundred than steps of 0.5 do, and from 1.5 the cuts grow (docs/reports/FX-87.md). */
export const STRIDE = 1.2;
export const STEPS = 110;

const float = (v) => v.toFixed(8);
const floats = (list) => `vec${list.length}(${list.map(float).join(', ')})`;

/** How many folds the surface is made of, and how far the second fold of one that faces the view is moved, so that no sheet of it
 *  closes the way (FX-87). */
const FOLDS = 8;
const OPEN = 1.2;

/** FX-87: the distance from a point to the folded surface, as the shader estimates it (its `distanceAt`), for the uniforms
 *  `spaceOf` gives. With no point it is the view's own. */
export function clearanceOf(space, [x, y, z] = [...space.uSway, space.uAhead]) {
  const d = z - space.uAhead;
  const winds = ({ reach, every }, from) => reach.map((r, i) => [r, TAU * from[i], TAU / every[i]]);
  const bent = (wind, from) => space.uBend * winds(wind, from).reduce((sum, [r, p, w]) => sum + r * (Math.sin(p + w * d) - Math.sin(p)), 0);
  x -= bent(WINDS.across, space.uAcross);
  y -= bent(WINDS.up, space.uUp);
  const moved = winds(WINDS.shape, space.uShape).map(([r, p, w]) => space.uRoam * r * Math.sin(p + w * d));
  const weave = ([once, twice]) => once * Math.cos(Math.PI * z) + twice * Math.cos(2 * Math.PI * z);
  if (space.uMirror < 0.5) {
    const n = Math.PI / space.uAround;
    const a = Math.atan2(y, x) + (space.uTurned ?? 0) + n;
    const around = Math.abs(a - 2 * n * Math.floor(a / (2 * n)) - n);
    [x, y] = [Math.hypot(x, y) * Math.cos(around), Math.hypot(x, y) * Math.sin(around)];
  } else {
    x = Math.abs(x);
    if (space.uMirror > 1.5) y = Math.abs(y);
  }
  const twist = space.uTwist * Math.sin(TAU * space.uTwistAt + (TAU / WINDS.twist) * d);
  const [c, s] = [Math.cos(twist), Math.sin(twist)];
  let p = [c * x + s * y + space.uShift[0] + moved[0] + weave(space.uWeaveX), c * y - s * x + space.uShift[1] + moved[1] + weave(space.uWeaveY), z];
  const skin = SKINS[space.uSkin];
  let scale = 1;
  for (let i = 0; i < FOLDS; i++) {
    p = p.map((v) => 2 * (0.5 * v + 0.5 - Math.floor(0.5 * v + 0.5)) - 1);
    const k = (space.uSwell + moved[2]) / Math.max(p[0] ** 2 + p[1] ** 2 + p[2] ** 2, 1e-6);
    p = p.map((v) => v * k);
    scale *= k;
    if (i === 0 && skin === 'faces') p[2] = Math.abs(p[2]) - OPEN;
  }
  return (0.25 * Math.abs(p[{ floors: 1, sides: 0, faces: 2 }[skin]])) / scale;
}

/** The shader's distance to the surface, its way and its rays. Its own string so that a test can hold the script's figures to it. */
const distanceOf = (being) => `
uniform vec2 uSize, uCentre, uShift, uSway;
uniform float uMirror, uAround, uSwell, uTwist, uAhead, uRoll, uPulse, uHueAt, uReachOf, uPainted, uLit, uBall, uSkin;
uniform int uSteps;
uniform float uBend, uTwistAt, uBank, uStride, uRoam;
uniform vec2 uLean, uAcross, uUp, uEnd, uFar, uWeaveX, uWeaveY;
uniform vec3 uShape;
${being ? `uniform float uTurned;      // how far a place that goes round the middle is turned about it
uniform vec4 uBeingAt;      // where before the view, along its own axes, and how large
mat3 view;                  // those axes, as rayAt finds them
uniform vec2 uRoom;         // how far the place is moved aside for it, and how far behind it that reaches
` : ''}uniform vec3 uDrawn; // the shares of the outlined, the two colours and the panes: the rest is filled
uniform vec3 uMid, uSwing, uApart, uEdgeLight;
const float PI = 3.14159265358979;
const int FOLDS = ${FOLDS};
const float FAR = 8.0;
const float CROWDED = 170.0;
const float OPEN = ${float(OPEN)};

mat2 turned(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

vec4 trap;   // the least of each folded coordinate and of the squared radius: what the surface is painted by
vec3 local;  // the point in the fourth fold's own cell

// FX-87: how far the way stands to the side, d units ahead of the view.
vec2 wayAt(float d) {
  if (uBend == 0.0) return vec2(0.0);
  vec4 at = 2.0 * PI * vec4(uAcross, uUp);
  vec4 aside = ${floats([...WINDS.across.reach, ...WINDS.up.reach])} * (sin(at + ${floats([...WINDS.across.every, ...WINDS.up.every].map((v) => TAU / v))} * d) - sin(at));
  return uBend * vec2(aside.x + aside.y, aside.z + aside.w);
}

float swell; // the size of each fold here

// The point as the first fold takes it: the way made straight, mirrored or folded round it, twisted and moved by the shape.
vec3 folded(vec3 p) {
  float d = p.z - uAhead;
  p.xy -= wayAt(d);
${being ? `  // FX-102: the place stands back from the being: what is there is moved outward, and none of it is cut.
  float wide = uRoom.x * smoothstep(-0.1, uBeingAt.z, d) * (1.0 - smoothstep(uBeingAt.z + 0.2, uBeingAt.z + uRoom.y, d));
  float r = length(p.xy);
  p.xy *= max(r - wide, 0.04 * r) / max(r, 1e-4);
` : ''}  vec4 waves = sin(2.0 * PI * vec4(uShape, uTwistAt) + ${floats([...WINDS.shape.every, WINDS.twist].map((v) => TAU / v))} * d);
  vec3 moved = uRoam * ${floats(WINDS.shape.reach)} * waves.xyz;
  swell = uSwell + moved.z;
  float once = cos(PI * p.z);
  vec2 weave = vec2(once, 2.0 * once * once - 1.0);
  moved.xy += vec2(dot(uWeaveX, weave), dot(uWeaveY, weave));
  if (uMirror < 0.5) {
    float a = atan(p.y, p.x)${being ? ' + uTurned' : ''}, n = PI / uAround;
    a = abs(mod(a + n, 2.0 * n) - n);
    p.xy = length(p.xy) * vec2(cos(a), sin(a));
  } else {
    p.x = abs(p.x);
    if (uMirror > 1.5) p.y = abs(p.y);
  }
  p.xy = turned(uTwist * waves.w) * p.xy + uShift + moved.xy;
  return p;
}

${being ? BEING_FIELD : ''}float ${being ? 'spaceAt' : 'distanceAt'}(vec3 at) {
  vec3 p = folded(at);
  bool facing = uSkin > 1.5;
  float scale = 1.0;
  for (int i = 0; i < FOLDS; i++) {
    p = 2.0 * fract(0.5 * p + 0.5) - 1.0;
    float k = swell / max(dot(p, p), 1e-6);
    p *= k;
    scale *= k;
    if (i == 0 && facing) p.z = abs(p.z) - OPEN;
  }
  // Which way the folded surface lies: flat as floors, upright at the sides, or facing the view.
  float skin = uSkin < 0.5 ? abs(p.y) : uSkin < 1.5 ? abs(p.x) : abs(p.z);
  return 0.25 * skin / scale;
}

${being ? `bool onBeing;
float distanceAt(vec3 at) {
  float d = spaceAt(at);
  onBeing = false;
  if (uRoom.x <= 0.0) return d; // nobody yet: the place as it is
  // Its rings and beads are laid on a dome, so what the field says is held to about half.
  float b = beingAt(((at - vec3(uSway, uAhead)) * view - uBeingAt.xyz) / uBeingAt.w) * uBeingAt.w * 0.55;
  if (b < d) { onBeing = true; return b; }
  return d;
}

` : ''}// The way a pixel looks, uv in half heights from the middle.
vec3 rayAt(vec2 uv) {
  vec3 along = normalize(vec3(uv * (1.0 + 0.12 * min(dot(uv, uv), 4.0)), 1.25));
  along.xy = turned(uRoll + uBank) * along.xy;
  // FX-87: the view looks down the way as it lies here: turned to the side, then tipped up.
  vec3 ahead = normalize(vec3(uLean, 1.0)), side = normalize(vec3(ahead.z, 0.0, -ahead.x));
${being ? `  view = mat3(side, cross(ahead, side), ahead);
  view = mat3(view * vec3(turned(uRoll + uBank) * vec2(1.0, 0.0), 0.0), view * vec3(turned(uRoll + uBank) * vec2(0.0, 1.0), 0.0), ahead);
` : ''}  return mat3(side, cross(ahead, side), ahead) * along;
}`;
export const SPACE_DISTANCE = distanceOf(false);
/** FX-102: the same with somebody in the place. */
export const BEING_DISTANCE = distanceOf(true);

/** FX-98: how an accent is laid on a colour of the palette. Its own string so that a test can hold its rules. */
export const SPACE_ACCENTS = `
// FX-98: how far the look's second and third colours are in, over the larger pods and the smaller, and the colours; uLead
// and uDeepest are the light and the deepest depths of the drawing in two colours.
uniform vec2 uAccent;
// FX-103: how far the rings on a wide wall swell in each other, how many stand round the way's far point, which petals the smaller rings in
// their middles have (none, 4, 6 or 8), and how many of those rings there are to each halving of their size there.
uniform vec4 uGems;
uniform float uWheel;       // FX-103: 0 in the gold world, whose largest rings keep to its own colours
uniform vec3 uSecond, uThird, uLead, uDeepest;
vec2 pods;
// What turns gold to garnet, for the walls and the plain panes of a world whose accents are small (uAccent.x 0).
const float GEM_PX = 70.0, FAR_PX = 90.0, GEM_FROM = 0.012, GEM_TO = 0.04, GEM_RELIEF = 0.12, GEM_SCENE = 0.2, GEM_RICH = 1.5, EDGE_PX = 5.0, EDGE_KEPT = 26.0;
const vec3 GARNET = vec3(1.0, 0.1, 0.12);

vec3 richer(vec3 c, float k) { float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); return max(vec3(0.0), l + (c - l) * k); }

// FX-98: a colour of the palette with its light kept, as the form it is on has it: 'depth' 1 is that form's shade.
float most(vec3 c) { return max(max(c.r, c.g), c.b); }
float seenAs(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
// An accent as light to the eye as the colour it stands for, as far as it can be: a blue is dark beside a gold of the same strength.
vec3 asLight(vec3 a, vec3 c) {
  float m = max(most(c), 0.35);
  return a * clamp(seenAs(c) / seenAs(a), 1.2 * m, 2.4 * m);
}
// A bright colour with its relief kept: past a little under full strength it grows pale and no stronger, so that no wide part of a
// form is one flat colour.
vec3 relieved(vec3 c) {
  float m = most(c), full = 0.95 * (1.0 - exp(-m / 0.8));
  vec3 hue = c / max(m, 1e-4);
  return full * mix(max(hue, 0.07), vec3(1.0), 0.5 * smoothstep(0.6, 2.4, m));
}
vec3 accented(vec3 c, float depth) {
  float share = max(uAccent.x, uAccent.y), third = pods.y * (1.0 - pods.x) * uAccent.y, second = pods.x * uAccent.x;
  vec3 own = mix(c, richer(c, 1.5), share);
  // A yellow in the shade is olive or mustard: it goes to a red where it is the redder and to a green where it is the greener.
  float yellow = max(min(own.r, own.g) - own.b, 0.0) / max(most(own), 1e-4), greener = smoothstep(-0.15, 0.15, (own.g - own.r) / max(most(own), 1e-4));
  own.rg *= 1.0 - 0.75 * share * yellow * smoothstep(0.0, 0.5, depth) * vec2(greener, 1.0 - greener);
  vec3 top = mix(mix(own, asLight(uThird, c), third), asLight(uSecond, c), second);
  return mix(top, asLight(mix(uSecond, uThird, second), c), depth * share);
}`;

// FX-102: with `being` the program that has somebody in it, without it the place alone, to the letter as it was.
const fragmentOf = (being) => `
uniform sampler2D uScene;
uniform sampler2D uSoft;     // FX-103: the scene in soft light, no part of it finer than about a twelfth of its height
uniform sampler2D uMean;     // FX-113: the scene's mean colour in one pixel, and in a second that of the part a bead of somebody shows
${distanceOf(being)}
${SPACE_ACCENTS}
out vec4 outColour;

// FX-103: along a wall, mirrored about each cell's edges so that nothing on it is cut where one cell meets the next.
vec2 acrossOf(vec3 q) { q = abs(q); return uSkin < 0.5 ? q.xz : uSkin < 1.5 ? q.zy : q.xy; }

// FX-103: rings within rings, laid on a wall that the folds leave wide and plain.
float lined;     // how near the nearest line of the folds is, as an edge is measured
float walled;    // how much of such a wall this is
float wallScale; // how much finer the fourth fold is here than the place
float slant = 1.0; // how squarely the wall faces the view: 1 where it does, less at a flat angle
${being ? `float beadSeen; // FX-113: how far the bead of somebody here is wide enough to show its part of the scene, and not that part's mean alone
` : ''}// FX-113: from how many units of a fold's cell to a pixel on its part of the light is left out; what the graze is in the mean where it is (measured over
// 12 frames of the DMT draft, as the figures by whole below are); by how much a wall's own colour comes back where the scene is its mean alone, but in the flat panes; from
// how much of the scene to a pixel on, and by where, it is that, and not its soft copy; and how much of its light the soft copy keeps.
const vec2 LIGHT_GONE = vec2(0.3, 1.2);
const float GRAZED = 0.07, OWN = 0.6, MEAN_FROM = 0.03, MEAN_TO = 0.09, SOFT_LIT = 0.55;
float shares[FOLDS]; // of the light here, how much each fold has as the last that is seen
struct Gems { vec4 trap; vec2 pods; float high; float small; float turn; };
Gems wall;       // the pattern here
vec4 tiled;      // where in the scene's copies this is, by the two sizes of tile, and
float finerBy;   // how far the finer is in
// One size of it: w is a place in tiles 2 wide, of whose units a pixel is fine.
Gems gemmed(vec2 w, float fine) {
  Gems g = Gems(vec4(1.0), vec2(0.0), 0.0, 0.0, 0.0);
  float size = 1.0, swells = uGems.x + 0.08 * sin(uPulse), filled = 0.0;
  vec4 inner = vec4(1.0);
  for (int i = 0; i < 5; i++) {
    w = 2.0 * fract(0.5 * w + 0.5) - 1.0;
    float rr = max(dot(w, w), 1e-5), rim = abs(sqrt(rr) - 0.8), seen = 1.0 - smoothstep(0.06, 0.3, size * fine);
    if (seen <= 0.0) break;
    g.trap = mix(g.trap, min(g.trap, vec4(0.6 * rim, 0.7 * rr, 0.12 + 0.6 * min(abs(w.x), abs(w.y)), 0.08 + 1.1 * rr)), seen);
    g.turn += seen * smoothstep(0.66, 0.62, rr) * (i == 1 ? 0.5 : 0.31); // each ring a hue of its own
    g.high += seen * (exp(-80.0 * rim * rim) + 0.5 * exp(-6.0 * rr)) / size;
    // In the middle of the largest the next rings are finer than a pixel: smaller ones with petals stand there, and where those are too fine, their mean.
    if (i < 3 && rr < 0.2) {
      float m = 2.0 * w.x * w.x / rr - 1.0, turn = 0.5 * uGems.w * log2(rr);
      if (uGems.z > 0.5) turn += 0.2 * (uGems.z < 1.5 ? 2.0 * m * m - 1.0 : uGems.z < 2.5 ? (4.0 * m * m - 3.0) * m : 2.0 * (2.0 * m * m - 1.0) * (2.0 * m * m - 1.0) - 1.0);
      float at = fract(turn), odd = mod(floor(turn), 2.0);
      float here = seen * smoothstep(0.2, 0.13, rr), fits = 1.0 - smoothstep(0.12, 0.4, size * fine * uGems.w / (0.69 * sqrt(rr)));
      // Its depth is nowhere level, so that a band of colour runs through it and never covers a whole one at once.
      inner = mix(inner, mix(vec4(0.12, 0.32, 0.5, 0.3 + 0.5 * rr), vec4(0.5 * min(at, 1.0 - at), 0.12 + 0.4 * odd, 0.5, 0.1 + 0.26 * odd + 0.2 * min(at, 1.0 - at)), fits), here);
      filled = max(filled, here);
      fits *= here;
      g.small = max(g.small, fits * odd);
      g.high += 0.3 * fits * smoothstep(0.0, 0.3, min(at, 1.0 - at)) * sqrt(rr) / size;
    }
    if (i < 2) g.pods[i] = seen * smoothstep(0.6, 0.45, rr);
    else g.small = max(g.small, seen * smoothstep(0.6, 0.45, rr));
    float k = swells / rr;
    w *= k;
    size *= k;
  }
  g.trap = mix(g.trap, inner, filled);
  return g;
}
// The pattern at w, a place in a cell of the fourth fold, of whose units a pixel is fine. Its tiles are px to twice that wide (of 450 rows):
// as a wall comes nearer, smaller ones come in on it.
Gems gemsAt(vec2 w, float fine, vec2 slide, float px) {
  // At a flat angle a pixel is a long strip of the wall: the tiles are larger there, and what is finer than the strip is left out sooner.
  fine /= sqrt(slant);
  float want = max(log2(900.0 / (fine * uSize.y * px)), 0.0), octave = floor(want), by = exp2(octave);
  finerBy = smoothstep(0.65, 1.0, want - octave);
  fine /= sqrt(sqrt(slant));
  tiled = vec4(by * w + slide, 2.0 * by * w + slide);
  Gems g = gemmed(tiled.xy, fine * by);
  g.high /= by;
  if (finerBy > 0.0) {
    Gems h = gemmed(tiled.zw, fine * 2.0 * by);
    g.trap = mix(g.trap, h.trap, finerBy);
    g.pods = mix(g.pods, h.pods, finerBy);
    g.high = mix(g.high, 0.5 * h.high / by, finerBy);
    g.small = mix(g.small, h.small, finerBy);
    g.turn = mix(g.turn, h.turn, finerBy);
  }
  return g;
}
vec2 slid() { return 0.12 * vec2(cos(uPulse), sin(uPulse)); }
float highAt(vec3 at, float pixel) {
  vec3 p = folded(at);
  float finer = 1.0;
  for (int i = 0; i < 4; i++) {
    p = 2.0 * fract(0.5 * p + 0.5) - 1.0;
    if (i == 3) break;
    float k = swell / max(dot(p, p), 1e-6);
    p *= k;
    finer *= k;
    if (i == 0 && uSkin > 1.5) p.z = abs(p.z) - OPEN;
  }
  return gemsAt(acrossOf(p), finer * pixel, slid(), GEM_PX).high / finer;
}

// What the surface at a point is painted by. FX-86: a fold whose cells are finer than a pixel, whose width there is given, is left
// out, softly, so that small parts melt into their neighbours instead of glittering.
void paintedBy(vec3 at, float pixel) {
  walled = 0.0;
  lined = 9.0;
${being ? `  if (onBeing) {
    // FX-102: its rings and beads stand for the folds, so that every drawing of a look draws it as it draws the place.
    float ring = mark.z, small = fineSeen;
    trap = vec4(0.5 * mark.x, fract(0.37 * ring) + 0.25 * fine.z * small, 0.5 * mark.y, 0.1 + 0.34 * (1.0 - 0.5 * mark.w));
    trap.xz = min(trap.xz, mix(vec2(1.0), vec2(0.06) + 0.3 * fine.xy, small));
    local = vec3(0.7 * mark.x, 0.31 * ring, mark.y);
    beadSeen = small;
    pods = vec2(mod(ring, 3.0) == 1.0 ? 1.0 : 0.0, mod(ring, 3.0) == 2.0 || (fine.z == 1.0 && small > 0.5) ? 1.0 : 0.0);
    return;
  }
` : ''}  vec3 p = folded(at);
  bool facing = uSkin > 1.5;
  float scale = 1.0;
  trap = vec4(9.0);
  local = p;
  pods = vec2(0.0);
  float still = 1.0; // how much of the light is left for this fold and those within it
  for (int i = 0; i < FOLDS; i++) {
    p = 2.0 * fract(0.5 * p + 0.5) - 1.0;
    float rr = max(dot(p, p), 1e-6);
    trap = mix(min(trap, vec4(abs(p), rr)), trap, i == 0 ? 0.0 : smoothstep(0.12, 0.5, scale * pixel));
    // A fold's edge that would be wider than EDGE_KEPT is EDGE_PX wide, so that a near wall is not all line. A bead's or a rope's is under it.
    vec3 ap = abs(p);
    float line = uSkin < 0.5 ? min(ap.x, ap.z) : uSkin < 1.5 ? min(ap.y, ap.z) : min(ap.x, ap.y), seen = i == 0 ? 0.0 : smoothstep(0.12, 0.5, scale * pixel);
    float wide = 0.075 * 450.0 / (scale * pixel * uSize.y); // how wide the edge was made, in pixels of 450 rows
    line /= mix(1.0, min(EDGE_PX / wide, 1.0), smoothstep(EDGE_KEPT, 1.2 * EDGE_KEPT, wide));
    lined = mix(min(lined, line), lined, seen);
    if (i == 3) { local = p; wallScale = scale; }
    // FX-98: the pods of the third and the fourth fold. One finer than about 6 pixels of 360 rows is none, and keeps the colour round it.
    if (i == 2 || i == 3) pods[i - 2] = smoothstep(0.2, 0.32, rr) * (1.0 - smoothstep(0.35, 0.9, scale * pixel * uSize.y / 60.0));
    float k = swell / rr;
    p *= k;
    scale *= k;
    if (i == 0 && facing) p.z = abs(p.z) - OPEN;
    float next = i == FOLDS - 1 ? 0.0 : still * (1.0 - smoothstep(LIGHT_GONE.x, LIGHT_GONE.y, scale * pixel));
    shares[i] = still - next;
    still = next;
  }
  walled = 1.0 - smoothstep(GEM_FROM, GEM_TO, scale * pixel * uSize.y / 450.0);
}
void ringed(float pixel) {
  wall = gemsAt(acrossOf(local), wallScale * pixel, slid(), GEM_PX);
  wall.high /= wallScale;
  vec4 t = uSkin < 0.5 ? wall.trap : uSkin < 1.5 ? wall.trap.yxzw : wall.trap.xzyw;
  trap = mix(trap, t, walled);
  pods = mix(pods, wall.pods, walled);
  lined = mix(lined, min(wall.trap.x, wall.trap.z), walled);
}

// FX-113: the distance to the surface, and the same as far as a pixel sees it: each fold's own, by its share of the light at the point that is lit.
vec2 foldsAt(vec3 at) {
  vec3 p = folded(at);
  float scale = 1.0, sum = 0.0, skin = 0.0;
  for (int i = 0; i < FOLDS; i++) {
    p = 2.0 * fract(0.5 * p + 0.5) - 1.0;
    float k = swell / max(dot(p, p), 1e-6);
    p *= k;
    scale *= k;
    if (i == 0 && uSkin > 1.5) p.z = abs(p.z) - OPEN;
    skin = (uSkin < 0.5 ? abs(p.y) : uSkin < 1.5 ? abs(p.x) : abs(p.z)) / scale;
    sum += shares[i] * skin;
  }
  return vec2(skin, sum);
}

// Squared for the most part, so that the hues are deep: a plain cosine wave is pastel.
vec3 paint(float t) { vec3 c = max(uMid + uSwing * cos(2.0 * PI * (t * uReachOf + uApart)), 0.0); return mix(c * c, c, 0.2); }

// The scene in a mirror-repeated square, read smoothly between its pixels.
vec3 readAt(sampler2D from, vec2 q) {
  ivec2 size = textureSize(from, 0);
  q = abs(mod(q, 2.0) - 1.0) * vec2(size) - 0.5;
  ivec2 at = ivec2(floor(q));
  vec2 f = fract(q);
  ivec2 top = size - 1;
  vec3 a = texelFetch(from, clamp(at, ivec2(0), top), 0).rgb, b = texelFetch(from, clamp(at + ivec2(1, 0), ivec2(0), top), 0).rgb;
  vec3 c = texelFetch(from, clamp(at + ivec2(0, 1), ivec2(0), top), 0).rgb, d = texelFetch(from, clamp(at + 1, ivec2(0), top), 0).rgb;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
vec3 sceneAt(vec2 q) { return readAt(uScene, q); }
// FX-113: the scene on a wall as coarse as a pixel is there, which covers 'fine' of the scene's width or height.
vec3 laidAt(vec2 q, float fine) {
  float soft = smoothstep(0.003, 0.009, fine), gone = smoothstep(MEAN_FROM, MEAN_TO, fine);
  if (gone >= 1.0) return texelFetch(uMean, ivec2(0), 0).rgb;
  vec3 c = soft > 0.0 ? readAt(uSoft, q) : vec3(0.0);
  // Light and dark cells side by side come out darker than their mean, since bright light is rolled off: read as it is, the soft copy made yellow rims cream.
  c *= mix(SOFT_LIT, 1.0, uPainted * uPainted * uPainted);
  if (soft < 1.0) c = mix(sceneAt(q), c, soft);
  return gone > 0.0 ? mix(c, texelFetch(uMean, ivec2(0), 0).rgb, gone) : c;
}

${being ? `// FX-113: the scene on a bead of somebody: its soft copy, and on one too small to show that the mean of the part a bead shows.
vec3 beadLaid(vec2 q) { return mix(texelFetch(uMean, ivec2(1, 0), 0).rgb, readAt(uSoft, q), beadSeen); }
` : ''}${being ? BEING_EYE : ''}void main() {
  vec2 uv = 2.0 * (gl_FragCoord.xy - uCentre) / uSize.y;
  float r = length(uv);
  vec3 from = vec3(uSway, uAhead);
  vec3 along = rayAt(uv);
  // FX-87: what the ray passes close by is summed over the way it goes, not by its steps, so that their length does not show:
  // near for the glow about edges, crowd for how hollow the place it ends in is.
  float t = 0.02, near = 0.0, crowd = 0.0, last = 0.0;
  bool met = false;
  for (int i = 0; i < uSteps; i++) {
    float d = max(distanceAt(from + along * t), 1e-6);
    float glow = exp(-140.0 * d) / (1.0 + 3.0 * t);
    if (i > 0) {
      // The step just taken over the mean distance along it, with the distance falling or growing evenly.
      float ratio = d / last, passed = uStride * (abs(ratio - 1.0) < 0.01 ? 1.0 : log(ratio) / (ratio - 1.0));
      crowd += passed;
      near += passed * glow;
    }
    if (d < 0.0006 * t) {
      met = true;
      // Back to where the distance was just that small, so that steps of any length end at one place.
      if (i > 0) t -= uStride * last * clamp((0.0006 * t - d) / max(last - d, 1e-6), 0.0, 1.0);
      break;
    }
    last = d;
    t += uStride * d;
    if (t > FAR) break;
  }
  vec3 endLight = paint(uHueAt + 0.12) * 0.6 + 0.4;
  float aside = length(uv - uFar);
  // The haze the way ends in, in the place's colour and deeper toward the edges, so that no gap is a black hole.
  vec3 haze = (paint(uHueAt + 0.12) + 0.12 * uEdgeLight + 0.04) * mix(0.34, 0.16, smoothstep(0.0, 1.2, aside)) * (1.0 - 0.6 * uBall);
  // FX-98: in the look's second colour, by as much as the walls are the look's and not the scene's.
  if (uAccent.y > 0.0) haze = mix(haze, uSecond * most(haze), uAccent.y * (1.0 - uPainted));
${being ? `  vec3 plain = haze; // what somebody is seen through, as the haze was before FX-103
` : ''}  // FX-103: the way ends in more of the place: rings within rings that come out of its far point.
  {
    vec2 from_ = uv - uFar;
    float turns = uGems.y / PI;
    vec2 w = turns * vec2(-log(aside + 0.03), atan(from_.y, from_.x));
    w.x += uPulse / PI;
    float fine = 2.0 * turns / (uSize.y * (aside + 0.03));
    Gems far = gemsAt(w, fine, vec2(0.0), FAR_PX);
    float thin = clamp(1.5 * fine, 0.018, 0.05), ring = 1.0 - smoothstep(thin, 2.0 * thin, far.trap.x);
    // The haze keeps its own colour, and the smaller rings take another: it is seen through every gap of the place.
    float other = max(far.pods.y, far.small);
    vec3 lit = mix(haze, most(haze) * mix(paint(uHueAt + 0.12 + 0.8 * far.trap.x + 0.5 * far.trap.y), uThird, other * uAccent.y), mix(0.15, 0.75, other));
    haze = mix(haze, lit * (0.2 + 1.2 * smoothstep(0.0, 0.45, far.trap.w)) + ring * 1.1 * most(haze) * uEdgeLight, smoothstep(0.0, 0.1, aside));
  }
  // They and the haze lie about the way's far point, wherever it is seen.
  // Slow rings of light come up it, so that it reads as depth and not as a flat disc.
  float slow = 1.0 + 0.16 * smoothstep(0.02, 0.2, aside) * sin(7.0 * log(aside + 0.02) - uPulse);
  haze *= slow;
  vec3 c = haze;
  if (met || t < FAR) {
    vec3 p = from + along * t;
${being ? `    // FX-102: what the last look at the distance found is kept before the light asks for it at other points.
    distanceAt(p);
    bool its = onBeing, eye = isEye;
    vec4 bead = mark, grain = fine;
    vec3 eyeOf = eyeAt, dir = eyeSees;
` : ''}    paintedBy(p, 1.6 * t / uSize.y);
    float h = 0.0008 * t + 0.0002;
${being ? `    if (its) h *= 2.0;
` : ''}    // FX-113: how much of the light here falls on folds finer than the pixel, and how the wall lies without them.
    float rough = 0.0;
    vec3 whole = vec3(0.0), n = vec3(0.0);
    // One place in the program that asks for the distance, and not six: a browser builds it sooner.
    for (int k = 0; k < 6; k++) {
      int axis = k / 2;
      float way = k % 2 == 0 ? 1.0 : -1.0;
      vec3 to = vec3(axis == 0, axis == 1, axis == 2) * way;
      vec2 d = ${being ? 'its ? vec2(distanceAt(p + h * to)) : ' : ''}foldsAt(p + h * to);
      n += to * d.x;
      whole += to * d.y;
    }
    n = normalize(n + 1e-9);
    ${being ? 'if (!its) ' : ''}{
      rough = 1.0 - shares[FOLDS - 1];
      if (rough > 0.0) {
        whole = normalize(whole + 1e-9);
        if (dot(whole, along) > 0.0) whole = -whole;
      }
    }
    if (walled > 0.0) {
      slant = clamp(abs(dot(n, along)), 0.08, 1.0);
      ringed(1.6 * t / uSize.y);
    }
    // The coordinate that is nothing on the surface itself is y for every skin, so that edges and bands lie across it.
    vec4 tr = uSkin < 0.5 ? trap : uSkin < 1.5 ? trap.yxzw : trap.xzyw;
    vec3 q = local;
    vec4 copies = tiled;
    float copied = finerBy;
    if (walled > 0.0) {
      // The pattern stands out of the wall.
      float px = 1.6 * t / uSize.y, step = max(px, 1e-4), here = wall.high;
      vec3 one = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), two = cross(n, one);
      vec3 slope = (one * (highAt(p + step * one, px) - here) + two * (highAt(p + step * two, px) - here)) * GEM_RELIEF * walled / step;
      n = normalize(n - slope / (1.0 + 0.5 * length(slope)));
    }
    float hollow = clamp(2.2 * tr.w, 0.0, 1.0);
    hollow *= hollow * (1.0 - 0.55 * min(crowd / CROWDED, 1.0));
    float graze = mix(pow(max(0.0, 1.0 - abs(dot(n, along))), 3.0), GRAZED, rough);
    // A slow wave of colour runs down the way toward the view.
    float hue = uHueAt + 0.8 * tr.x + 0.55 * tr.y - 0.35 * tr.z + 0.08 * sin(PI * p.z + uPulse) + walled * wall.turn;
${being ? `    if (its) hue = uHueAt + 0.17 * bead.z + 0.13 * grain.z + 0.08 * bead.w;
` : ''}    vec3 base = paint(hue);
    // Bands that follow the forms, softer with distance so that none is finer than a pixel.
    float close = exp(-0.45 * t), wide = 0.1 + 0.5 * (1.0 - close);
    float first = 1.0 - smoothstep(0.12 - 0.1 * wide, 0.12 + wide, abs(sin(34.0 * tr.w - uPulse)));
    float second = 1.0 - smoothstep(0.16, 0.16 + wide, abs(sin(21.0 * tr.x + 13.0 * tr.z + uPulse)));
    vec3 above = normalize(vec3(0.3 * sin(uPulse), 0.65, -0.65)), ahead = normalize(vec3(uSway + uEnd, uAhead + ${float(LIGHT_AT)}) - p);
${being ? `    if (its) { first *= 0.6; second *= 0.25; }
` : ''}    float down = max(dot(n, above), 0.0), back = max(dot(n, ahead), 0.0) * (uSkin < 0.5 ? 1.0 : 0.45);
    if (rough > 0.0) {
      // What is finer is lit as the mean of folds that face every way the view sees.
      float side = uSkin < 0.5 ? 1.0 : 0.45;
      down = mix(down, 0.4 * max(dot(whole, above), 0.0) + 0.18 * (1.0 - dot(along, above)), rough);
      back = mix(back, (0.41 * max(dot(whole, ahead), 0.0) + 0.14 * (1.0 - dot(along, ahead))) * side, rough);
    }
    if (uAccent.y > 0.0) base = accented(base, 1.0 - smoothstep(0.1, 0.8, (0.05 + 1.15 * down + 2.0 * back) * hollow * (1.0 - 0.85 * second * close)));
    base = mix(base, paint(hue + 0.38), 0.85 * first * close);
    base *= 1.0 - 0.85 * second * close;
    // The scene is laid on by its own light and colour, so that a bright window or a red cloth is still seen as one.
    vec3 laid = ${being ? 'its ? beadLaid(0.5 * q.xz + 0.5) : ' : ''}laidAt(acrossOf(q), wallScale * 1.6 * t / uSize.y);
    // FX-113: the mean of a scene of many colours is a grey, so where it is no more than that the wall's own colour comes back by a part.
    float tint = uPainted * (1.0 - OWN * ${being ? '(its ? 0.0 : ' : ''}smoothstep(MEAN_FROM, MEAN_TO, wallScale * 1.6 * t / uSize.y)${being ? ')' : ''} * (1.0 - walled) * (1.0 - uPainted));
    if (walled > 0.0) laid = mix(laid, mix(readAt(uSoft, GEM_SCENE * copies.xy), readAt(uSoft, GEM_SCENE * copies.zw), copied), walled);
    // On a ringed wall it is a tint, and the rings have the colour, but where the walls are to be the scene's own.
    float painted = tint * mix(1.0, 0.4 + 0.6 * uPainted, walled);
    base = mix(base, richer(laid, 1.5) * 2.2, painted * (1.0 - 0.6 * first * close));
    float edge = 1.0 - smoothstep(0.02, 0.075, ${being ? 'its ? min(tr.x, tr.z) : ' : ''}lined);
    c = base * (0.05 + 1.15 * down) + base * endLight * back * 2.3 + paint(hue + 0.3) * first * close * (1.0 - second) * 0.32;
    c += uEdgeLight * edge * (0.15 + 0.9 * down + 1.2 * back);
    vec3 off = reflect(along, n);
    c += (endLight * pow(max(dot(off, ahead), 0.0), 20.0) * 1.2 + pow(max(dot(off, above), 0.0), 50.0) * 1.3) * (1.0 - rough);
    c += (endLight * 0.026 + 0.013) * rough;
    c += mix(paint(1.3 * graze + uHueAt + 0.5 + 0.3 * mix(n.y, whole.y, rough)), base, 0.5 * tint) * graze * 1.6;
    c *= ${being ? 'its ? max(hollow, 0.35) : hollow' : 'hollow'};
    // FX-86: the other drawings of the same surface, each by its share.
    // FX-98: where they take the accents: on the smaller pods and, in a world whose accents are not small, on the larger too.
    float small = pods.y * (1.0 - pods.x * (1.0 - uAccent.x / max(uAccent.y, 1e-6)));
    vec3 other = vec3(0.0);
    float lines = clamp(edge + first * close * (1.0 - 0.5 * second) + 0.8 * graze, 0.0, 1.0);
    float shape = 0.35 + 0.9 * down + 0.9 * back;
    // The scene stays on the surface in each: as colour in the grounds and panes, as light and dark in the two colours.
    vec3 seen = min(richer(laid, 1.5) * 2.2, vec3(1.2));
    if (uDrawn.x > 0.0) {
      vec3 deep = paint(hue);
      if (uAccent.y > 0.0) deep = mix(accented(deep, 1.0 - small), 1.6 * deep * GARNET, pods.x * (uAccent.y - uAccent.x)) * (1.0 + 0.3 * uAccent.y);
      vec3 ground = mix(deep * 0.09, seen * 0.3, tint) * shape + 0.012 * uEdgeLight;
      vec3 light = mix(uEdgeLight, paint(hue + 0.3), 0.35);
      if (uAccent.y > 0.0) light = mix(light, mix(richer(light, 1.5), asLight(uThird, light), small), uAccent.y);
      // Gold light falls off through garnet: dim yellow between close lines is mustard.
      light *= mix(vec3(1.0), GARNET, (uAccent.y - uAccent.x) * (1.0 - smoothstep(0.25, 0.8, lines)));
      light *= 0.5 + shape;
      light *= lines;
      if (uAccent.y > 0.0) light = mix(light, relieved(light), uAccent.y);
      other += uDrawn.x * (ground + light);
    }
    if (uDrawn.y > 0.0) {
      vec3 one = paint(uHueAt + 0.12) + 0.03;
      one -= 0.7 * min(min(one.r, one.g), one.b);
      one /= max(max(one.r, one.g), one.b);
      float tone = (0.1 + 0.75 * down + 0.6 * back) * (1.0 - 0.8 * second * close) * (0.08 + 0.92 * hollow) + 0.3 * edge + 0.25 * graze;
      tone *= mix(1.0, 0.35 + 1.3 * dot(seen, vec3(0.2126, 0.7152, 0.0722)), tint);
      if (uAccent.y > 0.0) {
        // The depths are under half as light to the eye as the light, so that the forms stand out by light as well as by hue.
        vec3 depths = mix(uSecond, uDeepest, 1.0 - smoothstep(0.1, 0.24, tone)), light = 1.3 * uLead + 0.05;
        depths *= clamp(0.4 * seenAs(light) / seenAs(depths), 0.5, 1.5);
        one = mix(one, mix(light, depths, 1.0 - smoothstep(0.32, 0.46, tone)), uAccent.y);
      }
      other += uDrawn.y * (one * (0.02 + 0.55 * tone) + vec3(1.3) * pow(clamp(tone, 0.0, 1.3), 3.0));
    }
    if (uDrawn.z > 0.0) {
      // Flat steps of the colour wave, five to a unit of the folds, with a dark line where two meet.
      float at = 5.0 * (0.8 * tr.x + 0.55 * tr.y + 0.5 * tr.w), rung = floor(at);
      float seam = smoothstep(0.0, 0.12, min(at - rung, rung + 1.0 - at));
      vec3 pane = paint(uHueAt + 0.29 * rung);
      pane /= max(1.0, max(max(pane.r, pane.g), pane.b));
      // By turns deep, plain and the light of the edges, so that they part by light in a world of one hue too.
      float turn = mod(rung, 3.0);
      vec3 rim = uEdgeLight;
      vec2 led = vec2(1.0);
      // FX-98: the light panes are by turns the edges' light and the look's own colour, so that neither whitens the other;
      // where its own is too dark to be the light one, the edges' again, and where the edges' is dark, both.
      if (uAccent.y > 0.0) {
        rim = mix(rim, richer(rim, 1.8), uAccent.y);
        float own = uAccent.x == 0.0 || mod(rung, 6.0) < 2.5 ? 0.0 : smoothstep(0.08, 0.2, seenAs(pane));
        led = mix(led, mix(vec2(mix(1.0, 0.3, smoothstep(0.25, 0.45, seenAs(rim))), 1.0), vec2(1.2, 0.2), own), uAccent.y);
        // The deep panes take the second colour, the plain ones the third, or garnet, and the light ones keep the look's own.
        vec3 taken = turn < 0.5 ? asLight(uSecond, pane) : turn > 1.5 ? richer(pane, 1.5) : uAccent.x > 0.0 ? asLight(uThird, pane) : pane * GARNET;
        pane = mix(pane, taken * (turn < 1.5 ? 1.3 : 1.0), uAccent.y);
      }
      pane = mix(pane, seen, uPainted); // by the whole of the scene's share: a pane is one flat colour, and more of its own made whole walls one
      pane = (turn < 0.5 ? 0.09 * pane : turn < 1.5 ? 0.3 * pane : mix(max(pane * led.x, rim * led.y), seen, 0.6 * uPainted)) * (0.55 + 0.45 * shape) + 0.03 * mix(uEdgeLight, uSecond, uAccent.y);
      other += uDrawn.z * mix(pane * 0.12, pane, mix(1.0, seam, close));
    }
    c = c * (1.0 - uDrawn.x - uDrawn.y - uDrawn.z) + other;
${being ? `    if (its && eye) c = irisAt(c, eyeOf, dir, n, along, above);
` : ''}    // FX-103: a wide wall keeps its hue where it is bright.
    if (walled > 0.0) {
      // Its smallest rings take another colour of the wheel, and the next by half, but where the walls are to be the scene's own.
      c = mix(c, richer(uSkin > 0.5 ? c.brg : c.gbr, 1.35), walled * max(wall.small, 0.5 * uWheel * wall.pods.y) * (1.0 - uPainted * uPainted * uPainted));
      // Its largest take the third part of the wheel, but in the gold world, where that is an olive.
      c = mix(c, richer(uSkin > 0.5 ? c.gbr : c.brg, 1.35), walled * wall.pods.x * (1.0 - wall.pods.y) * (1.0 - uPainted * uPainted * uPainted) * uWheel);
      // Bright, it keeps its hue and does not go white.
      c = mix(c, richer(c, GEM_RICH), walled);
      // A dark line lies beside each bright one.
      c *= 1.0 - 0.7 * walled * smoothstep(0.05, 0.08, lined) * (1.0 - smoothstep(0.1, 0.2, lined));
      float m = most(c);
      // What is white in a bright one is taken out for the most part, so that a pale look has pale lines and not pale walls.
      c -= 0.3 * walled * smoothstep(0.25, 0.8, m) * min(min(c.r, c.g), c.b);
      if (m > 0.6) c *= mix(1.0, (0.6 + 0.4 * (1.0 - exp(-2.5 * (m - 0.6)))) / m, walled);
    }
    c = mix(${being ? 'its ? plain * slow : ' : ''}haze, c * exp(-0.1 * t), exp(-0.03 * t * t));
  }
  // The glow about near edges, thinner over the other drawings, whose darks it would fill in.
  c += paint(uHueAt + 0.12) * min(0.018 * near, 0.5) * (1.0 - 0.75 * (uDrawn.x + uDrawn.y + uDrawn.z));
  // A wall that stands before the light hides most of it.
  c += uBall * endLight * (exp(-13.0 * aside) * 1.8 + exp(-4.5 * aside) * 0.16) * mix(0.3, 1.0, smoothstep(0.25, 0.8, t / ${float(LIGHT_AT)}));
  c = richer(c, 1.5);
  // Before the light is rolled off, so that a loud moment lifts the dark and middle parts and burns nothing out.
  c *= uLit;
  c = 1.0 - exp(-2.1 * c);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.45);
  // Linear light, as geometry mixes in.
  outColour = vec4(c, 1.0);
}`;

/** FX-113: the program that draws `uMean`, 2 pixels by 1, from the scene, by every third of its pixels each way: linear light in and out.
 *  The walls make what they read deeper and stronger (`richer` by 1.5, times 2.2, to 1.2 at most), so the mean is that of the colours made so, with that undone: the
 *  mean of the colours as they come would be made deeper as one colour, which many colours side by side are not. */
export function meanProgram(gpu) {
  return gpu.program('geometry/space-mean', `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  ivec2 size = textureSize(uImage, 0);
  // A bead asks for 0.5 to 0.85 across and 0.5 to 1 up (beadLaid), which readAt's mirror turns into 0.15 to 0.5 of the width and the first half of the rows.
  bool part = gl_FragCoord.x > 1.0;
  ivec2 from = part ? ivec2(0.15 * float(size.x), 0) : ivec2(0), to = part ? (size + 1) / 2 : size;
  vec4 sum = vec4(0.0);
  for (int y = from.y; y < to.y; y += 3) for (int x = from.x; x < to.x; x += 3) {
    vec3 c = texelFetch(uImage, ivec2(x, y), 0).rgb;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    sum += vec4(clamp(l + (c - l) * 1.5, 0.0, 1.2 / 2.2), 1.0);
  }
  vec3 c = sum.rgb / sum.a;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  outColour = vec4(l + (c - l) / 1.5, 1.0);
}`);
}

/** The program that draws a space: linear light, bottom row first as every pass here writes. */
export function spaceProgram(gpu, being = false) {
  return gpu.program(being ? 'geometry/space-being' : 'geometry/space', fragmentOf(being));
}

/** The size a frame's space is drawn at. */
export function spaceSize(width, height) {
  const rows = Math.min(height, SPACE_ROWS);
  return { width: Math.max(1, Math.round((width * rows) / height)), height: rows };
}
