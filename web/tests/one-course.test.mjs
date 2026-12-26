// FX-100: the picture goes by the course's clock. The opening scene of 10 seconds plays three times under a course of 30: one session draws the
// 30 seconds, every frame told its own second and number, and a new one is made as the course starts again; and the lids are shut for as long as
// the drafts' own blinks say, at versions 0, 1 and 2, inside the stretches the closed sound is heard in. The frames are written down
// and not drawn, by a clock of the test's own (looptools.mjs). loop-join.test.mjs looks at the loop itself. Nothing here is shown to a person.
//
// Broken to prove it (docs/reports/FX-100.md): with `renderClipFrame` told the video's own second, as before, every test here fails.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch } from './support.mjs';
import { COURSE, FPS, INTENSITY, go, told, withPage } from './looptools.mjs';
import { draftAt } from './scenetools.mjs';
import { blinkSpans } from '../lib/sound/render.js';

let site, browser;
before(async () => { site = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); await site?.close(); });

const withDraft = (...given) => withPage(browser, site, ...given);

// The seconds the lids are wholly shut in the 30, at versions 0, 1 and 2, by the drafts' own blinks (docs/work-orders/FX-100). Psilocybin
// and LSD shut once, at about 12 seconds, since DR-23 gave their blinks a `first`: before, 3.0, 3.0 and 0.0, and 2.2, 5.3 and 2.8. The deliriants'
// second blink comes within the 30 since DR-25, and the lids open again at 25, where the level on its way down no longer shuts them.
const SHUT = {
  psilocybin: [3.0, 3.0, 3.0],
  lsd: [2.75, 2.75, 2.75],
  dmt: [5.9, 4.7, 5.9],
  ketamine: [5.3, 6.5, 5.3],
  deliriants: [5.6, 5.4, 8.7],
};

for (const [draft, seconds] of Object.entries(SHUT)) {
  test(`${draft}: one session draws the 30 seconds and the next begins as the course does; the lids are shut for the seconds of its own blinks, where its closed sound is heard`, { timeout: 300000 }, async () => {
    for (const [version, shutFor] of seconds.entries()) {
      const profile = draftAt(draft, version); // the version's own spreads, as the page has them
      await withDraft(draft, version, { drawing: false }, async (page) => {
        await go(page, COURSE + 1, { wait: false });
        const all = await told(page);
        const what = `${draft} at version ${version}`;
        assert.deepEqual(all.filter((frame) => frame.made && frame.at > 1).map((frame) => frame.at), [COURSE], `${what}: a session is made as the course starts again, and at no loop`);
        const run = all.filter((frame) => frame.at > 0 && frame.at < COURSE);
        // Not the sessions made by second 0: where the draft's file is slow to come, the draft the page opened on is drawn there first.
        assert.equal(new Set(run.map((frame) => frame.session)).size, 1, `${what}: one session draws every frame before that`);
        assert.equal(run.length, COURSE - 1, `${what}: every frame is told once`);
        run.forEach((frame, k) => {
          assert.ok(Math.abs(frame.seconds - frame.at / FPS) < 1e-9, `${what}: frame ${frame.at} is told second ${frame.seconds}`);
          if (k) assert.equal(frame.index, run[k - 1].index + 1, `${what}: the numbers of the frames run on at frame ${frame.at}`);
        });
        const shut = run.filter((frame) => frame.shut > 0.999);
        console.log(`# ${what}: shut for ${(shut.length / FPS).toFixed(2)} s`);
        assert.ok(Math.abs(shut.length / FPS - shutFor) <= 0.1, `${what}: the lids are wholly shut for ${shut.length / FPS} seconds, not ${shutFor}`);
        const rate = 1000;
        const spans = blinkSpans(profile, INTENSITY[draft], (COURSE / FPS) * rate, rate, { rise: 10, fall: 10, comedown: profile.comedown ?? null, comeup: profile.comeup ?? null, version });
        for (const { seconds: at } of shut) assert.ok(spans.some(({ first, last }) => at >= first / rate && at <= last / rate), `${what}: at second ${at} the lids are shut and the closed sound is not heard`);
      });
    }
  });
}
