"""Which browser test files each job of CI runs (HK-31), from the seconds each took before.

Every file of web/tests/*.test.mjs is in one group, and a group is a job of `.github/workflows/whole.yml`:

- `auto`: the files that judge the page against a clock (ALONE). One file at a time, with nothing beside it.
- `rate-page`: the rating page's own tests (rate-*.test.mjs). Two files at a time.
- `rate-count`: the two files that count a set's clips. whole.yml runs them by name, one job for each set and scene.
- `browser`: every other file. Two files at a time (HK-28).

A group is split into shards by the seconds in tools/ci_seconds.json: the longest file first, each to the shard that would
then end first. node runs a shard's files in the order of their names, so that is the order the end is worked out in. A
file with no seconds on record counts as the median of those that have them.

    ci_shards.py run GROUP N/COUNT        run a shard (what whole.yml's jobs do)
    ci_shards.py show GROUP COUNT         print each shard, its files and the seconds it should take
    ci_shards.py record LOG [LOG ...]     read the `seconds` lines of the logs into tools/ci_seconds.json, the middle time of
                                          a file that is in several: the logs of three or four runs are better than one's

A run's logs are to be had with `gh run view RUN --log > out/ci.log`. Only the standard library is used.
"""

import json
import os
import re
import statistics
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RECORD = ROOT / "tools/ci_seconds.json"
TESTS = "web/tests"

# The files whose tests are held to a clock while a page plays, draws or records, each of which failed on a runner that was
# drawing other files' pages at the same time (2026-12-05 to 2026-12-09, HK-18 to HK-30). What each is held to:
ALONE = {
    "camera": "what the camera draws in its first seconds",
    "camera-flip": "a flip's steps, one at a time, against the page's clock",
    "draw-size": "how fast a 1280 by 720 video is drawn (HK-20)",
    "frame-seek": "the frame a seek presents, within the seek's time limit (HK-30)",
    "guard-page": "the flashes a second of what is drawn while a video plays (HK-24)",
    "hear-room": "the room's sound, heard live (HK-27)",
    "live-sound": "when the first sound is heard, on the audio clock (HK-18)",
    "save-panel": "every frame of a video caught while it plays",
    "save-video": "every frame of a video caught while it plays (HK-14, HK-15, HK-19)",
    "sound-page": "a change heard within 2 seconds, and an ask within 0.03 (HK-23, HK-29)",
    "video": "the times of the frames drawn while a video plays (HK-25)",
    "video-loop": "the course of a video over its loops, in the play's own seconds",
}
LANES = {"auto": 1, "browser": 2, "rate-page": 2}  # how many files of a shard run at once


def group_of(path):
    name = path.rsplit("/", 1)[-1].removesuffix(".test.mjs")
    if name.startswith("rate-count-"):
        return "rate-count"
    if name.startswith("rate-"):
        return "rate-page"
    return "auto" if name in ALONE else "browser"


def files_of(group, root=ROOT):
    paths = sorted(f"{TESTS}/{path.name}" for path in (Path(root) / TESTS).glob("*.test.mjs"))
    return [path for path in paths if group_of(path) == group]


def ends_after(files, seconds, lanes):
    """When the last of `files` ends, in seconds: each in the order of its name, in the first lane that is free."""
    ends = [0.0] * lanes
    for path in sorted(files):
        lane = ends.index(min(ends))
        ends[lane] += seconds[path]
    return max(ends)


def split(files, recorded, count, lanes):
    """`files` in `count` shards, each file in one of them. The same files and record give the same shards."""
    middle = statistics.median(recorded.values()) if recorded else 1.0
    seconds = {path: recorded.get(path, middle) for path in files}
    shards = [[] for _ in range(count)]
    for path in sorted(files, key=lambda path: (-seconds[path], path)):
        # The shard that ends first with the file in it, and of those the one with the least to do.
        best = min(shards, key=lambda shard: (ends_after([*shard, path], seconds, lanes), sum(seconds[p] for p in shard)))
        best.append(path)
    return [sorted(shard) for shard in shards], seconds


def recorded():
    return json.loads(RECORD.read_text(encoding="utf8"))["seconds"]


def command(files, lanes):
    """node's test runner over a shard, its usual report and the `seconds` lines both on the output."""
    return ["node", "--test", f"--test-concurrency={lanes}",
            "--test-reporter=tap", "--test-reporter-destination=stdout",
            "--test-reporter=./tools/ci_seconds.mjs", "--test-reporter-destination=stdout", *files]


def read_seconds(text):
    """The `seconds` lines of a log, as {file: seconds}. A log's lines may start with a job's name and a time. Of a file
    that is there twice the longer time counts."""
    found = {}
    for path, seconds in re.findall(r"(?m)(?:^|\s)seconds (web/tests/[\w.-]+\.test\.mjs) (\d+(?:\.\d+)?)\s*$", text):
        found[path] = max(found.get(path, 0.0), float(seconds))
    return found


def record(texts, old, there):
    """The record after one run or more: each file's seconds over the old ones, without the files that are gone. Of a file that
    is in several logs the middle time counts: one machine of GitHub's can take twice as long as another over the same file."""
    new = dict(old)
    found = [read_seconds(text) for text in texts]
    for path in set().union(*found):
        new[path] = round(statistics.median(seconds[path] for seconds in found if path in seconds), 1)
    return {path: new[path] for path in sorted(new) if path in there}


def main(arguments):
    match arguments:
        case ["run", group, place] if group in LANES and re.fullmatch(r"[1-9]\d*/[1-9]\d*", place):
            number, count = map(int, place.split("/"))
            if number > count:
                sys.exit(f"there is no shard {number} of {count}")
            shards, seconds = split(files_of(group), recorded(), count, LANES[group])
            files = shards[number - 1]
            if not files:
                sys.exit(f"shard {place} of {group} has no file: fewer shards are enough")
            print(f"{group} {place}: {len(files)} files, about {ends_after(files, seconds, LANES[group]):.0f} seconds", flush=True)
            os.chdir(ROOT)
            made = command(files, LANES[group])
            os.execvp(made[0], made)
        case ["show", group, count] if group in LANES and count.isdigit() and int(count):
            shards, seconds = split(files_of(group), recorded(), int(count), LANES[group])
            for number, files in enumerate(shards, 1):
                print(f"{group} {number}/{count}: about {ends_after(files, seconds, LANES[group]):.0f} seconds")
                for path in files:
                    print(f"  {seconds[path]:6.1f}  {path}{'' if path in recorded() else '  (no record: the median)'}")
        case ["record", *logs] if logs:
            texts = [Path(log).read_text(encoding="utf8", errors="replace") for log in logs]
            found = set().union(*(read_seconds(text) for text in texts))
            if not found:
                sys.exit("no `seconds` line in these logs, so nothing is written")
            there = {f"{TESTS}/{path.name}" for path in (ROOT / TESTS).glob("*.test.mjs")}
            new = record(texts, recorded() if RECORD.exists() else {}, there)
            RECORD.write_text(json.dumps({"seconds": new}, indent=1) + "\n", encoding="utf8")
            print(f"{len(found)} files read, {len(new)} on record in {RECORD.relative_to(ROOT)}")
        case _:
            print(__doc__, file=sys.stderr)
            return 2
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
