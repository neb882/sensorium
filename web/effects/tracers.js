// Tracers, as sensorium/effects/tracers.py does it: things that move leave a fading trail of their own colour
// behind them, as in a long-exposure photograph. The effect keeps two pictures in linear light: the ground (what
// each place usually looks like, moving toward each frame) and the trail (what stood out from the ground a
// moment ago, its distance from the ground halving every `persistence` seconds). For each pixel, with its three
// channels taken together, the trail keeps its faded value if that is further from the ground than the frame is,
// and otherwise becomes the frame. Where the trail kept its faded value the output is the frame with the trail laid
// over it at `opacity`; everywhere else it is the input's own texel, so a pixel that has been still is never
// touched. The name, range and default of each parameter are in web/effects.json, not here.
//
// Separate copies (`copies` 1 or more, read as the nearest whole number): the trail is that many kept frames and not
// one fade. A moment is kept every `gap` seconds from the first frame, the frame kept for it being the first frame at
// or after it. A copy's age is the frame's time less its moment, and its strength is
// (1 - age / (copies * gap)) * 0.5 ** (age / persistence). Each copy's distance from the ground is multiplied by its
// strength; for each pixel the copy that then stands furthest from the ground is taken, and it shows, laid over the
// frame at `opacity`, only if it stands further from the ground than the frame does. The copies are one RGBA32F
// texture each, at most six, held beside the ground. The head of sensorium/effects/tracers.py says why each step is
// as it is.
//
// The memory is four RGBA32F textures on the instance (and one more for each separate copy): the ground and the
// trail, each in two copies that swap every frame, because a texture cannot be read and written in one pass. The trail's fourth channel holds 1
// where the trail kept its faded value and 0 where it became the frame. The second pair is acquired when the
// second frame arrives, so that a still picture, which is one first frame, holds two textures and not four.
//
// What the effect is handed (docs/page/rendering.md, "Keeping pictures from one frame to the next"):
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

// A frame this part of a gap before a moment is taken to be at it: EDGE in the Python, the same number.
export const EDGE = 1e-9;

// The most copies a profile can ask for: the top of `copies` in web/effects.json, and the samplers of SHOW_COPIES.
const MOST = 6;

/** The nearest whole number of copies, a half rounding up (copy_count in the Python). */
export const copyCount = (copies) => Math.floor(copies + 0.5);

/** The part of its distance from the ground that a copy keeps, `age` seconds after its moment (strength in the Python). */
export const strength = (age, count, gap, persistence) => Math.max(0.0, 1.0 - age / (count * gap)) * 0.5 ** (age / persistence);

// How far a pixel moves from `here` toward `there`, from 0 to 1, all three in linear light, with `soft` above 0: weight in
// sensorium/effects/tracers.py. The distances are taken in sRGB. `there` must stand further from the ground than `here`
// by `soft` times the distance between them for the whole way, on a smooth step; where it stands no further out, 0.
const WEIGHT_GLSL = `
float weight(vec3 here, vec3 there, vec3 ground, float soft) {
  vec3 h = linearToSrgb(here);
  vec3 t = linearToSrgb(there);
  vec3 g = linearToSrgb(ground);
  float far = length(t - g);
  float near = length(h - g);
  if (!(far > near)) return 0.0;
  float x = min((far - near) / (length(t - h) * soft), 1.0);
  return x * x * (3.0 - 2.0 * x);
}`;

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

// The trail fades toward the new ground by `uFade`, 0.5 ** (seconds / persistence). With `uSoft` 0 it is kept where
// that is further from the ground than the frame is. With `uSoft` above 0 the faded trail gives way to the frame only
// where the frame stands further out, over the band, and it is kept wherever it is not the frame. The fourth channel
// says whether it was kept (1 or 0).
const TRAIL = `
uniform sampler2D uImage;
uniform sampler2D uGround; // the ground after this frame
uniform sampler2D uTrail;  // the trail before it
uniform float uFade;
uniform float uSoft;
out vec4 outColour;
${COLOUR_GLSL}
${WEIGHT_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 linear = srgbToLinear(texelFetch(uImage, here, 0).rgb);
  vec3 ground = texelFetch(uGround, here, 0).rgb;
  vec3 faded = ground + (texelFetch(uTrail, here, 0).rgb - ground) * uFade;
  if (uSoft > 0.0) {
    // Written out and not mix(), so that the trail is the frame itself where the weight is 1, as in the Python.
    float back = weight(faded, linear, ground, uSoft);
    vec3 trail = faded * (1.0 - back) + linear * back;
    outColour = vec4(trail, any(notEqual(trail, linear)) ? 1.0 : 0.0);
    return;
  }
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

// Separate copies. Each copy's distance from the ground is multiplied by its strength (`uLeftA` for the first three
// samplers, `uLeftB` for the rest, 0 for a sampler with no copy, which is then not read). The copies are taken oldest
// first and a later one wins only if it stands further out, as the Python's loop does.
const SHOW_COPIES = `
uniform sampler2D uImage;
uniform sampler2D uGround;
uniform sampler2D uCopy0;
uniform sampler2D uCopy1;
uniform sampler2D uCopy2;
uniform sampler2D uCopy3;
uniform sampler2D uCopy4;
uniform sampler2D uCopy5;
uniform vec3 uLeftA;
uniform vec3 uLeftB;
uniform float uOpacity;
uniform float uSoft;
out vec4 outColour;
${COLOUR_GLSL}
${WEIGHT_GLSL}
void consider(sampler2D copy, float left, ivec2 here, vec3 ground, inout float furthest, inout vec3 trail) {
  if (left <= 0.0) return;
  vec3 away = texelFetch(copy, here, 0).rgb - ground;
  if (uSoft > 0.0) {
    // With a band each copy in turn is taken where it stands further out, and gives way to the trail so far over the
    // band (the Python's loop).
    vec3 there = ground + away * left;
    float stay = weight(there, trail, ground, uSoft);
    trail = there * (1.0 - stay) + trail * stay;
    return;
  }
  float reach = left * left * dot(away, away);
  if (reach > furthest) {
    furthest = reach;
    trail = ground + away * left;
  }
}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 own = texelFetch(uImage, here, 0).rgb;
  vec3 linear = srgbToLinear(own);
  vec3 ground = texelFetch(uGround, here, 0).rgb;
  vec3 stands = linear - ground;
  float least = dot(stands, stands);
  float furthest = least;
  vec3 trail = linear;
  consider(uCopy0, uLeftA.x, here, ground, furthest, trail);
  consider(uCopy1, uLeftA.y, here, ground, furthest, trail);
  consider(uCopy2, uLeftA.z, here, ground, furthest, trail);
  consider(uCopy3, uLeftB.x, here, ground, furthest, trail);
  consider(uCopy4, uLeftB.y, here, ground, furthest, trail);
  consider(uCopy5, uLeftB.z, here, ground, furthest, trail);
  if (uSoft > 0.0 ? !any(notEqual(trail, linear)) : !(furthest > least)) {
    outColour = vec4(own, 1.0);
    return;
  }
  vec3 shown = clamp(linear + uOpacity * (trail - linear), 0.0, 1.0);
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
  create(gpu) {
    const start = gpu.program('tracers/start', START);
    const groundStep = gpu.program('tracers/ground', GROUND);
    const trailStep = gpu.program('tracers/trail', TRAIL);
    const show = gpu.program('tracers/show', SHOW);
    const showCopies = gpu.program('tracers/show-copies', SHOW_COPIES);
    const copy = gpu.program('tracers/copy', COPY);
    // The memory: null until a frame has been taken in. `spare` holds the second texture of each pair, once
    // there has been a second frame.
    let memory = null; // { ground, trail, seconds }
    let spare = null; // { ground, trail }
    // The separate copies, oldest first: { texture, moment }. `fresh` says the newest was kept from the last frame
    // taken in: it is that frame, so it is left out of what is drawn.
    let kept = [];
    let fresh = false;

    function forgetCopies() {
      for (const copy of kept) gpu.release(copy.texture);
      kept = [];
      fresh = false;
    }

    function forget() {
      if (memory) { gpu.release(memory.ground); gpu.release(memory.trail); }
      if (spare) { gpu.release(spare.ground); gpu.release(spare.trail); }
      memory = null;
      spare = null;
      forgetCopies();
    }

    /** Keeps the frame as the copy of `moment`, and lets go of all but the newest `count`. */
    function keep(input, moment, count, width, height) {
      const texture = gpu.acquire(width, height, 'rgba32f');
      gpu.pass({ program: start, inputs: { uImage: input }, target: texture });
      kept.push({ texture, moment });
      fresh = true;
      for (const copy of kept.splice(0, Math.max(kept.length - count, 0))) gpu.release(copy.texture);
    }

    /** Takes a new frame in: the first one, or one that starts the memory again, or one that moves it on. */
    function takeIn(input, values, seconds, width, height) {
      const count = copyCount(values.copies);
      if (memory === null || !(seconds > memory.seconds)) {
        if (memory === null) memory = { ground: gpu.acquire(width, height, 'rgba32f'), trail: gpu.acquire(width, height, 'rgba32f'), seconds };
        gpu.pass({ program: start, inputs: { uImage: input }, target: memory.ground });
        gpu.pass({ program: start, inputs: { uImage: input }, target: memory.trail });
        memory.seconds = seconds;
        forgetCopies();
        if (count) keep(input, seconds, count, width, height);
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
      if (count) {
        // The fading trail is not kept in this mode: it becomes the frame, as in the Python, so that `copies` back at
        // 0 starts it from there.
        gpu.pass({ program: start, inputs: { uImage: input }, target: spare.trail });
        const newest = kept[kept.length - 1];
        fresh = false;
        if (!newest) {
          keep(input, seconds, count, width, height);
        } else {
          const moments = Math.floor((seconds - newest.moment) / values.gap + EDGE);
          if (moments >= 1) keep(input, newest.moment + moments * values.gap, count, width, height);
        }
        for (const copy of kept.splice(0, Math.max(kept.length - count, 0))) gpu.release(copy.texture);
      } else {
        forgetCopies();
        gpu.pass({
          program: trailStep,
          inputs: { uImage: input, uGround: spare.ground, uTrail: memory.trail },
          uniforms: { uFade: 0.5 ** (step / values.persistence), uSoft: values.soft },
          target: spare.trail,
        });
      }
      [memory.ground, spare.ground] = [spare.ground, memory.ground];
      [memory.trail, spare.trail] = [spare.trail, memory.trail];
      memory.seconds = seconds;
    }

    /** Draws the frame with the copies laid over it, as they stand at the last frame taken in. */
    function drawCopies(input, output, values, count) {
      // The newest `count`, without the one kept from the frame itself: a redraw may ask for fewer than are held.
      const shown = (fresh ? kept.slice(0, -1) : kept).slice(-count);
      const left = Array.from({ length: MOST }, (_, n) => (shown[n] ? strength(Math.max(memory.seconds - shown[n].moment, 0.0), count, values.gap, values.persistence) : 0.0));
      const inputs = { uImage: input, uGround: memory.ground };
      // A sampler with no copy is given the ground: it is bound to something of its own kind and never read.
      for (let n = 0; n < MOST; n++) inputs[`uCopy${n}`] = shown[n] ? shown[n].texture : memory.ground;
      gpu.pass({ program: showCopies, inputs, uniforms: { uLeftA: left.slice(0, 3), uLeftB: left.slice(3), uOpacity: values.opacity, uSoft: values.soft }, target: output });
    }

    return {
      apply({ input, output, values, info, width, height }) {
        if (!info.repeat) takeIn(input, values, info.seconds, width, height);
        if (memory === null) {
          // A redraw before any frame was taken in: there is nothing to lay over it.
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        const count = copyCount(values.copies);
        if (count) drawCopies(input, output, values, count);
        else gpu.pass({ program: show, inputs: { uImage: input, uTrail: memory.trail }, uniforms: { uOpacity: values.opacity }, target: output });
      },
      observe({ input, values, info, width, height }) {
        if (!info.repeat) takeIn(input, values, info.seconds, width, height);
      },
      dispose: forget,
    };
  },
};
