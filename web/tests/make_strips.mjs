// Not a test: writes the three strips for the look check under docs/reports/WB-04/, the page's frames above the
// Python's for frames 0, 6, 12 and 18. Only synthetic pictures are drawn.
//   node web/tests/make_strips.mjs
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, tempFolder, ROOT } from './support.mjs';
import { ready } from './pagetools.mjs';
import { makeClips, pythonRender, giveFrames, runSteps, playSteps } from './tracertools.mjs';

const folder = tempFolder('strips');
const target = path.join(ROOT, 'docs/reports/WB-04');
fs.mkdirSync(target, { recursive: true });
const site = await serve();
const browser = await launch();
const { page } = await openPage(browser, site);
await ready(page);
const clips = makeClips(folder);
for (const [name, clip] of Object.entries(clips)) await giveFrames(page, name, clip);

const TRACERS = path.join(ROOT, 'tests/profiles/tracers.json');
const KETAMINE = path.join(ROOT, 'tests/profiles/ketamine.json');
const CASES = [
  ['disc-tracers', 'disc', TRACERS, 'the disc through tests/profiles/tracers.json at 1'],
  ['inverted-disc-tracers', 'inverted', TRACERS, 'the inverted disc through tests/profiles/tracers.json at 1'],
  ['pan-ketamine', 'pan', KETAMINE, 'the pan of the scene through tests/profiles/ketamine.json at 1'],
];
for (const [file, name, profileFile, title] of CASES) {
  const profile = JSON.parse(fs.readFileSync(profileFile, 'utf8'));
  const reference = pythonRender(clips[name], profileFile, 1, 24, path.join(folder, `ref-${file}`));
  const out = await runSteps(page, [{ profile }], playSteps(name, { to: clips[name].count - 1 }));
  const raw = path.join(folder, `${file}.raw`);
  fs.writeFileSync(raw, Buffer.concat(out.map((frame) => Buffer.from(frame.rgb))));
  uv(['web/tests/strip.py', path.join(target, `${file}.png`), title, reference.folder, raw, '0', '6', '12', '18']);
  console.log(`written ${file}.png`);
}
await browser.close();
await site.close();
fs.rmSync(folder, { recursive: true, force: true });
