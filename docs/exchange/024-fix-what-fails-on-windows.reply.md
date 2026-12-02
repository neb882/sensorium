# Reply 024: Windows test failures, output folder creation, and `effects --output` fixed

**Answered:** 2026-12-02. **Branch:** `gm-024-windows-fixes` (from `origin/main` at `34e9eb8`), head commit `5980aa9e61c85119ffbf374bf370005a037b6daf`. **Files changed on the branch:** `sensorium/cli.py`, `tests/test_video.py`, `tests/test_sound_files.py`, `tests/test_cli.py`, `tests/test_web_manifest.py`, and the `Commands` section of `CLAUDE.md` (6 files, +72/-17 lines).

## 1. Fixes, tests, and `PYTHONDONTWRITEBYTECODE=1` break checks

| # | Fix | Test that holds it | Break tested (`PYTHONDONTWRITEBYTECODE=1`) and failure seen |
|---|---|---|---|
| 1 | **`tests/test_video.py` (`test_without_ffmpeg_the_command_ends_with_status_2_and_names_it`):** replaced `os.symlink(real_ffmpeg, only_ffmpeg / "ffmpeg")` with a tiny executable stub (`ffmpeg.cmd` on Windows, `chmod 0o755` `ffmpeg` shell script on POSIX) and asserted `shutil.which("ffmpeg") is not None and shutil.which("ffprobe") is None`. | `tests/test_video.py::test_without_ffmpeg_the_command_ends_with_status_2_and_names_it` | Changed `sensorium/io.py:_tool` to omit the missing tool's name (`FfmpegMissing("video tool was not found on PATH.")`). Test failed at `tests/test_video.py:193`: `AssertionError: assert (True and 'ffmpeg' in 'error: video tool was not found on PATH.\n')`. |
| 2 | **`tests/test_sound_files.py` (`test_the_aac_clip_that_test_sound_notes_has_no_silence_added`):** instead of relying on older `ffmpeg`'s AAC-to-MKV muxing quirk (gone in `ffmpeg 9.0.2`), explicitly muxed the AAC clip with `-itsoffset 0.023` on video and `-itsoffset 0` on audio (`-c copy`) so `start(mkv, "video") > 0` and `start(mkv, "audio") == 0` hold across `ffmpeg` versions. | `tests/test_sound_files.py::test_the_aac_clip_that_test_sound_notes_has_no_silence_added` | Changed `sensorium/io.py:268` from `max(0.0, _start(stream) - _start(...))` to `abs(...)` so negative audio-minus-video offset prepended silence. Test failed at `tests/test_sound_files.py:159`: `assert 36294 == 35280` (1,014 spurious zero samples prepended). |
| 3 | **`sensorium/cli.py` (`_synth` and `_render`):** added `target.parent.mkdir(parents=True, exist_ok=True)` before writing pictures in `_synth` and `_render`, and `work.parent.mkdir(parents=True, exist_ok=True)` before calling `io.write_video` in `_render` (only after inputs are validated/rendered so failed runs do not leave stray folders). | `tests/test_cli.py::test_synth_and_render_create_missing_output_folders` (covers `synth scene`, `render` image, and `render` video into nested missing folders) | Broke each of the three `mkdir` lines one by one: (a) removing `_synth` `mkdir` failed at `tests/test_cli.py:522` (`assert 2 == 0`, `No such file or directory`); (b) removing picture `_render` `mkdir` failed at `tests/test_cli.py:525` (`assert 2 == 0`, `No such file or directory`); (c) removing video `_render` `mkdir` failed at `tests/test_cli.py:530` (`assert 2 == 0`, `ffmpeg stopped while writing ... No such file or directory`). |
| 4 | **`sensorium/cli.py` (`effects --output FILE`) and `CLAUDE.md`:** added `-o` / `--output FILE` to `sensorium effects` via `_emit_text`, writing exact UTF-8 bytes with `\n` line endings and no BOM (creating parent folders if missing). Updated `CLAUDE.md` line 50 and `tests/test_web_manifest.py` line 20 to `uv run sensorium effects --json --output web/effects.json`. | `tests/test_web_manifest.py::test_effects_json_output_writes_exact_utf8_lf_bytes_of_printed_json` | Changed `sensorium/cli.py:_emit_text` from `text.encode("utf-8")` to `text.encode("utf-16")`. Test failed at `tests/test_web_manifest.py:30`: `AssertionError: assert b'\xff\xfe[...' == b'[\n  {\n...'`. |

## 2. Verification results

- **Windows full test suite (`uv run pytest` on the owner's Windows computer, CPython `3.14.3`, `ffmpeg 9.0.2`):**
  ```text
  1614 passed in 88.70s (0:01:28)
  ```
- **GitHub Actions `tests` run on the branch's head (read directly from the GitHub Actions API):**
  - Run ID: `46906996142` (<https://github.com/neb882/sensorium/actions/runs/46906996142>)
  - Workflow: `tests` (includes both Python `test` and Playwright `browser` jobs on `ubuntu-latest`)
  - Head commit: `5980aa9e61c85119ffbf374bf370005a037b6daf`
  - Status: `completed`
  - Conclusion: `success`
