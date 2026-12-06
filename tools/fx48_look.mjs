// A tool, not a test (FX-48): draws pictures for the main session's look at the tunnel. Each job is a row of pictures in
// one JPEG sheet, labelled. Usage: node tools/fx48_look.mjs JOBS.json OUT.jpg
// A picture named test:N is frame N of the page's test video.
// JOBS.json: { "width": 480, "rows": [ { "label": "...", "cells": [ { "picture": "docs/images/forest.png", "profile": {..} | "web/profiles/x.json", "intensity": 1, "seconds": 2, "label": "0.5" } ] } ] }
// A cell with "clip": true is drawn through api.clip with `repeat: true` at its seconds, so that an effect that keeps a
// schedule (apparitions) shows that moment and not its still picture's (DR-11). A cell with "eyes": { "p": 1, "since": 3 }
// is drawn through the one-shot render with the visitor's closed-eyes button at that state (FX-47).
// A cell may give "version", "sinceTop" and "topLasts" (FX-49): a version of the render and a moment of a hold at the top.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, serve, launch, openPage, readPng } from '../web/tests/support.mjs';
import { ready, pictureArgs } from '../web/tests/pagetools.mjs';

const [jobsFile, outFile] = process.argv.slice(2);
const jobs = JSON.parse(fs.readFileSync(jobsFile, 'utf8'));
const pictures = {};
for (const row of jobs.rows) for (const cell of row.cells) {
  if (!pictures[cell.picture] && !cell.picture.startsWith('test:')) pictures[cell.picture] = pictureArgs(readPng(path.resolve(ROOT, cell.picture)));
  if (typeof cell.profile === 'string') cell.profile = JSON.parse(fs.readFileSync(path.resolve(ROOT, cell.profile), 'utf8'));
}
const site = await serve();
const browser = await launch();
try {
  const { page } = await openPage(browser, site);
  page.setDefaultTimeout(1800000);
  await ready(page);
  const url = await page.evaluate(async ({ jobs, pictures }) => {
    const images = {};
    for (const [k, p] of Object.entries(pictures)) images[k] = new ImageData(Uint8ClampedArray.from(atob(p.base64), (c) => c.charCodeAt(0)), p.width, p.height);
    // A picture named test:N is frame N of the page's test video.
    for (const row of jobs.rows) for (const cell of row.cells) if (cell.picture.startsWith('test:') && !images[cell.picture]) images[cell.picture] = await window.sensorium.testFrame(Number(cell.picture.slice(5)));
    const tw = jobs.width; const first = Object.values(images)[0]; const th = Math.round(tw * first.height / first.width);
    const columns = Math.max(...jobs.rows.map((r) => r.cells.length));
    const sheet = document.createElement('canvas'); sheet.width = columns * tw; sheet.height = jobs.rows.length * (th + 18);
    const g = sheet.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, sheet.width, sheet.height);
    for (const [ri, row] of jobs.rows.entries()) {
      for (const [ci, cell] of row.cells.entries()) {
        const image = images[cell.picture];
        let drawn;
        if (cell.clip) {
          const clip = window.sensorium.clip(cell.profile, { allowFlicker: true });
          try { drawn = clip.frame(image, cell.intensity ?? 1, {}, { seconds: cell.seconds ?? 2, repeat: true }); } finally { clip.dispose(); }
        } else {
          const eyes = cell.eyes ? { p: cell.eyes.p ?? 1, since: cell.eyes.since ?? 0, seconds: cell.seconds ?? 2 } : null;
          // FX-49: a cell may name a version and a moment of a hold (`sinceTop`, `topLasts`), as the API takes them.
          const hold = {};
          for (const key of ['version', 'sinceTop', 'topLasts']) if (cell[key] !== undefined) hold[key] = cell[key];
          drawn = await window.sensorium.render(image, cell.profile, cell.intensity ?? 1, {}, { allowFlicker: true, seconds: cell.seconds ?? 2, eyes, ...hold });
        }
        const full = document.createElement('canvas'); full.width = drawn.width; full.height = drawn.height; full.getContext('2d').putImageData(drawn, 0, 0);
        const x = ci * tw, y = ri * (th + 18);
        g.drawImage(full, x, y + 18, tw, th);
        g.fillStyle = '#fff'; g.font = '13px sans-serif'; g.fillText(`${row.label ?? ''} ${cell.label ?? ''}`, x + 4, y + 13);
      }
    }
    return sheet.toDataURL('image/jpeg', jobs.quality ?? 0.82);
  }, { jobs, pictures });
  fs.writeFileSync(outFile, Buffer.from(url.split(',')[1], 'base64'));
  console.log('wrote', outFile, fs.statSync(outFile).size, 'bytes');
} finally {
  await browser.close();
  await site.close();
}
