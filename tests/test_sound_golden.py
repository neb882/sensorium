"""The hashes of what a profile's `sound` list makes of the test sounds (`sensorium/sound/synth.py`).

Each profile in `tests/profiles/` that has a `sound` list has its own file of hashes, `tests/golden/sound/<profile>.json`,
so that two orders adding two profiles never edit the same file. The test sounds are rendered through `render_sound`,
with two channels, at 44100 and 48000, at intensities 0.5 and 1 with seed 0, each at its own length in the table of
`sensorium/sound/synth.py`. A hash is that of the samples rounded to 16 bits (`sound_digest` of `tests/soundtools.py`).
If a hash moves, sound moved. If that was meant, write the one file again on one core, and say why in the commit:

    SENSORIUM_UPDATE_GOLDEN=sound/<profile> uv run pytest -n 0 tests/test_sound_golden.py

The hashes are made on one machine and CI checks them on another. That is the check that a sound does not depend on the
machine. Nobody listens to any of it.
"""

import pytest

from conftest import ROOT
from sensorium.profile import load_profile
from sensorium.sound import synth
from sensorium.sound.render import render_sound
from soundtools import SOUND_GOLDEN, check_sound_hashes, sound_digest

PATHS = {path.stem: path for path in sorted((ROOT / "tests/profiles").glob("*.json"))}
WITH_SOUND = sorted(name for name, path in PATHS.items() if load_profile(path).sound)
# Profiles whose sound the tone step may turn down. `static` (AU-22) sets its noise 6 dB under the clip's level and does not
# hold itself under the tone step's caps, as `tinnitus` does: over silence and clicks the step takes the rush down, as the
# order's reader found. The guard holds it; the hashes hold what it gives.
TONE_STEP_MAY_ACT = {"static-bursts", "static-rush"}


def test_some_profile_in_the_repository_has_a_sound_list():
    assert WITH_SOUND, "no profile in tests/profiles/ has a `sound` list, so no sound is held to a hash"


@pytest.mark.parametrize("name", WITH_SOUND)
def test_the_changed_sound_is_the_same_on_every_machine(name):
    profile = load_profile(PATHS[name])
    made = {}
    for rate in (44100, 48000):
        for sound, make in synth.SOUNDS.items():
            samples = make(rate, channels=2)
            for intensity in (0.5, 1.0):
                result = render_sound(samples, rate, profile, intensity, seed=0)
                if name not in TONE_STEP_MAY_ACT:
                    assert result.tone_gain == 1.0, "the tone step acted on a golden render (order AU-07: it must not)"
                made[f"{sound}, {rate}, 2 channels, {intensity}"] = sound_digest(result.samples, rate)
    # Sounds that the profile changes differ from their inputs and from one another.
    assert len(set(made.values())) > 8
    check_sound_hashes(name, made)


def test_every_file_of_sound_hashes_belongs_to_a_profile_with_a_sound_list_or_to_the_test_sounds():
    assert sorted(path.stem for path in SOUND_GOLDEN.glob("*.json")) == sorted(["test-sounds", *WITH_SOUND])
