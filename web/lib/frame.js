// What a frame says of its sky, in one texel: r the mean lightness of the lower half, where the ground is; g how surely the top
// of the frame is a pale sky over pale ground, 0 to 1; b the lightness of that top; a how surely the frame is the inside of a
// room, where what is light and plain is a wall, 0 to 1, times 1 to 2 by how much of the frame is a wall as white as a lamp.
// surface-relief and surface-geometry each ask it of their own input, for the sky (r, g, b). For the room (a) both ask the frame as it came in,
// once for the two (lib/room.js).
//
// It takes tens of thousands of reads. In one texel that is one very long run of the card, on which a phone may stall or which its
// driver may stop. So four passes into small strips share them, and no texel reads more than MOST_READS times:
//   1. LOWER: the lower half's lightness, two rows of places to a texel, and how textured its places are, four to a texel.
//   2. EDGE: the top edge, a row of places to a texel, and the ground's roughness.
//   3. SCAN: a texel for each column of the frame and each row of it, and how unlike the top the places of the lower half are, four to a texel.
//   4. LAST: the sums of those, and what they say.
// [Four numbers to a texel are added up in the order they had when one pass did it all, so that what is said of a sky is the same to the last bit.]
import { TEXTURED_AT } from './textured.js';

export const MOST_READS = 300;

// How light a place may be and still carry a pattern. From uCeiling on it fades over 0.12. In a room it fades from 0.84 to 0.92, since
// pale walls are at 0.7 to 0.9 and lamps and windows at 0.91 and more. Where a good part of the frame is a white wall as light as a
// lamp, it fades from 0.93 to 0.99, and the lamps in it take the pattern too. `room` is the last of what `frameSays` says.
export const CEILING_GLSL = `
float underCeiling(float lightness, float ceiling, float room) {
  vec2 fade = vec2(ceiling, ceiling + 0.12);
  fade = mix(fade, max(fade, mix(vec2(0.84, 0.92), vec2(0.93, 0.99), max(room - 1.0, 0.0))), min(room, 1.0));
  return 1.0 - smoothstep(fade.x, fade.y, lightness);
}`;

const LIT = 12, LOWER_WIDE = LIT + 288;            // LOWER: the texels of lightness, and of roughness
const ROWS = 8, EDGE_WIDE = ROWS + 2;              // EDGE: the top edge for the sky, ROWS of it for the room, and the ground's roughness
// Enough places that a frame a moment later says the same: at 48 by 32 a lamp slipped between them, and the guess shook.
const WIDE = 128, HIGH = 72, UNLIKE = 72, SCAN_WIDE = WIDE + HIGH + UNLIKE;   // SCAN: the columns, the rows, and how unlike the top the lower half is

const PLACES = `
uniform sampler2D uNear;
uniform sampler2D uTextured;
out vec4 outColour;
${TEXTURED_AT}
/** Blue's share of the light less red's: above 0 for a blue sky, 0 for grey, below it for a warm wall or a sunset. */
float coolness(vec3 light) { return (light.b - light.r) / (light.r + light.g + light.b + 1e-6); }
/** Place n of the lower half, with so many places to a row. */
ivec2 lowerPlace(int n, int wide) {
  return ivec2(vec2(textureSize(uNear, 0)) * vec2((float(n % wide) + 0.5) / float(wide), 0.5 + (float(n / wide) + 0.5) / float(wide)));
}
`;

const GROUND_GLSL = `
uniform sampler2D uLower;
/** The ground's lightness. */
float groundOf() {
  float sum = 0.0;
  for (int i = 0; i < ${LIT}; i++) sum += texelFetch(uLower, ivec2(i, 0), 0).r;
  return max(sum / 1152.0, 1e-3);
}
`;

const TOP_GLSL = `
uniform sampler2D uEdge;
/** The top edge as the room's guess has it: how much of it is plain (x), how light (y) and how cool (z) that part is. */
vec3 topOf() {
  vec3 sum = vec3(0.0);
  for (int i = 1; i <= ${ROWS}; i++) sum += texelFetch(uEdge, ivec2(i, 0), 0).rgb;
  return vec3(sum.x, sum.yz / max(sum.x, 1e-3));
}
`;

const LOWER = `
${PLACES}
float rough(int n) { return texturedAt(uTextured, vec2(lowerPlace(n, 48))); }
void main() {
  int part = int(gl_FragCoord.x), n = 4 * (part - ${LIT});
  outColour = vec4(0.0);
  if (part < ${LIT}) for (int i = 96 * part; i < 96 * (part + 1); i++) outColour.r += texelFetch(uNear, lowerPlace(i, 48), 0).a;
  else outColour = vec4(rough(n), rough(n + 1), rough(n + 2), rough(n + 3));
}`;

// How much of the top edge is plain and not darker than the ground (r), and the sums of how light (g) and how cool (b) that part is. The
// first texel has three rows of 48 places, for the sky, and the next ROWS a row of WIDE each, for the room. The last has the sum of the roughness (r).
const EDGE = `
${PLACES}
${GROUND_GLSL}
void main() {
  int part = int(gl_FragCoord.x), wide = part == 0 ? 48 : ${WIDE};
  vec3 sum = vec3(0.0);
  if (part > ${ROWS}) {
    for (int i = ${LIT}; i < ${LOWER_WIDE}; i++) {
      vec4 four = texelFetch(uLower, ivec2(i, 0), 0);
      sum.r = sum.r + four.r + four.g + four.b + four.a;
    }
  } else {
    vec2 size = vec2(textureSize(uNear, 0));
    float ground = groundOf();
    for (int y = 0; y < (part == 0 ? 3 : 1); y++) for (int x = 0; x < wide; x++) {
      float down = part == 0 ? 0.02 + 0.03 * float(y) : 0.1 * (float(part) - 0.5) / ${ROWS.toFixed(1)};
      // Each is divided by a number written out. Divided by one worked out here, a place on the line between two texels fell on the other.
      float across = part == 0 ? (float(x) + 0.5) / 48.0 : (float(x) + 0.5) / ${WIDE.toFixed(1)};
      ivec2 p = ivec2(size * vec2(across, down));
      vec4 near = texelFetch(uNear, p, 0);
      float w = (1.0 - texturedAt(uTextured, vec2(p))) * smoothstep(0.75, 0.9, near.a / ground);
      sum += w * vec3(1.0, near.a, coolness(near.rgb));
    }
  }
  outColour = vec4(sum, 1.0);
}`;

const SCAN = `
${PLACES}
${GROUND_GLSL}
${TOP_GLSL}
/** How far a place is as light as the top edge, and plain. */
float likeTop(float even, float lightness, float top) {
  float a = lightness / max(top, 1e-3);
  return even * smoothstep(0.8, 0.95, a) * (1.0 - smoothstep(1.05, 1.15, a));
}
/** How far place n of the lower half is unlike the top: rough, or of another lightness. */
float unlike(int n, float top) {
  ivec2 p = lowerPlace(n, 24);
  return max(texturedAt(uTextured, vec2(p)), smoothstep(0.08, 0.2, abs(texelFetch(uNear, p, 0).a - top) / max(top, 1e-3)));
}
void main() {
  vec2 size = vec2(textureSize(uNear, 0));
  int part = int(gl_FragCoord.x);
  outColour = vec4(0.0);
  if (part < ${WIDE}) {
    // A column: what is like the top edge (r), the part of it joined to that edge (g), and as much of each in the lower half (b, a).
    float top = topOf().y, run = 1.0;
    for (int y = 0; y < ${HIGH}; y++) {
      ivec2 p = ivec2(size * vec2((float(part) + 0.5) / ${WIDE.toFixed(1)}, (float(y) + 0.5) / ${HIGH.toFixed(1)}));
      float like = likeTop(1.0 - texturedAt(uTextured, vec2(p)), texelFetch(uNear, p, 0).a, top);
      run *= mix(0.8, 1.0, smoothstep(0.0, 0.5, like));   // like it nearly all the way up
      outColour += like * vec4(1.0, run, 2 * y >= ${HIGH} ? vec2(1.0, run) : vec2(0.0));
    }
  } else if (part < ${WIDE + HIGH}) {
    // A row: how much of it is light and plain (r), how far the colour of that differs along the row (g), its lightest things (b), and
    // what is as white as a lamp and plain (a).
    float ground = groundOf(), c1 = 0.0, c2 = 0.0;
    for (int x = 0; x < ${WIDE}; x++) {
      ivec2 p = ivec2(size * vec2((float(x) + 0.5) / ${WIDE.toFixed(1)}, (float(part - ${WIDE}) + 0.5) / ${HIGH.toFixed(1)}));
      vec4 near = texelFetch(uNear, p, 0);
      float even = 1.0 - texturedAt(uTextured, vec2(p)), c = coolness(near.rgb), w = even * smoothstep(0.9, 1.1, near.a / ground);
      c1 += w * c;
      c2 += w * c * c;
      outColour += vec4(w, 0.0, pow(near.a, 16.0), even * smoothstep(0.84, 0.88, near.a) * (1.0 - smoothstep(0.95, 0.98, near.a)));
    }
    outColour.g = c2 - c1 * c1 / max(outColour.r, 1e-3);
  } else {
    vec4 first = texelFetch(uEdge, ivec2(0), 0);
    float top = first.g / max(first.r, 1e-3);
    int n = 4 * (part - ${WIDE + HIGH});
    outColour = vec4(unlike(n, top), unlike(n + 1, top), unlike(n + 2, top), unlike(n + 3, top));
  }
}`;

const LAST = `
uniform sampler2D uScan;
out vec4 outColour;
${GROUND_GLSL}
${TOP_GLSL}
vec4 sumOf(int first, int count) {
  vec4 sum = vec4(0.0);
  for (int i = first; i < first + count; i++) sum += texelFetch(uScan, ivec2(i, 0), 0);
  return sum;
}
void main() {
  vec4 first = texelFetch(uEdge, ivec2(0), 0);
  float rough = texelFetch(uEdge, ivec2(${EDGE_WIDE - 1}, 0), 0).r / 1152.0, plain = first.r, top = first.g / max(plain, 1e-3), cool = first.b / max(plain, 1e-3);
  // How much of the lower half is unlike the top: a frame that is all one wall, or all one cloud, has no sky to spare.
  float unlike = 0.0;
  for (int i = ${WIDE + HIGH}; i < ${SCAN_WIDE}; i++) {
    vec4 four = texelFetch(uScan, ivec2(i, 0), 0);
    unlike = unlike + four.r + four.g + four.b + four.a;
  }
  // Warmth counts against a sky only over a smooth floor: over rough ground a warm pale top is left clean too.
  float pale = smoothstep(0.15, 0.35, plain / 144.0) * smoothstep(0.15, 0.35, unlike / 288.0)
    * max(smoothstep(-0.045, -0.01, cool), smoothstep(0.6, 0.8, rough));

  // Is it a room? A sky is about the lightest thing in its frame, is not warm, and stops at the horizon. A room's wall is outshone
  // by a lamp or a window, or is warm, or runs on down past the middle as light as at the top, or is lamplit here and daylit
  // there. The signs are added up, so that a frame which lacks one can still be told, and the guess turns over slowly in a pan.
  vec3 edge = topOf();
  vec4 columns = sumOf(0, ${WIDE}), rows = sumOf(${WIDE}, ${HIGH});
  float spread = sqrt(max(0.0, rows.g) / max(rows.r, 1e-3));
  float lightest = pow(rows.b / ${(WIDE * HIGH).toFixed(1)}, 1.0 / 16.0);   // a mean that a lamp raises by degrees as it comes into the frame
  float sky = edge.y / max(lightest, 1e-3) + 2.0 * clamp(edge.z, -0.1, 0.3) - columns.a / max(columns.g, 1e-3)
    - 0.3 * columns.b / max(columns.r, 1e-3) - 2.0 * min(spread, 0.15);
  // A top edge with no plain part says nothing, as of a wood or a street under trees, and such a frame is no room. Nor is one over
  // ground as rough as moss.
  float known = smoothstep(0.0, 0.05, edge.x / ${(WIDE * ROWS).toFixed(1)});
  float room = known * (1.0 - smoothstep(0.5, 0.68, sky)) * (1.0 - smoothstep(0.88, 0.96, rough));
  if (room < 0.002) room = 0.0;   // nobody sees so little of a guess, and it moved single bytes outdoors
  outColour = vec4(groundOf(), pale, top, room * (1.0 + smoothstep(0.1, 0.3, rows.a / ${(WIDE * HIGH).toFixed(1)})));
}`;

/** The four programs of the guess. An effect makes them as it starts, so that no frame waits for them in the middle of a come-up. */
export const framePrograms = (gpu) => ({
  lower: gpu.program('frame/lower', LOWER),
  edge: gpu.program('frame/edge', EDGE),
  scan: gpu.program('frame/scan', SCAN),
  last: gpu.program('frame/last', LAST),
});

/** What the frame says, drawn into `target`, a texture of one texel: from its light and lightness (`near`) and how textured it is (`textured`, TEXTURED's map). */
export function frameSays(gpu, programs, near, textured, target) {
  const [lower, edge, scan] = [LOWER_WIDE, EDGE_WIDE, SCAN_WIDE].map((wide) => gpu.acquire(wide, 1, 'rgba32f'));   // sums, which a half float rounds
  const inputs = { uNear: near, uTextured: textured };
  gpu.pass({ program: programs.lower, inputs, target: lower });
  gpu.pass({ program: programs.edge, inputs: { ...inputs, uLower: lower }, target: edge });
  gpu.pass({ program: programs.scan, inputs: { ...inputs, uLower: lower, uEdge: edge }, target: scan });
  gpu.pass({ program: programs.last, inputs: { uLower: lower, uEdge: edge, uScan: scan }, target });
  for (const texture of [lower, edge, scan]) gpu.release(texture);
}
