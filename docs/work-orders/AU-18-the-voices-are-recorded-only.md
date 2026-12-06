# AU-18: the voices are recorded only

> **Status 2026-12-04:** done. Built by a builder (`docs/reports/AU-18.md`) and merged into the session branch by the main session, which mended one page test (`web/tests/sound-page.test.mjs`, the voices: node is now given the readings). Written at the owner's word of 2026-12-04 ("Get rid of the code voices entirely. I think they're horrible compared to the real ones").

**Branch:** `au-18`, from `ccr-3336c323-o8d9o0`.

**Why.** The owner listened to three files on 2026-12-04: recorded murmurs, recorded whispers, and the voices made
wholly in code. The owner dislikes the ones made in code and wants them gone. Two effects can make a phrase in code:
`auditory-hallucination` (its voices) and `auditory-misinterpretation` (the speech it shapes the clip's sound to). Both
choose between code and the LibriVox readings with a parameter, `recorded`. Read `docs/SOUND.md` on both effects and
`web/README.md`, "Sound", first.

The main session has already done two things on the session branch, which this order builds on:

- In the page, a phrase that would be recorded is left out when the readings could not be read. It is never made in
  code in a recorded phrase's place (`web/lib/sound/auditory-hallucination.js`, `auditory-misinterpretation.js`).
- A saved video reads the readings for itself (`web/lib/save-video.js`, `encodeSound`). Until then a saved video was
  given none and its voices were made in code. That is where the owner heard them.

## Do

1. **Every phrase is cut from the readings.** In the Python and in the page, both effects make every phrase as
   `recorded` 1 makes it today. The parameter `recorded` is removed from both effects. A profile that names it is
   refused as it would be for any unknown parameter.
2. **Delete the code that makes a voice from numbers.** In the Python: the formant synthesis of
   `sensorium/sound/effects/auditory_hallucination.py` (`phrase_sound` and what only it uses) and its use in
   `auditory_misinterpretation.py`. In the page: `phraseSound` and what only it uses in
   `web/lib/sound/auditory-hallucination.js`, and its use in `auditory-misinterpretation.js`. Keep what a recorded
   phrase still needs (the schedule, the traits of a voice, the wall, the edges, the grains, the whisper made by laying a
   recording's shape on noise). The owner heard recorded whispers and did not object to them.
3. **The page reads the readings whenever a profile uses either effect** with an amount above 0 somewhere, or a slider
   set above 0 (`web/lib/sound/voices.js`, `usesRecorded`: it reads `recorded` today). With no readings every phrase is
   left out, the sound's line says so, and nothing is refused, as now.
4. **Profiles.** Drop the `recorded` key from `web/profiles/deliriants-draft.json`, `tests/profiles/` and every
   numbered draft in `docs/drafts/` that names it. The drafts that had no `recorded` key, or held it at 0
   (`deliriants-8`, `-10`, `-11` and any other you find), now play recorded phrases with their other figures unchanged.
   Add one sentence to the `source` of each such entry: until AU-18 its voices were made in code. Write
   `web/sound-effects.json` again with the command that writes it, and never by hand.
5. **Tests.** Delete the tests that hold code-made voices, and the halves of tests that compare `recorded` 0 with 1.
   Keep the page held to the Python's `render_sound` for recorded phrases. Add a test, in the Python and in the page,
   that a profile naming `recorded` is refused. The tests that guard loudness, intensity 0 and repeatability for the two
   effects stay, and each is checked by breaking the code (`CLAUDE.md`, "Checks").
6. **Documents.** `docs/SOUND.md`, `web/README.md`, `docs/TESTS.md`, `docs/PROFILES.md` if it names `recorded`, and
   the README. Do not edit `CLAUDE.md`: put the sentences that should change there in your report, as old and new
   text, and the main session will make the change.

## What must stay true

- Intensity 0 is the input unchanged.
- The same sound, profile, intensity and seed give the same samples twice.
- Changed sound stays under the loudness guard.
- The page's track for `web/profiles/deliriants-draft.json` equals what it is today, sample for sample (it holds
  `recorded` at 1 already). Say in the report how you checked this.
- No reading is committed, changed or added. The four files in `web/sounds/voices/` and their `SOURCES.md` stay as
  they are.

## Files

`sensorium/sound/effects/auditory_hallucination.py`, `auditory_misinterpretation.py`, their tests in `tests/`;
`web/lib/sound/auditory-hallucination.js`, `auditory-misinterpretation.js`, `voices.js`, `player.js` and `render.js`
where their words change; `web/tests/sound*.test.mjs` and `web/tests/sound_values.py`; `web/sound-effects.json`;
`web/profiles/deliriants-draft.json`, `tests/profiles/`, `docs/drafts/`; the documents above. Not `web/effects/`, not
`web/lib/save-video.js` beyond a comment, not `web/app.js` beyond the sound line's words.

## Checks

- Each item under "What must stay true" has a test, and the three guarded kinds are checked by breaking the code.
- `grep -rn "recorded" sensorium web/lib web/profiles tests/profiles` finds no parameter of that name. A word in a
  comment that says a phrase is cut from a recorded reading is fine.
- CI passes on your head.
- For the owner's ears, not committed: one file of 16 seconds, the deliriant draft's voices alone over a quiet clip
  with sound and no people from `out/` or made in code, drawn through the page's save path (`tools/page_clip.mjs`), with
  its flash count and its loudness figures. Say in the report where it is.
- The report, `docs/reports/AU-18.md`: what was deleted, what each changed draft plays now, how the page's deliriant
  track was shown to be unchanged, the lines for `CLAUDE.md`, and anything this order got wrong about the code.
