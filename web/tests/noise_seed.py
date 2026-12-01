"""Prints the seed that visual noise draws when the renderer makes it, as JSON: noise_seed.py profile.json [seed]
prints a list with one number for each visual-noise effect in the profile, in the profile's order. The effect is not
made here: the renderer makes it (sensorium/render.py), and this only watches the effect's constructor give back
its seed, so the number is the one the reference pictures were made with. The browser tests give it to the page."""

import json
import sys

import numpy as np

from sensorium.effects.visual_noise import VisualNoise
from sensorium.profile import load_profile
from sensorium.render import render

profile = load_profile(sys.argv[1])
render_seed = int(sys.argv[2]) if len(sys.argv) > 2 else 0

drawn = []
construct = VisualNoise.__init__


def watch(self, context):
    construct(self, context)
    drawn.append(self.seed)


VisualNoise.__init__ = watch
frame = np.zeros((4, 4, 3), dtype=np.uint8)
list(render([frame], profile, 1.0, seed=render_seed))
print(json.dumps(drawn))
