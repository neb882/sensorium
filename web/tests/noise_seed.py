"""Prints the seed of each effect of a profile that draws one, as JSON: noise_seed.py profile.json [seed] prints a
list with one entry for each effect of the profile, in its order: the seed for a visual-noise or a drifting effect
and null for any other, which is the shape of `seeds` in the page's render. The effects are not made here: the
renderer makes them (sensorium/render.py), and this only watches each constructor give back its seed, so the number
is the one the reference pictures were made with. The browser tests give it to the page."""

import json
import sys

import numpy as np

from sensorium.effects.drifting import Drifting
from sensorium.effects.visual_noise import VisualNoise
from sensorium.profile import load_profile
from sensorium.render import render

profile = load_profile(sys.argv[1])
render_seed = int(sys.argv[2]) if len(sys.argv) > 2 else 0

# The effects that draw a seed of their own from the renderer's stream when they are made.
DRAWING = (VisualNoise, Drifting)

drawn = []


def watch(effect_class):
    construct = effect_class.__init__

    def watching(self, context):
        construct(self, context)
        drawn.append(self.seed)

    effect_class.__init__ = watching


for effect_class in DRAWING:
    watch(effect_class)
frame = np.zeros((4, 4, 3), dtype=np.uint8)
list(render([frame], profile, 1.0, seed=render_seed))
# The renderer makes the effects in the profile's order, so the n-th effect that draws a seed drew the n-th seed.
seeds = iter(drawn)
print(json.dumps([next(seeds) if use.effect in DRAWING else None for use in profile.effects]))
