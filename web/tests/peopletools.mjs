// For the tests of people through the page itself (FX-93): the page's photograph of a room, chosen as a visitor chooses a photo, with the
// deliriant draft at 1, played until somebody ordinary or shaded is wholly there, and paused.
import path from 'node:path';
import { choosePicture, setSlider } from './uitools.mjs';
import { WEB } from './support.mjs';

export async function somebodyPaused(page) {
  await page.evaluate(async () => { const people = await import('./lib/people.js'); await people.ready(); people.letGo(); });
  await page.locator('#profile-list').selectOption('deliriants-draft');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await choosePicture(page, path.join(WEB, 'scenes/room.jpg'));
  await page.waitForFunction(() => document.getElementById('play').offsetParent !== null);
  // One size, chosen by hand: Auto would draw the paused photo again, larger (WB-70).
  await page.locator('#draw-size').evaluate((select) => { select.value = '640'; select.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.evaluate(() => { if (document.getElementById('play').getAttribute('aria-label') === 'Play') document.getElementById('play').click(); });
  // Watched as each frame is drawn, since a person is on for some seconds alone.
  await page.evaluate(async () => {
    const { seen } = await import('./effects/apparitions.js');
    await new Promise((done) => {
      const canvas = document.getElementById('picture');
      new MutationObserver((_, watch) => {
        if (!seen.people.length || !seen.people.every((p) => p.sheet && p.share === 1) || document.getElementById('play').getAttribute('aria-label') !== 'Pause') return;
        watch.disconnect();
        document.getElementById('play').click();
        done();
      }).observe(canvas, { attributes: true, attributeFilter: ['data-draws'] });
    });
  });
  await page.waitForTimeout(800);
}
