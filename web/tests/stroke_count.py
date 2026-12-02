"""Prints how long the longest stroke of a drifting profile is and how many reads the Python takes along it, as
JSON: stroke_count.py profile.json width height [render_seed] [--seed N] [--fields-only] prints {"seed", "longest",
"reads", "at", "longest_outside_last_blocks", "reads_outside_last_blocks"} for a still picture of that size at
intensity 1, through the first drifting effect of the profile. `longest` is the longest stroke anywhere in the
frame, in pixels, over the pixels the flow reaches, and `reads` is `max(3, ceil(2 * longest) | 1)` as
`Drifting.apply` works it out. `at` is [x, y] of the pixel that has it. `longest_outside_last_blocks` is the longest
stroke over the pixels that a reduction on the card would miss if it dropped the last partial block of its second
and later passes (the pixels from x = floor(ceil(width / 16) / 16) * 256 across, or from the same down in y), with
the reads it would give.

The effect is not made here when the renderer need not make it: the renderer makes it (sensorium/render.py), and
this only watches the fields it works out. With `--seed N` the effect's seed is set to N after it is made, and with
`--fields-only` the picture is not rendered, only the fields are worked out (a render of a large picture with
strokes takes minutes; the fields take a second). The browser tests hold the page's count to this one."""

import json
import sys

import numpy as np

from sensorium.effects import Context
from sensorium.effects.drifting import Drifting
from sensorium.profile import load_profile
from sensorium.render import render


def reads(longest):
    return max(3, int(np.ceil(2.0 * longest)) | 1)


def run(argv):
    argv = list(argv)
    args = [a for a in argv if not a.startswith("--")]
    flags = [a for a in argv if a.startswith("--")]
    seed_override = None
    if "--seed" in argv:
        seed_override = int(argv[argv.index("--seed") + 1])
        args.remove(str(seed_override))
    profile = load_profile(args[0])
    width, height = int(args[1]), int(args[2])
    render_seed = int(args[3]) if len(args) > 3 else 0

    seen = {}
    construct, fields = Drifting.__init__, Drifting.fields

    def watch_init(self, context):
        construct(self, context)
        if seed_override is not None:
            self.seed = seed_override
        seen.setdefault("seed", self.seed)

    def watch_fields(self, height, width, values, seconds):
        out = fields(self, height, width, values, seconds)
        _, _, sx, sy, weight = out
        stroke = np.where(weight > 0.0, np.hypot(sx, sy), 0.0)
        seen["longest"] = float(stroke.max())
        y, x = np.unravel_index(int(stroke.argmax()), stroke.shape)
        seen["at"] = [int(x), int(y)]
        # What a reduction that dropped the last partial block of each pass after the first would still see.
        keep_x = (-(-width // 16)) // 16 * 256
        keep_y = (-(-height // 16)) // 16 * 256
        inside = stroke[: keep_y or height, : keep_x or width]
        seen["outside"] = float(inside.max())
        return out

    # The patch is undone in `finally`, so that a second request in the same process sees the class as it was.
    try:
        Drifting.__init__, Drifting.fields = watch_init, watch_fields
        if "--fields-only" in flags:
            use = profile.effects[0]
            effect = use.effect(Context(width, height, None, np.random.default_rng(render_seed)))
            effect.fields(height, width, use.values(1.0, 0.0, 1.0), 0.0)
        else:
            list(render([np.zeros((height, width, 3), dtype=np.uint8)], profile, 1.0, seed=render_seed))
    finally:
        Drifting.__init__, Drifting.fields = construct, fields

    return (
        json.dumps(
            {
                "seed": seen["seed"],
                "longest": seen["longest"],
                "reads": reads(seen["longest"]),
                "at": seen["at"],
                "longest_outside_last_blocks": seen["outside"],
                "reads_outside_last_blocks": reads(seen["outside"]),
            }
        )
        + "\n"
    )


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
