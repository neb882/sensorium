"""Prints how long the longest stroke of a drifting profile is and how many reads the Python takes along it, as
JSON: stroke_count.py profile.json width height [render_seed] prints {"seed", "longest", "reads"} for a still
picture of that size at intensity 1, through the first drifting effect of the profile. `longest` is the longest
stroke anywhere in the frame, in pixels, over the pixels the flow reaches, and `reads` is `max(3, ceil(2 * longest)
| 1)` as `Drifting.apply` works it out. The effect is not made here: the renderer makes it (sensorium/render.py),
and this only watches the fields it works out. The browser tests hold the page's count to this one."""

import json
import sys

import numpy as np

from sensorium.effects.drifting import Drifting
from sensorium.profile import load_profile
from sensorium.render import render

profile = load_profile(sys.argv[1])
width, height = int(sys.argv[2]), int(sys.argv[3])
render_seed = int(sys.argv[4]) if len(sys.argv) > 4 else 0

seen = {}
construct, fields = Drifting.__init__, Drifting.fields


def watch_init(self, context):
    construct(self, context)
    seen.setdefault("seed", self.seed)


def watch_fields(self, height, width, values, seconds):
    out = fields(self, height, width, values, seconds)
    _, _, sx, sy, weight = out
    seen["longest"] = float(np.hypot(sx, sy)[weight > 0.0].max())
    return out


Drifting.__init__, Drifting.fields = watch_init, watch_fields
list(render([np.zeros((height, width, 3), dtype=np.uint8)], profile, 1.0, seed=render_seed))
longest = seen["longest"]
print(json.dumps({"seed": seen["seed"], "longest": longest, "reads": max(3, int(np.ceil(2.0 * longest)) | 1)}))
