"""What a push has to test (HK-31): the decisions of `.github/workflows/test.yml` and `whole.yml`, kept here so that they
have tests (`tests/test_ci_passed.py`).

The rule: a tree whose code already passed is not tested again. "The same code" is a digest of every file of the pushed
tree but the documents (`is_document`), so a push that adds documents, a merge into main of a branch that held main, and
a branch brought level with main all have the digest of the run before them. A run that passed leaves an artifact named
after the digest (`passed-code-DIGEST`), and the next run asks GitHub for that name. The answer is yes only when GitHub
lists an artifact of exactly that name, not expired and made in this repository. Anything else is a no, and a no tests
everything: GitHub not answering, an answer of another shape, no artifact, or one from a fork.

The record is written by `whole.yml`'s last job after `judge` has read every job's result, so a run that failed, was
cancelled or skipped its tests leaves none. A push is therefore never judged against a commit that failed.

The rating page's tests and counts have a digest of their own (`is_rating`), and run where it has no record, and nightly.

Only the standard library, so that a runner's own python3 runs it before anything is installed.

    ci_passed.py documents-only   is the pushed code that of the commit pushed before it? (test.yml, `changes`)
    ci_passed.py decide           what this run has to test (whole.yml, `decide`)
    ci_passed.py judge            did every job that had to run pass? Ends with status 1 if not (whole.yml, `passed`)

Each prints its reasons, and writes its answers to the file GITHUB_OUTPUT names.
"""

import hashlib
import json
import os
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


# What the rating page has of its own: the page, the sets, the module and the clip it is built on, its tests, the tool that
# makes a set, and what runs them on CI. The renderer and the effects are left out, since a push that changes an effect would then run the
# counts, and most do: the nightly run holds the sets to those.
RATING_FILES = ("web/rate.html", "web/rate.js", "web/rate.css", "web/lib/sitting.js", "web/lib/test-clip.js", "web/photo.png",
                "web/tests/make_set.py", "tools/ci_passed.py", "tools/ci_shards.py")
RATING_FOLDERS = ("web/rate/", "web/tests/rate", ".github/")


def is_rating(path):
    """A path whose change runs the rating page's tests and counts on a push."""
    return path in RATING_FILES or path.startswith(RATING_FOLDERS)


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


def record_name(kind, value):
    return f"passed-{kind}-{value}"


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
    """Whether GitHub holds the record of a passed run for this digest. Any doubt is a no."""
    name = record_name(kind, value)
    try:
        listed = ask(f"actions/artifacts?per_page=100&name={urllib.parse.quote(name)}")["artifacts"]
        for artifact in listed:
            run = artifact["workflow_run"]
            ours = run["repository_id"] is not None and run["repository_id"] == run["head_repository_id"]
            if artifact["name"] == name and artifact["expired"] is False and ours:
                say(f"{name}: passed in run {run['id']} at {run['head_sha']}")
                return True
    except Exception as problem:  # noqa: BLE001 - whatever went wrong, the answer is to test
        say(f"{name}: GitHub gave no answer that can be read ({type(problem).__name__}: {problem})")
        return False
    say(f"{name}: no record of a pass")
    return False


def decide(event, code, rating, passed):
    """What to test, as (code, rating): the nightly run the rating page alone, a push whatever has no record (`passed(kind,
    digest)`), and a run started by hand everything."""
    if event == "schedule":
        return False, True
    if event != "push":
        return True, True
    return not passed("code", code), not passed("rating", rating)


def judge(needs):
    """The problems of a run, from the `needs` of whole.yml's last job: each job that had to run passed, and each that had
    not to was skipped. An empty list is a pass."""
    made = needs["decide"]
    if made["result"] != "success":
        return [f"decide: {made['result']}"]
    problems = []
    for kind, jobs in (("code", CODE_JOBS), ("rating", RATING_JOBS)):
        run = made["outputs"].get(f"run_{kind}")
        if run not in ("true", "false"):
            problems.append(f"decide gave no answer for the {kind}: {run!r}")
            continue
        wanted = "success" if run == "true" else "skipped"
        problems += [f"{job}: {needs[job]['result']}, not {wanted}" for job in jobs if needs[job]["result"] != wanted]
    return problems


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
        run_code, run_rating = decide(os.environ["GITHUB_EVENT_NAME"], code, rating, has_passed)
        write(run_code=run_code, run_rating=run_rating, code_record=record_name("code", code), rating_record=record_name("rating", rating))
    elif arguments == ["judge"]:
        needs = json.loads(os.environ["NEEDS"])
        print("\n".join(f"{job}: {about['result']}" for job, about in needs.items()))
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
