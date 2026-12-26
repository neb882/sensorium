// What a draft gives an effect at a level, for the tests that judge an effect at a draft's own values.
import fs from 'node:fs';

/** Each curve of `effect` in the draft `name` read at `level`, waves and versions aside. */
export function draftValues(name, level, effect = 'surface-relief') {
  const draft = JSON.parse(fs.readFileSync(new URL(`../profiles/${name}-draft.json`, import.meta.url), 'utf8'));
  const { params } = draft.effects.find((use) => use.effect === effect);
  return Object.fromEntries(Object.entries(params).map(([key, given]) => {
    const points = given.curve ?? given;
    const i = points.findIndex(([at]) => at >= level);
    if (i <= 0) return [key, points[i === 0 ? 0 : points.length - 1][1]];
    const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
    return [key, y0 + ((y1 - y0) * (level - x0)) / (x1 - x0)];
  }));
}
