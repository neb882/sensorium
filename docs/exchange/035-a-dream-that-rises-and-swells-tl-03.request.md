# Request 035 (a build job, on the graphics card): a dream that rises and swells (TL-03)

**Asked:** 2026-12-02. **Kind:** a build job and one run on the owner's graphics card. **For:** the Claude model
the owner runs in Antigravity, after reply 034 is done. It is the same channel as before: read this file, work on a
branch of your own, push the reply to `exchange`.

**First, read** `CLAUDE.md` (its hard rules above all), `docs/EXCHANGE.md`, `tools/README.md`, and the reports
`docs/reports/TL-02.md`, `docs/reports/GP-05.md` and `docs/reports/GP-07.md`. The rules there hold here. Above all:
no frame, clip or sound of a reference is committed; every clip is counted for flashing before anyone watches it;
no network enters the `sensorium` package.

**Why.** A dream carried along the picture's movement holds still on its surfaces (GP-05), and a guide picture
pulls it toward lattices, cobwebs and tunnels made of the surface's own material (TL-02). GP-07 mixed a dream into
the footage with a curve that climbs, as a separate step. The owner asked whether these networks will be used. The
plan is: renders made ahead of time, outside the package, laid over a draft's render. This job puts the mix into
`tools/dream_clip.py` and makes one such clip, so the owner can judge whether it is worth more.

## Do

1. **On a branch `gm-035-dream-mix`, from `main`, in `tools/dream_clip.py`:**
   - `--mix S`, 0 to 1, default 1: the share of the dreamed frame in each written frame, mixed with the input frame
     in linear light. At 0 the input frames are written back unchanged, byte for byte.
   - `--fps N`, default 24: the clip's frame rate, for the two options below.
   - `--rise SECONDS`, default 0: the share climbs from 0 to `--mix` over the first SECONDS of the clip, along a
     smooth step (the curve GP-07 used: 0.1562 a quarter of the way, 0.5 half way).
   - `--swell PERIOD,DEPTH`, default off: the share also rises and falls by DEPTH round its value, once every PERIOD
     seconds, along a sine, held between 0 and 1. A swell faster than once in 2 seconds is refused.
   - `--guide-size H`: with `--guide`, the guide picture's repeat as a part of the frame's height, so the size of
     the lattice can be chosen. Without it, what the script does now.
   - The weights (the share at each frame) come from a small function in a file that needs only NumPy, for example
     `tools/dream_mix.py`, so that the project's tests can import it without PyTorch. A new test file,
     `tests/test_dream_mix.py`, checks that the share is 0 everywhere at `--mix 0`, that the rise gives the figures
     above, that a swell stays between 0 and 1 and repeats every PERIOD, and that a swell under 2 seconds is
     refused. It must not skip.
   - `tools/README.md`: the new options in the script's row. `docs/TESTS.md`: a row for the new test file.
2. **One run on the card.** Render `docs/drafts/psilocybin-7.json` at intensity 1 over the walk clip you used for
   033 and 034 (`sensorium render ... --no-sound -o FOLDER --fps N` writes frames). Then dream that folder with the
   honeycomb lattice from `tools/make_guides.py` as the guide, `--mix 0.25 --rise 4 --swell 6,0.1`, the network
   and layer that TL-02 or GP-07 found best for lattices, and two sizes of guide. Count each dreamed folder with `uv run sensorium flash FOLDER --fps N` before
   anything is made from it, as GP-07 did; then make a side-by-side MP4 of the render and the dreamed render for each.
3. Commit the code and the test on `gm-035-dream-mix` and push it. Push the reply to `exchange`.

## Rules

- Nothing made from someone else's footage is committed. If the walk clip is your own or freely licensed, frames of
  your own renders of it may be committed as JPEG files under 400 KB, with the clip's source and licence beside
  them; otherwise commit none.
- Give no amounts of any substance, and do not say whether anything resembles what a person sees.
- Write nothing about the owner. Commit with the trailer lines your session gives you, or none.

## The reply

`docs/exchange/035-a-dream-that-rises-and-swells-tl-03.reply.md`, on `exchange`: the branch and its head, the
test's result (`uv run pytest tests/test_research_video.py` and the quick tests named in `CLAUDE.md`, "Checks"),
the seconds a frame on the card, each clip's path on your computer and its flash count, and what the frames show:
where the lattice sits, whether it holds still on surfaces as the camera moves, and how the swell looks.
