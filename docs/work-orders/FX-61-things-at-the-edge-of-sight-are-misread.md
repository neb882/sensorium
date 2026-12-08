# FX-61: things at the edge of sight are misread

> **Status 2026-12-07:** Ready. Written by the main session from reply 044's design 2A and read by `sn-reader`, whose
> twelve findings are written in. Branch `fx-61`, from the session branch (the main session names the commit when it
> starts the builder). For a builder on the page. Page tests. One round and a look: the sheets below are the main check.
> A report file is not needed: the last message is the record.

## Why

The owner asked for more depth in the deliriant draft (2026-12-06) and for things in it that move. The Effect Index's
entry for [peripheral information misinterpretation](https://effectindex.com/effects/peripheral-information-misinterpretation)
describes things at the edge of sight taken for something else, a coat for a person or a stain for a spider, which turn
back into what they are when looked at. The draft's `apparitions` draws figures and spiders from nothing; nothing in the
draft turns a thing of the scene into one. Reply 044 ranks this first of the deliriant draft's gaps
(`docs/exchange/044-tune-and-design-the-five-drafts.reply.md`, part D, design 2A). Every figure below is guessed.

## What to build

A page prototype `peripheral-information-misinterpretation` (`web/effects/peripheral-information-misinterpretation.js`,
listed in `web/effects/index.js` and in `web/prototypes.json`, which is kept sorted: between `long-shadows` and
`projections`), with the Index entry above as its `index` and `flicker: false`.

1. **When.** Misreadings start on a `Schedule` of `web/effects/blinks.js` with the effect's own seed, as `twitches` uses
   one: gaps of `every` seconds made up to half of itself longer or shorter, never under `1 + hold + snap + 0.5`
   seconds, so that one misreading ends before the next starts; the first at `min(every / 2, 1.5)` seconds. Export a
   pure function of the seed and the values that gives the starts, for the tests and the sheets.
2. **Where.** The light is read on the first frame drawn in each misreading (as `apparitions` reads it, by
   `coarseLightOf`, whose grid is blurred by about two cells). Over that grid:
   - the candidates are the windows of k by k whole cells, for every whole k from the cells in 0.08 of the height to
     the cells in 0.25 of it (3 to 9 at 36 rows), that lie wholly in the frame and whose every cell's middle lies
     outside the clear ellipse (`clear` of the half-width across and of the half-height down, round the middle);
   - a window's ring is the one-cell border round it, clipped at the frame's edge; a window's score is `(mean + 0.005)
     / (ring + 0.005)`, its mean light over its ring's, both in the linear light of `coarseLightOf`; a window qualifies
     when its score is at most 0.8 (a fifth darker: the blur flattens a dark thing, so that a black square of 0.12
     of the height on mid grey reads at about 0.74);
   - a qualifying window whose middle is within 0.2 of the height of the middle of the misreading drawn before it in
     this clip is left out (a fresh clip, a seek or a still has none before);
   - of the qualifying windows whose score is at most 1.1 times the lowest score, those of the largest side are kept,
     and the hash chooses among them. None qualifies: no misreading this time.
   [Amended 2026-12-07 after the builder stopped on it. The order first ranked windows by their mean. A window inside
   a dark thing then won: its ring is nearly as dark as itself, so it scraped under 0.8, and it is the darkest. The
   shape was drawn on black. Ranked by the score, the window that fits the thing wins, since its ring is on the lighter
   ground round it. The 0.005 keeps a black region from scoring by its noise. Amended again the same evening: the
   grid's blur of about two cells makes every window from 3 to 9 cells over the test's square score alike (0.51 to
   0.58, the builder's probe), so an inner window still won. Of those near the lowest score the largest is kept: the
   shape then spans the whole dark thing, and the figure's head rises onto the lighter ground above it.]
3. **What it is taken for.** By the hash, a spider with share `legs`, else a figure, drawn as a shape of coverage 0 to
   1 over the chosen window (its middle `x, y`, its side `s` in pixels):
   - a figure: shoulders across the window's width at its top, rounded at their ends; a neck; a head of diameter 0.35
     s whose middle is 0.3 s above the shoulders. Someone crouched or half behind the thing. A soft edge of 0.01 to 0.02
     of the height, as `apparitions` draws its shadow figures;
   - a spider: 4 to 8 legs from the window's middle, each bent once at a knee, reaching 0.6 to 1.2 s, 0.012 of the
     height thick at the body and 0.006 at the tip, with a soft edge of 0.004 of the height.
4. **How it is drawn.** `out = scene x (1 - 0.9 x amount x shape x envelope x mask)` in linear light, so the scene's
   texture shows through and nothing is ever lighter than the scene. `mask` is `smoothstep(1, 1 + 0.06 / clear, r)`,
   where `r` is the distance from the middle in the ellipse's own units (1 on its edge): 0 on and inside the edge, so
   a leg or a head that reaches toward the middle fades out before it. Where the product is 0 the shader returns the
   input's texel untouched, as `apparitions` does. No pixel of the scene is moved.
5. **How long.** `envelope` rises over 1 second (a smooth step), holds `hold` seconds, and falls over `snap` seconds.
   While it holds the head shifts or a leg twitches by at most 0.01 of the height (no turn of the head: `apparitions`
   dropped its turn, which read as a pebble sliding off the neck, reply 050). The shape rides with the scene by the
   module's own follow (`web/lib/follow.js`, as `projections` and `apparitions` do), fed on every frame, by `observe` as
   well. Once its middle is carried inside the clear ellipse by a moving camera it starts to fall at once, over `snap`,
   from the level it has then; a falling misreading never comes back.
6. **Parameters** (name, low, high, default, strength, steady): `amount` 0, 1, 0, yes, no (how dark the shape is);
   `clear` 0.25, 0.75, 0.5, no, yes; `every` 3, 30, 9 (seconds), no, yes; `hold` 0.5, 4, 1.8 (seconds), no, yes; `snap`
   0.08, 0.5, 0.2 (seconds), no, yes; `legs` 0, 1, 0.4, no, yes. Steady parameters are read at the intensity set, so a
   come-up does not move the schedule (`Schedule` lays its starts again whenever `every` changes). Each with a plain
   `does` line.
7. **`seen`.** Export `seen` as `twitches` does: `{ number, start, x, y, s, kind, envelope }` of the misreading drawn in
   the last frame, or null.
8. **What holds.** `amount` 0 is the input, bit for bit, and so is every pixel on or inside the clear ellipse at any
   `amount`. The same frames, seed and times give the same pixels; another version gives other times and places. A still
   picture at time t draws the misreading on at t, if any, from its own light.

**Do not edit a profile.** The main session adds the effect to `web/profiles/deliriants-draft.json` when it merges,
immediately before `apparitions`, from: `amount` [[0, 0], [0.35, 0], [0.6, 0.5], [1, 0.8]], `every` [[0, 14], [1, 7]],
the rest at their defaults. Your tests draw the effect alone or in test profiles, so that no place in the draft's list
moves a test of yours.

## The look, which is the main check

A tool `tools/fx61_look.mjs` (new, from `tools/fx48_look.mjs`) draws a clip's frames in order through the page's clip,
finds the moments from the exported starts, and draws the ellipse as a thin line on one copy. Pictures in
`docs/reports/FX-61/` (JPEG, each under 400,000 bytes), opened and looked at by you before reporting:

- one sheet a scene, over `room`, `dusk` and `forest` of `tools/scenes.py` (each repeated as a still clip at 24 frames a
  second): the effect alone at `amount` 0.8 and `every` 4, eight frames 0.5 seconds apart across a misreading, for one
  figure and one spider, the ellipse on one copy. (`room` has few qualifying windows, all at the left of its floor: say
  what it gives.)
- one sheet of the draft with the entry above written into a copy of it, at intensity 1 over the same three scenes, at
  four moments when a misreading holds (the effect's seed in the draft is its version seed of its place in the list, so
  find the moments for that seed).

It passes the look when a figure reads as a head and shoulders and a spider as legs from a dark thing, at a glance, and
neither looks pasted on: the thing it came from is still there under it. If one of the two does not pass after two
tries, leave it out and say so.

## Tests, sized to what a person would see

In a new `web/tests/peripheral-information-misinterpretation.test.mjs`, seed 7, `every` 9 (so the first misreading
starts at 1.5 seconds, grows to 2.5, holds to 4.3 and is gone at 4.5), over a picture made in the test: a black square
0.2 of the height across on grey 128, its middle at 0.12 of the width across and half the height down, repeated as a
still clip at 24 frames a second.

1. `amount` 0 and intensity 0 give the input, bit for bit, over 6 seconds; at `amount` 0.8 the same frames differ from
   it outside the ellipse.
2. At `amount` 1 and `legs` 0 (a figure), and again at `legs` 1 (a spider): at 3.5 seconds at least 400 pixels of the
   window grown by its own side on each edge differ from the input by more than 8 levels, and none on or inside the
   ellipse differs; at 4.8 seconds the frame equals the input.
3. A pan made in the test that carries the square inward across the ellipse during the hold: within `snap` plus one
   frame of the drawn shape's middle entering the ellipse (read from `seen`), the whole frame equals the input, and it
   stays so to the end of that misreading. [Amended 2026-12-08 after the build: this read "the square's middle". The
   module watches the middle of the shape it drew, which is what a viewer would look at, and the chosen window's
   middle was 6.8 pixels from the square's, so the shape entered two frames after the square and the test failed by
   one frame with the effect right.]
4. Two draws of the same frames and seed are the same; versions 0 and 1 give other starts (by the exported function)
   and other frames.
5. The prototype tests of `web/tests/prototypetools.mjs` pass unchanged: frame 60 of the test video at 2.5 seconds,
   seed 7, draws a misreading (the first starts at 1.5).

The main session counts the flashing on its own clips (`tools/page_clip.mjs`): no test of it here.

## Rules

- Page only: a prototype (HK-02). No Python, no change to `web/effects.json`.
- Files you may change: the new module and test file, `tools/fx61_look.mjs`, `web/effects/index.js`,
  `web/prototypes.json`, `web/tests/seeing.test.mjs` (its list of prototypes and their `index`: add
  `'peripheral-information-misinterpretation': 'https://effectindex.com/effects/peripheral-information-misinterpretation'`),
  and the documents below.
- Add the effect to `web/README.md` (a row of its "Prototypes" table, and the sentence of "Effects that stick to the
  scene" that names the effects keeping their own follow, which then counts five), `docs/EFFECTS.md` (built, guessed,
  nobody has rated it), and a row of `docs/TESTS.md` for the new test file. Leave `docs/PROGRESS.json`, `docs/LOG.md`
  and `docs/PLAN.md` to the main session.
- Stop and say so in the last message on anything this order does not settle.
