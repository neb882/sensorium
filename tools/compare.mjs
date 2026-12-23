// Drafts side by side on the same pictures: one JPEG sheet, a column a profile, a row a picture, level and second.
//   node tools/compare.mjs OUT.jpg --pictures A.png,B.jpg --profiles web/profiles/lsd-draft.json,out/trial.json
//     [--levels 1] [--seconds 5] [--versions 0] [--height 360] [--eyes shut]
// `input` as a profile is the picture unchanged. Each tile is drawn by the page's own API as the profile is made (its flashing
// not reduced), at --height, and scaled to 360 rows of the sheet. A tool, not a test: look at the sheet. A row takes about a
// second a profile where the drawing is done in software. It says what the page refused, and stops there. With `--eyes shut` it
// is what the "Eyes closed" button shows once it has been held for ten seconds: the profile's `closed` list.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { launch, serve, openPage } from '../web/tests/support.mjs';
import { ready } from '../web/tests/pagetools.mjs';

const [out, ...rest] = process.argv.slice(2);
const given = { levels: '1', seconds: '5', versions: '0', height: '360', eyes: 'open' };
for (let i = 0; i < rest.length; i += 2) given[rest[i].replace(/^--/, '')] = rest[i + 1];
if (!out || !given.pictures || !given.profiles) throw new Error('node tools/compare.mjs OUT.jpg --pictures A,B --profiles P,Q [--levels 1] [--seconds 5] [--versions 0] [--height 360] [--eyes shut]');
if (!['open', 'shut'].includes(given.eyes)) throw new Error(`--eyes is open or shut, not ${given.eyes}`);
const listed = (name) => given[name].split(',');
const tiles = path.join(path.dirname(out), `${path.basename(out, path.extname(out))}-tiles`);
fs.mkdirSync(tiles, { recursive: true });

const site = await serve();
const browser = await launch();
const files = [];
try {
  const { page } = await openPage(browser, site);
  page.setDefaultTimeout(100000);
  await ready(page);
  for (const picture of listed('pictures')) for (const level of listed('levels')) for (const seconds of listed('seconds')) for (const version of listed('versions')) {
    for (const name of listed('profiles')) {
      const drawn = await page.evaluate(async ({ data, profile, level, seconds, version, height, shut }) => {
        const image = new Image();
        image.src = data;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.height = height;
        canvas.width = Math.round((image.width * height) / image.height / 2) * 2;
        const context = canvas.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        try {
          if (profile) context.putImageData(await window.sensorium.render(context.getImageData(0, 0, canvas.width, canvas.height), profile, level, {}, { allowFlicker: true, seconds, version, eyes: shut ? { p: 1, since: 10, seconds } : null }), 0, 0);
        } catch (error) {
          return { refused: error.message };
        }
        return { url: canvas.toDataURL('image/png') };
      }, {
        data: `data:image/${picture.endsWith('.png') ? 'png' : 'jpeg'};base64,${fs.readFileSync(picture).toString('base64')}`,
        profile: name === 'input' ? null : JSON.parse(fs.readFileSync(name, 'utf8')),
        level: Number(level), seconds: Number(seconds), version: Number(version), height: Number(given.height), shut: given.eyes === 'shut',
      });
      if (drawn.refused) throw new Error(`${name}: ${drawn.refused}`);
      const file = path.join(tiles, `${path.parse(picture).name}-${path.parse(name).name}-${level}-${seconds}-${version}.png`);
      fs.writeFileSync(file, Buffer.from(drawn.url.split(',')[1], 'base64'));
      files.push(file);
    }
  }
} finally {
  await browser.close();
  await site.close();
}

const across = listed('profiles').length;
const down = files.length / across;
const stack = (names, how, to) => (names.length === 1 ? `${names[0]}null${to}` : `${names.join('')}${how}=${names.length}${to}`);
const graph = files.map((_, i) => `[${i}]scale=640:360:force_original_aspect_ratio=increase,crop=640:360[t${i}]`);
for (let r = 0; r < down; r++) graph.push(stack(Array.from({ length: across }, (_, c) => `[t${r * across + c}]`), 'hstack', `[r${r}]`));
graph.push(stack(Array.from({ length: down }, (_, r) => `[r${r}]`), 'vstack', '[sheet]'));
execFileSync('ffmpeg', ['-v', 'error', '-y', ...files.flatMap((f) => ['-i', f]), '-filter_complex', graph.join(';'), '-map', '[sheet]', '-frames:v', '1', '-q:v', '3', out]);
console.log(`${out}: ${down} rows of ${across}; the tiles at their own size are in ${tiles}`);
