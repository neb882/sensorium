// The block luminance of sensorium/flash.py (`block_luminance`) on the graphics card: the relative luminance of each
// pixel in linear light (the weights of sensorium/colour.py, which COLOUR_GLSL has), then each block's value the
// mean of that over the block's area, on a grid of GRID_ROWS rows by GRID_COLUMNS columns. Block `(r, c)` covers rows
// `r * h / 18` to `(r + 1) * h / 18` and columns `c * w / 32` to `(c + 1) * w / 32` as real numbers, and a pixel
// partly inside counts by the part inside. A plain shrink of the sRGB picture does not match.
//
// Since FL-06 the passes make the fine count's cells (`fineCells`, a grid of 270 rows and a whole number of 32 columns),
// and the blocks are the means of whole cells: a block's edges are cells' edges, so its mean is theirs.
//
// Two passes, each a mean along one direction (the weights are a product of the two): the first turns each row of
// the picture into GRID_COLUMNS values, the second turns each column of those into GRID_ROWS values. The part of a
// pixel that is inside a block is worked out in whole numbers, in units of a 32nd of a pixel across and an 18th
// down, as the Python does, so that a block's edge is where it should be to the last bit.
import { COLOUR_GLSL } from './colour-glsl.js';
import { GRID, fineGrid } from './flash.js';

// The grid is copied once, in flash.js, from sensorium/flash.py GRID.
export const [GRID_ROWS, GRID_COLUMNS] = GRID;

// The first pass reads the 8-bit picture and writes, for each row, the mean luminance across each block's columns: four
// blocks side by side in each texel (red, green, blue, alpha), so that the read-back is a quarter of the size.
const across = (columns) => `${COLOUR_GLSL}
const int COLUMNS = ${columns};
uniform sampler2D uImage;
out vec4 outColour;
float column(int block, int row, int width) {
  int first = (block * width) / COLUMNS;
  int last = ((block + 1) * width + COLUMNS - 1) / COLUMNS - 1;
  float sum = 0.0;
  for (int i = first; i <= last; i++) {
    // The pixel runs from i * COLUMNS to (i + 1) * COLUMNS and the block from block * width to (block + 1) * width.
    int inside = min(i * COLUMNS + COLUMNS, block * width + width) - max(i * COLUMNS, block * width);
    if (inside <= 0) continue;
    vec3 rgb = texelFetch(uImage, ivec2(i, row), 0).rgb;
    sum += float(inside) * dot(srgbToLinear(rgb), LUMINANCE);
  }
  return sum / float(width);
}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy); // four blocks' columns, the picture's row
  int width = textureSize(uImage, 0).x;
  vec4 sums = vec4(0.0);
  for (int k = 0; k < 4; k++) {
    int block = here.x * 4 + k;
    if (block < COLUMNS) sums[k] = column(block, here.y, width);
  }
  outColour = sums;
}`;

// The second pass reads those and writes the mean down each block's rows: the blocks' luminance, four to a texel.
const down = (rows) => `
const int ROWS = ${rows};
uniform sampler2D uAcross;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy); // four blocks' columns, the block's row
  int height = textureSize(uAcross, 0).y;
  int first = (here.y * height) / ROWS;
  int last = ((here.y + 1) * height + ROWS - 1) / ROWS - 1;
  vec4 sum = vec4(0.0);
  for (int j = first; j <= last; j++) {
    int inside = min(j * ROWS + ROWS, here.y * height + height) - max(j * ROWS, here.y * height);
    if (inside <= 0) continue;
    sum += float(inside) * texelFetch(uAcross, ivec2(here.x, j), 0);
  }
  outColour = sum / float(height);
}`;

/** The mean luminance over each cell of a grid of `rows` by `columns`, read back rows first, top row first. */
function gridLuminance(gpu, texture, rows, columns, name) {
  const texels = Math.ceil(columns / 4);
  const wide = gpu.acquire(texels, texture.height, 'rgba32f');
  const grid = gpu.acquire(texels, rows, 'rgba32f');
  gpu.pass({ program: gpu.program(`${name}-across-${columns}`, across(columns)), inputs: { uImage: texture }, target: wide });
  gpu.pass({ program: gpu.program(`${name}-down-${rows}`, down(rows)), inputs: { uAcross: wide }, target: grid });
  const floats = gpu.readFloats(grid);
  gpu.release(wide);
  gpu.release(grid);
  const out = new Float32Array(rows * columns);
  for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) out[r * columns + c] = floats[r * texels * 4 + c];
  return out;
}

/**
 * The block luminance of an 8-bit picture on the card (an 'rgba8' texture from `gpu.acquire`), read back as a
 * Float32Array of GRID_ROWS * GRID_COLUMNS numbers, rows first, the first row being the picture's top. Alpha is
 * ignored. The small textures it draws into are given back to the pool. The blocks are taken from the fine count's
 * cells (`fineCells`, FL-06), each block the mean of the cells inside it (a whole number of them each way, all of one
 * area), so the picture is read once on the card and not twice; the cells are on the result as `fine`.
 */
export function blockLuminance(gpu, texture) {
  const cells = fineCells(gpu, texture);
  const out = new Float32Array(GRID_ROWS * GRID_COLUMNS);
  const down = cells.rows / GRID_ROWS;
  const across = cells.columns / GRID_COLUMNS;
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLUMNS; c++) {
      let sum = 0;
      for (let i = 0; i < down; i++) for (let j = 0; j < across; j++) sum += cells.values[(r * down + i) * cells.columns + c * across + j];
      out[r * GRID_COLUMNS + c] = sum / (down * across);
    }
  }
  out.fine = cells;
  return out;
}

/**
 * The cells of the fine count (FL-06, flash.js `FineCount`) on the card, by the two passes: `{ rows, columns, values }`,
 * the mean luminance of each cell of `fineGrid` (a 270th of the height), rows first, top row first.
 */
export function fineCells(gpu, texture) {
  const [rows, columns] = fineGrid(texture.height, texture.width);
  return { rows, columns, values: gridLuminance(gpu, texture, rows, columns, 'fine') };
}
