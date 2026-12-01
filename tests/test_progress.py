"""docs/PROGRESS.json is what a session reads first after a restart, so it has to stay readable by a program
and name only things that are there. After fitbash's test/progress.test.js."""

import json
import re

from conftest import ROOT

progress = json.loads((ROOT / "docs/PROGRESS.json").read_text(encoding="utf8"))
ORDER = re.compile(r"^([A-Z]{2}-\d{2}[a-z]?)-.+\.md$")
orders = {m.group(1) for path in (ROOT / "docs/work-orders").iterdir() if (m := ORDER.match(path.name))}
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def test_the_file_has_its_parts():
    for key in ["updated", "about", "goals", "in_flight", "next", "decisions_in_force", "open_questions",
                "dead_ends", "deferred", "retired_rules"]:
        assert key in progress, key
    assert DATE.match(progress["updated"])
    for key in ["next", "open_questions"]:
        assert all(isinstance(item, str) and item.strip() for item in progress[key]), key


def test_every_goal_says_what_it_decides_and_where_it_stands():
    ids = [goal["id"] for goal in progress["goals"]]
    assert len(set(ids)) == len(ids), "goal ids are unique"
    for goal in progress["goals"]:
        assert goal["name"] and goal["decides"], goal["id"]
        assert goal["status"] in ("open", "closed", "with_owner"), goal["id"]
        # Three rounds of change-and-confirm, then the goal goes to the owner (docs/PIPELINE.md).
        assert isinstance(goal["rounds"], int) and 0 <= goal["rounds"] <= 3, goal["id"]
        if goal["rounds"] == 3:
            assert goal["status"] != "open", f"{goal['id']} has had its three rounds"
        if goal["status"] == "closed":
            assert goal.get("outcome"), f"{goal['id']} is closed without saying how"


def test_every_decision_has_its_date_and_its_reason():
    for decision in progress["decisions_in_force"]:
        assert DATE.match(decision["date"]), decision
        assert decision["what"].strip() and decision["why"].strip(), decision


def test_every_order_named_exists_and_one_in_flight_says_where_its_report_will_be():
    named = [order for goal in progress["goals"] for order in goal.get("orders", [])]
    named += [flight["order"] for flight in progress["in_flight"]]
    for order in named:
        assert order in orders, f"{order} has no file in docs/work-orders"
    for flight in progress["in_flight"]:
        assert flight["with"] and flight["sent"] and flight["report"], flight["order"]


def test_every_order_file_has_a_status_line_under_its_title():
    for path in (ROOT / "docs/work-orders").iterdir():
        if ORDER.match(path.name):
            lines = path.read_text(encoding="utf8").splitlines()
            assert lines[0].startswith(f"# {ORDER.match(path.name).group(1)}: "), path.name
            assert re.match(r"^> \*\*Status \d{4}-\d{2}-\d{2}:\*\* ", lines[2]), path.name
