"""Prints what nystagmus.py works out once a frame, as JSON, for the browser tests to hold the page's script to:

    nystagmus_numbers.py reads L L L ...            the number of reads for each blur length (pixels)
    nystagmus_numbers.py place SEED RATE SPEED UNEVENNESS S S S ...
                                                     for each second S: [beat n, how far through u, place, own speed]
    nystagmus_numbers.py span W H W H ...            the fitted height for each width and height
    nystagmus_numbers.py hash CX CY N SEED K ...     grain_hash of each five numbers (five at a time)

The page's own copies of these (web/effects/nystagmus.js, web/lib/hash.js) are held to this output.
"""

import json
import sys

from sensorium.effects.nystagmus import beat, place, reads, span
from sensorium.lattice import grain_hash


def run(argv):
    mode, rest = argv[0], argv[1:]
    if mode == "reads":
        out = [reads(float(v)) for v in rest]
    elif mode == "place":
        seed, rate, speed, unevenness = int(rest[0]), float(rest[1]), float(rest[2]), float(rest[3])
        out = []
        for text in rest[4:]:
            seconds = float(text)
            n, u = beat(seconds, rate)
            where, own = place(seconds, speed, rate, unevenness, seed)
            out.append([n, u, where, own])
    elif mode == "span":
        numbers = [int(v) for v in rest]
        out = [span(numbers[i + 1], numbers[i]) for i in range(0, len(numbers), 2)]
    elif mode == "hash":
        numbers = [int(v) for v in rest]
        out = [int(grain_hash(*numbers[i : i + 5])) for i in range(0, len(numbers), 5)]
    else:
        raise ValueError(f"unknown mode {mode}")
    return json.dumps(out) + "\n"


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
