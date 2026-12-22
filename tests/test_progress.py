"""docs/PROGRESS.json is what the main session reads first, so it has to stay short, readable by a program, and name
only things that are there: it holds four lists and nothing else, no string is over 400 characters, every decision has
its date and its reason, every order it names has a file in docs/work-orders, and a decision is not dated after the
file. The documents a session reads before it works name only files that exist. Every order's file has a status line
under its title. After fitbash's test/progress.test.js."""

import json
import re

import pytest

from conftest import ROOT

progress = json.loads((ROOT / "docs/PROGRESS.json").read_text(encoding="utf8"))
ORDER = re.compile(r"^([A-Z]{2}-\d{2}[a-z]?)-.+\.md$")
orders = {m.group(1) for path in (ROOT / "docs/work-orders").iterdir() if (m := ORDER.match(path.name))}
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
LISTS = ["next", "decisions_in_force", "open_questions", "dead_ends"]
LONGEST = 400
# Before 2026-12-22 one entry of `next` had grown to 13,009 characters and the file to about 26,000 tokens.


def strings(value, where="PROGRESS"):
    """Every string in a JSON value, with where it stands."""
    if isinstance(value, str):
        yield where, value
    elif isinstance(value, dict):
        for key, inner in value.items():
            yield from strings(inner, f"{where}.{key}")
    elif isinstance(value, list):
        for at, inner in enumerate(value):
            yield from strings(inner, f"{where}[{at}]")


def too_long(value):
    return [f"{where} is {len(text)} characters, over {LONGEST}" for where, text in strings(value) if len(text) > LONGEST]


def test_the_file_has_its_parts_and_no_others():
    assert list(progress) == ["updated", "about", *LISTS]
    assert DATE.match(progress["updated"])
    for key in ["next", "open_questions", "dead_ends"]:
        assert progress[key], key
        assert all(isinstance(item, str) and item.strip() for item in progress[key]), key


def test_no_string_is_over_400_characters():
    assert too_long(progress) == [], "say it shorter: what landed goes in docs/LOG.md, one line"


def test_the_check_of_length_sees_a_long_string_wherever_it_stands():
    assert too_long({"next": ["x" * LONGEST]}) == []
    assert len(too_long({"next": ["x" * (LONGEST + 1)]})) == 1
    assert len(too_long({"decisions_in_force": [{"date": "2026-12-22", "what": "x", "why": "x" * 500}]})) == 1
    assert len(too_long({"about": "x" * 401})) == 1


def test_every_decision_has_its_date_and_its_reason():
    for decision in progress["decisions_in_force"]:
        assert set(decision) == {"date", "what", "why"}, decision
        assert DATE.match(decision["date"]) and decision["date"] <= progress["updated"], decision
        assert decision["what"].strip() and decision["why"].strip(), decision


def test_every_order_named_exists():
    named = {order for _, text in strings(progress) for order in re.findall(r"\b[A-Z]{2}-\d{2}[a-z]?\b", text)}
    assert named, "orders are named"
    assert named - orders - WITHOUT_A_FILE == set(), "no file in docs/work-orders"


# Built by the main session without a written order.
WITHOUT_A_FILE = {"FX-76"}


READ_FIRST = ["CLAUDE.md", "docs/PROGRESS.json", "docs/PLAN.md", "docs/PIPELINE.md", "docs/LOG.md", "docs/history/README.md",
              *sorted(str(path.relative_to(ROOT)) for path in (ROOT / ".claude/agents").glob("*.md"))]
# A path of the repository as these documents write one: under a folder they name, or a Markdown file at the top.
PATH = re.compile(r"(?<![\w./<-])((?:docs|tests|tools|web|sensorium|\.claude|\.github)/[\w./-]*[\w/]|[A-Z][A-Z-]+\.md)(?![\w<*])")


def missing(text):
    """The paths a text names that are not in the repository. A made-up name in capitals (`NAME`, `TEMPLATE` aside) and an
    order's own place (`<order>`, `XX-NN`) are not paths."""
    named = {path.rstrip(".") for path in PATH.findall(text)}
    return sorted(path for path in named if "NAME" not in path and not (ROOT / path).exists())


@pytest.mark.parametrize("name", READ_FIRST)
def test_every_file_named_by_the_documents_read_first_exists(name):
    text = (ROOT / name).read_text(encoding="utf8")
    if name == "docs/LOG.md":
        text = text[: text.index("\n## ")]  # an entry is as it stood when it was written
    assert missing(text) == []


def test_the_check_of_paths_sees_one_that_is_gone():
    assert missing("read `docs/PLAN.md`, tests/test_NAME.py and docs/reports/<order>.md") == []
    assert missing("read `docs/GONE.md` and tools/gone.mjs, then docs/PLAN.md.") == ["docs/GONE.md", "tools/gone.mjs"]
    assert missing("GONE.md at the top") == ["GONE.md"]


def test_every_order_file_has_a_status_line_under_its_title():
    for path in (ROOT / "docs/work-orders").iterdir():
        if ORDER.match(path.name):
            lines = path.read_text(encoding="utf8").splitlines()
            assert lines[0].startswith(f"# {ORDER.match(path.name).group(1)}: "), path.name
            assert re.match(r"^> \*\*Status \d{4}-\d{2}-\d{2}:\*\* ", lines[2]), path.name
