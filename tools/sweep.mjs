// A tool, not a test (TL-05, docs/work-orders/TL-05-a-sweep-of-the-slider.md): draws a profile through the page at
// evenly spaced intensities from 0 to 1 on one picture, and reads how the picture changes along the slider.
//
//   node tools/sweep.mjs PROFILE... [--picture FILE] [--seconds S] [--steps N] [--out DIR]
//   node tools/sweep.mjs PROFILE... --versions LIST --intensity N [--picture FILE] [--seconds S] [--out DIR]
//
// A PROFILE is a name in web/profiles/ (`dmt-draft`) or the path of a profile file. Defaults: docs/images/forest.png, 2 seconds,
// 20 steps, out/sweep/ (these two paths from the repository's root, so it runs from any folder; a path given on the command
// line is read from the folder it is run in).
//
// For each profile it writes a sheet of the N + 1 pictures, seven to a row, named by the profile file's base name (.jpg), and
// prints two rows: the mean change from the step before and the mean distance from the input, in levels (the mean over
// pixels and colour channels of the absolute difference, to 0.1). It writes sweep.json into --out, with the marks added.
// It measures a still: what an effect does over time it does not see.
//
// Under the rows it prints marks, one line each, or `no marks`. A step is named by the intensity it ends at. The rules read
// the figures as printed. EVERY FIGURE IN THE THREE RULES IS A GUESS (a first try at what a fault looks like in the rows,
// not rated against anything):
//   back: the distance from the input falls by more than 1 level in one step.
//   flat: over three steps in a row the distance from the input ends within 1 level of where it began, either way, and none
//         of the three is a `back`. Windows that overlap print as one run, named by the intensity before its first step and
//         the intensity of its last.
//   jump: a step's change from the step before is more than 2.5 times the median of the profile's step changes.
//
// A sheet of versions (PF-02): `--versions LIST` (`0,1,2`, `0-11`, or both mixed, as `0,3-5`) with `--intensity N` (0 to 1)
// draws one picture a version at that intensity, `--steps` ignored, and writes them as one sheet a profile, named
// `<name>-versions.jpg` so that the slider's sheet is not overwritten. Under each picture a line gives its version and the
// option each of the profile's choices took (`versionedWith` of web/lib/profile.js, loaded in the page). The rows of figures,
// the marks and sweep.json are the slider's, and are left out of this mode.
//
// It ends with status 0 whatever it marks. A profile or picture it cannot read ends it with status 2 and a line that says which.
// It needs `npm ci` and `uv sync --locked`.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, serve, launch, openPage, readPng } from '../web/tests/support.mjs';
import { ready, pictureArgs } from '../web/tests/pagetools.mjs';

const COLUMNS = 7;

function fail(message) {
  console.error(`sweep: ${message}`);
  process.exit(2);
}

function usage(message) {
  console.error(`sweep: ${message}`);
  console.error('usage: node tools/sweep.mjs PROFILE... [--picture FILE] [--seconds S] [--steps N] [--out DIR]');
  console.error('       node tools/sweep.mjs PROFILE... --versions LIST --intensity N [--picture FILE] [--seconds S] [--out DIR]');
  process.exit(2);
}

function parseArgs(argv) {
  const options = { profiles: [], picture: path.join(ROOT, 'docs/images/forest.png'), seconds: 2, steps: 20, out: path.join(ROOT, 'out/sweep'), versions: null, intensity: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) { options.profiles.push(arg); continue; }
    const value = argv[++i];
    if (value === undefined) usage(`${arg} needs a value`);
    if (arg === '--picture') options.picture = path.resolve(value);
    else if (arg === '--out') options.out = path.resolve(value);
    else if (arg === '--seconds') { options.seconds = Number(value); if (!(options.seconds > 0)) usage('--seconds must be more than 0'); }
    else if (arg === '--steps') { options.steps = Number(value); if (!(Number.isInteger(options.steps) && options.steps >= 1)) usage('--steps must be a whole number, 1 or more'); }
    else if (arg === '--versions') options.versions = versionList(value);
    else if (arg === '--intensity') { options.intensity = Number(value); if (!(value.trim() !== '' && options.intensity >= 0 && options.intensity <= 1)) usage('--intensity must be a number from 0 to 1'); }
    else usage(`unknown option ${arg}`);
  }
  if (!options.profiles.length) usage('name at least one profile');
  if (options.versions !== null && options.intensity === null) usage('--versions needs --intensity');
  if (options.versions === null && options.intensity !== null) usage('--intensity is for --versions');
  return options;
}

const MAX_VERSION = 2147483647;

/** The versions of `--versions`: whole numbers and ranges `A-B`, joined by commas, in the order given. */
export function versionList(text) {
  const out = [];
  for (const part of text.split(',')) {
    const match = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(part);
    if (!match) usage(`--versions: ${JSON.stringify(part)} is not a version or a range of them, as 0,3-5`);
    const from = Number(match[1]);
    const to = match[2] === undefined ? from : Number(match[2]);
    if (to < from) usage(`--versions: ${part.trim()} runs backwards`);
    if (to > MAX_VERSION) usage(`--versions: a version is a whole number from 0 to ${MAX_VERSION}`);
    if (to - from > 999 || out.length + to - from > 999) usage('--versions: at most 1000 versions');
    for (let v = from; v <= to; v++) out.push(v);
  }
  return out;
}

/** One sheet of a profile's versions at one intensity (PF-02), as a JPEG's data URL, drawn in the page. */
async function versionSheet(page, picture, data, name, options) {
  return page.evaluate(async ({ picture, profile, fileName, seconds, intensity, versions, columns }) => {
    const { versionedWith } = await import('./lib/profile.js');
    const { prototypeEntries } = await import('./lib/prototypes.js');
    const modules = (await import('./effects/index.js')).default;
    const effects = await (await fetch('effects.json')).json();
    const soundEffects = await (await fetch('sound-effects.json')).json();
    const catalogue = [...effects, ...prototypeEntries(modules, effects)];
    const names = new Set(modules.map((m) => m.name));
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const image = new ImageData(bytes, picture.width, picture.height);
    const tw = 320, th = 180, band = 40, rows = Math.ceil(versions.length / columns);
    const sheet = document.createElement('canvas'); sheet.width = columns * tw; sheet.height = rows * (th + band);
    const g = sheet.getContext('2d');
    g.fillStyle = '#111'; g.fillRect(0, 0, sheet.width, sheet.height);
    const lines = [];
    for (let i = 0; i < versions.length; i++) {
      const version = versions[i];
      const { taken } = versionedWith(profile, version, catalogue, (n) => names.has(n), fileName, soundEffects);
      const drawn = await window.sensorium.render(image, profile, intensity, {}, { allowFlicker: true, seconds, version });
      const full = document.createElement('canvas'); full.width = drawn.width; full.height = drawn.height; full.getContext('2d').putImageData(drawn, 0, 0);
      const x = (i % columns) * tw, y = Math.floor(i / columns) * (th + band);
      g.drawImage(full, x, y, tw, th);
      const words = `v${version}: ${taken.length ? taken.map(({ choice, option }) => `${choice}: ${option}`).join('; ') : 'no choices'}`;
      lines.push(words);
      // The line under the picture, broken at spaces to fit, two lines at most.
      g.fillStyle = '#fff'; g.font = '12px sans-serif';
      const wrapped = [];
      let now = '';
      for (const word of words.split(' ')) {
        const next = now ? `${now} ${word}` : word;
        if (g.measureText(next).width > tw - 8 && now) { wrapped.push(now); now = word; } else now = next;
      }
      wrapped.push(now);
      wrapped.slice(0, 2).forEach((line, n) => g.fillText(line, x + 4, y + th + 15 + n * 15));
    }
    return { lines, sheet: sheet.toDataURL('image/jpeg', 0.8) };
  }, { picture, profile: data, fileName: null, seconds: options.seconds, intensity: options.intensity, versions: options.versions, columns: COLUMNS });
}

const round1 = (x) => Math.round(x * 10) / 10;
const at = (i, steps) => String(Math.round((i / steps) * 1000) / 1000);

/** The marks of one profile, from the figures as printed. `steps[i]` is the change into step i + 1, `fromInput[i]` the distance at step i. */
export function marks(steps, fromInput) {
  const n = steps.length;
  const found = [];
  const back = new Set();
  for (let i = 1; i <= n; i++) if (round1(fromInput[i] - fromInput[i - 1]) < -1) back.add(i);
  for (const i of back) found.push(`back at ${at(i, n)}`);
  // flat: windows of three steps j+1..j+3 (from picture j to picture j + 3), overlapping ones merged
  const runs = [];
  for (let j = 0; j + 3 <= n; j++) {
    if (Math.abs(round1(fromInput[j + 3] - fromInput[j])) > 1) continue;
    if ([j + 1, j + 2, j + 3].some((s) => back.has(s))) continue;
    const last = runs[runs.length - 1];
    if (last && j < last.to) last.to = j + 3;
    else runs.push({ from: j, to: j + 3 });
  }
  for (const r of runs) found.push(`flat ${at(r.from, n)} to ${at(r.to, n)}`);
  const sorted = [...steps].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const limit = 2.5 * median;
  const jumps = [];
  steps.forEach((s, i) => { if (s > limit) jumps.push(at(i + 1, n)); });
  if (jumps.length) found.push(`jump at ${jumps.join(', ')} (median ${Math.round(median * 100) / 100}, over ${Math.round(limit * 1000) / 1000})`);
  return found;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  let png;
  try { png = readPng(options.picture); } catch (error) { fail(`cannot read the picture ${options.picture}: ${error.message}`); }
  const profiles = options.profiles.map((arg) => {
    const direct = path.resolve(arg);
    const named = path.join(ROOT, 'web/profiles', `${arg}.json`);
    const file = fs.existsSync(direct) && fs.statSync(direct).isFile() ? direct : named;
    let data;
    try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (error) { fail(`cannot read the profile ${arg} (${file}): ${error.message}`); }
    return { name: path.basename(file, '.json'), data };
  });
  fs.mkdirSync(options.out, { recursive: true });
  const picture = pictureArgs(png);
  const site = await serve();
  const browser = await launch();
  const out = {};
  try {
    const { page } = await openPage(browser, site);
    page.setDefaultTimeout(900000);
    await ready(page);
    for (const { name, data } of profiles) {
      if (options.versions !== null) {
        const result = await versionSheet(page, picture, data, name, options);
        const file = path.join(options.out, `${name}-versions.jpg`);
        fs.writeFileSync(file, Buffer.from(result.sheet.split(',')[1], 'base64'));
        for (const line of result.lines) console.log(name, line);
        console.log(name, 'sheet', file);
        continue;
      }
      const result = await page.evaluate(async ({ picture, profile, seconds, count, columns }) => {
        const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
        const image = new ImageData(bytes, picture.width, picture.height);
        const tw = 320, th = 180, rows = Math.ceil((count + 1) / columns);
        const sheet = document.createElement('canvas'); sheet.width = columns * tw; sheet.height = rows * th;
        const g = sheet.getContext('2d'); const steps = []; let before = image.data; const fromInput = [];
        for (let i = 0; i <= count; i++) {
          const level = i / count;
          const drawn = i === 0 ? image : await window.sensorium.render(image, profile, level, {}, { allowFlicker: true, seconds });
          let sum = 0, far = 0; const d = drawn.data, n = d.length;
          for (let k = 0; k < n; k += 4) { sum += Math.abs(d[k] - before[k]) + Math.abs(d[k + 1] - before[k + 1]) + Math.abs(d[k + 2] - before[k + 2]); far += Math.abs(d[k] - bytes[k]) + Math.abs(d[k + 1] - bytes[k + 1]) + Math.abs(d[k + 2] - bytes[k + 2]); }
          if (i > 0) steps.push(Math.round(10 * sum / (n * 0.75)) / 10);
          fromInput.push(Math.round(10 * far / (n * 0.75)) / 10);
          before = Uint8ClampedArray.from(d);
          const full = document.createElement('canvas'); full.width = drawn.width; full.height = drawn.height; full.getContext('2d').putImageData(drawn, 0, 0);
          const x = (i % columns) * tw, y = Math.floor(i / columns) * th;
          g.drawImage(full, x, y, tw, th);
          g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(x, y, 44, 16); g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(level.toFixed(2), x + 4, y + 12);
        }
        return { steps, fromInput, sheet: sheet.toDataURL('image/jpeg', 0.8) };
      }, { picture, profile: data, seconds: options.seconds, count: options.steps, columns: COLUMNS });
      fs.writeFileSync(path.join(options.out, `${name}.jpg`), Buffer.from(result.sheet.split(',')[1], 'base64'));
      const found = marks(result.steps, result.fromInput);
      out[name] = { steps: result.steps, fromInput: result.fromInput, marks: found };
      console.log(name, 'step changes', result.steps.join(' '));
      console.log(name, 'from input  ', result.fromInput.join(' '));
      if (found.length) for (const line of found) console.log(name, 'mark:', line);
      else console.log(name, 'no marks');
    }
  } finally {
    await browser.close();
    await site.close();
  }
  if (options.versions === null) fs.writeFileSync(path.join(options.out, 'sweep.json'), JSON.stringify(out, null, 1));
}

await main();
