"""What `.github/workflows/test.yml` must hold for the browser tests to finish in their time. Read as text: the
runner's YAML reader is not a dependency of the project."""

import json
import re
import shutil
import subprocess
import textwrap

import pytest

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
    step = re.search(
        r"(?m)^\s+run: node --test --test-shard=\$\{\{ matrix\.shard \}\}/(\d+)(?: --test-concurrency=(\d+))? \"web/tests/\*\.test\.mjs\"$",
        browser,
    )
    assert step, "the browser tests do not run their shard of every file in web/tests"
    assert int(step.group(1)) == count, "the shard count in the step differs from the matrix"
    # HK-28: node's default runs as many files at once as the runner's processors less one, three Chromiums drawing in
    # software WebGL on four processors, and tests that time something failed on the crowded runner (HK-18 to HK-27).
    assert step.group(2), "the browser tests run with node's default concurrency, not two files at a time"
    assert 1 <= int(step.group(2)) <= 2, "the browser tests run more than two files at a time"


def test_the_result_job_judges_the_browser_shards():
    result = job("result")
    assert re.search(r"needs: \[[^\]]*\bbrowser\b", result) and "needs.browser.result" in result


def test_the_auto_tests_run_in_a_job_of_their_own_that_the_result_judges():
    # HK-20: in run 48080895676 the three Auto tests of draw-size failed in browser shard 2. The page showed the transport
    # within a tenth of a second, but its first draw at 1280 by 720 through the LSD draft at 1, one long task, ran beside
    # two files that draw as heavily and held Playwright's 15-second wait past its end. So the shards skip them, and a job
    # of their own runs them and nothing else beside them; `result` must judge that job, or a failure there would pass.
    browser = job("browser")
    assert re.search(r"(?m)^\s+SENSORIUM_AUTO_TESTS: apart$", browser), "the shards do not skip the Auto tests"
    auto = job("auto")
    assert re.search(r"(?m)^\s+SENSORIUM_AUTO_TESTS: only$", auto), "the auto job does not ask for the Auto tests alone"
    assert re.search(r"(?m)^\s+run: node --test web/tests/draw-size\.test\.mjs$", auto), "the auto job does not run draw-size"
    assert "strategy:" not in auto, "the auto job runs once, on a runner of its own"
    source = (ROOT / "web/tests/draw-size.test.mjs").read_text(encoding="utf8")
    assert "process.env.SENSORIUM_AUTO_TESTS" in source and "'apart'" in source and "'only'" in source
    result = job("result")
    assert re.search(r"needs: \[[^\]]*\bauto\b", result), "the result job does not wait for the auto job"
    assert re.search(r"(?m)^\s+AUTO: \$\{\{ needs\.auto\.result \}\}$", result), "the result job does not read the auto job's result"
    assert '[ "$AUTO" = success ]' in result, "the result job does not fail when the auto job did not pass"


def test_the_rating_counts_run_one_job_for_each_set_of_the_list():
    # WB-42: one job counted one set in about 7 minutes; with a set for each substance a job takes one set, named in the
    # environment variable that `sceneTests` in web/tests/ratetools.mjs reads, and the workflow names exactly the sets
    # of the list the rating page offers.
    listed = json.loads((ROOT / "web/rate/sets/index.json").read_text(encoding="utf8"))
    count = job("rate-count")
    matrix = re.search(r"(?m)^\s+set: \[([\w, -]+)\]$", count)
    assert matrix, "the rate-count job has no matrix of sets"
    assert [name.strip() for name in matrix.group(1).split(",")] == listed, "the workflow's sets are not the list's, in its order"
    assert re.search(r"(?m)^\s+SENSORIUM_RATE_SET: \$\{\{ matrix\.set \}\}$", count), "each job is not given its set"
    # WB-44: a set with a side only the page draws takes 8 to 12 minutes a scene, so each job takes one scene as well.
    scenes = re.search(r"(?m)^\s+scene: \[([\w, -]+)\]$", count)
    assert scenes, "the rate-count job has no matrix of scenes"
    assert [name.strip() for name in scenes.group(1).split(",")] == ["rise", "across"]
    assert re.search(r"(?m)^\s+run: node --test web/tests/rate-count-\$\{\{ matrix\.scene \}\}\.test\.mjs$", count), "each job does not run its scene's file"
    for scene in ("rise", "across"):
        assert (ROOT / f"web/tests/rate-count-{scene}.test.mjs").exists()
    assert "fail-fast: false" in count
    assert re.search(r"needs: \[[^\]]*\brate-count\b", job("result")) and "needs.rate-count.result" in job("result")


def test_ffmpeg_comes_from_kept_packages_before_anything_else_runs_apt():
    # On 2026-12-04 two runs failed before any test had run. In one the runner's package mirror took over 20 minutes
    # for ffmpeg (run 47232014532). In the other the browser's system packages timed out and left their apt-get holding
    # the package lock, and the ffmpeg step after it gave up waiting (run 47232553302). Since then the packages are kept
    # in GitHub's cache for each image of the runner, and ffmpeg is installed before the browser's system packages.
    script = ROOT / "tools/install_ffmpeg.sh"
    assert script.stat().st_mode & 0o111, "the install script is not executable"
    key = "key: ffmpeg-debs-${{ steps.image.outputs.name }}"
    for name in ("test", "browser"):
        steps = job(name)
        assert "sudo apt-get" not in steps, f"the {name} job reads the mirror for ffmpeg itself"
        assert 'echo "name=$ImageOS-$ImageVersion" >> "$GITHUB_OUTPUT"' in steps, name
        restore = steps.find("uses: actions/cache/restore@")
        install = steps.find("tools/install_ffmpeg.sh ~/ffmpeg-debs")
        save = steps.find("uses: actions/cache/save@")
        assert -1 < restore < install < save, f"the {name} job does not restore, install and keep in that order"
        assert steps.count(key) == 2, f"the {name} job restores and keeps under different keys"
        assert "if: steps.ffmpeg-cache.outputs.cache-hit != 'true'" in steps[restore:], name
        deps = steps.find("install-deps")
        assert deps == -1 or deps > install, f"the {name} job runs apt for the browser before ffmpeg"


def kind_of_change(path):
    """What test.yml's `changes` job makes of a branch that changes only `path`: its own `case` block, run in bash."""
    block = re.search(r'(?ms)^( +)case "\$path" in\n.*?^\1esac$', job("changes"))
    assert block, "the changes job has no case over the paths"
    script = 'everything() { echo everything; exit 0; }\npath="$1"\n' + textwrap.dedent(block.group(0)) + "\necho documents\n"
    run = subprocess.run(["bash", "-c", script, "bash", path], capture_output=True, text=True, check=True)
    return run.stdout.strip()


@pytest.mark.skipif(shutil.which("bash") is None, reason="needs bash, as the runner has")
def test_a_change_to_the_drafts_runs_every_test():
    # On 2026-12-04 docs/drafts/deliriants-31.json named two page prototypes and failed sound.test.mjs's test of every
    # draft. The branch had changed nothing outside docs/ since main, so its run took the quick path and passed
    # (run 47266474126); DR-05's branch, which had changed code, found the failure (run 47266851158).
    assert kind_of_change("docs/drafts/dmt-24.json") == "everything"
    assert kind_of_change("docs/drafts/README.md") == "everything"
    assert kind_of_change("docs/images/page.png") == "everything"
    assert kind_of_change("web/app.js") == "everything"
    assert kind_of_change("docs/PLAN.md") == "documents"
    assert kind_of_change("README.md") == "documents"
