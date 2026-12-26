// Geometry (FX-36), a page prototype (HK-02): full-frame symmetrical geometry, drawn as a tunnel going in, lit by the
// scene's own coarse light. Effect Index entry: geometry (docs/EFFECTS.md links it). Every figure here is guessed; the
// look is built to the DMT references' top (docs/REFERENCES.md: video 1's DMT state, videos 10 and 17): ribbed arches,
// rows of glowing dots and a tunnel in cycling colour, through which the scene's light and dark masses still show.
//
// How it is drawn:
// - Log-polar coordinates about the centre (`x`, `y`, fractions of the width and height): u = scale * folds * log(r / height) / (2 pi)
//   and v = folds * angle / (2 pi). A cell of the pattern is one unit of u by one unit of v, so it keeps its shape as it
//   goes in, and `folds` (a whole number) cells go round the centre.
// - Four families, blended by `form` (0 to 3): 0 a honeycomb lattice, 1 a tunnel of rings and ribs, 2 a spiral of arms,
//   3 a cobweb of spokes and sagging threads. Each family repeats once in u and once in v. Glowing dots sit where its
//   lines cross.
// - The colour is a hue that turns `hue` times a second and changes a little across the pattern. It is a change of
//   chroma about grey with no luminance of its own (the luminance weights of COLOUR_GLSL), so the hue does not move the
//   light, except where a channel clips.
// - Lit by the scene: the input in linear light, box-averaged into a small picture and blurred (a Gaussian of a fortieth
//   of the height, so its reach is about a twentieth), read back smoothly. `takeover` swaps the scene's own texture for
//   that coarse light and darkens the gaps between the lines; the lines and dots are that coarse light times the
//   colour times `glow`. The output is mixed over the input by `amount`, and by the edge mask (`edge` 1 keeps the
//   middle of the frame clear and grows the geometry in from the frame's edges).
// - Near the centre a cell becomes smaller than a few pixels; there the pattern fades to its mean, a soft lit centre.
//
// The flash rule (docs/PLAN.md, "The flash question the geometry waited on, answered"): no part whose light contrast is
// above 0.1 swings any point more than 2 times a second. A point sees FEATURES[i][0] bright lines or dots of family i go
// past for each unit of u the pattern travels, and FEATURES[i][1] for each unit of v it turns. Travel and turn add, so a
// point swings at most |du/dt| * (sum of the u counts) + |dv/dt| * (sum of the v counts) times a second, summed over the
// families that show. `speeds` holds that to HELD_SWINGS (1.5, under the rule's 2) by slowing both speeds by one factor,
// whatever a profile asks.
// The hue is held to MAX_SWINGS turns a second as well, though it moves no light but where a channel clips.
//
// Turns at the top (FX-44): with `visits` above 0 the wheel and the being take turns. The hold at the top is cut into
// stays of about `visits` seconds; the wheel shows alone in the even stays and the being over it in the odd ones, each
// change eased over the first seconds of a stay (`turnOf`). As the being arrives the whole frame flares yellow and white
// (`burst`), built to the second Symmetric Vision replication's second at about 94 (docs/REFERENCES.md, described). The
// turns are worked out from the frame's own `info` (`sinceTop`, `topLasts`, `seconds`), and nothing is kept from frame to
// frame. The taking of turns is not in the reference, which goes from the wheel to the being once. Every figure is guessed.
//
// Places at the top (FX-49): with `places` above 0 the seed chooses what each stay shows (`placeAt`):
// who is there (the wheel alone, the being over it, the hall alone or the being over the hall, a stay's who never its
// neighbour's at 1, and no being after a being), in a hall stay the family and the signs of `inward` and `turn`, the cells round the centre
// (`foldsOf`), and with a hold of known length each stay's share of it (`staysOf`). A change of place by a flare or a
// fall to black keeps the drawing in sight (FX-111): yellow and white at the middle of a flare, its brightest lines alone in a fall to black,
// while the one place gives way to the other. With `places` under 1 a stay keeps today's
// turn and cells with a chance of one less `places`. The old flare (`burst`) is off while `places` is above 0, since the
// changes take its place. Every figure is guessed.
//
// Each version a world of its own (FX-57): with `places` above 0 the place seed draws one world for the run (`worldOf`,
// WORLDS, stream 4409): gold, ember, neon, cold or rainbow. A world sets the open list's looks (`lookOf`, `looksAt`; the
// closed list keeps its own, `lookWorldOf`; while `places` is under 1 they are mixed with today's by `places`), the pace of the stays (`stayCountOf`: max(2, round(topLasts / (visits *
// pace)))) and the shares of the three kinds of change (`changeKind`, stream 4408): a flare, a fall to black, and a
// dissolve, in which the place before and the place after are each drawn whole with their own stay's values and mixed in
// linear light (the DISSOLVE pass) over twice a cover's time, with no cover over them. At `places` 1 the first stay is drawn
// too, from the wheel, the being and the hall; before the hold the picture is the wheel, and where the first stay is not
// the wheel the hold opens with a change into it. A hall stay has at least HALL_LEAST_FOLDS (12) folds. With `places`
// above 0 the being shows what is behind it: its share is `face` times a smoothstep of the linear luminance of its own
// looked paint over BEING_GROUND (0.03 to 0.3), so the being over the wheel and the being over the hall differ. At
// `places` 0 nothing here changes a pixel, but that a `space` is drawn in its world's colours there too (FX-112). Every figure is guessed.
//
// A hall stay's own look (FX-50): with `hall` above 0 a stay whose wheel is taken away (the hall alone, or the being over
// it) mixes what is drawn toward the hall drawn crisp on black (`hallAt` in the shader): thin lines with a narrow glow, a
// smaller figure inside each cell, lines that dim toward the far end, in the colours and drawings of the looks (`looksAt`).
// It is laid over the scene by what is drawn, as the hall was. The closed list's geometry chooses its places from the open
// list's seed where its frame's info carries it (`info.placeSeed`, FX-50). Every figure is guessed.
//
// The wheel's forms (FX-60): with `places` above 0 a stay with the wheel (the wheel alone, or the being over it) draws the
// form of the wheel's cells from the place seed (`wheelFormOf`, stream 4410), by its world's shares (WORLDS, `forms`): the
// pods of FX-42, round eyes like those of a peacock's feathers, pointed petals that overlap as a lotus's do, or tiles of
// straight-edged lozenges and triangles like cut glass (WHEEL_FORMS). Each is drawn in the same cell, with the same rings,
// turning, nesting and star, as the same Paint. Stay 0, the wheel before the hold and a stay whose who `places` below 1
// left undrawn are the pods. At `places` 0 nothing here changes a pixel. Every figure is guessed.
//
// A room with depth at the top (FX-63): with `rooms` above 0 a share of the stays after the first is a chamber, a room
// seen from inside down its length (`chamberAt` in the shader): walls of round tubes coiled as a helix that go away from
// the viewer, patterned with diamonds and eyes, lit near the frame's edge and falling into the dark far in, an eye at the
// far end, and in half of them a row of braided columns down each side that recede toward the far end (FX-66). FX-68: a
// flat floor under the walls, columns standing on it that come nearer with the walls' travel, a chamber always walked
// forward, and a far end at about a sixth of the near light. Never the first stay and never two in a row. At
// `rooms` 0 nothing here changes a pixel. Every figure is guessed.
import { SCENE_ROWS, meanProgram, spaceOf, spaceProgram, spaceSize } from '../lib/fractal-space.js';
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { blurPass, kernelOf } from './visual-acuity-suppression.js';
import { grainHash } from '../lib/hash.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';

export const prototype = true;

/** FX-48: the light of the opening's rim at its brightest, in linear light, at `wheel` 1 (guessed). */
export const RIM_LIGHT = 1.6;

/** The most times a second any point's light may swing (docs/PLAN.md). */
export const MAX_SWINGS = 2;

/** What the speeds are held to: under MAX_SWINGS, so that the scene's own changes of light, which the geometry is lit
 *  by, have room under the rule. At 2 a block of the page's flash count reached 3 flashes a second on the test video,
 *  where its moving disc passed under rings going by at 2 a second. */
export const HELD_SWINGS = 1.5;

/** For each family (honeycomb, tunnel, spiral, cobweb): the bright features a point sees go past per unit of u
 *  travelled, and per unit of v turned. Counted from the drawings below, rounded up. */
export const FEATURES = [
  [2, 2], // honeycomb: a column of cells crosses two edges per unit of u (two rows), and a row up to two per unit of v
  [1, 1], // tunnel: one ring per unit of u, one rib per unit of v
  [1, 2], // spiral: the arms run along u + v, one per unit of either; the dots on them slide along an arm by one per unit
  //         of v when the travel and the turn go opposite ways, so up to two per unit of v
  [1, 3], // cobweb: one thread per unit of u; per unit of v one spoke, and a sagging thread that passes down and up again
];

/** The families that show at `form`, with their weights. */
export function weightsOf(form) {
  return FEATURES.map((_, i) => Math.max(0, 1 - Math.abs(form - i)));
}

/** The speeds the shader draws with: `inward` (units of u a second) and the turn (units of v a second), slowed together
 *  so that no point swings more than HELD_SWINGS times a second, and the hue (turns a second) held to MAX_SWINGS. */
export function speeds(values) {
  const folds = Math.round(values.folds);
  const turnV = (values.turn / 360) * folds;
  let nu = 0;
  let nv = 0;
  weightsOf(values.form).forEach((w, i) => {
    if (w > 0) {
      nu += FEATURES[i][0];
      nv += FEATURES[i][1];
    }
  });
  const swings = Math.abs(values.inward) * nu + Math.abs(turnV) * nv;
  const slow = swings > HELD_SWINGS ? HELD_SWINGS / swings : 1;
  const hue = Math.sign(values.hue) * Math.min(Math.abs(values.hue), MAX_SWINGS);
  return { inward: values.inward * slow, turn: turnV * slow, hue, swings: swings * slow };
}

/** The fractional part, for a phase worked out in 64-bit numbers before it goes to the shader. */
const fract = (x) => x - Math.floor(x);

/** The whole cells below `cells`, so that with the fractional part they make the way a pattern has gone, forward or back,
 *  held under `period`: the number of cells after which the lines' colour is the same again (50 along the way: 11 turns of
 *  the hue and 45 of the white field's film; the folds round it). */
const hueCells = (cells, period) => Math.floor(cells) % period;

/** FX-42: the rates (turns a second, at `morph` 1) of the nine phases that move the being's folds and parts. Each is
 *  0.17 times the square root of a different number (chosen so that no two are within 0.002 of a ratio of whole numbers up to 12), so that no two line up and the whole never comes back. */
export const MORPH_RATES = [1, 3, 5, 7, 8, 10, 13, 15, 17].map((k) => 0.17 * Math.sqrt(k + 0.3));

/** FX-42: the wheel's motion at `morph` 1: its flow inward in rings a second, its turn in turns a second, and the
 *  pods' swelling in swells a second. Not held to HELD_SWINGS (FX-42 lifts that hold for the new parts). */
export const WHEEL_RATES = { flow: 0.45, spin: 0.035, swell: 0.6 };

/** How many turns a clock runs before it starts again, where one turn does not bring everything drawn from it back to what
 *  it was. The curved stripes slide by 2 for each turn and are laid on sines of 1.3, 0.7 and 1.7 times the slide, which
 *  are all whole again, to within a thousandth, after 3,550 turns (the wheel's swelling and the being's first phase); the
 *  colours of the being's spirals go in threes (its seventh). */
export const STRIPES_WHOLE = 3550;
const MORPH_WHOLE = [STRIPES_WHOLE, 1, 1, 1, 1, 1, 3, 1, 1];

/** What is added to the place of a ring of the wheel to give its number, once the flow (in rings) has started again, so
 *  that each ring keeps its number, and with it its pods' patterns and their swelling, all the way in: the rings gone in,
 *  below 0. It is 0 again after a count of rings from which everything drawn is whole: the swells go by thousandths of a
 *  ring's number, the patterns by threes, and a ring stands half a pod round from the next. */
export function ringsFrom(flow, folds) {
  let whole = 3000;
  while (whole % (2 * folds) !== 0) whole += 3000;
  return -((6 * Math.floor(flow / 6)) % whole);
}

/** FX-43: the gain on the scene's fine detail (the mean of |luminance minus the coarse light's luminance|, both as
 *  encoded light from 0 to 1, over seven points of a flat cell). Chosen on the forest clip (docs/reports/FX-43.md): about
 *  1 on its bark and dead trunks, near 0 on its flat sky. A guess fitted to one clip. */
export const DETAIL_GAIN = 18;

/** FX-43: a flat cell's threshold, or a log-polar cell's for the white field, as a share of 0 to 1 from the seed and
 *  the cell's place: the same number as the shader's `cellThreshold`. */
export function cellThreshold(seed, x, y) {
  return grainHash(x, y, 0, seed, CELL_STREAM) / 4294967296;
}

/** FX-43 round 3: how far `rooted` 1 scales down the threshold of a cell on full fine detail (to 1 - this of it). */
export const ROOTED_SCALE = 0.6;

/** FX-43 round 3: the slow noise that breaks up the flat cells' front: how many cells across one step of it is, and how
 *  far it moves the front, in parts of the distance from the frame's centre to the middle of an edge. Guessed. */
export const FLAT_NOISE_CELLS = 3;
export const FLAT_NOISE_DEPTH = 0.18;

/** FX-43: the hash's stream for the cells' thresholds. */
export const CELL_STREAM = 4300;

/** How long a change of look takes, in seconds. */
export const LOOK_FADE = 0.1;

/** The three drawings a look can take. */
export const STYLES = ['filled', 'outlines', 'one colour'];

/** FX-44: is a figure given in a frame's info: a finite number. */
const given = (x) => typeof x === 'number' && Number.isFinite(x);

/** FX-44: how far the being is there (`presence`, 0 to 1) and how far the frame flares as it arrives (`burst`, 0 to 1),
 *  from the profile's `visits` and `burst` and the frame's `info` (`sinceTop`, `topLasts`, `seconds`). With `visits` 0
 *  the being is there whenever `face` is up. An even stay at the top is the wheel's (0), an odd one the being's (1); the
 *  presence moves to a stay's value over its first min(1.2, stay / 3) seconds. Pure: nothing is kept between frames. */
export function turnOf(values, info) {
  const visits = values.visits ?? 0;
  if (!(visits > 0)) return { presence: 1, burst: 0 };
  const since = given(info?.sinceTop) ? info.sinceTop : null;
  const lasts = given(info?.topLasts) && info.topLasts >= 0.1 ? info.topLasts : null;
  let count = null;
  let stay = visits;
  if (lasts !== null) {
    count = Math.max(2, Math.round(lasts / visits));
    stay = lasts / count;
  }
  const seconds = given(info?.seconds) ? info.seconds : 0;
  const clock = since !== null ? since : seconds + 1.5 * stay;
  if (clock < 0) return { presence: 0, burst: 0 };
  const valueOf = (n) => n % 2; // the wheel's stays are even (0), the being's odd (1)
  if (lasts !== null && clock >= lasts) return { presence: valueOf(count - 1), burst: 0 };
  const number = Math.floor(clock / stay);
  const ease = Math.min(1.2, stay / 3);
  const x = Math.min(1, Math.max(0, (clock - number * stay) / ease));
  const now = valueOf(number);
  const before = number === 0 ? 0 : valueOf(number - 1);
  const presence = before + (now - before) * x * x * (3 - 2 * x);
  const rising = number > 0 && now === 1 && before === 0;
  const burst = rising ? (values.burst ?? 0) * 4 * presence * (1 - presence) : 0;
  return { presence, burst };
}

/** FX-49: the hash's streams for the places at the top: 4400 whether a stay's who is chosen, 4401 which who, 4402
 *  whether its cells are chosen, 4403 which factor, 4404 the hall's family, 4405 and 4406 the signs of `inward` and
 *  `turn`, 4407 the stay's share of the hold, 4408 the kind of the change into the stay. FX-57: 4409 the run's world
 *  (`worldOf`). FX-60: 4410 the form of a wheel stay's cells (`wheelFormOf`). FX-63: 4411 whether a stay is a chamber,
 *  4412 whether a chamber has its pillars. */
export const PLACE_STREAM = 4400;

/** FX-57: the hash's stream for the world of a run (`worldOf`). */
export const WORLD_STREAM = 4409;

/**
 * FX-57: the worlds a version's top can be, one drawn for the whole run from the place seed (`worldOf`). Every figure is
 * guessed. Each sets:
 * - its looks (`lookOf`, the open list only): `hues`, the range in turns (0 red, 1/12 orange, 1/6 yellow, 1/3 green, 2/3
 *   blue, 3/4 violet) that all three of a look's hues lie in, or 'apart' for three a third of a turn apart at any base;
 *   `saturation`, the range a look's saturation is drawn from; `styles`, the shares of filled, outlines on black and one
 *   colour; `gold`, 'always' (every look is the fixed gold look) or 'never'. A world with `today` true takes today's looks.
 * - its `pace`: a stay lasts about `visits` times this (`stayCountOf`).
 * - its `changes`: the shares of the three kinds of change of place, a flare, a fall to black and a dissolve (`coveredAt`).
 * - FX-60: its `forms`: the shares of the wheel's four forms (WHEEL_FORMS: pods, eyes, petals, tiles) in a stay with the
 *   wheel (`wheelFormOf`).
 */
export const WORLDS = [
  { name: 'gold', gold: 'always', styles: [0.5, 0.5, 0], pace: 1.4, changes: { flare: 0, black: 0.25, dissolve: 0.75 }, forms: [0.4, 0.2, 0.4, 0] },
  { name: 'ember', hues: [-0.04, 0.12], saturation: [0.8, 1], styles: [0.7, 0.2, 0.1], gold: 'never', pace: 1.2, changes: { flare: 0.25, black: 0, dissolve: 0.75 }, forms: [0.3, 0.2, 0.5, 0] },
  { name: 'neon', hues: 'apart', saturation: [1, 1], styles: [0.1, 0.8, 0.1], gold: 'never', pace: 0.8, changes: { flare: 0.5, black: 0, dissolve: 0.5 }, forms: [0.2, 0.3, 0, 0.5] },
  { name: 'cold', hues: [0.55, 0.78], saturation: [0.8, 1], styles: [0.2, 0.4, 0.4], gold: 'never', pace: 1.6, changes: { flare: 0, black: 0.5, dissolve: 0.5 }, forms: [0, 0.5, 0.2, 0.3] },
  { name: 'rainbow', today: true, pace: 1.0, changes: { flare: 0.5, black: 0.5, dissolve: 0 }, forms: [0.25, 0.25, 0.25, 0.25] },
];

/** FX-57: the world of a run, from the place seed alone: one of WORLDS, each about one run in five. Pure. */
export function worldOf(seed) {
  return WORLDS[Math.min(WORLDS.length - 1, Math.floor((grainHash(0, 0, 0, seed, WORLD_STREAM) / 4294967296) * WORLDS.length))];
}

/** FX-57: the count of stays of a hold of `lasts` seconds, for stays of about `visits` seconds at a world's pace (1 with
 *  no world): max(2, round(lasts / (visits * pace))). */
export function stayCountOf(visits, lasts, world = null) {
  return Math.max(2, Math.round(lasts / (visits * (world?.pace ?? 1))));
}

/** FX-60: the forms of the wheel's cells, by their number (`wheelForm` on a place, `uWheelForm` in the shader). */
export const WHEEL_FORMS = ['pods', 'eyes', 'petals', 'tiles'];

/** FX-60: the form of a wheel stay's cells for a draw `u` (0 to 1), by the world's shares of WHEEL_FORMS. Pure. */
export function wheelFormOf(u, world) {
  const shares = world?.forms ?? [1, 0, 0, 0];
  let sum = 0;
  for (let form = 0; form < shares.length; form++) {
    sum += shares[form];
    if (u < sum) return form;
  }
  // Rounding left u at or over the sum: the last form with a share.
  return shares.findLastIndex((share) => share > 0);
}

/** FX-57: the least folds of a hall stay (guessed): a hall of 8 folds looked sparse (the second model's reply 045). */
export const HALL_LEAST_FOLDS = 12;

/** FX-49: who is there in a place: the wheel alone, the being over the wheel, the hall alone, the being over the hall. */
export const WHOS = ['wheel', 'being', 'hall', 'being over hall', 'chamber'];

/** FX-63: is a place's who the hall (alone or under the being), or the chamber. */
const isHall = (who) => who === 2 || who === 3;
const CHAMBER = 4;

/** FX-68: the chamber's floor, a plane this far below the view's axis, in units of the vault's radius: the columns' feet
 *  (FX-66's floor line). Guessed. */
export const CHAMBER_FLOOR = 0.62;
/** FX-68: the floor's tiles across, to a unit of width (guessed). */
export const CHAMBER_TILES = 2.5;
/** FX-68: the columns stand one cell of the coils apart in depth, so that they move with the walls and the travel's wrap
 *  hands each column the place of the next. */
export const CHAMBER_PITCH = 1 / 1.6;
/** FX-68: where the columns are drawn, in depth: from `near` (out of the frame at its sides) to `far`, where a column comes
 *  in by a fade over `fade` seconds of the walk; `count` columns a side cover it. Guessed. */
export const CHAMBER_COLUMNS = { near: 0.2, far: 2.8, fade: 1, count: 6 };
/** FX-68: the far end's even colour is scaled by drawing (filled, outlines on black, one colour), so that its share of the
 *  near light is about the same in each. Guessed, from the ratio's median over 30 seeds in each drawing. */
export const CHAMBER_EVEN = [0.62, 1.1, 1.0];
/** FX-73: the chamber's ground between its figures, a dark fill (`fill`, with `stripe` more on a stripe) under its stripes
 *  drawn as lines (`lines`), as a hall's ground is; and the crest's highlight, the look's first colour with `white` of white
 *  (FX-63 had 0.65). Guessed. */
export const CHAMBER_GROUND = { fill: 0.1, stripe: 0.08, lines: 0.9, white: 0.12, groove: 0.06 };
/** FX-73: the walls' cells round the view's axis (FX-63 had 8): more and smaller figures, so that the tubes do not read
 *  as a few broad bands. Guessed. */
export const CHAMBER_CELLS = 16;
/** FX-73: the small figures on the cells' corners: fully drawn while a tube is under `shown[0]` of its width to a pixel
 *  (qpx), gone over `shown[1]` (the large figures go from 0.1 to 0.25), their fill, and how much of the groove's dark they
 *  keep out (`lift`). Guessed. */
export const CHAMBER_SMALL = { shown: [0.035, 0.085], fill: 0.8, lift: 0.8 };
/** FX-68: the one law of light over depth z, min(1, floor + (1 - floor) exp(-(z - 1) / reach)). Guessed. */
export const CHAMBER_LIGHT = { floor: 0.05, reach: 2.7 };

/** FX-49: the factors on `folds` a place can take (guessed). */
export const FOLD_FACTORS = [0.75, 1, 1.25, 1.5];

/** FX-49: the least and most a stay's share of the hold is drawn from, before the shares are made to add up (guessed). */
export const SHARE_RANGE = [0.7, 1.4];

/** FX-49: the two covers in linear light, a yellow-white flare and black (guessed). FX-111: neither is laid on flat. They say which of
 *  the two `veiled` draws, by their red. */
export const COVERS = { flare: [1.0, 0.86, 0.5], black: [0, 0, 0] };

/** FX-111: what a whole cover makes of a colour in linear light: in a flare the drawing in yellow and white, by its light, in a fall
 *  to black its brightest lines alone, dim. Built to the longer Symmetric Vision replication's second at about 94, yellow and white
 *  with the pods' dots still showing (docs/REFERENCES.md, described). Every figure is guessed. */
const VEIL_GLSL = `
vec3 veiled(vec3 colour, vec3 cover) {
  float l = dot(clamp(colour, 0.0, 1.0), vec3(0.2126, 0.7152, 0.0722));
  if (cover.r > 0.5) return mix(vec3(1.0, 0.55, 0.04), vec3(1.0, 0.97, 0.8), smoothstep(0.03, 0.45, l));
  return colour * 0.35 * smoothstep(0.12, 0.6, l);
}`;

/** FX-57: the kinds of change of place, in the order their shares are counted (`coveredAt`). */
export const CHANGES = ['flare', 'black', 'dissolve'];

/** FX-111: the part of a flare or a fall to black over which the two places are mixed, short, so that they lie over one another for
 *  about a third of a second (guessed). Before it only the old place is drawn, after it only the new one. */
const MIXED = [0.35, 0.65];

/** FX-57: the light of the being's own looked paint (linear luminance) under which it shows what is behind it and over
 *  which it covers it whole, at `face` 1 (guessed). Between, a smoothstep. */
export const BEING_GROUND = [0.03, 0.3];

/** FX-49: `folds` times a factor, to the nearest even whole number from 4 to 16, a tie going down. A factor of 1 keeps
 *  the profile's own `folds` (rounded as the shader rounds it), so that a stay with factor 1 draws today's cells. */
export function foldsOf(folds, factor) {
  if (factor === 1) return Math.round(folds);
  const half = (folds * factor) / 2;
  return Math.min(16, Math.max(4, 2 * Math.ceil(half - 0.5)));
}

/** FX-49: the places of stays 0 to count - 1, from the seed and `places` alone: for each, `who` (an index of WHOS),
 *  `factor` (of FOLD_FACTORS), and in a hall stay `form` (a whole family), `inwardSign` and `turnSign`. FX-60: a drawn
 *  place also has `wheelForm` (an index of WHEEL_FORMS): in a stay with the wheel whose who was drawn, from the world's
 *  shares (stream 4410), else 0, the pods; stay 0 is always the pods. Stay 0 is the
 *  wheel alone with the profile's own values below `places` 1; at 1 (FX-57) its who is drawn from the wheel, the being
 *  and the hall, and a stay 0 that is not the wheel draws its factor, family and signs as the others do. After it, with a chance of `places` a stay's who is one of the three
 *  that its neighbour before is not (after a being, the wheel or the hall), otherwise today's turn (the wheel in even stays, the being in odd ones); its
 *  factor is one of the four with a chance of `places`, otherwise 1. FX-63: after its who is drawn, a stay from 1 whose
 *  stay before is not a chamber is a chamber instead with a chance of `rooms` (stream 4411); a chamber has `pillars`
 *  (stream 4412, half of them). Pure. */
export function placesOf(seed, places, count, rooms = 0) {
  const at = (n, k) => grainHash(n, 0, 0, seed, PLACE_STREAM + k) / 4294967296;
  // FX-57: at `places` 1 stay 0's who is drawn too, from the wheel, the being and the hall (never the being over the hall);
  // a stay 0 that is not the wheel takes its cells, family and signs from its own draws, as any other stay does.
  const first = places >= 1 ? Math.min(2, Math.floor(at(0, 1) * 3)) : 0;
  const world = worldOf(seed);
  const out = [first === 0 ? { ...FIRST_PLACE } : drawnPlace(at, 0, first, places, null)];
  for (let n = 1; n < count; n++) {
    const before = out[n - 1].who;
    let who = n % 2;
    // FX-60: the wheel's form is drawn only where the who is, so that below places 1 the forms come with the drawn stays.
    let formWorld = null;
    if (at(n, 0) < places) {
      formWorld = world;
      // One of the three that are not the stay before's. After a being it is the wheel or the hall: a being hides
      // what is behind it at `face` 1, so a being after a being would be a cover over no change of place.
      const others = before % 2 === 1 ? [0, 2] : [0, 1, 2, 3].filter((w) => w !== before);
      who = others[Math.min(others.length - 1, Math.floor(at(n, 1) * others.length))];
    }
    // FX-63: a chamber, never after a chamber. After one the next is drawn from all four of the others (4 % 2 is 0).
    if (before !== CHAMBER && at(n, 11) < rooms) who = CHAMBER;
    out.push(drawnPlace(at, n, who, places, formWorld));
  }
  return out;
}

/** FX-57: the place before the hold, and stay 0's below `places` 1: the wheel alone with the profile's own values. */
const FIRST_PLACE = { who: 0, factor: 1, form: null, inwardSign: 1, turnSign: 1 };

/** FX-49: stay n's place for a who, its factor, family and signs from the stay's own draws (`at`). FX-60: in a stay with
 *  the wheel and a `world`, the wheel's form from the world's shares (stream 4410); with none, the pods. */
function drawnPlace(at, n, who, places, world) {
  const factor = at(n, 2) < places ? FOLD_FACTORS[Math.min(3, Math.floor(at(n, 3) * 4))] : 1;
  const hall = isHall(who);
  // FX-63: a chamber draws its signs as a hall does, has no family and no wheel's form, and has or has not its pillars.
  const chamber = who === CHAMBER;
  const signed = hall || chamber;
  const place = {
    who,
    factor,
    form: hall ? Math.min(3, Math.floor(at(n, 4) * 4)) : null,
    inwardSign: signed && at(n, 5) < 0.5 ? -1 : 1,
    turnSign: signed && at(n, 6) < 0.5 ? -1 : 1,
    wheelForm: !signed && world ? wheelFormOf(at(n, 10), world) : 0,
  };
  if (chamber) place.pillars = at(n, 12) < 0.5;
  return place;
}

/** FX-49: the lengths of the stays of a hold of `lasts` seconds cut into `count` stays: each share is drawn from
 *  SHARE_RANGE, mixed toward 1 by one less `places`, and the shares are scaled to add up to the hold. Pure. */
export function staysOf(seed, places, count, lasts) {
  const shares = [];
  for (let n = 0; n < count; n++) {
    const drawn = SHARE_RANGE[0] + (SHARE_RANGE[1] - SHARE_RANGE[0]) * (grainHash(n, 0, 0, seed, PLACE_STREAM + 7) / 4294967296);
    shares.push(1 + (drawn - 1) * places);
  }
  const total = shares.reduce((a, b) => a + b, 0);
  return shares.map((s) => (s * lasts) / total);
}

/** FX-49: do two places draw the same thing. FX-60: the wheel's form counts (the place before the hold has none: the pods). */
const samePlace = (a, b) =>
  a.who === b.who && a.factor === b.factor && a.form === b.form && a.inwardSign === b.inwardSign && a.turnSign === b.turnSign && (a.wheelForm ?? 0) === (b.wheelForm ?? 0) && (a.pillars ?? false) === (b.pillars ?? false);

/** FX-49: the profile's values as a stay at `place` draws them: its cells, and in a hall stay its family and signs.
 *  FX-63: a chamber takes its signs as a hall does, but neither the hall's family nor its least folds. */
export function stayValues(values, place) {
  const out = { ...values, folds: foldsOf(values.folds, place.factor) };
  if (isHall(place.who)) {
    // FX-57: a hall has at least HALL_LEAST_FOLDS folds, and at most 16 as foldsOf gives.
    out.folds = Math.min(16, Math.max(HALL_LEAST_FOLDS, out.folds));
    out.form = place.form;
  }
  if (isHall(place.who)) {
    out.inward = values.inward * place.inwardSign;
    out.turn = values.turn * place.turnSign;
  }
  if (place.who === CHAMBER) {
    // FX-68: a chamber is always walked forward: its walls' pattern comes toward the view (a travel below 0), whatever
    // the inwardSign drawn for it, which is kept so that no other draw of the seed moves.
    out.inward = -Math.abs(values.inward);
    out.turn = values.turn * place.turnSign;
  }
  return out;
}

/** FX-49: how far a change is covered at x, its share of the ease (0 to 1): up over the first 0.4, whole from 0.4 to
 *  0.6, down over the last 0.4 (guessed). `place` switches at 0.5, in the middle of the whole cover, and what is drawn goes from the
 *  one place to the other over MIXED (FX-111). */
export function coverShape(x) {
  if (!(x > 0 && x < 1)) return 0;
  const s = (t) => t * t * (3 - 2 * t);
  if (x < 0.4) return s(x / 0.4);
  if (x <= 0.6) return 1;
  return s((1 - x) / 0.4);
}

/** FX-49: the place to draw in a frame and the cover over it, from the profile's values, the frame's `info` and the
 *  seed (`info.placeSeed` where it is a whole number, FX-50, else the instance's own). Returns null at `places` 0 or
 *  `visits` 0 (today's turns hold). Otherwise `place` (as placesOf gives it), the stay's `number`, `cover` (0 to 1),
 *  `coverColour` (linear), the change's `kind` where there is one, and FX-57's `world` (worldOf the seed). Over a
 *  change it also gives `other`, the other of the two places, `mix`, the share of the place after, and `numbers`, the two places'
 *  stays: over the whole of a dissolve (FX-57) as its ease has it, over a flare or a fall to black (FX-111) 0 up to 0.35 of it and 1
 *  from 0.65. So the new place begins to show there at 0.35 of the change, while `visitOf` counts its stay from the middle, as when
 *  the cover hid both. Before the hold it
 *  is the wheel with no cover; from the end of the hold the last stay holds. With `topLasts` the hold is cut into
 *  `stayCountOf` stays at the world's pace; without it each stay lasts `visits` seconds. */
export function placeAt(values, info, ownSeed) {
  // FX-50: the closed list's geometry draws its places from the open list's seed, which its info carries (seed 0 is a seed).
  const seed = Number.isInteger(info?.placeSeed) ? info.placeSeed : ownSeed;
  const places = Math.min(1, Math.max(0, values.places ?? 0));
  const visits = values.visits ?? 0;
  const rooms = values.rooms ?? 0;
  if (!(places > 0) || !(visits > 0)) return null;
  const world = worldOf(seed);
  const since = given(info?.sinceTop) ? info.sinceTop : null;
  const lasts = given(info?.topLasts) && info.topLasts >= 0.1 ? info.topLasts : null;
  const seconds = given(info?.seconds) ? info.seconds : 0;
  const plain = (place, number) => ({ place, number, cover: 0, coverColour: COVERS.black, world });
  let number, start, length, count = null;
  if (lasts !== null) {
    count = stayCountOf(visits, lasts, world);
    const clock = since !== null ? since : seconds + 1.5 * (lasts / count);
    if (clock < 0) return plain({ ...FIRST_PLACE }, 0);
    const lengths = staysOf(seed, places, count, lasts);
    if (clock >= lasts) return plain(placesOf(seed, places, count, rooms)[count - 1], count - 1);
    number = 0;
    start = 0;
    while (number < count - 1 && clock >= start + lengths[number]) start += lengths[number++];
    length = lengths[number];
    return coveredAt(seed, places, world, number, clock - start, length, rooms);
  }
  const clock = since !== null ? since : seconds + 1.5 * visits;
  if (clock < 0) return plain({ ...FIRST_PLACE }, 0);
  number = Math.floor(clock / visits);
  return coveredAt(seed, places, world, number, clock - number * visits, visits, rooms);
}

/** FX-57: the world whose looks a frame takes: the place's world in the open list (a frame whose info carries no place
 *  seed), and none behind the eyelids (the closed list keeps its own looks) or with no place. */
export function lookWorldOf(at, info) {
  return at && !Number.isInteger(info?.placeSeed) ? at.world : null;
}

/** FX-57: the kind of the change into stay `number`: drawn from the world's shares of CHANGES (stream 4408), or with no
 *  world a flare or a fall to black, half and half (FX-49). */
export function changeKind(seed, number, world = null) {
  const u = grainHash(number, 0, 0, seed, PLACE_STREAM + 8) / 4294967296;
  if (!world) return u < 0.5 ? 'flare' : 'black';
  let sum = 0;
  for (const kind of CHANGES) {
    sum += world.changes[kind];
    if (u < sum) return kind;
  }
  // Rounding left u at or over the sum: the last kind with a share.
  return CHANGES.filter((kind) => world.changes[kind] > 0).at(-1);
}

/** FX-49: the place and cover `into` seconds into stay `number`, which lasts `length` seconds. FX-57: stay 0 opens with a
 *  change from the wheel where it is not the wheel; a dissolve's ease is twice a cover's, and over either `other` and
 *  `mix` say what is mixed in. */
function coveredAt(seed, places, world, number, into, length, rooms = 0) {
  const list = placesOf(seed, places, number + 1, rooms);
  const now = list[number];
  const before = number === 0 ? FIRST_PLACE : list[number - 1];
  const changes = !samePlace(now, before);
  if (number === 0 && !changes) return { place: now, number, cover: 0, coverColour: COVERS.black, world };
  const kind = changeKind(seed, number, world);
  const cover = Math.min(1.2, length / 3);
  const ease = kind === 'dissolve' ? 2 * cover : cover;
  const x = into / ease;
  const shown = x < 0.5 ? before : now;
  const out = {
    place: shown,
    number: x < 0.5 ? Math.max(0, number - 1) : number,
    cover: changes && kind !== 'dissolve' ? coverShape(x) : 0,
    coverColour: COVERS[kind === 'flare' ? 'flare' : 'black'],
    kind,
    world,
  };
  if (changes && x > 0 && x < 1) {
    // FX-111: under a cover the one place gives way to the other in sight, over MIXED.
    const u = kind === 'dissolve' ? x : Math.min(1, Math.max(0, (x - MIXED[0]) / (MIXED[1] - MIXED[0])));
    out.other = x < 0.5 ? now : before;
    out.mix = u * u * (3 - 2 * u);
    // FX-77: the stays the two places belong to, the one before first.
    out.numbers = [Math.max(0, number - 1), number];
  }
  return out;
}

/** FX-77: the stay whose draws stay `number`'s space takes: the first of the stays in a row that show the same place, since
 *  no cover stands between those. Pure. */
export function spaceStayOf(seed, places, rooms, number) {
  if (!(places > 0) || number <= 0) return 0;
  const list = placesOf(seed, places, number + 1, rooms);
  let first = number;
  while (first > 0 && samePlace(list[first], list[first - 1])) first -= 1;
  return first;
}

/**
 * FX-102: how long ago the place of stay `number` came whole on show (`into`, below 0 before it has) and for how long it is
 * (`length`), in seconds, and the `places` it is seen at. Null where there are no places. Neighbouring stays that show the same place are one.
 */
export function visitOf(values, info, ownSeed, number) {
  const seed = Number.isInteger(info?.placeSeed) ? info.placeSeed : ownSeed;
  const places = Math.min(1, Math.max(0, values.places ?? 0));
  const visits = values.visits ?? 0;
  if (!(places > 0) || !(visits > 0)) return null;
  const world = worldOf(seed);
  const lasts = given(info?.topLasts) && info.topLasts >= 0.1 ? info.topLasts : null;
  const count = lasts === null ? Infinity : stayCountOf(visits, lasts, world);
  const lengths = lasts === null ? null : staysOf(seed, places, count, lasts);
  const seconds = given(info?.seconds) ? info.seconds : 0;
  const clock = given(info?.sinceTop) ? info.sinceTop : seconds + 1.5 * (lasts === null ? visits : lasts / count);
  const startOf = (n) => (lengths === null ? n * visits : lengths.slice(0, n).reduce((a, b) => a + b, 0));
  // A row of equal places is never long, so six stays ahead find its end.
  const list = placesOf(seed, places, Math.min(count, number + 6), values.rooms ?? 0);
  const first = spaceStayOf(seed, places, values.rooms ?? 0, number);
  let next = number + 1;
  while (next < list.length && samePlace(list[next], list[number])) next += 1;
  const cover = (n) => Math.min(1.2, (lengths?.[n] ?? visits) / 3);
  const slow = (n) => changeKind(seed, n, world) === 'dissolve';
  const from = first === 0 ? 0 : startOf(first) + (slow(first) ? 1.1 : 0.5) * cover(first);
  const to = next >= count ? lasts : startOf(next) + (slow(next) ? 0.25 : 0.15) * cover(next);
  return { into: clock - from, length: to - from, places };
}

// A colour from a hue (0 to 1), a saturation and a value, in linear light.
function hsvLinear(h, s, v) {
  const k = (n) => (n + h * 6) % 6;
  const f = (n) => v - v * s * Math.max(0, Math.min(k(n), 4 - k(n), 1));
  return [f(5), f(3), f(1)].map((c) => c ** 2.2);
}

/** FX-42: the fixed gold look's colours: gold and red on black, in linear light. */
const GOLD = [[1.0, 0.55, 0.08], [0.9, 0.03, 0.01], [0.09, 0.04, 0.005]];

/** FX-42: the look after the `count`th change, drawn from the seed and the count and nothing else: its drawing (an index
 *  of STYLES: filled about one look in two, outlines on black one in three, one colour one in six) and three colours in
 *  linear light. About one look in six is gold and red on black, never two in a row; the others take three hues well apart round the
 *  wheel (about a third of a turn from each other, give or take a twentieth), so that one frame carries several.
 *  FX-57: with a `world` (WORLDS) other than one of today's looks, the world's shares of the drawings, its gold look
 *  always or never, and its range of hues and of saturation; with none, or the rainbow world, today's look. */
export function lookOf(seed, count, world = null) {
  const at = (k) => grainHash(count, 0, 0, seed, 4200 + k) / 4294967296;
  const pick = at(1);
  if (world && !world.today) {
    const [filled, outlines] = world.styles;
    const style = pick < filled ? 0 : pick < filled + outlines ? 1 : 2;
    if (world.gold === 'always') return { style, gold: true, colours: GOLD };
    const saturation = world.saturation[0] + (world.saturation[1] - world.saturation[0]) * at(5);
    const turn = at(3) < 0.5 ? 1 : -1; // the order of the three
    let hues;
    if (world.hues === 'apart') {
      const base = at(2);
      hues = [base, base + turn * (1 / 3 + 0.1 * (at(4) - 0.5)), base + turn * (2 / 3 + 0.1 * (at(6) - 0.5))];
    } else {
      // One hue in each third of the world's range, so that the three stay apart within it.
      const [low, high] = world.hues;
      const third = (high - low) / 3;
      const spread = [low + third * at(2), low + third * (1 + at(4)), low + third * (2 + at(6))];
      hues = turn > 0 ? spread : spread.reverse();
    }
    return { style, gold: false, colours: hues.map((h) => hsvLinear(fract(h), saturation, 1)) };
  }
  const style = pick < 0.5 ? 0 : pick < 5 / 6 ? 1 : 2;
  // Gold never follows gold, so that every change brings new colours.
  const goldDraw = (n) => grainHash(n, 0, 0, seed, 4200) / 4294967296 < 0.2;
  if (goldDraw(count) && !goldDraw(count - 1)) {
    return { style, gold: true, colours: GOLD };
  }
  const base = at(2);
  const turn = at(3) < 0.5 ? 1 : -1; // the order of the three round the wheel
  const hues = [base, base + turn * (1 / 3 + 0.1 * (at(4) - 0.5)), base + turn * (2 / 3 + 0.1 * (at(6) - 0.5))];
  return { style, gold: false, colours: hues.map((h) => hsvLinear(fract(h), 0.8 + 0.2 * at(5), 1)) };
}

/** FX-42: the looks to draw at `seconds`: the one before the last change, the one after it, and how far the change has
 *  gone (0 to 1 over LOOK_FADE). `restyle` is changes a second; at 0 the look is the first one, held. FX-57: `world` is
 *  passed to lookOf. With a world and `share` (the profile's `places`) above 0 and under 1, the world's looks come in as
 *  `places` rises: `before` is the look of this count with no world, `after` the world's look of the same count, and `mix`
 *  is `share` (so a change of look in that range is a cut, not a fade). At `share` 1, or with no world, as above. */
export function looksAt(restyle, seconds, seed, world = null, share = 1) {
  const count = restyle > 0 ? Math.floor(restyle * seconds) : 0;
  if (world && share > 0 && share < 1) {
    return { before: lookOf(seed, count), after: lookOf(seed, count, world), mix: share, count };
  }
  if (!(restyle > 0)) {
    const only = lookOf(seed, 0, world);
    return { before: only, after: only, mix: 1, count: 0 };
  }
  const since = seconds - count / restyle;
  const mix = Math.min(1, Math.max(0, since / LOOK_FADE));
  return { before: lookOf(seed, count - 1, world), after: lookOf(seed, count, world), mix, count };
}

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

const FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uLight;
uniform vec2 uSize;
uniform vec2 uCentre;
uniform float uLightStep;
uniform float uFolds;
uniform float uScale;
uniform float uTravel;
uniform float uTurn;
uniform float uHue;
uniform float uForm;
uniform float uAmount;
uniform float uTakeover;
uniform float uGlow;
uniform float uEdge;
uniform float uBloom;
uniform float uNeon;
uniform float uFace;
uniform float uFaceGlow;
uniform float uBurst;
uniform sampler2D uSpaceDrawn; // FX-77: the place as a space in three dimensions, in linear light, at its own size
uniform float uSpace; // FX-77: how far the space stands for the place
uniform float uCover; // FX-49: how far the whole frame is mixed toward what veiled makes of it
uniform vec3 uCoverColour;
uniform float uIris;  // FX-48: 1 shows the wheel, the being and the flare over the whole frame; below, only inside a disc
uniform float uReach; // FX-48: the distance from the centre to the frame's farthest corner, in pixels
uniform float uFine;
uniform float uCell;
uniform float uRooted;
uniform float uPiecemeal;
uniform float uDetailGain;
uniform float uTravelWhole;
uniform float uTurnWhole;
uniform vec2 uHueCells; // the whole cells travelled and turned since the clock began, for the colour of the lines
uniform int uSeed;
out vec4 outColour;
${COLOUR_GLSL}
${HASH_GLSL}
const float PI = 3.14159265358979;
const float SQRT3 = 1.7320508075688772;

// The distance from x to the nearest whole number.
float toWhole(float x) { return abs(x - floor(x + 0.5)); }

// A line's light at distance d (cell units) from its middle, for a core of half-width w: a bright core and a soft halo.
float line(float d, float w) { return exp(-(d * d) / (w * w)) + 0.35 * exp(-(d * d) / (25.0 * w * w)); }

// A dot's light at distance d from its middle, for a radius w.
float dotAt(float d, float w) { return 1.6 * exp(-(d * d) / (w * w)); }

// The coarse light, read between the small picture's texels.
vec3 coarse(vec2 pixel) {
  vec2 p = pixel / uLightStep - 0.5;
  ivec2 size = textureSize(uLight, 0);
  ivec2 a = ivec2(floor(p));
  vec2 f = p - floor(p);
  vec3 c00 = texelFetch(uLight, clamp(a, ivec2(0), size - 1), 0).rgb;
  vec3 c10 = texelFetch(uLight, clamp(a + ivec2(1, 0), ivec2(0), size - 1), 0).rgb;
  vec3 c01 = texelFetch(uLight, clamp(a + ivec2(0, 1), ivec2(0), size - 1), 0).rgb;
  vec3 c11 = texelFetch(uLight, clamp(a + ivec2(1, 1), ivec2(0), size - 1), 0).rgb;
  return mix(mix(c00, c10, f.x), mix(c01, c11, f.x), f.y);
}

// 0: a honeycomb. Pointy-topped hexagons one unit wide in v; u is stretched by sqrt(3) so that two rows make one unit of u.
float honeycomb(vec2 uv, float w) {
  vec2 p = vec2(uv.y, uv.x * SQRT3);
  const vec2 s = vec2(1.0, SQRT3);
  // Two lattices of centres, at ((i + 0.5), (j + 0.5) sqrt(3)) and at (i, j sqrt(3)); the nearer centre's cell holds p.
  vec2 qa = p - (floor(p / s) + 0.5) * s;
  vec2 qb = p - floor(p / s + 0.5) * s;
  vec2 q = dot(qa, qa) < dot(qb, qb) ? qa : qb;
  vec2 a = abs(q);
  float edge = 0.5 - max(a.x, dot(a, vec2(0.5, 0.5 * SQRT3)));
  // The nearest corner: corners are at 30 + 60k degrees, 1 / sqrt(3) from the middle.
  float angle = atan(q.y, q.x);
  float k = floor((angle - PI / 6.0) / (PI / 3.0) + 0.5);
  float c = PI / 6.0 + k * PI / 3.0;
  float corner = length(q - vec2(cos(c), sin(c)) / SQRT3);
  return line(edge, w) + dotAt(corner, 2.2 * w);
}

// FX-43: a honeycomb fixed to the screen, its cells all one size. p is the place in units of the distance between two
// neighbouring cells' centres, measured from the geometry's centre. The same drawing as honeycomb(), which is left as
// it is. Returns the light; centre is the cell's centre (in the same units) and place a whole-number name for the cell.
float flatHoneycomb(vec2 p, float w, out vec2 centre, out ivec2 place) {
  const vec2 s = vec2(1.0, SQRT3);
  vec2 ca = (floor(p / s) + 0.5) * s;
  vec2 cb = floor(p / s + 0.5) * s;
  vec2 qa = p - ca;
  vec2 qb = p - cb;
  bool nearA = dot(qa, qa) < dot(qb, qb);
  vec2 q = nearA ? qa : qb;
  centre = nearA ? ca : cb;
  // The centres fall on a grid of half units across and half of sqrt(3) down, so these are whole numbers.
  place = ivec2(int(round(centre.x * 2.0)), int(round(centre.y * 2.0 / SQRT3)));
  vec2 a = abs(q);
  float edge = 0.5 - max(a.x, dot(a, vec2(0.5, 0.5 * SQRT3)));
  float angle = atan(q.y, q.x);
  float k = floor((angle - PI / 6.0) / (PI / 3.0) + 0.5);
  float c = PI / 6.0 + k * PI / 3.0;
  float corner = length(q - vec2(cos(c), sin(c)) / SQRT3);
  return line(edge, w) + dotAt(corner, 2.2 * w);
}

// FX-43: a cell's threshold, even between 0 and 1, from the seed and the cell's place.
float cellThreshold(ivec2 place) { return float(grainHash(place.x, place.y, 0, uSeed, ${CELL_STREAM})) / 4294967296.0; }

// 1: a tunnel. Rings at whole u, lit as ribs, ribs at whole v, and dots where they cross.
float tunnel(vec2 uv, float w) {
  float du = toWhole(uv.x);
  float dv = toWhole(uv.y);
  float ring = line(du, w);
  float rib = 0.7 * line(dv, w);
  float shade = 0.35 * pow(cos(PI * du), 6.0);
  return ring + rib + shade + dotAt(length(vec2(du, dv)), 2.2 * w);
}

// 2: a spiral. Arms along whole u + v, and dots on the arms at whole v.
float spiral(vec2 uv, float w) {
  float arm = toWhole(uv.x + uv.y) / sqrt(2.0);
  float dv = toWhole(uv.y);
  float du = toWhole(uv.x + uv.y);
  float shade = 0.35 * pow(cos(PI * arm * sqrt(2.0)), 6.0);
  return line(arm, w) + shade + dotAt(length(vec2(du, dv)), 2.2 * w);
}

// 3: a cobweb. Spokes at whole v, and threads at whole u that sag towards the centre between the spokes; dew at the
// crossings.
float cobweb(vec2 uv, float w) {
  float f = uv.y - floor(uv.y);
  float sag = 0.22 * (1.0 - (2.0 * f - 1.0) * (2.0 * f - 1.0));
  float thread = toWhole(uv.x + sag);
  float spoke = toWhole(uv.y);
  return line(thread, w) + 0.8 * line(spoke, w) + dotAt(length(vec2(toWhole(uv.x), spoke)), 2.2 * w);
}

// A colour scaled to the luminance of another, so that a tint changes the colour and not the light.
vec3 lumaOf(vec3 colour, vec3 like) {
  float y = dot(colour, LUMINANCE);
  return y > 0.0 ? colour * (dot(like, LUMINANCE) / y) : like;
}

// A colour with a channel over 1 mixed towards its own luminance (held to 1) until no channel is over 1, so that a
// bright line keeps its light whatever its hue, and turns white rather than changing its light as the hue turns.
vec3 intoGamut(vec3 colour) {
  colour = max(colour, 0.0);
  float y = min(dot(colour, LUMINANCE), 1.0);
  float top = max(colour.r, max(colour.g, colour.b));
  if (top <= 1.0) return colour;
  float t = (top - 1.0) / max(top - y, 1e-6);
  return mix(colour, vec3(y), clamp(t, 0.0, 1.0));
}

// A pure hue (one channel at 1, one at 0) at a place on the hue circle, in linear light.
vec3 pureHue(float h) {
  return clamp(abs(fract(h + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
}

// The white-out (DR-05, bloom): a white field of yellow cells, the pattern's lines in iridescent colour that turns with
// the distance from the centre and along the lines, as on a film of oil. g is the pattern's light, uv the cell
// coordinates, along the first of them with the whole cells gone counted in, hue the turning hue.
vec3 bloomField(float g, vec2 uv, float along, float hue) {
  // Inside a cell, pale yellow towards its middle and white at its rim.
  float inner = pow(cos(PI * toWhole(uv.x)) * cos(PI * toWhole(uv.y)), 2.0);
  vec3 field = mix(vec3(0.95, 0.93, 0.85), vec3(1.0, 0.82, 0.18), 0.75 * inner);
  vec3 film = 0.55 + 0.45 * pureHue(hue + 0.9 * along + 0.35 * g);
  return mix(field, film, clamp(0.55 * g, 0.0, 0.85));
}

// FX-43: the white field in a flat cell: its yellow at the cell's centre (dist is the distance to it, in units of the
// distance between two cells' centres), its film's colour from the cell's place on the screen (u) and its hue.
vec3 bloomFlat(float g, float dist, float u, float hue) {
  float c = cos(PI * min(dist, 0.5));
  float inner = pow(c * c, 2.0);
  vec3 field = mix(vec3(0.95, 0.93, 0.85), vec3(1.0, 0.82, 0.18), 0.75 * inner);
  vec3 film = 0.55 + 0.45 * pureHue(hue + 0.9 * u + 0.35 * g);
  return mix(field, film, clamp(0.55 * g, 0.0, 0.85));
}

// The edge mask at a pixel: 1 everywhere at edge 0; at edge 1, 1 at the frame's edges falling to 0 at the middle.
float maskAt(vec2 pixel) {
  float fromEdge = min(min(pixel.x, uSize.x - pixel.x), min(pixel.y, uSize.y - pixel.y)) / (0.5 * uSize.y);
  return 1.0 - uEdge * smoothstep(0.12, 0.75, fromEdge);
}

// FX-43 round 3: a slow noise from the seed, -1 to 1, smooth between whole-number corners of q.
float slowNoise(vec2 q) {
  vec2 i = floor(q);
  vec2 f = q - i;
  f = f * f * (3.0 - 2.0 * f);
  float a = float(grainHash(int(i.x), int(i.y), 1, uSeed, ${CELL_STREAM})) / 2147483648.0 - 1.0;
  float b = float(grainHash(int(i.x) + 1, int(i.y), 1, uSeed, ${CELL_STREAM})) / 2147483648.0 - 1.0;
  float c = float(grainHash(int(i.x), int(i.y) + 1, 1, uSeed, ${CELL_STREAM})) / 2147483648.0 - 1.0;
  float e = float(grainHash(int(i.x) + 1, int(i.y) + 1, 1, uSeed, ${CELL_STREAM})) / 2147483648.0 - 1.0;
  return mix(mix(a, b, f.x), mix(c, e, f.x), f.y);
}

// FX-43 round 3: the edge mask for a flat cell's centre. In place of the distance to the nearest edge (whose level lines
// are rectangles) it reads the distance from the frame's centre on an ellipse fitted to the frame (0 at the centre, 1 at
// the middle of each edge), broken up by a slow noise about FLAT_NOISE_CELLS cells across, so the clear middle has no
// straight sides. At edge 0 it is 1, as maskAt is.
float flatMaskAt(vec2 pixel, float cellPx) {
  float e = length((pixel - 0.5 * uSize) / (0.5 * uSize));
  float wobble = ${FLAT_NOISE_DEPTH.toFixed(4)} * slowNoise(pixel / (${FLAT_NOISE_CELLS.toFixed(4)} * cellPx));
  return 1.0 - uEdge * smoothstep(0.12, 0.75, 1.0 - e + wobble);
}

// Light as encoded (about as the eye sees steps of it), from a colour in linear light.
float seenLight(vec3 linear) { return pow(max(dot(linear, LUMINANCE), 0.0), 1.0 / 2.2); }

// FX-43: the scene's fine detail about a point (pixels): the mean of |its light minus the coarse light| at the point and
// at six points round it, 0.3 of a cell's spacing away (cellPx pixels), times the gain.
float fineDetailAt(vec2 at, float cellPx) {
  float sum = 0.0;
  for (int i = 0; i < 7; i++) {
    float a = float(i) * PI / 3.0;
    vec2 p = i == 0 ? at : at + 0.3 * cellPx * vec2(cos(a), sin(a));
    p = clamp(p, vec2(0.5), uSize - 0.5);
    vec3 here = srgbToLinear(texelFetch(uImage, ivec2(p), 0).rgb);
    sum += abs(seenLight(here) - seenLight(coarse(p)));
  }
  return uDetailGain * sum / 7.0;
}

// ---- FX-42: the wheel of nested pods and the being. ----
// Both are drawn as a Paint: how lit a region's pattern is (fill), the pattern's own lines (pline), the bright lines that
// edge every part (edge), which of the look's colours the region takes (region, 0 to 2) and how dim it sits (dim, 1 at
// the front). The look (restyle) turns a Paint into colour, so the same drawing can be filled, outlines alone on black,
// or one colour only.
struct Paint { float fill; float pline; float edge; float region; float dim; };

Paint over(Paint under, Paint top, float m) {
  Paint p;
  p.fill = mix(under.fill, top.fill, m);
  p.pline = mix(under.pline, top.pline, m);
  p.edge = mix(under.edge, top.edge, m);
  p.region = m > 0.5 ? top.region : under.region;
  p.dim = mix(under.dim, top.dim, m);
  return p;
}

// A line at distance d (in some unit) from its middle, with a core wide across each side, never under about a pixel (px is the unit
// per pixel), with a soft halo.
float aline(float d, float px, float wide) {
  float w = max(wide, 0.75 * px);
  return 1.0 - smoothstep(w, w + 1.5 * px, d) + 0.12 * exp(-(d * d) / (9.0 * w * w));
}

// An almond pointing along y: half as long as hl and half as wide as hw. The signed distance, negative inside.
float almondY(vec2 p, float hl, float hw) {
  float bend = (hl * hl + hw * hw) / (2.0 * hw);
  vec2 c = vec2(bend - hw, 0.0);
  return max(length(p - c), length(p + c)) - bend;
}

mat2 turnBy(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

// The three patterns that fill every region (kind 0 a grid of dots, 1 a lattice of cells, 2 fine curved stripes), at p
// in units of the pattern's period, px of those units to a pixel. Returns (how lit, its own lines). Where a period is
// smaller than about four pixels it fades to its mean, so that it does not alias into noise.
vec2 pattern(float kind, vec2 p, float px) {
  vec2 got;
  if (kind < 0.5) {
    float d = length(fract(p) - 0.5);
    got = vec2(1.0 - smoothstep(0.24 - px, 0.24 + px, d), aline(abs(d - 0.3), px, 0.04));
  } else if (kind < 1.5) {
    vec2 h = vec2(p.x, p.y * SQRT3);
    const vec2 s = vec2(1.0, SQRT3);
    vec2 qa = h - (floor(h / s) + 0.5) * s;
    vec2 qb = h - floor(h / s + 0.5) * s;
    vec2 q = dot(qa, qa) < dot(qb, qb) ? qa : qb;
    vec2 a = abs(q);
    float e = 0.5 - max(a.x, dot(a, vec2(0.5, 0.5 * SQRT3)));
    got = vec2(0.25 + 0.75 * smoothstep(0.02, 0.3, e), aline(e, px, 0.04));
  } else {
    float f = fract(p.x + 0.45 * sin(1.3 * p.y) + 0.2 * sin(0.7 * p.y + 1.7 * p.x));
    float d = abs(f - 0.5);
    got = vec2(smoothstep(0.22 - px, 0.22 + px, d), aline(abs(d - 0.22), px, 0.035));
  }
  return mix(vec2(0.5, 0.3), got, 1.0 - smoothstep(0.12, 0.3, px));
}

uniform float uWheel;
uniform float uNest;
uniform float uFlow;
uniform float uSpin;
uniform float uSwell;
uniform float uRingsFrom; // added to a ring's place to give its number, once uFlow has started again (ringsFrom)
uniform vec3 uMorphA;
uniform vec3 uMorphB;
uniform vec3 uMorphC;
uniform vec3 uLookA0;
uniform vec3 uLookA1;
uniform vec3 uLookA2;
uniform vec3 uLookB0;
uniform vec3 uLookB1;
uniform vec3 uLookB2;
uniform float uStyleA;
uniform float uStyleB;
uniform float uLookMix;

const float TAU = 6.28318530717959;
// How far apart the rings of the wheel are: each ring's pods are this much the size of the ring outside it.
const float RING = 0.56;
uniform float uWheelForm; // FX-60: the form of the wheel's cells: 0 pods, 1 eyes, 2 petals, 3 tiles (WHEEL_FORMS)

// ---- FX-60: the wheel's other forms. Each is drawn in a cell's own units (lp: across the cell, and its depth from the
// outer end, -0.5, to the inner end, 0.5), px of those units to a pixel, over the Paint p of the ground between the pods,
// with its nested levels faded where they grow small as the pods' are. Every figure is guessed. ----

// Eyes: a round eye in each cell, a dark pupil, an iris band with fine lines running out from the pupil and two thin
// bright rings round it, with a band of colour between them; a smaller eye inside the pupil, and so on.
Paint eyesCell(Paint p, vec2 lp, float px, float idx, float ring, float across, float swell) {
  float R = min(0.45, 0.48 * across) * (1.0 + 0.5 * (swell - 1.0));
  vec2 at = lp;
  float scale = 1.0;
  const float PUPIL = 0.4;  // the pupil's radius, of the eye's
  const float INNER = 0.37; // the smaller eye's radius, of the eye's
  for (int j = 0; j < 6; j++) {
    if (float(j) >= uNest) break;
    if (j > 0) {
      // Into the pupil: the smaller eye looks a little about as the eye swells.
      vec2 look = 0.06 * R * vec2(sin(TAU * (uSwell + 0.17 * idx + 0.31 * float(j))), cos(TAU * (0.8 * uSwell + 0.23 * ring + 0.29 * float(j))));
      at = (at - look) / INNER;
      scale /= INNER;
    }
    float shown = smoothstep(4.0, 12.0, R / (scale * px));
    if (shown <= 0.0) break;
    float ps = px * scale; // this level's units to a pixel
    float rho = length(at);
    float an = atan(at.y, at.x);
    float kind = mod(ring + idx + float(j), 3.0);
    float inEye = shown * (1.0 - smoothstep(-ps, ps, rho - R));
    // The outer band of the rings, patterned, then the inner band, in two colours.
    vec2 pa = pattern(kind, vec2(an * R * 7.0, rho * 7.0) + vec2(2.0 * uSwell, 0.0), ps * 7.0);
    p = over(p, Paint(0.2 + 0.5 * pa.x, pa.y, 0.0, mod(kind + float(j), 3.0), 0.9), inEye);
    float inRings = shown * (1.0 - smoothstep(-ps, ps, rho - 0.84 * R));
    p = over(p, Paint(0.45, 0.25 * pa.y, 0.0, mod(kind + float(j) + 2.0, 3.0), 0.75), inRings);
    // The iris: fine lines running out from the pupil, their spacing never under about four pixels.
    float inIris = shown * (1.0 - smoothstep(-ps, ps, rho - 0.7 * R));
    float spokes = 24.0;
    float gap = rho * TAU / spokes;
    float spoke = aline(toWhole(an * spokes / TAU) * gap, ps, 0.008 * R) * smoothstep(4.0, 9.0, gap / ps);
    p = over(p, Paint(0.4 + 0.4 * spoke, mix(0.3, spoke, smoothstep(4.0, 9.0, gap / ps)), 0.0, mod(kind + float(j) + 1.0, 3.0), 1.0), inIris);
    // The dark pupil.
    float inPupil = shown * (1.0 - smoothstep(-ps, ps, rho - PUPIL * R));
    p = over(p, Paint(0.02, 0.0, 0.0, mod(kind + float(j), 3.0), 1.0), inPupil);
    // The thin bright rings, and the pupil's rim.
    float e = 0.0;
    e = max(e, aline(abs(rho - R) / scale, px, 0.012 + 0.004 / scale));
    e = max(e, aline(abs(rho - 0.84 * R) / scale, px, 0.005 + 0.002 / scale));
    e = max(e, inEye * aline(abs(rho - PUPIL * R) / scale, px, 0.006 + 0.002 / scale));
    p.edge = max(p.edge * (1.0 - inPupil), shown * e);
  }
  return p;
}

// The rough signed distance to a petal whose wide end is half an ellipse about the origin, hw across and BASE times that
// deep, pointing along +y to a tip hl from it (the other half of an almond).
const float BASE = 0.45;
float petalD(vec2 q, float hl, float hw) {
  if (q.y >= 0.0) return almondY(q, hl, hw);
  vec2 e = vec2(q.x, q.y / BASE);
  float n = max(length(e), 1e-6);
  return (n - hw) / max(length(vec2(q.x, q.y / (BASE * BASE))) / n, 1e-6);
}

// One petal and the smaller ones nested in it, over p. q is the place in the cell's units from the middle of the petal's
// wide end (the tip along +y).
Paint petalAt(Paint p, vec2 q, float px, float idx, float ring, float across, float swell) {
  float hw = 0.4 * across * (1.0 + 0.5 * (swell - 1.0));
  float hl = 1.28 - BASE * hw;
  vec2 at = q;
  float scale = 1.0;
  const float SMALL = 0.5; // a nested petal's size, of the one it is in
  for (int j = 0; j < 6; j++) {
    if (float(j) >= uNest) break;
    if (j > 0) {
      at = (at - vec2(0.0, 0.12 * hl + 0.03 * sin(TAU * (uSwell + 0.19 * idx + 0.27 * float(j))))) / SMALL;
      scale /= SMALL;
    }
    float shown = smoothstep(4.0, 12.0, hw / (scale * px));
    if (shown <= 0.0) break;
    float dp = petalD(at, hl, hw) / scale;
    float inside = shown * (1.0 - smoothstep(-px, px, dp));
    float kind = mod(ring + idx + float(j), 3.0);
    vec2 pat = pattern(kind, at * (5.0 + float(j)) + vec2(0.0, 2.0 * uSwell), px * scale * (5.0 + float(j)));
    p = over(p, Paint(pat.x, pat.y, 0.0, mod(kind + float(j), 3.0), 1.0), inside);
    // Its outline, and a line down its middle from the wide end to near the tip.
    float mid = inside * (1.0 - smoothstep(0.82 * hl, 0.9 * hl, at.y)) * smoothstep(-0.8 * BASE * hw, -0.6 * BASE * hw, at.y);
    p.edge = max(p.edge, shown * aline(abs(dp), px, 0.012 + 0.004 / scale));
    p.edge = max(p.edge, mid * aline(abs(at.x) / scale, px, 0.007 + 0.002 / scale));
  }
  return p;
}

// Petals: a pointed petal in each cell, wide at its outer end and coming to a point past its inner end, where it lies
// under the next ring's petals, which sit half a cell round from it; so the petals overlap as a lotus's do. a is the
// angle about the centre, fy and dir the cell's depth and its ring's way of turning.
Paint petalsCell(Paint p, vec2 lp, float px, float idx, float ring, float across, float swell, float a, float dir) {
  // The tip of the petal of the ring outside, which turns the other way: its cell's own place.
  float th = (a / TAU - dir * uSpin) * uFolds + 0.5 * (ring - 1.0);
  float idxOut = mod(floor(th), uFolds);
  float swellOut = 1.0 + 0.2 * sin(TAU * (uSwell + 0.137 * idxOut + 0.291 * (ring - 1.0)));
  vec2 outer = vec2((fract(th) - 0.5) * across, lp.y + 1.0);
  p = petalAt(p, outer - vec2(0.0, -0.48 + BASE * 0.4 * across * (1.0 + 0.5 * (swellOut - 1.0))), px, idxOut, ring - 1.0, across, swellOut);
  // This cell's own petal, over it.
  return petalAt(p, lp - vec2(0.0, -0.48 + BASE * 0.4 * across * (1.0 + 0.5 * (swell - 1.0))), px, idx, ring, across, swell);
}

// The distance to a lozenge of half-width w and half-height h about the origin, negative inside.
float lozengeD(vec2 q, float w, float h) {
  vec2 a = abs(q);
  return (a.x * h + a.y * w - w * h) / sqrt(w * w + h * h);
}

// Tiles: straight edges only. A lozenge in each cell, its points at the cell's outer and inner ends, cut into four facets;
// a smaller lozenge inside it turned a quarter, and so on; and two triangles in each corner between lozenges, as on cut
// glass. Each facet takes its own light, which glints slowly with the swell.
Paint tilesCell(Paint p, vec2 lp, float px, float idx, float ring, float across, float swell) {
  float A = 0.5 * across;
  float w = 0.6 * A;
  const float h = 0.5;
  float small = min(0.5, 1.8 * w);
  // The corners: in each quarter of the cell, the part outside the lozenge, cut by a line from the lozenge's side point
  // to the cell's corner.
  vec2 q = abs(lp);
  vec2 qs = sign(lp + 1e-6);
  float side = (A - w) * q.y - 0.5 * (q.x - w); // > 0 on the side of the cell's outer or inner end
  float facet = (side > 0.0 ? 1.0 : 0.0) + (qs.x > 0.0 ? 2.0 : 0.0) + (qs.y > 0.0 ? 4.0 : 0.0);
  float glint = 0.5 + 0.5 * sin(TAU * (uSwell + 0.37 * facet + 0.13 * idx + 0.21 * ring));
  float kind = mod(ring + idx + facet, 3.0);
  vec2 cp = pattern(kind, lp * 6.0 + vec2(0.0, 2.0 * uSwell), px * 6.0);
  // The corners sit back from the lozenges in one colour of their own, dimmer and more even, with fainter lines, so that
  // each lozenge stands out.
  p = Paint((0.3 + 0.55 * glint) * (0.75 + 0.25 * cp.x), 0.5 * cp.y, 0.0, 2.0, 0.45 + 0.25 * glint);
  float cut = abs(side) / sqrt((A - w) * (A - w) + 0.25);
  float e = 0.55 * aline(cut, px, 0.006);
  e = max(e, 0.55 * aline(A - q.x, px, 0.006));
  e = max(e, 0.55 * aline(0.5 - q.y, px, 0.006));
  p.edge = e;
  vec2 at = lp;
  float scale = 1.0;
  for (int j = 0; j < 6; j++) {
    if (float(j) >= uNest) break;
    if (j > 0) {
      // A quarter turn in, and smaller.
      at = vec2(at.y, -at.x) / small;
      scale /= small;
    }
    float shown = smoothstep(4.0, 12.0, w / (scale * px));
    if (shown <= 0.0) break;
    float dl = lozengeD(at, w, h) / scale;
    float inside = shown * (1.0 - smoothstep(-px, px, dl));
    // Four facets, each with its own light.
    vec2 sq = sign(at + 1e-6);
    float f = (sq.x > 0.0 ? 1.0 : 0.0) + (sq.y > 0.0 ? 2.0 : 0.0);
    float light = 0.5 + 0.5 * sin(TAU * (uSwell * 0.8 + 0.29 * f + 0.11 * idx + 0.17 * float(j) + 0.07 * ring));
    float k = mod(ring + idx + float(j) + f, 3.0);
    vec2 pat = pattern(k, at * (6.0 + float(j)) + vec2(0.0, 2.0 * uSwell), px * scale * (6.0 + float(j)));
    // Its facets take the other two colours, in turn round it and from level to level.
    p = over(p, Paint((0.35 + 0.65 * light) * (0.45 + 0.55 * pat.x), pat.y, 0.0, mod(f + float(j), 2.0), 1.0), inside);
    // Its outline, and the bevels from its middle to its points.
    float bevel = min(abs(at.x), abs(at.y)) / scale;
    p.edge = max(p.edge * (1.0 - inside), shown * aline(abs(dl), px, 0.012 + 0.004 / scale));
    p.edge = max(p.edge, inside * aline(bevel, px, 0.005 + 0.002 / scale));
  }
  return p;
}

// The wheel: folds pods round the centre, a ring of smaller pods inside them and smaller ones inside those, down to a
// star at the centre. d is the place in pixels from the centre (y up), h the frame's height.
Paint wheelPaint(vec2 d, float h) {
  float r = max(length(d), 0.5);
  float a = atan(d.y, d.x);
  float ls = log(1.0 / RING);
  // The ring coordinate grows inward, and the pods flow inward with uFlow.
  float rp = log(0.5 * h / r) / ls - uFlow;
  float ring = floor(rp);
  float fy = fract(rp) - 0.5;
  // Every other ring turns the other way and sits half a pod round.
  float dir = mod(ring, 2.0) < 0.5 ? 1.0 : -1.0;
  ring += uRingsFrom;
  float th = (a / TAU + dir * uSpin) * uFolds + 0.5 * ring;
  float idx = mod(floor(th), uFolds);
  float fx = fract(th) - 0.5;
  float across = (TAU / uFolds) / ls; // a pod's width against its depth
  vec2 lp = vec2(fx * across, fy);
  float px = 1.0 / (r * ls); // local units to a pixel
  // Between the pods: fine stripes that run round, dim.
  Paint p = Paint(0.0, 0.0, 0.0, 2.0, 0.45);
  vec2 back = pattern(2.0, vec2(lp.y * 9.0, lp.x * 9.0), px * 9.0);
  p.fill = back.x * 0.6;
  p.pline = back.y;
  // A thin line between the rings, where each turns against the next.
  p.edge = 0.6 * aline(0.5 - abs(fy), px, 0.008);
  float swell = 1.0 + 0.2 * sin(TAU * (uSwell + 0.137 * idx + 0.291 * ring));
  float hw = min(0.32, 0.46 * across) * swell;
  float hl = 0.5 * swell;
  float scale = 1.0;
  vec2 at = lp;
  // FX-60: the other forms of the cells; the pods below are as they were.
  if (uWheelForm > 0.5) {
    if (uWheelForm < 1.5) p = eyesCell(p, lp, px, idx, ring, across, swell);
    else if (uWheelForm < 2.5) p = petalsCell(p, lp, px, idx, ring, across, swell, a, dir);
    else p = tilesCell(p, lp, px, idx, ring, across, swell);
  } else for (int j = 0; j < 6; j++) {
    if (float(j) >= uNest) break;
    if (j > 0) {
      // Three smaller pods along each pod's length, a level down, each turning a little against its parent.
      float c = clamp(floor(at.y / (0.6 * hl) + 0.5), -1.0, 1.0);
      at.y -= c * 0.6 * hl;
      at = turnBy(0.4 * sin(TAU * (uSwell * 0.7 + 0.21 * float(j) + 0.11 * idx + 0.3 * c))) * at * 2.4;
      scale *= 2.4;
    }
    float dp = almondY(at, hl, hw) / scale;
    float shown = smoothstep(4.0, 12.0, hw / (scale * px));
    if (shown <= 0.0) break;
    float inside = shown * (1.0 - smoothstep(-px, px, dp));
    float kind = mod(ring + idx + float(j), 3.0);
    vec2 pat = pattern(kind, at * (5.0 + float(j)) + vec2(0.0, 2.0 * uSwell), px * scale * (5.0 + float(j)));
    Paint top = Paint(pat.x, pat.y, 0.0, mod(kind + float(j), 3.0), 1.0);
    p = over(p, top, inside);
    p.edge = max(p.edge, shown * aline(abs(dp), px, 0.012 + 0.004 / scale));
  }
  // The star at the centre, with as many points as there are pods.
  float rs = 0.08 * h;
  float sa = a + TAU * uSpin;
  float star = r - rs * (0.5 + 0.5 * pow(0.5 + 0.5 * cos(sa * uFolds), 3.0));
  float inStar = 1.0 - smoothstep(-1.0, 1.0, star);
  vec2 sp = pattern(0.0, vec2(r / (0.012 * h), sa * uFolds / TAU * 2.0), 1.0 / (0.012 * h));
  p = over(p, Paint(sp.x, sp.y, 0.0, 0.0, 1.0), inStar);
  p.edge = max(p.edge, aline(abs(star), 1.0, 1.5));
  return p;
}

// The outline of a head, which changes form with the phases: a blend of an egg (an almond), a diamond and a wide mask,
// whose two halves can part and meet. h is the place in the head's own units (it is used as (|x|, y)); w the blend
// (egg, diamond, mask), part how far the halves stand apart. Roughly a signed distance, negative inside.
float headShape(vec2 h, vec3 w, float part, float hl, float hw) {
  vec2 a = vec2(abs(abs(h.x) - part), h.y);
  float egg = almondY(a, hl, hw);
  float diamond = (a.x / hw + abs(a.y) / hl - 1.0) * 0.55 * hw;
  float mask = (length(a / vec2(1.3 * hw, 0.72 * hl)) - 1.0) * 0.8 * hw;
  return (w.x * egg + w.y * diamond + w.z * mask) / (w.x + w.y + w.z);
}

// An eye across: an almond half as long as 0.13 * size, with an iris of stripes and a pupil that looks along look.
void eyeAt(inout Paint p, vec2 e, float size, float ps, vec2 look, float region, float shown) {
  float de = almondY(vec2(e.y, e.x), 0.13 * size, 0.055 * size);
  float inEye = shown * (1.0 - smoothstep(-ps, ps, de));
  vec2 wp = pattern(0.0, e * 30.0 / size, ps * 30.0 / size);
  p = over(p, Paint(0.3 * wp.x, wp.y, 0.0, region, 1.0), inEye);
  p.edge = max(p.edge, shown * aline(abs(de), ps, 0.008 * size));
  vec2 ie = e - look * size;
  float dIris = length(ie) - 0.045 * size;
  vec2 irp = pattern(2.0, vec2(atan(ie.y, ie.x) * 4.0, length(ie) * 50.0 / size), ps * 50.0 / size);
  p = over(p, Paint(irp.x, irp.y, 0.0, mod(region + 1.0, 3.0), 1.0), inEye * (1.0 - smoothstep(-ps, ps, dIris)));
  p.edge = max(p.edge, inEye * aline(abs(dIris), ps, 0.005 * size));
  float pupil = inEye * (1.0 - smoothstep(0.02 * size - ps, 0.02 * size + ps, length(ie)));
  p.fill *= 1.0 - pupil;
  p.pline *= 1.0 - pupil;
}

// The being: the same left and right and not the same all round. b is the place in units of half the frame's height
// from the centre (y up), px those units to a pixel. Its parts: a lattice of diamonds behind, a band of square spirals
// at each side, feelers, a head made of smaller heads (each with its own eyes and arch) uNest levels deep, jaws and a
// tongue, an arch, and one eye, a pair or a stack of three high in the middle. The whole comes towards the viewer and
// falls back, leans, and bends; the head's outline changes form; all of it follows the morph phases, whose rates do
// not line up.
Paint beingPaint(vec2 b, float px) {
  vec3 sa = sin(TAU * uMorphA);
  vec3 sb = sin(TAU * uMorphB);
  vec3 sc = sin(TAU * uMorphC);
  // The whole comes towards the viewer and falls back, and leans towards and away (a tilt, so it stays the same left
  // and right).
  float zoom = 1.0 + 0.22 * sin(TAU * uMorphC.x + 0.4);
  float tilt = 0.28 * sin(TAU * uMorphB.y + 1.3);
  float persp = 1.0 + tilt * b.y;
  b = b / (zoom * persp);
  px = px / (zoom * persp);
  vec2 q = vec2(abs(b.x), b.y);
  // The plane bends and flows, the same either side.
  q += vec2(0.1 * sin(2.6 * q.y + TAU * uMorphC.z), 0.09 * sin(2.1 * q.x + 3.3 * q.y + TAU * uMorphB.z));

  // A lattice of diamonds behind, each filled with a pattern of its own, with smaller diamonds inside.
  float n = 3.2 + 0.9 * sa.z;
  vec2 g = vec2(q.x + q.y, q.y - q.x) * n * 0.70710678 + vec2(uMorphC.z * 2.0, uMorphC.z * 2.0);
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  float kind = mod(cell.x + 2.0 * cell.y, 3.0);
  float pc = px * n;
  vec2 pat = pattern(kind, turnBy(0.785398) * f * 4.0, pc * 4.0);
  Paint p = Paint(pat.x, pat.y, aline(0.5 - max(abs(f.x), abs(f.y)), pc, 0.03), kind, 0.5);
  vec2 fd = f;
  float ds = 1.0;
  for (int i = 1; i < 6; i++) {
    if (float(i) >= uNest) break;
    fd = turnBy(0.785398 + 0.5 * sb.z) * fd * 1.9;
    ds *= 1.9;
    float shownD = smoothstep(4.0, 12.0, 0.42 / (pc * ds));
    if (shownD <= 0.0) break;
    float inner = 0.42 - max(abs(fd.x), abs(fd.y));
    float ki = mod(kind + float(i), 3.0);
    vec2 ip = pattern(ki, fd * 4.0, pc * ds * 4.0);
    p = over(p, Paint(ip.x, ip.y, 0.0, ki, 0.5 + 0.08 * float(i)), shownD * smoothstep(-pc * ds, pc * ds, inner));
    p.edge = max(p.edge, shownD * aline(abs(inner), pc * ds, 0.02));
  }

  // A band of square spirals (a meander) at each side, bending and swaying.
  float cx = 1.3 + 0.15 * sin(1.6 * q.y + TAU * uMorphB.x);
  float bw = 0.17 + 0.04 * sb.y;
  float ax = abs(q.x - cx);
  float inBand = 1.0 - smoothstep(bw - px, bw + px, ax);
  vec2 t = vec2((q.x - cx) / (2.0 * bw), q.y / (2.0 * bw) + 2.0 * uMorphC.x);
  vec2 tf = fract(t) - 0.5;
  float ringT = max(abs(tf.x), abs(tf.y));
  float spiral = fract(ringT * 6.0 - (atan(tf.y, tf.x) / TAU + 0.5));
  float sp = 2.0 * bw / px;
  Paint band = Paint(0.2 + 0.8 * smoothstep(0.35, 0.5, spiral) * (1.0 - smoothstep(0.85, 0.95, spiral)), aline(abs(spiral - 0.5), 6.0 / sp, 0.06), 0.0, mod(floor(t.y), 3.0), 0.9);
  p = over(p, band, inBand);
  p.edge = max(p.edge, aline(abs(ax - bw), px, 0.01));

  // Feelers: two from the top of the head and two below, waving.
  for (int k = 0; k < 2; k++) {
    float up = k == 0 ? 1.0 : -1.0;
    float x0 = k == 0 ? 0.3 : 0.25;
    float yc = (k == 0 ? 0.78 : -0.72) + up * 0.3 * (q.x - x0) * (1.0 + 0.6 * sc.y) + 0.12 * sin(6.5 * q.x + TAU * (k == 0 ? uMorphC.y : uMorphB.y));
    float thick = 0.045 * clamp(1.25 - q.x, 0.0, 1.0) * smoothstep(x0 - 0.05, x0 + 0.05, q.x);
    float dy = abs(q.y - yc) - thick;
    vec2 fp = pattern(2.0, vec2(q.x * 14.0, (q.y - yc) * 14.0), px * 14.0);
    p = over(p, Paint(fp.x, fp.y, 0.0, float(k) + 1.0, 0.95), 1.0 - smoothstep(-px, px, dy));
    p.edge = max(p.edge, thick > 0.004 ? aline(abs(dy), px, 0.008) : 0.0);
  }

  // Jaws and a tongue under the head.
  vec2 jaw = turnBy(-0.5 - 0.35 * sa.y) * (q - vec2(0.28 + 0.06 * sb.x, -0.78));
  float dj = almondY(jaw, 0.26, 0.09);
  vec2 jp = pattern(0.0, jaw * 16.0, px * 16.0);
  p = over(p, Paint(jp.x, jp.y, 0.0, 0.0, 1.0), 1.0 - smoothstep(-px, px, dj));
  p.edge = max(p.edge, aline(abs(dj), px, 0.008));
  float tl = 0.22 + 0.1 * sc.x;
  float dt = almondY(q - vec2(0.0, -0.84 - 0.5 * (tl - 0.22)), tl, 0.07);
  vec2 tp = pattern(2.0, vec2(q.y * 20.0, q.x * 20.0), px * 20.0);
  p = over(p, Paint(tp.x, tp.y, 0.0, 1.0, 1.0), 1.0 - smoothstep(-px, px, dt));
  p.edge = max(p.edge, aline(abs(dt), px, 0.008));

  // The head, made of smaller heads, and those of smaller ones. Each level: the head's outline (its form follows the
  // phases), its own fill, its own eyes and arch below the top level; then the place moves into the nearest of six
  // smaller heads that fill it (two across, mirrored, three down), turned, slid and shrunk by 3.1.
  vec2 h = q - vec2(0.0, 0.02);
  float s = 1.0;
  float within = 1.0;
  float tag = 0.0; // which smaller head a place is in, so that neighbours take different colours
  for (int i = 0; i < 6; i++) {
    if (float(i) >= uNest) break;
    float fi = float(i);
    vec3 ph = i == 0 ? sb : i == 1 ? sa.yzx : i == 2 ? sc.zxy : i == 3 ? sb.yzx : i == 4 ? sa : sc;
    float hl = i == 0 ? 0.97 : 0.95;
    float hw = i == 0 ? 0.62 : 0.6;
    vec3 form = vec3(0.6 + 0.5 * sin(TAU * uMorphB.y + 0.9 * fi), 0.5 + 0.5 * sin(TAU * uMorphC.x + 2.0 + 1.3 * fi), 0.5 + 0.5 * sin(TAU * uMorphC.y + 4.0 + 0.7 * fi));
    form = max(form, 0.0) + 0.05;
    float part = 0.16 * max(0.0, sin(TAU * uMorphB.z + 0.6 * fi)) * hw;
    float swell = 1.0 + 0.12 * ph.x;
    float dp = headShape(h, form, part, hl * swell, hw * swell);
    float ps = px * s;
    float shown = smoothstep(4.0, 12.0, hw / ps);
    if (shown <= 0.0) break;
    float inside = shown * (1.0 - smoothstep(-ps, ps, dp));
    float k = mod(fi + tag, 3.0);
    vec2 hp = k > 1.5 ? pattern(2.0, vec2(dp * 9.0 + uMorphA.x * 2.0, h.y), ps * 9.0) : pattern(k, h * 8.0 + vec2(0.0, 2.0 * uMorphC.z), ps * 8.0);
    p = over(p, Paint(hp.x, hp.y, 0.0, k, 1.0), inside * within);
    p.edge = max(p.edge, within * shown * aline(abs(dp), ps, 0.015));
    if (i > 0) {
      // Its own arch and eyes: one, or a pair, by its own phase.
      vec2 ac = vec2(abs(h.x), h.y) - vec2(0.0, 0.1);
      float da = abs(length(ac) - 0.5) - 0.04;
      float archUp = smoothstep(0.0, 0.12, ac.y);
      vec2 dpat = pattern(0.0, vec2(atan(ac.x, ac.y) * 14.0, (length(ac) - 0.5) * 14.0), ps * 14.0);
      p = over(p, Paint(dpat.x, dpat.y, 0.0, mod(k + 2.0, 3.0), 1.0), within * inside * archUp * (1.0 - smoothstep(-ps, ps, da)));
      p.edge = max(p.edge, within * inside * archUp * aline(abs(da), ps, 0.01));
      float pair = 0.5 + 0.5 * ph.y;
      eyeAt(p, vec2(abs(h.x) - 0.17 * pair, h.y - 0.22), 1.4, ps, vec2(0.03 * ph.z, 0.015 * ph.x), mod(k + 1.0, 3.0), within * inside);
    }
    within *= inside;
    // Into the nearest smaller head.
    vec2 a = vec2(abs(h.x), h.y);
    float row = clamp(floor((a.y + 0.05 * ph.y) / 0.6 + 0.5), -1.0, 1.0);
    vec2 c = vec2(0.27 + 0.05 * ph.x, row * 0.6 - 0.05 * ph.y);
    h = turnBy(0.45 * ph.z + 0.3 * row * ph.y) * (a - c) * 3.1;
    s *= 3.1;
    tag += row + 1.0 + fi;
  }

  // An arch over the eyes, filled with dots.
  vec2 ac = q - vec2(0.0, 0.3);
  float ar = 0.7 + 0.08 * sb.z;
  float da = abs(length(ac) - ar) - 0.05;
  float archUp = smoothstep(-0.12, -0.02, ac.y);
  vec2 dpat = pattern(0.0, vec2(atan(ac.x, ac.y) * ar * 18.0, (length(ac) - ar) * 18.0), px * 18.0);
  p = over(p, Paint(dpat.x, dpat.y, 0.0, 2.0, 1.0), archUp * (1.0 - smoothstep(-px, px, da)));
  p.edge = max(p.edge, archUp * aline(abs(da), px, 0.01));

  // The eyes high in the middle: one, a pair that slides apart and together, or a stack of three, by the phases.
  float pairing = 0.5 + 0.5 * sin(TAU * uMorphA.y);
  float stack = smoothstep(0.2, 0.7, sin(TAU * uMorphA.x + 0.5)) * (1.0 - pairing);
  vec2 look = vec2(0.035 * sb.x, 0.02 * sc.z);
  eyeAt(p, vec2(q.x - 0.16 * pairing, q.y - 0.4), 1.0, px, look, 1.0, 1.0);
  if (stack > 0.0) {
    eyeAt(p, vec2(q.x, q.y - 0.58), 0.75 * stack, px, look, 0.0, stack);
    eyeAt(p, vec2(q.x, q.y - 0.22), 0.75 * stack, px, look, 2.0, stack);
  }
  return p;
}

// One look: the colour of a Paint drawn in one of three ways (0 filled shapes, 1 bright outlines alone on black, 2 one
// colour only), with its colours c0, c1 and c2.
vec3 drawLook(Paint p, float style, vec3 c0, vec3 c1, vec3 c2) {
  vec3 rc = p.region < 0.5 ? c0 : p.region < 1.5 ? c1 : c2;
  vec3 lc = p.region < 0.5 ? c1 : p.region < 1.5 ? c2 : c0;
  float edge = min(p.edge, 1.0);
  if (style < 0.5) {
    vec3 c = rc * (0.02 + 0.75 * p.fill * p.fill) * (1.0 - 0.6 * p.pline) + lc * 0.45 * p.pline;
    return mix(c * p.dim, 0.15 + 0.85 * lc, edge);
  }
  if (style < 1.5) return mix(rc * 0.3 * p.pline * p.dim * p.dim * p.dim, lc * 1.2, edge);
  float y = (0.02 + 0.6 * p.fill * p.fill * (1.0 - 0.5 * p.pline) + 0.3 * p.pline) * p.dim;
  return c0 * 1.2 * mix(y, 1.0, edge);
}

vec3 looked(Paint p) {
  vec3 a = drawLook(p, uStyleA, uLookA0, uLookA1, uLookA2);
  vec3 b = drawLook(p, uStyleB, uLookB0, uLookB1, uLookB2);
  return mix(a, b, uLookMix);
}

// ---- FX-63: a chamber, a room seen from inside down its length. Every figure is guessed. ----
uniform float uChamber; // how much of the chamber fills the frame (the wheel's own share, wheel)
uniform float uPillars; // 1 with the rows of pillars (FX-66; two braided pillars in FX-63), 0 without
uniform float uFigures; // FX-73: 1 with a chamber's large figures, 0 without (info.figures false, for tests only)
uniform int uCoils;     // how many tubes are wound round the wall, a whole number so that the helix meets itself
uniform float uHand;    // the helix's way of winding, 1 or -1 (the stay's turnSign)
uniform float uBreathe; // the walls' breath, in turns
uniform float uWalk;    // FX-68: how fast the view goes down the chamber, in depth a second

// A look's colour i (0 to 2), mixed across a change of look as looked() mixes them.
vec3 lookColour(int i) {
  vec3 a = i == 0 ? uLookA0 : i == 1 ? uLookA1 : uLookA2;
  vec3 b = i == 0 ? uLookB0 : i == 1 ? uLookB1 : uLookB2;
  return mix(a, b, uLookMix);
}

// FX-68: the light over depth, one law for the walls, the floor and the columns, each taken at its own depth (CHAMBER_LIGHT):
// whole to depth 1, then falling toward its floor.
float chamberLight(float z) {
  return min(1.0, ${CHAMBER_LIGHT.floor.toFixed(4)} + ${(1 - CHAMBER_LIGHT.floor).toFixed(4)} * exp(-(z - 1.0) / ${CHAMBER_LIGHT.reach.toFixed(4)}));
}

// FX-68: a cell of the chamber's pattern, a diamond or an eye over a ground of fine stripes, at v across its row (-0.5 to
// 0.5) and cs along it (-0.5 to 0.5); len is the cell's length along over its width across, qpx a pixel in units of v,
// spx a pixel along in the same units (on the walls they are equal).
// FX-73: the ground is the look's dark ground with its stripes drawn as lines on it, as a hall's ground is (CHAMBER_GROUND),
// not a pale middle fill; and a second scale of figure, a small diamond a third the size of the large ones with a dot at its
// middle, sits on each corner of the cell, drawn as four quarters that meet across the four cells there. The small figures
// fade out nearer than the large ones (CHAMBER_SMALL, in qpx). The out parameter small gives how much of a small figure covers the point,
// so that the shading can keep it out of the groove's dark. Every figure is guessed.
const float SMALL_SIZE = 1.0 / 3.0;
Paint chamberCell(float v, float cs, float len, float qpx, float apx, float eye, out float small) {
  vec2 lp = vec2(v, cs * len);
  vec2 gp = pattern(2.0, vec2(v * 7.0, 0.0), qpx * 7.0);
  Paint p = Paint(${CHAMBER_GROUND.fill.toFixed(4)} + ${CHAMBER_GROUND.stripe.toFixed(4)} * gp.x, ${CHAMBER_GROUND.lines.toFixed(4)} * gp.y, 0.0, 2.0, 1.0);
  if (uFigures < 0.5) {
    // FX-73: the large figures left out, for tests only.
  } else if (eye < 0.5) {
    // A diamond, filled with dots, with a smaller diamond's outline inside.
    float dd = lozengeD(lp, 0.36, 0.42 * len);
    float inside = 1.0 - smoothstep(-apx, apx, dd);
    vec2 dp = pattern(0.0, lp * 8.0, apx * 8.0);
    p = over(p, Paint(0.55 + 0.45 * dp.x, dp.y, 0.0, 0.0, 1.0), inside);
    p.edge = max(aline(abs(dd), apx, 0.025), inside * aline(abs(lozengeD(lp, 0.18, 0.21 * len)), apx, 0.015));
  } else {
    // An eye: an almond across the row, its iris in stripes, a dark disc in it.
    float de = almondY(vec2(lp.y, lp.x), 0.42, min(0.2, 0.42 * len));
    float inside = 1.0 - smoothstep(-apx, apx, de);
    vec2 ip = pattern(2.0, vec2(atan(lp.y, lp.x) * 3.0, length(lp) * 20.0), apx * 20.0);
    p = over(p, Paint(0.5 + 0.4 * ip.x, ip.y, 0.0, 1.0, 1.0), inside);
    float pupil = inside * (1.0 - smoothstep(0.11 - apx, 0.11 + apx, length(lp)));
    p = over(p, Paint(0.02, 0.0, 0.0, 1.0, 1.0), pupil);
    p.edge = max(aline(abs(de), apx, 0.025), inside * aline(abs(length(lp) - 0.11), apx, 0.012));
  }
  // FX-73: the small diamond on the nearest corner, in the same units in each of the four cells that meet there.
  vec2 corner = vec2(v < 0.0 ? -0.5 : 0.5, (cs < 0.0 ? -0.5 : 0.5) * len);
  vec2 sp = lp - corner;
  float sd = lozengeD(sp, 0.36 * SMALL_SIZE, 0.42 * SMALL_SIZE * len);
  float seen = 1.0 - smoothstep(${CHAMBER_SMALL.shown[0].toFixed(4)}, ${CHAMBER_SMALL.shown[1].toFixed(4)}, qpx);
  small = (1.0 - smoothstep(-apx, apx, sd)) * seen;
  float pip = 1.0 - smoothstep(0.035 - apx, 0.035 + apx, length(sp));
  p = over(p, Paint(${CHAMBER_SMALL.fill.toFixed(4)}, 0.0, 0.0, 1.0, 1.0), small);
  p = over(p, Paint(0.95, 0.0, 0.0, 0.0, 1.0), small * pip);
  p.edge = max(p.edge, seen * aline(abs(sd), apx, 0.012));
  return p;
}

// FX-68: the means a cell's paint fades to where it is too small to draw: its fill, its pattern's lines and its edges, each
// at about its share of a cell (guessed). FX-66 took the lines and edges to nothing, which in a look drawn as outlines on
// black left the far end black.
const float FAR_PLINE = 0.25;
const float FAR_EDGE = 0.12;
Paint chamberFar(Paint p, float shown) {
  p.fill = mix(0.5, p.fill, shown);
  p.pline = mix(FAR_PLINE, p.pline, shown);
  p.edge = mix(FAR_EDGE, p.edge, shown);
  return p;
}

// FX-68: the mean of four of a look's paints (the ground's two stripes, a diamond's fill and an eye's iris) with chamberFar's
// lines and edges, in one drawing, scaled for that drawing (CHAMBER_EVEN: filled, outlines on black, one colour; guessed,
// so that the far end's share of the near light is about the same in each).
vec3 evenLook(float style, vec3 c0, vec3 c1, vec3 c2) {
  vec3 m = 0.25 * (drawLook(Paint(${CHAMBER_GROUND.fill.toFixed(4)}, FAR_PLINE, FAR_EDGE, 2.0, 1.0), style, c0, c1, c2) + drawLook(Paint(${(CHAMBER_GROUND.fill + CHAMBER_GROUND.stripe).toFixed(4)}, FAR_PLINE, FAR_EDGE, 2.0, 1.0), style, c0, c1, c2)
    + drawLook(Paint(0.775, FAR_PLINE, FAR_EDGE, 0.0, 1.0), style, c0, c1, c2) + drawLook(Paint(0.7, FAR_PLINE, FAR_EDGE, 1.0, 1.0), style, c0, c1, c2));
  return m * (style < 0.5 ? ${CHAMBER_EVEN[0].toFixed(4)} : style < 1.5 ? ${CHAMBER_EVEN[1].toFixed(4)} : ${CHAMBER_EVEN[2].toFixed(4)});
}

// The chamber at u, a place in units of half the frame's height from the centre (y up, so that the frame's top edge is at
// 1), px those units to a pixel. In linear light, before uFaceGlow.
//
// FX-68: the room has a floor. The view looks down the axis of a vault of radius 1 that stands on a flat floor
// CHAMBER_FLOOR below the axis; a point at depth z shows at its place over z. The floor meets the vault where the vault
// is CHAMBER_FLOOR below the axis, a line from the centre at a fixed slant (asin of CHAMBER_FLOOR below the level). The
// vault's breath is damped to nothing toward that slant, above and below the level, so the seam holds still and the
// columns' feet and tops (at a slant of 42.8 degrees, outside it) are always clear of the coils. Every figure is guessed.
vec3 chamberAt(vec2 u, float px) {
  const float FLOOR = ${CHAMBER_FLOOR.toFixed(4)};
  float r = length(u);
  float rr = max(r, 0.02);
  float a = atan(u.y, u.x);
  // The coils' turn: the stay's turn in cells round the centre, the whole cells taken round the folds so that the angle
  // does not jump when the turn wraps.
  float folds = max(uFolds, 1.0);
  float at = a + TAU * (mod(uTurnWhole, folds) + uTurn) / folds;
  // The slant of the pixel from the level (0 at the axis's level, pi/2 straight up or down) against the seam's.
  float slant = asin(clamp(abs(u.y) / rr, 0.0, 1.0));
  float seam = asin(FLOOR);
  bool onFloor = u.y < 0.0 && slant > seam;
  vec3 colour;
  float depth; // the depth of the surface this pixel shows
  if (!onFloor) {
    // The vault: a tube of radius R about the view's axis, a point of it at depth z showing at r = R / z. R breathes, the
    // breath damped to nothing within 0.45 radians of the seam's slant (FX-68); one step corrects it for the first z.
    float z = 1.0 / rr;
    float breath = 0.12 * smoothstep(0.0, 0.45, abs(slant - seam));
    float R = 1.0 + breath * sin(3.0 * a + 0.9 * z - TAU * uBreathe);
    z = R / rr;
    depth = z;
    // The coils: n tubes wound as a helix, travelling inward. A tube's number is kept as the travel wraps.
    float n = float(uCoils);
    float q = 1.6 * z + uHand * n * at / TAU - uTravel;
    float tube = floor(q) - uTravelWhole;
    float v = fract(q) - 0.5;
    float c = sqrt(max(0.0, 1.0 - 4.0 * v * v));
    // How far q and the cell coordinate move a pixel, worked out from the maths (fwidth spikes where atan wraps).
    float qpx = length(vec2(1.6 * R / (rr * rr), n / (TAU * rr))) * px;
    float s = ${CHAMBER_CELLS.toFixed(1)} * at / TAU;
    float spx = ${CHAMBER_CELLS.toFixed(1)} / (TAU * rr) * px;
    // Where a tube is narrower than a few pixels its pattern and its shading fade to their means.
    float shown = 1.0 - smoothstep(0.1, 0.25, qpx);
    // A cell's own units: across the tube (one tube's width) and along it, in the same units, so that shapes keep theirs.
    float len = qpx / max(spx, 1e-6);
    float small;
    Paint p = chamberCell(v, fract(s) - 0.5, len, qpx, qpx, mod(floor(s) + tube, 2.0), small);
    p = chamberFar(p, shown);
    // Each tube shaded round: dark in the groove, lit along its crest, with a narrow highlight. FX-73: the highlight in the
    // look's first colour with a little white, and a small figure kept out of the groove's dark.
    float shade = mix(0.7, ${CHAMBER_GROUND.groove.toFixed(4)} + ${(1 - CHAMBER_GROUND.groove).toFixed(4)} * pow(c, 1.3), shown);
    shade = mix(shade, max(shade, 0.7), ${CHAMBER_SMALL.lift.toFixed(4)} * small);
    float highlight = 0.55 * pow(c, 12.0) * shown;
    colour = looked(p) * shade + highlight * mix(vec3(1.0), lookColour(0), ${(1 - CHAMBER_GROUND.white).toFixed(4)});
    // The light is taken from the depth before the walls breathe, so that the breath moves the coils and not the light.
    depth = 1.0 / rr;
  } else {
    // FX-68: the floor, a plane FLOOR below the axis, at depth FLOOR / |y|. Its pattern is the walls': rows across it,
    // one cell of the coils (1 / 1.6) deep, that travel toward the view with the walls, and lines along it toward the far
    // end, CHAMBER_TILES cells to a unit across, so that its tiles narrow and shorten with depth.
    float ay = max(-u.y, 1e-4);
    float z = FLOOR / ay;
    depth = z;
    float x = u.x * z;
    float q = 1.6 * z - uTravel;
    float tube = floor(q) - uTravelWhole;
    float v = fract(q) - 0.5;
    const float TILES = ${CHAMBER_TILES.toFixed(4)};
    float s = TILES * x;
    float qpx = 1.6 * FLOOR / (ay * ay) * px;
    float spx = TILES * length(vec2(z, u.x * FLOOR / (ay * ay))) * px;
    float len = 1.6 / TILES;
    float shown = 1.0 - smoothstep(0.1, 0.25, qpx);
    float cs = fract(s) - 0.5;
    float small;
    Paint p = chamberCell(v, cs, len, qpx, max(qpx, spx * len), mod(floor(s) + tube, 2.0), small);
    p = chamberFar(p, shown);
    // Each tile shaded as a low cushion, dark in the joints, a little lit across its middle. FX-73: as the walls.
    float cv = sqrt(max(0.0, 1.0 - 4.0 * v * v));
    float cc = sqrt(max(0.0, 1.0 - 4.0 * cs * cs));
    float shade = mix(0.6, 0.15 + 0.85 * pow(cv * cc, 0.6), shown);
    shade = mix(shade, max(shade, 0.7), ${CHAMBER_SMALL.lift.toFixed(4)} * small);
    float highlight = 0.3 * pow(cv, 12.0) * shown;
    colour = looked(p) * shade + highlight * mix(vec3(1.0), lookColour(0), ${(1 - CHAMBER_GROUND.white).toFixed(4)});
  }
  // FX-66: the ridges, the figures and their colours lose their contrast with depth as well as their light: far in, the
  // surface goes toward one even colour, a mean of the ground's two stripes, a diamond's fill and an eye's iris, shaded as
  // a groove and a crest average (guessed). FX-68: each surface by its own depth, and the means of chamberFar.
  // FX-68: the four paints with the lines and edges of chamberFar's means, so that a look of outlines on black keeps a
  // far wall of its own light, and each drawing scaled so that the far end holds about the same share of the near light.
  vec3 even = 0.6 * mix(evenLook(uStyleA, uLookA0, uLookA1, uLookA2), evenLook(uStyleB, uLookB0, uLookB1, uLookB2), uLookMix);
  colour = mix(even, colour, min(1.0, exp(-(depth - 1.0) / 0.9)));
  // Depth: lit near the frame's edge, falling into the dark far in, by the one law (FX-68).
  colour *= chamberLight(depth);
  // A faint glow at the far end, round the eye and not in it: FX-66 draws it in to a halo at the eye's rim (guessed).
  colour += lookColour(0) * 0.025 * exp(-((r - 0.19) / 0.03) * ((r - 0.19) / 0.03)) * step(0.19, r);
  // The far end: an eye, a ring of ribs in the look's third colour that turns at the stay's turn, a white rim, a black pupil.
  if (r < 0.19 + 2.0 * px) {
    float ribs = 24.0;
    float gap = rr * TAU / ribs;
    float rib = aline(toWhole(at * ribs / TAU) * gap, px, 0.004) * smoothstep(4.0, 9.0, gap / px);
    float ring = 0.5 + 0.5 * cos(TAU * (r - 0.085) / 0.085 * 1.5);
    vec3 iris = lookColour(2) * (0.12 + 0.25 * ring + 0.55 * rib);
    float inIris = smoothstep(0.085 - px, 0.085 + px, r);
    vec3 eyeColour = iris * inIris;
    float rim = smoothstep(0.17 - px, 0.17 + px, r);
    eyeColour = mix(eyeColour, vec3(1.0), rim);
    colour = mix(colour, eyeColour, 1.0 - smoothstep(0.19 - px, 0.19 + px, r));
  }
  // The pillars (FX-66, moving in FX-68): a row of round columns down each side of the room, 0.55 to each side of the
  // view's axis and 0.12 in radius, standing on the floor and reaching a ceiling as far above the axis. FX-68: they stand
  // one cell of the coils apart in depth (CHAMBER_PITCH, 1 / 1.6) and come nearer with the walls' own travel, uTravel /
  // 1.6, so that the room is one room the view goes down; when uTravel wraps each column takes the place of the next, which
  // is drawn the same. A column comes in at the far end by a fade of its own over about a second of the walk (uWalk, depth
  // a second) and leaves at the frame's sides. It is never drawn over the eye's disc. Each is shaded round and lit from the
  // centre's side, has a braid of two strands twisting down it at its own scale, and dims with its depth by the one law.
  // Drawn far to near. Every figure is guessed.
  if (uPillars > 0.5) {
    const float SIDE = 0.55;
    const float RADIUS = 0.12;
    const float HEIGHT = FLOOR;
    const float PITCH = ${CHAMBER_PITCH.toFixed(4)};
    const float NEAR = ${CHAMBER_COLUMNS.near.toFixed(4)};
    const float FAR = ${CHAMBER_COLUMNS.far.toFixed(4)};
    float fadeDepth = max(uWalk * ${CHAMBER_COLUMNS.fade.toFixed(4)}, 0.05);
    float clear = smoothstep(0.19 + px, 0.19 + 3.0 * px, r);
    for (int k = ${CHAMBER_COLUMNS.count - 1}; k >= 0; k--) {
      float zc = NEAR + PITCH * (float(k) + uTravel);
      if (zc > FAR) continue;
      float come = smoothstep(FAR, FAR - fadeDepth, zc);
      float xl = (abs(u.x) * zc - SIDE) / RADIUS; // -1 at the side toward the centre, 1 at the far side
      float pl = px * zc / RADIUS;
      // A level top and foot: the column stands between the floor and a ceiling HEIGHT either side of the view's axis, in
      // units of its radius as its sides are.
      float yl = (HEIGHT - abs(u.y) * zc) / RADIUS; // 0 at the top or foot, above 0 inside
      float inPillar = (1.0 - smoothstep(1.0 - pl, 1.0 + pl, abs(xl))) * smoothstep(-pl, pl, yl) * smoothstep(-pl, pl, (depth - zc) / RADIUS) * clear;
      if (inPillar <= 0.0) continue;
      float nz = sqrt(max(0.0, 1.0 - xl * xl));
      float lit = max(0.0, -0.6 * xl + 0.8 * nz);
      vec3 body = lookColour(2) * (0.03 + 0.4 * lit * lit);
      float t = TAU * (1.65 * u.y * zc + uFlow);
      float m = 0.6 * sin(t);
      const float SW = 0.3; // a strand's half-width, of the column's
      float d1 = abs(xl - m) / SW;
      float d2 = abs(xl + m) / SW;
      float s1 = 1.0 - smoothstep(1.0 - pl / SW, 1.0 + pl / SW, d1);
      float s2 = 1.0 - smoothstep(1.0 - pl / SW, 1.0 + pl / SW, d2);
      // The strand in front is lit, round across itself; the one behind is dark. They change over at their widest.
      bool oneFront = cos(t) >= 0.0;
      float front = oneFront ? s1 : s2;
      float back = oneFront ? s2 : s1;
      float fd = oneFront ? d1 : d2;
      vec3 frontColour = lookColour(0) * (0.06 + 0.7 * lit * lit) * sqrt(max(0.0, 1.0 - fd * fd));
      vec3 pillar = mix(body, lookColour(1) * 0.012, back * (1.0 - front));
      pillar = mix(pillar, frontColour, front);
      pillar *= 1.0 - 0.9 * front * aline(abs(fd - 1.0) * SW, pl, 0.02);
      // A dark line at the column's sides and round the strand in front.
      pillar *= 1.0 - 0.8 * aline(1.0 - abs(xl), pl, 0.03);
      pillar *= 1.0 - 0.8 * aline(yl, pl, 0.03);
      // Depth, by the one law.
      pillar *= chamberLight(zc);
      colour = mix(colour, pillar, inPillar * come);
    }
  }
  return colour;
}

// FX-77: the space at this pixel, read between its own pixels with a sharp cubic (Catmull-Rom), held to what is there.
vec3 spaceAt(vec2 pixel) {
  ivec2 size = textureSize(uSpaceDrawn, 0);
  vec2 q = pixel * vec2(size) / uSize - 0.5;
  ivec2 at = ivec2(floor(q));
  vec2 f = fract(q);
  vec4 fx = vec4(((-0.5 * f.x + 1.0) * f.x - 0.5) * f.x, (1.5 * f.x - 2.5) * f.x * f.x + 1.0, ((-1.5 * f.x + 2.0) * f.x + 0.5) * f.x, (0.5 * f.x - 0.5) * f.x * f.x);
  vec4 fy = vec4(((-0.5 * f.y + 1.0) * f.y - 0.5) * f.y, (1.5 * f.y - 2.5) * f.y * f.y + 1.0, ((-1.5 * f.y + 2.0) * f.y + 0.5) * f.y, (0.5 * f.y - 0.5) * f.y * f.y);
  vec3 sum = vec3(0.0), least = vec3(1e9), most = vec3(0.0);
  for (int j = 0; j < 4; j++) {
    for (int i = 0; i < 4; i++) {
      vec3 v = texelFetch(uSpaceDrawn, clamp(at + ivec2(i - 1, j - 1), ivec2(0), size - 1), 0).rgb;
      sum += v * fx[i] * fy[j];
      if (i > 0 && i < 3 && j > 0 && j < 3) { least = min(least, v); most = max(most, v); }
    }
  }
  return clamp(sum, least, most);
}

${VEIL_GLSL}
// FX-49: the frame's colour in linear light under the cover of a change of place, as the bytes written. At uCover 1 it
// is what veiled leaves of it; at 0 the colour unchanged.
vec4 covered(vec3 colour) {
  if (uCover > 0.0) colour = mix(colour, veiled(colour, uCoverColour), uCover);
  return vec4(clamp(linearToSrgb(colour), 0.0, 1.0), 1.0);
}

// ---- FX-50: a hall stay's own look (hall). ----
// The hall's lattice drawn crisp on black: a thin bright core and a narrow glow for each line, as the wheel's lines have; a
// smaller figure of its own inside each cell; lines that dim toward the far end and fade out where a cell is too small to
// draw, with a soft light there; and the look's colours and drawing (restyle). Every figure is guessed.
uniform float uHall;
uniform float uSeeThrough; // FX-57: 1 where the being shows what is behind it (a stay of a being, with places)

// A hall line at distance d (cell units) from its middle: a core of half-width wide, never under about two thirds of a pixel
// (px is cell units to a pixel), with a narrow glow of about three times that.
float hline(float d, float px, float wide) {
  float w = max(wide, 0.6 * px);
  return 1.0 - smoothstep(w, w + 1.2 * px, d) + 0.22 * exp(-(d * d) / (9.0 * w * w));
}

// What a hall cell holds at uv, for one whole family f (0 to 3): the lattice's lines (x), the small figure's lines (y), the
// inside of the small figure (z), and in w a whole number naming the cell's ring as it travels and turns, for its colour.
vec4 hallCell(float f, vec2 uv, float px) {
  const float CORE = 0.018; // the lattice's core, in cell units
  const float INNER = 0.012; // the small figure's core
  if (f < 0.5) {
    // The honeycomb; inside each hexagon a smaller one turned a twelfth of a turn, and a dot at its middle.
    vec2 p = vec2(uv.y, uv.x * SQRT3);
    const vec2 s = vec2(1.0, SQRT3);
    vec2 ca = (floor(p / s) + 0.5) * s;
    vec2 cb = floor(p / s + 0.5) * s;
    vec2 qa = p - ca;
    vec2 qb = p - cb;
    bool nearA = dot(qa, qa) < dot(qb, qb);
    vec2 q = nearA ? qa : qb;
    vec2 centre = nearA ? ca : cb;
    vec2 a = abs(q);
    float edge = 0.5 - max(a.x, dot(a, vec2(0.5, 0.5 * SQRT3)));
    float inner = max(a.y, dot(a, vec2(0.5 * SQRT3, 0.5)));
    float figure = hline(abs(inner - 0.24), px, INNER) + 0.6 * dotAt(length(q), max(0.05, px));
    float inside = 1.0 - smoothstep(0.24 - px, 0.24 + px, inner);
    // Two rows of cells to a unit of u.
    return vec4(hline(edge, px, CORE), figure, inside, floor(centre.y * 2.0 / SQRT3 + 0.5) + 2.0 * uTravelWhole);
  }
  if (f < 1.5) {
    // The tunnel's rings and ribs; inside each cell a diamond, and a dot at its middle.
    vec2 c = fract(uv) - 0.5;
    float lattice = max(hline(toWhole(uv.x), px, CORE), 0.8 * hline(toWhole(uv.y), px, CORE));
    float diamond = abs(c.x) + abs(c.y);
    float figure = hline(abs(diamond - 0.3), px, INNER) + 0.6 * dotAt(length(c), max(0.05, px));
    float inside = 1.0 - smoothstep(0.3 - px, 0.3 + px, diamond);
    return vec4(lattice, figure, inside, floor(uv.x) + uTravelWhole);
  }
  if (f < 2.5) {
    // The spiral's arms; midway between each two a row of beads, three to a unit of v.
    float across = fract(uv.x + uv.y) - 0.5;
    float lattice = hline(toWhole(uv.x + uv.y) / sqrt(2.0), px, CORE);
    float bead = length(vec2(across / sqrt(2.0), (fract(3.0 * uv.y) - 0.5) / 3.0));
    float figure = hline(abs(bead - 0.08), px, INNER) + 0.6 * dotAt(bead, max(0.03, px));
    float inside = 1.0 - smoothstep(0.08 - px, 0.08 + px, bead);
    // An arm comes back to itself after uFolds units of v, so its name is taken round the folds: counted on without
    // end, the three colours would break along the line where the angle wraps wherever the folds are not a multiple
    // of 3. Where one arm is left over after the threes (7, 16) the last arm takes the middle colour, so that no two
    // arms side by side share one.
    float folds = max(uFolds, 1.0);
    float arm = mod(floor(uv.x + uv.y) + uTravelWhole + uTurnWhole, folds);
    bool spare = folds > 3.5 && mod(folds, 3.0) > 0.5 && mod(folds, 3.0) < 1.5 && arm > folds - 1.5;
    return vec4(lattice, figure, inside, spare ? 1.0 : mod(arm, 3.0));
  }
  // The cobweb's spokes and sagging threads; a finer thread sagging midway between each two, and dew on the threads, three
  // drops to a unit of v.
  float fv = uv.y - floor(uv.y);
  float sag = 0.22 * (1.0 - (2.0 * fv - 1.0) * (2.0 * fv - 1.0));
  float lattice = max(hline(toWhole(uv.x + sag), px, CORE), 0.8 * hline(toWhole(uv.y), px, CORE));
  float drop = length(vec2(toWhole(uv.x + sag), (fract(3.0 * uv.y) - 0.5) / 3.0));
  float figure = 0.7 * hline(toWhole(uv.x + sag + 0.5), px, INNER) + hline(abs(drop - 0.05), px, INNER);
  float inside = 1.0 - smoothstep(0.05 - px, 0.05 + px, drop);
  return vec4(lattice, figure, inside, floor(uv.x + sag + 0.5) + uTravelWhole);
}

// One look's colour of a hall pixel over black, in the wheel's three drawings: 0 filled (the small figures filled in
// dimly), 1 lines alone, 2 one colour. The lattice takes the ring's colour, the small figure the next one.
vec3 hallDraw(vec4 h, float region, float style, vec3 c0, vec3 c1, vec3 c2) {
  vec3 lc = region < 0.5 ? c0 : region < 1.5 ? c1 : c2;
  vec3 ic = region < 0.5 ? c1 : region < 1.5 ? c2 : c0;
  float lattice = min(h.x, 1.3);
  float figure = min(h.y, 1.3);
  if (style < 0.5) return lc * 1.2 * lattice + ic * (0.9 * figure + 0.35 * h.z);
  if (style < 1.5) return lc * 1.2 * lattice + ic * 0.9 * figure;
  return c0 * (1.2 * lattice + 0.8 * figure + 0.2 * h.z);
}

// The hall at a pixel, in linear light: r its distance from the centre in pixels, uv its cell coordinates, cell a cell's
// size in pixels, f the family.
vec3 hallAt(float r, vec2 uv, float cell, float f) {
  vec4 h = hallCell(f, uv, 1.0 / max(cell, 1e-3));
  // Where a cell is smaller than a few pixels it fades to black, so the far end is dark and does not alias; nearer, the
  // lines dim toward it (from a quarter at the centre to whole at a little over half the height out).
  float depth = smoothstep(4.0, 14.0, cell) * mix(0.25, 1.0, smoothstep(0.04, 0.55, r / uSize.y));
  float region = mod(h.w, 3.0);
  vec3 a = hallDraw(h, region, uStyleA, uLookA0, uLookA1, uLookA2);
  vec3 b = hallDraw(h, region, uStyleB, uLookB0, uLookB1, uLookB2);
  // A soft light at the far end in the look's first colour, at a twentieth of its strength.
  vec3 far = mix(uLookA0, uLookB0, uLookMix) * 0.05 * exp(-(r * r) / (0.01 * uSize.y * uSize.y));
  return mix(a, b, uLookMix) * depth + far;
}

void main() {
  vec3 texel = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb;
  vec2 pixel = gl_FragCoord.xy;
  // The edge mask: 1 everywhere at edge 0; at edge 1, 1 at the frame's edges falling to 0 at the middle.
  float fromEdge = min(min(pixel.x, uSize.x - pixel.x), min(pixel.y, uSize.y - pixel.y)) / (0.5 * uSize.y);
  float mask = 1.0 - uEdge * smoothstep(0.12, 0.75, fromEdge);
  float share = uAmount * mask;
  // FX-43: with fine above 0 a cell is drawn whole, so a pixel where the mask is 0 can still be in a drawn cell.
  bool none = uFine > 0.0 ? uAmount <= 0.0 : share <= 0.0;
  if (none && uFace <= 0.0 && uWheel <= 0.0 && uBurst <= 0.0 && uCover <= 0.0 && uHall <= 0.0 && uChamber <= 0.0 && uSpace <= 0.0) {
    outColour = vec4(texel, 1.0);
    return;
  }
  vec2 d = pixel - uCentre;
  float r = max(length(d), 0.5);
  float angle = atan(d.y, d.x);
  float k = uFolds / (2.0 * PI);
  vec2 uv = vec2(uScale * k * log(r / uSize.y) + uTravel, k * angle + uTurn);
  // The size of a cell in pixels, and the fade to the pattern's mean where it is too small to draw.
  float cell = r / (k * max(uScale, 1.0));
  float fade = smoothstep(3.0, 10.0, cell);
  // The lines' core is about 1.5 pixels plus a sixtieth of a cell, so they stay crisp on large cells.
  float w = (1.5 + cell / 60.0) / cell;

  float g = 0.0;
  float wh = max(0.0, 1.0 - abs(uForm - 0.0));
  float wt = max(0.0, 1.0 - abs(uForm - 1.0));
  float ws = max(0.0, 1.0 - abs(uForm - 2.0));
  float wc = max(0.0, 1.0 - abs(uForm - 3.0));
  float logHoney = wh > 0.0 ? honeycomb(uv, w) : 0.0;
  if (wh > 0.0) g += wh * logHoney;
  if (wt > 0.0) g += wt * tunnel(uv, w);
  if (ws > 0.0) g += ws * spiral(uv, w);
  if (wc > 0.0) g += wc * cobweb(uv, w);
  g = mix(0.45, g, fade);

  // FX-43: the flat honeycomb, its cells one size on the screen, each drawn or not as a whole.
  float cellShare = 0.0;
  float flatWhite = 0.0;
  vec3 flatField = vec3(0.0);
  if (uFine > 0.0) {
    float cellPx = uCell * uSize.y;
    vec2 centre;
    ivec2 place;
    vec2 fp = d / cellPx;
    float wf = (1.5 + cellPx / 60.0) / cellPx;
    float flatLight = mix(0.45, flatHoneycomb(fp, wf, centre, place), smoothstep(3.0, 10.0, cellPx));
    // The two honeycombs' light mixed by fine; the other families stay as they are.
    if (wh > 0.0) g += wh * uFine * (flatLight - mix(0.45, logHoney, fade));
    vec2 centrePx = uCentre + centre * cellPx;
    // The threshold, scaled to 0 to 0.9 so that every cell has grown by the time amount times the mask reaches 1, and
    // scaled down by rooted times the scene's fine detail at the cell (round 3: scaled, not lowered, so that cells on
    // textured ground keep their own random order and come about twice as early, never all at once).
    float detail = min(fineDetailAt(centrePx, cellPx), 1.0);
    float threshold = 0.9 * cellThreshold(place) * (1.0 - ${ROOTED_SCALE.toFixed(4)} * uRooted * detail);
    float growth = clamp((uAmount * flatMaskAt(centrePx, cellPx) - threshold) / 0.1, 0.0, 1.0);
    // It grows from its middle (0) to its rim (1), with an edge of about a pixel.
    vec2 q = abs(fp - centre);
    float rim = 2.0 * max(q.x, dot(q, vec2(0.5, 0.5 * SQRT3)));
    float soft = 2.0 / cellPx;
    float inside = growth >= 1.0 ? 1.0 : 1.0 - smoothstep(growth - soft, growth, rim);
    cellShare = growth * inside;
    share = mix(share, cellShare, uFine);
    // The white field, cell by cell: each cell turns white as bloom passes its own threshold (before rooted lowered it,
    // so that the field fills at bloom's own pace), over 0.1 of bloom.
    flatWhite = clamp((uBloom - 0.9 * cellThreshold(place)) / 0.1, 0.0, 1.0);
    // Its yellow at the cell's centre, its hue and film read from the cell's place on the screen.
    vec2 dc = centrePx - uCentre;
    float uc = uScale * k * log(max(length(dc), 0.5) / uSize.y);
    float hc = uHue + 0.22 * uc + 0.3 * sin(2.0 * PI * (k * atan(dc.y, dc.x)) / max(uFolds, 1.0) * 2.0);
    flatField = bloomFlat(g, length(fp - centre), uc, hc);
  }

  // The colour: a hue about grey with no luminance of its own, turning over time and across the pattern.
  // It is laid on the cells as they travel and turn (uHueCells), so that it does not jump where uTravel or uTurn wraps.
  vec2 along = uv + uHueCells;
  float hue = uHue + 0.22 * along.x + 0.3 * sin(2.0 * PI * along.y / max(uFolds, 1.0) * 2.0);
  vec3 wheel = 0.5 + 0.5 * cos(2.0 * PI * (hue + vec3(0.0, 1.0 / 3.0, 2.0 / 3.0)));
  vec3 chroma = wheel - dot(wheel, LUMINANCE);
  vec3 tint = max(1.0 + 2.6 * chroma, 0.0);

  vec3 scene = srgbToLinear(texel);
  vec3 light = coarse(pixel);
  vec3 base = mix(scene, light, uTakeover) * mix(1.0, 0.35, uTakeover);
  // The lines take the coarse light's colour turned by the tint, at the coarse light's own luminance.
  // Half of it is the tint alone at that luminance, so the turning hue shows on a scene of one colour.
  vec3 lit = mix(lumaOf(light * tint, light), lumaOf(tint, light), 0.5);
  vec3 gap = lumaOf(base * mix(vec3(1.0), tint, 0.5 * uTakeover), base);
  vec3 drawn = gap + uGlow * g * lit * 1.4;
  // The white-out and the neon (DR-05): at 0 each leaves what is drawn as it was.
  if (uBloom > 0.0) {
    if (uFine <= 0.0 && uPiecemeal <= 0.0) {
      drawn = mix(drawn, bloomField(g, uv, along.x, hue), uBloom);
    } else {
      // FX-43: the field in the cells the frame shows at this fine, and at piecemeal 1 cell by cell.
      vec3 field = bloomField(g, uv, along.x, hue);
      if (uFine > 0.0) field = mix(field, flatField, uFine);
      float white = uBloom;
      if (uPiecemeal > 0.0) {
        // The log-polar cells are the white field's own (one unit of u by one of v), named as they travel and turn.
        ivec2 logPlace = ivec2(int(floor(uv.x) + uTravelWhole), int(mod(floor(uv.y) + uTurnWhole, max(uFolds, 1.0))));
        float logWhite = clamp((uBloom - 0.9 * cellThreshold(logPlace)) / 0.1, 0.0, 1.0);
        white = mix(uBloom, mix(logWhite, flatWhite, uFine), uPiecemeal);
      }
      drawn = mix(drawn, field, white);
    }
  }
  if (uNeon > 0.0) {
    // Lines in pure, turning hues at their own light, over gaps fallen towards black; the coarse light still shows a little.
    float y = dot(light, LUMINANCE);
    vec3 neon = pureHue(hue) * min(g, 1.2) * uGlow * (0.3 + 0.5 * sqrt(clamp(y, 0.0, 1.0)));
    vec3 ground = 0.12 * light * mix(vec3(1.0), tint, 0.5);
    drawn = mix(drawn, ground + neon, uNeon);
  }
  // FX-50: a hall stay's own look, over what is drawn, so that it is laid over the scene by share as the hall was.
  if (uHall > 0.0) drawn = mix(drawn, hallAt(r, uv, cell, uForm), uHall);
  vec3 linear = intoGamut(mix(scene, drawn, share));
  vec3 before = linear; // FX-48: the picture with the wheel, the being and the flare at 0
  // The page's frames run from the top row down, so up is the frame's row 0.
  vec2 up = vec2(d.x, -d.y);
  if (uWheel > 0.0) {
    // FX-42: the wheel of nested pods fills the frame.
    linear = intoGamut(mix(linear, looked(wheelPaint(up, uSize.y)) * uFaceGlow, uWheel));
  }
  if (uChamber > 0.0) {
    // FX-63: the chamber fills the frame, as the wheel does.
    float unit = 0.5 * uSize.y;
    linear = intoGamut(mix(linear, chamberAt(up / unit, 1.0 / unit) * uFaceGlow, uChamber));
  }
  if (uFace > 0.0) {
    // FX-42: the being fills the frame over the wheel, the same left and right.
    float unit = 0.5 * uSize.y;
    vec3 being = looked(beingPaint(up / unit, 1.0 / unit)) * uFaceGlow;
    float faceShare = uFace;
    // FX-57: with places, the being shows what is behind it through its near-black ground: its share is uFace times a
    // coverage from its own light, 0 near black and 1 where it is lit (BEING_GROUND).
    if (uSeeThrough > 0.0) faceShare *= smoothstep(${BEING_GROUND[0].toFixed(4)}, ${BEING_GROUND[1].toFixed(4)}, dot(being, LUMINANCE));
    linear = intoGamut(mix(linear, being, faceShare));
  }
  // FX-44: the flare as the being arrives: dark ground lifts to yellow and white, bright dots and lines stay bright.
  if (uBurst > 0.0) {
    const vec3 FLARE = vec3(1.0, 0.82, 0.18);
    linear = intoGamut(vec3(1.0) - (vec3(1.0) - linear) * (vec3(1.0) - uBurst * FLARE));
  }
  // FX-77: the space stands for all of the place: the wheel, the being, the hall and the chamber.
  if (uSpace > 0.0) linear = mix(linear, spaceAt(pixel), uSpace);
  if (uIris < 1.0) {
    // FX-48: the opening. The three are seen inside a disc of radius iris times the reach, fading out over its outer
    // 0.03 of the height, with a rim of white-gold light brightest at the disc's edge that fades outward to nothing by
    // 0.1 of the height beyond it. Beyond that, and everywhere at iris 0, the picture is the one with the three at 0.
    float h = uSize.y;
    float dist = length(d);
    float rr = uIris * uReach;
    vec3 baseOut = none ? texel : clamp(linearToSrgb(before), 0.0, 1.0);
    if (uIris <= 0.0 || dist >= rr + 0.1 * h) {
      outColour = uCover > 0.0 ? covered(none ? srgbToLinear(texel) : before) : vec4(baseOut, 1.0);
      return;
    }
    if (dist > rr - 0.03 * h) {
      float inner = 1.0 - smoothstep(rr - 0.03 * h, rr, dist);
      vec3 baseLin = none ? srgbToLinear(texel) : before;
      float outer = clamp((dist - rr) / (0.1 * h), 0.0, 1.0);
      float shape = dist < rr ? smoothstep(rr - 0.03 * h, rr, dist) : (1.0 - outer) * (1.0 - outer);
      // FX-63: a chamber's rim is lit as the wheel's is (uChamber is the wheel's share in a chamber stay, else 0).
      float rim = ${RIM_LIGHT.toFixed(4)} * shape * max(max(uWheel, uChamber), uSpace) * min(uIris / 0.05, 1.0);
      vec3 opened = intoGamut(mix(baseLin, linear, inner) + rim * vec3(1.0, 0.86, 0.52));
      outColour = covered(opened);
      return;
    }
  }
  outColour = covered(linear);
}`;

// FX-57: the dissolve between two places: the two frames, each drawn whole (as the bytes written), mixed in linear light
// as a + t * (b - a). Where the two are the same the frame is the first exactly, so that two inputs give the input. FX-111: a flare
// or a fall to black mixes its two places here as well, and lays its cover over the mix (uVeil, uVeilColour; 0 in a dissolve).
const DISSOLVE = `
uniform sampler2D uA;
uniform sampler2D uB;
uniform float uT;
uniform float uVeil;
uniform vec3 uVeilColour;
out vec4 outColour;
${COLOUR_GLSL}
${VEIL_GLSL}
void main() {
  vec3 a = texelFetch(uA, ivec2(gl_FragCoord.xy), 0).rgb;
  vec3 b = texelFetch(uB, ivec2(gl_FragCoord.xy), 0).rgb;
  if (a == b && uVeil <= 0.0) {
    outColour = vec4(a, 1.0);
    return;
  }
  vec3 la = srgbToLinear(a);
  vec3 lb = srgbToLinear(b);
  vec3 both = la + uT * (lb - la);
  if (uVeil > 0.0) both = mix(both, veiled(both, uVeilColour), uVeil);
  outColour = vec4(clamp(linearToSrgb(both), 0.0, 1.0), 1.0);
}`;

export default {
  name: 'geometry',
  prototype,
  index: 'https://effectindex.com/effects/geometry', // the Effect Index entry's address, or null for a plain name (WB-45)
  title: 'Geometry',
  summary:
    'Full-frame symmetrical geometry drawn as a tunnel going in (a honeycomb, rings and ribs, a spiral or a cobweb) with glowing dots where its lines cross, in a turning hue, lit by the scene\'s own coarse light. Every figure is guessed.',
  flicker: false,
  built_to:
    'the DMT references\' top (video 1\'s DMT state, videos 10 and 17): ribbed arches, rows of glowing dots and a tunnel in cycling colour, with the scene\'s light and dark masses still showing',
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How much of the geometry is laid over the scene.', strength: true },
    { name: 'takeover', low: 0, high: 1, default: 0, does: 'How much of the scene\'s fine texture is replaced by its coarse light, with the gaps between the lines darkened.', strength: true },
    { name: 'form', low: 0, high: 3, default: 1, does: 'The family: 0 a honeycomb, 1 a tunnel, 2 a spiral, 3 a cobweb; between, a blend of the two nearest.' },
    { name: 'folds', low: 4, high: 16, default: 12, does: 'How many cells go round the centre (a whole number).', steady: true },
    { name: 'scale', low: 0.5, high: 2, default: 1, does: 'How close the rings are, against the cells round the centre.' },
    { name: 'inward', low: -4, high: 4, default: 0.25, does: 'The tunnel\'s travel inward, in cells a second (negative goes outward). Slowed in the shader so no point swings more than 1.5 times a second.', steady: true },
    { name: 'turn', low: -90, high: 90, default: 0, does: 'The turn, in degrees a second. Slowed with the travel so no point swings more than 1.5 times a second.', steady: true },
    { name: 'glow', low: 0, high: 2, default: 1, does: 'How bright the lines and dots are, against the scene\'s coarse light.' },
    { name: 'hue', low: -1, high: 1, default: 0.05, does: 'How many turns a second the colour makes round the hue circle.', steady: true },
    { name: 'edge', low: 0, high: 1, default: 0, does: 'At 1 the geometry grows in from the frame\'s edges and the middle stays clear; at 0 it fills the frame.' },
    { name: 'bloom', low: 0, high: 1, default: 0, does: 'The white-out: how far the geometry turns into a white field of yellow cells with iridescent lines (DR-05). At 0 nothing changes.', strength: true },
    { name: 'neon', low: 0, high: 1, default: 0, does: 'How far the lines turn to pure, turning hues over gaps fallen towards black, the coarse light still showing a little (DR-05). It covers the white-out. At 0 nothing changes.', strength: true },
    { name: 'wheel', low: 0, high: 1, default: 0, does: 'How much of a wheel of nested pods fills the frame: `folds` pods round the centre, smaller rings of pods inside, down to a star, each pod filled with dots, cells or curved stripes and edged with a bright line; it turns, flows inward and its pods swell (FX-42). At 0 there is none.', strength: true },
    { name: 'face', low: 0, high: 1, default: 0, does: 'How much of a being fills the frame, drawn here and the same left and right, coming and going, leaning and bending: one eye, a pair or a stack of three high in the middle under an arch, a head whose outline changes form and which is made of smaller heads with their own eyes and arches, jaws, feelers, a band of square spirals at each side and a lattice of diamonds behind, every part patterned and never still (FX-42; DR-05 drew a golden mandala here). At 0 there is none.', strength: true },
    { name: 'nest', low: 1, high: 6, default: 3, does: 'How many levels deep the wheel\'s pods and the being\'s parts hold smaller copies (a whole number).' },
    { name: 'morph', low: 0, high: 3, default: 1, does: 'How fast the being\'s folds move, swell and turn, and how fast the wheel turns, flows and swells (1 is as drawn; FX-42).', steady: true },
    { name: 'restyle', low: 0, high: 4, default: 0, does: 'How many times a second the wheel and the being change their look whole: new colours (three hues well apart, or gold and red on black) and one of three drawings, filled, outlines on black, or one colour (FX-42). FX-86: from 1.7 to 2.5 the space comes to change with it, in colours and drawings of its own: filled, outlined in light, in two colours, or in flat panes, and FX-98: with a second and a third colour on whole forms and in the depths. FX-103: in the gold world the space takes the colours of its look from 1 to 1.7, and its other drawings from 1.7 as the others do. At 0 the look holds.', steady: true },
    { name: 'fine', low: 0, high: 1, default: 0, does: 'At 1 the honeycomb\'s cells are all one size on the screen (`cell`) and fixed to it, and each is drawn or not as a whole as `amount` passes its own threshold; between, the two honeycombs\' light is mixed. The other families stay as they are (FX-43). At 0 nothing changes.' },
    { name: 'cell', low: 0.02, high: 0.2, default: 0.05, does: 'The distance between the centres of two neighbouring flat cells, as a part of the frame\'s height (FX-43). Only with `fine` above 0.' },
    { name: 'rooted', low: 0, high: 1, default: 0, does: 'How far the scene\'s fine detail (bark, branches, the edges of clouds) brings a flat cell on before others: its threshold is lowered by this times the detail at the cell (FX-43). At 0 the cells come in an order from the seed alone.' },
    { name: 'piecemeal', low: 0, high: 1, default: 0, does: 'At 1 the white field (`bloom`) fills cell by cell, each cell turning white as `bloom` passes its own threshold, in place of an even wash (FX-43). At 0 nothing changes.' },
    { name: 'visits', low: 0, high: 120, default: 0, does: 'The seconds one stay lasts at the top: the hold is cut into stays in which the wheel shows alone and the being over it by turns, the wheel first, each change eased over the first seconds of a stay (FX-44). At 0 the being is there whenever `face` is up.', steady: true },
    { name: 'burst', low: 0, high: 1, default: 0, does: 'How far the whole frame flares yellow and white as the being arrives in a turn, one rise and fall over the change; bright dots and lines stay bright over it (FX-44). At 0 nothing changes.' },
    { name: 'places', low: 0, high: 1, default: 0, does: 'FX-49: how far the seed chooses what each stay at the top shows (with `visits` above 0): who is there (the wheel alone, the being over it, the hall alone, the being over the hall, never the same twice in a row at 1, and no being after a being), the hall\'s family and the signs of its travel and turn, the cells round the centre (`folds` times 0.75, 1, 1.25 or 1.5, to an even number from 4 to 16) and the stay\'s length (0.7 to 1.4 of an even share, the hold\'s length kept). FX-57: the seed also draws a world for the run (gold, ember, neon, cold or rainbow) that sets the looks (a `space` has its world\'s colours at 0 too, FX-112), the pace of the stays and the kinds of change: a flare of yellow-white or a fall to black, over which the drawing stays in sight while the one place gives way to the other (FX-111), or a dissolve, the two places drawn whole and mixed. At 1 the first stay is drawn too (the wheel, the being or the hall), opening with a change from the wheel; a hall has at least 12 folds; and the being shows what is behind it through its dark ground. Below 1 a stay keeps today\'s turn with a chance of one less this, and the first stay is the wheel. At 0 nothing changes. Every figure is guessed.', steady: true },
    { name: 'hall', low: 0, high: 1, default: 0, does: 'FX-50: how far a stay at the top whose wheel is taken away (the hall alone, or the being over it, with `places` above 0) takes the hall\'s own look: its lattice in crisp thin lines on black, a smaller figure inside each cell (a turned hexagon, a diamond, rows of beads or a finer thread with dew, by family), lines that dim toward the far end and fade out there, in the colours and drawings of `restyle`\'s looks. At 0 nothing changes. Every figure is guessed.', steady: true },
    { name: 'rooms', low: 0, high: 1, default: 0, does: 'FX-63: the share of the stays at the top after the first that are a chamber, a room seen from inside down its length: walls of round tubes wound as a helix going away from the viewer, each tube lit along its crest and dark in the groove, patterned with diamonds and eyes in the colours and drawings of `restyle`\'s looks, lit near the frame\'s edge and falling toward a far wall of about a sixth of that light far in, where the ridges and figures lose their contrast too (FX-66, FX-68), travelling toward the view and turning, breathing; a flat floor under it with the same pattern in tiles that travel with the walls (FX-68); at the far end an eye with a ring of turning ribs, a white rim and a black pupil; and in half of the chambers a row of braided columns down each side, standing on the floor, that come nearer as the walls travel and pass out at the frame\'s sides while new ones come in at the far end (FX-66, FX-68). FX-73: the walls and floor are in their world\'s colours, sixteen cells round the walls, a dark ground with line work, a crest lit in the look\'s first colour with a little white, and small diamonds on the cells\' corners that fade out nearer than the large figures. It comes only with `places` and `visits` above 0, at the wheel\'s share (`wheel`), never as the first stay and never two in a row. At 0 nothing changes. Every figure is guessed.', steady: true },
    { name: 'space', low: 0, high: 1, default: 0, does: 'FX-77: how far the place at the top is a space in three dimensions that the view flies through, in place of the drawn wheel, being, hall or chamber: surfaces folded into themselves so that every part holds smaller parts, lit from the far end, banded and edged with light, in the colours of the run\'s world, at every level it is seen at, with `places` at 0 as well (FX-112). FX-86: each stay is one of nine kinds of place (a hall, eyes, a cavern, a star, a flower, a rose, a portal, a passage, a plain), dealt from the seed whatever `places` says is there, and never the same twice in a row at `places` 1. It opens with `iris`. At 0 nothing changes.', strength: true },
    { name: 'painted', low: 0, high: 1, default: 0, does: 'FX-77: how far the space\'s surfaces carry the scene itself, repeated on every part of them, in place of the world\'s own colours. It is the picture as it comes to geometry: where the list has covered it by then, as colour-cells do in the DMT draft, a little of its light is all that can be seen. Only with `space` above 0.' },
    { name: 'beings', low: 0, high: 1, default: 0, does: 'FX-102: in how many of the stays at the top (a share) somebody comes out of the place, looks for the viewer and goes back into it. Only with `space` and `places` above 0.' },
    { name: 'iris', low: 0, high: 1, default: 1, does: 'FX-48: how far the wheel, the being and the flare are opened over the frame: at 1 over all of it; below, only inside a disc about the centre whose radius is this part of the distance to the farthest corner, with a rim of white-gold light at its edge (in proportion to `wheel`). At 0 none of the three shows.' },
    { name: 'shine', low: 0, high: 2, default: 1, does: 'How bright the wheel and the being are (DR-05, FX-42). FX-77: a space is as made up to 1.1, and brighter above it.' },
    { name: 'x', low: 0, high: 1, default: 0.5, does: 'The centre, across the width from the left.' },
    { name: 'y', low: 0, high: 1, default: 0.5, does: 'The centre, down the height from the top.' },
  ],
  create(gpu, { seed = 0 } = {}) {
    const toSmall = gpu.program('geometry/to-small', TO_LINEAR_SMALL);
    const blur = gpu.program('geometry/blur', blurPass(false));
    const draw = gpu.program('geometry/draw', FRAGMENT);
    const dissolve = gpu.program('geometry/dissolve', DISSOLVE);
    // FX-77: made at the first frame that shows a space, so that a profile with none never compiles it.
    let spaces = null;
    // FX-102: the program with somebody in it, or false where this browser's graphics cannot make it: then nobody comes.
    let somebody = null;
    return {
      apply({ input, output, values, info, width, height }) {
        // The coarse light: boxes of `step` pixels averaged in linear light, then a Gaussian of a fortieth of the height.
        const step = Math.max(1, Math.round(height / 90));
        const sw = Math.ceil(width / step);
        const sh = Math.ceil(height / step);
        const small = gpu.acquire(sw, sh, 'rgba32f');
        const wide = gpu.acquire(sw, sh, 'rgba32f');
        const light = gpu.acquire(sw, sh, 'rgba32f');
        gpu.pass({ program: toSmall, inputs: { uImage: input }, uniforms: { uStep: step }, target: small });
        const k = kernelOf(height / 40 / step);
        const shared = { uSigma: k.sigma, uRadius: k.radius, uNorm: k.norm };
        gpu.pass({ program: blur, inputs: { uImage: small }, uniforms: { ...shared, uStep: [1, 0] }, target: wide });
        gpu.pass({ program: blur, inputs: { uImage: wide }, uniforms: { ...shared, uStep: [0, 1] }, target: light });
        // FX-49: the place of this stay at the top, from the seed: who is there, the hall and the cells round the centre.
        const at = placeAt(values, info, seed);
        const placeSeed = Number.isInteger(info?.placeSeed) ? info.placeSeed : seed;
        const seconds = info?.seconds ?? 0;
        // FX-42: the being's phases, the wheel's motion and the look, worked out in 64-bit numbers. FX-57: the open list
        // (a frame whose info carries no place seed) takes the looks of the run's world; the closed list keeps its own.
        const morph = values.morph ?? 1;
        const phase = MORPH_RATES.map((rate, i) => (rate * morph * seconds) % MORPH_WHOLE[i]);
        const look = looksAt(values.restyle ?? 0, seconds, seed, lookWorldOf(at, info), Math.min(1, Math.max(0, values.places ?? 0)));
        // FX-49: a cover is scaled by what geometry draws, so that with nothing drawn the frame is the input.
        const solid = Math.min(1, Math.max(0, values.space ?? 0));
        const drawn = Math.min(1, Math.max(values.amount, values.wheel ?? 0, values.face, solid));
        const [a0, a1, a2] = look.before.colours;
        const [b0, b1, b2] = look.after.colours;
        const common = {
          uSize: [width, height],
          // The frame's rows are drawn bottom up, so the centre's y is counted from the bottom.
          uCentre: [values.x * width, (1 - values.y) * height],
          uLightStep: step,
          uScale: values.scale,
          uSpace: solid,
          uAmount: values.amount,
          uTakeover: values.takeover,
          uGlow: values.glow,
          uEdge: values.edge,
          uBloom: values.bloom,
          uNeon: values.neon,
          uFaceGlow: values.shine,
          // FX-48: the opening, about the centre as the shader has it (its y counted from the bottom).
          uIris: values.iris ?? 1,
          uReach: Math.hypot(Math.max(values.x, 1 - values.x) * width, Math.max(values.y, 1 - values.y) * height),
          // FX-43: the flat honeycomb, its cells' order and the white field cell by cell.
          uFine: values.fine ?? 0,
          uCell: values.cell ?? 0.05,
          uRooted: values.rooted ?? 0,
          uPiecemeal: values.piecemeal ?? 0,
          uDetailGain: DETAIL_GAIN,
          uSeed: seed | 0,
          uNest: Math.round(values.nest ?? 3),
          // The flow wraps after six rings, a whole number of the pods' patterns (3) and of the turning rings (2); the rest of
          // a ring's number is uRingsFrom.
          uFlow: 6 * fract((WHEEL_RATES.flow * morph * seconds) / 6),
          uSpin: fract(WHEEL_RATES.spin * morph * seconds),
          uSwell: (WHEEL_RATES.swell * morph * seconds) % STRIPES_WHOLE,
          uMorphA: phase.slice(0, 3),
          uMorphB: phase.slice(3, 6),
          uMorphC: phase.slice(6, 9),
          uLookA0: a0,
          uLookA1: a1,
          uLookA2: a2,
          uLookB0: b0,
          uLookB1: b1,
          uLookB2: b2,
          uStyleA: look.before.style,
          uStyleB: look.after.style,
          uLookMix: look.mix,
          // FX-63: the chamber's walls breathe once in 7 seconds.
          uBreathe: fract(seconds / 7),
        };
        // The uniforms of one place (null with no places: today's turns), under a cover of `cover` in `coverColour`.
        const ofPlace = (place, cover, coverColour) => {
          const stay = place ? stayValues(values, place) : values;
          const speed = speeds(stay);
          // FX-44: the wheel and the being take turns at the top; the flare carries `face`, so nothing flares with no being.
          const turn = place ? { presence: place.who % 2, burst: 0 } : turnOf(values, info);
          const wheelShare = place ? (place.who < 2 ? 1 : 0) : 1;
          // FX-63: a chamber stay: no wheel, no being, no flare and no hall's own look, the chamber at the wheel's share.
          const chamber = place?.who === CHAMBER;
          // FX-50: a hall stay's own look, only where the wheel is taken away (the hall alone, or the being over it).
          const hall = place && wheelShare === 0 && !chamber ? Math.min(1, Math.max(0, values.hall ?? 0)) : 0;
          // FX-63: `info.pillars` (a boolean, for tests and sheets) stands over a chamber's own; the page never sets it.
          const pillars = chamber && (typeof info?.pillars === 'boolean' ? info.pillars : place.pillars);
          // Where the hall's look, the wheel, the chamber or the space stands over the lines whole, their colour is left as it
          // was: mixed out, it could still move a byte by its rounding.
          const hidden = hall >= 1 || ((values.iris ?? 1) >= 1 && (solid >= 1 || ((values.wheel ?? 0) >= 1 && (wheelShare > 0 || chamber))));
          return {
            uFolds: Math.round(stay.folds),
            uTravel: fract(speed.inward * seconds),
            uTurn: fract(speed.turn * seconds),
            uHue: fract(speed.hue * seconds),
            uForm: stay.form,
            // FX-60: the form of the wheel's cells, the pods with no place.
            uWheelForm: place?.wheelForm ?? 0,
            uFace: values.face * turn.presence,
            uBurst: values.face * turn.burst,
            uWheel: (values.wheel ?? 0) * wheelShare,
            // FX-63: the chamber, its pillars, its coils (a whole number, so the helix meets itself), its way of winding.
            uChamber: chamber ? values.wheel ?? 0 : 0,
            uPillars: pillars ? 1 : 0,
            // FX-73: `info.figures` false (for tests only) draws a chamber without its large figures.
            uFigures: info?.figures === false ? 0 : 1,
            uCoils: Math.max(2, Math.round(stay.folds / 2)),
            uHand: chamber ? place.turnSign : 1,
            // FX-68: how fast the view goes down a chamber, in depth a second: the walls' travel over 1.6.
            uWalk: chamber ? Math.abs(speed.inward) / 1.6 : 0,
            uCover: cover,
            uHall: hall,
            uCoverColour: coverColour,
            // FX-57: with places the being shows what is behind it through its dark ground.
            uSeeThrough: place ? 1 : 0,
            // The whole cells travelled and turned, so that a log-polar cell keeps its name when the travel wraps.
            uTravelWhole: Math.floor(speed.inward * seconds) % 65536,
            uTurnWhole: Math.floor(speed.turn * seconds) % 65536,
            uRingsFrom: ringsFrom(WHEEL_RATES.flow * morph * seconds, Math.round(stay.folds)),
            uHueCells: hidden ? [0, 0] : [hueCells(speed.inward * seconds, 50), hueCells(speed.turn * seconds, Math.round(stay.folds))],
          };
        };
        // FX-77: the spaces a frame shows (two in a dissolve), each drawn at its own size in linear light. Where the space is
        // the whole of the place, the wheel, the being, the hall and the chamber under it are left undrawn.
        const kept = [];
        let scene = null;
        let mean = null;
        const under = solid >= 1 ? { uWheel: 0, uFace: 0, uBurst: 0, uHall: 0, uChamber: 0 } : {};
        const drawSpace = (place, number) => {
          if (!(solid > 0) || (values.iris ?? 1) <= 0) return light;
          spaces ??= spaceProgram(gpu);
          if (!scene) {
            const by = Math.max(1, Math.round(height / SCENE_ROWS));
            scene = gpu.acquire(Math.ceil(width / by), Math.ceil(height / by), 'rgba32f');
            gpu.pass({ program: toSmall, inputs: { uImage: input }, uniforms: { uStep: by }, target: scene });
            kept.push(scene);
            mean = gpu.acquire(2, 1, 'rgba32f');
            gpu.pass({ program: meanProgram(gpu), inputs: { uImage: scene }, target: mean });
            kept.push(mean);
          }
          if (values.beings > 0 && somebody === null) {
            // FX-102: drawn once on a few pixels nobody sees, with the first place, so that the frame somebody comes in waits
            // for nothing: a browser makes a shader ready only as it is drawn with.
            try {
              somebody = spaceProgram(gpu, true);
            } catch (error) {
              if (error?.name === 'GraphicsLost') throw error;
              somebody = false;
            }
            if (somebody) {
              const few = gpu.acquire(2, 2, 'rgba32f');
              gpu.pass({ program: somebody, inputs: { uScene: scene }, uniforms: { uSize: [2, 2], uCentre: [1, 1], uSteps: 1 }, target: few });
              gpu.release(few);
            }
          }
          const size = spaceSize(width, height);
          const target = gpu.acquire(size.width, size.height, 'rgba32f');
          kept.push(target);
          const stay = place ? stayValues(values, place) : values;
          // FX-112: the run's own world, whether `places` has brought a stay or not, so that a place opens in its own colours.
          const uniforms = spaceOf({ beings: somebody ? values.beings : 0, aspect: width / height, visit: somebody ? visitOf(values, info, placeSeed, number) : null, number: spaceStayOf(placeSeed, Math.min(1, Math.max(0, values.places ?? 0)), values.rooms ?? 0, number), folds: Math.round(stay.folds), world: (at?.world ?? worldOf(placeSeed)).name, seed: placeSeed, seconds, morph, shine: values.shine, restyle: values.restyle ?? 0, look: looksAt(values.restyle ?? 0, seconds, placeSeed) });
          gpu.pass({
            program: uniforms.uBeingAt ? somebody : spaces,
            inputs: { uScene: scene, uSoft: light, uMean: mean },
            uniforms: { ...uniforms, uSize: [size.width, size.height], uCentre: [values.x * size.width, (1 - values.y) * size.height], uPainted: values.painted ?? 0 },
            target,
          });
          return target;
        };
        const inputs = { uImage: input, uLight: light };
        if (at && at.other && at.mix > 0 && at.mix < 1) {
          // FX-57: a dissolve, and (FX-111) the middle of a flare or a fall to black. Each place is drawn whole with its own stay's uniforms, then the two are mixed in linear light
          // by the share of the place after.
          // `place` is the place before until the middle (a mix under 0.5), then the place after; `other` the other one.
          const [from, to] = at.mix < 0.5 ? [at.place, at.other] : [at.other, at.place];
          const first = gpu.acquire(width, height, 'rgba32f');
          const second = gpu.acquire(width, height, 'rgba32f');
          const of = (place, number) => ({ inputs: { ...inputs, uSpaceDrawn: drawSpace(place, number) }, uniforms: { ...common, ...ofPlace(place, 0, COVERS.black), ...under } });
          gpu.pass({ program: draw, ...of(from, at.numbers[0]), target: first });
          gpu.pass({ program: draw, ...of(to, at.numbers[1]), target: second });
          gpu.pass({ program: dissolve, inputs: { uA: first, uB: second }, uniforms: { uT: at.mix, uVeil: at.cover * drawn, uVeilColour: at.coverColour }, target: output });
          gpu.release(first);
          gpu.release(second);
        } else {
          const cover = at ? at.cover * drawn : 0;
          gpu.pass({
            program: draw,
            inputs: { ...inputs, uSpaceDrawn: drawSpace(at ? at.place : null, at ? at.number : 0) },
            uniforms: { ...common, ...ofPlace(at ? at.place : null, cover, at ? at.coverColour : COVERS.black), ...under },
            target: output,
          });
        }
        for (const texture of kept) gpu.release(texture);
        gpu.release(small);
        gpu.release(wide);
        gpu.release(light);
      },
      dispose() {},
    };
  },
};
