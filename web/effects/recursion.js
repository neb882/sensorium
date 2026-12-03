// Recursion, as sensorium/effects/recursion.py does it: the frame shown again inside itself as a tunnel of nested
// copies. Copy j (a real number) is the frame made scale ** j as large and turned by j * turn degrees about the centre
// point (x, y as parts of the width and height), clockwise on the screen for a turn above 0, and darkened by
// fade ** j (none while j is under 0). The copies j = phase - 1, phase, phase + 1, ... while j is under `copies` are
// laid outermost first, each over the ones before, with a weight of copies - j held to 0 to 1 (so the deepest is laid
// by its part, which makes the tunnel loop), and with its edge drawn over one pixel just outside the frame's own
// rectangle. A copy's read is of the picture in linear light with the mirrored edge (lib/warp-glsl.js). The tunnel is
// mixed into the frame by `amount` in linear light. The phase is (pull * seconds) mod 1, worked out in script in 64-bit
// as the Python does; a still picture is at 0 seconds, so at phase 0. The first copy's turn, size and darkening are
// worked out in script in 64-bit, and each next copy's from the one before by one multiplication (`copySteps`). The
// loop runs at most 25 times (copies up to 24, and the copy one step outside the frame). With `feather` above 0 (FX-34)
// each copy fades to nothing at its edge: a smooth step of its depth inside a rectangle with corners rounded by
// `feather`, the pixel's part of the way from the centre point to the copy's edge measured along the width and the
// height; and the outermost copy is laid by its part, the phase, so that the tunnel still loops. It holds no state. The name, range and default of each parameter are in
// web/effects.json, not here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { WARP_GLSL, TO_LINEAR_FRAGMENT } from '../lib/warp-glsl.js';

const FRAGMENT = `
uniform sampler2D uLinear;
uniform float uAmount;
uniform float uCopies;
uniform float uPhase;
uniform vec2 uFirstTurn; // (cos, sin) of the first copy's turn, (phase - 1) * turn
uniform vec2 uStepTurn;  // (cos, sin) of one step's turn
uniform float uFirstGrow; // scale ** -(phase - 1): from the first copy back to the frame
uniform float uStepGrow; // 1 / scale
uniform float uFirstFade; // fade ** phase: the second copy's darkening (the first, j under 0, is not darkened)
uniform float uFade;
uniform vec2 uCentre;    // the centre point, in pixels
uniform float uFeather;  // 0: copies whole to their edges, as before FX-34
out vec4 outColour;
${COLOUR_GLSL}
${WARP_GLSL}
// How much of a copy shows at the point p of the frame it reads (feathering() in the Python).
float feathering(vec2 p, vec2 last) {
  vec2 span = vec2(p.x >= uCentre.x ? last.x - uCentre.x : uCentre.x, p.y >= uCentre.y ? last.y - uCentre.y : uCentre.y);
  vec2 way = abs(p - uCentre) / max(span, vec2(1e-9));
  vec2 q = way - (1.0 - uFeather);
  float edge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uFeather;
  float t = clamp(-edge / uFeather, 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec2 size = vec2(textureSize(uLinear, 0));
  vec2 last = size - 1.0;
  vec2 d = vec2(here) - uCentre;
  vec3 own = texelFetch(uLinear, here, 0).rgb;
  vec3 light = own;
  // Each copy's turn, size and darkening are the previous copy's stepped on by one multiplication: the graphics
  // card's own cos, sin and exp are not exact enough to put the rings' edges where the Python puts them.
  vec2 turn = uFirstTurn;
  float grow = uFirstGrow;
  float dark = 1.0;
  for (int k = 0; k < 26; k++) {
    float j = uPhase - 1.0 + float(k);
    if (j >= uCopies) break;
    if (k == 1) dark = uFirstFade;
    else if (k > 1) dark *= uFade;
    float weight = min(uCopies - j, 1.0);
    if (uFeather > 0.0 && k == 0) weight *= uPhase;
    vec2 p = uCentre + grow * vec2(turn.x * d.x + turn.y * d.y, turn.x * d.y - turn.y * d.x);
    vec2 room = min(p, last - p);
    float inside = min(room.x, room.y) / grow;
    float cover = clamp(1.0 + inside, 0.0, 1.0) * weight;
    if (uFeather > 0.0) cover *= feathering(p, last);
    if (cover > 0.0) light = light * (1.0 - cover) + sampleMirrored(uLinear, p) * dark * cover;
    turn = vec2(turn.x * uStepTurn.x - turn.y * uStepTurn.y, turn.y * uStepTurn.x + turn.x * uStepTurn.y);
    grow *= uStepGrow;
  }
  vec3 mixed = own * (1.0 - uAmount) + light * uAmount;
  outColour = vec4(clamp(linearToSrgb(mixed), 0.0, 1.0), 1.0);
}`;

/** How far the copies have flowed inward at `seconds`, as a part of one step (`phase_at` in the Python). */
export const phaseAt = (seconds, pull) => (pull * seconds) % 1;

/** The numbers the shader steps the copies by, worked out in 64-bit as the Python works out each copy's. */
export function copySteps(values, phase) {
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const first = radians((phase - 1) * values.turn);
  const step = radians(values.turn);
  return {
    uPhase: phase,
    uFirstTurn: [Math.cos(first), Math.sin(first)],
    uStepTurn: [Math.cos(step), Math.sin(step)],
    uFirstGrow: values.scale ** -(phase - 1),
    uStepGrow: 1 / values.scale,
    uFirstFade: values.fade ** phase,
    uFade: values.fade,
  };
}

export default {
  name: 'recursion',
  create(gpu) {
    const toLinear = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    const program = gpu.program('recursion', FRAGMENT);
    return {
      apply({ input, output, values, info, width, height }) {
        const linear = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        gpu.pass({
          program,
          inputs: { uLinear: linear },
          uniforms: {
            uAmount: values.amount,
            uCopies: values.copies,
            ...copySteps(values, phaseAt(info.seconds, values.pull)),
            uCentre: [values.x * (width - 1), values.y * (height - 1)],
            uFeather: values.feather ?? 0,
          },
          target: output,
        });
        gpu.release(linear);
      },
      dispose() {},
    };
  },
};
