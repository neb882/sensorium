"""Clips of frames for the browser tests of tracers, made at test time and committed nowhere.

    clips.py invert SRC DST        every channel of each frame of SRC inverted, written to DST
    clips.py pan DST               24 frames of 160 by 120 cut from synth.scene(320, 120), moved 2 pixels to the left each frame
    clips.py from SRC DST START    the frames of SRC from number START on, written to DST as 0000.png, 0001.png, ...
    clips.py raw FOLDER            the frames of FOLDER as the Python renderer reads them: three little-endian 32-bit
                                   numbers (count, width, height), then each frame's RGB bytes
"""

import struct
import sys
from pathlib import Path

import numpy as np

from sensorium import io, synth


def frames_of(folder):
    return sorted(Path(folder).glob("*.png"))


def write(folder, frames):
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    for index, frame in enumerate(frames):
        io.write_image(folder / f"{index:04d}.png", frame)



def run(argv):
    mode, *args = argv
    if mode == "invert":
        source, target = args
        write(target, [255 - io.read_image(file) for file in frames_of(source)])
    elif mode == "pan":
        (target,) = args
        scene = synth.scene(320, 120)
        write(target, [np.ascontiguousarray(scene[:, 2 * n : 2 * n + 160]) for n in range(24)])
    elif mode == "from":
        source, target, start = args
        write(target, [io.read_image(file) for file in frames_of(source)[int(start) :]])
    elif mode == "raw":
        (folder,) = args
        pictures = [io.read_image(file) for file in frames_of(folder)]
        height, width, _ = pictures[0].shape
        return struct.pack("<III", len(pictures), width, height) + b"".join(p.tobytes() for p in pictures)
    else:
        raise SystemExit(f"unknown mode {mode}")
    return b""


if __name__ == "__main__":
    sys.stdout.buffer.write(run(sys.argv[1:]))
