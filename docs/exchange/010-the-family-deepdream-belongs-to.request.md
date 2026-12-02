# Request 010: the family of methods DeepDream belongs to, and what has been built on it since

**Asked:** 2026-12-02. **Media:** none. This one is reading the web. If you cannot open web pages, say so and
stop. Do it before requests 008 and 009 if they are still waiting.

**Why.** The owner asked whether DeepDream is one of a kind. The project's research
(`docs/research/neural-models/report.md` and `docs/research/neural-models/notes/other_neural_methods.md`:
read both first, and do not repeat them) found four lines of work that propose another network as a model of
hallucination, and listed candidates nobody has tried. It was written in one sitting from search summaries.
The question now is wider and wants sources read in full: every method that changes a real picture by
pushing it toward what a model responds to, or that lets a model's own expectations show through in a
picture, from 2009 to today.

1. **The family tree.** From the first activation-maximisation papers to now, each method that takes a real
   picture in and gives an altered picture out. For each: who and when (with the address you opened), what
   is optimised or sampled, what it does to a photograph in plain words, and how it differs from the 2015
   method. Include at least: activation maximisation and class visualisation; the 2015 method and its guided
   and class-targeted forms; methods with a learned picture prior (deep generator networks, "plug and play"
   networks); feature inversion; texture synthesis and style transfer by matching a network's statistics;
   CLIP-guided optimisation; classifier guidance and other guidance of diffusion models; image-to-image
   diffusion at low strength; dreaming in video models; and anything that amplifies a model's features
   inside a diffusion or transformer model's hidden layers ("activation steering" applied to pictures).
2. **A scale to place them on.** The one study with people's choices found that people recalling psychedelic
   experiences chose pictures made with no picture prior, and people with hallucinations from illness chose
   pictures made with a strong one. For each method in part 1 say where it sits between "no prior: textures,
   patterns and parts of things laid over the picture" and "strong prior: whole realistic things", and
   whether its strength can be turned smoothly between the two.
3. **Models of vision that hallucinate by design.** Any published model in which a network sees things that
   are not there as a result of a stated change (noise in its layers, stronger feedback, weaker input,
   loss of part of its input), where the output is a picture. For each: what was changed, what came out,
   whether code and weights are public, and whether anyone compared the output with reports from people.
   The research found four. Find the ones it missed, 2010 to 2026.
4. **What exists as running code today** for each entry of parts 1 and 3 that looks useful to a project that
   renders real video: the repository, its licence, the weights' licence, and whether anyone has run it on
   video with the result held steady from frame to frame.
5. **Your own view, marked as yours:** the three methods you would test first on the owner's graphics card
   for psychedelic redrawing of a scene, and the three for realistic things added to a scene, with the
   reason for each.

## The reply

`docs/exchange/010-the-family-deepdream-belongs-to.reply.md`, on the branch `exchange`. A table for part 1
with the scale of part 2 as a column, then parts 3 to 5. Mark each claim as read from the paper or page
itself, from its abstract only, or not found. Copy no more than a sentence from any source. Give no amounts
of any substance.
