# GP-02: a dreamed clip on the card, and whether it holds still

> **Status 2026-12-02:** done and merged. Report: `docs/reports/GP-02.md`.

**Branch:** `gpu-findings`, brought up to `main` first. **For:** the worker on the owner's computer
(`docs/PIPELINE.md`, "The worker on the owner's computer"). **Budget:** one sitting. One download:
`opencv-python-headless` into the environment GP-01 made (about 50 MB). Nothing else.

## Decides

Whether a clip dreamed on the card can be made steady enough to be worth more work, and with which settings.
GP-01 measured one frame in under a second. TL-01 wrote the scripts and tried them on a small clip on a slow
processor: with each frame's dream carried along the picture's movement at 0.7 and four steps on later frames,
the clip boiled less than half as much as with every frame dreamed alone, and dreamed as strongly
(`docs/reports/TL-01.md`, measured, one clip, one layer, one seed). This order runs that comparison on the
card, on a photograph and on real footage, at sizes the processor could not reach.

Nothing here enters the `sensorium` package, and no judgement of likeness is asked for.

## Files

May touch, in the checkout on the owner's computer: `out/` (ignored by git), a new `docs/reports/GP-02.md` and
`docs/reports/GP-02/`.

May not touch: everything else. If a script in `tools/` does not run on the card as it is, stop and report the
error.

## Do

1. Bring the checkout to `origin/main`, and `gpu-findings` up to it with a merge. Add
   `opencv-python-headless` to `out/gpu-env` (`uv pip install --python out/gpu-env opencv-python-headless`).
   Use `--weights-dir out/torch-cache` and `--repeatable` on every run.
2. Make three folders of frames in `out/`:
   - **photo-360:** `tools/make_test_clip.py` on the photograph GP-01 fetched, `--seconds 4 --fps 24 --size
     640x360`.
   - **photo-720:** the same at `--size 1280x720`.
   - **footage-360:** five seconds of real hand-held footage. The first reference video is in
     `out/exchange/` (the file whose name holds `vHluVgSyNK8`). Its unaltered opening runs from 00:16 to
     00:30. Take 00:18 to 00:23 with `ffmpeg`, 24 frames a second, scaled to 640 by 360, as PNG frames. This
     is another artist's work: its frames and anything made from them stay in `out/` and are never committed
     or shown in the report.
3. Dream `photo-360` and `footage-360` at layers `inception3b` and `inception4c`, 10 steps, in each of these
   ways:

   | Name | Options |
   |---|---|
   | alone | `--no-carry` |
   | published | `--carry 0.9 --still 0.1` (the defaults, with the mask) |
   | c5-s2, c5-s4 | `--flow-threshold -1 --carry 0.5`, `--later-steps 2` and `4` |
   | c7-s2, c7-s4 | `--flow-threshold -1 --carry 0.7`, `--later-steps 2` and `4` |
   | c9-s2, c9-s4 | `--flow-threshold -1 --carry 0.9`, `--later-steps 2` and `4` |

4. Run one of them twice (`photo-360`, `inception3b`, c7-s4) and say whether every frame's hash is the same in
   both runs.
5. Take the two ways with the lowest boil whose change is level and no lower than half the `alone` figure
   (step "Measure" says how each is read). Dream `photo-720` with them and with `alone`, at both layers.
6. A longer clip: the footage from 00:16 to 00:30 (14 seconds, 336 frames at 640 by 360), layer
   `inception4c`, with the better of those two ways. [A dream that is level over 4 seconds may still build up
   over 14.]
7. Encode every dreamed folder as an MP4 with `ffmpeg` (H.264, 24 frames a second, no sound) into
   `out/exchange/renders/`, named `gp02-<clip>-<layer>-<name>.mp4`, and the three input folders too. [The
   second model of `docs/EXCHANGE.md` can watch them there. They are not committed.]
8. Look at five frames of every dreamed clip (the first, the last and three between). For the photograph's
   clips, say in a sentence each what is drawn and whether it stays in place from frame to frame. For the
   footage's clips say only whether the drawn marks stay in place: do not describe the footage.

## Measure

For every dreamed clip, in one table:

- Seconds a frame after the first, as the script prints them (the middle value).
- Boil and change, with change by thirds of the clip, from `tools/clip_steadiness.py`. A clip is level when
  its last two thirds differ by under 0.1.
- Flashes: `tools/block_luminance.py` on the MP4, then `tools/flash_count.py`. Give the whole-frame count, the
  most any block makes in a second, and the share of blocks over three a second. **Any clip over the limit is
  named at the top of the report**, so that nobody watches it unwarned (`CLAUDE.md`, hard rules).
- For the long clip: change in each two-second stretch, as a list.
- The card's memory at 1280 by 720, and at 640 by 360.

## Done when

- The report holds the table for every run, each with its command, or says plainly what could not be done
  and why.
- `docs/reports/GP-02/` holds strips made from `photo-360` only: five frames side by side (frames 0, 24, 48,
  72 and 95), labelled with their times, for `alone`, `published` and the two chosen ways, at both layers.
  Eight strips, each under 2 MB. Nothing made from the footage is in the repository.
- `uv run pytest tests/test_rules.py tests/test_progress.py` passes on the branch, the report shows in
  `git status` before it is committed, and the commit's author and committer are checked before the push.
- `gpu-findings` is pushed. Nothing is pushed to `main`.

## Report

`docs/reports/GP-02.md`, on `gpu-findings`. Clips over the flash limit first, if any. Then the table, the two
ways chosen and why, the repeat check, the long clip, the strips by path with what each shows, and anything
that went wrong or surprised. Verified and not verified are kept apart. End your turn with one line: the
report's commit, or a question.
