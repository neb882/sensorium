"""The flashing of block luminance that the page drew, counted by the package (WB-10's tests).

    uv run web/tests/guardcount.py FILE

FILE holds JSON: {"times": [the second of each frame], "frames": [[576 numbers, rows first] for each frame]}. Prints, as
JSON, `sensorium.flash.count` of them: frames, worst_area, worst_area_at, worst_block, worst_block_at, worst_share, whole_frame, over, over_area.
"""

import json
import sys

import numpy as np

from sensorium import flash


def run(argv):
    """What the command prints for these arguments, as text (the browser tests' one Python process calls it)."""
    (path,) = argv
    with open(path) as handle:
        data = json.load(handle)
    luminance = np.array(data["frames"], dtype=np.float64).reshape(-1, *flash.GRID)
    result = flash.count(luminance, times=np.array(data["times"], dtype=np.float64))
    return (
        json.dumps(
            {
                "frames": result.frames,
                "worst_area": result.worst_area,
                "worst_area_at": result.worst_area_at,
                "worst_block": result.worst_block,
                "worst_block_at": result.worst_block_at,
                "worst_share": result.worst_share,
                "whole_frame": result.whole_frame,
                "over": bool(result.over),
                "over_area": bool(result.over_area),
            }
        )
        + "\n"
    )


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
