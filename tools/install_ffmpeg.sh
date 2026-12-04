#!/bin/bash
# Installs ffmpeg on a GitHub runner, for the `test` and `browser` jobs of .github/workflows/test.yml.
#
# Usage: tools/install_ffmpeg.sh FOLDER
#
# FOLDER holds the packages between runs (the workflow keeps it in GitHub's cache, keyed on the runner's image). A
# cache saved on `main` is read by every branch; one saved on another branch only by that branch.
# With packages in it, they are installed from there and the runner's package mirror is not read at all. Without, they
# come from the mirror and are copied into it for the next run.
#
# Why: the mirror is often slow. It took over 5 minutes three times on 2026-12-01, and on 2026-12-04 it took over 20
# (run 47232014532, WB-33). On the same night the browser's system packages ran past their 3 minutes, and the apt-get
# left behind held the package lock for longer than the 5 minutes this step waited (run 47232553302, HK-03).
set -euo pipefail

folder=${1:?usage: install_ffmpeg.sh FOLDER}
mkdir -p "$folder"
apt=(sudo apt-get -o Acquire::Retries=5 -o DPkg::Lock::Timeout=900)

from_cache() {
  compgen -G "$folder/*.deb" > /dev/null || return 1
  # apt-get takes the files' own paths. It is shown no package list and no source, so it can choose only among the kept
  # files and what is installed, and fetches nothing: a package missing from both ends it at once, and the mirror is
  # tried. Shown the runner's own lists beside the same files, it planned to fetch 66.2 of their 66.4 MB again from the
  # mirror and ran past the step's 20 minutes (run 47251588069, 2026-12-04). Checked on Ubuntu 24.04 with sox and its
  # libraries: "Need to get 0 B", and with one library left out, status 100 without a download.
  local bare
  bare=$(mktemp -d)
  mkdir -p "$bare/lists/partial" "$bare/sources.list.d"
  touch "$bare/sources.list"
  "${apt[@]}" -o Dir::Etc::SourceList="$bare/sources.list" -o Dir::Etc::SourceParts="$bare/sources.list.d" \
    -o Dir::State::Lists="$bare/lists" install -y --no-install-recommends "$folder"/*.deb
}

from_mirror() {
  rm -f "$folder"/*.deb
  "${apt[@]}" update
  # Only ffmpeg's packages are kept: apt's own store is emptied first.
  "${apt[@]}" clean
  "${apt[@]}" install -y --no-install-recommends --download-only ffmpeg
  if compgen -G "/var/cache/apt/archives/*.deb" > /dev/null; then cp /var/cache/apt/archives/*.deb "$folder"/; fi
  "${apt[@]}" install -y --no-install-recommends ffmpeg
}

if from_cache; then
  echo "ffmpeg installed from $(ls "$folder"/*.deb | wc -l) kept packages"
else
  echo "no kept packages, or they would not install: from the mirror"
  from_mirror
fi

command -v ffmpeg
command -v ffprobe
