"""The flashing of a folder of frames, for the test video's tests (WB-15), printed as JSON: testclip_flash.py FOLDER FPS.

Prints `sensorium.flash.count` of the frames (sorted by name) at FPS, and every swing of every block as [frame, block,
direction], the block numbered rows first (row * 32 + column) and the direction +1 for a rise and -1 for a fall, as
`plain_directions` of flash_series.py finds them. The test video's frames show only a CC0 photograph and a disc.
"""

import json
import sys
from pathlib import Path

import numpy as np

from sensorium import flash, io


def run(argv):
    folder, fps = Path(argv[0]), float(argv[1])
    from flash_series import plain_directions  # the helper beside this one

    files = sorted(folder.glob("*.png"))
    luminance = np.array([flash.block_luminance(io.read_image(file)) for file in files])
    result = flash.count(luminance, fps=fps)
    flat = luminance.reshape(len(files), -1)
    swings = []
    for block in range(flat.shape[1]):
        for frame, direction in enumerate(plain_directions(list(flat[:, block]))):
            if direction:
                swings.append([frame, block, direction])
    swings.sort()
    return (
        json.dumps(
            {
                "count": {
                    "frames": result.frames,
                    "worst_area": result.worst_area,
                    "worst_area_at": result.worst_area_at,
                    "worst_block": result.worst_block,
                    "worst_block_at": result.worst_block_at,
                    "worst_share": result.worst_share,
                    "whole_frame": result.whole_frame,
                    "over": bool(result.over),
                    "over_area": bool(result.over_area),
                },
                "swings": swings,
            }
        )
        + "\n"
    )


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
