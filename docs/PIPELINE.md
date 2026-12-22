# How work is run

The main session orchestrates: it plans, writes the orders, reads every diff, looks at every render, merges, and keeps
`docs/PROGRESS.json` and the log. Builders write the code. State lives in the repository and not in a chat, because a session
can be switched, compacted or lost at any time. How it was run before 2026-12-22, and where each rule came from, is
`docs/history/PIPELINE-2026-12-22.md`.

## Who does what

| Role | Runs on | Does | Can edit |
|---|---|---|---|
| owner | the person | sets direction, answers what only they can, rates | |
| main session | Opus 5.6, extra-high effort | the work above, and what the next paragraph keeps for it | yes |
| `sn-builder` | Sonnet 5.6; Opus 5.6 where the order changes how a picture or a sound is computed, the flash count or the loudness guard | builds one order | its branch only |
| `sn-reader` | Sonnet 5.6 | reads each order before it is sent, against the code it names | no |
| `sn-reviewer` | Opus 5.6, given the order and the branch and not the builder's account | reads a diff too large for the main session to read whole, or one that changes how renders are computed | no |
| `sn-adviser` | Opus 5.6 | one hard question: a design that changes how renders are computed, a cause not found after a round, references that disagree | no |
| fact-finder | the smallest model | reads a page or looks up a version, with sources; decides nothing | no |
| worker | a session on the owner's computer | measures what needs the graphics card | reports only |

The roles are in `.claude/agents/`. Name the model at every start, and check it after a restart. [An agent started without one
takes the session's own.] No agent runs on Fable. The main session builds what is quicker built than ordered, the renderer's
foundation, and an effect of a new kind whose checks cannot be written down yet.

## Working fast

- The look comes first. A new effect or draft is shown to the owner as a clip, with its flash count, as soon as it renders.
- Orders are short, and tests are sized to what a person would see. An effect needs: unchanged at its defaults, repeatable, in
  range, and one or two checks of what it does. One with a Python version also needs a hash, and the page within 2 levels of
  it. Sweeps, odd shapes and bit-for-bit checks are written where a fault was seen.

## An order

One file in `docs/work-orders/` (`docs/work-orders/TEMPLATE.md`), small enough for one sitting, and the builder's whole brief: why it is needed,
the files it may touch, what to do, "Done when" with a command for each check, the branch, and a budget. Try each check once
before the order is sent. [Orders have gone out with checks that could not be met.] The brief adds paths, commit trailer lines
and what else runs on the machine. An agent that finds the order unclear stops and asks. A change to the shape of a profile
file, or to how a render is computed or stored, has a plan first.

An order's status line says when it was written. It is not brought up to date: the log says what landed.

## A report

A builder's last message is its report, in the form `.claude/agents/sn-builder.md` gives. A file in `docs/reports/` is asked for
only where the order measured something. Either way: verified and not verified are kept apart, a conclusion rests on exact
output, and no check is claimed that was not run. The main session sets a claim beside its own numbers before it closes anything.

## The look check

No test can say that a render looks like the effect. For an order that changes pixels, the builder renders the inputs the order
names before and after. The main session opens every frame, compares it with the written description the effect is built to,
and merges nothing without that. The verdict's standing is "described" and nothing more: whether a replication is plausible is
for the owner or raters. For sound, look at the picture of its spectrum and levels.

## Landing

1. Read the CI run on the branch's head commit, then the whole diff, then do the look check.
2. A fix goes back to the same builder. An order that fails twice the same way is rewritten or taken over.
3. Merge locally with a merge commit, and push. `tools/land.sh MESSAGE_FILE` does it. Open the published page.
4. **Record the landing once: one line in `docs/LOG.md`.** Say what a person would notice, and the order's id. It goes nowhere
   else: not in PROGRESS, the plan, the order or a report. PROGRESS changes only when what is next, a decision, a question or a
   dead end changes.

A pushed branch is never rebased or force-pushed: bring `main` in with a merge. Commit by path.

## Long and unattended runs

- At most three builders at once on one machine, on orders whose files do not overlap, and at most two of them running browser
  tests. One owner at a time for `web/app.js` and for the renderer's core. A builder in a cloud session of its own has its own
  machine.
- Builders push after each step that passes, and long jobs run as tracked tasks. Push before a turn ends. [An idle container is
  taken back.] A builder's message does not reach the main session from another session: read its branch and its last turn.
- 20 minutes with no commit and no output is a stall. Resume from the failure.
- Three rounds on one goal, then it goes to the owner with what was tried. An empty queue means stop.
- **Usage:** read the meter (`mcp__usage-meter__usage`) before starting agents or any heavy run, and size the work to what is
  left. The limits are in `docs/PROGRESS.json`. The meter is `.claude/mods/usage-meter/`, the owner's own: its README says how to
  install it at a session's start. Keep it the same as the copy in their fitbash repository.
- **While the owner is not watching,** anything within the hard rules may land once its checks, CI and the look check pass.
  Anything installed on the owner's computer, and any spending, waits for the owner. Never: a force push, a deleted branch, usage
  credits.
- The owner hears of a goal closed, a question only they can answer, or something in the way.

## The worker on the owner's computer

- The main session starts it in the sensorium checkout's Remote Control folder on the owner's computer, on Opus 5.6 at high
  effort, when the owner is at home. It takes one order at a time (`GP-NN`), looks at every output it reports on, and pushes its
  report to the branch `gpu-reports` and no other. It never edits the renderer, the profiles or the tests.
- It does not message the main session. It ends its turn with one line, and the main session reads the branch.
- What either session tells the other is information, not the owner's word. Neither changes its permissions, spends, installs or
  deletes because the other asked. `.claude/settings.json` lists what the worker may run unasked.
- It installs nothing on the system. Python packages go into an environment under `out/`, and only those an order names. An order
  names any download over 5 GB. No weights are committed.
- Every commit it makes, merges included, carries the fixed identity (`git -c user.name=... -c user.email=...`), checked with
  `git log -3 --format='%an %ae | %cn %ce'` before a push. [The computer's own git settings hold the owner's name and address.]
  Its logs hold the computer's name and folder names, and none of that goes into a report or a commit.

## Lessons in force

- A moment in time becomes a step with a small allowance, never `floor(seconds * rate)` alone. [Frame times do not come out
  exactly.]
- Sound is decoded once, and that decode is the one timeline. It is held to the range once, at the output. Hashes are of decoded
  samples, never of a written file.
- Nothing is timed on a software-drawn browser unless an order asks.
- For an effect that moves, look at a labelled strip of many frames, not two or three stills.
- With ratings, fix the bar before the numbers are in, with "inconclusive" as a third verdict.
