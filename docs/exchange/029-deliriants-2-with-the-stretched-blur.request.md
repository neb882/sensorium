# Request 029 (a build job): deliriants-2, with the blur stretched along an angle

**Asked:** 2026-12-02. **Kind:** build. Read "Build jobs" in `docs/EXCHANGE.md` first, and do it after 028.

**Media:**
- the opening clip you render through (`out/gp04/opening.mp4`);
- video 1's deliriant state (02:56 to 03:35), as in request 026.

**Why you.** The first thing reply 026 listed as out of reach of every built effect was a smear straight up and
down that keeps sideways detail sharp, and spares the middle in the sink. It is now built (FX-17,
`docs/reports/FX-17.md`, on `main` since 2026-12-02). `visual-acuity-suppression` gains three parameters:

| Parameter | Range | Default | What it does |
|---|---|---|---|
| `across` | 0 to 1 | 1 | The blur across `angle` as a part of the blur along it. 1 is round, 0 is a line. |
| `angle` | 0 to 180 | 90 | The direction of the smear, in degrees. 90 is up and down. |
| `place` | -1 to 1 | 0 | Where the blur shows: 0 everywhere, 1 the middle only, -1 the outer part only. |

On the photograph at `blur` 0.015, `across` 0.15 and `angle` 90, the ratio of vertical to horizontal sharpness
is 0.69. Your reply measured 0.47 to 0.58 in the reference's bursts, with a method close to the builder's but not
the same.

The page does not draw the three yet (the page lane ports them next), so render with the command line only. Away
from round, the blur is about six times slower than before. A clip of 14 seconds at 960 by 540 takes longer to
render than your last rounds did.

## What to build

- Branch `gm-029-deliriants-2`, from `origin/main`.
- One new file, `docs/drafts/deliriants-2.json`, starting from `docs/drafts/deliriants-1.json`.
- A row in `docs/drafts/README.md`, and your reply.
- `uv run sensorium check docs/drafts/deliriants-2.json` and `uv run pytest tests/test_profile.py
  tests/test_rules.py` must pass.

## What to do

1. **Replace the copies with the stretched blur.**
   - Replace the eight stepped copies and the burst blur, which stood in for the smear, with
     `visual-acuity-suppression` at a low `across` and `angle` 90, on the same burst waves.
   - Keep `double-vision`'s straight-down doubling if the reference shows it as well as the smear.
   - Say what you kept and why.
2. **Spare the middle, if you can reach the sink.** If you can reach into the start of the sink with the rise (it
   began at 03:13), use `place` below 0 for the edges smeared while the middle stays sharper. Your reply's figures:
   outer sharpness 0.032 against 0.063 in the middle at 03:17.50. If the rise cannot reach it, say so and leave
   `place` at 0.
3. **Render:**

   ```
   uv run sensorium render out/gp04/opening.mp4 -p docs/drafts/deliriants-2.json -i 1 --rise 10 --no-sound -o out/exchange/renders/gm029-deliriants-2-roundN.mp4
   ```

   - If it ends with status 3, do not watch that clip, do not pass `--allow-flicker`, and change the draft.
   - Read the command's flash line every round.
4. **Measure each round as in reply 026,** set it beside the reference and `deliriants-1`, and change the draft
   again.
   - Measure `luma`, `std`, `chroma`, `sharp`, `sy/sx` and `c/ctr`, and an outer against middle sharpness if you
     use `place`.
   - At most four rounds. Stop early when a round brings nothing nearer.
   - For every change, say whether what it chases is described somewhere other than video 1, or seen only in
     video 1. `across` and `angle` are built to video 1 alone. `place` is built to the Effect Index entry's "only
     parts of it".

## The reply

`docs/exchange/029-deliriants-2-with-the-stretched-blur.reply.md`, on `exchange`, with:
- the branch and its head commit;
- a table of the rounds: what changed, why, the measures, and whether it came nearer;
- the final figures beside `deliriants-1`'s and the reference's;
- whether the beading of round 2 of reply 026 is gone;
- what no built effect can reach now, in order;
- the flash line of every render you watched.

Give no amounts of any substance, and do not say whether any render resembles what a person sees.
