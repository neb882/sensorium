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


def test_the_pages_manual_says_what_the_page_does_now():
    """Each of these lines said what was true before a change and not after it (the review of 2026-12-22)."""
    for file, words in {
        "course.md": "with the waves read at the time in the course",  # `courseSeconds` in app.js, since DR-13
        "layout.md": "loads no picture and no font from another site",  # it has loaded pictures of its own since WB-59
        "test-video.md": "in the second from 2.46 seconds",  # test-clip.test.mjs counts the second
    }.items():
        text = " ".join((ROOT / "docs/page" / file).read_text(encoding="utf8").split())
        assert words in text, f"docs/page/{file}: {words}"


def test_a_script_the_pages_manual_names_is_there_or_said_to_be_removed():
    named = 0
    for file in (ROOT / "docs/page").glob("*.md"):
        text = " ".join(file.read_text(encoding="utf8").split())
        for path, after in re.findall(r"`((?:web/)?(?:tests|tools)/[\w./-]+\.(?:mjs|py))`(.{0,16})", text):
            named += 1
            assert (ROOT / path).exists() or (ROOT / "web" / path).exists() or after.startswith(", since removed"), f"docs/page/{file.name} names {path}"
    assert named > 50


def test_the_table_of_spreads_is_that_of_the_drafts():
    """docs/PROFILES.md lists every spread of every draft. On 2026-12-22 four of its five rows named effects the drafts no
    longer had (the review of that day)."""
    drafts = {}
    for file in sorted((ROOT / "web/profiles").glob("*-draft.json")):
        draft = json.loads(file.read_text(encoding="utf8"))
        lists = {"effects": draft["effects"], "sound": draft.get("sound", []), "closed": draft.get("closed", {}).get("effects", [])}
        for name, uses in lists.items():
            for use in uses:
                for param, value in use.get("params", {}).items():
                    if isinstance(value, dict) and "spread" in value:
                        drafts[file.stem.removesuffix("-draft"), name, use["effect"], param] = value["spread"]
    section = (ROOT / "docs/PROFILES.md").read_text(encoding="utf8").split("## Versions: spreads and choices", 1)[1]
    table = {}
    for draft, *cells in re.findall(r"^\| ([A-Za-z]+) \| (.+) \| (.+) \|$", section.split("**A spread.**", 1)[0], re.M):
        for name, cell in zip(("effects", "sound"), cells):
            for entry in cell.split("; ") if draft != "Draft" else []:
                effect, figures = entry.split(" ", 1)
                table |= {(draft.lower(), name, effect, param): float(spread) for param, spread in re.findall(r"`([a-z_]+)` ([\d.]+)", figures)}
    assert len(drafts) >= 5 and table == drafts
