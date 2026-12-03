# HK-02: lighter drafts, and effects that land in the page first

> **Status 2026-12-03:** written by the main session (`docs/PLAN.md`, "Rules lifted on 2026-12-03"). For the orchestrator itself, or a builder.

**Branch:** `hk-02-lighter`, from `ccr-3336c323-o8d9o0`.

**Why.** The owner lifted the restrictions the profiles do not need (2026-12-03). A tune of a few numbers now costs
six files and new hashes. An effect costs two implementations before anyone sees it.

## Do

1. **The page's profiles are the working drafts.** Remove `PAGE_DRAFTS` from `tests/test_sound_render.py` and the
   check that each page draft equals a numbered draft. Keep: every profile in `web/profiles/` loads and holds its
   shape, in Python and in the page, and `web/profiles/index.json` lists exactly the files there.
2. **No golden hashes for substance drafts.** Remove `tests/golden/{psilocybin,lsd,dmt,ketamine,dph-datura}-draft.json`
   and whatever in `tests/test_golden.py` requires them. Keep the hashes of `tests/profiles/` and of
   `web/profiles/ketamine.json` (the first version, which does not change).
3. **Page-first prototypes.** An effect in `web/effects/` may export `prototype = true` and have no Python effect.
   - `web/prototypes.json` lists their names; a test holds it equal to the modules that export the flag.
   - The Python loader accepts a prototype's name in a profile (`sensorium check` says "page only: NAME"), and
     `sensorium render` refuses such a profile with one line naming the prototype.
   - Tests that render every page profile in Python skip a profile that uses a prototype, and say so.
   - A prototype's page tests: unchanged at intensity 0, two renders of the same frame equal, its flash counted
     on the test clip at intensity 1 under the limit.
   - `web/README.md` lists prototypes in their own table. `docs/EFFECTS.md`, "How to add an effect", says how a
     prototype is made and when it is ported (once the owner keeps its look).
4. **Short sources.** `docs/PROFILES.md` says a `source` is one or two sentences and the history is the commit log.
   Do not rewrite the existing ones.
5. `CLAUDE.md` and `docs/TESTS.md`: the lines these change.

## Checks

The quick tests and the touched files pass; CI on the head. Break check: give a page profile an effect name that is
neither built nor a prototype, and a test must fail.
