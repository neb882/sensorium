"""What the workflows of `.github/workflows/` must hold (HK-31 for the shape of today). Read as text: the runner's YAML
reader is not a dependency of the project. The decisions they ask for are in `tools/ci_passed.py` and `tools/ci_shards.py`,
held by `test_ci_passed.py` and `test_ci_shards.py`."""

import json
import re
import sys

import pytest

from conftest import ROOT

sys.path.insert(0, str(ROOT / "tools"))
import ci_passed  # noqa: E402

WORKFLOWS = ROOT / ".github/workflows"
SETUP = ROOT / ".github/actions/setup/action.yml"


def text_of(file):
    """A file without its comments, which may name what a job must not hold."""
    return re.sub(r"(?m)(^|\s)#.*$", "", file.read_text(encoding="utf8"))


def job(name, workflow="whole.yml"):
    """The lines of one job of a workflow, from its name to the next job's."""
    jobs = text_of(WORKFLOWS / workflow).split("\njobs:\n", 1)[1]
    found = re.search(rf"(?ms)^  {name}:\n(.*?)(?=^  [a-z][\w-]*:\n|\Z)", jobs)
    assert found, f"{workflow} has no job named {name!r}"
    return found.group(1)


def jobs_of(workflow):
    return re.findall(r"(?m)^  ([a-z][\w-]*):$", text_of(WORKFLOWS / workflow).split("\njobs:\n", 1)[1])


# ---- the shards ----


@pytest.mark.parametrize("name", ["browser", "auto", "rate-page"])
def test_a_group_of_browser_tests_is_split_in_shards_that_cover_every_file(name):
    # On 2026-12-03 the browser tests took 26 minutes in one job (run 47191268319), and the next run's slow
    # ffmpeg download pushed the job past its 35 minutes (run 47196469397, cancelled before the page was published).
    # That the shards of a group hold every file of it, and how many run at once, is held by test_ci_shards.py.
    text = job(name)
    shards = re.search(r"(?m)^\s+shard: \[([\d, ]+)\]$", text)
    assert shards, f"the {name} job has no matrix of shards"
    numbers = [int(n) for n in shards.group(1).split(",")]
    assert numbers == list(range(1, len(numbers) + 1))
    assert re.search(r"(?m)^\s+fail-fast: false$", text), "a failed shard must not cancel the others"
    run = re.search(r"(?m)^\s+run: python3 tools/ci_shards\.py run ([\w-]+) \$\{\{ matrix\.shard \}\}/(\d+)$", text)
    assert run, f"the {name} job does not run its shard"
    assert run.group(1) == name and int(run.group(2)) == len(numbers), "the step's group or count is not the matrix's"


def test_the_rating_counts_run_on_a_kept_set_with_python_figures_and_on_every_listed_set_that_has_them():
    # WB-42: one job counted one set in about 7 minutes; with a set for each substance a job takes one set, named in the
    # environment variable that `sceneTests` in web/tests/ratetools.mjs reads. WB-74: the sets the page now lists are drawn
    # by the page alone and hold no figure to count against, so one kept set of pairs with Python figures proves the page's count.
    def figures(name):
        return bool(json.loads((ROOT / f"web/rate/sets/{name}.json").read_text(encoding="utf8")).get("python"))

    listed = json.loads((ROOT / "web/rate/sets/index.json").read_text(encoding="utf8"))
    count = job("rate-count")
    matrix = re.search(r"(?m)^\s+set: \[([\w, -]+)\]$", count)
    assert matrix, "the rate-count job has no matrix of sets"
    counted = [name.strip() for name in matrix.group(1).split(",")]
    assert counted and all(figures(name) for name in counted), "a job counts a set with no Python figure"
    assert [name for name in listed if figures(name) and name not in counted] == [], "a listed set has Python figures and no job counts it"
    tools = (ROOT / "web/tests/ratetools.mjs").read_text(encoding="utf8")
    assert f"export const COUNTED = '{counted[0]}';" in tools, "the counts' default is not the set the first job counts"
    assert re.search(r"(?m)^\s+SENSORIUM_RATE_SET: \$\{\{ matrix\.set \}\}$", count), "each job is not given its set"
    assert re.search(r'(?m)^\s+SENSORIUM_RATE_COUNT: "1"$', count), "the counts skip themselves without this"
    # WB-44: a set with a side only the page draws takes 8 to 12 minutes a scene, so each job takes one scene as well.
    scenes = re.search(r"(?m)^\s+scene: \[([\w, -]+)\]$", count)
    assert scenes, "the rate-count job has no matrix of scenes"
    assert [name.strip() for name in scenes.group(1).split(",")] == ["rise", "across"]
    assert re.search(r"(?m)^\s+run: node --test web/tests/rate-count-\$\{\{ matrix\.scene \}\}\.test\.mjs$", count), "each job does not run its scene's file"
    for scene in ("rise", "across"):
        assert (ROOT / f"web/tests/rate-count-{scene}.test.mjs").exists()
    assert "fail-fast: false" in count


# ---- what runs, and what the record of a pass rests on ----


def test_each_job_that_tests_runs_where_its_code_has_no_record_and_the_last_job_judges_it():
    names = {"code": list(ci_passed.CODE_JOBS), "rating": list(ci_passed.RATING_JOBS)}
    assert jobs_of("whole.yml") == ["decide", *names["code"], *names["rating"], "passed"], "a job of whole.yml is not in tools/ci_passed.py's lists"
    for kind, jobs in names.items():
        for name in jobs:
            assert re.search(rf"(?m)^    if: needs\.decide\.outputs\.run_{kind} == 'true'$", job(name)), name
            assert re.search(r"(?m)^    needs: decide$", job(name)), name
            assert "continue-on-error" not in job(name), f"{name} may fail unseen"
    passed = job("passed")
    needed = re.search(r"(?m)^    needs: \[([\w, -]+)\]$", passed).group(1).split(", ")
    assert needed == ["decide", *names["code"], *names["rating"]], "the last job does not wait for every job"
    # Without `if` a job that needs a skipped one is skipped with it, and `always()` would run it after a newer push stopped the run.
    assert re.search(r"(?m)^    if: \$\{\{ !cancelled\(\) \}\}$", passed)
    outputs = job("decide")
    for name in ("run_code", "run_rating", "code_record", "rating_record", "code_failure", "rating_failure"):
        assert f"{name}: ${{{{ steps.decide.outputs.{name} }}}}" in outputs
    assert "run: python3 tools/ci_passed.py decide" in outputs and "GITHUB_TOKEN: ${{ github.token }}" in outputs


def test_the_record_is_left_after_the_judging_and_only_for_what_ran():
    passed = job("passed")
    steps = re.split(r"(?m)^      - ", passed)[1:]
    judged = next(i for i, text in enumerate(steps) if "run: python3 tools/ci_passed.py judge" in text)
    assert "NEEDS: ${{ toJSON(needs) }}" in steps[judged] and "if:" not in steps[judged]
    left = {i: text for i, text in enumerate(steps) if "actions/upload-artifact@" in text}
    records = {i: text for i, text in left.items() if "_record }}" in text}
    assert len(records) == 2 and min(left) > judged, "a record is left before the jobs are judged"
    for kind, text in zip(("code", "rating"), records.values()):
        # An `if` with no always() or failure() in it runs only while every step before it passed.
        assert re.search(rf"(?m)^        if: needs\.decide\.outputs\.run_{kind} == 'true'$", text)
        assert re.search(rf"(?m)^          name: \$\{{\{{ needs\.decide\.outputs\.{kind}_record \}}\}}$", text)
        assert re.search(r"(?m)^          if-no-files-found: error$", text) and "retention-days: 30" in text
    # The records' names are a matter of this one job: an artifact of a pass's name from anywhere else would be a pass. The
    # two others are the records of a failure, in the next test.
    everywhere = "".join(text_of(file) for file in WORKFLOWS.glob("*.yml"))
    assert everywhere.count("actions/upload-artifact@") == len(left) == 4


def test_a_run_that_fails_leaves_a_record_that_voids_an_older_pass():
    passed = job("passed")
    assert re.search(r"(?m)^        id: judge$", passed), "the steps after it cannot read what failed"
    steps = re.split(r"(?m)^      - ", passed)[1:]
    for kind in ("code", "rating"):
        record = next((text for text in steps if f"name: ${{{{ needs.decide.outputs.{kind}_failure }}}}" in text), None)
        assert record and "actions/upload-artifact@" in record, kind
        # With no failure() in it the step would be skipped, since the judging before it failed.
        assert re.search(rf"(?m)^        if: failure\(\) && steps\.judge\.outputs\.failed_{kind} == 'true'$", record)
        assert "if-no-files-found: error" in record and "retention-days: 30" in record, "it must outlive the pass it voids"


def test_the_documents_tests_run_on_every_push_and_the_result_judges_all_three():
    quick = job("quick", "test.yml")
    assert "    if:" not in quick and "needs:" not in quick, "the document tests do not run every time"
    result = job("result", "test.yml")
    assert re.search(r"(?m)^    needs: \[changes, quick, whole\]$", result)
    assert re.search(r"(?m)^    if: always\(\) && needs\.whole\.result != 'cancelled'$", result)
    for name in ("changes", "quick", "whole"):
        assert f"{name.upper()}: ${{{{ needs.{name}.result }}}}" in result and f'[ "${name.upper()}" = success ]' in result


def test_a_push_of_documents_alone_waits_for_the_whole_run_in_progress_and_does_not_cancel_it():
    # A group with cancel-in-progress for the whole workflow, as until HK-31, stops a run of 15 minutes for a line of the log.
    workflow = text_of(WORKFLOWS / "test.yml")
    assert not re.search(r"(?m)^concurrency:", workflow) and workflow.count("concurrency:") == 1
    whole = job("whole", "test.yml")
    assert "cancel-in-progress: ${{ needs.changes.outputs.documents_only != 'true' }}" in whole
    assert "group: whole-${{ github.ref == 'refs/heads/main' && github.run_id || github.ref }}" in whole, "on main and at night no run shares a group"
    assert "needs: changes" in whole and "    if:" not in whole and "uses: ./.github/workflows/whole.yml" in whole
    changes = job("changes", "test.yml")
    assert "documents_only: ${{ steps.which.outputs.documents_only }}" in changes and "- id: which" in changes
    assert "run: python3 tools/ci_passed.py documents-only" in changes and "BEFORE: ${{ github.event.before }}" in changes
    assert "fetch-depth: 0" in changes, "the clone does not hold the commit before the push"
    assert "concurrency:" not in text_of(WORKFLOWS / "whole.yml")


def test_the_rating_pages_tests_run_nightly():
    on = text_of(WORKFLOWS / "test.yml").split("\njobs:\n")[0]
    assert re.search(r'(?m)^  schedule:\n    - cron: "\d+ \d+ \* \* \*"', on)


def test_the_page_is_published_only_after_the_tests_and_they_may_ask_for_the_record():
    pages = text_of(WORKFLOWS / "pages.yml")
    test = job("test", "pages.yml")
    assert "uses: ./.github/workflows/test.yml" in test and "    if:" not in test
    assert re.search(r"(?m)^    needs: test$", job("build", "pages.yml")) and "if:" not in job("build", "pages.yml")
    assert re.search(r"(?m)^    needs: build$", job("deploy", "pages.yml")) and "if:" not in job("deploy", "pages.yml")
    assert "branches: [main]" in pages and "branches-ignore: [main]" in text_of(WORKFLOWS / "test.yml")
    # A called workflow is given no more than its caller has: without this GitHub refuses to start the deploy.
    assert re.search(r"(?m)^    permissions:\n      contents: read\n      actions: read\s*$", test)
    for workflow in ("test.yml", "whole.yml"):
        assert re.search(r"(?m)^permissions:\n  contents: read\n  actions: read\s*$", text_of(WORKFLOWS / workflow)), workflow


def test_no_job_downloads_the_reports_but_those_that_read_every_file():
    """They are most of the repository, and on a slow line they took 17 of a job's 35 minutes (run 52245299779)."""
    without = "        with:\n          sparse-checkout: |\n            /*\n            !/docs/reports/\n          sparse-checkout-cone-mode: false\n"
    for name in jobs_of("whole.yml"):
        after = job(name).split("actions/checkout@", 1)[1].split("\n", 1)[1]
        if name in ("decide", "passed"):
            assert after.startswith("        with:\n          sparse-checkout: tools\n"), name
        elif name == "test":
            assert not after.startswith("        with:"), "its tests read every file of the repository"
        else:
            assert after.startswith(without), name
    assert re.search(r"fetch-depth: 0\n          sparse-checkout: tools\s*\n", job("changes", "test.yml"))
    assert "sparse-checkout" not in job("quick", "test.yml"), "its tests read every file of the repository"
    for text in (job("test"), job("quick", "test.yml")):
        assert int(re.search(r"timeout-minutes: (\d+)", text).group(1)) >= 30, "no room for a slow download"


# ---- what a job installs ----


def test_ffmpeg_comes_from_kept_packages_before_anything_else_runs_apt():
    # On 2026-12-04 two runs failed before any test had run. In one the runner's package mirror took over 20 minutes
    # for ffmpeg (run 47232014532). In the other the browser's system packages timed out and left their apt-get holding
    # the package lock, and the ffmpeg step after it gave up waiting (run 47232553302). Since then the packages are kept
    # in GitHub's cache for each image of the runner, and ffmpeg is installed before the browser's system packages.
    script = ROOT / "tools/install_ffmpeg.sh"
    assert script.stat().st_mode & 0o111, "the install script is not executable"
    steps = text_of(SETUP)
    assert "apt-get" not in steps and "apt-get" not in text_of(WORKFLOWS / "whole.yml"), "a job reads the mirror for ffmpeg itself"
    assert 'echo "name=$ImageOS-$ImageVersion" >> "$GITHUB_OUTPUT"' in steps
    restore = steps.find("uses: actions/cache/restore@")
    install = steps.find("run: timeout 1200 tools/install_ffmpeg.sh ~/ffmpeg-debs")
    save = steps.find("uses: actions/cache/save@")
    assert -1 < restore < install < save < steps.find("install-deps"), "the packages are not restored, installed and kept in that order, before the browser's"
    assert steps.count("key: ffmpeg-debs-${{ steps.image.outputs.name }}") == 2, "the packages are restored and kept under different keys"
    assert "steps.ffmpeg-cache.outputs.cache-hit != 'true'" in steps[restore:]


def test_each_job_installs_what_its_tests_need():
    # The Python tests and the browser tests fail without ffmpeg; the counts need the browser alone.
    needs = {"test": (False, True), "browser": (True, True), "auto": (True, True), "rate-page": (True, True), "rate-count": (True, False)}
    for name, (browser, ffmpeg) in needs.items():
        text = job(name)
        assert text.find("uses: actions/checkout@") < text.find("uses: ./.github/actions/setup"), name
        assert ('browser: "true"' in text, 'ffmpeg: "true"' in text) == (browser, ffmpeg), name
    steps = re.split(r"(?m)^    - ", text_of(SETUP))[1:]
    # The one step that may fail is the keeping of the packages: every other failure of the set-up fails the job.
    assert [("actions/cache/save@" in step) for step in steps if "continue-on-error" in step] == [True]
    for kind, count in (("browser", 4), ("ffmpeg", 4)):
        assert sum(f"if: inputs.{kind} == 'true'" in step for step in steps) == count, f"a step of the {kind} does not ask for its input"
