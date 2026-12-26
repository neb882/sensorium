// WB-60: the page's own scenes. "Use your own" also offers three to start from: a burnt hillside (what
// every visit opens on, WB-62: `opening.test.mjs`), the moss path (the test video as it was before) and a bedroom. Proved here: each loads by its button, says where it comes from, is marked as the one on
// show, and draws its own photograph, with its own lights or none, compared block by block; a scene chosen while another plays goes on playing; only the moss has the lights; the two pictures are fetched only when they are needed;
// stopping the camera goes back to the scene that was on show; a saved video is of the scene on show, block by block, and has the scene's
// own sound, levelled, no louder than the levelled scene (WB-72; the AAC is ffmpeg's, a stand-in); `web/scenes/SOURCES.md`
// and About name each picture's source.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { ONE_STEP, serve, launch, openPage, useOwn, uv, BROWSER_FLAGS, ROOT } from './support.mjs';
import { soon } from './uitools.mjs';
import { ready } from './pagetools.mjs';
import { findFfmpeg, decodeWebm, saveAndWait, download, standInAac } from './savetools.mjs';
import { sceneSound } from '../lib/sound/scenes.js';
import { level } from '../lib/sound/guard.js';

let site, browser, folder;

before(async () => {
  site = await serve();
  browser = await launch();
  folder = fs.mkdtempSync(path.join(os.tmpdir(), 'places-'));
});
after(async () => {
  await browser?.close();
  await site?.close();
  fs.rmSync(folder, { recursive: true, force: true });
});

/** What each button stands for, written here and not read from the page: its photograph, whether lights move over it, and the words that say where it comes from. */
const SCENES = {
  room: { photo: 'scenes/room.jpg', lit: false, source: /National Park Service.*public domain/ },
  moss: { photo: 'photo.png', lit: true, source: /W\.carter/ },
  hillside: { photo: 'scenes/hillside.jpg', lit: false, source: /archive\.org, CC0 1\.0/ },
};

/** Opens the page with no profile, and closes it with no console error. */
async function visit(body, options = {}) {
  const opened = await openPage(options.browser ?? browser, site, { tune: false });
  try {
    await ready(opened.page);
    await body(opened.page, opened);
    assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
  } finally {
    await opened.page.close();
  }
}

const ACROSS = 32; // the blocks a frame is compared by: 20 pixels square of the clip's 640 by 360
const DOWN = 18;

/** The mean red, green and blue of each block of a frame of 640 by 360, whose pixels are `step` bytes each. */
function blocksOf(bytes, step) {
  assert.equal(bytes.length, 640 * 360 * step);
  const sums = new Array(ACROSS * DOWN * 3).fill(0);
  for (let y = 0; y < 360; y++) {
    for (let x = 0; x < 640; x++) {
      const block = (Math.floor(y / 20) * ACROSS + Math.floor(x / 20)) * 3;
      for (let k = 0; k < 3; k++) sums[block + k] += bytes[(y * 640 + x) * step + k] / 400;
    }
  }
  return sums;
}

/** How far apart two frames' blocks are at the worst, in levels of 255. */
const apart = (a, b) => a.reduce((most, value, k) => Math.max(most, Math.abs(value - b[k])), 0);

/** The blocks of frame `i` of a scene's clip, from the photograph and the lights `SCENES` gives it, or with the lights or without. */
async function frameOf(page, scene, i, lit = SCENES[scene].lit) {
  const { photo } = SCENES[scene];
  return blocksOf(await page.evaluate(async ([photo, lit, i]) => {
    const { makeFrame, LIGHTS } = await import('./lib/test-clip.js');
    const { decodePicture } = await import('./lib/image.js');
    return Array.from(makeFrame(await decodePicture(await (await fetch(photo)).blob()), i, lit ? LIGHTS : []));
  }, [photo, lit, i]), 4);
}

/** The blocks of the picture on show, with no profile. */
const shown = async (page) => blocksOf(await page.evaluate(() => {
  const copy = document.createElement('canvas');
  copy.width = 640;
  copy.height = 360;
  const context = copy.getContext('2d');
  context.drawImage(document.getElementById('picture'), 0, 0, 640, 360);
  return Array.from(context.getImageData(0, 0, 640, 360).data);
}), 4);

test('each scene loads by its button, is marked, says its source and is the picture on show; its file is fetched only when the choices are open', async () => {
  await visit(async (page, { requests }) => {
    await page.locator('#substances .chip', { hasText: /^None$/ }).click();
    assert.ok(!requests.some((url) => url.includes('/scenes/')), 'the scenes are not fetched before "Use your own" is opened');
    for (const [place, { source }] of Object.entries(SCENES)) {
      const button = page.locator(`#places [data-place="${place}"]`);
      await useOwn(page, `#places [data-place="${place}"]`);
      await page.waitForFunction((name) => document.querySelector(`#places [data-place="${name}"]`).getAttribute('aria-pressed') === 'true', place);
      assert.equal(await page.locator('#places [aria-pressed="true"]').count(), 1, 'one scene is marked');
      assert.match(await page.locator('#test-video-note').textContent(), source);
      assert.ok((await button.boundingBox()).height >= 40);
      const own = await frameOf(page, place, 0);
      const deadline = Date.now() + ONE_STEP;
      let far = apart(await shown(page), own);
      while (far > 3 && Date.now() < deadline) { await page.waitForTimeout(100); far = apart(await shown(page), own); }
      assert.ok(far <= 3, `${place}: a block of the picture on show is ${far.toFixed(1)} levels from its own frame`);
      const other = apart(own, await frameOf(page, place, 0, !SCENES[place].lit));
      assert.ok(other > 30, `${place}: the lights change a block by ${other.toFixed(1)} levels, so the check above would see them`);
    }
    assert.equal(await page.locator('#play').textContent(), 'Play', 'a scene chosen while nothing plays waits on its first frame');
    await page.locator('#play').click();
    await page.waitForFunction(() => document.getElementById('play').textContent === 'Pause');
    await useOwn(page, '#test-video');
    await page.waitForFunction(() => /W\.carter/.test(document.getElementById('test-video-note').textContent));
    assert.equal(await page.locator('#places [aria-pressed="true"]').getAttribute('data-place'), 'moss');
    await soon(page, () => document.getElementById('play').textContent === 'Pause' && Number(document.getElementById('position').value) > 0.2, null, { within: 5 });
  });
});

test('stopping the camera goes back to the scene that was on show', async () => {
  const withCamera = await chromium.launch({ args: [...BROWSER_FLAGS, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  try {
    await visit(async (page) => {
      await useOwn(page, '#places [data-place="room"]');
      await soon(page, () => document.querySelector('#places [data-place="room"]').getAttribute('aria-pressed') === 'true', null, { within: 5 });
      await useOwn(page, '#camera');
      await page.waitForFunction(() => document.getElementById('camera').getAttribute('aria-pressed') === 'true');
      assert.equal(await page.locator('#places [aria-pressed="true"]').count(), 0, 'no scene is marked while the camera shows');
      await page.locator('#camera').click();
      await soon(page, () => document.querySelector('#places [data-place="room"]').getAttribute('aria-pressed') === 'true', null, { within: 5 });
      assert.match(await page.locator('#test-video-note').textContent(), SCENES.room.source);
    }, { browser: withCamera });
  } finally {
    await withCamera.close();
  }
});

test('a saved video is of the scene on show, 10 seconds of it, with the scene\'s sound, no louder than the levelled scene', async () => {
  await visit(async (page) => {
    await standInAac(page);
    await page.locator('#substances .chip', { hasText: /^None$/ }).click();
    await useOwn(page, '#places [data-place="room"]');
    await page.waitForFunction(() => document.querySelector('#places [data-place="room"]').getAttribute('aria-pressed') === 'true');
    await page.locator('#save-open').click();
    const ended = await saveAndWait(page, 240000, 'mp4');
    assert.equal(ended.state, 'done', ended.words);
    assert.match(ended.words, /240 frames, 10\.0 seconds, 640 by 360\. With the scene's own sound, levelled\.$/);
    assert.equal(await page.locator('#save-video-link').getAttribute('download'), 'sensorium.mp4');
    const ffmpeg = findFfmpeg();
    const file = path.join(folder, 'room.mp4');
    await download(page, file);
    const saved = decodeWebm(ffmpeg, file, path.join(folder, 'room'));
    assert.equal(saved.count, 240);
    assert.match(saved.audio ?? '', /aac.*48000 Hz, stereo/);
    // The scene as the page makes it, levelled, is what the file's sound is held to, and what it is.
    const scene = level(sceneSound('room', 48000, 10, 2).map((x) => Float64Array.from(x)), 48000).samples;
    const input = path.join(folder, 'room-levelled.wav');
    const mixed = Float32Array.from({ length: 2 * scene[0].length }, (_, i) => scene[i % 2][i >> 1]);
    const wrote = spawnSync(ffmpeg, ['-v', 'error', '-y', '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', '-', '-c:a', 'pcm_f32le', input], { input: Buffer.from(mixed.buffer) });
    assert.equal(wrote.status, 0, String(wrote.stderr));
    const said = uv(['sensorium', 'loudness', file, '--against', input]); // fails the test on any status but 0
    console.log(`# ${said.trim().split('\n').join('\n# ')}`);
    const raw = spawnSync(ffmpeg, ['-v', 'error', '-i', file, '-map', '0:a', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }).stdout;
    const heard = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
    assert.ok(Math.abs(heard.length / 2 / 48000 - 10) < 0.03, `the sound lasts ${heard.length / 2 / 48000} seconds`);
    // The stand-in puts 1,024 samples first and the file leaves out 2,048, so the sound stands 1,024 early.
    let [both, own, theirs] = [0, 0, 0];
    for (let i = 0; i < 2 * 48000 * 9; i++) { const v = mixed[i + 2048]; both += heard[i] * v; own += heard[i] ** 2; theirs += v ** 2; }
    assert.ok(both / Math.sqrt(own * theirs) > 0.9, `it is the scene's own sound (${(both / Math.sqrt(own * theirs)).toFixed(3)} alike)`);
    assert.ok(Math.max(...heard.slice(-20).map(Math.abs)) < 0.02, 'which ends in quiet and not in a click');
    for (const i of [0, 100]) {
      const far = apart(blocksOf(saved.rgb[i], 3), await frameOf(page, 'room', i));
      assert.ok(far <= 6, `a block of the saved frame ${i} is ${far.toFixed(1)} levels from the room's own`);
    }
  });
});

test('WB-71: About credits the people, the things, the photographs behind closed eyes and the voices, each maker as SOURCES.md names them, and nothing scrolls sideways at 320', async () => {
  const opened = await openPage(browser, site, { width: 320, height: 568, tune: false });
  const { page } = opened;
  try {
    await ready(page);
    await page.locator('#about-open').click();
    const words = await page.locator('#credits').innerText();
    const rows = fs.readFileSync(path.join(ROOT, 'web/scenes/SOURCES.md'), 'utf8').split('\n').map((line) => line.split('|').map((cell) => cell.trim()));
    const makers = fs.readdirSync(path.join(ROOT, 'web/scenes/dream')).map((name) => rows.find((cells) => cells[1] === `\`${name}\``)[3].replace(/ \(.*/, ''));
    assert.equal(makers.length, 8);
    const things = rows.filter((cells) => cells[1]?.startsWith('`things/')).map((cells) => cells[3]);
    assert.equal(things.length, 4);
    assert.ok(words.includes(', L (the boots)'), 'the maker the site names L');
    for (const name of [...makers, ...things, 'polyhaven.com', 'Rocketbox', 'MIT', '2020 Microsoft', 'LibriVox', 'None is a real person']) assert.ok(words.includes(name), `the credits name ${name}`);
    const link = await page.locator('#credits a').evaluate((a) => a.href);
    assert.ok(link.startsWith(site.url), 'the licence is the site\'s own copy');
    const answer = await page.request.get(link);
    assert.equal(answer.status(), 200);
    assert.match(await answer.text(), /Copyright \(c\) 2020 Microsoft/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.getElementById('credits').scrollWidth <= document.getElementById('credits').clientWidth), 'nothing scrolls sideways');
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});

test('each scene\'s source is written down: SOURCES.md has its file, address and licence, and About has its address', () => {
  const sources = fs.readFileSync(path.join(ROOT, 'web/scenes/SOURCES.md'), 'utf8');
  const about = fs.readFileSync(path.join(ROOT, 'web/index.html'), 'utf8');
  const files = fs.readdirSync(path.join(ROOT, 'web/scenes')).filter((name) => !['SOURCES.md', 'dream', 'people', 'things'].includes(name)).sort();
  assert.deepEqual(files, ['hillside.jpg', 'room.jpg']);
  // The places behind closed eyes (FX-91): a row each, with the page it came from and its licence.
  for (const name of fs.readdirSync(path.join(ROOT, 'web/scenes/dream'))) {
    const row = sources.split('\n').find((line) => line.startsWith(`| \`${name}\``));
    assert.ok(row, `dream/${name} has a row`);
    assert.match(row, /<https:\/\/(stocksnap\.io\/photo|flic\.kr\/p|commons\.wikimedia\.org\/wiki)\/[^>]+>/, `dream/${name}'s row has its address`);
    assert.match(row, /\| (CC0|Public Domain Mark)/, `dream/${name}'s row has its licence`);
  }
  // The ordinary people (FX-93): one row for them all, and the licence beside them, which has to go with them.
  const people = sources.split('\n').find((line) => line.startsWith('| `people/*.webp`'));
  assert.match(people, /<https:\/\/github\.com\/microsoft\/Microsoft-Rocketbox>/);
  assert.match(people, /\| MIT, copyright 2020 Microsoft/);
  assert.match(fs.readFileSync(path.join(ROOT, 'web/scenes/people/LICENSE.txt'), 'utf8'), /MIT License[^]*Copyright \(c\) 2020 Microsoft[^]*The above copyright notice/);
  for (const name of files) {
    const row = sources.split('\n').find((line) => line.startsWith(`| \`${name}\``));
    assert.ok(row, `${name} has a row`);
    const address = /https:\/\/archive\.org\/details\/[\w-]+/.exec(row);
    assert.ok(address, `${name}'s row has its address`);
    assert.match(row, /creativecommons\.org\/publicdomain/);
    assert.ok(about.replaceAll('<wbr>', '').includes(address[0].replace('https://', '')), `About has ${address[0]}`);
  }
});
