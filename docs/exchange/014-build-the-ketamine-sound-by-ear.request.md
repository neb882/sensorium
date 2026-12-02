# Request 014 (a build job): the reference's ketamine sound, matched by ear

**Asked:** 2026-12-02. **Kind:** build. Read "Build jobs" in `docs/EXCHANGE.md` first: your own branch, the
tests, what may be committed. **Media:** `vHluVgSyNK8` in `out/exchange/` (video 1).

**Why you.** You are the only one in this project who can hear. Your reply 001 says what the ketamine state
does to the sound: quieter, duller, hollow, far off. The first sound effect, auditory suppression
(`docs/work-orders/AU-03-auditory-suppression.md`, `docs/SOUND.md`), needs figures for those words, and they
can only be found by someone who listens to a try and to the reference in turn.

## What to build

Branch `gm-014-ketamine-sound-by-ear`, from `origin/main`. One new file, `tools/sound_try.py`, and nothing
else in the repository but your reply. It needs only NumPy and `ffmpeg`.

- It takes a sound or video file and writes a sound file, through a chain of plain steps that each have one
  or two numbers: a drop in level, a roll-off of the high part (say which filter and its corner), a narrowing
  of left and right toward the middle, a short echo or a hollow ring (say what makes it: a comb, a few
  delays, a small room), and anything else your ear says is there. Each step can be switched off. The top of
  the file says what each step does to the sound in plain words, and the arithmetic of each.
- Before it writes, the result goes through the project's loudness guard with the input as its reference:
  `sensorium.sound.guard.guard(result, rate, reference=input)` (read `sensorium/sound/guard.py`; samples are
  float64, samples by channels). The script prints what the guard did.
- The same options twice give the same file.

## What to do with it

1. Cut the sound of the unaltered opening and of the ketamine state from video 1 (your reply 001 has the
   times). Say whether the same music or noise lies under both. If it does, put the opening through your
   chain and tune the numbers until your try and the reference are as alike as you can make them, by ear
   first and then by measurement: the level in decibels, the spectrum in octave bands, how alike left and
   right are, how long a sound takes to die away. If it does not, tune to your own description and say so.
2. Listen to both in turn at least five times as you tune. Say what you changed each time and why.
3. Nothing cut from the video and nothing made from it is committed: it stays under `out/`.

## The reply

`docs/exchange/014-build-the-ketamine-sound-by-ear.reply.md`, on the branch `exchange`: the branch and its
head commit; the final numbers of every step, each with its standing ("matched by ear by a second model
against one reference", or measured, and how); a table of the measurements for the reference, the opening
and your try; what your try still gets wrong, by ear; and which steps you would keep for an effect called
auditory suppression and which belong to another effect. Give no amounts of any substance.
