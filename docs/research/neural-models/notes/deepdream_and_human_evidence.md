# DeepDream, its variants and its use as a simulation of hallucination: method and evidence from human participants

State of knowledge on 2026-12-01. Every source below was read on 2026-12-01 unless a bullet says otherwise.
Each finding gives the date of the thing it describes. Claims about resemblance to psychedelic experience are
tagged with their evidence type: **[participant ratings]**, **[authors' opinion]** or **[press description]**.
No dose amounts are recorded anywhere in these notes.

Reading notes on reliability:

- Papers were read through a fetch tool that summarises pages. Numbers below are as that tool reported them.
  Where the tool flagged an inconsistency inside a paper, the bullet says so. Check a number against the paper
  before it goes into a public document.
- Code facts (the DeepDream notebook, the Hallucination Machine's video script, licence files) were read
  directly from the raw files, so those are first-hand.

## 1. The method: how DeepDream works and what changes what it draws

### Takeaway

DeepDream is gradient ascent on the pixels of an input picture so that one layer of an image classifier
responds more strongly. Three tricks in the released code give it its look: a random shift each step,
steps scaled by the mean size of the gradient, and several passes from small to large ("octaves"). What it
draws is set by the layer (low layers give strokes and textures, high layers give object parts and animals),
by the training set (ImageNet gives animals and dogs, Places gives buildings), and by the objective (whole
layer, one channel, one neuron, one class, or features taken from a guide picture).

### Cited Findings

**Origin and idea**

- 2015-06-18. Mordvintsev, Olah and Tyka published "Inceptionism: Going Deeper into Neural Networks" on the
  Google Research blog. The method picks a target (a class, a layer, or whatever an input picture already
  excites) and changes the pixels by gradient ascent to strengthen that response.
  [Google Research blog](https://research.google/blog/inceptionism-going-deeper-into-neural-networks/)
- 2015-06-18. Starting from noise does not give recognisable pictures by itself. A prior that makes
  neighbouring pixels correlated (a natural-image prior) does.
  [Google Research blog](https://research.google/blog/inceptionism-going-deeper-into-neural-networks/)
- 2015-06-18. Feeding a photo in and asking the network to amplify what it already detects makes a feedback
  loop: a cloud that looks slightly like a bird becomes more bird-like each pass.
  [Google Research blog](https://research.google/blog/inceptionism-going-deeper-into-neural-networks/)
- 2015-06-18. The blog says lower layers give strokes and ornament-like patterns because they respond to
  edges and orientations, and higher layers give complex features or whole objects.
  [Google Research blog](https://research.google/blog/inceptionism-going-deeper-into-neural-networks/)
- 2015-06-18. The input picture biases what appears: horizon lines fill with towers and pagodas, rocks and
  trees become buildings, leaves attract birds and insects.
  [Google Research blog](https://research.google/blog/inceptionism-going-deeper-into-neural-networks/)
- 2015-06-18. Class-targeted examples in the blog: optimising from noise toward "banana" gives banana-like
  pictures. The "dumbbell" class always drew an arm holding it, which the authors read as a flaw in what the
  network learned. [Google Research blog](https://research.google/blog/inceptionism-going-deeper-into-neural-networks/)
- The Wikipedia article describes the result as a form of pareidolia: after enough repeats, even a picture
  without the sought features is changed until they appear. [Wikipedia, DeepDream](https://en.wikipedia.org/wiki/DeepDream)

**The released code, read directly (google/deepdream, `dream.ipynb`, July 2015)**

- Model: BVLC GoogLeNet from the Caffe model zoo (`bvlc_googlenet.caffemodel`), trained on ImageNet. Input
  is BGR with the mean (104, 116, 122) subtracted.
  [dream.ipynb](https://github.com/google/deepdream/blob/master/dream.ipynb)
- Objective: `objective_L2` sets the gradient at the target layer equal to the layer's own activations. That
  is gradient ascent on half the squared L2 norm of the layer, so everything already active gets stronger.
  [dream.ipynb](https://github.com/google/deepdream/blob/master/dream.ipynb)
- One step (`make_step`), defaults `step_size=1.5`, `end='inception_4c/output'`, `jitter=32`, `clip=True`:
  1. Roll the picture by a random whole-pixel shift between -32 and +32 on each axis (wrap-around).
  2. Forward to the target layer, set the objective's gradient there, backward to the pixels.
  3. Add `step_size / mean(|g|) * g` to the picture. The step is scaled by the mean absolute gradient, so
     each step moves pixels by about 1.5 levels on average whatever the layer.
  4. Roll back, then clip to the valid 0 to 255 range.
  [dream.ipynb](https://github.com/google/deepdream/blob/master/dream.ipynb)
- Octaves (`deepdream`), defaults `iter_n=10`, `octave_n=4`, `octave_scale=1.4`: the base picture is shrunk
  three times by 1/1.4 with linear interpolation. Ascent starts on the smallest. After each octave the
  "detail" (dreamed picture minus that octave's base) is kept, enlarged, and added to the next larger base.
  So 4 octaves of 10 steps is 40 network evaluations a picture at defaults.
  [dream.ipynb](https://github.com/google/deepdream/blob/master/dream.ipynb)
- The notebook lists its three "tricks" as: random jitter, normalised step size, several scales. It has no
  other regulariser (no total variation, no blur). [dream.ipynb](https://github.com/google/deepdream/blob/master/dream.ipynb)
- Layers: the notebook says higher layers produce complex features and lower ones enhance edges and
  textures, "giving the image an impressionist feeling", with `inception_3b/5x5_reduce` as the low example.
  [dream.ipynb](https://github.com/google/deepdream/blob/master/dream.ipynb)
- Zoom loop: feed the output back in after a small zoom (scale coefficient `s = 0.05` a frame, by affine
  transform about the centre). After some frames the first picture no longer matters, and noise works as a
  start. The notebook says some patterns fire more often than others, "suggestive of basins of attraction".
  [dream.ipynb](https://github.com/google/deepdream/blob/master/dream.ipynb)
- Guided dreaming (`objective_guide`): run the guide picture to the target layer (the example uses
  `inception_3b/output`) and keep its features. At each step, for every position in the current picture's
  feature map, find the guide position with the largest dot product, and set the gradient to that guide
  feature vector. The dream then grows the guide's textures where they fit best.
  [dream.ipynb](https://github.com/google/deepdream/blob/master/dream.ipynb)
- The notebook notes the network was trained on 224 by 224 pictures, so a large guide should be shrunk for
  the network to pick up its features. [dream.ipynb](https://github.com/google/deepdream/blob/master/dream.ipynb)
- The notebook names the MIT Places model as the source of many of the blog's visuals and suggests other
  model-zoo networks. [dream.ipynb](https://github.com/google/deepdream/blob/master/dream.ipynb)

**Which network, and why dogs**

- The blog's architectural dreams came from a network trained on MIT Places, labelled "Places205-GoogLeNet".
  The cloud-to-animal examples used a network "trained mostly on images of animals".
  [Google Research blog](https://research.google/blog/inceptionism-going-deeper-into-neural-networks/)
- BVLC GoogLeNet is a replication of the GoogLeNet paper's model, trained 60 epochs, 68.7% top-1 and 88.9%
  top-5 on the ImageNet validation set. [BVLC model readme](https://github.com/BVLC/caffe/blob/master/models/bvlc_googlenet/readme.md)
- The 1,000-class ImageNet competition subset holds 120 dog breeds, and commentators give this as the reason
  DeepDream draws dog faces: the network spent much of its capacity telling dogs apart. I read this through a
  search summary of the Rhizome essay and a Mainz paper. Both pages refused a direct fetch.
  [Rhizome](https://rhizome.org/editorial/9591)
- A PyTorch re-implementation shows the same network (ResNet-50) trained on the two sets side by side:
  ImageNet weights give "more animal features", Places365 weights give "human built stuff".
  [gordicaleksa/pytorch-deepdream](https://github.com/gordicaleksa/pytorch-deepdream)

**What each depth draws, as stated by people who ran it**

| Source | Low layer | Middle layer | High layer |
|---|---|---|---|
| Suzuki et al. 2017 (BVLC GoogLeNet layer names) | `conv2/3x3`: geometric, kaleidoscopic patterns | `inception_3b/output`: parts of objects | `inception_4d/pool`: categorical features (animals) |
| DeepDream notebook 2015 | `inception_3b/5x5_reduce`: edges and textures | | default `inception_4c/output`: complex features |
| TensorFlow tutorial (InceptionV3) | early `mixed` layers: edges, shapes, textures | `mixed3`, `mixed5` are the tutorial's choice | deeper `mixed` layers: eyes, faces |

Sources: [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081),
[dream.ipynb](https://github.com/google/deepdream/blob/master/dream.ipynb),
[TensorFlow tutorial](https://www.tensorflow.org/tutorials/generative/deepdream).

**Variants that change what is drawn**

- 2017-11-07. Distill's "Feature Visualization" (Olah, Mordvintsev, Schubert) names the objectives: one
  neuron at one position, one whole channel, a whole layer (this is DeepDream), a class logit before softmax,
  a class probability after softmax. Logits give better pictures than probabilities, because a probability
  can be raised by pushing other classes down. [Distill](https://distill.pub/2017/feature-visualization/)
- 2017-11-07. Distill groups regularisers into three families. Frequency penalties: total variation, a blur
  each step, bilateral filtering. Transformation robustness: random jitter, scale and rotation each step.
  Learned priors: a generative model that keeps the picture realistic.
  [Distill](https://distill.pub/2017/feature-visualization/)
- 2017-11-07. Distill's own transformation settings: pad 16 px, jitter up to 16 px, scale by one of
  1, 0.975, 1.025, 0.95, 1.05, rotate by a whole degree from -5 to 5, jitter again up to 8 px, crop.
  [Distill](https://distill.pub/2017/feature-visualization/)
- 2017-11-07. Distill optimises in a colour-decorrelated Fourier basis with frequencies scaled to equal
  energy (preconditioning), 2,560 steps of Adam at learning rate 0.05. It names strided convolutions and
  pooling as a cause of checkerboard, high-frequency patterns in the gradient.
  [Distill](https://distill.pub/2017/feature-visualization/)
- 2017-11-07. Distill adds a diversity term (penalise cosine similarity between Gram matrices of several
  visualisations) and shows that sums of neurons give blended features.
  [Distill](https://distill.pub/2017/feature-visualization/)
- TensorFlow's tutorial version: InceptionV3 with ImageNet weights, loss is the mean activation of each
  chosen layer, summed over layers. The gradient is divided by its standard deviation plus 1e-8. Step size
  0.01 on pictures scaled to -1..1. Five octaves at scale 1.3 (exponents -2 to 2). For large pictures the
  gradient is computed in 512 px tiles after a random roll, which hides tile seams.
  [TensorFlow tutorial](https://www.tensorflow.org/tutorials/generative/deepdream)
- Class-targeted dreaming in code: the Hallucination Machine's script carries an objective that, at a class
  layer, sets the gradient to minus the activations and adds 1 at the wanted class index. Its comment credits
  a 2015 forum thread. [ksk-S/DeepDreamVideoOpticalFlow, dreamer.py](https://github.com/ksk-S/DeepDreamVideoOpticalFlow/blob/master/dreamer.py)
- Channel control in a maintained tool: neural-dream (PyTorch, 2020) takes a list of channels for a layer,
  or picks the strongest, weakest or most average channels by activation, once or at every octave step. It
  also offers Laplacian-pyramid gradient scaling, Adam or L-BFGS, and several layers with weights.
  [ProGamerGov/neural-dream](https://github.com/ProGamerGov/neural-dream)
- 2017-03-29. A hardware write-up ran the TensorFlow example on the "Inception 5h" model with a single
  channel as target (channel 139 of `mixed4d_3x3_bottleneck_pre_relu`) and reported that the choice of
  channel changed the picture but not the time. [SVDS](https://www.svds.com/?p=9819)
- 2024-01-03. Suzuki, Seth and Schwartzman replaced direct pixel ascent with ascent through a generator
  network (after Nguyen et al. 2016), which keeps outputs photo-realistic. Section 3 has the details.
  [Frontiers in Human Neuroscience](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2023.1159821/full)

### Inferences

- An engineer can reproduce the 2015 method from five numbers and a layer name: step 1.5, jitter 32,
  10 steps, 4 octaves, scale 1.4, `inception_4c/output`, on BVLC GoogLeNet with BGR mean subtraction.
- The L2 objective has no notion of "what to draw". It strengthens whatever the layer already sees. The look
  is therefore a property of the weights, which is why changing the training set changes the content.
- The jitter is a wrap-around roll. On a panorama this happens to respect the left-right seam, but this is
  my reading of the code, not something the authors state.
- For sensorium, which requires repeatable renders, the random jitter would have to come from the
  renderer's seeded stream. Bit-exact results from a convolutional network across machines are not
  guaranteed by any source read here, so exact hashes for a DeepDream effect are an open risk, not a known
  property.

### Gaps

- The exact count of dog classes and the "ILSVRC became a dog contest" remark were read through a search
  summary. The Rhizome page returned an error on direct fetch.
- I did not open the original GoogLeNet paper or the Places205 model page.
- Named class-visualisation work from 2015 (for example bilateral-filter class pictures) was not opened this
  session, so it is not cited.
- The licence line of the TensorFlow tutorial page was not visible in the fetched text.

## 2. The Hallucination Machine (Suzuki, Roseboom, Schwartzman and Seth, 2017)

### Takeaway

The Hallucination Machine is the 2015 DeepDream code run on each frame of a 4K panoramic video at a high
GoogLeNet layer, with the previous frame's dream carried forward along optical flow in moving areas, shown
in a headset. Twelve people rated it far above the plain video on patterns, imagery and strangeness. Its
likeness to psilocybin rests on a cross-study comparison with fifteen other people in which most items
"showed no evidence of a difference", and it did not reproduce distorted time.

### Cited Findings

**How DeepDream was modified**

- 2017-11-22 (Scientific Reports 7, 15982). The network is described as a deep convolutional network
  trained on 1,000 ImageNet categories. Layer names match BVLC GoogLeNet.
  [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081)
- The experiments used one setting: layer `inception_4d/pool`, 3 octaves, octave scale 1.8, 32 iterations,
  jitter 32, zoom 1, step size 1.5. That is 96 network evaluations a frame.
  [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081)
- No class was chosen by hand. The fetched text says the content follows what the layer already responds to
  in each input. [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081)
- A lower layer (`conv2/3x3`) and a middle layer (`inception_3b/output`) appear in a figure and two
  supplementary videos with the same other settings. Neither was shown to participants.
  [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081)
- Source footage: the university campus, filmed with a Point Grey Ladybug 3 panoramic camera at 16 frames a
  second, 4096 by 2048. Display: Oculus Rift DK2 with head tracking, a Unity3D player, seated viewers with
  three rotational degrees of freedom, and a blind spot of about 33 degrees at the bottom of the sphere.
  [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081)
- The paper gives blending ratios of 0.9 for moving areas and 0.1 for the static background, and does not
  name the optical-flow algorithm. [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081)
- The paper describes no change to DeepDream for spherical geometry. Frames were processed as flat pictures.
  [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081)

**How frames were kept steady, read directly from the released code**

The authors' code is `ksk-S/DeepDreamVideoOpticalFlow` (MIT licence, 2017), modified from
`samim23/DeepDreamAnim` and `graphific/DeepDreamVideo`.
[Repository](https://github.com/ksk-S/DeepDreamVideoOpticalFlow). For each new frame it does this:

1. Compute dense optical flow between the previous and current *input* frames in greyscale with OpenCV's
   Farneback method (`pyr_scale=0.5, levels=3, winsize=15, iterations=3, poly_n=5, poly_sigma=1.2`).
2. Take the previous frame's "hallucination difference": the blend of previous input and previous dreamed
   frame at ratio `blendflow`, minus the previous input. This equals `blendflow` times (dream minus input).
3. Warp that difference along the flow with `cv2.remap` (linear) and add it to the current input frame.
4. Build a motion mask: flow magnitude, min-max normalised to 0..255 within the frame, thresholded at
   `flowthresh` to a binary mask.
5. Inside the mask use the flow-carried picture from step 3. Outside it use
   `(1 - blendstatic) * current input + blendstatic * previous dreamed frame`, not warped.
6. Run DeepDream on the combined picture.

Source for all six steps: [dreamer.py](https://github.com/ksk-S/DeepDreamVideoOpticalFlow/blob/master/dreamer.py).

- Code defaults are `blendflow` 0.75 and `blendstatic` 0.1, layer `inception_4c/output`. The paper's run
  used 0.9 and 0.1. [dreamer.py](https://github.com/ksk-S/DeepDreamVideoOpticalFlow/blob/master/dreamer.py)
- There is no occlusion mask, no forward-backward flow check and no smoothing in feature space in this code.
  [dreamer.py](https://github.com/ksk-S/DeepDreamVideoOpticalFlow/blob/master/dreamer.py)
- Large frames: a `--divide` option splits a frame into tiles of at most a set width and height, dreams each
  tile and joins them, because GPU memory caps picture size. Division is skipped on the small early octaves.
  [README](https://github.com/ksk-S/DeepDreamVideoOpticalFlow/blob/master/README.md)
- The script can cycle through a list of layers frame by frame and accepts a guide picture.
  [dreamer.py](https://github.com/ksk-S/DeepDreamVideoOpticalFlow/blob/master/dreamer.py)

**Experiment 1: ratings (evidence type: participant ratings)**

- 12 participants (mean age 21.1, 7 women), within-subject, Hallucination Machine video against the
  unaltered video, order counterbalanced. Each video ran 3 minutes and was shown twice.
  [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081)
- Questionnaire: a modified Altered States of Consciousness questionnaire on visual analogue scales with 17
  items labelled intensity, mood, ego, arousal, strange, vivid, time, space, muddle, merge, control, spirit,
  peace, float, past, imagery, patterns. [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081)
- **[participant ratings]** Hallucination Machine against control, paired tests, df 11:

| Item | t(11) | Cohen's d | BF10 | Survives Bonferroni |
|---|---|---|---|---|
| patterns | 13.70 | 3.96 | 389,022 | yes |
| imagery | 9.80 | 2.83 | 18,187 | yes |
| strange | 7.44 | 2.15 | 1,721 | yes |
| space | 7.01 | 2.02 | 1,057 | yes |
| vivid | 5.25 | 1.15 | 122.1 | yes |
| arousal | 4.39 | 1.27 | 37.58 | yes |
| intensity | 4.19 | 1.21 | 28.09 | yes |
| muddle | 3.18 | 0.92 | 6.61 | no |
| spirit | 2.72 | 0.78 | 3.38 | no |
| ego | 2.67 | 0.77 | 3.16 | no |

  Mood, time, merge, control, peace, float and past showed no evidence of a difference from the plain video.
  The fetch tool noted that the paper's text says eight items were significant while its table shows seven.
  [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081)
- **[participant ratings, cross-study]** Comparison with psilocybin used published ratings from 15 other
  people (Muthukumaraswamy et al. 2013) and independent-samples Bayesian t-tests, df 25. Intensity was the
  only item with BF10 above 3 (3.40), with the Hallucination Machine rated lower. Patterns (2.55) and
  strange (2.99) were just under that line. No item survived Bonferroni correction. Vivid, time, space,
  muddle, peace and past leaned toward no difference.
  [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081)
- **[authors' opinion]** From this the authors describe the experience as qualitatively similar to the
  psilocybin state on the visual items. They list as limits that psilocybin was not given to the same
  people, that viewers could only turn their heads, and that one parameter set was tested.
  [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081)

**Experiment 2: time (what it failed to reproduce)**

- 22 recruited, 21 analysed. Participants held a button for 1, 2 or 4 seconds on cue while watching each
  video, in 12 blocks of 3 minutes. [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081)
- **[participant behaviour]** Video type had no effect on produced intervals (BF10 0.194, p 0.498).
  Rated duration and speed of time also showed evidence of no difference (BF10 0.278 and 0.281).
  [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081)
- **[participant ratings]** Presence was lower during the Hallucination Machine (t(20) 3.71, d 0.81), and
  attention leaned lower (d 0.62). The fetch tool noted that one figure caption in the paper states the
  reverse of the text. [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081)
- **[authors' opinion]** The authors conclude that hallucinatory visuals alone may not be enough to distort
  time, and that the drug's wider effects may be needed.
  [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081)

**Availability**

- Code is public (above). Three supplementary videos show the high-layer and low-layer versions. Data are
  on request from the authors. [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081)

### Inferences

- With `blendstatic` 0.1 the still background is rebuilt almost from scratch on every frame, because 90% of
  what DeepDream starts from there is the clean input. Stability in still areas then depends on DeepDream
  converging to similar content from similar input, not on carry-over. Only moving areas carry 90% of the
  previous dream.
- The motion mask is normalised per frame, so its threshold is relative to the fastest motion in that frame.
  A frame with one fast object treats everything else as still.
- The items that separated the Hallucination Machine from plain video are broad ("patterns", "imagery",
  "strange"). They show that viewers saw something pattern-filled and odd. They do not test whether its
  forms match psychedelic forms.
- The psilocybin comparison is absence of evidence between two small groups (12 and 15) from different
  studies. It supports "not shown to differ on most items", which is weaker than "shown to be alike".
- The time result and the lower presence rating are the paper's own evidence of what a video filter cannot
  reproduce.

### Gaps

- The supplementary PDF with implementation detail was not opened.
- The paper says ILSVRC 2010 categories (as fetched). BVLC GoogLeNet is usually described as trained on the
  2012 set. I could not settle which is right.
- Exact wording of the 17 questionnaire items was not captured.

## 3. Follow-ups: the same group, other labs, and VR "psychedelic simulation" through 2026

### Takeaway

Since 2017 one Italian-led line of work has reused the Hallucination Machine recipe almost unchanged (GoogLeNet
`inception_4d/pool`, flow blending 0.9 and 0.1) in four studies of 20 to 52 people, measuring EEG, thinking
tasks and broad altered-state ratings, never likeness to drug visuals. The Sussex group's 2024 paper is the
only one that maps network settings onto kinds of hallucination and checks them with people who had the
hallucinations. The VR projects sold as psychedelic-like that are not from these groups (Psyrreal, Isness)
use hand-built real-time graphics, not DeepDream.

### Cited Findings

**Suzuki, Seth and Schwartzman 2024: settings mapped to hallucination types**

- Published 2024-01-03, Frontiers in Human Neuroscience 17:1159821, "Modelling phenomenological differences
  in aetiologically distinct visual hallucinations using deep neural networks". Article licence CC BY 4.0.
  [Frontiers](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2023.1159821/full)
- Model: a classifier (CaffeNet, an AlexNet variant trained on ImageNet, layers conv1 to conv5 and fc6 to
  fc8) coupled to a deep generator network (Dosovitskiy and Brox, GAN-trained), the arrangement of Nguyen
  et al. 2016. [Frontiers](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2023.1159821/full)
- Three settings were varied:
  1. Veridicality: ascent through the generator ("GenerativeAM", realistic output) or directly on pixels
     ("ClassicalAM", which the authors say is identical to their 2017 DeepDream simulations).
  2. Spontaneity: the error function. "Fixed" drives one target neuron whatever the input (content appears
     unprompted). "Deep-Dream" amplifies what the input already excites (content grows out of the scene).
     "Winner-take-all" drives the single most active neuron and is the benchmark for normal perception.
  3. Complexity: target layer `conv4` (simple forms) or `fc8` (objects and categories).
  The number of iterations (10 to 1,000) sets strength. Charles Bonnet simulations also blur the centre of
  the input. [Frontiers](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2023.1159821/full)

| Hallucination type | Generator prior | Error function | Layer | Extra |
|---|---|---|---|---|
| Normal perception (benchmark) | yes | winner-take-all | fc8 | |
| Parkinson's and Lewy body, complex | yes | fixed | fc8 | |
| Parkinson's and Lewy body, simple | yes | fixed | conv4 | text only |
| Charles Bonnet, complex | yes | fixed | fc8 | centre blurred |
| Charles Bonnet, simple | yes | fixed | conv4 | centre blurred |
| Psychedelic, complex | no | Deep-Dream | fc8 | |
| Psychedelic, simple | no | Deep-Dream | conv4 | |

  The fetch tool noted that the paper's Table 1 seems to swap the layer entries of the two psychedelic rows
  against its text. The table above follows the text.
  [Frontiers](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2023.1159821/full)
- Realism by Inception Score over 32 inputs: inputs 28.54, benchmark 22.59, neurodegenerative 19.92, Charles
  Bonnet complex 22.40, Charles Bonnet simple 6.68, psychedelic complex 5.52, psychedelic simple 3.42. This
  scores how photo-like a picture is, not how like a hallucination.
  [Frontiers](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2023.1159821/full)
- **[participant ratings]** Online survey of people who had taken a classic psychedelic in the past 12
  months: 81 recruited, 77 analysed, against a planned 200. They chose which synthetic pictures best matched
  their experience, between the ClassicalAM (DeepDream-type) and GenerativeAM (realistic) sets, and could
  skip. ClassicalAM was chosen above chance for complex hallucinations, t(76) = 13.02, and for simple ones,
  t(76) = 12.26. Preference for higher iteration counts rose with the reported strength of the experience
  (r = 0.33 complex, r = 0.31 simple).
  [Frontiers](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2023.1159821/full)
- **[participant ratings]** Clinical interviews: 22 people (9 Parkinson's, 3 Lewy body, 10 Charles Bonnet,
  mean age 67). About 92% of the neurodegenerative group and 90% of the Charles Bonnet group called their
  hallucinations real-looking. They chose only GenerativeAM pictures. Rated realism of the experience was
  higher in the clinical group than in the psychedelic group (means 8.3 against 3.2, t(58) = 9.505).
  [Frontiers](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2023.1159821/full)
- **[authors' opinion]** The authors say the simple psychedelic pictures hold many geometric shapes, colours
  and patterns and resemble commonly reported simple psychedelic hallucinations.
  [Frontiers](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2023.1159821/full)
- Limits the authors state: small samples, a fixed target neuron always gives the same content, the
  classifier's limited categories hurt reconstruction, such networks are not biologically plausible, and the
  simulations do not map onto disease mechanisms. Data are on OSF (osf.io/qu8xe and osf.io/nr4ke).
  [Frontiers](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2023.1159821/full)

**Greco, Gallitto, D'Alessandro and Rastelli 2021: EEG**

- Published 2021-06-30, Entropy 23(7):839. 20 people watched a 120-second film clip and then its DeepDream
  version, always in that order, with 27-electrode EEG.
  [Entropy](https://www.mdpi.com/1099-4300/23/7/839)
- Video recipe: GoogLeNet `inception_4d/pool`, 3 octaves, scale 1.8, 16 iterations, jitter 32, zoom 1,
  step 1.5, flow threshold 6, flow blending 0.9, background blending 0.1, following Suzuki et al.
  [Entropy](https://www.mdpi.com/1099-4300/23/7/839)
- Results: higher frontal multiscale permutation entropy for the DeepDream clip (weighted version p 0.036,
  mean d 0.60), lower frontal complexity on the Jensen-Shannon measure (p 0.043), higher gamma-band global
  functional connectivity (p 0.016, d 0.59). Lempel-Ziv complexity did not differ.
  [Entropy](https://www.mdpi.com/1099-4300/23/7/839)
- **[authors' opinion]** No questionnaire was given. The claim that the clip mimics psychedelic experience
  rests on likeness of the EEG measures to published drug findings. The order was fixed and there was one
  clip. [Entropy](https://www.mdpi.com/1099-4300/23/7/839)

**Rastelli, Greco, Kenett, Finocchiaro and De Pisapia 2022: cognitive flexibility**

- Published 2022-03-07, Scientific Reports 12:4027. 52 students, within-subject, order counterbalanced. Six
  50-second panoramic nature clips (2732 by 1366, 20 frames a second) and their DeepDream versions in an
  Oculus Rift. Same recipe as Greco 2021.
  [Rastelli et al. 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8901713)
- **[participant ratings]** Brief altered-states questionnaire, DeepDream against original: strange d 2.85,
  imagery d 2.63, patterns d 1.79, muddle d 1.03, space d 0.81, spirit d 0.50, intensity d 0.46, vivid
  d 0.45. [Rastelli et al. 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8901713)
- Tasks: no difference in Stroop accuracy or reaction time, or in the share of unique answers on the
  alternative-uses task (65.5% against 59.8%, p 0.132). Differences appeared in derived measures: semantic
  networks with shorter paths and more robustness after DeepDream, a smaller automatic-process amplitude in
  a conflict model (p 0.012, d 0.51), and more entropy in mouse paths on incongruent trials (d 0.20 to 0.24).
  [Rastelli et al. 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8901713)
- Limits stated: one parameter set, a limited stimulus set, group-level networks, new analysis methods.
  [Rastelli et al. 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8901713)

**Greco, Rastelli, Ubaldi and Riva 2025**

- Published 2025-01-24, Consciousness and Cognition (preprint 2024-07-22). Panoramic videos and their
  DeepDream versions in VR. Task-switching costs were lower after the DeepDream videos. Word and sentence
  association tasks did not differ. Drawing performance changed. Read from the two abstracts as indexed
  by Europe PMC. [Journal article, doi 10.1016/j.concog.2025.103808](https://doi.org/10.1016/j.concog.2025.103808),
  [preprint](https://www.biorxiv.org/content/10.1101/2024.07.17.603874v1)
- A search summary of the preprint gives 47 participants. I could not open the full text (the server
  refused). [bioRxiv PDF](https://www.biorxiv.org/content/10.1101/2024.07.17.603874.full.pdf)

**Brizzi, Pupillo, Rastelli, Greco and others 2025: "Cyberdelics"**

- Published online 2025-05-23, Dialogues in Clinical Neuroscience 27(1):1-12,
  doi 10.1080/19585969.2025.2499459. 50 healthy adults, within-subject, random order. A 10-minute 360-degree
  relaxation video of a garden and the same video processed with DeepDream.
  [EurekAlert release](https://www.eurekalert.org/news-releases/1101311)
- **[press description of participant measures]** After the DeepDream video, answers on the alternative-uses
  task were more flexible and semantically distant, and Stroop performance improved. Both videos lowered
  anxiety and heart rate about equally. The DeepDream video was rated more absorbing and less fluent. Some
  viewers reported nausea, visual fatigue and disorientation.
  [PsyPost](https://www.psypost.org/cyberdelics-virtual-reality-can-replicate-cognitive-effects-of-psychedelics-new-study-finds/)
- **[authors' opinion]** The senior author said it still has to be checked whether these effects match those
  of the drugs at the level of the brain, and that more control conditions are needed to separate the
  hallucinatory visuals from VR and from the video's content.
  [PsyPost](https://www.psypost.org/cyberdelics-virtual-reality-can-replicate-cognitive-effects-of-psychedelics-new-study-finds/)

**A trial comparing DeepDream VR with a psychedelic directly**

- A Yale study page (IRB number 2000038121, page updated in 2026) describes a comparison of the subjective
  experience of a DeepDream VR simulation with that of a standard psychedelic session. Participants watch
  one plain VR video and two simulation videos and fill in questionnaires. No results, registry number or
  status are given. [Yale trial page](https://medicine.yale.edu/trial/psychedelic-virtual-reality)

**VR projects that do not use DeepDream**

- Psyrreal (Kaup and others, Frontiers in Psychiatry, March 2023): built in Unreal Engine 4.27 with
  Blueprint scripting. Nineteen hand-built levels of about 30 seconds to 2 minutes with colour and sharpness
  enhancement, after-images, drifting and morphing, closed-eye geometry, tunnels, light scenes and a body
  sphere, plus a soundtrack. The paper mentions no DeepDream. The software is offered on request under a
  Creative Commons non-commercial licence. [Psyrreal paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC10022432)
- **[participant ratings]** Psyrreal's likeness check: 7 people with long experience of two classic
  psychedelics. 5 of 7 rated at least one scene visually "very similar" (4 on a 0 to 5 scale). 6 rated the
  bodily sensations very similar. [Psyrreal paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC10022432)
- Psyrreal's feasibility study: 13 enrolled with mild to moderate depression, open label, no control group.
  Depression scores fell at two weeks (n 10, p 0.007, Hedges' g 1.046). Mystical-experience, ego-dissolution
  and insight scores did not change significantly. Four reported passing nausea. The authors say it is not an
  exact replication of psychedelic effects. [Psyrreal paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC10022432)
- Isness-D (Glowacki and others, Scientific Reports, May 2022): a fork of the open-source Narupa molecular
  framework. Groups in VR see each other as glowing bodies with soft edges and share a live molecular
  simulation run by OpenMM. No neural network draws the visuals.
  [Isness-D paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC9149675)
- **[participant ratings, cross-study]** Isness-D: 75 analysed, 58 with questionnaires, no control. Scores
  on four scales (mystical experience, ego dissolution, communitas, inclusion of community in self) were
  statistically indistinguishable from some published psychedelic studies and lower than others. These
  scales measure self and connection, not visuals. [Isness-D paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC9149675)
- SoundSelf: a search found a dissertation and a developer-commissioned pilot. Its visuals respond to the
  user's voice. I found no peer-reviewed description of how they are generated and no likeness ratings.
  [Developer's research page](https://entheodigital.squarespace.com/research/sham-vs-ss)

**Other modelling proposals without participants**

- 2020-12-12. Schartner and Timmermann (Neuroscience of Consciousness) cite DeepDream as prior work and
  propose two other routes for one short-acting psychedelic's visuals: removing or perturbing the noise
  inputs of StyleGAN, and style transfer with the style weight standing for strength. They call these
  speculative and present no new participant data. **[authors' opinion]**
  [Schartner and Timmermann 2020](https://academic.oup.com/nc/article/2020/1/niaa024/6017183)
- 2017. Keshavan and Sudarshan (Schizophrenia Research) proposed DeepDream-like networks as a model of
  aberrant salience in psychosis. **[authors' opinion]**
  [Record of the paper](https://www.aminer.cn/pub/5c0f8142da562944ac87b804/deep-dreaming-aberrant-salience-and-psychosis-connecting-the-dots-by-artificial-neural)
- 2025. A conference abstract (Kanaan and others, University of Ottawa) used a language model to describe
  form constants in 40 psychedelic artworks and 40 other pictures and found the two sets separate in
  embedding space. No participants and no DeepDream.
  [CCN 2025 abstract](https://2025.ccneuro.org/abstract_pdf/Kanaan_2025_Quantifying_Psychedelic_Visual_Phenomena_An_AI-Driven.pdf)

### Inferences

- Every DeepDream participant study after 2017 used the high layer that draws animal parts. The low-layer
  "geometric" version has been shown to people only as still pictures in the 2024 survey (as conv4 of a
  different network).
- The 2024 paper's own model says DeepDream-type output fits psychedelic hallucination and does not fit the
  realistic hallucinations of Parkinson's, Lewy body dementia or Charles Bonnet syndrome. For sensorium's
  deliriant profiles, whose reported hallucinations are of realistic people and objects, the paper's logic
  points to a generator-based method and away from DeepDream. This is my extension, the paper did not study
  deliriants.
- The cognitive findings are mostly in derived measures, with the standard task scores unchanged, and come
  from overlapping authors. They say little about visual likeness either way.
- Hand-built VR (Psyrreal) got likeness ratings from only seven people, so neither approach has a strong
  rating base.

### Gaps

- Full texts of Greco 2025 and Brizzi 2025 could not be opened, so their DeepDream settings, questionnaire
  numbers and effect sizes are missing.
- The Yale study's status, registry entry and results were not found.
- The fetch tool gave two sets of "veridicality" means for the 2024 survey that do not obviously agree
  (7.8 and 6.0 in one place, 3.2 in another). Check the paper.
- The 2024 paper's code availability and whether its survey was preregistered were not confirmed (the
  planned sample of 200 suggests a plan existed).
- I did not find the "Soundself" visuals method, nor any peer-reviewed VR psychedelic-simulation study from
  2026 beyond the Yale page.

## 4. Studies that compared DeepDream imagery with reports from people who had used psychedelics

### Takeaway

Two studies with numbers exist, both from the Sussex group. In 2017, 12 people's ratings of the DeepDream
video were set against 15 other people's ratings under psilocybin and mostly not shown to differ. In 2024,
77 recent psychedelic users picked DeepDream-type pictures over photo-realistic generator pictures as closer
to their experience. Neither asked how close DeepDream is in absolute terms or against other rendering
methods.

### Cited Findings

| Study | Who | What they judged | Scale | Result | Evidence type |
|---|---|---|---|---|---|
| Suzuki et al. 2017, Exp. 1 | 12 viewers, against 15 people from an earlier psilocybin study | A 3-minute panoramic DeepDream video | 17-item altered-states questionnaire | One item differed (intensity, BF10 3.40, lower for the video). No item survived correction. | participant ratings, cross-study |
| Suzuki, Seth, Schwartzman 2024 | 77 people who had used a classic psychedelic in the past year | Still pictures: DeepDream-type against generator-type | Forced choice with skip | DeepDream-type chosen above chance, t(76) 13.02 (complex) and 12.26 (simple). Strength of experience against preferred iteration count r 0.33 and 0.31. | participant ratings |
| Psyrreal validation 2023 (not DeepDream) | 7 experienced users | Hand-built VR scenes | 0 to 5 likeness | 5 of 7 gave some scene a 4 | participant ratings |

Sources: [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081),
[Suzuki et al. 2024](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2023.1159821/full),
[Psyrreal paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC10022432).

- The studies in section 3 by Greco, Rastelli, Brizzi and colleagues compared DeepDream video with the
  plain video only. None asked people with psychedelic experience to rate likeness.
  [Entropy 2021](https://www.mdpi.com/1099-4300/23/7/839),
  [Rastelli et al. 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8901713)
- A University of Tartu thesis (2023) is reported by a search summary to have compared psychedelic
  experiences with ratings of network feature visualisations and found no correlation between overall
  intensity of the experience and the ratings. I could not open it.
  [Thesis file](https://dspace.ut.ee/bitstreams/638c591f-9c44-41ef-9070-c7919d20f7e7/download)
- The Wikipedia article states that the resemblance to hallucinations under two classic psychedelics
  suggests a functional likeness between networks and visual cortex. **[press description]**
  [Wikipedia, DeepDream](https://en.wikipedia.org/wiki/DeepDream)

### Inferences

- On this evidence the claim "DeepDream looks like psychedelic vision" is supported at the level of "users
  prefer it to realistic synthetic pictures" (n 77) and "not shown to differ from one drug's ratings on
  broad items" (n 12 against 15). It has not been rated against other replication methods, against artists'
  replications, or item by item against named visual effects.
- The 2024 forced choice had only two families to choose from. A preference for the unrealistic family may
  reflect that psychedelic visuals are not photo-realistic, more than that they look like DeepDream.
- Under the project's own standing words, a DeepDream effect could be called "described" (in cited papers)
  and nothing stronger. No source gives grounds for "matched" or "rated" for any particular setting.

### Gaps

- No study found with blind ratings of DeepDream video by people with psychedelic experience.
- No study found that compares layers (low against high) for likeness in video.
- The Tartu thesis needs to be read before its result is used.
- No effect size was reported for the 2017 cross-study comparison beyond Bayes factors.

## 5. Critiques

### Takeaway

Peer-reviewed criticism aimed squarely at DeepDream as a model of psychedelic visuals is thin. The strongest
limits come from the method's own users: it did not change time perception, it lowered presence, it yields
unrealistic pictures unfit for other hallucination types, and its EEG study had no experience measure.
Essayists add that the dog faces are an accident of ImageNet's classes and that DeepDream is a visual style.

### Cited Findings

- 2017. The Hallucination Machine did not reproduce distorted time, and viewers felt less present.
  [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081)
- 2017. Its authors call their split between simple and complex hallucinations by layer schematic and
  untested, and propose letting people tune the settings to match their own experience as future work.
  [Suzuki et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700081)
- 2024. DeepDream-type outputs scored far below inputs on realism (Inception Score 5.52 and 3.42 against
  28.54). Clinical hallucinators chose none of them.
  [Suzuki et al. 2024](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2023.1159821/full)
- 2024. The same authors say such networks lack biological plausibility and that the classifier's limited
  training categories shape what can appear.
  [Suzuki et al. 2024](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2023.1159821/full)
- 2021. The EEG study measured no subjective experience, used a fixed order and one clip.
  [Entropy 2021](https://www.mdpi.com/1099-4300/23/7/839)
- 2022 and 2025. The cognition studies tested one DeepDream setting and their authors ask for more control
  conditions. [Rastelli et al. 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8901713),
  [PsyPost on Brizzi et al. 2025](https://www.psypost.org/cyberdelics-virtual-reality-can-replicate-cognitive-effects-of-psychedelics-new-study-finds/)
- **[press description]** An essay in Pacific Standard argues DeepDream is a recognisable visual style, in
  the way Impressionism is, more than a window into anything. Read through a search summary.
  [Pacific Standard](https://psmag.com/?p=27225)
- **[press description]** The Rhizome essay ties the dogs to the competition data's many dog classes. Read
  through a search summary. [Rhizome](https://rhizome.org/editorial/9591)
- DeepDream is commonly described as pareidolia: it finds and strengthens object-like content.
  [Wikipedia, DeepDream](https://en.wikipedia.org/wiki/DeepDream),
  [TensorFlow tutorial](https://www.tensorflow.org/tutorials/generative/deepdream)
- Work on the geometry of psychedelic visuals (form constants) is cited by a 2025 abstract as the standard
  account of recurring geometric patterns. That literature does not rest on DeepDream.
  [CCN 2025 abstract](https://2025.ccneuro.org/abstract_pdf/Kanaan_2025_Quantifying_Psychedelic_Visual_Phenomena_An_AI-Driven.pdf)

### Inferences

- From the code: DeepDream adds texture and content in place. It has no step that moves pixels (so no
  drifting, breathing or flowing of surfaces), none that keeps earlier frames visible (no tracers or
  after-images), and none that imposes symmetry. Any motion of its patterns in video comes from the
  stabiliser, not from a model of perception. The criticism that it models pareidolia and not geometry,
  motion or distortion follows from the algorithm, but I found no peer-reviewed paper that tests this with
  participants.
- The content depends on the 1,000 ImageNet classes (or the Places scene classes). A viewer who knows
  DeepDream will recognise its dog-and-eye vocabulary, which may itself shape ratings.
- Researchers who treat the high layer as "complex hallucination" and the low layer as "simple hallucination"
  are making an analogy to the visual hierarchy. The 2017 authors mark that analogy as untested.

### Gaps

- No peer-reviewed critique found that compares DeepDream with form-constant models or with replication
  artists' work.
- The Rhizome and Pacific Standard essays were not read in full.
- Community criticism from replication artists or psychedelic-phenomenology writers was searched for and not
  found in citable form.

## 6. Video: keeping DeepDream from flickering, and open implementations

### Takeaway

Per-frame DeepDream flickers because each frame's dream starts from a new random jitter and a new input.
Every open tool found fixes this by seeding each frame with part of the previous dreamed frame: a plain blend,
or a blend after warping along Farneback optical flow. None of the tools read uses occlusion masks or
feature-space smoothing.

### Cited Findings

| Tool | Date | Framework | How it steadies frames | Licence |
|---|---|---|---|---|
| [google/deepdream](https://github.com/google/deepdream) | 2015 | Caffe | None. Offers the zoom loop (each frame is the last dream, zoomed). | Apache 2.0 for code, Creative Commons for images |
| [graphific/DeepDreamVideo](https://github.com/graphific/DeepDreamVideo) | 2015 | Caffe | Frame-by-frame with blending (details not read) | GPL-2.0 |
| [samim23/DeepDreamAnim](https://github.com/samim23/DeepDreamAnim) | 2015 | Caffe | Blend with previous frame (default 0.5). Optional Farneback flow and guided dreaming. Can cycle layers by frame. | MIT |
| [ksk-S/DeepDreamVideoOpticalFlow](https://github.com/ksk-S/DeepDreamVideoOpticalFlow) | 2017 | Caffe | Farneback flow, warped dream difference in moving areas, separate blend for still areas, motion mask, tiling for 4K | MIT |
| [gordicaleksa/pytorch-deepdream](https://github.com/gordicaleksa/pytorch-deepdream) | 2020 | PyTorch | Linear blend of the current frame with the last (0.85 in its example). Also a zoom-loop mode. | MIT |
| [ProGamerGov/neural-dream](https://github.com/ProGamerGov/neural-dream) | 2020 | PyTorch | Still pictures and zoom animations. Channel selection. | MIT |

- The licence of each repository above was read from its licence file on 2026-12-01.
  [google/deepdream LICENSE](https://github.com/google/deepdream/blob/master/LICENSE),
  [ksk-S LICENSE](https://github.com/ksk-S/DeepDreamVideoOpticalFlow/blob/master/LICENSE),
  [samim23 LICENSE](https://github.com/samim23/DeepDreamAnim/blob/master/LICENSE),
  [graphific LICENSE](https://github.com/graphific/DeepDreamVideo/blob/master/LICENSE),
  [gordicaleksa LICENCE](https://github.com/gordicaleksa/pytorch-deepdream/blob/master/LICENCE),
  [neural-dream LICENSE](https://github.com/ProGamerGov/neural-dream/blob/master/LICENSE)
- samim23's tool uses the same Farneback call as the Hallucination Machine's code, which was derived from it.
  [samim23 dreamer.py](https://github.com/samim23/DeepDreamAnim/blob/master/dreamer.py)
- pytorch-deepdream supports VGG16, ResNet-50, GoogLeNet and AlexNet with ImageNet or Places365 weights and
  says plain linear blending is there "to reduce the flicker".
  [gordicaleksa/pytorch-deepdream](https://github.com/gordicaleksa/pytorch-deepdream)
- The Hallucination Machine recipe (section 2) is the only video method with published participant data,
  and the 2021, 2022 studies reused it with a flow threshold of 6 on a 0 to 255 scale.
  [Entropy 2021](https://www.mdpi.com/1099-4300/23/7/839),
  [Rastelli et al. 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8901713)
- A 2017-era project streams webcam frames through a Caffe DeepDream on a GPU server to a virtual webcam and
  reports no frame rate. [geovog/DeepDreamStream](https://github.com/geovog/DeepDreamStream)

### Inferences

- The common recipe is: `start_t = input_t + k * warp(dream_{t-1} - input_{t-1})`, then a few ascent steps.
  The carry-over factor k trades steadiness against how strongly old content lingers.
- Occlusion masks and forward-backward consistency checks are known from video style transfer (for example
  Ruder, Dosovitskiy and Brox 2016, arXiv 1604.08610, not opened this session). Applying them to DeepDream
  would be new work for this project, not a copy of an existing DeepDream tool.
- GPL-2.0 code (graphific) could not be reused in a project that wants a permissive licence. The MIT and
  Apache tools could. The project's licence is still an open question, so this matters when it is decided.
- All the older tools depend on Caffe, which is no longer maintained. A new build would start from the
  PyTorch or TensorFlow versions.

### Gaps

- graphific's blending modes were not read in its code.
- I found no DeepDream tool with occlusion handling or feature-space smoothing, and cannot say none exists.
- No quality comparison of steadying methods (flicker measured over a clip) was found.

## 7. Speed

### Takeaway

Published figures are old and all say seconds a frame: about 1 to 3 seconds at small sizes on 2015 server
GPUs, 6.5 to 30 seconds on 2017 hardware for a 40-step dream, and tens of seconds to minutes on CPU. I found
no published real-time DeepDream and no measured figures for current consumer GPUs, phones or browsers.

### Cited Findings

| Date | Hardware | Picture | Settings | Time a frame | Source |
|---|---|---|---|---|---|
| 2015 | "GPU K20" on an Amazon g2.2xlarge | 540 by 360 | not stated | 1 s | [graphific README](https://github.com/graphific/DeepDreamVideo) |
| 2015 | same GPU | 1024 by 768 | not stated | 3 s | [graphific README](https://github.com/graphific/DeepDreamVideo) |
| 2015 | Xeon E5-2670, 8 cores, CPU only | 540 by 360 | not stated | 45 s | [graphific README](https://github.com/graphific/DeepDreamVideo) |
| 2015 | same CPU | 1024 by 768 | not stated | 144 s | [graphific README](https://github.com/graphific/DeepDreamVideo) |
| 2015 | not stated | 512 by 281 | Caffe script | 12.3 s | [jbum gist](https://gist.github.com/jbum/660a9d578b5f0225e5f0) (via search summary) |
| 2015 | not stated | 1024 by 563 | Caffe script | 46.5 s | [jbum gist](https://gist.github.com/jbum/660a9d578b5f0225e5f0) (via search summary) |
| 2017 | cloud, 2 CPUs, one K80 | not stated | Inception 5h, one channel, 10 steps, 4 octaves, scale 1.4 | about 30 s (CPU only: over 60 s) | [SVDS](https://www.svds.com/?p=9819) |
| 2017 | cloud, 4 CPUs, one K80 | same | same | under 20 s, about 10 s with the XLA compiler | [SVDS](https://www.svds.com/?p=9819) |
| 2017 | 4 cores, two GTX 1080 Ti | same | same, XLA | 6.5 s | [SVDS](https://www.svds.com/?p=9819) |
| 2017 | cloud K80 | same | 5 steps, 1 octave | about 2.5 s, features "noticeably less expressive" | [SVDS](https://www.svds.com/?p=9819) |
| 2025-12 | Tesla T4 (tutorial's build machine) | at most 500 px on the long side | InceptionV3 `mixed3`+`mixed5`, 5 octaves of 50 steps | 12.3 s for 250 steps, including function tracing | [TensorFlow tutorial](https://www.tensorflow.org/tutorials/generative/deepdream) |

- Per-step cost of the original network: BVLC GoogLeNet with cuDNN on a K40c takes 1,688.8 ms for a forward
  and backward pass of a batch of 128 pictures at 224 by 224, about 13 ms a picture.
  [BVLC model readme](https://github.com/BVLC/caffe/blob/master/models/bvlc_googlenet/readme.md)
- graphific's README says time grows with how deep the chosen layer is.
  [graphific README](https://github.com/graphific/DeepDreamVideo)
- The 2017 write-up set out to reach more than 15 frames a second and did not. Its authors served single
  pictures to a phone app from a cloud GPU instead. [SVDS](https://www.svds.com/?p=9819)
- Browser: one project runs DeepDream in the browser with TensorFlow.js on MobileNetV2 features. It reports
  no timing. [tornikeo, Deep Dream with TFJS](https://tornikeo.github.io/projects/deepdream)
- Memory: neural-dream reports about 1.3 GB of GPU memory at its defaults, about 1 GB with cuDNN.
  [ProGamerGov/neural-dream](https://github.com/ProGamerGov/neural-dream)
- Size of weights: the InceptionV3 file without its classifier head that Keras downloads is 87,910,968
  bytes. [TensorFlow tutorial](https://www.tensorflow.org/tutorials/generative/deepdream)

### Inferences

- Cost is close to (steps per frame) times (one forward and backward pass to the chosen layer at that
  octave's size). The Hallucination Machine used 96 steps a frame on 4096 by 2048 frames, so its videos were
  rendered offline. The reuse studies halved that to 48.
- The T4 figure works out near 50 ms a step at about 500 px, tracing included. A modern consumer GPU is
  several times faster than a T4, so one or two steps a frame at that size might reach video rates, relying
  on the warped carry-over to accumulate the dream across frames. This is arithmetic, not a measurement, and
  nobody in the sources has shown it.
- For sensorium's page (WebGL 2, no build step, no script from another site), DeepDream would need a
  network runtime shipped inside the repository plus tens of megabytes of weights, and gradient computation
  in the browser. No source shows this running at interactive rates. It would need the owner's graphics
  card to measure.
- CPU-only rendering in the Python reference path would be tens of seconds a frame at modest sizes on the
  2015 to 2017 figures. A test suite that now runs in about a minute would not absorb that for many frames.

### Gaps

- No measured figures for 2023 to 2026 consumer GPUs, Apple silicon, phones or WebGL/WebGPU.
- The jbum figures were read from a search summary. The gist's header that I read directly lists settings
  but not the timings.
- Settings behind graphific's timings are not stated on the README portion read.
- No source found for a truly real-time DeepDream (30 frames a second) with stated hardware.

## 8. Licences

### Takeaway

The original code is Apache 2.0 and the video tools are MIT or GPL-2.0. BVLC GoogLeNet's weights are released
"for unrestricted use" by their trainers and Places365's models are CC BY. Whether ImageNet's non-commercial
terms pass through to weights trained on it is not settled by any source found: torchvision tells users to
decide for themselves.

### Cited Findings

- google/deepdream: all code Apache 2.0. Images in the repository are under a Creative Commons licence, with
  the sky photo credited to its photographer. [LICENSE](https://github.com/google/deepdream/blob/master/LICENSE)
- BVLC GoogLeNet weights: the model card says `license: unrestricted` and "This model is released for
  unrestricted use". [BVLC model readme](https://github.com/BVLC/caffe/blob/master/models/bvlc_googlenet/readme.md)
- Places365: code under MIT. Its README says the pretrained Places models can be used under the Creative
  Commons Attribution licence with credit such as a link to the paper or project page, and that copyright of
  the images stays with their owners. A GoogLeNet-Places365 Caffe model is among those offered.
  [Places365 README](https://github.com/CSAILVision/places365/blob/master/README.md),
  [Places365 LICENSE](https://github.com/CSAILVision/places365/blob/master/LICENSE)
- torchvision: its README says pretrained models "may have their own licenses or terms and conditions
  derived from the dataset used for training" and that the user must determine whether they have permission
  for their use. It names one family of weights as CC BY-NC 4.0.
  [pytorch/vision README](https://github.com/pytorch/vision/blob/main/README.md)
- torchvision's code is BSD-3-Clause, and forum threads note that no separate licence is attached to the
  weight files. [PyTorch forum](https://discuss.pytorch.org/t/license-of-pretrained-weights-for-research/109946)
- ImageNet's terms of access limit use of the database to non-commercial research and education, say
  ImageNet does not own the copyright of the images, and let a researcher share access only with colleagues
  who accept the same terms. Read through a search summary of the download page, which returned an empty
  page on direct fetch. [ImageNet download page](https://image-net.org/download)
- The maintainer of a widely used model library has said the weights are probably governed by the dataset's
  licence and that what this means for commercial use is unclear.
  [timm discussion](https://github.com/huggingface/pytorch-image-models/discussions/239)
- Related licences read on the way: the Hallucination Machine's code is MIT. Distill's article text and
  diagrams are CC BY 4.0. The 2024 Frontiers paper is CC BY 4.0. Psyrreal is on request under a non-commercial
  Creative Commons licence.
  [ksk-S LICENSE](https://github.com/ksk-S/DeepDreamVideoOpticalFlow/blob/master/LICENSE),
  [Distill](https://distill.pub/2017/feature-visualization/),
  [Frontiers](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2023.1159821/full),
  [Psyrreal paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC10022432)

### Inferences

- The ImageNet terms speak about the database (the pictures). None of the sources read says in ImageNet's
  own words that trained weights are covered. People who distribute ImageNet weights take one of three
  positions: unrestricted (BVLC), silent with a warning (torchvision), or "probably follows the dataset"
  (the library maintainer). This is a legal question the sources do not answer.
- Sensorium's page loads nothing from other sites, so weights would have to be committed to the public
  repository, which is redistribution. The lowest-risk choices on the sources read are BVLC GoogLeNet
  (released for unrestricted use by its trainers, and the network every participant study used) or a
  Places365 model (CC BY, with credit). Either way the source and licence should be recorded beside the file,
  as the project already requires for test inputs.
- The project is non-commercial in practice, which is the use ImageNet's terms allow. The open point is
  whether a public repository under a permissive licence would let others use the weights commercially. That
  ties into the project's undecided licence and is for the owner.
- Results would differ by weights: every participant study used BVLC GoogLeNet. Switching to torchvision's
  GoogLeNet or to InceptionV3 changes layer names and the look, and loses the link to the published settings.

### Gaps

- ImageNet's access agreement was not read first-hand.
- No authoritative legal source on dataset terms and trained weights was found or sought.
- The Places205 GoogLeNet model used in the 2015 blog post has its own page and terms, which were not read.
- The exact Creative Commons variant for the images in google/deepdream was not read past the header.
- The file size of `bvlc_googlenet.caffemodel` was not checked.
