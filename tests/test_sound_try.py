"""`tools/sound_try.py`, the second model's chain of sound steps (request 014), writes only guarded WAV files.

A lossy encoder after the loudness guard could put back a peak the guard took out, so the tool refuses any other
output before it reads anything, and what it writes is no louder than its input.
"""

from __future__ import annotations

import importlib.util
import wave
from pathlib import Path

import numpy as np
import pytest

from sensorium.sound import synth

ROOT = Path(__file__).resolve().parent.parent


def _tool():
    spec = importlib.util.spec_from_file_location("sound_try", ROOT / "tools" / "sound_try.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _write_wav(path: Path, samples: np.ndarray, rate: int) -> None:
    pcm = np.rint(np.clip(samples, -1.0, 1.0) * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as wav:
        wav.setnchannels(samples.shape[1])
        wav.setsampwidth(2)
        wav.setframerate(rate)
        wav.writeframes(pcm.tobytes())


def _read_wav(path: Path) -> np.ndarray:
    with wave.open(str(path), "rb") as wav:
        raw = wav.readframes(wav.getnframes())
        channels = wav.getnchannels()
    return np.frombuffer(raw, dtype="<i2").reshape(-1, channels).astype(np.float64) / 32767.0


@pytest.mark.parametrize("name", ["out.mp3", "out.m4a", "out.flac", "out"])
def test_any_output_but_wav_is_refused_before_the_input_is_read(tmp_path, capsys, name):
    with pytest.raises(SystemExit) as ended:
        _tool().main([str(tmp_path / "no-such-input.wav"), "-o", str(tmp_path / name)])
    assert ended.value.code == 2
    assert "must be a .wav file" in capsys.readouterr().err
    assert not (tmp_path / name).exists()


def test_write_audio_refuses_any_file_but_wav(tmp_path):
    with pytest.raises(ValueError, match=r"must be a \.wav file"):
        _tool().write_audio(tmp_path / "out.ogg", np.zeros((10, 2)), 48000)
    assert not (tmp_path / "out.ogg").exists()


def test_the_written_wav_is_no_louder_than_its_input(tmp_path):
    rate = 48000
    first = synth.clicks(rate, seconds=1.5, every=0.25, amplitude=0.5, channels=1)[:, 0]
    second = synth.noise(rate, seconds=1.5, amplitude=0.2, channels=1, seed=3)[:, 0]
    loud = np.stack([first + second, second - first], axis=1) * 0.9
    source = tmp_path / "in.wav"
    _write_wav(source, loud, rate)
    _tool().main([str(source), "-o", str(tmp_path / "out.wav")])
    before = _read_wav(source)
    after = _read_wav(tmp_path / "out.wav")
    assert after.shape == before.shape
    assert np.max(np.abs(after)) <= np.max(np.abs(before)) + 1.0 / 32767.0
