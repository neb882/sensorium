"""What code and the page's tests look for in the documents. CI's quick job runs this file, so that a push of documents
alone cannot break them unseen (HK-31): until then `test_hears.py`, `camera.test.mjs` and `hear-room.test.mjs` held them,
which such a push does not run, and the next push of code failed."""

import json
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


def test_an_order_a_draft_cites_is_in_the_document_it_names():
    # `(FX-33, DR-04; docs/history/X.md)` in a note. The log is cut from time to time, and what is cut moves to docs/history/.
    cited = 0
    for path in sorted((ROOT / "web/profiles").glob("*.json")):
        for orders, document in re.findall(r"\(((?:[A-Z]{2}-\d+(?:, )?)+); (docs/[\w./-]+\.md)\)", path.read_text(encoding="utf8")):
            text = (ROOT / document).read_text(encoding="utf8")
            for order in orders.split(", "):
                assert order in text, f"{path.name} cites {document} for {order}, which it does not name"
                cited += 1
    assert cited >= 3, "the search finds nothing"


def test_the_swarm_says_of_the_reference_works_what_the_table_counts():
    table = (ROOT / "docs/REFERENCES.md").read_text(encoding="utf8")
    assert "| What | In how many of the five sources |" in table and "| Insects, spiders or swarming dark specks | three |" in table
    draft = json.loads((ROOT / "web/profiles/deliriants-draft.json").read_text(encoding="utf8"))
    [note] = [use["source"] for use in draft["effects"] if use["effect"] == "swarm"]
    [built_to] = re.findall(r"^  built_to: '(.*)',$", (ROOT / "web/effects/swarm.js").read_text(encoding="utf8"), re.M)
    for words in (note, built_to):
        assert "insects, spiders or swarming dark specks" in words and "three of the five sources" in words, words


def test_profiles_md_names_each_way_a_draft_can_go_as_the_page_does():
    # The page prints the name of the option a version takes. Until 2026-12-23 both called one of DMT's ways in after a
    # wheel that the space had replaced.
    text = (ROOT / "docs/PROFILES.md").read_text(encoding="utf8")
    drafts = [json.loads(file.read_text(encoding="utf8")) for file in (ROOT / "web/profiles").glob("*-draft.json")]
    names = [option["name"] for draft in drafts for choice in draft.get("choices", []) for option in choice["options"]]
    assert names
    assert [name for name in names if f"`{name}`" not in text] == []
