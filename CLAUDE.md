# sensorium

A tool that renders ordinary images and video as replications: recreations of the visual effects reported under
hallucinogens, with selectable profiles for psychedelics, dissociatives and deliriants. Nothing is built yet.

## Start here

- `docs/PROGRESS.json`: where things stand, what is next, and the questions waiting on the owner. Read it
  first. Update it when an order, a decision or a dead end lands.
- `BRIEF.md`: the handoff from the planning conversation of 2026-12-01. The goal, prior art, feasibility, a
  proposed design and the open questions.
- `docs/PIPELINE.md`: how work is run, including unattended and multi-agent work. Read it before starting
  agents. It is adapted from the owner's source-VOIP-converter7 and fitbash repositories, and it says which
  files of theirs to read.
- `docs/work-orders/` and `docs/reports/`: one file per job and its report.

## Commands

None yet. Add them here with the first code, each with what it proves and how long it takes.

## Hard rules

Most rules give their reason in brackets, so a rule can be dropped once its reason no longer holds.

- **Check what is decided before building.** Only the goal, the three drug classes, the name, the way work is
  run and who does what are decided (`docs/PROGRESS.json`, `decisions_in_force`). The stack, the architecture
  and the first version's scope are open. Ask instead of assuming.
- **Do not claim accuracy the project cannot back.** Describe output as an approximation until a rating
  method exists. [Every source is a subjective report. There is nothing to measure against.]
- **No dosing or usage content.** Intensity is an abstract level, never a milligram figure. [The tool shows
  what an effect looks like. It is not a guide to taking anything.]
- **Flicker and strobe effects get a photosensitivity guard** (a warning, and a cap or an opt-in) before
  anyone watches their output. [They can trigger seizures.]
- **Effect names follow the Effect Index** (effectindex.com), so the code, the profiles and the documents
  share one vocabulary.
- **Profiles are data, not code.** A substance is a file over shared effect primitives. [A profile can then
  be tuned and reviewed without touching the renderer.]
- **Other artists' replications are never committed** without their permission and credit. They may be linked.
  [They are someone else's work, and a public repository distributes what it holds.]
- **Test inputs and committed frames are synthetic or freely licensed,** with the source and licence noted
  beside them, and show no people. [The repository is public and its history keeps everything.]
- **No personal details:** no names, emails, usernames (the repository's own address aside), computer names or
  home-folder paths. The person the project belongs to is "the owner". [The repository is public and its
  history keeps everything.]
- **No names or identifiers of the AI assistant models that build this project** in code, documents or commit
  messages, apart from the attribution trailer the session's instructions require on each commit.
- **`main` is merged locally and pushed,** never with GitHub's merge button or API. [GitHub signs such a merge
  with the owner's account email.]
- **Every fix comes with a test that fails without it.**

The four rules from "No personal details" down are carried over from the owner's other repositories and wait
for the owner's confirmation here (`docs/PROGRESS.json`, `open_questions`).

## Writing the documents

- Plain words. Say what a thing does to the picture. One statement a sentence.
- Every figure and every claim about an effect carries its standing where it first appears: described (in the
  Effect Index or a cited report), matched (a rater tuned it against their own experience), rated (blind
  ratings), guessed, or not built yet.
- Nothing that is not built is promised without "not built yet".
- No em-dash chains and no arrows in prose. Tables for facts with columns, lists for lists, sentences for the
  rest.
- Headings that say what the section is.

## How work is run

`docs/PIPELINE.md` has the process. In short:

- State lives in the repository.
- The main session runs on the strongest model. It plans, writes the work orders, reads every diff, looks at
  every render and merges. Builders on a smaller model write the code, one order each (`.claude/agents/`).
- The main session builds three things itself: the foundation (the renderer's skeleton, the profile format,
  the test rig and CI), the generative effects until their checks can be written down, and any change smaller
  than its order.
- Nothing that changes pixels merges before the main session has opened the rendered frames and compared them
  with the effect's written description.
- A worker on the owner's computer measures what needs the graphics card.
- No agent's opinion counts as evidence that a replication is plausible.
