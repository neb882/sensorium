"""6 seconds of the `scene` at 640 by 360 and 24 frames a second through the test profile at intensity 1, counted with
`sensorium.flash` (the count `uv run sensorium flash` makes). Run from the repository root:

    uv run python docs/reports/FX-12/scene_flash.py
"""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))

from sensorium import flash, synth  # noqa: E402
from sensorium.profile import load_profile  # noqa: E402
from sensorium.render import render  # noqa: E402

profile = load_profile(ROOT / "tests/profiles/nystagmus.json")
frames = render([synth.scene(640, 360)] * 144, profile, 1.0, fps=24.0)
result = flash.measure(frames, 24.0)
print(f"frames {result.frames}, at 24 frames a second")
print(f"most flashes any one block makes in a second: {result.worst_block:.1f}, in the second from {result.worst_block_at:.2f} s")
print(f"largest share of blocks with more than {flash.LIMIT:g} flashes in one second: {100 * result.worst_share:.1f}%, in the second from {result.worst_share_at:.2f} s")
print(f"most flashes of the whole frame in a second: {result.whole_frame:.1f}")
print(f"the area rule: {'broken' if result.over_area else 'kept'}; a block over the limit: {'yes' if result.over else 'no'}")
