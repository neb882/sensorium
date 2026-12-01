# How work is run

How sensorium is built with agents, including unattended runs. It is adapted from two of the owner's other
projects, which are the references wherever this file is silent:

- [source-VOIP-converter7](https://github.com/neb882/source-VOIP-converter7): `CLAUDE.md`, `docs/PIPELINE.md`,
  `.claude/agents/`, `docs/PROGRESS.json`, `docs/work-orders/`, `docs/reports/`. The full process: a builder, a
  reviewer and a skeptic, plans before builds, CI as the inspection.
- [fitbash](https://github.com/neb882/fitbash): `CLAUDE.md`, `docs/PIPELINE.md`, `docs/PROGRESS.json`,
  `test/progress.test.js`. One orchestrating session, and one worker on the owner's computer for the graphics
  card.

Read both before starting agents. Most rules here give their reason in brackets, so a rule can be dropped once
its reason no longer holds.

## Who does what

The owner decided this on 2026-12-01.

- **The main session is the orchestrator and runs on the strongest model.** It plans, writes the work orders,
  reads every diff, looks at every render, merges and keeps PROGRESS.
- **Builders run on a smaller model and write the code,** one order each.
- The model is chosen when an agent is started and is never written into this repository.

[The strongest model's price buys least on a build whose checks are written down, and most where nothing but
judgment catches a mistake.]

| Role | Runs on | Does | Can edit |
|---|---|---|---|
| owner | the person | sets direction, answers what only they can, rates whether a replication is plausible | |
| orchestrator (the main session) | the strongest model | plans, writes orders, builds what the next section keeps for it, reads every diff and render, merges, keeps PROGRESS | yes |
| `sn-builder` (`.claude/agents/`) | a smaller model | builds one order | its branch only |
| fact-finder | the smallest model | reads a documentation page or an Effect Index entry, looks up a version, reports what it saw with sources, decides nothing | no |
| worker | a session on the owner's computer | measures what needs the graphics card, one order at a time | reports only |

A reviewer and a skeptic are not set up yet. Add them, on the pattern of source-VOIP-converter7's
`.claude/agents/`, when a builder's diff is too large for the orchestrator to read whole, or when a finding
would change how renders are computed. [A reviewer asked to find problems always finds something, and process
nobody needs costs usage.]

## What the orchestrator builds itself

Everything that is code goes to a builder, except three kinds of work:

1. **The foundation:** the renderer's skeleton, the shape of a profile file, the test rig and CI. Builders
   start once those exist. [A builder's work is trusted because a test can say whether it is right. Before the
   tests exist, nothing can.]
2. **The generative effects,** until an order for one can have its checks written down. This covers the first
   effect of each kind and any work on keeping a picture steady from frame to frame. [It is research more than
   building, and judgment is the only check.]
3. **A change smaller than its order.** If the brief would be longer than the diff, the orchestrator makes the
   change. [Briefing and reviewing then cost more than doing.]

## The look check

A test can say a render is repeatable and that its numbers match the order. No test can say it looks like the
effect. So every order that changes pixels ends this way:

1. The order names the effect and the written description it is built to (the Effect Index entry, or a cited
   report).
2. The builder renders the repository's test inputs before and after its change and saves the frames under
   `docs/reports/<order>/`.
3. The orchestrator opens every frame and compares it with the description. The report records the verdict:
   it matches the description, or it does not and in what way.
4. Nothing merges without that verdict.

The verdict's standing is "described" and nothing more. Whether a replication is plausible is for the owner
or for raters. An agent has no experience to compare a picture with, and an agent's opinion of plausibility is
never recorded as evidence.

Test inputs are synthetic or freely licensed, with the source and licence of each noted beside it, and show no
people. [The repository is public and its history keeps everything.]

## Which reference applies when

| Pattern | Reference | In sensorium |
|---|---|---|
| State in the repository: progress file, work orders, reports | both | from the first order |
| An orchestrator that plans and builders that build, each order on its own branch | source-VOIP-converter7, `docs/PIPELINE.md` | once the foundation exists |
| A reviewer that cannot edit, a skeptic, a plan read by a different model | source-VOIP-converter7, `docs/PIPELINE.md` and `.claude/agents/` | when the section above says to add them |
| An orchestrator in the cloud and a worker on the owner's computer | fitbash, `docs/PIPELINE.md` | when an effect needs the owner's graphics card |
| Every figure carries its standing, and its evidence lives in one file | source-VOIP-converter7, `CLAUDE.md`, "Writing the documents" | from the first profile |

## State lives in the repository, not in the chat

- `docs/PROGRESS.json`: where things stand. The goals, what is `in_flight` (which order, with whom, on which
  branch, where its report will be), what comes `next`, the `decisions_in_force` with their dates and reasons,
  the `dead_ends` nobody should try again, and the `open_questions` waiting for the owner. Read it first after
  any restart. Only the orchestrator edits it. Once there are tests, one holds its shape, as
  `test/progress.test.js` does in fitbash.
- `docs/work-orders/`: one file per job, with a status line under its title. `TEMPLATE.md` there is the shape.
- `docs/reports/`: each order's report, named after its order, with a folder of the same name for its frames.
- Messages between sessions and agents point at these files and never carry the brief itself.

[A session can be switched, compacted or lost at any time, and a summary loses exactly the detail the next
step needs.]

## Size the process to the risk

- **Direct:** doc edits, merges, and the three kinds of work the orchestrator keeps.
- **An order:** the normal case for code. Its checks are written down before the build starts.
- **A plan first:** anything that changes how a render is computed or stored, or the shape of a profile file.
  The orchestrator writes the orders, and an agent on the builders' model reads them for what it could not
  build from the order as written. [A mistake found in an order costs minutes. One found after a build costs
  hours.]

## A work order

Written by the orchestrator, small enough to finish in one sitting. It is the builder's or worker's whole
brief.

- **Decides:** the decision this order settles, and what happens for each answer. For a build: why it is
  needed. No decision and no change to the tool means no order. [Work that decides nothing is not worth the
  usage.]
- **Files:** what it may touch and what it may not.
- **Do:** the spec or the steps, with exact commands where they matter. For an effect: its name and the
  description it is built to.
- **Measure:** what to write down, in what units.
- **Done when:** each check with its command, and the frames to render for the look check. [A check that is
  not written down is judged by "looks done".]
- **Budget:** time, renders, any download and its size. When it runs out the agent stops and reports.
- **Branch and worktree.**
- **Report:** where it goes and the table it must contain.

Every brief also gives the session's paths, the commit trailer lines, and what else is running on the machine.
An agent that finds the order unclear, or in need of a decision it does not make, stops and asks instead of
improvising.

## A report

- The raw numbers as a table, and the exact lines of output a conclusion rests on.
- **Verified** and **Not verified**, kept apart. [A report that blurs them is read as all verified.]
- A report never claims a check that was not run, and says what was not done.
- The frames for the look check, by path, and anything that surprised.
- An agent writes its full detail to the file and returns at most about 1,500 words with the file's path.
  [Long reports fill the orchestrating session's context.]
- No user names, computer names or home-folder paths: write `<home>`. [The repository is public and its
  history keeps everything.]

## An order, from brief to merge

1. The orchestrator writes the order and adds it to `in_flight`.
2. The builder works on its own branch, and in its own worktree when other agents share the machine. It checks
   its own tests by breaking the code they cover, renders the frames, pushes its branch so CI runs, and writes
   its report.
3. The orchestrator reads the CI run on the branch's head commit, then the whole diff, and not only the
   builder's summary. [A summary names the large changes and leaves out small ones.]
4. The orchestrator does the look check.
5. A fix goes back to the same builder, resumed with its context. An order that fails twice the same way is
   rewritten or taken over by the orchestrator, not sent a third time unchanged.
6. The merge is local with a merge commit, then pushed. Then PROGRESS is updated and the worktree removed.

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

- **At most three builders at once,** and only on orders whose files do not overlap. It was two until
  2026-12-01, when the owner left the number to the orchestrator. Effects are separate files,
  so two effect orders can run side by side. Anything touching the renderer's core runs alone. [The vendor's
  own guidance (2026-01) puts work split across agents at 3 to 10 times the tokens of one agent doing the
  same task, and says code has fewer parts that can truly run side by side than research has.]
- **A goal** gets at most three rounds of change-and-confirm, then goes to the owner with what was tried.
  [A third failure means the idea is wrong, not the attempt.]
- **An empty queue means stop.** No session invents work to stay busy.
- **Usage:** read what is left of the plan before starting agents or any heavy run, and size the work to it.
  Never draw on usage credits. [They are the owner's money.] fitbash carries a usage meter in
  `.claude/mods/usage-meter/` that can be brought here if the owner wants it.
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
