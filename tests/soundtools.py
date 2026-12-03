"""What the sound tests share. It is not a test file.

The stand-in sound effects live here and nowhere in the package: `sensorium/sound/effects/` holds no effect yet.
Each is registered for one test at a time (the `stand_ins` fixture, or `registered`) and removed after it.
Their names start with `test-`. They exist to probe the loudness guard and the path from a profile to a sound,
and no profile in the repository uses one.

`sound_digest` and `check_sound_hashes` hold the hashes of sound. A sound is rounded to 16 bits first, so that a
last-bit difference in a sine between two machines does not move a hash. `tests/test_golden.py` knows nothing of
these files: they live in `tests/golden/sound/`, which its search does not look into.
"""

import contextlib
import hashlib
import json
import os
import subprocess

import numpy as np
import pytest

from conftest import ROOT
from sensorium import io, synth
from sensorium.effects import Param
from sensorium.sound import SoundEffect, register_sound, unregister_sound
from sensorium.sound.guard import caps, channel_levels, tone_levels, window_levels

SOUND_GOLDEN = ROOT / "tests/golden/sound"


def switch(values):
    """A strength parameter's values as a column that can be laid over the samples."""
    return np.asarray(values)[:, None]


class Quieter(SoundEffect):
    name = "test-quieter"
    index_entry = False
    built_to = "A stand-in for the tests: it turns the sound down by a constant factor."
    summary = "Turns the sound down."
    params = (Param("amount", 0.0, 1.0, 0.0, "How far the sound is turned down.", strength=True),)

    def apply(self, samples, values):
        if self.off(values):
            return samples
        return samples * (1.0 - switch(values["amount"]))


class Louder(SoundEffect):
    name = "test-louder"
    index_entry = False
    built_to = "A stand-in for the tests: it turns the sound up by 100 times."
    summary = "Turns the sound up a hundredfold."
    params = (Param("on", 0.0, 1.0, 0.0, "How far the factor of 100 is applied.", strength=True),)

    def apply(self, samples, values):
        if self.off(values):
            return samples
        return samples * (1.0 + 99.0 * switch(values["on"]))


class Square(SoundEffect):
    name = "test-square"
    index_entry = False
    built_to = "A stand-in for the tests: it puts a full-scale square wave of 220 Hz in place of the sound."
    summary = "Replaces the sound by a loud square wave."
    params = (Param("on", 0.0, 1.0, 0.0, "Where above 0, the square wave replaces the sound.", strength=True),)

    def apply(self, samples, values):
        if self.off(values):
            return samples
        n = np.arange(len(samples))
        wave = np.where(np.sin(2.0 * np.pi * 220.0 * n / self.context.rate) >= 0.0, 1.0, -1.0)
        return np.where(switch(values["on"]) > 0.0, wave[:, None], samples)


class Broken(SoundEffect):
    name = "test-broken"
    index_entry = False
    built_to = "A stand-in for the tests: it makes samples that are not numbers."
    summary = "Replaces the sound by samples that are not numbers."
    params = (Param("on", 0.0, 1.0, 0.0, "Where above 0, every sample is not a number.", strength=True),)

    def apply(self, samples, values):
        if self.off(values):
            return samples
        return np.where(switch(values["on"]) > 0.0, np.nan, samples)


class Left(SoundEffect):
    name = "test-left"
    index_entry = False
    built_to = "A stand-in for the tests: it moves all of the sound into the first channel."
    summary = "Moves the sound into the first channel, as loud as the whole."
    params = (Param("on", 0.0, 1.0, 0.0, "Where above 0, the sound is in the first channel alone.", strength=True),)

    def apply(self, samples, values):
        if self.off(values):
            return samples
        moved = np.zeros_like(samples)
        moved[:, 0] = samples[:, 0] * np.sqrt(samples.shape[1])
        return np.where(switch(values["on"]) > 0.0, moved, samples)


class Dice(SoundEffect):
    name = "test-dice"
    index_entry = False
    built_to = "A stand-in for the tests: it adds a little noise from its own stream."
    summary = "Adds a little noise."
    params = (Param("on", 0.0, 1.0, 0.0, "How much of the noise is added.", strength=True),)

    def apply(self, samples, values):
        if self.off(values):
            return samples
        return samples + switch(values["on"]) * self.context.rng.uniform(-0.01, 0.01, samples.shape)


class Notes(SoundEffect):
    """Writes down the values it is handed and returns the samples."""

    name = "test-notes"
    index_entry = False
    built_to = "A stand-in for the tests: it writes down what it is handed."
    summary = "Writes down the values it is handed."
    params = (
        Param("swing", 0.0, 10.0, 0.0, "A strength parameter that may take waves.", strength=True),
        Param("drift", 2.0, 8.0, 5.0, "A character parameter that may take waves."),
        Param("pace", 1.0, 10.0, 1.0, "A steady parameter: one value for a whole render.", steady=True),
    )
    seen = []

    def apply(self, samples, values):
        Notes.seen.append({name: array.copy() for name, array in values.items()})
        return samples


class Spike(SoundEffect):
    """Adds one tall sample to the middle of the sound. It is not in `STAND_INS`: register it with `registered(Spike)` where
    it is wanted, since the tests that go over `STAND_INS` know each one's strength parameter."""

    name = "test-spike"
    index_entry = False
    built_to = "A stand-in for the tests: it puts a single sample of full scale in the middle of the sound."
    summary = "Adds one tall spike."
    params = (Param("on", 0.0, 1.0, 0.0, "Where above 0 in the middle of the sound, the spike is added.", strength=True),)

    def apply(self, samples, values):
        if self.off(values):
            return samples
        out = samples.copy()
        middle = len(samples) // 2
        if values["on"][middle] > 0.0:
            out[middle, :] = 1.0
        return out


STAND_INS = (Quieter, Louder, Square, Broken, Left, Dice, Notes)


@contextlib.contextmanager
def registered(*effects):
    """Registers sound effects for the length of a `with`."""
    Notes.seen = []
    for effect in effects:
        register_sound(effect)
    try:
        yield
    finally:
        for effect in effects:
            unregister_sound(effect.name)


@pytest.fixture
def stand_ins():
    """Registers the stand-in sound effects for one test, and removes them after it."""
    with registered(*STAND_INS):
        yield


def sound_data(*uses, effects=()):
    """A profile's data with a `sound` list of these entries."""
    return {"format": 1, "name": "made-up", "class": "test", "about": "For a test.", "effects": list(effects), "sound": list(uses)}


def sound_use(effect, **params):
    return {"effect": effect, "standing": "guessed", "source": "For a test.", "params": params}


def check_held(y, reference, rate):
    """The guard's first check: every sample finite and at most `ceiling` with no allowance, and every window on
    the lines between blocks at most the caps, allowing rounding only: the level, the loudest single channel, and the
    high band's 0.4-second and 8-second levels (the tone step). Returns the caps."""
    limits = caps(reference, rate)
    assert np.isfinite(y).all()
    assert np.abs(y).max() <= limits.ceiling
    assert window_levels(y, rate).max() <= limits.cap * (1 + 1e-9)
    assert channel_levels(y, rate).max() <= limits.channel_cap * (1 + 1e-9)
    band, held = tone_levels(y, rate)
    assert band <= limits.tone_cap * (1 + 1e-9) and held <= limits.held_cap * (1 + 1e-9)
    return limits


def sound_digest(samples, rate) -> str:
    """The SHA-256 of the rate, the shape and the samples rounded to 16 bits."""
    h = hashlib.sha256()
    h.update(repr((int(rate), tuple(samples.shape))).encode())
    h.update(np.rint(samples * 32767).astype("<i2").tobytes())
    return h.hexdigest()


def check_sound_hashes(name: str, made: dict[str, str]) -> None:
    """Holds a dict of digests to `tests/golden/sound/<name>.json`. It writes the file again when
    `SENSORIUM_UPDATE_GOLDEN` is `sound/<name>`, and only then."""
    path = SOUND_GOLDEN / f"{name}.json"
    if os.environ.get("SENSORIUM_UPDATE_GOLDEN") == f"sound/{name}":
        path.write_text(json.dumps(made, indent=2) + "\n", encoding="utf8")
    assert path.exists(), f"no hashes on record for sound/{name}: write them with SENSORIUM_UPDATE_GOLDEN=sound/{name}"
    assert made == json.loads(path.read_text(encoding="utf8"))


# What the tests of sound files share (AU-02b). They need `ffmpeg` and `ffprobe` and do not skip without them.


def ffmpeg(*command):
    """One `ffmpeg` call with a time limit, so that a call that waits on a pipe ends by itself. Returns its output."""
    done = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-y", *command], capture_output=True, text=True, timeout=60)
    assert done.returncode == 0, done.stderr
    return done.stdout


def packet_hash(path):
    """The hash ffmpeg makes of the bytes of the first sound stream's packets, copied and not decoded. A copy of
    `packet_hash` in `tests/test_sound.py`, which is not changed here."""
    out = ffmpeg("-i", str(path), "-map", "0:a:0", "-c", "copy", "-f", "hash", "-hash", "sha256", "-")
    assert out.startswith("SHA256="), out
    return out.strip()


def streams(path):
    done = subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-of", "json", str(path)], capture_output=True, text=True, timeout=60)
    assert done.returncode == 0, done.stderr
    return json.loads(done.stdout)["streams"]


def plain_decode(path):
    """The first sound stream of a file as `ffmpeg` decodes it with no help from `sensorium.io`: float64, samples
    by channels."""
    (stream,) = [s for s in streams(path) if s["codec_type"] == "audio"]
    done = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", str(path), "-map", "0:a:0", "-f", "f64le", "-c:a", "pcm_f64le", "-"],
                          capture_output=True, timeout=60)
    assert done.returncode == 0, done.stderr
    return np.frombuffer(done.stdout, dtype="<f8").reshape(-1, int(stream["channels"]))


def make_aac_clip(path, seconds=0.8, frames=24, fps=24):
    """The `disc` frames with a tone from `ffmpeg`'s tone source as AAC, as `make_clip` in `tests/test_sound.py` makes
    one (a copy of it, since that file is not changed here)."""
    picture = path.with_name(path.stem + "-picture.mp4")
    io.write_video(picture, synth.disc(frames=frames), fps)
    ffmpeg("-i", str(picture), "-f", "lavfi", "-i", f"sine=frequency=440:duration={seconds}", "-map", "0:v", "-map", "1:a",
           "-c:v", "copy", "-c:a", "aac", str(path))
    return path


def written_24(samples):
    """The 24-bit whole numbers a sound is written as, read back the way `ffmpeg` reads them: over 8388608."""
    return np.rint(np.clip(samples, -1.0, 1.0) * 8388607.0) / 8388608.0


class Recorder:
    """Stands in for the `subprocess` module that `sensorium.io` uses, and keeps each command that is started.
    Everything else (`PIPE`, `CompletedProcess`) is the real module's. `sensorium.io.subprocess` is the module itself,
    so a replacement of its `run` would also catch the test's own calls: this object is put in `io`'s place instead."""

    def __init__(self):
        self.commands = []

    def __getattr__(self, name):
        return getattr(subprocess, name)

    def run(self, command, *arguments, **keywords):
        self.commands.append([str(part) for part in command])
        return subprocess.run(command, *arguments, **keywords)

    def Popen(self, command, *arguments, **keywords):  # noqa: N802 (the module's own name)
        self.commands.append([str(part) for part in command])
        return subprocess.Popen(command, *arguments, **keywords)

    def decoded(self):
        """True if any command so far decoded sound into samples: `f64le` is in it."""
        return any("f64le" in command for command in self.commands)


@pytest.fixture
def recorder(monkeypatch):
    found = Recorder()
    monkeypatch.setattr(io, "subprocess", found)
    return found
