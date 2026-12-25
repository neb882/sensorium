"""The shape of a profile file, and how a parameter follows intensity.

The loader refuses each way a profile can lose its shape, every profile in the repository loads, the drafts in
`docs/drafts/` included, a value is its curve plus its waves held to the range, and no page profile folds the whole
scene or weakens an effect over the top half of the slider."""

import copy
import json

import numpy as np
import pytest

from conftest import ROOT, profile_data, substance_profiles, use
from sensorium.effects import get_effect
from sensorium.profile import ProfileError, load_profile, parse_profile

GOOD = json.loads((ROOT / "tests/profiles/example.json").read_text(encoding="utf8"))


def test_the_example_loads():
    profile = load_profile(ROOT / "tests/profiles/example.json")
    assert (profile.name, profile.drug_class, len(profile.effects)) == ("example", "test", 1)
    assert profile.effects[0].standing == "guessed"


def test_a_parameter_runs_in_straight_lines_between_its_points_and_holds_level_outside_them():
    curve = [[0.2, 0], [0.6, 0.4], [1, 2]]
    one = parse_profile(profile_data(use("colour-enhancement", vividness=curve))).effects[0]
    at = lambda intensity: one.values(intensity)["vividness"]
    assert [at(0), at(0.2), at(0.4), at(0.6), at(0.8), at(1)] == pytest.approx([0, 0, 0.2, 0.4, 1.2, 2])


def test_a_parameter_the_profile_leaves_out_is_at_its_default():
    one = parse_profile(profile_data(use("colour-enhancement"))).effects[0]
    assert one.values(1.0) == {"vividness": 0.0, "spare": 0.0}


def broken(change):
    data = copy.deepcopy(GOOD)
    change(data)
    return data


def set_curve(curve):
    return lambda d: d["effects"][0]["params"].update(vividness=curve)


@pytest.mark.parametrize(
    "change, says",
    [
        (lambda d: d.update(dose="high"), "unknown key 'dose'"),
        (lambda d: d.pop("about"), "missing key 'about'"),
        (lambda d: d.update(format=2), "reads format 1"),
        (lambda d: d.update(format=True), "reads format 1"),
        (lambda d: d.update(format=1.0), "reads format 1"),
        (lambda d: d.update(name="example\n"), "lower-case words"),
        (lambda d: d["effects"][0].update(effect=["colour-enhancement"]), "no effect named"),
        (lambda d: d["effects"][0].update(effect={"name": "colour-enhancement"}), "no effect named"),
        (lambda d: d.update(name="Example One"), "lower-case words"),
        (lambda d: d.update(name="other"), "does not match the file's name"),
        (lambda d: d.update({"class": "stimulant"}), "class must be one of"),
        (lambda d: d.update(about=" "), "about must say"),
        (lambda d: d.update(effects={}), "effects must be a list"),
        (lambda d: d["effects"][0].update(effect="sparkles"), "no effect named 'sparkles'"),
        (lambda d: d["effects"][0].update(standing="measured"), "standing must be one of"),
        (lambda d: d["effects"][0].pop("standing"), "standing must be one of"),
        (lambda d: d["effects"][0].update(source=""), "source must say"),
        (lambda d: d["effects"][0].update(note="x"), "unknown key 'note'"),
        (lambda d: d["effects"][0].pop("params"), "params must be an object"),
        (lambda d: d["effects"][0]["params"].update(sparkle=[[0, 0]]), "no parameter named 'sparkle'"),
        (set_curve(0.5), "a curve is a list"),
        (set_curve([]), "a curve is a list"),
        (set_curve([[0, 0], [1]]), "not an [intensity, value] pair"),
        (set_curve([[0, 0], [1, "1"]]), "not an [intensity, value] pair"),
        (set_curve([[0, 0], [1, True]]), "not an [intensity, value] pair"),
        (set_curve([[0, 0], [1.5, 1]]), "intensities run from 0 to 1"),
        (set_curve([[0, 0], [0.5, 1], [0.5, 2]]), "must rise"),
        (set_curve([[0, 0], [1, 2.5]]), "outside 0.0 to 2.0"),
        (set_curve([[0, 0.1], [1, 1]]), "starts at its default"),
    ],
)
def test_a_profile_that_does_not_hold_its_shape_is_refused_with_the_reason(change, says):
    with pytest.raises(ProfileError) as error:
        parse_profile(broken(change), "example")
    assert says in str(error.value)


def test_every_problem_is_listed_at_once():
    def change(d):
        d.update(format=3)
        d["effects"][0].update(standing="sure")
        d["effects"][0]["params"].update(vividness=[[0, 1]])

    with pytest.raises(ProfileError) as error:
        parse_profile(broken(change), "example")
    assert all(part in str(error.value) for part in ["reads format 1", "standing must be", "starts at its default"])


def test_a_file_that_is_not_json_is_refused_by_name(tmp_path):
    path = tmp_path / "bad.json"
    path.write_text("{", encoding="utf8")
    with pytest.raises(ProfileError, match="bad.json: not JSON"):
        load_profile(path)


def test_every_profile_in_the_repository_loads():
    # The drafts are loaded too: docs/drafts/README.md says `sensorium check` must pass for each.
    drafts = sorted((ROOT / "docs/drafts").glob("*.json"))
    assert drafts
    paths = substance_profiles() + drafts + sorted((ROOT / "tests/profiles").glob("*.json"))
    assert paths
    for path in paths:
        profile = load_profile(path)
        # A substance profile or a draft is never of the class kept for the tests' own profiles, and the reverse.
        # The one exception is the first ketamine version (HK-07): it left the page's list and lives in tests/profiles/
        # as a real substance profile (class `dissociative`), which the page and the Python render are both held to.
        if path == ROOT / "tests/profiles/ketamine.json":
            assert profile.drug_class == "dissociative", path
            continue
        assert (profile.drug_class == "test") == (path.parent == ROOT / "tests/profiles"), path


def test_the_list_the_page_reads_names_every_substance_profile_and_nothing_else():
    # A static site cannot list a folder, so web/profiles/index.json is the list. It holds each name once, in the
    # order the page offers them: the page opens on the first (WB-16), so the order is chosen and not sorted.
    listed = json.loads((ROOT / "web/profiles/index.json").read_text(encoding="utf8"))
    assert len(listed) == len(set(listed)), "a name is listed twice"
    assert sorted(listed) == sorted(path.stem for path in substance_profiles())


def test_no_page_profile_folds_the_whole_scene():
    # The owner's word of 2026-12-03: the fold of the whole scene (`scene-mirroring`, its kaleidoscope with it) looked
    # tacky and unlike what is reported, and it was taken out of the page's DMT draft. The effect stays, with the
    # tests' own profiles; a page profile takes it back only on the owner's word.
    for path in substance_profiles():
        used = {use["effect"] for use in json.loads(path.read_text(encoding="utf8"))["effects"]}
        assert "scene-mirroring" not in used, path.name


def weakened_over_the_top_half(path):
    """The strength parameters of a profile file whose curve, a wave's depth or the depth it hears the sound by (FX-35)
    comes down anywhere from intensity 0.5 to 1, as "effect parameter" strings. A prototype's parameters are the
    page's, and it is passed over."""
    found = []
    for one in json.loads(path.read_text(encoding="utf8"))["effects"]:
        try:
            strengths = {param.name for param in get_effect(one["effect"]).params if param.strength}
        except KeyError:
            continue
        for name, given in one["params"].items():
            if name not in strengths:
                continue
            if isinstance(given, dict):
                depths = [one["depth"] for one in (*given.get("waves", []), *given.get("hears", []))]
                curves = [given["curve"], *depths]
            else:
                curves = [given]
            for curve in curves:
                at = np.linspace(0.5, 1.0, 101)
                sizes = np.abs(np.interp(at, [point[0] for point in curve], [point[1] for point in curve]))
                if np.any(np.diff(sizes) < -1e-12):
                    found.append(f"{one['effect']} {name}")
    return found


def test_no_page_profile_weakens_an_effect_over_the_top_half_of_the_slider(tmp_path):
    # The owner's word of 2026-12-04: the DMT draft looked stronger at 0.9 than at 1, a bug. Its tunnel (`recursion`)
    # fell from 0.85 at 0.9 to 0.35 at 1 to make way for the scene mirror, and still fell once the mirror was out.
    # Since DR-03 the drafts say that from the middle of the slider to the top every effect grows, so over that half
    # no strength parameter comes down. Ketamine's arc through its states falls and rises below the middle, which
    # this leaves alone. A profile that needs an effect to give way near the top says so to the owner first.
    for path in substance_profiles():
        assert weakened_over_the_top_half(path) == [], path.name
    # The check finds the curve that was the bug. FX-48 took `recursion` out of the DMT draft (the tunnel effect took its
    # place), so the test appends a `recursion` entry of its own to the copy it writes, with the falling curves that were
    # the draft's.
    data = json.loads((ROOT / "web/profiles/dmt-draft.json").read_text(encoding="utf8"))
    tunnel = {"effect": "recursion", "standing": "guessed", "source": "made for the test", "params": {}}
    data["effects"].append(tunnel)
    tunnel["params"]["amount"] = [[0, 0], [0.55, 0], [0.9, 0.85], [1, 0.35]]
    (tmp_path / "dmt-draft.json").write_text(json.dumps(data), encoding="utf8")
    assert weakened_over_the_top_half(tmp_path / "dmt-draft.json") == ["recursion amount"]
    # And a depth by which a parameter hears the sound that falls over the top half.
    tunnel["params"]["amount"] = {
        "curve": [[0, 0], [0.55, 0], [0.9, 0.85], [1, 0.9]],
        "hears": [{"feature": "onset", "depth": [[0, 0], [0.9, 0.1], [1, 0.02]]}],
    }
    (tmp_path / "dmt-draft.json").write_text(json.dumps(data), encoding="utf8")
    assert weakened_over_the_top_half(tmp_path / "dmt-draft.json") == ["recursion amount"]


# --- waves ---------------------------------------------------------------------------------------------------


def lines(points, at):
    """A curve read by hand: straight lines between points, level beyond the first and the last."""
    if at <= points[0][0]:
        return points[0][1]
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        if at <= x1:
            return y0 + (y1 - y0) * (at - x0) / (x1 - x0)
    return points[-1][1]


def waved(curve=((0, 0),), waves=None, param="stops"):
    """A profile of brightness-alteration with one parameter given as an object of a curve and waves."""
    entry = {"curve": [list(p) for p in curve]}
    if waves is not None:
        entry["waves"] = waves
    return profile_data(use("brightness-alteration", **{param: entry}))


WAVE = {"period": 4.0, "depth": [[0, 0], [1, 0.5]], "phase": 0.25}
DROP = object()
HERE = "effects[0] (brightness-alteration).stops"


def wave(**change):
    out = dict(WAVE)
    out.update(change)
    return {k: v for k, v in out.items() if v is not DROP}


def waves_of(*waves):
    return waved(waves=list(waves))


def with_params(**params):
    return profile_data(use("brightness-alteration", **params))


def test_a_parameter_given_as_an_object_with_only_a_curve_means_what_the_bare_curve_means():
    curve = [[0, 0], [0.5, 0.4], [1, 1.5]]
    bare = parse_profile(profile_data(use("brightness-alteration", stops=curve))).effects[0]
    wrapped = parse_profile(waved(curve)).effects[0]
    assert wrapped.curves == bare.curves and not wrapped.waves
    for intensity in (0, 0.2, 0.7, 1):
        assert wrapped.values(intensity, 3.5, 0.1) == bare.values(intensity)


def test_a_wave_is_accepted_at_the_edges_of_what_the_format_allows_and_its_depth_is_not_held_to_the_parameters_range():
    # stops runs from -3 to 2, so its range is 5 wide. A depth of 5 is the whole width, though 5 is not in -3 to 2.
    for period in (2, 600, 2.5):
        for phase in (0, 0.999):
            parse_profile(waved(waves=[{"period": period, "depth": [[0, 0], [1, 5]], "phase": phase}]))
    parse_profile(waved(waves=[WAVE] * 4))
    parse_profile(waved(waves=[{"period": 2, "depth": [[0, 0]]}]))
    # A character parameter's depth may start above 0: only a strength parameter's must start at 0.
    parse_profile(waved(curve=[[0, 0.5]], waves=[{"period": 2, "depth": [[0, 0.5], [1, 1]]}], param="swell"))


@pytest.mark.parametrize(
    "data, says",
    [
        # A wave on a steady parameter.
        (waved(curve=[[0, 4]], waves=[WAVE], param="period"), "effects[0] (brightness-alteration).period.waves: period is steady"),
        # A period outside 2 to 600, or not a number.
        (waves_of(wave(period=1.99)), f"{HERE}.waves[0].period: 1.99 is outside 2.0 to 600.0"),
        (waves_of(wave(period=600.5)), f"{HERE}.waves[0].period: 600.5 is outside"),
        (waves_of(wave(period=0)), f"{HERE}.waves[0].period: 0 is outside"),
        (waves_of(wave(period="4")), f"{HERE}.waves[0].period: '4' is not a number"),
        (waves_of(wave(period=True)), f"{HERE}.waves[0].period: True is not a number"),
        (waves_of(wave(period=None)), f"{HERE}.waves[0].period: None is not a number"),
        # A depth that is not a curve, or has a value outside 0 to the width of the range.
        (waves_of(wave(depth=0.5)), f"{HERE}.waves[0].depth: a curve is a list"),
        (waves_of(wave(depth=[])), f"{HERE}.waves[0].depth: a curve is a list"),
        (waves_of(wave(depth=[[0, 0], [1]])), f"{HERE}.waves[0].depth: [1] is not an [intensity, value] pair"),
        (waves_of(wave(depth=[[0, 0], [1, True]])), f"{HERE}.waves[0].depth: [1, True] is not an"),
        (waves_of(wave(depth=[[0, 0], [1.5, 1]])), f"{HERE}.waves[0].depth: intensities run from 0 to 1"),
        (waves_of(wave(depth=[[0, 0], [0.5, 1], [0.5, 2]])), f"{HERE}.waves[0].depth: intensities must rise"),
        (waves_of(wave(depth=[[0, 0], [1, 5.01]])), f"{HERE}.waves[0].depth: 5.01 is outside 0 to 5.0"),
        (waves_of(wave(depth=[[0, 0], [1, -0.1]])), f"{HERE}.waves[0].depth: -0.1 is outside 0 to 5.0"),
        # A strength parameter's depth starts at 0.
        (waves_of(wave(depth=[[0, 0.1], [1, 1]])), f"{HERE}.waves[0].depth: a strength parameter's depth starts at 0"),
        # A phase outside 0 up to 1, or not a number.
        (waves_of(wave(phase=-0.01)), f"{HERE}.waves[0].phase: -0.01 is outside 0 up to but not including 1"),
        (waves_of(wave(phase=1)), f"{HERE}.waves[0].phase: 1 is outside 0 up to but not including 1"),
        (waves_of(wave(phase="0.5")), f"{HERE}.waves[0].phase: '0.5' is not a number"),
        (waves_of(wave(phase=False)), f"{HERE}.waves[0].phase: False is not a number"),
        # No waves in the list, or more than four.
        (waved(waves=[]), f"{HERE}.waves: waves is a list of one to 4 waves"),
        (waved(waves={}), f"{HERE}.waves: waves is a list of one to 4 waves"),
        (waved(waves=[WAVE] * 5), f"{HERE}.waves: 5 waves; at most 4"),
        (waved(waves=[WAVE, 3]), f"{HERE}.waves[1]: a wave is an object"),
        # An unknown key in the object or in a wave.
        (with_params(stops={"curve": [[0, 0]], "note": 1}), f"{HERE}: unknown key 'note'"),
        (waves_of(wave(speed=2)), f"{HERE}.waves[0]: unknown key 'speed'"),
        # A missing curve, period or depth.
        (with_params(stops={"waves": [WAVE]}), f"{HERE}: missing key 'curve'"),
        (waves_of(wave(period=DROP)), f"{HERE}.waves[0]: missing key 'period'"),
        (waves_of(wave(depth=DROP)), f"{HERE}.waves[0]: missing key 'depth'"),
        # The curve of an object is held to the rules of any curve.
        (waved(curve=[[0, 0], [1, 2.5]], waves=[WAVE]), f"{HERE}.curve: 2.5 is outside -3.0 to 2.0"),
        (waved(curve=[[0, 0.5]], waves=[WAVE]), f"{HERE}.curve: a strength parameter starts at its default"),
    ],
)
def test_a_wave_that_does_not_hold_its_shape_is_refused_with_the_reason_and_the_place(data, says):
    with pytest.raises(ProfileError) as error:
        parse_profile(data)
    assert says in str(error.value)


def test_every_problem_with_a_wave_is_listed_at_once():
    data = waves_of(wave(period=1, phase=2), wave(depth=[[0, 9]]), {"depth": [[0, 0]], "x": 1})
    with pytest.raises(ProfileError) as error:
        parse_profile(data)
    for part in ("waves[0].period", "waves[0].phase", "waves[1].depth", "waves[2]: unknown key 'x'", "waves[2]: missing key 'period'"):
        assert part in str(error.value)


def test_a_value_is_its_curve_plus_each_waves_depth_times_the_sine_of_its_place_in_the_swing():
    import math

    curve = [[0, 0], [1, 1]]
    waves = [
        {"period": 4.0, "depth": [[0, 0], [1, 0.4]], "phase": 0.25},
        {"period": 7.5, "depth": [[0, 0], [0.5, 0.3], [1, 0.2]]},
        {"period": 600, "depth": [[0, 0], [0.2, 0.05], [0.8, 0.15]], "phase": 0.6},
    ]
    for count in (1, 3):
        one = parse_profile(waved(curve, waves[:count])).effects[0]
        moved = False
        for intensity in (0, 0.3, 1):
            for seconds in (0, 0.5, 1.7, 100):
                value = lines(curve, intensity)
                for w in waves[:count]:
                    value += lines(w["depth"], intensity) * math.sin(2 * math.pi * (seconds / w["period"] + w.get("phase", 0)))
                assert -3 < value < 2, "the case must stay inside the range, or it tests the clip"
                assert one.values(intensity, seconds)["stops"] == pytest.approx(value, abs=1e-12), (count, intensity, seconds)
                moved |= abs(value - lines(curve, intensity)) > 0.01
        assert moved, "the waves did not move the value anywhere"


def test_a_value_with_no_waves_is_the_curves_number_to_the_last_bit_at_any_time():
    curve = [[0, 0], [0.37, 0.123456789], [1, 1.7]]
    for data in (profile_data(use("brightness-alteration", stops=curve)), waved(curve)):
        one = parse_profile(data).effects[0]
        for intensity in (0, 0.1, 0.2999999, 0.37, 0.9, 1):
            for seconds in (0, 3.3, 1000):
                assert one.values(intensity, seconds)["stops"] == float(np.interp(intensity, [0, 0.37, 1], [0, 0.123456789, 1.7]))


def test_a_wave_that_would_pass_the_ranges_edge_gives_the_edge_and_never_a_value_outside_the_range():
    import math

    # stops runs from -3 to 2. A curve at 0 and a depth of 5, the full width, would swing from 5 to -5.
    one = parse_profile(waved([[0, 0]], [{"period": 2, "depth": [[0, 0], [1, 5]]}])).effects[0]
    swing = [one.values(1.0, step / 40)["stops"] for step in range(81)]  # two full swings
    assert min(swing) == -3.0 and max(swing) == 2.0
    for step, got in enumerate(swing):
        raw = 5 * math.sin(2 * math.pi * step / 80)
        assert got == pytest.approx(min(max(raw, -3.0), 2.0), abs=1e-12)
    assert sum(g == 2.0 for g in swing) > 10 and sum(g == -3.0 for g in swing) > 10, "both edges are held for a while"
    # Intensity 0 has a depth of 0, so nothing swings and the value is the curve's.
    assert {one.values(0.0, step / 40)["stops"] for step in range(81)} == {0.0}


def test_a_steady_parameter_is_read_at_the_hold_and_the_others_at_the_intensity(stand_ins):
    from conftest import Record

    one = parse_profile(profile_data(use("test-record", swing=[[0, 0], [1, 4]], pace=[[0, 1], [1, 5]]))).effects[0]
    assert Record.params[2].steady and not Record.params[0].steady
    got = one.values(0.25, 3.0, hold=0.5)
    assert (got["swing"], got["pace"]) == (1.0, 3.0)
    assert one.values(0.25)["pace"] == 2.0, "with no hold the intensity is read"
    assert one.values(0.25, 3.0, hold=None)["pace"] == 2.0


# Closed eyes (FX-47): the profile's `closed`, drawn only by the page. The loader checks it as it checks `effects`.
CLOSED = {
    "light": [[0, 0.02], [1, 0.05]],
    "arrive": 0.5,
    "effects": [use("visual-noise", amount=[[0, 0], [1, 0.15]]), use("visual-haze", density=[[0, 0], [1, 0.3]])],
}


def with_closed(closed):
    return dict(profile_data(use("blinks", closed=[[0, 0], [1, 1]], shut=[[0, 2]])), closed=closed)


def test_a_profile_with_closed_loads_and_one_without_has_none(tmp_path):
    path = tmp_path / "made-up.json"
    path.write_text(json.dumps(with_closed(CLOSED)), encoding="utf8")
    profile = load_profile(path)
    assert [one.effect.name for one in profile.closed.effects] == ["visual-noise", "visual-haze"]
    assert profile.closed.light == ((0.0, 0.02), (1.0, 0.05)) and profile.closed.arrive == 0.5
    left_out = parse_profile(with_closed({"effects": []})).closed
    assert (left_out.effects, left_out.light, left_out.arrive, left_out.linger) == ((), 0.03, 0.6, 0.0)
    assert parse_profile(with_closed({**CLOSED, "linger": 1.5})).closed.linger == 1.5
    assert parse_profile(profile_data(use("blinks"))).closed is None
    assert left_out.sound == ()
    heard = parse_profile(with_closed({**CLOSED, "sound": [use("static", amount=[[0, 0], [1, 0.5]])]})).closed
    assert [one.effect.name for one in heard.sound] == ["static"]


@pytest.mark.parametrize(
    ("change", "words"),
    [
        ({"colour": 1}, "closed: unknown key 'colour'"),
        ({"effects": [use("no-such-effect")]}, "closed.effects[0]: no effect named 'no-such-effect'"),
        ({"effects": [use("visual-noise", amount=[[0, 0.1]])]}, "closed.effects[0] (visual-noise).amount: a strength parameter"),
        ({"light": 0.3}, "closed.light: must be a number from 0 to 0.25"),
        ({"light": [[0, 0.02], [1, 0.4]]}, "closed.light: a grey runs from 0 to 0.25"),
        ({"arrive": 6}, "closed.arrive: must be a number of seconds from 0 to 5"),
        ({"arrive": -0.1}, "closed.arrive: must be a number of seconds from 0 to 5"),
        ({"arrive": True}, "closed.arrive: must be a number of seconds from 0 to 5"),
        ({"linger": -0.1}, "closed.linger: must be a number of seconds from 0 to 5"),
        ({"linger": 5.5}, "closed.linger: must be a number of seconds from 0 to 5"),
        ({"linger": "1"}, "closed.linger: must be a number of seconds from 0 to 5"),
        ({"linger": True}, "closed.linger: must be a number of seconds from 0 to 5"),
        # AU-28: the sound of the closed eyes, by the rules of `sound`, and with no spread. The page's words are the same.
        ({"sound": {}}, "closed.sound: must be a list"),
        ({"sound": [use("no-such-effect")]}, "closed.sound[0]: no sound effect named 'no-such-effect'"),
        ({"sound": [use("static", amount=[[0, 0.1], [1, 0.5]])]}, "closed.sound[0] (static).amount: a strength parameter"),
        ({"sound": [use("static", volume=[[0, 0]])]}, "closed.sound[0] (static): no parameter named 'volume'"),
        ({"sound": [dict(use("static"), standing="sure")]}, "closed.sound[0] (static): standing must be one of"),
        (
            {"sound": [use("static", amount={"curve": [[0, 0], [1, 0.5]], "spread": 0.2})]},
            "closed.sound[0] (static).amount.spread: the versions do not reach this list, so a spread here does nothing",
        ),
    ],
)
def test_closed_is_refused_where_it_is_wrong_with_a_message_that_names_the_place(tmp_path, change, words):
    path = tmp_path / "made-up.json"
    path.write_text(json.dumps(with_closed({**CLOSED, **change})), encoding="utf8")
    with pytest.raises(ProfileError) as caught:
        load_profile(path)
    assert words in str(caught.value)


def test_closed_without_effects_or_not_an_object_is_refused():
    with pytest.raises(ProfileError, match="closed: missing key 'effects'"):
        parse_profile(with_closed({"light": 0.05}))
    with pytest.raises(ProfileError, match='closed: must be an object with "effects", and optionally "sound", "light", "arrive" and "linger"'):
        parse_profile(with_closed([1]))


def test_check_names_closed_eyes_as_page_only_and_the_render_ignores_closed(tmp_path, capsys):
    from sensorium.cli import main

    shut = tmp_path / "made-up.json"
    shut.write_text(json.dumps(with_closed(CLOSED)), encoding="utf8")
    assert main(["check", str(shut)]) == 0
    assert "page only: closed eyes" in capsys.readouterr().out
    plain = tmp_path / "plain" / "made-up.json"
    plain.parent.mkdir()
    plain.write_text(json.dumps({k: v for k, v in with_closed(CLOSED).items() if k != "closed"}), encoding="utf8")
    assert main(["check", str(plain)]) == 0
    assert "page only" not in capsys.readouterr().out
    source = tmp_path / "scene.png"
    assert main(["synth", "scene", str(source)]) == 0
    outs = []
    for name, profile in (("shut", shut), ("plain", plain)):
        target = tmp_path / f"{name}.png"
        assert main(["render", str(source), "-p", str(profile), "-i", "1", "-o", str(target)]) == 0
        outs.append(target.read_bytes())
    assert outs[0] == outs[1]


# FX-51: a view that builds at rest and one swell for picture and sound, the profile's `settle`. Only the page draws it.
SETTLE = {"build": 7, "floor": 0.8, "swell": 0.12, "period": 5}


def with_settle(settle):
    return dict(profile_data(use("colour-enhancement", vividness=[[0, 0], [1, 1]])), settle=settle)


def test_a_profile_with_settle_loads_and_one_without_has_none():
    from sensorium.profile import Settle

    assert parse_profile(with_settle(SETTLE)).settle == Settle(7.0, 0.8, 0.12, 5.0)
    assert parse_profile(profile_data(use("colour-enhancement", vividness=[[0, 0], [1, 1]]))).settle is None
    # Each end of each range is allowed.
    assert parse_profile(with_settle({"build": 1, "floor": 0.3, "swell": 0, "period": 1})).settle is not None
    assert parse_profile(with_settle({"build": 60, "floor": 1, "swell": 0.5, "period": 30})).settle is not None


@pytest.mark.parametrize(
    "settle, says",
    [
        ([1], "settle: must be an object"),
        (7, "settle: must be an object"),
        ({"build": 7, "floor": 0.8, "swell": 0.12}, "settle: missing key 'period'"),
        ({**SETTLE, "depth": 1}, "settle: unknown key 'depth'"),
        ({**SETTLE, "build": 0.5}, "settle.build: must be a number from 1 to 60"),
        ({**SETTLE, "build": 61}, "settle.build: must be a number from 1 to 60"),
        ({**SETTLE, "floor": 0.2}, "settle.floor: must be a number from 0.3 to 1"),
        ({**SETTLE, "floor": True}, "settle.floor: must be a number from 0.3 to 1"),
        ({**SETTLE, "swell": -0.1}, "settle.swell: must be a number from 0 to 0.5"),
        ({**SETTLE, "swell": 0.6}, "settle.swell: must be a number from 0 to 0.5"),
        ({**SETTLE, "period": "5"}, "settle.period: must be a number from 1 to 30"),
        ({**SETTLE, "period": 31}, "settle.period: must be a number from 1 to 30"),
    ],
)
def test_a_settle_that_does_not_hold_its_shape_is_refused_with_these_words(settle, says):
    with pytest.raises(ProfileError) as caught:
        parse_profile(with_settle(settle))
    assert says in str(caught.value)


def test_a_profile_may_say_where_the_pages_slider_opens_and_one_that_does_not_opens_at_the_middle():
    # WB-69: read by the page. `web/tests/opens.test.mjs` holds the page to the same refusals in the same words.
    assert parse_profile({**GOOD, "opens": 0.85}).opens == 0.85
    assert parse_profile({**GOOD, "opens": 1}).opens == 1.0
    assert parse_profile(GOOD).opens == 0.5


@pytest.mark.parametrize("opens", [0, 1.1, "0.5", True])
def test_an_opens_out_of_its_range_is_refused_with_these_words(opens):
    with pytest.raises(ProfileError) as caught:
        parse_profile({**GOOD, "opens": opens})
    assert str(caught.value) == "opens: must be a number above 0 and at most 1"


def test_check_names_settle_as_page_only_and_the_render_ignores_it(tmp_path, capsys):
    from sensorium.cli import main

    settled = tmp_path / "made-up.json"
    settled.write_text(json.dumps(with_settle(SETTLE)), encoding="utf8")
    assert main(["check", str(settled)]) == 0
    assert "page only: settle" in capsys.readouterr().out
    plain = tmp_path / "plain" / "made-up.json"
    plain.parent.mkdir()
    plain.write_text(json.dumps({k: v for k, v in with_settle(SETTLE).items() if k != "settle"}), encoding="utf8")
    assert main(["check", str(plain)]) == 0
    assert "page only" not in capsys.readouterr().out
    source = tmp_path / "scene.png"
    assert main(["synth", "scene", str(source)]) == 0
    outs = []
    for name, profile in (("settled", settled), ("plain", plain)):
        target = tmp_path / f"{name}.png"
        assert main(["render", str(source), "-p", str(profile), "-i", "1", "-o", str(target)]) == 0
        outs.append(target.read_bytes())
    assert outs[0] == outs[1]


# ---- versions: spreads and choices (PF-02) ----
# The Python has no versions: it checks `spread` and `choices` as the page does, in the same words, and draws the profile as
# written, the first version. The page's refusals and the Python's are held to each other in web/tests/versions.test.mjs.


def _versions_data():
    data = profile_data(
        use("colour-enhancement", vividness={"curve": [[0, 0], [1, 1.6]], "spread": 0.4}),
        use("visual-noise", amount=[[0, 0], [1, 0.2]]),
    )
    data["sound"] = [use("knocks", amount={"curve": [[0, 0], [1, 0.5]], "spread": 0.2})]
    data["choices"] = [
        {
            "name": "noise",
            "options": [
                {"name": "some", "share": 0.6},
                {"name": "more", "share": 0.4, "set": [{"effect": "visual-noise", "param": "amount", "value": {"curve": [[0, 0], [1, 0.3]], "spread": 0.1}}]},
            ],
        }
    ]
    return data


def _without_versions(data):
    out = copy.deepcopy(data)
    out.pop("choices", None)
    for entry in out["effects"] + out.get("sound", []):
        for value in entry["params"].values():
            if isinstance(value, dict):
                value.pop("spread", None)
    return out


def test_a_profile_with_spreads_and_choices_is_drawn_as_written_the_first_version():
    versioned = parse_profile(_versions_data())
    written = parse_profile(_without_versions(_versions_data()))
    for intensity in (0, 0.3, 1):
        assert [use_.values(intensity) for use_ in versioned.effects] == [use_.values(intensity) for use_ in written.effects]
        assert [use_.values(intensity) for use_ in versioned.sound] == [use_.values(intensity) for use_ in written.sound]
    assert versioned.effects[1].values(1)["amount"] == 0.2  # the first option, not the second's 0.3


def _refused(change):
    data = _versions_data()
    change(data)
    with pytest.raises(ProfileError) as caught:
        parse_profile(data)
    return str(caught.value)


def _option_set(entries):
    def change(data):
        data["choices"][0]["options"][1]["set"] = entries

    return change


@pytest.mark.parametrize(
    "change, says",
    [
        (lambda d: d["effects"][0]["params"]["vividness"].update(spread=0), "effects[0] (colour-enhancement).vividness.spread: must be a number above 0 and at most 0.5"),
        (lambda d: d["effects"][0]["params"]["vividness"].update(spread=0.6), "vividness.spread: must be a number above 0 and at most 0.5"),
        (lambda d: d["effects"][0]["params"]["vividness"].update(spread=True), "vividness.spread: must be a number above 0 and at most 0.5"),
        (lambda d: d["effects"][0]["params"].update(vividness={"spread": 0.2}), "effects[0] (colour-enhancement).vividness: missing key 'curve'"),
        (lambda d: d["sound"][0]["params"]["amount"].update(spread="0.2"), "sound[0] (knocks).amount.spread: must be a number above 0 and at most 0.5"),
        (lambda d: d.update(choices=[]), "choices: must be a list of 1 to 8 choices"),
        (lambda d: d.update(choices={}), "choices: must be a list of 1 to 8 choices"),
        (lambda d: d["choices"][0]["options"].pop(), "choices[0].options: must be a list of 2 to 8 options"),
        (lambda d: d["choices"][0].update(name=" "), "choices[0].name: must be a string that is not empty"),
        (lambda d: d["choices"].append(copy.deepcopy(d["choices"][0])), "choices[1].name: an earlier choice has this name"),
        (lambda d: d["choices"][0]["options"][1].update(name="some"), "choices[0].options[1].name: an earlier option of this choice has this name"),
        (lambda d: d["choices"][0]["options"][0].update(share=True), "choices[0].options[0].share: must be a number above 0"),
        (lambda d: d["choices"][0]["options"][0].update(share=0.5), "choices[0].options: the shares must sum to 1"),
        # Round 2: a sum a hair over 1, which a looser tolerance (1e-3) would take.
        (lambda d: d["choices"][0]["options"][0].update(share=0.6001), "choices[0].options: the shares must sum to 1"),
        (lambda d: d["choices"][0]["options"][0].update(set=[]), "choices[0].options[0]: the first option is the profile as written, so it has no set"),
        (lambda d: d["choices"][0].update(why="x"), "choices[0]: unknown key 'why'"),
        (_option_set({}), "choices[0].options[1].set: must be a list"),
        (_option_set([{"effect": "visual-noise", "param": "amount"}]), "choices[0].options[1].set[0]: missing key 'value'"),
        (_option_set([{"list": "closed", "effect": "visual-noise", "param": "amount", "value": [[0, 0]]}]), "set[0].list: the profile has no closed"),
        (_option_set([{"list": "eyes", "effect": "visual-noise", "param": "amount", "value": [[0, 0]]}]), "set[0].list: must be one of effects, sound, closed"),
        (_option_set([{"effect": "contrast", "param": "amount", "value": [[0, 0]]}]), "set[0].effect: effects has no entry named 'contrast'"),
        (_option_set([{"effect": "visual-noise", "param": "glow", "value": [[0, 0]]}]), "set[0].param: visual-noise has no parameter named 'glow'"),
        (_option_set([{"list": "sound", "effect": "knocks", "param": "glow", "value": [[0, 0]]}]), "set[0].param: knocks has no parameter named 'glow'"),
        (_option_set([{"effect": "visual-noise", "param": "amount", "value": [[0, 0], [1, 0.5]]}]), "choices[0].options[1]: effects[1] (visual-noise).amount: 0.5 is outside 0.0 to 0.3"),
        (_option_set([{"effect": "visual-noise", "param": "amount", "value": [[0, 0]]}, {"effect": "visual-noise", "param": "amount", "value": [[0, 0]]}]), "set[1]: this option sets effects visual-noise.amount twice"),
        (
            lambda d: d["choices"].append({"name": "two", "options": [{"name": "a", "share": 0.5}, {"name": "b", "share": 0.5, "set": [{"effect": "visual-noise", "param": "amount", "value": [[0, 0]]}]}]}),
            "choices[1].options[1].set[0]: effects visual-noise.amount is set by choices[0] too",
        ),
    ],
)
def test_spreads_and_choices_that_do_not_hold_their_shape_are_refused_with_these_words(change, says):
    assert says in _refused(change)


def test_an_option_is_not_blamed_for_a_fault_of_the_profile_as_written():
    message = _refused(lambda d: d["effects"][0].update(standing="sure"))
    assert "standing must be one of" in message
    assert "choices[0]" not in message


def test_check_counts_the_choices_and_every_spread_and_says_nothing_of_versions_for_a_profile_without_them(tmp_path, capsys):
    from sensorium.cli import main

    with_versions = tmp_path / "made-up.json"
    data = _versions_data()
    data["closed"] = {"effects": [use("visual-noise", amount={"curve": [[0, 0], [1, 0.1]], "spread": 0.3})]}
    with_versions.write_text(json.dumps(data), encoding="utf8")
    assert main(["check", str(with_versions)]) == 0
    lines = capsys.readouterr().out.splitlines()
    assert lines[0].startswith(f"{with_versions}: ok (")
    # Two in the lists as written (`effects`, `sound`), one in `closed.effects` and one in the value of a `set`.
    assert lines[1] == "versions: 1 choices, 4 spreads (the Python draws the first version)"
    plain = tmp_path / "plain" / "made-up.json"
    plain.parent.mkdir()
    plain.write_text(json.dumps(_without_versions(_versions_data())), encoding="utf8")
    assert main(["check", str(plain)]) == 0
    assert "versions" not in capsys.readouterr().out


# ---- AU-23: a sound parameter's `places` ----


def with_places(places, list_name="sound"):
    """A profile whose one sound entry's drone (or, with `list_name` "effects", whose picture parameter) holds `places`."""
    data = profile_data(use("colour-enhancement", vividness=[[0, 0], [1, 1]]))
    data["sound"] = [
        {"effect": "tinnitus", "standing": "guessed", "source": "test", "params": {"drone": {"curve": [[0, 0], [1, 0.5]], "places": places}}}
    ]
    if list_name == "effects":
        data["effects"][0]["params"]["vividness"] = {"curve": [[0, 0], [1, 1]], "places": places}
    return data


def test_a_sound_parameter_with_places_loads_and_the_render_does_not_use_it():
    from sensorium.profile import PLACE_NAMES

    profile = parse_profile(with_places({"hall": 0.8, "being": 0.5, "black": 0.3, "flare": 4, "wheel": 0}))
    assert profile.sound[0].places == {"drone": {"hall": 0.8, "being": 0.5, "black": 0.3, "flare": 4.0, "wheel": 0.0}}
    # The values are the curve's alone: only the page follows the places.
    assert profile.sound[0].values(1.0)["drone"] == 0.5
    # An empty `places` is allowed and does nothing.
    assert parse_profile(with_places({})).sound[0].places == {}
    # The names are geometry's places with spaces made `-`, then its changes (web/effects/geometry.js, WHOS and CHANGES).
    source = (ROOT / "web/effects/geometry.js").read_text(encoding="utf8")
    whos = json.loads(source.split("export const WHOS = ")[1].split(";")[0].replace("'", '"'))
    changes = json.loads(source.split("export const CHANGES = ")[1].split(";")[0].replace("'", '"'))
    assert PLACE_NAMES == tuple([who.replace(" ", "-") for who in whos] + changes)


@pytest.mark.parametrize(
    ("data", "says"),
    [
        (
            with_places({"tunnel": 2}),
            'places: "tunnel" is not a place or a change; the names are wheel, being, hall, being-over-hall, chamber, flare, black, dissolve',
        ),
        (with_places({"flare": 5}), 'places: the factor for "flare" is a number from 0 to 4, not 5'),
        (with_places({"flare": -0.5}), 'places: the factor for "flare" is a number from 0 to 4, not -0.5'),
        (with_places({"flare": True}), 'places: the factor for "flare" is a number from 0 to 4, not true'),
        (with_places({"hall": 1}, "effects"), "places is for a parameter of a sound entry"),
    ],
)
def test_places_that_do_not_hold_their_shape_are_refused_with_these_words(data, says):
    with pytest.raises(ProfileError) as caught:
        parse_profile(data)
    assert says in str(caught.value)


def test_check_names_places_as_page_only_after_the_others(tmp_path, capsys):
    from sensorium.cli import main

    placed = tmp_path / "made-up.json"
    placed.write_text(json.dumps(dict(with_places({"hall": 0.8}), settle=SETTLE)), encoding="utf8")
    assert main(["check", str(placed)]) == 0
    assert "page only: settle, places)" in capsys.readouterr().out
    plain = tmp_path / "plain" / "made-up.json"
    plain.parent.mkdir()
    plain.write_text(json.dumps(with_places({})), encoding="utf8")
    assert main(["check", str(plain)]) == 0
    assert "page only" not in capsys.readouterr().out
