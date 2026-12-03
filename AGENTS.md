# For an agent that is not one of the project's own sessions

The owner let ChatGPT 6.2 Astra work on sensorium on 2026-12-03. This file is for it, and for any other outside
agent the owner brings. The project's own sessions (an orchestrator and its lanes) work from `CLAUDE.md`.

## Read first

1. `CLAUDE.md`. Every rule in it binds you as it binds a builder.
2. `docs/PLAN.md`. What is going wrong, the rules lifted on 2026-12-03, the bar each profile must reach, the queue.
3. Your order in `docs/work-orders/`, and every file it names.

## Your queue

Take them in this order. Each is written and waiting.

| Order | What |
|---|---|
| HK-02 | Lighter drafts, and effects that land in the page first as prototypes |
| FX-36 | Full-frame geometry that keeps the scene's light: the top of DMT |
| FX-37 | Surfaces redrawn into crawling veins and eyes: the middle of DMT. The owner allowed drawn eyes on 2026-12-03 |
| TL-04 | `sensorium inspect`: one sheet of frames, spectrograms and levels |

Three orders are with the project's lanes. Leave their files alone unless your order needs one line there:
- AU-16: `sensorium/sound/guard.py` and the page's sound player.
- AU-15: `auditory_distortion.py` and its page version.
- WB-32: the page's controls in `web/app.js`.

## How you work

- **A branch for each order:** `astra-hk-02`, `astra-fx-36` and so on, made from `origin/main`. Where an order comes
  "after" another of yours that is not merged yet, make it from that branch. Push only your own branches. Never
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
