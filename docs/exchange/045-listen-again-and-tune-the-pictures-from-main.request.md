# Request 045 (listening, a look, and picture tuning from today's `main`)

**Asked:** 2026-12-06. **Kind:** the published page listened to and watched on the owner's computer; sheets of the
page's drafts over the five fixed scenes; changed copies of profile files. Take the parts in order and push each as you
finish it. It comes after request 044.

**Why.** Three things came out of your replies 044 and 037 that only you can settle.

- Your sound for the DMT draft (reply 044, part A, round 2) is now the page's: it went into
  `web/profiles/dmt-draft.json` on 2026-12-06 on the owner's word. Your other four sound lists were not taken. They
  differ from the page's by 5 dB or less and no person has listened to either.
- Reply 037 says the deliriant draft's voices read as intelligible English. The voices are grains cut from readings,
  too short for a word (guessed), so a word that can be made out would be a fault.
- Your picture tuning of reply 044, part C, was made on a `main` from before the tunnel, the places at the top of DMT
  and the deliriant draft's things at the edge of sight. None of it could be taken whole.

**What your judgment is and is not.** It makes proposals. It is not evidence that a replication is right: no model's
opinion counts as that here, and every figure you set stays "guessed" until a person rates it.

## The rules that bind this work

- No amount of any substance, in any unit, and nothing on how anything is taken. No file, file name, commit message
  or clip name holds the name of a deliriant substance, plant or brand: write "a deliriant".
- You change **profile files only**, and only copies of them: no shader, no page code, no test, no document but your
  reply.
- Work on the branch `gm-045`, made from `origin/main` as it is on the day you start. Never push to `main`. Put each
  changed profile in `docs/drafts/gm-045/NAME.json` (a copy of `web/profiles/NAME-draft.json` with your changes);
  leave `web/profiles/` as it is. `uv run sensorium check docs/drafts/gm-045/NAME.json` must pass for each.
- Every clip you make is counted for flashing (`tools/page_clip.mjs` prints the count). Give each clip's count in the
  reply, and say so where it is over the limit. Clips stay on the owner's computer, in a folder the reply names.
  Commit only JPEG stills or sheets under 400 KB.
- The loudness guard stays on. No parameter is set outside its range.
- Quote a source in at most two short marked sentences, with its address.

## Part A: listen to the published page

Use the published page, <https://neb882.github.io/sensorium/>, with a video of your own that has sound: the forest
walk, and one indoor clip with speech or a hum in it. Leave "Level the sound" ticked.

1. **The deliriant draft's voices.** Play the draft at 1 for two minutes over each clip. Write down every moment a
   word or a name can be made out: the time, what you heard, and how sure you are. Say whether the words are English
   words carried whole from the readings, or speech-like sound you could not write down. Then say how the voices come
   in: reply 037 called them dry and loud. Give the figures you would change (`auditory-hallucination`'s parameters
   are in `uv run sensorium effects --sound`) and what each change did by ear, in a copy of the draft on your branch.
2. **The DMT draft's sound as it is now on the page.** Play a whole course (the page's come-up and come-down) at 1.
   Say whether it is what you tuned, where it is too quiet or too loud against the levelled clip (reply 037 measured
   the sound before it 14 dB under at 0.5 and 20 dB under at 1: measure the same again), and whether the whine, the
   pulsing and the crackle giving way above the middle of the slider leaves the top sounding weaker than 0.8.
3. **Leaving one profile for another.** Reply 037 measured a jump of about 18 dB on leaving the DMT draft. Measure it
   again now, from and to each of the five drafts at 1, and give the table.

## Part B: tune the pictures from today's `main`

`uv run python tools/scenes.py out/scenes` writes five fixed scenes (moss, forest, dusk, night, a room) and a
`jobs.json`; `node tools/fx48_look.mjs out/scenes/jobs.json out/scenes/sheet.jpg` draws every draft over every scene.
To draw your copies, change each row's `profile` in `jobs.json` to your file's path.

1. Draw the sheet of the page's drafts as they are, at 1 and at 0.5. Say, for each draft and scene, what is wrong
   beside that draft's references, most serious first.
2. **Psilocybin and LSD over the dusk and night scenes.** At 1 they look almost unaltered there (the main session's
   look of 2026-12-06). Find the figures that mend it without making the lit scenes worse, and say which effects have
   nothing to work on in the dark.
3. **The deliriant draft over the moss and night scenes.** Its writing cannot be read on busy ground and little of the
   draft shows with no wall. Mend what figures can mend.
4. For each draft you change, hand back the changed copy, a table of every figure (before, after, why, what you saw),
   and a before and after sheet over the five scenes at 1. Make the changes small and separate, so that one can be
   taken without the others. Leave the DMT draft's `geometry`, `tunnel` and `closed` entries alone: a build is
   changing them now.

## Part C: the top of DMT, version by version

Open the DMT draft at 1 on the published page with `#p=dmt-draft&i=1` and hold it at the top for two minutes, then
do the same with `&v=1` to `&v=5` on the address (or the page's button for another version).

1. For each version, list the places it shows in order (the wheel, a being, the hall of lines, a being over the
   hall), how long each stays, and how each change reads: under a flare or a fall to black.
2. Say which place holds the eye and which does not, beside the top of the references (videos 1 and 10 and the ones
   reply 043 found). The hall of lines is known to be soft and plain: say what the references have there instead.
3. Say whether two versions feel like two different visits or one visit shuffled.
4. If the published page has a newer hall or the same place behind closed eyes by the time you look (an order,
   FX-50, is building both), say so and judge what is there.

## What to hand back

`docs/exchange/045-listen-again-and-tune-the-pictures-from-main.reply.md` on the branch `exchange`, a part at a time,
and the profiles and sheets on `gm-045`. Stop when your allowance for the week is nearly spent, and say where you
stopped.
