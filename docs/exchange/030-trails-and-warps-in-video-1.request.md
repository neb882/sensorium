# Request 030 (a working-out job): how video 1's effects were made

**Asked:** 2026-12-02; rewritten the same day at the owner's word. **Kind:** working out how a video's effects
were made, with a few measures. Do it after 031.

**Media:** video 1 (`vHluVgSyNK8`), the file you measured for replies 020 to 029.

**Why you.** The owner says you are very good at working out how a video's effects were done: the tool, the
layers, the order, and the settings. That is worth more to this project than a table of means.
- The drafts are tuned by matching averages: `luma`, `std`, `sharp` and so on. A draft can match every average and
  still look made a different way.
- If we know how the artist built an effect, we can build the same kind of thing, or set a built effect the same
  way. We can also see at once which gaps need a new effect.
- `docs/REFERENCES.md`, "What was measured from the files", lists the trails, the warps after the first 15
  seconds and the ketamine state's doubled copies as not measured yet. This request covers them by asking how
  each was made.

## What to work out

Take the items in this order. Each is one effect seen in video 1. If your allowance runs low, stop after item 3
and send what you have: the first three bear on effects that are built and in the drafts.

1. **The trails.** Wherever something moving leaves copies or a fading trail (ketamine state, 02:20 to 02:48,
   first; then any other state). Built effect: `tracers` (`web/profiles/ketamine.json`).
2. **The warps.** The breathing, flowing or swirling of the picture in the psilocybin and lysergamide states
   (00:31 to 01:08 for the lysergamides), over the whole state and not only its first 15 seconds. Built effects:
   `drifting` (`docs/drafts/lsd-1.json`, `psilocybin-3.json`) and `magnification`.
3. **The doubled copies of the ketamine state.** The bursts of copies (replies 020 and 027 count four). Built
   effects: `double-vision` and `stepped-copies`.
4. **The dark swirling lines round a black centre** at the end of the lysergamide state. Not built.
5. **The patterns woven along the drift** in the lysergamide state, the ones reply 028 calls eye patterns. Not
   built. Say what the shapes are and how they follow the warp. The project draws no faces, so if they are
   faces, say so and stop there.
6. **The colour fringes that show only on warped edges.** Built in part: `chromatic-aberration` puts fringes
   everywhere.
7. **The deliriant state's bursts** (02:56 onward): the vertical smear, the glare and the colour dip. Built in
   `docs/drafts/deliriants-2.json`; say whether it was made the way the draft makes it.

## For each item

- **How it was made.** Name the technique as plainly as you can. Examples are frame blending or echo with a decay,
  time displacement, a displacement map from evolving noise, optical flow, a mesh or liquify warp, a kaleidoscope
  or mirror, a directional or motion blur, an image-generating network such as DeepDream or a diffusion model, a
  glow or bloom, a colour grade, or a hand-drawn overlay. If you can tell the likely program and the named effect
  (for example "Turbulent Displace in After Effects"), say so, and mark it as your judgment.
- **The evidence.** Say what in the frames shows it. For example, the warp follows the edges of objects, or the
  pattern stays fixed to the screen while the footage moves under it. It may show stair-steps, softening or
  repeated tiles. The copies may be added, laid over or blended. Give times in seconds of video 1.
- **The settings.** Give the main ones in the technique's own terms, with figures where you can get them:
  - sizes as a part of the frame's height;
  - times in seconds;
  - how many copies, how much each fades, how fast a noise moves, how large its features are.

  Mark each figure as measured, counted or estimated by eye.
- **The order of layers.** Say what is done before what, if it shows. For example, the warp may come before the
  colour grade, or the fringes may be added after the warp.
- **In this project's terms.** Run `uv run sensorium effects` for the built effects and their parameters.
  - If a built effect makes the same kind of thing, give the parameter settings that come nearest, with a short
    reason for each.
  - If none does, say in plain steps what a new effect would compute, so that a builder could write it. Keep it
    to what an eagle-eyed person would see. Details no one would notice side by side can be left out.
- **What you could not tell, and why.**

## How

- Watch at full size and frame by frame where you need to.
- Do not commit any frame, clip or sound of video 1. Pictures you make yourself, with no frame of the video in
  them, may be committed as JPEG files under 400 KB. Plots and diagrams are such pictures.
- Give no amounts of any substance, and do not say whether anything resembles what a person sees.

## The reply

`docs/exchange/030-trails-and-warps-in-video-1.reply.md`, on `exchange`, with:
- a table with one row per item: the technique, how sure you are (sure, likely, a guess), the built effect it maps
  to or "new effect", and the settings in one line;
- a section for each item, as above;
- a short list of what you would build first, by how much it would change what a person sees.
