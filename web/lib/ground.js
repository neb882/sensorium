// FX-59, a look trial, never merged: the pattern of `drifting` and `symmetrical-texture-repetition` drawn on a floor below
// a horizon. On with `?ground=1` in the address. The horizon is at 0.45 of the height from the top. With v 0 on the
// horizon and 1 on the bottom row, the pattern is s = 0.3 + 0.7 v of today's size across and flattened down by s again.
// Above the horizon it keeps the horizon's size (0.3) and stands square to the screen. The ground row of a screen row is
// the integral of 1 / s^2 down from the horizon, in closed form.
export const GROUND = (() => {
  try { return new URLSearchParams(globalThis.location?.search ?? '').get('ground') === '1'; } catch { return false; }
})();

export const HORIZON = 0.45;

/** The uniforms GROUND_GLSL reads, for a frame of this size. */
export function groundUniforms(width, height) {
  const horizon = HORIZON * height;
  return { uGround: GROUND, uHorizonY: horizon, uDepth: height - 1 - horizon, uMidX: (width - 1) / 2 };
}

// Points in pixels, x to the right and y down from the top row.
export const GROUND_GLSL = `
uniform bool uGround;
uniform float uHorizonY;
uniform float uDepth;
uniform float uMidX;
const float GROUND_NEAR = 0.3;
const float GROUND_GROW = 0.7;
float groundS(float y) {
  return y <= uHorizonY ? GROUND_NEAR : GROUND_NEAR + GROUND_GROW * (y - uHorizonY) / uDepth;
}
// The screen point's place on the ground.
vec2 toGround(vec2 p) {
  if (p.y <= uHorizonY) return vec2(uMidX + (p.x - uMidX) / GROUND_NEAR, uHorizonY + (p.y - uHorizonY) / GROUND_NEAR);
  float s = groundS(p.y);
  return vec2(uMidX + (p.x - uMidX) / s, uHorizonY + uDepth / GROUND_GROW * (1.0 / GROUND_NEAR - 1.0 / s));
}
// The screen point of a place on the ground (the inverse of toGround).
vec2 fromGround(vec2 g) {
  if (g.y <= uHorizonY) return vec2(uMidX + (g.x - uMidX) * GROUND_NEAR, uHorizonY + (g.y - uHorizonY) * GROUND_NEAR);
  float s = 1.0 / max(1.0 / GROUND_NEAR - GROUND_GROW * (g.y - uHorizonY) / uDepth, 0.05);
  return vec2(uMidX + (g.x - uMidX) * s, uHorizonY + (s - GROUND_NEAR) / GROUND_GROW * uDepth);
}
// How a move on the ground shows on the screen at row y: s across and s * s down below the horizon, 0.3 both ways above.
vec2 groundScale(float y) {
  float s = groundS(y);
  return y <= uHorizonY ? vec2(GROUND_NEAR) : vec2(s, s * s);
}
`;
