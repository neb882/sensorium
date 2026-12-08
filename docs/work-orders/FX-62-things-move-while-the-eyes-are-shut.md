# FX-62: things move while the eyes are shut

> **Status 2026-12-07:** Ready. Written by the main session from reply 044's design 2B and read by `sn-reader`, whose
> eleven findings are written in. Branch `fx-62`, from the session branch (the main session names the commit when it
> starts the builder). For a builder on the page. Page tests. One round and a look: the sheets below are the main check.
> A report file is not needed: the last message is the record.

## Why

The owner asked for more depth in the deliriant draft (2026-12-06) and for things in it that move. The Effect Index's
entry for [object alteration](https://effectindex.com/effects/object-alteration) describes things in the room that
change their shape or place. Reply 044 ranks it second of the deliriant draft's gaps
(`docs/exchange/044-tune-and-design-the-five-drafts.reply.md`, part D, design 2B): a picture on the wall that hangs
crooked after a blink, a door frame that leans. The draft blinks (`blinks`, every 20 seconds or so at the top), and
nothing changes behind its lids. This order differs from design 2B: no slow creep while the eyes are open, and 1 to 3
patches. Every figure below is guessed.

## What to build

A page prototype `object-alteration` (`web/effects/object-alteration.js`, listed in `web/effects/index.js` and in
`web/prototypes.json`, which is kept sorted: between `long-shadows` and `projections`), with the Index entry above as
its `index` and `flicker: false`.

1. **How shut the lids are, for every effect.** The blinks instance gets a new method `shutOf(values, info)` that
   returns `{ shut, spell }`: `shut` is how closed its view is held at this frame times its `closed` strength (the `c`
   that `view` gives, 0 to 1), and `spell` is the number of the blink the frame is in (the first number
   `Schedule.event` returns). A still picture (an info with no `repeat`) gives `{ shut: 0, spell: null }`, as `view`
   gives 0 for it. Leave `view` and `blinkView` as they are.
   The Session (`web/lib/render.js`, `Session.frame`, where it builds `effectInfo`) adds `shut` and `spell` to every
   effect's info: from the first active `blinks` of the list, by `shutOf`, whether or not the profile has a `closed`
   list; `{ shut: 0, spell: null }` where there is none. The same info goes to `observe` on the path where every effect
   is off. Do not change `closedInfoOf` or what the closed picture does. Say in `web/README.md` that effects have
   `info.shut` and `info.spell`. (`shut` is a new name: blinks' own parameter `lids` is the shape of the lids.)
2. **When a thing changes.** A change happens only on a frame of a clip whose `info.shut` is at least 0.999 and that is
   not a redraw (`info.repeat` is not `true`), once a spell: the first such frame the effect sees with a `spell` it has
   not taken patches for. Only from closedness 1 is the picture dark in both of blinks' modes (at closedness 0.95 the
   lids mode the draft uses leaves the middle row about half lit), so a profile whose blinks `closed` is under 0.999
   changes nothing. A blink whose fully shut stretch is shorter than a frame may be missed: then nothing changes that
   spell.
3. **Which things.** From the frame's coarse light (`coarseLightOf`, as `apparitions` reads it), as squares of whole
   coarse cells:
   - every square whose side is between 0.08 and 0.22 of the height (in whole cells, rounded; at least 3 cells; a
     frame too small for a 3-cell square changes nothing) and that lies wholly in the frame is a candidate;
   - its score is (the standard deviation of the light of its cells, plus the mean absolute difference of light
     between each of its border cells and the cell outside it next to it) divided by (the mean light of its cells plus
     0.05), all in linear light;
   - patches are chosen one at a time: the hash chooses among the candidates scoring within 10 percent of the best that
     are left, and each choice removes every candidate whose zone (below) would meet the chosen one's zone. Fewer than
     `patches` left: as many as there are.
   A patch is its middle `x, y`, its half-side `h` (in pixels) and the numbers of item 4. Its zone is the disc of radius
   1.6 h about its middle. Zones never meet, so the warps never overlap and their order does not matter.
   Before new patches are chosen, each patch of the spell before stays with share `keep` (by the hash of the seed, the
   spell and the patch's place in the list), with all its numbers, and its zone removes candidates as a chosen one's
   does. A patch is kept only from the spell numbered one less: after a seek, or at a first spell, nothing is kept.
   `patches` is rounded to a whole number.
4. **How a thing changes.** Each new patch takes, by the hash: a tilt about its middle of `tilt` degrees, a stretch of
   `stretch` along one axis (across or down, half and half) and a shift of `shift` of the height in a direction drawn
   from the whole circle, each times `amount` at that frame and times a draw between one third and 1, each sign drawn
   (a stretch below 0 squeezes). It is drawn as a warp of the scene's own pixels: the output at a point reads the input
   at the point the change would have carried there, with the change scaled by a weight that is 1 within h of the middle
   and falls by a smooth step to 0 at 1.6 h. Use the read of `web/lib/warp-glsl.js` (`WARP_GLSL`, `sampleMirrored`), as
   the other warps do. Nothing is added or darkened. Outside every zone the shader returns the input's texel untouched.
5. **Between spells it holds still.** On every other frame the warps of the last spell are drawn as they were set,
   each middle carried by the module's own follow (`web/lib/follow.js`, as `projections` does; the follow gives a
   shift only, so a patch rides as a block). The effect feeds its follow on every frame, by `observe` as well, as
   `projections` and `twitches` do. A redraw draws the warps held and takes no patches. The held warps are scaled by
   the smaller of 1 and `amount` now over `amount` at their spell, so that a come-down takes them away smoothly and a
   come-up does not grow them between spells.
6. **A seek, a still, a fresh clip.** The patches of a spell come from the first frame of it the effect sees, so a seek
   can give other patches; say so in the module's opening comment, as `twitches.js` does. A fresh clip has no warp
   until its first spell (its frame 0 can be in a spell: the first blink starts before 0). A still picture is left as
   it is, as `twitches` leaves it.
7. **Parameters** (name, low, high, default, strength): `amount` 0, 1, 0, yes; `tilt` 0, 12, 6 (degrees); `stretch` 0,
   0.2, 0.08; `shift` 0, 0.05, 0.03 (of the height); `patches` 1, 3, 2; `keep` 0, 1, 0.5. None steady. Each with a plain
   `does` line. `amount`'s says that nothing changes unless the profile's blinks shut the view fully, and that a change
   is seen only after a blink.
8. **`seen`.** Export `seen` as `twitches` does: `{ shut, spell, patches: [{ x, y, h, tilt, stretch, axis, dx, dy }] }`
   of the last frame drawn, in pixels and degrees, for the tests and the sheets.
9. **What holds.** `amount` 0 is the input, bit for bit, and so is a profile with no `blinks`. The same frames, seed and
   times give the same pixels; another version picks other patches or other numbers.

**Do not edit a profile.** The main session adds the effect to `web/profiles/deliriants-draft.json` when it merges,
immediately before `apparitions` (and so before `blinks`, whose dark it must not read), from: `amount` [[0, 0], [0.3,
0], [0.6, 0.6], [1, 1]], the rest at their defaults. Your tests draw the effect in test profiles with `blinks` after it.

## The look, which is the main check

A tool `tools/fx62_look.mjs` (new) draws one clip's frames in order through the page's clip, as the page does, and
writes the sheets. Pictures in `docs/reports/FX-62/` (JPEG, each under 400,000 bytes), opened and looked at by you before
reporting:

- one sheet a scene, over `room`, `forest` and `moss` of `tools/scenes.py` (each repeated as a still clip at 24 frames
  a second): a test profile of the effect at `amount` 1 and `keep` 0, with `blinks` after it (`every` 4, `uneven` 0,
  `close` 0.3, `shut` 0.5, `closed` 1, `lids` 1), the last fully open frame before each of the second, third and fourth
  blinks over the first fully open frame after it, the patches outlined on a copy;
- the same over the deliriant draft with the entry above written into a copy of it, at intensity 1, its own blinks
  (every 20 seconds), over the second and third blinks.

It passes the look when, after a blink, something of the scene plainly hangs crooked, leans or has moved, with no seam
and no smear, and nothing moves while the eyes are open. If a kind of change (tilt, stretch, shift) smears or reads as
a fault of the picture after two tries, leave it out and say so.

## Tests, sized to what a person would see

In a new `web/tests/object-alteration.test.mjs`, over `room` repeated as a still clip, seed 7, with the blinks of the
look above after the effect, `amount` 1, `keep` 0, `patches` 2, from the second blink on:

1. `amount` 0, intensity 0 and a profile with no `blinks` give the input, bit for bit, over 12 seconds.
2. Every two fully open frames between the same two blinks are the same. The fully open frame after a blink differs
   from the one before it by more than 8 levels on average over the cells of at least one patch of the new spell, and
   equals it, bit for bit, at every pixel outside the zones of both spells' patches.
3. Two draws of the same frames and seed are the same; versions 0 and 1 give frames that differ, and `seen` differs in
   a patch or a number.
4. `info.shut` and `info.spell` (read through a test effect or `seen`): 0 and null with no `blinks`; `shut` 1 while
   the lids are fully shut with `closed` 1, and the same with and without a `closed` list; 0 and null for a still;
   `spell` one more at each blink.
5. A redraw (`repeat` true) of a spell's first shut frame leaves `seen.patches` as they were.
6. `web/tests/prototypetools.mjs`: a list entry may carry `needsBlinks: true`, for which the check "at intensity 1 it
   changes the picture" becomes "at intensity 1 with no blinks it is the input". `web/tests/prototype.test.mjs` passes it
   for `object-alteration`.

The main session counts the flashing on its own clips (`tools/page_clip.mjs`): no test of it here.

## Rules

- Page only: a prototype (HK-02). No Python, no change to `web/effects.json`.
- Files you may change: the new module and test file, `tools/fx62_look.mjs`, `web/effects/index.js`,
  `web/prototypes.json`, `web/effects/blinks.js` (`shutOf` only), `web/lib/render.js` (the info only),
  `web/tests/prototypetools.mjs`, `web/tests/prototype.test.mjs`, `web/tests/seeing.test.mjs` (its list of prototypes and
  their `index`: add `'object-alteration': 'https://effectindex.com/effects/object-alteration'`), and the documents below.
- Add the effect to `web/README.md` (its "Prototypes" table, and `info.shut` and `info.spell` where a frame's info is
  described; it keeps its own follow, so the sentence that counts those effects counts it too), `docs/EFFECTS.md`
  (built, guessed, nobody has rated it), and a row of `docs/TESTS.md` for the new test file. Leave `docs/PROGRESS.json`,
  `docs/LOG.md` and `docs/PLAN.md` to the main session.
- Stop and say so in the last message on anything this order does not settle.
