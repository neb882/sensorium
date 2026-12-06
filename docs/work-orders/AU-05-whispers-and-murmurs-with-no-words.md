# AU-05: whispers and murmurs with no words (`auditory-hallucination`, its voices)

> **Status 2026-12-02:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`.

**Branch:** `au-05-voices`, from `ccr-3336c323-o8d9o0`. **For:** builder (the larger builder model at high effort).
Python only. The page plays no profile sound yet: a later order brings sound to the page.

**Why.** The owner asked on 2026-12-02 for incoherent whispering and talking in the deliriant profiles. The deliriant
references rest on it (`docs/SOUND.md`, "Beside the sound of the reference videos"): video 1 has garbled chattering
and deep, unintelligible mumbling after its ringing bursts, video 4 has distant overlapping voices, video 5 has muffled
whispers, and video 12 has garbled voices that are not there. The Effect Index's entry is
[`auditory-hallucination`](https://effectindex.com/effects/auditory-hallucination), external and partly defined.
`docs/SOUND.md` says voices need material made here or freely licensed. This order makes all of it in code: no
recording of anyone is used or committed.

## Do

1. **`sensorium/sound/effects/auditory_hallucination.py`,** name `auditory-hallucination`, title "Voices that
   nobody is speaking". It adds voices with no words over the clip's own sound. Its docstring says it builds one part
   of the entry, the voices, and that music, knocks and tones are not built yet.
   - **A voice is made in code.** A source goes through three or four formant resonators, as speech synthesis does.
     A whisper's source is noise; a murmur's is a pulse train at a low pitch (about 85 to 220 hertz, each voice its
     own) that wavers and glides. The formants move between vowel-like targets at a syllable rate of about 3 to 6 a
     second, with glides, and short bursts of shaped noise (an s or sh or t) fall between some syllables. Phrases of
     about 1 to 4 seconds are parted by pauses. The syllables are drawn at random, so they form no language. No word
     list, no text-to-speech and no recording.
   - **Several voices** overlap, each with its own seed, pitch, timbre, place between the ears and distance. A far
     voice is low-passed and duller, as through a wall; a near one is clearer.
   - **Parameters:**
     - `amount`, 0 to 1, default 0, the strength: how loud the voices are against the clip's own sound over the
       last few seconds. At 1 they are about as loud as it; at 0.2 they are about 14 dB under it (the references put
       added sound 10 to 19 dB under the scene's, `docs/REFERENCES.md`). Over a clip that is silent or nearly so,
       they sit at the guard's fixed quiet level times `amount` (`sensorium/sound/guard.py`).
     - `voices`, 1 to 6, default 3: how many can speak at once (the nearest whole number).
     - `whisper`, 0 to 1, default 0.5: the share of voices that whisper; the rest murmur.
     - `talk`, 0 to 1, default 0.5: the part of the time somebody is speaking.
     - `near`, 0 to 1, default 0.3: 0 far off and muffled, 1 close and clear.
     - `spread`, 0 to 1, default 0.7: how far apart the voices sit between the ears.
   - **Repeatable:** random numbers only from the stream the renderer gives it, and each phrase's draws from the seed
     and the phrase's number, so the same clip, profile, intensity and seed give the same samples, and a clip at
     44100 and one at 48000 give the same voices.
   - **No held tone.** A voice never holds one pitch for more than about 0.6 seconds, and its voiced sound lies under
     about 4 kilohertz; above that it is noise only. [`docs/SOUND.md`: no effect that adds a held high tone before a
     guard for such tones exists.]
2. **A draft,** `docs/drafts/deliriants-8.json`: deliriants-6's picture effects (the orchestrator moves it onto
   deliriants-7 when FX-27 is merged), its sound list with `auditory-hallucination` after `auditory-suppression`:
   `amount` from 0 at intensity 0.3 to 0.25 at 1, `voices` 4, `whisper` 0.6, `talk` 0.5, `near` 0.25. A row in
   `docs/drafts/README.md`.
3. **`docs/SOUND.md`,** the entry's row and "What is built"; **`CLAUDE.md`,** the sentences that count the built sound
   effects (two become three). Change nothing else there.

## Checks (few)

- At `amount` 0, and at intensity 0 for the draft, the sound is the input sample for sample.
- Repeatable, and the same voices at 44100 and 48000 (compare their level over time in windows of 0.1 seconds).
- Over steady noise at `amount` 0.2, the voices' level is 12 to 16 dB under the noise's; over silence, the output is
  at or under the guard's quiet level.
- No held tone: over 30 seconds at `amount` 1 and `voices` 6, no band a third of an octave wide above 2 kilohertz
  holds more than 3 dB over its neighbours for more than 0.6 seconds. Break it (hold one voice's pitch at 3 kilohertz)
  and see the test fail.
- The guard runs after it, as after every sound effect.
- CI runs the whole suite; run the tests of what you touched and the quick ones before a commit.

## Listen

The orchestrator cannot listen, so this needs a person or the second model. Write
`/home/user/sensorium/out/au05/room.mkv`: 20 seconds of a quiet room made in code (low noise and a few soft knocks,
`sensorium/sound/synth.py`) under the photograph pan (`/home/user/sensorium/out/lack/pan.mp4`, looped), through
deliriants-8 at intensity 1, its sound checked with `uv run sensorium loudness ... --against ...` and its picture
counted with `uv run sensorium flash`. Also write `/home/user/sensorium/out/au05/voices-alone.wav`: the voices over
silence at `amount` 1 for 20 seconds, so the voices can be heard alone. Give both paths and their checks in the report
and your final message.

## Report

`docs/reports/AU-05.md`, short: how a voice is made, what was checked, and what is guessed. A row in `docs/TESTS.md`
for each new test file.
