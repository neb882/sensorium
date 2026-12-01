"""Reading and writing pictures. A clip is a folder of PNG frames; video files are not built yet."""

from __future__ import annotations

from collections.abc import Iterable, Iterator
from pathlib import Path

import numpy as np
from PIL import Image


def read_image(path: str | Path) -> np.ndarray:
    """A picture as uint8 sRGB, height by width by 3. Transparency is dropped; 16-bit pictures become 8-bit."""
    with Image.open(path) as image:
        return np.asarray(image.convert("RGB"), dtype=np.uint8)


def write_image(path: str | Path, frame: np.ndarray) -> None:
    Image.fromarray(frame, "RGB").save(path)


def frame_paths(folder: str | Path) -> list[Path]:
    """A clip's frames: the folder's PNG files in name order."""
    return sorted(Path(folder).glob("*.png"))


def read_frames(paths: Iterable[Path]) -> Iterator[np.ndarray]:
    for path in paths:
        yield read_image(path)
