// Tunnel (FX-48), a page prototype (HK-02): the scene itself bent onto the walls of a round tunnel that the view flies
// down. A plain name: the Effect Index has no entry under it. It is built to reported accounts of passing through a
// tunnel on the way into a DMT breakthrough, by the owner's word of 2026-12-06; sources for them are asked for in exchange
// request 043 (docs/exchange/). Every figure here is guessed.
//
// How it is drawn. Each pixel is at a distance r from the centre (x, y as parts of the width and height) and at an angle
// round it. With R the distance from the centre to the frame's farthest corner, l = log(r / R) is 0 at that corner and
// falls toward the centre. The picture is read, in linear light, at the pixel's own angle (turned a little, below) and
// at the distance R * exp(lambda), for two layers i = 0 and 1:
//
//   lambda_i = squeeze * l + shift - depth * f_i,   f_i = fract(speed * seconds + i / 2 - l / length)
//
// `squeeze` falls from 1 (at bend 0) as bend rises: the scene's middle is drawn in toward a far point and its outer
// parts are stretched along lines from the centre, more toward the frame's edge. `shift` moves the read in from the
// corners to a ring inside the frame, so that at bend 1 the walls are made of a ring of the scene round its middle and
// almost no read leaves the picture. `depth` grows from 0 with bend: it is how far one layer's read moves over one
// length of wall. f_i, the layer's place, runs from 0 to 1 over a length of wall and over 1 / speed seconds; the two
// layers are half a length apart, and each is weighed by sin(pi * f_i) squared, which is 0 where its place wraps and
// sums to 1 over the two. So the walls repeat along the depth with no line where one copy meets the next, and at a low
// bend, where depth is small, the two layers lie almost on the scene itself and no double picture shows. Reading at the
// pixel's own angle leaves no seam at any angle round the centre. The flight's place is fract(speed * seconds), worked
// out in script in 64-bit; what grows with bend is only how far a read moves for that place, so a bend that changes from
// frame to frame moves nothing suddenly. The walls turn by `turn` degrees a second at bend 1: each layer is turned by
// turn / speed degrees times its place (and by depth's share of its value at bend 1), so the turn too is held in the
// place and wraps unseen.
//
// Toward the far end the walls darken (`far`, a fog that grows with bend, whole inside a disc `end` of the height across
// at bend 1), and where one pixel would read many of the scene's pixels (the far end, where the walls are drawn small)
// the read is taken from a copy of the picture averaged in boxes of a ninetieth of the height, so the far end does not
// sparkle. At bend 0 the input is handed on unchanged (a plain copy). A still picture, and a first frame, are drawn at
// seconds 0. It holds no state: the same frame at the same seconds gives the same pixels. The scene is not mirrored;
// only a read that leaves the picture is mirrored at the edge it left (lib/warp-glsl.js).
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { WARP_GLSL, TO_LINEAR_FRAGMENT } from '../lib/warp-glsl.js';

export const prototype = true;

/** The shape of the tunnel at a bend, all guessed: squeeze, shift and depth (in log units of distance), and the fog's
 *  share. `length` is one length of wall in log units of the screen's distance from the centre. */
export const LENGTH = 0.8;
export function shapeAt(bend) {
  const b = Math.min(Math.max(bend, 0), 1);
  const ease = b * b * (3 - 2 * b);
  return {
    squeeze: 1 - 0.9 * ease,
    shift: -0.85 * ease,
    depth: 0.5 * b * b,
    fog: ease,
  };
}

/** The flight's place at `seconds`, 0 to 1 (64-bit, in script). */
export const placeAt = (seconds, speed) => {
  const v = speed * seconds;
  return v - Math.floor(v);
};

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  outColour = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0);
}`;

const TO_LINEAR_SMALL = `
uniform sampler2D uImage;
uniform int uStep;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 size = textureSize(uImage, 0);
  ivec2 corner = ivec2(gl_FragCoord.xy) * uStep;
  vec3 sum = vec3(0.0);
  float count = 0.0;
  for (int y = 0; y < uStep; y++) {
    for (int x = 0; x < uStep; x++) {
      ivec2 at = corner + ivec2(x, y);
      if (at.x < size.x && at.y < size.y) {
        sum += srgbToLinear(texelFetch(uImage, at, 0).rgb);
        count += 1.0;
      }
    }
  }
  outColour = vec4(sum / max(count, 1.0), 1.0);
}`;

const FRAGMENT = `
uniform sampler2D uLinear;
uniform sampler2D uSmall;
uniform float uStep;      // the small copy's box, in pixels
uniform vec2 uCentre;     // in pixels
uniform float uReach;     // R: the distance from the centre to the farthest corner, in pixels
uniform float uHeight;
uniform float uSqueeze;
uniform float uShift;
uniform float uDepth;
uniform float uLength;
uniform float uPlace;     // fract(speed * seconds)
uniform float uTwist;     // radians a layer turns over its whole place
uniform float uFog;       // far times the fog's share at this bend
uniform float uEnd;       // the far end's radius, in pixels
out vec4 outColour;
${COLOUR_GLSL}
${WARP_GLSL}
const float PI = 3.14159265358979;

vec3 readAt(vec2 d, float r, float lambda, float turn) {
  float c = cos(turn);
  float s = sin(turn);
  float scale = exp(lambda) * uReach / r;
  vec2 p = uCentre + scale * vec2(c * d.x - s * d.y, s * d.x + c * d.y);
  // How many of the scene's pixels one pixel spans along the ring: past about two, the boxed copy takes over.
  float spread = scale;
  float coarse = smoothstep(1.5, 0.5 * uStep + 1.5, spread);
  vec3 sharp = coarse < 1.0 ? sampleMirrored(uLinear, p) : vec3(0.0);
  vec3 soft = coarse > 0.0 ? sampleMirrored(uSmall, (p - 0.5 * (uStep - 1.0)) / uStep) : vec3(0.0);
  return mix(sharp, soft, coarse);
}

void main() {
  vec2 here = vec2(ivec2(gl_FragCoord.xy)); // the pixel's place by its index, as the centre is given
  vec2 d = here - uCentre;
  float r = max(length(d), 0.5);
  float l = log(r / uReach);
  vec3 light = vec3(0.0);
  for (int i = 0; i < 2; i++) {
    float f = fract(uPlace + 0.5 * float(i) - l / uLength);
    float w = sin(PI * f);
    w *= w;
    float lambda = uSqueeze * l + uShift - uDepth * f;
    light += w * readAt(d, r, lambda, uTwist * f);
  }
  // The fog: none far out, whole inside the far end's disc, smooth in the log of the distance between.
  float g = clamp((log(r / uEnd)) / 2.6, 0.0, 1.0);
  float fog = uFog * (1.0 - g * g * (3.0 - 2.0 * g));
  // Darkened in linear light by (1 - fog) to the power 2.2, so that far reads as an even darkening to the eye.
  light *= pow(1.0 - fog, 2.2);
  outColour = vec4(clamp(linearToSrgb(light), 0.0, 1.0), 1.0);
}`;

export default {
  name: 'tunnel',
  prototype,
  index: null, // the Effect Index entry's address, or null for a plain name (WB-45)
  title: 'Tunnel',
  summary:
    'The scene bent onto the walls of a round tunnel that the view flies down: its outer parts stream outward along lines from the centre, its middle draws away toward a far point, and at the strongest the whole frame is walls made of the scene\'s own colours, repeating along the depth, turning slowly and darkening toward the far end. Every figure is guessed.',
  flicker: false,
  built_to:
    'reported accounts of going through a tunnel on the way into a DMT breakthrough, by the owner\'s word of 2026-12-06; sources asked for in exchange request 043',
  params: [
    { name: 'bend', low: 0, high: 1, default: 0, does: 'How far the scene is bent into the tunnel. At 0 nothing changes.', strength: true },
    { name: 'speed', low: 0, high: 4, default: 0.6, does: 'The flight: how many of the wall\'s lengths pass in a second (one length is the stretch of wall between one copy of the scene and the next).', steady: true },
    { name: 'turn', low: -30, high: 30, default: 4, does: 'The walls\' turn about the centre, in degrees a second at `bend` 1.' },
    { name: 'far', low: 0, high: 1, default: 0.6, does: 'How dark the walls get toward the far end (a fog). At 0 they keep their light.' },
    { name: 'end', low: 0.03, high: 0.3, default: 0.08, does: 'The far end\'s size at `bend` 1, across, as a part of the frame\'s height.' },
    { name: 'x', low: 0, high: 1, default: 0.5, does: 'The centre, across the width from the left.' },
    { name: 'y', low: 0, high: 1, default: 0.5, does: 'The centre, down the height from the top.' },
  ],
  create(gpu) {
    const copy = gpu.program('tunnel/copy', COPY);
    const toLinear = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    const toSmall = gpu.program('tunnel/to-small', TO_LINEAR_SMALL);
    const program = gpu.program('tunnel', FRAGMENT);
    return {
      apply({ input, output, values, info, width, height }) {
        if (!(values.bend > 0)) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        const step = Math.max(1, Math.round(height / 90));
        const linear = gpu.acquire(width, height, 'rgba32f');
        const small = gpu.acquire(Math.ceil(width / step), Math.ceil(height / step), 'rgba32f');
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        gpu.pass({ program: toSmall, inputs: { uImage: input }, uniforms: { uStep: step }, target: small });
        const cx = values.x * (width - 1);
        const cy = values.y * (height - 1);
        const reach = Math.max(Math.hypot(cx, cy), Math.hypot(width - 1 - cx, cy), Math.hypot(cx, height - 1 - cy), Math.hypot(width - 1 - cx, height - 1 - cy), 1);
        const shape = shapeAt(values.bend);
        const seconds = info?.seconds ?? 0;
        const share = shape.depth / shapeAt(1).depth;
        const twist = ((values.turn * Math.PI) / 180 / Math.max(values.speed, 0.05)) * share;
        gpu.pass({
          program,
          inputs: { uLinear: linear, uSmall: small },
          uniforms: {
            uStep: step,
            uCentre: [cx, cy],
            uReach: reach,
            uHeight: height,
            uSqueeze: shape.squeeze,
            uShift: shape.shift,
            uDepth: shape.depth,
            uLength: LENGTH,
            uPlace: placeAt(seconds, values.speed),
            uTwist: twist,
            uFog: values.far * shape.fog,
            uEnd: Math.max((values.end * height) / 2, 1),
          },
          target: output,
        });
        gpu.release(linear);
        gpu.release(small);
      },
      dispose() {},
    };
  },
};
