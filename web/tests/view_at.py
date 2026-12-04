"""The Python's view of a profile's blinks over a clip, for the page's test of `viewClosed` (WB-40 round 2).

view_at.py PROFILE INTENSITY FALL SIZE RATE prints the seed the Python's picture gives its first `blinks` effect, then, one a
line with `repr`, `view_closed` at each of SIZE samples at RATE, with the come-down FALL seconds long and the clip SIZE / RATE
seconds long, as `render_sound` asks for it."""

import sys

import numpy as np

from sensorium.effects import Context
from sensorium.effects.blinks import Blinks, view_closed
from sensorium.profile import load_profile
from sensorium.render import effect_stream


def run(argv):
    profile = load_profile(argv[0])
    intensity, fall, size, rate = float(argv[1]), float(argv[2]), int(argv[3]), int(argv[4])
    place = next(i for i, use in enumerate(profile.effects) if use.effect.name == Blinks.name)
    seed = Blinks(Context(1, 1, 1.0, np.random.default_rng(effect_stream(0, place, Blinks.name)))).seed
    view = view_closed(profile, intensity, np.arange(size) / rate, seed=0, fall=fall, length=size / rate)
    return "\n".join([str(seed), *(repr(float(v)) for v in view)])


if __name__ == "__main__":
    print(run(sys.argv[1:]))
