# For an agent that is not one of the project's own sessions

> **2026-12-03:** ChatGPT 6.2 Astra left the same day without pushing anything, and its orders went back to the
> project's own builders (`docs/PLAN.md`). The rules below still hold for any outside agent the owner brings; the queue
> below is not current.
>
> **2026-12-04: the one order open to an outside agent now** is most of DR-06: the sound of the psilocybin, LSD and ketamine
> drafts, with the first two's pictures following the sound (`docs/work-orders/DR-06-a-sound-pass-over-every-profile.md`, "Split
> on 2026-12-04"). Branch `astra-dr-06`, from `ccr-3336c323-o8d9o0`, not from `main`: what it builds on is not on
> `main` yet. Everything else under "How you work" holds. Every other order is held by one of the project's builders.

The owner let ChatGPT 6.2 Astra work on sensorium on 2026-12-03. This file is for it, and for any other outside
agent the owner brings. The project's own sessions (an orchestrator and its lanes) work from `CLAUDE.md`.

## Read first

1. `CLAUDE.md`. Every rule in it binds you as it binds a builder.
2. `docs/PLAN.md`. What is going wrong, the rules lifted on 2026-12-03, the bar each profile must reach, the queue.
3. Your order in `docs/work-orders/`, and every file it names.

## Your queue

Seventeen orders are written and waiting, in seven tracks. Within a track, take them in order: a later one builds
on the one before. The tracks do not depend on each other except where the table says.

| Track | Orders, in order | What |
|---|---|---|
| A second opinion | RV-01 | Render every profile, look and listen, and read the plan against the code. A report only. Do it first |
| DMT | HK-02, FX-36, FX-37, DR-05 | Page-first prototypes; full-frame geometry; surfaces redrawn into veins and eyes (the owner allowed drawn eyes on 2026-12-03); the DMT profile rebuilt on its arc. DR-05 also needs AU-17 |
| Sound | AU-14, AU-17, DR-06 | The scene's own sound heard as voices; sound that brightens, circles and pulses; then a whole soundscape for every profile. DR-06 also needs FX-35, and AU-15 and AU-16 from the lanes |
| Picture and sound together | AU-13, FX-35 | The deliriant's sound follows its blinks; any picture parameter can follow the sound |
| Safety and old faults | FL-06, FX-38, FX-39 | The flash count sees patterns smaller than a block; the nine oldest faults in the picture; tracers with a soft threshold |
| The page | WB-31, WB-33, WB-34 | Compare, keys, memory, full screen; the camera as the input; two small errors. All after WB-32 has merged |
| Tools | TL-04 | `sensorium inspect`: one sheet of frames, spectrograms and levels. DR-05 and DR-06 use it |

If you can run several jobs at once, run one order of each track at a time. If you run one at a time, go in this
order: RV-01, HK-02, FL-06, FX-36, AU-14, FX-37, TL-04, AU-13, AU-17, FX-35, FX-38, FX-39, DR-05, DR-06, WB-31,
WB-33, WB-34.

Three orders are with the project's lanes. Leave their files alone unless your order needs a few lines there:
- AU-16: `sensorium/sound/guard.py`, how `render_sound` works out its caps, and the page's sound player.
- AU-15: `auditory_distortion.py` and its page version.
- WB-32: the page's controls in `web/app.js`.

## How you work

- **A branch for each order:** `astra-hk-02`, `astra-fx-36` and so on, made from `origin/main`. Where an order comes
  after another of yours that is not merged yet, make it from that branch. Each order's own branch line says which. Push only your own branches. Never
  push `main`, and never force a push.
- **Commits carry a fixed identity,** never the owner's and never the computer's: name `sensorium astra`,
  address `noreply@example.org`, for the author and the committer. A test refuses any other address
  (`tests/test_rules.py`). Check `git log -1 --format='%an %ae %cn %ce'` before each push. Commit files by path,
  never everything at once.
- **Before a commit:** the tests of what you touched and the quick ones (`CLAUDE.md`, "Checks"). Every push runs
  the whole suite and the browser tests in CI. Read the run on your head commit. A failed job is fixed, not run
  again.
- **Look at what you make.** Open every still you render and compare it with what the order says a person should
  see. Numbers passing is not the same as the frame working.
- **A report with each order:** `docs/reports/ID.md` on your branch. It says:
  - what changed;
  - each check, with its command and its last line;
  - what you did not verify;
  - your questions, each with the default you took.

  Stills go in `docs/reports/ID/` as JPEG under 400,000 bytes. Then tell the owner the branch and its head commit.
  The orchestrator reads the whole diff and merges it or sends it back. An order is not done until it is merged.
- **Where the order is unclear, take the reading that serves `docs/PLAN.md`'s bar, and say so in the report.**
  Where your design differs from the order's, say why. You are here for your judgment as much as your hands.

## What you do not change

`docs/PLAN.md`, `docs/PROGRESS.json`, `CLAUDE.md`'s rules and this file belong to the orchestrator and the owner.
Propose changes to them in your report.

## The rules that guard people

These were not lifted, and no order lifts them.

- No clip reaches a person before its flashing is counted (`uv run sensorium flash`, or the page's count).
- Changed sound passes the loudness guard before anyone listens.
- Nothing made from a reference video is committed: no frame, no sound, no picture with a reference in it. Other
  artists' work is linked, never copied. The Effect Index's text is never copied.
- No amounts of any substance, and nothing on how to take anything.
- No personal details: no names, addresses, usernames, computer names or home-folder paths.
- Do not say whether a render resembles what a person sees. Describe and measure. Only the owner's rating counts.

## In your first report

Say what you can perceive: can you watch a video file, and can you hear its sound? The project has had no working
eyes and ears beside the owner since the second model stopped answering (`docs/EXCHANGE.md`). If you can do
either, there is work only you can do, and the orchestrator will write it as requests in `docs/exchange/`.

## Setting up

```sh
uv sync --locked
npm ci && npx playwright install chromium
uv run pytest tests/test_rules.py tests/test_progress.py   # quick; the whole suite is `uv run pytest`
npm test                                                   # the page's browser tests
```

ffmpeg must be on the PATH. `out/` is ignored by git: put inputs and renders there.
