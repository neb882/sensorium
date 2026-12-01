# Measurement scripts

Scripts the orchestrator used to measure the reference videos (`docs/REFERENCES.md`, "What was measured from
the files"). They are not part of the `sensorium` package and have no tests. They need `ffmpeg` and NumPy.

| Script | What it writes |
|---|---|
| `frame_stats.py VIDEO OUT.npz` | For every frame: luminance, colourfulness, sharpness and the change from the frame before. |
| `block_luminance.py VIDEO OUT.npy` | The luminance of every frame on a grid of 32 by 18 blocks. |
| `flash_count.py BLOCKS.npy FPS` | Flashes counted from that grid, against the limit of three in a second. |

The flash count here is a first try. The measurement of flashing inside `sensorium` itself is not built yet.
