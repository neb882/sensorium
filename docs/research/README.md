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

**Checked since (2026-12-02):** a second model opened the sources behind the report's unconfirmed figures and
lists each as confirmed, corrected or not openable, with the corrected figure: `docs/exchange/007-check-the-research-figures.reply.md`.
Where it corrects the report, it holds. Its fourth part gives the map from the eye's field to the cortex and
the pattern spacings from Bressloff and others' papers, with their constants, for `docs/research/geometry/`.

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
