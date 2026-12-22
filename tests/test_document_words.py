"""What code and the page's tests look for in the documents. CI's quick job runs this file, so that a push of documents
alone cannot break them unseen (HK-31): until then `test_hears.py`, `camera.test.mjs` and `hear-room.test.mjs` held them,
which such a push does not run, and the next push of code failed."""

import re

from conftest import ROOT
from sensorium.profile import FLASH_TABLE


def test_the_effects_that_can_flash_are_those_of_the_table_in_effects_md():
    text = (ROOT / "docs/EFFECTS.md").read_text(encoding="utf8")
    section = text.split("## Effects that can flash", 1)[1].split("\n## ", 1)[0]
    names = {m.group(1) for m in re.finditer(r"^\| `([a-z-]+)`", section, re.M)}
    assert names == set(FLASH_TABLE)


def test_the_documents_hold_the_words_the_browser_tests_look_for():
    # camera.test.mjs and hear-room.test.mjs read the same words, beside those of the page.
    camera = (ROOT / "docs/page/camera.md").read_text(encoding="utf8")
    for words in ("## The camera", "Let the picture hear the room", "live.js", "listen-worklet.js"):
        assert words in camera, words
    assert "Let the picture hear the room" in (ROOT / "docs/PROFILES.md").read_text(encoding="utf8")
