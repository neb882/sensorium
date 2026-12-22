"""What a push has to test (HK-31): `tools/ci_passed.py`, which `.github/workflows/test.yml` and `whole.yml` ask. Its
commits are of a small repository made here, and GitHub is a function that answers as the API does; no test asks GitHub."""

import json
import os
import re
import subprocess
import sys
import urllib.error

import pytest

from conftest import ROOT

sys.path.insert(0, str(ROOT / "tools"))
import ci_passed  # noqa: E402
from ci_passed import CODE_JOBS, NO_COMMIT, RATING_JOBS, decide, digest, documents_only, has_passed, is_document, is_rating, judge, record_name  # noqa: E402


class Repository:
    """A git repository in a folder, with `commit(files)` to write files (None removes one) and commit them."""

    def __init__(self, folder):
        self.folder = folder
        self.git("init", "-q", "-b", "main")

    def git(self, *arguments):
        identity = ["-c", "user.name=test", "-c", "user.email=test", "-c", "commit.gpgsign=false"]
        return subprocess.run(["git", *identity, *arguments], cwd=self.folder, capture_output=True, text=True, check=True).stdout.strip()

    def commit(self, files):
        for path, text in files.items():
            target = self.folder / path
            if text is None:
                target.unlink()
                continue
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(text)
        self.git("add", "-A")
        self.git("commit", "-q", "-m", "a commit")
        return self.git("rev-parse", "HEAD")


class GitHub:
    """The artifacts of one repository, answered as `GET /repos/OWNER/NAME/actions/artifacts?name=NAME` answers."""

    def __init__(self):
        self.artifacts = []

    def passed(self, kind, value, **changes):
        run = {"id": 7, "repository_id": 1, "head_repository_id": 1, "head_branch": "work", "head_sha": "abc"}
        artifact = {"id": 5, "name": record_name(kind, value), "expired": False, "workflow_run": run}
        run.update(changes.pop("workflow_run", {}))
        self.artifacts.append(artifact | changes)

    def ask(self, path):
        name = re.fullmatch(r"actions/artifacts\?per_page=100&name=([\w-]+)", path).group(1)
        found = [artifact for artifact in self.artifacts if artifact["name"] == name]
        return {"total_count": len(found), "artifacts": found}

    def __call__(self, kind, value):
        return has_passed(kind, value, ask=self.ask, say=lambda line: None)


@pytest.fixture
def repository(tmp_path):
    made = Repository(tmp_path)
    made.first = made.commit({"web/app.js": "1", "web/rate.js": "1", "sensorium/a.py": "1", "docs/PLAN.md": "1", "README.md": "1", "docs/drafts/a.json": "1"})
    return made


def codes(repository, *commits):
    return [digest(commit, root=repository.folder) for commit in commits]


# ---- what a document is ----


@pytest.mark.parametrize("path", ["docs/PLAN.md", "docs/reports/a/frame.png", "docs/PROGRESS.json", "README.md", "CLAUDE.md", "LICENSE", "LICENSE-DOCS.md"])
def test_a_document_is_a_path_under_docs_a_markdown_file_at_the_top_or_a_licence(path):
    assert is_document(path)


@pytest.mark.parametrize("path", [
    "web/app.js", "web/README.md", "tools/README.md", "uv.lock", "package.json", ".github/workflows/test.yml", "docs.py",
    # On 2026-12-04 docs/drafts/deliriants-31.json named two page prototypes and failed sound.test.mjs's test of every draft.
    # Its branch had changed nothing outside docs/, so its run took the quick path and passed (run 47266474126).
    "docs/drafts/dmt-24.json", "docs/drafts/README.md", "docs/images/page.png",
    "docs/research/geometry/maze_try.py",  # tests/test_research_video.py runs it
])
def test_what_the_tests_read_is_code_wherever_it_is(path):
    assert not is_document(path)


# A test that reads a document outside the quick job, and why a push of documents alone cannot break it.
READ_ELSEWHERE = {
    ("web/tests/camera.test.mjs", "docs/page/camera.md"): "tests/test_document_words.py looks for the same words",
    ("web/tests/hear-room.test.mjs", "docs/page/camera.md"): "tests/test_document_words.py looks for the same words",
    ("web/tests/hear-room.test.mjs", "docs/PROFILES.md"): "tests/test_document_words.py looks for the same words",
    ("tests/test_research_video.py", "docs/research"): "it reads the Python files there, which are code",
}


def test_every_test_that_reads_a_document_is_in_the_quick_job_or_has_a_reason():
    workflow = (ROOT / ".github/workflows/test.yml").read_text(encoding="utf8")
    quick = re.search(r"- name: Tests that read documents\n\s+run: uv run pytest ([^\n]+)", workflow).group(1).split()
    reads = set()
    for file in [*(ROOT / "tests").glob("*.py"), *(ROOT / "web/tests").glob("*.mjs")]:
        text = file.read_text(encoding="utf8")
        name = file.relative_to(ROOT).as_posix()
        # `ROOT / "docs/X"` and `path.join(ROOT, 'docs/X')`, whole or in parts, and a file at the top. A string that is made
        # as the test runs is not seen.
        for found in re.finditer(r"""ROOT\s*[/,]\s*f?((?:["'][\w./-]+["'](?:\s*[/,]\s*)?)+)""", text):
            path = "/".join(re.findall(r"""["']([\w./-]+)["']""", found.group(1)))
            if is_document(path + "/" * (ROOT / path).is_dir()) and name.endswith((".test.mjs", ".py")) and (ROOT / path).exists():
                reads.add((name, path))
    assert ("tests/test_progress.py", "docs/PROGRESS.json") in reads and len(reads) >= 6, "the search finds nothing"
    outside = {(name, path) for name, path in reads if name not in quick}
    assert outside == set(READ_ELSEWHERE), "a test reads a document and no push of documents alone runs it"


# ---- the digest ----


def test_the_digest_is_the_same_after_a_change_of_documents_and_another_after_any_change_of_code(repository):
    documents = repository.commit({"docs/PLAN.md": "2", "README.md": "2", "docs/new/more.png": "x"})
    first, second = codes(repository, repository.first, documents)
    assert first == second
    seen = {first}
    for files in ({"web/app.js": "2"}, {"web/new.js": "1"}, {"web/new.js": None}, {"docs/drafts/a.json": "2"}, {"docs/drafts/a.json": None}):
        seen.add(codes(repository, repository.commit(files))[0])
    # `web/new.js` written and removed again gives the digest before it: the same code.
    assert len(seen) == 5


def test_the_digest_sees_a_file_that_moved_and_one_that_became_a_program(repository):
    repository.git("mv", "web/app.js", "web/main.js")
    moved = repository.commit({})
    repository.git("update-index", "--chmod=+x", "web/main.js")
    repository.git("commit", "-q", "-m", "a program")
    assert len(set(codes(repository, repository.first, moved, "HEAD"))) == 3


def test_a_merge_into_main_of_a_branch_that_held_main_has_the_branchs_digest(repository):
    repository.git("checkout", "-q", "-b", "work")
    branch = repository.commit({"web/app.js": "2"})
    repository.git("checkout", "-q", "main")
    repository.git("merge", "-q", "--no-ff", "-m", "a merge", "work")
    merge = repository.git("rev-parse", "HEAD")
    assert merge != branch and len(set(codes(repository, branch, merge))) == 1


def test_a_commit_that_is_not_there_or_holds_no_code_has_no_digest(repository):
    with pytest.raises(subprocess.CalledProcessError):
        digest("f" * 40, root=repository.folder)
    with pytest.raises(ValueError):
        digest(repository.first, lambda path: False, root=repository.folder)


# ---- which push waits for a run in progress ----


def test_a_push_of_documents_alone_is_told_from_one_of_code(repository):
    documents = repository.commit({"docs/PLAN.md": "2"})
    code = repository.commit({"web/app.js": "2", "docs/PLAN.md": "3"})
    assert documents_only(repository.first, documents, root=repository.folder)
    assert not documents_only(documents, code, root=repository.folder)
    assert not documents_only(repository.first, code, root=repository.folder)


@pytest.mark.parametrize("before", ["", NO_COMMIT, "f" * 40])
def test_a_push_with_no_commit_before_it_that_the_clone_holds_counts_as_code(repository, before):
    assert not documents_only(before, "HEAD", root=repository.folder)


# ---- the record of a pass ----


def test_a_record_is_a_pass_for_its_own_digest_and_kind_alone():
    github = GitHub()
    github.passed("code", "aa")
    assert github("code", "aa")
    assert not github("code", "ab") and not github("rating", "aa")


@pytest.mark.parametrize("changes", [
    {"expired": True},
    {"expired": None},
    {"workflow_run": {"head_repository_id": 2}},
    {"workflow_run": {"head_repository_id": None, "repository_id": None}},
    {"workflow_run": None},
])
def test_a_record_that_expired_or_came_from_a_fork_or_is_not_whole_is_none(changes):
    github = GitHub()
    if changes == {"workflow_run": None}:
        github.passed("code", "aa")
        github.artifacts[0]["workflow_run"] = None
    else:
        github.passed("code", "aa", **changes)
    assert not github("code", "aa")
    github.passed("code", "aa")
    assert github("code", "aa") or changes == {"workflow_run": None}  # an old record does not hide a good one


def test_a_record_of_another_name_is_none_even_if_github_answers_with_it():
    github = GitHub()
    github.passed("code", "ab")
    assert not has_passed("code", "aa", ask=lambda path: {"artifacts": github.artifacts}, say=lambda line: None)


@pytest.mark.parametrize("answer", [
    urllib.error.HTTPError("u", 403, "Forbidden", {}, None), urllib.error.URLError("no route"), TimeoutError(),
    json.JSONDecodeError("x", "y", 0), {}, [], None, {"artifacts": None}, {"artifacts": [{}]}, {"artifacts": ["passed-code-aa"]},
])
def test_any_doubt_about_githubs_answer_is_a_no(answer):
    def ask(path):
        if isinstance(answer, Exception):
            raise answer
        return answer

    assert has_passed("code", "aa", ask=ask, say=lambda line: None) is False


# ---- what a run tests ----


def test_code_that_passed_is_not_tested_again_and_other_code_is():
    github = GitHub()
    assert decide("push", "c1", "r1", github) == (True, True)
    github.passed("code", "c1")
    assert decide("push", "c1", "r1", github) == (False, True)
    github.passed("rating", "r1")
    assert decide("push", "c1", "r1", github) == (False, False)
    assert decide("push", "c2", "r1", github) == (True, False)
    assert decide("push", "c2", "r2", github) == (True, True)


def test_the_nightly_run_tests_the_rating_page_alone_and_a_run_by_hand_tests_everything_whatever_is_on_record():
    github = GitHub()
    github.passed("code", "c1")
    github.passed("rating", "r1")
    assert decide("schedule", "c1", "r1", github) == (False, True)
    assert decide("workflow_dispatch", "c1", "r1", github) == (True, True)


def needs(run_code, run_rating, **results):
    """The `needs` of whole.yml's last job: each job that had to run passed and the others were skipped, unless `results`
    (a job's name with _ for -) says otherwise."""
    made = {"decide": {"result": "success", "outputs": {"run_code": run_code, "run_rating": run_rating}}}
    for run, jobs in ((run_code, CODE_JOBS), (run_rating, RATING_JOBS)):
        made |= {job: {"result": "success" if run == "true" else "skipped", "outputs": {}} for job in jobs}
    for job, result in results.items():
        made[job.replace("_", "-")]["result"] = result
    return made


def test_a_run_passes_when_every_job_that_had_to_run_passed():
    for run_code in ("true", "false"):
        for run_rating in ("true", "false"):
            assert judge(needs(run_code, run_rating)) == []


@pytest.mark.parametrize("job", [*CODE_JOBS, *RATING_JOBS])
@pytest.mark.parametrize("result", ["failure", "cancelled", "skipped"])
def test_a_job_that_failed_ran_out_of_time_or_was_skipped_when_it_had_to_run_fails_the_run(job, result):
    problems = judge(needs("true", "true", **{job.replace("-", "_"): result}))
    assert problems == [f"{job}: {result}, not success"]


def test_a_run_whose_decision_failed_or_is_missing_fails():
    assert judge(needs("false", "false", decide="failure"))
    assert judge(needs("", "false")) and judge(needs("true", None))


def run_tool(repository, argument, tmp_path, **environment):
    """The tool as the workflow runs it, in a copy of its file in `repository`, with its answers as the job reads them."""
    tool = repository.folder / "tools/ci_passed.py"
    tool.parent.mkdir(exist_ok=True)
    tool.write_text((ROOT / "tools/ci_passed.py").read_text(encoding="utf8"), encoding="utf8")
    out = tmp_path / "answers"
    out.write_text("")
    env = {"PATH": os.environ["PATH"], "GITHUB_OUTPUT": str(out), "GITHUB_REPOSITORY": "a/b", "GITHUB_TOKEN": "x",
           "GITHUB_API_URL": "http://127.0.0.1:9", **environment}
    run = subprocess.run([sys.executable, str(tool), argument], cwd=repository.folder, env=env, capture_output=True, text=True)
    return run, dict(line.split("=", 1) for line in out.read_text().splitlines())


def test_a_documents_push_after_a_failed_run_of_the_same_code_tests_everything(repository):
    """Until HK-31 a push to main was judged against `github.event.before`, whether that commit had passed or not: documents
    pushed after a deploy whose tests failed ran the quick job alone, passed, and published the code that failed."""
    github = GitHub()

    def run(commit, fails=False):
        """A run of whole.yml on `commit`: whether it tested the code, and whether it passed. It leaves a record as the last job does."""
        code = digest(commit, root=repository.folder)
        rating = digest(commit, is_rating, root=repository.folder)
        run_code, run_rating = decide("push", code, rating, github)
        ended = needs(str(run_code).lower(), str(run_rating).lower(), **({"browser": "failure"} if fails and run_code else {}))
        passed = judge(ended) == []
        if passed:
            for tested, kind, value in ((run_code, "code", code), (run_rating, "rating", rating)):
                if tested:
                    github.passed(kind, value)
        return run_code, passed

    broken = repository.commit({"web/app.js": "broken"})
    assert run(broken, fails=True) == (True, False)
    documents = repository.commit({"docs/PLAN.md": "after the failed deploy"})
    assert documents_only(broken, documents, root=repository.folder), "the push holds documents alone"
    assert run(documents, fails=True) == (True, False), "the code that failed is tested again, and does not pass by itself"
    mended = repository.commit({"web/app.js": "mended"})
    assert run(mended) == (True, True)
    assert run(repository.commit({"docs/PLAN.md": "after the deploy that passed"})) == (False, True)


def test_the_tool_tests_everything_when_github_cannot_be_reached(repository, tmp_path_factory):
    folder = tmp_path_factory.mktemp("answers")
    run, answers = run_tool(repository, "decide", folder, GITHUB_EVENT_NAME="push")
    assert run.returncode == 0, run.stderr
    assert (answers["run_code"], answers["run_rating"]) == ("true", "true")
    assert answers["code_record"] == record_name("code", digest("HEAD", root=repository.folder))
    assert answers["rating_record"] == record_name("rating", digest("HEAD", is_rating, root=repository.folder))
    run, answers = run_tool(repository, "decide", folder, GITHUB_EVENT_NAME="schedule")
    assert (answers["run_code"], answers["run_rating"]) == ("false", "true")


def test_the_tool_says_which_push_holds_documents_alone(repository, tmp_path_factory):
    folder = tmp_path_factory.mktemp("answers")
    repository.commit({"docs/PLAN.md": "2"})
    ask = lambda **environment: run_tool(repository, "documents-only", folder, **environment)[1]["documents_only"]  # noqa: E731
    assert ask(GITHUB_EVENT_NAME="push", BEFORE=repository.first) == "true"
    assert ask(GITHUB_EVENT_NAME="push", BEFORE=NO_COMMIT) == "false"
    assert ask(GITHUB_EVENT_NAME="workflow_dispatch", BEFORE="") == "false"


def test_the_tool_ends_with_status_1_when_a_job_did_not_pass(repository, tmp_path_factory):
    folder = tmp_path_factory.mktemp("answers")
    assert run_tool(repository, "judge", folder, NEEDS=json.dumps(needs("true", "false")))[0].returncode == 0
    assert run_tool(repository, "judge", folder, NEEDS=json.dumps(needs("true", "false", auto="failure")))[0].returncode == 1


# ---- the rating page ----


@pytest.mark.parametrize("path", [
    "web/rate.html", "web/rate.js", "web/rate.css", "web/rate/sets/index.json", "web/rate/sets/lsd-1/lsd-draft.json", "web/lib/sitting.js",
    "web/lib/test-clip.js", "web/photo.png", "web/tests/rate-refuse.test.mjs", "web/tests/ratetools.mjs", "web/tests/rate_frames.py",
    "web/tests/rate-set-24/parity.png", ".github/workflows/whole.yml", "tools/ci_shards.py",
])
def test_a_push_that_changes_the_rating_page_runs_its_tests(path):
    assert is_rating(path) and (ROOT / path.split("/lsd-1/")[0]).exists()


@pytest.mark.parametrize("path", ["web/app.js", "web/effects/geometry.js", "web/lib/render.js", "sensorium/render.py", "web/profiles/dmt-draft.json", "docs/RATING.md"])
def test_a_push_of_an_effect_or_the_main_page_leaves_the_rating_page_to_the_night(path):
    assert not is_rating(path)


def test_every_file_the_rating_page_has_of_its_own_is_named():
    """What rate.html and rate.js load and app.js and the modules it shares do not: a new module of the rating page's own
    fails this until it is in RATING_FILES."""
    def loads(file, seen):
        if file in seen or not file.is_file():
            return seen
        seen.add(file)
        for name in re.findall(r"""(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]""", file.read_text(encoding="utf8")):
            loads((file.parent / name).resolve(), seen)
        return seen

    web = (ROOT / "web").resolve()
    own = loads(web / "rate.js", set()) - loads(web / "app.js", set())
    named = {file.relative_to(ROOT.resolve()).as_posix() for file in own}
    assert "web/lib/sitting.js" in named
    assert [path for path in named if not is_rating(path)] == []
