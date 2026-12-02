// Helpers for the tests of stepped copies in the page (WB-11): profiles written at test time with `reach` turned up
// so that the effect is on, and the render of a picture through a profile in both the page and the Python.
import { referenceRender, pageRender } from './pagetools.mjs';
import { profileOf, writeProfile, holdsBound } from './effecttools.mjs';

/** `reach` that is 0.1 at intensity 1, so that the effect is on. */
export const REACH = [[0, 0], [1, 0.1]];

/**
 * A profile of stepped copies with `reach` as given (REACH unless said) and one more curve for each parameter named in
 * `others`: a number is held at that value, whatever the intensity.
 */
export function copiesProfile(others = {}, reach = REACH) {
  const params = { reach };
  for (const [name, value] of Object.entries(others)) params[name] = typeof value === 'number' ? [[0, value]] : value;
  return profileOf('stepped-copies', params);
}

/**
 * The page's render and the Python's render of one picture through one profile at intensity 1, the bound held between
 * them. Returns both pictures.
 */
export async function bothRenders(assert, session, folder, picture, profile, label, intensity = 1) {
  const file = writeProfile(folder, profile, label);
  const wanted = referenceRender(picture.file, file, intensity, folder, `${label}-ref`);
  const got = await pageRender(session.page, picture, profile, intensity);
  holdsBound(assert, label, got, wanted);
  return { got, wanted };
}

