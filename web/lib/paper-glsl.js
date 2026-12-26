// A sheet of paper on a wall, as shader source: the page of the dream behind closed eyes (`internal-hallucination`, FX-91) and
// the pages of `projections` with `paper` (FX-109). Pieces of text and not functions, so that the dream's shader is to the
// letter what it was before they were shared (tests/internal-hallucination.test.mjs holds it).

/** Marks in rows, as `writing(q, soft)`: q from 0 to 1 across and down the sheet, `soft` how soft a stroke's edge is. The shader
 *  has the uniform `uWriting`, the number the marks are drawn from, and HASH_GLSL. */
export const MARKS_GLSL = `// Marks in rows that look like writing and are none: up to three strokes in each cell, by the hash.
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
}`;

/** The sheet's edge and its shadow: from `q` and `px` (a pixel, in parts of the sheet) it makes `inside` (0 to 1) and darkens
 *  `c`, the picture, where the shadow falls beside the sheet. */
export const SHEET_EDGE_GLSL = `    vec2 in2 = smoothstep(-px, px, q) * (1.0 - smoothstep(1.0 - px, 1.0 + px, q));
    float inside = in2.x * in2.y;
    vec2 s = smoothstep(vec2(-0.05), vec2(0.05), q - 0.03) * (1.0 - smoothstep(vec2(0.97), vec2(1.07), q - 0.03));
    c *= 1.0 - 0.35 * s.x * s.y * (1.0 - inside); // its shadow on the wall`;

/** `paper`, the colour of the bare sheet, from `light`, the light of the wall round it: as light as that wall and a little more,
 *  less coloured, never over 0.9. In sRGB, as the picture is. The shader has LUM. */
export const SHEET_PAPER_GLSL = `      float l = dot(light, LUM);
      vec3 paper = min(mix(vec3(l), light, 0.4) * 1.2 + 0.06, vec3(0.9)) * vec3(1.0, 0.98, 0.91);`;
