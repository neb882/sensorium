# FX-91: behind closed eyes on the deliriants, a waking dream

> **Status 2026-12-24:** rewritten on the owner's word of the same day, not started.

**Branch:** `fx-91`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** seven
hours over three parts. Push after each part with its sheets, and go on to the next.

## Decides

At 1 the deliriant draft has its eyes shut for about 6 seconds of every 20. What is drawn then is a chalk outline of a head beside a gridded
page, on brown fog. It is the same drawing in every version and it reads as a doodle. A clip also starts with its eyes shut, so this is
the picture a saved video shows before it is played.

The owner's word on what it should be (2026-12-24): it feels like dreaming while awake. Things are vivid, and look and feel like real life, yet dreamlike and
disorienting. It is nightmarish on the surface only, not as a horror film is. Spiders, people and faces do not feel frightening as they would to
somebody sober, and exaggerated horror-film things are not typical.

What sources say, read on 2026-12-24, all of it described:

- [Wikipedia's article on the class](https://en.wikipedia.org/wiki/Deliriant) calls what two of its members cause dream-like, and likens the state to sleepwalking and to a fever's delirium.
- [PsychonautWiki's page on the class](https://psychonautwiki.org/wiki/Deliriant) likens it to fully formed dreams, and lists everyday events first among the themes, then insects, then the sinister. Its closed-eye
  scenes are solid and believed, and grow from brief to all there is.
- [Perry and others, 1999](https://walkerlab.berkeley.edu/reprints/PerryWalkerGrace_TiNS_1999.pdf) write of integrated images of people or animals.
- On fear the sources do not agree with one another. The class's page lists anxiety and a sense of doom, and also a dulling of emotion. This order draws what is
  seen. It does not say how it feels.

The references (`docs/REFERENCES.md`, "Behind closed eyes") are darker and hold a grinning face in smoke. Where they lean on horror the owner's word wins.

## Files

May touch: `web/effects/internal-hallucination.js` (new), `web/effects/index.js`, `web/prototypes.json`, `web/tests/internal-hallucination.test.mjs` (new), `web/scenes/dream/` (new) with
`web/scenes/SOURCES.md`, the `closed` list and the `blinks` entry of `web/profiles/deliriants-draft.json`, the `blinks` entry of `web/profiles/ketamine-draft.json`,
`sensorium/effects/blinks.py`, `web/effects/blinks.js`, `web/effects.json` (written by its command), `tests/test_blinks.py`, `web/tests/blinks-jolts.test.mjs`, any other test that holds the
old closed picture or the first blink, `README.md` (the count of effects), `docs/EFFECTS.md`, `docs/PROFILES.md`, `docs/page/prototypes.md`, `docs/page/closed-eyes.md`, `docs/reports/FX-91.md` and its
folder. `web/effects/apparitions.js` only to export what draws a person: what it draws stays the same, byte for byte. `web/lib/render.js` and `web/lib/prepare.js` only to hand the closed picture the scene and
the number of its spell, and to have photographs ready before they are drawn.

May not touch: the draft's open list apart from `blinks`. The look of the people of FX-90: it changes only on evidence, in an order of its own.

## Do: part 1, the room goes on

One effect that draws a whole scene over its input by `amount`. It keeps no state: the same frame, seed, spell and seconds give the same pixels.

The first scene of a version is **the viewer's own scene, still there behind the lids**. `closedPicture` in `web/lib/render.js` gives its list a flat grey today. Hand it the frame that came in as
well, in `info`, only for this effect. The scene is drawn from it:

- Vivid: as clear and as detailed as the scene itself in the middle of the view, in its own colours, in the light of an evening indoors. What is dreamlike is what happens in it, not a blur over it. The view wanders in it slowly, closer and to one side, as a dream's does.
- With somebody in it who is not there when the eyes are open: one of FX-90's people, its own builds and shading, standing on the ground or walking through, busy with something of their own.
- With one thing not right that is not pointed at. By version: the scene is the other way round; a part of it is there twice; one part is far too large or too near; the light comes from the other side.

## Do: part 2, somewhere else

A dream moves on without saying so. After 4 to 8 seconds the scene is another place, and the viewer should find that they are there and not see it happen: it starts away from the middle, part by part, through things of like brightness, over
2 to 3 seconds. No cut, no wall of smoke, no fade through black.

The places are photographs. Find six to eight of ordinary places: a kitchen, a corridor, stairs, a waiting room, a street in the evening, a living room, a shop, a car park. Public domain or CC0 only, no people, no name or
sign that can be read. Open each one's own page, read the licence there, and give source, licence and what was done in `web/scenes/SOURCES.md`. 896 by 504, JPEG, each under 120,000 bytes. They are the project's
own files, loaded by relative address, only when a profile that uses them is chosen, and ready before they are drawn: until then the viewer's own scene goes on.
A person may be in any of them, and may be carried over from the scene before while the place around them changes.

At times one place has a page, a poster or a screen in it, with writing that cannot be read and is different after each look away.

A press of the "Eyes closed" button is a spell of its own: two presses in a row do not show the same place with the same person in it.

Take `projections`, the line-drawn head and the see-through `figures` out of the `closed` list. Spiders and insects may stay if they are solid, few, and on a surface of the place. Of the grain, the grey, the warmth, the haze and the dark edge
keep only what makes a place more believable.

Light: the mean between 35 and 80 of 255 for a scene of ordinary brightness. It must be seen on a phone in a lit room.

## Do: part 3, a clip opens on its scene

`blinks` gets one parameter more, `first`: the seconds before the first blink begins. At 0, its default, a clip opens from closed eyes as it does today, with the same pixels. The deliriant draft takes 6 and the ketamine
draft 5, both spread by version, so that the first frame of a clip and of a saved video shows the scene with its effects. In Python and in the page, with the same numbers.

## What would be wrong

A grin, hollow eyes, fangs, blood, a thing that jumps at the viewer. A haunted house. A drawing in lines. A slide show of photographs. A place so dark that nothing is seen. Smoke, blur or grey over everything. A person who poses for the viewer.

## Done when

- `node --test web/tests/internal-hallucination.test.mjs` holds:
  - spell 0 is drawn from the viewer's scene: another scene gives another picture, and its light and colours come from it;
  - the module exports which place, which person and which wrong thing a seed, a spell and a stretch of it give; every place is reached; over spells 0 to 11 of versions 0 to 9 no stretch has the
    place of the one before;
  - the light above, on the hillside and on the room, for the whole `closed` list at 1;
  - two frames 1/24 of a second apart differ by a mean of at most 4 levels anywhere in a spell, the change of place included (the noise effect left out of this check);
  - the same frame, seed, spell and second twice, and frames out of order, give the same bytes, and at `amount` 0 the input comes back;
  - a photograph that fails to load leaves the viewer's own scene, with no error on the page;
  - two presses of the button in a row differ, through the page's own button.
- `tests/test_blinks.py` holds that `first` at 0 changes nothing, that at 6 the view is wholly open until 6 seconds, and that the gaps after it keep the floor. `web/tests/blinks-jolts.test.mjs` holds the page to the
  Python. No hash in `tests/golden/` moves.
- `web/tests/people.test.mjs`, `apparitions`, `projections`, `closed-eyes`, `draft-deliriants`, `seeing`, `prepare`, `prototype`, `save-video` and `object-alteration`, and the quick Python tests in `CLAUDE.md`, "Checks". Break the rule that no place
  follows itself, and say which test failed. CI on the branch's head, read.
- Looked at by you, at full size: spells of four versions on the hillside and on the room, a frame a second, and one change of place at eight moments. Ask of each: could this be a place somebody is in? Go round again on whatever reads as a slide
  show, a game or a horror film. Say how many rounds it took and what changed.

## Report

The form in `.claude/agents/sn-builder.md`. Under `docs/reports/FX-91/`: a strip of two whole spells, a sheet of the places with people in them, a change of place at eight moments, one full-size frame, and the old picture beside them,
each a JPEG under 400,000 bytes. The milliseconds a frame of the old and the new closed picture at 640 by 360 and 1280 by 720. The count of `uv run sensorium flash FOLDER --fps 24` over 20 seconds with the eyes shut at 1, the names
padded with zeros. What still looks wrong to you.
