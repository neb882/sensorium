// A made-up prototype, for the tests of the prototype machinery (HK-02, web/lib/prototypes.js). It darkens the picture by
// `amount`. It is not in web/effects/index.js and not in web/prototypes.json, so the page never offers it.
export const prototype = true;

export default {
  name: 'test-prototype',
  prototype,
  title: 'Test prototype',
  summary: 'Darkens the picture (and 10 percent more whenever it is run, so that an effect run at intensity 0 shows). Made up, for a test.',
  flicker: false,
  built_to: 'nothing: it is a stand-in',
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How dark.', strength: true },
    { name: 'tint', low: 0, high: 1, default: 0.5, does: 'How blue the dark is.', strength: false },
  ],
  create(gpu) {
    const program = gpu.program(
      'test-prototype',
      'uniform sampler2D uImage; uniform float uAmount; uniform float uTint; out vec4 outColour; void main() { vec3 c = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb; outColour = vec4(mix(c, vec3(0.0, 0.0, uTint), uAmount) * 0.9, 1.0); }',
    );
    return {
      apply({ input, output, values }) {
        gpu.pass({ program, inputs: { uImage: input }, uniforms: { uAmount: values.amount, uTint: values.tint }, target: output });
      },
      dispose() {},
    };
  },
};
