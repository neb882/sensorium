# GP-01: the card, and a first dream on it

> **Status 2026-12-01:** written, not started. It waits for the worker session to reach the owner's computer.

**Branch:** `gpu-findings`, from `main`. **For:** the worker on the owner's computer (`docs/PIPELINE.md`,
"The worker on the owner's computer"). **Budget:** one sitting. One download of about 3 GB (PyTorch built for
the card) and one of about 50 MB (the network's weights). Nothing else.

## Decides

Whether network methods are workable on the owner's graphics card, and how fast. The research the owner asked
for (`docs/research/neural-models/report.md`) says a dream costs seconds a frame and gives no measured figure
for a card like this one. On the cloud machine's four shared processor cores one 640 by 360 frame took 70 to
180 seconds (measured by the orchestrator, 2026-12-01). The answer sets what the next orders can ask for:
stills only, short clips, or more. It also makes the first pictures for a look test of DeepDream beside the
built effects.

No network, no weights and none of PyTorch enters the repository in this order.

## Files

May touch, in the checkout on the owner's computer: `out/` (ignored by git: the environment, the weights'
cache if it can be put there, every picture made), a new `docs/reports/GP-01.md` and `docs/reports/GP-01/`.

May not touch: everything else. No file under `sensorium/`, `web/`, `tests/` or `tools/` is changed. If
`tools/dream_try.py` does not run on the card as it is, stop and report the error.

## Do

1. Say what the machine is, from its own tools, each with the command used: the card's name, its memory and
   its driver (`nvidia-smi`); the operating system; the processor's core count and the memory; free disk
   space where the checkout is; and whether `git`, `uv`, `python` and `ffmpeg` are on the path, with their
   versions. Do not write the computer's name, the user's name or any folder path that holds either into the
   report (`CLAUDE.md`, "No personal details"; a test scans for them).
2. If `uv`, `git` or `python` is missing, stop and report which. Do not install them: that is the owner's to
   do. `ffmpeg` is not needed by this order; say whether it is there.
3. Run the project's own tests once, as they are: `uv sync --locked`, then `uv run pytest`. Report the last
   line and the time. The video and sound tests fail without `ffmpeg`: if that is the only cause, say so and
   go on. Report any other failure and go on. [The hashes on record have only been run on Linux. Whether they
   hold on this machine is worth knowing, and nothing here depends on it.]
4. Make an environment of its own for the network, inside `out/`: `uv venv out/gpu-env`, then install
   `torch`, `torchvision`, `pillow` and `numpy` into it with `uv pip install --python out/gpu-env ...`, using
   the build of PyTorch for the card's CUDA version that pytorch.org names for this operating system. Report
   the exact command and the versions installed. Confirm the card is used: `torch.cuda.is_available()` is
   true and `torch.cuda.get_device_name(0)` names the card.
5. Make the two synthetic test pictures: `uv run sensorium synth scene out/scene.png` and the same for
   `chart`. Make each at 640 by 360 and at 1920 by 1080 as well, by resizing `scene.png` with Pillow in the
   new environment (the synthetic pictures are small).
6. Fetch one photograph that is free to use, to stand in for footage: a landscape or a room with texture in
   it (foliage, stone, cloth), with no people in it, under CC0 or in the public domain, from Wikimedia
   Commons. Keep it in `out/`. Write its page's address, its author as the page gives it, and its licence
   into the report. Resize a copy to 1920 by 1080 and to 640 by 360.
7. Run `tools/dream_try.py` with the new environment's Python, with `--repeat 3`, on the card:
   - the `scene` and the photograph at 640 by 360 and at 1920 by 1080;
   - layers `inception3b`, `inception4c` and `inception4e`;
   - the defaults (10 steps, 4 sizes), and once more on the photograph at 1920 by 1080 with `--steps 30`.
   Then once on the processor (`--device cpu`), for the photograph at 640 by 360 only, layer `inception4c`.
8. Look at every picture made. Say in a sentence each what it shows, in plain words (what is drawn where).
   Do not say whether any of it resembles what a person sees: that is nobody's to judge here.

## Measure

- Seconds for each run, as the script prints them, in a table: picture, size, layer, steps, device, the three
  times. The first run on the card includes its warm-up: give all three and say which you would quote.
- Whether the three runs of one setting give the same pixels (the script prints a hash). On the card, and on
  the processor.
- The card's memory in use at the largest size (`nvidia-smi` while it runs, or
  `torch.cuda.max_memory_allocated()`).
- From the time for one frame: how long a 10 second clip at 24 frames a second would take at each size, worked
  out, not run.

## Done when

- The report holds every item of "Do" and "Measure" with its command and output, or says plainly what could
  not be done and why.
- `docs/reports/GP-01/` holds, as PNG files: the photograph at 640 by 360 (with its source and licence in the
  report), its dream at each of the three layers at 640 by 360, the `scene`'s dream at the three layers, and
  one 1920 by 1080 dream of the photograph reduced to 960 by 540. No file is larger than 2 MB. No picture
  shows a person.
- `uv run pytest tests/test_rules.py tests/test_progress.py` passes on the branch.
- The branch `gpu-findings` is pushed. Nothing is pushed to `main`.

## Report

`docs/reports/GP-01.md`, on `gpu-findings`. The machine, the commands, the tables, the pictures by path with
what each shows, and anything that went wrong. Verified and not verified are kept apart. End your turn with
one line: the report's commit, or a question.
