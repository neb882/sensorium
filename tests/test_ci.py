"""What `.github/workflows/test.yml` must hold for the browser tests to finish in their time. Read as text: the
runner's YAML reader is not a dependency of the project."""

import re

from conftest import ROOT

WORKFLOW = ROOT / ".github/workflows/test.yml"


def job(name):
    """The lines of one job of test.yml, from its name to the next job's."""
    text = WORKFLOW.read_text(encoding="utf8")
    found = re.search(rf"(?ms)^  {name}:\n(.*?)(?=^  [a-z][\w-]*:\n|\Z)", text)
    assert found, f"test.yml has no job named {name!r}"
    return found.group(1)


def test_the_browser_tests_are_split_in_shards_that_cover_every_file():
    # On 2026-12-03 the browser tests took 26 minutes in one job (run 47191268319), and the next run's slow
    # ffmpeg download pushed the job past its 35 minutes (run 47196469397, cancelled before the page was published).
    browser = job("browser")
    shards = re.search(r"(?m)^\s+shard: \[([\d, ]+)\]$", browser)
    assert shards, "the browser job has no matrix of shards"
    numbers = [int(n) for n in shards.group(1).split(",")]
    count = len(numbers)
    assert count >= 2 and numbers == list(range(1, count + 1))
    assert re.search(r"(?m)^\s+fail-fast: false$", browser), "a failed shard must not cancel the others"
    step = re.search(r"(?m)^\s+run: node --test --test-shard=\$\{\{ matrix\.shard \}\}/(\d+) \"web/tests/\*\.test\.mjs\"$", browser)
    assert step, "the browser tests do not run their shard of every file in web/tests"
    assert int(step.group(1)) == count, "the shard count in the step differs from the matrix"


def test_the_result_job_judges_the_browser_shards():
    result = job("result")
    assert re.search(r"needs: \[[^\]]*\bbrowser\b", result) and "needs.browser.result" in result
