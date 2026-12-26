// What a frame of three drafts costs (PF-03), as tools/count_reads.mjs counts it: the texture reads for each pixel, at intensity
// 1, on web/scenes/room.jpg at 640 by 360. The count is the same on every machine, so it needs no graphics card. It fails when a
// draft reads more than a tenth above the figure in MOST: a slower page is noticed here and not on somebody's phone.
//
// To raise a figure: when a change is worth what it costs, run
//   node tools/count_reads.mjs web/scenes/room.jpg --profile web/profiles/NAME-draft.json
// put the `in all` figure in MOST, and say in the commit what the reads buy. Lower it the same way after a change that saves.
//
// FX-97: `colour-cells` adds 25.0 reads to the DMT draft. The rest of the rise from 491.7 to 577.2 is a blink: the
// second counted, 14, now falls in one, where the scene and what is behind the eyelids are both drawn. The draft read 551 in its
// blinks before, at second 18.
// DR-23: the LSD draft came down from 545 to 376, since its wider ridges are worked out on a lower copy and its nests read no grain.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ROOT } from './support.mjs';

const MOST = { lsd: 376, psilocybin: 774, dmt: 577 };

for (const [name, reached] of Object.entries(MOST)) {
  test(`the ${name} draft at 1 reads its textures no more than a tenth above ${reached} times a pixel`, async () => {
    const { stdout } = await promisify(execFile)(process.execPath, ['tools/count_reads.mjs', 'web/scenes/room.jpg', '--profile', `web/profiles/${name}-draft.json`], { cwd: ROOT });
    assert.doesNotMatch(stdout, /not counted/, 'a shader could not be counted, so the sum is short');
    const reads = Number(stdout.match(/^in all .*reads a pixel +([\d.]+)$/m)?.[1]);
    console.log(`${name}: ${reads} reads a pixel`);
    assert.ok(reads > 0, `the tool gave no sum:\n${stdout}`);
    assert.ok(reads <= 1.1 * reached, `${reads} reads a pixel, over a tenth above ${reached}:\n${stdout}`);
  });
}
