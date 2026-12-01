"""The hashes of the test pictures and of renders made from them.

A hash that moves means pixels moved. If that was meant, look at the new frames, then write the new hashes
with `SENSORIUM_UPDATE_GOLDEN=1 uv run pytest tests/test_golden.py` and say why in the commit. The hashes were
made on one machine and CI checks them on another: that is the check that a render does not depend on the
machine.
"""

import hashlib
import json
import os

import numpy as np

from conftest import ROOT
from sensorium import synth
from sensorium.profile import load_profile
from sensorium.render import render

GOLDEN = ROOT / "tests/golden.json"


def digest(frames) -> str:
    h = hashlib.sha256()
    for frame in frames:
        frame = np.ascontiguousarray(frame)
        h.update(repr((frame.shape, str(frame.dtype))).encode())
        h.update(frame.tobytes())
    return h.hexdigest()


def cases() -> dict[str, str]:
    example = load_profile(ROOT / "tests/profiles/example.json")
    made = {
        "chart": digest([synth.chart()]),
        "scene": digest([synth.scene()]),
        "disc": digest(synth.disc()),
    }
    for intensity in (0.25, 0.5, 1.0):
        made[f"chart, example, {intensity}"] = digest(render([synth.chart()], example, intensity))
        made[f"scene, example, {intensity}"] = digest(render([synth.scene()], example, intensity))
    made["disc, example, 1.0, 24 fps"] = digest(render(synth.disc(), example, 1.0, fps=24))
    return made


def test_the_test_pictures_and_their_renders_have_the_pixels_on_record():
    made = cases()
    if os.environ.get("SENSORIUM_UPDATE_GOLDEN") == "1":
        GOLDEN.write_text(json.dumps(made, indent=2) + "\n", encoding="utf8")
    assert made == json.loads(GOLDEN.read_text(encoding="utf8"))
