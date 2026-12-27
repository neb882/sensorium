// The one guess at whether a run's frame is a room (DR-26), shared by surface-relief and surface-geometry. lib/frame.js makes the guess and
// lib/walls.js judges the places of a room. This file says of which picture they are asked, and holds the guess still from frame to frame.
//
// - It is asked of the frame as it came in, before any effect drew on it, on a copy of ROOM_ROWS rows whatever the size drawn. So the two
//   effects have the same guess, and so have a phone and a computer. [The ridges, and what sharpens the picture before them, make a wall's
//   top edge rough. Asked of what each effect was given, one hall was 0.41 of a room to the ridges and 1.00 to the tiles.]
// - It is made once a frame, and only when an effect asks for it. `chain` in lib/render.js hands each effect the asking (`room`).
// - It moves slowly. A camera held in the hand carries a rail or a lamp across the top edge, and the guess of one frame alone then turns
//   over in a frame or two: the pattern of a whole wall came or went at once. So over a run the guess goes half of its way in EASE seconds.
//
// What concerns a sky is not from here: each effect asks its own input for that, as before there were rooms.
//
// An effect drawn by itself is handed nothing. It then asks the frame it is given, holds nothing from frame to frame, and eases nothing.
import { meanLightness } from './adapt.js';
import { framePrograms, frameSays } from './frame.js';
import { BLUR_PAIRS, FIELD, TEXTURED } from './textured.js';
import { wallPrograms, wallSays } from './walls.js';

export const ROOM_ROWS = 240;
const NEAR = 0.0045;      // the blur of the lightness, of the height, as both effects blur theirs
export const EASE = 0.5;  // seconds to half of the way: longer, and the pattern is left on the sky after a turn from a room to outdoors
const GAP = 0.5;          // a step of the time longer than this starts anew

// What is said of a sky from one texel and how surely the frame is a room from another, by uKeep.
const JOINED = `
uniform sampler2D uNow;
uniform sampler2D uRoom;
uniform float uKeep;
out vec4 outColour;
void main() {
  vec4 now = texelFetch(uNow, ivec2(0), 0);
  vec4 last = texelFetch(uRoom, ivec2(0), 0);
  float room = last.a;
  // A black frame says nothing of a room, and the follow sees no cut on its far side: what comes after it has its own guess.
  float keep = max(last.r, last.b) < 0.02 ? 0.0 : uKeep;
  if (uKeep < 1.0) room = mix(now.a, room, keep);   // a mix at 1 is out by a rounding, and what is kept is kept to the last bit
  outColour = vec4(now.rgb, room < 0.002 ? 0.0 : room);
}`;

/** The programs of the guess. An effect makes them as it starts, so that no frame waits for them in the middle of a come-up. */
export const roomPrograms = (gpu) => ({
  field: gpu.program('textured/field', FIELD),
  blur: gpu.program('textured/blur-pairs', BLUR_PAIRS),
  textured: gpu.program('textured', TEXTURED),
  frame: framePrograms(gpu),
  wall: wallPrograms(gpu),
  joined: gpu.program('frame/joined', JOINED),
});

/**
 * What one frame says by itself: `said` (lib/frame.js), `wall` (lib/walls.js), and the maps they were made from, its light and lightness
 * (`near`) and how textured it is (`textured`). The caller gives all four back.
 */
function look(gpu, programs, source, width, height) {
  const scale = Math.max(1, height / ROOM_ROWS), high = height / scale, w = Math.ceil(width / scale), h = Math.ceil(height / scale);
  const [field, spare, near] = [0, 1, 2].map(() => gpu.acquire(w, h, 'rgba16f'));
  const textured = gpu.acquire(Math.ceil(w / 2), Math.ceil(h / 2), 'rgba16f'), [said, wall] = [0, 1].map(() => gpu.acquire(1, 1, 'rgba32f'));
  const mean = meanLightness(gpu, source, width, height);
  gpu.pass({ program: programs.field, inputs: { uImage: source, uMean: mean }, uniforms: { uAdapt: 1, uScale: scale }, target: field });
  gpu.pass({ program: programs.blur, inputs: { uImage: field }, uniforms: { uStep: [1, 0], uSigma: NEAR * high }, target: spare });
  gpu.pass({ program: programs.blur, inputs: { uImage: spare }, uniforms: { uStep: [0, 1], uSigma: NEAR * high }, target: near });
  gpu.pass({ program: programs.textured, inputs: { uField: field, uNear: near }, uniforms: { uStep: 0.0065 * high }, target: textured });
  frameSays(gpu, programs.frame, near, textured, said);
  wallSays(gpu, programs.wall, near, textured, said, wall);
  for (const texture of [mean, field, spare]) gpu.release(texture);
  return { said, wall, near, textured };
}

/** The guess of one run, from frame to frame. A Session keeps one, and asks nothing of it until an effect does. */
export function createRoom(gpu, ease = EASE) {
  let seen = null, kept = null, last = null;
  return {
    /** This frame's `look`, with the run's guess in its `said`. It is this object's: the maps are good until `done`. */
    at(source, width, height, info) {
      if (seen) return seen;
      const programs = roomPrograms(gpu), cuts = info.moved?.cuts ?? 0, step = last?.cuts === cuts ? info.seconds - last.seconds : NaN;
      // A frame drawn again keeps its guess: a visitor who moves the slider over a paused clip sees the same walls.
      const keep = info.repeat === true && step === 0 ? 1 : step > 0 && step <= GAP ? 0.5 ** (step / ease) : 0;
      seen = look(gpu, programs, source, width, height);
      const said = gpu.acquire(1, 1, 'rgba32f');
      gpu.pass({ program: programs.joined, inputs: { uNow: seen.said, uRoom: kept ?? seen.said }, uniforms: { uKeep: keep }, target: said });
      gpu.release(seen.said);
      if (kept) gpu.release(kept);
      seen.said = kept = said;
      last = { seconds: info.seconds, cuts };
      return seen;
    },
    /** The frame is drawn: its maps go back, and the guess stays for the next one. */
    done() {
      if (seen) for (const texture of [seen.wall, seen.near, seen.textured]) gpu.release(texture);
      seen = null;
    },
    dispose() {
      this.done();
      if (kept) gpu.release(kept);
      kept = last = null;
    },
  };
}

/**
 * What an effect hands its shaders for `PLACE_GLSL` (lib/walls.js): `uGround`, what its own input says of a sky (`ground`) with how surely the
 * frame is a room, and the wall and the maps that are asked of the frame as it came in. `room` is the run's asking, or nothing where the effect is
 * drawn by itself: then its own maps serve, `near` and `textured`, or a look at `source` where that is not its input. `release` gives back what was taken.
 */
export function roomInputs(gpu, programs, { room, input, source, near, textured, ground, width, height }) {
  const alone = !room && source === input, wall = alone ? gpu.acquire(1, 1, 'rgba32f') : null;
  if (alone) wallSays(gpu, programs.wall, near, textured, ground, wall);
  const seen = alone ? { said: ground, wall, near, textured } : room ? room() : look(gpu, programs, source, width, height);
  const joined = gpu.acquire(1, 1, 'rgba32f');
  gpu.pass({ program: programs.joined, inputs: { uNow: ground, uRoom: seen.said }, uniforms: { uKeep: 1 }, target: joined });
  return {
    inputs: { uGround: joined, uWall: seen.wall, uRoom: seen.said, uFirst: seen.near, uFirstTextured: seen.textured },
    release() { for (const texture of alone ? [wall, joined] : room ? [joined] : [joined, ...Object.values(seen)]) gpu.release(texture); },
  };
}
