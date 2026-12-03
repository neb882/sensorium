"""The hashes of the test pictures, and of renders of them through every profile in tests/profiles/ and through
web/profiles/ketamine.json, the first version of the ketamine profile, which does not change. The page's drafts in
web/profiles/ are tuned in place and have no hashes (HK-02, `docs/PLAN.md`): repeatability is a property of the
effects, and their hashes guard it.

Each profile has its own file of hashes, `tests/golden/<profile>.json`, so that two orders adding two profiles
never edit the same file. A hash that moves means pixels moved. If that was meant, look at the new frames,
then write the one file again and say why in the commit:

    SENSORIUM_UPDATE_GOLDEN=<profile> uv run pytest tests/test_golden.py     # or =inputs for the test pictures

The hashes are made on one machine and CI checks them on another. That is the check that a render does not
depend on the machine.
"""

import hashlib
import json
import os

import numpy as np
import pytest

from conftest import ROOT
from sensorium import synth
from sensorium.profile import load_profile
from sensorium.render import render

GOLDEN = ROOT / "tests/golden"
HASHED_SUBSTANCES = [ROOT / "web/profiles/ketamine.json"]
PROFILE_PATHS = {path.stem: path for path in [*sorted((ROOT / "tests/profiles").glob("*.json")), *HASHED_SUBSTANCES]}
PROFILES = sorted(PROFILE_PATHS)
UPDATE = os.environ.get("SENSORIUM_UPDATE_GOLDEN")


def digest(frames) -> str:
    h = hashlib.sha256()
    for frame in frames:
        frame = np.ascontiguousarray(frame)
        h.update(repr((frame.shape, str(frame.dtype))).encode())
        h.update(frame.tobytes())
    return h.hexdigest()


def check(name: str, made: dict[str, str]) -> None:
    path = GOLDEN / f"{name}.json"
    if UPDATE == name:
        path.write_text(json.dumps(made, indent=2) + "\n", encoding="utf8")
    assert path.exists(), f"no hashes on record for {name}: see this file's first lines"
    assert made == json.loads(path.read_text(encoding="utf8"))


def test_the_test_pictures_have_the_pixels_on_record():
    check("inputs", {"chart": digest([synth.chart()]), "scene": digest([synth.scene()]), "disc": digest(synth.disc())})


@pytest.mark.parametrize("name", PROFILES)
def test_renders_through_a_profile_have_the_pixels_on_record(name):
    profile = load_profile(PROFILE_PATHS[name])
    made = {}
    for intensity in (0.25, 0.5, 1.0):
        made[f"chart, {intensity}"] = digest(render([synth.chart()], profile, intensity, allow_flicker=True))
        made[f"scene, {intensity}"] = digest(render([synth.scene()], profile, intensity, allow_flicker=True))
    for intensity in (0.5, 1.0):
        made[f"disc, {intensity}, 24 fps"] = digest(render(synth.disc(), profile, intensity, fps=24, allow_flicker=True))
    check(name, made)


def test_every_file_of_hashes_belongs_to_a_profile():
    assert sorted(path.stem for path in GOLDEN.glob("*.json")) == sorted(["inputs", *PROFILES])


def test_no_two_profiles_share_a_name():
    # A test profile and a substance profile of one name would share one file of hashes.
    paths = [*(ROOT / "tests/profiles").glob("*.json"), *HASHED_SUBSTANCES]
    assert len(PROFILE_PATHS) == len(paths)
