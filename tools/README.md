# Measurement scripts

Scripts the orchestrator used to measure the reference videos (`docs/REFERENCES.md`, "What was measured from
the files"). They are not part of the `sensorium` package and have no tests. They need `ffmpeg` and NumPy. `dream_try.py` and `dream_clip.py` need PyTorch, and `dream_clip.py` needs OpenCV as well (`opencv-python-headless`), in an environment of their own, not the project's.

| Script | What it writes |
|---|---|
| `frame_stats.py VIDEO OUT.npz` | For every frame: luminance, colourfulness, sharpness and the change from the frame before. |
| `block_luminance.py VIDEO OUT.npy` | The luminance of every frame on a grid of 32 by 18 blocks. |
| `flash_count.py BLOCKS.npy FPS` | Flashes counted from that grid, against the limit of three in a second. |
| `warp_pair.py FRAMES.gray W H LAG FIRST LAST STEP OUT.npz` | How far each patch of an altered frame has moved from the same frame of the unaltered footage, for footage that a video shows twice. |
| `warp_fine.py UNALTERED.gray ALTERED.gray OUT.npz` | The same for one pair of full-size frames, on a finer grid. |
| `dream_try.py PICTURE OUT_PREFIX` | A try of DeepDream at chosen layers, with the seconds each took and a hash of the pixels. It needs PyTorch, which sensorium does not, and is for measuring a machine (`docs/work-orders/GP-01-the-card-and-a-first-dream.md`). `--smallest` is the height of the coarsest size, `--repeatable` sets PyTorch's deterministic switches, `--weights-dir` keeps the weights out of the user's cache. |
| `dream_clip.py FRAMES_IN FRAMES_OUT --layer NAME` | A folder of PNG frames dreamed, with the last frame's dream carried along the picture's movement (Farneback flow) so that the dream holds still, or with `--no-carry` each on its own. `--later-steps` sets the steps of every frame after the first. Prints each frame's seconds and hash, then how much the clip boils and how much it still dreams. It needs PyTorch and OpenCV, and `dream_try.py` beside it. Its text says each step of the arithmetic (`docs/reports/TL-01.md`). |
| `clip_steadiness.py FRAMES_IN FRAMES_OUT` | For any pair of frame folders: how much the output boils (the change between output frames beyond the change between input frames) and how much it still dreams (output against input), in levels, with the second for each third of the clip. It needs only NumPy and Pillow, and `dream_clip.py` prints the same figures. |
| `make_test_clip.py PICTURE OUT_FOLDER` | Frames of a slow slide and enlargement across one still picture, for trying `dream_clip.py`. It needs only NumPy and Pillow. |

The flash count here is a first try. The measurement of flashing inside `sensorium` itself is not built yet.
