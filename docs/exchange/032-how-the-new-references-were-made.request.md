# Request 032 (a working-out job): the gaps, and how the new references made them

**Asked:** 2026-12-02, at the owner's word. **Kind:** a review of what the drafts lack, then working out how the
references' effects were made. Do it after 030.

**Media:**
- Videos 8 to 17 of `docs/REFERENCES.md`, "The third batch of videos". These are the candidates of your reply 031
  that the owner kept. Fetch each as you did for 031, and delete it when you are done.
- The earlier references, as far as you remember them or have them.
- The drafts the page offers, rendered on footage that moves. Use `sensorium render` on a clip of your own, or
  the page's "Try the test video".

**Why you.** The owner says you now have the best sense in this project of what these effects look like across
makers. Two things follow from that.
- You can say what our drafts lack or get wrong. Some staples are plain: until today the psychedelic drafts had
  no trails, because video 1's shots hold still.
- Knowing how an artist built an effect tells us what to build, or how to set a built effect. Ten more videos
  from nine makers also show where makers agree and where one maker's choice is only theirs.

## Part A: the gaps, class by class (first, and push it on its own)

For psychedelics (LSD, psilocybin, DMT), dissociatives (ketamine) and deliriants (diphenhydramine and datura):
- **Staples missing.** Effects that several references, or the sources in `docs/SUBSTANCES.md`, show as typical
  of the class but that the class's draft does not have at all. Trails were one; say if any others are.
- **Built but wrong.** Effects the draft has that look made differently from the references, in a way an
  eagle-eyed person would see. One is already known: `tracers` draws one smooth fade, where the references show 2
  to 4 separate copies.
- **Easy and hard.** Mark each gap:
  - easy: a built effect's settings, or adding a built effect to a draft;
  - medium: a change to a built effect;
  - hard: a new effect, or one that needs a trained model.
- **Rank them** by how much each would change what a person sees, across all classes. Give the references each
  rests on and how many makers show it.
- Leave out faces: the project draws none.

Push Part A before you start Part B.

## Part B: how the new references made them

Work on the gaps Part A ranks highest, with these videos as evidence. Take the videos in this order. Push the reply after each
video, so that nothing is lost if your allowance runs out. Stop when it runs low, and say where you stopped.

1. Video 8 (LSD, Phosform).
2. Video 9 (dissociatives, Stas Constantine).
3. Video 10 (DMT, No_Resort_5697).
4. Video 12 (deliriants, FEETMAN100).
5. Video 14 (LSD, DonnyDynamic).
6. Video 11 (LSD, Phosform). Say only where it differs from video 8: it has the same maker.
7. Videos 13, 15, 16 and 17, briefly.

## For each video

The same as request 030, "For each item", for each effect the video shows:
- how it was made;
- the evidence in the frames, with times;
- the settings in the technique's own terms;
- the order of layers;
- in this project's terms: a built effect's settings (`uv run sensorium effects`), or the plain steps of a new
  effect;
- what you could not tell.

Keep to what an eagle-eyed person would see. Details nobody would notice side by side can be left out.

Then, for the video as a whole:
- **The sound,** where it is the scene's own sound changed: how it was changed (for example a filter, a flanger,
  a comb filter, reverb, pitch, or a voice laid over it), with settings where you can get them. Map it to
  `auditory-suppression` (`uv run sensorium effects --sound`) or to the auditory entries in `docs/SOUND.md`.
- **The same as another reference:** any effect made the same way as in video 1 or in an earlier video of this
  batch. Name it.

## Rules

- Do not commit any frame, clip or sound of these videos. Pictures you make yourself, with no frame of a video in
  them, may be committed as JPEG files under 400 KB.
- Give no amounts of any substance, and do not say whether anything resembles what a person sees.
- Write nothing about the owner.

## The reply

`docs/exchange/032-how-the-new-references-were-made.reply.md`, on `exchange`, with:
- Part A: the ranked gaps, each marked easy, medium or hard, with its references;
- a table: one row per effect, with the video, the technique, how sure you are (sure, likely, a guess), the built
  effect it maps to or "new effect", and the settings in one line;
- a section for each video, as above;
- the effects that two or more makers built the same way;
- a short list of what you would build first, by how much it would change what a person sees.
