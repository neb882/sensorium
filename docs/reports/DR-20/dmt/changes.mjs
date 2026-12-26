// The changes of place in the ten seconds of the top, for versions 0 to 31 of the DMT draft at level 1: the kind of each, when it
// begins and ends in the default course, and how long its cover is whole, so that the frame is blank. It draws nothing.
//   node docs/reports/DR-20/dmt/changes.mjs
import fs from 'node:fs';

const web = new URL('../../../../web/', import.meta.url);
const { placeAt } = await import(new URL('effects/geometry.js', web));
const { versionSeed } = await import(new URL('lib/seed.js', web));
const { effects } = JSON.parse(fs.readFileSync(new URL('profiles/dmt-draft.json', web), 'utf8'));
const at = effects.findIndex((use) => use.effect === 'geometry');
const last = (name) => effects[at].params[name].at(-1)[1];
const values = { visits: last('visits'), places: last('places'), rooms: last('rooms'), hall: last('hall') };
const count = {};
for (let version = 0; version < 32; version++) {
  const seed = versionSeed(version, at, 'geometry');
  const changes = [];
  let before = null;
  for (let i = 0; i < 600; i++) {
    const t = i / 60;
    const now = placeAt(values, { sinceTop: t, topLasts: 10, seconds: 10 + t }, seed);
    const kind = now.cover > 0 ? now.kind : now.other ? 'dissolve' : null;
    if (kind && kind !== before) changes.push({ kind, from: 10 + t, to: 0, blank: 0 });
    before = kind;
    if (!kind) continue;
    changes.at(-1).to = 10 + t;
    if (now.cover >= 0.97) changes.at(-1).blank += 1 / 60;
  }
  for (const { kind } of changes) count[kind] = (count[kind] ?? 0) + 1;
  console.log(version, changes.map((c) => `${c.kind} ${c.from.toFixed(2)} to ${c.to.toFixed(2)} s, blank ${c.blank.toFixed(2)} s`).join('; '));
}
console.log(count);
