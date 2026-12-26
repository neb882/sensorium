// WB-75: a new picture brings a new version. A version nobody chose is dealt anew where the visitor puts in a picture or a video, by the
// button or a drop, presses another scene of the page, or turns the camera on; one that was chosen ("Another version", "Back to the one
// before", a link) stays, and so does version 0; and nothing else deals one. These tests hold that, that the new picture is drawn in its
// version from its first frame and no more often than in a version that stays, that the version is the drawn one and not a number on the page alone,
// that a new video's sound is made once, for its version, that the sliders a visitor moved stay, that a new version is never the one in use, and
// that a save of what was on show before ends or is offered no longer. The pages are opened as a visitor opens them (`version: null`), with a
// chance that gives another number at each call. Every draft is answered with one light profile made here, whose spreads and choice are the
// only things a version changes. Nothing here is shown to a person. What was broken to prove each: docs/reports/WB-75.md.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve, openPage, tempFolder, useOwn, pressControl, BROWSER_FLAGS, ONE_STEP } from './support.mjs';
import { openAndWait, chooseProfile, choosePicture, setSlider, draws, drawnAfter } from './uitools.mjs';
import { exactClip, chooseClip, canvasPixels } from './videotools.mjs';
import { soundClip, soundMark, soundSettled } from './soundtools.mjs';
import { saveAndWait } from './savetools.mjs';
import { ready, openingVideo } from './pagetools.mjs';

const use = (effect, params) => ({ effect, standing: 'guessed', source: 'For a test.', params });
/** Three effects that take no seed: a version changes the picture by the two spreads and the choice alone. */
const light = (name, extra = {}) => ({
  format: 1, name, class: 'test', about: 'For a test of versions. It stands for no substance.',
  effects: [
    use('colour-enhancement', { vividness: { curve: [[0, 0], [1, 1.6]], spread: 0.4 } }),
    use('contrast', { amount: { curve: [[0, 0], [1, 0.5]], spread: 0.3 } }),
    use('brightness-alteration', { stops: [[0, 0], [1, -0.5]] }),
  ],
  choices: [{ name: 'light', options: [{ name: 'as it is', share: 0.5 }, { name: 'dim', share: 0.5, set: [{ effect: 'brightness-alteration', param: 'stops', value: [[0, 0], [1, -1.5]] }] }] }],
  ...extra,
});
const SOUNDING = light('sounding', { sound: [use('knocks', { amount: [[0, 0], [1, 0.8]], every: [[0, 4]] })] });

let site, browser, folder, photoA, photoB, clip, heardA, heardB;
before(async () => {
  site = await serve();
  const args = [...BROWSER_FLAGS, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'];
  try {
    browser = await chromium.launch({ args });
  } catch (error) {
    if (!process.env.CHROMIUM_EXECUTABLE) throw error;
    browser = await chromium.launch({ args, executablePath: process.env.CHROMIUM_EXECUTABLE });
  }
  folder = tempFolder('new-picture');
  const maker = await openPage(browser, site);
  try {
    clip = await exactClip(maker.page, { seconds: 1, fps: 10 });
    heardA = await soundClip(maker.page, { seconds: 1 });
    heardB = await soundClip(maker.page, { seconds: 1, width: 80, height: 48 });
    // Two photos of coloured bands, told apart by their sizes.
    const png = async (name, width, height) => {
      const base64 = await maker.page.evaluate(([w, h]) => {
        const canvas = document.createElement('canvas');
        Object.assign(canvas, { width: w, height: h });
        const context = canvas.getContext('2d');
        for (let x = 0; x < w; x += 4) { context.fillStyle = `hsl(${(x * 360) / w} 60% 50%)`; context.fillRect(x, 0, 4, h); }
        return canvas.toDataURL('image/png').split(',')[1];
      }, [width, height]);
      const file = path.join(folder, name);
      fs.writeFileSync(file, Buffer.from(base64, 'base64'));
      return file;
    };
    photoA = await png('a.png', 96, 64);
    photoB = await png('b.png', 120, 64);
  } finally {
    await maker.page.close();
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});
const A = '96x64';
const B = '120x64';
const CLIP = '160x90';

/** In the page before it starts: another number at each call for chance, and each draw noted with its version and what it was of. */
function watchDraws() {
  let calls = 0;
  window.__chances = []; // the numbers a test wants next, before the usual ones
  crypto.getRandomValues = (array) => { calls += 1; array[0] = window.__chances.shift() ?? 1000 + 7 * calls; return array; };
  window.__drawn = [];
  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('picture');
    new MutationObserver(() => {
      const place = document.querySelector('#places [data-place][aria-pressed="true"]')?.dataset.place;
      const camera = document.getElementById('camera').getAttribute('aria-pressed') === 'true';
      window.__drawn.push({ count: Number(canvas.dataset.draws), version: Number(canvas.dataset.drawnVersion), of: camera ? 'camera' : place ?? `${canvas.width}x${canvas.height}` });
    }).observe(canvas, { attributes: true, attributeFilter: ['data-draws'] });
  });
}

/** Opens the page with every draft light; `reduced` for a device that asks for reduced motion, where a photo stands still. */
function pageTest(name, body, { reduced = false, hash = '', held = null, init = watchDraws, ...options } = {}) {
  test(name, { timeout: 240000 }, async () => {
    const visitor = {
      async newPage(settings) {
        const page = await browser.newPage({ ...settings, reducedMotion: reduced ? 'reduce' : 'no-preference' });
        await page.route('**/profiles/*-draft.json', async (route) => {
          const draft = path.basename(new URL(route.request().url()).pathname, '.json');
          await held?.(draft);
          await route.fulfill({ json: light(draft) });
        });
        return page;
      },
    };
    const opened = await openAndWait(visitor, { url: `${site.url}${hash}` }, openPage, { version: null, init, ...options });
    try {
      await opened.page.waitForFunction(() => !document.getElementById('app').dataset.starting);
      if (!hash) await pick(opened.page, 'psilocybin-draft'); // the tests' visit has the memory of a course alone, and so no profile
      await body(opened.page);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

const versionNow = async (page) => Number(await page.locator('#app').getAttribute('data-version'));
const lineHidden = (page) => page.locator('#version').isHidden();
/** Does `act`, waits until what it brings (`of`: a size, a scene's place or 'camera') has been drawn, and gives the draws of it. */
async function brings(page, of, act) {
  const from = await page.evaluate(() => window.__drawn.length);
  await act();
  const seen = () => page.evaluate(([n, what]) => window.__drawn.slice(n).filter((draw) => draw.of === what), [from, of]);
  await page.waitForFunction(([n, what]) => window.__drawn.slice(n).some((draw) => draw.of === what), [from, of], { timeout: ONE_STEP });
  return seen();
}
/** The same, with a new version: neither 0 nor the one before, and every draw of what is new is in it. Gives the version. */
async function deals(page, of, act, what) {
  const was = await versionNow(page);
  const drawn = await brings(page, of, act);
  const now = await versionNow(page);
  assert.ok(now > 0 && now !== was, `${what}: version ${now} after ${was}`);
  assert.deepEqual([...new Set(drawn.map((draw) => draw.version))], [now], `${what}: every draw of it is in version ${now}`);
  assert.equal(await lineHidden(page), true, `${what}: the line stays hidden`);
  return now;
}
/** The same, with the version it had. */
async function keeps(page, of, act, what) {
  const was = await versionNow(page);
  const drawn = await brings(page, of, act);
  assert.equal(await versionNow(page), was, `${what}: the version stays`);
  assert.deepEqual([...new Set(drawn.map((draw) => draw.version))], [was], `${what}: and is the one drawn`);
}
/** Does `act`, which draws nothing new or only what is on show, and holds the version. */
async function holds(page, act, what) {
  const was = await versionNow(page);
  await act();
  await draws(page);
  assert.equal(await versionNow(page), was, `${what}: the version stays`);
}
const twoPhotosKeep = async (page, what) => {
  await keeps(page, A, () => choosePicture(page, photoA), `${what}, one photo`);
  await keeps(page, B, () => choosePicture(page, photoB), `${what}, a second`);
};
const drop = (page, file) => page.evaluate((base64) => {
  const data = new DataTransfer();
  data.items.add(new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], 'dropped.png', { type: 'image/png' }));
  document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }));
}, fs.readFileSync(file).toString('base64'));
const pick = async (page, name) => { const count = await draws(page); await page.locator('#profile-list').selectOption(name); await drawnAfter(page, count); };

/** What `window.sensorium.render` draws of a photo at a version, with the sliders of `moved` (`{ place: { parameter: value } }`), as bytes of RGBA. */
const rendered = (page, file, version, { profile = light('psilocybin-draft'), moved = {} } = {}) => page.evaluate(async ({ base64, version, profile, moved }) => {
  const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], { type: 'image/png' }));
  const flat = document.createElement('canvas');
  Object.assign(flat, { width: bitmap.width, height: bitmap.height });
  const context = flat.getContext('2d');
  context.drawImage(bitmap, 0, 0);
  const out = await window.sensorium.render(context.getImageData(0, 0, flat.width, flat.height), profile, 1, moved, { version });
  return Array.from(out.data);
}, { base64: fs.readFileSync(file).toString('base64'), version, profile, moved });
/** How often the photo on show, which stands, has been drawn since it came: read past the half second after which it may be drawn sharp. */
async function drawsOf(page, of) {
  await page.waitForTimeout(800);
  await draws(page);
  return page.evaluate((what) => { const all = window.__drawn; const from = all.findLastIndex((draw) => draw.of !== what); return all.length - 1 - from; }, of);
}
const bytes = (rgba) => Buffer.from(rgba).toString('base64');

pageTest('two photos one after the other are two versions, and the same file again a third; each is drawn in its version alone, with no draw more than in a version that stays, and is what `render` draws at it', async (page) => {
  await setSlider(page, '#intensity', 1);
  await draws(page);
  const first = await deals(page, A, () => choosePicture(page, photoA), 'one photo');
  const second = await deals(page, B, () => choosePicture(page, photoB), 'a second');
  assert.notEqual(second, first);
  const count = await drawsOf(page, B);
  const canvas = bytes((await canvasPixels(page)).rgba);
  const [now, before] = [bytes(await rendered(page, photoB, second)), bytes(await rendered(page, photoB, first))];
  assert.notEqual(now, before, 'the two versions can be told apart');
  assert.equal(canvas, now, `the canvas is the photo in version ${second}`);
  // The same file again: its draw is told by its count, since the photo before had its size.
  const drawn = await deals(page, B, () => choosePicture(page, photoB), 'the same file again');
  assert.ok(drawn !== second && drawn !== first);
  // Dealing draws nothing of its own: a photo that stands is drawn as often in a version that stays.
  await pressControl(page, '#another');
  await keeps(page, A, () => choosePicture(page, photoA), 'a photo in a chosen version');
  assert.equal(count, await drawsOf(page, A), 'a dealt version adds no draw');
}, { reduced: true });

pageTest('a video, a dropped photo, a scene of the page and the camera each bring a version, with every frame of theirs in it; the scene on show pressed again brings none', async (page) => {
  await openingVideo(page);
  const seen = [await versionNow(page)];
  seen.push(await deals(page, 'moss', () => useOwn(page, '#test-video'), 'another scene'));
  await keeps(page, 'moss', () => useOwn(page, '#test-video'), 'the scene on show pressed again');
  seen.push(await deals(page, CLIP, () => chooseClip(page, clip), 'a video'));
  seen.push(await deals(page, A, () => drop(page, photoA), 'a dropped photo'));
  seen.push(await deals(page, 'camera', () => useOwn(page, '#camera'), 'the camera'));
  assert.equal(new Set(seen).size, seen.length, `each another: ${seen}`);
}, { start: null });

pageTest('after "Another version" the version stays through two photos, and after "Back to the one before", which returns to the dealt one, too', async (page) => {
  const dealt = await deals(page, B, () => choosePicture(page, photoB), 'a photo');
  await pressControl(page, '#another');
  const chosen = await versionNow(page);
  assert.notEqual(chosen, dealt);
  await twoPhotosKeep(page, 'after "Another version"');
  await pressControl(page, '#version-back');
  assert.equal(await versionNow(page), dealt, '"Back" returns to the version that was dealt');
  assert.equal(await lineHidden(page), true, 'and there is none before it');
  await twoPhotosKeep(page, 'after "Back"');
});

for (const [what, suffix, version] of [['a link with a version', '&v=5', 5], ['a link with none', '', 0]]) {
  pageTest(`after ${what} the version stays through two photos`, async (page) => {
    assert.equal(await page.locator('#app').getAttribute('data-link'), 'applied');
    assert.equal(await versionNow(page), version);
    await twoPhotosKeep(page, what);
  }, { hash: `#p=dmt-draft&i=0.5${suffix}` });
}

pageTest('a link put into the address of an open page chooses its version, and one that is refused chooses none', async (page) => {
  await page.evaluate(() => { location.hash = '#p=dmt-draft&i=0.5&v=abc'; });
  await page.waitForFunction(() => document.getElementById('app').dataset.link === 'ignored');
  await deals(page, A, () => choosePicture(page, photoA), 'a photo after a refused link');
  await page.evaluate(() => { location.hash = '#p=dmt-draft&i=0.5&v=5'; });
  await page.waitForFunction(() => document.getElementById('app').dataset.link === 'applied');
  assert.equal(await versionNow(page), 5);
  await twoPhotosKeep(page, 'after the link');
});

pageTest('version 0 is never dealt away: a visit that drew it keeps it through two photos', async (page) => {
  assert.equal(await versionNow(page), 0);
  await twoPhotosKeep(page, 'on version 0');
}, { version: 0 });

pageTest('a second visit with a remembered substance chooses no version: two photos are two versions', async (page) => {
  await pick(page, 'dmt-draft');
  await page.reload();
  await ready(page);
  await page.waitForFunction(() => document.getElementById('app').dataset.memory === 'applied' && !document.getElementById('app').dataset.starting);
  assert.equal(await page.locator('#profile-list').inputValue(), 'dmt-draft');
  const first = await deals(page, A, () => choosePicture(page, photoA), 'one photo');
  assert.notEqual(await deals(page, B, () => choosePicture(page, photoB), 'a second'), first);
});

{
  let release = null; // set while the remembered substance is to wait
  let waits = null;
  let reads = 0;
  pageTest('a photo put in while the remembered substance is being read keeps the version it was dealt', async (page) => {
    await pick(page, 'dmt-draft');
    waits = new Promise((resolve) => { release = resolve; });
    reads = 0;
    await page.reload();
    await ready(page);
    const visit = await versionNow(page);
    // The page's second read of the file is the remembered substance's, which waits.
    for (const until = Date.now() + ONE_STEP; reads < 2;) { assert.ok(Date.now() < until, 'the remembered substance was asked for'); await page.waitForTimeout(20); }
    await choosePicture(page, photoA);
    await page.waitForFunction((was) => Number(document.getElementById('app').dataset.version) !== was, visit);
    const dealt = await versionNow(page);
    release();
    await page.waitForFunction(() => document.getElementById('app').dataset.memory === 'applied' && !document.getElementById('app').dataset.starting);
    assert.equal(await page.locator('#profile-list').inputValue(), 'dmt-draft');
    assert.equal(await versionNow(page), dealt, 'the version the photo was dealt');
    assert.notEqual(await deals(page, B, () => choosePicture(page, photoB), 'a second photo'), dealt);
  }, { held: async (draft) => { if (draft === 'dmt-draft' && waits && (reads += 1) === 2) await waits; } });
}

pageTest('nothing else deals a version: a substance, the intensity, a size, a file that is no picture, a settings file, Compare, a save, "Copy link", lost graphics; and after a save the next photo has its own', async (page) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(site.url).origin });
  await deals(page, A, () => choosePicture(page, photoA), 'a photo');
  await holds(page, () => pick(page, 'dmt-draft'), 'a substance');
  await holds(page, async () => { const count = await draws(page); await setSlider(page, '#intensity', 0.9); await drawnAfter(page, count); }, 'the intensity');
  await holds(page, async () => { const count = await draws(page); await page.locator('#draw-size').selectOption('640'); await drawnAfter(page, count); }, 'a size');
  await holds(page, async () => {
    await page.locator('#picture-file').setInputFiles({ name: 'words.png', mimeType: 'image/png', buffer: Buffer.from('words') });
    await page.waitForFunction(() => /could not be read as a picture/.test(document.getElementById('message').textContent));
  }, 'a file that is no picture');
  await holds(page, async () => {
    await chooseProfile(page, light('from-a-file'), 'from-a-file.json');
    await page.waitForFunction(() => document.getElementById('profile-list').value === '#file');
  }, 'a settings file');
  await holds(page, async () => {
    const shown = () => page.evaluate(() => Number(document.getElementById('picture').dataset.compareDraws || 0));
    const count = await shown();
    await page.locator('body').press('c', { delay: 100 });
    await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.compareDraws || 0) > n, count);
  }, 'Compare');
  await holds(page, async () => {
    const [file] = await Promise.all([page.waitForEvent('download'), pressControl(page, '#save')]);
    assert.equal(file.suggestedFilename(), `sensorium-v${await versionNow(page)}.png`, 'the picture is named for the version it was drawn in');
  }, 'a save');
  await holds(page, async () => {
    await pick(page, 'psilocybin-draft'); // a link holds a listed profile alone
    await pressControl(page, '#copy-link');
    await page.waitForFunction(() => /Copied a link/.test(document.getElementById('keep-note').textContent));
  }, '"Copy link"');
  await holds(page, async () => {
    const count = await draws(page);
    await page.evaluate(() => new Promise((resolve) => {
      const canvas = document.getElementById('picture');
      const lose = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
      canvas.addEventListener('webglcontextlost', () => setTimeout(() => { lose.restoreContext(); resolve(); }, 0), { once: true });
      lose.loseContext();
    }));
    await page.waitForFunction(() => document.getElementById('graphics-note').hidden && !document.getElementById('stage').dataset.graphics);
    await drawnAfter(page, count);
  }, 'lost graphics');
  await deals(page, B, () => choosePicture(page, photoB), 'a photo after all of these');
});

pageTest('the camera off brings no version: what was on show before is put back in the version in use, a file of the visitor\'s and a scene', async (page) => {
  await openingVideo(page);
  await deals(page, 'camera', () => useOwn(page, '#camera'), 'the camera over a scene');
  await keeps(page, 'hillside', () => useOwn(page, '#camera'), 'the scene put back');
  await deals(page, A, () => choosePicture(page, photoA), 'a photo');
  await deals(page, 'camera', () => useOwn(page, '#camera'), 'the camera over a photo');
  await keeps(page, A, () => useOwn(page, '#camera'), 'the photo put back');
}, { start: null });

/** `watchDraws`, with every track the page asks its sound worker for noted by its version, and the sound sliders moved by hand it is made with. */
const watchSound = `(${watchDraws})(); window.__tracks = []; window.__fixed = [];
  window.Worker = class extends window.Worker {
    postMessage(message, transfer) { if (message?.type === 'render') { window.__tracks.push(message.version); window.__fixed.push(message.fixed); } return super.postMessage(message, transfer); }
  };`;
pageTest('the sound of a new video is made once, in its version', async (page) => {
  await chooseProfile(page, SOUNDING, 'sounding.json');
  await page.waitForFunction(() => document.getElementById('profile-list').value === '#file');
  const hear = async (file, of, what) => {
    const mark = await soundMark(page);
    const from = await page.evaluate(() => window.__tracks.length);
    const version = await deals(page, of, () => chooseClip(page, file), what);
    await soundSettled(page, mark);
    await page.waitForTimeout(300); // a second ask would have come: a change is waited on for a tenth of a second
    await soundSettled(page, mark);
    assert.deepEqual(await page.evaluate((n) => window.__tracks.slice(n), from), [version], `${what}: one track, of version ${version}`);
  };
  await hear(heardA, '64x36', 'one video');
  await hear(heardB, '80x48', 'a second');
}, { init: { content: watchSound } });

pageTest('the sliders a visitor moved stay with a new picture: an effect\'s is drawn with, and a sound effect\'s heard with', async (page) => {
  await chooseProfile(page, SOUNDING, 'sounding.json');
  await page.waitForFunction(() => document.getElementById('profile-list').value === '#file');
  await setSlider(page, '#intensity', 1);
  await setSlider(page, '#param-0-vividness', 0.2);
  await setSlider(page, '#sound-0-amount', 0.3);
  const values = () => page.evaluate(() => ['param-0-vividness', 'sound-0-amount'].map((id) => Number(document.getElementById(id).value)));
  const set = await values();
  const version = await deals(page, B, () => choosePicture(page, photoB), 'a photo');
  assert.deepEqual(await values(), set, 'both sliders stand where they were put');
  const canvas = bytes((await canvasPixels(page)).rgba); // before `render`, which draws on the same canvas
  const [held, free] = [bytes(await rendered(page, photoB, version, { profile: SOUNDING, moved: { 0: { vividness: set[0] } } })), bytes(await rendered(page, photoB, version, { profile: SOUNDING }))];
  assert.notEqual(held, free, 'the slider can be told in the picture');
  assert.equal(canvas, held, 'the photo is drawn with the slider');
  const mark = await soundMark(page);
  await deals(page, '80x48', () => chooseClip(page, heardB), 'a video');
  await soundSettled(page, mark);
  assert.deepEqual(await values(), set, 'and they stand there still');
  assert.deepEqual(await page.evaluate(() => window.__fixed.at(-1)), [{ amount: set[1] }], 'its sound is made with the slider');
}, { reduced: true, init: { content: watchSound } });

pageTest('a new version is never the one in use, though chance gives that number twice: a new picture\'s and "Another version"\'s', async (page) => {
  const again = async (then) => {
    const version = await versionNow(page);
    await page.evaluate(([same, other]) => { window.__chances = [same, same, other]; }, [version - 1, then - 1]); // a version is one more than the number given
  };
  await again(500);
  assert.equal(await deals(page, A, () => choosePicture(page, photoA), 'a photo'), 500);
  await again(600);
  await pressControl(page, '#another');
  assert.equal(await versionNow(page), 600);
});

/** What the Save panel shows of a video's save. */
const saving = (page) => page.evaluate(() => {
  const [box, link] = ['save-video-box', 'save-video-link'].map((id) => document.getElementById(id));
  return { hidden: box.hidden, offered: !link.hidden || link.hasAttribute('href') };
});
const NOTHING = { hidden: true, offered: false };

pageTest('a photo put in while a video is being saved ends the save: its box goes and no file is offered', async (page) => {
  await deals(page, A, () => choosePicture(page, photoA), 'a photo'); // whose video is of some hundreds of frames: the save is far from its end when the next photo comes
  await page.locator('#save-format').selectOption('webm');
  await pressControl(page, '#save-video');
  await page.waitForFunction(() => /^Saving: frame [1-9]/.test(document.getElementById('save-video-status').textContent));
  await deals(page, B, () => choosePicture(page, photoB), 'a second photo');
  assert.deepEqual(await saving(page), NOTHING);
  await drawnAfter(page, await draws(page) + 10); // the photo plays on, and nothing of the save comes back
  assert.deepEqual(await saving(page), NOTHING, 'ten frames later');
});

pageTest('a photo put in after a video was saved: its file is offered no longer', async (page) => {
  await deals(page, CLIP, () => chooseClip(page, clip), 'a video');
  const { state, words } = await saveAndWait(page);
  assert.equal(state, 'done', words);
  assert.deepEqual(await saving(page), { hidden: false, offered: true });
  await deals(page, A, () => choosePicture(page, photoA), 'a photo');
  assert.deepEqual(await saving(page), NOTHING);
});
