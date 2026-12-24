"""What a push has to test (HK-31): the decisions of `.github/workflows/test.yml` and `whole.yml`, kept here so that they
have tests (`tests/test_ci_passed.py`).

The rule: a tree whose code already passed is not tested again. "The same code" is a digest of every file of the pushed
tree but the documents (`is_document`), so a push that adds documents, a merge into main of a branch that held main, and
a branch brought level with main all have the digest of the run before them. A run that passed leaves an artifact named
after the digest (`passed-code-DIGEST`), and the next run asks GitHub for that name. The answer is yes only when GitHub
lists an artifact of exactly that name, not expired and made in this repository. Anything else is a no, and a no tests
everything: GitHub not answering, an answer of another shape, no artifact, or one from a fork.

The record is written by `whole.yml`'s last job after `judge` has read every job's result, so a run that failed, was
cancelled or skipped its tests leaves none. A push is therefore never judged against a commit that failed. Files that
passed can fail later, at night or in a run by hand: such a run leaves `failed-code-DIGEST`, and a pass older than a failure
of the same digest is no pass.

The rating page's tests and counts have a digest of their own (`is_rating`), and run where it has no record, and nightly.
On the branch of one order (`is_order_branch`) they do not run: they are 12 of a run's 25 jobs, GitHub runs about 15 at once,
and with nine builders at work a run waited two hours for its turn. The branch an order is merged into runs them, and so
does main, before it publishes, for any files that have no record.

Only the standard library, so that a runner's own python3 runs it before anything is installed.

    ci_passed.py documents-only   is the pushed code that of the commit pushed before it? (test.yml, `changes`)
    ci_passed.py decide           what this run has to test (whole.yml, `decide`)
    ci_passed.py judge            did every job that had to run pass? Ends with status 1 if not (whole.yml, `passed`)

Each prints its reasons, and writes its answers to the file GITHUB_OUTPUT names.
"""

import hashlib
import json
import os
import re
import subprocess
import sys
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NO_COMMIT = "0" * 40

# The jobs of whole.yml that test the code, and those that test the rating page.
CODE_JOBS = ("test", "browser", "auto")
RATING_JOBS = ("rate-page", "rate-count")


def is_document(path):
    """A path that no test but those of test.yml's `quick` job reads. This is the one place that says so.

    docs/images/ holds pictures the tests read and docs/drafts/ profiles they load and play, and tests/test_research_video.py
    runs the Python files under docs/research/, so those are code. `tests/test_ci_passed.py` looks for a test that reads a
    document and is not in the quick job.
    """
    if path.startswith("docs/"):
        return not path.startswith(("docs/images/", "docs/drafts/")) and not path.endswith(".py")
    return path in ("LICENSE", "LICENSE-DOCS.md") or ("/" not in path and path.endswith(".md"))


# What the rating page's tests and counts open, beside the site itself: the Python the page is held to, their own files and
# the tools they share, and what installs and runs them on CI. All of the site is in, since they open the main page as well as
# the rating page, and the browser asks for what it likes. A push that changes one of these files does not pass before they
# do. In the last 40 commits of main at 2026-12-22 that is 29, where any code at all is 35 and the rating page's own files were
# 8: until then the rest was left to the night, and a push that broke the rating page through it was published.
# `tests/test_ci_passed.py` looks for a file that they name and this leaves out.
RATING_FILES = (*(f"web/tests/{name}" for name in (
                    "support.mjs", "pagetools.mjs", "effecttools.mjs", "guardtools.mjs", "savetools.mjs", "tracertools.mjs",
                    "pyclient.mjs", "pyhelper.py", "png_to_raw.py", "make_set.py", "clips.py", "guardcount.py", "noise_seed.py", "tiny_png.py")),
                "package.json", "package-lock.json", "pyproject.toml", "uv.lock", "tools/make_test_clip.py", "tools/ci_passed.py",
                "tools/ci_shards.py")
RATING_FOLDERS = ("web/tests/rate", "sensorium/", ".github/")


def is_rating(path):
    """A path whose change runs the rating page's tests and counts on a push."""
    site = path.startswith("web/") and not path.startswith("web/tests/")
    return site or path in RATING_FILES or path.startswith(RATING_FOLDERS)


def is_code(path):
    return not is_document(path)


def digest(commit, wanted=is_code, root=ROOT):
    """A SHA-256 over the mode, kind, content hash and path of every file of `commit` that `wanted` takes, in git's order."""
    run = subprocess.run(["git", "ls-tree", "-r", "-z", "--full-tree", commit], cwd=root, capture_output=True, check=True)
    total, count = hashlib.sha256(), 0
    for entry in run.stdout.split(b"\0"):
        if not entry:
            continue
        _, _, path = entry.partition(b"\t")
        if wanted(os.fsdecode(path)):
            total.update(entry + b"\0")
            count += 1
    if not count:
        raise ValueError(f"{commit} holds no file to take a digest of")
    return total.hexdigest()


def documents_only(before, commit, root=ROOT):
    """Whether the code of `commit` is that of `before`, the commit the branch was at before the push. No when in doubt."""
    if not before or before == NO_COMMIT:
        return False
    try:
        return digest(before, root=root) == digest(commit, root=root)
    except (subprocess.CalledProcessError, ValueError):  # the clone does not hold `before`, as after a forced push
        return False


def record_name(kind, value, result="passed"):
    return f"{result}-{kind}-{value}"


def ask_github(path):
    """GitHub's answer to a GET of `path` under this repository, as parsed JSON."""
    base = os.environ.get("GITHUB_API_URL", "https://api.github.com")
    request = urllib.request.Request(
        f"{base}/repos/{os.environ['GITHUB_REPOSITORY']}/{path}",
        headers={"Authorization": f"Bearer {os.environ['GITHUB_TOKEN']}", "Accept": "application/vnd.github+json"},
    )
    with urllib.request.urlopen(request, timeout=30) as answer:
        return json.load(answer)


def has_passed(kind, value, ask=ask_github, say=print):
    """Whether GitHub holds the record of a passed run for this digest, and none of a failed run after it. Any doubt is a no."""
    def listed(name):
        artifacts = ask(f"actions/artifacts?per_page=100&name={urllib.parse.quote(name)}")["artifacts"]
        return [artifact for artifact in artifacts if artifact["name"] == name]

    name = record_name(kind, value)
    try:
        passes = []
        for artifact in listed(name):
            run = artifact["workflow_run"]
            ours = run["repository_id"] is not None and run["repository_id"] == run["head_repository_id"]
            if artifact["expired"] is False and ours:
                passes.append((artifact["created_at"], f"run {run['id']} at {run['head_sha']}"))
        if passes:
            passed_at, where = max(passes)
            if all(artifact["created_at"] < passed_at for artifact in listed(record_name(kind, value, "failed"))):
                say(f"{name}: passed in {where}")
                return True
            say(f"{name}: passed in {where}, and failed since")
            return False
    except Exception as problem:  # noqa: BLE001 - whatever went wrong, the answer is to test
        say(f"{name}: GitHub gave no answer that can be read ({type(problem).__name__}: {problem})")
        return False
    say(f"{name}: no record of a pass")
    return False


def is_order_branch(name):
    """The branch of one order, named after it: `fx-90`, `wb-66`, `au-21b`, `fx-59-look`."""
    return re.fullmatch(r"[a-z]{2}-\d+[a-z]?(-.+)?", name) is not None


def decide(event, code, rating, passed, branch=""):
    """What to test, as (code, rating): the nightly run the rating page alone, a push whatever has no record (`passed(kind,
    digest)`), but for the rating page on an order's own branch, and a run started by hand everything."""
    if event == "schedule":
        return False, True
    if event != "push":
        return True, True
    return not passed("code", code), not is_order_branch(branch) and not passed("rating", rating)


KINDS = (("code", CODE_JOBS), ("rating", RATING_JOBS))


def judge(needs):
    """The problems of a run, from the `needs` of whole.yml's last job: each job that had to run passed, and each that had
    not to was skipped. An empty list is a pass."""
    made = needs["decide"]
    if made["result"] != "success":
        return [f"decide: {made['result']}"]
    problems = []
    for kind, jobs in KINDS:
        run = made["outputs"].get(f"run_{kind}")
        if run not in ("true", "false"):
            problems.append(f"decide gave no answer for the {kind}: {run!r}")
            continue
        wanted = "success" if run == "true" else "skipped"
        problems += [f"{job}: {needs[job]['result']}, not {wanted}" for job in jobs if needs[job]["result"] != wanted]
    return problems


def failed_kinds(needs):
    """Which of the two, the code and the rating page, this run tested and did not pass."""
    made = needs["decide"]
    if made["result"] != "success":
        return []
    return [kind for kind, jobs in KINDS
            if made["outputs"].get(f"run_{kind}") == "true" and any(needs[job]["result"] != "success" for job in jobs)]


def write(**answers):
    lines = "".join(f"{name}={str(value).lower() if isinstance(value, bool) else value}\n" for name, value in answers.items())
    print(lines, end="")
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf8") as out:
            out.write(lines)


def main(arguments):
    if arguments == ["documents-only"]:
        event, before = os.environ["GITHUB_EVENT_NAME"], os.environ.get("BEFORE", "")
        write(documents_only=event == "push" and documents_only(before, "HEAD"))
    elif arguments == ["decide"]:
        code, rating = digest("HEAD"), digest("HEAD", is_rating)
        run_code, run_rating = decide(os.environ["GITHUB_EVENT_NAME"], code, rating, has_passed, os.environ.get("GITHUB_REF_NAME", ""))
        write(run_code=run_code, run_rating=run_rating, code_record=record_name("code", code), rating_record=record_name("rating", rating),
              code_failure=record_name("code", code, "failed"), rating_failure=record_name("rating", rating, "failed"))
    elif arguments == ["judge"]:
        needs = json.loads(os.environ["NEEDS"])
        print("\n".join(f"{job}: {about['result']}" for job, about in needs.items()))
        failed = failed_kinds(needs)
        write(failed_code="code" in failed, failed_rating="rating" in failed)
        problems = judge(needs)
        for problem in problems:
            print(f"::error::{problem}")
        return 1 if problems else 0
    else:
        print(__doc__, file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
