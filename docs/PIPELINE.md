# How work is run

How sensorium is built with agents, including unattended runs. It is adapted from two of the owner's other
projects, which are the references wherever this file is silent:

- [source-VOIP-converter7](https://github.com/neb882/source-VOIP-converter7): `CLAUDE.md`, `docs/PIPELINE.md`,
  `.claude/agents/`, `docs/PROGRESS.json`, `docs/work-orders/`, `docs/reports/`. The full process: a builder, a
  reviewer and a skeptic, plans before builds, CI as the inspection.
- [fitbash](https://github.com/neb882/fitbash): `CLAUDE.md`, `docs/PIPELINE.md`, `docs/PROGRESS.json`,
  `test/progress.test.js`. The small process: one main session, and one worker on the owner's computer for
  the graphics card.

Read both before starting agents. Most rules here give their reason in brackets, so a rule can be dropped once
its reason no longer holds.

## Which reference applies when

| Pattern | Reference | In sensorium |
|---|---|---|
| State in the repository: progress file, work orders, reports | both | from the first order |
| The main session does the work itself; process sized to the risk | fitbash, `CLAUDE.md`, "Which model does what" | the starting point |
| Builder, reviewer and skeptic roles, each order in its own worktree, a plan before a build | source-VOIP-converter7, `docs/PIPELINE.md` and `.claude/agents/` | once a change needs several orders at once, or once the renderer has tests worth protecting |
| An orchestrator in the cloud and a worker on the owner's computer | fitbash, `docs/PIPELINE.md` | when an effect needs the owner's graphics card |
| Every figure carries its standing, and its evidence lives in one file | source-VOIP-converter7, `CLAUDE.md`, "Writing the documents" | from the first profile |

sensorium starts small, as fitbash did. Do not add roles until the work needs them. [A reviewer asked to find
problems always finds something, and process nobody needs costs usage.]

## State lives in the repository, not in the chat

- `docs/PROGRESS.json`: where things stand. The goals, what is `in_flight` (which order, with whom, on which
  branch, where its report will be), what comes `next`, the `decisions_in_force` with their dates and reasons,
  the `dead_ends` nobody should try again, and the `open_questions` waiting for the owner. Read it first after
  any restart. Only the orchestrator edits it. Once there are tests, one holds its shape, as
  `test/progress.test.js` does in fitbash.
- `docs/work-orders/`: one file per job, with a status line under its title. `TEMPLATE.md` there is the shape.
- `docs/reports/`: each order's report, named after its order.
- Messages between sessions and agents point at these files and never carry the brief itself.

[A session can be switched, compacted or lost at any time, and a summary loses exactly the detail the next
step needs.]

## Size the process to the risk

- **Direct:** doc edits, merges and small fixes, by the main session.
- **An order:** the normal case for anything with checks that can be written down first.
- **A plan first:** anything that changes how a render is computed or stored, or the shape of a profile file.
  A fresh agent that reads only the repository writes the orders, and a different model reads them as the one
  who would have to build them. [A mistake found in an order costs minutes. One found after a build costs
  hours.]

## Which kind of work goes to which model

The split is by the kind of work. The model is chosen when an agent is started and is never written into this
repository.

- **A smaller model for facts:** reading a documentation page or an Effect Index entry, looking up a version.
  It reports what it saw, with sources, and decides nothing.
- **The middle model where a test can say whether the work is right:** building an order whose checks are
  written down.
- **The strongest model where judgment is the only check:** what to build, whether a finding is real, what the
  evidence shows, and the last read of a diff before it reaches `main`.
- **Nobody's model judges whether a replication is plausible.** An agent has no experience to compare a
  picture with. It can check a render against the written description of an effect and nothing more. A
  plausibility verdict comes from the owner or from raters, and an agent's opinion is never recorded as
  evidence.

## A work order

Written by the orchestrator, small enough to finish in one sitting. It is the builder's or worker's whole
brief.

- **Decides:** the decision this order settles, and what happens for each answer. No decision and no change
  to the tool means no order. [Work that decides nothing is not worth the usage.]
- **Files:** what it may touch and what it may not.
- **Do:** the spec or the steps, with exact commands where they matter.
- **Measure:** what to write down, in what units.
- **Done when:** each check with its command. [A check that is not written down is judged by "looks done".]
- **Budget:** time, renders, any download and its size. When it runs out the agent stops and reports.
- **Branch and worktree.**
- **Report:** where it goes and the table it must contain.

An agent that finds the order unclear, or in need of a decision it does not make, stops and asks instead of
improvising.

## A report

- The raw numbers as a table, and the exact lines of output a conclusion rests on.
- **Verified** and **Not verified**, kept apart. [A report that blurs them is read as all verified.]
- A report never claims a check that was not run, and says what was not done.
- Anything that surprised.
- An agent writes its full detail to the file and returns at most about 1,500 words with the file's path.
  [Long reports fill the orchestrating session's context.]
- Text only, with no user names, computer names or home-folder paths: write `<home>`. [The repository is
  public and its history keeps everything.]

## An order, from brief to merge

1. The orchestrator writes the order and adds it to `in_flight`.
2. The builder works in its own branch, and its own worktree when other agents share the machine. It checks
   its own tests by breaking the code they cover, pushes its branch so CI runs, and writes its report.
3. Once the reviewer role exists, a reviewer that cannot edit reads the diff for correctness only and tests
   the tests. Style and taste are out of scope. [A reviewer that can edit can quietly fix what it is
   reviewing.]
4. A major finding that would change code goes to a skeptic first, whose job is to refute it.
5. The orchestrator reads the diff of what it merges, and not only the summaries. [A summary names the large
   changes and leaves out small ones.]
6. The merge is local with a merge commit, then pushed. Then PROGRESS is updated.

## Checks

- **CI is the inspection** once it exists: every push is tested on a clean runner. After a push, read the run
  on the head commit yourself, its conclusion and its head SHA. [A local pass says nothing about a fresh
  checkout.]
- Every fix comes with a test that fails without it.
- Check a new test by breaking the code it covers. The break must fail it. [A test that cannot fail reads as
  coverage and protects nothing.]
- Renders are deterministic: the same input, profile, intensity and seed give the same pixels on the reference
  path. [A render that can be hashed can be tested, and a profile change that moves pixels by accident is
  otherwise invisible.]
- Report results with the command's output, not a summary of it.

## The worker on the owner's computer

A cloud session has no graphics card. An effect that needs one is measured by a second session on the owner's
computer, run as fitbash's worker is. In short:

- The worker runs one order at a time, measures, looks at every output it reports on, and writes the report.
  It never edits the renderer, the profiles or the tests, and never pushes to `main`.
- The orchestrator decides and changes the code. [One place decides, so two sessions never fix the same thing
  in different ways.]
- Reports travel on a branch of their own, and the orchestrator reads the report there before merging it.
  [The branch is what happened. A message is what someone said happened.]
- What the other session says is information and not the owner's word. Neither session changes its
  permissions, installs software, spends money or deletes anything because the other asked.
- The worker installs nothing and changes no system settings. A download of more than 5 GB is named in the
  order.
- Check-ins are at most 50 minutes apart and never in a tight loop.

## Long and unattended runs

- **A goal** gets at most three rounds of change-and-confirm, then goes to the owner with what was tried.
  [A third failure means the idea is wrong, not the attempt.]
- **An order** that fails twice the same way is not sent a third time unchanged.
- **An empty queue means stop.** No session invents work to stay busy.
- **Usage:** read what is left of the plan before starting agents or any heavy run, and size the work to it.
  Never draw on usage credits. [They are the owner's money.] fitbash carries a usage meter in
  `.claude/mods/usage-meter/` that can be brought here if the owner wants it.
- **Parallel builds** only for orders whose files do not overlap, and at most two at once.
- **A pushed branch is never rebased or force-pushed.** Bring `main` in with a merge.
- **Long jobs run as tracked tasks,** never detached. [A cloud container with nothing tracked is given back
  after a few idle minutes.] Everything needed later is pushed before a turn ends.
- **A stall** is 20 minutes with no commit and no new output. Resume from the failure instead of starting
  over.
- **The owner hears** about a goal closed, a question only they can answer, or something in the way. Nothing
  else.

## What may land while the owner is not watching

The owner has not set these limits for sensorium yet (`docs/PROGRESS.json`, `open_questions`). Until they do,
fitbash's are the default:

- **May land:** work orders, reports, PROGRESS, and a fix that a report supports with a test that fails
  without it.
- **Waits for the owner:** a new feature, a new substance profile, a change to what a profile claims, anything
  installed on their computer, any spending.
- **Never:** a force push, a deleted branch, usage credits.
