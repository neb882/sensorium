"""The photographs of the places behind closed eyes, and the two tables the page keeps of how light they are.

`headTold` in web/effects/internal-hallucination.js puts a person where their head is told from what is behind it. It reads two
tables of 32 by 18 cells a photograph and not the photograph: LIGHTS, the mean light of a cell, and DARKS, the light that a
quarter of the cell is darker than, each a digit of 36 for its level. A photograph that is changed leaves them behind.

Broken to prove it: the street as it was before its kerb was mended (2026-12-25), under the tables of now.
"""

import re
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

WEB = Path(__file__).resolve().parent.parent / "web"
DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz"
PHOTOGRAPHS = sorted(path.stem for path in (WEB / "scenes/dream").glob("*.jpg"))


def cells_of(path: Path) -> np.ndarray:
    """The luminance of each cell's pixels, in linear light: 576 cells of 28 by 28."""
    level = np.asarray(Image.open(path).convert("RGB")).astype(float) / 255
    linear = np.where(level <= 0.04045, level / 12.92, ((level + 0.055) / 1.055) ** 2.4) @ [0.2126, 0.7152, 0.0722]
    return linear.reshape(18, 28, 32, 28).transpose(0, 2, 1, 3).reshape(576, 784)


def digits_of(light: np.ndarray) -> str:
    level = np.where(light <= 0.0031308, 12.92 * light, 1.055 * np.maximum(light, 1e-9) ** (1 / 2.4) - 0.055)
    return "".join(DIGITS[int(n)] for n in np.round(35 * level))


def table(name: str) -> dict[str, str]:
    source = (WEB / "effects/internal-hallucination.js").read_text(encoding="utf-8")
    body = re.search(rf"^const {name} = \{{(.*?)^\}};", source, re.S | re.M).group(1)
    return dict(re.findall(r"'?([\w-]+)'?: '([0-9a-z]{576})'", body))


def test_every_photograph_is_in_both_tables():
    assert len(PHOTOGRAPHS) == 8
    assert sorted(table("LIGHTS")) == sorted(table("DARKS")) == PHOTOGRAPHS


@pytest.mark.parametrize("name", PHOTOGRAPHS)
def test_the_tables_are_of_the_photograph_as_it_is(name):
    cells = cells_of(WEB / f"scenes/dream/{name}.jpg")
    for kept, light in ((table("LIGHTS"), cells.mean(axis=1)), (table("DARKS"), np.percentile(cells, 25, axis=1))):
        apart = [abs(DIGITS.index(a) - DIGITS.index(b)) for a, b in zip(kept[name], digits_of(light), strict=True)]
        assert max(apart) <= 1, f"{sum(n > 1 for n in apart)} cells are more than a digit off"  # one digit is left for another decoder of JPEG
