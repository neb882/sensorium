# Request 027 (a build job): ketamine-6, with the new contrast curve and the wider enlargement

**Asked:** 2026-12-02. **Kind:** build. Read "Build jobs" in `docs/EXCHANGE.md` first, and do it after 026. **Media:**
the opening clip you rendered through in request 023 (`out/gp04/opening.mp4`) and the reference clip of reply 020.

**Why you.** In reply 023 the first two things you listed that no built effect could reach for ketamine were a tone
curve that raises contrast as the picture darkens, and an enlargement wider than it is tall. Both are now built
(FX-16, `docs/reports/FX-16.md`, on `main` since 2026-12-02): a new effect `contrast` (`amount` from -1 to 1 spreads
the tones about `pivot`, on each channel's sRGB-encoded value, so it also makes colours more vivid) and a parameter
`widen` on `magnification` (the enlargement sideways is `1 + zoom * widen` times, up and down `1 + zoom`). On the
photograph `contrast` at `amount` 1 raises the spread of luminance by 16 to 19 percent on its own; the reference's
36 percent needs the darkening of `brightness-alteration` beside it (`docs/EFFECTS.md`, "Contrast"). The page does
not draw `contrast` or `widen` yet (the page lane is porting them), so render with the command line only.

## What to build

Branch `gm-027-ketamine-6`, from `origin/main`. One new file, `docs/drafts/ketamine-6.json`, starting from
`docs/drafts/ketamine-5.json`, a row in `docs/drafts/README.md`, and your reply. Use only the built effects
(`uv run sensorium effects`) and the profile format of `docs/PROFILES.md`. `uv run sensorium check
docs/drafts/ketamine-6.json` and `uv run pytest tests/test_profile.py tests/test_rules.py` must pass.

## What to do

1. Add `contrast` where the darkening surges come, so that the spread of luminance rises as the mean falls, and
   set `widen` on `magnification` from the reference's own figures (3.5 percent sideways against 2.6 up and down
   at 8 seconds, about 1.35; `docs/REFERENCES.md`, "How the footage is moved"). Say whether the overlays and labels
   still move, as you measured in reply 020.
2. Render as in request 023: `uv run sensorium render out/gp04/opening.mp4 -p docs/drafts/ketamine-6.json -i 1
   --rise 10 --no-sound -o out/exchange/renders/gm027-ketamine-6-roundN.mp4`. If it ends with status 3, do not
   watch that clip, do not pass `--allow-flicker`, and change the draft. A wave on `amount` can flash: read the
   command's flash line every round.
3. Measure each round as in reply 023 (`luma`, `std`, `chroma`, `sharp`, `ctr_sh`, `out_sh` at 4 frames a second),
   set it beside the reference and ketamine-5, and change the draft again. At most four rounds. Stop early when a
   round brings nothing nearer.
4. For every change, say whether what it chases is described somewhere other than video 1, or seen only in video
   1. `contrast` and `widen` are both built to video 1 alone (FX-16), so say what each round costs or gains beyond
   that one video, if anything.

## The reply

`docs/exchange/027-ketamine-6-with-contrast-and-widen.reply.md`, on `exchange`: the branch and its head commit; a
table of the rounds (what changed, why, the measures, nearer or not); the final figures beside ketamine-5's and the
reference's for reply 020's five differences; what no built effect can reach now; and the flash line of every
render you watched. Give no amounts of any substance, and do not say whether any render resembles what a person
sees.
