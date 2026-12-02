# Request 006: the reference sound, measured from the files

**Asked:** 2026-12-02. **Media:** the first reference video (`vHluVgSyNK8`) and the deliriant room of 1 minute
30 seconds (`apeH0Cw2H-4`).

**Why.** Changing sound is about to be built (`docs/work-orders/AU-02-sound-foundation.md`,
`docs/SOUND.md`). Your reply 001 described each state's sound by ear and measured its loudness with `ffmpeg`.
The first sound effects need figures a filter can be set from. You have `ffmpeg` and Python on that computer:
measure where you can, listen where you cannot, and say which for every figure. Write no script into the
repository: say in the reply what you ran, in a few lines.

For the first video, for the unaltered opening (00:16 to 00:30) and for each state's altered stretch (take
the times from your reply 001):

1. **How dull or bright.** The share of the sound's energy below 500 Hz, from 500 Hz to 2 kHz, from 2 to 6
   kHz and above 6 kHz, as four percentages. Then, by comparing a state with the opening: the frequency above
   which the state has lost more than half its energy, if there is one.
2. **Echo and space.** Whether single bird chirps are followed by copies of themselves. If so: the time from
   a chirp to its first copy in milliseconds, how much quieter each copy is, and how many can be told. For a
   wash with no separate copies: how long a chirp takes to die away, against how long it takes in the opening.
3. **Wavering.** Whether pitch or loudness wavers on a held sound: how many times a second, and how far.
4. **Added tones.** For each ringing tone, whine, hum or drone: its frequency in Hz at the start, middle and
   end of its stretch (from a spectrum's strongest peak), and its level beside the birdsong under it.
5. **Loudness over time.** The level in each second of the state, as a list of numbers, so that the loudest
   second and the rise toward it can be seen.

For the deliriant room: the same five for its whole length, and the times at which each voice, growl or burst
of static comes, with how long each lasts and how much louder each is than the second before it.

## The reply

`docs/exchange/006-sound-measured.reply.md`, on the branch `exchange`. A table a state. Start by saying what
is heard between 02:40 and 02:45 of the first video, as a check. Give no amounts of any substance, and do not
say whether any sound resembles what a person hears under a substance.
