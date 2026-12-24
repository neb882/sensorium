# FX-91: what is behind closed eyes on the deliriants

> **Status 2026-12-24:** written, not started.

**Branch:** `fx-91`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** six
hours over two parts. Push after part 1 with its sheets, and go on to part 2.

## Decides

At 1 the deliriant draft has its eyes shut for about 6 seconds of every 20. What is drawn then is a chalk outline of a head beside a
gridded page, on brown fog, with a small see-through figure at the side. The head is the same drawing in every version, and it keeps its
place from one spell to the next. It reads as a doodle. A clip also starts with its eyes shut, so that this is the picture a saved video
shows before it is played. The owner asked on 2026-12-24 whether anybody was working on it, with that picture.

The references hold much more (`docs/REFERENCES.md`, "Behind closed eyes"; `docs/exchange/041-what-is-behind-closed-eyes.reply.md`, parts B
and B2; `docs/exchange/005-first-video-each-state-closely.reply.md`, "Face and grain"), all of it described by a second model:

- A dim, bare, boxy room, near black at its darkest, its back wall 30 to 45 of 255. Dark brown smoke surges in from the ceiling and both side
  walls about every 3.1 seconds, over 20 to 35 percent of the border.
- A face 0.85 to 0.95 of the frame's height, with dark hollow eyes and a wide curved grin, 35 to 70 percent solid, that comes up out of
  grey cloud and goes back in three smooth pulses over about five seconds.
- Pages of writing that cannot be read, which scroll up. Dim halls and mazes. One scene is cut or dissolved into the next.

The Effect Index has an entry for this, `internal-hallucination`, which `docs/EFFECTS.md` marks as not built.

## Files

May touch: `web/effects/internal-hallucination.js` (new), `web/effects/index.js`, `web/prototypes.json`, `web/tests/internal-hallucination.test.mjs` (new),
the `closed` list and the `blinks` entry of `web/profiles/deliriants-draft.json`, the `blinks` entry of `web/profiles/ketamine-draft.json`,
`sensorium/effects/blinks.py`, `web/effects/blinks.js`, `web/effects.json` (written by its command), `tests/test_blinks.py`, `web/tests/blinks-jolts.test.mjs`,
any other test that holds the old closed picture or the first blink, `README.md` (the count of effects), `docs/EFFECTS.md`, `docs/PROFILES.md`, `docs/page/prototypes.md`,
`docs/page/closed-eyes.md`, `docs/reports/FX-91.md` and its folder. `web/effects/apparitions.js` and `web/effects/projections.js` only to share code: what they
draw stays the same, byte for byte. `web/lib/render.js` only to tell the closed picture which spell it is.

May not touch: the draft's open list apart from `blinks`. The look of the people of FX-90: the owner has said it is good.

## Do: part 1, the scenes

One effect that draws a whole scene over its input by `amount`, as `web/effects/corridor.js` does for ketamine. It keeps no state: the same
seed, spell and seconds give the same pixels. Four scenes:

1. **The room.** Floorboards, a back wall and two side walls, drawn in depth and bare, lit by one dim light that is not seen. Smoke surges in from
   the ceiling and the walls about every three seconds and draws back. One of FX-90's people stands on the floor or comes nearer: its own builds
   and shading, not new ones. Something small is wrong with the room by version: a door that stands open on black, a chair that faces the wall, a
   window with nothing behind it.
2. **The face.** A face with volume, shaded by a dim light from below or from one side, never an outline: hollows for eyes, cheeks, a mouth that is too
   wide. It fills most of the frame's height, comes up out of the cloud and sinks back in three pulses, and turns or tilts a little
   while it is there. At least three faces by version and spell, clearly different in shape. Nobody's likeness.
3. **The hallway.** A long hall with doors, seen slightly tilted, that the view goes slowly along. Someone stands in the far doorway against a weak light, and is
   nearer the next time the light fails.
4. **The page.** One page fills most of the frame, at a slant, in marks that look like writing and cannot be read (`projections` has them). It scrolls up, and
   its lines bend and swap as they are looked at.

A spell shows one scene. Its number and the version choose which, and never the same one twice in a row. A press of the "Eyes closed" button
is a spell of its own: two presses in a row show two scenes. When the eyes stay shut for longer than about ten seconds the scene goes under
in smoke and another comes up. The first spell of a version is the room or the face.

Colour: brown, sepia and ash, two or three muted tones. Light: the frame's mean between about 10 and 35 of 255, the brightest twentieth
between 40 and 90. It must be seen on a phone in a lit room, so nearer the upper end where in doubt.

Take `projections`, the line-drawn head and the see-through `figures` out of the `closed` list. Keep there what still helps: the grain, the grey,
the warmth, the spiders. The scene's smoke is its own, so `visual-haze` and `dark-edge` go if they only cover it.

## Do: part 2, a clip opens on its scene

`blinks` gets one parameter more, `first`: the seconds before the first blink begins. At 0, its default, a clip opens from closed eyes as it
does today, with the same pixels. The deliriant draft takes 6 and the ketamine draft 5, both spread by version, so that the first frame of a clip and
of a saved video shows the scene with its effects. In Python and in the page, with the same numbers.

## What would be wrong

A drawing in lines. A video game's level. A friendly face, or one that is a joke. A face with a real person's features. Red points everywhere. A
thing that jumps at the viewer in one frame. A picture so dark that nothing is seen.

## Done when

- `node --test web/tests/internal-hallucination.test.mjs` holds:
  - each of the four scenes is reached, and the module exports which scene and which face a seed and a spell give;
  - over spells 0 to 11 of versions 0 to 9 no scene follows itself, and spell 0 is the room or the face;
  - the light bounds above, for the `closed` list at 1, at 320 by 180, in the middle of a spell, for each scene;
  - two frames 1/24 of a second apart differ by a mean of at most 6 levels, except inside the smoke that changes a scene;
  - the same seed, spell and second twice, and frames out of order, give the same bytes, and at `amount` 0 the input comes back;
  - two presses of the button in a row show different scenes, through the page's own button.
- `tests/test_blinks.py` holds that `first` at 0 changes nothing, that at 6 the view is wholly open until 6 seconds, and that the gaps after it keep the
  floor. `web/tests/blinks-jolts.test.mjs` holds the page to the Python. No hash in `tests/golden/` moves.
- `web/tests/people.test.mjs`, `apparitions`, `projections`, `closed-eyes`, `draft-deliriants`, `seeing`, `prepare`, `prototype`, `save-video` and `object-alteration`, and the quick
  Python tests in `CLAUDE.md`, "Checks". Break the rule that no scene follows itself, and say which test failed. CI on the branch's head, read.
- Looked at by you, at full size, each scene at three moments and each face, on what `node tools/compare.mjs OUT.jpg --eyes shut` or a script of your own
  draws. Go round again on whatever reads as a doodle, a mask from a shop or a game. Say how many rounds it took and what changed.

## Report

The form in `.claude/agents/sn-builder.md`. Under `docs/reports/FX-91/`: a sheet of the four scenes at three moments each, a sheet of the faces, one full-size frame
of the room and of a face, and the old picture beside them, each a JPEG under 400,000 bytes. The milliseconds a frame of the old and the new closed picture at 640 by 360
and 1280 by 720. The count of `uv run sensorium flash FOLDER --fps 24` over 20 seconds with the eyes shut at 1, the names padded with zeros. What still
looks wrong to you.
