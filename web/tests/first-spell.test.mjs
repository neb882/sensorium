// DR-23: whoever watches a course of LSD or psilocybin through sees the scene first and the closed-eye pattern soon after. In each of the
// versions 0 to 255, at 0.5, where the two open, and at 1, the lids stay open for the 10 seconds of the come-up, and by second 18 they are
// shut and the closed picture has come up whole behind them (`closed.arrive`), with the lids still down. By the page's own schedule
// (effects/blinks.js) and the drafts' own figures, versions' spreads included; no browser, and nothing is drawn.
// Broken to prove it (docs/reports/DR-23.md): `first` taken out of either draft, and `first` set to 16 there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { draftAt } from './scenetools.mjs';
import { Schedule, closedness, firstStart, floorGap } from '../effects/blinks.js';
import { courseDark, valuesOf } from '../lib/profile.js';
import { versionSeed } from '../lib/seed.js';

const COME_UP = 10; // seconds, the default course's
const BY = 18;

for (const draft of ['lsd', 'psilocybin']) {
  test(`${draft}: every course shows its scene for 10 seconds and its closed-eye pattern by second 18, at 0.5 and at 1, in versions 0 to 255`, () => {
    const late = [];
    for (let version = 0; version < 256; version++) {
      const profile = draftAt(draft, version);
      const place = profile.effects.findIndex((use) => use.effect.name === 'blinks');
      for (const level of [0.5, 1]) {
        const { every, uneven, close, shut, first } = valuesOf(profile.effects[place], level, {}, 0, level);
        const schedule = new Schedule(versionSeed(version, place, 'blinks'));
        const course = (t) => courseDark(level, t, { rise: COME_UP, fall: 10, length: 30 }, profile.comedown ?? null, profile.comeup ?? null).intensity;
        const down = (t) => valuesOf(profile.effects[place], course(t), {}, t, level).closed * closedness(t - schedule.event(t, every, uneven, floorGap(close, shut), firstStart(close, shut, first))[1], close, shut);
        const times = Array.from({ length: BY * 20 + 1 }, (_, n) => n / 20);
        const early = times.some((t) => t <= COME_UP && down(t) > 0);
        // Whole once the lids have been down for `arrive` seconds without a break.
        let since = null;
        const whole = times.find((t) => {
          if (down(t) > 0.999) since ??= t; else since = null;
          return since !== null && t - since >= profile.closed.arrive;
        });
        if (early || whole === undefined) late.push(`version ${version} at ${level}: ${early ? 'shut in the come-up' : `not by second ${BY}`}`);
      }
    }
    assert.deepEqual(late, [], `${late.length} of 512 courses`);
  });
}
