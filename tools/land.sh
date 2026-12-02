#!/bin/sh
# Land the working branch on main the way CLAUDE.md asks: every test, a push, a merge commit made here (never
# GitHub's merge button), a push of main, and the working branch brought level with it again.
# usage: tools/land.sh MESSAGE_FILE     the merge commit's message, trailer lines included
set -eu
msg=${1:?usage: tools/land.sh MESSAGE_FILE}
[ -s "$msg" ] || { echo "land: $msg is missing or empty" >&2; exit 2; }
branch=$(git rev-parse --abbrev-ref HEAD)
[ "$branch" != main ] || { echo "land: run it from the working branch, not main" >&2; exit 2; }
[ -z "$(git status --porcelain)" ] || { echo "land: commit or put away the changes in the tree first" >&2; exit 2; }
trap 'echo "land: stopped on branch $(git rev-parse --abbrev-ref HEAD); main is not pushed unless a line above says so" >&2' EXIT
uv run pytest
git push -q -u origin "$branch"
git fetch -q origin main
git checkout -q main
git merge -q --ff-only origin/main
git merge -q --no-ff "$branch" -F "$msg"
git push -q origin main
echo "land: main pushed at $(git rev-parse --short HEAD)"
git checkout -q "$branch"
git merge -q --ff-only main
git push -q origin "$branch"
trap - EXIT
echo "land: $branch is level with main. Read the two runs on $(git rev-parse --short HEAD) and open the page."
