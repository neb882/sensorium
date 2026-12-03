"""Prints the seed of each effect of a profile that draws one, as JSON: noise_seed.py profile.json [seed] prints a
list with one entry for each effect of the profile, in its order: the seed for a visual-noise, a visual-haze (FX-23), a
drifting, a nystagmus, a symmetrical-texture-repetition, a colour-shifting, an external-hallucination, a frame-rate-suppression, a blinks or a jolts effect (FX-30), a dark-edge (FX-31) or a scenery-slicing (FX-32) effect and null for any other, which is the shape of `seeds` in the page's render. The effects are not made here: the
renderer makes them (sensorium/render.py), and this only watches each constructor give back its seed, so the number
is the one the reference pictures were made with. The browser tests give it to the page."""

import json
import sys

import numpy as np

from sensorium.effects.blinks import Blinks
from sensorium.effects.colour_shifting import ColourShifting
from sensorium.effects.dark_edge import DarkEdge
from sensorium.effects.drifting import Drifting
from sensorium.effects.external_hallucination import ExternalHallucination
from sensorium.effects.frame_rate_suppression import FrameRateSuppression
from sensorium.effects.jolts import Jolts
from sensorium.effects.nystagmus import Nystagmus
from sensorium.effects.scenery_slicing import ScenerySlicing
from sensorium.effects.symmetrical_texture_repetition import SymmetricalTextureRepetition
from sensorium.effects.visual_haze import VisualHaze
from sensorium.effects.visual_noise import VisualNoise
from sensorium.profile import load_profile
from sensorium.render import render

# The effects that draw a seed of their own from the renderer's stream when they are made.
DRAWING = (VisualNoise, VisualHaze, Drifting, Nystagmus, SymmetricalTextureRepetition, ColourShifting, ExternalHallucination, FrameRateSuppression, Blinks, Jolts, DarkEdge, ScenerySlicing)


def run(argv):
    profile = load_profile(argv[0])
    render_seed = int(argv[1]) if len(argv) > 1 else 0
    drawn = []
    constructors = {effect_class: effect_class.__init__ for effect_class in DRAWING}

    def watch(effect_class):
        construct = constructors[effect_class]

        def watching(self, context):
            construct(self, context)
            drawn.append(self.seed)

        effect_class.__init__ = watching

    # The patch is undone in `finally`, so that a second request in the same process sees the classes as they were.
    try:
        for effect_class in DRAWING:
            watch(effect_class)
        frame = np.zeros((4, 4, 3), dtype=np.uint8)
        list(render([frame], profile, 1.0, seed=render_seed))
    finally:
        for effect_class, construct in constructors.items():
            effect_class.__init__ = construct
    # The renderer makes the effects in the profile's order, so the n-th effect that draws a seed drew the n-th seed.
    seeds = iter(drawn)
    return json.dumps([next(seeds) if use.effect in DRAWING else None for use in profile.effects]) + "\n"


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
