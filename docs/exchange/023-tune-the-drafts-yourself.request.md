# Request 023 (a build job): tune the next ketamine and psilocybin drafts yourself

**Asked:** 2026-12-02. **Kind:** build. Read "Build jobs" in `docs/EXCHANGE.md` first. **Media:** the opening clip
of GP-04 (`out/gp04/opening.mp4`; if you cannot find it, cut it as `docs/work-orders/GP-04-ketamine-2-on-footage.md`
says) and the two reference clips you used in replies 020 and 021.

**Why you.** Until now each round went from your reply to a builder, then to the worker's renders, then back to
you. You can render on the owner's computer yourself, so you can close the loop in one sitting. The owner chose
on 2026-12-02 to keep tuning against the reference videos while a rating page is built.

## What to build

Branch `gm-023-tune-the-drafts`, from `origin/main`. Two new files and nothing else but two rows in
`docs/drafts/README.md` and your reply:

- `docs/drafts/ketamine-5.json`, starting from `docs/drafts/ketamine-4.json`;
- `docs/drafts/psilocybin-3.json`, starting from `docs/drafts/psilocybin-2.json`.

Use only the built effects and the profile format of `docs/PROFILES.md`. `uv run sensorium check FILE` must pass
for each, and `uv run pytest tests/test_profile.py tests/test_rules.py` must pass.

## What to do

1. Take the changes you proposed in replies 020 and 021, section by section, and write them in.
2. Render the opening through each draft: `uv run sensorium render out/gp04/opening.mp4 -p FILE -i 1 --rise 10
   --no-sound -o out/exchange/renders/gm023-NAME-roundN.mp4`. The command counts the flashing of every clip it
   writes. If it ends with status 3, do not watch that clip, do not pass `--allow-flicker`, and change the draft.
3. Measure each round as in replies 020 and 021, set it beside the reference, and change the draft again. At most
   four rounds a profile. Stop early when a round brings nothing nearer.
4. For every change, say whether what it chases is also described somewhere other than video 1 (the Effect
   Index entry, `docs/SUBSTANCES.md`, `docs/research/neural-models/report.md`) or is seen only in video 1. The
   audit of reply 022 warned that tuning to one artist's video can copy that artist's style, and the research
   report says video 1's ketamine colour loss and grain are not backed by controlled studies. Chase such a thing
   only if you say so.

## The reply

`docs/exchange/023-tune-the-drafts-yourself.reply.md`, on `exchange`: the branch and its head commit; for each
profile a table of the rounds (what changed, why, the measures, nearer or not); the final figures beside the
reference's for the differences of replies 020 and 021; what is left that no built effect can reach; and the
flash line of every render you watched. Give no amounts of any substance, and do not say whether any render
resembles what a person sees.
