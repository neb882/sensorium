// Helpers for tests that need an effect the page has no module for. Every real effect has a module (or soon
// will), so such a test makes one up at test time: the page is served an `effects.json` with one more entry, and a
// profile list and profile files with the profiles that name it, through Playwright's `page.route`. The files on
// disk are not touched, and no module is registered, so the page holds the entry in its catalogue and nothing to
// draw it with.

import { ONE_STEP, answerNotice, openTune, startOn, closedRead, failedWords } from './support.mjs';
/** An entry shaped like those of web/effects.json, for an effect that exists nowhere. */
export const NOT_IN_THE_PAGE = {
  name: 'not-in-the-page',
  summary: 'Made up, for a test. The page has no module for it.',
  flicker: false,
  built_to: '',
  params: [{ name: 'amount', low: 0, high: 1, default: 0, does: 'How much. Made up, for a test.', strength: true, steady: false }],
};

/** A profile that names the made-up effect, with a curve for its one parameter. */
export const needsNotInThePage = (name = 'waiting') => ({
  format: 1,
  name,
  class: 'test',
  about: 'A profile written by a test. It names an effect the page has no module for, and means nothing else.',
  effects: [{ effect: NOT_IN_THE_PAGE.name, standing: 'guessed', source: 'For a test.', params: { amount: [[0, 0], [1, 1]] } }],
});

const json = (route, data) => route.fulfill({ status: 200, contentType: 'application/json; charset=utf-8', body: JSON.stringify(data) });

/**
 * Returns a function with the shape of `openPage` (support.mjs) that opens the page with `extraEffects` added to
 * the list of effects the page reads, and `extraProfiles` (a map of name to profile object) added to the profile
 * list and served as `profiles/<name>.json`.
 */
export function opener({ extraEffects = [], extraProfiles = {} } = {}) {
  return async function openRouted(browser, site, { width = 1280, height = 800, init = null, flashing = 'reduce', tune = true, start = 'still' } = {}) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(ONE_STEP);
    const problems = [];
    const requests = [];
    page.on('request', (request) => requests.push(request.url()));
    page.on('console', (message) => { if (message.type() === 'error') problems.push(`console error: ${message.text()}`); });
    page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
    page.on('requestfailed', (request) => { if (!closedRead(request)) problems.push(failedWords(request)); });
    if (extraEffects.length) {
      await page.route('**/effects.json', async (route) => json(route, [...await (await route.fetch()).json(), ...extraEffects]));
    }
    if (Object.keys(extraProfiles).length) {
      await page.route('**/profiles/index.json', async (route) => json(route, [...await (await route.fetch()).json(), ...Object.keys(extraProfiles)]));
      for (const [name, data] of Object.entries(extraProfiles)) await page.route(`**/profiles/${name}.json`, (route) => json(route, data));
    }
    if (flashing) await answerNotice(page, flashing); // as openPage does (FL-07)
    if (tune) await openTune(page); // and Tune open (WB-36)
    if (start) await startOn(page, start); // and the still picture (WB-39)
    if (init) await page.addInitScript(init);
    await page.goto(site.url);
    return { page, problems, requests };
  };
}
