"""The block luminance of sensorium.flash for the browser tests of the page's own (WB-09), printed as JSON.

    blocks.py png FILE             the 18 by 32 blocks of a picture file, as a flat list of 576 numbers, rows first
    blocks.py raw FILE W H         the same for raw RGBA bytes (alpha dropped), as the page returns a frame
    blocks.py make KIND W H FILE   writes a synthetic test picture, KIND chart or scene, at that size
    blocks.py grey FOLDER N V W H  writes N frames of one grey (value V, 0 to 255), W by H, as 0000.png, 0001.png, ...
    blocks.py series FOLDER FPS    the flashing of a folder of frames at FPS: block 0's luminance in each frame, whether
                                   every block holds the same series, `flash.count` of the clip, and the frames at which
                                   block 0 swings, each with its direction
    blocks.py fine FILE            the fine count's cells of a picture file (FL-06): {rows, columns, values}, rows first
    blocks.py stripes W PHASE      the fine count (`flash.measure`) of upright stripes W pixels wide, shifted by PHASE, on a
                                   frame 1080 by 512, reversing every frame for 31 frames at 30 a second: {share, area, over}
"""

import json
import sys
from pathlib import Path

import numpy as np

from sensorium import flash, io, synth


def run(argv):
    """What the command prints for these arguments, as text (the browser tests' one Python process calls it)."""
    mode, *args = argv
    if mode == "png":
        return json.dumps(flash.block_luminance(io.read_image(args[0])).ravel().tolist()) + "\n"
    elif mode == "raw":
        path, width, height = args[0], int(args[1]), int(args[2])
        rgba = np.fromfile(path, dtype=np.uint8).reshape(height, width, 4)
        return json.dumps(flash.block_luminance(np.ascontiguousarray(rgba[..., :3])).ravel().tolist()) + "\n"
    elif mode == "make":
        kind, width, height, path = args[0], int(args[1]), int(args[2]), args[3]
        io.write_image(path, {"chart": synth.chart, "scene": synth.scene}[kind](width, height))
        return ""
    elif mode == "grey":
        folder, count, value, width, height = Path(args[0]), int(args[1]), int(args[2]), int(args[3]), int(args[4])
        folder.mkdir(parents=True, exist_ok=True)
        for index in range(count):
            io.write_image(folder / f"{index:04d}.png", np.full((height, width, 3), value, np.uint8))
        return ""
    elif mode == "series":
        from flash_series import plain_directions  # the helper beside this one: the direction of each swing

        files = sorted(Path(args[0]).glob("*.png"))
        fps = float(args[1])
        luminance = np.array([flash.block_luminance(io.read_image(file)) for file in files])
        result = flash.count(luminance, fps=fps)
        first = luminance[:, 0, 0]
        return (
            json.dumps(
                {
                    "luminance0": first.tolist(),
                    "identical": bool((luminance == luminance[:, :1, :1]).all()),
                    "count": {
                        "frames": result.frames,
                        "worst_area": result.worst_area,
                        "worst_area_at": result.worst_area_at,
                        "worst_block": result.worst_block,
                        "worst_share": result.worst_share,
                        "whole_frame": result.whole_frame,
                        "over": bool(result.over),
                        "over_area": bool(result.over_area),
                    },
                    "swings0": [[i, d] for i, d in enumerate(plain_directions(list(first))) if d],
                }
            )
            + "\n"
        )
    elif mode == "fine":
        image = io.read_image(args[0])
        rows, columns = flash.fine_grid(*image.shape[:2])
        cells = flash._grid_mean(flash._luminance(image), (rows, columns))
        return json.dumps({"rows": rows, "columns": columns, "values": cells.ravel().tolist()}) + "\n"
    elif mode == "stripes":
        width, phase = int(args[0]), int(args[1])
        lit = (np.arange(512)[None, :] + phase) // width % 2 == 1
        white = np.broadcast_to(np.where(lit[..., None], np.uint8(255), np.uint8(0)), (1080, 512, 3))
        result = flash.measure((white if i % 2 else 255 - white for i in range(31)), 30)
        return json.dumps({"share": result.fine_share, "area": result.fine_area, "over": bool(result.fine_over)}) + "\n"
    else:
        raise SystemExit(f"unknown mode {mode}")


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
