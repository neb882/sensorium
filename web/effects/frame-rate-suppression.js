// Frame rate suppression, as sensorium/effects/frame_rate_suppression.py does it: each frame shown is held for `hold`
// seconds and the frames that arrive meanwhile are dropped, like stop-motion. The holds are laid on the frames' seconds,
// from the first frame: a hold ends `length` seconds after it started and the next starts there, and the frame shown for
// a hold is the first frame at or after its start. A hold's length is `hold * (1 + uneven * (2 * r - 1))`, where r is the
// lattice's hash of the hold's number and the effect's seed over 2 ** 32 (`grainHash` of lib/hash.js), never under
// MIN_HOLD. All of that is worked out in script in 64-bit numbers, as the Python does, once a frame. The name, range and
// default of each parameter are in web/effects.json, not here.
//
// The memory is one texture, the frame on show, copied from the effect's input when a hold starts (RGBA32F, so that an
// 8-bit or a 16-bit input is kept exactly), with the start of its hold, the hold's number and the time of the last frame
// taken in. What the effect is handed (docs/page/rendering.md, "Keeping pictures from one frame to the next"):
//   - A new frame (`info.repeat` false) whose time is before the last one's, or more than JUMP seconds after it, or the
//     first frame, starts the memory again: it is shown, and the first hold starts at its time.
//   - A redraw (`info.repeat` true) takes nothing in: it draws the frame on show, so that a pause or a slider moved
//     while paused leaves the picture as it was. A redraw before any frame was taken in gives the input back.
//   - `observe`, for each frame while the effect is off, lets the memory go, as the Python does while `hold` is under
//     MIN_HOLD, so that the stutter starts afresh when it comes back.
// A still picture is one first frame, so it comes back unchanged.
import { grainHash } from '../lib/hash.js';

// The same numbers as MIN_HOLD, JUMP and EDGE in the Python.
export const MIN_HOLD = 1e-3;
export const JUMP = 1.0;
export const EDGE = 1e-9;

/** The seconds of hold `number` (`length` in the Python). */
export function holdLength(number, hold, uneven, seed) {
  const r = grainHash(0, 0, number, seed, 0) / 2 ** 32;
  return Math.max(MIN_HOLD, hold * (1.0 + uneven * (2.0 * r - 1.0)));
}

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0);
}`;

export default {
  name: 'frame-rate-suppression',
  create(gpu, { seed } = {}) {
    const copy = gpu.program('frame-rate-suppression/copy', COPY);
    // null until a frame has been taken in: { shown, start, number, last }.
    let memory = null;

    function forget() {
      if (memory) gpu.release(memory.shown);
      memory = null;
    }

    function show(input, width, height) {
      memory.shown ??= gpu.acquire(width, height, 'rgba32f');
      gpu.pass({ program: copy, inputs: { uImage: input }, target: memory.shown });
    }

    return {
      apply({ input, output, values, info, width, height }) {
        if (!info.repeat) {
          const seconds = info.seconds;
          if (values.hold < MIN_HOLD) {
            forget();
          } else if (memory === null || seconds < memory.last || seconds - memory.last > JUMP) {
            memory ??= { shown: null };
            Object.assign(memory, { start: seconds, number: 0, last: seconds });
            show(input, width, height);
          } else {
            memory.last = seconds;
            let moved = false;
            for (;;) {
              const end = memory.start + holdLength(memory.number, values.hold, values.uneven, seed);
              if (end > seconds + EDGE) break;
              memory.start = end;
              memory.number += 1;
              moved = true;
            }
            if (moved) show(input, width, height);
          }
        }
        gpu.pass({ program: copy, inputs: { uImage: memory ? memory.shown : input }, target: output });
      },
      observe() {
        forget();
      },
      dispose: forget,
    };
  },
};
