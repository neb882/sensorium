"""The LibriVox readings in `web/sounds/voices/` (AU-08), each read as a guard would read it, and the rule that keeps
these checks out of CI's quick job: that job has no ffmpeg, and every file it runs must pass without one.

The listing of the files (only FLAC, only those named in `SOURCES.md`) is in tests/test_rules.py, which needs only git.
The checks here read each file's sound, which needs ffprobe."""

import os
import re
import shutil
import subprocess
import sys

import numpy as np
import pytest

from conftest import ROOT
from test_rules import VOICES, credited_voices

VOICE_RATE = 24000
VOICE_SECONDS = 40.0
VOICE_BYTES = 1_000_000
VOICE_LOUDEST = 10 ** (-18 / 20)
VOICE_LARGEST = 10 ** (-3 / 20)


@pytest.mark.parametrize("name", sorted(credited_voices()))
def test_each_voice_file_is_what_a_guard_would_pass(name):
    from sensorium.io import read_sound
    from sensorium.sound.guard import window_levels

    path = ROOT / VOICES / name
    assert path.is_file(), f"{name} is named in SOURCES.md and is not in {VOICES}"
    assert path.stat().st_size <= VOICE_BYTES, f"{name} is {path.stat().st_size} bytes"
    sound = read_sound(path)
    assert sound is not None, f"{name} has no sound"
    assert sound.samples.shape[1] == 1, f"{name} has {sound.samples.shape[1]} channels, not 1"
    assert sound.rate == VOICE_RATE, f"{name} is at {sound.rate} a second"
    assert len(sound.samples) <= VOICE_SECONDS * sound.rate, f"{name} is {len(sound.samples) / sound.rate} seconds long"
    assert window_levels(sound.samples, sound.rate).max() <= VOICE_LOUDEST, f"{name}'s loudest 0.4 seconds are over -18 dB"
    assert np.abs(sound.samples).max() <= VOICE_LARGEST, f"{name}'s largest sample is over -3 dB"


def quick_job_files():
    """The test files that `.github/workflows/test.yml`'s quick job runs, from its step "Tests that read documents"."""
    text = (ROOT / ".github/workflows/test.yml").read_text(encoding="utf8")
    step = re.search(r"- name: Tests that read documents\n\s+run: uv run pytest ([^\n]+)", text)
    assert step, "test.yml has no step named 'Tests that read documents'"
    return step.group(1).split()


# Found on 2026-12-03: the voice checks above were first in tests/test_rules.py, which the quick job runs, and the
# quick job failed on a branch of documents with "ffprobe was not found on PATH". This runs the quick job's files as
# that job does, with git on the PATH and nothing else, so that ffmpeg and ffprobe cannot be found.
def test_the_quick_job_files_pass_without_ffmpeg(tmp_path):
    files = quick_job_files()
    assert files and all((ROOT / name).is_file() for name in files), files
    assert "tests/test_voice_files.py" not in files
    tools = tmp_path / "bin"
    tools.mkdir()
    (tools / "git").symlink_to(shutil.which("git"))
    env = {**os.environ, "PATH": str(tools)}
    command = [sys.executable, "-m", "pytest", "-q", "-n", "0", "-p", "no:cacheprovider", *files]
    run = subprocess.run(command, cwd=ROOT, env=env, capture_output=True, text=True)
    assert run.returncode == 0, run.stdout[-4000:] + run.stderr[-2000:]
