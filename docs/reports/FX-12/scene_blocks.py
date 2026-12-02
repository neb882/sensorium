"""6 seconds of the `scene` at 640 by 360 and 24 frames a second through the test profile at intensity 1, as the
luminance of each block of a 32 by 18 grid, for `tools/flash_count.py`. Run from the repository root:

    uv run python docs/reports/FX-12/scene_blocks.py OUT.npy
    uv run python tools/flash_count.py OUT.npy 24
"""

import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))

from sensorium import synth  # noqa: E402
from sensorium.colour import LUMINANCE, srgb_to_linear  # noqa: E402
from sensorium.profile import load_profile  # noqa: E402
from sensorium.render import render  # noqa: E402

profile = load_profile(ROOT / "tests/profiles/nystagmus.json")
frames = render([synth.scene(640, 360)] * 144, profile, 1.0, fps=24.0)
rows = []
for frame in frames:
    lum = srgb_to_linear(frame.astype(np.float64) / 255.0) @ LUMINANCE
    rows.append(lum.reshape(18, 20, 32, 20).mean(axis=(1, 3)))
np.save(sys.argv[1], np.array(rows, np.float32))
print(len(rows))
