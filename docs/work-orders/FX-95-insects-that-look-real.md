# FX-95: spiders and insects that look real

> **Status 2026-12-24:** written; to be read against the code before it is sent.

**Branch:** `fx-95`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours. Stop and report when the look is reached or the time is out.

## Decides

At half intensity a still of the deliriant draft shows almost nothing but writing, and what the draft adds beside people is a flat grey spider with stroke legs and a dark oval. The owner's word is that these hallucinations
"look and feel like reality". `docs/research/things-that-are-not-there.md` says what the evidence is: spiders and insects are among the commonest, some clear and solid, some a shadow that turns into one.
A trial (`docs/research/deliriant/insects-try/`: open `room.jpg`, `crops.jpg` and `run.jpg` first) drew a house spider, a ground beetle and a cockroach that pass for real in the room. This order makes an effect of it.

## Files

May touch: new `web/effects/insects.js`, `web/effects/index.js`, `web/prototypes.json`, `web/profiles/deliriants-draft.json` (entry 6 and the two strengths of step 6 only, and `about` where it speaks of the insect and the spider), new `web/tests/insects.test.mjs`,
`web/tests/draft-deliriants.test.mjs` and `web/tests/seeing.test.mjs` (their lists), `docs/EFFECTS.md`, `docs/page/prototypes.md`, `README.md` (the count of prototypes), `docs/reports/FX-95.md` and its folder.

May not touch: `web/effects/apparitions.js` (FX-93 is changing it) beyond importing from it, `web/effects/swarm.js`, `web/lib/`, the other drafts, the order of the draft's list (an effect's seed comes from its place).

## Do

1. **The effect.** `insects`, a page prototype, `index_entry` as the other prototypes without an entry have it. Take the trial's bodies, legs, gait, light, shadow, sheen, softness and smear as they are: they were tuned by looking, and its first lines and the figures in its code say what each is.
   What the trial set by hand for each photograph is worked out from the picture or fixed, and the report says which. The parameters are `amount` (0 to 1, how many and how solid; 0 is the input exactly) and `size` (parts of the frame's shorter side, for the middle one; default 0.07). Add others only if the draft needs them.
2. **Where.** Only on a calm surface that shows it: the trial measured the spread of brightness in a 48-pixel patch at about 1 of 255 on a wall and 16 on the hillside's ground, where nothing could be found again. Never on a sky (`swarm.js` has a test of one). The whole of a run stays on calm ground,
   so that nothing walks over a chair's leg or a curtain's edge. Where there is no such place, nothing is drawn. A dim room must still have places: judge light against the picture's own, and not by a fixed level alone.
   A surface's lean is guessed from where it is: near upright high in the frame, near flat low in it. It keeps to its place as the camera moves, turns and nears (`info.moved`, `carry`), as the things of `apparitions` do.
3. **When.** Events come from the hash and the clock alone, so a clip can be sought. At most one at a time at 0.4, three at 1. A stay lasts 6 to 20 seconds, still for most of it, with the trial's quick runs between. Sizes from 0.6 to 1.4 times `size`, and one in twelve twice as large.
   Of the kinds, half are spiders, a quarter beetles and a quarter cockroaches, and the same kind never three times in a row.
4. **Coming and going.** It begins as a small soft dark mark on the wall that nobody would look at twice, and over about a second the mark turns out to have legs. It goes in one of three ways: it stops and is a mark again, which fades; it runs, and is gone at the end of the run; or, where the profile's blinks
   shut the view (`shutOf`, which comes with FX-91; skip this one if FX-91 is not in the session branch when you get here), it is not there when the eyes open.
5. **Cost.** Nothing on screen: no pass at all. Otherwise one pass for all of them, and work only near each. The trial took 63 to 434 milliseconds an insect in software at 1280 by 720. Aim at under 60 a frame at 640 by 360 with two on screen, and report what you reach. A phone is the usual device.
6. **The draft.** `insects` takes the place of `swarm` in the list, whose strength there is 0, so that no other effect's seed moves. `amount` begins at 0.25, is about 0.5 at 0.5 and 1 at 1, so that at 0.5 one is on screen about half the time and at 1 nearly always one or more. The strengths `insects` and `spiders`
   of `apparitions` go to 0, in the open list and, where they are still there, the closed one. Each changed figure is guessed, each with its `source`, naming the research note.

## What would be wrong

A drawing pasted on a photograph. A black dot. A spider that hangs in the air, crosses a curtain's edge or stands on a sky. Feet that slide. Something always scuttling: a real one mostly sits. Several of a size, or in a row.

## Done when

- `room.jpg` of the trial is matched: the same spider, beetle and cockroach on `web/scenes/room.jpg` look as they do there, side by side, to you.
- Over ten versions and 60 seconds each of the draft on the room: nobody at 0.2, never more than one at 0.4 or three at 1, one on screen at 0.5 for 35 to 65 percent of the time and at 1 for at least 80. At least 80 percent of a stay is spent still.
- On the hillside nothing is drawn on the sky or among the twigs: a test takes every place chosen over ten versions and measures its patch, and fails with the rule taken out. The whole path is measured, not its start alone.
- A test holds that a planted foot stays where it is on the surface, in the still and in a panning picture.
- `amount` 0 and intensity 0 give the input to the byte. The same frame, version and second give the same bytes, frames out of order too. Nothing pops: no block of 16 pixels changes more in one frame at a coming or a going than in a run.
- Upright pictures: an insect is no larger on a phone held upright than on the same scene cut wide.
- `node --test` on `insects`, `apparitions`, `draft-deliriants`, `prototype`, `prepare`, `seeing` and `ui` in `web/tests/`, and the quick Python tests in `CLAUDE.md`, "Checks". CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`. Commit under `docs/reports/FX-95/`, each a JPEG under 400,000 bytes: the draft on the room at 0.35, 0.5, 0.7 and 1, old and new beside each other; twelve frames of a mark that becomes a spider and runs; one frame at full size; the hillside at 1.
Give the milliseconds a frame before and after at 640 by 360, and the count of `uv run sensorium flash FOLDER --fps 24` over 20 seconds. Say what still looks wrong to you.
