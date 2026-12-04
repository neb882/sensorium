# FL-07: flashing is warned of, not capped

> **Status 2026-12-04:** done. The command line's half is merged (cb6be2a, on main at 8f967a1; `docs/reports/FL-07.md`).
> The page's half came with WB-36, merged into the session branch from `wb-36` at f3c4c48 (`docs/reports/WB-36.md`).

> **2026-12-04:** written by the main session at the owner's word of that day (`CLAUDE.md`, "Flashing is
> warned of, not capped"; `docs/PROGRESS.json`, `decisions_in_force`). For a builder, after HK-03 is merged (both
> change the flash tests).

> **Split on 2026-12-04 by the main session.** This order's builder does the command line: step 4, step 5 for the
> Python tests, and step 6 for `README.md`, `docs/TESTS.md` and what the command line's documents say. The page
> (steps 1 to 3, and step 5 for the page's tests) goes to WB-36's builder, who builds the notice in the look of the
> approved mock, so that the page has one owner of `web/app.js` and the notice is built once. HK-03 is merged.

**Branch:** `fl-07`, from `ccr-3336c323-o8d9o0` at db14e15 or later (HK-03 is merged there).

**Why.** Replications flash, pulse and shimmer by nature. The page softens by default what nears the flash limit, the
command line sets a flashing clip aside, and new effects were held to two swings a second, so no profile could move
as the references do. The owner wants that lifted. What stays is a warning and a choice, because a first seizure is
often how photosensitive epilepsy is found.

## Do

1. **The page: a notice on the first visit.** Before anything is drawn changed, a panel over the picture:
   - A heading, "This can flash", and two sentences: the pictures here can flash and flicker, and people with
     photosensitive epilepsy should choose reduced flashing.
   - Two buttons of equal weight: "Show as made" and "Reduce flashing".
   - The page remembers the answer on the device (with what WB-31 remembers) and does not ask again. A small control
     under "Tune" (or beside the picture until WB-36 lands) shows the choice and changes it.
   - Where the device asks for reduced motion (`prefers-reduced-motion: reduce`), "Reduce flashing" has the focus and
     is the answer if the panel is dismissed by Escape. Otherwise Escape leaves the panel up.
   - Nothing plays behind the panel: a video is paused and the profile is not applied until an answer is given.
2. **"Reduce flashing" is today's guard.** The softening of WB-09 and WB-10 runs only in that mode. "Show as made"
   draws the profile as it is tuned, with no softening and no warning strip. The tick box of WB-26 goes: the mode
   replaces it.
3. **Save video** (WB-27) saves in either mode. In "Show as made" a saved clip over the limit shows one line saying
   that it flashes; it is not held back.
4. **The command line.** `sensorium render` counts every clip it writes, as now, and prints the count. Over the limit
   it prints a warning line and writes the clip under the name asked for, with status 0. `NAME.flashing`, status 3
   and `--allow-flicker` go (accept the flag and ignore it, with a line saying it is no longer needed, so that old
   commands keep working). `sensorium flash` is unchanged: it still ends with status 1 over the limit, since counting
   is what it is for.
5. **Tests.** The tests of the counter itself stay. Tests that hold the softening now run in "Reduce flashing". Tests
   of the refusal become tests of the warning line. No test holds an effect or a profile under a flash limit: delete
   any that remain after HK-03, the prototype rig's and the geometry's crossing count among them.
6. **Documents:** `web/README.md` ("The flash guard"), `README.md`, `docs/TESTS.md`, and the two "Not built yet
   (FL-07)" sentences of `CLAUDE.md`'s rule, which the main session edits on merge: say in your report what they
   should now read.

## Checks

- A fresh visit shows the panel and draws the input unchanged behind it. After "Show as made" a profile that the
  guard would soften is drawn within 2 levels of the Python render. After "Reduce flashing" the softening acts as
  it does today. A second visit asks nothing.
- With reduced motion set in the browser (`emulateMedia`), Escape answers "Reduce flashing".
- `sensorium render` of a clip that flashes over the limit ends with status 0, writes the file under its name and
  prints the warning with the count.
