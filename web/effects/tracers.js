// Tracers, as sensorium/effects/tracers.py does it: things that move leave a fading trail of their own colour
// behind them, as in a long-exposure photograph. The effect keeps two pictures in linear light: the ground (what
// each place usually looks like, moving toward each frame) and the trail (what stood out from the ground a
// moment ago, its distance from the ground halving every `persistence` seconds). For each pixel, with its three
// channels taken together, the trail keeps its faded value if that is further from the ground than the frame is,
// and otherwise becomes the frame. Where the trail kept its faded value the output is the frame with the trail laid
// over it at `opacity`; everywhere else it is the input's own texel, so a pixel that has been still is never
// touched. The name, range and default of `opacity` and `persistence` are in web/effects.json, not here.
//
// The memory is four RGBA32F textures on the instance: the ground and the trail, each in two copies that swap
// every frame, because a texture cannot be read and written in one pass. The trail's fourth channel holds 1
// where the trail kept its faded value and 0 where it became the frame. The second pair is acquired when the
// second frame arrives, so that a still picture, which is one first frame, holds two textures and not four.
//
// What the effect is handed (web/README.md, "Keeping pictures from one frame to the next"):
//   - `apply` for a frame while the effect is on, and `observe` for a frame while it is off: both take the frame
//     in, and only `apply` draws. The Python gives an effect every frame, off or not, and the memory is the same
//     whether `opacity` is 0 or not.
//   - A new frame (`info.repeat` false) is taken in with the step of time `seconds` minus the last taken-in
//     frame's `seconds`. The first frame, and a frame whose `seconds` is not above the last one's, start the
//     memory again and come back unchanged.
//   - A redraw (`info.repeat` true) takes nothing in: it draws the frame it is given over what is remembered.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';

// The seconds the ground takes to move halfway to what the frames show: GROUND_HALF_LIFE in
// sensorium/effects/tracers.py, the same number.
export const GROUND_HALF_LIFE = 4.0;

// The input's pixels as linear light; the fourth channel (kept) is 0, so that this is also the first frame's trail.
const START = `
uniform sampler2D uImage;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  outColour = vec4(srgbToLinear(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb), 0.0);
}`;

// The ground moves toward the frame by `uStep` of the way, 1 - 0.5 ** (seconds / GROUND_HALF_LIFE).
const GROUND = `
uniform sampler2D uImage;
uniform sampler2D uGround;
uniform float uStep;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 linear = srgbToLinear(texelFetch(uImage, here, 0).rgb);
  vec3 ground = texelFetch(uGround, here, 0).rgb;
  outColour = vec4(ground + (linear - ground) * uStep, 1.0);
}`;

// The trail fades toward the new ground by `uFade`, 0.5 ** (seconds / persistence), and is kept where that is
// further from the ground than the frame is.
const TRAIL = `
uniform sampler2D uImage;
uniform sampler2D uGround; // the ground after this frame
uniform sampler2D uTrail;  // the trail before it
uniform float uFade;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 linear = srgbToLinear(texelFetch(uImage, here, 0).rgb);
  vec3 ground = texelFetch(uGround, here, 0).rgb;
  vec3 faded = ground + (texelFetch(uTrail, here, 0).rgb - ground) * uFade;
  vec3 away = faded - ground;
  vec3 stands = linear - ground;
  bool kept = dot(away, away) > dot(stands, stands);
  outColour = kept ? vec4(faded, 1.0) : vec4(linear, 0.0);
}`;

// Where the trail was kept, the frame with the trail laid over it at `uOpacity`; elsewhere the input's own texel.
const SHOW = `
uniform sampler2D uImage;
uniform sampler2D uTrail;
uniform float uOpacity;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 own = texelFetch(uImage, here, 0).rgb;
  vec4 trail = texelFetch(uTrail, here, 0);
  if (trail.a < 0.5) {
    outColour = vec4(own, 1.0);
    return;
  }
  vec3 linear = srgbToLinear(own);
  vec3 shown = clamp(linear + uOpacity * (trail.rgb - linear), 0.0, 1.0);
  outColour = vec4(clamp(linearToSrgb(shown), 0.0, 1.0), 1.0);
}`;

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0);
}`;

export default {
  name: 'tracers',
  motion: true, // draws nothing on a still picture: the page says so (WB-16)
  create(gpu) {
    const start = gpu.program('tracers/start', START);
    const groundStep = gpu.program('tracers/ground', GROUND);
    const trailStep = gpu.program('tracers/trail', TRAIL);
    const show = gpu.program('tracers/show', SHOW);
    const copy = gpu.program('tracers/copy', COPY);
    // The memory: null until a frame has been taken in. `spare` holds the second texture of each pair, once
    // there has been a second frame.
    let memory = null; // { ground, trail, seconds }
    let spare = null; // { ground, trail }

    function forget() {
      if (memory) { gpu.release(memory.ground); gpu.release(memory.trail); }
      if (spare) { gpu.release(spare.ground); gpu.release(spare.trail); }
      memory = null;
      spare = null;
    }

    /** Takes a new frame in: the first one, or one that starts the memory again, or one that moves it on. */
    function takeIn(input, values, seconds, width, height) {
      if (memory === null || !(seconds > memory.seconds)) {
        if (memory === null) memory = { ground: gpu.acquire(width, height, 'rgba32f'), trail: gpu.acquire(width, height, 'rgba32f'), seconds };
        gpu.pass({ program: start, inputs: { uImage: input }, target: memory.ground });
        gpu.pass({ program: start, inputs: { uImage: input }, target: memory.trail });
        memory.seconds = seconds;
        return;
      }
      const step = seconds - memory.seconds;
      spare ??= { ground: gpu.acquire(width, height, 'rgba32f'), trail: gpu.acquire(width, height, 'rgba32f') };
      gpu.pass({
        program: groundStep,
        inputs: { uImage: input, uGround: memory.ground },
        uniforms: { uStep: 1.0 - 0.5 ** (step / GROUND_HALF_LIFE) },
        target: spare.ground,
      });
      gpu.pass({
        program: trailStep,
        inputs: { uImage: input, uGround: spare.ground, uTrail: memory.trail },
        uniforms: { uFade: 0.5 ** (step / values.persistence) },
        target: spare.trail,
      });
      [memory.ground, spare.ground] = [spare.ground, memory.ground];
      [memory.trail, spare.trail] = [spare.trail, memory.trail];
      memory.seconds = seconds;
    }

    return {
      apply({ input, output, values, info, width, height }) {
        if (!info.repeat) takeIn(input, values, info.seconds, width, height);
        if (memory === null) {
          // A redraw before any frame was taken in: there is nothing to lay over it.
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        gpu.pass({ program: show, inputs: { uImage: input, uTrail: memory.trail }, uniforms: { uOpacity: values.opacity }, target: output });
      },
      observe({ input, values, info, width, height }) {
        if (!info.repeat) takeIn(input, values, info.seconds, width, height);
      },
      dispose: forget,
    };
  },
};
