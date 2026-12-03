"""The near ties of tracers' kept test in a Python render, for the test video's tests (WB-15), printed as JSON:

    tracer_ties.py FOLDER PROFILE INTENSITY FPS [MARGIN]

Renders the folder of frames through the profile at FPS with the package's own `render` (seed 0, as `sensorium render`
gives), with `Tracers.apply` wrapped. Before each call the wrapper works out the two sides of the effect's kept test from
the effect's own ground and trail, as `sensorium/effects/tracers.py` does: A, the faded trail's squared distance from the
ground, and B, the frame's. A pixel is a near tie in a frame when |A - B| <= MARGIN * max(A, B) (MARGIN 1e-5 unless given)
and max(A, B) is above 0: where both are 0 the trail, the frame and the ground are one colour, and keeping or not gives
the same picture. After the call it checks that the trail the effect stored is the one its kept test, `A > B`, gives, so
that this copy of the test cannot drift from the effect's; a difference ends the run with an error. With `soft` above 0
(FX-39) the stored trail is checked against the band's rule, with the effect's own `weight`, and a near tie no longer flips
a pixel; the ties are still listed.

Prints {"margin", "frames": [for each frame, the [x, y] of its near ties], "pixels": the pixels of a frame, "decided":
the decisions checked}. The frames are the test video's, which show only a CC0 photograph and a yellow disc.
"""

import json
from pathlib import Path
import sys

import numpy as np

from sensorium import io
from sensorium.colour import srgb_to_linear
from sensorium.effects.tracers import GROUND_HALF_LIFE, Tracers, weight
from sensorium.profile import load_profile
from sensorium.render import render


def run(argv):
    folder, profile, intensity, fps = argv[0], argv[1], float(argv[2]), float(argv[3])
    margin = float(argv[4]) if len(argv) > 4 else 1e-5
    ties = []
    decided = [0]
    original = Tracers.apply

    def watching(self, frame, values, info):
        expected = None
        if self.context.fps is not None and self.ground is not None:
            linear = srgb_to_linear(frame)
            seconds = 1.0 / self.context.fps
            ground = self.ground + (linear - self.ground) * (1.0 - 0.5 ** (seconds / GROUND_HALF_LIFE))
            faded = ground + (self.trail - ground) * 0.5 ** (seconds / values["persistence"])
            a = ((faded - ground) ** 2).sum(axis=-1)
            b = ((linear - ground) ** 2).sum(axis=-1)
            most = np.maximum(a, b)
            near = (np.abs(a - b) <= margin * most) & (most > 0)
            ys, xs = np.nonzero(near)
            ties.append([[int(x), int(y)] for x, y in zip(xs, ys)])
            if values["soft"] > 0.0:
                # With a band (FX-39) the trail moves to the frame by the band's weight, and nothing flips on a tie.
                back = weight(faded, linear, ground, values["soft"])[..., None]
                expected = (1.0 - back) * faded + back * linear
            else:
                expected = np.where((a > b)[..., None], faded, linear)
        else:
            ties.append([])
        out = original(self, frame, values, info)
        if expected is not None:
            if not np.array_equal(self.trail, expected):
                raise AssertionError(f"frame {info.index}: the trail tracers stored is not the one this copy of its kept test gives")
            decided[0] += 1
        return out

    Tracers.apply = watching
    try:
        frames = io.read_frames(io.frame_paths(Path(folder)))
        shape = None
        for done in render(frames, load_profile(profile), intensity, fps=fps, seed=0):
            shape = done.shape
    finally:
        Tracers.apply = original
    return json.dumps({"margin": margin, "frames": ties, "pixels": int(shape[0] * shape[1]), "decided": decided[0]}) + "\n"


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
