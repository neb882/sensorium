// After images (FX-101), a page prototype (HK-02): what stands before the eyes as the lids come down. The view that was on show
// stays for a moment, dark where it was bright and in turned colours, over the dim light that comes through the lids. It is
// built to what anyone sees who shuts their eyes on a bright window, and its crimson and indigo to one maker's replication
// (docs/exchange/041, Part F). Every figure here is guessed.
//
// It goes in a profile's `closed.effects`, last in the list, so that the seeds of the others stay as they were. It is no layer
// of the closed picture: it says `under`, so the closed list's session passes it by, and `Session.frame` of lib/render.js calls
// it by hand:
//   take   once, in the frame in which the lids or the button begin to come down, with the open view less the lids. It keeps
//          three small copies of it, each more blurred than the last, and the light of its brightest part, one texel.
//   show   in each frame until `stays` is over, in place of the pass that mixes the open and the closed picture. It draws the
//          after-image from the copy, then lays it over the open picture and lets the closed one grow out of it.
//   drop   as soon as the eyes are open.
//   leave and enter   hand what is held to the session that comes next, where only the size it draws at has changed.
//
// The after-image's alpha is how many seconds later than today the closed picture starts to come at that pixel: most where the
// view was bright, never less than 0, and never so late that it is not whole by `stays`.
//
// In an open list, and as the page makes ready (lib/prepare.js), `apply` draws the after-image of its own input by every program.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { RIM } from './blinks.js';

export const prototype = true;

// The three copies: each one's step, and its blur's sigma in heights of the frame. What stays is large shapes, so even the first
// has lost the folds of a curtain, and as the view goes it is read from the second and then in part from the third.
const COPIES = { seen: [4, 0.02], soft: [8, 0.045], wide: [8, 0.08] };

// The mean of each square of uStep by uStep pixels.
const KEEP = `
uniform sampler2D uImage;
uniform int uStep;
out vec4 outColour;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy) * uStep;
  ivec2 last = textureSize(uImage, 0) - 1;
  vec3 sum = vec3(0.0);
  for (int y = 0; y < uStep; y++) {
    for (int x = 0; x < uStep; x++) sum += clamp(texelFetch(uImage, min(at + ivec2(x, y), last), 0).rgb, 0.0, 1.0);
  }
  outColour = vec4(sum / float(uStep * uStep), 1.0);
}`;

// A Gaussian one way, uWide texels in sigma, by 25 reads over 2.4 sigmas each side. The texture it reads is filtered (rgba16f).
const BLUR = `
uniform sampler2D uImage;
uniform vec2 uBy;
uniform float uWide;
out vec4 outColour;
void main() {
  vec2 size = vec2(textureSize(uImage, 0));
  vec3 sum = vec3(0.0);
  float n = 0.0;
  for (int i = -12; i <= 12; i++) {
    float x = float(i) / 5.0;
    float k = exp(-0.5 * x * x);
    sum += k * texture(uImage, (gl_FragCoord.xy + uBy * x * uWide) / size).rgb;
    n += k;
  }
  outColour = vec4(sum / n, 1.0);
}`;

// The light of the brightest part of the view, from 10 by 6 reads of its wide blur: one texel.
const PEAK = `
uniform sampler2D uImage;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  float most = 0.0;
  for (int y = 0; y < 6; y++) {
    for (int x = 0; x < 10; x++) most = max(most, dot(texture(uImage, (vec2(x, y) + 0.5) / vec2(10.0, 6.0)).rgb, LUMINANCE));
  }
  outColour = vec4(most, 0.0, 0.0, 1.0);
}`;

// The after-image and the light through the lids, and in alpha the seconds the closed picture waits here.
const LOOK = `
uniform sampler2D uSeen;
uniform sampler2D uSoft;
uniform sampler2D uWide;
uniform sampler2D uPeak;
uniform vec2 uSize;
uniform float uT;       // the seconds since the eyes were fully shut
uniform float uStays;
uniform float uArrive;  // the seconds the closed picture takes to come
uniform float uParts;
uniform float uAmount;
uniform float uGlow;
uniform float uRed;
uniform float uMelt;
uniform float uField;   // the closed field's grey while the button is down, which the picture never goes under
out vec4 outColour;
${COLOUR_GLSL}
// Where the view was dark, between, and where it was bright, and a bright light through the lids: at uRed 1, and at 0.
const vec3 CRIMSON = vec3(0.25, 0.062, 0.055), DUSK = vec3(0.130, 0.095, 0.130);
const vec3 PLUM = vec3(0.17, 0.035, 0.10), HAZE = vec3(0.090, 0.066, 0.102);
const vec3 INDIGO = vec3(0.065, 0.055, 0.21), SLATE = vec3(0.036, 0.040, 0.066);
const vec3 LIDS = vec3(0.27, 0.055, 0.03), DIM = vec3(0.105, 0.075, 0.095);

vec2 swim(vec2 q, float t) {
  return vec2(sin(q.y * 5.1 + 1.3 * sin(q.x * 3.7 + t * 0.7) + t * 0.9), sin(q.x * 4.3 + 1.7 * sin(q.y * 4.1 - t * 0.6) - t * 0.8));
}

// How bright a light is beside the brightest part of the view, 0 to 1.
float beside(float light, float peak) { return smoothstep(0.02, 0.88, light * 0.8 / max(peak, 0.1)); }

void main() {
  vec2 at = gl_FragCoord.xy / uSize;
  vec2 q = gl_FragCoord.xy / uSize.y;
  float end = max(uStays, uArrive);
  float gone = clamp(uT / max(end, 0.001), 0.0, 1.0);

  // It drifts slowly, and bends more as it goes.
  vec2 bend = uMelt * gone * 0.05 * (swim(q, uT) + 0.5 * swim(q * 2.3 + 4.0, uT * 1.4)) + vec2(0.003, 0.005) * uT;
  vec2 from = at + bend * vec2(uSize.y / uSize.x, 1.0);
  vec3 wide = texture(uWide, from).rgb;
  vec3 seen = mix(texture(uSeen, from).rgb, texture(uSoft, from).rgb, smoothstep(0.0, 0.5, gone)); // it blurs as it goes
  seen = mix(seen, wide, 0.6 * smoothstep(0.3, 1.0, gone));
  float light = dot(seen, LUMINANCE);
  float round_ = dot(wide, LUMINANCE);

  // What the eye had got used to: a half-lit room leaves a full after-image, a dark one next to nothing.
  float peak = texture(uPeak, vec2(0.5)).r;
  float most = smoothstep(0.06, 0.45, peak);

  // The light, sharpened against its own surroundings, goes from crimson by plum to indigo. The view's own hue is taken away
  // from it, more with more colour, so that a red chair leaves green and a green bush red.
  float bright = beside(light + 0.8 * (light - round_), peak);
  vec3 between = mix(HAZE, PLUM, uRed);
  vec3 turned = bright < 0.5 ? mix(mix(DUSK, CRIMSON, uRed), between, bright * 2.0) : mix(between, mix(SLATE, INDIGO, min(2.0 * uRed, 1.0)), bright * 2.0 - 1.0);
  turned = most * max(turned - mix(0.15, 0.6, uRed) * (seen - light), 0.0);

  // Bright parts are held longest. It goes by the wide blur, so that the parts the closed picture comes in are soft.
  float hold = mix(1.0, 0.35 + 0.65 * beside(round_, peak), uParts);
  float on = 1.0 - smoothstep(0.3, 1.0, uT / max(hold * end, 0.001));

  float lit = dot(texture(uWide, at).rgb, LUMINANCE);
  vec3 lids = uGlow * mix(DIM, LIDS, uRed) * (0.3 * most + 1.1 * lit * lit) * (1.0 - smoothstep(0.5, 1.0, gone));
  vec3 colour = mix(lids, turned + 0.25 * lids, on * uAmount);
  outColour = vec4(max(colour, vec3(uField)), uAmount * hold * max(uStays - uArrive, 0.0) * most);
}`;

// The open picture, the after-image over it as far as the lids or the button are down, and the closed picture out of that. It is
// the pass `closed-eyes` of lib/render.js, but for the after-image in place of the field and the wait of each part.
const LAY = `
uniform sampler2D uImage;
uniform sampler2D uClosed;
uniform sampler2D uAfter;
uniform float uP;      // how far the button is down
uniform vec3 uLids;    // the lids, which have darkened uImage already: their closedness, strength and shape, as blinks.js has them
uniform float uRows;   // the height less one, at least 1
uniform float uW;      // the weight of the closed picture as it would come everywhere at once
uniform float uT;
uniform float uArrive;
uniform float uL;      // the closed picture's linger as the eyes open
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 open = clamp(texelFetch(uImage, here, 0).rgb, 0.0, 1.0);
  vec3 shut = clamp(texelFetch(uClosed, here, 0).rgb, 0.0, 1.0);
  vec4 after = texture(uAfter, gl_FragCoord.xy / vec2(textureSize(uImage, 0)));
  float dark = 1.0 - dot(open, LUMINANCE);
  // How far a lid covers this pixel, by the arithmetic of blinks.js: what it does not cover yet has nothing added.
  float v = float(here.y) / uRows;
  float lid = smoothstep(0.0, 1.0, (uLids.x * (0.5 + ${RIM.toFixed(6)}) - min(v, 1.0 - v)) / ${RIM.toFixed(6)});
  float covered = uLids.y * ((1.0 - uLids.z) * uLids.x + uLids.z * lid);
  float down = max(uLids.x * uLids.y, uP);
  vec3 colour = mix(open + after.rgb * covered, after.rgb, uP);
  // As the eyes open the wait goes with them, so that what lingers then is what lingers without the after-image.
  float since = uT - after.a * down;
  float come = uArrive > 0.0 ? smoothstep(0.0, uArrive, since) : step(0.0, since);
  colour = mix(colour, shut, min(uW, down * come));
  if (uL > 0.0) colour = mix(colour, max(colour, shut), min(uL, come) * dark);
  outColour = vec4(colour, 1.0);
}`;

export default {
  name: 'after-images',
  prototype,
  under: true, // drawn by lib/render.js under the closed picture, and not as a layer of it
  title: 'After images',
  summary: 'As the lids come down, the view that was on show stays for a moment: dark where it was bright, in turned colours, over the dim light that comes through the lids.',
  flicker: false,
  built_to: 'What anyone sees who shuts their eyes on a bright window, and the dark crimson and indigo of one psilocybin replication as a second model describes it (docs/exchange/041, Part F). Every figure is guessed.',
  index: 'https://effectindex.com/effects/after-images',
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How strongly the view that was on show stays.', strength: true },
    { name: 'glow', low: 0, high: 1, default: 0, does: 'The dim light through the lids, stronger where the view was bright. `red` gives its colour.', strength: true },
    { name: 'red', low: 0, high: 1, default: 1, does: 'How red the dark parts of the view are, and the light through the lids. At 1 they are crimson, beside indigo where the view was bright. At 0 they are a dim plum grey, beside slate.' },
    { name: 'stays', low: 0, high: 10, default: 3, does: 'Seconds from the moment the view is fully shut until nothing of it is left. Under the profile\'s `arrive` it is `arrive`.' },
    { name: 'melt', low: 0, high: 1, default: 0, does: 'How far it bends and runs as it goes.' },
    { name: 'parts', low: 0, high: 1, default: 1, does: 'At 1 what is behind the lids comes first where the view was dark and last where it was bright. At 0 it comes everywhere at once.' },
  ],
  create(gpu) {
    const keep = gpu.program('after-images/keep', KEEP);
    const blur = gpu.program('after-images/blur', BLUR);
    const top = gpu.program('after-images/peak', PEAK);
    const look = gpu.program('after-images/look', LOOK);
    const lay = gpu.program('after-images/lay', LAY);
    let held = null; // { seen, soft, wide, peak }, for as long as the eyes are shut

    /** `view` made smaller by `step` and blurred by `sigma` heights: a texture the caller releases. */
    const blurred = (view, width, height, [step, sigma]) => {
      const [w, h] = [Math.ceil(width / step), Math.ceil(height / step)];
      const [first, second] = [gpu.acquire(w, h, 'rgba16f'), gpu.acquire(w, h, 'rgba16f')];
      gpu.pass({ program: keep, inputs: { uImage: view }, uniforms: { uStep: step }, target: first });
      gpu.pass({ program: blur, inputs: { uImage: first }, uniforms: { uBy: [1, 0], uWide: sigma * h }, target: second });
      gpu.pass({ program: blur, inputs: { uImage: second }, uniforms: { uBy: [0, 1], uWide: sigma * h }, target: first });
      gpu.release(second);
      return first;
    };

    return {
      /** Whether a view is held. */
      get holds() { return held !== null; },

      take(view, width, height) {
        this.drop();
        const copies = Object.fromEntries(Object.entries(COPIES).map(([name, copy]) => [name, blurred(view, width, height, copy)]));
        const peak = gpu.acquire(1, 1, 'rgba16f');
        gpu.pass({ program: top, inputs: { uImage: copies.wide }, target: peak });
        held = { ...copies, peak };
      },

      drop() {
        this.letGo(this.leave());
      },

      /** Gives up what is held without letting go of it: the caller hands it to `enter` of another instance, or to `letGo`. */
      leave() {
        const left = held;
        held = null;
        return left;
      },

      /** Holds what another instance left, at whatever size it was taken. False where a lost context has taken it. */
      enter(left) {
        this.drop();
        if (left?.peak.generation === gpu.generation) held = left;
        return held !== null;
      },

      letGo(left) {
        if (left) Object.values(left).forEach((texture) => gpu.release(texture));
      },

      /**
       * Draws into `output`: `open`, the open picture with the lids on it; `shut`, the closed one; `values`, this effect's own;
       * `shutFor`, the seconds since the eyes were shut; `arrive`, the profile's; `field`, the grey of the closed field; how
       * far down the button is (`p`); the lids' [closedness, strength, shape] (`lids`); and the closed picture's weight (`w`) and its `linger`.
       */
      show({ open, shut, output, values, shutFor, arrive, field, p, lids, w, linger, width, height }) {
        // All of it is soft, so it is drawn at half the size and read filtered.
        const [w2, h2] = [Math.ceil(width / 2), Math.ceil(height / 2)];
        const after = gpu.acquire(w2, h2, 'rgba16f');
        gpu.pass({
          program: look,
          inputs: { uSeen: held.seen, uSoft: held.soft, uWide: held.wide, uPeak: held.peak },
          uniforms: {
            uSize: [w2, h2], uT: shutFor, uStays: values.stays, uArrive: arrive, uParts: values.parts,
            uAmount: values.amount, uGlow: values.glow, uRed: values.red, uMelt: values.melt, uField: field,
          },
          target: after,
        });
        gpu.pass({
          program: lay,
          inputs: { uImage: open, uClosed: shut, uAfter: after },
          uniforms: { uP: p, uLids: lids, uRows: Math.max(height - 1, 1), uW: w, uT: shutFor, uArrive: arrive, uL: linger },
          target: output,
        });
        gpu.release(after);
      },

      apply({ input, output, values, width, height }) {
        this.take(input, width, height);
        this.show({ open: input, shut: input, output, values, shutFor: 0, arrive: 1, field: 0, p: 1, lids: [0, 0, 1], w: 0, linger: 0, width, height });
        this.drop();
      },

      dispose() { this.drop(); },
    };
  },
};
