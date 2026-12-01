"""Prints the seed that visual noise draws when the renderer makes it, as JSON: noise_seed.py profile.json [seed]
prints a list with one entry for each effect of the profile, in its order: the seed for a visual-noise effect and
null for any other, which is the shape of `seeds` in the page's render. The effect is not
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
# The renderer makes the effects in the profile's order, so the n-th visual noise drew the n-th seed.
seeds = iter(drawn)
print(json.dumps([next(seeds) if use.effect is VisualNoise else None for use in profile.effects]))
