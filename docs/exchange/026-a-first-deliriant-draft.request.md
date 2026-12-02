# Request 026 (a build job): a first draft for diphenhydramine and datura, tuned by you

**Asked:** 2026-12-02. **Kind:** build. Read "Build jobs" in `docs/EXCHANGE.md` first, and do it after 023, so
that you use what you learned there. **Media:** video 1 (`vHluVgSyNK8` in `out/exchange/`), its state labelled
"deliriants" (02:56 to 03:35), and the opening clip you render through (`out/gp04/opening.mp4`, as in request 023).

**Why you.** The owner decided on 2026-12-02 to keep all three classes going in parallel: psychedelics,
dissociatives and deliriants. Ketamine and psilocybin have drafts. The deliriant class has none. The owner decided
the same day that it gets one profile for diphenhydramine (DPH) and datura together, as the two are probably very
similar. You are the one who can watch the reference beside each render. Video 1's deliriant state replays the same footage as its
opening, so a render of the opening can be set beside it frame for frame, as in replies 019 to 021.

## What to build

Branch `gm-026-dph-datura-draft`, from `origin/main`. One new file, `docs/drafts/dph-datura-1.json`, a row in
`docs/drafts/README.md`, and your reply. Use only the built effects (`uv run sensorium effects`) and the profile
format of `docs/PROFILES.md`, with `"class": "deliriant"`. `uv run sensorium check docs/drafts/dph-datura-1.json`
and `uv run pytest tests/test_profile.py tests/test_rules.py` must pass.

Its `name` is `dph-datura-1`. Its `about` says that it is one profile for diphenhydramine and datura, that it was
tuned against one artist's video (video 1's state labelled "deliriants", which names no one substance), what
`docs/SUBSTANCES.md` says the sources on the two give, and that nobody has rated it. Read
`docs/SUBSTANCES.md`, "Diphenhydramine and datura", first: where a source lists an effect a built effect can show
and the video does not, say so in the reply, and leave it out of the draft unless you can say why it belongs. Give
no amounts of any substance anywhere.

**Tune for the look the two share, not for a split between them.** The orchestrator checked on 2026-12-02 that
clinical sources treat diphenhydramine and datura as one anticholinergic look (`docs/SUBSTANCES.md`): the same
eye signs (wide pupils, loss of focus, blurred near sight, light hurting the eyes) and the same kind of solid,
believable added things. Their real differences (memory, sedation, the heart) are not things a render can draw.
So do not try to make the draft read as datura rather than diphenhydramine; make it read as the deliriant state
of the video. Chase nothing that only PsychonautWiki's own lists split between the two (vibrating vision, after
images, dimming), unless the video shows it.

## What to do

1. Watch the state from 02:56 to 03:35 and list what happens, with times: the slight loss of colour and
   sharpness, the bursts of smeared blur, doubling and overexposure, the sink into a heavy smeared blur from
   03:13, the dark red-brown edge closing from top and bottom at 03:26, black by 03:28 (`docs/REFERENCES.md`,
   "What was measured from the files", has the orchestrator's measures). Measure what you can as in reply 019.
2. Write the draft for a render with `--rise` over the part before the sink. Leave out the dark bush, the black,
   the grey grain field and anything else no built effect can draw, and list them.
3. Render: `uv run sensorium render out/gp04/opening.mp4 -p docs/drafts/dph-datura-1.json -i 1 --rise 10
   --no-sound -o out/exchange/renders/gm026-dph-datura-1-roundN.mp4`. If it ends with status 3, do not watch that
   clip, do not pass `--allow-flicker`, and change the draft. Bursts of overexposure are where a flash can hide:
   keep each burst's rise and fall slower than the limit, and read the command's flash line every round.
4. Measure, set beside the reference, change, at most four rounds. Stop early when a round brings nothing
   nearer. For every change, say whether what it chases is described somewhere other than video 1 (the
   PsychonautWiki pages as `docs/SUBSTANCES.md` gives them, the Effect Index entry of the effect,
   `docs/research/neural-models/report.md`) or seen only in video 1.

## The reply

`docs/exchange/026-a-first-deliriant-draft.reply.md` (the request's file name stays as it was), on `exchange`: the branch and its head commit; your list of
what happens in the state, with times; for each round, what changed, why, the measures, nearer or not; what no
built effect can reach, in order of how much it changes what a watcher sees, with figures for each (sizes, how
long, how often) so that an order can be written from it; and the flash line of every render you watched. Do
not say whether any render resembles what a person sees.
