# Request 028 (a build job): a first draft for LSD, tuned by you

**Asked:** 2026-12-02. **Kind:** build. Read "Build jobs" in `docs/EXCHANGE.md` first, and do it after 027.
**Media:**
- video 1 (`vHluVgSyNK8` in `out/exchange/`), its state labelled "lysergamides" (from about 00:31; it builds over
  00:32 to 01:01, `docs/REFERENCES.md`);
- the opening clip you render through (`out/gp04/opening.mp4`, as in requests 023 and 026).

**Why you.** The owner keeps all three classes going in parallel. The psychedelic class has a psilocybin draft
and nothing for LSD, which `docs/SUBSTANCES.md` covers beside psilocybin, DMT and ketamine. Video 1's lysergamide
state replays the same footage as its opening, so a render of the opening can be set beside it frame for frame,
as in replies 019 to 021, 023 and 026. You are the one who can watch the two side by side.

## What to build

- Branch `gm-028-lsd-draft`, from `origin/main`.
- One new file, `docs/drafts/lsd-1.json`, a row in `docs/drafts/README.md`, and your reply.
- Use only the built effects (`uv run sensorium effects`) and the profile format of `docs/PROFILES.md`, with
  `"class": "psychedelic"`.
- `uv run sensorium check docs/drafts/lsd-1.json` and `uv run pytest tests/test_profile.py tests/test_rules.py`
  must pass.

Its `name` is `lsd-1`. Its `about` says:
- that it is a first draft for LSD;
- that it was tuned against one artist's video (video 1's state labelled "lysergamides", which names a family,
  not one substance);
- what `docs/SUBSTANCES.md` says PsychonautWiki gives for LSD;
- that nobody has rated it.

Read `docs/SUBSTANCES.md` first. Where a source lists an effect that a built effect can show and the video does
not, say so in the reply, and leave it out of the draft unless you can say why it belongs. Where the page sets LSD
apart from psilocybin ("bright" against "earthy", by the pages), say whether the video shows it. Give no amounts
of any substance anywhere.

## What to do

1. **Watch and list.** Watch the state from its start to the cut back to the shot, and list what happens, with
   times. `docs/REFERENCES.md` has what is known:
   - the description's row;
   - the orchestrator's measures of colour, sharpness and luminance;
   - "How the footage is moved": eddies from the edges 9 seconds in, a third of the frame moved by 15 seconds,
     strokes along the eddies not measured.

   Measure what you can as in reply 026: `luma`, `std`, `chroma`, `sharp`, and the size and speed of the
   eddies.
2. **Write the draft** for a render with `--rise` over the part before the footage gives way. Leave out the dim
   swirling lines around a black centre, and anything else no built effect can draw, and list them.
3. **Render:**

   ```
   uv run sensorium render out/gp04/opening.mp4 -p docs/drafts/lsd-1.json -i 1 --rise 10 --no-sound -o out/exchange/renders/gm028-lsd-1-roundN.mp4
   ```

   - If it ends with status 3, do not watch that clip, do not pass `--allow-flicker`, and change the draft.
   - Read the command's flash line every round.
4. **Measure, set beside the reference, change.** At most four rounds. Stop early when a round brings nothing
   nearer.
   - For every change, say whether what it chases is described somewhere other than video 1, or seen only in
     video 1. "Described" means the PsychonautWiki page as `docs/SUBSTANCES.md` gives it, the Effect Index entry
     of the effect, or `docs/research/neural-models/report.md`.
   - `drifting`, `chromatic-aberration`, `colour-enhancement`, `stepped-copies` and
     `symmetrical-texture-repetition` are the likely ones. Say how each one's measures compare.

## The reply

`docs/exchange/028-a-first-lsd-draft.reply.md`, on `exchange`, with:
- the branch and its head commit;
- your list of what happens in the state, with times;
- for each round: what changed, why, the measures, and whether it came nearer;
- what no built effect can reach, in order of how much it changes what a watcher sees, with figures for each
  (sizes, how long, how often) so that an order can be written from it;
- the flash line of every render you watched.

Do not say whether any render resembles what a person sees.
