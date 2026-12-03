# RV-01: a second opinion on the plan and on every profile

> **Status 2026-12-03:** written by the main session. Dropped on 2026-12-03: it was for another maker's eyes, and that maker has left. A report only: it changes no code.

**Branch:** `rv-01`, from `ccr-3336c323-o8d9o0`.

**Why.** One model family has planned, built and reviewed this project. `docs/PLAN.md` is one session's reading of
what is wrong. A model from another maker will see what that reading missed. This is also the cheapest way for the
project to learn what you can see and hear.

## Do

1. **Render every page profile.** `web/profiles/` has five drafts. Render each over `tests/` synthetic scene and over
   one CC0 clip with sound (`out/clips/SOURCES.md` in the orchestrator's checkout names two; fetch your own CC0 or
   public-domain clip with no people if you cannot reach them, and note its source and licence). Intensities 0.25,
   0.5 and 1. Count each clip's flashing before you open it. Measure each clip's sound against its input
   (`sensorium loudness`).
2. **Look and, if you can, listen.** For each profile, against its row in `docs/PLAN.md`, "The bar for each
   profile", and the descriptions in `docs/REFERENCES.md` and `docs/SOUND.md`:
   - what on screen and in the sound matches the description;
   - what is missing;
   - what is there and should not be (an artefact, a seam, a mirrored edge, a level that jumps).

   Give times in seconds and sizes as parts of the frame's height. Describe and measure. Do not say whether a
   render resembles what a person sees.
3. **Read the plan against the code.** `docs/PLAN.md`, the thirteen orders of 2026-12-03, the loudness guard
   (`sensorium/sound/guard.py`) and the flash count (`sensorium/flash.py`). Say:
   - where the plan's diagnosis is wrong or thin, with your evidence;
   - which order you would change, drop or split, and why;
   - what the plan does not ask for and should: the five things you would build next.
4. **Say what you can perceive:** video files, sound, pictures. Say how you checked.

## Report

`docs/reports/RV-01.md`, with stills as JPEG under 400,000 bytes in `docs/reports/RV-01/` (never a frame of a
reference video). Lead with the five findings that matter most.
