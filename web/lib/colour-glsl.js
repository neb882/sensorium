// The colour conversions of sensorium/colour.py, as shader source that effect modules put into their shaders.
// Frames between effects are sRGB-encoded; an effect that needs linear light converts and converts back.

export const COLOUR_GLSL = `
const vec3 LUMINANCE = vec3(0.2126, 0.7152, 0.0722);

vec3 srgbToLinear(vec3 srgb) {
  vec3 low = srgb / 12.92;
  vec3 high = pow((max(srgb, vec3(0.04045)) + 0.055) / 1.055, vec3(2.4));
  return mix(high, low, lessThanEqual(srgb, vec3(0.04045)));
}

vec3 linearToSrgb(vec3 linear) {
  vec3 low = linear * 12.92;
  vec3 high = 1.055 * pow(max(linear, vec3(0.0031308)), vec3(1.0 / 2.4)) - 0.055;
  return mix(high, low, lessThanEqual(linear, vec3(0.0031308)));
}
`;
