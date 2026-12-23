# FX-90: people who are not there

> **Status 2026-12-24:** written, not yet read against the code.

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
the viewer is, and needs no floor.

## Files

May touch: `web/effects/apparitions.js`, `web/profiles/deliriants-draft.json`, `web/effects.json` (by its tool only, if it lists page
effects), `web/prototypes.json` if the effect's words change there, `web/tests/apparitions.test.mjs`,
`web/tests/draft-deliriants.test.mjs`, a new `web/tests/people.test.mjs`, `docs/EFFECTS.md`, `docs/PROFILES.md` if it counts parameters,
`docs/page/prototypes.md`, `docs/reports/FX-90.md` and pictures beside it.

May not touch: any other effect, any other profile, the renderer.

## Do

**Part 1: a person who stands.** A new parameter `people` (0 to 1, default 0, a strength): the share of standing figures that are
people as below, chosen by a number of the event's own from the hash. With `people` 0 every frame is the same bytes as today.

1. **The shape.** A clothed person, in one of five builds that the event's numbers choose: a long coat with a brimmed hat; a long coat
   with a hood; a coat and a bare head with the collar up; a dress or robe to the ground with long hair; a broad man's shape in
   a jacket. Cloth and not limbs: the coat falls from the shoulders in one mass, wider at the hem, with a slit and a fold or two, the
   arms are in sleeves against it or in pockets, and there is no lit gap between arm and body. Shoulders slope, the head sits
   forward of them on a short neck, one shoulder is lower. Some stand a quarter turned. No face, and nobody's likeness.
2. **Solid, with a little in it.** 0.85 to 0.95 of the light under it is taken. Inside, folds, a lapel or the hat's brim are just told
   from the rest (a few levels, no more), so that it is a body and not a hole. The edge is as soft as the room (`blur`). The rim stays
   as it is, held to the ground's light.
3. **Near, and cut off.** Its whole height is 0.9 to 1.5 of the frame's, its head's top is at 0.12 to 0.4 of the way down, and the rest
   goes out of the frame below. Between 0.55 and 0.85 of the frame's height is on show. One in four stands farther off: 0.35 to 0.5 of
   the height, whole, with its feet in the lowest quarter and only where the ground under its feet is plain in the coarse light.
   Where no such ground is found it stands near.
4. **Where it shows.** Its head and shoulders stand before the lightest upright patch it can find (a window, a doorway, a lit
   wall, sky between trees), with darker things allowed below. Not over the middle tenth of the frame's width more than one time in
   three. Two people are not in the same third at once. In a scene with nothing light enough, it stands at a side, large and close.
5. **How it comes.** Out of haze over 2 to 4 seconds: first a soft darkening of about its size, then an outline that sharpens, then
   the whole. It stays 4 to 9 seconds and goes back into the haze in 1.5 to 3. It breathes and shifts its weight (`stir`), and
   once in its stay may turn its head toward the viewer, slowly.
6. **Eyes, sometimes.** One in four, once it has stood for a second, has two faint points of dull red light where the eyes would be,
   0.004 of the height across and 0.03 apart for a near one. They come up over a second, hold, and go out before the rest does. They
   do not blink fast or flash.

**Part 2: a person who walks.** `cross` makes some of the people walk across, as it does the figures of today.

7. Seen from the side, near and cut off by the lower edge, in the same clothes: the coat swings, the legs show at its hem where they
   are on show, the hat or hood stays level with a slight bob. Gait, planted feet and the arms' swing are built (`strider`,
   `strideOf`, FX-53 and FX-54): use them.
8. It comes in at one edge of the frame and leaves at the other, or stops halfway, stands for one to two seconds and turns to the
   viewer, and goes on. It crosses the width in 4 to 7 seconds.
9. At intensity 1 a visit sees one early: in at least eight versions of ten, a person crosses in the first 15 seconds.

**The draft.** `people` comes in with `figures` at 0.5 and reaches 1 at 1; `cross` rises so that about two people in five walk. The
insects, spiders and writing stay as they are. If the frame is too full with a near person in it, hold back other figures and not the
person. The new parts and their figures are guessed, but for those named in "Decides" as described.

## Measure

Over 24 seconds of the bedroom clip and of the hillside clip at intensity 1 in three versions: the share of half-second samples
with a person in them, each one's height on show and solidity, how many walk, and the flash count of each clip. The bedroom clip and the
hillside clip are <https://archive.org/details/nps-video-eise-red-guest-room> and <https://archive.org/details/postfire15years>
(`web/scenes/SOURCES.md` has their licences); if they cannot be fetched, use `web/scenes/room.jpg` and `web/scenes/hillside.jpg` with a
slow slide, and say so. `node tools/page_clip.mjs` draws a clip.

## Done when

- `node --test web/tests/people.test.mjs` holds, each failing when its code is broken: `people` 0 is today's bytes; a person is on show
  over at least 0.5 of the height; it takes at least 0.8 of the light at its chest; no lit gap between arm and body; on a drawn room
  with one bright window the head and shoulders are before the window; the arrival takes at least 2 seconds with no step; a walker's
  middle goes from one side of the frame to the other within 8 seconds; a sought frame equals the played one; the same seed
  gives the same picture twice and two seeds do not.
- A sheet with one frame each half second for 24 seconds, for each of the two clips at 1, looked at in full size. In it people are seen
  at once and are taken for people in clothes. None hangs in the sky or stands on furniture with its feet on show. If you doubt a
  frame, it fails.
- `node --test web/tests/apparitions.test.mjs`, every test that reads the deliriant draft (`grep -l deliriants-draft web/tests/*.mjs
  tests/*.py`), the quick Python tests of `CLAUDE.md`, and the branch's CI run pass.

## Report

`docs/reports/FX-90.md`: the table of "Measure", the two sheets as JPEGs under 400,000 bytes each (drawn figures over the two free scenes),
what is described and what is guessed, and what still looks wrong to you, with the second and version of each.
