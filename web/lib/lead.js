// One field of patches that two effects share, so that in each patch of a surface one pattern leads and the other gives way (DR-23).
// `surface-relief` draws its ridges where the field is low and `surface-geometry` its tiles where it is high. Between the two the ridges fade as
// the tiles come, so that no strip is bare; the ridges cut no figure of the tiles, so the two overlap by about a figure there.
// Where two patches of tiles meet, their figures are cut at the border instead, since no ridges fill a bare strip there.
//
// The field is smooth noise in the scene, about CELL of the height from one patch to the next. Its seed is the same for every effect of a
// render: the renderer hands it to each beside the effect's own (`shared` in lib/render.js), made from the version.
// It needs HASH_GLSL. Every figure is guessed.
export const CELL = 0.42;

export const LEAD_GLSL = `
uniform float uLead;       // how far the two keep apart: 0 not at all
uniform int uShared;
float leadChance(ivec2 cell) { return float(grainHash(cell.x, cell.y, 0, uShared, 40)) / 4294967296.0; }
/** Which leads at s, a point of the scene in heights: 0 the ridges, 1 the tiles, half at the middle of the border. */
float leadAt(vec2 s) {
  vec2 q = s / ${CELL.toFixed(3)}, f = fract(q);
  ivec2 c = ivec2(floor(q));
  f = f * f * (3.0 - 2.0 * f);
  // A chessboard under the chance, so that any part of the frame has both.
  float corner[4];
  for (int k = 0; k < 4; k++) {
    ivec2 at_ = c + ivec2(k % 2, k / 2);
    corner[k] = 0.6 * leadChance(at_) + (((at_.x + at_.y) & 1) == 0 ? 0.4 : 0.0);
  }
  return smoothstep(0.32, 0.68, mix(mix(corner[0], corner[1], f.x), mix(corner[2], corner[3], f.x), f.y));
}
// The share each keeps there.
float ridgesKeep(vec2 s) { return 1.0 - uLead * smoothstep(0.4, 0.6, leadAt(s)); }
float tilesKeep(vec2 s) { return 1.0 - uLead * (1.0 - smoothstep(0.4, 0.55, leadAt(s))); }
`;
