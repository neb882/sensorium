// The block luminance of sensorium/flash.py (`block_luminance`) on the graphics card: the relative luminance of each
// pixel in linear light (the weights of sensorium/colour.py, which COLOUR_GLSL has), then each block's value the
// mean of that over the block's area, on a grid of GRID_ROWS rows by GRID_COLUMNS columns. Block `(r, c)` covers rows
// `r * h / 18` to `(r + 1) * h / 18` and columns `c * w / 32` to `(c + 1) * w / 32` as real numbers, and a pixel
// partly inside counts by the part inside. A plain shrink of the sRGB picture does not match.
//
// Two passes, each a mean along one direction (the weights are a product of the two): the first turns each row of
// the picture into GRID_COLUMNS values, the second turns each column of those into GRID_ROWS values. The part of a
// pixel that is inside a block is worked out in whole numbers, in units of a 32nd of a pixel across and an 18th
// down, as the Python does, so that a block's edge is where it should be to the last bit.
import { COLOUR_GLSL } from './colour-glsl.js';
import { GRID } from './flash.js';

// The grid is copied once, in flash.js, from sensorium/flash.py GRID.
export const [GRID_ROWS, GRID_COLUMNS] = GRID;

// The first pass reads the 8-bit picture and writes, for each row, the mean luminance across each block's columns.
const ACROSS = `${COLOUR_GLSL}
const int COLUMNS = ${GRID_COLUMNS};
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy); // the block's column, the picture's row
  int width = textureSize(uImage, 0).x;
  int first = (here.x * width) / COLUMNS;
  int last = ((here.x + 1) * width + COLUMNS - 1) / COLUMNS - 1;
  float sum = 0.0;
  for (int i = first; i <= last; i++) {
    // The pixel runs from i * COLUMNS to (i + 1) * COLUMNS and the block from here.x * width to (here.x + 1) * width.
    int inside = min(i * COLUMNS + COLUMNS, here.x * width + width) - max(i * COLUMNS, here.x * width);
    if (inside <= 0) continue;
    vec3 rgb = texelFetch(uImage, ivec2(i, here.y), 0).rgb;
    sum += float(inside) * dot(srgbToLinear(rgb), LUMINANCE);
  }
  outColour = vec4(sum / float(width), 0.0, 0.0, 1.0);
}`;

// The second pass reads those and writes the mean down each block's rows: the block's luminance.
const DOWN = `
const int ROWS = ${GRID_ROWS};
uniform sampler2D uAcross;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy); // the block's column, the block's row
  int height = textureSize(uAcross, 0).y;
  int first = (here.y * height) / ROWS;
  int last = ((here.y + 1) * height + ROWS - 1) / ROWS - 1;
  float sum = 0.0;
  for (int j = first; j <= last; j++) {
    int inside = min(j * ROWS + ROWS, here.y * height + height) - max(j * ROWS, here.y * height);
    if (inside <= 0) continue;
    sum += float(inside) * texelFetch(uAcross, ivec2(here.x, j), 0).r;
  }
  outColour = vec4(sum / float(height), 0.0, 0.0, 1.0);
}`;

/**
 * The block luminance of an 8-bit picture on the card (an 'rgba8' texture from `gpu.acquire`), read back as a
 * Float32Array of GRID_ROWS * GRID_COLUMNS numbers, rows first, the first row being the picture's top. Alpha is
 * ignored. The two small textures it draws into are given back to the pool.
 */
export function blockLuminance(gpu, texture) {
  const across = gpu.acquire(GRID_COLUMNS, texture.height, 'rgba32f');
  const grid = gpu.acquire(GRID_COLUMNS, GRID_ROWS, 'rgba32f');
  gpu.pass({ program: gpu.program('blocks-across', ACROSS), inputs: { uImage: texture }, target: across });
  gpu.pass({ program: gpu.program('blocks-down', DOWN), inputs: { uAcross: across }, target: grid });
  const floats = gpu.readFloats(grid);
  gpu.release(across);
  gpu.release(grid);
  const out = new Float32Array(GRID_ROWS * GRID_COLUMNS);
  for (let i = 0; i < out.length; i++) out[i] = floats[i * 4];
  return out;
}
