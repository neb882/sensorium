# FX-99: an ordinary thing that was not there

> **Status 2026-12-25:** built in three rounds, reviewed and merged into the session branch.
> **2026-12-25, round 2** changed two sizes: the chair is 1.1 m tall with the eyes open and 0.9 m behind closed ones, and the rat is 2.3 times the model's own size.

**Branch:** `fx-99`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours, the first of them step 1.

## Decides

In reports of these hallucinations, objects and animals are told as ordinary and solid, of natural size, and simply there (`docs/research/things-that-are-not-there.md`: 10 accounts of 62 with an animal other than an insect,
8 with an object). The deliriant draft has people, insects and writing, and nothing of this kind. The owner's word is that these hallucinations look and feel like reality, as a dream does, and are not things of a horror film.
So now and then a thing nobody put there stands in the scene, in its light. It is meant to be noticed late, or not at all.

With the eyes open nothing in the page knows where a floor is: a calm place, as `insects` finds it, is as often a wall or a seat, and the hillside has none. So with the eyes open a thing stands near and is cut off by the lower edge of the frame, as the people are. Small things that need a floor come behind closed eyes alone, where the places are our own photographs.

## Files

May touch: new `web/lib/things.js`; `web/lib/people.js`, its store of sheets alone, so that it can hold these too; new `web/scenes/things/`; `web/scenes/SOURCES.md`; new `tools/thing_sheets.mjs` with its line in `tools/README.md`;
`web/effects/apparitions.js`, `web/effects/internal-hallucination.js`, `web/profiles/deliriants-draft.json` (those two effects only); the tests of all of these, new `web/tests/things.test.mjs` and `web/tests/things-before*.mjs`, `web/tests/places.test.mjs` (its list of `web/scenes/`);
`docs/EFFECTS.md`, `docs/page/prototypes.md`, `docs/reports/FX-99.md` and its folder.

May not touch: `web/effects/insects.js`, `web/effects/projections.js`, the other drafts, how any person looks, the order of any list (an effect's seed comes from its place), the table `SHEETS`, which `tools/people_sheets.mjs` writes anew.

## Do

1. **See whether it works, first.** Render the chair, the boots and the rat and set them by hand: the chair as in step 4 in `web/scenes/room.jpg` and `web/scenes/hillside.jpg`, all three on the floor of `web/scenes/dream/corridor.jpg`, `stairs.jpg` and `street.jpg`, in the light of the place as `lib/people.js` lights a person. Look at 1280 by 720.
   If they look pasted on, or like a computer game, say so with the pictures and stop.
2. **The things.** All CC0: read each licence yourself, on the model's page or in the site's own record, and write in `SOURCES.md` the maker, the address and the day you read it.

   | Thing | Height it stands at | Where from |
   |---|---|---|
   | a wooden chair, seen from behind and three quarters from behind | 0.9 m | Poly Haven, `dining_chair_02` |
   | one pair of rubber boots of the two in the file, the maker's word painted out | 0.3 m | Poly Haven, `rubber_boots` |
   | a potted plant | the model's own | Poly Haven, `potted_plant_04` |
   | a rat, sitting still | the model's own | Poly Haven, `street_rat` |
   | a small brown songbird on its feet, the stick it is mounted on cut away | 0.14 m | *Emberiza calandra*, Digital Archive of Natural History, on Sketchfab: `aa7963bd254b41bea5784066f47c0bf6` |

   Poly Haven's files are listed by `https://api.polyhaven.com/files/NAME`. The bird's file is in the Objaverse mirror on Hugging Face (`allenai/objaverse`, folder `glbs/000-033`), its licence in `https://api.sketchfab.com/v3/models/NUMBER`. All answered on 2026-12-25.
   If the bird cannot be freed of its stick cleanly, leave it out. No other thing without asking.
3. **The pictures.** Colour with no light in it, transparency, and the direction each point faces, as the people's sheets have. One frame a file, WebP, each under 90,000 bytes, all under 500,000. The camera at the height of standing eyes and the thing about three metres off, which sets the angle it is seen from and nothing else; the chair also as step 4 needs it.
   - A table `THINGS` in `lib/things.js`, which the store of `lib/people.js` asks for the folder and the cell of a name that is no person's. So the fetching, the letting go, the second try and the return after a loss of the graphics are the people's. Not a second loader. `ready()` of each effect waits for its things as well.
   - Things have a shader of their own: the light of the place as a person's is, no softening at the top, and a soft shadow where they touch the floor.
   - One whose picture has not come is not there, and nothing stands in for it. Coming late, it waits for the next shut (eyes open) or the next change of place (eyes closed): it does not fade in while one looks. A visitor on another draft fetches none.
4. **Eyes open** (`apparitions`). A new parameter `things`, 0 to 1, default 0, `strength: true` and not `steady`, so that the effect runs for it alone (`web/lib/profile.js` skips one whose strengths are all at their default). A thing is still wholly there or not there. At 0 the effect draws what it draws today, to the byte.
   - The chair alone. It stands to one side, its feet at 1.1 of the frame's height from the top. By the people's camera a man of 1.75 m there is `s = (1.1 - line) / CAMERA` frame heights tall (`CAMERA` is 0.975 times `EYES`, `line` the version's eye line), and the chair is `s` times 0.9 / 1.75.
     So 0.35, 0.32 and 0.29 of the height show at eye lines 0.30, 0.36 and 0.42. No shadow, since its feet are not seen.
   - It is drawn before the people, who are nearer, and over the writing and the insects, which are on what is behind it. It is carried by a moving scene as somebody who stands is.
   - It comes and goes at the middle of a full shut and at no other time. Number the stretches by the shuts themselves, counted with `info.shuts`: `info.spell` is 0 both before and after the first blink. `stayOf` and `thereAt` fade with the eyes open when no shut is near, so they are not for this.
   - None before the first shut, on a still picture, or where the profile's blinks do not shut the view. A cut in the clip and the seam of a loop may end one.
   - The share of the stretches that begin at a full shut and have a thing, one that stays for a second stretch counted, is `things` times 0.35 (guessed). What `things` was at the stretch's first frame, drawn or only watched, holds for all of it, so that a slider or a come-up never makes a thing appear before open eyes. At 0 it goes at once and does not come back in that stretch.
   - It is on the other side from a person who stands there during the same stretch, if there is one. Somebody who walks passes before it.
5. **Eyes closed** (`internal-hallucination`). A parameter `things`, 0 to 1, default 0, the share of the stretches that have one, not a strength. Any of the five, one at a time.
   - Give each place its own one or two spots for a thing, with the size a metre has there, chosen by looking at the photographs so that a thing there is wholly in the frame at every view of `viewOf`, and in an upright frame. A place that has no such spot gets none, and an upright frame that would cut a thing gets none. Never in the viewer's own scene.
   - A small table says which thing may stand in which place: where it does not belong, such as a chair in the street, the boots on the stairs, a plant in the car park. Nothing that belongs there, such as a chair in the waiting room.
   - Not in a stretch whose person walks across, and not on a spot that the standing or seated person covers any part of.
   - It comes and goes with the place, and changes as the place does. It is not carried over.
6. **The draft.** `things` 0 up to 0.4 and 1 from 0.8 on with the eyes open, and 0.4 behind closed eyes: guessed, each with its `source` naming the research note.

## What would be wrong

A sticker: brighter, sharper or cleaner than its surroundings, or with no shadow where it touches the floor. A thing that floats, leans or sinks. A thing that appears while one is looking. More than one at once. Anything one would call spooky.

## Done when

- With `things` 0 both effects give the same bytes as before over 40 frames, eyes open and closed, against a copy of the code before (`web/tests/people-before.mjs` shows how).
- Over 100 versions of 60 seconds in the room at 1, the share of the stretches that begin at a full shut and have a thing is 0.35 to within a quarter of it. In a stretch the thing is on every frame or on none, also while `things` rises from 0 to 1. Nothing comes or goes between two frames unless the view is fully shut (`info.shut` at least 0.999) at both.
- Eyes open at 640 by 360 the chair's lowest point is under the lower edge and 0.28 to 0.36 of the height shows, at eye lines 0.30 and 0.42. Where a person and the chair cross, the person shows.
- Behind closed eyes over 100 versions the share is 0.4 to within a quarter of it, counted over the places that have a spot; every thing is wholly in the frame, at 640 by 360 and at 360 by 640; none overlaps the person; none stands where the table forbids it or in the viewer's own scene. The floor just under each thing is darker than without it. The living room, the corridor, the stairs, the street and the car park have a spot, or the report says why not (the kitchen, the waiting room and the shop show hardly any free floor). Every thing the table allows there appears, and at 360 by 640 at least one does.
- The light: the mean level of a thing's own pixels in the room with every level of the picture halved, as `ordinary-people.test.mjs` does, is at most 0.7 of what it is in the room. It is 1 with the light of the place taken out, and the test fails then.
- The same frame, version and second give the same bytes, frames out of order too, where `things` stands still. A picture that never comes leaves the scene without the thing, live and in a saved file, and nothing throws. One that comes while the view is open is not drawn before the next shut or change of place.
- A first visit on any other draft fetches nothing under `scenes/things/`. After a loss of the graphics the first frame has the thing it had.
- `node --test` on `things`, `apparitions`, `people`, `ordinary-people`, `internal-hallucination`, `lost-graphics`, `places`, `prepare` and `ui`, and on every test that reads the draft (`grep -l deliriants-draft tests/*.py web/tests/*.mjs`); the quick Python tests in `CLAUDE.md`, "Checks". CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`. Commit under `docs/reports/FX-99/`, each a JPEG under 400,000 bytes: the five things on one sheet; the chair in the room and on the hillside, whole frame; six closed-eye places with a thing, nothing marked; two frames at full size.
Give the bytes, the milliseconds a frame before and after at 640 by 360, and the count of `uv run sensorium flash FOLDER --fps 24` over 20 seconds. Say which thing you would drop and why.
