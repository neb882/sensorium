// Helpers for tests that drive the page's own controls.
import { ready, rgbaToRgb } from './pagetools.mjs';

/** How many times the picture on the page has been drawn. */
export const draws = (page) => page.evaluate(() => Number(document.getElementById('picture').dataset.draws || 0));

/** Waits until the picture has been drawn more times than `before`. */
export async function drawnAfter(page, before) {
  await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) > n, before, { timeout: 20000 });
  return draws(page);
}

/** Opens the page's state to the point where the sample picture is on the canvas. */
export async function openAndWait(browser, site, openPage, options) {
  const opened = await openPage(browser, site, options);
  await ready(opened.page);
  await opened.page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1, null, { timeout: 20000 });
  return opened;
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

export const messageOf = (page) => page.locator('#message').evaluate((box) => (box.hidden ? '' : box.textContent));
