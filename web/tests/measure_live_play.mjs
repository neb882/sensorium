// Not a test: WB-29's measurements of the page's live play of a chosen video. For a clip of 1280 by 720 and one of 1920 by
// 1080 (6 seconds at 30 frames a second, made in the browser, playtools.mjs), through lsd-draft at 1 and with no profile (the
// first effect of the list at its defaults, which draws nothing): the new frames drawn a second while the clip plays for 5
// seconds, and the milliseconds of a frame's parts. The browser is the tests' Chromium, drawing WebGL 2 in software
// (SwiftShader), on a machine other work shares: the figures move from run to run.
//   node web/tests/measure_live_play.mjs [the page's folder] [label] [lsd-draft or none] [720 or 1080]
// The page's folder is web/ by default; another (an earlier commit's web/, from `git archive`) measures that page. Where the
// page has the size choice beside Play (WB-29), the 1080p clip is measured at 1280 and at Full, and the 720p clip at 1280: a
// fixed size, which Auto, the default since WB-51, would step down from.
//
// The parts: every `readPixels` is made twice, the first waiting for the work the read needs and charged to it, the second the
// read alone (`gl.finish()` does not wait for SwiftShader's work in Chrome's graphics process; a read does). "draw" is the
// upload and the effects, "count" the block means' passes and their read of 576 floats, "read-back" the whole frame's, and
// "video read" the 2D canvas's `drawImage` of the video and `getImageData`. These runs are slower than the plain ones.
import { serve, launch, openPage } from './support.mjs';
import { openAndWait, setSlider } from './uitools.mjs';
import { chooseClip } from './videotools.mjs';
import { encodedClip } from './playtools.mjs';

const FOLDER = process.argv[2] || undefined;
const LABEL = process.argv[3] || (FOLDER ? FOLDER : 'web/');
const PLAY = 5; // seconds of play
const ONLY_PROFILE = process.argv[4] || '';
const ONLY_SIZE = process.argv[5] || '';

const INSTRUMENT = () => {
  const t = { on: false, parts: {} };
  window.__timing = t;
  const add = (name, ms) => { if (t.on) t.parts[name] = (t.parts[name] ?? 0) + ms; };
  const proto = WebGL2RenderingContext.prototype;
  const read = proto.readPixels;
  proto.readPixels = function (...args) {
    if (!t.on) return read.apply(this, args);
    const floats = args[5] === this.FLOAT;
    const whole = !floats && args[2] * args[3] > 1;
    let began = performance.now();
    read.apply(this, args);
    add(floats ? 'count' : 'draw', performance.now() - began);
    began = performance.now();
    const out = read.apply(this, args);
    add(floats ? 'count' : whole ? 'read-back' : 'draw', performance.now() - began);
    return out;
  };
  const upload = (original) => function (...args) {
    if (!t.on) return original.apply(this, args);
    const began = performance.now();
    const out = original.apply(this, args);
    add('draw', performance.now() - began);
    return out;
  };
  proto.texImage2D = upload(proto.texImage2D);
  proto.texSubImage2D = upload(proto.texSubImage2D);
  for (const name of ['drawImage', 'getImageData']) {
    const original = CanvasRenderingContext2D.prototype[name];
    CanvasRenderingContext2D.prototype[name] = function (...args) {
      if (!t.on || this.canvas.width < 64 || (name === 'drawImage' && !(args[0] instanceof HTMLVideoElement))) return original.apply(this, args);
      const began = performance.now();
      const out = original.apply(this, args);
      add('video read', performance.now() - began);
      return out;
    };
  }
};

const site = await serve(FOLDER);
const browser = await launch();
console.log(`${LABEL}: Chromium ${browser.version()}, WebGL 2 drawn in software (SwiftShader through ANGLE)`);

const drawsOf = (page) => page.evaluate(() => Number(document.getElementById('picture').dataset.draws || 0));

async function play(page, timed) {
  await page.evaluate((on) => { window.__timing.on = on; window.__timing.parts = {}; }, timed);
  await page.evaluate(() => { const p = document.getElementById('position'); p.value = '0'; p.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(800);
  const start = await drawsOf(page);
  const began = Date.now();
  await page.locator('#play').click();
  await page.waitForTimeout(PLAY * 1000);
  if ((await page.locator('#play').textContent()) === 'Pause') await page.locator('#play').click();
  const seconds = (Date.now() - began) / 1000;
  const drawn = (await drawsOf(page)) - start;
  const parts = await page.evaluate(() => { window.__timing.on = false; return window.__timing.parts; });
  return { drawn, seconds, parts };
}

for (const [width, height] of [[1280, 720], [1920, 1080]].filter(([, h]) => !ONLY_SIZE || String(h) === ONLY_SIZE)) {
  const maker = await openPage(browser, site);
  const clip = await encodedClip(maker.page, { width, height, seconds: 6, fps: 30 });
  await maker.page.close();
  for (const profile of ['lsd-draft', ''].filter((p) => !ONLY_PROFILE || (p || 'none') === ONLY_PROFILE)) {
    const { page } = await openAndWait(browser, site, openPage, { init: INSTRUMENT });
    page.setDefaultTimeout(300000);
    if (profile) {
      await page.locator('#profile-list').selectOption(profile);
      await page.locator('#intensity').waitFor({ state: 'visible' });
      await setSlider(page, '#intensity', 1);
    }
    const before = await drawsOf(page);
    await chooseClip(page, clip, 'clip.webm');
    await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) > n, before, { timeout: 300000 });
    const sizes = (await page.locator('#draw-size').count()) ? (height > 720 ? ['1280', '0'] : ['1280']) : [null];
    for (const size of sizes) {
      if (size !== null) {
        await page.locator('#draw-size').selectOption(size);
        await page.waitForTimeout(1500);
      }
      const drawnAt = await page.evaluate(() => `${document.getElementById('picture').width} by ${document.getElementById('picture').height}`);
      const plain = await play(page, false);
      const timed = await play(page, true);
      const n = Math.max(1, timed.drawn);
      const parts = ['draw', 'count', 'read-back', 'video read'].map((name) => `${name} ${((timed.parts[name] ?? 0) / n).toFixed(1)}`).join(', ');
      console.log(`${width} by ${height}, ${profile ? `${profile} at 1` : 'no profile'}, drawn at ${drawnAt}: ${(plain.drawn / plain.seconds).toFixed(2)} frames a second (${plain.drawn} in ${plain.seconds.toFixed(1)} s); timed in parts, ms a frame over ${timed.drawn} frames: ${parts}`);
    }
    await page.close();
  }
}

await browser.close();
await site.close();
process.exit(0);
