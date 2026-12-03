# What people report hearing under hallucinogens, and how a clip's sound could approximate it

> **Status 2026-12-03:** written by a research agent for the orchestrator, from web reading done that day. Nothing
> here is built because it is here. Every source is a subjective report or a study of subjective reports. Nothing
> says that any sound process below is a plausible replication: nobody has listened to one, and no rating method
> exists. Read `docs/SOUND.md` first: it has the six auditory entries, the reference sound and what is built.

## How far to trust this

- **Marks.** A process or figure is "described" when a named source says it, with the link where it first
  appears. It is "guessed" when it is this report's own reading. A process can be described as an effect and
  guessed as a method: then both are said. Figures from the reference videos keep the standing
  `docs/REFERENCES.md` gives them ("described by ear" or "measured by a second model").
- **How each source was read.** Most pages were read through a fetch tool that summarises a page. Three papers
  were read in full from their text: Powers et al. 2015, Mollaahmetoglu et al. 2021 and Weinel 2016. Where only an
  abstract, a search summary or another paper's citation was read, the text says so.
- **Not read.** Erowid's experience reports were not opened. Erowid's pages say that their reports may not be
  fed to an AI system without its written permission. Reddit was not read directly; one study of Reddit reports
  was (Lawrence et al. 2022).
- **No dosing content.** No amount appears here. Where a study compared doses, this report says "the lower" or
  "the higher" of the doses it gave. Where a page ties an effect to a range, only the range's name is given.
- **Licences.** The Effect Index is under CC BY-NC-SA 4.0 and PsychonautWiki under CC BY-SA 4.0. Nothing from the
  Effect Index is quoted. A few words from PsychonautWiki are quoted and marked. Everything else is this report's
  own words.
- **What is built and in flight.** Built: `auditory-suppression` (muffling and quieting), a swept comb (the first
  part of `auditory-distortion`) and wordless voices (part of `auditory-hallucination`). Another session is
  building echo, a distant-room reverb, wavering pitch, and a guard for held high tones followed by `tinnitus`.
  This report calls those "in flight".

## A finding that runs through the whole report

The questionnaires used in clinical studies put direct changes to hearing low among the effects of LSD and
psilocybin, and put sound changing what is seen high.

- Under LSD, the "auditory alterations" scale of the 5D-ASC rose among the least of its scales (at the lower dose
  only anxiety rose less), and the "audio-visual synesthesia" scale rose among the most. At the higher of two doses, all but two of 16 participants rated
  audio-visual synesthesia high. Described: [Liechti, Dolder and Schmid 2017, *Psychopharmacology*](https://pmc.ncbi.nlm.nih.gov/articles/PMC5420386).
- Across 17 psilocybin studies, auditory alterations rose with dose only weakly and stayed low. Audio-visual
  synesthesia sat higher, at roughly a fifth to over a third of the scale, and barely moved with dose. Described:
  [Hirschfeld and Schmidt 2021, *Journal of Psychopharmacology*](https://pmc.ncbi.nlm.nih.gov/articles/PMC8058832),
  read through the summarising tool, which read the levels off the paper's fitted lines.
- The audio-visual synesthesia scale of the 11-ASC has three items. Two of them ask about noises seeming to sway
  what is seen and about the colours of things seeming to change with sounds. Described: [the Altered States Database's page on the
  questionnaires](https://resources.asdb.info/questionnaires-for-acute-asc-phenomena.html).

So, for the psychedelic profiles, a picture that answers the sound may count for more than any change to the
sound. That is guessed. It rests on questionnaires that ask about remembered impressions, not on anything heard.

## The effects, one section each

### `auditory-distortion`

**What is reported.**

- Real sounds are trailed by echoes and murmurs, and their speed and pitch waver. At the top level, a constant
  reverberation follows every sound until the source can no longer be made out. The distortion often falls back
  to nothing when the source stops or changes, then builds again. The entry has three levels: mild, distinct and
  all-encompassing. Described: [Effect Index, auditory distortion](https://effectindex.com/effects/auditory-distortion),
  and the same in [PsychonautWiki, auditory distortion](https://psychonautwiki.org/wiki/Auditory_distortion).
- Under LSD, sounds may seem "tinny" or "alien", and some people describe flanging, echo or reverb. The page says
  this is more likely at higher doses and names no range. Described: [PsychonautWiki, LSD](https://psychonautwiki.org/wiki/LSD).
- Under ketamine in a trial, some participants heard voices as further away or closer than they were. One heard
  familiar piano pieces as if their parts came through at different speeds and pitches, so that the pieces were
  no longer the ones they knew. Described: [Mollaahmetoglu et al. 2021, *Frontiers in Psychiatry*](https://www.frontiersin.org/articles/10.3389/fpsyt.2021.695335/full),
  12 people interviewed, read in full.
- Under S-ketamine, one controlled study found distortions of sound but no true auditory hallucinations. Described:
  Gouzoulis-Mayfrank et al. 2005, as tabled by [Powers et al. 2015, *Psychopathology*](https://esfinn.github.io/files/Powers_Psychopathol2015.pdf).
  The paper itself could not be opened.
- Under nitrous oxide, a dissociative the project does not offer, the page names phasers, flanging, white noise,
  high tones, pitch changes, echo and a stutter that grows with intensity. Described: [PsychonautWiki, nitrous](https://psychonautwiki.org/wiki/Nitrous).
- The reference videos have a swept comb and short metallic echoes (lysergamides), wavering pitch, reverb and
  soft echoes (psilocybin), and a hollow, tube-like sound (ketamine). Described by ear and measured by a second
  model (`docs/REFERENCES.md`).

**Substances.** Psychedelics most often (the entry names LSD, 5-MeO-DiPT and DMT). Dissociatives less often (it
names ketamine, PCP and nitrous oxide). Described: Effect Index.

**How common.** Neither the Effect Index nor PsychonautWiki gives a figure. The 5D-ASC's "auditory alterations"
scale, which covers distortion and hallucination together, is among the weakest under LSD and psilocybin (the
two studies above). On the Hallucinogen Rating Scale, a factor of sound items (sounds in the room sounding
different, a sound that comes with the experience) rose significantly for ayahuasca and ketamine and only
subtly for psilocybin. Described: [Calder et al. 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11804565).

**Processes that would approximate each part.**

| Part | Process | Standing |
|---|---|---|
| Hollow, swept colour | The swept comb (built, AU-04). A flanger is the same loop with a feedforward copy and a delay under about 20 ms. | Effect described (PsychonautWiki LSD names flanging; [flanging](https://en.wikipedia.org/wiki/Flanging) is a swept short delay). Built. |
| Echoes and reverb | Echo and distant-room reverb. | In flight. |
| Wavering pitch | A slowly modulated delay or pitch shift. | In flight. |
| Building, then starting over | Make each distortion's strength a build envelope that rises while a sound lasts and falls back when an onset detector sees the sound stop or change (spectral flux over a threshold). A rise over 1 to 4 seconds and a fall within 0.3 seconds. | Behaviour described (Effect Index). Method and figures guessed. |
| Murmurs trailing a sound | Pass the echo tails, not the dry sound, through the moving formant resonators of the built voices (AU-05), so that tails mumble. | Effect described (Effect Index). Method guessed. |
| Speed that wavers | A varispeed read of a delayed copy (a slowly wandering read rate), which moves pitch and timing together, as tape wow does. | Effect described (Effect Index). Method guessed. |
| "Tinny" or "alien" | A band limit of about 300 Hz to 3.5 kHz with a resonant peak near 1 to 2 kHz, mixed in part. A very short fixed comb (0.3 to 1 ms) for a metallic ring. A ring modulator at low depth for "alien". | Effect described (PsychonautWiki LSD). Method and figures guessed. |
| Phasing | A chain of 4 to 8 swept all-pass filters mixed with the dry sound. Its notches are unevenly spaced, unlike the comb's. | Effect described (PsychonautWiki nitrous, a substance not offered). Guessed for the offered ones. |
| Parts of the sound coming apart | Split the sound into 3 to 6 bands. Give each band its own slowly drifting delay (0 to about 60 ms) and its own small pitch drift. The parts of a chord or a voice then arrive apart. | Effect described (Mollaahmetoglu et al. 2021, one participant, ketamine). Method and figures guessed. |
| A stutter | Now and then, repeat a slice of 50 to 200 ms of the clip's own sound two to six times, in step with the picture's held frames where the profile holds frames. | Effect described for nitrous oxide only. Guessed for the offered substances. |
| The source lost (top level) | Mix a smeared copy (a long reverb, or a granular or frozen copy, see time distortion) until it covers the dry sound. | Level described (Effect Index). Method guessed. |

Echoes fed back and resonant peaks can add level, so each of these goes through the loudness guard.

### `auditory-suppression`

**What is reported.**

- Sounds seem farther off, quieter and muffled, and become hard to follow or understand. Described: [Effect
  Index, auditory suppression](https://effectindex.com/effects/auditory-suppression). Its one audio example plays
  a lecture normally and then distant and muffled.
- Under nitrous oxide, outside sounds are muffled and quieted until they seem distant. Described: PsychonautWiki,
  nitrous.
- Under ketamine, clinical studies more often report the opposite direction. Ten of 15 volunteers reported
  heightened perception, most often a greater sensitivity to noise. Described: [Pomarol-Clotet et al. 2006,
  *British Journal of Psychiatry*](https://pmc.ncbi.nlm.nih.gov/articles/PMC3838932). Earlier studies tabled by
  Powers et al. 2015 report sound amplification (Oye et al. 1992), hyperacusis without hallucinations
  (Vollenweider et al. 1997), and a greater felt intensity or closeness within part of the space (Krystal et al.
  1994).
- The Clinician-Administered Dissociative States Scale, used in most ketamine trials, asks whether sounds almost
  disappeared or became much stronger than expected. After a first dose of esketamine, 20 percent of 655 patients
  with no dissociation reported gave it a rating above zero, 42 percent of 78 with mild dissociation and 46
  percent of 26 with moderate dissociation. Described: [Williamson et al. 2022, *International Journal of
  Neuropsychopharmacology*](https://pmc.ncbi.nlm.nih.gov/articles/PMC10032296/).
- The reference videos' ketamine state is quieter, duller, hollow and far off, then heavily muffled. The deliriant
  state's sound is muffled and cut down in each burst. Described by ear and measured by a second model
  (`docs/REFERENCES.md`).

**Substances.** Dissociatives first (ketamine, PCP and DXM). Less often depressants and antipsychotics.
Described: Effect Index. PsychonautWiki lists it for [ketamine](https://psychonautwiki.org/wiki/Ketamine),
[diphenhydramine](https://psychonautwiki.org/wiki/Diphenhydramine), [datura](https://psychonautwiki.org/wiki/Datura)
and [deliriants](https://psychonautwiki.org/wiki/Deliriant), without detail.

**How common.** No page gives a figure. The scale item above is the only count found, and it asks about sounds
fading and sounds growing together.

**Processes that would approximate each part.**

| Part | Process | Standing |
|---|---|---|
| Muffled and quieter | Two averaging steps and a gain below 1. | Built (AU-03). |
| Far off | A distant-room reverb with a low ratio of direct sound to room. | In flight. |
| Drawn into one place | Narrow the stereo picture toward mono as the effect grows. | Guessed. |
| Sounds that fade and surge | Slow random swings of level over 3 to 15 seconds. Downward swings go to 15 dB under. Upward swings raise quiet passages toward the loud ones (upward compression) instead of raising peaks, so the guard's caps hold. | Effect described (the CADSS item; Pomarol-Clotet et al.; the ketamine reference's fall of up to 15 dB, measured by a second model). Method and figures guessed. |
| Sounds that almost vanish | Brief deep cuts of 0.3 to 2 seconds, eased in and out over 50 to 150 ms. | Effect described (CADSS item; the deliriant reference's cuts in each burst). Method guessed. |
| Harder to follow | One band or one side fades out of focus for a few seconds while the rest stays, by a moving filter and a little reverb. | Effect described (Effect Index). Method described as an art technique ([Weinel 2016](https://gala.gre.ac.uk/id/eprint/34076/), moving sounds in and out of a listener's focus with filters, EQ, reverb and envelopes). Mapping guessed. |
| Drowned by added sound | Duck the clip's own sound under an added tone or voice as it grows. | Described (the DMT and deliriant references). |

### `auditory-enhancement`

**What is reported.**

- Sounds seem clearer and more detailed. Layers are easier to follow at once, and where sounds come from is
  easier to tell. Music is where it is felt most. The entry defines no levels. Described: [Effect Index, auditory
  enhancement](https://effectindex.com/effects/auditory-enhancement).
- Under LSD, some report sharper hearing, and the page says no clinical evidence supports it. Described:
  PsychonautWiki, LSD.
- Under DMT, sharper hearing is reported in clinical studies, often after the experience ends. Described:
  [PsychonautWiki, DMT](https://psychonautwiki.org/wiki/DMT).
- One audio replication linked from the Effect Index's music entry is made to sound fuller, mainly by making the
  bass line clearer ("Increased Music Appreciation", credited to Yzgzs). Described: [Effect Index, increased music
  appreciation](https://effectindex.com/effects/increased-music-appreciation). Another is titled "Audio
  Enhancement (The Dark Side)", credited to EmEx, on the enhancement entry. Neither was listened to.

**Substances.** Psychedelics first (LSD, psilocybin, mescaline). Less often stimulants, cannabinoids and
dissociatives. Described: Effect Index. PsychonautWiki lists it for LSD, psilocybin mushrooms, DMT,
diphenhydramine and the deliriant class.

**How common.** No figure was found.

**Processes that would approximate each part.** All are guessed. Much of this effect is attention, which a file
cannot carry. Each must keep the output under the input's loudness caps, so each pairs a lift with a small
overall trim.

| Part | Process | Standing |
|---|---|---|
| Clearer | A gentle shelf of 2 to 4 dB above about 4 kHz, and 1 to 2 dB of presence near 2 to 4 kHz. | Guessed. |
| More detail | Raise the attack of onsets (a transient shaper), and lift quiet detail by upward compression. | Guessed. |
| Directions easier to tell | Widen the stereo picture by raising the side signal 2 to 4 dB. Leave a mono clip mono, since a made-up width sounds phasey. | Guessed. |
| Fuller music | Tighten and lift the bass a little. | Described as a replication's intent (Yzgzs). Method guessed. |

### `auditory-hallucination`

**What is reported.**

- Sounds that nothing made: voices, music, tones, pops, scraping. They are often sounds the person expects, such
  as a knock when a visitor is due. Described: [Effect Index, auditory hallucination](https://effectindex.com/effects/auditory-hallucination).
- The entry has two kinds with three levels each. Inside the head, with no distance or direction: fleeting and
  faint, then muffled and distant but steady, then clear and detailed. Out in the surroundings, with a direction:
  first blended into real noises such as wind, traffic or rain, then a separate layer from a vague direction,
  then clear and from one place, real enough to be taken for a real sound. Described: Effect Index.
- The entry links two audio replications: "DMT Drone", a high tone given as what is heard at the start of a
  strong DMT experience, and "Sinister hallucinatory voices", voices that insult and discourage. Both are credited
  to Hyperactive_Filly. Neither was listened to.
- A related entry covers talking with a voice: at its two highest levels the voice is heard as sound, inside the
  head and then from outside it. Heavy doses of psychedelics, dissociatives and deliriants cause it most. The entry
  cites a survey in which about 36 percent of 128 psilocybin users reported voices. Described: [Effect Index,
  autonomous voice communication](https://effectindex.com/effects/autonomous-voice-communication).
- Under LSD, hallucinated sound is typically present at higher doses, and less common than visual hallucination.
  Described: PsychonautWiki, LSD. The page names no range.
- Under DMT, the breakthrough is often accompanied by soft crackling and by high, drawn-out tones. Described:
  PsychonautWiki, DMT.
- In 3,778 DMT experiences posted to Reddit over ten years, 27.6 percent of 1,719 encounters with entities
  involved hearing them, 28.4 percent involved spoken communication with them, and 8.8 percent a strange or
  alien language. Described: [Lawrence et al. 2022, *Scientific Reports*](https://pmc.ncbi.nlm.nih.gov/articles/PMC9130218/).
- In the first clinical DMT studies, sounds were usually high-pitched: whining, chattering, crinkling or crunching,
  some like cartoon sound effects. Formed music or voices were not reported. They came at the higher dose, if at
  all, and were rare at the next lower one. Described: [Strassman's 1992 account in the MAPS Bulletin](https://maps.org/?p=12228).
  Lawrence et al. cite the 1994 paper as finding a whining or whirring, chattering, crinkling sound at onset in
  about half of the subjects. The 1994 paper itself could not be opened.
- In a controlled comparison, DMT gave musical hallucinations and whispers in two cases. Described: Gouzoulis-Mayfrank et al. 2005,
  as tabled by Powers et al. 2015. Lawrence et al. read the same paper as reporting
  hallucinations that included telephone rings in 2 of 12 subjects.
- Under ketamine, frank hallucinations are inconsistent in healthy volunteers. Three volunteers in an MRI scanner
  heard voices and music. In one, the scanner's noise came to sound like drums and then like music she had not
  heard before, and she heard friends and family reassuring her. In another, the scanner's noise turned into music
  he knew, and the music changed what he saw. The authors propose that the scanner's sparse surroundings let
  hallucinations form. Described: Powers et al. 2015, read in full. The same review tables formed voices in a
  minority of healthy volunteers (Lahti et al. 2001) and a rating of "voices or sounds that were not real" that
  rose with ketamine's level in the blood (Bowdle et al. 1998).
- Under diphenhydramine, voices and screams are commonly reported. Described: PsychonautWiki, diphenhydramine.
  The datura and deliriant pages list hallucinated sound without detail.
- The deliriant references have garbled chattering, giggling, deep mumbling, rasping whispers, distant overlapping
  voices, growls, knocks and a slow heartbeat. Described by ear (`docs/REFERENCES.md`).

**Substances.** Psychedelics, deliriants and dissociatives named together. Less often stimulant psychosis,
cannabinoids and lack of sleep. Described: Effect Index.

**How common.** For DMT, the figures above. For the rest, no figure was found.

**Processes that would approximate each part.**

| Part | Process | Standing |
|---|---|---|
| Voices with no words | Formant synthesis with random syllables. | Built (AU-05). |
| Entity chatter | The same voices, faster (6 to 10 syllables a second), higher (pitch 250 to 600 Hz), in short bursts. | Effect described (Strassman, "chattering"; Lawrence et al., alien language). Figures guessed. |
| Crackle and crinkle | Sparse random clicks, each a few milliseconds of band-passed noise between 2 and 8 kHz, at a density that rises with the effect. | Effect described (PsychonautWiki DMT; Strassman, "crinkling"; Lawrence et al., static, crackling or popping in 1.8 percent). Method guessed. |
| Tones | See `tinnitus`. | |
| Voices inside real noise (external, level 1) | Pass the clip's own wind, water or traffic through the moving formant resonators of AU-05, at a low mix, so that the noise itself seems to murmur. No new source is added. | Level described (Effect Index). Method guessed. |
| Inside the head, or out in the room | Inside: the same signal in both channels, no reverb, no direction. Outside: a fixed direction from level and time differences between the ears, with the room reverb (in flight). | Kinds described (Effect Index). Method guessed. Same signal in both ears is heard inside the head on headphones, a known property of headphone listening not checked here. |
| The three levels | Fleeting: bursts under a second, faint, which stop. Partly defined: steady, muffled and far (the voices' `near` low). Fully defined: clear and close. | Levels described (Effect Index). Mapping guessed. |
| Expected sounds | Knocks, footsteps and a plain two-tone ring, made in code by modal synthesis (a short impulse into 3 to 8 damped resonances, 80 to 900 Hz for a wooden door). Rare, and placed in the room. | Effect described (Effect Index, the knock; Gouzoulis-Mayfrank et al., telephone rings; the deliriant references' knocks). Method guessed. |
| Music | Chords made in code with soft attacks, or the clip's own noise fed through a bank of resonators tuned to a chord (see `auditory-misinterpretation`). No music by others. | Effect described (Effect Index; Powers et al.; Gouzoulis-Mayfrank et al.). Method guessed. |
| A heartbeat, breathing | Two low thumps in a slow rhythm; slow filtered breath noise. No Effect Index entry: a plain name and `index_entry = False`. | Described in the references (video 5). Guessed as a part of any state. |
| Screams | Far off and heavily filtered, very rare. | Described (PsychonautWiki, diphenhydramine). Not proposed: a scream is loud by nature and would lean hard on the guard. |

### `auditory-misinterpretation`

**What is reported.**

- A real sound is suddenly heard as a different one, for instance noise as detailed voices, as elaborate music, or
  as an ordinary but unrelated sound. It is short. It ends when the person notices the mistake, sometimes while
  the sound is still playing. Described: [Effect Index, auditory misinterpretation](https://effectindex.com/effects/auditory-misinterpretation).
  The entry cites no study.
- The ketamine scanner case above, where steady scanner noise became drums and then music, is close to this.
  Described: Powers et al. 2015.
- Without any drug, 14 of 44 students told that a song might be hidden in white noise pressed a button at least
  once to say they heard it, though only noise was played. Described: [Merckelbach and van de Ven 2001](https://cris.maastrichtuniversity.nl/en/publications/another-white-christmas-fantasy-proneness-and-reports-of-hallucin/),
  from a search summary of the paper. It shows that steady noise and expectation are enough for some people.

**Substances.** Deliriants first (the entry names diphenhydramine, datura and benzydamine). Less often
psychedelics, dissociatives and heavy or anxious cannabis use. Described: Effect Index.

**How common.** No figure was found.

**Processes that would approximate each part.** All are guessed as methods. Each episode is short and rare, since
the entry says it ends on being noticed.

| Part | Process | Standing |
|---|---|---|
| Noise heard as voices | Over a stretch where the clip's sound is broad and steady (high spectral flatness), cross-fade for 0.5 to 3 seconds into the same sound passed through the AU-05 formant resonators, then fade back. | Effect described (Effect Index). Method guessed. |
| Noise heard as a rhythm | Over the same kind of stretch, shape the noise's level with a pulse train at 70 to 130 beats a minute. | Effect described (Powers et al., the drum stage). Method guessed. |
| Noise heard as music | Feed the noise through a bank of narrow resonators tuned to the notes of a chord that changes slowly, so that it seems to hold music. | Effect described (Effect Index; Powers et al., the music stage). Method guessed. |
| One sound heard as another | Re-voice a real sound's pitch line with a synthesised voice or instrument for one event. | Effect described (Effect Index). Method guessed and hard: not proposed first. |

These need no outside material. The first and third reuse code that exists (the AU-05 resonators and the AU-04
comb, tuned).

### `tinnitus`

**What is reported.**

- A ringing, humming, buzzing, roaring, hissing or clicking with no outside source. It can be quiet or loud, low
  or high, in one ear, in both or inside the head. Described: [Effect Index, tinnitus](https://effectindex.com/effects/tinnitus).
- In the Reddit DMT reports, a ringing kind of sound was in 15.4 percent of experiences. Ringing, buzzing,
  humming or vibrating was in 12.5 percent. Static, crackling or popping was in 1.8 percent. A high or tiny tone
  was in 1.1 percent. The descriptions also include whining, droning, pulsing, hissing and a "carrier wave".
  Described: Lawrence et al. 2022. The paper does not say when in the experience these came.
- At the start of intravenous DMT, about half of the first clinical subjects heard a whining or whirring sound.
  Described: Strassman et al. 1994, as cited by Lawrence et al. 2022.
- The Effect Index's "DMT Drone" replicates a high tone heard at the start of a strong DMT experience. Described:
  Effect Index, auditory hallucination.
- The references: in the DMT state, a whine near 3.8 to 4.7 kHz, then a buzzing drone that locks onto 118 Hz and
  ends 10 to 20 dB louder than the opening (measured by a second model). By ear, the whine rose from about 1.5 kHz
  to above 4 kHz and wavered 4 to 10 times a second (described by ear). In the deliriant state, three ringing
  bursts of 3 to 4 seconds at 2.5 to 6.4 kHz, 10 to 19 dB under the birdsong, with the birdsong muffled in each
  (measured by a second model).

**Substances.** The entry names DMT, 5-MeO-DMT and nitrous oxide among single substances, and lack of sleep, the
come-down from stimulants and withdrawal from one class of sedatives. It does not name deliriants. Described:
Effect Index. The ringing in the deliriant reference may stand for lack of sleep, which that state's title
includes (`docs/SOUND.md`).

**How common.** For DMT, about one in six reports (Lawrence et al.) and about half of early clinical subjects at
onset (Strassman et al., cited). No figure for the other substances.

**Processes that would approximate each part.** The guard for held high tones comes first (in flight). Every
level below is subject to it.

| Part | Process | Standing |
|---|---|---|
| A rising whine | A sine or a narrow band of noise that glides up over 5 to 20 seconds, with a wavering of pitch 4 to 10 times a second, its level tied to the clip's own. | Effect described (Lawrence et al.; Strassman, cited; the DMT reference). Rate described by ear in the reference. Method and the glide's length guessed. |
| Whine into buzz | Cross-fade the whine into a low drone rich in harmonics (fundamental 100 to 130 Hz), made of two copies a little out of tune so that it beats. | Effect described (the DMT reference, measured at 118 Hz; Lawrence et al., buzzing and vibrating). Method guessed. |
| Hiss | Band-passed noise at 4 to 8 kHz. | Effect described (Effect Index). Figures guessed. |
| Clicks | As the crackle under `auditory-hallucination`. | Effect described (Effect Index). |
| One ear, both, inside the head | One channel; both channels with a small difference; both channels identical. | Effect described (Effect Index). Method guessed. |
| Ringing bursts | A narrow tone of 3 to 4 seconds at 2.5 to 6.4 kHz, with the clip's own sound muffled for the same time. | Described (the deliriant reference, measured by a second model). |
| The scene drowned | Duck the clip's sound under the drone as it grows. | Described (the DMT reference). |

### `time-distortion`, where it touches sound

**What is reported.**

- Four kinds: time slowed (much seems to pass in a short time), time sped up, time running backward (the
  surroundings seem to rewind while thought goes on), and time losing all meaning. Psychedelics, dissociatives and
  cannabinoids cause it most. Deliriants are named for the backward kind. The entry says nothing about sound.
  Described: [Effect Index, time distortion](https://effectindex.com/effects/time-distortion).
- PsychonautWiki calls it a signature effect of LSD, mostly as slowing; at a DMT breakthrough a few minutes can
  feel like lifetimes; under ketamine people may lose track of how much time has passed; under diphenhydramine it
  is noticeable but not extreme. Described: the substance pages.
- Under psilocybin, 12 volunteers reproduced intervals longer than about 2.5 seconds less well, could not keep
  taps in step with beats more than 2 seconds apart, and tapped more slowly at their own preferred pace.
  Described: [Wittmann et al. 2007, *Journal of Psychopharmacology*](https://www.pubmed.gov/16714323/), from the
  abstract.
- Under LSD at doses that brought no reported change in consciousness, older volunteers over-reproduced
  intervals of 2 seconds and longer. Described: [Yanakieva et al. 2019, *Psychopharmacology*](https://pmc.ncbi.nlm.nih.gov/articles/PMC6591199),
  from search summaries.
- Under ketamine, 13 volunteers judged short visual durations less accurately and overestimated more; the scale's
  items on time (slow motion, things taking longer, a lifetime in a moment) rose. Described: [Coull et al. 2011,
  *Psychopharmacology*](https://pmc.ncbi.nlm.nih.gov/articles/PMC3210361). In another study, 11 of 15 volunteers
  reported a changed sense of time, mostly slowing. Described: Pomarol-Clotet et al. 2006.

**Processes that would approximate each part.** A clip's sound has to stay in step with its picture, so each
process adds a layer under the live sound and does not move it. All methods are guessed.

| Part | Process | Standing |
|---|---|---|
| Each sound lasting longer | A smeared layer: the last few seconds stretched 4 to 50 times by a granular or phase-randomising stretch, mixed under the live sound. | Effect described (Effect Index, slowing). Method described as art technique (Weinel 2016, granular drones and time stretching for distorted time; [PaulStretch](https://csound.com/docs/manual/paulstretch.html), extreme stretching that smears onsets). Mapping guessed. |
| A moment held | Freeze the spectrum of one moment for a few seconds under the live sound. | Method described ([Csound's `pvsfreeze`](https://csound.com/docs/manual/pvsfreeze.html) holds each band's level and frequency). Mapping guessed. |
| Rewinding | Short reversed fragments of the last seconds, faint and rare. | Effect described (Effect Index, the backward kind). Method described as art technique (Weinel 2016 on reversed tape in psychedelic rock). Mapping guessed. |
| Slow beats lose their pulse | Where the clip has a regular pulse slower than about one every 2 seconds, smear the added echoes so that they do not land on it. | Effect described (Wittmann et al.). Method guessed, and weak: not proposed first. |

### `synaesthesia`

The Effect Index describes a mixing of the senses, such as seeing music, most often with heavy doses of
psychedelics and most often with stimulating ones. Described: [Effect Index, synaesthesia](https://effectindex.com/effects/synaesthesia).
The evidence and what it suggests are in "Sound and picture together" below.

### `increased-music-appreciation`

- Music seems better, its layers and their relations are followed, and its emotion and meaning hit harder. The
  entry says this is several effects together, not hearing alone. Psychedelics, dissociatives and cannabinoids
  cause it most. Described: Effect Index, increased music appreciation.
- Ten volunteers felt more wonder, transcendence, power and tenderness to the same music under LSD than under
  placebo. Described: [Kaelen et al. 2015, *Psychopharmacology*](https://pubmed.ncbi.nlm.nih.gov/26257162/),
  abstract.
- Under LSD, the brain's response to the timbre of music rose, and the rise in some regions went with a rise in
  wonder. Described: ["Effects of LSD on music-evoked brain activity", bioRxiv 2017, Kaelen among its authors](https://www.biorxiv.org/content/10.1101/153031v1),
  from a search summary. It says nothing about how timbre sounded.
- Under ketamine, music appreciation is less consistent than with psychedelics, and music sometimes sounds alien or
  unpleasant. Described: PsychonautWiki, ketamine.
- No study was found that measured a change in how bright or how sharp sound seems under LSD or psilocybin. One
  study found that guides choose music with less high-frequency energy for the peak of psilocybin sessions. That is
  a choice of music, not a change in hearing. Described: [Barrett et al. 2017, *Frontiers in Psychology*](https://pmc.ncbi.nlm.nih.gov/articles/PMC5524670).

A file cannot carry this. Nothing is proposed for it beyond `auditory-enhancement`.

## The substances

The PsychonautWiki pages list auditory effects mostly without saying how common or strong they are. The order
below weighs every source in this report, and the reference videos last. Where no source ranks two effects, the
order between them is guessed.

### LSD

| Order | Effect | Why |
|---|---|---|
| 1 | `auditory-distortion` | The page names its kinds: tinny, alien, flanging, echo, reverb. The Effect Index names LSD first. The lysergamide reference has a comb and short metallic echoes. |
| 2 | Sound changing the picture (`synaesthesia`) | Audio-visual synesthesia was among the strongest scales in a controlled study (Liechti et al.). The page itself calls true synaesthesia "rare and non-reproducible" (PsychonautWiki, quoted). |
| 3 | `auditory-enhancement` | The Effect Index names LSD first. The page says no clinical evidence supports it. |
| 4 | `increased-music-appreciation` | Very prominent for many, by the page (PsychonautWiki). Not showable. |
| 5 | `auditory-hallucination` | At higher doses, and less common than visual hallucination (PsychonautWiki; no range named). |

What it suggests for the profile's `sound` list (guessed): the swept comb or a flanger with short echoes from low
intensity up; a slow swell shared with the picture's (the reference's sound swells every 2.2 seconds, its picture
every 2.0, measured by a second model); a slightly brighter, wider balance at low intensity; added tones only near
the top.

### Psilocybin mushrooms

| Order | Effect | Why |
|---|---|---|
| 1 | `auditory-distortion` | Listed by the page. The psilocybin reference has wavering pitch, a long reverb and soft echoes 300 ms apart (measured by a second model). |
| 2 | `auditory-enhancement` | Listed by the page. The Effect Index names psilocybin first. |
| 3 | Sound changing the picture | Audio-visual synesthesia sits at roughly a fifth to over a third of its scale (Hirschfeld and Schmidt). The page calls full synaesthesia very rare. |
| 4 | `time-distortion` | Listed by the page; measured in timing tasks (Wittmann et al.). |
| 5 | `auditory-hallucination` | Listed by the page without detail. The reference adds a soft low drone. |

[PsychonautWiki, psilocybin mushrooms](https://psychonautwiki.org/wiki/Psilocybin_mushrooms) gives no frequency or
range for any of these. The 5D-ASC's auditory scale stays low under psilocybin, and the Hallucinogen Rating Scale's
sound factor rises only subtly.

What it suggests (guessed): the in-flight echo, reverb and wavering pitch are the core. The touch is lighter than
LSD's, warmer and not brighter. A low drone comes only near the top.

### DMT

| Order | Effect | Why |
|---|---|---|
| 1 | `tinnitus`, or the tones of `auditory-hallucination` | Ringing, buzzing or humming in about one report in six (Lawrence et al.); a whine at onset in about half of early clinical subjects (Strassman et al., cited); high drawn-out tones at the breakthrough (PsychonautWiki). The Effect Index's tinnitus entry names DMT. |
| 2 | Voices of entities, and a strange language | Heard in 27.6 percent of encounters, a strange language in 8.8 percent (Lawrence et al.); chattering (Strassman). |
| 3 | Crackling and crinkling | PsychonautWiki; Strassman; 1.8 percent (Lawrence et al.). |
| 4 | `auditory-suppression` of the scene | The reference's birdsong is drowned. No written source names suppression for DMT. |
| 5 | Music and whispers | Two cases in a controlled study (Gouzoulis-Mayfrank et al., tabled by Powers et al.). |

The page also says sharper hearing is often reported after the experience, and that music is enjoyed mainly below
a breakthrough, when people often prefer silence. Described: PsychonautWiki, DMT.

What it suggests (guessed): a sound list ordered in time as the picture is. A whine rises during the onset, with
crackle; it turns into a beating drone; the scene's sound is ducked under it; fast high chatter comes at the
peak. All of it waits for the guard for held high tones.

### Ketamine

| Order | Effect | Why |
|---|---|---|
| 1 | `auditory-suppression` | The Effect Index names ketamine first. The page lists it. The ketamine reference is quieter, duller and far off. |
| 2 | `auditory-distortion` | The page lists it. Distortion without true hallucination in a controlled study (Gouzoulis-Mayfrank et al.). Voices further or closer, and music in pieces (Mollaahmetoglu et al.). The reference is hollow, as through a tube. |
| 3 | Sounds that fade or surge | Greater sensitivity to noise in 10 of 15 (Pomarol-Clotet et al.); hyperacusis and amplification in earlier studies; the scale item on sounds vanishing or growing. |
| 4 | `time-distortion` | 11 of 15 (Pomarol-Clotet et al.); Coull et al. |
| 5 | `auditory-hallucination` and `auditory-misinterpretation` | Inconsistent in healthy volunteers. Voices and music from noise in a quiet scanner (Powers et al.). |

The page also lists synaesthesia, reported sometimes and more often at higher doses (PsychonautWiki).
A review gives audio-visual synaesthesia for 27 percent of 162 ketamine sessions and 37 percent of 327 psilocybin
sessions, from Studerus et al. 2010. Described: [Luke and Terhune 2013, *Frontiers in Psychology*](https://pmc.ncbi.nlm.nih.gov/articles/PMC3797969/).

What it suggests (guessed): the built muffling and the in-flight distant reverb are the base. Slow level swings
in both directions add the coming and going. Bands that come apart, and noise heard as rhythm or music, come only
at the top, and only over quiet, steady sound.

### Diphenhydramine and datura

| Order | Effect | Why |
|---|---|---|
| 1 | `auditory-hallucination`: voices | Voices and screams commonly reported (PsychonautWiki, diphenhydramine). The Effect Index names deliriants among the first classes. The deliriant references rest on voices. |
| 2 | `auditory-misinterpretation` | The Effect Index names deliriants first, and diphenhydramine and datura by name. |
| 3 | `auditory-suppression` | Listed on the diphenhydramine, datura and deliriant pages. The deliriant reference is muffled in each burst. |
| 4 | Expected sounds: knocks, steps, a ring | The Effect Index's own example is a knock. Video 5 has knocks and a slow heartbeat. |
| 5 | Ringing | The deliriant reference has three ringing bursts. No written source ties tinnitus to deliriants. |

What the clinical sources add:

- Anticholinergic delirium brings hallucinations, mumbling or slurred speech, and picking at things in the air.
  Described: [Royal Children's Hospital, anticholinergic syndrome](https://www.rch.org.au/clinicalguide/guideline_index/Anticholinergic_syndrome/).
  The mumbling is the person's own speech, not something heard. A teaching note lists hallucinations as visual and
  auditory ([UMEM](https://umem.org/educational_pearls/3262), from a search summary only).
- A study of three anticholinergic drugs in 158 volunteers classed their hallucinations, confusion and incoherence
  as a simple delirium, not a psychedelic state. Described: [Ketchum et al. 1973, *Psychopharmacologia*](https://link.springer.com/article/10.1007/BF00421398),
  from a search summary of the abstract.
- In a mass datura poisoning, 10 of 50 people had visual hallucinations, and none was recorded as hearing things.
  Described: [Bhat et al. 2025, *Industrial Psychiatry Journal*](https://pmc.ncbi.nlm.nih.gov/articles/PMC12574776/).
- In 602 patients with delirium of mixed causes, 92 percent of those who hallucinated saw things and 17 percent
  heard things. Described: [a 2021 *Scientific Reports* cohort](https://www.nature.com/articles/s41598-021-92578-1),
  from a search summary only. It is not about deliriant drugs.
- A study of 32 first-hand accounts on YouTube found changes in most senses, often distressing, with some likeness
  to psychosis. Described: [the 2023 *Journal of Psychoactive Drugs* study](https://www.pubmed.gov/37650682/),
  abstract only. Whether it counts voices is not known.

What it suggests (guessed): the built voices are the core, mumbled more than whispered, some near and some far.
Short episodes of the clip's own noise heard as voices come next. Muffling, knocks and ringing bursts follow. The
clinical sources say hearing is less often affected than sight in these states, so the sound list should stay
behind the picture.

## Sound and picture together

**What is reported.**

| Source | What it says | Standing |
|---|---|---|
| Liechti et al. 2017 (LSD) | Audio-visual synesthesia among the strongest scales; high in all but two of 16 at the higher dose. | Described. |
| Hirschfeld and Schmidt 2021 (psilocybin) | Audio-visual synesthesia at roughly a fifth to over a third of its scale, barely moved by dose. | Described, levels read off fitted lines by the summarising tool. |
| Luke and Terhune 2013 (review) | Sound was the most common trigger of drug-induced synaesthesia (47 percent of reports) and sight the most common result (52 percent). In a 1963 blind study, LSD and mescaline brought more colours and visual effects in answer to pure tones than before, and psilocybin did not (Hartman and Hollister). | Described. |
| [Terhune et al. 2016, *Neuropsychologia*](https://research.gold.ac.uk/id/eprint/17844) | Under LSD, people reported more spontaneous synaesthesia-like experiences than under placebo. Colours given to sounds were not consistent from one time to the next, so they do not meet the usual tests for true synaesthesia. | Described, abstract. |
| [Kaelen et al. 2016, *European Neuropsychopharmacology*](https://beckleyfoundation.org/resource/lsd-modulates-music-induced-imagery-via-changes-in-parahippocampal-connectivity) | Music under LSD went with stronger eyes-closed imagery, often of the person's own past, in 12 volunteers. | Described, abstract. |
| Lawrence et al. 2022 (DMT) | Synaesthesia in 1.2 percent of reports. | Described. |
| Powers et al. 2015 (ketamine) | Scanner noise turned into music, and the music changed what one volunteer saw. | Described, read in full. |
| Mollaahmetoglu et al. 2021 (ketamine) | When the music's tempo picked up, the experience moved somewhere else. What was seen and what was heard changed together. | Described, read in full. |
| PsychonautWiki, nitrous | Music reported to produce visuals, mostly with eyes closed. | Described. |
| Weinel 2016 | Reports more often describe visions set off by real sounds than sounds set off by visions. | Described (the author's reading of reports). |
| `docs/REFERENCES.md` | The lysergamide state's picture swells every 2.0 seconds and its sound every 2.2. The ketamine state's sound swells every 2.6 seconds. | Measured by a second model. |

**What it suggests.** All guessed.

- **The sound should be able to drive the picture.** An envelope follower on the clip's sound (its level over
  windows of 50 to 200 ms) and an onset detector could feed a profile's waves, so that a drift swells or a colour
  shifts with the sound. Spectral centroid could steer hue. The direction from sound to picture is the one the
  reports name most.
- **Sound and picture can share one swell.** One wave of 2 to 2.6 seconds could drive both the picture's swell and
  the sound's level or comb mix, as in the lysergamide reference.
- **The flash guard applies.** A picture that jumps with every onset can flash. Anything the sound drives passes
  through the same count of flashing as the rest of the picture (`CLAUDE.md`, the flashing rules). A smoothed
  envelope, not raw onsets, is the safer drive.
- **Hearing is not the strongest channel for psychedelics.** The questionnaires put direct sound changes low for
  LSD and psilocybin. A light hand on their sound, and a stronger link from sound to picture, fits that better
  than heavy processing.

## Sound design for film and art, as technique

The works are linked. Nothing from them is copied or committed.

| Technique | What it does | Where it is described | Fits |
|---|---|---|---|
| Swept short delays: flanging and phasing | A copy under 20 ms behind, swept, with feedback, gives evenly spaced moving notches; all-pass filters give uneven ones. | [Flanging](https://en.wikipedia.org/wiki/Flanging), with 1967 recordings by the Small Faces and Jimi Hendrix; Weinel 2016 on tremolo, reverb and flanger in psychedelic rock. | Distortion. The comb is built. |
| Tape loops, reversed tape, tape speed | Material that loops, runs backward or changes speed. | Weinel 2016, on "Tomorrow Never Knows" (1966) and Hendrix's "And the Gods Made Love" (1968). | Time distortion, wavering speed. |
| Shimmer reverb | A pitch shifter, usually an octave up, inside a long reverb's feedback loop, so tails rise and glitter. | [Valhalla DSP on the shimmer of Eno and Lanois](https://valhalladsp.com/?p=203), from a search summary. | The bright shimmer of the mescaline reference; enhancement at the top. Mescaline is not offered. |
| Extreme time stretching | Stretching tens of times with random phases, which smooths and smears onsets. | [Csound's `paulstretch`](https://csound.com/docs/manual/paulstretch.html). | Time distortion, the top level of distortion. |
| Spectral freezing | Holding each band's level and frequency so that a moment stops changing. | [Csound's `pvsfreeze`](https://csound.com/docs/manual/pvsfreeze.html). | Time distortion. |
| Granular drones | Grains of a sound layered into a held drone. | Weinel 2016, for distorted time. | Time distortion; the low drones of the references. |
| Rotating percussive streams | Rapid clicks moved in circles and spirals with a Doppler shift, standing for the dots and funnels of visual form constants. | Weinel 2016, in his piece about a DMT experience. | Sound and picture together. The author calls it a metaphor, not a sound people hear. |
| Processed voices | Voice material through granular processes or a vocoder, for entities' strange language. | Weinel 2016. | Hallucinated voices. The project's voices are made in code instead. |
| Real sound treated, then replaced | A voice gains echo, then heavy reverb until words blur to murmur; the room's sound drops away for howls, washes, rising tones, wet gurgles and faint whispers. | [Balderston on *Enter the Void* (2009)](https://www.thecine-files.com/current-issue-2/mark-balderston), the DMT sequence. Drones and ambiences for the film came from Thomas Bangalter ([The Quietus, an interview with Gaspar Noé](https://thequietus.com/?p=5097), from a search summary). | DMT order: distortion, then suppression, then hallucination. |
| Muffled hearing with a ring | After a blast, the scene goes muffled, as if under water, with a high ring. | [*Saving Private Ryan* (1998), sound by Gary Rydstrom](https://nofilmschool.com/saving-private-ryan-changed-war-movies), from a search summary. | Suppression with tinnitus; the deliriant bursts. |
| Sounds of the body | Very sensitive microphones on an actor's chest for breathing and pulse, heard from inside. | [*Sound of Metal* (2019), sound by Nicolas Becker](https://www.screendaily.com/features/how-an-experimental-process-created-the-sensation-of-hearing-loss-for-sound-of-metal/5158180.article), from a search summary. | The heartbeat of the deliriant references. |
| An endless rise | Sine waves an octave apart glide up, the top fading out and the bottom fading in, so the pitch seems to climb for ever. | [Shepard tone](https://en.wikipedia.org/wiki/Shepard_tone), used in *Dunkirk* (2017). | A DMT whine that keeps rising without leaving the guard's range. Guessed. |
| Composing to a reported state | Sounds chosen for each reported feature (distorted real sound, noises, voices, patterns, time, mood), placed on the arc of onset, peak and end. Bright harmony for euphoria, dark bass for anxiety. | Weinel 2016. | The shape of a profile over a clip, which `--rise` and waves already give. |

Weinel, Cunningham and Griffiths built a classification of auditory hallucination from nearly 2,000 experience
reports for game sound ([Audio Mostly 2014](https://openresearch.lsbu.ac.uk/item/87797)). Its repository answered
with an error, so its categories were not read. Weinel's book, [*Inner Sound* (Oxford University Press,
2018)](https://academic.oup.com/book/4348), was not read.

## The five builds that would add most

Ranked by how much they would add to how convincing a render is, among builds that are neither built nor in
flight. The ranking is guessed. Its reasons are tied to the sources above.

1. **The sound drives the picture.** An envelope follower and an onset detector on the clip's sound, feeding a
   profile's waves, with one shared swell. Audio-visual synesthesia is among the strongest scales under LSD and is
   well above the auditory scale under psilocybin (Liechti et al.; Hirschfeld and Schmidt). Reports name sound
   setting off sight more than the reverse (Weinel 2016; Luke and Terhune). The lysergamide reference swells in
   both (measured). It must pass the flash count.
2. **Onset tones for DMT: a rising whine into a beating buzz, with crackle.** It is the most reported sound of DMT
   (one report in six, Lawrence et al.; about half of early clinical subjects, cited by them), named by the
   tinnitus entry and the PsychonautWiki page, and is the DMT reference's whole sound. It waits for the guard for
   held high tones.
3. **The clip's own noise heard as voices, rhythm or music.** This is `auditory-misinterpretation`, which the
   Effect Index names first for deliriants, and the first external level of `auditory-hallucination`. The ketamine
   scanner case is the same thing (Powers et al.). It needs no outside material and reuses the AU-05 resonators and
   the AU-04 comb.
4. **Sounds that fade and surge, and short dropouts, for ketamine.** Ketamine studies report sounds both lost and
   sharpened (the CADSS item; Pomarol-Clotet et al.; the review's earlier studies), and the reference falls by up to
   15 dB (measured). It is cheap, and upward compression keeps it under the guard.
5. **Expected sounds made in code: knocks, steps, a plain ring.** The Effect Index's own example is a knock, DMT
   gave telephone rings in a controlled study (Gouzoulis-Mayfrank et al., as read by Lawrence et al.), and the
   deliriant references use knocks and a heartbeat. Modal synthesis makes them without recordings.

Next after these: the build-and-reset envelope for every distortion part (the Effect Index says distortion
starts over when a sound changes), and a smeared time-stretch layer for time distortion.

## What could not be verified

- The Strassman et al. 1994 paper and the Gouzoulis-Mayfrank et al. 2005 paper could not be opened. Their auditory
  findings here come from Lawrence et al. 2022, Powers et al. 2015 and a 1992 MAPS Bulletin article.
- Weinel, Cunningham and Griffiths 2014: the repository returned an error, so the categories of hallucinated sound
  it drew from about 2,000 reports were not read.
- The 5D-ASC's auditory items were not found in English. Only the dimension's name and two of the three
  audio-visual synesthesia items were read.
- No source with the words "far off" or "another room" for ketamine was found in a study. The distance rests on
  the Effect Index, one qualitative study (voices further away or closer) and the reference videos. Clinical
  studies more often report sounds sharpened or closer.
- No count of hallucinated voices under diphenhydramine or datura was found. The clinical sources found either
  record no auditory hallucination or do not separate it from visual. The deliriant evidence for sound is mostly
  PsychonautWiki, the Effect Index and the reference videos.
- No study was found that measured how LSD or psilocybin changes the timbre or brightness of sound, or the feel
  of rhythm and tempo.
- No audio example from the Effect Index or PsychonautWiki, and no film, was listened to. The film techniques
  come from articles, three of them from search summaries only.
- Erowid reports were not read, by Erowid's own terms.
