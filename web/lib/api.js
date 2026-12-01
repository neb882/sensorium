// What a script can do with the page: render a picture through a profile, read a profile's values, list the
// effects and add one. The page's own controls use the same functions, so the tests and the page agree.
import { parseProfile, profileValues, ProfileError, isOff } from './profile.js';
import { createRenderer } from './render.js';

// The words beside the box a visitor ticks before a profile that can flash is drawn.
export const FLASH_WARNING = 'This can flash. Flashing pictures can trigger seizures in people with photosensitive epilepsy.';

// A seed is a whole number from 0 up to 2**31 - 1, the range the Python draws an effect's seed from.
function checkSeeds(seeds, count) {
  if (seeds === undefined || seeds === null) return;
  if (!Array.isArray(seeds) || seeds.length > count) throw new ProfileError(`seeds is a list with one seed, or nothing, for each of the profile's ${count} effects`);
  seeds.forEach((seed, i) => {
    if (seed !== undefined && seed !== null && !(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 31)) {
      throw new ProfileError(`seeds[${i}]: ${JSON.stringify(seed)} is not a whole number from 0 to ${2 ** 31 - 1}`);
    }
  });
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function asImage(image) {
  if (!image || !Number.isInteger(image.width) || !Number.isInteger(image.height) || image.width < 1 || image.height < 1 || !image.data) {
    throw new ProfileError('the picture must be an ImageData: a width, a height and the RGBA bytes');
  }
  if (image.data.length !== image.width * image.height * 4) throw new ProfileError('the picture\'s bytes do not fit its width and height');
  return image;
}

export function createApi({ effects, modules, gpu }) {
  const catalogue = [...effects];
  const moduleMap = new Map(modules.map((m) => [m.name, m]));
  const renderer = createRenderer(gpu, (name) => moduleMap.get(name));
  const listeners = [];
  let last = null;

  const parse = (data, fileName = null) => parseProfile(data, catalogue, (name) => moduleMap.has(name), fileName);

  /** The names of the effects in a parsed profile that can flash. */
  const flashing = (profile) => profile.effects.filter((use) => use.effect.flicker).map((use) => use.effect.name);

  /** Draws a parsed profile at an intensity. Refuses a profile that can flash unless `allowFlicker` is true.
   *  `seconds` is this frame's time (default 0) and `seeds` has a seed, or nothing, for each effect of the profile. */
  function renderParsed(image, profile, intensity, overrides = {}, { allowFlicker = false, seconds = 0, seeds } = {}) {
    asImage(image);
    if (!(typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 0)) throw new ProfileError(`seconds is the frame's time, a number from 0 up, not ${seconds}`);
    checkSeeds(seeds, profile.effects.length);
    const flash = flashing(profile);
    if (flash.length && !allowFlicker) {
      throw new ProfileError(`${flash.join(', ')} can flash, so nothing is drawn until the visitor has seen this warning and agreed. ${FLASH_WARNING}`);
    }
    if (image.width > gpu.gl.getParameter(gpu.gl.MAX_TEXTURE_SIZE) || image.height > gpu.gl.getParameter(gpu.gl.MAX_TEXTURE_SIZE)) {
      throw new ProfileError(`the picture is larger than this browser's graphics limit of ${gpu.gl.getParameter(gpu.gl.MAX_TEXTURE_SIZE)} pixels on a side`);
    }
    const values = profileValues(profile, intensity, overrides);
    const steps = profile.effects.map((use, i) => ({ effect: use.effect, values: values[i] }));
    const out = renderer.render(image, steps, { index: 0, seconds }, seeds ?? undefined);
    last = new ImageData(out.data, out.width, out.height);
    return last;
  }

  /** `render(imageData, profile, intensity, overrides, options)`: a promise of an ImageData of the same size. */
  async function render(image, profile, intensity, overrides = {}, options = {}) {
    return renderParsed(image, parse(profile), intensity, overrides, options);
  }

  /** The values a profile gives at an intensity. They need no shader, so this works for every effect in the
   *  list, whether or not the page has a module for it yet. */
  function values(profile, intensity) {
    return profileValues(parseProfile(profile, catalogue, () => true), intensity);
  }

  /** Adds an effect at run time: its entry in the shape of web/effects.json, and its module. For tests. */
  function register(entry, module) {
    const problems = [];
    if (!entry || !SLUG.test(entry.name ?? '')) problems.push('the effect\'s name must be lower-case words joined by hyphens');
    else if (catalogue.some((e) => e.name === entry.name)) problems.push(`the page already has an effect named ${entry.name}`);
    if (!Array.isArray(entry?.params) || entry.params.some((p) => !p || typeof p.name !== 'string' || ![p.low, p.high, p.default].every(Number.isFinite))) {
      problems.push('params must be a list of {name, low, high, default, does, strength}');
    }
    if (!module || typeof module.create !== 'function') problems.push('the module must have a create(gpu) function');
    if (problems.length) throw new ProfileError(problems.join('; '));
    const complete = { summary: '', flicker: false, built_to: '', ...entry, params: entry.params.map((p) => ({ does: '', strength: false, ...p })) };
    catalogue.push(complete);
    moduleMap.set(entry.name, module);
    listeners.forEach((listener) => listener(complete));
    return complete;
  }

  return {
    catalogue,
    parse,
    flashing,
    renderParsed,
    gpu,
    hasModule: (name) => moduleMap.has(name),
    onRegister: (listener) => listeners.push(listener),
    lastRender: () => last,
    // The part that is put on window.sensorium.
    public: { render, values, effects: catalogue, register, lastRender: () => last },
  };
}

export { isOff };
