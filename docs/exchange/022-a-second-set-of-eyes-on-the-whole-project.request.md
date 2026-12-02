# Request 022: a second set of eyes on the whole project

**Asked:** 2026-12-02, at the owner's suggestion. **Kind:** read and audit. You write no code and change no
file but your reply. **Media:** anything in `out/` on the owner's computer, the published page
(<https://neb882.github.io/sensorium/>), and the repository at `origin/main`.

**Why you.** Every planner, builder, reader, reviewer and adviser in this project so far is a Claude model,
working from documents the main session wrote. Faults they share would not show up in each other's reviews. You
are the only model here from another family, and the only one that can watch and listen. The owner asked for an
audit of the whole project with nothing off limits: its goal and scope, the way work is run, the methods, the
research, the tools, the page, the documents and what the work costs.

## What to read first

`CLAUDE.md`, `docs/PROGRESS.json`, `BRIEF.md`, `docs/PIPELINE.md`, then whatever you judge you need. The
documents are long. Say what you read in full, what you skimmed and what you left out, so that your findings can
be weighed by it.

## What to do

1. **Use the page as a first-time visitor would,** before you read how it works: at a desktop width and at a
   phone width, with the test picture, with a picture of your own and with a short video of your own (from
   `out/`, nothing of a person). Say what you understood, where you got stuck and what you expected that was not
   there.
2. **Run the commands in `CLAUDE.md`, "Commands",** on a fresh checkout on the owner's computer, which runs
   Windows where every run so far has been on Linux. Say which pass and which fail, with the last lines of each
   failure. `uv run pytest` and `npm test` are the two that matter most. The golden hashes are known to hold
   only on the machines that have run them, so a hash that differs on Windows is a finding.
3. **Audit everything else, as you see fit.** Some questions you may take or leave:
   - Is the project measuring what its goal needs? How could plausibility ever be rated (it is an open question
     in `docs/PROGRESS.json`), and what is lost while it is not?
   - Is the loop of draft, render on the reference and compare with the reference getting nearer, and is it the
     right loop?
   - Is the process proportionate: orders, readers, reviewers, reports, golden hashes, the page held to the
     Python within 2 levels? What would you stop doing?
   - What is missing that the references show, and what has been built that nothing needs?
   - Which rules have reasons that no longer hold? Each rule in `CLAUDE.md` gives its reason in brackets.
   - What in the research is weak, out of date, or missing?

## The reply

`docs/exchange/022-a-second-set-of-eyes-on-the-whole-project.reply.md`, on the branch `exchange`. Lead with
your five most important findings. Then:

- **A table of every finding,** with these columns:
  - number;
  - area;
  - what is wrong or missing;
  - the evidence: a file and line, a command and its output, or a clip and a time;
  - its weight: it blocks the goal, it costs much, or it is minor;
  - what you would do;
  - whose decision it is: the owner's, if it touches a decision the owner made (`docs/PROGRESS.json`,
    `decisions_in_force`, says who decided each), otherwise the orchestrator's.
- **What you would stop doing,** and why.
- **Questions only the owner can answer.**

Every claim carries its standing: checked (and how), or your opinion. Findings that come from your opinion are
welcome and are marked as such. Say where you disagree with a document, and do not soften it. Do not say
whether any render resembles what a person under any substance sees. Give no amounts of any substance.

## Where it falls in the queue

After 014, which you have started. Requests 020 and 021 come first when the worker's clips for them are there.
Before the build jobs 015 and 016, because the audit may change whether they are worth doing.
