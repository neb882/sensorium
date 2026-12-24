# FX-90: people who are not there

> **Status 2026-12-24:** built and merged into the session branch. So is its second round; a third, on a camera that goes close, is with the builder. What it measured is in `docs/reports/`.

**Branch:** `fx-90`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** eight
hours over two parts. Stop after part 1, push, and go on to part 2 only if its checks pass.

## Decides

Dark human shapes are the one thing that all five sources of the deliriant references share (`docs/REFERENCES.md`, "What a second
model saw in video 5"): twenty appearances, some in a hat, 0.55 to 0.85 of the height tall, 75 to 95 percent solid, in a doorway
or in fog, out of haze over 2 to 4 seconds, and with red points for eyes in three of the five. All of that is described by a second
model, by eye.

The deliriant draft's standing figures (`apparitions`) are 0.26 to 0.55 tall, 50 to 80 percent solid, and are made of a ball, two
sticks and a taper. Looked at on 2026-12-23 over 24 seconds of a bedroom and of a hillside, they read as shop mannequins one can see
through: one on a luggage rack, one on the bed, one on a picture frame, one in the sky. The owner has asked that the figures move and
walk.

Two things stand and are not to be tried again. Nothing in the page knows how deep a room is, so walkers cross furniture (the log of
2026-12-07, 05:07). A horizon guessed from the profile and a depth model are both turned down (FX-59, `docs/PROGRESS.json`). So
this order does not look for a floor. A person who is near is cut off by the lower edge of the frame, as someone in the room with
the viewer is, and needs no floor. A person who walks may still pass in front of a bed: that is taken as it is.

## Files

May touch: `web/effects/apparitions.js` (its export `coarseLightOf` stays, five effects use it), `web/profiles/deliriants-draft.json`,
`web/tests/apparitions.test.mjs`, `web/tests/draft-deliriants.test.mjs` (its list `STRENGTHS`), a new `web/tests/people.test.mjs`, a new
`web/tests/apparitions-before.mjs` (a copy of the module as it is now, to compare bytes with), `docs/EFFECTS.md`, `docs/PROFILES.md` if it
counts parameters, `docs/page/prototypes.md`, `docs/page/tests.md`, `docs/reports/FX-90.md` and pictures beside it.

May not touch: any other effect, any other profile, the renderer. The page is the only place that draws `apparitions`, so
`web/effects.json` does not change.

## Do

**Part 1: a person who stands.** A new parameter `people` (0 to 1, default 0, a strength).

1. **A schedule of their own.** `STREAMS`, `eventOf` and the schedule of today do not change, so nothing else on screen comes or goes at
   another time. People have a second schedule of two streams, with every time from the hash alone (in 2 to 4 seconds, held 4 to 9, out 1.5
   to 3, and a gap of 1 to 5) and no parameter in it, so it is never laid again. At most two are on, outside the count of
   `capOf(busy)`. The first event of one stream starts between 1 and 6 seconds. New hash fields start at 400.
2. **How `people` comes in.** A person is drawn at the share that `weightOf(people, p)` gives. A standing or crossing figure of today is drawn at its share
   times `1 - weightOf(people, q)`, `q` a new number of its own. At 0 that factor is exactly 1 and every frame is the same bytes
   as today. At 1 only people stand. The small walkers, the spiders and the insects are not touched.
3. **The shape.** A clothed person, in one of five builds that the event's numbers choose: a long coat with a brimmed hat; a long coat
   with a hood; a coat and a bare head with the collar up; a dress or robe to the ground with long hair; a broad man's shape in
   a jacket. Cloth and not limbs: the coat falls from the shoulders in one mass, wider at the hem, with a slit and a fold or two, the
   arms are in sleeves against it or in pockets, and there is no lit gap between arm and body. Shoulders slope, the head sits
   forward of them on a short neck, one shoulder is lower. Some stand a quarter turned. No face, and nobody's likeness.
4. **Solid, with a little in it.** At its whole share it takes 0.85 to 0.95 of the light under it. Inside, folds, a lapel or the hat's
   brim are just told from the rest (a few levels, no more), so that it is a body and not a hole. It is a branch of its own in the
   shader: none of the figure's fading toward the floor, none of its factor of 0.82, and an edge as soft as `blur` and not as a part of its size.
   The rim stays as it is, held to the ground's light.
5. **Near, and cut off.** Every person is near. Its head's top is at 0.12 to 0.4 of the way down the frame, so 0.60 to 0.88 of the
   frame's height is on show, and the rest of it goes out below (its whole height is 0.9 to 1.5 of the frame's). No person stands
   farther off with its feet on show. Its shoulders are at most 0.4 of the frame's width, and in a frame narrower than it is tall only
   one is on. It is carried with the scene as other things are, but its lower end is never drawn above the frame's lower edge.
6. **Where it stands.** By its own hash, the coarse light and the people already in this schedule, and never by the other things
   drawn. Its middle is the middle of the upright window of 0.2 by 0.4 of the frame's height, at the level of its head and shoulders,
   that has the highest mean of the coarse light. That counts as light if it is at least 1.3 times the frame's mean. The second person
   takes the lightest such window in another third of the frame. Where there is none it stands at a side, its middle 0.2 to 0.3
   of the width from the edge (nearer than that, `dark-edge` leaves black on black). A standing person's middle falls in the middle tenth of the width
   only where its number is under a third. `against` and `dark` do not apply to people. The other things keep clear of a
   person's box (a quarter of its height wide) and not of a circle.
7. **How it comes.** Out of haze over its 2 to 4 seconds: first a soft darkening of about its size, then an outline that sharpens, then
   the whole. It goes back into the haze the same way. People do not use `movesOf`: `stir` scales a slow breath and a shift of
   weight of at most 0.01 of its height. Once in its stay it may turn its head toward the viewer, over a second or more.
8. **Eyes, sometimes.** One in four, once it is whole and has stood a second, has two faint points of dull red light where the eyes would be,
   0.004 of the frame's height across and 0.03 apart. They come up over a second, hold, and go out before the rest does. They are
   added light, drawn in the person's own pass after its dark share, and people are drawn after the other things so that nothing lies over
   them. They do not blink fast or flash.
9. **A still picture** (`STILL_AT`) shows a person who has wholly arrived wherever `people` is 1.

**Part 2: a person who walks.** `cross` is the share of people who walk across, kept from the first frame an event is drawn. Part 1
draws every person standing.

10. Seen from the side, near and cut off by the lower edge, in the same clothes: the coat swings, the legs show at its hem where they
    are on show, the hat or hood stays level with a slight bob. Gait and the arms' swing are built (`strider`, `strideOf`): use them.
11. It runs from just outside one edge of the frame to just outside the other, at a speed taken from the frame's width, not from
    its own height, and is whole from the edge on (its share rises over 0.4 seconds while it is still outside). It takes 5 to 8 seconds
    in all. Some stop once on the way for one to two seconds and turn to the viewer, the side's shape and the front's crossing over
    in half a second, and then go on. The walk and its stop fit inside the event's own time, so that the schedule does not change.
12. The first event of the stream that starts between 1 and 6 seconds walks wherever `cross` is above 0, so that a visit sees one early.

**The draft.** `people` comes in with `figures` at 0.5 and reaches 1 at 1. `cross` rises to 0.4 at 1. The insects, spiders and writing stay
as they are. The draft's `closed` list, which has figures of its own, is left for a later order. The new figures are guessed, but
for those named in "Decides" as described.

## Measure

Over 24 seconds of the bedroom clip and of the hillside clip at intensity 1 in three versions, with the half-second samples where the
blink is more than half shut left out: the share of samples with a person in them, each one's height on show and solidity, how many
walk, and the flash count of each clip. The clips are <https://archive.org/details/nps-video-eise-red-guest-room> and
<https://archive.org/details/postfire15years> (`web/scenes/SOURCES.md` has their licences). If they cannot be fetched, use
`web/scenes/room.jpg` and `web/scenes/hillside.jpg` with a slow slide, and say so. `node tools/page_clip.mjs --version N` draws a clip.

## Done when

- `node --test web/tests/people.test.mjs` holds, each failing when its code is broken. For part 1: `people` 0 is the bytes of
  `apparitions-before.mjs`, over a clip and a still; what the other kinds draw, and when, is the same at `people` 0, 0.5 and 1; a person is on show over at least 0.55
  of the height; it takes at least 0.8 of the light at its chest; there is no lit gap between arm and body; on a drawn room with one
  bright window the head and shoulders are before the window; the arrival takes at least 2 seconds with no share growing by more than
  0.15 a frame; its lower end stays below the frame when the camera tilts down by a tenth of the height; each of the five builds
  differs from the others; the eyes are on one in four of 400 events; on a still picture a sought frame equals the played one for people. For part 2: a walker's
  middle goes from one side of the frame to the other within 9 seconds; in at least eight of versions 0 to 9 of the draft at 1 a person walks
  in the first 15 seconds.
- The same seed gives the same picture twice and two seeds do not.
- A sheet with one frame each half second for 24 seconds, for each of the two clips at 1, looked at in full size. In it people are seen
  at once and are taken for people in clothes, and none hangs in the sky. If you doubt a frame, it fails.
- `node --test web/tests/apparitions.test.mjs`, every test that reads the deliriant draft (`grep -l deliriants-draft web/tests/*.mjs
  tests/*.py`), the quick Python tests of `CLAUDE.md`, and the branch's CI run pass.

## Report

`docs/reports/FX-90.md`: the table of "Measure", the two sheets as JPEGs under 400,000 bytes each (drawn figures over the two free scenes),
what is described and what is guessed, and what still looks wrong to you, with the second and version of each.
