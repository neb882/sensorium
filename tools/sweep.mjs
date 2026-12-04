// A sketch by the main session (2026-12-04), to be finished by TL-05 (docs/work-orders/TL-05-a-sweep-of-the-slider.md).
// For each page profile named: docs/images/forest.png through the page at intensity 0 to 1 in steps of 0.05, at 2 seconds,
// then two rows of figures (the mean change from the step before, and the mean distance from the input, in levels) and a
// sheet of the 21 pictures in out/sweep/. Run it as `node tools/sweep.mjs dmt-draft ketamine-draft`. It needs `npm ci`
// and `uv sync --locked`. It measures a still: what an effect does over time it does not see.
import fs from 'node:fs';
import { serve, launch, openPage, readPng } from '../web/tests/support.mjs';
import { ready, pictureArgs } from '../web/tests/pagetools.mjs';
const names = process.argv.slice(2);
fs.mkdirSync('out/sweep', { recursive: true });
const site = await serve(); const browser = await launch();
const { page } = await openPage(browser, site); page.setDefaultTimeout(900000); await ready(page);
const picture = pictureArgs(readPng('docs/images/forest.png'));
const out = {};
for (const name of names) {
  const profile = JSON.parse(fs.readFileSync(`web/profiles/${name}.json`, 'utf8'));
  const result = await page.evaluate(async ({ picture, profile }) => {
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const image = new ImageData(bytes, picture.width, picture.height);
    const tw = 320, th = 180, sheet = document.createElement('canvas'); sheet.width = 7 * tw; sheet.height = 3 * th;
    const g = sheet.getContext('2d'); const steps = []; let before = image.data; const fromInput = [];
    for (let i = 0; i <= 20; i++) {
      const at = i / 20;
      const drawn = at === 0 ? image : await window.sensorium.render(image, profile, at, {}, { allowFlicker: true, seconds: 2 });
      let sum = 0, far = 0; const d = drawn.data, n = d.length;
      for (let k = 0; k < n; k += 4) { sum += Math.abs(d[k] - before[k]) + Math.abs(d[k + 1] - before[k + 1]) + Math.abs(d[k + 2] - before[k + 2]); far += Math.abs(d[k] - bytes[k]) + Math.abs(d[k + 1] - bytes[k + 1]) + Math.abs(d[k + 2] - bytes[k + 2]); }
      if (i > 0) steps.push(Math.round(10 * sum / (n * 0.75)) / 10);
      fromInput.push(Math.round(10 * far / (n * 0.75)) / 10);
      before = Uint8ClampedArray.from(d);
      const full = document.createElement('canvas'); full.width = drawn.width; full.height = drawn.height; full.getContext('2d').putImageData(drawn, 0, 0);
      g.drawImage(full, (i % 7) * tw, Math.floor(i / 7) * th, tw, th);
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect((i % 7) * tw, Math.floor(i / 7) * th, 44, 16); g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(at.toFixed(2), (i % 7) * tw + 4, Math.floor(i / 7) * th + 12);
    }
    return { steps, fromInput, sheet: sheet.toDataURL('image/jpeg', 0.8) };
  }, { picture, profile });
  fs.writeFileSync(`out/sweep/${name}.jpg`, Buffer.from(result.sheet.split(',')[1], 'base64'));
  out[name] = { steps: result.steps, fromInput: result.fromInput };
  console.log(name, 'step changes', result.steps.join(' '));
  console.log(name, 'from input  ', result.fromInput.join(' '));
}
fs.writeFileSync('out/sweep/sweep.json', JSON.stringify(out, null, 1));
await browser.close(); await site.close();
