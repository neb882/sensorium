"""Profiles: a substance as a data file over the shared effects. `docs/PROFILES.md` describes the shape."""

from __future__ import annotations

import json
import math
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

from sensorium.effects import SLUG, Effect, Param, all_effects
from sensorium.sound import SoundEffect, all_sound_effects
from sensorium.sound.features import key_of

FORMAT = 1
CLASSES = ("psychedelic", "dissociative", "deliriant", "test")
# Where a profile's figures come from. "not built yet" is not a standing a figure in use can have.
STANDINGS = ("described", "matched", "rated", "guessed")

Curve = tuple[tuple[float, float], ...]

# The page's prototypes: effects that the page draws and the Python does not build yet (HK-02, `docs/EFFECTS.md`, "How
# to add an effect"). `web/prototypes.json` lists their names. A profile may name one; the loader checks the entry's shape
# and cannot check its parameters, whose ranges live in the page's module, so a profile that names one is page-only.
PROTOTYPES_FILE = Path(__file__).resolve().parent.parent / "web" / "prototypes.json"

# The shortest time one wave takes to swing, in seconds. At 2 seconds one wave makes at most one rise and one
# fall in 2 seconds, which is half a flash a second against the limit of three (WCAG 2.x, 2.3.1). That is a
# margin for one wave on its own. It says nothing of several waves through an effect together, so the flashes
# of a finished render are still counted (`CLAUDE.md`, hard rules).
MIN_PERIOD = 2.0
MAX_PERIOD = 600.0
MAX_WAVES = 4
# What a parameter can follow in the sound (FX-35, `sensorium/sound/features.py`), and how many it may follow at once.
HEARD = ("level", "onset", "low", "high", "middle", "slow")
MAX_HEARS = 2
# How an entry may shape its feature (FX-56, `shaped` in `sensorium/sound/features.py`): each key's range, guessed from the
# second model's reply 042 (answers 0.10 to 0.42 s late, falling over 0.4 to 1.8 s). Each is optional and 0 when left out.
SHAPING = {"floor": (0.0, 0.9), "fall": (0.0, 3.0), "lag": (0.0, 0.5)}
# Versions (PF-02, `docs/PROFILES.md`, "Versions: spreads and choices"): the largest spread of a parameter, and how many choices
# a profile and options a choice may hold. The same figures as `web/lib/profile.js`. The Python has no versions: it checks these
# keys and draws the profile as written, which is the first version.
MAX_SPREAD = 0.5
MAX_CHOICES = 8
MIN_OPTIONS = 2
MAX_OPTIONS = 8
LISTS = ("effects", "sound", "closed")


class ProfileError(ValueError):
    """A profile file that does not hold its shape. The message lists every problem found."""


def prototype_names() -> tuple[str, ...]:
    """The names in `web/prototypes.json`: the page's effects that have no Python effect yet. None when the file is
    not there (a copy of the package without the page)."""
    try:
        names = json.loads(PROTOTYPES_FILE.read_text(encoding="utf8"))
    except FileNotFoundError:
        return ()
    return tuple(name for name in names if name not in all_effects())


@dataclass(frozen=True)
class Wave:
    """A slow swing about a parameter's curve: `depth` (over intensity) times a sine of `period` seconds."""

    period: float
    depth: Curve
    phase: float = 0.0


@dataclass(frozen=True)
class Hears:
    """A parameter following a feature of the input's sound (FX-35): `depth` (over intensity) times the feature, which
    runs from 0 to 1. A depth below 0 turns the parameter down as the feature rises."""

    feature: str
    depth: Curve
    # How the feature is shaped first (FX-56): a floor, a fall in seconds and a lag in seconds, 0 for none of each.
    floor: float = 0.0
    fall: float = 0.0
    lag: float = 0.0
    # Whether the entry names any of the three: such an entry reads its shaped series, under its `key`.
    shaping: bool = False

    @property
    def key(self) -> str:
        """What the entry is read under in `Hearing.at`'s result: the feature's name, or for an entry that shapes it, the
        feature, floor, fall and lag joined by `|` (`key_of`)."""
        if not self.shaping:
            return self.feature
        return key_of(self.feature, self.floor, self.fall, self.lag)


def _read(curve: Curve, at: float) -> float:
    xs, ys = zip(*curve)
    return float(np.interp(at, xs, ys))


@dataclass(frozen=True)
class EffectUse:
    effect: type[Effect] | type[SoundEffect]
    standing: str
    source: str
    curves: dict[str, Curve]
    waves: dict[str, tuple[Wave, ...]] = field(default_factory=dict)
    hears: dict[str, tuple[Hears, ...]] = field(default_factory=dict)
    # AU-23: a sound parameter's factor for each place at the DMT draft's top and each kind of change. Only the page follows the
    # places (they are a page-only effect's schedule), so the Python checks it and does not use it in a render.
    places: dict[str, dict[str, float]] = field(default_factory=dict)

    def values(
        self, intensity: float, seconds: float = 0.0, hold: float | None = None, heard: dict[str, float] | None = None
    ) -> dict[str, float]:
        """Each of the effect's parameters at this intensity and this many seconds into the render.

        One the profile leaves out is at its default. A parameter with waves is its curve plus each wave's depth
        times the sine of its place in the swing, held to the parameter's range. A parameter that hears (FX-35) adds,
        for each of its `hears`, the depth at the intensity times the feature in `heard` (the features at this frame's
        seconds, `Hearing.at`; `None` is a clip with no sound, every feature 0), and is held to the range too. A steady
        parameter is read at `hold` (the render's own intensity; `None` means `intensity`) and takes no wave. Where
        `hold` is not `intensity`, a steady parameter that is also a strength adds `NAME_share`: its curve at
        `intensity` over its curve at `hold`, held to 0 to 1 (1 where the held value is 0).
        """
        out = {}
        for param in self.effect.params:
            curve = self.curves.get(param.name)
            if curve is None:
                out[param.name] = param.default
                continue
            value = _read(curve, hold if param.steady and hold is not None else intensity)
            waves = self.waves.get(param.name)
            if waves:
                for wave in waves:
                    value += _read(wave.depth, intensity) * math.sin(2.0 * math.pi * (seconds / wave.period + wave.phase))
            hears = self.hears.get(param.name)
            if hears:
                for one in hears:
                    value += _read(one.depth, intensity) * (heard[one.key] if heard else 0.0)
            if waves or hears:
                value = min(max(value, param.low), param.high)
            out[param.name] = value
            if param.steady and param.strength and hold is not None and hold != intensity:
                # A steady strength (the march of colour-shifting) is held at the render's intensity, so its effect
                # is handed its share as well: its value at the frame's intensity over the held one, 0 to 1. The
                # effect weights what it does by the share, so that a fall comes down to the input.
                now = _read(curve, intensity)
                out[f"{param.name}_share"] = min(max(now / value, 0.0), 1.0) if value != 0.0 else 1.0
        return out


@dataclass(frozen=True)
class Comedown:
    """A come-down by way of black (WB-40, the profile's `comedown`): the picture goes to black over the first half of
    `dip` (a share of the come-down), comes back over its second half at the intensity `start` (the key `from`), and comes
    down from there to the input over the rest. Every figure a profile gives it is a guess."""

    start: float
    dip: float


def _comedown(raw, problems: list[str]) -> Comedown | None:
    """The profile's `comedown`, checked: the page's `checkComedown` refuses the same things in the same words. No message
    repeats the value given, since the Python and the page print a number differently."""
    if not isinstance(raw, dict):
        problems.append('comedown: must be an object with "from" and "dip"')
        return None
    for key in sorted(set(raw) - {"from", "dip"}):
        problems.append(f"comedown: unknown key {key!r}")
    if "from" not in raw or "dip" not in raw:
        problems.append('comedown: must be an object with "from" and "dip"')
        return None
    start, dip = raw["from"], raw["dip"]
    good = True
    if not (_number(start) and 0 < start < 1):
        problems.append("comedown.from: must be a number above 0 and under 1")
        good = False
    if not (_number(dip) and 0 < dip <= 0.5):
        problems.append("comedown.dip: must be a number above 0 and at most 0.5")
        good = False
    return Comedown(float(start), float(dip)) if good else None


@dataclass(frozen=True)
class Comeup:
    """A come-up that slows over a stretch of the slider (WB-47, the profile's `comeup`): the stretch from `start` (the key
    `from`) to `end` (the key `to`) takes `share` of the come-up, where the intensity set is at or over `end`. Guessed."""

    start: float
    end: float
    share: float


def _comeup(raw, problems: list[str]) -> Comeup | None:
    """The profile's `comeup`, checked: the page's `checkComeup` refuses the same things in the same words."""
    shape = 'comeup: must be an object with "from", "to" and "share"'
    if not isinstance(raw, dict):
        problems.append(shape)
        return None
    for key in sorted(set(raw) - {"from", "to", "share"}):
        problems.append(f"comeup: unknown key {key!r}")
    if not {"from", "to", "share"} <= set(raw):
        problems.append(shape)
        return None
    start, end, share = raw["from"], raw["to"], raw["share"]
    good = True
    if not (_number(start) and start > 0 and (not _number(end) or start < end)):
        problems.append('comeup.from: must be a number above 0 and under "to"')
        good = False
    if not (_number(end) and end <= 1 and (not _number(start) or end > start)):
        problems.append('comeup.to: must be a number above "from" and at most 1')
        good = False
    if not (_number(share) and 0 < share < 1):
        problems.append("comeup.share: must be a number above 0 and under 1")
        good = False
    return Comeup(float(start), float(end), float(share)) if good else None


# Where the page's slider stands when a profile without `opens` is chosen (WB-69). The same as OPENS of `web/lib/profile.js`.
OPENS = 0.5


def _opens(raw, problems: list[str]) -> float:
    """The profile's `opens` (WB-69), checked: where the page's slider stands when the profile is chosen. The page's
    `checkOpens` refuses the same things in the same words. A render does not use it."""
    if _number(raw) and 0 < raw <= 1:
        return float(raw)
    problems.append("opens: must be a number above 0 and at most 1")
    return OPENS


# A view that builds at rest (FX-51, the profile's `settle`): the range of each key, both ends allowed. The same figures as
# SETTLE_RANGES of `web/lib/settle.js`. Guessed.
SETTLE_RANGES = {"build": (1, 60), "floor": (0.3, 1), "swell": (0, 0.5), "period": (1, 30)}


@dataclass(frozen=True)
class Settle:
    """A view that builds while it rests and falls back at a blink or a move, with one swell for picture and sound (FX-51,
    the profile's `settle`): `build` seconds to climb back, `floor` the share of the slider drawn just after a move, `swell`
    how deep the shared swell is and `period` its main period in seconds. Only the page draws it; the Python render ignores
    it. Every figure a profile gives it is a guess."""

    build: float
    floor: float
    swell: float
    period: float


def _settle(raw, problems: list[str]) -> Settle | None:
    """The profile's `settle`, checked: the page's `checkSettle` refuses the same things in the same words."""
    if not isinstance(raw, dict):
        problems.append("settle: must be an object")
        return None
    good = True
    for key in sorted(set(SETTLE_RANGES) - set(raw)):
        problems.append(f"settle: missing key {key!r}")
        good = False
    for key in sorted(set(raw) - set(SETTLE_RANGES)):
        problems.append(f"settle: unknown key {key!r}")
        good = False
    for key, (low, high) in SETTLE_RANGES.items():
        if key in raw and not (_number(raw[key]) and low <= raw[key] <= high):
            problems.append(f"settle.{key}: must be a number from {low} to {high}")
            good = False
    return Settle(*(float(raw[key]) for key in SETTLE_RANGES)) if good else None


# Closed eyes (FX-47): the range of the field's grey behind the eyelids (sRGB-encoded) and of `arrive` in seconds, and what
# each is when left out. The same numbers as CLOSED_LIGHT_RANGE, CLOSED_ARRIVE_RANGE, CLOSED_LIGHT and CLOSED_ARRIVE of
# `web/lib/profile.js`. Guessed.
LIGHT_RANGE = (0.0, 0.25)
ARRIVE_RANGE = (0.0, 5.0)
LIGHT = 0.03
ARRIVE = 0.6
# WB-50: how long the closed picture lingers once the eyes open, in seconds, and what it is when left out. Guessed.
LINGER_RANGE = (0.0, 5.0)
LINGER = 0.0


@dataclass(frozen=True)
class Closed:
    """What is seen behind the eyelids (FX-47, the profile's `closed`): a list of effects drawn over a flat grey field
    (`light`, a number or a curve over intensity), which comes up `arrive` seconds after the view is fully shut. Only the
    page draws it; the Python render ignores it, and a blink is black there. Every figure a profile gives it is a guess."""

    effects: tuple[EffectUse, ...]
    light: float | Curve = LIGHT
    arrive: float = ARRIVE
    # WB-50: the seconds the closed picture lingers in the dark parts of the scene once the eyes open; 0 for none.
    linger: float = LINGER
    # The prototypes the list names, in their order, which the page alone draws.
    prototypes: tuple[str, ...] = ()
    # AU-28: the sound behind the eyelids, a list in the shape of the profile's `sound`; none where it is empty.
    sound: tuple[EffectUse, ...] = ()


def _closed(raw, problems: list[str]) -> Closed | None:
    """The profile's `closed`, checked: the page's `checkClosed` refuses the same things in the same words. No message
    repeats the value given."""
    if not isinstance(raw, dict):
        problems.append('closed: must be an object with "effects", and optionally "sound", "light", "arrive" and "linger"')
        return None
    for key in sorted(set(raw) - {"effects", "sound", "light", "arrive", "linger"}):
        problems.append(f"closed: unknown key {key!r}")
    effects: list[EffectUse] = []
    prototypes: list[str] = []
    if "effects" not in raw:
        problems.append("closed: missing key 'effects'")
    elif not isinstance(raw["effects"], list):
        problems.append("closed.effects: must be a list")
    else:
        effects = _entries(raw["effects"], "closed.effects", all_effects(), "picture", "effect", problems, prototypes)
    sound: list[EffectUse] = []
    if "sound" in raw:
        if isinstance(raw["sound"], list):
            sound = _entries(raw["sound"], "closed.sound", all_sound_effects(), "sound", "sound effect", problems)
            _no_spread(raw["sound"], "closed.sound", problems)
        else:
            problems.append("closed.sound: must be a list")
    low, high = LIGHT_RANGE
    light: float | Curve = LIGHT
    if "light" in raw:
        if isinstance(raw["light"], list):
            before = len(problems)
            points = _points(raw["light"], "closed.light", problems)
            if points is not None and any(not low <= y <= high for _, y in points):
                problems.append(f"closed.light: a grey runs from {low:g} to {high:g}")
            light = points if points is not None and len(problems) == before else LIGHT
        elif _number(raw["light"]) and low <= raw["light"] <= high:
            light = float(raw["light"])
        else:
            problems.append(f"closed.light: must be a number from {low:g} to {high:g}, or a curve of such numbers over intensity")
    least, most = ARRIVE_RANGE
    arrive = ARRIVE
    if "arrive" in raw:
        if _number(raw["arrive"]) and least <= raw["arrive"] <= most:
            arrive = float(raw["arrive"])
        else:
            problems.append(f"closed.arrive: must be a number of seconds from {least:g} to {most:g}")
    shortest, longest = LINGER_RANGE
    linger = LINGER
    if "linger" in raw:
        if _number(raw["linger"]) and shortest <= raw["linger"] <= longest:
            linger = float(raw["linger"])
        else:
            problems.append(f"closed.linger: must be a number of seconds from {shortest:g} to {longest:g}")
    return Closed(tuple(effects), light, arrive, linger, tuple(prototypes), tuple(sound))


def _no_spread(raw_list: list, label: str, problems: list[str]) -> None:
    """A spread in a list that no version reaches (AU-28, `closed.sound`) is refused: it would do nothing and say nothing."""
    for position, raw in enumerate(raw_list):
        params = raw.get("params") if isinstance(raw, dict) else None
        for key, value in params.items() if isinstance(params, dict) else ():
            if isinstance(value, dict) and "spread" in value:
                problems.append(f"{label}[{position}] ({raw.get('effect')}).{key}.spread: the versions do not reach this list, so a spread here does nothing")


@dataclass(frozen=True)
class Profile:
    name: str
    drug_class: str
    about: str
    effects: tuple[EffectUse, ...]
    sound: tuple[EffectUse, ...] = ()
    # The prototypes the profile names, in their order. They are not in `effects`: the page draws them, the renderer cannot.
    prototypes: tuple[str, ...] = ()
    # How the profile comes down (WB-40): by way of black, back at an intensity of its own. None comes down as the come-up
    # run backwards (`sensorium.render.course`).
    comedown: Comedown | None = None
    # What is seen behind the eyelids (FX-47): drawn only by the page. None for a profile without the key.
    closed: Closed | None = None
    # A come-up that slows over a stretch of the slider (WB-47). None climbs by s alone.
    comeup: Comeup | None = None
    # A view that builds at rest and one swell for picture and sound (FX-51): drawn only by the page. None for a profile
    # without the key.
    settle: Settle | None = None
    # Where the page's slider stands when the profile is chosen (WB-69). No render uses it.
    opens: float = OPENS

    @property
    def hears(self) -> bool:
        """Whether any picture parameter follows the sound (FX-35)."""
        return any(use.hears for use in self.effects)


def _number(value) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and value == value


def _points(raw, where: str, problems: list[str]) -> Curve | None:
    """A list of [intensity, value] points with rising intensities from 0 to 1. The values are the caller's to check."""
    if not isinstance(raw, list) or not raw:
        problems.append(f"{where}: a curve is a list of [intensity, value] points")
        return None
    points = []
    for point in raw:
        if not (isinstance(point, list) and len(point) == 2 and _number(point[0]) and _number(point[1])):
            problems.append(f"{where}: {point!r} is not an [intensity, value] pair of numbers")
            return None
        points.append((float(point[0]), float(point[1])))
    xs = [x for x, _ in points]
    if any(not 0 <= x <= 1 for x in xs):
        problems.append(f"{where}: intensities run from 0 to 1")
    if any(b <= a for a, b in zip(xs, xs[1:])):
        problems.append(f"{where}: intensities must rise from point to point")
    return tuple(points)


def _curve(raw, where: str, param, problems: list[str], noun: str = "picture") -> Curve | None:
    points = _points(raw, where, problems)
    if points is None:
        return None
    for _, y in points:
        if not param.low <= y <= param.high:
            problems.append(f"{where}: {y} is outside {param.low} to {param.high}")
    if param.strength and points[0][1] != param.default:
        problems.append(
            f"{where}: a strength parameter starts at its default ({param.default}), "
            f"so that intensity 0 leaves the {noun} unchanged"
        )
    return points


def _wave(raw, where: str, param, problems: list[str], noun: str = "picture") -> Wave | None:
    if not isinstance(raw, dict):
        problems.append(f"{where}: a wave is an object with period, depth and optionally phase")
        return None
    for key in sorted(set(raw) - {"period", "depth", "phase"}):
        problems.append(f"{where}: unknown key {key!r}")
    for key in ("period", "depth"):
        if key not in raw:
            problems.append(f"{where}: missing key {key!r}")
    period, depth, phase = None, None, 0.0
    if "period" in raw:
        if not _number(raw["period"]):
            problems.append(f"{where}.period: {raw['period']!r} is not a number")
        elif not MIN_PERIOD <= raw["period"] <= MAX_PERIOD:
            problems.append(f"{where}.period: {raw['period']} is outside {MIN_PERIOD} to {MAX_PERIOD} seconds")
        else:
            period = float(raw["period"])
    if "depth" in raw:
        depth = _points(raw["depth"], f"{where}.depth", problems)
        if depth is not None:
            width = param.high - param.low
            for _, y in depth:
                if not 0 <= y <= width:
                    problems.append(f"{where}.depth: {y} is outside 0 to {width}, the width of the parameter's range")
            if param.strength and depth[0][1] != 0:
                problems.append(
                    f"{where}.depth: a strength parameter's depth starts at 0, so that intensity 0 leaves the {noun} unchanged"
                )
    if "phase" in raw:
        if not _number(raw["phase"]):
            problems.append(f"{where}.phase: {raw['phase']!r} is not a number")
        elif not 0 <= raw["phase"] < 1:
            problems.append(f"{where}.phase: {raw['phase']} is outside 0 up to but not including 1")
        else:
            phase = float(raw["phase"])
    if period is None or depth is None:
        return None
    return Wave(period, depth, phase)


def _waves(raw, where: str, param, problems: list[str], noun: str = "picture") -> tuple[Wave, ...]:
    if param.steady:
        problems.append(f"{where}: {param.name} is steady (the effect multiplies it by time), so it takes no wave")
    if not isinstance(raw, list) or not raw:
        problems.append(f"{where}: waves is a list of one to {MAX_WAVES} waves")
        return ()
    if len(raw) > MAX_WAVES:
        problems.append(f"{where}: {len(raw)} waves; at most {MAX_WAVES}")
    waves = (_wave(item, f"{where}[{n}]", param, problems, noun) for n, item in enumerate(raw))
    return tuple(w for w in waves if w is not None)


def _hear(raw, where: str, param, problems: list[str], noun: str = "picture") -> Hears | None:
    if not isinstance(raw, dict):
        problems.append(f"{where}: a hears entry is an object with feature and depth")
        return None
    for key in sorted(set(raw) - {"feature", "depth", *SHAPING}):
        problems.append(f"{where}: unknown key {key!r}")
    shaping = {}
    for key, (low, high) in SHAPING.items():
        if key not in raw:
            continue
        if _number(raw[key]) and low <= raw[key] <= high:
            shaping[key] = float(raw[key])
        else:
            unit = "" if key == "floor" else " of seconds"
            problems.append(f"{where}.{key}: must be a number{unit} from {low:g} to {high:g}")
    for key in ("feature", "depth"):
        if key not in raw:
            problems.append(f"{where}: missing key {key!r}")
    feature, depth = None, None
    if "feature" in raw:
        if raw["feature"] in HEARD:
            feature = raw["feature"]
        else:
            problems.append(f"{where}.feature: {raw['feature']!r} is not one of {', '.join(HEARD)}")
    if "depth" in raw:
        depth = _points(raw["depth"], f"{where}.depth", problems)
        if depth is not None:
            width = param.high - param.low
            for _, y in depth:
                if not -width <= y <= width:
                    problems.append(f"{where}.depth: {y} is outside {-width} to {width}, the width of the parameter's range either way")
            if param.strength and depth[0][1] != 0:
                problems.append(
                    f"{where}.depth: a strength parameter's depth starts at 0, so that intensity 0 leaves the {noun} unchanged"
                )
    if feature is None or depth is None:
        return None
    return Hears(feature, depth, **shaping, shaping=any(key in raw for key in SHAPING))


def _hears(raw, where: str, param, problems: list[str], noun: str = "picture") -> tuple[Hears, ...]:
    if noun != "picture":
        problems.append(f"{where}: only a picture parameter hears the sound")
        return ()
    if param.steady:
        problems.append(f"{where}: {param.name} is steady (the effect multiplies it by time), so it hears nothing")
    if not isinstance(raw, list) or not raw:
        problems.append(f"{where}: hears is a list of one to {MAX_HEARS} entries")
        return ()
    if len(raw) > MAX_HEARS:
        problems.append(f"{where}: {len(raw)} entries; at most {MAX_HEARS}")
    hears = (_hear(item, f"{where}[{n}]", param, problems, noun) for n, item in enumerate(raw))
    return tuple(h for h in hears if h is not None)


# AU-23: the names a sound parameter's `places` may give a factor to: the places of `geometry`'s stays at the top (its
# `WHOS`, web/effects/geometry.js, with spaces made `-`) and its kinds of change (`CHANGES`). The page's loader holds the
# same list (`PLACE_NAMES`), and `tests/test_profile.py` holds the two to geometry's.
PLACE_NAMES = ("wheel", "being", "hall", "being-over-hall", "chamber", "flare", "black", "dissolve")
# The largest factor (guessed).
MAX_PLACE_FACTOR = 4.0


def _shown(value) -> str:
    """A value in a refusal of `places`, as the page's loader writes it: JSON, with a whole float written as a whole number."""
    if isinstance(value, float) and math.isfinite(value) and value.is_integer():
        return str(int(value))
    try:
        return json.dumps(value)
    except (TypeError, ValueError):
        return repr(value)


def _places(raw, where: str, problems: list[str], noun: str = "picture") -> dict[str, float]:
    """AU-23: a sound parameter's `places`, an object of a factor from 0 to 4 for each place or change it names."""
    if noun != "sound":
        problems.append(f"{where}: places is for a parameter of a sound entry")
        return {}
    if not isinstance(raw, dict):
        problems.append(f"{where}: places is an object of a factor for each place or change it names")
        return {}
    out = {}
    for name, factor in raw.items():
        if name not in PLACE_NAMES:
            problems.append(f"{where}: {_shown(name)} is not a place or a change; the names are {', '.join(PLACE_NAMES)}")
            continue
        if not (_number(factor) and 0 <= factor <= MAX_PLACE_FACTOR):
            problems.append(f"{where}: the factor for {_shown(name)} is a number from 0 to {_shown(MAX_PLACE_FACTOR)}, not {_shown(factor)}")
            continue
        out[name] = float(factor)
    return out


def _param(
    raw, where: str, param, problems: list[str], noun: str = "picture"
) -> tuple[Curve | None, tuple[Wave, ...], tuple[Hears, ...], dict[str, float]]:
    """A parameter's entry: a curve, or an object of a curve with waves, hears, places (AU-23, a sound parameter's) or more."""
    if not isinstance(raw, dict):
        return _curve(raw, where, param, problems, noun), (), (), {}
    for key in sorted(set(raw) - {"curve", "waves", "hears", "spread", "places"}):
        problems.append(f"{where}: unknown key {key!r}")
    # PF-02: how far the curve may be scaled from one version to the next. Only the page draws other versions, so it is checked
    # here and the curve is drawn as written.
    if "spread" in raw and not (_number(raw["spread"]) and 0 < raw["spread"] <= MAX_SPREAD):
        problems.append(f"{where}.spread: must be a number above 0 and at most {MAX_SPREAD}")
    if "curve" not in raw:
        problems.append(f"{where}: missing key 'curve'")
    curve = _curve(raw["curve"], f"{where}.curve", param, problems, noun) if "curve" in raw else None
    waves = _waves(raw["waves"], f"{where}.waves", param, problems, noun) if "waves" in raw else ()
    hears = _hears(raw["hears"], f"{where}.hears", param, problems, noun) if "hears" in raw else ()
    places = _places(raw["places"], f"{where}.places", problems, noun) if "places" in raw else {}
    return curve, waves, hears, places


# A prototype's parameter, as far as the Python knows it: any number. Its range and its strength are the page's to check.
def _unknown_param(name: str) -> Param:
    return Param(name, -math.inf, math.inf, 0.0, "a prototype's parameter, checked by the page")


def _entries(
    raw_list: list, label: str, registry: dict, noun: str, kind: str, problems: list[str], prototypes: list[str] | None = None
) -> list[EffectUse]:
    """The entries of one list of a profile (`effects` or `sound`), checked and built. `label` is the list's key,
    `registry` the effects it may name, `noun` what intensity 0 leaves unchanged, `kind` what the entries are.
    `prototypes`, given, collects the names of prototypes the list uses: an entry that names one is checked for its shape
    only and is not built."""
    uses = []
    for position, raw in enumerate(raw_list):
        where = f"{label}[{position}]"
        if not isinstance(raw, dict):
            problems.append(f"{where}: must be an object")
            continue
        for key in sorted(set(raw) - {"effect", "standing", "source", "params"}):
            problems.append(f"{where}: unknown key {key!r}")
        # Only a name can be looked up: a list or an object here would fail the lookup itself.
        effect = registry.get(raw.get("effect")) if isinstance(raw.get("effect"), str) else None
        prototype = effect is None and prototypes is not None and raw.get("effect") in prototype_names()
        if effect is None and not prototype:
            problems.append(f"{where}: no {kind} named {raw.get('effect')!r}")
            continue
        where = f"{where} ({raw['effect'] if prototype else effect.name})"
        if raw.get("standing") not in STANDINGS:
            problems.append(f"{where}: standing must be one of {', '.join(STANDINGS)}")
        if not (isinstance(raw.get("source"), str) and raw["source"].strip()):
            problems.append(f"{where}: source must say where the figures come from")
        params = {} if prototype else {p.name: p for p in effect.params}
        curves, waves, hears, places = {}, {}, {}, {}
        raw_params = raw.get("params")
        if not isinstance(raw_params, dict):
            problems.append(f"{where}: params must be an object")
            raw_params = {}
        for key, raw_curve in raw_params.items():
            if prototype:
                if not (isinstance(key, str) and SLUG.fullmatch(key)):
                    problems.append(f"{where}: a parameter's name is lower-case words joined by hyphens, not {key!r}")
                    continue
                param = _unknown_param(key)
            elif key not in params:
                problems.append(f"{where}: no parameter named {key!r}")
                continue
            else:
                param = params[key]
            curve, these, heard, factors = _param(raw_curve, f"{where}.{key}", param, problems, noun)
            if prototype:
                continue
            if curve is not None:
                curves[key] = curve
                if these:
                    waves[key] = these
                if heard:
                    hears[key] = heard
                if factors:
                    places[key] = factors
        if prototype:
            prototypes.append(raw["effect"])
            continue
        uses.append(EffectUse(effect, raw.get("standing", ""), raw.get("source", ""), curves, waves, hears, places))
    return uses


def parse_profile(data, name: str | None = None) -> Profile:
    """Check a profile's data and build it. `name` is the file's name without `.json`, if it came from a file. A profile with
    `choices` or a `spread` (PF-02) is built as written: the first version."""
    problems: list[str] = []
    if not isinstance(data, dict):
        raise ProfileError("a profile is a JSON object")
    # `sound`, `comedown` (WB-40), `closed` (FX-47), `comeup` (WB-47), `settle` (FX-51), `opens` (WB-69) and `choices` (PF-02)
    # are allowed and not needed. There is no key that switches the loudness guard off, and an unknown key is refused.
    needed = {"format", "name", "class", "about", "effects"}
    known = needed | {"sound", "comedown", "closed", "comeup", "settle", "opens", "choices"}
    for key in sorted(set(data) - known):
        problems.append(f"unknown key {key!r}")
    for key in sorted(needed - set(data)):
        problems.append(f"missing key {key!r}")
    if problems:
        raise ProfileError("; ".join(problems))
    profile = _body(data, name, problems)
    if "choices" in data:
        _choices(data, name, problems)
    if problems:
        raise ProfileError("; ".join(problems))
    return profile


def _body(data: dict, name: str | None, problems: list[str]) -> Profile:
    """Every check of a profile but its top-level keys and its `choices`, with the problems found added to `problems`. The
    profile it builds is only good where none were found."""
    # `True == 1` in Python, so the type is checked too: a format of `true` is not format 1.
    if type(data["format"]) is not int or data["format"] != FORMAT:
        problems.append(f"format is {data['format']!r}; this renderer reads format {FORMAT}")
    if not (isinstance(data["name"], str) and SLUG.fullmatch(data["name"])):
        problems.append("name must be lower-case words joined by hyphens")
    elif name is not None and data["name"] != name:
        problems.append(f"name {data['name']!r} does not match the file's name {name!r}")
    if data["class"] not in CLASSES:
        problems.append(f"class must be one of {', '.join(CLASSES)}")
    if not (isinstance(data["about"], str) and data["about"].strip()):
        problems.append("about must say what the profile is")
    uses = []
    prototypes: list[str] = []
    if isinstance(data["effects"], list):
        uses = _entries(data["effects"], "effects", all_effects(), "picture", "effect", problems, prototypes)
    else:
        problems.append("effects must be a list")
    sound = []
    if "sound" in data:
        if isinstance(data["sound"], list):
            sound = _entries(data["sound"], "sound", all_sound_effects(), "sound", "sound effect", problems)
        else:
            problems.append("sound must be a list")
    comedown = _comedown(data["comedown"], problems) if "comedown" in data else None
    closed = _closed(data["closed"], problems) if "closed" in data else None
    comeup = _comeup(data["comeup"], problems) if "comeup" in data else None
    settle = _settle(data["settle"], problems) if "settle" in data else None
    opens = _opens(data["opens"], problems) if "opens" in data else OPENS
    return Profile(
        data["name"], data["class"], data["about"], tuple(uses), tuple(sound), tuple(prototypes), comedown, closed, comeup, settle, opens
    )


# ---- versions: spreads and choices (PF-02) ----


def _raw_list(data: dict, list_name: str) -> list:
    """The raw entries of one of a profile's lists, by the name a `set` gives it: `effects`, `sound` or `closed`."""
    if list_name == "effects":
        entries = data.get("effects")
    elif list_name == "sound":
        entries = data.get("sound")
    else:
        closed = data.get("closed")
        entries = closed.get("effects") if isinstance(closed, dict) else None
    return entries if isinstance(entries, list) else []


def _params_of(list_name: str, name: str) -> tuple[str, ...] | None:
    """The names of the parameters of the effect `name` in one of the lists, or None where the Python does not know them (a
    prototype, whose parameters only the page knows)."""
    registry = all_sound_effects() if list_name == "sound" else all_effects()
    effect = registry.get(name)
    return None if effect is None else tuple(p.name for p in effect.params)


def _set(raw, where: str, data: dict, problems: list[str]) -> list[dict] | None:
    """One option's `set`, checked: the page's `checkSet` refuses the same things in the same words. A list of the entries, or
    None where any is wrong."""
    if not isinstance(raw, list):
        problems.append(f"{where}.set: must be a list")
        return None
    good = True
    seen: set[str] = set()
    out = []
    for n, entry in enumerate(raw):
        at = f"{where}.set[{n}]"
        if not isinstance(entry, dict):
            problems.append(f'{at}: must be an object with "effect", "param" and "value", and optionally "list"')
            good = False
            continue
        unknown = sorted(set(entry) - {"list", "effect", "param", "value"})
        missing = [key for key in ("effect", "param", "value") if key not in entry]
        for key in unknown:
            problems.append(f"{at}: unknown key {key!r}")
        for key in missing:
            problems.append(f"{at}: missing key {key!r}")
        if unknown or missing:
            good = False
            continue
        list_name = entry.get("list", "effects")
        if not (isinstance(list_name, str) and list_name in LISTS):
            problems.append(f"{at}.list: must be one of {', '.join(LISTS)}")
            good = False
            continue
        if list_name == "closed" and "closed" not in data:
            problems.append(f"{at}.list: the profile has no closed")
            good = False
            continue
        label = "closed.effects" if list_name == "closed" else list_name
        effect = entry["effect"]
        places = [i for i, one in enumerate(_raw_list(data, list_name)) if isinstance(one, dict) and one.get("effect") == effect] if isinstance(effect, str) else []
        if not places:
            problems.append(f"{at}.effect: {label} has no entry named {effect!r}")
            good = False
            continue
        params = _params_of(list_name, effect)
        param = entry["param"]
        if not isinstance(param, str) or (params is not None and param not in params):
            problems.append(f"{at}.param: {effect} has no parameter named {param!r}")
            good = False
            continue
        key = f"{list_name} {effect}.{param}"
        if key in seen:
            problems.append(f"{at}: this option sets {key} twice")
            good = False
            continue
        seen.add(key)
        out.append({"list": list_name, "place": places[0], "param": param, "value": entry["value"], "key": key, "n": n})
    return out if good else None


def _with_set(data: dict, entries: list[dict]) -> dict:
    """The raw profile with an option's checked `set` written in and no `choices`: a copy."""
    out = json.loads(json.dumps(data))
    out.pop("choices", None)
    for entry in entries:
        target = _raw_list(out, entry["list"])[entry["place"]]
        value = json.loads(json.dumps(entry["value"]))
        if isinstance(target.get("params"), dict):
            target["params"][entry["param"]] = value
        else:
            target["params"] = {entry["param"]: value}
    return out


def _choices(data: dict, name: str | None, problems: list[str]) -> None:
    """The profile's `choices`, checked: the page's `checkChoices` refuses the same things in the same words. Each option with a
    `set` is checked as a profile is with its `set` written in, and a fault found there that the profile as written does not
    have is reported with `choices[k].options[j]: ` before it."""
    raw = data["choices"]
    if not isinstance(raw, list) or not 1 <= len(raw) <= MAX_CHOICES:
        problems.append(f"choices: must be a list of 1 to {MAX_CHOICES} choices")
        return
    written = set(problems)
    names: set[str] = set()
    set_by: dict[str, int] = {}
    for k, choice in enumerate(raw):
        at = f"choices[{k}]"
        if not isinstance(choice, dict):
            problems.append(f'{at}: must be an object with "name" and "options"')
            continue
        for key in sorted(set(choice) - {"name", "options"}):
            problems.append(f"{at}: unknown key {key!r}")
        choice_name = choice.get("name")
        if not (isinstance(choice_name, str) and choice_name.strip()):
            problems.append(f"{at}.name: must be a string that is not empty")
        elif choice_name in names:
            problems.append(f"{at}.name: an earlier choice has this name")
        else:
            names.add(choice_name)
        options = choice.get("options")
        if not isinstance(options, list) or not MIN_OPTIONS <= len(options) <= MAX_OPTIONS:
            problems.append(f"{at}.options: must be a list of {MIN_OPTIONS} to {MAX_OPTIONS} options")
            continue
        option_names: set[str] = set()
        mine: set[str] = set()
        total = 0.0
        shares = True
        for j, option in enumerate(options):
            where = f"{at}.options[{j}]"
            if not isinstance(option, dict):
                problems.append(f'{where}: must be an object with "name", "share" and optionally "set"')
                shares = False
                continue
            for key in sorted(set(option) - {"name", "share", "set"}):
                problems.append(f"{where}: unknown key {key!r}")
            option_name = option.get("name")
            if not (isinstance(option_name, str) and option_name.strip()):
                problems.append(f"{where}.name: must be a string that is not empty")
            elif option_name in option_names:
                problems.append(f"{where}.name: an earlier option of this choice has this name")
            else:
                option_names.add(option_name)
            share = option.get("share")
            if _number(share) and share > 0:
                total += share
            else:
                problems.append(f"{where}.share: must be a number above 0")
                shares = False
            if "set" not in option:
                continue
            if j == 0:
                problems.append(f"{where}: the first option is the profile as written, so it has no set")
                continue
            entries = _set(option["set"], where, data, problems)
            if entries is None:
                continue
            for entry in entries:
                if entry["key"] in set_by:
                    problems.append(f"{where}.set[{entry['n']}]: {entry['key']} is set by choices[{set_by[entry['key']]}] too")
                mine.add(entry["key"])
            found: list[str] = []
            _body(_with_set(data, entries), name, found)
            problems.extend(f"{where}: {fault}" for fault in found if fault not in written)
        if shares and abs(total - 1) > 1e-6:
            problems.append(f"{at}.options: the shares must sum to 1")
        for key in mine:
            set_by[key] = k


def versions_of(data: dict) -> tuple[int, int]:
    """How many choices a profile's data holds and how many spreads, counted wherever a spread is written: in `effects`,
    `sound`, `closed.effects` and the `value` of a `set` (for `sensorium check`)."""

    def spreads_in(params) -> int:
        if not isinstance(params, dict):
            return 0
        return sum(1 for value in params.values() if isinstance(value, dict) and "spread" in value)

    count = sum(spreads_in(entry.get("params")) for list_name in LISTS for entry in _raw_list(data, list_name) if isinstance(entry, dict))
    choices = data.get("choices") if isinstance(data.get("choices"), list) else []
    for choice in choices:
        for option in choice.get("options", []) if isinstance(choice, dict) else []:
            for entry in option.get("set", []) if isinstance(option, dict) and isinstance(option.get("set"), list) else []:
                if isinstance(entry, dict) and isinstance(entry.get("value"), dict) and "spread" in entry["value"]:
                    count += 1
    return len(choices), count


def load_profile(path: str | Path) -> Profile:
    path = Path(path)
    try:
        data = json.loads(path.read_text(encoding="utf8"))
    except json.JSONDecodeError as error:
        raise ProfileError(f"{path}: not JSON: {error}") from error
    try:
        return parse_profile(data, path.stem)
    except ProfileError as error:
        raise ProfileError(f"{path}: {error}") from error


# The effects of `docs/EFFECTS.md`, "Effects that can flash" (FX-35): a parameter of one of these that follows the sound
# can swing on every sound, so `sensorium check` warns of it. `tests/test_hears.py` holds this to the table.
FLASH_TABLE = (
    "visual-strobing",
    "geometry",
    "frame-rate-suppression",
    "transformations",  # a page prototype (FX-37)
    "apparitions",  # a page prototype (FX-40)
    "scenery-slicing",
    "visual-noise",
    "drifting",
    "nystagmus",
    "external-hallucination",
    "blinks",
    "jolts",
    "visual-disconnection",
)
# The parameters that brighten, darken or set the contrast of the picture: every one of `brightness-alteration` and
# `contrast` (None), and these of other effects. Chosen by reading each effect's parameters; a guess at what a flash is made of.
LIGHT_PARAMS = {
    "brightness-alteration": None,
    "contrast": None,
    "colour-suppression": ("darkening",),
    "dark-edge": ("darkness", "surge"),
    "external-hallucination": ("darkness",),
    "visual-disconnection": ("dim",),
    "visual-haze": ("density", "lightness"),
    "blinks": ("closed",),
}


def hearing_warnings(profile: Profile) -> list[str]:
    """One line for each parameter that hears the sound (FX-35) and could make the picture flash on it: a parameter of
    an effect that can flash, or flags `flicker`, or one that sets brightness or contrast. The render's flash count and
    the page's guard hold the rest."""
    lines = []
    for position, use in enumerate(profile.effects):
        name = use.effect.name
        for param in use.hears:
            light = name in LIGHT_PARAMS and (LIGHT_PARAMS[name] is None or param in LIGHT_PARAMS[name])
            if name in FLASH_TABLE or use.effect.flicker:
                why = f"{name} is in docs/EFFECTS.md, \"Effects that can flash\""
            elif light:
                why = "it sets the picture's brightness or contrast"
            else:
                continue
            lines.append(
                f"effects[{position}] ({name}).{param} hears the sound, and {why}: a parameter that follows the sound can "
                "swing on every sound, so count the flashing of what it renders (the render does)"
            )
    return lines
