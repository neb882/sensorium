// Preparing a profile's effects before they are needed (WB-61). A browser makes an effect ready the first time it is drawn: its
// programs are compiled then, and the page answers nothing meanwhile. For a whole draft that was about 3 seconds in the tests'
// browser, spread over the first seconds of the come-up as each effect came in. So the page draws each effect once, small and out of sight, while the visitor
// reads the flash notice. Nothing drawn here is shown, counted or kept, and nothing about the profile's own drawing changes:
// each effect is drawn by a session of its own, which is let go of. PF-04: so is a look a visitor has just chosen, while the one
// before it plays on, and so are the others while nothing is happening (app.js, `madeReady` and `prepareQuietly`).
import { Session, closedPlaceSeeds, BETWEEN } from './render.js';
import { profileValues, closedValues, closedLight } from './profile.js';
import { versionSeed } from './seed.js';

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

/** How many effects a parsed profile's two lists hold. */
export const sizeOf = (profile) => profile.effects.length + (profile.closed?.effects?.length ?? 0);

/**
 * Draws each effect of a parsed profile, and of its `closed` list, once at each of LEVELS and out of sight. Between two effects
 * it waits for `pause()`, and it stops when `going()` is false; `onDrawn()` is called after each. Gives the number of effects drawn. An effect that cannot be
 * drawn is passed over: the page says so when it draws the profile itself.
 *
 * PF-04: `version` is the version it will be shown at, whose seeds each effect gets, so that a place or a form drawn by chance is the
 * one that will be drawn. `done` is a Set in which each effect gone through is noted: given again, the work goes on from there.
 * `most` is how many effects this call may take. With `whole` (the seconds of the frame on show) the look is drawn once more at the end as
 * one, at that time, which reaches what is drawn only between the effects. Where the browser compiles programs beside one
 * another, those of all the effects this call may take are begun first, and the page goes on while they are made.
 */
export async function prepareProfile(renderer, profile, { going = () => true, pause = async () => {}, onDrawn = () => {}, version = 0, done = new Set(), most = Infinity, whole = null } = {}) {
  const pictures = [smallPicture(0), smallPicture(1)];
  const { gpu } = renderer;
  const open = profile.effects.map((use) => use.effect);
  const shut = (profile.closed?.effects ?? []).map((use) => use.effect);
  const places = closedPlaceSeeds(open.map((effect) => effect.name), shut.map((effect) => effect.name), [], version);
  const work = [
    ...open.map((effect, i) => ({ key: `open ${i}`, effect, seed: versionSeed(version, i, effect.name), place: null, values: (level) => profileValues(profile, level, {}, 1)[i] })),
    ...shut.map((effect, i) => ({ key: `closed ${i}`, effect, seed: versionSeed(version, i, `closed ${effect.name}`), place: [places[i]], values: (level) => closedValues(profile, level, 1)[i] })),
  ].filter(({ key }) => !done.has(key)).slice(0, most);
  const sessionOf = ({ effect, seed, place }) => new Session(renderer, WIDTH, HEIGHT, [effect], [seed], null, 0, place);

  if (gpu.parallel && work.length) {
    await pause();
    if (!going()) return 0;
    for (const one of work) {
      try { gpu.start(() => sessionOf(one)).dispose(); } catch { /* passed over below */ }
    }
    while (gpu.compiling()) {
      await pause();
      if (!going()) return 0;
    }
  }
  /** `work`, with every program it asks for drawn with, and the card's work waited for, so that it does not pile up under the next frame shown. */
  const drawAll = (work) => {
    const [texture, target] = [gpu.acquire(WIDTH, HEIGHT, 'rgba16f'), gpu.acquire(WIDTH, HEIGHT, BETWEEN)];
    try { gpu.drawAll(work, texture, target); gpu.finish(); } finally { gpu.release(texture); gpu.release(target); }
  };
  let drawn = 0;
  for (const one of work) {
    await pause();
    if (!going()) return drawn;
    let session = null;
    try {
      drawAll(() => {
        session = sessionOf(one);
        let index = 0;
        for (const level of LEVELS) {
          const values = [one.values(level)];
          // Two frames, the second moved: some effects do part of their work only from the second on.
          for (const picture of pictures) {
            session.frame(picture, values, { index, seconds: 1 + index / 24, repeat: false }, { show: false, read: false, blocks: index === 0 });
            index += 1;
          }
        }
      });
      done.add(one.key);
      drawn += 1;
      onDrawn();
    } catch {
      if (!gpu.lost) done.add(one.key); // passed over
    } finally {
      session?.dispose();
    }
  }
  if (whole === null || done.has('whole')) return drawn;
  await pause();
  if (!going()) return drawn;
  let session = null;
  try {
    session = new Session(renderer, WIDTH, HEIGHT, open, [], profile.closed ?? null, version);
    // The eyes half shut, so that the closed list is drawn and mixed in, and the guard's blend, which a flash may call for.
    const eyes = { p: 0.5, since: 1, seconds: whole };
    const values = profileValues(profile, 1, {}, whole, 1);
    const closing = profile.closed ? { closedValues: closedValues(profile, 1, whole, 1), light: closedLight(profile, 1) } : {};
    drawAll(() => {
      void [renderer.present, renderer.blend, renderer.mix, renderer.dim]; // asked for, and so drawn with
      pictures.forEach((picture, index) => session.frame(picture, values, { index, seconds: whole + index / 24, repeat: false }, { show: false, read: false, blocks: true, damp: 0.5, ...closing, eyes }));
    });
    done.add('whole');
  } catch { /* passed over */ } finally {
    session?.dispose();
  }
  return drawn;
}
