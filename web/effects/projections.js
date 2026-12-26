// Projections (FX-41), a page prototype (HK-02): flat pages that stay on a wall of the room from the first frame to the
// last, a faint line drawing, and a row of pale wire frames along the floor. A plain name: the nearest entry is the
// Effect Index's entry for external hallucination (effectindex.com/effects/external-hallucination), things seen in the
// room that are not there; this effect draws the kind that stays put and does not come and go. Every figure here is
// guessed. The look is built to Stas Constantine's deliriant rooms (docs/REFERENCES.md, "What a second model saw and
// heard in the two deliriant rooms"): pages of writing, diagrams and posters on a wall, 0.5 to 0.85 of the height tall,
// 15 to 65 percent solid, scrolling up or changing slowly, not lit like the room; a pale line-drawn head; a row of
// wire-frame carts 0.22 to 0.28 tall. Every mark is made here, from the hash. No page, picture or drawing of the videos
// is used, and the writing holds no letter: its marks are made-up shapes of strokes and rings (MARKS below), checked by
// eye against the Latin, Greek and Cyrillic letters and the digits.
//
// How it is drawn:
// - Where. On the first frame the clip is given (drawn or only watched), the frame's linear luminance is averaged into
//   cells of a 36th of the height, with each cell's spread. A cell costs more the lighter it is (against the frame's
//   lightest cell) and the more texture it holds (its spread and its step from its neighbours, against its light). Each
//   panel is put where a rectangle of its size costs least, with the spread of light over the rectangle added and a
//   little of the hash so the seed moves it. Two rules are hard: a panel overlaps no panel placed before it, and it
//   crosses no seam (a straight change of light across it larger than MAX_SEAM, where a wall meets the floor or another
//   wall). A panel with no such place at its size, or at any smaller down to 0.5 of the height, is not drawn, unless the
//   scene has no wall at all (no rectangle of 0.5 anywhere crosses no seam, as on a busy field of moss): then it goes at
//   0.5 on the cheapest rectangle that overlaps nothing, with the seam rule off (DR-11). The
//   drawing is placed the same way, after the first panel and before the other two; the row of frames on the cheapest stretch of the floor. Places are
//   kept for the clip's life, so they do not jump when the scene changes: a video's places are its first frame's.
// - Where the camera moves (FX-45). The session's one follow (lib/follow.js, kept by lib/render.js's Session since WB-52),
//   read from every new frame before any effect and handed to this one as `info.moved` on every frame, on or off
//   (`observe`), says how far the scene has moved, turned and zoomed on the screen (FX-72). Each item keeps the rectangle
//   it was placed at (not held to the frame's edges) and the follow's answer of that frame, and is carried as
//   `apparitions` carries a thing (FX-75): its middle by `carry`, its width and height times the zoom since and its
//   keystone turned by the turn since about that middle, its lean taken from where it is drawn. One map of the whole
//   picture cannot follow a camera that walks forward past things at different depths, so an item can slip against the
//   wall then. An item whose turned quadrilateral is wholly outside the frame when it is to be drawn is placed again from
//   that frame (`placeItem`, with the boxes round the other items' drawn quadrilaterals as taken, on a fresh wall map)
//   and comes in over FADE_IN seconds from the first frame it is drawn in. Only a frame that is drawn places again; a
//   still camera places once.
// - Leaning. Each panel and the drawing are a rectangle on a wall seen from an angle: a keystone whose side nearer the
//   frame's middle is shorter, drawn with a projective map so that what is on the panel is foreshortened with it. How
//   much it leans grows with its distance from the middle across (`leanOf`): none at the middle, where a back wall is
//   seen straight on, and `lean` (up to 0.3) from 0.3 of the width off it, on the side walls.
// - What a panel holds, in turns from the hash: writing with no words (rows of made-up marks in words of 2 to 9, with
//   headings and bulleted lists, in one or two columns), a diagram (a grid, or boxes joined by lines, under two rows
//   of writing; until 2026-12-24 also a circle with chords, which read as a pentagram), or a plate (a rectangle of slow coloured cloud in a border, over a
//   caption). Most pages are pale with dark marks; some are dark with pale marks.
// - How it moves. The writing scrolls up at `scroll`; each panel cross-fades to new content every 6 to 12 seconds (the
//   hash), over 1.5 seconds. Nothing holds the scroll's speed: flashing is warned of, not capped (the owner's word of
//   2026-12-04, CLAUDE.md).
// - How it is laid on. In linear light, mixed over the scene by `solid` times the panel's share (`panels` 1.5 is one
//   whole panel and half of a second). A panel has its own flat light, set once from the frame's mean light, never under
//   PAPER_FLOOR, so the room's shadows do not darken it and on dark ground it is still seen (DR-11). The wall's fine grain
//   is multiplied into it, less where the ground is busy (BUSY_LOW to BUSY_HIGH, DR-11), so that the writing stays the
//   strongest pattern on it. Its edge is soft over 0.01 of the height. Outside every panel, drawing and frame,
//   the pixel is the input's, bit for bit.
// - With no wall (FX-71). A panel whose place was found by DR-11's branch, or whose cells cost NO_WALL_COST or more on
//   the mean, draws no paper, cloud, border or filled band: only its marks, mixed into the scene by twice the share (up to 0.95), each
//   page of a cross-fade by its own cover, in an ink chosen by the place's mean light (DARK_GROUND). Outside the marks the
//   scene is unchanged, so the page has no outline. Places are found on the frame before the effects (`source`). Every
//   figure is guessed.
// - On rough ground nothing (FX-105). A panel or the drawing whose place is rougher than MOST_ROUGH, as open ground, a road and a curtain are, is not
//   drawn. That is no test of a wall: a clear sky, an even road and the back of a chair can be smooth enough, and a page may lie there. The marks alone are left for even ground that is light or crossed by a seam.
//
// Paper (FX-109). With `paper` over 0 a page is none of the above but a sheet of paper, as the page of the dream behind closed
// eyes is (lib/paper-glsl.js, FX-91): lit by the wall round it, with an edge, its shadow on the wall and dark marks. Written to
// the owner's word of 2026-12-24 that these things look and feel like reality; every figure is guessed.
// - It is solid. `panels` rounded, two at most, is how many there are. `solid` and `scroll` do nothing.
// - Where. A sheet is SHEET_LOW to SHEET_HIGH of the height tall and hangs on bare wall or not at all (`barePlace`): no cell of its
//   place, nor of a cell's margin round it, is rougher than MOST_BARE; the light changes evenly across it, which it does not over
//   a corner of the room (MOST_FOLD); it is neither much darker nor much lighter than the lower half of the picture (a seat, a
//   window); its foot is over the lower quarter; and its surface reaches the top or a side of the picture, as a wall does and the chest of
//   a shirt, a plate or a blind does not, and is no part of a sky. A sky is as even as a wall. It is told by its
//   blue, as FX-106 tells one (SKY in surface-relief.js), and by what it joins: an even surface that is blue in one part of it is sky in
//   all of it, down to the pale and yellow light over the roofs. An evenly grey sky over dark ground passes for a wall here.
//   The cells are the same number whatever size the picture is drawn at, so a sheet keeps its place at nearly every size.
// - When. A sheet is hung where `panels` rounds to one or more: at the first frame, but for one on the way up before any blink; at a fully shut
//   frame of a blink; after a jump of the time, back or over a blink, and not after a stall with the eyes open; and at a cut. It stays until the next such moment, where the count is taken again. While `panels` is under THIN_UNDER one that hangs
//   thins out with it, shadow and marks too, so that on the way down it goes behind the lids if a blink comes and else goes slowly;
//   at a level that stays it is solid or not there, since what stays under THIN_UNDER goes over GOES seconds whatever its level is: low
//   on the slider no blink shuts the eyes. At a cut what hung is let go in that very frame. What it says is new at each blink, and
//   goes by when that blink shut the eyes, so that a second session begun at the same second says the same. A sheet the camera has carried off
//   the frame is hung again at a shut frame. With no blinks (a still, or a profile without them) there is no such moment: it comes and goes at once,
//   says one thing, and the wall is looked for once a second. A redraw hangs nothing, takes nothing down and takes no blink.
// - What it says: writing that is no writing, or a grid of days.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { MARKS_GLSL, SHEET_EDGE_GLSL, SHEET_PAPER_GLSL } from '../lib/paper-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { grainHash } from '../lib/hash.js';
import { movedOf, carry, carried } from '../lib/follow.js';

export const prototype = true;

/** For the tests only (FX-71): with `cover` true each page draws its marks' cover (0 to 1, as grey) in place of the
 *  picture, and black outside it, for a mask of the marks that the drawing of a page does not move. */
export const testing = { cover: false };

/** The fewest rows a page of writing holds is ROWS_LOW, the most ROWS_LOW + ROWS_SPAN - 1. */
export const ROWS_LOW = 13;
export const ROWS_SPAN = 4;

/** The largest keystone, the top of `lean`. */
export const MAX_LEAN = 0.3;

/** The seconds an item placed again comes in over. */
export const FADE_IN = 1;

/** The seconds a cross-fade to new content takes. */
export const FADE_SECONDS = 1.5;

/** Cells of the wall map: this many to the height. */
const CELLS_TALL = 36;

/** The hash's own streams for this module. */
const STREAM = 4141;

const unit = (seed, a, b, k) => grainHash(a, b, STREAM, seed, k) / 2 ** 32;

/** A panel's content at `seconds`: the turn it shows (`epoch`) and how far it has faded to the next (0 to 1). */
export function contentAt(seed, item, seconds) {
  const period = 6 + 6 * unit(seed, item, 0, 1);
  const shifted = seconds + period * unit(seed, item, 0, 2);
  const epoch = Math.floor(shifted / period);
  const into = shifted - epoch * period;
  const left = period - into;
  const x = Math.min(Math.max(1 - left / FADE_SECONDS, 0), 1);
  return { epoch, fade: x * x * (3 - 2 * x), period };
}

// --- where things go ------------------------------------------------------------------------------------------------

/** What a cell as light as the frame's lightest costs for its light. */
const LIGHT_COSTS = 0.35;
/** The mean light of the lightest cell, and never 0. */
const lightest = (mean) => mean.reduce((a, b) => Math.max(a, b), 1e-4);

/** The cost of each cell (row 0 the top), from the cells' mean linear luminance and mean of its square. */
export function cellCosts(floats, gw, gh) {
  const mean = new Float64Array(gw * gh);
  const spread = new Float64Array(gw * gh);
  let total = 0;
  for (let i = 0; i < gw * gh; i++) {
    mean[i] = floats[4 * i];
    spread[i] = Math.sqrt(Math.max(floats[4 * i + 1] - mean[i] * mean[i], 0));
    total += mean[i];
  }
  const top = lightest(mean);
  const cost = new Float64Array(gw * gh);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const i = y * gw + x;
      let step = 0;
      let n = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ax = x + dx;
        const ay = y + dy;
        if (ax < 0 || ay < 0 || ax >= gw || ay >= gh) continue;
        step += Math.abs(mean[ay * gw + ax] - mean[i]);
        n += 1;
      }
      const texture = (spread[i] + step / Math.max(n, 1)) / (mean[i] + 0.02);
      cost[i] = LIGHT_COSTS * (mean[i] / top) + Math.min(texture, 1.5);
    }
  }
  return { cost, mean, meanLight: total / (gw * gh) };
}

/** A table of sums of `values` (gw by gh) over every rectangle from the top left, for sums over any rectangle at once. */
function summed(values, gw, gh) {
  const t = new Float64Array((gw + 1) * (gh + 1));
  for (let y = 0; y < gh; y++) {
    let row = 0;
    for (let x = 0; x < gw; x++) {
      row += values[y * gw + x];
      t[(y + 1) * (gw + 1) + x + 1] = t[y * (gw + 1) + x + 1] + row;
    }
  }
  return t;
}

/** The mean over cells [x0, x1) by [y0, y1) from a table of `summed`. */
function meanOf(t, gw, x0, y0, x1, y1) {
  const w = gw + 1;
  return (t[y1 * w + x1] - t[y0 * w + x1] - t[y1 * w + x0] + t[y0 * w + x0]) / Math.max((x1 - x0) * (y1 - y0), 1);
}

/** The strongest straight change of light across a rectangle: for each row (and column) r inside it, the light of row r
 *  and of row r + 2 over the rectangle's width, their difference over their mean. A line where a wall meets the floor or
 *  another wall gives a large one; texture, averaged along the line, a small one. The row between is skipped, so that a
 *  line that cuts a cell is still seen whole. */
function seamOf(lights, gw, x0, y0, x1, y1) {
  let most = 0;
  const step = (a, b) => Math.abs(a - b) / ((a + b) / 2 + 0.01);
  for (let r = y0; r + 2 < y1; r++) most = Math.max(most, step(meanOf(lights, gw, x0, r, x1, r + 1), meanOf(lights, gw, x0, r + 2, x1, r + 3)));
  for (let c = x0; c + 2 < x1; c++) most = Math.max(most, step(meanOf(lights, gw, c, y0, c + 1, y1), meanOf(lights, gw, c + 2, y0, c + 3, y1)));
  return most;
}

/** The largest change of light across a rectangle that a page may lie over: above it, the rectangle is taken to cross
 *  from one surface to another. */
export const MAX_SEAM = 0.3;

/** The least light of a page, in linear light (DR-11, guessed): on dark ground a page's light comes from the ground, and
 *  under this its paper and ink are both near black. */
export const PAPER_FLOOR = 0.05;

/** Ground busier than BUSY_LOW (the mean step of the light round a pixel from its mean, over that mean) takes the wall's
 *  grain at less, down to a seventh of it at BUSY_HIGH (DR-11, both guessed). */
export const BUSY_LOW = 0.08;
export const BUSY_HIGH = 0.35;

/** A panel's place whose mean cost over its cells is this or more has no wall (FX-71, guessed: between the 0.515 of the
 *  forest windows of the follow tests and the 0.61 of the burnt hillside of docs/images/forest.png). */
export const NO_WALL_COST = 0.56;

/** How rough a place may be and still have a page (FX-105, guessed): the mean of its cells' texture, which is their cost without its share for light.
 *  Nothing is drawn on a rougher one. The walls of two rooms are 0.02 to 0.22, and the hillside, the street and the moss of the page 0.47 or more. It tells smooth ground and not a
 *  wall: a clear sky, an even road or a red armchair may be under it. */
export const MOST_ROUGH = 0.3;

/** Where a page has no wall, its marks are the dark ink of a pale page where the mean linear light of its place is this
 *  or more, and the pale ink of a dark page under it (FX-71, guessed). */
export const DARK_GROUND = 0.03;

function overlaps(a, b) {
  return Math.min(a.x1, b.x1) > Math.max(a.x0, b.x0) && Math.min(a.y1, b.y1) > Math.max(a.y0, b.y0);
}

/** The cheapest place, in cells, for a rectangle of `cw` by `ch` cells within rows [rowLow, rowHigh) that overlaps
 *  nothing in `taken` and, with `flat`, crosses no seam; null where there is none. */
function cheapest(seed, item, maps, gw, gh, cw, ch, taken, { rowLow = 0, rowHigh = gh, flat = true } = {}) {
  const { costs, lights, squares } = maps;
  let best = null;
  for (let y = rowLow; y + ch <= rowHigh; y++) {
    for (let x = 0; x + cw <= gw; x++) {
      const rect = { x0: x, y0: y, x1: x + cw, y1: y + ch };
      if (taken.some((t) => overlaps(rect, t))) continue;
      const m = meanOf(lights, gw, x, y, x + cw, y + ch);
      const spread = Math.sqrt(Math.max(meanOf(squares, gw, x, y, x + cw, y + ch) - m * m, 0)) / (m + 0.02);
      const c = meanOf(costs, gw, x, y, x + cw, y + ch) + 1.2 * Math.min(spread, 1) + 0.12 * unit(seed, item * 1000 + x, y, 3);
      if (best && c >= best.c) continue;
      if (flat && seamOf(lights, gw, x, y, x + cw, y + ch) > MAX_SEAM) continue;
      best = { ...rect, c };
    }
  }
  return best;
}

/** How much of `lean` a thing at `rect` takes: none at the frame's middle across, where a wall is seen straight on, and
 *  all of it from 0.3 of the width off the middle, where the side walls are; times the thing's own share from the hash. */
export function leanOf(rect, lean, width) {
  const off = Math.abs((rect.x0 + rect.x1) / 2 - width / 2) / (0.3 * width);
  return lean * rect.lean * Math.min(off, 1);
}

/** The sums over rectangles of the wall map's costs, lights and squares of lights. */
export function mapsOf(cost, mean, gw, gh) {
  return { costs: summed(cost, gw, gh), lights: summed(mean, gw, gh), squares: summed(mean.map((v) => v * v), gw, gh), top: lightest(mean) };
}

/** Where item `item` goes (0 to 2 a panel, 7 the drawing, 8 the row of frames), in pixels (y down from the top), on the
 *  wall map `maps` of cells of `cell` pixels, for a frame of `width` by `height`: { place, cells }, `cells` the place in
 *  cells for `taken`, or null. A panel or the drawing overlaps nothing in `taken` (rectangles in cells) and crosses no
 *  seam, at its own size or any smaller down to 0.5 of the height; with none such it is null. The frames stand on the
 *  floor across the room and take no notice of `taken`. */
export function placeItem(seed, item, maps, gw, gh, cell, width, height, taken = []) {
  // A place in pixels, with its own light: a little above the mean linear light of its cells, so that a page is dim on a
  // dim wall and is still seen, and is flat over the whole page.
  const toPixels = (r) => ({
    x0: r.x0 * cell,
    y0: r.y0 * cell,
    x1: Math.min(r.x1 * cell, width),
    y1: Math.min(r.y1 * cell, height),
    paper: Math.min(Math.max(1.5 * meanOf(maps.lights, gw, r.x0, r.y0, r.x1, r.y1) + 0.012, PAPER_FLOOR), 0.25),
    // The mean linear light of its cells, before the clamp of `paper`: what the ink of a page with no wall is chosen by.
    ground: meanOf(maps.lights, gw, r.x0, r.y0, r.x1, r.y1),
  });
  const cells = (x) => Math.min(gh, Math.max(2, Math.round((x * height) / cell)));
  /** The largest of the sizes from `tall` down to 0.5 that has a place, or null. A scene with no wall (DR-11: nowhere
   *  in the frame, taken or not, does a rectangle of the smallest size cross no seam, as on a busy field of moss) still
   *  gets the thing, at that size, on the cheapest free place with the seam rule off; null where no free place is left.
   *  A scene with a wall is placed as before: a thing that finds the wall full is not drawn. */
  const fit = (tall, ratio) => {
    for (let t = tall; t >= 0.5 - 1e-9; t -= 0.05) {
      const found = cheapest(seed, item, maps, gw, gh, Math.min(gw, cells(t * ratio)), cells(t), taken);
      if (found) return found;
    }
    const cw = Math.min(gw, cells(0.5 * ratio));
    const ch = cells(0.5);
    if (cheapest(seed, item, maps, gw, gh, cw, ch, [])) return null;
    const open = cheapest(seed, item, maps, gw, gh, cw, ch, taken, { flat: false });
    return open && { ...open, open: true };
  };
  if (item === 8) {
    // The frames: carts `cart` tall (video 4's row: 0.22 to 0.28 of the height), a row of 4 to 7 of them, their feet
    // between 0.88 and 0.96 of the height, on the cheapest stretch of the lower part. They stand on the floor across the
    // room, so they may cross seams and overlap pages.
    const cart = 0.22 + 0.06 * unit(seed, 8, 1, 4);
    const count = 4 + Math.floor(4 * unit(seed, 8, 1, 5));
    const span = count * 1.55 * cart * height + 0.1 * cart * height;
    const spanCells = Math.min(gw, Math.max(2, Math.round(span / cell)));
    const bottom = Math.min(height * (0.88 + 0.08 * unit(seed, 8, 1, 6)), height - 2);
    const lowRow = Math.min(gh - 1, Math.floor((bottom - cart * height) / cell));
    const band = cheapest(seed, 8, maps, gw, gh, spanCells, gh - lowRow, [], { rowLow: lowRow, rowHigh: gh, flat: false });
    const place = { paper: toPixels(band).paper, x0: band.x0 * cell, x1: Math.min(band.x0 * cell + span, width), y0: bottom - cart * height, y1: bottom, lean: 0 };
    return { place, cells: band };
  }
  const found = item === 7 ? fit(0.5 + 0.2 * unit(seed, 7, 1, 4), 0.8) : fit(0.5 + 0.35 * unit(seed, item, 1, 4), 0.6 + 0.45 * unit(seed, item, 1, 5));
  if (!found) return null;
  // FX-71: a panel's place has no wall when DR-11's branch found it or its cells cost NO_WALL_COST or more on the mean;
  // its page is then its marks alone. The drawing is lines only already, and keeps `wall` true.
  const cost = meanOf(maps.costs, gw, found.x0, found.y0, found.x1, found.y1);
  const wall = item === 7 || !(found.open || cost >= NO_WALL_COST);
  // FX-105: how rough it is, by which it is drawn or left out (MOST_ROUGH). It keeps its place either way, so that no other item takes it and it is
  // placed again once the camera has carried it off the frame, perhaps on smooth ground by then.
  const rough = cost - LIGHT_COSTS * (meanOf(maps.lights, gw, found.x0, found.y0, found.x1, found.y1) / maps.top);
  const seam = seamOf(maps.lights, gw, found.x0, found.y0, found.x1, found.y1);
  const at = { x0: found.x0, y0: found.y0, x1: found.x1, y1: found.y1, c: found.c };
  return { place: { ...toPixels(found), lean: 0.6 + 0.4 * unit(seed, item, 1, 6), wall, cost, rough, seam }, cells: at };
}

/** Where the panels, the drawing and the frames go, in pixels (y down from the top), for a frame of `width` by `height`
 *  whose cells (each `cell` pixels) cost `cost` and have the mean light `mean`. A panel or the drawing that has no place
 *  that overlaps nothing placed before it and crosses no seam, at its own size or any smaller down to 0.5 of the
 *  height, is null: it is not drawn. */
export function placeAll(seed, cost, mean, gw, gh, cell, width, height) {
  const maps = mapsOf(cost, mean, gw, gh);
  const taken = [];
  // The first panel, then the drawing, then the other two panels: the drawing is placed before the panels that show
  // only at the top of `panels`.
  const panels = [];
  let drawing = null;
  for (const i of [0, 7, 1, 2]) {
    const found = placeItem(seed, i, maps, gw, gh, cell, width, height, taken);
    if (found) taken.push(found.cells);
    const place = found && found.place;
    if (i === 7) drawing = place;
    else panels.push(place);
  }
  const frames = placeItem(seed, 8, maps, gw, gh, cell, width, height).place;
  return { panels, drawing, frames };
}

// --- where a sheet of paper goes (FX-109) ------------------------------------------------------------------------------

/** How tall a sheet is, parts of the height, and how wide, a part of that. */
export const SHEET_LOW = 0.2;
export const SHEET_HIGH = 0.34;
export const SHEET_WIDE = 0.75;
/** The most sheets there are. */
export const MOST_SHEETS = 2;
/** How shut the view is when a sheet comes, goes and says something else. */
export const SHUT = 0.999;
/** The most texture (spread and step of light over its mean) that any one cell of a sheet's place has. The walls of four rooms have places under 0.16. */
export const MOST_BARE = 0.16;
/** How unevenly the light may change across a sheet's place: the most that a step of two rows or columns differs from the step two further on.
 *  Over the lit walls of four rooms it is up to 0.1, over the corner of the waiting room 0.2. */
export const MOST_FOLD = 0.1;
/** The lightness (the cube root of light) of a sheet's place against that of the picture's lower half: a red armchair in a dim room is at 0.65,
 *  walls at 0.77 to 1.8, a white window at 1.97, a bright sky over dark ground at 2.3 and more. */
const DARKEST = 0.75;
const LIGHTEST = 1.9;
/** `panels` under which a sheet that hangs thins out, and the seconds between two frames that are a jump. */
const THIN_UNDER = 0.5;
const JUMP = 1;
/** The seconds over which a sheet goes that stays under THIN_UNDER. */
const GOES = 3;
/** How much of a sheet is there at `panels`, `stays` of its going left. */
export const thereOf = (panels, stays = 1) => Math.min(panels / THIN_UNDER, stays, 1);
/** The lowest a sheet's foot is, a part of the height. */
const LOWEST = 0.75;
/** Blue less red over their sum with green, from which a cell counts as blue, where it is no darker than BLUE_LIGHT of the lower half; and the share of
 *  such cells that makes an even surface a sky. The greenest wall looked at has 0.10, a clouded sky 0.17, a clear one 0.2 to 0.3. */
const BLUE = 0.13;
const BLUE_LIGHT = 0.6; // the deep blue over snow is darker than the snow
const BLUE_SHARE = 0.1;

const NEXT_TO = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** What the cells say of a sheet's place, from SHEET_MAP's `floats` (the mean light, the mean of its square, the mean red and blue, linear, rows from
 *  the top): { rough, bare, light, tall, gw, gh }, `bare` 1 for a cell a sheet may hang on, `light` its mean light, and `ground` the mean lightness of the
 *  picture's lower half. */
export function bareCells(floats, gw, gh) {
  const n = gw * gh;
  const mean = Float64Array.from({ length: n }, (_, i) => floats[4 * i]);
  let ground = 0;
  const from = gh >> 1;
  for (let i = from * gw; i < n; i++) ground += Math.cbrt(mean[i]);
  ground = Math.max(ground / ((gh - from) * gw), 1e-3);
  const around = (i) => NEXT_TO.map(([dx, dy]) => [(i % gw) + dx, Math.floor(i / gw) + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < gw && y < gh).map(([x, y]) => y * gw + x);
  const rough = mean.map((m, i) => {
    const near = around(i);
    const step = near.reduce((sum, j) => sum + Math.abs(mean[j] - m), 0) / Math.max(near.length, 1);
    return (Math.sqrt(Math.max(floats[4 * i + 1] - m * m, 0)) + step) / (m + 0.02);
  });
  const blue = (i) => {
    const [r, b] = [floats[4 * i + 2], floats[4 * i + 3]];
    const g = (mean[i] - 0.2126 * r - 0.0722 * b) / 0.7152;
    return (b - r) / (r + g + b + 1e-6) > BLUE && Math.cbrt(mean[i]) > BLUE_LIGHT * ground;
  };
  // The even surfaces, each the cells that join: the whole of one is sky where enough of it is blue.
  const bare = new Uint8Array(n);
  const met = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (met[i] || rough[i] > MOST_BARE) continue;
    const surface = [i];
    met[i] = 1;
    for (let k = 0; k < surface.length; k++) for (const j of around(surface[k])) {
      if (met[j] || rough[j] > MOST_BARE) continue;
      met[j] = 1;
      surface.push(j);
    }
    const reaches = surface.some( // a wall goes on past the picture
      (j) => j < gw || j % gw === 0 || j % gw === gw - 1);
    if (reaches && surface.filter(blue).length < BLUE_SHARE * surface.length) for (const j of surface) bare[j] = 1;
  }
  return { rough, bare, light: mean, ground, gw, gh };
}

/** How unevenly the light changes over cells [x0, x1) by [y0, y1), across and down (MOST_FOLD). */
function foldOf({ light, gw }, x0, y0, x1, y1) {
  const rows = new Float64Array(y1 - y0);
  const columns = new Float64Array(x1 - x0);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    rows[y - y0] += light[y * gw + x] / (x1 - x0);
    columns[x - x0] += light[y * gw + x] / (y1 - y0);
  }
  let most = 0;
  for (const line of [rows, columns]) {
    const step = (i) => (line[i + 2] - line[i]) / ((line[i] + line[i + 2]) / 2 + 0.01);
    for (let i = 0; i + 4 < line.length; i++) most = Math.max(most, Math.abs(step(i + 2) - step(i)));
  }
  return most;
}

/** Where sheet `item` of `seed` hangs, in pixels: { x0, y0, x1, y1, lean, rough }, `rough` its roughest cell, its margin's included, on the cells
 *  `map` (`bareCells`) of a frame of `width` by `height`, clear of the rectangles of `taken` (pixels); or null where no bare wall holds it. */
export function barePlace(seed, item, map, width, height, taken = []) {
  const { rough, bare, light, ground, gw, gh } = map;
  const [across, down] = [width / gw, height / gh]; // a cell, pixels
  const sizes = [];
  for (let t = SHEET_LOW + (SHEET_HIGH - SHEET_LOW) * unit(seed, item, 2, 4); t > SHEET_LOW; t -= 0.03) sizes.push(t);
  sizes.push(SHEET_LOW);
  for (const tall of sizes) {
    const h = Math.max(1, Math.round(tall * gh));
    const w = Math.max(1, Math.round((SHEET_WIDE * tall * height) / across));
    let best = null;
    for (let y = 1; y + h + 1 <= gh && y + h <= LOWEST * gh; y++) {
      for (let x = 1; x + w + 1 <= gw; x++) {
        const rect = { x0: (x - 1) * across, y0: (y - 1) * down, x1: (x + w + 1) * across, y1: (y + h + 1) * down };
        if (taken.some((t) => overlaps(rect, t))) continue;
        let most = 0;
        let sum = 0;
        for (let cy = y - 1; cy < y + h + 1 && most < Infinity; cy++) for (let cx = x - 1; cx < x + w + 1; cx++) {
          const i = cy * gw + cx;
          if (!bare[i]) {
            most = Infinity;
            break;
          }
          most = Math.max(most, rough[i]);
          sum += light[i];
        }
        if (most === Infinity) continue;
        // The evenest place, with a little of the hash so that the seed moves it.
        const even = most + 0.06 * unit(seed, item * 1000 + x, y, 3);
        if (best && even >= best.cost) continue;
        const lit = Math.cbrt(sum / ((w + 2) * (h + 2))) / ground;
        if (lit < DARKEST || lit > LIGHTEST) continue;
        const fold = foldOf(map, x - 1, y - 1, x + w + 1, y + h + 1);
        const cost = even + fold;
        if (fold > MOST_FOLD || (best && cost >= best.cost)) continue;
        best = { cost, rough: most, x0: x * across, y0: y * down, x1: (x + w) * across, y1: (y + h) * down, lean: 0.6 + 0.4 * unit(seed, item, 1, 6) };
      }
    }
    if (best) return best;
  }
  return null;
}

// --- the projective map ---------------------------------------------------------------------------------------------

/** The map from the unit square (s right, t down) to a quadrilateral [top left, top right, bottom right, bottom left],
 *  as the rows of a 3 by 3 matrix: x = (a s + b t + c) / (g s + h t + 1), y likewise. */
export function squareToQuad(q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  let g = 0, h = 0;
  if (Math.abs(dx3) > 1e-9 || Math.abs(dy3) > 1e-9) {
    const den = dx1 * dy2 - dx2 * dy1;
    g = (dx3 * dy2 - dx2 * dy3) / den;
    h = (dx1 * dy3 - dx3 * dy1) / den;
  }
  return [
    [x1 - x0 + g * x1, x3 - x0 + h * x3, x0],
    [y1 - y0 + g * y1, y3 - y0 + h * y3, y0],
    [g, h, 1],
  ];
}

/** The inverse of a 3 by 3 matrix given as rows. */
export function invert3(m) {
  const [[a, b, c], [d, e, f], [g, h, i]] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  return [
    [A / det, -(b * i - c * h) / det, (b * f - c * e) / det],
    [B / det, (a * i - c * g) / det, -(a * f - c * d) / det],
    [C / det, -(a * h - b * g) / det, (a * e - b * d) / det],
  ];
}

/** A quadrilateral turned by `turn` (radians, clockwise on the screen) about the middle of `rect` (FX-75); the very
 *  quadrilateral where the turn is 0 or not given. */
export function turnedQuad(quad, rect, turn) {
  if (!turn) return quad;
  const cx = (rect.x0 + rect.x1) / 2;
  const cy = (rect.y0 + rect.y1) / 2;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  return quad.map(([x, y]) => [cx + c * (x - cx) - s * (y - cy), cy + s * (x - cx) + c * (y - cy)]);
}

/** The box round a drawn place (FX-75): the place itself where it is not turned, else the bounding box of its leaning
 *  quadrilateral (lean `k`) turned by its `turn`. */
export function boxOfPlace(rect, k, width) {
  if (!rect.turn) return rect;
  const quad = turnedQuad(leaningQuad(rect, k, width), rect, rect.turn);
  const xs = quad.map((p) => p[0]);
  const ys = quad.map((p) => p[1]);
  return { ...rect, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

/** The quadrilateral of a rectangle leaning by `k` (0 to MAX_LEAN): its side nearer the frame's middle is shorter by
 *  `k` of its height, about the rectangle's middle row. */
export function leaningQuad(rect, k, width) {
  const { x0, y0, x1, y1 } = rect;
  const mid = (y0 + y1) / 2;
  const half = (y1 - y0) / 2;
  const short = half * (1 - k);
  const farRight = (x0 + x1) / 2 < width / 2;
  const left = farRight ? half : short;
  const right = farRight ? short : half;
  return [[x0, mid - left], [x1, mid - right], [x1, mid + right], [x0, mid + left]];
}

// --- the shaders ----------------------------------------------------------------------------------------------------

// The frame's linear luminance averaged over cells of uCell pixels, and the mean of its square (the part of a cell
// outside the frame left out). Row 0 is the top of the picture, as the input's is.
const WALL_MAP = `
uniform sampler2D uImage;
uniform int uCell;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 size = textureSize(uImage, 0);
  ivec2 corner = ivec2(gl_FragCoord.xy) * uCell;
  float sum = 0.0;
  float squares = 0.0;
  float count = 0.0;
  for (int y = 0; y < uCell; y++) {
    for (int x = 0; x < uCell; x++) {
      ivec2 at = corner + ivec2(x, y);
      if (at.x < size.x && at.y < size.y) {
        float l = dot(srgbToLinear(texelFetch(uImage, at, 0).rgb), LUMINANCE);
        sum += l;
        squares += l * l;
        count += 1.0;
      }
    }
  }
  count = max(count, 1.0);
  outColour = vec4(sum / count, squares / count, 0.0, 1.0);
}`;

// The cells of a sheet's place: the mean light, the mean of its square, and the mean red and blue, linear. Row 0 is the top. A cell is read
// as FINE by FINE equal parts, each the mean of what it covers of the pixels, so that the same picture gives the same cells at any size.
const SHEET_MAP = `
uniform sampler2D uImage;
uniform ivec2 uCells;
out vec4 outColour;
${COLOUR_GLSL}
const int FINE = 8;
void main() {
  ivec2 size = textureSize(uImage, 0);
  vec2 part = vec2(size) / (vec2(uCells) * float(FINE)), corner = floor(gl_FragCoord.xy) * float(FINE) * part;
  vec4 sum = vec4(0.0);
  for (int y = 0; y < FINE; y++) for (int x = 0; x < FINE; x++) {
    vec2 from = corner + vec2(x, y) * part, to = from + part;
    ivec2 first = ivec2(floor(from)), last = min(ivec2(ceil(to)), size);
    vec4 light = vec4(0.0);
    for (int v = first.y; v < last.y; v++) for (int u = first.x; u < last.x; u++) {
      vec2 share = max(min(to, vec2(u + 1, v + 1)) - max(from, vec2(u, v)), 0.0);
      light += share.x * share.y * vec4(srgbToLinear(texelFetch(uImage, ivec2(u, v), 0).rgb), 1.0);
    }
    vec3 c = light.rgb / max(light.a, 1e-6);
    float l = dot(c, LUMINANCE);
    sum += vec4(l, l * l, c.r, c.b);
  }
  outColour = sum / float(FINE * FINE);
}`;

// The picture small, as it is (sRGB): the light a sheet hangs in, read between its texels.
const SHEET_LIGHT = `
uniform sampler2D uImage;
uniform int uCell;
out vec4 outColour;
void main() {
  ivec2 last = textureSize(uImage, 0) - 1, corner = ivec2(gl_FragCoord.xy) * uCell;
  vec3 sum = vec3(0.0);
  for (int y = 0; y < uCell; y++) for (int x = 0; x < uCell; x++) sum += texelFetch(uImage, min(corner + ivec2(x, y), last), 0).rgb;
  outColour = vec4(sum / float(uCell * uCell), 1.0);
}`;

// One sheet over the picture, in sRGB as the dream draws its own. q is the place on the sheet, 0 to 1 across and down.
const SHEET = `
uniform sampler2D uImage;
uniform sampler2D uLight;
uniform int uCell;
uniform vec3 uInv0;
uniform vec3 uInv1;
uniform vec3 uInv2;
uniform vec2 uMiddle;         // the sheet's middle, pixels
uniform vec2 uSheet;          // its width and height, pixels
uniform int uWriting;         // what it says
uniform bool uDays;           // a grid of days, and not writing
uniform float uThere;         // how much of it is there, 1 but on the way down
out vec4 outColour;
${HASH_GLSL}
const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);
${MARKS_GLSL}

// A grid of days: a heading as the writing has, lines between seven columns and five or six rows, and in most of its squares a small mark.
float days(vec2 q, float soft) {
  if (q.y < 0.205) return writing(q, soft);
  vec2 g = (q - vec2(0.08, 0.24)) / vec2(0.84, 0.69) * vec2(7.0, 6.0);
  vec2 size = vec2(0.84 / 7.0, 0.69 / 6.0) * uSheet;
  vec2 off = min(abs(g - floor(g + 0.5)) * size, 1e3);
  bool within = g.x > -0.5 / size.x && g.y > -0.5 / size.y && g.x < 7.0 + 0.5 / size.x && g.y < 6.0 + 0.5 / size.y;
  if (!within) return 0.0;
  float line = 0.55 * (1.0 - smoothstep(0.0, 1.0, min(off.x, off.y) - 0.0016 * uSheet.y));
  ivec2 at = clamp(ivec2(floor(g)), ivec2(0), ivec2(6, 5));
  int first = int(grainHash(0, 0, 5, uWriting, 91) % 6u), day = at.y * 7 + at.x - first;
  if (day < 0 || day > 30) return line;
  vec2 p = (fract(g) * size / size.x - vec2(0.2)) / vec2(0.24, 0.34);
  float d = 9.0;
  uint h = grainHash(at.x, at.y, 6, uWriting, 91);
  for (int k = 0; k < 3; k++) {
    uint m = h >> (4 + 6 * k);
    vec2 a = vec2(float(m & 1u), 0.5 * float((m >> 1) % 3u)), b = vec2(float((m >> 3) & 1u), 0.5 * float((m >> 4) % 3u));
    d = min(d, stroke(p, a, b));
  }
  return max(line, 1.0 - smoothstep(0.08, 0.1 + soft, d));
}

void main() {
  vec3 before = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, c = before;
  vec3 v = vec3(dot(uInv0, vec3(gl_FragCoord.xy, 1.0)), dot(uInv1, vec3(gl_FragCoord.xy, 1.0)), dot(uInv2, vec3(gl_FragCoord.xy, 1.0)));
  vec2 q = v.xy / v.z, px = 1.0 / uSheet;
  if (v.z > 0.0 && q.x > -0.1 && q.y > -0.1 && q.x < 1.15 && q.y < 1.15) {
${SHEET_EDGE_GLSL}
    if (inside > 0.0) {
      vec2 small = float(uCell) * vec2(textureSize(uLight, 0));
      vec3 light = 0.5 * texture(uLight, gl_FragCoord.xy / small).rgb + 0.5 * texture(uLight, uMiddle / small).rgb;
${SHEET_PAPER_GLSL}
      float soft = clamp(1.3 * 21.0 / 0.8 / uSheet.x, 0.06, 0.4);
      paper *= 1.0 - 0.52 * (uDays ? days(q, soft) : writing(q, soft));
      c = mix(c, paper, inside);
    }
  }
  if (uThere < 1.0) c = mix(before, c, uThere);
  outColour = vec4(c, 1.0);
}`;

// One panel, the drawing or the row of frames, over the input. uMode 0 is a page, 1 the line drawing, 2 the frames.
// (s, t) is the place on the item, from 0 to 1 across and down; P = (s * aspect, t) is in heights of the item.
const FRAGMENT = `
uniform sampler2D uImage;
uniform vec3 uInv0;
uniform vec3 uInv1;
uniform vec3 uInv2;
uniform float uAspect;
uniform float uAlpha;
uniform float uEdge;
uniform int uMode;
uniform int uSeed;
uniform int uItem;
uniform int uEpoch;
uniform float uFade;
uniform float uScroll;
uniform float uSeconds;
uniform float uPaper;
uniform vec2 uSize;
uniform int uWall;
uniform float uGround;
uniform int uCover;
out vec4 outColour;
${COLOUR_GLSL}
${HASH_GLSL}
const float PI = 3.14159265358979;

float h(int a, int b, int c, int k) {
  return float(grainHash(a, b, c + 7919 * uItem, uSeed, k + ${STREAM})) / 4294967296.0;
}

float seg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float f = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-9), 0.0, 1.0);
  return length(pa - ba * f);
}
float ring(vec2 p, vec2 c, float r) { return abs(length(p - c) - r); }
float spot(vec2 p, vec2 c, float r) { return max(length(p - c) - r, 0.0); }
float ellipse(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  float l = length(q);
  return abs(l - 1.0) * min(r.x, r.y);
}

// A stroke's cover at distance d (item heights) for a half-width w, with pp item heights to a pixel.
float cover(float d, float w, float pp) {
  w = max(w, 0.5 * pp);
  return 1.0 - smoothstep(w - 0.5 * pp, w + 0.5 * pp, d);
}

// The made-up marks, in units of the mark's height: x from 0 to 0.75, y up from the baseline (0) to 1, the body to 0.6.
// None is a letter or a digit of the Latin, Greek or Cyrillic scripts (checked by eye at a large size).
const int MARKS = 10;
float markDist(int id, vec2 q) {
  float d = 1e3;
  if (id == 0) { // a small ring over a wave
    d = ring(q, vec2(0.375, 0.5), 0.13);
    d = min(d, min(min(seg(q, vec2(0.0, 0.1), vec2(0.19, 0.24)), seg(q, vec2(0.19, 0.24), vec2(0.38, 0.1))), min(seg(q, vec2(0.38, 0.1), vec2(0.56, -0.04)), seg(q, vec2(0.56, -0.04), vec2(0.75, 0.1)))));
  } else if (id == 1) { // a V over a bar
    d = min(min(seg(q, vec2(0.05, 0.6), vec2(0.375, 0.18)), seg(q, vec2(0.375, 0.18), vec2(0.7, 0.6))), seg(q, vec2(0.08, 0.0), vec2(0.67, 0.0)));
  } else if (id == 2) { // a wave with a dot above
    d = min(min(seg(q, vec2(0.0, 0.25), vec2(0.19, 0.42)), seg(q, vec2(0.19, 0.42), vec2(0.38, 0.25))), min(seg(q, vec2(0.38, 0.25), vec2(0.56, 0.08)), seg(q, vec2(0.56, 0.08), vec2(0.75, 0.25))));
    d = min(d, spot(q, vec2(0.38, 0.72), 0.05));
  } else if (id == 3) { // a chevron with a bar through its point
    d = min(min(seg(q, vec2(0.1, 0.58), vec2(0.68, 0.3)), seg(q, vec2(0.68, 0.3), vec2(0.1, 0.02))), seg(q, vec2(0.0, 0.3), vec2(0.45, 0.3)));
  } else if (id == 4) { // a ring with a bar off its top to the left
    d = min(ring(q, vec2(0.45, 0.25), 0.2), seg(q, vec2(0.0, 0.47), vec2(0.42, 0.47)));
  } else if (id == 5) { // a ring on top of a short stem
    d = min(ring(q, vec2(0.37, 0.8), 0.14), seg(q, vec2(0.37, 0.0), vec2(0.37, 0.66)));
    d = min(d, seg(q, vec2(0.15, 0.0), vec2(0.6, 0.0)));
  } else if (id == 6) { // a cross with a small ring over it
    d = min(min(seg(q, vec2(0.1, 0.0), vec2(0.65, 0.5)), seg(q, vec2(0.65, 0.0), vec2(0.1, 0.5))), ring(q, vec2(0.375, 0.78), 0.11));
  } else if (id == 7) { // an arch with a dot under it
    float a = q.y >= 0.1 ? ring(q, vec2(0.375, 0.1), 0.33) : min(length(q - vec2(0.045, 0.1)), length(q - vec2(0.705, 0.1)));
    d = min(a, spot(q, vec2(0.375, 0.2), 0.06));
  } else if (id == 8) { // two slants crossed by a bar
    d = min(min(seg(q, vec2(0.05, 0.0), vec2(0.3, 0.6)), seg(q, vec2(0.4, 0.0), vec2(0.65, 0.6))), seg(q, vec2(0.0, 0.3), vec2(0.75, 0.3)));
  } else { // a wave over a bar
    d = min(min(seg(q, vec2(0.0, 0.35), vec2(0.19, 0.52)), seg(q, vec2(0.19, 0.52), vec2(0.38, 0.35))), min(seg(q, vec2(0.38, 0.35), vec2(0.56, 0.18)), seg(q, vec2(0.56, 0.18), vec2(0.75, 0.35))));
    d = min(d, seg(q, vec2(0.05, 0.0), vec2(0.7, 0.0)));
  }
  return d;
}

// Rows of writing with no words, in the box [x0, x1] by [y0, y1] of the item, scrolled by \`scroll\` item heights.
float writing(vec2 P, int e, float x0, float x1, float y0, float y1, float scroll, int cols, float rows, float pp) {
  if (P.x < x0 || P.x > x1 || P.y < y0 || P.y > y1) return 0.0;
  float rp = 1.0 / rows;
  float gutter = 0.05;
  float inner = x1 - x0;
  float colW = cols == 2 ? (inner - gutter) * 0.5 : inner;
  float x = P.x - x0;
  int col = 0;
  if (cols == 2) {
    if (x > colW + gutter) { x -= colW + gutter; col = 1; }
    else if (x > colW) return 0.0;
  }
  float y = P.y - y0 + scroll;
  float rowf = floor(y / rp);
  int row = int(mod(rowf, 4096.0));
  float yin = y - rowf * rp;
  float kind = h(e, col, row, 1);
  float markH = 0.42 * rp;
  float weight = 0.075;
  float len = colW * (0.85 + 0.15 * h(e, col, row, 2));
  float indent = 0.0;
  if (kind < 0.08) { // a heading
    markH = 0.62 * rp;
    weight = 0.1;
    len = colW * (0.3 + 0.35 * h(e, col, row, 2));
  } else if (kind < 0.17) {
    return 0.0; // a blank row between paragraphs
  } else if (kind < 0.33) { // a line of a list, with a bullet
    indent = 0.9 * markH + 0.01;
    len = colW * (0.35 + 0.5 * h(e, col, row, 2));
  } else if (kind < 0.45) { // the end of a paragraph
    len = colW * (0.2 + 0.5 * h(e, col, row, 2));
  }
  float base = 0.74 * rp;
  float ink = 0.0;
  if (indent > 0.0) ink = cover(spot(vec2(x, yin), vec2(0.35 * markH, base - 0.3 * markH), 0.1 * markH), 0.0, pp);
  float xr = x - indent;
  if (xr < 0.0 || xr > len) return ink;
  float adv = 0.92 * markH;
  float space = 0.75 * markH;
  float cursor = 0.0;
  for (int w = 0; w < 40; w++) {
    int n = 2 + int(8.0 * h(e, row * 4 + col, w, 3));
    float wl = float(n) * adv;
    if (cursor + wl > len) break;
    if (xr < cursor) break;
    if (xr < cursor + wl) {
      int i = int((xr - cursor) / adv);
      int id = int(float(MARKS) * h(e, row * 4 + col, w * 16 + i, 4));
      vec2 q = vec2((xr - cursor - float(i) * adv) / markH, (base - yin) / markH);
      ink = max(ink, cover(markDist(id, q) * markH, 0.5 * weight * markH, pp));
      break;
    }
    cursor += wl + space;
  }
  return ink;
}

// Value noise from the hash, smooth between whole numbers.
float noise(vec2 p, int k) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  ivec2 c = ivec2(i);
  float a = h(c.x, c.y, 11, k);
  float b = h(c.x + 1, c.y, 11, k);
  float cc = h(c.x, c.y + 1, 11, k);
  float d = h(c.x + 1, c.y + 1, 11, k);
  return mix(mix(a, b, f.x), mix(cc, d, f.x), f.y);
}
float cloud(vec2 p, int k) {
  return 0.5 * noise(p, k) + 0.3 * noise(2.03 * p + 5.1, k + 1) + 0.2 * noise(4.1 * p + 9.7, k + 2);
}

// A diagram: a grid, or boxes joined by lines, in the box [x0, x1] by [y0, y1].
float diagram(vec2 P, int e, float x0, float x1, float y0, float y1, float pp) {
  float lw = 0.0025;
  float form = h(e, 0, 0, 20);
  float ink = 0.0;
  if (form < 0.2 || (form >= 0.4 && form < 0.7)) { // below 0.4 was the circle; the other pages stay as they were
    float nx = 3.0 + floor(5.0 * h(e, 0, 1, 22));
    float ny = 5.0 + floor(6.0 * h(e, 0, 2, 22));
    vec2 q = (P - vec2(x0, y0)) / vec2(x1 - x0, y1 - y0);
    vec2 cellAt = floor(q * vec2(nx, ny));
    vec2 f = q * vec2(nx, ny) - cellAt;
    vec2 size = vec2(x1 - x0, y1 - y0) / vec2(nx, ny);
    float d = min(min(f.x, 1.0 - f.x) * size.x, min(f.y, 1.0 - f.y) * size.y);
    ink = 0.7 * cover(d, lw, pp);
    // A table: the top row a band of tone, and most cells a short line of marks.
    if (cellAt.y < 0.5) { if (uWall == 1) ink = max(ink, 0.25); }
    else if (h(int(cellAt.x), int(cellAt.y), e, 23) < 0.7) {
      vec2 c0 = vec2(x0, y0) + cellAt * size;
      ink = max(ink, writing(P, e + int(cellAt.x) * 31 + int(cellAt.y) * 7, c0.x + 0.15 * size.y, c0.x + size.x - 0.1 * size.y, c0.y + 0.1 * size.y, c0.y + 0.9 * size.y, 0.0, 1, 2.6 / size.y, pp));
    }
  } else {
    float d = 1e3;
    float inside = 0.0;
    vec2 prev = vec2(-1.0);
    for (int j = 0; j < 9; j++) {
      if (h(e, j, 0, 24) > 0.65) continue;
      vec2 c = vec2(x0 + (x1 - x0) * (float(j % 3) + 0.5) / 3.0, y0 + (y1 - y0) * (float(j / 3) + 0.5) / 3.0);
      c += vec2(0.06 * (h(e, j, 1, 24) - 0.5), 0.04 * (h(e, j, 2, 24) - 0.5));
      vec2 half_ = vec2(0.32 * (x1 - x0) / 3.0, 0.22 * (y1 - y0) / 3.0);
      vec2 a = abs(P - c) - half_;
      float box = abs(max(a.x, a.y));
      if (a.x < 0.0 && a.y < 0.0) inside = 1.0;
      d = min(d, box);
      if (prev.x >= 0.0) d = min(d, seg(P, prev, c) + inside * 1e3);
      prev = c;
    }
    ink = cover(d, lw, pp);
  }
  return ink;
}

// A curve through three points (a quadratic Bezier), as the nearest of 8 straight pieces.
float curve(vec2 p, vec2 a, vec2 b, vec2 c) {
  float d = 1e3;
  vec2 prev = a;
  for (int i = 1; i <= 8; i++) {
    float t = float(i) / 8.0;
    vec2 q = mix(mix(a, b, t), mix(b, c, t), t);
    d = min(d, seg(p, prev, q));
    prev = q;
  }
  return d;
}

// The strokes of the drawing at p, about a centre line x = cx: the head's outline narrowing to the chin, the ears, a
// few strokes of hair, brows, almond eyes, a nose with a nostril's curve, the lips, the neck and the shoulders. A face of
// nobody in particular, drawn loosely; the hash moves its proportions a little.
float face(vec2 p, float cx) {
  float top = 0.06;
  float chin = 0.6 + 0.03 * h(0, 0, 1, 30);
  float wide = 0.15 + 0.025 * h(0, 0, 2, 30);
  float eyeY = top + 0.47 * (chin - top);
  // The outline: the crown, the temples and cheeks, the jaw and the chin, each side.
  float d = 1e3;
  for (int side = 0; side < 2; side++) {
    float s = side == 0 ? -1.0 : 1.0;
    d = min(d, curve(p, vec2(cx, top), vec2(cx + s * wide * 1.05, top + 0.01), vec2(cx + s * wide, eyeY - 0.04)));
    d = min(d, curve(p, vec2(cx + s * wide, eyeY - 0.04), vec2(cx + s * wide * 1.02, eyeY + 0.1), vec2(cx + s * wide * 0.72, chin - 0.07)));
    d = min(d, curve(p, vec2(cx + s * wide * 0.72, chin - 0.07), vec2(cx + s * wide * 0.4, chin), vec2(cx, chin)));
    // The ear.
    d = min(d, curve(p, vec2(cx + s * wide, eyeY - 0.015), vec2(cx + s * (wide + 0.04), eyeY + 0.02), vec2(cx + s * wide * 0.98, eyeY + 0.09)));
    // The brow, the eye (an upper lid, a lower lid, a pupil) and a crease under it.
    float ex = cx + s * 0.065;
    d = min(d, curve(p, vec2(ex - s * 0.04, eyeY - 0.035), vec2(ex, eyeY - 0.055), vec2(ex + s * 0.045, eyeY - 0.03)));
    d = min(d, curve(p, vec2(ex - 0.035, eyeY), vec2(ex, eyeY - 0.022), vec2(ex + 0.035, eyeY)));
    d = min(d, curve(p, vec2(ex - 0.035, eyeY), vec2(ex, eyeY + 0.016), vec2(ex + 0.035, eyeY)));
    d = min(d, ring(p, vec2(ex + 0.004, eyeY - 0.003), 0.009));
    // The neck and the shoulder.
    d = min(d, curve(p, vec2(cx + s * wide * 0.55, chin - 0.05), vec2(cx + s * wide * 0.55, chin + 0.07), vec2(cx + s * wide * 0.62, chin + 0.12)));
    d = min(d, curve(p, vec2(cx + s * wide * 0.62, chin + 0.12), vec2(cx + s * wide * 1.9, chin + 0.15), vec2(cx + s * wide * 2.5, 0.99)));
  }
  // The hair: a few strokes over the crown.
  for (int i = 0; i < 7; i++) {
    float f = (float(i) - 3.0) / 3.0;
    float y = top + 0.012 + 0.06 * f * f;
    d = min(d, curve(p, vec2(cx + f * wide * 0.85, y), vec2(cx + f * wide * 0.95 + 0.03, y - 0.02), vec2(cx + f * wide * 1.02 + 0.05, y + 0.03 + 0.04 * f * f)));
  }
  // The nose, its nostril, and the lips.
  float noseY = eyeY + 0.12;
  d = min(d, curve(p, vec2(cx + 0.008, eyeY + 0.01), vec2(cx + 0.012, noseY - 0.04), vec2(cx + 0.022, noseY)));
  d = min(d, curve(p, vec2(cx + 0.022, noseY), vec2(cx, noseY + 0.018), vec2(cx - 0.02, noseY + 0.004)));
  float mouthY = noseY + 0.065;
  d = min(d, curve(p, vec2(cx - 0.05, mouthY), vec2(cx, mouthY - 0.012), vec2(cx + 0.05, mouthY)));
  d = min(d, curve(p, vec2(cx - 0.03, mouthY + 0.018), vec2(cx, mouthY + 0.03), vec2(cx + 0.03, mouthY + 0.018)));
  return d;
}

// The line drawing: the face drawn twice, loosely, the second pass fainter, in strokes whose chalk is uneven.
float drawing(vec2 P, float aspect, float pp) {
  float cx = 0.5 * aspect;
  vec2 p1 = P + 0.008 * (vec2(noise(P * 6.0, 40), noise(P * 6.0 + 3.3, 41)) - 0.5);
  vec2 p2 = P + 0.018 * (vec2(noise(P * 4.0 + 7.0, 42), noise(P * 4.0 + 9.0, 43)) - 0.5) + vec2(0.004, 0.003);
  float chalk = smoothstep(0.15, 0.75, noise(P * 60.0, 44)) * (0.6 + 0.4 * noise(P * 9.0, 45));
  float first = cover(face(p1, cx), 0.0032, pp);
  float second = cover(face(p2, cx), 0.002, pp);
  return chalk * max(first, 0.55 * second);
}

// One wire cart, of height 1, from x = 0 to 1.3. P is in heights of the cart, y down from its top.
float cart(vec2 p) {
  // The basket: a front face wider at the top, and a back face up and to the right of it.
  vec2 a = vec2(0.0, 0.12), b = vec2(1.0, 0.12), c = vec2(0.88, 0.6), d0 = vec2(0.12, 0.6);
  vec2 o = vec2(0.26, -0.1);
  float d = min(min(seg(p, a, b), seg(p, b, c)), min(seg(p, c, d0), seg(p, d0, a)));
  d = min(d, min(min(seg(p, a + o, b + o), seg(p, b + o, c + o)), seg(p, a, a + o)));
  d = min(d, min(seg(p, b, b + o), seg(p, c, c + o)));
  // The mesh on the front face.
  for (int i = 1; i < 7; i++) {
    float f = float(i) / 7.0;
    d = min(d, seg(p, mix(a, b, f), mix(d0, c, f)));
  }
  d = min(d, seg(p, mix(a, d0, 0.5), mix(b, c, 0.5)));
  // The handle, the frame under the basket and the wheels.
  d = min(d, seg(p, b + o, b + o + vec2(0.12, -0.04)));
  d = min(d, min(seg(p, d0, vec2(0.14, 0.9)), seg(p, c, vec2(0.92, 0.9))));
  d = min(d, seg(p, vec2(0.1, 0.9), vec2(1.0, 0.9)));
  d = min(d, min(ring(p, vec2(0.16, 0.95), 0.045), ring(p, vec2(0.9, 0.95), 0.045)));
  return d;
}

float frames(vec2 P, float aspect, float pp) {
  float pitch = 1.55;
  float x = P.x - 0.05;
  float k = floor(x / pitch);
  if (k < 0.0 || (k + 1.0) * pitch > aspect + 0.01) return 0.0;
  vec2 p = vec2(x - k * pitch, P.y);
  return cover(cart(p), 0.006, pp);
}

void main() {
  vec3 texel = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb;
  vec3 v = mat3(uInv0.x, uInv1.x, uInv2.x, uInv0.y, uInv1.y, uInv2.y, uInv0.z, uInv1.z, uInv2.z) * vec3(gl_FragCoord.xy, 1.0);
  vec2 st = v.xy / v.z;
  vec2 P = vec2(st.x * uAspect, st.y);
  // Item heights to a pixel, and pixels to the item's nearest edge (worked out before any branch, as derivatives need).
  float pp = max(length(vec2(dFdx(P.y), dFdy(P.y))), length(vec2(dFdx(P.x), dFdy(P.x))));
  vec2 perPixel = vec2(length(vec2(dFdx(st.x), dFdy(st.x))), length(vec2(dFdx(st.y), dFdy(st.y))));
  if (v.z <= 0.0 || st.x < 0.0 || st.x > 1.0 || st.y < 0.0 || st.y > 1.0) {
    outColour = uCover == 1 ? vec4(0.0, 0.0, 0.0, 1.0) : vec4(texel, 1.0);
    return;
  }
  float toEdge = min(min(st.x, 1.0 - st.x) / max(perPixel.x, 1e-9), min(st.y, 1.0 - st.y) / max(perPixel.y, 1e-9));
  float edge = smoothstep(0.0, uEdge, toEdge);

  vec3 colour;
  float share;
  // A page with no wall (FX-71): each of the two pages of a cross-fade is its ink and the cover of its marks.
  vec3 inks[2];
  float covers[2];
  if (uMode == 1) {
    colour = vec3(0.55, 0.53, 0.5) * clamp(8.0 * uPaper, 0.25, 1.0);
    share = uAlpha * drawing(P, uAspect, pp);
  } else if (uMode == 2) {
    colour = vec3(0.5, 0.52, 0.55) * clamp(8.0 * uPaper, 0.25, 1.0);
    share = uAlpha * frames(P, uAspect, pp);
  } else {
    vec3 pages[2];
    for (int j = 0; j < 2; j++) {
      int e = uEpoch + j;
      // The paper: pale with dark marks, or now and then dark with pale ones; a muted tint.
      bool dark = h(e, 0, 0, 10) < 0.25;
      float tint = h(e, 0, 1, 10);
      vec3 hue = tint < 0.3 ? vec3(1.0, 0.9, 0.75) : tint < 0.55 ? vec3(0.82, 0.9, 1.0) : tint < 0.75 ? vec3(0.9, 1.0, 0.88) : vec3(1.0);
      vec3 paper = (dark ? 0.12 : 1.0) * uPaper * hue;
      vec3 ink = dark ? uPaper * 1.6 * hue : uPaper * 0.08 * hue;
      // With no wall the ink is chosen by the ground, not by the page's kind: dark where the place's mean linear light is
      // DARK_GROUND or more, pale under it (FX-71, guessed).
      if (uWall == 0) ink = uGround >= ${DARK_GROUND.toFixed(4)} ? uPaper * 0.08 * hue : uPaper * 1.6 * hue;
      float kind = h(e, 0, 2, 10);
      int cols = h(e, 0, 3, 10) < 0.45 && uAspect > 0.62 ? 2 : 1;
      float rows = ${ROWS_LOW}.0 + floor(${ROWS_SPAN}.0 * h(e, 0, 4, 10));
      float m = 0.06;
      vec3 page = paper;
      float marks = 0.0;
      if (kind < 0.65) {
        marks = writing(P, e, m, uAspect - m, m, 1.0 - m, uScroll, cols, rows, pp);
        page = mix(paper, ink, marks);
      } else if (kind < 0.87) {
        float top = writing(P, e, m, uAspect - m, m, 0.2, 0.0, 1, 11.0, pp);
        marks = max(top, diagram(P, e, m + 0.02, uAspect - m - 0.02, 0.24, 1.0 - m, pp));
        page = mix(paper, ink, marks);
      } else if (uWall == 0) {
        // A plate with no wall is its line of writing alone: no cloud and no border.
        marks = writing(P, e, m, uAspect - m, 0.82, 1.0 - m, 0.0, 1, 18.0, pp);
      } else {
        vec2 lo = vec2(m, m);
        vec2 hi = vec2(uAspect - m, 0.8);
        vec2 a = max(lo - P, P - hi);
        float border = abs(max(a.x, a.y));
        vec3 c1 = uPaper * (0.6 + 1.4 * vec3(h(e, 1, 0, 11), h(e, 1, 1, 11), h(e, 1, 2, 11)));
        vec3 c2 = uPaper * (0.05 + 0.5 * vec3(h(e, 2, 0, 11), h(e, 2, 1, 11), h(e, 2, 2, 11)));
        float n = cloud(P * 3.0 + vec2(0.02 * uSeconds, 0.013 * uSeconds) + float(e % 97), e % 31);
        if (a.x < 0.0 && a.y < 0.0) page = mix(c2, c1, smoothstep(0.3, 0.7, n));
        marks = max(cover(border, 0.004, pp), writing(P, e, m, uAspect - m, 0.82, 1.0 - m, 0.0, 1, 18.0, pp));
        page = mix(page, ink, marks);
      }
      pages[j] = page;
      inks[j] = ink;
      covers[j] = marks;
    }
    // A test's switch (\`testing.cover\`): the marks' cover in place of the picture, for a mask that nothing else moves.
    if (uCover == 1) {
      outColour = vec4(vec3(mix(covers[0], covers[1], uFade)), 1.0);
      return;
    }
    colour = mix(pages[0], pages[1], uFade);
    share = uAlpha;
  }
  // A page with no wall (FX-71, round 2): with no paper the scene shows between the marks, so the marks are mixed by
  // twice the share, up to 0.95 (guessed).
  if (uMode == 0 && uWall == 0) share = min(2.0 * share, 0.95);
  share *= edge;
  vec3 scene = srgbToLinear(texel);
  // Light thrown on a wall takes the wall's fine grain: the projection is times the scene's light over its local mean
  // (16 points at 0.02 and 0.045 of the height round the pixel), held to 0.4 to 1.8 and taken at 0.7. The room's
  // shadows, which are larger than that, do not reach it. A page is a little brighter in its middle, as a beam is.
  // Over busy ground (DR-11) the grain is taken at less, so that the writing or the lines stay the strongest pattern in
  // the thing: busy is the mean step of the 16 points from their mean, over that mean, and from BUSY_LOW to BUSY_HIGH
  // the weight goes from 0.7 to 0.1 (guessed). A flat wall is under BUSY_LOW and keeps 0.7.
  float here = dot(scene, LUMINANCE);
  float ring16[16];
  float around = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = 2.0 * PI * (float(i) + 0.5) / 8.0;
    vec2 dir = vec2(cos(a), sin(a)) * uSize.y;
    ivec2 limit = ivec2(uSize) - 1;
    ring16[2 * i] = dot(srgbToLinear(texelFetch(uImage, clamp(ivec2(gl_FragCoord.xy + 0.02 * dir), ivec2(0), limit), 0).rgb), LUMINANCE);
    ring16[2 * i + 1] = dot(srgbToLinear(texelFetch(uImage, clamp(ivec2(gl_FragCoord.xy + 0.045 * dir), ivec2(0), limit), 0).rgb), LUMINANCE);
    around += ring16[2 * i] + ring16[2 * i + 1];
  }
  around /= 16.0;
  float steps = 0.0;
  for (int i = 0; i < 16; i++) steps += abs(ring16[i] - around);
  float busy = steps / 16.0 / (around + 0.004);
  float weight = mix(0.7, 0.1, smoothstep(${BUSY_LOW.toFixed(4)}, ${BUSY_HIGH.toFixed(4)}, busy));
  float grain = clamp((here + 0.002) / (around + 0.002), 0.4, 1.8);
  colour *= mix(1.0, grain, weight);
  float beam = 1.0;
  if (uMode == 0) {
    vec2 c = st - 0.5;
    beam = 0.8 + 0.35 * exp(-3.0 * dot(c, c));
    colour *= beam;
  }
  if (uMode == 0 && uWall == 0) {
    // A page with no wall is its marks alone, laid in the ground: each page's ink mixed over the scene by its own cover
    // times the share, then the two mixed by the fade, so that old marks fade and do not cut. Outside the marks the
    // scene is unchanged, so the page has no outline.
    float g = mix(1.0, grain, weight) * beam;
    vec3 first = mix(scene, inks[0] * g, share * covers[0]);
    vec3 second = mix(scene, inks[1] * g, share * covers[1]);
    outColour = vec4(clamp(linearToSrgb(mix(first, second, uFade)), 0.0, 1.0), 1.0);
    return;
  }
  outColour = vec4(clamp(linearToSrgb(mix(scene, colour, share)), 0.0, 1.0), 1.0);
}`;

/** A gpu -> the function that reads a picture (a texture) into the cells `barePlace` goes by. */
export function sheetMapOf(gpu) {
  const program = gpu.program('projections/sheet-map', SHEET_MAP);
  return (input, width, height) => {
    const [gw, gh] = [Math.max(1, Math.round((CELLS_TALL * width) / height)), CELLS_TALL];
    const map = gpu.acquire(gw, gh, 'rgba32f');
    gpu.pass({ program, inputs: { uImage: input }, uniforms: { uCells: [gw, gh] }, target: map });
    const cells = bareCells(gpu.readFloats(map), gw, gh);
    gpu.release(map);
    return cells;
  };
}

export default {
  name: 'projections',
  // WB-52: it takes the session's one follow (lib/render.js), as `info.moved`.
  follows: true,
  prototype,
  index: null, // the Effect Index entry's address, or null for a plain name (WB-45)
  title: 'Projections',
  summary:
    'Pages on the walls of the room that are not there. With `paper`: sheets of paper with made-up writing or a grid of days, solid and lit as the wall is, that hang only where a wall is bare and say something else each time the eyes have been shut. Without it: large flat pages in their own light that scroll up and change slowly, a faint line drawing of a head, and a row of pale wire frames along the floor. All move with the wall when the camera moves, as far as one map of the whole picture follows it. Every figure is guessed.',
  flicker: false,
  built_to:
    'the deliriant rooms of reference videos 2 and 4: pages, drawings and faces on a wall that stay from the first frame to the last, 0.5 to 0.85 of the height tall, 15 to 65 percent solid, scrolling up, not lit like the room; and a row of pale wire-frame carts along the floor',
  params: [
    { name: 'panels', low: 0, high: 3, default: 0, does: 'How many pages are on the walls. With `paper` it is rounded, two at the most, and is counted when the eyes are shut; under a half, a sheet that still hangs thins out. Without it, 1.5 is one whole page and a second at half strength.', strength: true },
    { name: 'drawing', low: 0, high: 1, default: 0, does: 'How strong the faint line drawing of a head is.', strength: true },
    { name: 'frames', low: 0, high: 1, default: 0, does: 'How strong the row of pale wire frames along the floor is (at 1, 10 to 20 percent solid).', strength: true },
    { name: 'solid', low: 0.15, high: 0.65, default: 0.35, does: 'How solid a page is over the wall behind it.' },
    { name: 'lean', low: 0, high: MAX_LEAN, default: 0.15, does: 'How much a page and the drawing lean with the wall: their far side is shorter by up to this share of their height.' },
    { name: 'scroll', low: 0, high: 0.05, default: 0.01, does: 'How fast the writing scrolls up, in heights of the frame a second.', steady: true },
    { name: 'paper', low: 0, high: 1, default: 0, does: 'Over 0, a page is a solid sheet of paper on a bare piece of wall, lit as the wall is and with its shadow, or is not there where no wall is bare. `panels` rounded, two at most, is how many. It comes at a blink, says something else after each, and goes at one or thins out on the way down. `solid` and `scroll` do nothing then (FX-109).' },
  ],
  create(gpu, { seed }) {
    const mapProgram = gpu.program('projections/wall-map', WALL_MAP);
    const draw = gpu.program('projections/draw', FRAGMENT);
    const sheetMap = sheetMapOf(gpu);
    const sheetPrograms = { light: gpu.program('projections/sheet-light', SHEET_LIGHT), draw: gpu.program('projections/sheet', SHEET) };
    let kept = null; // item number -> { rect, at, born }: the rectangle it was placed at, the follow's answer then, and the seconds it was placed again (null for the first frame's places)
    let moved = { x: 0, y: 0 }; // the scene's move of the last frame, the session's follow's (`info.moved`)

    /** The wall map of this frame: { maps, gw, gh, cell }. */
    function wallMap(input, width, height) {
      const cell = Math.max(1, Math.round(height / CELLS_TALL));
      const gw = Math.ceil(width / cell);
      const gh = Math.ceil(height / cell);
      const map = gpu.acquire(gw, gh, 'rgba32f');
      gpu.pass({ program: mapProgram, inputs: { uImage: input }, uniforms: { uCell: cell }, target: map });
      const floats = gpu.readFloats(map);
      gpu.release(map);
      const { cost, mean } = cellCosts(floats, gw, gh);
      return { cost, mean, gw, gh, cell };
    }

    /** Places everything from this frame, once. */
    function place(input, width, height) {
      if (kept) return;
      const { cost, mean, gw, gh, cell } = wallMap(input, width, height);
      const all = placeAll(seed, cost, mean, gw, gh, cell, width, height);
      kept = new Map();
      all.panels.forEach((rect, i) => kept.set(i, { rect, at: moved, born: null }));
      kept.set(7, { rect: all.drawing, at: moved, born: null });
      kept.set(8, { rect: all.frames, at: moved, born: null });
    }

    let size = { width: 0, height: 0 }; // the frame's, for `carry`

    /** Where item `item` is drawn now, or null: its rectangle carried as the scene has moved, turned and zoomed since it
     *  was placed (FX-75), as `apparitions` carries a thing. The rectangle stays upright, its middle carried by `carry`
     *  and its width and height times the zoom since; `turn` (radians, clockwise on the screen) is the turn since. Where
     *  the turn since is exactly 0 and the zoom exactly 1, the rectangle is moved by the shift since, as before FX-75. */
    const drawnRect = (item) => carriedRect(kept.get(item));
    function carriedRect(k) {
      if (!k?.rect) return null;
      const { turn, zoom } = carried(k.at, moved);
      if (turn === 0 && zoom === 1) {
        const dx = moved.x - k.at.x;
        const dy = moved.y - k.at.y;
        return { ...k.rect, x0: k.rect.x0 + dx, x1: k.rect.x1 + dx, y0: k.rect.y0 + dy, y1: k.rect.y1 + dy, turn: 0 };
      }
      const middle = carry(k.at, moved, { x: (k.rect.x0 + k.rect.x1) / 2, y: (k.rect.y0 + k.rect.y1) / 2 }, size.width, size.height);
      const halfW = ((k.rect.x1 - k.rect.x0) / 2) * zoom;
      const halfH = ((k.rect.y1 - k.rect.y0) / 2) * zoom;
      return { ...k.rect, x0: middle.x - halfW, x1: middle.x + halfW, y0: middle.y - halfH, y1: middle.y + halfH, turn };
    }
    /** The lean of item `item` at `rect` (none for the row of frames). */
    const leanAt = (item, rect, values) => (item === 8 ? 0 : leanOf(rect, values.lean, size.width));

    // Paper (FX-109): number -> { rect, at, says, days, stays }, the sheets that hang, each with what it says and how much of it GOES has left, 1 to 0.
    const sheets = new Map();
    let opened = false; // a frame has been seen
    let last = 0; // the last new frame's second, and the cuts before it
    let cutsBefore = 0;
    let looked = -Infinity; // when a wall was last looked for with no blink to hide it
    let taken = null; // the last blink taken
    let saying = -1; // what the sheets speak from: when the last blink had shut the eyes, tenths of a second, -1 before the first

    /** The box round sheet `k` as it is drawn now. */
    const sheetBox = (k, values) => {
      const rect = carriedRect(k);
      return boxOfPlace(rect, leanOf(rect, values.lean, size.width), size.width);
    };
    const onFrame = (box) => box.x1 > 0 && box.x0 < size.width && box.y1 > 0 && box.y0 < size.height;

    /** The sheets of this frame, taken down, hung and written at the moments they may be. Returns whether `paper` is on. */
    function hang(input, values, info) {
      const first = !opened;
      opened = true;
      const seconds = info?.seconds ?? 0;
      const redraw = info?.repeat === true;
      const cuts = info?.moved?.cuts ?? 0;
      const cut = !redraw && cuts !== cutsBefore;
      // A stall of over a second is a jump only where a blink went by in it: else the eyes were open all the time, and nothing may come or go.
      const jump = !redraw && (seconds < last || (seconds - last > JUMP && (info?.shuts?.(last, seconds)?.length ?? 0) > 0));
      const past = redraw || first ? 0 : Math.max(seconds - last, 0);
      if (!redraw) [last, cutsBefore] = [seconds, cuts];
      if (!(values?.paper > 0) || !(values.panels > 0)) {
        if (!redraw) sheets.clear(); // a slider that is taken down to 0 and up again over a paused picture finds its page there
        return values?.paper > 0;
      }
      const spell = info?.spell ?? null;
      const shut = !redraw && (info?.shut ?? 0) >= SHUT && spell !== null && spell !== taken;
      if (shut) taken = spell;
      // The eyes count as shut a moment before the list of the shuts has this blink: a tenth of a second is looked ahead then.
      if (first || shut || jump) saying = Math.round(10 * (info?.shuts?.(0, seconds + (shut ? 0.1 : 0))?.at(-1)?.[0] ?? -0.1));
      // A session begun on the way up (another size, the timeline, Compare) hangs nothing before the first blink, as the one before it had nothing.
      const climbs = first && spell !== null && info.sinceTop < 0 && info.shuts?.(0, seconds)?.length === 0;
      const moment = (first && !climbs) || shut || cut || jump;
      for (const [i, k] of sheets) {
        k.stays = Math.min(k.stays + (values.panels < THIN_UNDER ? -past : past) / GOES, 1);
        if (k.stays <= 0) sheets.delete(i);
      }
      if (!moment && (spell !== null || redraw)) return true;
      const wanted = Math.min(Math.round(values.panels), MOST_SHEETS);
      for (const [i, k] of sheets) if (cut || !onFrame(sheetBox(k, values)) || (i >= wanted && (moment || values.panels >= THIN_UNDER))) sheets.delete(i);
      let map = null;
      for (let i = 0; i < wanted; i++) {
        if (!sheets.has(i)) {
          if (!moment && !map && seconds >= looked && seconds - looked < 1) continue;
          if (!map) {
            looked = seconds;
            map = sheetMap(input, size.width, size.height);
          }
          const others = [...sheets.values()].map((k) => sheetBox(k, values));
          if (values.drawing > 0 && kept) others.push(drawnRect(7));
          const rect = barePlace(seed, i, map, size.width, size.height, others.filter(Boolean));
          if (!rect) continue;
          sheets.set(i, { rect, at: moved, stays: 1 });
        }
        Object.assign(sheets.get(i), { says: grainHash(saying + 1, i, 7, seed, STREAM) & 0x7fffffff, days: unit(seed, saying + 1, i, 8) < 0.3 });
      }
      return true;
    }

    /** Draws the sheets over `input`. Returns the texture they are on (`input` itself with none), the caller's to release. */
    function drawSheets(input, values, width, height) {
      const there = [...sheets.values()].map((k) => ({ ...k, rect: carriedRect(k) })).filter(({ rect }) => onFrame(boxOfPlace(rect, leanOf(rect, values.lean, width), width)));
      if (!there.length) return input;
      const cell = Math.max(1, Math.round(height / CELLS_TALL));
      const light = gpu.acquire(Math.ceil(width / cell), Math.ceil(height / cell), 'rgba16f');
      gpu.pass({ program: sheetPrograms.light, inputs: { uImage: input }, uniforms: { uCell: cell }, target: light });
      let current = input;
      for (const { rect, says, days, stays } of there) {
        const inv = invert3(squareToQuad(turnedQuad(leaningQuad(rect, leanOf(rect, values.lean, width), width), rect, rect.turn)));
        const target = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({
          program: sheetPrograms.draw,
          inputs: { uImage: current, uLight: light },
          uniforms: {
            uCell: cell, uInv0: inv[0], uInv1: inv[1], uInv2: inv[2],
            uMiddle: [(rect.x0 + rect.x1) / 2, (rect.y0 + rect.y1) / 2], uSheet: [rect.x1 - rect.x0, rect.y1 - rect.y0], uWriting: says, uDays: days, uThere: thereOf(values.panels, stays),
          },
          target,
        });
        if (current !== input) gpu.release(current);
        current = target;
      }
      gpu.release(light);
      return current;
    }

    return {
      /** The sheets of paper as drawn on the last frame, for the tests: [{ x0, y0, x1, y1, turn, lean, rough, says, days, stays }]. */
      get sheets() {
        return [...sheets.values()].map((k) => ({ ...carriedRect(k), says: k.says, days: k.days, stays: k.stays }));
      },
      /** Where everything is drawn on the last frame (null before the first frame), for the tests. */
      get places() {
        if (!kept) return null;
        return { panels: [0, 1, 2].map(drawnRect), drawing: drawnRect(7), frames: drawnRect(8) };
      },
      /** The scene's move of the last frame (`info.moved`), for the tests. */
      get moved() {
        return { ...moved };
      },
      // FX-71: places are found on `source`, the frame as it came in before the effects (lib/render.js's `chain`), where
      // it is given, and on `input` where it is not (the effect called alone).
      observe({ input, source, values, info, width, height }) {
        moved = movedOf(info);
        size = { width, height };
        if (!hang(source ?? input, values, info)) place(source ?? input, width, height);
      },
      apply({ input, source, output, values, info, width, height }) {
        moved = movedOf(info);
        size = { width, height };
        const paper = values.paper > 0;
        if (!paper || values.drawing > 0 || values.frames > 0) place(source ?? input, width, height);
        hang(source ?? input, values, info);
        const seconds = info?.seconds ?? 0;
        const wanted = [];
        if (!paper) [0, 1, 2].forEach((i) => {
          const share = Math.min(Math.max(values.panels - i, 0), 1);
          if (share > 0) wanted.push({ mode: 0, item: i, alpha: share * values.solid });
        });
        if (values.drawing > 0) wanted.push({ mode: 1, item: 7, alpha: 0.4 * values.drawing });
        if (values.frames > 0) wanted.push({ mode: 2, item: 8, alpha: (0.1 + 0.1 * unit(seed, 8, 2, 4)) * values.frames });
        // An item wholly outside the frame is placed again from this frame, clear of where the others are drawn. Both
        // read the box round the turned quadrilateral (FX-75).
        const boxOf = (item) => {
          const rect = drawnRect(item);
          return rect && boxOfPlace(rect, leanAt(item, rect, values), width);
        };
        let map = null;
        for (const w of wanted) {
          const rect = boxOf(w.item);
          if (!rect || (rect.x1 > 0 && rect.x0 < width && rect.y1 > 0 && rect.y0 < height)) continue;
          map ??= wallMap(source ?? input, width, height);
          const { cost, mean, gw, gh, cell } = map;
          const toCells = (r) => ({ x0: Math.floor(r.x0 / cell), y0: Math.floor(r.y0 / cell), x1: Math.ceil(r.x1 / cell), y1: Math.ceil(r.y1 / cell) });
          const taken = w.item === 8 ? [] : [0, 1, 2, 7].filter((i) => i !== w.item).map(boxOf).filter(Boolean).map(toCells);
          map.maps ??= mapsOf(cost, mean, gw, gh);
          const found = placeItem(seed, w.item, map.maps, gw, gh, cell, width, height, taken);
          if (found) kept.set(w.item, { rect: found.place, at: moved, born: seconds });
        }
        const items = [];
        for (const w of wanted) {
          const rect = drawnRect(w.item);
          const box = rect && boxOfPlace(rect, leanAt(w.item, rect, values), width);
          if (!rect || rect.rough > MOST_ROUGH || !(box.x1 > 0 && box.x0 < width && box.y1 > 0 && box.y0 < height)) continue;
          const k = kept.get(w.item);
          // An item placed again comes in over FADE_IN seconds from the frame it was placed in (a clip sought back to
          // before that starts it again there). A redraw has the same seconds, so it does not start it again.
          if (k.born !== null && seconds < k.born) k.born = seconds;
          const fade = k.born === null ? 1 : Math.min((seconds - k.born) / FADE_IN, 1);
          const alpha = w.alpha * fade * fade * (3 - 2 * fade);
          if (alpha > 0) items.push({ ...w, rect, alpha, lean: w.mode === 2 ? 0 : leanOf(rect, values.lean, width) });
        }
        const papered = paper ? drawSheets(input, values, width, height) : input;
        if (!items.length) {
          gpu.pass({ program: draw, inputs: { uImage: papered }, uniforms: { uInv2: [0, 0, -1], uAspect: 1 }, target: output });
          if (papered !== input) gpu.release(papered);
          return;
        }
        let current = papered;
        const temps = papered !== input ? [papered] : [];
        items.forEach((it, n) => {
          const target = n === items.length - 1 ? output : gpu.acquire(width, height, 'rgba32f');
          if (target !== output) temps.push(target);
          const { x0, y0, x1, y1 } = it.rect;
          const quad = turnedQuad(leaningQuad(it.rect, it.lean, width), it.rect, it.rect.turn);
          const inv = invert3(squareToQuad(quad));
          const aspect = (x1 - x0) / Math.max(y1 - y0, 1);
          const content = contentAt(seed, it.item, seconds);
          // The scroll, from heights of the frame a second to heights of the panel scrolled by now.
          const scroll = (Math.max(values.scroll, 0) * seconds * height) / Math.max(y1 - y0, 1);
          gpu.pass({
            program: draw,
            inputs: { uImage: current },
            uniforms: {
              uInv0: inv[0],
              uInv1: inv[1],
              uInv2: inv[2],
              uAspect: aspect,
              uAlpha: it.alpha,
              uEdge: 0.01 * height,
              uMode: it.mode,
              uSeed: seed,
              uItem: it.item,
              uEpoch: content.epoch,
              uFade: content.fade,
              uScroll: scroll,
              uSeconds: seconds,
              uPaper: it.rect.paper,
              uSize: [width, height],
              uWall: it.mode === 0 && it.rect.wall === false ? 0 : 1,
              uGround: it.rect.ground ?? 0,
              uCover: testing.cover ? 1 : 0,
            },
            target,
          });
          current = target;
        });
        temps.forEach((t) => gpu.release(t));
      },
      dispose() {},
    };
  },
};
