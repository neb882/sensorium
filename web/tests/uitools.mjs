// Helpers for tests that drive the page's own controls.
import { ready, rgbaToRgb } from './pagetools.mjs';
import { ONE_STEP, useOwn } from './support.mjs';

/** How many times the picture on the page has been drawn. */
export const draws = (page) => page.evaluate(() => new Promise((resolve) => {
  // The page draws in a frame callback. A callback asked for now runs after every one already waiting, so the
  // count includes a draw that the last action asked for and that has not happened yet. Read at once, the
  // count missed that draw, and a test then took it for the draw of its next action.
  requestAnimationFrame(() => resolve(Number(document.getElementById('picture').dataset.draws || 0)));
}));

/** Waits until the picture has been drawn more times than `before`. */
export async function drawnAfter(page, before) {
  await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) > n, before, { timeout: ONE_STEP });
  return draws(page);
}

/**
 * Pauses what plays, if anything does, and waits for the redraw that a pause asks for. A test that counts or records the draws after a
 * pause takes that redraw for a later one if it reads too soon, and no fixed sleep is long enough for every machine.
 */
export async function pauseDrawn(page) {
  const before = await page.evaluate(() => {
    const play = document.getElementById('play');
    if (play.dataset.playing !== 'true') return null;
    play.click();
    return Number(document.getElementById('picture').dataset.draws || 0);
  });
  if (before !== null) await drawnAfter(page, before);
  await draws(page); // where a last frame of the play came first, the pause's own redraw is the next
}

/**
 * Waits as `waitForFunction` does until `done(arg)` holds, and fails where the page was longer than `within` seconds about it, by the
 * page's own time: that is counted in turns of a timer, no turn for more than 50 ms. So the seconds in which the page draws, or a slow
 * machine gives it no turn, are not held against it, and a page that waits for no reason is. For what a visitor would mind coming late.
 * Not where the page's timers are a test's (`page.clock`). Gives those seconds.
 */
export async function soon(page, done, arg = null, { within = 3 } = {}) {
  const took = await page.evaluate(`new Promise((resolve) => {
    const done = ${done};
    let [own, last] = [0, performance.now()];
    const look = () => {
      const now = performance.now();
      own += Math.min(now - last, 50) / 1000;
      last = now;
      if (done(${JSON.stringify(arg)})) resolve(own);
      else if (own > ${within}) resolve(Infinity);
      else setTimeout(look, 20);
    };
    look();
  })`);
  if (took > within) throw new Error(`the page was more than ${within} seconds of its own late: ${done}`);
  return took;
}

/** Opens the page's state to the point where the sample picture is on the canvas. */
export async function openAndWait(browser, site, openPage, options) {
  const opened = await openPage(browser, site, options);
  await ready(opened.page);
  // Where storage is blocked the answer could not be kept, and the flash notice (FL-07) is up: it is answered as `openPage` would.
  if (options?.flashing !== null && await opened.page.locator('#flash-notice').isVisible()) {
    await opened.page.locator(options?.flashing === 'made' ? '#flash-made' : '#flash-reduce').click();
  }
  await opened.page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1, null, { timeout: ONE_STEP });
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

/**
 * Presses "Moss path" and waits until a frame of it has been drawn. The transport and one more draw are not enough: over a
 * photo that plays (WB-66) both are there before the scene is. So each draw is asked, as it is counted, whether the scene is on show.
 */
export async function loadTestVideo(page) {
  await page.evaluate(() => {
    window.__sceneDrawn = false;
    const observer = new MutationObserver(() => {
      if (document.getElementById('test-video-note').hidden || document.getElementById('test-video').getAttribute('aria-pressed') !== 'true') return;
      observer.disconnect();
      window.__sceneDrawn = true;
    });
    observer.observe(document.getElementById('picture'), { attributes: true, attributeFilter: ['data-draws'] });
  });
  await useOwn(page, '#test-video');
  await page.locator('#transport').waitFor({ state: 'visible' });
  await page.waitForFunction(() => window.__sceneDrawn, null, { timeout: ONE_STEP });
}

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
