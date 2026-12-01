"""Profiles: a substance as a data file over the shared effects. `docs/PROFILES.md` describes the shape."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from sensorium.effects import SLUG, Effect, all_effects

FORMAT = 1
CLASSES = ("psychedelic", "dissociative", "deliriant", "test")
# Where a profile's figures come from. "not built yet" is not a standing a figure in use can have.
STANDINGS = ("described", "matched", "rated", "guessed")

Curve = tuple[tuple[float, float], ...]


class ProfileError(ValueError):
    """A profile file that does not hold its shape. The message lists every problem found."""


@dataclass(frozen=True)
class EffectUse:
    effect: type[Effect]
    standing: str
    source: str
    curves: dict[str, Curve]

    def values(self, intensity: float) -> dict[str, float]:
        """Each of the effect's parameters at this intensity. One the profile leaves out is at its default."""
        out = {}
        for param in self.effect.params:
            curve = self.curves.get(param.name)
            if curve is None:
                out[param.name] = param.default
            else:
                xs, ys = zip(*curve)
                out[param.name] = float(np.interp(intensity, xs, ys))
        return out


@dataclass(frozen=True)
class Profile:
    name: str
    drug_class: str
    about: str
    effects: tuple[EffectUse, ...]


def _number(value) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and value == value


def _curve(raw, where: str, param, problems: list[str]) -> Curve | None:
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
    for _, y in points:
        if not param.low <= y <= param.high:
            problems.append(f"{where}: {y} is outside {param.low} to {param.high}")
    if param.strength and points[0][1] != param.default:
        problems.append(
            f"{where}: a strength parameter starts at its default ({param.default}), "
            "so that intensity 0 leaves the picture unchanged"
        )
    return tuple(points)


def parse_profile(data, name: str | None = None) -> Profile:
    """Check a profile's data and build it. `name` is the file's name without `.json`, if it came from a file."""
    problems: list[str] = []
    if not isinstance(data, dict):
        raise ProfileError("a profile is a JSON object")
    known = {"format", "name", "class", "about", "effects"}
    for key in sorted(set(data) - known):
        problems.append(f"unknown key {key!r}")
    for key in sorted(known - set(data)):
        problems.append(f"missing key {key!r}")
    if problems:
        raise ProfileError("; ".join(problems))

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
    if not isinstance(data["effects"], list):
        raise ProfileError("; ".join(problems + ["effects must be a list"]))

    effects = all_effects()
    uses = []
    for position, raw in enumerate(data["effects"]):
        where = f"effects[{position}]"
        if not isinstance(raw, dict):
            problems.append(f"{where}: must be an object")
            continue
        for key in sorted(set(raw) - {"effect", "standing", "source", "params"}):
            problems.append(f"{where}: unknown key {key!r}")
        # Only a name can be looked up: a list or an object here would fail the lookup itself.
        effect = effects.get(raw.get("effect")) if isinstance(raw.get("effect"), str) else None
        if effect is None:
            problems.append(f"{where}: no effect named {raw.get('effect')!r}")
            continue
        where = f"{where} ({effect.name})"
        if raw.get("standing") not in STANDINGS:
            problems.append(f"{where}: standing must be one of {', '.join(STANDINGS)}")
        if not (isinstance(raw.get("source"), str) and raw["source"].strip()):
            problems.append(f"{where}: source must say where the figures come from")
        params = {p.name: p for p in effect.params}
        curves = {}
        raw_params = raw.get("params")
        if not isinstance(raw_params, dict):
            problems.append(f"{where}: params must be an object")
            raw_params = {}
        for key, raw_curve in raw_params.items():
            if key not in params:
                problems.append(f"{where}: no parameter named {key!r}")
                continue
            curve = _curve(raw_curve, f"{where}.{key}", params[key], problems)
            if curve is not None:
                curves[key] = curve
        uses.append(EffectUse(effect, raw.get("standing", ""), raw.get("source", ""), curves))
    if problems:
        raise ProfileError("; ".join(problems))
    return Profile(data["name"], data["class"], data["about"], tuple(uses))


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
