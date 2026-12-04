# DR-06: a sound pass over every profile

> **Status 2026-12-04:** done. Merged into the session branch from `dr-06` at d5992ec (`docs/reports/DR-06.md`).

> **2026-12-03:** written by the main session (`docs/PLAN.md`, "The bar for each profile"). For a builder, after AU-14 to AU-17 and FX-35. The owner said on 2026-12-03 that the audio of every profile can be fleshed out much more.

**Branch:** `dr-06`, from the branch that holds those orders, or `ccr-3336c323-o8d9o0` once they are merged.

**Split on 2026-12-04.** FX-35, AU-17 and AU-15 (ketamine-32) are on `ccr-3336c323-o8d9o0`, so psilocybin, LSD and
ketamine can start now. They went to a builder on `dr-06`, from `ccr-3336c323-o8d9o0`, on 2026-12-04 (an outside agent
took them first and stopped before pushing anything).
DPH and datura goes with DR-07, which rebuilds that profile. DMT is DR-05. Touch only
`web/profiles/psilocybin-draft.json`, `web/profiles/lsd-draft.json`, `web/profiles/ketamine-draft.json` and the report:
other builders hold the rest. A change to `ketamine-draft.json` needs no new rating set (WB-35: a set keeps its own
copies).

- The two clips with sound: any two freely licensed clips with no people (Wikimedia Commons has CC0 ones), one quiet
  and one busy, kept in `out/` and named in the report with their source and licence. Nothing from a reference video.
- A strength parameter's curve, wave depths and `hears` depths never come down from intensity 0.5 to 1
  (`tests/test_profile.py`, the owner's word of 2026-12-04).
- Flashing is warned of, not capped (`CLAUDE.md`): count each clip with `uv run sensorium flash` and send the count
  with it.

**Why.** Sound is about half of the experience (the owner's word). Each profile's sound list grew one effect at a
time, and nobody set a whole soundscape. `docs/PLAN.md`'s table says what each should be. This order sets each one
whole, measured, with a clip for the owner.

## Do

For each of psilocybin, LSD, ketamine, and DPH and datura (DMT is DR-05), write the sound list of its profile in
`web/profiles/` anew, toward its row of the table:

- **psilocybin:** warm and clear from the bottom of the slider (`auditory-enhancement`, `warm` over `bright`); the
  wavering pitch, soft echoes and long room it has; a warm drone; a slow swell of level (pulse at 0.2 to 0.3 a
  second) on the same period as the picture's breathing wave. Let drifting's `amount` hear `level`.
- **LSD:** bright and wide (`auditory-enhancement`, `bright` and `wide`); the sound circling the head slowly
  (orbit); short metallic echoes that start over on each new sound; the comb; the hum. Let colour-shifting hear
  `onset`.
- **ketamine:** muffled and distant with the tube-like comb and the room, 3 to 5 dB under the input at the top
  (AU-15's ketamine-32 is the start); a slow pulse (0.5 to 1.5 a second); at the top the scene falls away under
  the deep drone that ketamine-20 added.
- **DPH and datura:** the room's sound muffled and ducked with each blink (AU-13); wind and hum heard as
  whispering (AU-14); the voices, knocks and heartbeat it has; one dark room over all of it.

Rules for every list:

- At intensity 0.5 a listener notices the change within 2 seconds. At 0.25 it is faint and present.
- At intensity 1 the output's level is within 6 dB of the input's, unless the row says the scene falls away.
- Added sound never masks the scene's own sound at 0.5: the scene stays the loudest thing until 0.7.
- The guard's gains (`level_gain`, `peak_gain`, `tone_gain`) are 1.0 or near it at every intensity on both test
  clips. A list that leans on the guard to stay under the caps is turned down at its source.

## Checks and what to send

- For each profile, at 0.25, 0.5 and 1, on two clips with sound: the level, the level above 1.5 kHz, the change
  from the input, and the guard's gains, in one table in the report.
- TL-04's sheet for each at 0.5 and 1. Look at each spectrogram and say what is in it.
- One clip a profile for the owner (an AAC MP4, flashing counted, loudness measured), with one line on what to
  listen for.
