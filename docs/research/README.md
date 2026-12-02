# Research

Reading done for the project, kept so that it is not lost. It is not a specification, and nothing here is
built because it is here.

## Neural models of psychedelic visuals (2026-12-01)

The owner asked whether methods like DeepDream look psychedelic because of how vision works, and asked for the
question to be followed further, across deliriants and dissociatives as well as psychedelics.

| File | What it holds |
|---|---|
| `neural-models/report.md` | The report that draws the six notes together: how far the DeepDream idea is supported, how the three classes differ, what is practical, ten ranked proposals and a recommended first step. Read this first. |
| `neural-models/notes/science_of_psychedelic_visuals.md` | Why psychedelic visuals look as they do: the recurring geometric forms, the models of the visual cortex that produce them, the receptor and imaging work, and the two accounts from predictive processing that pull in opposite directions. |
| `neural-models/notes/deliriant_and_dissociative_hallucinations.md` | What is seen under deliriants and dissociatives, why as far as is known, how both differ in kind from psychedelics, and which methods fit each. It ends in a table of effects with the standing of their evidence. |
| `neural-models/notes/deepdream_and_human_evidence.md` | How DeepDream works, its variants, the Hallucination Machine, and every study found that showed such pictures to people. |
| `neural-models/notes/other_neural_methods.md` | Other network methods: robust and brain-like networks, perturbed generative models, diffusion, cellular automata, and what replication artists are known to use. |
| `neural-models/notes/practical_engineering.md` | What can run where: browsers, speed, steadiness on video, repeatable pixels, and the licences of weights. |
| `neural-models/notes/from_scratch_methods.md` | Methods that need no trained network: cortical field models driven by a picture, filter banks, phase-based breathing, and six proposals. |

**Checked since (2026-12-02):** a second model opened the sources behind the report's unconfirmed figures
(`docs/exchange/007-check-the-research-figures.reply.md`). It checked 30 marked claims, and where it corrects the
report, the report now carries the correction, marked "corrected against the source, 2026-12-02". It opened the
papers in full where they are open and read the abstract where they are not.

| Result | Claims | Which |
|---|---|---|
| Confirmed as the report has them | 20 | Ermentrout and Cowan on stripes and hexagons, the mouse and macaque receptor findings, REBUS, the strong-priors account, ALBUS, Swanson's pilot, the 2026 LSD study (no change in surround suppression; 68 of 93 sessions analysed), Brizzi (50 people), the network and brain findings (Yamins, Bashivan, Olshausen and Field, Geirhos), visual snow (31 people, peer reviewed), and the abstract-only items whose abstracts say what the report says |
| Corrected | 3 | Pearson's speed measure (a timed blob, not matching; 33 to 34 degrees a second), the review of Kometer and Vollenweider (online 2016, in print 2018), the oneirogen paper's date (21 April 2026 for the version of record, 2025 for the preprint) |
| Confirmed in part | 3 | The blind-people claim (not in either Billock and Tsou abstract, found in Bressloff 2001), Roseman's ten subjects (whether the effect tracked ratings is not in the abstract), Greco 2025 (sample size and likeness not in the abstract) |
| Not openable | 4 | Siegel 1977, the StatPearls page, the Rhizome editorial, the Tartu thesis |

Its third part settles the two Sussex papers (seven items significant in 2017, the "eight" is a caption slip;
two scales for the 2024 realism means; swapped rows in the 2024 Table 1), and the report says so where it first
raised them. Its fourth part gives the map from the eye's field to the cortex and the pattern spacings from
Bressloff and others' papers, with their constants. They are in `geometry/README.md`, "The map from the eye to
the cortex, with its constants".

## Reading done by the second model (2026-12-02)

| File | What it holds |
|---|---|
| `tools-checked.md` | The outside tools and weights the report names, each opened at its source, with licences and what blocks use (reply 009). |
| `dream-family.md` | The family of methods DeepDream belongs to, and where its relatives sit on a scale from no picture prior to a strong one (reply 010). |
| `../references/more-references.md` | More references to find, by class of substance, with addresses (reply 013). |

The dreamed pictures and clips set beside the references (reply 017) are in `docs/REFERENCES.md`,
"Dreamed pictures beside the references".

How far to trust the notes:

- Six research agents wrote the notes in one sitting, and a seventh wrote the report from them. The notes were written each from some tens of searches and page reads. They are
  filed as received, apart from one mailing-list address that was taken out, and they are not in this
  project's plain style.
- Every finding carries its own mark for how it was checked: a page that was opened, a search engine's summary
  only, or recalled from memory with the link not opened. Many classic papers are in the last two groups.
  Check a figure against its paper before it goes into a profile, an order or anything public.
- Each note keeps apart what a source says, what the agent infers, and what it could not find. The proposals
  are the agents' own and nobody has tried them.
- No agent's opinion counts as evidence that a replication is plausible (`docs/PIPELINE.md`).
- The notes hold no amounts of any substance, by the project's rule.

## Eye movements under dissociatives (2026-12-02)

`eye-movements/figures-checked.md`: the research report's figures on eye movements under ketamine and
phencyclidine, each checked against its paper by a planning agent, with what was confirmed, what was corrected
and what could not be read. It found no published size or rate for the nystagmus of either drug in people, and
that ketamine's recorded nystagmus comes when the eyes look sideways. The order built from it is
`docs/work-orders/FX-12-nystagmus.md`.

## Geometry: two first tries (2026-12-02)

| File | What it holds |
|---|---|
| `geometry/README.md` | What the orchestrator tried, what each try shows and what is wrong with it. Read this first. |
| `geometry/mirrored_cells_try.py`, `geometry/mirrored-cells-try.jpg` | Cells that fold the picture's own texture round their centres. FX-14 was written from it. |
| `geometry/cortex_try.py`, `geometry/cortex-try.jpg` | Rings, spirals, webs and lattices drawn through the map from the eye's field to the visual cortex. Nothing is ordered from it yet. |
