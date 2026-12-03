"""The Python side of the page's sound tests (WB-28): test sounds, `render_sound` and the loudness guard, over raw samples.

A sound file here is raw little-endian float64, samples by channels in that order (one sample of every channel, then
the next), with no header. The answers that hold samples are one line of JSON and then the samples in that form.

    sound_values.py synth NAME RATE SECONDS CHANNELS [AMPLITUDE]   the test sound of sensorium/sound/synth.py
    sound_values.py render IN RATE CHANNELS PROFILE INTENSITY [RISE]
        {"changed": true, "cap": ..., "channel_cap": ..., "ceiling": ..., "level_gain": ..., "peak_gain": ..., "not_finite": 0}
    sound_values.py guard IN REFERENCE RATE CHANNELS               guard(IN, rate, reference=REFERENCE), the same line
    sound_values.py caps IN RATE CHANNELS                          {"cap": ..., "channel_cap": ..., "ceiling": ...}
"""

import json
import sys

import numpy as np

from sensorium.profile import load_profile
from sensorium.sound import synth
from sensorium.sound.guard import caps, guard
from sensorium.sound.render import render_sound


def _read(path, channels):
    return np.fromfile(path, dtype="<f8").reshape(-1, int(channels))


def _raw(samples):
    return np.ascontiguousarray(samples, dtype="<f8").tobytes()


def _answer(result, changed):
    head = {
        "changed": changed,
        "cap": result.cap,
        "channel_cap": result.channel_cap,
        "ceiling": result.ceiling,
        "level_gain": result.level_gain,
        "peak_gain": result.peak_gain,
        "not_finite": result.not_finite,
    }
    return json.dumps(head).encode() + b"\n" + _raw(result.samples)


def run(argv):
    op, *rest = argv
    if op == "synth":
        name, rate, seconds, channels, *amplitude = rest
        kwargs = {"seconds": float(seconds), "channels": int(channels)}
        if amplitude:
            kwargs["amplitude"] = float(amplitude[0])
        return _raw(synth.SOUNDS[name](int(rate), **kwargs))
    if op == "render":
        path, rate, channels, profile, intensity, *rise = rest
        samples = _read(path, channels)
        result = render_sound(samples, int(rate), load_profile(profile), float(intensity), rise=float(rise[0]) if rise else 0.0)
        return _answer(result, result.samples is not samples)
    if op == "guard":
        path, reference, rate, channels = rest
        return _answer(guard(_read(path, channels), int(rate), _read(reference, channels)), True)
    if op == "caps":
        path, rate, channels = rest
        limits = caps(_read(path, channels), int(rate))
        return json.dumps({"cap": limits.cap, "channel_cap": limits.channel_cap, "ceiling": limits.ceiling}) + "\n"
    raise ValueError(f"unknown op {op!r}")


if __name__ == "__main__":
    answer = run(sys.argv[1:])
    sys.stdout.buffer.write(answer if isinstance(answer, bytes) else answer.encode())
