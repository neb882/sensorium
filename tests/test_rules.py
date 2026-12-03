"""The part of CLAUDE.md's hard rules that a pattern can see. The repository is public and its history keeps
everything. Names in prose, other artists' work and pictures of people are still on whoever commits.
After fitbash's test/privacy.test.js."""

import re
import subprocess

import numpy as np
import pytest

from conftest import ROOT

TEXT = re.compile(r"\.(md|py|json|toml|yml|yaml|txt|cfg|sh|js|mjs|html|css)$")
# This file is skipped: its second test holds made-up examples of each thing. The lock file is generated.
SKIP = {"tests/test_rules.py", "uv.lock"}

PATTERNS = [
    # A real home folder. Placeholders (<home>, <user>) and the names every machine has are fine.
    ("a Windows home-folder path", re.compile(r"[A-Za-z]:[\\/]+Users[\\/]+(?!<|Public\b|Default\b)[^\\/\s\"'`<>|]+")),
    ("a home-folder path", re.compile(r"(?<![\w.-])/(?:Users|home)/(?!<|user\b|runner\b)[A-Za-z0-9._-]+")),
    ("a computer's name", re.compile(r"\b(?:DESKTOP|LAPTOP|WIN)-[A-Z0-9]{6,}\b")),
    ("a session's identifier", re.compile(r"\bsession_[0-9A-Za-z]{16,}\b")),
    ("an email address", re.compile(r"\b[A-Za-z0-9._%+-]+@(?!example\.(?:com|org)\b)[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b")),
    # Intensity is an abstract level, never a dose (CLAUDE.md, "No dosing or usage content").
    ("a dose", re.compile(r"\b\d+(?:[.,]\d+)?\s?(?:mg|mcg|µg|μg|ug|milligrams?|micrograms?)\b", re.IGNORECASE)),
]
ALLOWED = [re.compile(r"^noreply@anthropic\.com$"), re.compile(r"@[\d.]+$")]


def findings(name, text):
    found = []
    for what, pattern in PATTERNS:
        for match in pattern.finditer(text):
            if any(ok.search(match.group()) for ok in ALLOWED):
                continue
            line = text.count("\n", 0, match.start()) + 1
            found.append(f"{name}:{line}: {what}: {match.group()}")
    return found


def test_no_file_holds_a_personal_detail_or_a_dose():
    # Tracked files, and new ones not yet added, so that a finding shows before the commit and not after.
    command = ["git", "ls-files", "--cached", "--others", "--exclude-standard"]
    listed = subprocess.run(command, cwd=ROOT, capture_output=True, text=True, check=True).stdout
    files = [name for name in listed.splitlines() if TEXT.search(name) and name not in SKIP and (ROOT / name).exists()]
    assert len(files) > 15, "the tracked files were listed"
    found = [f for name in files for f in findings(name, (ROOT / name).read_text(encoding="utf8"))]
    assert found == []


def test_the_check_sees_what_it_is_there_for_and_leaves_placeholders_alone():
    def caught(text):
        return len(findings("x.md", text))

    assert caught(r"Hash verified for C:\Users\someone\.cache\hub") == 1
    assert caught("cwd: /Users/someone/code/sensorium") == 1
    assert caught("cwd: /home/someone/sensorium") == 1
    assert caught("computer DESKTOP-AB12CD3 answered") == 1
    assert caught("from session_0123456789abcdefABCDEFgh") == 1
    assert caught("write to someone@mail.example.net about it") == 1
    assert caught("a level that stands for 150 mg") == 1
    assert caught("about 100ug, or 0.1 milligrams") == 2

    assert caught(r"C:\Users\<user>\.cache and <home>/.cache and C:\Users\Public") == 0
    assert caught("/home/user/sensorium on the cloud machine, /home/runner/work on CI") == 0
    assert caught("https://example.com/home/page and docs/home/index.md") == 0
    assert caught("Co-Authored-By: someone <noreply@anthropic.com>") == 0
    assert caught("actions/checkout@v7 and intensity 0.5, moderate dosages, 12 images") == 0


# Sound and video are not committed: a file of sound could be played by anyone before any guard had seen it, and a
# file of video could hold another artist's footage or a person. Test clips are made in code when a test runs.
#
# One exception (AU-08, the owner's decision of 2026-12-03 in docs/PROGRESS.json): the LibriVox readings that
# `auditory-hallucination` cuts into grains, in `web/sounds/voices/`. They are public domain and their readers released
# them. The reason above still holds, so each is checked here as a guard would check it: only `.flac`, only a file
# named in a row of `web/sounds/voices/SOURCES.md`, mono, 24000 samples a second, no longer than 40 seconds, no larger
# than 1,000,000 bytes, its loudest 0.4 seconds at or under -18 dB of full scale (the guard's own window level) and its
# largest sample at or under -3 dB.
MEDIA = re.compile(r"\.(mkv|mp4|mov|webm|avi|m4v|wav|flac|mp3|m4a|aac|ogg|opus|aiff?)$", re.IGNORECASE)
VOICES = "web/sounds/voices/"
VOICE_RATE = 24000
VOICE_SECONDS = 40.0
VOICE_BYTES = 1_000_000
VOICE_LOUDEST = 10 ** (-18 / 20)
VOICE_LARGEST = 10 ** (-3 / 20)


def media_files():
    # Tracked files, and new ones not yet added and not ignored, as above. Found on 2026-12-02: three scratch files
    # that an agent had left at the repository's root were added by a commit that added everything.
    command = ["git", "ls-files", "--cached", "--others", "--exclude-standard"]
    listed = subprocess.run(command, cwd=ROOT, capture_output=True, text=True, check=True).stdout
    return [name for name in listed.splitlines() if MEDIA.search(name) and (ROOT / name).exists()]


def credited_voices():
    """The file names in the first column of the table rows of `web/sounds/voices/SOURCES.md`."""
    text = (ROOT / VOICES / "SOURCES.md").read_text(encoding="utf8")
    return set(re.findall(r"^\|\s*`([^`/]+\.flac)`\s*\|", text, re.MULTILINE))


def test_no_sound_or_video_file_is_in_the_repository_but_the_credited_voices():
    names = media_files()
    others = [name for name in names if not (name.startswith(VOICES) and "/" not in name[len(VOICES) :])]
    assert others == []
    credited = credited_voices()
    for name in names:
        assert name.endswith(".flac"), f"{name}: only FLAC files may be in {VOICES}"
        assert name[len(VOICES) :] in credited, f"{name} has no row in {VOICES}SOURCES.md"


@pytest.mark.parametrize("name", sorted(credited_voices()))
def test_each_voice_file_is_what_a_guard_would_pass(name):
    from sensorium.io import read_sound
    from sensorium.sound.guard import window_levels

    path = ROOT / VOICES / name
    assert path.is_file(), f"{name} is named in SOURCES.md and is not in {VOICES}"
    assert path.stat().st_size <= VOICE_BYTES, f"{name} is {path.stat().st_size} bytes"
    sound = read_sound(path)
    assert sound is not None, f"{name} has no sound"
    assert sound.samples.shape[1] == 1, f"{name} has {sound.samples.shape[1]} channels, not 1"
    assert sound.rate == VOICE_RATE, f"{name} is at {sound.rate} a second"
    assert len(sound.samples) <= VOICE_SECONDS * sound.rate, f"{name} is {len(sound.samples) / sound.rate} seconds long"
    assert window_levels(sound.samples, sound.rate).max() <= VOICE_LOUDEST, f"{name}'s loudest 0.4 seconds are over -18 dB"
    assert np.abs(sound.samples).max() <= VOICE_LARGEST, f"{name}'s largest sample is over -3 dB"


# Every commit carries one of the project's fixed identities, never a person's own. A session on the owner's computer
# commits with `git -c user.name=... -c user.email=...`; a plain `git merge` there takes the computer's own identity
# instead. Found on 2026-12-02: one such merge commit on a worker's branch, caught before it was merged into main.
FIXED_ADDRESSES = {"noreply@anthropic.com", "noreply@example.org", "noreply@github.com"}


def strangers(revision):
    """The commits reachable from `revision` whose author's or committer's address is not a fixed one, as short
    hashes. The addresses themselves are not returned, so that a failure does not print one."""
    listed = subprocess.run(
        ["git", "log", revision, "--format=%h %ae %ce"], cwd=ROOT, capture_output=True, text=True, check=True
    ).stdout
    return [line.split()[0] for line in listed.splitlines() if set(line.split()[1:]) - FIXED_ADDRESSES]


def test_every_commit_in_the_history_carries_a_fixed_identity():
    # A checkout with only its last commit (as CI makes) is checked for that commit; a full one for all of them.
    assert strangers("HEAD") == []
