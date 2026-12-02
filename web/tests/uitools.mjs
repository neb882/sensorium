// Helpers for tests that drive the page's own controls.
import path from 'node:path';
import { ready, rgbaToRgb } from './pagetools.mjs';
import { WEB } from './support.mjs';

/** How many times the picture on the page has been drawn. */
export const draws = (page) => page.evaluate(() => new Promise((resolve) => {
  // The page draws in a frame callback. A callback asked for now runs after every one already waiting, so the
  // count includes a draw that the last action asked for and that has not happened yet. Read at once, the
  // count missed that draw, and a test then took it for the draw of its next action.
  requestAnimationFrame(() => resolve(Number(document.getElementById('picture').dataset.draws || 0)));
}));

/** Waits until the picture has been drawn more times than `before`. */
export async function drawnAfter(page, before) {
  await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) > n, before, { timeout: 20000 });
  return draws(page);
}

/** Opens the page and waits for its first draw, which is all the page does by itself (WB-16): the photograph through the first listed profile. */
export async function openFirstLoad(browser, site, openPage, options) {
  const opened = await openPage(browser, site, options);
  await ready(opened.page);
  await opened.page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1, null, { timeout: 20000 });
  await draws(opened.page); // a draw that is still waiting is counted
  return opened;
}

const SAMPLE = path.join(WEB, 'sample.png');

/**
 * Opens the page to the state it started in before WB-16, so that the tests written for that start keep their meaning: after
 * the first load it chooses "No profile" and the sample picture, with the effect list's first effect (brightness
 * alteration) at its defaults (the page sets an effect's strengths to the middle when it is chosen alone, and this puts them
 * back), and waits for each of those draws.
 */
export async function openAndWait(browser, site, openPage, options) {
  const opened = await openFirstLoad(browser, site, openPage, options);
  const { page } = opened;
  let count = await draws(page);
  await page.locator('#profile-list').selectOption('');
  count = await drawnAfter(page, count);
  const strengths = await page.evaluate(() => {
    const effect = window.sensorium.effects.find((e) => e.name === document.getElementById('effect-list').value);
    return effect.params.filter((p) => p.strength).map((p) => ({ name: p.name, value: p.default }));
  });
  for (const { name, value } of strengths) await setSlider(page, `#param-0-${name}`, value);
  count = await drawnAfter(page, count);
  await choosePicture(page, SAMPLE);
  await drawnAfter(page, count);
  return opened;
}

/** Opens every effect of the profile in use (they start folded, WB-16), so that a test can press their sliders as a visitor would after opening them. */
export function openEffects(page) {
  return page.locator('details.effect').evaluateAll((all) => all.forEach((d) => { d.open = true; }));
}

/** The last picture the page drew, as {width, height, rgba, rgb}. */
export async function lastPicture(page) {
  const got = await page.evaluate(() => {
    const image = window.sensorium.lastRender();
    let text = '';
    for (let i = 0; i < image.data.length; i += 8192) text += String.fromCharCode(...image.data.subarray(i, i + 8192));
    return { width: image.width, height: image.height, base64: btoa(text) };
  });
  const rgba = new Uint8Array(Buffer.from(got.base64, 'base64'));
  return { width: got.width, height: got.height, rgba, rgb: rgbaToRgb(rgba) };
}

/** Gives the page's "Load a profile file" input a profile, as a file from the device. */
export function chooseProfile(page, data, name = 'chosen.json') {
  const buffer = Buffer.from(typeof data === 'string' ? data : JSON.stringify(data));
  return page.locator('#profile-file').setInputFiles({ name, mimeType: 'application/json', buffer });
}

/** Gives the page's "Choose a picture" input a file from disk. */
export const choosePicture = (page, file) => page.locator('#picture-file').setInputFiles(file);

/** Sets a range input the way a visitor's drag does, and says so to the page. */
export function setSlider(page, selector, value) {
  return page.locator(selector).evaluate((input, v) => {
    input.value = String(v);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

/** Adds a made-up effect that can flash and darkens the picture (`depth` from 0 to 1). */
export function registerFlasher(page) {
  return page.evaluate(() => {
    window.sensorium.register(
      { name: 'test-flash', summary: 'Darkens the picture. Made up, for a test.', flicker: true, built_to: '', params: [{ name: 'depth', low: 0, high: 1, default: 0, does: 'How dark.', strength: true }] },
      {
        create(gpu) {
          const program = gpu.program('test-flash', 'uniform sampler2D uImage; uniform float uDepth; out vec4 outColour; void main() { outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb * (1.0 - uDepth), 1.0); }');
          return {
            apply({ input, output, values }) { gpu.pass({ program, inputs: { uImage: input }, uniforms: { uDepth: values.depth }, target: output }); },
            dispose() {},
          };
        },
      },
    );
  });
}

/**
 * Adds a made-up effect with a parameter whose default (0.5 of 0.1 to 1) is off the slider's grid of hundredths
 * of the span: `amount` switches it on and `level` sets how dark.
 */
export function registerGrid(page) {
  return page.evaluate(() => {
    window.sensorium.register(
      {
        name: 'test-grid',
        summary: 'Darkens the picture. Made up, for a test.',
        flicker: false,
        built_to: '',
        params: [
          { name: 'amount', low: 0, high: 1, default: 0, does: 'How much.', strength: true },
          { name: 'level', low: 0.1, high: 1, default: 0.5, does: 'How dark.', strength: false },
        ],
      },
      {
        create(gpu) {
          const program = gpu.program('test-grid', 'uniform sampler2D uImage; uniform float uAmount; uniform float uLevel; out vec4 outColour; void main() { outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb * (1.0 - uAmount * uLevel), 1.0); }');
          return {
            apply({ input, output, values }) { gpu.pass({ program, inputs: { uImage: input }, uniforms: { uAmount: values.amount, uLevel: values.level }, target: output }); },
            dispose() {},
          };
        },
      },
    );
  });
}

export const messageOf = (page) => page.locator('#message').evaluate((box) => (box.hidden ? '' : box.textContent));
