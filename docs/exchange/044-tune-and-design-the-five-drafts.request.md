# Request 044 (tuning by eye and ear, and design): the five drafts, with your own judgment

**Asked:** 2026-12-06. **Kind:** renders of the page's drafts made on the owner's computer, watched and listened to
beside the references; changed profile files; written designs. Take the parts in order and push each as you finish it.
It comes after request 043.

**Why you, and why your judgment.** The owner asked on 2026-12-06 whether you should be given work that needs your own
research, decisions and design. The main session said yes: you can watch and listen, and nobody else here can. Every
figure of the drafts' sound was set without ears. So this request does not ask for measurements alone. It asks you to
decide, and to say why.

**What your judgment is and is not.** It makes proposals. It is not evidence that a replication is right: the project's
rule is that no model's opinion counts as that, and every figure you set stays "guessed" until a person rates it. The
owner hears and sees your proposals as clips before anything is kept.

## The rules that bind this work

- No amount of any substance, in any unit, and nothing on how anything is taken. No file, file name, commit message
  or clip name holds the name of a deliriant substance, plant or brand: write "a deliriant".
- You change **profile files only**, and only copies of them: no shader, no page code, no test, no document but your
  reply. Where a profile cannot say what you want, write the design (Part D) and stop there.
- Work on the branch `gm-044`, made from `origin/main`. Never push to `main`. Put each tuned profile in
  `docs/drafts/gm-044/NAME.json` (a copy of `web/profiles/NAME-draft.json` with your changes); leave `web/profiles/`
  as it is. `uv run sensorium check docs/drafts/gm-044/NAME.json` must pass for each.
- Every clip you make is counted for flashing (`tools/page_clip.mjs` prints the count; `uv run sensorium flash
  FILE` does the same). Give each clip's count in the reply, and say so where it is over the limit. Clips stay on the
  owner's computer, in a folder the reply names: do not commit them. Commit only JPEG stills or sheets under 400 KB.
- The loudness guard stays on. No parameter is set outside its range (`uv run sensorium effects` and `uv run
  sensorium effects --sound` list them; the page's four page-only effects are in `web/README.md`).
- Quote a source in at most two short marked sentences, with its address.

## How to make a clip

`tools/page_clip.mjs` draws a draft through the page's own code in a headless browser and writes a video file with
its sound. It needs no window and no remote debugging:

```sh
npm ci && npx playwright install chromium        # once
node tools/page_clip.mjs --profile docs/drafts/gm-044/dmt-draft.json --video IN.mp4 --intensity 1 --rise 10 --fall 10 --seconds 30 --out OUT.mp4
```

Use a real clip with sound from `out/` on the owner's computer (the forest walk used for the owner's earlier clips, and
one indoor clip with speech or a hum in it), 20 to 40 seconds. If `page_clip` fails, say how and stop: do not work
round it by another renderer. The Python command line cannot draw the DMT and deliriant drafts.

## Part A: the sound of each draft, by ear

For each draft, in this order: DMT, deliriants, ketamine, LSD, psilocybin.

1. Render the draft as it is at 0.4, 0.7 and 1 (steady) and once through a course (`--intensity 1 --rise 10 --fall
   10`). Listen to each beside the sound of that draft's kept references (`docs/REFERENCES.md`, and your own replies
   034, 036, 042 and 043).
2. Say what is wrong by ear, most serious first: too loud or too quiet against the scene, harsh, thin, mechanical,
   repeating, out of step with the picture, missing.
3. Change the profile's `sound` list until it is as near the references' character as the built sound effects allow.
   You may change any figure, add any of the ten built sound effects, and take one out. Listen again after each change.
   Stop a draft after six rounds at most.
4. Hand back: the changed profile, a table of every figure you changed (before, after, why, what you heard), and what
   you could not reach with the built effects.

The owner has heard the deliriant draft's voices and said they are good: leave `auditory-hallucination`'s figures there
as they are, and build round them.

## Part B: how each draft's picture follows the sound

Your reply 042 says what is wrong with the three drafts that hear the sound (`hears`, `docs/PROFILES.md`, "Hearing the
sound") and what the references do. Now set it: for DMT, LSD and psilocybin, change the `hears` entries (feature,
depth, and the resting curve where it leaves no room) and check each by watching a clip with clear sudden sounds in
it. For ketamine and deliriants, where your reply found that the references do not follow their sound, say whether
anything should hear at all, and leave it out if not. What a profile cannot say yet (a slower fall, a wait, a middle
band) goes in Part D, not into a workaround.

## Part C: what each draft lacks to the eye, and what tuning can mend

For each draft, the same order. Watch your Part A clips beside the references.

1. List the five things the picture most lacks and anything it does that no reference does, as in request 043's Part
   C (for DMT and deliriants, bring that list forward and do not repeat the work).
2. Mend what profile figures can mend, in the same file as Part A's changes. Keep each stage of the slider where it
   is: a change at 0.7 must not move what 0.3 looks like.
3. **Psilocybin and LSD are held more tightly.** The owner has looked at both and said they look good. Change their
   sound and their `hears` freely, but put any change to their picture in a second file,
   `docs/drafts/gm-044/NAME-picture.json`, with a side-by-side clip (the draft as it is on the left, yours on the right;
   ffmpeg's `hstack` will do) for the owner to choose from.
4. **Behind closed eyes.** Each draft has a `closed` list since 2026-12-06 (`docs/PROFILES.md`, "Closed eyes"), written
   from your reply 041 by someone who could only look at stills. A clip at a steady intensity opens with the eyes
   shut, and the eyes close again every 14 to 20 seconds. Watch those spells beside reply 041's clips and tune each
   `closed` list and the `blinks` figures (how often, how long). Say whether the sound should change while the eyes
   are shut (`auditory-suppression` has `blinks` and `dip` for that) and set it if so.

## Part D: designs for what cannot be tuned

Where a draft needs something no built effect can draw or sound, design it. For each design give: what a viewer sees
or hears, second by second; which reference or written source it rests on (clip and time, or address); its
parameters with ranges and a first value each; what it must never do (for example cover the whole frame, or repeat
visibly); and how a builder's test could tell it is right. Three are asked for by name:

1. **More places at the top of DMT, and more ways in.** The owner asked for more variation. Your reply 043 counts the
   kinds of place and the ways in that reports describe (a tunnel in about a tenth; patterns covering the room, a
   veil, sudden arrival). Propose four to six places and three ways in that the page could choose among by its seed,
   each buildable on the `geometry` effect's kind of drawing (flat shapes, folds, flows and light made in a shader:
   no drawn figure with a face beyond the being it has, and no photograph). Say what the sound does in each.
2. **What the deliriant draft should gain.** From the Effect Index's entries for the class and your replies: things
   misread at the edge of sight, objects that change or move when not looked at, after-images, light that hurts the
   eyes, and the scene's own sound heard as speech (`auditory-misinterpretation` is built and the draft does not use
   it: try it in Part A). Rank them by how much each would add, and design the first two.
3. **Ketamine behind closed eyes.** Reply 041 describes carved slabs and corridors in depth. The draft's closed list
   has a grey six-sided tunnel in their place. Design what should be there.

Add any design of your own that you think matters more than these, and say why.

## What to hand back

- `docs/exchange/044-tune-and-design-the-five-drafts.reply.md` on the branch `exchange`, a part at a time: for each
  draft what you heard and saw, what you changed and why, what you could not do; then the designs.
- The branch `gm-044` with `docs/drafts/gm-044/` (the changed profiles, and stills or sheets under 400 KB each).
- The folder on the owner's computer that holds your clips, by name, with each clip's flash count, so that the owner
  can watch and listen. Mark the three clips you most want the owner to hear first.
