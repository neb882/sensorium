# WB-35: a rating set keeps its own copies of the profiles it was made from

> **Status 2026-12-03:** written by the main session. For a builder.

**Branch:** `wb-35`, from `ccr-3336c323-o8d9o0`.

**Why.** A rating set (`web/rate/sets/ketamine-1.json`, WB-17) names each profile it shows by the sha256 of its file in
`web/profiles/`, and the rating page refuses the set when a file no longer matches (`web/lib/sitting.js`, `loadSet`).
Since HK-02 (2026-12-03) the page's profiles are working drafts tuned in place. Every tune of `ketamine-draft` or
`psilocybin-draft` has therefore failed CI's `rate-count` job until the set was made again: DR-04, AU-15, and d6adfbe on
2026-12-03 (run 47181289397). Making the set again takes about 18 minutes on the shared machine. A rating is of the
profile as it was rated, so the set should carry that profile itself.

## Do

1. `web/tests/make_set.py` writes, beside the set, a copy of each profile the set shows, exactly as its file's bytes were
   when the set was made: `web/rate/sets/NAME/PROFILE.json` (for the short test set, wherever its `--out` puts it, by the
   same rule). The set's `profiles` keeps each copy's sha256.
2. `loadSet` reads each profile from the set's own copies, and still refuses the set if a copy's bytes do not match
   its sha256.
3. Make `ketamine-1` and the short set again with the new script, so their copies are the profiles as they are now.
   The Python's flash figures must not change; say so with the numbers.
4. `web/README.md` (the rating page's section), `docs/RATING.md` and `docs/TESTS.md`: say that a set rates its own
   frozen copies, and that a page profile can change without the set being made again.

## Checks

- A browser test: change a byte of `web/profiles/psilocybin-draft.json` in the served files and the set still loads and
  shows the same clips. Change a byte of the set's own copy and the set is refused with the words it uses today.
- The `rate-count` job green in CI.
- Break check: point `loadSet` back at `profiles/`, and the first test must fail.
