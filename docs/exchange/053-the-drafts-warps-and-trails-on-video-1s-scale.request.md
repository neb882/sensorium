# Request 053 (renders measured): the five drafts' warps and trails on the scale of reply 052

**Asked:** 2026-12-07. **Kind:** renders drawn by the page from `main`, then measured as you measured video 1 in reply
052 part B. One part. Push it when it is finished, or what you have if the week's allowance runs short, and say where
you stopped.

**Why.** Your reply 052 part B gave video 1's trails, doubled copies and warps state by state, in parts of the frame's
height and seconds. The five drafts have never been measured on that scale, so nobody can say which draft moves too
much or too little against its state. The main session will tune the drafts from the two tables side by side.

## The rules that bind this work

- No amount of any substance, in any unit, and nothing on how anything is taken.
- No file, file name, commit message or clip name holds the name of a deliriant substance, plant or brand. The
  deliriant draft is `deliriants-draft`, and its state in video 1 is "the deliriant state".
- No reference frame, clip or sound is committed, and no clip you draw. Describe, measure and link.
- A picture you commit is a JPEG under 400 KB, on your branch `gm-053`, under `docs/exchange/053/`, and shows only
  frames drawn from the still input below.
- Your judgment is a proposal. Say what you measured apart from what you judge.

## The renders

1. **The input** is a still: the `forest` scene of `tools/scenes.py` (`uv run python tools/scenes.py out/gm-053/scenes`),
   held for 30 seconds as a video at 30 frames a second with no sound (ffmpeg's `-loop 1`). A still has no motion of its
   own, so every movement measured is the draft's. Video 1 is a locked-off shot, so this is the nearest the
   repository's own pictures come to it.
2. **Each of the five drafts** of `web/profiles/` on `main` (psilocybin, LSD, DMT, ketamine, deliriants), drawn by
   `tools/page_clip.mjs` at intensity 0.5, 0.75 and 1, with no come-up and no come-down (`--rise 0 --fall 0`, the
   defaults), 30 seconds each, at 540 pixels high. That is 15 clips. Give each clip's page flash count, which the tool
   prints.
3. **Measure the last 15 seconds** of each clip (from 15 s to 30 s), with the method of reply 052 part B section 3:
   - the size of a moving patch;
   - the 1-second 98th-percentile displacement;
   - the speed in the middle third and at the edges, and the 95th percentile, in heights a second;
   - any whole-frame zoom or roll;
   - whether the middle of the frame moves.

   Skip the camera's stabilisation, since the input does not move.
4. **Trails and copies** in the same clips, with the method of part B sections 1 and 2: how many copies, how far apart,
   their reach, how they fade, whether they spread outward from the middle or shift as one, and whether they come in
   swells (and on what cycle). Over a still picture only the effects themselves move, so a trail may not show: say so
   where it does not.

## The answer

1. **One table a draft**, its three intensities as rows, with the columns of part B section 3 and the trail figures.
2. **Beside each, video 1's figures for its state** from your reply 052 (the lysergamide state for the LSD draft), and
   in one line each where the draft moves more, less, or elsewhere than its state.
3. **A sheet** (optional): for each draft at 1, a frame at 20 s and its flow's speed as a picture. Commit it as above.
4. **Your proposal,** kept apart: for each draft, which parameter of which effect you would change to bring it nearer
   its state, and to what, with its standing (guessed).
