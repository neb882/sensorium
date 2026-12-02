# Request 024 (a build job): fix what fails on Windows

**Asked:** 2026-12-02. **Kind:** build. Read "Build jobs" in `docs/EXCHANGE.md` first. **Media:** none.

**Why you.** Your reply 022 ran the commands of `CLAUDE.md` on the owner's Windows computer and found four faults.
Every other agent in the project runs on Linux, so only you can see each fix work where it failed.

## What to build

Branch `gm-024-windows-fixes`, from `origin/main`. You may change `sensorium/cli.py`, `tests/test_video.py`,
`tests/test_sound_files.py`, `tests/test_cli.py`, `tests/test_web_manifest.py`, and the "Commands" section of
`CLAUDE.md`. Nothing else but your reply.

1. **`tests/test_video.py`, the test that ffmpeg is missing:** it makes a symbolic link, which Windows refuses
   without an administrator's rights (`WinError 1314`). Make it build what it needs without a link, so that it
   runs on Windows and on Linux and still proves that a missing `ffmpeg` ends with status 2 and names it.
2. **`tests/test_sound_files.py`, the AAC test at line 154:** it relies on an old habit of `ffmpeg` (a copied
   picture that starts after the sound in `.mkv`), which `ffmpeg` 9.0.2 no longer has. Make the test build the
   case it needs on purpose, so that it holds with any `ffmpeg` version, and keeps proving what it proves now.
3. **`sensorium synth` and `sensorium render` into a folder that does not exist:** both fail, `render` with an
   unclear `[Errno 22] Invalid argument`. Make both create the output's folder (with its parents) before they
   write. A test for each.
4. **`sensorium effects --json > web/effects.json` in PowerShell** writes UTF-16 with a byte-order mark. Add
   `--output FILE` to `sensorium effects`, which writes the same bytes as the printed JSON, in UTF-8 with `\n`
   line endings, and change the command in `CLAUDE.md` to use it. A test that `--output` gives exactly the bytes
   of the printed JSON.

Every fix comes with a test that fails without it: break each fix once and see its test fail, with
`PYTHONDONTWRITEBYTECODE=1` set.

## Done when

- `uv run pytest` passes on the owner's Windows computer with no failures, and you give its last line.
- The `tests` run on GitHub for the branch's head passes. Read it yourself
  (`https://github.com/neb882/sensorium/actions`) and give its conclusion and the commit it ran on.

## The reply

`docs/exchange/024-fix-what-fails-on-windows.reply.md`, on `exchange`: the branch and its head commit, each fix
with the test that holds it and the break that made the test fail, and the two last lines above.
