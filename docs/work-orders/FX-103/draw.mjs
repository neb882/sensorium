// Draws the DMT draft on the hillside as the page draws it: the frame's own intensity in a course of 10 seconds up, 10 at the top
// and 10 down, with `hold` the level that is set.
//   node docs/work-orders/FX-103/draw.mjs OUT --level 0.95 --seconds 8,12,16,19 --versions 0-31 --width 960
// The frames are OUT/v09-19.jpg: the version and the second. --png for PNG. --count 240 --fps 24 draws a run of frames from the first
// of --seconds instead, as OUT/v00-f0000.png. --height is 9/16 of the width unless it is given. --plain draws with no course.
// --web DIR serves another web/ folder. A frame that is there already is left.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const { launch, serve, openPage } = await import(`${ROOT}/web/tests/support.mjs`);
const { ready } = await import(`${ROOT}/web/tests/pagetools.mjs`);
const args = process.argv.slice(2);
const given = (name, other) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : other);
const [out, level, width, count, fps] = [args[0], Number(given('level', 0.95)), Number(given('width', 960)), Number(given('count', 0)), Number(given('fps', 24))];
const height = Number(given('height', Math.round((width * 9) / 16)));
const web = path.resolve(given('web', `${ROOT}/web`));
const [from, to] = given('versions', '0-31').split('-').map(Number);
const seconds = given('seconds', '8,12,16,19').split(',').map(Number);
const png = args.includes('--png') || count > 0;
const two = (n) => String(n).padStart(2, '0');
const jobs = [];
for (let version = from; version <= (to ?? from); version++) {
  if (count) for (let i = 0; i < count; i++) jobs.push({ name: `v${two(version)}-f${String(i).padStart(4, '0')}`, version, seconds: seconds[0] + i / fps });
  else for (const s of seconds) jobs.push({ name: `v${two(version)}-${two(s)}`, version, seconds: s });
}
fs.mkdirSync(out, { recursive: true });
const site = await serve(web);
const browser = await launch();
try {
  const { page } = await openPage(browser, site);
  page.setDefaultTimeout(600000);
  await ready(page);
  const profile = JSON.parse(fs.readFileSync(`${web}/profiles/dmt-draft.json`, 'utf8'));
  await page.evaluate(async ([profile, url, width, height]) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    const c = document.createElement('canvas');
    [c.width, c.height] = [width, height];
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    const s = Math.max(c.width / image.width, c.height / image.height);
    g.drawImage(image, (c.width - image.width * s) / 2, (c.height - image.height * s) / 2, image.width * s, image.height * s);
    window.made = { profile, source: g.getImageData(0, 0, c.width, c.height) };
  }, [profile, `data:image/jpeg;base64,${fs.readFileSync(`${web}/scenes/hillside.jpg`).toString('base64')}`, width, height]);
  for (const job of jobs) {
    const file = path.join(out, `${job.name}.${png ? 'png' : 'jpg'}`);
    if (fs.existsSync(file)) continue;
    const url = await page.evaluate(async ({ job, level, plain, png }) => {
      const { courseDark, courseInfo } = await import('./lib/profile.js');
      const { profile, source } = window.made;
      const span = { rise: 10, fall: 10, length: 30 };
      const intensity = plain ? level : courseDark(level, job.seconds, span, profile.comedown, profile.comeup).intensity;
      const told = plain ? {} : { hold: level, ...courseInfo(span, job.seconds) };
      const d = await window.sensorium.render(source, profile, intensity, {}, { allowFlicker: true, seconds: job.seconds, version: job.version, ...told });
      const c = document.createElement('canvas');
      [c.width, c.height] = [d.width, d.height];
      c.getContext('2d').putImageData(d, 0, 0);
      return png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.9);
    }, { job, level, plain: args.includes('--plain'), png });
    fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log(`${jobs.length} frames in ${out}`);
} finally {
  await browser.close();
  await site.close();
}
