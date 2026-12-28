"""Which browser test files each job of CI runs (HK-31): `tools/ci_shards.py`, its record of seconds and the reporter that
writes them into a run's log."""

import json
import re
import shutil
import subprocess
import sys

import pytest

from conftest import ROOT

sys.path.insert(0, str(ROOT / "tools"))
import ci_shards  # noqa: E402
from ci_shards import ALONE, LANES, command, ends_after, files_of, group_of, read_seconds, record, split  # noqa: E402

FILES = [path.relative_to(ROOT).as_posix() for path in (ROOT / "web/tests").glob("*.test.mjs")]


def test_every_browser_test_file_is_in_one_group_and_in_one_shard_of_it():
    grouped = [path for group in (*LANES, "rate-count") for path in files_of(group)]
    assert sorted(grouped) == sorted(FILES) and len(FILES) > 100
    for group, lanes in LANES.items():
        for count in (1, 2, 3, 6, 8):
            shards, _ = split(files_of(group), ci_shards.recorded(), count, lanes)
            assert sorted(path for shard in shards for path in shard) == files_of(group)


def test_the_files_held_to_a_clock_run_one_at_a_time_and_the_rating_pages_apart():
    assert LANES["auto"] == 1 and LANES["browser"] == 2
    assert files_of("auto") == sorted(f"web/tests/{name}.test.mjs" for name in ALONE), "a file named in ALONE is not there"
    assert {"live-sound", "draw-size", "sound-page", "save-video"} <= set(ALONE)
    assert group_of("web/tests/rate-page-two-sets.test.mjs") == group_of("web/tests/rate-refuse.test.mjs") == "rate-page"
    assert files_of("rate-count") == ["web/tests/rate-count-across.test.mjs", "web/tests/rate-count-rise.test.mjs"]
    assert "--test-concurrency=1" in command(["a"], LANES["auto"]) and command(["a", "b"], 2)[-2:] == ["a", "b"]


def test_the_shards_go_by_seconds_and_not_by_the_place_in_the_list():
    # Four long files that node's --test-shard, by place, would put in shard 1 of 2, and four short ones.
    seconds = {f"web/tests/{name}.test.mjs": taken for name, taken in zip("abcdefgh", [400, 5, 390, 5, 380, 5, 370, 5])}
    shards, _ = split(list(seconds), seconds, 2, 2)
    ends = [ends_after(shard, seconds, 2) for shard in shards]
    assert max(ends) <= 410
    by_place = [ends_after(list(seconds)[start::2], seconds, 2) for start in (0, 1)]
    assert max(by_place) == 770
    # The longest first: four short files dealt out before it would leave the long one on top of two of them.
    assert split(list("abcde"), {"a": 1, "b": 1, "c": 1, "d": 1, "e": 4}, 2, 1)[0] == [["e"], ["a", "b", "c", "d"]]


def test_the_end_of_a_shard_is_worked_out_in_the_order_node_runs_its_files():
    assert ends_after(["c", "a", "b"], {"a": 1, "b": 1, "c": 10}, 2) == 11
    assert ends_after(["c", "a", "b"], {"a": 1, "b": 1, "c": 10}, 1) == 12
    assert ends_after([], {}, 2) == 0


def test_a_file_with_no_record_counts_as_the_median():
    _, seconds = split(["new", "a"], {"a": 1.0, "b": 7.0, "c": 100.0}, 1, 2)
    assert seconds == {"new": 7.0, "a": 1.0}
    assert split(["a", "b"], {}, 2, 1)[0] == [["a"], ["b"]]


def test_the_same_record_gives_the_same_shards():
    files = files_of("browser")
    assert split(files, ci_shards.recorded(), 6, 2) == split(files[::-1], ci_shards.recorded(), 6, 2)


def test_a_record_is_read_from_a_log_with_or_without_the_jobs_name_and_time():
    log = (
        "ok 1 - a test that says seconds web/tests/no.test.mjs in its name\n"
        "seconds web/tests/a.test.mjs 12.3\n"
        "browser (1)\tBrowser tests\t2026-12-22T20:18:27.0606324Z seconds web/tests/b.test.mjs 4\r\n"
        "2026-12-22T20:18:27.0606324Z seconds web/tests/b.test.mjs 5.5\n"
    )
    assert read_seconds(log) == {"web/tests/a.test.mjs": 12.3, "web/tests/b.test.mjs": 5.5}
    old = {"web/tests/a.test.mjs": 1.0, "web/tests/gone.test.mjs": 9.0, "web/tests/kept.test.mjs": 2.0}
    there = {"web/tests/a.test.mjs", "web/tests/b.test.mjs", "web/tests/kept.test.mjs"}
    assert record([log], old, there) == {"web/tests/a.test.mjs": 12.3, "web/tests/b.test.mjs": 5.5, "web/tests/kept.test.mjs": 2.0}


def test_of_several_runs_the_middle_time_of_a_file_is_kept():
    """A slow machine took 1010 seconds over a file that three others did in 586 to 843 (run 51753106088)."""
    logs = [f"seconds web/tests/a.test.mjs {taken}\n" for taken in (1010, 616, 586)] + ["seconds web/tests/b.test.mjs 7\n"]
    there = {"web/tests/a.test.mjs", "web/tests/b.test.mjs"}
    assert record(logs, {"web/tests/a.test.mjs": 395.2}, there) == {"web/tests/a.test.mjs": 616.0, "web/tests/b.test.mjs": 7.0}


def test_no_shard_of_the_browser_files_is_near_the_limit_of_its_job():
    """Two and a half times what the record says still ends inside the job's limit. The slowest machine seen took 1.9 times it."""
    text = (ROOT / ".github/workflows/whole.yml").read_text(encoding="utf8")
    count = int(re.search(r"run browser \$\{\{ matrix\.shard \}\}/(\d+)", text).group(1))
    assert f"shard: {list(range(1, count + 1))}" in text, "the jobs of the matrix are not the shards of the command"
    shards, seconds = split(files_of("browser"), ci_shards.recorded(), count, ci_shards.LANES["browser"])
    longest = max(ci_shards.ends_after(files, seconds, ci_shards.LANES["browser"]) for files in shards)
    limit = int(re.search(r"(?ms)^  browser:\n.*?^    timeout-minutes: (\d+)", text).group(1))
    assert 2.5 * longest < limit * 60, f"{longest:.0f} seconds on record, {limit} minutes allowed: add a shard in whole.yml"


def test_the_record_names_files_that_are_there_and_was_written_by_the_tool():
    text = (ROOT / "tools/ci_seconds.json").read_text(encoding="utf8")
    seconds = json.loads(text)["seconds"]
    assert set(seconds) <= set(FILES), "a file on record is gone: remove its line, or run `tools/ci_shards.py record` on a run's log"
    assert text == json.dumps({"seconds": dict(sorted(seconds.items()))}, indent=1) + "\n"
    assert all(taken >= 0 for taken in seconds.values()) and len(seconds) > 100


def test_a_log_with_no_seconds_leaves_the_record_alone(tmp_path):
    log = tmp_path / "log"
    log.write_text("nothing here\n")
    before = (ROOT / "tools/ci_seconds.json").read_bytes()
    run = subprocess.run([sys.executable, str(ROOT / "tools/ci_shards.py"), "record", str(log)], capture_output=True, text=True)
    assert run.returncode != 0 and (ROOT / "tools/ci_seconds.json").read_bytes() == before


@pytest.mark.parametrize("arguments", [["run", "browser", "9/8"], ["run", "browser", "0/8"], ["run", "rate-count", "1/2"], ["run", "browser", "1"], []])
def test_a_shard_that_is_not_one_ends_with_a_failure(arguments):
    run = subprocess.run([sys.executable, str(ROOT / "tools/ci_shards.py"), *arguments], capture_output=True, text=True)
    assert run.returncode != 0


@pytest.mark.skipif(shutil.which("node") is None, reason="needs node, as the runner has")
def test_a_run_of_files_fails_when_one_fails_and_writes_the_seconds_of_those_that_passed(tmp_path):
    """The command the jobs run, over two small files: node's status is that of the tests with two reporters as with one."""
    good, bad = tmp_path / "good.test.mjs", tmp_path / "bad.test.mjs"
    good.write_text("import { test } from 'node:test';\ntest('good', () => {});\n")
    bad.write_text("import { test } from 'node:test';\ntest('bad', () => { throw new Error('as it should'); });\n")
    run = subprocess.run(command([str(good), str(bad)], 2), cwd=ROOT, capture_output=True, text=True)
    assert run.returncode == 1 and "not ok" in run.stdout and "as it should" in run.stdout
    lines = [line for line in run.stdout.splitlines() if line.startswith("seconds ")]
    assert len(lines) == 1 and "good.test.mjs" in lines[0]
    assert subprocess.run(command([str(good)], 2), cwd=ROOT, capture_output=True, text=True).returncode == 0
