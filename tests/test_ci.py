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
