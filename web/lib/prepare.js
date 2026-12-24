// Preparing a profile's effects before they are needed (WB-61). A browser makes an effect ready the first time it is drawn: its
// programs are compiled then, and the page answers nothing meanwhile. For a whole draft that was about 3 seconds in the tests'
// browser, spread over the first seconds of the come-up as each effect came in. So the page draws each effect once, small and out of sight, while the visitor
// reads the flash notice. Nothing drawn here is shown, counted or kept, and nothing about the profile's own drawing changes:
// each effect is drawn by a session of its own, which is let go of. The frame's info says `preparing`, so that an effect that draws
// from pictures fetches none for a draft nobody has chosen (FX-93).
import { Session } from './render.js';
import { profileValues, closedValues } from './profile.js';

const WIDTH = 96;
const HEIGHT = 54;
const LEVELS = [1, 0.5]; // the top of the slider, where every effect of a list has come in, and the middle, where a visit starts

/** A small picture with light, dark, colour and fine detail in it, moved by `step` pixels, so that no effect finds nothing to do. */
export function smallPicture(step = 0) {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const at = (y * WIDTH + x) * 4;
      const slow = 128 + 90 * Math.sin((x + step) / 13) * Math.cos(y / 9);
      const fine = ((x + step) * 7 + y * 13) % 29;
      data[at] = slow + fine;
      data[at + 1] = 200 - slow * 0.6 + fine;
      data[at + 2] = 40 + slow * 0.5;
      data[at + 3] = 255;
    }
  }
  return { width: WIDTH, height: HEIGHT, data };
}

/**
 * Draws each effect of a parsed profile, and of its `closed` list, once at each of LEVELS and out of sight. Between two effects
 * it waits for `pause()`, and it stops when `going()` is false; `onDrawn()` is called after each. Gives the number of effects drawn. An effect that cannot be
 * drawn is passed over: the page says so when it draws the profile itself.
 */
export async function prepareProfile(renderer, profile, { going = () => true, pause = async () => {}, onDrawn = () => {} } = {}) {
  const pictures = [smallPicture(0), smallPicture(1)];
  const lists = [
    [profile.effects, (level) => profileValues(profile, level, {}, 1)],
    [profile.closed?.effects ?? [], (level) => closedValues(profile, level, 1)],
  ];
  let drawn = 0;
  for (const [effects, valuesAt] of lists) {
    for (let i = 0; i < effects.length; i++) {
      await pause();
      if (!going()) return drawn;
      let session = null;
      try {
        session = new Session(renderer, WIDTH, HEIGHT, [effects[i].effect]);
        let index = 0;
        for (const level of LEVELS) {
          const values = [valuesAt(level)[i]];
          // Two frames, the second moved: some effects do part of their work only from the second on.
          for (const picture of pictures) {
            session.frame(picture, values, { index, seconds: 1 + index / 24, repeat: false, preparing: true }, { show: false, read: false, blocks: index === 0 });
            index += 1;
          }
        }
        drawn += 1;
        onDrawn();
      } catch { /* passed over */ } finally {
        session?.dispose();
      }
    }
  }
  return drawn;
}
