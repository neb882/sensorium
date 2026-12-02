"""A limit on the size of a file in the repository. The repository is public and its history keeps everything, so a
picture that is too large costs every clone for good. The 49 files that were over the limit when it was set are on
the list in `tests/large_files.json` (path to size in bytes); nothing else may be."""

import json
import subprocess

from conftest import ROOT

LIMIT = 400_000
LIST = ROOT / "tests" / "large_files.json"


def repository_files():
    # Tracked files, and new ones not yet added and not ignored, as in tests/test_rules.py, so that a large file
    # fails before it is committed and not after.
    command = ["git", "ls-files", "--cached", "--others", "--exclude-standard"]
    listed = subprocess.run(command, cwd=ROOT, capture_output=True, text=True, check=True).stdout
    return [name for name in listed.splitlines() if (ROOT / name).is_file()]


def judge(sizes, allowed):
    """The faults of a repository whose files have `sizes` (path to bytes on disk) against the list `allowed`."""
    found = []
    for name, size in sorted(sizes.items()):
        if size > LIMIT and name not in allowed:
            found.append(
                f"{name} is {size} bytes, over {LIMIT}. Make a sheet a JPEG under {LIMIT} bytes, or make the "
                f"picture smaller. Only the files in tests/large_files.json may be larger."
            )
    for name, listed in sorted(allowed.items()):
        if name not in sizes:
            found.append(f"{name} is on tests/large_files.json and is not in the repository: take it off the list")
        elif sizes[name] > listed:
            found.append(f"{name} is {sizes[name]} bytes, larger than the {listed} on tests/large_files.json")
    return found


def test_no_file_is_over_the_limit_unless_it_is_on_the_list():
    allowed = json.loads(LIST.read_text(encoding="utf8"))
    assert allowed and all(isinstance(size, int) and size > LIMIT for size in allowed.values()), "the list holds files over the limit"
    sizes = {name: (ROOT / name).stat().st_size for name in repository_files()}
    assert len(sizes) > 100, "the repository's files were listed"
    assert judge(sizes, allowed) == []


def test_the_check_sees_what_it_is_there_for():
    allowed = {"docs/a.png": 500_000}
    assert judge({"docs/a.png": 500_000, "x.py": 10}, allowed) == []
    assert judge({"docs/a.png": 400_000}, allowed) == []
    assert len(judge({"docs/a.png": 500_000, "docs/b.png": LIMIT + 1}, allowed)) == 1
    assert "docs/b.png" in judge({"docs/b.png": LIMIT + 1}, {})[0] and "JPEG" in judge({"docs/b.png": LIMIT + 1}, {})[0]
    assert judge({"docs/b.png": LIMIT}, {}) == []
    assert len(judge({"docs/a.png": 500_001}, allowed)) == 1
    assert len(judge({}, allowed)) == 1
