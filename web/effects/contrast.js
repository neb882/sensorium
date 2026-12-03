// Contrast, as sensorium/effects/contrast.py does it: each channel's value `v` goes through one curve that keeps 0, 1
// and `pivot` where they are and has the slope 2 ** amount at `pivot`. With k = 2 ** amount - 1 and
// bias(t) = t / (k * (1 - t) + 1), a value at or below `pivot` becomes pivot * bias(v / pivot), and one above it
// 1 - (1 - pivot) * bias((1 - v) / (1 - pivot)).
//
// Unlike every other module, this shader has no srgbToLinear: the Python's `apply` takes the curve on the
// sRGB-encoded values themselves (frame / 255), and the page hands a shader the same kind of numbers (the 8-bit
// upload, then RGBA32F of encoded values between effects). `k` is worked out in script, in 64-bit, and handed as a
// uniform. At `amount` 0 the page skips the effect before it reaches this module (`isOff` in lib/profile.js:
// `amount` is the effect's only strength parameter), so the module has no copy of its own for it.
// The name, range and default of `amount` and `pivot` are in web/effects.json, not here.

const FRAGMENT = `
uniform sampler2D uImage;
uniform float uK;      // 2 ** amount - 1
uniform float uPivot;
out vec4 outColour;

float bias(float t) {
  return t / (uK * (1.0 - t) + 1.0);
}

// Each half is worked out on an argument held to 1, and v <= pivot chooses the lower, as the Python does. (Neither can
// be seen in the pixels: the half not chosen is thrown away exactly, and the halves meet at the pivot.)
float curve(float v) {
  float below = uPivot * bias(min(v / uPivot, 1.0));
  float above = 1.0 - (1.0 - uPivot) * bias(min((1.0 - v) / (1.0 - uPivot), 1.0));
  return v <= uPivot ? below : above;
}

void main() {
  vec3 v = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb;
  outColour = vec4(curve(v.r), curve(v.g), curve(v.b), 1.0);
}`;

/** `k` of the Python's `curve`, in 64-bit: 2 ** amount - 1. */
export function curveK(amount) {
  return 2.0 ** amount - 1.0;
}

export default {
  name: 'contrast',
  create(gpu) {
    const program = gpu.program('contrast', FRAGMENT);
    return {
      apply({ input, output, values }) {
        gpu.pass({ program, inputs: { uImage: input }, uniforms: { uK: curveK(values.amount), uPivot: values.pivot }, target: output });
      },
      dispose() {},
    };
  },
};
