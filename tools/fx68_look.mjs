// A tool, not a test (FX-68, a copy of fx66_look.mjs): draws pictures for the main session's look at the chamber at the top.
// FX-68 adds `"before": true` on a cell, which draws it with web/tests/geometry-chamber-before.mjs (geometry as it was
// before FX-68) in place of web/effects/geometry.js, by either route. The API route cannot force `pillars`; the Session route can.
// A cell is drawn through a Session of the page's renderer with the cell's own seeds and info, as fx63_look.mjs draws it,
// or, with `"api": true`, through the page's API (`render`, a still, so the profile's blinks hold the eyes open) with the
// cell's `seconds`, `sinceTop`, `topLasts` and `version`, as a visitor's version of the whole profile draws it. Each job is a
// row of pictures in one JPEG sheet, labelled. Usage: node tools/fx68_look.mjs JOBS.json OUT.jpg
// JOBS.json: { "width": 480, "quality": 0.82, "rows": [ { "label": "...", "cells": [ { "picture": "out/scenes/forest.png",
//   "profile": {..} | "web/profiles/x.json", "intensity": 1, "seconds": 2, "seeds": [7], "sinceTop": 20, "topLasts": 84,
//   "pillars": true, "label": "..." } ] } ] }
// `seeds` has a seed for each effect of the profile, as the page's render takes them; `sinceTop`, `topLasts` and `pillars`
// go into the frame's info where given (`pillars` is geometry's hook for tests and sheets, FX-63).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, serve, launch, openPage, readPng } from '../web/tests/support.mjs';
import { ready, pictureArgs } from '../web/tests/pagetools.mjs';

const [jobsFile, outFile] = process.argv.slice(2);
const jobs = JSON.parse(fs.readFileSync(jobsFile, 'utf8'));
const pictures = {};
for (const row of jobs.rows) for (const cell of row.cells) {
  if (!pictures[cell.picture]) pictures[cell.picture] = pictureArgs(readPng(path.resolve(ROOT, cell.picture)));
  if (typeof cell.profile === 'string') cell.profile = JSON.parse(fs.readFileSync(path.resolve(ROOT, cell.profile), 'utf8'));
}
const site = await serve();
const browser = await launch();
try {
  const { page } = await openPage(browser, site);
  page.setDefaultTimeout(1800000);
  await ready(page);
  const url = await page.evaluate(async ({ jobs, pictures }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const { parseProfile, profileValues } = await import('./lib/profile.js');
    const { prototypeEntries } = await import('./lib/prototypes.js');
    const modules = (await import('./effects/index.js')).default;
    const beforeGeometry = (await import('./tests/geometry-chamber-before.mjs')).default;
    const beforeModules = modules.map((m) => (m.name === 'geometry' ? beforeGeometry : m));
    const effects = await (await fetch('./effects.json')).json();
    const catalogue = [...effects, ...prototypeEntries(modules, effects)];
    const renderers = {
      now: createRenderer(createGpu(document.createElement('canvas')), (name) => modules.find((m) => m.name === name)),
      before: createRenderer(createGpu(document.createElement('canvas')), (name) => beforeModules.find((m) => m.name === name)),
    };
    const apis = {};
    const images = {};
    for (const [k, p] of Object.entries(pictures)) images[k] = new ImageData(Uint8ClampedArray.from(atob(p.base64), (c) => c.charCodeAt(0)), p.width, p.height);
    const tw = jobs.width; const first = Object.values(images)[0]; const th = Math.round(tw * first.height / first.width);
    const columns = Math.max(...jobs.rows.map((r) => r.cells.length));
    const sheet = document.createElement('canvas'); sheet.width = columns * tw; sheet.height = jobs.rows.length * (th + 18);
    const g = sheet.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, sheet.width, sheet.height);
    for (const [ri, row] of jobs.rows.entries()) {
      for (const [ci, cell] of row.cells.entries()) {
        const image = images[cell.picture];
        if (cell.api) {
          const which = cell.before ? 'before' : 'now';
          if (!apis[which]) {
            const { createApi } = await import('./lib/api.js');
            apis[which] = createApi({ effects, modules: cell.before ? beforeModules : modules, gpu: createGpu(document.createElement('canvas')) });
          }
          const options = { allowFlicker: true, seconds: cell.seconds ?? 2, version: cell.version ?? 0 };
          for (const key of ['sinceTop', 'topLasts']) if (cell[key] !== undefined) options[key] = cell[key];
          const out = await apis[which].public.render(image, cell.profile, cell.intensity ?? 1, undefined, options);
          const full = document.createElement('canvas'); full.width = out.width; full.height = out.height;
          full.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(out.data), out.width, out.height), 0, 0);
          const x = ci * tw, y = ri * (th + 18);
          g.drawImage(full, x, y + 18, tw, th);
          g.fillStyle = '#fff'; g.font = '13px sans-serif'; g.fillText(`${row.label ?? ''} ${cell.label ?? ''}`, x + 4, y + 13);
          continue;
        }
        const parsed = parseProfile(cell.profile, catalogue);
        const seconds = cell.seconds ?? 2;
        const made = new Session(renderers[cell.before ? 'before' : 'now'], image.width, image.height, parsed.effects.map((use) => use.effect), cell.seeds ?? [], null, 0);
        const info = { index: 0, seconds, repeat: false };
        for (const key of ['sinceTop', 'topLasts', 'pillars']) if (cell[key] !== undefined) info[key] = cell[key];
        let drawn;
        try {
          drawn = made.frame(image, profileValues(parsed, cell.intensity ?? 1, {}, seconds), info);
        } finally {
          made.dispose();
        }
        const full = document.createElement('canvas'); full.width = drawn.width; full.height = drawn.height;
        full.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(drawn.data), drawn.width, drawn.height), 0, 0);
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
