# Learned-model methods other than classic DeepDream for hallucination-like imagery (state of knowledge, 1 December 2026)

Reading guide. Every method below carries one of three labels:

- **[PROPOSED]**: someone has published it as a model of drug-induced or clinical hallucination.
- **[ARTISTS]**: artists use it for psychedelic-looking pictures or video.
- **[SUGGESTION]**: a candidate in this researcher's own judgement only. Nobody was found proposing or testing it for this purpose.

No source in these notes shows that any method is accurate. The human evidence that exists is listed per family and gathered in the last section. Substance amounts are left out on purpose, including where a paper states them. Classic DeepDream and the Hallucination Machine are another researcher's subject and appear here only for comparison.

## 1. Feature visualisation beyond DeepDream (Distill, Lucid, parameterisations)

### Takeaway
The Distill work (2017 to 2018) keeps the DeepDream idea of climbing a network's gradient but changes what is optimised (one neuron, one channel, a direction) and what the image is made of (Fourier coefficients with decorrelated colour, a small coordinate network, an image with transparency). The result is smoother, less noisy and more controllable imagery than classic DeepDream. Nobody was found proposing these variants as a hallucination model or testing them on people, and the Distill articles do not apply them to real photographs. [SUGGESTION] for this project.

### Cited Findings
- "Feature Visualization" (Olah, Mordvintsev, Schubert; Distill, 7 November 2017) works on GoogLeNet trained on ImageNet. It separates four objectives: one neuron, one channel, a whole layer (this is the DeepDream objective, which looks for whatever the layer finds "interesting"), and class logits. — [Distill 2017](https://distill.pub/2017/feature-visualization/)
- The same article names high-frequency noise as the main problem of unregularised optimisation. It groups the fixes into three families: frequency penalties (total variation, blur, bilateral filter), transformation robustness (jitter, rotate, scale the image at every step), and learned priors (a GAN or VAE keeps the image natural, at the cost of mixing what the prior drew with what the network wanted). — [Distill 2017](https://distill.pub/2017/feature-visualization/)
- Optimising in a decorrelated Fourier basis with decorrelated colours changes the direction of descent. The authors report that pictures form faster and carry less high-frequency noise. They say they do not know whether this only speeds descent or also reaches different end points. — [Distill 2017](https://distill.pub/2017/feature-visualization/)
- A diversity term (pairwise cosine similarity of Gram matrices, pushed apart) makes one feature show several facets in one batch. — [Distill 2017](https://distill.pub/2017/feature-visualization/)
- "Differentiable Image Parameterizations" (Mordvintsev, Pezzotti, Schubert, Olah; Distill, 25 July 2018) treats the picture as the output of any differentiable mapping. A shared low-resolution component across frames keeps landmarks such as eyes in the same place from frame to frame, so an animation shows a change of content and not a jump of layout. — [Distill 2018](https://distill.pub/2018/differentiable-parameterizations/)
- In the same article, a CPPN (a small network from pixel coordinates to colour, trained by backpropagating a feature objective) gives resolution-free, smooth, globally coupled patterns that the authors liken loosely to light paintings. Deeper CPPNs give finer detail, and interpolating weights morphs one pattern into another. — [Distill 2018](https://distill.pub/2018/differentiable-parameterizations/)
- An alpha channel, optimised over random backgrounds with a term that rewards transparency, leaves only the parts of the picture that the neuron cares about. Plain pixel optimisation instead fills the frame with repeated copies of the preferred pattern. — [Distill 2018](https://distill.pub/2018/differentiable-parameterizations/)
- The decorrelated Fourier parameterisation also makes style transfer work on networks other than VGG. The article describes texture optimisation through renders of a 3D mesh. It does not describe applying any of this to real photographs. — [Distill 2018](https://distill.pub/2018/differentiable-parameterizations/)
- Both articles point to the open-source `tensorflow/lucid` library. Article text is CC BY 4.0. Neither article states the code licence on the page. — [Distill 2017](https://distill.pub/2017/feature-visualization/); [Distill 2018](https://distill.pub/2018/differentiable-parameterizations/)
- A neural cellular automaton can itself serve as the image parameterisation for an Inception feature objective. It grows eye-like shapes, round "solitons" and thread-like structures that keep moving. — [Distill, Self-Organising Textures, 2021](https://distill.pub/selforg/2021/textures)
- For vision transformers, Ghiasi et al. (arXiv, December 2022) report that feature visualisation works when adapted, but gives uninterpretable or adversarial-looking results on low-dimensional parts such as keys, queries and values. — [Ghiasi et al. 2022](https://ar5iv.arxiv.org/html/2212.06727)

### Inferences
- [SUGGESTION] For a real frame, the useful Distill ideas are the channel objective (one chosen texture instead of "everything the layer likes", so fewer animal faces), transformation robustness, and a decorrelated parameterisation of the change added to the frame. The shared-parameter trick is a ready-made answer to frame-to-frame flicker: one slowly changing low-resolution component across neighbouring frames.
- [SUGGESTION] A CPPN gives smooth, flowing, resolution-free colour fields, which is closer to low-level "colour shifting" and "drifting" entries in the Effect Index than to object-like imagery. This is a judgement about the look, not a finding.
- Cost. All of these are per-image optimisation loops of tens to thousands of gradient steps through a classifier, the same order as DeepDream. That means seconds to minutes a frame on a graphics card and not real time. No timing figure with stated hardware was found in the Distill articles.
- From memory and not fetched in this session: Lucid and its PyTorch port Lucent (<https://github.com/greentfrapp/lucent>) are Apache-2.0, and InceptionV1 is about 7 million parameters. Check before relying on either.

### Gaps
- No study with human participants was found for any Lucid-style visualisation as a hallucination stimulus. Plain statement: none found.
- No published per-frame timing with stated hardware was found.
- Code licences for Lucid and Lucent were not verified in this session.

## 2. Adversarially robust and "perceptually aligned" networks

### Takeaway
Classifiers trained to resist adversarial perturbations give gradients that draw recognisable, coherent structure with no regulariser at all, and can add a chosen feature (stripes, for example) to a real photograph while keeping its content. Human experiments show that images changed by robust networks do shift what people see, where changes made by standard networks do not. Nobody was found using robust networks as a hallucination model. [SUGGESTION], and the most direct "cleaner DeepDream" candidate found.

### Cited Findings
- Engstrom, Ilyas, Santurkar, Tsipras, Tran and Mądry (arXiv June 2019, revised September 2019) train ResNet-50 with L2 adversarial training (projected gradient descent, bound 3.0 on images in the 0 to 1 range, 7 steps) on Restricted ImageNet (9 superclasses), with full ImageNet in the appendix. — [Engstrom et al. 2019](https://ar5iv.labs.arxiv.org/html/1906.00945)
- Maximising one coordinate of the robust network's representation by plain gradient ascent, with no regulariser, prior or post-processing, gives recognisable features from noise or from a real image. The same procedure on a standard network gives results that mostly resemble the starting point. — [Engstrom et al. 2019](https://ar5iv.labs.arxiv.org/html/1906.00945)
- Starting from a real image, the feature is introduced gradually (stripes, red limbs). The authors stop early so that the original content is kept. — [Engstrom et al. 2019](https://ar5iv.labs.arxiv.org/html/1906.00945)
- Robust representations can be inverted: an image started from noise or from another photo and optimised to match a target's representation ends up looking like the target. Interpolating in representation space and inverting gives plausible in-between images without the "ghosting" of a pixel blend. — [Engstrom et al. 2019](https://ar5iv.labs.arxiv.org/html/1906.00945)
- The accuracy cost on Restricted ImageNet: 92.39% clean for the robust model against 98.01% for the standard one. The paper has no formal human study. Its judgements of meaningfulness are the authors' own. — [Engstrom et al. 2019](https://ar5iv.labs.arxiv.org/html/1906.00945)
- Santurkar et al. (NeurIPS 2019) do generation, image-to-image translation, sketch-to-image and feature manipulation with one robust classifier and gradient ascent on class scores. — [Santurkar et al. 2019](https://arxiv.org/abs/1906.09453)
- Weights. The `robustness` library (MadryLab) covers training, representation inversion and feature visualisation. Robust ImageNet checkpoints (ResNet-18 and ResNet-50 families, L2 and L-infinity) are hosted on Hugging Face as `madrylab/robust-imagenet-models`, listed under the MIT licence. — [robustness docs](https://robustness.readthedocs.io/); [Hugging Face](https://huggingface.co/madrylab/robust-imagenet-models/commits/main)
- The library's checkpoints were saved with specific older PyTorch and Dill versions, so loading may need care. — [robustness fork README](https://github.com/himjl/robustness)
- Robustness costs accuracy on full ImageNet: one paper reports 61.26% top-1 for a robust ResNet-50 at the smaller L-infinity bound and 46.33% at the larger. — [arXiv 2309.12821](https://arxiv.org/pdf/2309.12821)
- Human evidence 1. Gaziv, Lee and DiCarlo (arXiv August 2023; NeurIPS 2023 under the title "Strong and Precise Modulation of Human Percepts via Robustified ANNs") show that small-norm perturbations from standard networks leave human category judgements stable, while small-norm perturbations found with robustified networks strongly disrupt them and can steer people toward a chosen category. Code and data are public. — [arXiv 2308.06887](https://arxiv.org/abs/2308.06887); [code](https://github.com/ggaziv/Wormholes)
- Human evidence 2. Feather, Leclerc, Mądry and McDermott (Nature Neuroscience, October 2023) generate "model metamers" (stimuli matched to a natural image inside a network). People nearly always fail to recognise metamers from late stages of standard networks. Targeted model changes made metamers more recognisable to people without closing the gap. — [Feather et al. 2023](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10620097/)

### Inferences
- [SUGGESTION] "Dreaming" with a robust ResNet-50 on a real frame should give larger, smoother, object-shaped changes that a person can read, with fewer fine-grained textures and no need for the jitter, octave and blur tricks of DeepDream. Engstrom et al. show the ingredients (unregularised feature ascent on real images). No source was found that runs the classic layer-wide DeepDream objective on a robust network and compares it, so "less dog-ridden" is untested. A robust network trained on ImageNet still has ImageNet's many dog classes.
- The two human studies measure category judgements and recognisability. They show that robust-network gradients line up with human vision. They say nothing about resemblance to drug effects.
- Cost. One ResNet-50 (about 25 million parameters and about 100 MB as a file; from memory, not fetched). It is still a per-frame optimisation of tens to hundreds of steps, so it needs a graphics card for video and is not real time. No seconds-per-frame figure with stated hardware was found.

### Gaps
- No paper or post was found that proposes robust-network dreaming as a hallucination model, and none with ratings against drug reports. Plain statement: none found.
- The works on "perceptually aligned gradients" by Kaur et al. (2019) and Ganz et al. (2023) are known to this researcher from memory only. A search did not return them and they are not verified here.
- From memory, the changes that helped in Feather et al. included adversarial training. The search summary did not confirm that detail.
- The MIT licence is what the Hugging Face listing shows. The repository's own licence file was not opened.

## 3. Brain-like vision models (CORnet, VOneNet, recurrence, predictive coding)

### Takeaway
No one was found who has "dreamed" with CORnet, VOneNet or a Brain-Score leader, or who has perturbed one to make hallucination pictures. Predictive coding networks have been used to reproduce visual illusions (illusory contours, illusory motion), which is the nearest thing, and one of those results did not hold up across retrained networks. [SUGGESTION] only.

### Cited Findings
- VOneNet (Dapello et al., NeurIPS 2020) puts a fixed-weight front end that simulates primate V1 (the VOneBlock) before a standard network. The authors report that the more V1-like the front end, the more robust the network is to adversarial perturbation. One variant, VOneCORnet-S, uses the recurrent CORnet-S as its back end. Code and weights are public under GPL v3. — [VOneNet paper](https://proceedings.neurips.cc/paper/2020/file/98b17f068d5d9b7668e19fb8ae470841-Paper.pdf); [repository mirror](https://github.qingwei-s.workers.dev/dicarlolab/vonenet)
- CORnet (Kubilius et al., 2018) is a small family of networks for visual neuroscience, GPL 3 or later, with weights fetched automatically through the PyTorch model zoo. — [CORnet repository](https://www.github.com/dicarlolab/CORnet)
- Pang, Biggs O'May, Choksi and VanRullen (arXiv February 2021) add predictive coding feedback to a feedforward network. With feedback, more Kanizsa-style illusory contours are classified as real squares, and the illusory edge shows up in the brightness profile of the network's reconstructed image. The same holds in a deeper VGG. The authors caution that this does not prove the network "sees" the contour. — [Pang et al. 2021](https://arxiv.org/abs/2102.01955)
- Watanabe et al. (Frontiers in Psychology, 2018) trained PredNet (a video-prediction network built on predictive coding) on natural video and found that its predicted frames contain motion for the Rotating Snakes pattern and none for control patterns. — [Watanabe et al. 2018](https://www.frontiersin.org/articles/10.3389/fpsyg.2018.00345/full)
- Kirubeswaran and Storrs (arXiv January 2023, Vision Research) repeated this. The illusion appeared in only some networks trained from different starting weights, and never for greyscale versions that people do see moving. They conclude that predictive coding does not reliably give human-like illusory motion. — [Kirubeswaran and Storrs 2023](https://arxiv.org/pdf/2301.07455)
- A sparse deep predictive coding model reproduces contour integration through feedback (PLOS Computational Biology, 2021). — [Boutin et al.](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7864399/)
- Zhao, Walker, Wang and Lu (arXiv, November 2026) generate "preferred images" for brain regions (from fMRI) and for network units by editing latent codes under an activation-based prior, without per-image optimisation. It is a tool for finding what drives a region, not a hallucination model. — [arXiv 2611.03597](https://arxiv.org/pdf/2611.03597)
- Suzuki (Frontiers in Psychology, 20 May 2026, a hypothesis paper) proposes a three-part scheme of classifier, generator and discriminator, with the discriminator as a "reality monitor", and maps psychedelic, neurodegenerative and schizophrenia-type hallucinations to different settings. It reports no new experiment and proposes one. — [Suzuki 2026](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2026.1819038/full)

### Inferences
- [SUGGESTION] A fixed Gabor front end is cheap and runs anywhere. Dreaming against VOneBlock channels would amplify oriented edges and gratings at chosen scales. That sits nearer to low-level geometry than to objects. Nobody was found doing it.
- [SUGGESTION] Networks with feedback offer an obvious knob that feedforward classifiers lack: the gain of the top-down path. The papers in section 4 turn exactly this knob, in generative models.
- The illusion results are about fixed, well-known illusions in still or simple moving patterns. They are not evidence about drug effects.
- Cost. CORnet-S and VOneResNet-50 are ResNet-scale, so the cost of dreaming is as in section 2. GPL v3 is a strong copyleft licence and would matter if code or weights were shipped. The project's licence is an open question in its own records.

### Gaps
- Searches for dreaming, feature visualisation or hallucination with CORnet, VOneNet or Brain-Score leaders returned nothing. Plain statement: none found, with the caution that absence from a handful of searches is weak evidence.
- No human-participant evidence for any brain-like network as a hallucination generator. None found.
- Lotter et al.'s own PredNet papers and Rao-Ballard style networks after 2021 were not reviewed in this session.

## 4. Perturbed-network models of hallucination

### Takeaway
Four lines of published work propose a perturbed generative network as a model of hallucination: a deep Boltzmann machine with homeostasis (Charles Bonnet syndrome, 2010 to 2013), noise and style changes in two image generators (DMT, 2020), a classifier coupled to a generator (three aetiologies, 2023 to 2024), and a Wake-Sleep network whose top-down path is turned up (classical psychedelics, 2024 to 2026). Only the coupled classifier-generator work has data from people. No paper was found that implements REBUS in an image network.

### Cited Findings
**Reichert, Seriès and Storkey. Charles Bonnet syndrome. [PROPOSED]**
- First shown at NIPS 2010, full version in PLOS Computational Biology (2013). A deep Boltzmann machine learns a generative model of simple images. Homeostatic mechanisms hold each unit's activity near its usual level. When input is removed or degraded, homeostasis overcompensates and the network produces internally generated images. — [Reichert et al. 2013](https://pmc.ncbi.nlm.nih.gov/articles/PMC3715531); [NIPS 2010 version](https://homepages.inf.ed.ac.uk/pseries/pdfs/ReichertSeriesStorkeyNIPS.pdf)
- The work also suggests that acetylcholine may set the balance of feedforward and feedback processing. The authors call it the first concrete computational model of the syndrome. It has no human participants. — [Reichert et al. 2013](https://pmc.ncbi.nlm.nih.gov/articles/PMC3715531); confirmed as computational only by [Suzuki 2026](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2026.1819038/full)

**Schartner and Timmermann. DMT. [PROPOSED], as illustration**
- Published 12 December 2020 in Neuroscience of Consciousness. Two networks are used: NVIDIA StyleGAN (a face generator) and fast neural style transfer (Johnson et al. 2016). — [Schartner and Timmermann 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7734438)
- StyleGAN perturbation: the noise that StyleGAN adds before each convolution is changed. With noise removed, the face turns smoother and "painterly", which the authors link to reports of a cleaned-up look. With noise at ten times the default in all but the last four layers, the face changes style and loses realism. With noise at forty times the default in the first five layers, the network barely settles on a face. — [Schartner and Timmermann 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7734438)
- Style transfer: the weight on style against content stands for the weight of prior against sensory input. At the extreme setting the content image is almost fully overwritten. The style image was an abstract painting. — [Schartner and Timmermann 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7734438)
- Inputs were synthetic (a StyleGAN face), not real photographs. No participants rated the output. Comparisons with DMT are qualitative, against earlier reports, questionnaires and visionary art. The authors call their readings speculative and note that the style-transfer model could depict almost any report, so it is unconstrained. They suggest future work in which participants pick the best-matching outputs. — [Schartner and Timmermann 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7734438)

**Suzuki, Seth and Schwartzman. Three aetiologies. [PROPOSED], with human data**
- Preprint February 2023, published in Frontiers in Human Neuroscience (2024). An ImageNet classifier (CaffeNet, an AlexNet variant) is coupled to a deep generator network (Dosovitskiy and Brox). Three settings are varied: veridicality (optimise through the generator's natural-image prior, or directly on pixels with no prior), spontaneity (targets fixed in advance regardless of input, or the DeepDream rule of boosting whatever the input already activates), and complexity (a low layer, conv4, or the top layer, fc8). — [Suzuki et al. 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10791985)
- Settings by cause. Neurodegenerative (Parkinson's disease, Lewy body dementia): generator prior on, fixed targets, top layer, giving realistic objects that are not driven by the scene. Charles Bonnet: the same with the centre of the input blurred, and conv4 for the simple form (colours and textures). Psychedelic: no generator prior, DeepDream rule, giving input-driven, low-realism changes at the top layer and geometric, kaleidoscope-like patterns at conv4. — [Suzuki et al. 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10791985)
- The psychedelic setting is, in effect, classic DeepDream on pixels. What is new is the contrast with the generator-constrained settings and the test on people. Outputs are stills saved at 10, 50, 100 and 1,000 iterations. — [Suzuki et al. 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10791985)
- Human study 1: interviews with 22 patients (9 Parkinson's, 3 Lewy body, 10 Charles Bonnet). They chose only generator-prior images as matching their hallucinations. — [Suzuki et al. 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10791985)
- Human study 2: an online survey of people with past psychedelic experience, 77 analysed of 81 recruited (psilocybin, LSD and DMT groups). The planned sample of 200 was not reached, so the authors treat the analysis as exploratory. Participants chose the no-prior images over the generator-prior images for both complex and simple hallucinations (both tests reported at p below 0.01 with very large effect sizes). Preference for images with more iterations rose weakly with the reported strength of the experience (r about 0.3). Reports are retrospective. — [Suzuki et al. 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10791985)
- Code is public. — [ModellingHallucinations repository](https://github.com/ksk-S/ModellingHallucinations/blob/main/README.md)

**Bredenberg, Normandin, Richards and Lajoie. The "oneirogen hypothesis". [PROPOSED]**
- Preprint September 2024, published in eLife on 21 April 2026, CC BY 4.0. The claim is that classical psychedelics push cortex toward a dream-like state in which top-down input counts for more than in waking. — [Bredenberg et al. 2026](https://pmc.ncbi.nlm.nih.gov/articles/PMC13099140/)
- Model: small multilayer networks trained with the Wake-Sleep algorithm on MNIST and CIFAR-10. Each unit has a basal part (bottom-up input) and an apical part (top-down input). One number, alpha, from 0 to 1, mixes the two: 0 is waking (driven by the picture) and 1 is sleep (driven by the network's own generation). — [Bredenberg et al. 2026](https://pmc.ncbi.nlm.nih.gov/articles/PMC13099140/)
- What comes out as alpha rises. On MNIST, strokes that are not in the digit are added, then the image leaves the input while staying stroke-like. On CIFAR-10 the small model cannot make natural images and gives "ripple" and breathing-like patterns, which the authors compare with reports at low strength. With a black input (eyes closed) the networks still generate patterns. — [Bredenberg et al. 2026](https://pmc.ncbi.nlm.nih.gov/articles/PMC13099140/)
- The same mixing was applied to a pretrained hierarchical VAE (VDVAE). Trained on Tiny ImageNet it gave textures and geometric shapes. Trained on faces (FFHQ-256) it gave more and more bizarre facial features. — [Bredenberg et al. 2026](https://pmc.ncbi.nlm.nih.gov/articles/PMC13099140/)
- Controls. Raising the variance of unit noise instead of alpha gave pictures like added white noise, not structured content. An untrained network also gave noise. — [Bredenberg et al. 2026](https://pmc.ncbi.nlm.nih.gov/articles/PMC13099140/)
- Relation to REBUS. The authors say REBUS (relaxed top-down priors) predicts more bottom-up flow, which is the opposite of what their model does, and that imaging evidence is mixed. The paper has no new human data. It lists five predictions for animal experiments, and the authors ask that it not be reported as fact. Code is public. — [Bredenberg et al. 2026](https://pmc.ncbi.nlm.nih.gov/articles/PMC13099140/); [code](https://github.com/colinbredenberg/oneirogen-hypothesis); [VDVAE code](https://github.com/colinbredenberg/vdvae)

**REBUS and related theory**
- A search for REBUS implemented in an image network found only theory and animal work: the "ALBUS" extension (Neuroscience of Consciousness, 2025), "synthetic surprise" (2024), which argues that top-down predictions break into many over-detailed ones, and a 2025 mouse preprint on relaxed priors. None generates images. — [ALBUS 2025](https://academic.oup.com/nc/article/2025/1/niae038/8011394); [Synthetic surprise 2024](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10839673/); [bioRxiv 2025](https://www.biorxiv.org/content/10.1101/2025.09.18.677110.full.pdf)

### Inferences
- The published models disagree on direction. Schartner and Timmermann and Bredenberg et al. turn internal generation up. REBUS turns top-down constraint down. Suzuki et al. get the psychedelic look by removing the generator prior. A renderer that exposes "prior weight" as one slider would be taking a side, so any such control should be described by what it does to the picture and not by a theory.
- For this project's purpose (real frames in, changed frames out), three of the four are not directly usable. The Boltzmann machine and the Wake-Sleep networks work on tiny images. The StyleGAN experiment has no real input.
- [SUGGESTION] The VDVAE variant of Bredenberg et al. is the closest to something that takes a real picture: encode the frame, then mix the posterior (what the picture says) with the prior (what the network would generate) at each level by alpha. That makes alpha an intensity knob that is 0 at "input unchanged" by construction, which matches the project's rule for intensity 0. The published VDVAE models are small-image or face-only, so pictures of general scenes would need a different pretrained hierarchical VAE. Untested.
- [SUGGESTION] The noise control in Bredenberg et al. is a useful warning: per-unit noise in a hidden layer tends to give plain noise in the picture. The structured results came from changing which pathway drives the units.
- Cost. Suzuki et al.: AlexNet-scale classifier plus a generator, up to 1,000 optimisation steps a still, so not real time. Bredenberg et al.: toy networks run instantly, and VDVAE is a large model that needs a graphics card. No timings with stated hardware were found.

### Gaps
- The eLife assessment wording for Bredenberg et al. (how strong eLife's editors judged the evidence) was not retrieved. The eLife page failed to load.
- Only the first half of the Suzuki et al. 2024 page was read by the fetch tool. The authors' own limitations section was not seen. One table appears to swap the "simple" and "complex" labels for the psychedelic rows relative to the text, so check the paper before quoting which is which.
- No 2021 to 2026 paper was found that perturbs a diffusion model's hidden layers as a hallucination model. None found.
- Deperrois et al. (eLife 2022, "perturbed and adversarial dreaming") is a GAN-like model of dreaming known from memory and not checked in this session.

## 5. Generative models applied to footage (style transfer, GANs, diffusion, video)

### Takeaway
This is where most psychedelic-looking video is actually made, and where the evidence for hallucination is thinnest. Style transfer is the only member a paper has put forward as a hallucination illustration. Replication artists who have spoken say they use ordinary video editing for eyes-open effects, 3D software for high-level geometry and, more recently, generative AI for high-level states. No named diffusion pipeline was confirmed for any replication artist.

### Cited Findings
**Style transfer and texture synthesis**
- [PROPOSED, as illustration] Schartner and Timmermann (2020) use fast style transfer with a very high style weight as their picture of prior overwhelming input. See section 4. — [Schartner and Timmermann 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7734438)
- Johnson, Alahi and Fei-Fei (2016) train a feedforward network for one style. It gives results like the optimisation method of Gatys et al. about three orders of magnitude faster, in one pass, and shipped with a live webcam demo. — [Johnson et al. 2016](https://arxiv.org/abs/1603.08155); [project page](https://cs.stanford.edu/people/jcjohns/eccv16)
- A 2023-era EPFL course report on video stylisation describes the state of the field this way: per-frame style transfer flickers, optimisation with an optical-flow consistency loss removes flicker but can take minutes a frame, and feedforward video methods reached about 16 frames a second on a graphics card. — [VSNCA report](https://ahmad-jarrar.github.io/data/VSNCA_report.pdf)

**GANs**
- [ARTISTS] Josie Kins (founder of r/Replications in 2015 and of the Subjective Effect Index) and collaborators built a StyleGAN v2 model in 2022. By the DoubleBlind report, the team did not set out to make DMT-style faces. The model began producing them, in roughly one output in thirty. The team was then moving to StyleGAN v3. — [DoubleBlind 2022](https://doubleblindmag.com/ai-can-now-generate-dmt-visuals/); [Wikipedia, Psychedelic replication](https://en.wikipedia.org/wiki/Psychedelic_replication)
- [PROPOSED] StyleGAN with changed noise is the DMT illustration of section 4. It generates faces from nothing and does not process footage. — [Schartner and Timmermann 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7734438)

**Diffusion on single images and on video**
- [ARTISTS, general AI-art use] Deforum (a Stable Diffusion animation tool) makes each frame from the previous one. A "strength" setting controls how much the previous frame carries over. Its hybrid video mode takes optical flow from a real video and uses it to warp the generated frames. Guides advise starting the flow factor low because full-strength warping tears frames on fast motion. — [Deforum wiki](https://github.com/deforum-art/deforum-for-automatic1111-webui/wiki/Animation-Settings); [RunDiffusion guide](https://learn.rundiffusion.com/step-by-step-guide-audioreactive-deforum-video-using-hybrid-motion-in-automatic1111); [ComfyUI node notes](https://comfy.icu/node/DeforumHybridScheduleNode)
- StreamDiffusion (arXiv December 2023, ICCV 2025) reports up to 91 frames a second on one RTX 4090 for image generation. Applied frame by frame to video it flickers visibly, by the account of the StreamV2V authors. — [StreamDiffusion](https://arxiv.org/html/2312.12491v2); [StreamV2V](https://arxiv.org/html/2405.15757v3)
- StreamV2V (arXiv May 2024) keeps a bank of features from past frames and reports 20 frames a second at 512 by 512 on one A100. Live2Diff (July 2024) reports 16 frames a second at 512 by 512 on an RTX 4090. — [StreamV2V](https://arxiv.org/html/2405.15757v3); [Live2Diff](https://www.arxiv.org/pdf/2407.08701)
- Offline video editing methods trade speed for consistency. TokenFlow (July 2023) keeps the source video's frame-to-frame feature correspondences inside the diffusion model. Rerender-A-Video uses optical flow, which the TokenFlow authors say breaks down over long ranges. Runway's Gen-1 adds temporal layers to an image model. A TMLR survey (2025) lists motion consistency and compute as open problems. — [TokenFlow](https://arxiv.org/pdf/2307.10373); [video editing survey 2024](https://arxiv.org/html/2407.07111v1); [video diffusion survey 2025](https://arxiv.org/html/2504.16081v2)
- [ARTISTS] VQGAN-CLIP (Crowson et al., ECCV 2022) steers a VQGAN with CLIP and a text prompt. Editing differs from generation only in starting from an existing image. — [VQGAN-CLIP](https://arxiv.org/abs/2204.08583)

**What replication artists say they use**
- Kins, in an interview dated 1 March 2026, names three approaches without naming software: standard video editing for eyes-open effects, 3D modelling and animation for high-level geometry, and generative AI, which she says she uses more and more for high-level states. She calls Symmetric Vision and Loka Vision people who have made careers of replications and does not describe their methods. — [Tricycle Day 2026](https://www.tricycleday.com/p/josie-kins)
- In the same interview she describes a planned project with DMTx in which trip reports would be fed to a system that generates videos of the experience, with the aim of building statistical data. It is a plan, not a result. — [Tricycle Day 2026](https://www.tricycleday.com/p/josie-kins)
- Symmetric Vision is a graphic designer who makes visualisations for PsychonautWiki (VICE Netherlands, 2018). Sara Phinn Huntley used AI tools to draw DMT entities (VICE, Futurism, 2023). Kins has a playlist of replication tutorials. — [Wikipedia, Psychedelic replication](https://en.wikipedia.org/wiki/Psychedelic_replication); [tutorial playlist](https://www.youtube.com/playlist?list=PLSKjM-JDM9Mcwqoz6wl0vO_B_SFvTaVtK)
- Psyrreal, the VR replication used in a 2023 feasibility study, was built by hand in Unreal Engine 4.27 with no neural network. It replicates colour enhancement, afterimages and trails, drifting, morphing and breathing, and closed-eye geometry. — [Kaup et al. 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10022432)
- Evidence from people for Psyrreal: seven people with long experience of LSD and psilocybin rated it, and five judged at least one scene visually very similar to psychedelic experience. The main study (13 adults with depressive symptoms, open label, no control arm) was about mood, not likeness. — [Kaup et al. 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10022432)

### Inferences
- What these methods do to a real frame, in plain terms (background from memory, not fetched: SDEdit, arXiv 2108.01073; ControlNet, arXiv 2302.05543; IP-Adapter, arXiv 2308.06721). Diffusion image-to-image adds noise to the frame and has the model clean it up again. A little noise changes texture and fine detail. A lot replaces objects with whatever the prompt or the model's habits suggest. ControlNet holds edges or depth fixed while the surface is redrawn. IP-Adapter pulls the result toward a reference picture's look. The "strength" setting is therefore an intensity control with the right behaviour at zero (input back unchanged).
- [SUGGESTION] Low-strength image-to-image with structure held fixed is the nearest diffusion analogue of "the scene stays, its surfaces change". No source was found testing it against drug reports.
- Diffusion output takes its look from a prompt and from training data that includes a great deal of psychedelic art. A render made this way shows what artists have drawn, not what a network's perception does when perturbed. That is a weaker footing than sections 2 to 4, and the project's rule against claiming accuracy applies in full.
- Repeatability. Diffusion and GAN output varies across graphics cards and library versions, which would clash with the project's rule that the same inputs give the same pixels. This is an inference from how these systems are run, not a cited finding.
- Cost. Stable Diffusion-class models are gigabytes and need a graphics card. Real-time rates (16 to 20 frames a second at 512 by 512) are reported only on an RTX 4090 or A100. None of this runs in a browser page without a strong graphics card. Feedforward style transfer is far lighter (one small network, real time on a modest card by the sources above).
- The StyleGAN replication model was trained on images of psychedelic art. One aggregator says more than 4,000 artworks, a figure not found in a primary source. The project's rule on other artists' work would apply to any such training set.

### Gaps
- No statement was found from Symmetric Vision or Loka Vision naming their software. Nothing was found on which diffusion or video models, if any, replication artists use, and nothing on r/Replications' own rules about AI-made posts.
- The DoubleBlind article could not be fetched directly. Its content comes from a search summary and from Wikipedia's citation of it.
- No study with participants was found that rates diffusion-made or GAN-made imagery against psychedelic experience. None found. A 2026 press item on "AI simulations" of psychedelic experience (<https://nationaltoday.com/us/ny/new-york/news/2026/02/15/ai-simulations-aim-to-replicate-psychedelic-experiences/>) and Riva et al. 2026 (cited by Suzuki 2026 as a prospect piece with no data) were not read.
- Seconds-per-frame figures for TokenFlow, Rerender-A-Video and Deforum on stated hardware were not found.

## 6. Self-supervised and multimodal feature spaces as targets (DINO, DINOv2/v3, CLIP, MAE)

### Takeaway
Optimising images against CLIP is well documented and gave rise to a whole art practice in 2021 to 2022. Optimising against DINO-family or MAE features is much less documented, and transformer features are harder to visualise cleanly than convolutional ones. Nobody was found proposing either as a hallucination model. [SUGGESTION] only.

### Cited Findings
- Ghiasi et al. (December 2022) find that vision-only transformers hold simple features tied to objects and shapes, while CLIP-trained ones have units for abstract concepts, including caption-like content such as prepositions, adjectives and conceptual categories. — [Ghiasi et al. 2022](https://ar5iv.arxiv.org/html/2212.06727)
- The same paper says feature visualisation has worked less well on transformers than on convolutional networks and needs adapting. — [Ghiasi et al. 2022](https://ar5iv.arxiv.org/html/2212.06727)
- Walmer et al. (CVPR 2023), as summarised in a search result: attention in supervised transformers falls into sparse repeating patterns in mid-to-late layers, while DINO and MoCo show object-centred blobs. — [search-result summary, with DINOv2 paper for context](https://arxiv.org/html/2304.07193)
- The DINOv2 paper shows its features through principal-component maps, not through optimisation. — [DINOv2](https://arxiv.org/html/2304.07193)
- A 2026 arXiv study of eight self-supervised models, a supervised transformer and CLIP reports strong position effects in the key embeddings of masked-image-modelling models, DINOv2 and DINOv3 among them. — [arXiv 2605.29691](https://arxiv.org/html/2605.29691)
- [ARTISTS] VQGAN-CLIP optimises a VQGAN's latent so that CLIP scores the picture as matching a text prompt. It averages the loss over many augmented crops because single-image CLIP gradients are noisy. Without regularisation the output tends to be unstructured. It can start from an existing image. — [VQGAN-CLIP](https://arxiv.org/abs/2204.08583)

### Inferences
- [SUGGESTION] What each would draw on a real frame, judged from the findings above. An ImageNet classifier draws its classes (animals, eyes, buildings). CLIP draws concepts, including text-like marks and mixed symbols, steerable by words. DINO-family features are object-centred and position-aware, so dreaming on them may reinforce object outlines and part structure more than texture. None of this has been shown for hallucination.
- The position effects reported for DINOv2 and DINOv3 suggest grid or patch artefacts would appear when optimising against them. Transformers also work on 14- or 16-pixel patches, which tends to print a patch grid into optimised images. The second statement is from general knowledge, not a cited finding.
- Cost. From memory, not fetched: ViT-B models are about 86 million parameters, DINOv2 code and weights are Apache-2.0, DINOv3 has its own Meta licence with conditions, and OpenAI's CLIP is MIT. All are per-frame optimisation and need a graphics card for video. Verify licences before use.

### Gaps
- The Distill article "Multimodal Neurons in Artificial Neural Networks" (2021) was not returned by the search and is not cited here.
- No source was found that runs DeepDream-style optimisation in DINOv2, DINOv3 or MAE space on real photographs and describes the look. None found for MAE at all.
- No human-participant evidence for any of these as hallucination stimuli. None found.

## 7. Neural cellular automata and learned reaction-diffusion textures

### Takeaway
A texture cellular automaton is a tiny learned rule (tens to a few thousand numbers) that runs as a shader and keeps a texture alive and moving in real time in a browser, including on phones. One student project conditions the rule on the edges of a webcam frame to stylise live video. Nobody was found proposing these as a hallucination model. This is the family that best fits a browser page with no server. [SUGGESTION].

### Cited Findings
- "Self-Organising Textures" (Niklasson, Mordvintsev, Randazzo, Levin; Distill, 2021). Each cell holds 12 numbers: 3 visible colour channels and 9 hidden ones. Each cell senses its neighbours through fixed Sobel and Laplacian filters, and a small learned rule updates it. Only a random subset of cells updates at each step. Training matches VGG Gram-matrix statistics of a template texture, or maximises an Inception neuron. — [Distill 2021](https://distill.pub/selforg/2021/textures)
- The textures never settle. They keep moving. Damage heals. The same rule runs on a hexagonal grid, with rotated filters, or with regions running at different speeds. Known failures are colour errors, checkerboard artefacts and incoherent structure. — [Distill 2021](https://distill.pub/selforg/2021/textures)
- The article has an interactive WebGL demo. It states no frame rate and does not describe driving the automaton with an input image. Text and diagrams are CC BY 4.0, and the code licence is not stated on the page. — [Distill 2021](https://distill.pub/selforg/2021/textures)
- μNCA (Mordvintsev and Niklasson, arXiv November 2021): texture rules with as few as 68 parameters, trained to survive 8-bit quantisation, implemented in a few lines of GLSL, with ShaderToy versions of the 68- and 588-parameter rules. — [μNCA](https://arxiv.org/abs/2111.13545)
- DyNCA (Pajouheshgar et al., CVPR 2023): real-time dynamic textures of any size and unlimited length, with control of motion speed and direction and a brush. The demo runs on personal computers and phones. It is reported as 2 to 4 orders of magnitude faster than earlier dynamic texture synthesis. The paper is CC BY-SA 4.0. — [DyNCA](https://arxiv.org/abs/2211.11417); [demo](https://dynca.github.io)
- MeshNCA (2023) implements the forward pass in WebGL shaders, with a demo for computers and phones. "Neural Cellular Automata: From Cells to Pixels" (2025) adds a learned pixel renderer for higher resolution and runs fully in the browser. It notes that such automata have mostly been confined to low-resolution grids. — [MeshNCA](https://arxiv.org/abs/2311.02820v1); [From Cells to Pixels](https://arxiv.org/html/2506.22899v2)
- Conditioning on a real frame. An EPFL course report (Ben Mustapha, Khan, Mehra, supervised by a DyNCA author; undated, after DyNCA) feeds each cell three extra numbers: the Sobel-x, Sobel-y and Laplacian responses of the greyscale video frame, squashed by tanh. An added training term makes the output keep the frame's content. The authors leave raw brightness out on purpose. They report real-time use on a low-end graphics card and an online webcam demo, and they state that they knew of no earlier automaton conditioned on an arbitrary input image. — [VSNCA report](https://ahmad-jarrar.github.io/data/VSNCA_report.pdf)
- A 2026 survey of applications of neural cellular automata exists. — [arXiv 2609.24595](https://arxiv.org/pdf/2609.24595)

### Inferences
- [SUGGESTION] Yes, on the evidence above, a learned texture rule can grow moving geometric texture over a real image in real time in a browser. The pieces exist separately: WebGL and GLSL implementations, phone-capable demos, and edge-conditioning on a live frame. No source shows them combined for a hallucination-like overlay.
- The properties fit several Effect Index descriptions in kind: texture that keeps flowing without repeating, that follows edges when conditioned on them, and that can be blended in by an amount. This is a judgement about fit, not evidence of likeness.
- Fit with the project's rules. A rule of 68 to a few thousand numbers can be stored as data in a profile and run identically in Python and in a shader, which suits "profiles are data" and a Python reference render. Two cautions. The published rules update a random subset of cells each step, so repeatable renders need that randomness to come from the renderer's seeded stream, or a rule trained with every cell updating. And small differences between graphics cards compound over hundreds of steps, so the page may drift from the Python reference by more than a still-image effect would.
- A moving high-contrast texture could flicker. The project's flash-count rule would apply before anyone watches such a render.
- Cost. No server, no large download, any graphics card including a phone's. Training a new texture needs a graphics card for a short time and a template image whose licence allows it.

### Gaps
- No frame rates with stated hardware were found in the sources read.
- The conditioned-automaton work is a course report, not a peer-reviewed paper. Its date and its demo address were not confirmed.
- No one was found proposing cellular automata or learned reaction-diffusion as a hallucination model, and no human-participant evidence. None found. Classical (not learned) reaction-diffusion and neural-field models of form constants (Ermentrout and Cowan, 1979) are a separate, older line that Bredenberg et al. mention. They are outside this brief.

## 8. Evidence from people, family by family, and rough cost

### Takeaway
Across all seven families, one study has asked people who have had psychedelic experiences to judge network-made images: Suzuki, Seth and Schwartzman (2024), and what its psychedelic group preferred was in effect classic DeepDream on pixels over generator-constrained images. Everything else is either evidence about ordinary perception (robust networks), evidence about a hand-built VR piece with no network in it, or no evidence at all.

### Cited Findings
| Family | Label | Evidence from people | Rough cost |
|---|---|---|---|
| Feature visualisation variants | SUGGESTION | None found | InceptionV1-scale classifier, per-frame optimisation, graphics card, not real time. No timing found. |
| Robust networks | SUGGESTION | People's category judgements are moved by robust-network perturbations and not by standard ones ([Gaziv et al. 2023](https://arxiv.org/abs/2308.06887)). Metamers from standard networks are unrecognisable to people ([Feather et al. 2023](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10620097/)). Nothing on drug effects. | ResNet-50, MIT-listed weights ([Hugging Face](https://huggingface.co/madrylab/robust-imagenet-models/commits/main)), per-frame optimisation, graphics card. |
| Brain-like models | SUGGESTION | None for hallucination. Illusion results are mixed ([Kirubeswaran and Storrs 2023](https://arxiv.org/pdf/2301.07455)). | ResNet-scale, GPL v3 ([VOneNet](https://github.qingwei-s.workers.dev/dicarlolab/vonenet)). |
| Perturbed generative networks | PROPOSED | 22 patients and 77 past psychedelic users chose between image sets ([Suzuki et al. 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10791985)). None for the Boltzmann machine, StyleGAN or Wake-Sleep models. | Up to 1,000 steps a still for the coupled model. Toy networks otherwise. |
| Style transfer, GANs, diffusion | PROPOSED (style transfer, as illustration), ARTISTS (the rest) | None for network-made footage. Seven experienced people rated a hand-built VR replication ([Kaup et al. 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10022432)). | Gigabyte models. 16 to 20 frames a second at 512 by 512 on an RTX 4090 or A100 ([Live2Diff](https://www.arxiv.org/pdf/2407.08701), [StreamV2V](https://arxiv.org/html/2405.15757v3)). Feedforward style transfer is real time on a modest card ([Johnson et al. 2016](https://arxiv.org/abs/1603.08155)). |
| Self-supervised and CLIP targets | SUGGESTION (ARTISTS for CLIP-guided art) | None found | ViT-scale, per-frame optimisation, graphics card. |
| Neural cellular automata | SUGGESTION | None found | 68 parameters and up, shader, real time in a browser and on phones ([μNCA](https://arxiv.org/abs/2111.13545), [DyNCA](https://arxiv.org/abs/2211.11417)). |

- In Suzuki et al. (2024), the psychedelic survey fell short of its planned sample, is exploratory, relies on memory of past experiences, and offered a forced choice between two families of network images. It shows which of two options people preferred. It does not show that either looks like the experience. — [Suzuki et al. 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10791985)
- Schartner and Timmermann (2020) proposed, and did not run, a study in which participants pick the style-transfer outputs that fit best. Suzuki (2026) proposes, and has not run, a psychophysics experiment on real-or-generated judgements. — [Schartner and Timmermann 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7734438); [Suzuki 2026](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2026.1819038/full)
- For comparison only (another researcher's subject): the DeepDream-based Hallucination Machine (2017) and later VR work collected participant reports and brain recordings. — [Suzuki 2026 review of that work](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2026.1819038/full)

### Inferences
- The forced-choice design of Suzuki et al. is a cheap, repeatable way to rate plausibility: show people with relevant experience two or more renders and ask which is closer. The project lists "how plausibility is rated" as an open question, and this design is the one precedent found in this literature. Whether to use it is the owner's decision.
- Sorted by fit to a browser page that must match a Python reference: cellular automata first (tiny, shader-native), feedforward style transfer second (one small network a style), everything optimisation-based or diffusion-based last (needs a strong graphics card, hard to make repeatable).
- Sorted by published support as a hallucination model, the order is different: coupled classifier-generator (has data from people, but its psychedelic setting is DeepDream), then the Wake-Sleep and VDVAE mixing model (peer-reviewed theory, no data from people), then StyleGAN noise and style transfer (illustration only). The families that are easiest to run in a page are the ones with no support, and that should be said wherever they are used.

### Gaps
- No blind rating study of any learned-model render against drug reports, other than Suzuki et al. (2024), was found for any family.
- Searches were limited to roughly fifty queries and page reads in one session on 1 December 2026. "None found" means none found in that effort.
- Items stated "from memory" in the Inferences (parameter counts, some licences, the SDEdit, ControlNet and IP-Adapter descriptions, the perceptually-aligned-gradients papers) were not checked against a source in this session and should be verified before they enter a project document.
