"""The Python's render of a still picture at a moment in a clip: render_at.py PICTURE PROFILE INTENSITY SECONDS OUT [SEED [RISE [FALL LENGTH]]].

The renderer gives a still picture the time 0, and a clip's frame n the time n / fps. To get the picture at another
moment this makes a clip of two copies of it at 1 / SECONDS frames a second and writes the second frame, which the
renderer draws at SECONDS. SECONDS 0 is the still picture. The browser tests use it for the effects that move over time.
RISE (seconds, 0 for none) is the render's come-up (`--rise`): the frame at SECONDS is drawn at INTENSITY times the climb's share
at that moment, with the steady parameters at INTENSITY (WB-30). FALL and LENGTH (seconds) are its come-down (`--fall`) over the
last FALL seconds of a clip LENGTH seconds long (WB-38)."""

import sys

from sensorium import io
from sensorium.profile import load_profile
from sensorium.render import render


def run(argv):
    picture, profile, intensity, seconds, out = argv[:5]
    seed = int(argv[5]) if len(argv) > 5 else 0
    rise = float(argv[6]) if len(argv) > 6 else 0.0
    fall = float(argv[7]) if len(argv) > 7 else 0.0
    length = float(argv[8]) if len(argv) > 8 else None
    frame = io.read_image(picture)
    seconds = float(seconds)
    if seconds == 0 and rise > 0:
        done = frame  # the climb starts from nothing: the picture itself
    elif seconds == 0:
        done = next(iter(render([frame], load_profile(profile), float(intensity), seed=seed)))
    else:
        done = list(render([frame, frame], load_profile(profile), float(intensity), seed=seed, fps=1.0 / seconds, rise=rise, fall=fall, length=length))[1]
    io.write_image(out, done)
    return ""


if __name__ == "__main__":
    run(sys.argv[1:])
