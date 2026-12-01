# Measurement scripts

Scripts the orchestrator used to measure the reference videos (`docs/REFERENCES.md`, "What was measured from
the files"). They are not part of the `sensorium` package and have no tests. They need `ffmpeg` and NumPy, and `dream_try.py` needs PyTorch.

| Script | What it writes |
|---|---|
| `frame_stats.py VIDEO OUT.npz` | For every frame: luminance, colourfulness, sharpness and the change from the frame before. |
| `block_luminance.py VIDEO OUT.npy` | The luminance of every frame on a grid of 32 by 18 blocks. |
| `flash_count.py BLOCKS.npy FPS` | Flashes counted from that grid, against the limit of three in a second. |
| `warp_pair.py FRAMES.gray W H LAG FIRST LAST STEP OUT.npz` | How far each patch of an altered frame has moved from the same frame of the unaltered footage, for footage that a video shows twice. |
| `warp_fine.py UNALTERED.gray ALTERED.gray OUT.npz` | The same for one pair of full-size frames, on a finer grid. |
| `dream_try.py PICTURE OUT_PREFIX` | A try of DeepDream at chosen layers, with the seconds each took and a hash of the pixels. It needs PyTorch, which sensorium does not, and is for measuring a machine (`docs/work-orders/GP-01-the-card-and-a-first-dream.md`). |

The flash count here is a first try. The measurement of flashing inside `sensorium` itself is not built yet.
