// WB-16: "Hold to see the original". While the button is held a 2D canvas over the picture shows the source that was last
// drawn from, byte for byte; released, it is hidden. A press or a release asks for no draw, and frames of a playing video
// keep being drawn, counted and guarded during a hold. The made-up flashing effect of the guard's tests flashes by design:
// it is only counted here, in a browser nobody watches.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, readPng, WEB } from './support.mjs';
import { compare } from './pagetools.mjs';
import { draws, drawnAfter, openFirstLoad, openAndWait, setSlider, choosePicture } from './uitools.mjs';
import { registerSquare } from './guardtools.mjs';

let site, browser;
before(async () => {
  site = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.close();
});

const view = (page) => page.locator('#original-view');

/** The bytes of the 2D canvas `#original-view`, as RGB, and its size. */
async function viewPixels(page) {
  const got = await page.evaluate(() => {
    const canvas = document.getElementById('original-view');
    const data = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height).data;
    let text = '';
    for (let i = 0; i < data.length; i += 8192) text += String.fromCharCode(...data.subarray(i, i + 8192));
    return { width: canvas.width, height: canvas.height, base64: btoa(text) };
  });
  const rgba = Buffer.from(got.base64, 'base64');
  const rgb = new Uint8Array((rgba.length / 4) * 3);
  let alphaOk = true;
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) { rgb[j] = rgba[i]; rgb[j + 1] = rgba[i + 1]; rgb[j + 2] = rgba[i + 2]; if (rgba[i + 3] !== 255) alphaOk = false; }
  return { width: got.width, height: got.height, rgb, alphaOk };
}

const photo = () => readPng(path.join(WEB, 'photo.png'));
const centre = (page, selector = '#original') => page.locator(selector).evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });

function assertIsPhoto(pixels, what) {
  const original = photo();
  assert.equal(pixels.alphaOk, true);
  const difference = compare(pixels, original);
  assert.equal(difference.max, 0, `${what}: the original is the photograph's bytes exactly (largest difference ${difference.max})`);
}

test('held by a mouse: the original is the source\'s bytes exactly, lies exactly over the picture, asks for no draw, and goes on release', async () => {
  const opened = await openFirstLoad(browser, site, openPage, { width: 1280, height: 800 });
  const { page } = opened;
  try {
    assert.equal(await view(page).isVisible(), false, 'hidden at first');
    const settled = await draws(page);
    const at = await centre(page);
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await view(page).waitFor({ state: 'visible' });
    assertIsPhoto(await viewPixels(page), 'by mouse');
    const over = await page.evaluate(() => {
      const a = document.getElementById('picture').getBoundingClientRect();
      const b = document.getElementById('original-view').getBoundingClientRect();
      return [a.left - b.left, a.top - b.top, a.width - b.width, a.height - b.height].map((n) => Math.abs(n));
    });
    assert.ok(over.every((n) => n < 0.5), `laid exactly over the picture (${over})`);
    assert.equal(await page.locator('#original').evaluate((e) => e.classList.contains('held')), true);
    await page.waitForTimeout(150);
    assert.equal(await draws(page), settled, 'pressing asks for no draw');
    await page.mouse.up();
    await view(page).waitFor({ state: 'hidden' });
    await page.waitForTimeout(150);
    assert.equal(await draws(page), settled, 'releasing asks for none either');
    assert.equal(await page.locator('#original').evaluate((e) => e.classList.contains('held')), false);
    // The mouse leaving the button while held, and being released elsewhere, still ends it.
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await view(page).waitFor({ state: 'visible' });
    await page.mouse.move(5, 5);
    await page.mouse.up();
    await view(page).waitFor({ state: 'hidden' });
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});

test('held by a touch (a context with touch, and Input.dispatchTouchEvent): shown while the finger is down, hidden after', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('pageerror', (e) => problems.push(e.message));
  try {
    await page.goto(site.url);
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1);
    const cdp = await context.newCDPSession(page);
    const at = await centre(page);
    const settled = await draws(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x, y: at.y }] });
    await view(page).waitFor({ state: 'visible' });
    assertIsPhoto(await viewPixels(page), 'by touch');
    await page.waitForTimeout(150);
    assert.equal(await view(page).isVisible(), true, 'still shown while the finger stays down (no menu, no scroll takes it away)');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await view(page).waitFor({ state: 'hidden' });
    assert.equal(await draws(page), settled, 'no draw for either');
    // A cancelled touch ends it too.
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x, y: at.y }] });
    await view(page).waitFor({ state: 'visible' });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await view(page).waitFor({ state: 'hidden' });
    assert.deepEqual(problems, []);
  } finally {
    await context.close();
  }
});

for (const key of ['Space', 'Enter']) {
  test(`held by ${key}: shown from key down to key up; a repeated key down neither ends nor restarts it; a blur ends it`, async () => {
    const opened = await openFirstLoad(browser, site, openPage, { width: 1280, height: 800 });
    const { page } = opened;
    try {
      await page.evaluate(() => {
        window.__puts = 0;
        const put = CanvasRenderingContext2D.prototype.putImageData;
        CanvasRenderingContext2D.prototype.putImageData = function (...rest) { window.__puts += 1; return put.apply(this, rest); };
      });
      const settled = await draws(page);
      await page.locator('#original').focus();
      await page.keyboard.down(key);
      await view(page).waitFor({ state: 'visible' });
      assertIsPhoto(await viewPixels(page), key);
      assert.equal(await page.evaluate(() => window.__puts), 1, 'the original was put once');
      // Held down, the browser repeats the key: neither ends nor restarts.
      await page.keyboard.down(key);
      await page.keyboard.down(key);
      assert.equal(await view(page).isVisible(), true, 'a repeated key down does not end it');
      assert.equal(await page.evaluate(() => window.__puts), 1, 'and does not start it again');
      await page.keyboard.up(key);
      await view(page).waitFor({ state: 'hidden' });
      assert.equal(await draws(page), settled, 'no draw for any of it');
      // A blur of the window during a key hold ends it.
      await page.keyboard.down(key);
      await view(page).waitFor({ state: 'visible' });
      await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      await view(page).waitFor({ state: 'hidden' });
      await page.keyboard.up(key);
      assert.equal(await view(page).isVisible(), false, 'the key up that comes later does not bring it back');
      // So does the page being hidden.
      await page.keyboard.down(key);
      await view(page).waitFor({ state: 'visible' });
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await view(page).waitFor({ state: 'hidden' });
      await page.keyboard.up(key);
      // And so does the focus moving off the button.
      await page.keyboard.down(key);
      await view(page).waitFor({ state: 'visible' });
      await page.locator('#original').evaluate((e) => e.blur());
      await view(page).waitFor({ state: 'hidden' });
      await page.keyboard.up(key);
      assert.deepEqual(opened.problems, []);
    } finally {
      await page.close();
    }
  });
}

test('a held mouse is let go by the window\'s blur, and a long press does not open a menu: the button is made for it', async () => {
  const opened = await openFirstLoad(browser, site, openPage, { width: 390, height: 844 });
  const { page } = opened;
  try {
    const style = await page.locator('#original').evaluate((e) => { const s = getComputedStyle(e); return { touchAction: s.touchAction, userSelect: s.userSelect }; });
    assert.equal(style.touchAction, 'none');
    assert.equal(style.userSelect, 'none');
    assert.match(fs.readFileSync(path.join(WEB, 'style.css'), 'utf8'), /#original\s*\{[^}]*-webkit-touch-callout:\s*none/);
    const prevented = await page.locator('#original').evaluate((e) => {
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      e.dispatchEvent(event);
      return event.defaultPrevented;
    });
    assert.equal(prevented, true, 'the context menu is prevented');
    const at = await centre(page);
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await view(page).waitFor({ state: 'visible' });
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await view(page).waitFor({ state: 'hidden' });
    await page.mouse.up();
    assert.equal(await view(page).isVisible(), false);
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});

test('the original is the frame the effects were drawn from: after a new picture, and with no profile', async () => {
  const opened = await openAndWait(browser, site, openPage, { width: 1280, height: 800 });
  const { page } = opened;
  try {
    const sample = readPng(path.join(WEB, 'sample.png'));
    await page.locator('#original').focus();
    await page.keyboard.down('Space');
    await view(page).waitFor({ state: 'visible' });
    const pixels = await viewPixels(page);
    assert.deepEqual([pixels.width, pixels.height], [sample.width, sample.height]);
    assert.equal(compare(pixels, sample).max, 0, 'the sample picture, byte for byte');
    await page.keyboard.up('Space');
    assert.equal(await page.locator('#intensity-group').isVisible(), false, 'the button is there with no profile too');
    assert.equal(await page.locator('#original').isVisible(), true);
  } finally {
    await page.close();
  }
});

test('on the test video through the made-up flashing effect, a hold keeps the draws going, counted and guarded, and shows each frame\'s own source', async () => {
  const opened = await openAndWait(browser, site, openPage, { width: 1280, height: 800 });
  const { page } = opened;
  try {
    await registerSquare(page);
    await page.locator('#effect-list').selectOption('test-square');
    await page.locator('#flash-gate').waitFor({ state: 'visible' });
    await page.locator('#flash-ok').check();
    await setSlider(page, '#param-0-depth', 1);
    let count = await draws(page);
    await page.locator('#test-video').click();
    await page.locator('#transport').waitFor({ state: 'visible' });
    await drawnAfter(page, count);
    await page.locator('#play').click();
    // Hold with the keyboard (focus stays where it is, so the page's Play button can be clicked by script).
    await page.locator('#original').focus();
    await page.keyboard.down('Enter');
    await view(page).waitFor({ state: 'visible' });
    const first = await viewPixels(page);
    count = await draws(page);
    await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) > n + 6, count, { timeout: 20000 });
    assert.equal(await view(page).isVisible(), true, 'still held while the video plays');
    const later = await viewPixels(page);
    assert.ok(compare(first, later).max > 0, 'a later frame of the video put its own source into the view');
    // The guard counts and acts as it does without a hold.
    await page.waitForFunction(() => !document.getElementById('guard-note').hidden, null, { timeout: 25000 });
    assert.equal(await view(page).isVisible(), true);
    // Paused, the view holds the frame that is on show, byte for byte.
    await page.evaluate(() => document.getElementById('play').click());
    await page.waitForFunction(() => document.getElementById('play').textContent === 'Play');
    await page.waitForTimeout(500);
    const index = await page.evaluate(() => Math.round(Number(document.getElementById('position').value) * 24));
    const shown = await viewPixels(page);
    const wanted = await page.evaluate(async (i) => {
      const frame = await window.sensorium.testFrame(i);
      let text = '';
      for (let k = 0; k < frame.data.length; k += 8192) text += String.fromCharCode(...frame.data.subarray(k, k + 8192));
      return btoa(text);
    }, index);
    const rgba = Buffer.from(wanted, 'base64');
    const rgb = new Uint8Array((rgba.length / 4) * 3);
    for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) { rgb[j] = rgba[i]; rgb[j + 1] = rgba[i + 1]; rgb[j + 2] = rgba[i + 2]; }
    assert.equal(compare(shown, { width: 640, height: 360, rgb }).max, 0, `the view is test video frame ${index}`);
    await page.keyboard.up('Enter');
    await view(page).waitFor({ state: 'hidden' });
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});

test('after the source changes size the original is the new source: held on the photograph, released, held on the sample picture, which is smaller', async () => {
  const opened = await openFirstLoad(browser, site, openPage, { width: 1280, height: 800 });
  const { page } = opened;
  try {
    const sample = readPng(path.join(WEB, 'sample.png'));
    const original = photo();
    assert.notDeepEqual([sample.width, sample.height], [original.width, original.height], 'the two pictures have different sizes');
    await page.locator('#original').focus();
    await page.keyboard.down('Space');
    await view(page).waitFor({ state: 'visible' });
    const first = await viewPixels(page);
    assert.deepEqual([first.width, first.height], [original.width, original.height]);
    assert.equal(compare(first, original).max, 0);
    await page.keyboard.up('Space');
    await view(page).waitFor({ state: 'hidden' });
    const count = await draws(page);
    await choosePicture(page, path.join(WEB, 'sample.png'));
    await drawnAfter(page, count);
    await page.locator('#original').focus();
    await page.keyboard.down('Space');
    await view(page).waitFor({ state: 'visible' });
    const second = await viewPixels(page);
    assert.deepEqual([second.width, second.height], [sample.width, sample.height], 'the view has the new source\'s size');
    assert.equal(compare(second, sample).max, 0, 'and its pixels, byte for byte');
    const over = await page.evaluate(() => {
      const a = document.getElementById('picture').getBoundingClientRect();
      const b = document.getElementById('original-view').getBoundingClientRect();
      return [a.left - b.left, a.top - b.top, a.width - b.width, a.height - b.height].map((n) => Math.abs(n));
    });
    assert.ok(over.every((n) => n < 0.5), `still laid exactly over the picture (${over})`);
    await page.keyboard.up('Space');
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});

test('a key held and released while a pointer holds leaves the hold on until the pointer is let go, and the other way round', async () => {
  const opened = await openFirstLoad(browser, site, openPage, { width: 1280, height: 800 });
  const { page } = opened;
  try {
    const at = await centre(page);
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await view(page).waitFor({ state: 'visible' });
    await page.keyboard.down('Space');
    await page.keyboard.up('Space');
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    await page.waitForTimeout(150);
    assert.equal(await view(page).isVisible(), true, 'the pointer still holds it');
    assert.equal(await page.locator('#original').evaluate((e) => e.classList.contains('held')), true);
    await page.mouse.up();
    await view(page).waitFor({ state: 'hidden' });
    // A pointer let go while a key holds leaves it on.
    await page.locator('#original').focus();
    await page.keyboard.down('Space');
    await view(page).waitFor({ state: 'visible' });
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(150);
    assert.equal(await view(page).isVisible(), true, 'the key still holds it');
    await page.keyboard.up('Space');
    await view(page).waitFor({ state: 'hidden' });
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});
