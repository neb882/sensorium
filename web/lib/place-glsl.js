// The place weight of sensorium/effects/stepped_copies.py (`place_weight`) as shader source, written again for
// symmetrical texture repetition (WB-12), which keeps away from the middle of the frame with it. Stepped copies has
// its own copy of the same arithmetic inside its module and is not changed by this file.
//
// `placeWeight(here, size, place)`: `here` is the pixel's place in pixels from the top left (the pixel's index, so
// the pixel at the left edge is at 0), `size` the frame's width and height. `m` is 1 at the centre and 0 on every
// edge (an axis one pixel long counts as the centre, and is never divided by its length less one), `u` its smooth
// step. For `place` from 0 to 1 the weight is `1 - place * (1 - u)`, and for `place` from -1 to 0 it is `1 + place * u`.
export const PLACE_GLSL = `
float placeWeight(vec2 here, vec2 size, float place) {
  float mx = 1.0;
  float my = 1.0;
  if (size.x > 1.0) mx = 1.0 - abs(2.0 * here.x / (size.x - 1.0) - 1.0);
  if (size.y > 1.0) my = 1.0 - abs(2.0 * here.y / (size.y - 1.0) - 1.0);
  float m = min(mx, my);
  float u = m * m * (3.0 - 2.0 * m);
  return place >= 0.0 ? 1.0 - place * (1.0 - u) : 1.0 + place * u;
}
`;
