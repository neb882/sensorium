# AU-19: the voices keep their level when the room is muffled

> **Status 2026-12-04:** done by the main session, a change smaller than its order. The owner heard the result: "The voices are good now". Written at the owner's word of
> 2026-12-04, after a 16-second clip of the deliriant draft at intensity 1: "I can't really hear any voices in that clip".

**Why.** Measured over that clip (the forest clip's sound, levelled as the page levels it, -26 dB of full scale): the
voices alone were at -50 dB over the 16 seconds and -43 dB over their loudest 0.4 seconds, and they spoke in 12 of 40
windows of 0.4 seconds. The listening files the owner could hear earlier that day had their voices at -28 dB and -22 dB.
Three things stood between the two:

- The voices took their level from the sound as it reached them. The draft's `auditory-suppression` came first and took
  the room about 20 dB down, so the voices stood at `amount` times the guard's quiet level (-30 dB) and not times the
  clip's own level (-26 dB). Over a louder clip the loss would be larger.
- The draft's `auditory-distortion` came after the voices, and its room at 0.6 took the voices' loudest moments about
  7 dB down (measured by taking the entry out, and by moving the voices after it).
- The draft held `amount` at 0.4 at intensity 1, with the voices speaking 0.3 of the time and mostly far off.

**The clip itself had no voices.** Found while checking the new listening file's own sound: `tools/page_clip.mjs`
takes its file's sound from `soundToWrite` and handed it no readings. Since AU-18 a phrase with no reading is left out,
so the clip sent to the owner on 2026-12-04 held no voice at all. The main session had told the owner the voices were
in it and too quiet: that was measured from the page's modules and not from the file, and it was wrong. The page's own
"Save video" reads the readings and was not at fault. The three causes above are real and were mended too.

## What was done

0. **The clip tool hands the readings on.** `recordingsFor` (`web/lib/save-video.js`) reads them for the save and for
   `tools/page_clip.mjs`, which now stops when a profile has voices and the readings cannot be read, and prints
   `voices: cut from 4 readings`. A listening file's own sound is measured before it is sent.

1. **The voices' level is set against the input.** `auditory-hallucination` reads `SoundContext.source`, the clip's
   sound before the profile's first sound effect, as `tinnitus` has since AU-07b
   (`sensorium/sound/effects/auditory_hallucination.py`, `web/lib/sound/auditory-hallucination.js`). Run alone, with no
   `source`, it reads the sound it is handed, as before.
2. **The page's deliriant draft** (`web/profiles/deliriants-draft.json`) lists the voices last, so that no effect
   changes them. They are 0.7 at intensity 1 (was 0.4) and 0.35 at 0.6, speak half of the time (was 0.3), and `near` is
   0.35 (was 0.25). Guessed. The voices first lost the room's tail that reply 036 asked for. At the owner's question a
   trial gave them a room after them, the list's last entry, through which the whole sound goes (`room` 0.3 at intensity 1, `decay` 3 seconds, `damping`
   0.7, `keep` 1). The owner heard it and kept it, "as long as it's accurate": measured on a click, its tail falls 60 dB
   in 2.74 seconds (low notes 2.92, high notes 1.46), inside the 1.5 to 3 seconds that reply 036 describes. Kept as
   `docs/drafts/deliriants-33.json`.
3. **Tests.** `tests/test_auditory_hallucination.py`: after a ducking of 14 dB the voices are as far under the input as
   with none. `web/tests/sound-recorded.test.mjs`: the voices over two rooms, one taken 14 dB down and one less far,
   are the same samples. Each fails without its side's change.

## What it measures now

The draft at intensity 1 over the same clip: the voices alone at -30 dB over the 16 seconds and -23 dB over their loudest
0.4 seconds, speaking in 31 of 40 windows. At 0.6: -36 dB and -29 dB. At 0.45: -42 dB and -35 dB. Nobody has rated any of it.

## What stays true

- Intensity 0 is the input unchanged, and the same sound, profile, intensity and seed give the same samples.
- Changed sound stays under the loudness guard, whose caps are the input's.
- The numbered drafts in `docs/drafts/` keep their figures and their order. Those that muffle the room before the
  voices now play their voices louder than when they were kept.

## Not done

- `knocks` and `heartbeat` still take their size from the sound as it reaches them. Nobody has said they are too quiet.
