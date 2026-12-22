# sensorium: project brief

Handoff from the planning conversation on 2026-12-01. No code exists yet. `docs/PROGRESS.json` holds the current
state and `docs/PIPELINE.md` says how work is run.

## 1. What the owner decided

- **Goal:** a tool that creates accurate hallucinogen replications from input
  images and/or videos.
- **Selectable substances:** ideally the user can specify different
  psychedelics, dissociatives and deliriants.
- **Name:** `sensorium`.
- **How work is run:** as in the owner's source-VOIP-converter7 and fitbash
  repositories. `docs/PIPELINE.md` adapts them.
- **Who does what:** the main session, on the strongest model, plans,
  orchestrates and reviews. Smaller models write the code.

Everything below this section is research or proposal from the planning
conversation. None of it is a decision yet.

## 2. Prior art

No unified tool was found that takes arbitrary footage and applies
per-substance profiles. The pieces that exist:

| Project | What it is | Why it matters here |
|---|---|---|
| [Effect Index](https://effectindex.com) and r/Replications (Josie Kins) | A taxonomy of subjective effects plus galleries of hand-made replications. About 52 named visual effects. | The spec sheet. Use its effect names and descriptions as the vocabulary and the reference imagery. Not a tool. |
| [QRI Tracer Replication Tool](https://qri.org/blog/psychophysics-toolkit) | A parametric tool for one effect (tracers), used to collect data from people matching it to their experience. | Closest in spirit. Shows the model: one effect, a few parameters, tuned by human matching. Its pilot data suggests trail character differs by substance. |
| [Hallucination Machine](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081) (Suzuki et al., Sussex, 2017) | Modified DeepDream applied per frame to panoramic video, viewed in VR. | Proof that footage-in, replication-out works. Questionnaire ratings resembled psilocybin visuals, but it did not reproduce time distortion. Also a precedent for validating with a standard altered-states questionnaire. |
| Commercial "trippy" AI video filters | Generative and stylization tools aimed at music visuals. | Built for looks, not phenomenology. Not competitors for the accuracy goal. |

Background reading: [Psychedelic replication (Wikipedia)](https://en.wikipedia.org/wiki/Psychedelic_replication),
[Nautilus on the Subjective Effect Index](https://nautil.us/what-hallucinogens-will-make-you-see-308247/).

### Looked for again on 2026-12-06

The owner asked whether anything like the project exists. The main session searched the web again (about twenty
searches, the closest finds read page by page). The verdict above stands: nothing found does the whole of it. The
search reads app stores, forums and pages not in English poorly, so this is what was found and not proof of absence.

| Found | What it is | How it differs from this project |
|---|---|---|
| [psychopharm_shader_lab](https://github.com/silentwinter127-cv2/psychopharm_shader_lab) | A small hobby repository, the closest in shape: a local program that takes a video, a picture or a camera, has 25 substance profiles, changes sound and saves the result. | It is driven by a model of amounts taken, which this project's rules forbid. No published page, and nobody has rated it. Its own description calls it art. |
| [Suzuki et al., 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10791985/) | Neural-network pictures of psychedelic, Parkinson's and Charles Bonnet hallucinations. 77 recent users of LSD, psilocybin or DMT chose the picture closest to what they had seen. The code is public. | Still pictures, no sound, no difference between substances. The best precedent found for a rating method. |
| The Hallucination Machine's successors ([2022](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8901713/), [2025](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12107671/)) | The same DeepDream look over panoramic video, used in studies of thinking and mood. | One look for every substance. |
| [Psyrreal](https://www.frontiersin.org/articles/10.3389/fpsyt.2023.1088896/full) (Kaup et al., 2023) | A world in a headset that takes on psychedelic effects through 19 levels, tried with 13 people. | A built world, not a visitor's footage. No substances. |
| [The EPFL visual snow simulator](https://visualsnowsim.epfl.ch/) | People who see visual snow set noise over scenes until it matches what they see. | Another condition. The same method as "matched" here. |
| A [StyleGAN model](https://doubleblindmag.com/ai-can-now-generate-dmt-visuals/) by the Effect Index's founder and others | Makes DMT-like pictures from nothing. | It does not change footage. |
| Filters for looks ([PsychVideo](https://github.com/keegan-a/PsychVideo), [PsyCam](https://github.com/yannmrl/psycam), [MirageLSD](https://decart.ai/mirage-lsd), phone apps) | Footage or a camera in, a trippy picture out. | None says it follows reports. |
| Games and headset worlds ([Psychedelia The Psychonaut](https://store.steampowered.com/app/1996450/Psychedelia_The_Psychonaut), which has its own effects for LSD, mushrooms and DMT) | Built worlds with drug looks. | Not a visitor's footage, and drawn for a game. |
| [Hearing-voices simulations](https://healthysimulation.com/hearing-voices-psychiatry-simulation) | Recorded voices played to people training in mental health. | The nearest precedent for the voices with no words. Not tied to a substance. |

Not found anywhere: a tool for deliriants or dissociatives, closed-eye pictures as a mode of their own, a loudness
guard or a flash count, or blind rating of replications made from footage. The research is ahead on one point: it has
ratings from people, and this project has none yet.

## 3. Feasibility by class

**Psychedelics: most tractable.** The low-level effects are composable image
operations: drifting (flow-field warps, "breathing", "melting"), tracers
(frame accumulation with decay), colour enhancement and shifting, symmetrical
texture repetition, and geometry overlays (form constants). Optical flow and
monocular depth estimation make warps and overlays respect the scene.
Higher-level effects, such as objects transforming or pattern recognition
running wild, need generative models (DeepDream-style feature amplification or
diffusion image-to-image).

**Dissociatives: technically easy, experientially thin.** Acuity suppression
(blur), double vision, frame-rate suppression, and size, depth and perspective
distortion are simple post-processing. Most of the dissociative experience is
not visual, so output will undersell it.

**Deliriants: hardest.** The hallmark is realistic, concrete hallucinations
(people, insects, objects) inserted into the scene and believed to be real.
That needs generative insertion that stays consistent across frames, on top of
cheap low-level effects such as acuity suppression and visual noise. The belief
itself cannot be rendered.

## 4. The core constraint: no ground truth

"Accurate" cannot be measured directly. All source material is subjective
report. Consequences:

- A substance profile is a **preset over shared effect primitives plus an
  intensity level**, not a simulation of pharmacology.
- Differences between similar substances (LSD versus psilocybin, for example)
  rest on aggregated anecdote. Expect them to be subtle, contested and
  dose-dependent.
- The defensible claim is "rated plausible by experienced people", reached
  through blind ratings or matching tasks in the style of the QRI tool. Plan
  for a validation path early, even a crude one.

## 5. Proposed design (not decided)

- **Effect library.** Each effect is an independent module with a small,
  documented parameter set, named after its Effect Index entry.
- **Profiles as data.** A substance is a config file listing effects, parameter
  ranges and how they scale with intensity. Tuning a profile never touches
  renderer code.
- **Two tiers of effect.**
  - Tier 1, classical: shaders and image ops, driven by optical flow and depth.
    Cheap, deterministic, potentially real-time.
  - Tier 2, generative: DeepDream or diffusion image-to-image and inpainting
    for high-level and deliriant effects. Offline, GPU-heavy, and temporal
    consistency is the main technical risk.
- **Suggested v1:** images and short clips in, file out, Tier 1 only, with one
  psychedelic profile and one dissociative profile across a few intensity
  levels. Deliriants and Tier 2 come after the pipeline and profile format are
  proven.

### First-pass effect list (unverified, check against Effect Index)

| Class | Candidate effects |
|---|---|
| Psychedelic | drifting, tracers, after-images, colour enhancement, colour shifting, symmetrical texture repetition, geometry, diffraction, pattern recognition enhancement, transformations |
| Dissociative | acuity suppression, double vision, frame-rate suppression, perspective and scaling distortions, visual disconnection |
| Deliriant | acuity suppression, visual noise or static, external hallucinations (autonomous entities, shadow people, insects, objects), object and peripheral misreadings |

## 6. Open questions for the owner

1. **Stack.** Python with PyTorch and OpenCV for an offline pipeline, GLSL or
   WebGL shaders for real-time and a browser demo, or both?
2. **Form factor.** CLI, desktop app or web page? Is real-time preview a
   requirement or a nice-to-have?
3. **Hardware target.** Local GPU only, or cloud allowed for Tier 2? Confirm
   the card and its memory before picking models. A cloud session has no
   graphics card, so local Tier 2 work needs a worker session on the owner's
   computer (`docs/PIPELINE.md`).
4. **Which substances first?** Pick two or three named profiles for v1.
5. **Intensity model.** Abstract levels (Effect Index style) are proposed
   instead of milligram doses. Agree?
6. **Validation.** Self-rating, ratings from the r/Replications community, or
   deferred entirely for now?
7. **Licence and visibility** of the repo, and how reference replications from
   other artists may be used (credit and permission).
8. **Audio.** Out of scope for now, but the name leaves room for it.

## 7. Risks

- **Temporal flicker** in any per-frame generative effect.
- **Sliding into aesthetics.** Without a reference and a rating loop, tuning
  drifts toward what looks cool.
- **Photosensitivity.** Strobe and flicker effects can trigger seizures. Guard
  them before anyone watches the output.
- **Scope.** Three drug classes times many substances times two tiers is large.
  The profile-as-data design is what keeps it manageable.
