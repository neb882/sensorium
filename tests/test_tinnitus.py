"""Tinnitus (AU-07 part 2): `sensorium/sound/effects/tinnitus.py`.

The tests hand the effect one array for each parameter, as `render_sound` does, and check how loud each part is against
the clip's own sound and over silence, that every strength fades over at least a second, the whine's pitch and its
wavering, that two sample rates give the same tones in seconds, that the size of a piece changes nothing, and that the
tone step of the loudness guard finds nothing to do on the drafts and the test profile. **Nobody listens to anything
here**, and nothing here says the parts sound like anything.

The tests of `tests/test_sound_effects.py` find the effect by itself (unchanged at its defaults, repeatable, finite,
writes into nothing). The test profile's sound hashes are in `tests/golden/sound/tinnitus.json`.

With the parts at 10 dB under steady noise in place of 20, 18 cases failed.
"""

import math

import numpy as np
import pytest

from conftest import ROOT
from sensorium.profile import load_profile, parse_profile
from sensorium.sound import SoundContext, get_sound_effect
from sensorium.sound import synth as sounds
from sensorium.sound.effects import tinnitus as module
from sensorium.sound.guard import QUIET_LEVEL, caps, channel_levels, tone_levels, window_levels
from sensorium.sound.render import render_sound

EFFECT = get_sound_effect("tinnitus")
DRAFTS = ("lsd-20", "psilocybin-20", "ketamine-20", "dmt-21")
TEST_PROFILE = ROOT / "tests/profiles/tinnitus.json"


def make(samples, rate, /, seed=0, limits=None, **given):
    """The effect's result with each parameter at its default, or at the number (or array) given."""

    def full(value):
        return np.broadcast_to(np.asarray(value, dtype=np.float64), (len(samples),)).copy()

    values = {p.name: full(given.get(p.name, p.default)) for p in EFFECT.params}
    return EFFECT(SoundContext(rate, samples.shape[1], np.random.default_rng(seed), caps=limits)).apply(samples, values)


def level(y):
    """The root of the mean square over all samples and channels."""
    return math.sqrt(float(np.mean(np.asarray(y) ** 2)))


def levels(y, rate, seconds=0.05):
    """The level of each window of `seconds`, all channels together."""
    w = round(seconds * rate)
    n = len(y) // w
    return np.sqrt((y[: n * w] ** 2).mean(axis=1).reshape(n, w).mean(axis=1))


def db(x):
    return 20.0 * math.log10(x)


def upward_crossings(x, rate):
    """The times, in seconds, at which `x` crosses 0 going up, found along a straight line between samples."""
    i = np.nonzero((x[:-1] < 0.0) & (x[1:] >= 0.0))[0]
    return (i + x[i] / (x[i] - x[i + 1])) / rate


# Each part on alone at strength 1, with the character it is checked at. The drone's two copies beat 1.5 times a second,
# so 16 seconds hold a whole number of its swings.
PARTS = {
    "soft drone": {"drone": 1.0},
    "buzz": {"drone": 1.0, "edge": 1.0, "hum": 118.0, "beat": 1.5},
    "whine": {"whine": 1.0, "pitch": 4300.0},
    "crackle": {"crackle": 1.0, "rate": 30.0},
}


# --- how loud -----------------------------------------------------------------------------------------------------------


@pytest.mark.parametrize("rate", [44100, 48000])
@pytest.mark.parametrize("part", sorted(PARTS))
def test_at_strength_1_over_steady_noise_each_part_is_20_db_under_it(part, rate):
    x = sounds.noise(rate, 20.0, 0.25, channels=2, seed=3)
    alone = make(x, rate, seed=2, **PARTS[part]) - x
    under = db(level(x)) - db(level(alone[4 * rate :]))
    assert abs(under - 20.0) <= 1.0, under


@pytest.mark.parametrize("rate", [44100, 48000])
@pytest.mark.parametrize("part", sorted(PARTS))
def test_over_silence_each_part_is_20_db_under_the_guards_quiet_level(part, rate):
    silence = sounds.silence(rate, 20.0, 2)
    alone = make(silence, rate, seed=2, **PARTS[part])
    under = db(QUIET_LEVEL) - db(level(alone[4 * rate :]))
    assert abs(under - 20.0) <= 1.0, under


def test_the_parts_follow_the_clips_level_over_the_seconds_before():
    """Quiet noise (above the quiet level) for 10 seconds and noise 20 dB louder for 10 more: the parts are about 20 dB
    under each, a few seconds after the change."""
    rate = 44100
    x = np.concatenate([sounds.noise(rate, 10.0, 0.06, 2, seed=1), sounds.noise(rate, 10.0, 0.6, 2, seed=2)])
    alone = make(x, rate, seed=3, drone=1.0, whine=1.0) - x
    first, second = alone[3 * rate : 10 * rate], alone[14 * rate :]
    # The drone and the whine together are 3 dB over each of them.
    assert abs(db(level(x[: 10 * rate])) - db(level(first)) - 20.0 + 3.01) <= 1.0
    assert abs(db(level(x[10 * rate :])) - db(level(second)) - 20.0 + 3.01) <= 1.0


def ducked_then(*tinnitus_entries):
    """A profile of `auditory-suppression` (`quieting` 0.8 at intensity 1, 14 dB) and then the entries given."""
    data = {
        "format": 1,
        "name": "ducked-then-tinnitus",
        "class": "test",
        "about": "A profile for a test: the scene turned down, then tinnitus. It stands for no substance.",
        "effects": [],
        "sound": [
            {"effect": "auditory-suppression", "standing": "guessed", "source": "a test", "params": {"quieting": [[0, 0], [1, 0.8]]}},
            *tinnitus_entries,
        ],
    }
    return parse_profile(data)


def test_after_a_ducking_the_drone_is_20_db_under_the_input_not_under_the_ducked_scene():
    """AU-07b, the main session's choice of 2026-12-03: `auditory-suppression` (`quieting` 0.8, 14 dB) before `tinnitus`
    (`drone` 1). The drone is 20 dB under the input's level, within 1 dB, through `render_sound`; under the ducked scene it
    would be 34 dB under the input."""
    rate = 48000
    x = sounds.noise(rate, 16.0, 0.25, channels=2, seed=4)
    drone = {"effect": "tinnitus", "standing": "guessed", "source": "a test", "params": {"drone": [[0, 0], [1, 1]], "beat": [[0, 0], [1, 0]]}}
    ducked = render_sound(x, rate, ducked_then(), 1.0)
    both = render_sound(x, rate, ducked_then(drone), 1.0)
    for result in (ducked, both):
        assert (result.level_gain, result.peak_gain, result.tone_gain) == (1.0, 1.0, 1.0)
    alone = both.samples - ducked.samples
    scene = db(level(x[4 * rate :])) - db(level(ducked.samples[4 * rate :]))
    assert abs(scene - 14.0) <= 0.5, scene  # the scene is ducked by 14 dB
    under = db(level(x[4 * rate :])) - db(level(alone[4 * rate :]))
    assert abs(under - 20.0) <= 1.0, under
    # Run alone, the effect reads the sound it is handed: 20 dB under the ducked scene.
    handed = make(ducked.samples, rate, seed=0, drone=1.0, beat=0.0) - ducked.samples
    assert abs(db(level(ducked.samples[4 * rate :])) - db(level(handed[4 * rate :])) - 20.0) <= 1.0


def test_render_sound_hands_every_effect_the_input_as_a_view_that_cannot_be_written_into():
    """`SoundContext.source` is the clip's sound before the first effect, for the second effect as for the first."""
    rate = 8000
    x = sounds.noise(rate, 1.0, 0.25, channels=2, seed=1)
    seen = []
    original = EFFECT.apply

    def watch(self, samples, values):
        seen.append(self.context.source)
        return original(self, samples, values)

    entry = {"effect": "tinnitus", "standing": "guessed", "source": "a test", "params": {"drone": [[0, 0], [1, 1]]}}
    EFFECT.apply = watch
    try:
        render_sound(x, rate, ducked_then(entry, entry), 1.0)
    finally:
        EFFECT.apply = original
    assert len(seen) == 2
    for view in seen:
        assert view is not x and np.array_equal(view, x) and not view.flags.writeable
    assert x.flags.writeable


def test_the_high_parts_are_held_to_half_the_held_cap_before_mixing():
    """A loud low rumble has no highs, so its held cap is far under its level: the whine and the crackle together stay at
    or under half of it, over 8 seconds and over each channel."""
    rate = 48000
    rumble = sounds.tone(rate, 12.0, 80.0, 0.5, channels=2)
    limits = caps(rumble, rate)
    alone = make(rumble, rate, seed=1, limits=limits, whine=1.0, crackle=1.0) - rumble
    # Without the caps (the effect run alone) they are 20 dB under the rumble, far over half the held cap.
    free = make(rumble, rate, seed=1, whine=1.0, crackle=1.0) - rumble
    assert level(free[4 * rate :]) > 2.0 * limits.held_cap
    held = alone[4 * rate :]
    for c in range(2):
        assert level(held[:, c]) <= module.HIGH_HOLD * limits.held_cap * 1.15
    assert level(held) >= 0.8 * module.HIGH_HOLD * limits.held_cap
    _, held_band = tone_levels(alone, rate)
    assert held_band <= module.HIGH_HOLD * limits.held_cap * 1.1


# --- the fade -------------------------------------------------------------------------------------------------------------


@pytest.mark.parametrize("part", ["drone", "whine"])
def test_a_strength_that_jumps_takes_a_second_to_reach_its_top_and_a_second_to_fall(part):
    rate = 44100
    x = sounds.noise(rate, 12.0, 0.25, channels=1, seed=5)
    t = np.arange(len(x)) / rate
    strength = np.where((t >= 4.0) & (t < 8.0), 1.0, 0.0)
    given = {part: strength, "beat": 0.0}  # no beat, so that the drone's level is steady
    alone = make(x, rate, **given) - x
    each = levels(alone, rate)  # 0.05 seconds each; window k starts at k / 20 seconds
    top = float(np.median(each[110:160]))  # 5.5 to 8 seconds
    assert top > 0.0
    # Before the jump, nothing.
    assert each[:80].max() == 0.0
    # Half a second after the jump, about half the top; at no window that ends before 4.95 seconds at the top.
    assert 0.4 <= each[90] / top <= 0.6
    assert each[80:98].max() < 0.97 * top
    # Half a second after the fall, about half; silence a second and more after it.
    assert 0.4 <= each[170] / top <= 0.6
    assert each[161:178].min() > 0.03 * top
    assert each[181:].max() == 0.0


def test_a_part_that_is_on_from_the_first_sample_still_rises_from_silence():
    rate = 48000
    x = sounds.noise(rate, 4.0, 0.25, channels=2, seed=1)
    alone = make(x, rate, whine=1.0) - x
    each = levels(alone, rate)
    top = float(np.median(each[30:]))
    assert each[0] < 0.06 * top and 0.4 <= each[10] / top <= 0.6


# --- the whine --------------------------------------------------------------------------------------------------------------


@pytest.mark.parametrize("pitch", [1000.0, 1500.0, 4300.0, 8000.0])
def test_with_no_wobble_the_whine_is_at_its_pitch_within_1_percent(pitch):
    rate = 48000
    alone = make(sounds.silence(rate, 4.0, 1), rate, whine=1.0, pitch=pitch, wobble=0.0)[:, 0]
    found = upward_crossings(alone[2 * rate :], rate)
    measured = (len(found) - 1) / (found[-1] - found[0])
    assert abs(measured / pitch - 1.0) < 0.01, measured


@pytest.mark.parametrize(("wobble", "trill"), [(30.0, 6.0), (60.0, 4.0), (100.0, 10.0)])
def test_the_whines_pitch_swings_wobble_cents_either_way_trill_times_a_second(wobble, trill):
    rate = 48000
    pitch = 2000.0
    alone = make(sounds.silence(rate, 6.0, 1), rate, whine=1.0, pitch=pitch, wobble=wobble, trill=trill)[:, 0]
    found = upward_crossings(alone[2 * rate :], rate)
    cents = 1200.0 * np.log2(1.0 / np.diff(found) / pitch)
    assert abs(cents.max() - wobble) <= 0.1 * wobble + 2.0 and abs(-cents.min() - wobble) <= 0.1 * wobble + 2.0
    # The number of swings a second: upward crossings of the pitch through its middle.
    middle = (found[:-1] + found[1:]) / 2.0
    rising = np.nonzero((cents[:-1] < 0.0) & (cents[1:] >= 0.0))[0]
    swings = (len(rising) - 1) / (middle[rising[-1]] - middle[rising[0]])
    assert abs(swings / trill - 1.0) < 0.03, swings


# --- two rates, pieces, repeatable ------------------------------------------------------------------------------------------


def test_44100_and_48000_give_the_same_tones_in_seconds():
    given = dict(drone=1.0, edge=0.6, hum=100.0, beat=0.0, whine=1.0, pitch=3000.0)
    a = make(sounds.silence(44100, 6.0, 2), 44100, **given)
    b = make(sounds.silence(48000, 6.0, 2), 48000, **given)
    # The same level over every window of 0.05 seconds.
    apart = np.abs(20.0 * np.log10(levels(a, 44100) / levels(b, 48000)))
    assert apart.max() < 0.05
    # The whine alone: the same number of cycles over the same seconds.
    wa = make(sounds.silence(44100, 6.0, 1), 44100, whine=1.0, pitch=3000.0)[:, 0]
    wb = make(sounds.silence(48000, 6.0, 1), 48000, whine=1.0, pitch=3000.0)[:, 0]
    ca, cb = upward_crossings(wa, 44100), upward_crossings(wb, 48000)
    assert len(ca) == len(cb) and np.abs(ca - cb).max() < 2e-6


def test_44100_and_48000_give_clicks_at_the_same_times():
    """Clicks are drawn in seconds: each starts at the same time at both rates, to the nearest sample."""
    onsets = []
    for rate in (44100, 48000):
        y = make(sounds.silence(rate, 10.0, 2), rate, seed=4, crackle=1.0, rate=5.0)
        on = np.abs(y).max(axis=1) > 0.0
        starts = np.nonzero(on[1:] & ~on[:-1])[0] + 1
        onsets.append(starts / rate)
    a, b = onsets
    assert len(a) == len(b) >= 20
    assert np.abs(a - b).max() <= 1.0 / 44100 + 1.0 / 48000


def test_the_size_of_a_piece_changes_no_sample(monkeypatch):
    rate = 44100
    x = sounds.noise(rate, 3.0, 0.2, channels=2, seed=7)
    given = dict(drone=1.0, edge=0.5, beat=1.0, whine=0.8, wobble=50.0, crackle=0.9, rate=40.0)
    whole = make(x, rate, seed=1, **given)
    monkeypatch.setattr(module, "CHUNK", 1000)
    monkeypatch.setattr(module, "CLICKS_AT_ONCE", 3)
    assert np.array_equal(make(x, rate, seed=1, **given), whole)


def test_it_is_repeatable_and_the_seed_sets_the_crackle_alone():
    rate = 48000
    x = sounds.noise(rate, 4.0, 0.1, channels=2)
    one = make(x, rate, seed=4, drone=0.5, whine=0.5, crackle=0.5)
    assert np.array_equal(one, make(x, rate, seed=4, drone=0.5, whine=0.5, crackle=0.5))
    assert not np.array_equal(one, make(x, rate, seed=5, drone=0.5, whine=0.5, crackle=0.5))
    # The drone and the whine draw nothing.
    assert np.array_equal(make(x, rate, seed=4, drone=0.5, whine=0.5), make(x, rate, seed=5, drone=0.5, whine=0.5))


def test_it_takes_one_number_from_the_renderers_stream_and_nothing_more():
    rate = 8000
    x = sounds.noise(rate, 1.0, 0.1, channels=2)
    stream = np.random.default_rng(9)
    values = {p.name: np.full(len(x), p.default) for p in EFFECT.params}
    values["crackle"] = np.full(len(x), 1.0)
    EFFECT(SoundContext(rate, 2, stream)).apply(x, values)
    after = np.random.default_rng(9)
    after.integers(0, 2**32)
    assert stream.integers(0, 2**32) == after.integers(0, 2**32)


# --- the tone step ----------------------------------------------------------------------------------------------------------


def rumble(rate, channels=2):
    """A loud low tone with no highs: its held cap on high tones is far under its level."""
    return sounds.tone(rate, 3.0, 80.0, 0.5, channels=channels)


SOUNDS = {**sounds.SOUNDS, "rumble": rumble}


@pytest.mark.parametrize("name", [*DRAFTS, "test profile"])
def test_the_tone_steps_gain_is_1_on_the_drafts_and_the_test_profile(name):
    path = TEST_PROFILE if name == "test profile" else ROOT / f"docs/drafts/{name}.json"
    profile = load_profile(path)
    assert "tinnitus" in [use.effect.name for use in profile.sound]
    for rate in (44100, 48000):
        for sound, make_sound in SOUNDS.items():
            samples = make_sound(rate, channels=2)
            for intensity in (0.5, 1.0):
                result = render_sound(samples, rate, profile, intensity, seed=0)
                assert result.tone_gain == 1.0, (sound, rate, intensity, result.tone_gain)
                # Every window within the caps of the input (AU-07b: the parts follow the input's level).
                limits, slack = caps(samples, rate), 1.0 + 1e-9
                what = (sound, rate, intensity)
                assert float(window_levels(result.samples, rate).max()) <= limits.cap * slack, what
                assert float(channel_levels(result.samples, rate).max()) <= limits.channel_cap * slack, what
                assert float(np.abs(result.samples).max()) <= limits.ceiling * slack, what
                short, held = tone_levels(result.samples, rate)
                assert short <= limits.tone_cap * slack and held <= limits.held_cap * slack, what


def test_the_drafts_change_only_their_sound_and_give_the_input_at_intensity_0():
    sources = {"lsd-20": "lsd-13", "psilocybin-20": "psilocybin-11", "ketamine-20": "ketamine-9", "dmt-21": "dmt-20"}
    for new, old in sources.items():
        a, b = load_profile(ROOT / f"docs/drafts/{new}.json"), load_profile(ROOT / f"docs/drafts/{old}.json")
        assert a.effects == b.effects and a.sound[: len(b.sound)] == b.sound
        added = [use.effect.name for use in a.sound[len(b.sound) :]]
        assert added == (["auditory-suppression", "tinnitus"] if new == "dmt-21" else ["tinnitus"])
        x = sounds.noise(48000, 1.0, 0.2, channels=2)
        assert render_sound(x, 48000, a, 0.0).samples is x


def test_a_hum_that_moves_glides_with_no_click_and_no_jump():
    """AU-26: a drone alone, its pitch a wave between 240 and 425 Hz as a draft writes it, over silence. Every turn of it lasts
    what its pitch at that moment asks, so the phase never jumps; and no sample leaves the line of the two before it by more
    than a tone of that size and pitch does, so there is no click."""
    rate = 44100
    hum = {"curve": [[0, 332.5]], "waves": [{"period": 8.0, "depth": [[0, 92.5]], "phase": 0.75}]}
    params = {"drone": [[0, 0], [1, 1]], "hum": hum, "edge": [[0, 0]], "beat": [[0, 0]]}
    raw = {"format": 1, "name": "gliding-test", "class": "test", "about": "One drone that glides, for a test.", "effects": []}
    raw["sound"] = [{"effect": "tinnitus", "standing": "guessed", "source": "test", "params": params}]
    y = render_sound(sounds.silence(rate, 10.0, 1), rate, parse_profile(raw), 1.0, seed=0).samples[:, 0]
    y = y[rate + rate // 10 :]  # after its second of fading in
    at = upward_crossings(y, rate)
    middle = (at[1:] + at[:-1]) / 2 + 1.1
    asked = 332.5 + 92.5 * np.sin(2 * math.pi * (middle / 8.0 + 0.75))
    assert asked.min() < 241 and asked.max() > 424
    assert np.abs(np.diff(at) * asked - 1.0).max() < 0.005
    # The bed's harmonics weigh 1, 0.3 and 0.1, and the root of half their squares' sum is its level.
    top = np.sqrt(2.0) * level(y[:, None]) / math.sqrt(1.1)
    most = top * sum(w * (2 * math.pi * k * 425.0 / rate) ** 2 for k, w in ((1, 1.0), (2, 0.3), (3, 0.1)))
    assert np.abs(np.diff(y, 2)).max() <= 1.05 * most
