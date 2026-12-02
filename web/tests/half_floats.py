"""The Python's render with 16-bit floats between effects, for WB-22's report; `npm test` does not run it:

    half_floats.py FRAMES PROFILE INTENSITY FPS FRAME X Y

Until WB-22 the page kept each effect's output in an RGBA16F texture, where the Python keeps 64-bit floats. This renders
frames 0 to FRAME of the folder FRAMES (a folder render's order and times, frame n at n / FPS seconds, seed 0, as
`sensorium render FOLDER --fps FPS` gives) through PROFILE at INTENSITY twice with the package's own `render`: as it is,
and with each effect's output rounded to 16-bit floats (NumPy's float16, round to nearest even) before anything reads it,
the last effect's too, as the page's last texture was. FRAMES may instead be a picture, which is rendered as a still
(FPS and FRAME are then ignored). Each effect class of the profile has its `apply` wrapped while it runs, and put back
after, whatever happens.

Prints JSON: {"x", "y", "python": the pixel at x, y as `sensorium render` gives it, "half": the pixel with 16-bit floats
between effects, "largest": the largest difference between the two renders of that frame in any channel, in levels}.
The frames are the test video's, which show only a CC0 photograph and a yellow disc, or a synthetic picture.
"""

import json
import sys
from pathlib import Path

import numpy as np

from sensorium import io
from sensorium.profile import load_profile
from sensorium.render import render


def _frames(source, last):
    source = Path(source)
    if source.is_dir():
        return list(io.read_frames(io.frame_paths(source)[: last + 1]))
    return [io.read_image(source)]


def _render(frames, profile, intensity, fps):
    done = None
    for done in render(frames, profile, intensity, fps=fps, seed=0, allow_flicker=True):
        pass
    return done.astype(np.int64)


def run(argv):
    source, profile_file, intensity, fps, last, x, y = argv[:7]
    intensity, last, x, y = float(intensity), int(last), int(x), int(y)
    profile = load_profile(profile_file)
    frames = _frames(source, last)
    fps = float(fps) if Path(source).is_dir() else None

    python = _render(frames, profile, intensity, fps)

    classes = {use.effect for use in profile.effects}
    originals = {effect_class: effect_class.apply for effect_class in classes}
    own = {effect_class for effect_class in classes if "apply" in vars(effect_class)}

    def rounding(apply):
        def wrapped(self, frame, values, info):
            return apply(self, frame, values, info).astype(np.float16).astype(np.float64)

        return wrapped

    try:
        for effect_class, apply in originals.items():
            effect_class.apply = rounding(apply)
        half = _render(frames, profile, intensity, fps)
    finally:
        for effect_class, apply in originals.items():
            if effect_class in own:
                effect_class.apply = apply
            else:
                del effect_class.apply

    return json.dumps({
        "x": x,
        "y": y,
        "python": python[y, x].tolist(),
        "half": half[y, x].tolist(),
        "largest": int(np.abs(python - half).max()),
    }) + "\n"


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
