# FX-109: deliriants, what a blink changes keeps its shape, and a page on a wall is paper

> **Status 2026-12-26:** done and merged at 8815f49 with a small mend from the second review: after a stall with the eyes open no page comes or goes, a paused picture keeps its page while the slider goes down and up, and a session begun on the way up hangs none before the first blink.

**Branch:** `fx-109`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** five hours. Commit after each step.

## Decides

The owner's word of 2026-12-24 is that these hallucinations "look and feel like reality": a waking dream, ordinary and disorienting. FX-105 made the people whole and the place clear. Two faults are now the plainest in the draft with the eyes open.

| # | What a visitor sees today | After this order |
|---|---|---|
| 1 | After a blink a tree has a loop in it, a slope is drawn out into stripes, a curtain melts | A thing has moved, hangs crooked or is a little wider, and is still made of what it was made of |
| 2 | A page is a pale sheet of light one sees the wall through, half the frame tall, with pink cloud or white marks that scroll. In the page's own room the marks run over the armchair, the blind and its tassel | A page is a sheet of paper on a bare piece of wall, lit as the wall is, with its shadow. Each time one looks again it says something else |

Everything named here is guessed, and nobody has rated it.

### Why so

- **1.** `web/effects/object-alteration.js` moves, turns and stretches a square of the scene. The change runs out in a ring round it, from one half-side to `ZONE` (1.6) half-sides. At the draft's values the square's rim is carried by up to about 0.1 of the height, and the ring is 0.05 to 0.09 wide. So the picture folds over in the ring.
- **2.** The dream behind closed eyes already has such a page (FX-91): `pages.jpg` in `docs/work-orders/FX-109/` has three frames of today's draft with the eyes open above, and three of the dream below. No account in `docs/research/things-that-are-not-there.md` calls a thing see-through. The look of today's page was built to a reference video (FX-41); the owner's later word outranks it here. Writing that is different at each look is the same idea as the things that change at a blink, and the same moment.

## Files

May touch: `web/effects/object-alteration.js`, `web/effects/projections.js`, `web/effects/internal-hallucination.js` (only to share its paper: no pixel of it may move), a new file in `web/lib/` for what the two share, those two entries of `web/profiles/deliriants-draft.json`, `web/first.js` (its list, by `node tools/first_visit.mjs --modules`), the tests of these (`object-alteration`, `moved-and-misread`, `projections`, `internal-hallucination`, `draft-deliriants`, `stick-turn` with `projections-before.mjs`), new test files, `tools/ci_seconds.json`, `web/prototypes.json`, `web/README.md` (it lists every file of `web/lib/`), `docs/page/prototypes.md`, `docs/EFFECTS.md`, `docs/PROFILES.md` where a table there must follow, `docs/reports/FX-109.md` and its folder.

May not touch: any other effect or draft, any other file of `web/lib/`, `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`.

## Steps

### 1. What changed keeps its shape

1. `docs/work-orders/FX-109/trial.diff` has the idea and was looked at: a wider ring (`ZONE` 3), and the tilt, stretch and shift of a thing scaled down together where they would carry its rim further than a third of the ring's width. The largest shift that keeps the picture between half and 1.6 times its size is `(ZONE - 1) * side / 6` of the height: 0.10 for a side of 0.3, where 1.6 gives 0.03.
2. Larger things are easier to find, and the draft picks sides near the small end today: the trial raises `smallest` to 0.24 and has two things at a blink. `changed.jpg` beside it has the hillside today, the hillside with the trial (versions 2, 5 and 6) and the room with the trial, at 1, second 15, played from the start. No loop, stripe or melt is left. The room's curtain leans and bulges and is still a curtain. The hillside is changed more than one notices: go as far as the bar allows.
3. Zones may still not meet, so fewer things change at a blink: one or two where today has three. That goes back on "up to three things a blink" of DR-18, on purpose: two that are seen and look real are better. Say so in the entry's `source`. An upright picture may have one.
4. The limit belongs in the effect, so that no profile can fold a picture.
5. `moved, measured` in `moved-and-misread.test.mjs` fails with the trial (9.4 levels of 10), because it takes its mean over the whole zone, which is now larger. Measure over the thing's own square instead, and give it a bar from today's module measured the same way.

### 2. A page on a wall is paper

1. A new parameter of `projections` (`paper`, 0 to 1, default 0) draws each page as the dream draws its own: a sheet with an edge, lit by the wall round it, its shadow on the wall, dark marks. At 0 every pixel of the effect is as it is today. The draft takes 1.
2. With `paper`, a page is 0.2 to 0.34 of the height tall and about three quarters as wide, and it is solid: a level under 1 makes fewer pages, never a fainter one: `panels` rounded is how many. It comes at a fully shut blink or is there from the first frame, and goes at a blink, or at once when `panels` falls to 0. A page that the camera has carried off the frame is placed again at the next fully shut frame. No scroll, no cross-fade, no cloud plate, no paper pale on dark.
3. What it says is new after each blink and holds still between two. `info.spell` alone is not enough: it is 0 both before and after the first blink. Take new content at each fully shut frame that has not been taken yet, as `object-alteration` takes its patches, so that a jump of the slider and a saved video show the same. A still picture has no blinks and keeps the first content. Of the kinds of today keep the writing and the grid of days; leave the boxes with lines out.
4. Where. A page goes on a bare piece of wall that holds the whole of it with a margin of a cell, no seam across it, nothing in front of it. The rules `placeItem` has are not enough: at this size they put it on the armchair or over the tassel in seven of the room's first eight versions, because they go by a place's mean roughness. The bar is on the roughest cell of the place, and it is applied while searching, not to the place found: at about 0.16 a stand-in found bare wall in 32 of 32 versions of the room and the stairs and in 30 or more of the waiting room and the living room (`places.jpg`; in it the sky and the kitchen's window are still taken for walls). A sky is as even as a wall: keep pages off it with what FX-106 found (`SKY` in `web/effects/surface-relief.js`: how light a thing is against the ground, and how blue). Where there is no bare wall, there is no page: with `paper` the way of FX-71 (marks alone, where there is no wall) and the tries at 0.5 of the height are not used. One page is enough, two are allowed.
5. It follows a moving camera as today's does (FX-45, FX-75), and it leans with its wall.
6. Look at two things: a person of `apparitions` stands in front of a page, and a page that covers a thing step 1 has changed does not look wrong. `projections` is drawn after `object-alteration`, so a page is never carried by it.
7. Tests of `projections.test.mjs` that read the draft's values and judge today's look set `paper` 0 and keep their meaning (on open ground, over seams, writing stands on a wall, the forest). New tests hold `paper` 1.

## Checks

| # | Check | Bar |
|---|---|---|
| 1 | The map of step 1, not frames: an exported copy in JavaScript of what the shader reads (with one test that the two agree), over versions 0 to 31, six blinks each, at 0.5 and 1, for the hillside, the room, the moss path, `web/scenes/dream/street.jpg` and a 540 by 960 piece of the room. The smallest and the largest stretch of the map in any direction (the singular values of its Jacobian) and its determinant, before the mirror at the frame's edge | 0.5 to 1.6, and above 0 everywhere |
| 2 | On the same: how far what stands at the middle of a changed thing is carried, at 1 | at least 0.03 of the height, or a turn of at least 6 degrees, in nine things of ten |
| 3 | Through `object-alteration`, `projections` and `blinks` alone, on a still scene: the open frames between two blinks | the same to the byte; and inside the page the open frames differ across every blink, the first one too, with a page on show |
| 4 | Where pages go, versions 0 to 31, on the room, and on the waiting room, living room and stairs of `web/scenes/dream/`; on the moss path, the street and the hillside; on frames that are mostly sky or road, where FX-105 leaves pages today (the upper half of the hillside and of the street, the lower half of the street); and in `play:room` at 0.8, versions 8 and 12, second 22.5, where a page lies on the armchair | on the first four each page wholly on bare wall, by rectangles of bare wall written into the test by hand, and a page in at least 24 versions of each; none on the moss path, the street, the hillside, the sky and the road, and none on the armchair. Report the kitchen (it has no bare wall of this size), the corridor, the car park and the dim room, where 7 of 32 still went on the armchair |
| 5 | The mean level (sRGB, 0 to 1) of the whole sheet, marks included, against the same of a ring of the picture just outside it, on those four and on a dim room (0.12 of its light) | 1.0 to 1.5 times; no level above 0.9 |
| 6 | `paper` 0 with today's values; the dream behind closed eyes; intensity 0 | today's bytes; today's bytes; the input |
| 7 | The time of a frame, version 6 at 1 in the room, middle of alternated runs | report it; over 1.1 times today's wants a reason |
| 8 | Flashes in a second, `play:hillside` and `play:room`, versions 0 and 1, 6 seconds | there is no limit to meet: count it and write it down |

If 1 and 2 cannot both be met, 1 goes first. Say so and give the figures.

Break each new test once to see it fail: `ZONE` back at 1.6 with the limit taken out (check 1); the limit at a quarter, on a light profile with squares of 0.16 and the draft's `tilt`, `stretch`, `shift` and `least` (check 2); the content drawn from the second, and then from `info.spell` alone (check 3); the bar put back on the mean, and then the rule for a sky taken out (check 4); the paper's light a constant (check 5).

Tests use a light profile of their own and pass on a machine six times slower (`docs/page/tests.md`). `docs/work-orders/DR-19/look.mjs` draws the course; never with `--fresh 1` for step 1, which skips the blinks and so changes nothing.

## Look at

At full size, at 0.7 and 1: versions 0 to 7 at seconds 8, 16 and 22 on the hillside, in the room, the waiting room and the living room, and four of them on the moss path, the street and an upright picture. In the report: one sheet of eight pairs before and after a blink, the same frame of the scene on both sides, so that one can look for what changed; one sheet of pages, today and after; the worst three frames that are left, named.

## Left alone

The chair, the people, the insects, the light, where the dream hangs its page. What `twitches`, `drifting` and `long-shadows` do to edges.

## Round 2 (2026-12-26, after the review of e00cb5b)

**Budget:** two hours. Merge the session branch into `fx-109` first: ketamine's FX-110 is on it. The same files as above, and `web/tests/changed-things.test.mjs` and `web/tests/paper.test.mjs`.

`docs/work-orders/FX-109/round-2.diff` has the reviewer's mends for 1, 4 (its first half), 5, 6 and 7. It applies to e00cb5b, and `paper.test.mjs` passed with it. Take it as a start and read it before you keep it.

| # | What a visitor sees at e00cb5b | After this round |
|---|---|---|
| 1 | A clip cuts from a room to a hillside, and the page hangs on in the open sky for 13 to 22 seconds | At a cut a page is let go in that frame, and hung on the new picture's wall if it has a bare one |
| 2 | On the default course a page goes in one frame, in full view, on nearly every way down. Of a ten-second way up at 0.7, 12 versions of 32 never have a page, and 25 at 0.6 | Every version has a page at every level of the slider from 0.55 up, and no page goes in one frame in the open but at a cut |
| 3 | The wider ring reads past the picture's edge: a strip deeper than 0.02 of the height is mirrored at 82 to 98 blinks of 192 on wide pictures, where it was 1 to 31. In the upright room the luggage stand has an X at the edge | The strip is rare again |
| 4 | "Save picture" of a paused photo writes another text on the page than the screen shows. So does every new session: a change of the drawing's size, a seek, graphics lost and back | The same text. And the same place, as far as the drawing's size allows |
| 5 | A page on the chest of a plain shirt, on a large smooth oval of one tone, and in the blue sky over snow | None there |
| 6 | Pause as the lids close: a page pops up in the paused picture | It does not |
| 7 | With the blinks off and no bare wall the graphics card is read back at every frame | At most once a second |

How:

- **2.** The draft's `panels` becomes `[[0, 0], [0.15, 0], [0.35, 0.5], [0.6, 1], [1, 1.5]]`. A page is hung only where `panels` rounds to one or more. One that hangs stays until the next fully shut frame, where the count is taken again. While `panels` is under 0.5 a page that still hangs thins out with it, shadow and marks too, by `panels / 0.5`. So on the way down it goes at a blink if one comes, and otherwise thins out over the levels from 0.35 to 0.15. That goes back on "never a fainter one" and "at once when `panels` falls to 0" of step 2, on purpose, for the way down only: at a level that stays, a page is solid or is not there. The first frame of a session, and a frame after a jump, hang by the same rule. Say so in the entry's `source`. Worked out on the blinks' own schedule, 32 versions over 30 seconds, for the quick and the slow way up at 0.55, 0.6, 0.7, 0.85 and 1: every version has a page, and it thins out over 1.3 to 2.5 seconds, by at most 0.03 of its strength a frame at 24 frames a second. Nobody has drawn it: look at it, and say so if it looks wrong.
- **3.** In `freshOf`: where a thing's middle is within two of its half-sides of an edge of the picture, the part of its shift that points toward that edge is turned away from it. The reviewer worked it out and drew nothing: the counts fall to between 17 and 62 of 192. Look at the frames. Where a tilt alone still mirrors a strip deeper than 0.04, make the tilt smaller, but keep check 2.
- **4.** The text goes by the number of blinks so far, as the diff has it. The place moves because the cells follow the drawing's size: 10 to 19 of 32 versions between 640 and 480 wide, 0 to 9 between 1280 and 960. Try finding the wall on a copy of the picture with a set number of lines, whatever the drawing's size. If that has not worked within half an hour, leave it and give the figures.
- **5.** A bare surface has to touch the top or a side of the picture, and `BLUE_LIGHT` becomes 0.6. The upright and the square room lose the page on the blind: that is wanted. An even grey sky over dark ground stays as it is.
- **The words.** `projections`' `summary` and the note on `panels` are shown under Tune, and still tell of pages that scroll and glow. Say what `paper` does.
- **The report.** Its line "the likely cause, not traced" is wrong: the first blink comes near second 6, while the level is still under 0.5, and the next after the top. Put that right.

Tests, each broken once to see it fail:

1. A cut lets a page go in the same frame (1).
2. Over a course of ten seconds up and ten down at 0.6, 0.7 and 1, versions 0 to 31, by the blinks' own schedule and without drawing: every version has a page; none goes in the open at `panels` 0.5 or more. And one drawn case where a page thins out (2).
3. The depth of the mirrored strip over 192 blinks on the hillside and the upright room: at most 45 deeper than 0.02 on the first and 70 on the second, and none deeper than 0.06 (3). If that cannot be met together with check 2, give the figures and set the bar at what you reach.
4. A second session begun at the same second says the same (4).
5. A smooth oval and a shirt, both drawn by the test, and a blue sky over snow have no page. The four rooms keep theirs in 24 versions or more (5).
6. A paused redraw as the lids close hangs nothing (6). A redraw takes no blink.
7. No more than one read of the card in a second with the blinks off (7).
8. What no test noticed when the reviewer broke it: the rule for uneven light, the one for too light a place, where a page's foot may be, two pages that overlap, a page that turns with the camera, "comes and goes at once with no blinks", that both the writing and the grid of days occur, zones that meet in `object-alteration`, and its second thing never drawn.

Checks 1 to 6 of the table above hold as before: measure 1, 2, 4 and 6 again.

Look at, at full size: the way down at 0.7 and 1 in the room and the waiting room, versions 0 to 3, twelve frames a second over the last ten seconds, for how a page leaves; the edge cases of 3 on the room, the street and the upright room, before and after; a cut from the room to the hillside and to the waiting room. In the report: one sheet of a page leaving, and one of the edges.
