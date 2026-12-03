// Counting flashes as the frames are drawn: a port of sensorium/flash.py (`swings` and `count`) to the page's
// script, fed one frame's block luminance at a time. It reads numbers and nothing else: no graphics, no page.
//
// What it counts is the Python's: a swing is a rise or a fall of THRESHOLD or more in a block's luminance whose
// darker end is under DARK; two opposite swings make one flash. The area follows WCAG 2.2's general flash threshold
// (FL-05): a window is AREA_WINDOW blocks (6 by 6 of the 18 by 32: by visual angle, a quarter of a 10-degree field on a
// frame that fills a desktop screen is about 8 to 10 blocks) at every position on the grid, one block apart, and a
// window's flashes in a second are those of its AREA_RANK-th most-flashing block (a quarter of its 36). The limit is LIMIT flashes in one second in a window. Beside it is the
// share rule: AREA of all the blocks or more over the limit. The one-block figure is kept and decides nothing. The grid is
// GRID blocks, made by blocks-glsl.js. This is the same first try the Python is: it has not been checked against an
// established flash tester, it takes the frame to fill the screen, and it does not count saturated red.
//
// The fine count (FL-06) is the Python's too (`FineCount`, `fine_blocks`): a block's light is the mean of its pixels, so
// stripes a few pixels wide that reverse every frame count nothing on the 18 by 32 grid. Cells of a FINE_ROWS-th of the
// height (4 pixels at 1080 lines, about 0.1 degree, WCAG's line for a fine, balanced pattern), square, are read back by
// blocks-glsl.js (`fineCells`); a fine block is FINE_BLOCK by FINE_BLOCK cells, one at every cell, its swings found by
// the same machine; and the fine count is over when, in some window of FINE_WINDOW cells each way, AREA of the fine
// blocks or more flash more than LIMIT times in the last second: a quarter of the window's fine blocks make more than LIMIT
// flashes, its `area`, counted as the coarse count counts a window.
//
// Two things differ from `count`, and the figures over a whole clip are the same either way:
//
// - A live counter cannot look forward. `count` starts a window at a frame and holds the frames whose second is
//   before that frame's second plus 1, less a billionth. Here the window ends at the newest frame and holds the
//   frames whose second is after the newest one's less 1, plus a billionth. Any run of frames inside one second lies
//   in one window of each kind, and a window that holds a run holds at least its swings, so the most any block
//   makes in any window, the most blocks over the limit and the most the whole frame makes are the same.
// - It tells apart what the effects added. The input's swings are found by the same machine, and a swing of the
//   output counts as added when the input made no swing in the same direction in that block at that frame.
//
// A frame the page skipped is not given to the counter: it was not shown. A redraw is given as a frame at the
// same second as the one before it (`count` allows equal seconds). A frame whose second is below the last one's
// starts the counter again.

export const GRID = [18, 32]; // sensorium/flash.py GRID: blocks, rows then columns
export const THRESHOLD = 0.1; // sensorium/flash.py THRESHOLD: the smallest change in relative luminance that is a swing
export const DARK = 0.8; // sensorium/flash.py DARK: a swing counts only if its darker end is under this
export const LIMIT = 3; // sensorium/flash.py LIMIT: flashes in one second that a window may not exceed
export const AREA = 0.25; // sensorium/flash.py AREA: the part of all the blocks that, over the limit, breaks the share rule
export const AREA_WINDOW = [6, 6]; // sensorium/flash.py AREA_WINDOW: blocks, rows then columns
export const AREA_RANK = 9; // sensorium/flash.py AREA_RANK: a window's flashes are those of its 9th most-flashing block
export const WINDOW = 1; // seconds: the length of a window, as in `count`
export const EDGE = 1e-9; // seconds: the billionth `count` takes off the window so that a frame exactly a second away is out
export const FINE_ROWS = 270; // sensorium/flash.py FINE_ROWS: cells down the frame, 4 pixels at 1080 lines
export const FINE_BLOCK = 2; // sensorium/flash.py FINE_BLOCK: cells each way in a fine block, one at every cell
export const FINE_WINDOW = 90; // sensorium/flash.py FINE_WINDOW: cells each way in a fine window

/**
 * The cells of the fine count on a picture of `height` by `width`: [FINE_ROWS, columns], the columns enough for square
 * cells rounded up to a whole number of GRID's columns (`fine_grid`), so that each block is a whole number of cells.
 */
export function fineGrid(height, width) {
  const per = GRID[1] * height;
  return [FINE_ROWS, GRID[1] * Math.max(1, Math.floor((width * FINE_ROWS + per - 1) / per))];
}

const BLOCKS = GRID[0] * GRID[1];

/**
 * The sum of `n` numbers from `a[start]` on, added in the order numpy adds them (pairwise, in blocks of 8 with a
 * block size of 128), so that the mean of the blocks is the Python's `luminance.mean(axis=(1, 2))` to the last bit.
 * A mean added front to back differs from it in the last bit, and a swing that sits on the threshold can tip.
 */
function pairwiseSum(a, start, n) {
  if (n < 8) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += a[start + i];
    return sum;
  }
  if (n <= 128) {
    const r = [0, 1, 2, 3, 4, 5, 6, 7].map((j) => a[start + j]);
    let i = 8;
    for (; i < n - (n % 8); i += 8) for (let j = 0; j < 8; j++) r[j] += a[start + i + j];
    let sum = ((r[0] + r[1]) + (r[2] + r[3])) + ((r[4] + r[5]) + (r[6] + r[7]));
    for (; i < n; i++) sum += a[start + i];
    return sum;
  }
  let half = Math.floor(n / 2);
  half -= half % 8;
  return pairwiseSum(a, start, half) + pairwiseSum(a, start + half, n - half);
}

/** The mean of the numbers, as numpy gives it for the blocks of one frame. */
export function mean(values) {
  return pairwiseSum(values, 0, values.length) / values.length;
}

/**
 * The swing machine of `swings` in sensorium/flash.py for `size` series at once, fed one value of each at a time.
 * `step(values, found)` writes into `found` +1 for each series that completed a rise at this value, -1 for a fall
 * and 0 for neither. `swings` gives only true and false, so the direction is kept here, as the Python test's
 * `plain_swings` follows it.
 */
class Swings {
  constructor(size) {
    this.size = size;
    this.started = false;
    this.direction = new Int8Array(size); // 0 no swing yet, 1 after a rise, -1 after a fall
    this.high = new Float64Array(size);
    this.low = new Float64Array(size);
    this.pivot = new Float64Array(size);
  }

  step(values, found) {
    const { direction, high, low, pivot } = this;
    if (!this.started) {
      this.started = true;
      high.set(values);
      low.set(values);
      pivot.set(values);
    }
    for (let k = 0; k < this.size; k++) {
      const value = values[k];
      found[k] = 0;
      if (direction[k] === 0) {
        if (value > high[k]) high[k] = value;
        if (value < low[k]) low[k] = value;
        if (value - low[k] >= THRESHOLD && low[k] < DARK) {
          direction[k] = 1;
          pivot[k] = value;
          found[k] = 1;
        } else if (high[k] - value >= THRESHOLD && value < DARK) {
          direction[k] = -1;
          pivot[k] = value;
          found[k] = -1;
        }
      } else if (direction[k] === 1) {
        if (value > pivot[k]) pivot[k] = value;
        else if (pivot[k] - value >= THRESHOLD && value < DARK) {
          direction[k] = -1;
          pivot[k] = value;
          found[k] = -1;
        }
      } else if (value < pivot[k]) pivot[k] = value;
      else if (value - pivot[k] >= THRESHOLD && pivot[k] < DARK) {
        direction[k] = 1;
        pivot[k] = value;
        found[k] = 1;
      }
    }
  }
}

function checkGrid(name, grid) {
  if (!grid || grid.length !== BLOCKS) throw new Error(`${name} is the block luminance of one frame: ${BLOCKS} numbers (${GRID[0]} rows of ${GRID[1]}), not ${grid?.length}`);
}

/** The part of the blocks (0 to 1) whose flashes in the window are more than `limit`. */
export function shareOver(flashes, limit = LIMIT) {
  let over = 0;
  for (let k = 0; k < flashes.length; k++) if (flashes[k] > limit) over += 1;
  return over / flashes.length;
}

/**
 * The most swings that AREA_RANK blocks of any one window make, from each block's count of swings (GRID, rows first,
 * whole numbers): the largest k for which some window of AREA_WINDOW blocks, at any position one block apart, holds
 * AREA_RANK or more blocks with k swings or more. That is the largest, over the windows, of each one's AREA_RANK-th
 * largest count: `_areas` in sensorium/flash.py, done the same way, in whole numbers.
 */
export function areaOf(swingCounts) {
  const [rows, cols] = GRID;
  const [high, wide] = AREA_WINDOW;
  const across = cols + 1;
  let most = 0;
  for (let b = 0; b < BLOCKS; b++) if (swingCounts[b] > most) most = swingCounts[b];
  const sums = new Int32Array((rows + 1) * across);
  let found = 0;
  for (let k = 1; k <= most; k++) {
    // The number of blocks with k swings or more above and to the left of each corner, then in every window.
    for (let r = 0; r < rows; r++) {
      let inRow = 0;
      for (let c = 0; c < cols; c++) {
        if (swingCounts[r * cols + c] >= k) inRow += 1;
        sums[(r + 1) * across + c + 1] = sums[r * across + c + 1] + inRow;
      }
    }
    let reached = false;
    for (let r = 0; r + high <= rows && !reached; r++) {
      for (let c = 0; c + wide <= cols; c++) {
        const inside = sums[(r + high) * across + c + wide] - sums[r * across + c + wide] - sums[(r + high) * across + c] + sums[r * across + c];
        if (inside >= AREA_RANK) { reached = true; break; }
      }
    }
    if (!reached) break;
    found = k;
  }
  return found;
}

function noneYet() {
  return { worstArea: 0, worstAreaAt: 0, worstBlock: 0, worstBlockAt: 0, worstShare: 0, worstShareAt: 0, wholeFrame: 0, over: false, overArea: false, fineArea: 0, fineAreaAt: 0, fineShare: 0, fineShareAt: 0, fineOver: false };
}

/**
 * The fine count of one series of pictures (`FineCount` in sensorium/flash.py), fed the cells of one frame at a time:
 * `{ rows, columns, values }`, the mean luminance of each cell, rows first. Only the swings of the last second are kept,
 * as the indices of the fine blocks that swung. A picture of another size starts it again.
 */
export class FineCount {
  constructor() {
    this.rows = 0;
    this.columns = 0;
  }

  add(cells, seconds) {
    const { rows, columns, values } = cells;
    if (!(rows >= FINE_BLOCK && columns >= FINE_BLOCK && values.length === rows * columns)) throw new Error(`the fine cells are rows by columns of numbers, not ${rows} by ${columns} with ${values.length}`);
    const high = rows - FINE_BLOCK + 1;
    const wide = columns - FINE_BLOCK + 1;
    if (high !== this.rows || wide !== this.columns) {
      this.rows = high;
      this.columns = wide;
      this.machine = new Swings(high * wide);
      this.blocks = new Float64Array(high * wide);
      this.found = new Int8Array(high * wide);
      this.sums = new Int32Array(high * wide);
      this.held = [];
    }
    const { blocks, found, sums } = this;
    const k = FINE_BLOCK;
    for (let r = 0; r < high; r++) {
      for (let c = 0; c < wide; c++) {
        let sum = 0;
        for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) sum += values[(r + i) * columns + c + j];
        blocks[r * wide + c] = sum / (k * k);
      }
    }
    this.machine.step(blocks, found);
    let swung = 0;
    for (let b = 0; b < found.length; b++) if (found[b] !== 0) swung += 1;
    const which = new Int32Array(swung);
    for (let b = 0, n = 0; b < found.length; b++) if (found[b] !== 0) { which[n++] = b; sums[b] += 1; }
    this.held.push({ seconds, which });
    while (this.held.length && !(this.held[0].seconds > seconds - WINDOW + EDGE)) {
      for (const b of this.held.shift().which) sums[b] -= 1;
    }
    this.cache = new Map();
  }

  /**
   * The largest part, 0 to 1, of the fine blocks of any FINE_WINDOW by FINE_WINDOW window (at every block, held to the
   * grid where it is smaller) whose swings in the last second are `least` or more (`window_share`).
   */
  share(least) {
    if (!this.rows) return 0;
    if (this.cache.has(least)) return this.cache.get(least);
    const { rows, columns, sums } = this;
    const high = Math.min(FINE_WINDOW, rows);
    const wide = Math.min(FINE_WINDOW, columns);
    const across = columns + 1;
    const table = new Int32Array((rows + 1) * across);
    for (let r = 0; r < rows; r++) {
      let inRow = 0;
      for (let c = 0; c < columns; c++) {
        if (sums[r * columns + c] >= least) inRow += 1;
        table[(r + 1) * across + c + 1] = table[r * across + c + 1] + inRow;
      }
    }
    let most = 0;
    for (let r = 0; r + high <= rows; r++) {
      for (let c = 0; c + wide <= columns; c++) {
        const inside = table[(r + high) * across + c + wide] - table[r * across + c + wide] - table[(r + high) * across + c] + table[r * across + c];
        if (inside > most) most = inside;
      }
    }
    const found = most / (high * wide);
    this.cache.set(least, found);
    return found;
  }

  /**
   * The most flashes that AREA of the fine blocks of some window have made in the last second (`fine_area`'s figure for
   * one second): the largest whole number of swings whose share is AREA or more, halved. The shares fall as the swings
   * rise, so it is found by halving the range.
   */
  area() {
    if (!this.rows) return 0;
    let low = 0; // reached (a share of 1 at 0 swings)
    let high = 1;
    while (this.share(high) >= AREA) { low = high; high *= 2; }
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if (this.share(mid) >= AREA) low = mid; else high = mid;
    }
    return low / 2;
  }

  /**
   * The figures of the last second: `share`, the part of a window's fine blocks over LIMIT flashes, `atLeast(flashes)`, the
   * part with that many or more, and `area`, the most flashes a quarter of a window makes. Each is worked out when it is
   * first read (a sum over every fine block), and only until the next frame is added.
   */
  figures() {
    const count = this;
    return {
      get share() { return count.share(2 * LIMIT + 1); },
      get area() { return count.area(); },
      atLeast: (flashes) => count.share(Math.ceil(2 * flashes)),
    };
  }
}

export class FlashCounter {
  constructor() {
    this.reset();
  }

  /** Starts again: nothing is remembered of the frames so far. */
  reset() {
    this.output = new Swings(BLOCKS);
    this.input = new Swings(BLOCKS);
    this.whole = new Swings(1);
    this.window = []; // the frames in the window, oldest first
    this.sums = { output: new Int32Array(BLOCKS), added: new Int32Array(BLOCKS), input: new Int32Array(BLOCKS), whole: 0 };
    this.fine = { output: new FineCount(), input: new FineCount() }; // the fine count (FL-06), fed when the blocks bring cells
    this.lastSeconds = null;
    this.frames = 0;
    // The most so far since the counter started, in the words of sensorium.flash.FlashCount. `At` is the second
    // at which the window that held it ended (the Python's is where its window starts).
    this.worst = { output: noneYet(), added: noneYet() };
  }

  /**
   * One frame as it is shown. `blocks` is { input, output }, each the block luminance of the frame (`GRID`, rows
   * first), and `seconds` the frame's own second. Returns the figures for the window that ends at this frame. When
   * `blocks` also has `fine: { input, output }`, the cells of each (`FineCount.add`, blocks-glsl.js `fineCells`), the
   * fine count is fed too, and `window.output.fine` and `window.input.fine` are its figures (`FineCount.figures`).
   */
  push({ input, output, fine = null }, seconds) {
    checkGrid('input', input);
    checkGrid('output', output);
    if (!(typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 0)) throw new Error(`seconds is the frame's time, a number from 0 up, not ${seconds}`);
    const restarted = this.lastSeconds !== null && seconds < this.lastSeconds;
    if (restarted) this.reset();
    this.lastSeconds = seconds;
    this.frames += 1;

    const out = new Int8Array(BLOCKS);
    const inp = new Int8Array(BLOCKS);
    const whole = new Int8Array(1);
    this.output.step(output, out);
    this.input.step(input, inp);
    this.whole.step([mean(output)], whole);
    const added = new Int8Array(BLOCKS);
    for (let k = 0; k < BLOCKS; k++) added[k] = out[k] !== 0 && inp[k] !== out[k] ? out[k] : 0;

    const { sums } = this;
    for (let k = 0; k < BLOCKS; k++) {
      if (out[k] !== 0) sums.output[k] += 1;
      if (added[k] !== 0) sums.added[k] += 1;
      if (inp[k] !== 0) sums.input[k] += 1;
    }
    if (whole[0] !== 0) sums.whole += 1;
    this.window.push({ seconds, out, inp, added, whole: whole[0] });
    // Frames at or before the window's start are out: the window holds the frames after `seconds - 1 + EDGE`.
    while (this.window.length && !(this.window[0].seconds > seconds - WINDOW + EDGE)) {
      const gone = this.window.shift();
      for (let k = 0; k < BLOCKS; k++) {
        if (gone.out[k] !== 0) sums.output[k] -= 1;
        if (gone.added[k] !== 0) sums.added[k] -= 1;
        if (gone.inp[k] !== 0) sums.input[k] -= 1;
      }
      if (gone.whole !== 0) sums.whole -= 1;
    }

    const figures = {
      seconds,
      restarted,
      frames: this.frames,
      // What each series did at this frame: +1 for a rise completed, -1 for a fall, 0 for neither. `added` is the
      // output's swing where the input made none in the same direction; `whole` is of the mean of the output's blocks.
      swings: { input: inp, output: out, added, whole: whole[0] },
      window: {
        output: windowOf(sums.output),
        added: windowOf(sums.added),
        // What the input itself does in the window, so that a guard can tell a picture that flashes by itself (WB-10).
        input: windowOf(sums.input),
      },
    };
    figures.window.output.wholeFrame = sums.whole / 2;
    if (fine) {
      this.fine.output.add(fine.output, seconds);
      this.fine.input.add(fine.input, seconds);
      figures.window.output.fine = this.fine.output.figures();
      figures.window.input.fine = this.fine.input.figures();
    }
    this.note('output', figures.window.output, seconds);
    this.note('added', figures.window.added, seconds);
    figures.worst = { output: { ...this.worst.output }, added: { ...this.worst.added } };
    return figures;
  }

  note(which, window, seconds) {
    const worst = this.worst[which];
    // Strictly more, so that the window that first holds the most is the one named, as `argmax` names it.
    if (window.worstArea > worst.worstArea) { worst.worstArea = window.worstArea; worst.worstAreaAt = seconds; }
    if (window.worstBlock > worst.worstBlock) { worst.worstBlock = window.worstBlock; worst.worstBlockAt = seconds; }
    if (window.share > worst.worstShare) { worst.worstShare = window.share; worst.worstShareAt = seconds; }
    if (window.wholeFrame !== undefined && window.wholeFrame > worst.wholeFrame) worst.wholeFrame = window.wholeFrame;
    if (window.fine) {
      if (window.fine.share > worst.fineShare) { worst.fineShare = window.fine.share; worst.fineShareAt = seconds; }
      // The most only rises: a flash more is tried (a sum over the fine blocks), and the whole figure only when it is reached.
      if (window.fine.atLeast(worst.fineArea + 0.5) >= AREA) { worst.fineArea = window.fine.area; worst.fineAreaAt = seconds; }
    }
    worst.fineOver = worst.fineArea > LIMIT;
    worst.over = worst.worstArea > LIMIT;
    worst.overArea = worst.worstShare >= AREA;
  }
}

/**
 * The figures of one second from each block's count of swings in it: a block's flashes are its swings divided by 2, and
 * `worstArea` is the most flashes of any area window (`areaOf`).
 */
function windowOf(swingCounts) {
  const flashes = new Float64Array(BLOCKS);
  let worstBlock = 0;
  for (let k = 0; k < BLOCKS; k++) {
    flashes[k] = swingCounts[k] / 2;
    if (flashes[k] > worstBlock) worstBlock = flashes[k];
  }
  return { flashes, worstArea: areaOf(swingCounts) / 2, worstBlock, share: shareOver(flashes) };
}
