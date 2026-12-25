// What the browser tests share: a small server for web/, the browser, and the Python reference.
// The page is never opened as a file. The reference pictures and values are made at test time by the
// Python code, run as a child process from the repository's root, and none of them is committed.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { shared } from './pyclient.mjs';

export { shared as pyHelper };

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const WEB = path.join(ROOT, 'web');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.md': 'text/markdown; charset=utf-8',
};

/** Serves web/ as the site's root on a free port. `requests` lists every path asked for. */
export function serve(directory = WEB) {
  const requests = [];
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    requests.push(decodeURIComponent(url.pathname));
    let file = path.join(directory, decodeURIComponent(url.pathname));
    if (!file.startsWith(directory)) {
      res.writeHead(403).end('outside the site');
      return;
    }
    if (url.pathname.endsWith('/')) file = path.join(file, 'index.html');
    // LATE_DRAFTS=2500 brings every draft's file that many milliseconds late, as a slow line does, to try a test with (docs/page/tests.md).
    const late = /\/profiles\/[\w-]+-draft\.json$/.test(url.pathname) ? Number(process.env.LATE_DRAFTS ?? 0) : 0;
    setTimeout(() => fs.readFile(file, (error, body) => {
      if (error) {
        res.writeHead(404, { 'content-type': 'text/plain' }).end('not found');
        return;
      }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(body);
    }), late);
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({
        url: `http://127.0.0.1:${server.address().port}/`,
        requests,
        close: () => new Promise((done) => { server.closeAllConnections(); server.close(done); }),
      });
    });
  });
}

// The runner has no graphics card, so WebGL 2 is drawn in software by SwiftShader through ANGLE.
/**
 * Whether a failed request is a <video>'s read of its own `blob:` data, ended because the page or a test closed the video
 * while it still read (net::ERR_ABORTED): not a failed request, since the data was the page's own, in memory. The page
 * closes a video so when another is chosen or a save ends, and the tests' frame readers close theirs after each read. A
 * deploy failed on one on 2026-12-07 (run 47754675245, WB-46's save test, "request failed: blob:..." with no reason
 * given); a video closed so while it read gave the same, `net::ERR_ABORTED, media` (`save-video.test.mjs`).
 */
export function closedRead(request) {
  return request.url().startsWith('blob:') && request.resourceType() === 'media' && request.failure()?.errorText === 'net::ERR_ABORTED';
}

/** The words for a failed request: its address, the browser's reason and the kind of request. */
export function failedWords(request) {
  return `request failed: ${request.url()} (${request.failure()?.errorText ?? 'no reason given'}, ${request.resourceType()})`;
}

export const BROWSER_FLAGS = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  // Chrome keeps 16 WebGL contexts and takes the oldest away, which is the page's own. A test that makes one for each picture it
  // draws passes 16 whenever the ones it has done with are not collected in time (test 7 of receding.test.mjs, 2026-12-23).
  '--max-active-webgl-contexts=128',
];

/** Launches the browser the default way first, and from CHROMIUM_EXECUTABLE only if that fails. */
export async function launch() {
  try {
    return await chromium.launch({ args: BROWSER_FLAGS });
  } catch (error) {
    if (!process.env.CHROMIUM_EXECUTABLE) throw error;
    return chromium.launch({ args: BROWSER_FLAGS, executablePath: process.env.CHROMIUM_EXECUTABLE });
  }
}

/**
 * How long a step of a test waits for the page to answer, unless the test says otherwise, in milliseconds. It is no measure of the
 * page's speed: the page draws where it listens, so it answers nothing while one picture is drawn. In software one drawing of a
 * heavy draft took up to 15.0 seconds on CI's machines (the eyes shut, after lost graphics), and run 51711289893 saw none within 20.
 * A step can find one drawing begun and wait for one more; the rest is margin. A test that judges a time gives its own, shorter
 * limit. So does a wait for something that the page would end by itself later (a file after 20 seconds, a played save after 15):
 * with this limit such a test would pass on a page that stands still until then.
 */
export const ONE_STEP = 60000;

/**
 * Opens the page in a new browser page. `problems` collects every console error, page error and failed
 * request, so a test can say that there were none. The page's own refusals are messages, never errors.
 */
export async function openPage(browser, site, { width = 1280, height = 800, init = null, flashing = 'reduce', tune = true, course = 'none', start = 'still', version = 0 } = {}) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(ONE_STEP);
  const problems = [];
  const requests = []; // every address the browser asked for, from the first load on
  page.on('request', (request) => requests.push(request.url()));
  page.on('console', (message) => {
    // Chrome's own performance warning about readPixels ("GPU stall") is not an error of the page's.
    if (message.type() === 'error') problems.push(`console error: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  page.on('requestfailed', (request) => { if (!closedRead(request)) problems.push(failedWords(request)); });
  if (flashing) await answerNotice(page, flashing);
  if (tune) await openTune(page);
  if (course) await rememberCourse(page, course);
  if (start) await startOn(page, start);
  if (init) await page.addInitScript(init);
  if (version !== null) await openAtVersion(page, version); // after `init`, which may set the chances that follow
  await page.goto(site.url);
  return { page, problems, requests };
}

/**
 * Makes the version a visit opens on `version` (WB-65), 0 unless given: the profile as written, which every test written before a
 * visit drew its own is of. The page draws that number by its first call for chance, and this answers that one call with it. The
 * calls after it go where they went before. `openPage` does this unless given `version: null`, a visit as a visitor has it.
 */
export function openAtVersion(page, version = 0) {
  return page.addInitScript((number) => {
    const after = crypto.getRandomValues.bind(crypto);
    let first = true;
    crypto.getRandomValues = (array) => {
      if (!first) return after(array);
      first = false;
      array[0] = number;
      return array;
    };
  }, version);
}

/**
 * Answers the page's flash notice (FL-07) before the page starts, as a visitor who answered it on an earlier visit: 'reduce'
 * (the flash guard on, the page as it was before FL-07) or 'made'. `openPage` does this unless given `flashing: null`, so that
 * the tests written before the notice see the page they were written for; the notice's own tests open it unanswered. An answer
 * already kept (a reload after the visitor changed it) is left as it is.
 */
export function answerNotice(page, mode = 'reduce') {
  return page.addInitScript((answer) => {
    try { if (localStorage.getItem('sensorium.flashing') === null) localStorage.setItem('sensorium.flashing', answer); } catch { /* storage blocked: the notice shows, and openAndWait answers it */ }
  }, mode);
}

/**
 * Puts a course in the page's memory before the page starts (WB-38), as a visitor who chose it on an earlier visit: `course`
 * is the name of both lists' shares, 'none' unless given. `openPage` does this unless given `course: null`, so that the tests
 * written before the course was on by default see the page they were written for; the tests of the default open it with none.
 * A memory already kept (a reload after the visitor changed it) is left as it is.
 */
export function rememberCourse(page, course = 'none') {
  return page.addInitScript((name) => {
    // With the mark of a memory kept since the course was on by default for everyone (WB-39): without it the page gives the defaults.
    try { if (localStorage.getItem('sensorium.settings') === null) localStorage.setItem('sensorium.settings', JSON.stringify({ rise: name, fall: name, course: 2 })); } catch { /* blocked */ }
  }, course);
}

/**
 * Opens the page on the still sample picture, as every visit after the first opened before WB-39: the page reads the tab's
 * sessionStorage key `sensorium.start`, which survives the tests' own reloads and visits in the same tab. `openPage` does this
 * unless given `start: null`, so that the tests written for the still picture see it; the tests of the opening video open the
 * page as a visitor does. A first visit opened on the test video before WB-39 too, so its tests pass `start: null`.
 */
export function startOn(page, start = 'still') {
  return page.addInitScript((how) => {
    try { if (sessionStorage.getItem('sensorium.start') === null) sessionStorage.setItem('sensorium.start', how); } catch { /* blocked */ }
  }, start);
}

/**
 * Opens Tune (WB-36) and the Save panel of the main row as the page starts, as a visitor who opened them earlier in the same
 * tab: the page keeps each in the tab's sessionStorage. `openPage` does this unless given `tune: false`, so that the tests
 * written before the redesign find every control they press where a visitor can press it.
 */
export function openTune(page) {
  return page.addInitScript(() => {
    try {
      if (sessionStorage.getItem('sensorium.tune') === null) sessionStorage.setItem('sensorium.tune', 'open');
      if (sessionStorage.getItem('sensorium.saving') === null) sessionStorage.setItem('sensorium.saving', 'open');
    } catch { /* blocked */ }
  });
}

/**
 * Presses a control in one turn of the page. Playwright's own click asks the page four or more times (is it seen, does it stand still
 * over two frames, is it what the pointer hits, the press itself). While a heavy draft plays in software each of them waits for a
 * drawing, and the click ran out of its time on CI. What a visitor needs is held here too: the control is not off, and it is what lies
 * at its own middle on the screen, scrolled to first. The browser counts the press as a visitor's, so sound and the camera may start.
 */
export async function pressControl(page, selector) {
  const until = performance.now() + ONE_STEP;
  for (;;) {
    const wrong = await page.locator(selector).evaluate((element) => {
      const hit = () => { const box = element.getBoundingClientRect(); return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2); };
      if (element.matches(':disabled') || element.closest('[aria-disabled="true"]')) return 'it is off';
      if (!element.contains(hit())) element.scrollIntoView({ block: 'center', behavior: 'instant' });
      const found = hit();
      if (!element.contains(found)) return element.checkVisibility() ? `${found?.id || found?.tagName || 'nothing'} is at its place on the screen` : 'it is not shown';
      element.focus({ preventScroll: true }); // as a pointer's press does
      element.click();
      return '';
    });
    if (!wrong) return;
    if (performance.now() > until) throw new Error(`${selector} cannot be pressed: ${wrong}`);
    await page.waitForTimeout(100);
  }
}

/** Presses a choice of "Use your own" (WB-36): the picture or video, the camera or the test video, opening the three first. */
export async function useOwn(page, selector) {
  if ((await page.locator('#own-open').getAttribute('aria-expanded')) !== 'true') await pressControl(page, '#own-open');
  await pressControl(page, selector);
}

// ---- the Python reference ----

// The reference is made by the project's own Python code. Each test file starts one Python process for the whole
// file (pyclient.mjs, pyhelper.py) and asks it, so the interpreter is not started for every picture. A call that
// the helper does not take (`python -c ...`, anything else) is still its own `uv run`.
let uvChecked = false;

function uvCommand() {
  if (uvChecked) return; // once in a process, not once in a call
  const found = spawnSync('uv', ['--version'], { cwd: ROOT, encoding: 'utf8' });
  if (found.error || found.status !== 0) {
    throw new Error('uv is not on PATH. The browser tests make their reference pictures with `uv run sensorium`, so install uv first.');
  }
  uvChecked = true;
}

const TOOLS = path.join(WEB, 'tests');

/** What the helper is asked for the arguments of a `uv run`, or null when the command is not one it takes. */
function helperRequest(args) {
  if (args[0] === 'sensorium') return { op: 'cli', argv: args.slice(1).map(String) };
  if (typeof args[0] !== 'string' || !args[0].endsWith('.py')) return null;
  const file = path.resolve(ROOT, args[0]);
  const name = path.basename(file, '.py');
  if (path.dirname(file) !== TOOLS || name === 'pyhelper') return null;
  return { op: 'script', name, argv: args.slice(1).map(String) };
}

/** Runs `uv run <args>` from the repository's root. Returns stdout. Fails with the command's own words. */
export function uv(args, options = {}) {
  uvCommand();
  const request = helperRequest(args);
  if (request) {
    const done = shared.request(request);
    if (done.status !== 0) {
      throw new Error(`uv run ${args.join(' ')} failed with status ${done.status}: ${done.stderr}`);
    }
    return options.encoding === 'buffer' ? done.stdout : done.stdout.toString('utf8');
  }
  const done = spawnSync('uv', ['run', ...args], { cwd: ROOT, encoding: options.encoding ?? 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (done.status !== 0) {
    throw new Error(`uv run ${args.join(' ')} failed with status ${done.status}: ${done.stderr}`);
  }
  return done.stdout;
}

/** A temporary folder that the caller removes. */
export function tempFolder(name) {
  return fs.mkdtempSync(path.join(os.tmpdir(), `sensorium-${name}-`));
}

/** The PNG files of the synthetic test pictures and the reference renders, read into raw RGB. */
export function readPng(file) {
  // Decoding goes through Python's Pillow, so the reference is read the way the Python code reads it.
  const script = path.join(WEB, 'tests', 'png_to_raw.py');
  const raw = uv([script, file], { encoding: 'buffer' });
  const width = raw.readUInt32LE(0);
  const height = raw.readUInt32LE(4);
  return { width, height, rgb: new Uint8Array(raw.buffer, raw.byteOffset + 8, width * height * 3).slice() };
}

/** RGB bytes to the RGBA that ImageData holds, with alpha 255. */
export function rgbToRgba(rgb) {
  const out = new Uint8ClampedArray((rgb.length / 3) * 4);
  for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) {
    out[j] = rgb[i]; out[j + 1] = rgb[i + 1]; out[j + 2] = rgb[i + 2]; out[j + 3] = 255;
  }
  return out;
}
