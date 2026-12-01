# From-scratch methods: buildable simulations and procedural techniques that turn a picture into hallucination-like imagery without a large pretrained network

Notes written 2026-12-01. State of knowledge as of December 2026. Every web page cited was read on 2026-12-01
unless a link is marked "not opened this session", which means the citation and its content are written from
memory and should be checked before anything is built on them.

How to read the labels. Every finding carries one of these standings, and they are kept apart on purpose.

| Label | Meaning |
|---|---|
| H | A published model or tool whose authors state a link to hallucination, to drug visuals or to a named visual disturbance. |
| V | A published vision-science model. Its authors make no hallucination claim. |
| G | An existing graphics technique. No scientific claim at all. |
| OWN | This researcher's own suggestion or estimate. Not published, not measured, not look-checked. |
| Described | What a cited page says about reported effects or about itself. No model behind it. |

Nothing below says that any output is a plausible replication. Every "what it looks like" for a proposal is a
prediction. No substance amounts are recorded anywhere in these notes.

Cost figures. Every per-frame cost at 1080p is an OWN estimate counted in full-screen passes and texture reads
per pixel. None was measured. My working budget for an integrated laptop graphics chip at 1080p and 30 frames a
second is some tens of texture reads per output pixel per frame, and several times that for work done at half
or quarter resolution. That budget is a guess and has to be measured on the owner's hardware.

## 1. Image-driven neural field models, Turing patterns driven by a picture, and the log-polar map

### Takeaway
There is a small published literature (2007 to 2024) on neural fields that take a pattern as input and return
an illusory pattern, and it is concrete enough to build: one scalar Amari equation with a difference-of-Gaussians
kernel, run in log-polar "cortical" coordinates with the picture as the input term. I found no published or
open implementation that overlays form constants on ordinary footage in a principled way; the published inputs
are funnels, tunnels and flicker, never photographs.

### Cited Findings
- H. The founding model. A two-population excitatory and inhibitory sheet loses its uniform resting state to a
  Turing instability and settles into stripes, squares or hexagons. Read through the retina-to-cortex map these
  become tunnels, funnels and spirals. [Ermentrout and Cowan 1979, Biological Cybernetics](https://doi.org/10.1007/BF00336965) (not opened this session); summarised in [Rule, Stoffregen and Ermentrout 2011](https://pmc.ncbi.nlm.nih.gov/articles/PMC3182860/)
- H. The 2001 extension treats V1 as a sheet of hypercolumns with orientation preference. Its lateral
  connections are symmetric under shifts, rotations and reflections of the plane with a "shift-twist" action on
  orientation. The planforms that are stable in that model include the contoured ones (lattices, honeycombs,
  cobwebs) as well as the plain ones, which covers Klüver's four groups: tunnels and funnels, spirals, lattices,
  cobwebs. [Bressloff, Cowan, Golubitsky, Thomas and Wiener 2001, Phil. Trans. R. Soc. B 356:299](https://pmc.ncbi.nlm.nih.gov/articles/PMC1088430/); short version [Neural Computation 2002](https://pubmed.ncbi.nlm.nih.gov/11860679/); [author's PDF](https://www.math.utah.edu/~bresslof/publications/01-3.pdf)
- H. The map. The retina-to-cortex map is modelled by the complex logarithm. A point at radius r and angle θ in
  the visual field goes to cortical coordinates (x1, x2) = (log r, θ). Under it, concentric circles become
  stripes along one cortical axis, radial rays become stripes along the other, and logarithmic spirals become
  oblique stripes. Honeycombs and checkerboards become stretched copies of themselves. [Rule et al. 2011](https://pmc.ncbi.nlm.nih.gov/articles/PMC3182860/); [Tamekue, Prandi and Chitour, arXiv 2311.07338](https://arxiv.org/abs/2311.07338); [Bressloff et al. PDF](https://www.math.utah.edu/~bresslof/publications/01-3.pdf)
- V. The usual refinement near the fovea is the monopole map w = k log(z + a), with z the visual-field position
  as a complex number, which removes the singularity at the centre. [Schwartz 1977, Biological Cybernetics 25:181](https://doi.org/10.1007/BF01885636) (not opened this session). A human fit of linear magnification is about 17.3/(E + 0.75) mm of cortex per degree at eccentricity E degrees. [Horton and Hoyt 1991](https://doi.org/10.1001/archopht.1991.01080060080030) (not opened this session)
- H. Input-driven, experiment. A flickering empty field beside a physical pattern gives a hallucination biased
  by the pattern: radial patterns next to the field produce illusory circles, circular patterns produce illusory
  fan blades. Patterns that are orthogonal in V1 oppose each other. The biased percepts were steadier and came
  sooner than the unbiased ones, which can take up to 30 seconds. [Billock and Tsou 2007, PNAS 104:8490](https://pmc.ncbi.nlm.nih.gov/articles/PMC1895977/)
- H. Input-driven, model one. A scalar neural field of V1 with state-dependent spatial forcing reproduces the
  Billock and Tsou effect. It is strongest when the forcing is in 2:1 spatial resonance with the modes a Turing
  instability would excite. Amplitude equations from a weakly nonlinear analysis give the parameter regions
  where the response is orthogonal to the drive, checked against direct simulation. [Nicks, Cocks, Avitabile, Johnston and Coombes 2021, SIAM J. Applied Dynamical Systems 20(4):1683](https://epubs.siam.org/doi/10.1137/20M1366885); also the [2023 Nottingham thesis](https://eprints.nottingham.ac.uk/72230/)
- H. Input-driven, model two, with equations. The field is ∂a/∂t = −a + μ ω∗f(a) + I. Here a(x, t) is cortical
  activity, I is the stimulus after the retino-cortical map, μ > 0 is the strength of the lateral connections,
  ∗ is spatial convolution, and f is linear or a sigmoid with f(0) = 0 and f′(0) = 1. The kernel is a difference
  of Gaussians, ω(x) = G(x; σ1) − κ G(x; σ2), with unit-mass Gaussians, 0 < σ1 < σ2 and σ1√κ < σ2. The uniform
  state is stable for μ below μc = 1/(f′(0) max ω̂). The authors work below μ0 = 1/‖ω‖₁, which is at most μc,
  so that with no stimulus the activity settles to a single steady state. The stationary state reached under
  input I is read as the cortical after-image, and its sign is drawn as black or white. One figure uses κ = 2,
  σ1 = 2, σ2 = 4 for the kernel. [Tamekue, Prandi and Chitour, arXiv 2311.07338, version 5, August 2024](https://arxiv.org/html/2311.07338v5)
- H. The inputs used are a funnel, cos(2πλ x2), and a tunnel, cos(2πλ x1), in cortical coordinates. The
  "MacKay rays" input is the funnel plus a small step term localised at the centre. The authors report that the
  model then returns the concentric rings of MacKay's after-image, and they prove that the redundant
  information at the centre of the funnel is needed for the effect. [arXiv 2311.07338](https://arxiv.org/abs/2311.07338); earlier version [arXiv 2207.03901](https://arxiv.org/abs/2207.03901)
- H. The same group concludes that the MacKay effect is mainly linear, and that the Billock and Tsou effects
  depend on the nonlinear response function. [arXiv 2212.04827](https://arxiv.org/abs/2212.04827); follow-up on Billock and Tsou, [arXiv 2401.09108, 2024](https://arxiv.org/abs/2401.09108)
- H. Flicker. A Wilson-Cowan sheet with Gaussian lateral coupling, inhibition reaching further than excitation,
  driven by spatially uniform periodic pulses, forms patterns when the flicker resonates with the sheet's own
  damped rhythm. Low flicker rates give mostly hexagons locked 1:1 to the stimulus. Higher rates give mostly
  stripes with a period-doubled response. Through the log map these are honeycombs at low rates and pinwheels,
  targets and spirals at high rates. The page shows no link to code. [Rule et al. 2011, PLoS Computational Biology](https://pmc.ncbi.nlm.nih.gov/articles/PMC3182860/)
- H. A 2024 preprint treats neural field equations with time-periodic inputs and applies them to visual
  processing. I saw the title only. [arXiv 2407.17294](https://arxiv.org/pdf/2407.17294)
- G. The log-polar coordinate change and its spirals are a long-standing fragment-shader idiom, with ready
  functions for Cartesian to log-polar and back and for repeating space along a logarithmic spiral. None of the
  examples found applies it to footage or mentions the cortical reading. [log-polar gist](https://gist.github.com/KrabCode/056782281ded8ccaf6d3afcd1d6dfaf0); [RayTK logPolarRepeat](https://t3kt.github.io/raytk/reference/operators/filter/logPolarRepeat); [RayTK spiralZoom](https://t3kt.github.io/raytk/reference/operators/filter/spiralZoom)

### Inferences
- OWN. The linear, below-threshold field has a closed form. With f linear the steady state is, per spatial
  frequency k, â(k) = Î(k) / (1 − μ ω̂(k)). The field is then a band-pass boost of the picture, centred on the
  kernel's preferred wavenumber kc, with gain 1/(1 − μ/μc) at kc. For the difference of Gaussians,
  kc² = 2 ln(κσ2²/σ1²) / (σ2² − σ1²) (my derivation from the kernel's transform). For κ = 2, σ1 = 2, σ2 = 4 the
  preferred wavelength is about 10.7 length units. So "intensity" has a natural meaning: μ/μc from 0 toward 1.
- OWN. In Python this is one forward and one inverse FFT per frame. In WebGL 2 it is the fixed-point iteration
  a := μ ω∗f(a) + I, which converges geometrically while μ‖ω‖₁ < 1. Each iteration is four separable Gaussian
  passes. At quarter resolution in the cortical frame, four to eight iterations per frame is within budget.
- OWN. Below μ0 the steady state is unique, so the page and the Python reference converge to the same picture
  whatever the graphics card's rounding. Above μc the pattern is chosen by noise and rounding, and the page
  cannot be held to the Python render pixel by pixel. That matters for the project's rule that the page is
  checked against the Python render.
- OWN. Working in cortical coordinates makes the pattern's size on screen grow with distance from the fixation
  point for free, which is what the map predicts. It also needs two things the picture does not carry: where
  the viewer is looking and how many pixels make a degree. On a screen the viewer's eyes move and a
  retinotopic pattern should move with them. A screen-fixed overlay is therefore wrong in principle whenever
  the viewer looks away from the assumed centre.
- OWN. The published link to hallucination is for spontaneous or flicker-driven patterns and for after-images
  of simple gratings. Applying the same field to a photograph is an extrapolation no paper found here makes.
- OWN. The flicker model needs a flickering stimulus. Anything built from it falls under the project's
  photosensitivity guard before anyone watches it.

### Gaps
- I did not extract the cortical wavelength of the hallucination planforms in millimetres, nor the number of
  arms and rings Bressloff et al. estimate. They are needed to set the overlay's scale and are in the 2001 paper.
- The numerical parameters of the MacKay simulations (section 5.4 of arXiv 2311.07338) were past the part of
  the page I read. No code repository was found for any of the three input-driven model families.
- Rule et al. give their equations and parameter values as images, which were not readable. The equation form
  is the standard Wilson-Cowan one; the values must be taken from the paper's figures.
- I found no implementation, open or closed, that overlays form constants on footage "in a principled way"
  (cortical coordinates, image-driven). Searches returned only generic log-polar shaders.
- Whether the Bressloff orientation-tuned model has ever been driven by an image was not found.

## 2. Reaction-diffusion on images: Gray-Scott, FitzHugh-Nagumo, multi-scale Turing patterns

### Takeaway
These are graphics techniques with no hallucination claim. All run in WebGL as one cheap pass per step, and at
least one open, permissively licensed project already drives Gray-Scott parameters from a photograph. McCabe's
multi-scale algorithm is fully specified in public write-ups and is the closest in look to dense "geometry",
but it needs many blurs per step and its long-run pixels are not reproducible across graphics cards.

### Cited Findings
- G. Gray-Scott. Two fields u and v: ∂u/∂t = Du ∇²u − u v² + F(1 − u), ∂v/∂t = Dv ∇²v + u v² − (F + k) v. The
  feed rate F and kill rate k select spots, stripes, mazes or dividing cells. [Pearson 1993](https://arxiv.org/abs/patt-sol/9304003); a worked tutorial with a 3 by 3 Laplacian is at [Karl Sims](https://www.karlsims.com/rd.html), and his explorer lays F and k out on the two screen axes, [RDTool help](https://www.karlsims.com/rdtool-help.html)
- G. Image-driven Gray-Scott exists. An open WebGL project has an image mode in which F and k vary across the
  picture, interpolated per pixel between two presets, one for white and one for black. It is MIT licensed,
  written in TypeScript, with a live demo. [piellardj/reaction-diffusion-webgl](https://github.com/piellardj/reaction-diffusion-webgl)
- G. Reaction-diffusion with diffusion rates that vary over space and are anisotropic goes back to the 1991
  SIGGRAPH texture papers: stripes can be made to follow a direction field. [Witkin and Kass 1991](https://doi.org/10.1145/122718.122750) and [Turk 1991](https://doi.org/10.1145/122718.122749) (neither opened this session)
- G. FitzHugh-Nagumo, standard form: ∂u/∂t = Du ∇²u + u − u³ − v + I, ∂v/∂t = Dv ∇²v + ε(u − a v − b). It gives
  spots and labyrinths when v diffuses faster than u, and travelling and spiral waves when it does not. [Scholarpedia](http://www.scholarpedia.org/article/FitzHugh-Nagumo_model) (not opened this session)
- G. Multi-scale Turing patterns, origin. The method runs several Turing instabilities of different sizes at
  once and lets each pixel follow the scale whose local variation is smallest. [McCabe, "Cyclic Symmetric Multi-Scale Turing Patterns", Bridges 2010](http://www.archive.bridgesmathart.org/2010/bridges2010-387.pdf) (link taken from the Reusser notebook; the PDF itself not opened)
- G. Multi-scale Turing patterns, algorithm as written up by a third party. State: one grid of floats in
  [−1, 1], random at the start. Each scale has an activator radius, a larger inhibitor radius, a small step
  amount, a weight and a symmetry order. Each step: (1) for each scale, blur the grid at the activator radius
  and at the inhibitor radius, and multiply by the weight; (2) optionally average each blurred field with
  copies of itself rotated about the image centre, as many as the symmetry order; (3) for each scale take
  variation = |activator − inhibitor|, optionally summed over a small neighbourhood, where a single pixel gives
  the sharpest detail; (4) at each pixel pick the scale with the least variation; (5) add that scale's step
  amount if its activator exceeds its inhibitor, otherwise subtract it; (6) rescale the whole grid to [−1, 1]
  by its minimum and maximum. Colour: give each scale a colour and move each pixel's colour a little toward
  the colour of its winning scale every step, then multiply by brightness. [Softology blog, July 2011](https://softologyblog.wordpress.com/2011/07/05/multi-scale-turing-patterns/)
- G. Speed notes from the same write-up: replacing disc averages by separable Gaussian or repeated box blurs
  took a 640 by 360 step from minutes to about 2 seconds on a 2011 CPU, and precomputed rotation tables to
  under a second. [Softology blog](https://softologyblog.wordpress.com/2011/07/05/multi-scale-turing-patterns/)
- G. Browser implementations. One notebook does all the blurs with an FFT on the graphics card: the real field
  is packed so that one forward transform, one multiply by analytically evaluated kernels (Gaussian, or a
  Bessel function for a disc) and one inverse transform return four convolutions. It stores half-float
  textures and its demo grid is 256 by 256. Typical step amounts are 0.01 to 0.1. No benchmark figures and no
  licence are stated on the page. [Reusser, "Multi-Scale Turing Patterns in WebGPU"](https://rreusser.github.io/notebooks/multiscale-turing-patterns); earlier WebGL galleries, [gallery](https://rreusser.github.io/multiscale-turing-pattern-gallery)
- G. Another WebGL implementation describes its passes: two per scale for the activator and inhibitor, one to
  apply symmetry and update, one to colour. [afavaro/TuringPatterns](https://github.com/afavaro/TuringPatterns) (seen through a mirror; licence not confirmed)

### Inferences
- OWN. Three ways to make any of these depend on a picture, in rising order of how much of the picture
  survives. (a) Parameters from the picture: F and k, or the per-scale step amounts and weights, read from
  local brightness, contrast or edge energy. (b) The picture as the starting state or as a weak restoring
  term, state := state + ε(picture − state), so the pattern grows out of the picture's own structure and cannot
  drift far from it. (c) Diffusion steered by the picture's structure tensor, so stripes run along edges.
- OWN. Applied to a photograph, (b) with multi-scale Turing patterns should look like the picture's mid-tones
  breaking into nested worm and cell textures that respect large shapes. That is a guess from how the
  algorithm treats any starting grid; I found no example to cite.
- OWN. Reaction-diffusion has no claimed link to hallucination except through the general Turing mechanism
  that the neural field models share. It is best described as a texture generator that can be locked to image
  structure, not as a model of vision.
- OWN. Cost. Gray-Scott: one pass of 9 reads per step, but 8 to 20 steps per frame are usual for visible
  motion, so roughly 70 to 180 reads per pixel per frame at full size, and far less at half size.
  Multi-scale Turing with five scales and separable blurs: about 20 blur passes plus an update per step. The
  global minimum and maximum in step 6 need a reduction pass or can be replaced by a fixed soft clamp. A
  quarter-resolution simulation scaled up is the realistic setting on an integrated chip.
- OWN. Determinism. In Python with a seeded start these are exactly repeatable. Across graphics cards they
  are not: the dynamics amplify the last bit of rounding, so two cards diverge after enough steps. A page
  test against the Python render can only hold for a short fixed number of steps or on summary statistics.
- OWN. None of these needs learned weights.

### Gaps
- The McCabe paper's own parameter tables were not read. The Softology post gives its settings only in images.
- No measured WebGL frame times at 1080p were found for any implementation.
- Licences are unconfirmed for the Reusser notebooks and for afavaro/TuringPatterns.
- No source was found that uses FitzHugh-Nagumo with image-dependent parameters.

## 3. Filter-bank feedback: "dreaming without a network"

### Takeaway
I found no published or open work that does "DeepDream with Gabors" under that or any similar name; the search
returned only network-based material. The parts exist separately and are well specified: steerable pyramids,
Portilla-Simoncelli statistics, Zhaoping Li's V1 model of contour enhancement, eidolons, and phase-based motion
processing. Combining them into an amplify-and-reconstruct loop is a proposal, not prior art.

### Cited Findings
- Search result. A query for DeepDream without a network, with Gabor filters or a steerable pyramid, returned
  only standard network DeepDream material and a paper that constrains a network's first layer to Gabors. [TensorFlow DeepDream tutorial](https://www.tensorflow.org/tutorials/generative/deepdream); [GaborNet, arXiv 1904.13204](https://arxiv.org/pdf/1904.13204)
- V. Steerable filters. A filter at any orientation is a weighted sum of a few basis filters. For the second
  derivative of a Gaussian three basis filters suffice, and four for its approximate quadrature partner, and
  each basis filter is separable into a row pass and a column pass. [Freeman and Adelson 1991, IEEE PAMI](https://doi.org/10.1109/34.93808) (not opened this session)
- V. Texture model. Portilla and Simoncelli describe a texture by statistics of a complex steerable pyramid:
  marginal statistics, autocorrelations of coefficients, correlations of magnitudes across position,
  orientation and scale, and cross-scale phase statistics. Synthesis starts from noise and repeatedly projects
  onto those statistics. [Portilla and Simoncelli 2000, IJCV](https://www.cns.nyu.edu/pub/eero/portilla99.pdf)
- V. Open implementations of that model: the original MATLAB and C code, [LabForComputationalVision/textureSynth](https://github.com/LabForComputationalVision/textureSynth); a maintained PyTorch port that uses gradient optimisation instead of the original projections, [plenoptic tutorial](https://plenoptic.readthedocs.io/en/latest/tutorials/models/Metamer-Portilla-Simoncelli.html), which an aggregator lists as MIT licensed (not confirmed against the repository); and a C version under the simplified BSD licence, [tbriand/portilla-simoncelli-ipol](https://github.com/tbriand/portilla-simoncelli-ipol)
- V. Zhaoping Li's V1 model, structure. Each location holds pyramidal cells and inhibitory interneurons for a
  set of orientations spanning 180 degrees. Input is the picture filtered by edge or bar receptive fields.
  Horizontal connections link cells of similar preferred orientation and run along the axis of the
  presynaptic cell's orientation. They excite directly, or inhibit through the interneurons. The outputs are
  time averages of pyramidal firing. The connections are designed so the model reproduces iso-orientation
  suppression, general surround suppression and contour enhancement, with one parameter set for all examples.
  [Zhaoping Li 2002, Trends in Cognitive Sciences 6:9, Box 2](https://www.cnbc.cmu.edu/~tai/readings/v1model/zhaoping2002.pdf)
- V. The same model, what it does to a picture: a bar on a smooth contour is enhanced; a bar inside a uniform
  texture is suppressed; bars at a texture border and odd-one-out bars come out strongest. Salience is read
  as a z-score of each response against all responses, and a target at z of 3 or more pops out. [Zhaoping Li 2002](https://www.cnbc.cmu.edu/~tai/readings/v1model/zhaoping2002.pdf)
- V. The same model, equations. The PNAS paper gives a pair of differential equations per cell: pyramidal
  potential x and interneuron potential y, each decaying at its own rate, with sigmoid-like rate functions gx
  and gy, a spread ψ(Δθ) of inhibition across orientations in a hypercolumn, self-excitation Jo gx(x), an
  excitatory weight J and a disynaptic inhibitory weight W between cells, the direct input I, and background
  inputs that include noise and normalisation. Connections reach no further than about ten receptive-field
  sizes. The form, as I recall it from the paper, is
  dx/dt = −αx x − Σ ψ(Δθ) gy(y) + Jo gx(x) + Σ J gx(x′) + I + Io and
  dy/dt = −αy y + gx(x) + Σ W gx(x′) + Ic. On the page read the two equations are images, so this form is from
  memory and must be checked. [Li 1999, PNAS 96:10530](https://pmc.ncbi.nlm.nih.gov/articles/PMC17923/)
- V. The fullest mathematical account and a correction to the published connection parameters are in Li 2001,
  Neural Computation 13:1749, according to the search summary. I did not open it. [UCL copy](https://discovery-pp.ucl.ac.uk/5445/1/5445.pdf) (not opened this session)
- V. The psychophysics behind "lateral excitation along contours": elements are grouped into a contour when
  position and orientation are aligned along a smooth path, the association field. [Field, Hayes and Hess 1993, Vision Research](https://doi.org/10.1016/0042-6989(93)90156-Q) (not opened this session)
- V. Eidolons. A published algorithm takes a picture apart across spatial scales, disturbs each scale's layer
  in position, and puts the layers back together. Its controls are how far things are displaced, how smooth
  the displacement field is, and how much the fields agree across scales. It is built on a model of how
  visual awareness is put together, and was made as a stimulus generator. [Koenderink, Valsecchi, van Doorn, Wagemans and Gegenfurtner 2017, Journal of Vision 17(2):7](https://doi.org/10.1167/17.2.7). The description of the three controls is from memory of the paper. A Python port exists, written for Python 2.7; its licence was not found. [gestaltrevision/Eidolon](https://github.com/gestaltrevision/Eidolon)
- V. Phase-based motion processing. In a complex steerable pyramid the phase of each coefficient changes over
  time as things move. Filtering those phase changes in time and scaling them amplifies or removes small
  motion without computing optical flow. The authors say it allows larger amplification and is less sensitive
  to noise than the earlier linear method. Code is released as a zip with no licence stated on the page.
  [Wadhwa, Rubinstein, Durand and Freeman, SIGGRAPH 2013](https://people.csail.mit.edu/nwadhwa/phase-video/)
- V. The Riesz pyramid is a cheaper stand-in: it shifts the phase of each feature only along its dominant
  orientation. The full complex pyramid used before it is about 21 times overcomplete. The authors' real-time
  version approximates the Riesz transform with small finite-difference filters. Pseudocode is published, but
  it leaves out the pyramid build and collapse. [Wadhwa et al., ICCP 2014](https://people.csail.mit.edu/nwadhwa/riesz-pyramid/); [pseudocode](https://people.csail.mit.edu/nwadhwa/riesz-pyramid/pseudocode.pdf)
- Patents. Both methods are covered by granted United States patents held by MIT, which offers licences:
  [US 9,324,005, complex-valued phase-based Eulerian motion modulation](https://patents.google.com/patent/US9324005) and [US 9,338,331, Riesz pyramids for fast phase-based video magnification](https://patents.google.com/patent/US9338331/en); [MIT licensing page](https://tlo.mit.edu/industry-entrepreneurs/available-technologies/riesz-pyramids-fast-phase-based-video-magnification)
- G. The older idea underneath. Blending the outputs of an even and an odd oriented filter with weights
  cos(ωt) and sin(ωt) advances local phase continuously, and a still picture then appears to move without
  anything changing place. It builds on earlier findings that local phase changes are read as motion.
  [Freeman, Adelson and Heeger, "Motion without movement", SIGGRAPH 1991](https://www.cns.nyu.edu/heegerlab/content/publications/Freeman-siggraph1991.pdf)

### Inferences
- OWN. What a Gabor-only "dream" can and cannot do. DeepDream raises the activity of learned features, and
  its dogs and eyes come from features many layers up. A loop built only on V1-like filters has no such
  features. It can sharpen and extend contours, turn weak texture into confident strokes, and impose
  orientation flow. It cannot produce objects or faces. This limit should be stated wherever the method is
  described.
- OWN. A photograph pushed part-way toward its own Portilla-Simoncelli statistics, pooled over local regions,
  keeps its texture and loses its exact layout. That is the "metamer" or "mongrel" look of peripheral-vision
  research ([Freeman and Simoncelli 2011](https://doi.org/10.1038/nn.2889), not opened this session). It is the
  nearest published thing to "texture dreaming without a network", and its authors tie it to peripheral
  vision, not to hallucination.
- OWN. A related result that needs no trained weights: textures synthesised by matching statistics of a
  single layer of random, untrained filters at several scales
  ([Ustyuzhaninov et al. 2017, arXiv 1606.00021](https://arxiv.org/abs/1606.00021), not opened this session).
  It suggests random filter banks may be enough for texture fill-in.
- OWN. Zhaoping's full model is a recurrent network with oscillating dynamics, averaged over time. For a
  shader a feedforward shortcut is more practical: orientation energy, divisive normalisation, a blur of each
  orientation map along its own orientation for facilitation, and subtraction of an isotropic blur for
  suppression. That shortcut is mine and would not reproduce her quantitative results.
- OWN. The patents are a question for the owner alongside the open licence question. The 1991 quadrature
  technique predates them, and a phase offset that the renderer generates itself is a different operation from
  amplifying measured motion, but that is a layman's reading and not legal advice.
- OWN. Cost. A two-band, four-scale separable steerable bank is about 14 one-dimensional passes per scale,
  with each coarser scale a quarter of the pixels, so about 19 full-size pass equivalents of roughly 9 reads
  each before any feedback. A Riesz pyramid is far cheaper: a Laplacian pyramid plus two three-tap filters
  per level. All of it is deterministic and needs no learned weights. Small rounding differences between
  cards stay small as long as the feedback gain is below one.

### Gaps
- No prior art for a Gabor or steerable-pyramid feedback "dream" was found. Absence from two searches is weak
  evidence; an artist's shader may exist under another name.
- The numerical values of Zhaoping's model (number of orientations, decay rates, the J and W formulas) were
  not extracted. They are in Li 1998 (Neural Computation 10:903), Li 1999 (Network 10:187) and Li 2001.
- The magnification bound and running times of the phase-based papers were not on the pages read. From
  memory the bound for octave bands is a quarter wavelength of shift; this needs checking in the paper.
- Licences are unconfirmed for the phase-based code zip, for gestaltrevision/Eidolon and for plenoptic.
- Scattering-transform reconstruction was not researched in this session.

## 4. Models of specific reported effects

### Takeaway
Several effects have a concrete, cheap model each: breathing as bounded phase modulation, tracers as a small
bank of temporal filters with parameters from a published matching tool, snow as sparse fast dots with measured
average settings, afterimages as leaky adaptation, and symmetry as a fold of texture coordinates. Only the
tracer tool and the snow measurements come from sources that tie them to perceptual reports; the rest are
graphics or vision techniques borrowed for the purpose.

### Cited Findings
- Described (project document). The Effect Index entry for drifting names four sub-types (morphing, breathing,
  melting, flowing) and four levels from peripheral to all-encompassing. Its entry for geometry has seven
  levels and starts at visual noise. Symmetrical texture repetition has its own entry. `docs/EFFECTS.md` in
  this repository, read 2026-12-01, drawn from [the Effect Index](https://effectindex.com/effects)
- G. Drifting and breathing as phase. See section 3: the 1991 quadrature blend gives perpetual apparent motion
  with no displacement, and the 2013 and 2014 pyramids give per-band, per-orientation control of local phase.
  [Freeman, Adelson and Heeger 1991](https://www.cns.nyu.edu/heegerlab/content/publications/Freeman-siggraph1991.pdf); [Wadhwa et al. 2013](https://people.csail.mit.edu/nwadhwa/phase-video/); [Wadhwa et al. 2014](https://people.csail.mit.edu/nwadhwa/riesz-pyramid/)
- H. Tracers, the phenomenon. Visual trailing is reported as a series of discrete still images following a
  moving object. It happens only for moving things, the things are still seen to move, and it is not a streak
  like a long exposure. It is reported with LSD, as a lasting effect afterwards, and with some prescription
  drugs. The authors ask whether it reflects periodic updating of perception. [Dubois and VanRullen 2011, PLoS Biology 9(5):e1001056](https://pmc.ncbi.nlm.nih.gov/articles/PMC3091843)
- H. Tracers, a parametric tool. See section 7 for the Qualia Research Institute's tool: trail, strobe and
  replay, each with intensity, persistence and a choice of exponential or linear decay, plus pulse, envelope
  and colour-pulse modifiers. [QRI, 9 October 2020](https://qri.org/blog/psychophysics-toolkit)
- H. Visual snow, measured by matching. 31 people with visual snow syndrome adjusted a simulation's dot size,
  density, update rate and contrast until it matched what they see. Settings were consistent across trials
  (intraclass correlations above 0.89). On average the dots were under 2 arc minutes across, updated at about
  18 times a second, covered about 2.9 percent of the background, and had low contrast. [Montoya et al. 2024, Journal of Vision 24(6):3, abstract](https://experts.umn.edu/en/publications/what-does-visual-snow-look-like-quantification-by-matching-a-simu/)
- H. A second matching tool for visual snow shows the adjustable noise at three times size beside the scene
  so that the displayed dots can be told from the perceived ones. Its controls are dot size, density and
  speed. [EPFL Visual Snow Simulator](https://visualsnowsim.epfl.ch/instructions/zoom-concept); a small open program with size, brightness and a noise cut-off also exists, [loreno-heer/visualsnow](https://github.com/loreno-heer/visualsnow)
- V. Noise with a physiological model. A graphics paper models how vision looks near absolute threshold,
  including the noise seen in the dark, and runs in real time. [Kellnhofer et al. 2015, Computer Graphics Forum](https://resources.mpi-inf.mpg.de/DarkNoise/article.pdf) (found in search; not opened)
- V. Afterimages. A real-time graphics model of afterimages with their time course and colour exists.
  [Ritschel and Eisemann 2012, Computer Graphics Forum](https://doi.org/10.1111/j.1467-8659.2012.03053.x) (not opened this session). Physiology places colour afterimages largely in adaptation of retinal ganglion cells. [Zaidi et al. 2012, Current Biology](https://doi.org/10.1016/j.cub.2011.12.021) (not opened this session)
- H. The MacKay after-image has a field model (section 1): the after-image of a pattern is the steady state
  of a lateral-inhibition field, which is a spatial account of an afterimage, complementary to adaptation in
  time. [arXiv 2311.07338](https://arxiv.org/abs/2311.07338)
- G. Symmetry and tiling. There are exactly 17 wallpaper groups in the Euclidean plane. Hyperbolic analogues
  replace the plane with a model of hyperbolic geometry. [Wallpaper group, Wikipedia](https://en.wikipedia.org/wiki/Wallpaper_group) (not opened this session; the count is also stated in the QRI search summary, section 7)
- G. The Droste map. Escher's Print Gallery is the composition of a complex logarithm, a linear map of the log
  plane (a rotation of about 41 degrees and a scaling of about 75 percent) and an exponential. The picture
  repeats itself at a scale factor of 256. [de Smit and Lenstra, Leiden project](https://pub.math.leidenuniv.nl/~smitbde/escherdroste/); [2026 blog walk-through](https://jiechenjiechen.github.io/blog/2026/escher)
- G. Structure-following stylisation. Smoothing along the picture's own orientation field and sharpening
  across it gives a flowing, painted look that follows edges. [Kyprianidis and Kang 2011](https://doi.org/10.1111/j.1467-8659.2011.01882.x); the orientation field comes from the structure tensor, as in [Weickert 1999](https://doi.org/10.1023/A:1008009714131); streaking noise along a vector field is [line integral convolution, Cabral and Leedom 1993](https://doi.org/10.1145/166117.166151) (none opened this session)

### Inferences
- OWN. Breathing by phase, in formulas. For a complex pyramid coefficient c = A e^{iφ}, output Re(c e^{iΔ})
  with Δ(x, t) = α m(x) sin(2π t/T + ψ(x)). ψ is smooth noise so neighbouring regions move together, m is a
  mask (eccentricity, texture energy), α is intensity and T is several seconds. Keeping |Δ| under about a
  quarter turn keeps each band free of visible artefacts. A phase that advances steadily, Δ = 2π t/T, gives
  the "flowing without going anywhere" variant. For a Riesz pyramid level with band value I and Riesz pair
  (R1, R2), I′ = I cos Δ − (R1 dx + R2 dy) sin Δ moves features along a chosen unit direction field d. The
  projection onto d is my own way round the sign ambiguity and is untested.
- OWN. Why this may be better than the existing flow-field warp: the displacement is bounded per scale, does
  not accumulate, cannot tear the picture, and returns the input exactly when the offset is zero if the
  output is formed as input + (shifted − unshifted) per band.
- OWN. Tracers. The discrete-copies description in Dubois and VanRullen argues for a sample-and-hold strobe
  component in addition to the smooth trail the project already has. Anything that samples or pulses several
  times a second can flash and must go through the flash count.
- OWN. Snow. Sizes in arc minutes need an assumed viewing distance and screen size. Two arc minutes is near
  one pixel on a typical laptop held at arm's length, so the measured average is effectively single-pixel
  sparse dots redrawn at about 18 times a second. The project's grain differs: it is dense. Sparse dots redrawn
  at that rate change little total light, but the flash count still has to be run.
- OWN. Afterimage by adaptation, minimal form: keep a per-pixel state s in an opponent colour space,
  s := s + (x − s)/τ per frame, and output x − g(s − s̄), with s̄ a local or global mean. After a bright red
  patch leaves, a dim green patch remains and fades with time constant τ. The project's intensity would raise
  g and lengthen τ. This is one feedback texture and one pass.
- OWN. Overlay locked to surfaces. With no learned depth network, the available anchors are the structure
  tensor (local orientation and how strongly oriented a patch is), optical flow from a classical block or
  pyramid method, and a coarse segmentation by colour. These lock a pattern to the picture plane's texture,
  not to true surface orientation. Monocular depth needs learned weights, which is the other researcher's area.
- OWN. Symmetry in texture space: fold texture coordinates into a group's fundamental cell (mirror and
  rotate with `abs`, `mod` and a rotation by the local orientation), then sample the picture there. For
  hyperbolic tilings, repeatedly reflect the point across the sides of a fundamental triangle in the
  Poincaré disc until it lands inside, some tens of iterations at most. I cite no source for the hyperbolic
  fold; it is standard shader practice written from memory.
- OWN. Costs, all one or two passes with a handful of reads: tracers (one feedback texture, or a ring of
  stored frames for replay), snow (a hash per pixel), afterimage (one feedback texture), symmetry folds (one
  pass, an iteration loop for hyperbolic). Phase breathing costs a pyramid build and collapse, about 15 to 25
  small passes for the Riesz form.

### Gaps
- No published model was found that explains drifting or breathing as phase drift in V1. The phase method is
  a graphics technique borrowed for the look, and the claim that it resembles the reports is untested.
- The contrast value and the spread of settings in Montoya et al. were not in the abstract.
- No source found describes geometric overlays locked to depth or surface orientation in replication work.
- I did not open the Effect Index entries themselves in this session; statements about them come from the
  project's own `docs/EFFECTS.md`.

## 5. Sparse coding and predictive coding from scratch

### Takeaway
Sparse coding and small predictive coding models are well specified and can be trained from nothing on openly
licensed or procedural images, but I found no small from-scratch model reported to produce pareidolia-like
fill-in on photographs. The theory literature also pulls in two directions about which way to turn the "prior"
control, so this is the least certain area and the only one here that needs learned weights.

### Cited Findings
- V. Sparse coding. An image patch is modelled as a weighted sum of basis functions with as few non-zero
  weights as possible. Learning alternates between finding the weights for a patch and nudging each basis
  function by the product of its weight and the reconstruction error. Trained on natural image patches, the
  basis functions become localised, oriented and band-pass, like V1 simple-cell receptive fields. [Olshausen and Field 1996, Nature 381:607](https://www.doi.org/10.1038/381607A0); the update is restated in [Olshausen's note on the locally competitive algorithm, 2018](https://redwood.berkeley.edu/wp-content/uploads/2018/08/sparse-coding-LCA.pdf)
- V. Predictive coding. A hierarchy in which each level predicts the level below and only the error is passed
  up. Trained on natural images it develops simple-cell-like fields and surround effects. [Rao and Ballard 1999, Nature Neuroscience](https://doi.org/10.1038/4580) (not opened this session)
- H. "Strong priors" account of hallucination. Hallucinations are framed as top-down effects in which priors
  are more precise than the sensory evidence, so they dominate and prediction errors are ignored. [Corlett et al., "Hallucinations and Strong Priors"](https://pmc.ncbi.nlm.nih.gov/articles/PMC6368358)
- H. Pareidolia in the same frame. It is read as strong priors outweighing weak input. One study in healthy
  people found pareidolia proneness related to delusion-like ideas but found no common factor across illusory
  percepts and no relation to bistable illusions. [Frontiers in Psychology, January 2023](https://www.frontiersin.org/articles/10.3389/fpsyg.2022.1067985/full)
- H. The opposite direction for psychedelics. The "relaxed beliefs" proposal holds that psychedelics lower
  the precision of high-level priors, letting bottom-up signal through. [Carhart-Harris and Friston 2019, Pharmacological Reviews](https://doi.org/10.1124/pr.118.017160) (not opened this session; this belongs to the neuroscience researcher's scope)

### Inferences
- OWN. The two accounts give opposite controls. "Strong priors" says raise top-down gain. "Relaxed beliefs"
  says lower the precision of high-level priors, which can leave low-level priors relatively stronger. A
  small model should expose both as separate controls, one gain per level, and not commit to either.
- OWN. What a small sparse-coding model could do to a photograph: infer sparse weights, then lower the firing
  threshold for units whose neighbours along their own orientation are active (or simply lower it everywhere),
  and reconstruct with gain. Expected look: strokes and edge fragments appear where the evidence is weak,
  continuing nearby structure. This is edge and texture fill-in, not faces or creatures.
- OWN. Object-like pareidolia needs units that stand for object parts, which means a deeper model trained on
  pictures of objects. A two- or three-level convolutional predictive coding model trained on procedural
  shapes (discs, eyes-and-mouth layouts, branching forms) could be made to "see" those shapes in noise by
  raising top-down gain. Whether that reads as pareidolia or as stamped-on clip art is an open empirical
  question, and such a model drifts toward the other researcher's territory of learned networks.
- OWN. Licensing is clean if the training pictures are procedural or under a public-domain dedication, and
  the resulting dictionary is small (a few hundred filters of 12 to 16 pixels square).
- OWN. Cost. Convolutional inference with a few hundred filters and tens of iterations is too heavy for a
  full 1080p frame on an integrated chip. It is feasible at quarter resolution with a few dozen filters and a
  handful of iterations, or offline in Python. Inference is deterministic given the weights and a fixed
  iteration count.
- OWN. The Gabor bank of section 3 is the zero-training version of the same idea. A learned dictionary is
  worth its cost only if its output is visibly different from the Gabor version.

### Gaps
- No small, from-scratch sparse or predictive coding model with reported pareidolia-like output on real
  pictures was found. One search does not establish that none exists.
- The Rao and Ballard equations were not retrieved in this session.
- No evidence was found on whether procedurally generated training images give V1-like dictionaries as
  natural images do.

## 6. Artists' procedural toolchains and what marks a faithful replication

### Takeaway
The replication community's own public guidance, as far as I could open it, is a set of five video tutorials by
one artist, organised by effect (symmetrical texture repetition, tracers, breathing and melting, composition).
The pages I read state no criteria for accuracy and name no software. The generic graphics vocabulary (domain
warping, feedback, kaleidoscope, log-polar and Droste maps) is well documented, but nothing found ties it to
ratings of faithfulness.

### Cited Findings
- Described. The Effect Index replications gallery holds 6,599 works by 2,122 artists across 55 effects, as
  video, image or animation, titled by substance and sometimes by open-eye or closed-eye visuals. Some artists
  are marked as approved replicators. Site text is under CC BY-NC-SA 4.0. Replication media stay with their
  creators. [Effect Index, Replications](https://effectindex.com/replications)
- Described. Its tutorials page lists five items, all by one artist: symmetrical texture repetition, tracers,
  breathing, shifting and melting, combining several effects, and a note on video export. They are hosted on
  other sites. The page names no software or technique and says nothing about what makes a replication
  accurate. [Effect Index, Tutorials](https://effectindex.com/replications/tutorials); community at [r/replications](https://www.reddit.com/r/replications)
- G. Domain warping. Evaluate a pattern at a point that has first been displaced by another pattern, and nest
  it: f(p) = fbm(p + fbm(p + fbm(p))), with constant offsets inside to decorrelate the layers and a multiplier
  of about 4 on the displacement. The idea goes back to the first procedural marble in 1984. [Quilez, "domain warping"](https://iquilezles.org/articles/warp); [The Book of Shaders, chapter 13](https://thebookofshaders.com/13/)
- G. Log-polar repetition and spiral zoom are stock operators in a TouchDesigner shader toolkit. [RayTK logPolarRepeat](https://t3kt.github.io/raytk/reference/operators/filter/logPolarRepeat); the concept is explained at [isohedral, Escher-like spiral tilings](https://isohedral.ca/escher-like-spiral-tilings/)
- G. Hydra is a browser video synthesiser driven by live code, free and open source. [hydra-synth/hydra](https://github.com/hydra-synth/hydra)
- Licence. Third-party pages state that Shadertoy shaders are under CC BY-NC-SA 3.0 Unported unless the
  author says otherwise. [example attribution note](https://godotshaders.com/shader/notebook-drawings/). I did not open Shadertoy's own terms, [shadertoy.com/terms](https://www.shadertoy.com/terms).

### Inferences
- OWN. Shadertoy code should be treated as read-only reference. Its default licence is non-commercial and
  share-alike, like the Effect Index text, and copying it would bring those terms into the repository.
  Techniques are not covered by copyright; rewritten code from a description is the safe route.
- OWN. A reading of what separates the Effect Index's vocabulary from generic "trippy" filters, taken from
  how its entries are structured in `docs/EFFECTS.md`, not from any stated rule. (1) The scene stays
  recognisable and the effect acts on it, not over it. (2) Effects are graded in levels and often begin in
  the periphery. (3) Effects are specific and named, and are combined in small numbers. (4) Patterns attach
  to textures and surfaces. Generic filters tend to do the reverse: a full-frame kaleidoscope, rainbow
  colour cycling and a fractal that ignores the picture. This is my reading and needs the owner or raters.
- OWN. Feedback (drawing the last output back into the next frame with a small zoom, rotation and decay) is
  the core of video-synth looks and costs one extra texture and one pass. In this project it is the tracers
  mechanism plus a warp, and it accumulates blur, which the phase method of section 4 avoids.

### Gaps
- I did not watch the tutorial videos, so the software and steps the artists use are not recorded here.
- No written statement was found, from the Effect Index or the replication community, of what makes a
  replication faithful, and no ratings data.
- Hydra's licence was not confirmed in this session (I believe it is AGPL-3.0; a search result showed that
  only for a fork of its documentation). After Effects plug-ins and TouchDesigner workflows used by
  replication artists were not researched.

## 7. The Qualia Research Institute's proposals

### Takeaway
The tracer tool is concrete enough to implement today: three additive temporal effects and three modifiers,
each with a handful of named parameters. The psychedelic cryptography result reduces to "information that only
appears when frames are integrated over about two seconds". The symmetry and hyperbolic geometry material is
phenomenological description resting on anonymous reports, with no quantitative model, and offers ideas for
effects but no parameters.

### Cited Findings
- H. Tracer tool, structure. A linear model: each effect changes the input separately and the results are
  added. Trail: like a reverb with no delay, with persistence (how fast it fades), intensity (a multiplier)
  and a switch between exponential and linear decay. Strobe: snapshots of the input at a set rate, each
  fading, with the same controls; trail is implemented as a very fast strobe. Replay: adds a copy of the
  output from a fraction of a second earlier, giving dimmer and dimmer copies at even spacing. [QRI, "psychophysics toolkit", 9 October 2020](https://qri.org/blog/psychophysics-toolkit)
- H. Tracer tool, modifiers. Pulse: fades a share of the input in and out on a sine. Envelope: attack, decay,
  sustain and release applied to strobe or replay, taken from another author's "control interrupt" model.
  Colour pulse: shifts colour toward its opposite in CIELAB at a set rate, so replay copies alternate in
  complementary colours. [QRI 2020](https://qri.org/blog/psychophysics-toolkit)
- H. Tracer tool, pilot data. From a small, informal, anonymous sample that the post itself calls suggestive:
  cannabis and persisting perception disorder gave smooth, faint trails; one phenethylamine gave a strobe at
  around 5.5 per second; one tryptamine gave strong colour pulsing with strobe and replay in the 20s per
  second and colour pulse near 40 per second; another gave trails in a single colour. The post cites the
  literature figure of 15 to 20 per second for LSD. No repository or licence is given. [QRI 2020](https://qri.org/blog/psychophysics-toolkit)
- H. Psychedelic cryptography, 2023 contest. Entries were videos meant to be readable only with strong
  tracers. The second-placed entry lights the message in a scanning sweep; applying an echo of about 60
  trailing copies spaced 0.033 seconds apart in video software reveals the whole text. The winner follows the
  same principle but was made by trial and error and is not specified. Only three submissions showed any
  promise. Judges scored effectiveness, specificity and aesthetics, weighted by their own experience. Some
  judges could find the message sober once they knew it. [QRI, 1 June 2023](https://qri.org/blog/psycrypto-contest)
- H. Hyperbolic geometry essay, 2016. It offers "algorithmic reductions": a longer decay for everything
  perceived (control interruption), drifting, enhanced pattern recognition, and a lowered threshold for
  detecting symmetry so that nearly symmetric textures lock into exact symmetry. It reports that all 17
  wallpaper groups can appear on surfaces, and that tilings which cannot fit in the flat plane, such as
  heptagonal ones, force surfaces to fold into saddle shapes. It adds a loose account in terms of energy
  sources and sinks. The evidence is anonymous reports, one enthusiast's trip reports and illustrations. No
  controlled experiment or quantitative model is given, and the authors say more theoretical work is needed.
  [QRI, 12 December 2016](https://qri.org/blog/hyperbolic-geometry-DMT)
- Caveat on sources. The material found is QRI's own blog and podcast. No independent replication of the
  contest result and no peer-reviewed validation of the tool was found. [search summary source: Wikipedia entry on QRI](https://en.wikipedia.org/wiki/Qualia_Research_Institute)

### Inferences
- OWN. Implementable now: the tracer bank. Trail is y := max or sum of x and λ y. Strobe is a held snapshot
  refreshed every 1/f seconds with an envelope. Replay is y := x + g · y delayed by d frames, which needs a
  ring of d stored frames. Colour pulse rotates hue by a half turn in a perceptual colour space at a set
  rate. The decoder for the contest's second entry is exactly the trail at about two seconds of persistence.
- OWN. A useful test follows from the cryptography result: a synthetic clip with a swept hidden word must
  become legible through the project's tracers at high intensity and stay illegible at intensity 0. That is
  a check of temporal integration that needs no rater.
- OWN. Strobe, replay and colour pulse at the rates in the pilot data are flashes in the range the
  photosensitivity rule is about. They need the guard and the flash count before anyone watches them.
- OWN. Implementable as an effect, not as science: "symmetry locking" as a blend between a texture and its
  folded copy under a wallpaper group, and a hyperbolic fold for the strongest setting. The essay gives no
  number for any of it.
- OWN. Not implementable as stated: the energy account, the "world-sheet" curvature claims and the
  distance-network model. They have no equations.

### Gaps
- The tool's source code was not found. Whether psychophysics.qri.org is still live was not checked.
- The pilot data's sample size per substance is not given beyond "small".
- The exact encoding of the winning cryptography entry is not published.

## 8. Cost, determinism and learned weights for each technique

### Takeaway
Everything in sections 1 to 4 and 6 to 7 runs without learned weights, and most of it fits a laptop's graphics
chip at 1080p if the simulations run at half or quarter resolution. The real constraint for this project is
not speed but the rule that the page matches the Python render: any technique with self-amplifying feedback
will diverge between graphics cards.

### Cited Findings
- The one measured speed found: a 2011 CPU implementation of multi-scale Turing patterns took about 2 seconds
  per 640 by 360 step with box blurs. [Softology blog](https://softologyblog.wordpress.com/2011/07/05/multi-scale-turing-patterns/)
- A graphics-card FFT in the browser is practical for convolution at 256 by 256 with half-float storage.
  [Reusser notebook](https://rreusser.github.io/notebooks/multiscale-turing-patterns)
- The Riesz pyramid was designed for real-time phase processing; the full complex steerable pyramid is about
  21 times overcomplete and costly. [Wadhwa et al. 2014](https://people.csail.mit.edu/nwadhwa/riesz-pyramid/)
- WebGL 2 can render to floating-point textures only through an extension. [MDN, EXT_color_buffer_float](https://developer.mozilla.org/en-US/docs/Web/API/EXT_color_buffer_float) (not opened this session)

### Inferences
All rows are OWN estimates. "Reads" are texture reads per output pixel per frame at the stated resolution.

| Technique | Passes per frame | Rough reads | Repeatable in Python | Same pixels across graphics cards | Learned weights |
|---|---|---|---|---|---|
| Closed-form planform in log-polar coordinates | 1 | 1 to 3 | yes | yes, within rounding | none |
| Driven Amari field, below threshold, quarter size | 16 to 32 small | about 10 full-size equivalent | yes | yes, it converges to one state | none |
| Amari or Wilson-Cowan field above threshold | same | same | yes with a seed | no, pattern chosen by rounding | none |
| Gray-Scott, 8 to 20 steps | 8 to 20 | 70 to 180 at full size | yes | no over long runs | none |
| Multi-scale Turing, 5 scales, quarter size | about 22 small per step | about 15 full-size equivalent per step | yes | no over long runs | none |
| Steerable bank with one round of contour feedback | about 20 full-size equivalent | about 180 | yes | yes while feedback gain is under one | none |
| Riesz-pyramid phase breathing | 15 to 25 small | about 40 | yes | yes, within rounding | none |
| Eidolon-style per-scale disarray | 10 to 15 small | about 30 | yes with a seed | yes, within rounding | none |
| Tracer bank (trail, strobe, replay, colour pulse) | 1 to 2, plus a frame ring for replay | 2 to 6 | yes | yes | none |
| Sparse snow | 1 | 1 | yes with a seed | yes if the hash uses integers | none |
| Adaptation afterimage | 1, plus one feedback texture | 2 | yes | yes, within rounding | none |
| Wallpaper or hyperbolic fold | 1 | 1 to 4, plus a loop | yes | yes, except at fold seams | none |
| Structure-tensor flow smoothing | 4 to 6 | 40 to 60 | yes | yes, within rounding | none |
| Convolutional sparse coding, quarter size, few dozen filters | tens | hundreds | yes | yes for a fixed iteration count | a small dictionary, trained from scratch |

- OWN. Float render targets, half-float filtering and the lack of a built-in FFT are the three WebGL 2 facts
  that shape the designs: prefer separable blurs and pyramids to FFTs, and keep state in half-float textures.
- OWN. A hash for noise should be built on integer arithmetic so that Python and the shader agree bit for
  bit. Sine-based hashes differ between cards.

### Gaps
- No frame time in this table is measured. The project's worker on the owner's computer would have to
  measure each one.
- No published WebGL 2 timings at 1080p on integrated graphics were found for any of these techniques.

## 9. Proposed new combinations (this researcher's own suggestions)

### Takeaway
Six buildable proposals follow, ordered by how well grounded they are and how cheaply they can be tested. The
strongest pair is a below-threshold driven neural field in cortical coordinates and phase-based breathing: both
have published mathematics, are cheap, return the input unchanged at zero, and can be held to the Python
reference. All of it is OWN, and none of it has been built, rendered or looked at.

### Cited Findings
- The grounding for each proposal is the cited material in the sections named beside it. No new sources here.

### Inferences

Every item below is OWN. "Falsify" names a result that would count against it. Build times assume the
project's Python-first, then-shader routine with tests and hashes, and are guesses.

**P1. Cortical resonance: a driven neural field below threshold (section 1).**
- What is built. Warp the frame into log-polar coordinates about a fixation point with the monopole map. Run
  the Amari field with the frame's contrast as input and μ/μc as the intensity control, in the linear or
  mildly saturating regime below μ0. Warp the response back and add it to the picture as a luminance
  modulation.
- What it should look like. At low settings, a faint emphasis of texture at one preferred scale that is fine
  near the centre and coarse toward the edges. Near the top of the range, ringing bands beside strong edges
  and after-image-like patterns at right angles to regular stripes, with fan-like and ring-like structure
  around the fixation point. Flat areas stay flat, because there is no drive there.
- Why it is grounded. It is the published MacKay and Billock-Tsou model family applied to a wider class of
  inputs, and the control is the same parameter whose increase gives spontaneous form constants in the
  Ermentrout-Cowan account.
- Falsify. (a) Technical: with the paper's funnel-plus-centre input the output must show the concentric
  after-image the paper reports; if not, the build is wrong. (b) Perceptual: if raters with experience find
  the eccentricity-scaled version no closer to their memory than a version with uniform scale, the cortical
  map adds nothing on a screen. (c) If the effect is only visible so close to threshold that noise takes
  over, the usable range is too narrow.
- Limits. The fixation point is assumed. The published model was never applied to photographs.
- Effort. About one week in Python with the paper's test inputs, one more for the shader.

**P2. Spontaneous planforms gated by the picture (section 1).**
- What is built. A closed-form planform in cortical coordinates, a sum of one, two or three cosines for
  stripes, squares and hexagons, with slowly drifting phases. Its amplitude is gated by the picture: stronger
  on low-contrast surfaces and weaker on detail. Its orientation is biased to be orthogonal, in cortical
  coordinates, to the local dominant orientation of the picture, following Billock and Tsou.
- What it should look like. Tunnels, funnels, spirals and honeycomb lattices lying over walls, sky and other
  plain surfaces, finer at the centre, and turning to avoid running parallel to strong lines in the scene.
- Why it is grounded. The planforms and the map are the Bressloff et al. result. The orthogonality bias is
  the one published finding about how a physical pattern steers such a hallucination.
- Falsify. Raters prefer an ungated, unbiased overlay, or cannot tell the difference. Reports of open-eye
  geometry may also describe patterns that follow surfaces in depth, which a retinotopic overlay cannot do;
  if raters say so consistently, the retinotopic model is the wrong one for open eyes.
- Limits. The gating rule (plain surfaces first) is my assumption with no source. Closed form is exactly
  repeatable and matches between Python and the page, which a simulated field above threshold does not.
- Effort. Three to five days.

**P3. Breathing and flowing by bounded phase modulation (sections 3 and 4).**
- What is built. A Riesz pyramid, or a small separable steerable pyramid. Each band's local phase is offset by
  a slow, smooth, seeded field, as in the formulas of section 4, with amplitude growing from the periphery
  inward as intensity rises. Output is input plus the difference between shifted and unshifted bands.
- What it should look like. Edges and textures swell and settle by a fraction of their own width, coarse
  structure by more than fine, with nothing tearing or smearing. The steady-advance variant makes surfaces
  seem to stream while staying in place.
- Why it is grounded. Local phase is how V1-like filters carry position, and phase change without
  displacement is known to be seen as motion. That grounds the mechanism of the illusion. It does not show
  that drug-induced drifting works this way.
- Falsify. In a matching task, people who know the effect choose the existing flow-field warp as closer. Or
  the quarter-turn bound makes the effect too small to see at fine scales at 1080p.
- Limits. The two patents in section 3 need the owner's attention before this is built.
- Effort. One to two weeks for the Riesz form, three for a full steerable pyramid in a shader.

**P4. Contour gain: orientation-energy feedback (section 3).**
- What is built. Orientation energy at four to six orientations and three to four scales. Divisive
  normalisation across orientations. Facilitation by blurring each orientation's energy along its own
  direction. Suppression by subtracting an isotropic blur of the same orientation. The ratio of new to old
  energy is applied as a gain to the band coefficients, and the picture is rebuilt. The result leaks into the
  next frame so the gain builds over time.
- What it should look like. Contours firmer and slightly extended past their ends, borders between textures
  outlined, uniform textures calmed, and faint streaks in noisy areas organised into short strokes. Objects
  look "over-defined". No faces, eyes or creatures.
- Why it is grounded. It is a feedforward shortcut through the two best-established V1 context effects,
  contour facilitation and iso-orientation suppression, as modelled by Zhaoping Li.
- Falsify. On her published test patterns the shortcut fails to rank the odd bar and the contour highest. Or
  on photographs the result cannot be told from an ordinary sharpening filter, in which case it is not worth
  its cost.
- Limits. Neither the model's author nor anyone else found here links it to hallucination. Any link to an
  Effect Index entry (acuity enhancement, pareidolia) would be this project's own claim.
- Effort. Two to three weeks.

**P5. Peripheral scramble: eccentricity-scaled disarray (section 3).**
- What is built. An eidolon-style displacement per scale, with reach growing in proportion to distance from
  the fixation point and zero at the centre, re-seeded slowly over time.
- What it should look like. The centre stays clear. Toward the edges, shapes keep their texture and rough
  place but lose exact form, so that things at the edge of view could be mistaken for something else.
- Why it is grounded. Peripheral vision pools features over regions that grow with eccentricity, and
  eidolons and metamers are the published ways to show what such pooling discards. The Effect Index has an
  entry for misreading things in the periphery, which the project's deliriant references lean on.
- Falsify. Raters do not associate it with the entry, or viewers who look around the frame see it simply as
  a blurry border, because the scramble does not follow their gaze.
- Effort. About one week.

**P6. Texture symmetry locking (sections 4 and 7).**
- What is built. Split the picture into a smooth base (shading and large shapes) and a detail layer. In
  regions the structure tensor marks as textured and not strongly edged, replace the detail by a blend of
  itself and its fold under a wallpaper group aligned to the local orientation. The blend weight is the
  control.
- What it should look like. Carpet, bark, foliage and gravel settle into mirrored, repeating motifs made of
  their own detail, while outlines and lighting stay as they were.
- Why it is grounded. Only weakly. It follows the Effect Index's description of the effect and the QRI idea
  of a lowered symmetry-detection threshold. Neither is a model of vision.
- Falsify. Raters judge it no closer than a plain mirror tile, or the seams of the fold are visible.
- Effort. Four days to a week. A hyperbolic fold for the top of the range adds a few days.

**Smaller additions to effects the project already has.**
- Tracers: add strobe and replay after the QRI tool, each behind the flash guard, and the hidden-word clip
  of section 7 as a rater-free test. Two to four days.
- Snow: a sparse, fast, single-pixel variant with the average settings Montoya et al. measured, beside the
  dense grain. One to two days.
- Afterimages: the adaptation state of section 4. Two to three days.

**A possible shared structure.** P1 to P4 share a frame: picture to cortical coordinates, to an orientation
and scale decomposition, to a small set of gains (lateral coupling, phase noise, contour gain, time
constants), back to a picture. A profile would then set a few gains with meanings in vision science instead of
many unrelated effect strengths. This is a direction, not a work order.

**Not proposed.** Reaction-diffusion and multi-scale Turing patterns as overlays: they look striking, have no
grounding beyond the shared Turing mechanism, and cannot be held to the Python reference. A learned sparse
dictionary: worth trying only after P4 shows what the untrained version cannot do.

### Gaps
- None of these has been rendered. Every "what it should look like" is a prediction from the mathematics.
- The falsifiers that need raters depend on the project's open question of how plausibility is rated.
- P1, P2 and P5 assume a fixation point and a viewing distance that a file on a screen does not have.
- Whether the patents in section 3 bear on P3 is a question for the owner and possibly a lawyer.
