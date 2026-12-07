"""The Python side of the page's sound tests (WB-28): test sounds, `render_sound` and the loudness guard, over raw samples.

A sound file here is raw little-endian float64, samples by channels in that order (one sample of every channel, then
the next), with no header. The answers that hold samples are one line of JSON and then the samples in that form.

    sound_values.py synth NAME RATE SECONDS CHANNELS [AMPLITUDE]   the test sound of sensorium/sound/synth.py
    sound_values.py render IN RATE CHANNELS PROFILE INTENSITY [RISE]
        {"changed": true, "cap": ..., "channel_cap": ..., "ceiling": ..., "level_gain": ..., "peak_gain": ..., "tone_gain": ...,
         "not_finite": 0, "seeds": [...], "channels": ...}: `seeds` is the first number of each entry's stream (render seed 0), the seed the
         voices and tinnitus draw, and `channels` the result's channels, two for one where `orbit` widened it (AU-17)
    sound_values.py recordings                                      the four readings of the recorded voices (AU-12) as the Python reads them:
        {"lengths": [...], "rate": 24000} and then the samples of each, one after the other, as float64
    sound_values.py level IN RATE CHANNELS                         level(IN, rate) (AU-16): {"gain": ..., "same": ...} and then the
        levelled samples; `same` is whether the very array came back
    sound_values.py guard IN REFERENCE RATE CHANNELS               guard(IN, rate, reference=REFERENCE), the same line
    sound_values.py caps IN RATE CHANNELS                          {"cap": ..., "channel_cap": ..., "ceiling": ..., "tone_cap": ...,
        "held_cap": ...}: a cap that is infinity (the tone step's, at a rate of 2500 or below) is null, which JSON can hold
    sound_values.py loudness OUT IN RATE CHANNELS [level]          OUT measured against the caps of IN cut to OUT's length (levelled
        first with `level`, as `sensorium loudness --level` does),
        as `sensorium loudness` measures a file against its input: {"window": ..., "single": ..., "cap": ..., "channel_cap": ...,
        "within": true}. For a test machine with no ffmpeg on PATH, where the two sounds were decoded by the browser.
    sound_values.py hears IN RATE CHANNELS [PROFILE INTENSITY TIMES]  the features of IN (FX-35, sensorium/sound/features.py):
        {"step": ..., "level": [...], "onset": [...], "low": [...], "high": [...]}, and with a profile, "values": for each time of
        TIMES (seconds joined by commas) the values of each picture effect, `EffectUse.values` with the features at that time
        (`Hearing.at` handed the profile, so that an entry that shapes its feature reads its shaped series, FX-56)
    sound_values.py shaped IN FLOOR FALL LAG STEP                  `shaped` (FX-56) of the series in IN, raw float64: the result
        as a JSON list
"""

import json
import math
import sys
import zlib

import numpy as np

from sensorium.profile import load_profile
from sensorium.sound import synth
from sensorium.cli import ROUNDING
from sensorium.sound.guard import caps, channel_levels, guard, level, window_levels
from sensorium.sound.render import render_sound


def _read(path, channels):
    return np.fromfile(path, dtype="<f8").reshape(-1, int(channels))


def _raw(samples):
    return np.ascontiguousarray(samples, dtype="<f8").tobytes()


def _seeds(profile, seed=0):
    """The first number of each `sound` entry's stream, as `render_sound` sets it up: the seed the voices draw."""
    out = []
    for position, use in enumerate(profile.sound):
        stream = np.random.SeedSequence([seed, position, zlib.crc32(use.effect.name.encode()), 1])
        out.append(int(np.random.default_rng(stream).integers(0, 2**32)))
    return out


def _blinks_seed(profile, seed=0):
    """The seed the picture's blinks draws (its first draw from the stream `render` gives it), or None (AU-13)."""
    from sensorium.render import effect_stream

    for position, use in enumerate(profile.effects):
        if use.effect.name == "blinks":
            return int(np.random.default_rng(effect_stream(seed, position, "blinks")).integers(0, 2**31))
    return None


def _number(value):
    """A cap as JSON can hold it: null for infinity."""
    return value if math.isfinite(value) else None


def _answer(result, changed, **more):
    head = {
        "changed": changed,
        "cap": result.cap,
        "channel_cap": result.channel_cap,
        "ceiling": result.ceiling,
        "level_gain": result.level_gain,
        "peak_gain": result.peak_gain,
        "tone_gain": result.tone_gain,
        "not_finite": result.not_finite,
        **more,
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
        path, rate, channels, profile, intensity, *course = rest
        samples = _read(path, channels)
        # A course over several loops (WB-38): the sound laid end to end that many times, with the rise and the fall in seconds of the whole.
        rise, fall, loops = (float(course[0]) if course else 0.0), (float(course[1]) if len(course) > 1 else 0.0), (int(course[2]) if len(course) > 2 else 1)
        if loops > 1:
            samples = np.tile(samples, (loops, 1))
        loaded = load_profile(profile)
        result = render_sound(samples, int(rate), loaded, float(intensity), rise=rise, fall=fall)
        return _answer(result, result.samples is not samples, seeds=_seeds(loaded), blinks_seed=_blinks_seed(loaded), channels=result.samples.shape[1])
    if op == "recordings":
        from sensorium.sound.effects import auditory_hallucination as voices

        readings = voices.recordings()
        head = json.dumps({"lengths": [len(r.samples) for r in readings], "rate": voices.FILE_RATE}).encode()
        return head + b"\n" + b"".join(_raw(r.samples) for r in readings)
    if op == "level":
        path, rate, channels = rest
        samples = _read(path, channels)
        levelled, gain = level(samples, int(rate))
        return json.dumps({"gain": gain, "same": levelled is samples}).encode() + b"\n" + _raw(levelled)
    if op == "guard":
        path, reference, rate, channels = rest
        return _answer(guard(_read(path, channels), int(rate), _read(reference, channels)), True)
    if op == "caps":
        path, rate, channels = rest
        limits = caps(_read(path, channels), int(rate))
        caps_of = {
            "cap": limits.cap,
            "channel_cap": limits.channel_cap,
            "ceiling": limits.ceiling,
            "tone_cap": _number(limits.tone_cap),
            "held_cap": _number(limits.held_cap),
        }
        return json.dumps(caps_of) + "\n"
    if op == "loudness":
        out_path, in_path, rate, channels, *levelled = rest
        out, original = _read(out_path, channels), _read(in_path, channels)
        cut = original[: len(out)]
        limits = caps(level(cut, int(rate))[0] if levelled else cut, int(rate))
        window = float(window_levels(out, int(rate)).max())
        single = float(channel_levels(out, int(rate)).max())
        within = window <= limits.cap * ROUNDING and single <= limits.channel_cap * ROUNDING
        return json.dumps({"window": window, "single": single, "cap": limits.cap, "channel_cap": limits.channel_cap, "within": within}) + "\n"
    if op == "hears":
        from sensorium.sound.features import FEATURES, hearing

        path, rate, channels, *more = rest
        heard = hearing(_read(path, channels), int(rate))
        out = {"step": heard.step, **{name: heard.values[name].tolist() if name in heard.values else None for name in FEATURES}}
        if more:
            profile, intensity, times = more
            loaded = load_profile(profile)
            seconds = [float(t) for t in times.split(",")]
            out["values"] = [[use.values(float(intensity), t, None, heard.at(t, loaded)) for use in loaded.effects] for t in seconds]
        return json.dumps(out) + "\n"
    if op == "shaped":
        from sensorium.sound.features import shaped

        path, floor, fall, lag, step = rest
        series = np.fromfile(path, dtype="<f8")
        return json.dumps(shaped(series, float(floor), float(fall), float(lag), float(step)).tolist()) + "\n"
    raise ValueError(f"unknown op {op!r}")


if __name__ == "__main__":
    answer = run(sys.argv[1:])
    sys.stdout.buffer.write(answer if isinstance(answer, bytes) else answer.encode())
