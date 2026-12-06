# TL-05: a sweep of a draft's whole slider, and clips under a size

> **Status 2026-12-04:** written and read by a reader, not started.
> **2026-12-04:** written by the main session after a look over the day's work. For a builder. Mechanical.

**Branch:** `tl-05`, from `ccr-3336c323-o8d9o0`.

**Why.** Three faults of 2026-12-04 lay between the intensities anyone drew: the box in DMT's honeycomb at 0.65 to 0.7
(the owner found it), LSD's flat top half, and a come-down that ended on the wrong colours. A sketch, `tools/sweep.mjs`,
draws a profile at 21 intensities on one frame and measures the change from each to the next. It took 35 seconds for the
five drafts and showed two more faults (`docs/LOG.md`, 2026-12-04, 20:53). The sweep should be run on every change to a
draft, so it has to be a finished tool.

The owner also asked for a clip under 20 MB. The page's detailed pictures make large files: 30 seconds of the DMT draft
at 960 by 540 was 143 MB from `tools/page_clip.mjs`.

## Do

1. **Finish `tools/sweep.mjs`.**
   - `node tools/sweep.mjs PROFILE... [--picture FILE] [--seconds S] [--steps N] [--out DIR]`. A PROFILE is a name in
     `web/profiles/` or a path to a profile file. The defaults are the sketch's: `docs/images/forest.png`, 2 seconds, 20
     steps, `out/sweep/`. Paths it reads by default are found from the repository's root (`ROOT` of
     `web/tests/support.mjs`), so it runs from any folder.
   - For each profile it writes the sheet the sketch writes, named by the profile file's base name, and prints the two
     rows the sketch prints: the mean change from the step before, and the mean distance from the input, in levels.
     With `--steps N` the sheet has as many rows of seven tiles as N + 1 pictures need. It still writes `sweep.json`,
     into `--out`, with the marks added.
   - Under the rows it prints marks, one line each, or `no marks`. The rules read the figures as printed, rounded to
     0.1. Every figure in the three rules is a guess; say so in the file's header and in the README. A step is named by
     the intensity it ends at.
     - `back`: the distance from the input falls by more than 1 level in one step.
     - `flat`: over three steps in a row the distance from the input ends within 1 level of where it began, either way,
       and none of the three is a `back`. Windows that overlap print as one run, named by the intensity before its
       first step and the intensity of its last.
     - `jump`: a step's change from the step before is more than 2.5 times the median of the profile's step changes.
   - It ends with status 0 whatever it marks: it is a tool for looking, not a test. A profile or picture it cannot read
     ends it with status 2 and a line that says which.
2. **`tools/page_clip.mjs --max-mb N`.** With the flag the file written is under N million bytes, sound included.
   Without the flag nothing changes.
   - With the flag, the draw's ffmpeg writes only the PNG frames: into `--frames DIR` if given, otherwise into a folder
     beside the output that is removed at the end. No CRF 12 file is made, so the picture is still encoded once.
   - The sound is encoded first (AAC, as today), so that its size is known.
   - The picture is then encoded from the frames with x264 in two passes at a bit rate worked out from the clip's
     length, the sound's size and a reserve of about 2 percent for the container. With no sound the whole budget is
     the picture's. Both passes repeat today's colour chain (the `scale=out_color_matrix=bt709...` filter and the four
     colour flags) and read the frames at the input's frame rate. `-passlogfile` points beside the output, so that
     no log lands in the repository's root, and the log is removed at the end.
   - If the file written is still over N million bytes, the second pass runs again at a lower rate, with no new draw.
   - The flash count and the loudness figures it prints are of the file it wrote, as today.
   - `max-mb` joins the numbers `parseArgs` reads and the usage line.
3. **`tools/README.md`**: a section for the sweep, and `--max-mb` in the section on `page_clip.mjs`.

No new test: the other tools of `tools/` have none. Do not edit `CLAUDE.md`, `docs/PLAN.md` or `docs/PROGRESS.json`.
DR-10 runs beside this order and changes `web/profiles/dmt-draft.json` and `web/profiles/ketamine-draft.json`: do not
edit either.

## Checks

- `node tools/sweep.mjs psilocybin-draft lsd-draft ketamine-draft deliriants-draft dmt-draft` prints these rows, within
  0.1, from the drafts as they are on the branch you start from (commit f2f6832's `web/profiles/`):

  | Profile | Change from the step before, 0.05 to 1 |
  |---|---|
  | psilocybin-draft | 3.8 2.9 2.6 2.5 2.4 2.2 2.1 2.1 2 2 1.5 1.5 1.5 1.5 1.6 1.6 1.6 1.6 1.6 1.6 |
  | lsd-draft | 2.5 2.3 2.1 2.6 3.2 3.1 2.9 3 3.2 3.3 4.5 4.5 4.5 4.6 4.7 5.3 5.3 5.4 5.5 5.5 |
  | ketamine-draft | 6.8 6 3.1 3.1 6.6 6.1 6 10 24.8 24.9 5.5 5.2 4.8 4.2 3.7 3.6 3.4 3.3 3.1 3 |
  | deliriants-draft | 6 5.8 5.7 5.7 2.5 2.5 2.5 2.4 2.5 2.5 1.4 1.4 1.4 1.5 1.3 1.2 1.2 1.2 1.3 1.3 |
  | dmt-draft | 7 5.8 4.2 5.1 6.8 9.2 29.3 19.3 20.2 21.8 22.6 22.6 21.6 25.8 31.9 73.4 72 108.2 76.1 66.4 |

  | Profile | Distance from the input, 0 to 1 |
  |---|---|
  | psilocybin-draft | 0 3.8 6.5 8.6 10.2 11.6 12.8 13.9 14.8 15.7 16.5 17 17.4 17.9 18.4 18.9 19.4 19.9 20.4 20.9 21.5 |
  | lsd-draft | 0 2.5 4.7 6.5 8.1 10.1 11.6 12.9 14.2 15.5 16.6 17.8 18.9 19.9 21 22.1 23.2 24.3 25.4 26.5 27.6 |
  | ketamine-draft | 0 6.8 11.5 12.5 13.5 15.6 16.1 16.5 15.9 30.5 46.2 48.8 51.5 53.9 56.1 58.1 60.1 62 63.9 65.7 67.6 |
  | deliriants-draft | 0 6 11.8 17.5 23.1 25.5 27.9 30.1 32.4 34.5 36.7 37.9 39 40.3 41.5 42.8 43.9 45 46.2 47.4 48.6 |
  | dmt-draft | 0 7 12.1 14.6 18.3 23.5 30.4 23.8 26.9 29.7 32.6 33.5 34.6 34.8 37.3 40.2 81.2 133.3 84.7 78 87.6 |

- The marks, worked out by hand from those rows, are these and no others:

  | Profile | Marks |
  |---|---|
  | psilocybin-draft | none (median 1.8, so a jump is over 4.5) |
  | lsd-draft | none (median 3.9, so a jump is over 9.75) |
  | ketamine-draft | `flat` 0.25 to 0.4; `jump` at 0.45 and 0.5 (median 5.0, so over 12.5) |
  | deliriants-draft | `jump` at 0.05, 0.1, 0.15 and 0.2 (median 1.95, so over 4.875) |
  | dmt-draft | `back` at 0.35, 0.9 and 0.95; `jump` at 0.8, 0.85, 0.9, 0.95 and 1 (median 22.2, so over 55.5) |

- A 20-second clip of the DMT draft at intensity 1, `node tools/page_clip.mjs --profile web/profiles/dmt-draft.json
  --video out/clips/forest.webm --intensity 1 --start 8 --seconds 20 --rise 16 --height 540 --max-mb 20 --out
  out/tl-05/dmt.mp4`, is under 20,000,000 bytes, plays, and its printed flash count and loudness are of that file. The
  clip is CC0, <https://archive.org/details/postfire15years>: fetch it with `curl -sSL -o out/clips/forest.webm
  https://archive.org/download/postfire15years/postfire2.webm` (96,350,004 bytes, 30 seconds; without `-L` the file
  comes back empty) and commit no part of it. The draw takes about 20 minutes in software.
- The same command without `--max-mb`, cut to `--seconds 2 --rise 1`, writes a file as it does today.
- The quick tests of `CLAUDE.md` pass, and CI passes on your head.
- `docs/reports/TL-05.md`: the commands you ran and what they printed. Commit no sheet and no clip.
