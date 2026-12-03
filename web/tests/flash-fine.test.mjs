// FL-06: the fine count of web/lib/flash.js (`FineCount`), its cells on the card (blocks-glsl.js `fineCells`) and the
// guard's use of it (lib/guard.js). Patterns are made here as numbers: stripes that reverse every frame are counted and
// never drawn, and nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, tempFolder, ROOT } from './support.mjs';
import { ready, pictureArgs } from './pagetools.mjs';
import { makePicture, largest } from './flashtools.mjs';
import { FlashCounter, FineCount, GRID, AREA, fineGrid } from '../lib/flash.js';
import { Guard } from '../lib/guard.js';

const BLOCKS = GRID[0] * GRID[1];
const HEIGHT = 1080;
const WIDTH = 512; // 128 square cells: the cells scale with the height, and 512 holds a whole fine window (90 cells) and keeps the test quick

/** The relative luminance of an 8-bit grey. */
const lum8 = (v) => {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

/** The fine cells of a grey picture given as `level(x, y)` (0 to 255) at 1080 by 480: each cell is 4 by 4 pixels. */
function cellsOf(level) {
  const [rows, columns] = fineGrid(HEIGHT, WIDTH);
  const size = HEIGHT / rows;
  const values = new Float32Array(rows * columns);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      let sum = 0;
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) sum += lum8(level(c * size + x, r * size + y));
      values[r * columns + c] = sum / (size * size);
    }
  }
  return { rows, columns, values };
}

/** Upright stripes `width` pixels wide, shifted by `phase`, white where `white` is 1 (so 0 and 1 give a picture and its negative). */
const stripes = (width, phase, white) => cellsOf((x) => (Math.floor((x + phase) / width) % 2 === white ? 255 : 0));

/** The fine count's worst share over `frames` frames at 30 a second, the pictures `even` and `odd` taking turns. */
function shareOf(even, odd, frames = 31, figure = 'share') {
  const count = new FineCount();
  let most = 0;
  for (let i = 0; i < frames; i++) {
    count.add(i % 2 ? odd : even, i / 30);
    most = Math.max(most, count.figures()[figure]);
  }
  return most;
}

test('upright stripes 8, 16 and 30 pixels wide at 1080 lines reversing every frame give the Python fine count, over a quarter', () => {
  for (const [width, phase] of [[8, 0], [8, 2], [8, 4], [8, 5], [16, 6], [30, 13]]) {
    const python = JSON.parse(uv(['web/tests/blocks.py', 'stripes', String(width), String(phase)]));
    const share = shareOf(stripes(width, phase, 1), stripes(width, phase, 0));
    assert.ok(python.over && python.share >= AREA, `${width} ${phase}: ${python.share}`);
    assert.ok(Math.abs(share - python.share) < 1e-9, `stripes ${width} wide at ${phase}: the page's share is ${share}, the Python's ${python.share}`);
    assert.equal(shareOf(stripes(width, phase, 1), stripes(width, phase, 0), 31, 'area'), python.area, `stripes ${width} wide at ${phase}: the most flashes of a quarter of a window`);
  }
});

test('stripes 2 and 4 pixels wide (0.1 degree or less) and white noise that changes every frame are not over', () => {
  for (const width of [2, 4]) {
    for (const phase of [0, 1, 2, 3]) assert.equal(shareOf(stripes(width, phase, 1), stripes(width, phase, 0)), 0, `${width} ${phase}`);
  }
  let seed = 12345;
  const random = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const count = new FineCount();
  let most = 0;
  for (let i = 0; i < 31; i++) {
    const noise = new Uint8Array(HEIGHT * WIDTH).map(() => Math.floor(random() * 256));
    count.add(cellsOf((x, y) => noise[y * WIDTH + x]), i / 30);
    most = Math.max(most, count.figures().share);
  }
  assert.ok(most < AREA / 2, `white noise: ${most} of a window's fine blocks over the limit`);
});

test('the counter carries the fine count when the blocks bring cells, and its worst is over for stripes the blocks cannot see', () => {
  const counter = new FlashCounter();
  const flat = new Float32Array(BLOCKS).fill(lum8(128));
  const [a, b, grey] = [stripes(8, 4, 1), stripes(8, 4, 0), cellsOf(() => 128)];
  let figures;
  for (let i = 0; i < 31; i++) figures = counter.push({ input: flat, output: flat, fine: { input: grey, output: i % 2 ? b : a } }, i / 30);
  assert.equal(figures.worst.output.worstArea, 0);
  assert.equal(figures.worst.output.over, false);
  assert.equal(figures.worst.output.fineOver, true);
  assert.equal(figures.worst.output.fineShare, 0.5);
  assert.equal(figures.worst.output.fineArea, 15);
  assert.equal(figures.window.output.fine.area, 15);
  assert.equal(figures.window.input.fine.share, 0);
  // Without cells, nothing of the fine count is made, as before FL-06.
  const plain = new FlashCounter().push({ input: flat, output: flat }, 0);
  assert.equal(plain.window.output.fine, undefined);
});

/**
 * Feeds the guard 4 seconds at 30 frames a second: the blocks flat grey, the output's cells `out(i)` and the input's
 * `inp(i)`, drawn with the guard's `d` (the cells mixed with the input's by `d`, as the page draws them). Returns the
 * smallest `d` drawn and the guard.
 */
function guarded(out, inp) {
  const guard = new Guard();
  const flat = new Float32Array(BLOCKS).fill(lum8(128));
  let least = 1;
  for (let i = 0; i < 120; i++) {
    const t = i / 30;
    const d = guard.begin(t, false);
    least = Math.min(least, d);
    const o = out(i);
    const n = inp(i);
    const drawn = { rows: o.rows, columns: o.columns, values: o.values.map((v, k) => n.values[k] + d * (v - n.values[k])) };
    guard.finish({ input: flat, output: flat, fine: { input: n, output: drawn } }, t, false);
  }
  return { least, guard };
}

test('the guard softens what it draws when the effects make stripes finer than a block flash, and not for the input\'s own or 2-pixel ones', () => {
  const grey = cellsOf(() => 128);
  const [a, b] = [stripes(8, 4, 1), stripes(8, 4, 0)];
  const made = guarded((i) => (i % 2 ? b : a), () => grey);
  assert.equal(made.least, 0, 'stripes 8 pixels wide that the effects made reverse: the guard turns them down');
  assert.ok(made.guard.acts.length >= 1);
  const own = guarded((i) => (i % 2 ? b : a), (i) => (i % 2 ? b : a));
  assert.equal(own.least, 1, 'the input flashes so by itself: the guard draws it as it is');
  const [c, d] = [stripes(2, 1, 1), stripes(2, 1, 0)];
  assert.equal(guarded((i) => (i % 2 ? d : c), () => grey).least, 1, 'stripes 2 pixels wide are under 0.1 degree');
  const off = new Guard();
  off.setOff(true);
  assert.equal(off.begin(0, false), 1, 'the visitor\'s tick box still stops the softening');
});

// ---- on the card ----

let site, browser, session, folder;
before(async () => {
  folder = tempFolder('flash-fine');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

test('the cells read back from the card are the Python fine cells of the same picture, at 1920 by 1080 and 53 by 41', async () => {
  // Intensity 0 turns every effect off: the output's cells are the input's.
  const profile = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/brightness.json'), 'utf8'));
  for (const [width, height] of [[1920, 1080], [53, 41]]) {
    const picture = makePicture(folder, 'scene', width, height);
    const python = JSON.parse(uv(['web/tests/blocks.py', 'fine', picture.file]));
    const got = await session.page.evaluate(({ picture, profile }) => {
      const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
      const made = window.sensorium.clip(profile, { blocks: true });
      try {
        const out = made.frame(new ImageData(bytes, picture.width, picture.height), 0, {}, { seconds: 0 });
        const { input, output } = out.blocks.fine;
        return { rows: input.rows, columns: input.columns, input: Array.from(input.values), output: Array.from(output.values) };
      } finally {
        made.dispose();
      }
    }, { picture: pictureArgs(picture), profile });
    assert.deepEqual([got.rows, got.columns], [python.rows, python.columns]);
    assert.ok(largest(got.input, python.values) < 1e-4, `${width} by ${height}: the input's cells are off by ${largest(got.input, python.values)}`);
    assert.ok(largest(got.output, python.values) < 1e-4, `${width} by ${height}: the output's cells are off by ${largest(got.output, python.values)}`);
  }
});
