// The rating tests' wait for a first trial (`trialShown` of ratepagetools.mjs), against a tiny page made here with no
// rating set: a count that keeps rising slowly is waited for over more than one round, and a count that stops fails with
// the stall message within a round or two. Rounds are short (a fifth of a second), passed in by the test.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): The page counts every
// frame of a substance's clips before its first trial, 18 seconds on the shared machine and past 120 on a slow
// runner (run 47954197856), so the wait is in rounds: a count that keeps rising and shows its trial after four
// rounds is waited for; a count that stops at 5 of 20 frames fails within a round or two with "the count stalled at
// 5 of 20 frames"; a count that crawls on past the last of 2 rounds fails with where it stood (broken to prove it:
// the old single wait of one round fails all three).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from './support.mjs';
import { trialShown } from './ratepagetools.mjs';

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const ROUND = 200;

/** A page with the rating page's parts that `trialShown` reads. Its count rises by one every `every` ms up to `stop`
 *  (of `total`), and when it reaches `total` the trial is shown. */
async function madePage({ total, every, stop }) {
  const page = await browser.newPage();
  await page.setContent(`<p id="status">Ready.</p><p id="count-status"></p><progress id="count-progress" max="${total}" value="0"></progress><section id="trial" hidden>trial</section>
<script>
  const bar = document.getElementById('count-progress');
  const tick = setInterval(() => {
    if (bar.value >= ${stop}) { clearInterval(tick); return; }
    bar.value += 1;
    document.getElementById('count-status').textContent = 'Frame ' + bar.value + '.';
    if (bar.value >= ${total}) { document.getElementById('count-status').textContent = 'Done.'; document.getElementById('trial').hidden = false; clearInterval(tick); }
  }, ${every});
</script>`);
  return page;
}

test('a count that keeps rising slowly is waited for over more than one round, and its trial is taken', async () => {
  const page = await madePage({ total: 20, every: 40, stop: 20 }); // 0.8 seconds: four rounds
  const began = Date.now();
  try {
    await trialShown(page, 20, { round: ROUND, rounds: 8 });
  } finally {
    await page.close();
  }
  assert.ok(Date.now() - began > ROUND, 'the trial came within one round, so the test shows nothing');
});

test('a count that stops fails within a round or two, and says it stalled and where', async () => {
  const page = await madePage({ total: 20, every: 20, stop: 5 });
  const began = Date.now();
  try {
    await assert.rejects(trialShown(page, 20, { round: ROUND, rounds: 8 }), /the count stalled at 5 of 20 frames/);
  } finally {
    await page.close();
  }
  assert.ok(Date.now() - began < 3 * ROUND + 1000, `the stall took ${Date.now() - began} ms to be found`);
});

test('a count that crawls on past the last round still ends, with where it stood', async () => {
  const page = await madePage({ total: 200, every: 40, stop: 200 });
  try {
    await assert.rejects(trialShown(page, 200, { round: ROUND, rounds: 2 }), /the count was at \d+ of 200 frames after 2 rounds/);
  } finally {
    await page.close();
  }
});
